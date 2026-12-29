using Hamoola.BuildingBlocks.Finance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.TransportRequests;
using Hamoola.Modules.Marketplace.Application.Features.Awarding;
using Hamoola.Modules.Marketplace.Domain.Awarding;
using Hamoola.Modules.Marketplace.Domain.Publishing;
using Hamoola.Modules.Marketplace.Infrastructure.Persistence;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Operations;
using Hamoola.Modules.TransportRequests.Domain.Loads;
using Hamoola.Modules.TransportRequests.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Hamoola.UnitTests.Marketplace;

public sealed class AdminLoadControlTowerTests
{
    private static readonly string ConnStr =
        Environment.GetEnvironmentVariable("HAMOOLA_TEST_CONNECTION")
        ?? "Host=localhost;Port=5432;Database=hamoola_db_test;Username=postgres;Password=123456";

    private static readonly DateTimeOffset FixedNowUtc =
        new(2026, 12, 29, 12, 0, 0, TimeSpan.Zero);

    private sealed class StubActor(Guid userId, Guid accountId, string role) : ICurrentActorContext
    {
        public bool IsAuthenticated => true;
        public Guid? ActorUserId => userId;
        public Guid? AccountId => accountId;
        public string ActorRole => role;
        public bool IsInAnyRole(params string[] allowedRoles)
            => allowedRoles.Contains(ActorRole, StringComparer.OrdinalIgnoreCase);
    }

    private sealed class StubTime(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }

    private sealed class StubEscrowGateway : IFinanceEscrowGateway
    {
        public Task<Result<AwardEscrowHoldResult>> ExecuteAwardEscrowHoldAsync(
            ExecuteAwardEscrowHoldCommand command,
            CancellationToken ct = default)
            => Task.FromResult(Result<AwardEscrowHoldResult>.Failure(
                new DomainError("NotUsed", ErrorKind.Validation)));

        public Task<Result<EscrowDispositionResult>> CreateEscrowDispositionAsync(
            CreateEscrowDispositionCommand command,
            CancellationToken ct = default)
            => Task.FromResult(Result<EscrowDispositionResult>.Success(
                new EscrowDispositionResult(Guid.CreateVersion7(), "Queued", null, null)));

        public Task<Result> TriggerEscrowCompensationAsync(
            TriggerEscrowCompensationCommand command,
            CancellationToken ct = default)
            => Task.FromResult(Result.Success());
    }

    private sealed class StubAccounts(Dictionary<Guid, string> names) : IAccountDisplayReader
    {
        public Task<IReadOnlyDictionary<Guid, AccountDisplaySummary>> GetAccountSummariesAsync(
            IReadOnlyCollection<Guid> accountIds,
            CancellationToken ct = default)
        {
            IReadOnlyDictionary<Guid, AccountDisplaySummary> map = accountIds
                .Distinct()
                .Where(names.ContainsKey)
                .ToDictionary(
                    id => id,
                    id => new AccountDisplaySummary(id, names[id], null, true));
            return Task.FromResult(map);
        }
    }

