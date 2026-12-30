using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Profiles.Application.Abstractions;
using Hamoola.Modules.Profiles.Application.Features.Admin;
using Hamoola.Modules.Profiles.Domain;
using Xunit;

namespace Hamoola.UnitTests.Profiles;

public sealed class ProfilesAdminHandlersTests
{
    [Fact]
    public void ExpiryRadarCalculator_ComputesValidExpiringSoonAndExpiredCorrectly()
    {
        var today = new DateOnly(2026, 5, 1);

        Assert.Equal(ExpiryRadarCalculator.Valid, ExpiryRadarCalculator.CalculateStatus(null, today, 30));
        Assert.Equal(ExpiryRadarCalculator.Valid, ExpiryRadarCalculator.CalculateStatus(new DateOnly(2026, 6, 1), today, 30));
        Assert.Equal(ExpiryRadarCalculator.ExpiringSoon, ExpiryRadarCalculator.CalculateStatus(new DateOnly(2026, 5, 31), today, 30));
        Assert.Equal(ExpiryRadarCalculator.ExpiringSoon, ExpiryRadarCalculator.CalculateStatus(today, today, 30));
        Assert.Equal(ExpiryRadarCalculator.Expired, ExpiryRadarCalculator.CalculateStatus(new DateOnly(2026, 4, 30), today, 30));
        Assert.Equal(ExpiryRadarCalculator.ExpiringSoon, ExpiryRadarCalculator.CalculateStatus(new DateOnly(2026, 5, 10), today, 15));
    }

