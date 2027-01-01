using System.Security.Claims;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Execution;
using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.BuildingBlocks.TransportRequests;
using Hamoola.Modules.Execution.Application.Abstractions;
using Hamoola.Modules.Execution.Application.Features.Execution;
using Hamoola.Modules.Execution.Domain.Assignments;
using Hamoola.Modules.Execution.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Hamoola.UnitTests.Execution;

public sealed class Task1ECapacityGuardTests
{
    private static readonly DateTimeOffset BaseStart = new(2027, 2, 1, 8, 0, 0, TimeSpan.Zero);

    [Fact]
    public void NormalizationAndWindowOverlap_FollowApproved24HourDefaultAndHalfOpenBoundaries()
    {
        // Plate normalization strips dashes/spaces, normalizes Arabic-Indic digits & alef forms.
        Assert.Equal("1440218", CapacityCommitment.NormalizePlate("14-40218"));
        Assert.Equal("1440218", CapacityCommitment.NormalizePlate(" 14  40218 "));
        Assert.Equal("1440218", CapacityCommitment.NormalizePlate("١٤-٤٠٢١٨"));
        Assert.Equal("ابج123", CapacityCommitment.NormalizePlate("أ ب ج - ١٢٣"));

        // Phone normalization keeps ASCII digits regardless of spaces, dashes, +, or Arabic-Indic digits.
        Assert.Equal("967771234567", CapacityCommitment.NormalizePhone("+967 771-234-567"));
        Assert.Equal("967771234567", CapacityCommitment.NormalizePhone("٩٦٧٧٧١٢٣٤٥٦٧"));

        // Default 24-hour window when end is null: overlaps at +23h, does NOT overlap at +24h.
        Assert.True(CapacityCommitment.WindowsOverlap(BaseStart, null, BaseStart.AddHours(23), BaseStart.AddHours(30)));
        Assert.False(CapacityCommitment.WindowsOverlap(BaseStart, null, BaseStart.AddHours(24), BaseStart.AddHours(30)));

        // Explicit back-to-back windows touching at boundary do NOT overlap.
        Assert.False(CapacityCommitment.WindowsOverlap(BaseStart, BaseStart.AddHours(6), BaseStart.AddHours(6), BaseStart.AddHours(12)));
        Assert.True(CapacityCommitment.WindowsOverlap(BaseStart, BaseStart.AddHours(6), BaseStart.AddHours(5).AddMinutes(59), BaseStart.AddHours(12)));
    }