    [Fact]
    public async Task ReversalDecision_SyncsLoadStatus_ToDraftOrCancelled_AndEnrichesListProjections()
    {
        var trOpts = new DbContextOptionsBuilder<TransportRequestsDbContext>()
            .UseNpgsql(ConnStr, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;
        var mktOpts = new DbContextOptionsBuilder<MarketplaceDbContext>()
            .UseNpgsql(ConnStr, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;
        var adminOpts = new DbContextOptionsBuilder<Hamoola.Modules.Administration.Infrastructure.Persistence.AdministrationDbContext>()
            .UseNpgsql(ConnStr, n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;

        await using var adminDb = new Hamoola.Modules.Administration.Infrastructure.Persistence.AdministrationDbContext(adminOpts);
        await using var trDb = new TransportRequestsDbContext(trOpts);
        await using var mktDb = new MarketplaceDbContext(mktOpts);
        var cargoCatId = await adminDb.CargoCategories.AsNoTracking().Where(c => c.IsActive).Select(c => c.CargoCategoryId).FirstAsync();
        var truckTypeId = await adminDb.TruckTypes.AsNoTracking().Where(t => t.IsActive).Select(t => t.TruckTypeId).FirstAsync();
        var bodyTypeId = await adminDb.BodyTypes.AsNoTracking().Where(b => b.IsActive).Select(b => b.BodyTypeId).FirstAsync();
        await using var trTx = await trDb.Database.BeginTransactionAsync();
        await using var mktTx = await mktDb.Database.BeginTransactionAsync();

        try
        {
            var ownerId = Guid.CreateVersion7();
            var partnerId = Guid.CreateVersion7();
            var superAdminId = Guid.CreateVersion7();

            var load = Load.CreateDraft(ownerId, "ShipperLoad", "Spot", null, FixedNowUtc);
            load.UpdateDraftDetails(
                "REF-CT-1", null, null, cargoCatId, null,
                "EstimatedTotalWeightAllowed", 4000m, null, 4000m, 12m,
                FixedNowUtc.AddDays(1), FixedNowUtc.AddDays(2), FixedNowUtc.AddDays(3), 260m,
                "Standard", null, truckTypeId, null, bodyTypeId, null,
                2m, 6m, "Continuous", true, "حفظ مبرد", null, null, false, 180000m, "YER",
                FixedNowUtc, isInitialCreate: true);
            load.MarkPublished(FixedNowUtc.AddMinutes(1));
            load.SetOperationalStatus("EscrowFunded", FixedNowUtc.AddMinutes(5));
            trDb.Loads.Add(load);
            await trDb.SaveChangesAsync();

            var cycle = LoadPublishingCycle.CreateOpenMarket(
                load.LoadId, ownerId, ownerId, 1, "FixedPriceInstantBook",
                "AllProviders", "OpenMarketplaceOnly", FixedNowUtc.AddDays(2), null, null, FixedNowUtc.AddMinutes(1));
            mktDb.LoadPublishingCycles.Add(cycle);
            await mktDb.SaveChangesAsync();
            var award = LoadAward.CreateActiveFunded(
                Guid.CreateVersion7(), load.LoadId, cycle.PublishingCycleId, "InstantBook", null, ownerId, ownerId,
                partnerId, "TransportPartner", null,
                180000m, "YER", 1, 0m, 0.05m,
                Guid.CreateVersion7(), FixedNowUtc.AddMinutes(5), "{}", null, FixedNowUtc.AddMinutes(5));
            Assert.True(award.IsSuccess);
            mktDb.LoadAwards.Add(award.Value!);
            await mktDb.SaveChangesAsync();

            var revRes = LoadReversalRequest.Submit(
                award.Value!.AwardId, load.LoadId, ownerId, ownerId, "LoadOwner",
                partnerId, "SCHEDULE_CHANGE", "تعديل موعد التسليم من الشاحن",
                120, 1, 0.1m, false, FixedNowUtc.AddMinutes(10));
            Assert.True(revRes.IsSuccess);
            Assert.True(revRes.Value!.RespondByCounterparty(1, partnerId, true, "موافق", FixedNowUtc.AddMinutes(12)).IsSuccess);
            mktDb.LoadReversalRequests.Add(revRes.Value!);

            var disputeRes = LoadDispute.Open(
                load.LoadId, award.Value!.AwardId, award.Value.EscrowOperationId,
                "AwardValidity", partnerId, partnerId, "WinningProvider", ownerId,
                "فرق في وزن الحمولة الفعلي", "{}", "YER", FixedNowUtc.AddMinutes(15));
            Assert.True(disputeRes.IsSuccess);
            mktDb.LoadDisputes.Add(disputeRes.Value!);
            await mktDb.SaveChangesAsync();

            var accounts = new StubAccounts(new Dictionary<Guid, string>
            {
                [ownerId] = "شاحن اختباري",
                [partnerId] = "شريك نقل اختباري",
            });
            var actor = new StubActor(superAdminId, superAdminId, HamoolaActorRoles.SuperAdmin);
            var time = new StubTime(FixedNowUtc.AddMinutes(20));
            var gateway = new TransportLoadOperationsGateway(trDb, time);
            var svc = new ReversalsAndDisputesService(mktDb, actor, new StubEscrowGateway(), gateway, time, accounts);

            var revList = await svc.ListReversalsAsync(null, 1, 50);
            Assert.True(revList.IsSuccess);
            var revItem = Assert.Single(revList.Value.Items, x => x.ReversalRequestId == revRes.Value!.ReversalRequestId);
            Assert.Equal(180000m, revItem.AgreedFreightAmount);
            Assert.Equal(180000m, revItem.EscrowTotalAmount);
            Assert.Equal("شاحن اختباري", revItem.RequestedByDisplayName);
            Assert.Equal("شريك نقل اختباري", revItem.CounterpartyDisplayName);

            var dispList = await svc.ListDisputesAsync(null, 1, 50);
            Assert.True(dispList.IsSuccess);
            var dispItem = Assert.Single(dispList.Value.Items, x => x.DisputeId == disputeRes.Value!.DisputeId);
            Assert.Equal(180000m, dispItem.EscrowTotalAmount);
            Assert.Equal("شريك نقل اختباري", dispItem.RaisedByDisplayName);
            Assert.Equal("شاحن اختباري", dispItem.AgainstDisplayName);

            var decision = await svc.DecideReversalBySuperAdminAsync(
                revRes.Value!.ReversalRequestId,
                new SuperAdminDecideReversalRequest(
                    revRes.Value.RequestVersion,
                    ApproveCancellation: true,
                    DecisionNotes: "اعتماد إلغاء الترسية وإعادة الإتاحة للنشر بعد اتفاق الطرفين",
                    FinancialDecisionType: "FullRefundToOwner",
                    CompensationAmount: null,
                    CancellationFeeAmount: null,
                    PostReversalLoadOutcome: "EligibleForRepublish"));
            Assert.True(decision.IsSuccess);

            var reloadedLoad = await trDb.Loads.AsNoTracking().SingleAsync(l => l.LoadId == load.LoadId);
            Assert.Equal("Draft", reloadedLoad.LoadStatus);

            var filtered = await gateway.ListOperationalLoadsFilteredPagedAsync(
                new AdminOperationalLoadsFilter(RequiresPermitOnly: true, LoadSource: "ShipperLoad", Page: 1, PageSize: 20));
            Assert.NotNull(filtered.Meta);
        }
        finally
        {
            await mktTx.RollbackAsync();
            await trTx.RollbackAsync();
        }
    }
}
