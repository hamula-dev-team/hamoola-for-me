using System.Reflection;
using System.Text;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Security;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Identity.Infrastructure.Services;
using Hamoola.Modules.Profiles.Application.Abstractions;
using Hamoola.Modules.Profiles.Application.Features.Admin;
using Hamoola.Modules.Profiles.Application.Features.Shippers;
using Hamoola.Modules.Staff.Domain;
using Hamoola.Modules.Staff.Domain.Entities;
using Hamoola.Modules.Staff.Domain.Enums;
using Hamoola.Modules.Verification.Application.Abstractions;
using Hamoola.Modules.Verification.Application.Features.AdminQueue;
using Hamoola.Modules.Verification.Domain;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using Xunit;

namespace Hamoola.UnitTests;

public sealed class RemediationRegressionUnitTests
{
    [Fact]
    public void RefreshTokenCookieHelper_TryMoveRefreshTokenToCookie_MovesWebTokenAndLeavesMobileUntouched()
    {
        var expiresAt = DateTimeOffset.UtcNow.AddDays(7);

        var webContext = new DefaultHttpContext();
        var movedWeb = RefreshTokenCookieHelper.TryMoveRefreshTokenToCookie(
            webContext,
            "hamoola_rt",
            "/api/v1/identity/auth",
            isMobile: false,
            "opaque-refresh-token",
            expiresAt);

        Assert.True(movedWeb);
        Assert.Contains("hamoola_rt=opaque-refresh-token", webContext.Response.Headers.SetCookie.ToString());

        var mobileContext = new DefaultHttpContext();
        var movedMobile = RefreshTokenCookieHelper.TryMoveRefreshTokenToCookie(
            mobileContext,
            "hamoola_rt",
            "/api/v1/identity/auth",
            isMobile: true,
            "opaque-refresh-token",
            expiresAt);

        Assert.False(movedMobile);
        Assert.True(string.IsNullOrEmpty(mobileContext.Response.Headers.SetCookie.ToString()));
    }