    [Fact]
    public async Task AssignDriverAndVehicle_BlocksNormalizedPlatePhoneOverlaps_AllowsBackToBackAndSelfUpdate()
    {
        var connStr = TestDatabaseGuard.ResolveConnectionString();
        await using var db = CreateDb(connStr);

        var providerId = Guid.CreateVersion7();
        var ownerId = Guid.CreateVersion7();
        var userId = Guid.CreateVersion7();
        var createdAwardIds = new List<Guid>();

        try
        {
            var award1 = MakeAward(ownerId, providerId, "TransportPartner", "HML-1E-A1", BaseStart, BaseStart.AddHours(10));
            var award2 = MakeAward(ownerId, providerId, "TransportPartner", "HML-1E-A2", BaseStart.AddHours(4), BaseStart.AddHours(14));
            var award3 = MakeAward(ownerId, providerId, "TransportPartner", "HML-1E-A3", BaseStart.AddHours(10), BaseStart.AddHours(20));
            createdAwardIds.AddRange([award1.AwardId, award2.AwardId, award3.AwardId]);

            var marketplace = new StubMarketplaceGateway(award1, award2, award3);
            var svc = CreateExecutionService(db, new StubActor(userId, providerId, HamoolaActorRoles.PartnerDispatcher), marketplace);

            var req1 = MakeAssignRequest("أحمد صالح", "+967 771 234 567", "14-40218");
            var res1 = await svc.AssignDriverAndVehicleAsync(award1.LoadId, req1);
            Assert.True(res1.IsSuccess, res1.Error?.Code);

            // Self-update on same assignment does NOT block itself.
            var selfUpdate = await svc.AssignDriverAndVehicleAsync(award1.LoadId, req1 with { ExpectedVersion = res1.Value!.ConcurrencyVersion });
            Assert.True(selfUpdate.IsSuccess, selfUpdate.Error?.Code);

            // Overlapping trip with same plate (different formatting/Arabic-Indic) and different phone -> VehicleConflict.
            var plateConflict = await svc.AssignDriverAndVehicleAsync(
                award2.LoadId,
                MakeAssignRequest("سائق آخر", "+967 779 000 111", "١٤ ٤٠٢١٨"));
            Assert.False(plateConflict.IsSuccess);
            Assert.Equal(ErrorKind.Conflict, plateConflict.Error!.Kind);
            Assert.Equal("Execution.Capacity.VehicleConflict", plateConflict.Error.Code);
            Assert.Equal("HML-1E-A1", plateConflict.Error.Args![0]);

            // Overlapping trip with same phone (different formatting) and different plate -> DriverConflict.
            var driverConflict = await svc.AssignDriverAndVehicleAsync(
                award2.LoadId,
                MakeAssignRequest("أحمد صالح", "967-771-234-567", "14-99999"));
            Assert.False(driverConflict.IsSuccess);
            Assert.Equal("Execution.Capacity.DriverConflict", driverConflict.Error!.Code);

            // Overlapping trip with both same plate and phone -> VehicleAndDriverConflict.
            var bothConflict = await svc.AssignDriverAndVehicleAsync(
                award2.LoadId,
                MakeAssignRequest("أحمد صالح", "+967771234567", "14 40218"));
            Assert.False(bothConflict.IsSuccess);
            Assert.Equal("Execution.Capacity.VehicleAndDriverConflict", bothConflict.Error!.Code);

            // Overlapping trip with distinct driver & plate -> succeeds for fleet partner.
            var distinctOk = await svc.AssignDriverAndVehicleAsync(
                award2.LoadId,
                MakeAssignRequest("علي محمد", "+967 779 000 222", "14-88888"));
            Assert.True(distinctOk.IsSuccess, distinctOk.Error?.Code);

            // Back-to-back non-overlapping trip with SAME driver & plate -> succeeds.
            var backToBack = await svc.AssignDriverAndVehicleAsync(
                award3.LoadId,
                MakeAssignRequest("أحمد صالح", "+967 771 234 567", "14-40218"));
            Assert.True(backToBack.IsSuccess, backToBack.Error?.Code);
        }
        finally
        {
            await CleanupAwardsAsync(connStr, createdAwardIds);
        }
    }