    [Fact]
    public async Task ListDriversForAdminHandler_NormalizesFiltersAndEnrichesStaffAndIdentity()
    {
        var userId = Guid.CreateVersion7();
        var staffId = Guid.CreateVersion7();
        var driverId = Guid.CreateVersion7();
        var queries = new SpyProfilesQueries(userId, staffId, driverId, Guid.CreateVersion7());
        var handler = new ListDriversForAdminHandler(
            queries,
            new StubIdentityReader(userId),
            new StubStaffSummaryReader(staffId),
            new StubSystemSettingsReader(15));

        var result = await handler.HandleAsync(
            page: 0,
            pageSize: 500,
            search: "  771234567  ",
            status: "active",
            expiryStatus: "expiring_soon",
            driverType: "independent",
            TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.NotNull(queries.LastDriversFilter);
        Assert.Equal(1, queries.LastDriversFilter!.Page);
        Assert.Equal(PaginationMeta.MaxPageSize, queries.LastDriversFilter.PageSize);
        Assert.Equal("771234567", queries.LastDriversFilter.Search);
        Assert.Equal("ACTIVE", queries.LastDriversFilter.Status);
        Assert.Equal("EXPIRING_SOON", queries.LastDriversFilter.ExpiryStatus);
        Assert.Equal("INDEPENDENT", queries.LastDriversFilter.DriverType);
        Assert.Equal(15, queries.LastAlertDays);

        var item = Assert.Single(result.Value.Items);
        Assert.Equal("EMP-099", item.ApprovedByStaffCode);
        Assert.Equal("Sara Reviewer", item.ApprovedByStaffName);
        Assert.Equal("HML-CUS-00042", item.CustomerCode);
        Assert.Equal("771234567", item.PhoneNumber);
    }

    [Fact]
    public async Task ListPartnersForAdminHandler_ReturnsPagedPartnersWithStaffName()
    {
        var userId = Guid.CreateVersion7();
        var staffId = Guid.CreateVersion7();
        var partnerId = Guid.CreateVersion7();
        var queries = new SpyProfilesQueries(userId, staffId, Guid.CreateVersion7(), partnerId);
        var handler = new ListPartnersForAdminHandler(
            queries,
            new StubIdentityReader(userId),
            new StubStaffSummaryReader(staffId),
            new StubSystemSettingsReader(30));

        var result = await handler.HandleAsync(
            page: 2,
            pageSize: 10,
            search: null,
            status: "SUSPENDED",
            expiryStatus: "EXPIRED",
            TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.NotNull(queries.LastPartnersFilter);
        Assert.Equal(2, queries.LastPartnersFilter!.Page);
        Assert.Equal(10, queries.LastPartnersFilter.PageSize);
        Assert.Equal("SUSPENDED", queries.LastPartnersFilter.Status);
        Assert.Equal("EXPIRED", queries.LastPartnersFilter.ExpiryStatus);
        var item = Assert.Single(result.Value.Items);
        Assert.Equal("EMP-099", item.ApprovedByStaffCode);
        Assert.Equal("Sara Reviewer", item.ApprovedByStaffName);
    }

    [Fact]
    public async Task DetailHandlers_ReturnNotFoundForEmptyGuid()
    {
        var queries = new SpyProfilesQueries(Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7());
        var identity = new StubIdentityReader(Guid.Empty);
        var staff = new StubStaffSummaryReader(Guid.Empty);
        var settings = new StubSystemSettingsReader(30);

        var shipperResult = await new GetShipperDetailForAdminHandler(queries, identity, staff, settings)
            .HandleAsync(Guid.Empty, TestContext.Current.CancellationToken);
        var driverResult = await new GetDriverDetailForAdminHandler(queries, identity, staff, settings)
            .HandleAsync(Guid.Empty, TestContext.Current.CancellationToken);
        var partnerResult = await new GetPartnerDetailForAdminHandler(queries, identity, staff, settings)
            .HandleAsync(Guid.Empty, TestContext.Current.CancellationToken);

        Assert.True(shipperResult.IsFailure);
        Assert.Equal(ProfilesErrors.ShipperNotFound, shipperResult.Error.Code);
        Assert.True(driverResult.IsFailure);
        Assert.Equal(ProfilesErrors.DriverNotFound, driverResult.Error.Code);
        Assert.True(partnerResult.IsFailure);
        Assert.Equal(ProfilesErrors.PartnerNotFound, partnerResult.Error.Code);
    }

    [Fact]
    public async Task UpdateProfileOperationalStatusHandler_ValidatesReasonRowVersionAndWritesAudit()
    {
        var profileId = Guid.CreateVersion7();
        var staffId = Guid.CreateVersion7();
        var store = new FakeProfilesCommandStore(OperationalStatusUpdateOutcomeKind.Updated, "8812");
        var audit = new SpyStaffAuditWriter();
        var handler = new UpdateProfileOperationalStatusHandler(store, audit);

        var missingReason = await handler.HandleAsync(
            "drivers",
            profileId,
            new UpdateOperationalStatusRequest("SUSPENDED", "   ", "7635"),
            staffId,
            TestContext.Current.CancellationToken);
        Assert.True(missingReason.IsFailure);
        Assert.Equal(ProfilesErrors.OperationalStatusReasonRequired, missingReason.Error.Code);

        var badRowVersion = await handler.HandleAsync(
            "drivers",
            profileId,
            new UpdateOperationalStatusRequest("SUSPENDED", "Expired license", "not-a-uint"),
            staffId,
            TestContext.Current.CancellationToken);
        Assert.True(badRowVersion.IsFailure);
        Assert.Equal(ProfilesErrors.OperationalStatusRowVersionInvalid, badRowVersion.Error.Code);

        var suspendOk = await handler.HandleAsync(
            "drivers",
            profileId,
            new UpdateOperationalStatusRequest("SUSPENDED", "Expired license", "7635"),
            staffId,
            TestContext.Current.CancellationToken);
        Assert.True(suspendOk.IsSuccess);
        Assert.Equal("SUSPENDED", suspendOk.Value.OperationalStatus);
        Assert.Equal("Expired license", suspendOk.Value.StatusReason);
        Assert.Equal("8812", suspendOk.Value.RowVersion);
        Assert.Single(audit.Entries);
        Assert.Equal("PROFILES_DRIVER_STATUS_SUSPENDED", audit.Entries[0].ActionCode);
        Assert.Equal("drivers", audit.Entries[0].TargetTable);
        Assert.Equal("profiles.manage", audit.Entries[0].PermissionUsed);

        // Activating clears DB status_reason (per chk_*_status_reason) while preserving audit reason.
        var activateOk = await handler.HandleAsync(
            "partners",
            profileId,
            new UpdateOperationalStatusRequest("ACTIVE", "Documents renewed", "8812"),
            staffId,
            TestContext.Current.CancellationToken);
        Assert.True(activateOk.IsSuccess);
        Assert.Null(store.LastStatusReason);
        Assert.Null(activateOk.Value.StatusReason);
        Assert.Equal("Documents renewed", audit.Entries[1].Reason);
    }

    [Fact]
    public async Task UpdateProfileOperationalStatusHandler_ReturnsConflictOnStaleRowVersion()
    {
        var store = new FakeProfilesCommandStore(OperationalStatusUpdateOutcomeKind.ConcurrencyConflict, null);
        var audit = new SpyStaffAuditWriter();
        var handler = new UpdateProfileOperationalStatusHandler(store, audit);

        var result = await handler.HandleAsync(
            "shippers",
            Guid.CreateVersion7(),
            new UpdateOperationalStatusRequest("REVOKED", "Compliance violation", "7635"),
            Guid.CreateVersion7(),
            TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(ErrorKind.Conflict, result.Error.Kind);
        Assert.Equal(ProfilesErrors.OperationalStatusConcurrencyConflict, result.Error.Code);
        Assert.Empty(audit.Entries);
    }

    [Theory]
    [InlineData(OperationalStatusUpdateOutcomeKind.ParentUserBlocked, ProfilesErrors.OperationalStatusParentUserBlocked)]
    [InlineData(OperationalStatusUpdateOutcomeKind.ParentUserLockedForActivation, ProfilesErrors.OperationalStatusParentUserLocked)]
    [InlineData(OperationalStatusUpdateOutcomeKind.NoOpTransition, ProfilesErrors.OperationalStatusNoOpTransition)]
    [InlineData(OperationalStatusUpdateOutcomeKind.InvalidTransitionRevokedToSuspended, ProfilesErrors.OperationalStatusRevokedToSuspendedNotAllowed)]
    public async Task UpdateProfileOperationalStatusHandler_MapsConflictOutcomesWithoutAudit(
        OperationalStatusUpdateOutcomeKind outcome,
        string expectedErrorCode)
    {
        var store = new FakeProfilesCommandStore(outcome, null);
        var audit = new SpyStaffAuditWriter();
        var handler = new UpdateProfileOperationalStatusHandler(store, audit);

        var result = await handler.HandleAsync(
            "shippers",
            Guid.CreateVersion7(),
            new UpdateOperationalStatusRequest("SUSPENDED", "Guard check", "7635"),
            Guid.CreateVersion7(),
            TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(ErrorKind.Conflict, result.Error.Kind);
        Assert.Equal(expectedErrorCode, result.Error.Code);
        Assert.Empty(audit.Entries);
    }

    [Fact]
    public async Task UpdateProfileOperationalStatusHandler_MapsSuperAdminRequiredToForbiddenAndForwardsFlag()
    {
        var forbiddenStore = new FakeProfilesCommandStore(OperationalStatusUpdateOutcomeKind.SuperAdminRequiredForRestore, null);
        var audit = new SpyStaffAuditWriter();
        var forbiddenHandler = new UpdateProfileOperationalStatusHandler(forbiddenStore, audit);

        var forbiddenResult = await forbiddenHandler.HandleAsync(
            "shippers",
            Guid.CreateVersion7(),
            new UpdateOperationalStatusRequest("ACTIVE", "Restore attempt", "7635"),
            Guid.CreateVersion7(),
            TestContext.Current.CancellationToken,
            isSuperAdmin: false);

        Assert.True(forbiddenResult.IsFailure);
        Assert.Equal(ErrorKind.Forbidden, forbiddenResult.Error.Kind);
        Assert.Equal(ProfilesErrors.OperationalStatusSuperAdminRequired, forbiddenResult.Error.Code);
        Assert.False(forbiddenStore.LastIsSuperAdmin);
        Assert.Empty(audit.Entries);

        var successStore = new FakeProfilesCommandStore(OperationalStatusUpdateOutcomeKind.Updated, "9001");
        var successHandler = new UpdateProfileOperationalStatusHandler(successStore, audit);
        var successResult = await successHandler.HandleAsync(
            "shippers",
            Guid.CreateVersion7(),
            new UpdateOperationalStatusRequest("ACTIVE", "SuperAdmin restore", "7635"),
            Guid.CreateVersion7(),
            TestContext.Current.CancellationToken,
            isSuperAdmin: true);

        Assert.True(successResult.IsSuccess);
        Assert.True(successStore.LastIsSuperAdmin);
        Assert.Single(audit.Entries);
    }

    [Fact]
    public async Task ListShippersForAdminHandler_NormalizesShipperTypeFilter()
    {
        var userId = Guid.CreateVersion7();
        var staffId = Guid.CreateVersion7();
        var queries = new SpyProfilesQueries(userId, staffId, Guid.CreateVersion7(), Guid.CreateVersion7());
        var handler = new ListShippersForAdminHandler(
            queries,
            new StubIdentityReader(userId),
            new StubStaffSummaryReader(staffId),
            new StubSystemSettingsReader(30));

        await handler.HandleAsync(1, 20, null, null, null, "business", TestContext.Current.CancellationToken);
        Assert.Equal("BUSINESS", queries.LastShippersFilter?.ShipperType);

        await handler.HandleAsync(1, 20, null, null, null, "ALL", TestContext.Current.CancellationToken);
        Assert.Null(queries.LastShippersFilter?.ShipperType);
    }

    [Fact]
    public async Task GetAdminProfilesSummaryHandler_UsesAlertDaysFromSettings()
    {
        var queries = new SpyProfilesQueries(Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7());
        var handler = new GetAdminProfilesSummaryHandler(queries, new StubSystemSettingsReader(21));

        var result = await handler.HandleAsync(TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.Equal(21, queries.LastAlertDays);
        Assert.Equal(3, result.Value.AllProfilesCount);
        Assert.Equal(1, result.Value.ExpiryCounts.Shippers.Valid);
    }

    [Fact]
    public async Task ListUnifiedDirectoryForAdminHandler_DefaultsPageSizeTo18AndEnrichesPhone()
    {
        var userId = Guid.CreateVersion7();
        var staffId = Guid.CreateVersion7();
        var queries = new SpyProfilesQueries(userId, staffId, Guid.CreateVersion7(), Guid.CreateVersion7());
        var handler = new ListUnifiedDirectoryForAdminHandler(
            queries,
            new StubIdentityReader(userId),
            new StubSystemSettingsReader(30));

        var result = await handler.HandleAsync(
            page: null,
            pageSize: null,
            search: "  test  ",
            category: "shippers",
            status: "active",
            expiryStatus: "valid",
            TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.NotNull(queries.LastUnifiedFilter);
        Assert.Equal(1, queries.LastUnifiedFilter!.Page);
        Assert.Equal(18, queries.LastUnifiedFilter.PageSize);
        Assert.Equal("test", queries.LastUnifiedFilter.Search);
        Assert.Equal("SHIPPERS", queries.LastUnifiedFilter.Category);
        Assert.Equal("ACTIVE", queries.LastUnifiedFilter.Status);
        Assert.Equal("VALID", queries.LastUnifiedFilter.ExpiryStatus);

        var item = Assert.Single(result.Value.Items);
        Assert.Equal("771234567", item.Phone);
        Assert.Equal("HML-CUS-00042", item.CustomerCode);
        Assert.Equal("+967", item.CountryCode);

        await handler.HandleAsync(1, 500, null, "ALL", null, null, TestContext.Current.CancellationToken);
        Assert.Equal(100, queries.LastUnifiedFilter!.PageSize);
        Assert.Null(queries.LastUnifiedFilter.Category);
    }

    [Fact]
    public async Task ListUnifiedDirectoryForAdminHandler_HydratesMissingCustomerCodeAndCountryCodeWhenPhonePresent()
    {
        var userId = Guid.CreateVersion7();
        var staffId = Guid.CreateVersion7();
        var queries = new SpyProfilesQueries(userId, staffId, Guid.CreateVersion7(), Guid.CreateVersion7())
        {
            UnifiedPhoneOverride = "770000111"
        };
        var handler = new ListUnifiedDirectoryForAdminHandler(
            queries,
            new StubIdentityReader(userId),
            new StubSystemSettingsReader(30));

        var result = await handler.HandleAsync(1, 18, null, null, null, null, TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        var item = Assert.Single(result.Value.Items);
        Assert.Equal("770000111", item.Phone);
        Assert.Equal("HML-CUS-00042", item.CustomerCode);
        Assert.Equal("+967", item.CountryCode);
    }

    private sealed class SpyProfilesQueries(Guid userId, Guid staffId, Guid driverId, Guid partnerId) : IProfilesQueries
    {
        public AdminShippersListFilter? LastShippersFilter { get; private set; }
        public AdminDriversListFilter? LastDriversFilter { get; private set; }
        public AdminProfilesListFilter? LastPartnersFilter { get; private set; }
        public AdminUnifiedDirectoryFilter? LastUnifiedFilter { get; private set; }
        public int LastAlertDays { get; private set; }
        public string? UnifiedPhoneOverride { get; init; }

        public Task<PagedProfilesResponseDto<AdminShipperListItemDto>> ListShippersPagedAsync(
            AdminShippersListFilter filter,
            DateOnly todayUtc,
            int alertDays,
            CancellationToken cancellationToken)
        {
            LastShippersFilter = filter;
            LastAlertDays = alertDays;
            return Task.FromResult(new PagedProfilesResponseDto<AdminShipperListItemDto>(
                [],
                new AdminProfilesPaginationDto(filter.Page, filter.PageSize, 0, false)));
        }

        public Task<AdminShipperListItemDto?> GetShipperByIdAsync(Guid shipperId, DateOnly todayUtc, int alertDays, CancellationToken cancellationToken) =>
            Task.FromResult<AdminShipperListItemDto?>(null);

        public Task<PagedProfilesResponseDto<AdminDriverListItemDto>> ListDriversPagedAsync(
            AdminDriversListFilter filter,
            DateOnly todayUtc,
            int alertDays,
            CancellationToken cancellationToken)
        {
            LastDriversFilter = filter;
            LastAlertDays = alertDays;
            var dto = new AdminDriverListItemDto(
                driverId,
                Guid.CreateVersion7(),
                userId,
                Guid.CreateVersion7(),
                "INDEPENDENT",
                "ACTIVE",
                null,
                "LIC-100",
                "HEAVY_TRANSPORT",
                new DateOnly(2026, 5, 10),
                "سالم",
                "عمر",
                "سعيد",
                "بامطرف",
                "سالم عمر سعيد بامطرف",
                "NATIONAL_ID",
                "YE",
                "0101010101",
                "عدن",
                new DateOnly(2021, 1, 1),
                new DateOnly(2029, 1, 1),
                "عدن",
                new DateOnly(1992, 3, 4),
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
                "EXPIRING_SOON",
                new DateOnly(2026, 5, 10),
                "102",
                [],
                []);
            return Task.FromResult(new PagedProfilesResponseDto<AdminDriverListItemDto>(
                [dto],
                new AdminProfilesPaginationDto(filter.Page, filter.PageSize, 1, false)));
        }

        public Task<AdminDriverListItemDto?> GetDriverByIdAsync(Guid id, DateOnly todayUtc, int alertDays, CancellationToken cancellationToken) =>
            Task.FromResult<AdminDriverListItemDto?>(null);

        public Task<PagedProfilesResponseDto<AdminPartnerListItemDto>> ListPartnersPagedAsync(
            AdminProfilesListFilter filter,
            DateOnly todayUtc,
            int alertDays,
            CancellationToken cancellationToken)
        {
            LastPartnersFilter = filter;
            LastAlertDays = alertDays;
            var dto = new AdminPartnerListItemDto(
                partnerId,
                Guid.CreateVersion7(),
                userId,
                Guid.CreateVersion7(),
                Guid.CreateVersion7(),
                "PRT-001",
                "TR-555",
                new DateOnly(2026, 4, 1),
                "SUSPENDED",
                "Expired permit",
                "شركة النقل السريع",
                "CR-888",
                new DateOnly(2027, 1, 1),
                "خالد",
                "ناصر",
                "حسن",
                "المري",
                "خالد ناصر حسن المري",
                "NATIONAL_ID",
                "YE",
                "0202020202",
                "صنعاء",
                new DateOnly(2020, 1, 1),
                new DateOnly(2028, 1, 1),
                "صنعاء",
                new DateOnly(1988, 6, 15),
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
                "EXPIRED",
                new DateOnly(2026, 4, 1),
                "205",
                [],
                [],
                []);
            return Task.FromResult(new PagedProfilesResponseDto<AdminPartnerListItemDto>(
                [dto],
                new AdminProfilesPaginationDto(filter.Page, filter.PageSize, 1, false)));
        }

        public Task<AdminPartnerListItemDto?> GetPartnerByIdAsync(Guid id, DateOnly todayUtc, int alertDays, CancellationToken cancellationToken) =>
            Task.FromResult<AdminPartnerListItemDto?>(null);

        public Task<AdminProfilesSummaryDto> GetAdminSummaryAsync(
            DateOnly todayUtc,
            int alertDays,
            CancellationToken cancellationToken)
        {
            LastAlertDays = alertDays;
            return Task.FromResult(new AdminProfilesSummaryDto(
                3,
                3,
                1,
                1,
                1,
                new CategoryExpirySummaryDto(
                    new ExpiryRadarCountsDto(1, 1, 1),
                    new ExpiryRadarCountsDto(1, 0, 0),
                    new ExpiryRadarCountsDto(0, 1, 0),
                    new ExpiryRadarCountsDto(0, 0, 1))));
        }

        public Task<PagedProfilesResponseDto<AdminUnifiedProfileItemDto>> ListUnifiedDirectoryPagedAsync(
            AdminUnifiedDirectoryFilter filter,
            DateOnly todayUtc,
            int alertDays,
            CancellationToken cancellationToken)
        {
            LastUnifiedFilter = filter;
            LastAlertDays = alertDays;
            var dto = new AdminUnifiedProfileItemDto(
                Guid.CreateVersion7(),
                "SHIPPER",
                "INDIVIDUAL",
                userId,
                Guid.CreateVersion7(),
                "أحمد علي",
                null,
                UnifiedPhoneOverride,
                "ACTIVE",
                "ACTIVE",
                "VALID",
                null,
                DateTimeOffset.UtcNow,
                "/api/v1/profiles/admin/shippers/test");
            return Task.FromResult(new PagedProfilesResponseDto<AdminUnifiedProfileItemDto>(
                [dto],
                new AdminProfilesPaginationDto(filter.Page, filter.PageSize, 1, false)));
        }

        public Task<StoredApprovedDocumentDto?> GetApprovedDocumentByIdAsync(Guid documentId, CancellationToken cancellationToken) =>
            Task.FromResult<StoredApprovedDocumentDto?>(null);
    }

    private sealed class FakeProfilesCommandStore(OperationalStatusUpdateOutcomeKind outcome, string? newRowVersion) : IProfilesCommandStore
    {
        public string? LastStatusReason { get; private set; }
        public bool LastIsSuperAdmin { get; private set; }

        public Task<OperationalStatusUpdateResult> UpdateOperationalStatusAsync(
            ProfileOperationalTarget target,
            Guid profileId,
            string operationalStatus,
            string? statusReason,
            uint expectedRowVersion,
            bool isSuperAdmin,
            CancellationToken cancellationToken)
        {
            LastStatusReason = statusReason;
            LastIsSuperAdmin = isSuperAdmin;
            return Task.FromResult(new OperationalStatusUpdateResult(outcome, newRowVersion, DateTimeOffset.UtcNow));
        }
    }

    private sealed class SpyStaffAuditWriter : IStaffAuditWriter
    {
        public List<StaffAuditEntry> Entries { get; } = [];

        public Task WriteAsync(StaffAuditEntry entry, CancellationToken cancellationToken)
        {
            Entries.Add(entry);
            return Task.CompletedTask;
        }
    }

    private sealed class StubIdentityReader(Guid expectedUserId) : IIdentityReader
    {
        public Task<IdentityUserSummary?> GetUserSummaryAsync(Guid userId, CancellationToken cancellationToken) =>
            Task.FromResult<IdentityUserSummary?>(null);

        public Task<IReadOnlyDictionary<Guid, IdentityUserSummary>> GetUserSummariesByIdsAsync(
            IReadOnlyCollection<Guid> userIds,
            CancellationToken cancellationToken)
        {
            IReadOnlyDictionary<Guid, IdentityUserSummary> dict = expectedUserId == Guid.Empty
                ? new Dictionary<Guid, IdentityUserSummary>()
                : new Dictionary<Guid, IdentityUserSummary>
                {
                    [expectedUserId] = new(
                        expectedUserId,
                        "HML-CUS-00042",
                        "+967",
                        "771234567",
                        "DRIVER",
                        "ACTIVE",
                        "سالم",
                        "عمر",
                        "سعيد",
                        "بامطرف",
                        true,
                        "ar")
                };
            return Task.FromResult(dict);
        }

        public Task<IdentityPortalAccountSummary?> GetPortalAccountSummaryAsync(Guid portalAccountId, CancellationToken cancellationToken) =>
            Task.FromResult<IdentityPortalAccountSummary?>(null);

        public Task<bool> IsActiveTransactionalPortalAsync(string portalCode, CancellationToken cancellationToken) => Task.FromResult(true);
        public Task<bool> IsActiveNationalityAsync(string nationalityCode, CancellationToken cancellationToken) => Task.FromResult(true);
    }

    private sealed class StubStaffSummaryReader(Guid expectedStaffId) : IStaffSummaryReader
    {
        public Task<IReadOnlyDictionary<Guid, string>> GetEmployeeCodesByIdsAsync(
            IReadOnlyCollection<Guid> staffIds,
            CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyDictionary<Guid, string>>(new Dictionary<Guid, string>());

        public Task<IReadOnlyDictionary<Guid, StaffDisplaySummary>> GetStaffDisplaySummariesByIdsAsync(
            IReadOnlyCollection<Guid> staffIds,
            CancellationToken cancellationToken)
        {
            IReadOnlyDictionary<Guid, StaffDisplaySummary> dict = expectedStaffId == Guid.Empty
                ? new Dictionary<Guid, StaffDisplaySummary>()
                : new Dictionary<Guid, StaffDisplaySummary>
                {
                    [expectedStaffId] = new(expectedStaffId, "EMP-099", "سارة المراجعة", "Sara Reviewer", false)
                };
            return Task.FromResult(dict);
        }

        public Task<bool> IsSuperAdminAsync(Guid staffId, CancellationToken cancellationToken) => Task.FromResult(false);
        public Task<IReadOnlySet<Guid>> GetSuperAdminStaffIdsAsync(CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlySet<Guid>>(new HashSet<Guid>());
    }

    private sealed class StubSystemSettingsReader(int alertDays) : ISystemSettingsReader
    {
        public Task<string?> GetRawValueAsync(string key, CancellationToken cancellationToken) => Task.FromResult<string?>(null);
        public Task<int> GetInt32Async(string key, int fallback, CancellationToken cancellationToken) => Task.FromResult(alertDays);
        public Task<IReadOnlyDictionary<string, string>> GetCategoryValuesAsync(string category, CancellationToken cancellationToken) =>
            Task.FromResult<IReadOnlyDictionary<string, string>>(new Dictionary<string, string>());
    }
}