    [Theory]
    [InlineData("Production", false, "SameSite=None", true)]
    [InlineData("Production", true, "SameSite=None", true)]
    [InlineData("Development", false, "SameSite=Lax", false)]
    [InlineData("Development", true, "SameSite=Lax", true)]
    public void RefreshTokenCookieHelper_UsesEnvironmentAndSchemeAwareCookieAttributes(
        string environmentName,
        bool isHttps,
        string expectedSameSite,
        bool expectSecure)
    {
        var services = new ServiceCollection()
            .AddSingleton<IHostEnvironment>(new TestHostEnvironment(environmentName))
            .BuildServiceProvider();

        var context = new DefaultHttpContext
        {
            RequestServices = services
        };
        context.Request.IsHttps = isHttps;

        RefreshTokenCookieHelper.SetRefreshCookie(
            context,
            "hamoola_rt",
            "/api/v1/staff/auth",
            "refresh-token-value",
            DateTimeOffset.UtcNow.AddDays(7));

        var setCookie = context.Response.Headers.SetCookie.ToString();
        Assert.Contains(expectedSameSite, setCookie, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(expectSecure, setCookie.Contains("; Secure", StringComparison.OrdinalIgnoreCase));

        var clearContext = new DefaultHttpContext
        {
            RequestServices = services
        };
        clearContext.Request.IsHttps = isHttps;

        RefreshTokenCookieHelper.ClearRefreshCookie(
            clearContext,
            "hamoola_rt",
            "/api/v1/staff/auth");

        var deleteCookie = clearContext.Response.Headers.SetCookie.ToString();
        Assert.Contains(expectedSameSite, deleteCookie, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(expectSecure, deleteCookie.Contains("; Secure", StringComparison.OrdinalIgnoreCase));
    }

    private sealed class TestHostEnvironment(string environmentName) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = environmentName;
        public string ApplicationName { get; set; } = "Hamoola.UnitTests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    [Fact]
    public void SystemSettingParser_AppliesBoundsAndStringFallbacksConsistently()
    {
        var values = new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["valid_int"] = "12",
            ["out_of_bounds_int"] = "999",
            ["non_empty"] = "  Hamoola  ",
            ["blank"] = "   "
        };

        Assert.Equal(12, SystemSettingParser.ParseBoundedInt(values, "valid_int", 5, 1, 20));
        Assert.Equal(5, SystemSettingParser.ParseBoundedInt(values, "out_of_bounds_int", 5, 1, 20));
        Assert.Equal("Hamoola", SystemSettingParser.ParseNonEmptyString(values, "non_empty", "Fallback"));
        Assert.Equal("Fallback", SystemSettingParser.ParseNonEmptyString(values, "blank", "Fallback"));
    }

    [Fact]
    public void JwtSetupTokenIssuer_TryValidate_RejectsMalformedJwtSafely()
    {
        var opts = Options.Create(new JwtOptions
        {
            Issuer = "hamoola-api",
            Audience = "hamoola-clients",
            SigningKey = "unit-test-jwt-signing-key-at-least-32-bytes!"
        });
        var jwtIssuer = new HamoolaJwtIssuer(opts, TimeProvider.System);
        var validator = new JwtSetupTokenIssuer(opts, jwtIssuer);

        Assert.False(validator.TryValidate("not.a.valid-jwt", out var parsed));
        Assert.Null(parsed);
    }

    [Fact]
    public async Task ListShippersForAdminHandler_UsesBatchIdentityLookupInsteadOfPerItemQueries()
    {
        var user1 = Guid.CreateVersion7();
        var user2 = Guid.CreateVersion7();
        var staff1 = Guid.CreateVersion7();
        var identityReader = new BatchOnlyIdentityReader(user1, user2);

        var handler = new ListShippersForAdminHandler(
            new FakeProfilesQueries(user1, user2, staff1),
            identityReader,
            new FakeStaffSummaryReader(staff1),
            new FakeSystemSettingsReader());

        var result = await handler.HandleAsync(1, 20, null, null, null, null, TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.Equal(2, result.Value.Items.Count);
        Assert.Equal(0, identityReader.SingleCalls);
        Assert.Equal(1, identityReader.BatchCalls);
        Assert.Equal("HML-CUS-00001", result.Value.Items[0].CustomerCode);
        Assert.Equal("HML-CUS-00002", result.Value.Items[1].CustomerCode);
        Assert.Equal("EMP-001", result.Value.Items[0].ApprovedByStaffCode);
        Assert.Equal("الموظف الأول", result.Value.Items[0].ApprovedByStaffName);
    }

    [Fact]
    public async Task GetVerificationDocumentContentHandler_EnforcesOwnerAndPortalAccountIsolationAndAllowsAdminViewer()
    {
        var requestId = Guid.CreateVersion7();
        var ownerId = Guid.CreateVersion7();
        var ownerPortalAccountId = Guid.CreateVersion7();
        var otherPortalAccountId = Guid.CreateVersion7();
        var otherUserId = Guid.CreateVersion7();
        var adminStaffId = Guid.CreateVersion7();

        var handler = new GetVerificationDocumentContentHandler(
            new FakeDocApplicantRepository(requestId, ownerId, ownerPortalAccountId),
            new FakeInMemoryStorage());

        var ownerResult = await handler.HandleAsync(
            requestId,
            "ID_FRONT",
            ownerId,
            isAdminViewer: false,
            cancellationToken: TestContext.Current.CancellationToken,
            callerPortalAccountId: ownerPortalAccountId);
        Assert.True(ownerResult.IsSuccess);
        await ownerResult.Value.Content.DisposeAsync();

        var crossPortalResult = await handler.HandleAsync(
            requestId,
            "ID_FRONT",
            ownerId,
            isAdminViewer: false,
            cancellationToken: TestContext.Current.CancellationToken,
            callerPortalAccountId: otherPortalAccountId);
        Assert.True(crossPortalResult.IsFailure);
        Assert.Equal(VerificationErrors.DocumentsGetForbidden, crossPortalResult.Error.Code);

        var missingPortalResult = await handler.HandleAsync(
            requestId,
            "ID_FRONT",
            ownerId,
            isAdminViewer: false,
            cancellationToken: TestContext.Current.CancellationToken,
            callerPortalAccountId: Guid.Empty);
        Assert.True(missingPortalResult.IsFailure);
        Assert.Equal(VerificationErrors.DocumentsGetForbidden, missingPortalResult.Error.Code);

        var nonOwnerResult = await handler.HandleAsync(
            requestId,
            "ID_FRONT",
            otherUserId,
            isAdminViewer: false,
            cancellationToken: TestContext.Current.CancellationToken,
            callerPortalAccountId: ownerPortalAccountId);
        Assert.True(nonOwnerResult.IsFailure);
        Assert.Equal(VerificationErrors.DocumentsGetForbidden, nonOwnerResult.Error.Code);

        var adminResult = await handler.HandleAsync(
            requestId,
            "ID_FRONT",
            adminStaffId,
            isAdminViewer: true,
            cancellationToken: TestContext.Current.CancellationToken);
        Assert.True(adminResult.IsSuccess);
        await adminResult.Value.Content.DisposeAsync();
    }

    [Fact]
    public void SystemSetting_TryUpdateValue_EnforcesStrategyValidationForSpecialStringKeys()
    {
        var actorId = Guid.CreateVersion7();
        var setting = CreateSetting("verification.queue.available_color", SettingValueType.String, "#112233");

        var ok = setting.TryUpdateValue("  #aabbcc ", actorId, DateTimeOffset.UtcNow);
        Assert.True(ok.IsSuccess);
        Assert.Equal("#AABBCC", setting.ValueText);

        var bad = setting.TryUpdateValue("red", actorId, DateTimeOffset.UtcNow);
        Assert.True(bad.IsFailure);
        Assert.Equal(StaffErrors.SystemSettingsUpdateInvalidValue, bad.Error.Code);
    }

    private static SystemSetting CreateSetting(string key, SettingValueType valueType, string valueText)
    {
        var ctor = typeof(SystemSetting).GetConstructor(BindingFlags.Instance | BindingFlags.NonPublic, Type.DefaultBinder, Type.EmptyTypes, null)!;
        var instance = (SystemSetting)ctor.Invoke(null);
        typeof(SystemSetting).GetProperty(nameof(SystemSetting.Key))!.SetValue(instance, key);
        typeof(SystemSetting).GetProperty(nameof(SystemSetting.ValueType))!.SetValue(instance, valueType);
        typeof(SystemSetting).GetProperty(nameof(SystemSetting.ValueText))!.SetValue(instance, valueText);
        typeof(SystemSetting).GetProperty(nameof(SystemSetting.IsEditable))!.SetValue(instance, true);
        return instance;
    }

    private sealed class BatchOnlyIdentityReader(Guid user1, Guid user2) : IIdentityReader
    {
        public int SingleCalls { get; private set; }
        public int BatchCalls { get; private set; }

        public Task<IdentityUserSummary?> GetUserSummaryAsync(Guid userId, CancellationToken cancellationToken)
        {
            SingleCalls++;
            return Task.FromResult<IdentityUserSummary?>(null);
        }

        public Task<IReadOnlyDictionary<Guid, IdentityUserSummary>> GetUserSummariesByIdsAsync(
            IReadOnlyCollection<Guid> userIds,
            CancellationToken cancellationToken)
        {
            BatchCalls++;
            var map = new Dictionary<Guid, IdentityUserSummary>
            {
                [user1] = new(user1, "HML-CUS-00001", "+967", "771111111", "SHIPPER", "ACTIVE", "أحمد", "علي", "محمد", "صالح", true, "ar"),
                [user2] = new(user2, "HML-CUS-00002", "+967", "772222222", "SHIPPER", "ACTIVE", "سالم", "حسن", "عمر", "ناجي", true, "ar")
            };
            return Task.FromResult<IReadOnlyDictionary<Guid, IdentityUserSummary>>(map);
        }

        public Task<IdentityPortalAccountSummary?> GetPortalAccountSummaryAsync(Guid portalAccountId, CancellationToken cancellationToken) =>
            Task.FromResult<IdentityPortalAccountSummary?>(null);

        public Task<bool> IsActiveTransactionalPortalAsync(string portalCode, CancellationToken cancellationToken) => Task.FromResult(true);

        public Task<bool> IsActiveNationalityAsync(string nationalityCode, CancellationToken cancellationToken) => Task.FromResult(true);
    }

    private sealed class FakeProfilesQueries(Guid user1, Guid user2, Guid staff1) : IProfilesQueries
    {
        public Task<PagedProfilesResponseDto<AdminShipperListItemDto>> ListShippersPagedAsync(
            AdminShippersListFilter filter,
            DateOnly todayUtc,
            int alertDays,
            CancellationToken cancellationToken) =>
            Task.FromResult(new PagedProfilesResponseDto<AdminShipperListItemDto>(
                [CreateItem(user1, staff1), CreateItem(user2, staff1)],
                new AdminProfilesPaginationDto(filter.Page, filter.PageSize, 2, false)));

        public Task<AdminShipperListItemDto?> GetShipperByIdAsync(Guid shipperId, DateOnly todayUtc, int alertDays, CancellationToken cancellationToken) =>
            Task.FromResult<AdminShipperListItemDto?>(null);

        public Task<PagedProfilesResponseDto<AdminDriverListItemDto>> ListDriversPagedAsync(
            AdminDriversListFilter filter,
            DateOnly todayUtc,
            int alertDays,
            CancellationToken cancellationToken) =>
            Task.FromResult(new PagedProfilesResponseDto<AdminDriverListItemDto>(
                [],
                new AdminProfilesPaginationDto(filter.Page, filter.PageSize, 0, false)));

        public Task<AdminDriverListItemDto?> GetDriverByIdAsync(Guid driverId, DateOnly todayUtc, int alertDays, CancellationToken cancellationToken) =>
            Task.FromResult<AdminDriverListItemDto?>(null);

        public Task<PagedProfilesResponseDto<AdminPartnerListItemDto>> ListPartnersPagedAsync(
            AdminProfilesListFilter filter,
            DateOnly todayUtc,
            int alertDays,
            CancellationToken cancellationToken) =>
            Task.FromResult(new PagedProfilesResponseDto<AdminPartnerListItemDto>(
                [],
                new AdminProfilesPaginationDto(filter.Page, filter.PageSize, 0, false)));

        public Task<AdminPartnerListItemDto?> GetPartnerByIdAsync(Guid partnerId, DateOnly todayUtc, int alertDays, CancellationToken cancellationToken) =>
            Task.FromResult<AdminPartnerListItemDto?>(null);

        public Task<AdminProfilesSummaryDto> GetAdminSummaryAsync(DateOnly todayUtc, int alertDays, CancellationToken cancellationToken) =>
            Task.FromResult(new AdminProfilesSummaryDto(
                0,
                0,
                0,
                0,
                0,
                new CategoryExpirySummaryDto(
                    new ExpiryRadarCountsDto(0, 0, 0),
                    new ExpiryRadarCountsDto(0, 0, 0),
                    new ExpiryRadarCountsDto(0, 0, 0),
                    new ExpiryRadarCountsDto(0, 0, 0))));

        public Task<PagedProfilesResponseDto<AdminUnifiedProfileItemDto>> ListUnifiedDirectoryPagedAsync(
            AdminUnifiedDirectoryFilter filter,
            DateOnly todayUtc,
            int alertDays,
            CancellationToken cancellationToken) =>
            Task.FromResult(new PagedProfilesResponseDto<AdminUnifiedProfileItemDto>(
                [],
                new AdminProfilesPaginationDto(filter.Page, filter.PageSize, 0, false)));

        public Task<StoredApprovedDocumentDto?> GetApprovedDocumentByIdAsync(Guid documentId, CancellationToken cancellationToken) =>
            Task.FromResult<StoredApprovedDocumentDto?>(null);

        private static AdminShipperListItemDto CreateItem(Guid userId, Guid staffId) => new(
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            userId,
            "INDIVIDUAL",
            "ACTIVE",
            null,
            "أحمد",
            "علي",
            "محمد",
            "صالح",
            "أحمد علي محمد صالح",
            "NATIONAL_ID",
            "YE",
            "1234567890",
            "عدن",
            new DateOnly(2020, 1, 1),
            new DateOnly(2030, 1, 1),
            "عدن",
            new DateOnly(1995, 1, 1),
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            staffId,
            null,
            null,
            DateTimeOffset.UtcNow,
            "VALID",
            new DateOnly(2030, 1, 1),
            "1001",
            [],
            []);
    }

    private sealed class FakeSystemSettingsReader : ISystemSettingsReader
    {
        public Task<string?> GetRawValueAsync(string key, CancellationToken cancellationToken) => Task.FromResult<string?>(null);
        public Task<int> GetInt32Async(string key, int fallback, CancellationToken cancellationToken) => Task.FromResult(fallback);
        public Task<IReadOnlyDictionary<string, string>> GetCategoryValuesAsync(string category, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyDictionary<string, string>>(new Dictionary<string, string>());
    }

    private sealed class FakeStaffSummaryReader(Guid staff1) : IStaffSummaryReader
    {
        public Task<IReadOnlyDictionary<Guid, string>> GetEmployeeCodesByIdsAsync(
            IReadOnlyCollection<Guid> staffIds,
            CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyDictionary<Guid, string>>(new Dictionary<Guid, string>
            {
                [staff1] = "EMP-001"
            });

        public Task<IReadOnlyDictionary<Guid, StaffDisplaySummary>> GetStaffDisplaySummariesByIdsAsync(
            IReadOnlyCollection<Guid> staffIds,
            CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyDictionary<Guid, StaffDisplaySummary>>(new Dictionary<Guid, StaffDisplaySummary>
            {
                [staff1] = new(staff1, "EMP-001", "الموظف الأول", "First Staff", false)
            });

        public Task<bool> IsSuperAdminAsync(Guid staffId, CancellationToken cancellationToken) => Task.FromResult(false);

        public Task<IReadOnlySet<Guid>> GetSuperAdminStaffIdsAsync(CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlySet<Guid>>(new HashSet<Guid>());
    }

    private sealed class FakeDocApplicantRepository(Guid requestId, Guid ownerId, Guid portalAccountId) : IVerificationApplicantRepository
    {
        public Task<MyPersonalIdVerificationDto> GetMyPersonalIdVerificationAsync(Guid userId, Guid portalAccountId, CancellationToken cancellationToken) =>
            Task.FromResult(new MyPersonalIdVerificationDto(null, "NOT_SUBMITTED", 0, null, null, null, false, true, null, []));

        public Task<PersonalIdEditEligibility?> GetPersonalIdEditEligibilityAsync(Guid userId, CancellationToken cancellationToken) =>
            Task.FromResult<PersonalIdEditEligibility?>(null);

        public Task<Guid> FindEditablePersonalIdDraftIdAsync(Guid userId, CancellationToken cancellationToken) =>
            Task.FromResult(requestId);

        public Task<SubmitPersonalIdPersistenceOutcome> SaveAndSubmitPersonalIdAsync(
            Guid requestId1, Guid userId, Guid portalAccountId, PersonalIdUpsertFields fields,
            IReadOnlyList<PreparedVerificationDocument> uploadedDocuments, DateTimeOffset submittedAtUtc, CancellationToken cancellationToken) =>
            Task.FromResult(new SubmitPersonalIdPersistenceOutcome(true, null, requestId1, []));

        public Task<MyCompanyVerificationDto> GetMyCompanyVerificationAsync(Guid userId, Guid portalAccountId, bool isPersonalIdVerified, CancellationToken cancellationToken) =>
            Task.FromResult(new MyCompanyVerificationDto(null, "NOT_SUBMITTED", 0, null, null, null, false, isPersonalIdVerified, isPersonalIdVerified, null, []));

        public Task<SubmitBundlePersistenceOutcome> SaveAndSubmitCompanyAsync(Guid userId, Guid portalAccountId, CompanyUpsertFields fields, IReadOnlyList<PreparedVerificationDocument> uploadedDocuments, DateTimeOffset submittedAtUtc, CancellationToken cancellationToken) =>
            Task.FromResult(new SubmitBundlePersistenceOutcome(true, null, requestId, null, null, []));

        public Task<MyDriverVerificationDto> GetMyDriverVerificationAsync(Guid userId, Guid portalAccountId, bool isAlreadyVerified, CancellationToken cancellationToken) =>
            Task.FromResult(new MyDriverVerificationDto(null, null, null, "NOT_SUBMITTED", 0, null, null, null, false, true, isAlreadyVerified, null, null, []));

        public Task<SubmitBundlePersistenceOutcome> SaveAndSubmitDriverAsync(Guid userId, Guid portalAccountId, bool isAlreadyVerified, PersonalIdUpsertFields? idFields, DriverUpsertFields driverFields, IReadOnlyList<PreparedVerificationDocument> idDocuments, IReadOnlyList<PreparedVerificationDocument> driverDocuments, DateTimeOffset submittedAtUtc, CancellationToken cancellationToken) =>
            Task.FromResult(new SubmitBundlePersistenceOutcome(true, null, requestId, null, null, []));

        public Task<MyPartnerVerificationDto> GetMyPartnerVerificationAsync(Guid userId, Guid portalAccountId, bool isAlreadyVerified, CancellationToken cancellationToken) =>
            Task.FromResult(new MyPartnerVerificationDto(null, null, null, "NOT_SUBMITTED", 0, null, null, null, false, true, isAlreadyVerified, null, null, []));

        public Task<SubmitBundlePersistenceOutcome> SaveAndSubmitPartnerAsync(Guid userId, Guid portalAccountId, bool isAlreadyVerified, PersonalIdUpsertFields? idFields, CompanyUpsertFields companyFields, IReadOnlyList<PreparedVerificationDocument> idDocuments, IReadOnlyList<PreparedVerificationDocument> companyDocuments, DateTimeOffset submittedAtUtc, CancellationToken cancellationToken) =>
            Task.FromResult(new SubmitBundlePersistenceOutcome(true, null, requestId, null, null, []));

        public Task<StoredDocumentAccessDto?> GetStoredDocumentForAccessAsync(
            Guid id, string documentType, CancellationToken cancellationToken) =>
            Task.FromResult<StoredDocumentAccessDto?>(new StoredDocumentAccessDto(
                requestId, ownerId, documentType, "doc/key.jpg", "image/jpeg", PortalAccountId: portalAccountId));

        public Task<StoredDocumentAccessDto?> GetStoredDocumentByIdAsync(
            Guid attachmentId, CancellationToken cancellationToken) =>
            Task.FromResult<StoredDocumentAccessDto?>(new StoredDocumentAccessDto(
                requestId, ownerId, "ID_FRONT", "doc/key.jpg", "image/jpeg", PortalAccountId: portalAccountId));
    }

    private sealed class FakeInMemoryStorage : IFileStorageService
    {
        public int MaxFileSizeBytes => 1024 * 1024;

        public bool IsAllowedDocumentPayload(ReadOnlySpan<byte> content, string declaredMimeType, out string normalizedMimeType, out string extension)
        {
            normalizedMimeType = "image/jpeg";
            extension = ".jpg";
            return true;
        }

        public Task<StoredFileDescriptor> SaveVerificationDocumentAsync(Guid userId, Guid requestId, string documentType, string declaredMimeType, ReadOnlyMemory<byte> content, CancellationToken cancellationToken) =>
            Task.FromResult(new StoredFileDescriptor("doc/key.jpg", "image/jpeg", content.Length));

        public Task<RetrievedFileStream?> OpenReadAsync(string storageKey, CancellationToken cancellationToken) =>
            Task.FromResult<RetrievedFileStream?>(new RetrievedFileStream(
                new MemoryStream(Encoding.UTF8.GetBytes("test-bytes")),
                "image/jpeg",
                "front.jpg"));

        public Task DeleteIfExistsAsync(string storageKey, CancellationToken cancellationToken) => Task.CompletedTask;
    }
}