    [Fact]
    public async Task CapacityGuard_BlocksSingleTruckIndependentDriver_AllowsFleetPartner_AndFreesOnReversal()
    {
        var connStr = TestDatabaseGuard.ResolveConnectionString();
        await using var db = CreateDb(connStr);

        var ownerId = Guid.CreateVersion7();
        var indepId = Guid.CreateVersion7();
        var partnerId = Guid.CreateVersion7();
        var awardIds = new List<Guid>();

        try
        {
            var guard = new CapacityCommitmentGuard(db, new SingleTruckFleetReader(), TimeProvider.System);

            var indepAward1 = MakeAward(ownerId, indepId, "IndependentDriver", "HML-1E-I1", BaseStart, null);
            var indepAward2 = MakeAward(ownerId, indepId, "IndependentDriver", "HML-1E-I2", BaseStart.AddHours(12), null);
            var fleetAward1 = MakeAward(ownerId, partnerId, "TransportPartner", "HML-1E-F1", BaseStart, null);
            var fleetAward2 = MakeAward(ownerId, partnerId, "TransportPartner", "HML-1E-F2", BaseStart.AddHours(2), null);
            awardIds.AddRange([indepAward1.AwardId, indepAward2.AwardId, fleetAward1.AwardId, fleetAward2.AwardId]);

            // Commit first award for IndependentDriver (24h default window since end is null).
            var c1 = await guard.CommitForFundedAwardAsync(ToCommitRequest(indepAward1, isShipperFacing: true));
            Assert.True(c1.IsSuccess, c1.Error?.Code);

            // Second overlapping award blocked: neutral code for shipper, specific code for carrier.
            var shipperCheck = await guard.CheckAvailabilityForAwardAsync(
                indepId, "IndependentDriver", null, indepAward2.PickupWindowStartUtc!.Value, null, isShipperFacingAction: true);
            Assert.False(shipperCheck.IsSuccess);
            Assert.Equal("Marketplace.Awards.ProviderTemporarilyUnavailable", shipperCheck.Error!.Code);

            var carrierCheck = await guard.CheckAvailabilityForAwardAsync(
                indepId, "IndependentDriver", null, indepAward2.PickupWindowStartUtc!.Value, null, isShipperFacingAction: false);
            Assert.False(carrierCheck.IsSuccess);
            Assert.Equal("Marketplace.Awards.ProviderCapacityConflict", carrierCheck.Error!.Code);

            // Reversing the first award releases the commitment and unblocks the driver.
            await guard.ReleaseForAwardAsync(indepAward1.AwardId, "ReleasedOnReversal", "SuperAdmin approved reversal", DateTimeOffset.UtcNow);

            var unblocked = await guard.CommitForFundedAwardAsync(ToCommitRequest(indepAward2, isShipperFacing: false));
            Assert.True(unblocked.IsSuccess, unblocked.Error?.Code);

            var releasedRow = await db.CapacityCommitments.AsNoTracking()
                .SingleAsync(c => c.AwardId == indepAward1.AwardId);
            Assert.Equal("ReleasedOnReversal", releasedRow.CommitmentStatus);
            Assert.NotNull(releasedRow.ReleasedAtUtc);

            // TransportPartner fleet accepts multiple overlapping awards at award time (enforced at PH06 assign).
            Assert.True((await guard.CommitForFundedAwardAsync(ToCommitRequest(fleetAward1, isShipperFacing: true))).IsSuccess);
            Assert.True((await guard.CommitForFundedAwardAsync(ToCommitRequest(fleetAward2, isShipperFacing: true))).IsSuccess);
        }
        finally
        {
            await CleanupAwardsAsync(connStr, awardIds);
        }
    }

    [Fact]
    public async Task AssignDriverAndVehicle_ConcurrentRaceOnSamePlate_AllowsExactlyOneUnderAdvisoryLock()
    {
        var connStr = TestDatabaseGuard.ResolveConnectionString();
        var ownerId = Guid.CreateVersion7();
        var providerId = Guid.CreateVersion7();
        var userId = Guid.CreateVersion7();
        var award1 = MakeAward(ownerId, providerId, "TransportPartner", "HML-1E-R1", BaseStart, BaseStart.AddHours(12));
        var award2 = MakeAward(ownerId, providerId, "TransportPartner", "HML-1E-R2", BaseStart.AddHours(2), BaseStart.AddHours(14));
        var awardIds = new[] { award1.AwardId, award2.AwardId };

        try
        {
            // Seed both assignments first so the race tests AssignDriverAndVehicleAsync itself.
            await using (var setupDb = CreateDb(connStr))
            {
                var setupGuard = new CapacityCommitmentGuard(setupDb, new SingleTruckFleetReader(), TimeProvider.System);
                Assert.True((await setupGuard.CommitForFundedAwardAsync(ToCommitRequest(award1, false))).IsSuccess);
                Assert.True((await setupGuard.CommitForFundedAwardAsync(ToCommitRequest(award2, false))).IsSuccess);
            }

            var marketplace = new StubMarketplaceGateway(award1, award2);

            var task1 = Task.Run(async () =>
            {
                await using var db1 = CreateDb(connStr);
                var svc1 = CreateExecutionService(db1, new StubActor(userId, providerId, HamoolaActorRoles.PartnerDispatcher), marketplace);
                return await svc1.AssignDriverAndVehicleAsync(award1.LoadId, MakeAssignRequest("سائق ١", "+967 770 111 111", "14-77777"));
            });

            var task2 = Task.Run(async () =>
            {
                await using var db2 = CreateDb(connStr);
                var svc2 = CreateExecutionService(db2, new StubActor(userId, providerId, HamoolaActorRoles.PartnerDispatcher), marketplace);
                return await svc2.AssignDriverAndVehicleAsync(award2.LoadId, MakeAssignRequest("سائق ٢", "+967 770 222 222", "14 77777"));
            });

            var results = await Task.WhenAll(task1, task2);
            var succeeded = results.Count(r => r.IsSuccess);
            var conflicts = results.Count(r => !r.IsSuccess && r.Error?.Code == "Execution.Capacity.VehicleConflict");

            Assert.Equal(1, succeeded);
            Assert.Equal(1, conflicts);
        }
        finally
        {
            await CleanupAwardsAsync(connStr, awardIds);
        }
    }

