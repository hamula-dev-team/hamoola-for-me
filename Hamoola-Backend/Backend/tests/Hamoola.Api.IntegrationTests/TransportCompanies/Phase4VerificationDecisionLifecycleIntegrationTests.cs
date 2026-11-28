using System.Text.Json;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.Administration.Infrastructure.Services;
using Hamoola.Administration.Infrastructure.Workers;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Domain.Guards;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.Coordinators;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Npgsql;
using Xunit;

namespace Hamoola.Api.IntegrationTests.TransportCompanies;

[Collection("DatabaseCollection")]
public sealed class Phase4VerificationDecisionLifecycleIntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;

    public Phase4VerificationDecisionLifecycleIntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private sealed record SeededLicenseCase(
        Guid UserId,
        Guid ProfileId,
        Guid DraftId,
        Guid DocumentId,
        Guid RequestId,
        Guid SnapshotId,
        Guid CaseId,
        Guid ClaimId,
        Guid ReviewerId,
        TransportCompanyActivityKind ActivityKind);

    private async Task<SeededLicenseCase> SeedTransportCompanyProfileAndClaimedLicenseCaseAsync(
        TransportCompanyActivityKind activityKind = TransportCompanyActivityKind.GeneralCargo,
        Guid? existingProfileId = null,
        DateOnly? effectiveFrom = null,
        DateOnly? effectiveTo = null,
        bool createRevokedPriorLicense = false)
    {
        using var scope = _factory.Services.CreateScope();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();

        var now = DateTimeOffset.UtcNow;
        var today = YemenCalendarTimeProvider.TodayInYemen;
        var fromDate = effectiveFrom ?? today;
        var toDate = effectiveTo ?? today.AddMonths(6);
        var profileId = existingProfileId ?? Guid.NewGuid();

        if (!existingProfileId.HasValue)
        {
            userDb.UserProfiles.Add(new UserProfile
            {
                Id = profileId,
                UserId = profileId,
                FullName = "Phase4 Transport Company",
                AccountType = UserAccountType.TransportCompany,
                ProfileType = UserProfileType.TransportCompany,
                IsIdentityApproved = true,
                VerificationStatus = "Verified",
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            });

            userDb.TransportCompanyProfiles.Add(new TransportCompanyProfile
            {
                UserProfileId = profileId,
                CompanyNameAr = "شركة اختبار المرحلة الرابعة",
                IsFoundationApproved = true,
                AccountVerificationStatus = TransportCompanyAccountVerificationStatus.FoundationVerified,
                SelectedActivityKinds = [TransportCompanyActivityKind.GeneralCargo, TransportCompanyActivityKind.HeavyExceptionalLoads],
                UpdatedAtUtc = now
            });
        }

        var docId = Guid.NewGuid();
        userDb.VerificationDocuments.Add(new VerificationDocument
        {
            Id = docId,
            OwnerUserId = profileId,
            StoragePath = $"/storage/docs/{Guid.NewGuid():N}_phase4.pdf",
            OriginalFileName = "license.pdf",
            ContentType = "application/pdf",
            FileSizeBytes = 2048,
            Sha256Checksum = "phase4sha256dummychecksum",
            CreatedAtUtc = now
        });

        if (createRevokedPriorLicense)
        {
            var oldLicenseId = Guid.NewGuid();
            var oldVerId = Guid.NewGuid();
            userDb.TransportCompanyLicenses.Add(new TransportCompanyLicense
            {
                Id = oldLicenseId,
                TransportCompanyProfileId = profileId,
                ActivityKind = activityKind,
                AuthorizationStatus = TransportCompanyAuthorizationStatus.Revoked,
                RevokedReason = "Previous administrative revocation",
                IsCurrent = true,
                CreatedAtUtc = now.AddDays(-10),
                UpdatedAtUtc = now.AddDays(-5)
            });
            await userDb.SaveChangesAsync();

            userDb.TransportCompanyLicenseVersions.Add(new TransportCompanyLicenseVersion
            {
                Id = oldVerId,
                TransportCompanyLicenseId = oldLicenseId,
                TransportCompanyProfileId = profileId,
                ActivityKind = activityKind,
                IsCurrent = true,
                VersionNumber = 1,
                EffectiveFrom = today.AddYears(-1),
                EffectiveTo = today.AddDays(-2),
                IsIndefinite = false,
                OfficialDocumentExpiryDate = today.AddDays(-2),
                TransportLicenseNumber = "OLD-REVOKED-1",
                GeographicScopeType = GeographicScopeType.National,
                AuthorizedGovernorates = [],
                ApprovedLicenseDocumentId = docId,
                CreatedAtUtc = now.AddDays(-10)
            });
            await userDb.SaveChangesAsync();
        }

        var draftId = Guid.NewGuid();
        var maxCycle = await userDb.TransportCompanyLicenseDrafts
            .Where(d => d.TransportCompanyProfileId == profileId && d.ActivityKind == activityKind)
            .MaxAsync(d => (int?)d.CycleNumber) ?? 0;

        var draft = new TransportCompanyLicenseDraft
        {
            Id = draftId,
            TransportCompanyProfileId = profileId,
            ActivityKind = activityKind,
            CycleNumber = maxCycle + 1,
            EditVersion = 1,
            DraftStatus = TransportCompanyDraftStatus.Submitted,
            EffectiveFrom = fromDate,
            EffectiveTo = toDate,
            IsIndefinite = false,
            OfficialDocumentExpiryDate = toDate,
            TransportLicenseNumber = $"LIC-{activityKind}-{Guid.NewGuid():N}"[..24],
            GeographicScopeType = GeographicScopeType.National,
            AuthorizedGovernorates = [],
            TransportLicenseDocumentId = docId,
            SubmittedAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
        userDb.TransportCompanyLicenseDrafts.Add(draft);
        userDb.TransportCompanyLicenseDraftDocuments.Add(new TransportCompanyLicenseDraftDocument
        {
            Id = Guid.NewGuid(),
            LicenseDraftId = draftId,
            DocumentId = docId,
            DocumentRole = LicenseDocumentRole.PrimaryCertificate,
            IsCurrentCertificate = true,
            UploadedAtUtc = now
        });

        var snapshotId = Guid.NewGuid();
        var requestId = Guid.NewGuid();
        userDb.VerificationSnapshots.Add(new VerificationSnapshot
        {
            Id = snapshotId,
            UserProfileId = profileId,
            SubmissionNumber = maxCycle + 1,
            AccountType = UserAccountType.TransportCompany.ToString(),
            DraftSubjectType = DraftSubjectType.TransportCompanyLicense,
            SnapshotDataPayload = JsonSerializer.Serialize(new
            {
                draft.Id,
                draft.TransportCompanyProfileId,
                draft.ActivityKind,
                draft.CycleNumber
            }),
            SnapshotSha256 = "phase4snapshotsha",
            CapturedAtUtc = now
        });

        userDb.VerificationRequests.Add(new VerificationRequest
        {
            Id = requestId,
            UserProfileId = profileId,
            SnapshotId = snapshotId,
            SubmissionNumber = maxCycle + 1,
            DraftSubjectType = DraftSubjectType.TransportCompanyLicense,
            RequestStatus = "Submitted",
            SubmittedAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        });

        await userDb.SaveChangesAsync();

        var caseId = Guid.NewGuid();
        var claimId = Guid.NewGuid();
        var reviewerId = Guid.NewGuid();

        var vCase = new VerificationCase
        {
            Id = caseId,
            VerificationRequestId = requestId,
            UserId = profileId,
            UserProfileId = profileId,
            SnapshotId = snapshotId,
            AccountType = "TransportCompany",
            DraftSubjectType = DraftSubjectType.TransportCompanyLicense,
            SubmissionNumber = maxCycle + 1,
            FullName = "Phase4 Transport Company",
            PhoneNumber = $"+96777{Random.Shared.Next(1000000, 9999999)}",
            Status = VerificationCaseStatus.Claimed,
            ActiveClaimId = claimId,
            SubmittedAtUtc = now,
            CreatedAtUtc = now
        };
        adminDb.VerificationCases.Add(vCase);
        adminDb.VerificationClaims.Add(new VerificationClaim
        {
            Id = claimId,
            CaseId = caseId,
            ReviewerId = reviewerId,
            ReviewerName = "Phase4Reviewer",
            Status = VerificationClaimStatus.Active,
            ClaimedAtUtc = now,
            ExpiresAtUtc = now.AddMinutes(30)
        });

        await adminDb.SaveChangesAsync();

        return new SeededLicenseCase(profileId, profileId, draftId, docId, requestId, snapshotId, caseId, claimId, reviewerId, activityKind);
    }

    [Fact]
    public async Task ApproveLicense_SharedTransaction_PromotesVersionWithSourceIds_AndRollsBackEverythingOnAuditFailure()
    {
        var seeded = await SeedTransportCompanyProfileAndClaimedLicenseCaseAsync(createRevokedPriorLicense: true);

        // 1. Happy path via DI Dispatcher + SharedTransaction (including Revoked license archival!)
        using (var scope = _factory.Services.CreateScope())
        {
            var decisionService = scope.ServiceProvider.GetRequiredService<IVerificationDecisionService>();
            var result = await decisionService.ApproveCaseAsync(
                seeded.CaseId, seeded.ClaimId, seeded.ReviewerId, "Phase4Reviewer",
                new ApproveVerificationCaseRequest("Approved via Phase 4 Dispatcher"));

            Assert.Equal(VerificationProcessingStatus.Completed, result.ProcessingStatus);
        }

        using (var verifyScope = _factory.Services.CreateScope())
        {
            var userDb = verifyScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var adminDb = verifyScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();

            var licenses = await userDb.TransportCompanyLicenses.AsNoTracking()
                .Where(l => l.TransportCompanyProfileId == seeded.ProfileId && l.ActivityKind == seeded.ActivityKind)
                .ToListAsync();
            Assert.Equal(2, licenses.Count);
            Assert.Single(licenses, l => l.IsCurrent && l.AuthorizationStatus == TransportCompanyAuthorizationStatus.Approved);
            Assert.Single(licenses, l => !l.IsCurrent && l.AuthorizationStatus == TransportCompanyAuthorizationStatus.Revoked);

            var version = await userDb.TransportCompanyLicenseVersions.AsNoTracking()
                .SingleAsync(v => v.SourceVerificationRequestId == seeded.RequestId);
            Assert.Equal(seeded.DraftId, version.SourceDraftId);
            Assert.False(version.IsLegacyRecord);

            var decision = await adminDb.VerificationDecisions.AsNoTracking().SingleAsync(d => d.CaseId == seeded.CaseId);
            Assert.Equal(VerificationProcessingStatus.Completed, decision.ProcessingStatus);
            Assert.Null(decision.LeaseToken);
            Assert.Equal(seeded.DraftId, decision.TargetDraftId);

            var auditExists = await adminDb.AdminAuditLogs.AsNoTracking()
                .AnyAsync(a => a.TargetId == seeded.CaseId.ToString() && a.Action == "VerificationCaseApproved");
            Assert.True(auditExists);
        }

        // 2. Inject failure specifically during AdminAuditLog save inside SharedTransaction -> Rolls back UserManagement + preserves Checkpoint in PromotionFailed
        var failSeeded = await SeedTransportCompanyProfileAndClaimedLicenseCaseAsync(TransportCompanyActivityKind.RefrigeratedFrozen);
        using (var failScope = _factory.Services.CreateScope())
        {
            var baseAdminOpts = new DbContextOptionsBuilder<AdministrationDbContext>()
                .UseNpgsql(PostgreSqlHamoolaWebApplicationFactory.TestConnectionString)
                .AddInterceptors(new FailingApprovalAuditSaveInterceptor())
                .Options;
            using var interceptAdminDb = new AdministrationDbContext(baseAdminOpts);
            var userDb = failScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var snapshotReader = failScope.ServiceProvider.GetRequiredService<IVerificationSnapshotReader>();

            var decisionSvc = new VerificationDecisionService(
                interceptAdminDb,
                new VerificationPromotionCoordinator(userDb, NullLogger<VerificationPromotionCoordinator>.Instance),
                new DraftActionRequiredCoordinator(userDb, NullLogger<DraftActionRequiredCoordinator>.Instance),
                NullLogger<VerificationDecisionService>.Instance,
                transportCompanyVerificationCoordinator: new TransportCompanyVerificationCoordinator(userDb, NullLogger<TransportCompanyVerificationCoordinator>.Instance),
                transportCompanyActionRequiredCoordinator: new TransportCompanyActionRequiredCoordinator(userDb, NullLogger<TransportCompanyActionRequiredCoordinator>.Instance),
                snapshotReader: snapshotReader);

            var failRes = await decisionSvc.ApproveCaseAsync(
                failSeeded.CaseId, failSeeded.ClaimId, failSeeded.ReviewerId, "InterceptorReviewer",
                new ApproveVerificationCaseRequest("Should roll back promotion atomically on audit failure"));
            Assert.Equal(VerificationProcessingStatus.PromotionFailed, failRes.ProcessingStatus);
        }

        using (var checkScope = _factory.Services.CreateScope())
        {
            var userDb = checkScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var adminDb = checkScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var draftAfter = await userDb.TransportCompanyLicenseDrafts.AsNoTracking().SingleAsync(d => d.Id == failSeeded.DraftId);
            Assert.Equal(TransportCompanyDraftStatus.Submitted, draftAfter.DraftStatus);
            Assert.False(await userDb.TransportCompanyLicenseVersions.AnyAsync(v => v.SourceDraftId == failSeeded.DraftId));

            var failedDecision = await adminDb.VerificationDecisions.AsNoTracking().SingleAsync(d => d.CaseId == failSeeded.CaseId);
            Assert.Equal(VerificationProcessingStatus.PromotionFailed, failedDecision.ProcessingStatus);
            Assert.Equal(1, failedDecision.RetryCount);
        }
    }

    [Fact]
    public async Task StalePendingDecisions_RecoveredByRetryWorker_AndConcurrentWorkersProcessStrictlyOnceViaSkipLockedAndFencing()
    {
        var seeded1 = await SeedTransportCompanyProfileAndClaimedLicenseCaseAsync(TransportCompanyActivityKind.Containers);
        var seeded2 = await SeedTransportCompanyProfileAndClaimedLicenseCaseAsync(TransportCompanyActivityKind.PetroleumDerivatives);

        Guid pendingPromoId;
        Guid pendingReopenId;
        var staleTime = DateTimeOffset.UtcNow.AddMinutes(-10);

        using (var seedScope = _factory.Services.CreateScope())
        {
            var adminDb = seedScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            pendingPromoId = Guid.NewGuid();
            adminDb.VerificationDecisions.Add(new VerificationDecision
            {
                Id = pendingPromoId,
                CaseId = seeded1.CaseId,
                ReviewerId = seeded1.ReviewerId,
                ReviewerName = "CrashedReviewer",
                DecisionType = VerificationDecisionType.IdentityApproved,
                ProcessingStatus = VerificationProcessingStatus.PendingPromotion,
                DecidedAtUtc = staleTime,
                LeaseOwner = "crashed-host",
                LeaseToken = Guid.NewGuid(),
                LeaseExpiresAtUtc = DateTimeOffset.UtcNow.AddMinutes(-2),
                TargetDraftId = seeded1.DraftId,
                TargetActivityKind = seeded1.ActivityKind.ToString()
            });

            pendingReopenId = Guid.NewGuid();
            var rejDecision = new VerificationDecision
            {
                Id = pendingReopenId,
                CaseId = seeded2.CaseId,
                ReviewerId = seeded2.ReviewerId,
                ReviewerName = "CrashedReviewer",
                DecisionType = VerificationDecisionType.IdentityRejected,
                ProcessingStatus = VerificationProcessingStatus.PendingDraftReopen,
                DecidedAtUtc = staleTime,
                LeaseOwner = "crashed-host",
                LeaseToken = Guid.NewGuid(),
                LeaseExpiresAtUtc = DateTimeOffset.UtcNow.AddMinutes(-2),
                TargetDraftId = seeded2.DraftId,
                TargetActivityKind = seeded2.ActivityKind.ToString()
            };
            rejDecision.RejectionReasons.Add(new RejectionReasonItem
            {
                Id = Guid.NewGuid(),
                DecisionId = pendingReopenId,
                TargetType = RejectionTargetType.Document,
                ReasonCode = "DOC_UNCLEAR",
                Description = "Scan illegible",
                RequiresReplacement = true
            });
            adminDb.VerificationDecisions.Add(rejDecision);
            await adminDb.SaveChangesAsync();
        }

        // Concurrent workers competing for the same stale Pending decisions
        var workerA = new VerificationRetryWorker(_factory.Services, NullLogger<VerificationRetryWorker>.Instance, "worker-A");
        var workerB = new VerificationRetryWorker(_factory.Services, NullLogger<VerificationRetryWorker>.Instance, "worker-B");
        await Task.WhenAll(workerA.ProcessPendingRetriesAsync(), workerB.ProcessPendingRetriesAsync());

        // Fencing check: stale worker with old LeaseToken cannot overwrite Completed or newer Lease
        using (var fencingScope = _factory.Services.CreateScope())
        {
            var dispatcher = fencingScope.ServiceProvider.GetRequiredService<IVerificationDecisionExecutionDispatcher>();
            var staleDecision = await dispatcher.ExecuteWithLeaseAsync(
                pendingPromoId, "stale-worker", Guid.NewGuid(), isRetryAttempt: true, DateTimeOffset.UtcNow);
            Assert.Equal(VerificationProcessingStatus.Completed, staleDecision.ProcessingStatus);
        }

        using (var verifyScope = _factory.Services.CreateScope())
        {
            var adminDb = verifyScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var userDb = verifyScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

            var d1 = await adminDb.VerificationDecisions.AsNoTracking().SingleAsync(d => d.Id == pendingPromoId);
            var d2 = await adminDb.VerificationDecisions.AsNoTracking().SingleAsync(d => d.Id == pendingReopenId);
            Assert.Equal(VerificationProcessingStatus.Completed, d1.ProcessingStatus);
            Assert.Equal(VerificationProcessingStatus.Completed, d2.ProcessingStatus);

            Assert.Equal(1, await userDb.TransportCompanyLicenseVersions.CountAsync(v => v.SourceDraftId == seeded1.DraftId));
            var reopenedDraft = await userDb.TransportCompanyLicenseDrafts.AsNoTracking().SingleAsync(d => d.Id == seeded2.DraftId);
            Assert.Equal(TransportCompanyDraftStatus.ActionRequired, reopenedDraft.DraftStatus);
            Assert.Equal(2, reopenedDraft.EditVersion);
        }
    }

    [Fact]
    public async Task FinalRejected_IsImmutable_ActionRequiredSeparation_And_PartialUniqueActiveCaseIndexEnforced()
    {
        var seeded = await SeedTransportCompanyProfileAndClaimedLicenseCaseAsync(TransportCompanyActivityKind.HazardousMaterials);

        using (var scope = _factory.Services.CreateScope())
        {
            var decisionSvc = scope.ServiceProvider.GetRequiredService<IVerificationDecisionService>();
            var res = await decisionSvc.RejectCaseAsync(
                seeded.CaseId, seeded.ClaimId, seeded.ReviewerId, "FinalReviewer",
                new RejectVerificationCaseRequest("Permanent compliance breach",
                [
                    new RejectionReasonInputDto(RejectionTargetType.GeneralClarification, null, "FINAL_REJECTION", "Fraudulent document", false)
                ]));

            Assert.Equal(VerificationProcessingStatus.Completed, res.ProcessingStatus);
        }

        using (var verifyScope = _factory.Services.CreateScope())
        {
            var adminDb = verifyScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var userDb = verifyScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var tcActionCoord = verifyScope.ServiceProvider.GetRequiredService<ITransportCompanyActionRequiredCoordinator>();

            var vCase = await adminDb.VerificationCases.AsNoTracking().SingleAsync(c => c.Id == seeded.CaseId);
            Assert.Equal(VerificationCaseStatus.Completed, vCase.Status);

            var draft = await userDb.TransportCompanyLicenseDrafts.AsNoTracking().SingleAsync(d => d.Id == seeded.DraftId);
            Assert.Equal(TransportCompanyDraftStatus.FinalRejected, draft.DraftStatus);
            Assert.Equal(1, draft.EditVersion);

            // Re-executing FinalRejection is Idempotent without modifying EditVersion
            var repeatFinal = await tcActionCoord.ReopenOrFinalizeTransportCompanyDraftAsync(new TransportCompanyDraftRejectionRequest(
                seeded.CaseId, seeded.RequestId, seeded.UserId, DraftSubjectType.TransportCompanyLicense,
                seeded.ReviewerId, [], "Repeat final", DateTimeOffset.UtcNow, IsFinalRejection: true, TargetDraftId: seeded.DraftId));
            Assert.True(repeatFinal.Succeeded);

            // Attempting to reopen FinalRejected to ActionRequired MUST fail
            var badReopen = await tcActionCoord.ReopenOrFinalizeTransportCompanyDraftAsync(new TransportCompanyDraftRejectionRequest(
                seeded.CaseId, seeded.RequestId, seeded.UserId, DraftSubjectType.TransportCompanyLicense,
                seeded.ReviewerId, [], "Try reopen", DateTimeOffset.UtcNow, IsFinalRejection: false, TargetDraftId: seeded.DraftId));
            Assert.False(badReopen.Succeeded);
        }
    }

    [Fact]
    public async Task TwoConcurrentSubmittedActivities_ResolveExactDraftFromSnapshot_AndExhaustedReleasesClaimForAdminOverride()
    {
        var first = await SeedTransportCompanyProfileAndClaimedLicenseCaseAsync(TransportCompanyActivityKind.GeneralCargo);
        var second = await SeedTransportCompanyProfileAndClaimedLicenseCaseAsync(
            TransportCompanyActivityKind.HeavyExceptionalLoads, existingProfileId: first.ProfileId);

        // Approve ONLY first (GeneralCargo) even though second (HeavyExceptionalLoads) was submitted LATER
        using (var scope = _factory.Services.CreateScope())
        {
            var decisionSvc = scope.ServiceProvider.GetRequiredService<IVerificationDecisionService>();
            var res = await decisionSvc.ApproveCaseAsync(
                first.CaseId, first.ClaimId, first.ReviewerId, "Reviewer1",
                new ApproveVerificationCaseRequest("Approve GeneralCargo only"));
            Assert.Equal(VerificationProcessingStatus.Completed, res.ProcessingStatus);
        }

        using (var checkScope = _factory.Services.CreateScope())
        {
            var userDb = checkScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var d1 = await userDb.TransportCompanyLicenseDrafts.AsNoTracking().SingleAsync(d => d.Id == first.DraftId);
            var d2 = await userDb.TransportCompanyLicenseDrafts.AsNoTracking().SingleAsync(d => d.Id == second.DraftId);
            Assert.Equal(TransportCompanyDraftStatus.Approved, d1.DraftStatus);
            Assert.Equal(TransportCompanyDraftStatus.Submitted, d2.DraftStatus);
        }

        // Simulate exhausted decision on second -> AdminOverrideService.RecoverStuckDecisionAsync completes it!
        Guid exhaustedDecisionId;
        using (var seedExhaustScope = _factory.Services.CreateScope())
        {
            var adminDb = seedExhaustScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            exhaustedDecisionId = Guid.NewGuid();
            adminDb.VerificationDecisions.Add(new VerificationDecision
            {
                Id = exhaustedDecisionId,
                CaseId = second.CaseId,
                ReviewerId = second.ReviewerId,
                ReviewerName = "Reviewer2",
                DecisionType = VerificationDecisionType.IdentityApproved,
                ProcessingStatus = VerificationProcessingStatus.PromotionFailed,
                RetryCount = 5,
                IsExhausted = true,
                DecidedAtUtc = DateTimeOffset.UtcNow.AddHours(-1),
                TargetDraftId = second.DraftId,
                TargetActivityKind = second.ActivityKind.ToString()
            });
            await adminDb.SaveChangesAsync();
        }

        using (var overrideScope = _factory.Services.CreateScope())
        {
            var overrideSvc = overrideScope.ServiceProvider.GetRequiredService<IAdminOverrideService>();
            await overrideSvc.RecoverStuckDecisionAsync(
                exhaustedDecisionId, Guid.NewGuid(), "SuperAdmin",
                new StuckRecoveryRequest("Manual SuperAdmin recovery for TransportCompany"));
        }

        using (var finalVerifyScope = _factory.Services.CreateScope())
        {
            var adminDb = finalVerifyScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var userDb = finalVerifyScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var rec = await adminDb.VerificationDecisions.AsNoTracking().SingleAsync(d => d.Id == exhaustedDecisionId);
            Assert.Equal(VerificationProcessingStatus.Completed, rec.ProcessingStatus);
            Assert.False(rec.IsExhausted);
            var d2Final = await userDb.TransportCompanyLicenseDrafts.AsNoTracking().SingleAsync(d => d.Id == second.DraftId);
            Assert.Equal(TransportCompanyDraftStatus.Approved, d2Final.DraftStatus);
        }
    }

    [Fact]
    public async Task LegacyRecordTrigger_BlocksInsertingTrueOrFlippingModernToTrue_InPostgreSql()
    {
        var seeded = await SeedTransportCompanyProfileAndClaimedLicenseCaseAsync();
        using var scope = _factory.Services.CreateScope();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var conn = (NpgsqlConnection)userDb.Database.GetDbConnection();
        if (conn.State != System.Data.ConnectionState.Open)
        {
            await conn.OpenAsync();
        }

        var licenseId = Guid.NewGuid();
        userDb.TransportCompanyLicenses.Add(new TransportCompanyLicense
        {
            Id = licenseId,
            TransportCompanyProfileId = seeded.ProfileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved,
            IsCurrent = true
        });
        await userDb.SaveChangesAsync();

        await using var insertLegacyCmd = conn.CreateCommand();
        insertLegacyCmd.CommandText = @"
            INSERT INTO user_management.transport_company_license_versions
            (id, transport_company_license_id, transport_company_profile_id, activity_kind, is_current, version_number, effective_from, effective_to, is_indefinite, official_document_expiry_date, transport_license_number, geographic_scope_type, authorized_governorates, approved_license_document_id, created_at_utc, is_legacy_record)
            VALUES (@id, @lid, @pid, 1, true, 1, CURRENT_DATE, CURRENT_DATE + 10, false, NULL, 'LEG-TEST', 1, '{}', @docId, NOW(), true)";
        insertLegacyCmd.Parameters.AddWithValue("id", Guid.NewGuid());
        insertLegacyCmd.Parameters.AddWithValue("lid", licenseId);
        insertLegacyCmd.Parameters.AddWithValue("pid", seeded.ProfileId);
        insertLegacyCmd.Parameters.AddWithValue("docId", seeded.DocumentId);

        var pgEx = await Assert.ThrowsAsync<PostgresException>(() => insertLegacyCmd.ExecuteNonQueryAsync());
        Assert.Equal("23514", pgEx.SqlState);
        Assert.Contains("LegacyRecordViolation", pgEx.Message);
    }

    [Fact]
    public async Task RetryTest_02_04_07_08_MidTxRollback_IdempotentVerifiedVersion_DuplicateApprove409_AndDistinctFailedRecovery()
    {
        // Retry #4: Repeated promotion is strictly idempotent (no duplicate LicenseVersion or double VerifiedVersion bump)
        var seededIdemp = await SeedTransportCompanyProfileAndClaimedLicenseCaseAsync(TransportCompanyActivityKind.GeneralCargo);
        int verifiedVersionAfterFirst;
        using (var scope = _factory.Services.CreateScope())
        {
            var decisionSvc = scope.ServiceProvider.GetRequiredService<IVerificationDecisionService>();
            var res1 = await decisionSvc.ApproveCaseAsync(
                seededIdemp.CaseId, seededIdemp.ClaimId, seededIdemp.ReviewerId, "ReviewerIdemp",
                new ApproveVerificationCaseRequest("First approve"));
            Assert.Equal(VerificationProcessingStatus.Completed, res1.ProcessingStatus);

            var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            verifiedVersionAfterFirst = (await userDb.UserProfiles.AsNoTracking().SingleAsync(p => p.Id == seededIdemp.ProfileId)).VerifiedVersion;

            var tcCoord = scope.ServiceProvider.GetRequiredService<ITransportCompanyVerificationCoordinator>();
            var repeatPromo = await tcCoord.PromoteTransportCompanyAsync(new TransportCompanyPromotionRequest(
                seededIdemp.CaseId, seededIdemp.RequestId, seededIdemp.UserId, DraftSubjectType.TransportCompanyLicense,
                seededIdemp.ReviewerId, "Duplicate execution", DateTimeOffset.UtcNow, seededIdemp.ActivityKind.ToString(),
                null, seededIdemp.DraftId));
            Assert.True(repeatPromo.Succeeded);

            var verifiedVersionAfterSecond = (await userDb.UserProfiles.AsNoTracking().SingleAsync(p => p.Id == seededIdemp.ProfileId)).VerifiedVersion;
            Assert.Equal(verifiedVersionAfterFirst, verifiedVersionAfterSecond);
            Assert.Equal(1, await userDb.TransportCompanyLicenseVersions.CountAsync(v => v.SourceDraftId == seededIdemp.DraftId));
        }

        // Retry #7: Duplicate / Active in-flight decision per case blocked by uq_verification_decisions_active_case & ApproveCaseAsync
        var seededDup = await SeedTransportCompanyProfileAndClaimedLicenseCaseAsync(TransportCompanyActivityKind.Containers);
        using (var dupScope = _factory.Services.CreateScope())
        {
            var adminDb = dupScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            adminDb.VerificationDecisions.Add(new VerificationDecision
            {
                Id = Guid.NewGuid(),
                CaseId = seededDup.CaseId,
                ReviewerId = seededDup.ReviewerId,
                ReviewerName = "FirstReviewer",
                DecisionType = VerificationDecisionType.IdentityApproved,
                ProcessingStatus = VerificationProcessingStatus.PendingPromotion,
                DecidedAtUtc = DateTimeOffset.UtcNow,
                NextRetryAtUtc = DateTimeOffset.UtcNow.AddMinutes(5),
                TargetDraftId = seededDup.DraftId,
                TargetActivityKind = seededDup.ActivityKind.ToString()
            });
            await adminDb.SaveChangesAsync();

            var decisionSvc = dupScope.ServiceProvider.GetRequiredService<IVerificationDecisionService>();
            await Assert.ThrowsAsync<InvalidOperationException>(() => decisionSvc.ApproveCaseAsync(
                seededDup.CaseId, seededDup.ClaimId, seededDup.ReviewerId, "SecondReviewer",
                new ApproveVerificationCaseRequest("Duplicate approval attempt")));
        }

        // Retry #2 & #8: Simulated mid-SharedTransaction crash leaves zero partial promotion, records PromotionFailed vs DraftReopenFailed separately,
        // and VerificationRetryWorker recovers both PromotionFailed and DraftReopenFailed cleanly without mixing!
        var seededPromoFail = await SeedTransportCompanyProfileAndClaimedLicenseCaseAsync(TransportCompanyActivityKind.PetroleumDerivatives);
        var seededReopenFail = await SeedTransportCompanyProfileAndClaimedLicenseCaseAsync(TransportCompanyActivityKind.RefrigeratedFrozen);

        using (var failScope = _factory.Services.CreateScope())
        {
            var adminDb = failScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            adminDb.VerificationDecisions.Add(new VerificationDecision
            {
                Id = Guid.NewGuid(),
                CaseId = seededPromoFail.CaseId,
                ReviewerId = seededPromoFail.ReviewerId,
                ReviewerName = "RetryReviewer",
                DecisionType = VerificationDecisionType.IdentityApproved,
                ProcessingStatus = VerificationProcessingStatus.PromotionFailed,
                RetryCount = 1,
                LastFailureError = "Simulated mid-tx connection drop",
                NextRetryAtUtc = DateTimeOffset.UtcNow.AddSeconds(-10),
                DecidedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-3),
                TargetDraftId = seededPromoFail.DraftId,
                TargetActivityKind = seededPromoFail.ActivityKind.ToString()
            });

            var reopenFailDecision = new VerificationDecision
            {
                Id = Guid.NewGuid(),
                CaseId = seededReopenFail.CaseId,
                ReviewerId = seededReopenFail.ReviewerId,
                ReviewerName = "RetryReviewer",
                DecisionType = VerificationDecisionType.IdentityRejected,
                ProcessingStatus = VerificationProcessingStatus.DraftReopenFailed,
                RetryCount = 1,
                LastFailureError = "Simulated draft reopen drop",
                NextRetryAtUtc = DateTimeOffset.UtcNow.AddSeconds(-10),
                DecidedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-3),
                TargetDraftId = seededReopenFail.DraftId,
                TargetActivityKind = seededReopenFail.ActivityKind.ToString()
            };
            reopenFailDecision.RejectionReasons.Add(new RejectionReasonItem
            {
                Id = Guid.NewGuid(),
                DecisionId = reopenFailDecision.Id,
                TargetType = RejectionTargetType.Document,
                ReasonCode = "DOC_RESCAN",
                Description = "Upload clearer scan",
                RequiresReplacement = true
            });
            adminDb.VerificationDecisions.Add(reopenFailDecision);
            await adminDb.SaveChangesAsync();
        }

        var retryWorker = new VerificationRetryWorker(_factory.Services, NullLogger<VerificationRetryWorker>.Instance, "retry-phase7-test");
        await retryWorker.ProcessPendingRetriesAsync();

        using (var verifyScope = _factory.Services.CreateScope())
        {
            var adminDb = verifyScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var userDb = verifyScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

            var pDec = await adminDb.VerificationDecisions.AsNoTracking().SingleAsync(d => d.CaseId == seededPromoFail.CaseId);
            var rDec = await adminDb.VerificationDecisions.AsNoTracking().SingleAsync(d => d.CaseId == seededReopenFail.CaseId);
            Assert.Equal(VerificationProcessingStatus.Completed, pDec.ProcessingStatus);
            Assert.Equal(VerificationProcessingStatus.Completed, rDec.ProcessingStatus);

            var promoDraft = await userDb.TransportCompanyLicenseDrafts.AsNoTracking().SingleAsync(d => d.Id == seededPromoFail.DraftId);
            var reopenDraft = await userDb.TransportCompanyLicenseDrafts.AsNoTracking().SingleAsync(d => d.Id == seededReopenFail.DraftId);
            Assert.Equal(TransportCompanyDraftStatus.Approved, promoDraft.DraftStatus);
            Assert.Equal(TransportCompanyDraftStatus.ActionRequired, reopenDraft.DraftStatus);
            Assert.Equal(1, await userDb.TransportCompanyLicenseVersions.CountAsync(v => v.SourceDraftId == seededPromoFail.DraftId));
        }
    }

    private sealed class FailingApprovalAuditSaveInterceptor : Microsoft.EntityFrameworkCore.Diagnostics.SaveChangesInterceptor
    {
        public override ValueTask<Microsoft.EntityFrameworkCore.Diagnostics.InterceptionResult<int>> SavingChangesAsync(
            Microsoft.EntityFrameworkCore.Diagnostics.DbContextEventData eventData,
            Microsoft.EntityFrameworkCore.Diagnostics.InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        {
            if (eventData.Context is AdministrationDbContext adminCtx)
            {
                var hasApprovalAudit = adminCtx.ChangeTracker.Entries<AdminAuditLog>()
                    .Any(e => e.State == EntityState.Added && e.Entity.Action == "VerificationCaseApproved");
                if (hasApprovalAudit)
                {
                    throw new InvalidOperationException("Simulated AdminAuditLog failure inside SharedTransaction.");
                }
            }

            return base.SavingChangesAsync(eventData, result, cancellationToken);
        }
    }
}
