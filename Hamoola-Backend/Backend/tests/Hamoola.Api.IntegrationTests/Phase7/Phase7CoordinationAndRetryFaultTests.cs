using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.Administration.Infrastructure.Services;
using Hamoola.Administration.Infrastructure.Workers;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.Coordinators;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Hamoola.Api.IntegrationTests.Phase7;

[Collection("DatabaseCollection")]
public sealed class Phase7CoordinationAndRetryFaultTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;

    public Phase7CoordinationAndRetryFaultTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private sealed class FaultInjectingPromotionCoordinator(IVerificationPromotionCoordinator inner)
        : IVerificationPromotionCoordinator
    {
        public int FailAttemptsRemaining { get; set; }
        public bool AlwaysFail { get; set; }
        public bool ThrowExceptionInsteadOfFailureResult { get; set; }
        public int CallCount { get; private set; }

        public Task<PromotionExecutionResult> PromoteVerifiedProfileAsync(
            PromotionExecutionRequest request,
            CancellationToken cancellationToken = default)
        {
            CallCount++;
            if (AlwaysFail || FailAttemptsRemaining > 0)
            {
                if (FailAttemptsRemaining > 0) FailAttemptsRemaining--;
                if (ThrowExceptionInsteadOfFailureResult)
                {
                    throw new InvalidOperationException("Injected exception during PromotionCoordinator.");
                }

                return Task.FromResult(new PromotionExecutionResult(
                    false,
                    PromotionFailureReason.DatabaseError,
                    "Injected transient promotion failure."));
            }

            return inner.PromoteVerifiedProfileAsync(request, cancellationToken);
        }
    }

    private sealed class FaultInjectingDraftActionCoordinator(IDraftActionRequiredCoordinator inner)
        : IDraftActionRequiredCoordinator
    {
        public int FailAttemptsRemaining { get; set; }
        public bool ThrowException { get; set; }
        public int CallCount { get; private set; }

        public Task<DraftReopenExecutionResult> ReopenDraftForActionRequiredAsync(
            DraftReopenExecutionRequest request,
            CancellationToken cancellationToken = default)
        {
            CallCount++;
            if (FailAttemptsRemaining > 0)
            {
                FailAttemptsRemaining--;
                if (ThrowException)
                {
                    throw new InvalidOperationException("Injected exception during DraftActionRequiredCoordinator.");
                }

                return Task.FromResult(new DraftReopenExecutionResult(
                    false,
                    DraftReopenFailureReason.DatabaseError,
                    "Injected transient draft reopen failure."));
            }

            return inner.ReopenDraftForActionRequiredAsync(request, cancellationToken);
        }
    }

    private async Task<(Guid UserId, Guid ProfileId, Guid RequestId, Guid SnapshotId, Guid CaseId, Guid ClaimId, Guid ReviewerId)>
        SeedClaimedVerificationCaseAsync(string accountType = "Individual")
    {
        using var scope = _factory.Services.CreateScope();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();

        var userId = Guid.NewGuid();
        var profileId = Guid.NewGuid();
        var snapshotId = Guid.NewGuid();
        var requestId = Guid.NewGuid();
        var caseId = Guid.NewGuid();
        var reviewerId = Guid.Parse("11111111-1111-1111-1111-111111111111");
        var now = DateTimeOffset.UtcNow;

        var parsedAccountType = Enum.Parse<UserAccountType>(accountType);
        userDb.UserProfiles.Add(new UserProfile
        {
            Id = profileId,
            UserId = userId,
            FullName = "Phase7 Coordination Subject",
            AccountType = parsedAccountType,
            ProfileType = (UserProfileType)parsedAccountType,
            VerificationStatus = "Unverified",
            VerifiedVersion = 0,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        });
        if (parsedAccountType == UserAccountType.Driver)
        {
            userDb.DriverProfiles.Add(new DriverProfile
            {
                UserProfileId = profileId,
                UpdatedAtUtc = now
            });
        }
        else
        {
            userDb.IndividualProfiles.Add(new IndividualProfile
            {
                UserProfileId = profileId,
                UpdatedAtUtc = now
            });
        }
        userDb.UserProfileDrafts.Add(new UserProfileDraft
        {
            Id = Guid.NewGuid(),
            UserProfileId = profileId,
            FullName = "Phase7 Coordination Subject",
            DraftStatus = "Submitted",
            EditVersion = 3,
            CommonIdentityPayload = "{\"fullName\":\"Phase7 Coordination Subject\"}",
            LastActivityAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        });
        userDb.VerificationSnapshots.Add(new VerificationSnapshot
        {
            Id = snapshotId,
            UserProfileId = profileId,
            SubmissionNumber = 1,
            AccountType = accountType,
            SnapshotDataPayload = "{\"fullName\":\"Phase7 Coordination Subject\"}",
            SnapshotSha256 = "phase7-sha",
            CapturedAtUtc = now
        });
        userDb.VerificationRequests.Add(new VerificationRequest
        {
            Id = requestId,
            UserProfileId = profileId,
            SnapshotId = snapshotId,
            SubmissionNumber = 1,
            RequestStatus = "Submitted",
            SubmittedAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        });
        await userDb.SaveChangesAsync();

        var ingestion = new VerificationCaseIngestionService(adminDb, NullLogger<VerificationCaseIngestionService>.Instance);
        var ingested = await ingestion.IngestCaseAsync(new VerificationCaseIngestionRequest(
            requestId, userId, profileId, snapshotId, accountType, 1, "Phase7 Coordination Subject", "+967770009999", now, DraftSubjectType.PersonalIdentity));
        Assert.True(ingested.Succeeded);
        caseId = ingested.VerificationCaseId!.Value;

        var claimService = new VerificationClaimService(adminDb, NullLogger<VerificationClaimService>.Instance);
        var claim = await claimService.ClaimCaseAsync(caseId, reviewerId, "DevReviewer");

        return (userId, profileId, requestId, snapshotId, caseId, claim.ClaimId, reviewerId);
    }

    private ServiceProvider BuildWorkerServices(
        IVerificationPromotionCoordinator? promoCoordinator = null,
        IDraftActionRequiredCoordinator? draftCoordinator = null)
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddDbContext<AdministrationDbContext>(opts =>
            opts.UseNpgsql(PostgreSqlHamoolaWebApplicationFactory.TestConnectionString,
                b => b.MigrationsHistoryTable("__EFMigrationsHistory", "administration")));
        services.AddDbContext<UserManagementDbContext>(opts =>
            opts.UseNpgsql(PostgreSqlHamoolaWebApplicationFactory.TestConnectionString,
                b => b.MigrationsHistoryTable("__EFMigrationsHistory", "user_management")));

        if (promoCoordinator is not null)
        {
            services.AddScoped<IVerificationPromotionCoordinator>(_ => promoCoordinator);
        }
        else
        {
            services.AddScoped<IVerificationPromotionCoordinator, VerificationPromotionCoordinator>();
        }

        if (draftCoordinator is not null)
        {
            services.AddScoped<IDraftActionRequiredCoordinator>(_ => draftCoordinator);
        }
        else
        {
            services.AddScoped<IDraftActionRequiredCoordinator, DraftActionRequiredCoordinator>();
        }

        return services.BuildServiceProvider();
    }

    [Fact]
    public async Task ApprovalFault_CoordinatorFailsTransientlyAndThrows_RetryWorkerRecovers_And_NeverDoubleIncrementsVerifiedVersion()
    {
        var (_, profileId, _, _, caseId, claimId, reviewerId) = await SeedClaimedVerificationCaseAsync();

        using var initialScope = _factory.Services.CreateScope();
        var adminDb = initialScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var userDb = initialScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var realPromo = new VerificationPromotionCoordinator(userDb, NullLogger<VerificationPromotionCoordinator>.Instance);
        var faultPromo = new FaultInjectingPromotionCoordinator(realPromo)
        {
            FailAttemptsRemaining = 2,
            ThrowExceptionInsteadOfFailureResult = true // Attempt 1 throws exception during ApproveCaseAsync; Attempt 2 fails via retry worker
        };

        var decisionService = new VerificationDecisionService(
            adminDb,
            faultPromo,
            new DraftActionRequiredCoordinator(userDb, NullLogger<DraftActionRequiredCoordinator>.Instance),
            NullLogger<VerificationDecisionService>.Instance);

        // 1. Initial Approve fails promotion with injected exception -> saved cleanly as PromotionFailed
        var initialResult = await decisionService.ApproveCaseAsync(
            caseId, claimId, reviewerId, "DevReviewer", new ApproveVerificationCaseRequest("Approval note"));

        Assert.Equal(VerificationProcessingStatus.PromotionFailed, initialResult.ProcessingStatus);
        Assert.Equal(1, faultPromo.CallCount);

        // Profile MUST NOT be promoted yet
        var profileBeforeRetry = await userDb.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profileId);
        Assert.Equal("Unverified", profileBeforeRetry.VerificationStatus);
        Assert.Equal(0, profileBeforeRetry.VerifiedVersion);

        // Make decision immediately due for RetryWorker (Retry 2 -> still fails transiently)
        var decisionRow = await adminDb.VerificationDecisions.FirstAsync(d => d.Id == initialResult.DecisionId);
        Assert.Equal(1, decisionRow.RetryCount);
        Assert.False(decisionRow.IsExhausted);
        decisionRow.NextRetryAtUtc = DateTimeOffset.UtcNow.AddSeconds(-5);
        await adminDb.SaveChangesAsync();

        faultPromo.ThrowExceptionInsteadOfFailureResult = false; // Next failure returns failed Result
        using var workerServices = BuildWorkerServices(promoCoordinator: faultPromo);
        var worker = new VerificationRetryWorker(workerServices, NullLogger<VerificationRetryWorker>.Instance);

        await worker.ProcessPendingRetriesAsync(); // Retry #1 by worker fails -> RetryCount = 2
        using (var checkScope1 = _factory.Services.CreateScope())
        {
            var checkAdmin1 = checkScope1.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var d1 = await checkAdmin1.VerificationDecisions.FirstAsync(d => d.Id == initialResult.DecisionId);
            Assert.Equal(VerificationProcessingStatus.PromotionFailed, d1.ProcessingStatus);
            Assert.Equal(2, d1.RetryCount);
            Assert.False(d1.IsExhausted);
            d1.NextRetryAtUtc = DateTimeOffset.UtcNow.AddSeconds(-5);
            await checkAdmin1.SaveChangesAsync();
        }

        // Fault cleared -> Retry #2 succeeds using real PostgreSQL VerificationPromotionCoordinator!
        faultPromo = new FaultInjectingPromotionCoordinator(realPromo) { FailAttemptsRemaining = 0 };
        using var cleanWorkerServices = BuildWorkerServices();
        var cleanWorker = new VerificationRetryWorker(cleanWorkerServices, NullLogger<VerificationRetryWorker>.Instance);
        await cleanWorker.ProcessPendingRetriesAsync();

        // Run worker TWICE more to prove Completed decisions are never re-promoted
        await cleanWorker.ProcessPendingRetriesAsync();
        await cleanWorker.ProcessPendingRetriesAsync();

        using var verifyScope = _factory.Services.CreateScope();
        var verifyAdmin = verifyScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var verifyUser = verifyScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var finalDecision = await verifyAdmin.VerificationDecisions.AsNoTracking().FirstAsync(d => d.Id == initialResult.DecisionId);
        var finalCase = await verifyAdmin.VerificationCases.AsNoTracking().FirstAsync(c => c.Id == caseId);
        var finalProfile = await verifyUser.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profileId);

        Assert.Equal(VerificationProcessingStatus.Completed, finalDecision.ProcessingStatus);
        Assert.NotNull(finalDecision.CompletedAtUtc);
        Assert.Equal(VerificationCaseStatus.Completed, finalCase.Status);
        Assert.Null(finalCase.ActiveClaimId);
        Assert.Equal("Verified", finalProfile.VerificationStatus);
        Assert.Equal(1, finalProfile.VerifiedVersion); // Strictly 1!
    }

    [Fact]
    public async Task ApprovalFault_ExhaustsAll5Retries_ThenSuperAdminOverrideRecoversDecision()
    {
        var (_, profileId, _, _, caseId, claimId, reviewerId) = await SeedClaimedVerificationCaseAsync();

        using var scope1 = _factory.Services.CreateScope();
        var adminDb = scope1.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var userDb = scope1.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var alwaysFailPromo = new FaultInjectingPromotionCoordinator(
            new VerificationPromotionCoordinator(userDb, NullLogger<VerificationPromotionCoordinator>.Instance))
        {
            AlwaysFail = true
        };

        var decisionService = new VerificationDecisionService(
            adminDb,
            alwaysFailPromo,
            new DraftActionRequiredCoordinator(userDb, NullLogger<DraftActionRequiredCoordinator>.Instance),
            NullLogger<VerificationDecisionService>.Instance);

        var decisionRes = await decisionService.ApproveCaseAsync(
            caseId, claimId, reviewerId, "DevReviewer", new ApproveVerificationCaseRequest("Exhaustion test"));

        using var failWorkerSp = BuildWorkerServices(promoCoordinator: alwaysFailPromo);
        var failWorker = new VerificationRetryWorker(failWorkerSp, NullLogger<VerificationRetryWorker>.Instance);

        // Initial failure left RetryCount = 1. Run 4 due worker cycles (RetryCount 2, 3, 4, 5 -> IsExhausted = true).
        for (var i = 0; i < 4; i++)
        {
            using var s = _factory.Services.CreateScope();
            var db = s.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var d = await db.VerificationDecisions.FirstAsync(x => x.Id == decisionRes.DecisionId);
            d.NextRetryAtUtc = DateTimeOffset.UtcNow.AddSeconds(-1);
            await db.SaveChangesAsync();

            await failWorker.ProcessPendingRetriesAsync();
        }

        // Verify IsExhausted == true and worker no longer runs it
        var callsAtExhaustion = alwaysFailPromo.CallCount;
        await failWorker.ProcessPendingRetriesAsync();
        Assert.Equal(callsAtExhaustion, alwaysFailPromo.CallCount);

        using (var checkScope = _factory.Services.CreateScope())
        {
            var checkAdmin = checkScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var exhausted = await checkAdmin.VerificationDecisions.AsNoTracking().FirstAsync(x => x.Id == decisionRes.DecisionId);
            Assert.True(exhausted.IsExhausted);
            Assert.Equal(5, exhausted.RetryCount);
            Assert.Null(exhausted.NextRetryAtUtc);
        }

        // SuperAdmin executes manual stuck recovery once underlying issue is resolved
        using var recoveryScope = _factory.Services.CreateScope();
        var recoveryAdmin = recoveryScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var recoveryUser = recoveryScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var superAdminId = Guid.Parse("22222222-2222-2222-2222-222222222222");
        var overrideService = new AdminOverrideService(
            recoveryAdmin,
            new VerificationPromotionCoordinator(recoveryUser, NullLogger<VerificationPromotionCoordinator>.Instance),
            new DraftActionRequiredCoordinator(recoveryUser, NullLogger<DraftActionRequiredCoordinator>.Instance),
            NullLogger<AdminOverrideService>.Instance);

        var overrideOp = await overrideService.RecoverStuckDecisionAsync(
            decisionRes.DecisionId,
            superAdminId,
            "DevSuperAdmin",
            new StuckRecoveryRequest("Manual SuperAdmin recovery after transient database failure resolved"));

        Assert.Equal(AdminOverrideType.StuckProcessingRecovery, overrideOp.OperationType);

        var finalDecision = await recoveryAdmin.VerificationDecisions.AsNoTracking().FirstAsync(x => x.Id == decisionRes.DecisionId);
        var finalCase = await recoveryAdmin.VerificationCases.AsNoTracking().FirstAsync(c => c.Id == caseId);
        var finalProfile = await recoveryUser.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profileId);

        Assert.False(finalDecision.IsExhausted);
        Assert.Equal(VerificationProcessingStatus.Completed, finalDecision.ProcessingStatus);
        Assert.Equal(VerificationCaseStatus.Completed, finalCase.Status);
        Assert.Equal("Verified", finalProfile.VerificationStatus);
        Assert.Equal(1, finalProfile.VerifiedVersion);
    }

    [Fact]
    public async Task RejectionFault_DraftReopenFails_PreservesOfficialProfileAndReasons_RetryWorkerRecoversWithoutDoubleEditVersion()
    {
        var (_, profileId, requestId, _, caseId, claimId, reviewerId) = await SeedClaimedVerificationCaseAsync();

        using var scope = _factory.Services.CreateScope();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var realReopen = new DraftActionRequiredCoordinator(userDb, NullLogger<DraftActionRequiredCoordinator>.Instance);
        var faultReopen = new FaultInjectingDraftActionCoordinator(realReopen)
        {
            FailAttemptsRemaining = 1,
            ThrowException = true
        };

        var decisionService = new VerificationDecisionService(
            adminDb,
            new VerificationPromotionCoordinator(userDb, NullLogger<VerificationPromotionCoordinator>.Instance),
            faultReopen,
            NullLogger<VerificationDecisionService>.Instance);

        var decision = await decisionService.RejectCaseAsync(caseId, claimId, reviewerId, "DevReviewer",
            new RejectVerificationCaseRequest(
                "Document unclear",
                [new RejectionReasonInputDto(RejectionTargetType.Field, "nationalId", "UNCLEAR", "National ID illegible", false)]));

        Assert.Equal(VerificationProcessingStatus.DraftReopenFailed, decision.ProcessingStatus);

        var dRow = await adminDb.VerificationDecisions.FirstAsync(d => d.Id == decision.DecisionId);
        dRow.NextRetryAtUtc = DateTimeOffset.UtcNow.AddSeconds(-1);
        await adminDb.SaveChangesAsync();

        // Worker recovers once fault clears
        using var workerSp = BuildWorkerServices();
        var worker = new VerificationRetryWorker(workerSp, NullLogger<VerificationRetryWorker>.Instance);
        await worker.ProcessPendingRetriesAsync();

        // Concurrent replay calls directly to DraftActionRequiredCoordinator MUST remain idempotent (EditVersion incremented once: 3 -> 4)
        var parallelReopens = await Task.WhenAll(Enumerable.Range(0, 4).Select(async _ =>
        {
            using var s = _factory.Services.CreateScope();
            var coord = new DraftActionRequiredCoordinator(
                s.ServiceProvider.GetRequiredService<UserManagementDbContext>(),
                NullLogger<DraftActionRequiredCoordinator>.Instance);
            return await coord.ReopenDraftForActionRequiredAsync(new DraftReopenExecutionRequest(
                caseId, requestId, Guid.NewGuid(), reviewerId, [], "Document unclear", DateTimeOffset.UtcNow));
        }));
        Assert.All(parallelReopens, r => Assert.True(r.Succeeded));

        using var verifyScope = _factory.Services.CreateScope();
        var verifyAdmin = verifyScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var verifyUser = verifyScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var finalDecision = await verifyAdmin.VerificationDecisions.Include(d => d.RejectionReasons).AsNoTracking().FirstAsync(d => d.Id == decision.DecisionId);
        var finalCase = await verifyAdmin.VerificationCases.AsNoTracking().FirstAsync(c => c.Id == caseId);
        var finalDraft = await verifyUser.UserProfileDrafts.AsNoTracking().FirstAsync(d => d.UserProfileId == profileId);
        var finalProfile = await verifyUser.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profileId);

        Assert.Equal(VerificationProcessingStatus.Completed, finalDecision.ProcessingStatus);
        Assert.Single(finalDecision.RejectionReasons);
        Assert.Equal(VerificationCaseStatus.RejectedWaitingAction, finalCase.Status);
        Assert.Equal("ActionRequired", finalDraft.DraftStatus);
        Assert.Equal(4, finalDraft.EditVersion); // Strictly incremented once (3 -> 4)
        Assert.Equal("Unverified", finalProfile.VerificationStatus);
        Assert.Equal(0, finalProfile.VerifiedVersion);
    }

    [Fact]
    public async Task PromotionCoordinator_ParallelConcurrentExecutions_IncrementVerifiedVersionStrictlyOnce()
    {
        var (_, profileId, requestId, _, caseId, _, reviewerId) = await SeedClaimedVerificationCaseAsync();

        var results = await Task.WhenAll(Enumerable.Range(0, 5).Select(async _ =>
        {
            using var s = _factory.Services.CreateScope();
            var coord = new VerificationPromotionCoordinator(
                s.ServiceProvider.GetRequiredService<UserManagementDbContext>(),
                NullLogger<VerificationPromotionCoordinator>.Instance);
            return await coord.PromoteVerifiedProfileAsync(new PromotionExecutionRequest(
                caseId, requestId, Guid.NewGuid(), reviewerId, "Concurrent safety check", DateTimeOffset.UtcNow));
        }));

        Assert.All(results, r => Assert.True(r.Succeeded));

        using var verifyScope = _factory.Services.CreateScope();
        var userDb = verifyScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var finalProfile = await userDb.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profileId);
        Assert.Equal("Verified", finalProfile.VerificationStatus);
        Assert.Equal(1, finalProfile.VerifiedVersion);
    }

    [Fact]
    public async Task CaseIngestionService_ParallelDuplicateCalls_CreateSingleVerificationCase()
    {
        var userId = Guid.NewGuid();
        var profileId = Guid.NewGuid();
        var requestId = Guid.NewGuid();
        var snapshotId = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;

        var results = await Task.WhenAll(Enumerable.Range(0, 5).Select(async _ =>
        {
            using var s = _factory.Services.CreateScope();
            var svc = new VerificationCaseIngestionService(
                s.ServiceProvider.GetRequiredService<AdministrationDbContext>(),
                NullLogger<VerificationCaseIngestionService>.Instance);
            return await svc.IngestCaseAsync(new VerificationCaseIngestionRequest(
                requestId, userId, profileId, snapshotId, "Individual", 1, "Idempotent Ingest User", "+967770001234", now, DraftSubjectType.PersonalIdentity));
        }));

        Assert.All(results, r => Assert.True(r.Succeeded));
        Assert.Single(results.Select(r => r.VerificationCaseId!.Value).Distinct());

        using var verifyScope = _factory.Services.CreateScope();
        var adminDb = verifyScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        Assert.Equal(1, await adminDb.VerificationCases.CountAsync(c => c.VerificationRequestId == requestId));
    }
}