    private static ExecutionDbContext CreateDb(string connStr)
    {
        var opts = new DbContextOptionsBuilder<ExecutionDbContext>()
            .UseNpgsql(connStr)
            .UseSnakeCaseNamingConvention()
            .Options;
        return new ExecutionDbContext(opts);
    }

    private static TripExecutionService CreateExecutionService(
        ExecutionDbContext db,
        ICurrentActorContext actor,
        IMarketplaceExecutionGateway marketplace) =>
        new(
            db,
            actor,
            marketplace,
            new StubEscrowGateway(),
            new StubTransportGateway(),
            new StubGovernanceReader(),
            new StubAccountDisplayReader(),
            new SingleTruckFleetReader(),
            new StubFileStorage(),
            new StubOtpProtector(),
            TimeProvider.System);

    private static AwardExecutionContextDto MakeAward(
        Guid ownerId,
        Guid providerId,
        string providerType,
        string publicLoadNumber,
        DateTimeOffset pickupStart,
        DateTimeOffset? deliveryDeadline) => new(
            AwardId: Guid.CreateVersion7(),
            LoadId: Guid.CreateVersion7(),
            PublishingCycleId: Guid.CreateVersion7(),
            PublicLoadNumber: publicLoadNumber,
            OwnerAccountId: ownerId,
            WinningProviderAccountId: providerId,
            WinningProviderType: providerType,
            WinningVehicleId: null,
            AwardStatus: "ActiveEscrowFunded",
            EscrowOperationId: Guid.CreateVersion7(),
            AgreedFreightAmount: 100000m,
            OwnerFeeAmount: 0m,
            TotalOwnerEscrowAmount: 100000m,
            ProviderCommissionAmount: 5000m,
            EstimatedNetPayoutAmount: 95000m,
            CurrencyCode: "YER",
            PickupWindowStartUtc: pickupStart,
            DeliveryDeadlineUtc: deliveryDeadline,
            AwardedAtUtc: BaseStart,
            HasOpenDispute: false,
            HasActiveReversal: false);

    private static CapacityCommitOnAwardRequest ToCommitRequest(AwardExecutionContextDto award, bool isShipperFacing) =>
        new(
            AwardId: award.AwardId,
            LoadId: award.LoadId,
            EscrowOperationId: award.EscrowOperationId,
            OwnerAccountId: award.OwnerAccountId,
            ProviderAccountId: award.WinningProviderAccountId,
            ProviderType: award.WinningProviderType,
            PublicLoadNumber: award.PublicLoadNumber,
            VehicleId: null,
            PickupWindowStartUtc: award.PickupWindowStartUtc,
            DeliveryDeadlineUtc: award.DeliveryDeadlineUtc,
            AwardedAtUtc: BaseStart,
            IsShipperFacingAction: isShipperFacing);

    private static AssignDriverVehicleRequest MakeAssignRequest(string name, string phone, string plate) =>
        new(
            DriverId: null,
            DriverName: name,
            DriverPhone: phone,
            VehicleId: null,
            VehiclePlate: plate,
            TruckTypeId: null,
            Notes: null,
            VehicleRoadworthyConfirmed: true,
            CargoSpecMatchedConfirmed: true,
            PickupContactVerified: true,
            RouteDocumentsReady: true,
            DriverFitForDutyConfirmed: true,
            ExpectedVersion: null);

