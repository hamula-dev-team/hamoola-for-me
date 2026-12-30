using System.Net;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Profiles.Application.Contracts;
using Hamoola.Modules.Verification.Application.Abstractions;
using Hamoola.Modules.Verification.Application.Features.AdminQueue;
using Hamoola.Modules.Verification.Application.Features.PersonalId;
using Hamoola.Modules.Verification.Domain;
using Hamoola.Modules.Verification.Domain.Entities;
using Hamoola.Modules.Verification.Infrastructure.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Options;
using Xunit;

namespace Hamoola.UnitTests;

public sealed class VerificationQueueUnitTests
{
    private static readonly Guid StaffA = Guid.Parse("11111111-1111-1111-1111-111111111111");
    private static readonly Guid StaffB = Guid.Parse("22222222-2222-2222-2222-222222222222");
    private static readonly Guid UserId = Guid.Parse("33333333-3333-3333-3333-333333333333");
    private static readonly Guid PortalAccountId = Guid.Parse("44444444-4444-4444-4444-444444444444");
    private static readonly Guid RequestId = Guid.Parse("55555555-5555-5555-5555-555555555555");

    [Fact]
    public async Task SubmitPersonalIdVerificationHandler_BlocksOnlyWhenActivelyLockedForReview()
    {
        var repo = new FakeVerificationRepository
        {
            Eligibility = new PersonalIdEditEligibility("SUBMITTED", IsLockedForReview: true)
        };
        var handler = CreateSubmitHandler(repo, out _);

        var result = await handler.HandleAsync(CreateValidSubmitCommand(), TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(ErrorKind.Conflict, result.Error.Kind);
        Assert.Equal(VerificationErrors.PersonalIdSubmitLockedForReview, result.Error.Code);
    }

    [Theory]
    [InlineData("APPROVED")]
    [InlineData("CANCELLED")]
    [InlineData("SUBMITTED")]
    public async Task SubmitPersonalIdVerificationHandler_AllowsUnclaimedAndPostApprovalOrClosedResubmission(string currentStatus)
    {
        var repo = new FakeVerificationRepository
        {
            Eligibility = new PersonalIdEditEligibility(currentStatus, IsLockedForReview: false)
        };
        var handler = CreateSubmitHandler(repo, out _);

        var result = await handler.HandleAsync(CreateValidSubmitCommand(), TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.True(repo.SaveCalled);
    }

    [Theory]
    [InlineData("APPROVED")]
    [InlineData("REJECTED")]
    public async Task SubmitPersonalIdVerificationHandler_RejectsPartialOrMissingDocumentsOnUpdate(string currentStatus)
    {
        var repo = new FakeVerificationRepository
        {
            Eligibility = new PersonalIdEditEligibility(currentStatus, IsLockedForReview: false)
        };
        var handler = CreateSubmitHandler(repo, out _);

        var partialCmd = CreateValidSubmitCommand() with
        {
            Documents = [new UploadedDocumentInput("ID_FRONT", "image/jpeg", new byte[] { 1, 2, 3, 4 })]
        };

        var result = await handler.HandleAsync(partialCmd, TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(ErrorKind.Validation, result.Error.Kind);
        Assert.Equal(VerificationErrors.PersonalIdSubmitMissingDocuments, result.Error.Code);
        Assert.False(repo.SaveCalled);
    }

    [Fact]
    public async Task ListAdminVerificationRequestsHandler_AllowsTeamScopeForAuthorizedStaff()
    {
        var handler = new ListAdminVerificationRequestsHandler(
            new FakeVerificationRepository(),
            new FakeIdentityReader(),
            new FakeStaffSummaryReader(),
            new FixedTimeProvider(DateTimeOffset.UtcNow));

        var result = await handler.HandleAsync(null, null, "TEAM", null, StaffA, canManageQueue: false, 1, 50, TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
    }

    [Fact]
    public async Task GetAdminVerificationRequestDetailHandler_BlocksOtherOfficerActiveLeaseWithoutQueueManagePermission()
    {
        var now = new DateTimeOffset(2026, 12, 17, 4, 0, 0, TimeSpan.Zero);
        var repo = new FakeVerificationRepository
        {
            SingleRecord = CreateSampleRecord(assignedStaffId: StaffB, expiresAt: now.AddMinutes(15))
        };
        var handler = new GetAdminVerificationRequestDetailHandler(
            repo,
            new FakeIdentityReader(),
            new FakeStaffSummaryReader(),
            new FixedTimeProvider(now));

        var officerResult = await handler.HandleAsync(RequestId, StaffA, canManageQueue: false, TestContext.Current.CancellationToken);
        Assert.True(officerResult.IsFailure);
        Assert.Equal(VerificationErrors.AdminQueuePickAlreadyAssigned, officerResult.Error.Code);

        var managerResult = await handler.HandleAsync(RequestId, StaffA, canManageQueue: true, TestContext.Current.CancellationToken);
        Assert.True(managerResult.IsSuccess);
        Assert.True(managerResult.Value.IsAssignedToOther);
        Assert.Equal("EMP-B", managerResult.Value.AssignedStaffEmployeeCode);
        Assert.Equal("الموظف ب", managerResult.Value.AssignedStaffNameAr);
    }

    [Fact]
    public async Task GetAdminVerificationQueueSummaryHandler_HidesTeamCountFromStandardOfficer()
    {
        var repo = new FakeVerificationRepository { Counts = (14, 1, 3, 2) };
        var settings = new FakeSettingsReader();
        var handler = new GetAdminVerificationQueueSummaryHandler(repo, settings, new FakeStaffSummaryReader());

        var officerSummary = await handler.HandleAsync(StaffA, canManageQueue: false, TestContext.Current.CancellationToken);
        Assert.True(officerSummary.IsSuccess);
        Assert.Equal(14, officerSummary.Value.AvailableCount);
        Assert.Equal(1, officerSummary.Value.MyActiveCount);
        Assert.Null(officerSummary.Value.TeamActiveCount);
        Assert.Equal(2, officerSummary.Value.RejectedCount);
        Assert.NotNull(officerSummary.Value.VisualPolicy);

        var managerSummary = await handler.HandleAsync(StaffA, canManageQueue: true, TestContext.Current.CancellationToken);
        Assert.True(managerSummary.IsSuccess);
        Assert.Equal(3, managerSummary.Value.TeamActiveCount);
    }

    [Fact]
    public async Task PickVerificationRequestHandler_AppliesSuperAdminExemptionToMaxActiveLimit()
    {
        var now = DateTimeOffset.UtcNow;
        var repo = new FakeVerificationRepository
        {
            SingleRecord = CreateSampleRecord(assignedStaffId: StaffA, expiresAt: now.AddMinutes(20))
        };
        var staffReader = new FakeStaffSummaryReader { SuperAdminStaffId = StaffA };
        var handler = new PickVerificationRequestHandler(
            repo,
            new FakeSettingsReader(),
            new FakeIdentityReader(),
            staffReader,
            new FixedTimeProvider(now));

        var superAdminPick = await handler.HandleAsync(new PickVerificationCommand(RequestId, StaffA), canManageQueue: true, TestContext.Current.CancellationToken);
        Assert.True(superAdminPick.IsSuccess);
        Assert.True(repo.LastIgnoreMaxLimit);

        var regularPick = await handler.HandleAsync(new PickVerificationCommand(RequestId, StaffB), canManageQueue: false, TestContext.Current.CancellationToken);
        Assert.True(regularPick.IsSuccess);
        Assert.False(repo.LastIgnoreMaxLimit);
    }

    [Fact]
    public async Task DecideDossierHandler_SyncsSubmittedFullName()
    {
        var now = DateTimeOffset.UtcNow;
        var repo = new FakeVerificationRepository
        {
            SingleRecord = CreateSampleRecord(
                assignedStaffId: StaffA,
                expiresAt: now.AddMinutes(10))
        };
        var coordinator = new FakeIdentityCoordinator();
        var handler = new DecideDossierHandler(repo, repo, coordinator);

        var res = await handler.HandleAsync(
            new DecideDossierCommand(
                RequestId,
                StaffA,
                [new AdminSectionDecisionInput("PERSONAL_ID", "APPROVE", null, null, null)],
                2),
            TestContext.Current.CancellationToken);

        Assert.True(res.IsSuccess);
        Assert.Equal("أحمد", coordinator.SyncedFirstName);
    }

    private static SubmitPersonalIdVerificationHandler CreateSubmitHandler(
        FakeVerificationRepository repo,
        out FakeIdentityCoordinator coordinator)
    {
        coordinator = new FakeIdentityCoordinator();
        return new SubmitPersonalIdVerificationHandler(
            repo,
            new FakeIdentityReader(),
            coordinator,
            new FakeProfilesReader(),
            new FakeStorageService(),
            new FixedTimeProvider(new DateTimeOffset(2026, 12, 17, 4, 0, 0, TimeSpan.Zero)));
    }

    private static SubmitPersonalIdCommand CreateValidSubmitCommand()
        => new(
            UserId,
            PortalAccountId,
            "أحمد",
            "علي",
            "سالم",
            "اليافعي",
            "YE",
            "12345678",
            "الأحوال المدنية",
            new DateOnly(2022, 1, 1),
            new DateOnly(2032, 1, 1),
            "صنعاء",
            new DateOnly(1995, 5, 1),
            [
                new UploadedDocumentInput("ID_FRONT", "image/jpeg", new byte[] { 1, 2, 3, 4 }),
                new UploadedDocumentInput("ID_BACK", "image/jpeg", new byte[] { 1, 2, 3, 4 }),
                new UploadedDocumentInput("SELFIE_WITH_ID", "image/jpeg", new byte[] { 1, 2, 3, 4 })
            ]);

    private static AdminVerificationRequestRecord CreateSampleRecord(
        Guid? assignedStaffId,
        DateTimeOffset? expiresAt)
        => new(
            RequestId,
            UserId,
            PortalAccountId,
            "PERSONAL_ID",
            null,
            1,
            "SUBMITTED",
            DateTimeOffset.UtcNow.AddHours(-1),
            null,
            null,
            null,
            assignedStaffId,
            assignedStaffId.HasValue ? DateTimeOffset.UtcNow.AddMinutes(-5) : null,
            expiresAt,
            2,
            new Dictionary<string, string>
            {
                ["first_name"] = "أحمد",
                ["second_name"] = "علي",
                ["third_name"] = "سالم",
                ["last_name"] = "اليافعي"
            },
            []);

    [Fact]
    public async Task ReturnVerificationRequestHandler_RejectsNonSuperAdminWhenNotVoluntaryClose()
    {
        var handler = new ReturnVerificationRequestHandler(
            new FakeVerificationRepository(),
            new FakeIdentityReader(),
            new FixedTimeProvider(DateTimeOffset.UtcNow));

        var result = await handler.HandleAsync(
            new ReturnVerificationCommand(RequestId, StaffA, 1, VoluntaryClose: false),
            canManageQueue: false,
            TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(ErrorKind.Forbidden, result.Error.Kind);
        Assert.Equal(VerificationErrors.AdminQueueReturnForbidden, result.Error.Code);
    }

    [Fact]
    public async Task ReturnVerificationRequestHandler_AllowsActiveAssigneeVoluntaryClose()
    {
        var now = DateTimeOffset.UtcNow;
        var repo = new FakeVerificationRepository
        {
            SingleRecord = CreateSampleRecord(assignedStaffId: StaffA, expiresAt: now.AddMinutes(10))
        };
        var handler = new ReturnVerificationRequestHandler(
            repo,
            new FakeIdentityReader(),
            new FixedTimeProvider(now));

        var result = await handler.HandleAsync(
            new ReturnVerificationCommand(RequestId, StaffA, 1, VoluntaryClose: true),
            canManageQueue: false,
            TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.True(repo.ReturnCalled);
    }

    [Fact]
    public async Task PickVerificationRequestHandler_MapsCooldownActiveToConflict()
    {
        var repo = new FakeVerificationRepository
        {
            ForcePickErrorCode = VerificationErrors.AdminQueuePickCooldownActive
        };
        var handler = new PickVerificationRequestHandler(
            repo,
            new FakeSettingsReader(),
            new FakeIdentityReader(),
            new FakeStaffSummaryReader(),
            new FixedTimeProvider(DateTimeOffset.UtcNow));

        var result = await handler.HandleAsync(
            new PickVerificationCommand(RequestId, StaffA),
            canManageQueue: false,
            TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(ErrorKind.Conflict, result.Error.Kind);
        Assert.Equal(VerificationErrors.AdminQueuePickCooldownActive, result.Error.Code);
    }

    private sealed class FixedTimeProvider(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }

    private sealed class FakeSettingsReader : ISystemSettingsReader
    {
        public Task<string?> GetRawValueAsync(string key, CancellationToken cancellationToken) => Task.FromResult<string?>(null);
        public Task<int> GetInt32Async(string key, int fallback, CancellationToken cancellationToken)
            => Task.FromResult(key == QueuePolicyDefaults.TimeoutSettingKey ? 20 : 1);
        public Task<IReadOnlyDictionary<string, string>> GetCategoryValuesAsync(string category, CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyDictionary<string, string>>(new Dictionary<string, string>());
    }

    private sealed class FakeStaffSummaryReader : IStaffSummaryReader
    {
        public Guid SuperAdminStaffId { get; init; }

        public Task<IReadOnlyDictionary<Guid, string>> GetEmployeeCodesByIdsAsync(IReadOnlyCollection<Guid> staffIds, CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyDictionary<Guid, string>>(new Dictionary<Guid, string>());

        public Task<IReadOnlyDictionary<Guid, StaffDisplaySummary>> GetStaffDisplaySummariesByIdsAsync(IReadOnlyCollection<Guid> staffIds, CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyDictionary<Guid, StaffDisplaySummary>>(new Dictionary<Guid, StaffDisplaySummary>
            {
                [StaffA] = new(StaffA, "EMP-A", "الموظف أ", "Staff A", StaffA == SuperAdminStaffId),
                [StaffB] = new(StaffB, "EMP-B", "الموظف ب", "Staff B", StaffB == SuperAdminStaffId)
            });

        public Task<bool> IsSuperAdminAsync(Guid staffId, CancellationToken cancellationToken)
            => Task.FromResult(staffId == SuperAdminStaffId);

        public Task<IReadOnlySet<Guid>> GetSuperAdminStaffIdsAsync(CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlySet<Guid>>(
                SuperAdminStaffId == Guid.Empty ? new HashSet<Guid>() : new HashSet<Guid> { SuperAdminStaffId });
    }

    private sealed class FakeIdentityReader : IIdentityReader
    {
        public Task<IdentityUserSummary?> GetUserSummaryAsync(Guid userId, CancellationToken cancellationToken)
            => Task.FromResult<IdentityUserSummary?>(new IdentityUserSummary(
                userId, "HML-CUS-00001", "+967", "771234567", "SHIPPER", "ACTIVE", "أحمد", "علي", "سالم", "اليافعي", true, "ar"));

        public Task<IReadOnlyDictionary<Guid, IdentityUserSummary>> GetUserSummariesByIdsAsync(
            IReadOnlyCollection<Guid> userIds,
            CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyDictionary<Guid, IdentityUserSummary>>(
                userIds.Distinct().ToDictionary(
                    id => id,
                    id => new IdentityUserSummary(
                        id, "HML-CUS-00001", "+967", "771234567", "SHIPPER", "ACTIVE", "أحمد", "علي", "سالم", "اليافعي", true, "ar")));

        public Task<IdentityPortalAccountSummary?> GetPortalAccountSummaryAsync(Guid portalAccountId, CancellationToken cancellationToken)
            => Task.FromResult<IdentityPortalAccountSummary?>(new IdentityPortalAccountSummary(
                portalAccountId, UserId, "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "UNDER_REVIEW", "ACTIVE", null));

        public Task<bool> IsActiveTransactionalPortalAsync(string portalCode, CancellationToken cancellationToken)
            => Task.FromResult(true);

        public Task<bool> IsActiveNationalityAsync(string nationalityCode, CancellationToken cancellationToken)
            => Task.FromResult(true);
    }

    private sealed class FakeIdentityCoordinator : IUserIdentityCoordinator
    {
        public string? SyncedFirstName { get; private set; }
        public Task SyncVerifiedFullNameAsync(Guid userId, string firstName, string secondName, string thirdName, string lastName, CancellationToken cancellationToken)
        {
            SyncedFirstName = firstName;
            return Task.CompletedTask;
        }
        public Task MarkPortalAccountUnderReviewAsync(Guid portalAccountId, CancellationToken cancellationToken, string? accountType = null) => Task.CompletedTask;
    }

    private sealed class FakeProfilesReader : IProfilesReader
    {
        public Task<bool> HasActivePersonalIdentityAsync(Guid userId, CancellationToken cancellationToken) => Task.FromResult(true);
        public Task<bool> IsIdNumberTakenAsync(string nationalityCode, string idNumber, Guid excludingUserId, CancellationToken cancellationToken) => Task.FromResult(false);
        public Task<ShipperProfileSummaryDto?> GetShipperProfileByPortalAccountAsync(Guid portalAccountId, CancellationToken cancellationToken) => Task.FromResult<ShipperProfileSummaryDto?>(null);
    }

    private static GetVerificationDocumentContentHandler CreateDocHandler(StoredDocumentAccessDto? doc) =>
        new(new FakeDocRepo(doc), new FakeDocStorage());

    [Fact]
    public async Task GetVerificationDocumentContentHandler_EnforcesColleagueIsolation_AndAllowsAssigneeAndSuperAdmin()
    {
        var doc = new StoredDocumentAccessDto(
            RequestId,
            UserId,
            "ID_FRONT",
            "verification/test/id.jpg",
            "image/jpeg",
            "SUBMITTED",
            StaffA,
            DateTimeOffset.UtcNow.AddMinutes(10));
        var handler = CreateDocHandler(doc);
        var ct = TestContext.Current.CancellationToken;

        var colleagueResult = await handler.HandleAsync(
            RequestId, "ID_FRONT", StaffB, isAdminViewer: true, isSuperAdmin: false, ct);
        Assert.True(colleagueResult.IsFailure);
        Assert.Equal(ErrorKind.Conflict, colleagueResult.Error.Kind);

        var assigneeResult = await handler.HandleAsync(
            RequestId, "ID_FRONT", StaffA, isAdminViewer: true, isSuperAdmin: false, ct);
        Assert.True(assigneeResult.IsSuccess);
        await assigneeResult.Value.Content.DisposeAsync();

        var superAdminResult = await handler.HandleAsync(
            RequestId, "ID_FRONT", StaffB, isAdminViewer: true, isSuperAdmin: true, ct);
        Assert.True(superAdminResult.IsSuccess);
        await superAdminResult.Value.Content.DisposeAsync();
    }

    [Fact]
    public void VerificationQueueRealtimeBroker_EnforcesPerStaffSseLimit_AndReleasesOnUnsubscribe()
    {
        var broker = new VerificationQueueRealtimeBroker(
            Microsoft.Extensions.Options.Options.Create(new RateLimitingOptions { SseMaxConcurrentPerStaff = 2 }));

        Assert.True(broker.TrySubscribe(StaffA, out var sub1, out _));
        Assert.True(broker.TrySubscribe(StaffA, out var sub2, out _));
        Assert.False(broker.TrySubscribe(StaffA, out _, out _));

        // Different staff member has an independent quota
        Assert.True(broker.TrySubscribe(StaffB, out var subB, out _));

        broker.Unsubscribe(sub1);
        Assert.True(broker.TrySubscribe(StaffA, out var sub3, out _));

        broker.Unsubscribe(sub2);
        broker.Unsubscribe(sub3);
        broker.Unsubscribe(subB);
    }

    [Fact]
    public void RefreshTokenCookieHelper_IgnoresSpoofedXForwardedForHeader()
    {
        var ctx = new DefaultHttpContext();
        ctx.Connection.RemoteIpAddress = IPAddress.Parse("203.0.113.42");
        ctx.Request.Headers["X-Forwarded-For"] = "198.51.100.99";

        var meta = RefreshTokenCookieHelper.ExtractClientMetadata(ctx);

        Assert.Equal("203.0.113.42", meta.ClientIp);
    }

    private sealed class FakeDocRepo(StoredDocumentAccessDto? doc) : IVerificationApplicantRepository
    {
        public Task<PersonalIdEditEligibility?> GetPersonalIdEditEligibilityAsync(Guid userId, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<Guid> FindEditablePersonalIdDraftIdAsync(Guid userId, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<SubmitPersonalIdPersistenceOutcome> SaveAndSubmitPersonalIdAsync(Guid requestId, Guid userId, Guid portalAccountId, PersonalIdUpsertFields fields, IReadOnlyList<PreparedVerificationDocument> uploadedDocuments, DateTimeOffset submittedAtUtc, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<MyPersonalIdVerificationDto> GetMyPersonalIdVerificationAsync(Guid userId, Guid portalAccountId, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<MyCompanyVerificationDto> GetMyCompanyVerificationAsync(Guid userId, Guid portalAccountId, bool isPersonalIdVerified, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<SubmitBundlePersistenceOutcome> SaveAndSubmitCompanyAsync(Guid userId, Guid portalAccountId, CompanyUpsertFields fields, IReadOnlyList<PreparedVerificationDocument> uploadedDocuments, DateTimeOffset submittedAtUtc, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<MyDriverVerificationDto> GetMyDriverVerificationAsync(Guid userId, Guid portalAccountId, bool isAlreadyVerified, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<SubmitBundlePersistenceOutcome> SaveAndSubmitDriverAsync(Guid userId, Guid portalAccountId, bool isAlreadyVerified, PersonalIdUpsertFields? idFields, DriverUpsertFields driverFields, IReadOnlyList<PreparedVerificationDocument> idDocuments, IReadOnlyList<PreparedVerificationDocument> driverDocuments, DateTimeOffset submittedAtUtc, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<MyPartnerVerificationDto> GetMyPartnerVerificationAsync(Guid userId, Guid portalAccountId, bool isAlreadyVerified, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<SubmitBundlePersistenceOutcome> SaveAndSubmitPartnerAsync(Guid userId, Guid portalAccountId, bool isAlreadyVerified, PersonalIdUpsertFields? idFields, CompanyUpsertFields companyFields, IReadOnlyList<PreparedVerificationDocument> idDocuments, IReadOnlyList<PreparedVerificationDocument> companyDocuments, DateTimeOffset submittedAtUtc, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<StoredDocumentAccessDto?> GetStoredDocumentForAccessAsync(Guid requestId, string documentType, CancellationToken cancellationToken) => Task.FromResult(doc);
        public Task<StoredDocumentAccessDto?> GetStoredDocumentByIdAsync(Guid attachmentId, CancellationToken cancellationToken) => Task.FromResult(doc);
    }

    private sealed class FakeDocStorage : IFileStorageService
    {
        public int MaxFileSizeBytes => 1024;
        public bool IsAllowedDocumentPayload(ReadOnlySpan<byte> content, string declaredMimeType, out string normalizedMimeType, out string extension)
        {
            normalizedMimeType = "image/jpeg";
            extension = ".jpg";
            return true;
        }
        public Task<StoredFileDescriptor> SaveVerificationDocumentAsync(Guid userId, Guid requestId, string documentType, string declaredMimeType, ReadOnlyMemory<byte> content, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<RetrievedFileStream?> OpenReadAsync(string storageKey, CancellationToken cancellationToken)
            => Task.FromResult<RetrievedFileStream?>(new RetrievedFileStream(new MemoryStream([1, 2, 3]), "image/jpeg", "id.jpg"));
        public Task DeleteIfExistsAsync(string storageKey, CancellationToken cancellationToken) => Task.CompletedTask;
    }

    private sealed class FakeStorageService : IFileStorageService
    {
        public int MaxFileSizeBytes => 15 * 1024 * 1024;
        public bool IsAllowedDocumentPayload(ReadOnlySpan<byte> content, string declaredMimeType, out string normalizedMimeType, out string extension)
        {
            normalizedMimeType = "image/jpeg";
            extension = ".jpg";
            return true;
        }
        public Task<StoredFileDescriptor> SaveVerificationDocumentAsync(Guid userId, Guid requestId, string documentType, string declaredMimeType, ReadOnlyMemory<byte> content, CancellationToken cancellationToken)
            => Task.FromResult(new StoredFileDescriptor("key", "image/jpeg", 10));
        public Task<RetrievedFileStream?> OpenReadAsync(string storageKey, CancellationToken cancellationToken) => Task.FromResult<RetrievedFileStream?>(null);
        public Task DeleteIfExistsAsync(string storageKey, CancellationToken cancellationToken) => Task.CompletedTask;
    }

    [Fact]
    public async Task VerificationAuditEventsHandler_ClampsPageAndPageSize_AndReturnsPaginationMeta()
    {
        var repo = new FakeVerificationRepository();
        var handler = new VerificationAuditEventsHandler(repo);
        var ct = TestContext.Current.CancellationToken;

        var res = await handler.ListAsync(RequestId, page: 0, pageSize: 250, ct);
        Assert.True(res.IsSuccess);
        Assert.Equal(1, repo.LastAuditPage);
        Assert.Equal(100, repo.LastAuditPageSize);
        Assert.Equal(1, res.Value.Pagination.Page);
        Assert.Equal(100, res.Value.Pagination.PageSize);
        Assert.Equal(0, res.Value.Pagination.TotalCount);
        Assert.False(res.Value.Pagination.HasNextPage);

        var minRes = await handler.ListAsync(RequestId, page: -3, pageSize: 0, ct);
        Assert.True(minRes.IsSuccess);
        Assert.Equal(1, repo.LastAuditPage);
        Assert.Equal(1, repo.LastAuditPageSize);
    }

    private sealed class FakeVerificationRepository :
        IVerificationApplicantRepository,
        IVerificationQueueRepository,
        IVerificationDecisionRepository
    {
        public PersonalIdEditEligibility? Eligibility { get; init; }
        public AdminVerificationRequestRecord? SingleRecord { get; init; }
        public (int Available, int Mine, int Team, int Rejected) Counts { get; init; }
        public bool SaveCalled { get; private set; }
        public bool LastIgnoreMaxLimit { get; private set; }
        public bool ReturnCalled { get; private set; }
        public string? ForcePickErrorCode { get; init; }

        public Task<PersonalIdEditEligibility?> GetPersonalIdEditEligibilityAsync(Guid userId, CancellationToken cancellationToken)
            => Task.FromResult(Eligibility);

        public Task<Guid> FindEditablePersonalIdDraftIdAsync(Guid userId, CancellationToken cancellationToken)
            => Task.FromResult(RequestId);

        public Task<SubmitPersonalIdPersistenceOutcome> SaveAndSubmitPersonalIdAsync(Guid requestId, Guid userId, Guid portalAccountId, PersonalIdUpsertFields fields, IReadOnlyList<PreparedVerificationDocument> uploadedDocuments, DateTimeOffset submittedAtUtc, CancellationToken cancellationToken)
        {
            SaveCalled = true;
            return Task.FromResult(new SubmitPersonalIdPersistenceOutcome(true, null, requestId, []));
        }

        public Task<MyPersonalIdVerificationDto> GetMyPersonalIdVerificationAsync(Guid userId, Guid portalAccountId, CancellationToken cancellationToken)
            => Task.FromResult(new MyPersonalIdVerificationDto(RequestId, "SUBMITTED", 1, DateTimeOffset.UtcNow, null, null, false, true, null, []));

        public Task<MyCompanyVerificationDto> GetMyCompanyVerificationAsync(Guid userId, Guid portalAccountId, bool isPersonalIdVerified, CancellationToken cancellationToken)
            => Task.FromResult(new MyCompanyVerificationDto(null, "NOT_SUBMITTED", 0, null, null, null, false, isPersonalIdVerified, isPersonalIdVerified, null, []));

        public Task<SubmitBundlePersistenceOutcome> SaveAndSubmitCompanyAsync(Guid userId, Guid portalAccountId, CompanyUpsertFields fields, IReadOnlyList<PreparedVerificationDocument> uploadedDocuments, DateTimeOffset submittedAtUtc, CancellationToken cancellationToken)
            => Task.FromResult(new SubmitBundlePersistenceOutcome(true, null, RequestId, null, null, []));

        public Task<MyDriverVerificationDto> GetMyDriverVerificationAsync(Guid userId, Guid portalAccountId, bool isAlreadyVerified, CancellationToken cancellationToken)
            => Task.FromResult(new MyDriverVerificationDto(null, null, null, "NOT_SUBMITTED", 0, null, null, null, false, true, isAlreadyVerified, null, null, []));

        public Task<SubmitBundlePersistenceOutcome> SaveAndSubmitDriverAsync(Guid userId, Guid portalAccountId, bool isAlreadyVerified, PersonalIdUpsertFields? idFields, DriverUpsertFields driverFields, IReadOnlyList<PreparedVerificationDocument> idDocuments, IReadOnlyList<PreparedVerificationDocument> driverDocuments, DateTimeOffset submittedAtUtc, CancellationToken cancellationToken)
            => Task.FromResult(new SubmitBundlePersistenceOutcome(true, null, RequestId, null, null, []));

        public Task<MyPartnerVerificationDto> GetMyPartnerVerificationAsync(Guid userId, Guid portalAccountId, bool isAlreadyVerified, CancellationToken cancellationToken)
            => Task.FromResult(new MyPartnerVerificationDto(null, null, null, "NOT_SUBMITTED", 0, null, null, null, false, true, isAlreadyVerified, null, null, []));

        public Task<SubmitBundlePersistenceOutcome> SaveAndSubmitPartnerAsync(Guid userId, Guid portalAccountId, bool isAlreadyVerified, PersonalIdUpsertFields? idFields, CompanyUpsertFields companyFields, IReadOnlyList<PreparedVerificationDocument> idDocuments, IReadOnlyList<PreparedVerificationDocument> companyDocuments, DateTimeOffset submittedAtUtc, CancellationToken cancellationToken)
            => Task.FromResult(new SubmitBundlePersistenceOutcome(true, null, RequestId, null, null, []));

        public Task<StoredDocumentAccessDto?> GetStoredDocumentForAccessAsync(Guid requestId, string documentType, CancellationToken cancellationToken)
            => Task.FromResult<StoredDocumentAccessDto?>(null);

        public Task<StoredDocumentAccessDto?> GetStoredDocumentByIdAsync(Guid attachmentId, CancellationToken cancellationToken)
            => Task.FromResult<StoredDocumentAccessDto?>(null);

        public Task<(int AvailableCount, int MyActiveCount, int TeamActiveCount, int RejectedCount)> GetAdminQueueCountsAsync(
            Guid callerStaffId,
            bool applyCooldownFilter,
            IReadOnlyCollection<Guid> superAdminStaffIds,
            CancellationToken cancellationToken)
            => Task.FromResult(Counts);

        public Task<IReadOnlyList<AdminQueueNoticeDto>> ListPendingStaffNoticesAsync(Guid staffId, CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyList<AdminQueueNoticeDto>>([]);

        public Task AcknowledgeStaffNoticeAsync(Guid staffId, Guid requestId, CancellationToken cancellationToken)
            => Task.CompletedTask;

        public Task<(IReadOnlyList<AdminVerificationRequestRecord> Items, int TotalCount)> ListAdminVerificationRequestsAsync(
            string? statusFilter,
            string? requestTypeFilter,
            string? scopeFilter,
            string? pathwayFilter,
            Guid callerStaffId,
            bool canManageQueue,
            IReadOnlyCollection<Guid> superAdminStaffIds,
            int page,
            int pageSize,
            CancellationToken cancellationToken)
            => Task.FromResult<(IReadOnlyList<AdminVerificationRequestRecord>, int)>((SingleRecord is null ? [] : [SingleRecord], SingleRecord is null ? 0 : 1));

        public Task<AdminVerificationRequestRecord?> GetAdminVerificationRequestByIdAsync(Guid requestId, CancellationToken cancellationToken)
            => Task.FromResult(SingleRecord);

        public Task<QueueOperationOutcome> PickRequestAtomicAsync(Guid requestId, Guid staffId, int timeoutMinutes, int maxActiveAssignments, bool ignoreMaxLimit, CancellationToken cancellationToken)
        {
            LastIgnoreMaxLimit = ignoreMaxLimit;
            if (!string.IsNullOrWhiteSpace(ForcePickErrorCode))
            {
                return Task.FromResult(new QueueOperationOutcome(false, ForcePickErrorCode, null));
            }
            return Task.FromResult(new QueueOperationOutcome(true, null, SingleRecord));
        }

        public Task<QueueOperationOutcome> ReturnRequestToQueueAtomicAsync(Guid requestId, Guid actorStaffId, int? expectedAssignmentVersion, CancellationToken cancellationToken)
        {
            ReturnCalled = true;
            return Task.FromResult(new QueueOperationOutcome(true, null, SingleRecord));
        }

        public Task<QueueOperationOutcome> TakeoverRequestAtomicAsync(Guid requestId, Guid actorStaffId, int timeoutMinutes, int maxActiveAssignments, bool ignoreMaxLimit, int cooldownMinutes, CancellationToken cancellationToken)
            => Task.FromResult(new QueueOperationOutcome(true, null, SingleRecord));

        public Task<CloseVerificationOutcome> CloseRequestAtomicAsync(Guid requestId, Guid actorStaffId, string? closureReason, int? expectedAssignmentVersion, CancellationToken cancellationToken)
            => Task.FromResult(new CloseVerificationOutcome(true, null));

        public Task<DecideDossierOutcome> DecideDossierAtomicAsync(
            Guid requestId,
            Guid staffId,
            IReadOnlyList<AdminSectionDecisionInput> sectionDecisions,
            int? expectedAssignmentVersion,
            CancellationToken cancellationToken)
        {
            var hasReject = sectionDecisions.Any(d => string.Equals(d.Decision, "REJECT", StringComparison.OrdinalIgnoreCase));
            var hasApprove = sectionDecisions.Any(d => string.Equals(d.Decision, "APPROVE", StringComparison.OrdinalIgnoreCase));
            var dossierStatus = hasApprove && hasReject ? "PARTIALLY_REJECTED" : hasReject ? "REJECTED" : "APPROVED";
            var accountStatus = dossierStatus == "APPROVED" ? "VERIFIED" : "REJECTED";
            return Task.FromResult(new DecideDossierOutcome(true, null, requestId, dossierStatus, accountStatus, Guid.NewGuid(), null, null, null, null));
        }

        public Task<int> ReleaseStaffAssignmentsAsync(Guid staffId, CancellationToken cancellationToken) => Task.FromResult(0);

        public Task<IReadOnlyList<RejectionReasonDto>> ListRejectionReasonsAsync(bool activeOnly, CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyList<RejectionReasonDto>>([]);

        public Task<RejectionReasonDto?> UpsertRejectionReasonAsync(UpsertRejectionReasonRequest request, CancellationToken cancellationToken)
            => Task.FromResult<RejectionReasonDto?>(new RejectionReasonDto(request.Code, request.TitleAr, request.TitleEn, request.DescriptionAr, request.DescriptionEn, request.DefaultRejectType, request.ApplicableSections, request.IsActive, request.SortOrder));

        public int LastAuditPage { get; private set; }
        public int LastAuditPageSize { get; private set; }

        public Task<(IReadOnlyList<VerificationAuditEventDto> Items, int TotalCount)> ListAuditEventsAsync(
            Guid requestId,
            int page,
            int pageSize,
            CancellationToken cancellationToken)
        {
            LastAuditPage = page;
            LastAuditPageSize = pageSize;
            return Task.FromResult<(IReadOnlyList<VerificationAuditEventDto>, int)>(([], 0));
        }
    }
}