    private static async Task CleanupAwardsAsync(string connStr, IReadOnlyCollection<Guid> awardIds)
    {
        if (awardIds.Count == 0) return;

        // Note: load_execution_events has an append-only trigger, so we clean capacity_commitments
        // and leave test assignment/events intact ONLY if blocked by append-only trigger.
        await using var db = CreateDb(connStr);
        await db.CapacityCommitments.Where(c => awardIds.Contains(c.AwardId)).ExecuteDeleteAsync();
    }

    private sealed class StubActor(Guid userId, Guid accountId, string role) : ICurrentActorContext
    {
        public bool IsAuthenticated => true;
        public Guid? ActorUserId => userId;
        public Guid? AccountId => accountId;
        public string? ActorRole => role;
        public IReadOnlyCollection<string> Permissions => [];
        public string? PortalType => "PartnerWeb";
        public string? AccountStatus => "Active";
        public bool IsInRole(string r) => string.Equals(r, role, StringComparison.OrdinalIgnoreCase);
        public bool IsInAnyRole(params string[] roles) => roles.Any(IsInRole);
        public bool HasPermission(string permission) => false;
    }

    private sealed class SingleTruckFleetReader : IFleetResourceReader
    {
        public Task<ProviderFleetSnapshotDto> GetProviderFleetSnapshotAsync(Guid providerAccountId, CancellationToken ct = default) =>
            Task.FromResult(new ProviderFleetSnapshotDto(providerAccountId, "Test Carrier", false, [], []));
    }

    private sealed class StubMarketplaceGateway(params AwardExecutionContextDto[] awards) : IMarketplaceExecutionGateway
    {
        private readonly Dictionary<Guid, AwardExecutionContextDto> _byLoad = awards.ToDictionary(a => a.LoadId);
        private readonly Dictionary<Guid, AwardExecutionContextDto> _byAward = awards.ToDictionary(a => a.AwardId);
        public Task<AwardExecutionContextDto?> GetAwardContextByLoadAsync(Guid loadId, CancellationToken ct = default) =>
            Task.FromResult(_byLoad.GetValueOrDefault(loadId));
        public Task<AwardExecutionContextDto?> GetAwardContextByAwardIdAsync(Guid awardId, CancellationToken ct = default) =>
            Task.FromResult(_byAward.GetValueOrDefault(awardId));
        public Task<IReadOnlyList<AwardExecutionContextDto>> ListActiveFundedAwardsForProviderAsync(Guid providerAccountId, CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<AwardExecutionContextDto>>(_byLoad.Values.Where(a => a.WinningProviderAccountId == providerAccountId).ToList());
        public Task<Result> MarkAwardCompletedAsync(Guid awardId, DateTimeOffset completedAtUtc, CancellationToken ct = default) =>
            Task.FromResult(Result.Success());
    }

    private sealed class StubEscrowGateway : IFinanceEscrowGateway
    {
        public Task<Result<AwardEscrowHoldResult>> ExecuteAwardEscrowHoldAsync(ExecuteAwardEscrowHoldCommand command, CancellationToken ct = default) =>
            throw new NotSupportedException();
        public Task<Result<EscrowDispositionResult>> CreateEscrowDispositionAsync(CreateEscrowDispositionCommand command, CancellationToken ct = default) =>
            throw new NotSupportedException();
        public Task<Result> TriggerEscrowCompensationAsync(TriggerEscrowCompensationCommand command, CancellationToken ct = default) =>
            throw new NotSupportedException();
    }

    private sealed class StubTransportGateway : ITransportLoadOperationsGateway
    {
        public Task<IReadOnlyList<AdminLoadOperationSourceDto>> ListOperationalLoadsAsync(CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyList<AdminLoadOperationSourceDto>>([]);
        public Task<AdminLoadOperationSourceDto?> GetOperationalLoadByIdAsync(Guid loadId, CancellationToken ct = default) =>
            Task.FromResult<AdminLoadOperationSourceDto?>(null);
        public Task<Result<AdminLoadStatusSyncResult>> SyncLoadStatusAsync(AdminLoadStatusSyncCommand command, CancellationToken ct = default) =>
            throw new NotSupportedException();
        public Task<Result> QuarantineAttachmentAsync(Guid loadId, Guid attachmentId, Guid adminUserId, string actorRole, string reason, CancellationToken ct = default) =>
            Task.FromResult(Result.Success());
        public Task<Result<DispatchDocumentsReadinessDto>> VerifyDispatchDocumentsReadinessAsync(Guid loadId, bool includeOwnerInternalDetails = false, CancellationToken ct = default) =>
            Task.FromResult(Result<DispatchDocumentsReadinessDto>.Success(new DispatchDocumentsReadinessDto(loadId, true, "Snapshot", 1, "Snapshot", [])));
    }

    private sealed class StubGovernanceReader : IGovernancePolicyReader
    {
        public Task<GovernancePublishingContextDto> GetPublishingContextAsync(CancellationToken ct = default) =>
            Task.FromResult(new GovernancePublishingContextDto(
                SystemSettings: new GovernanceSystemSettingsDto(
                    SettingsVersion: 1,
                    MinPickupLeadMinutes: 60,
                    DefaultIndividualPickupWindowMinutes: 240,
                    MaxPickupAdvanceDays: 90,
                    PrePickupCutoffMinutes: 60,
                    MaxActiveDraftsPerOwner: 50,
                    MaxActivePublishedLoadsPerOwner: 50,
                    MaxStopsPerLoad: 10,
                    AllowMultistopForIndividual: true,
                    MaxItemsPerLoad: 20,
                    MaxCargoPhotosPerLoad: 6,
                    MaxSupportingDocsPerLoad: 10,
                    MaxCargoPhotoSizeMb: 10,
                    MaxSupportingDocSizeMb: 25,
                    MinNetworkPhaseMinutes: 15,
                    MaxNetworkPhaseMinutes: 240,
                    DefaultNetworkPhaseMinutes: 60,
                    MinBiddingWindowMinutes: 30,
                    MaxBiddingWindowMinutes: 10080,
                    MaxPublishingCyclesPerLoad: 5,
                    RequirePreHoldOnInstantBookPublish: false,
                    AllowOpenBiddingWithZeroBalance: true),
                AudiencePolicies: [],
                DistributionPolicies: [],
                PricingModePolicies: [],
                ActorPolicies: []));
    }

    private sealed class StubAccountDisplayReader : IAccountDisplayReader
    {
        public Task<IReadOnlyDictionary<Guid, AccountDisplaySummary>> GetAccountSummariesAsync(IReadOnlyCollection<Guid> accountIds, CancellationToken ct = default) =>
            Task.FromResult<IReadOnlyDictionary<Guid, AccountDisplaySummary>>(
                accountIds.Distinct().ToDictionary(id => id, id => new AccountDisplaySummary(id, $"Test-{id:N}"[..11], null, true)));
    }

    private sealed class StubFileStorage : IFileStorageService
    {
        public int MaxFileSizeBytes => 10_000_000;
        public bool IsAllowedDocumentPayload(ReadOnlySpan<byte> content, string declaredMimeType, out string normalizedMimeType, out string extension)
        {
            normalizedMimeType = declaredMimeType;
            extension = ".pdf";
            return true;
        }
        public Task<StoredFileDescriptor> SaveVerificationDocumentAsync(Guid userId, Guid requestId, string documentType, string declaredMimeType, ReadOnlyMemory<byte> content, CancellationToken ct) =>
            throw new NotSupportedException();
        public Task<RetrievedFileStream?> OpenReadAsync(string storageKey, CancellationToken ct) =>
            Task.FromResult<RetrievedFileStream?>(null);
        public Task DeleteIfExistsAsync(string storageKey, CancellationToken ct) => Task.CompletedTask;
    }

    private sealed class StubOtpProtector : IOtpSecretProtector
    {
        public string ProtectOtp(string plainOtp) => $"enc:{plainOtp}";
        public string? TryUnprotectOtp(string? protectedPayload) =>
            protectedPayload is not null && protectedPayload.StartsWith("enc:", StringComparison.Ordinal) ? protectedPayload[4..] : null;
    }
}
