using System.Text.Json;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.Administration.Infrastructure.Workers;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Domain.Guards;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.Workers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Hamoola.Api.IntegrationTests.TransportCompanies;

[Collection("DatabaseCollection")]
public sealed class SweeperTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;

    public SweeperTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private static async Task<(Guid ProfileId, Guid DocumentId)> SeedCompanyProfileAsync(UserManagementDbContext userDb, string name)
    {
        var profileId = Guid.NewGuid();
        userDb.UserProfiles.Add(new UserProfile
        {
            Id = profileId,
            UserId = profileId,
            FullName = name,
            AccountType = UserAccountType.TransportCompany,
            ProfileType = UserProfileType.TransportCompany,
            VerificationStatus = "Verified",
            IsIdentityApproved = true,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        });

        userDb.TransportCompanyProfiles.Add(new TransportCompanyProfile
        {
            UserProfileId = profileId,
            CompanyNameAr = name,
            IsFoundationApproved = true,
            AccountVerificationStatus = TransportCompanyAccountVerificationStatus.FoundationVerified,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        });

        var doc = new VerificationDocument
        {
            Id = Guid.NewGuid(),
            OwnerUserId = profileId,
            StoragePath = $"transportcompany/2026/11/{Guid.NewGuid():N}.pdf",
            OriginalFileName = "license.pdf",
            ContentType = "application/pdf",
            FileSizeBytes = 1024,
            Sha256Checksum = "mocksha256sweeperdoc",
            CreatedAtUtc = DateTimeOffset.UtcNow
        };
        userDb.VerificationDocuments.Add(doc);

        await userDb.SaveChangesAsync();
        return (profileId, doc.Id);
    }

    [Fact]
    public async Task Scenario26_DailyTransitionSweeper_TargetsApprovedOnly_And_ClearsExpiredVersion()
    {
        using var scope = _factory.Services.CreateScope();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var scopeFactory = scope.ServiceProvider.GetRequiredService<IServiceScopeFactory>();

        var (profileId, docId) = await SeedCompanyProfileAsync(userDb, "شركة المجدول اليومي");
        var today = YemenCalendarTimeProvider.TodayInYemen;

        // 1. Approved license with a new effective version starting today
        var approvedLic = new TransportCompanyLicense
        {
            Id = Guid.NewGuid(),
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved,
            IsCurrent = true,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        var activeVer = new TransportCompanyLicenseVersion
        {
            Id = Guid.NewGuid(),
            TransportCompanyLicenseId = approvedLic.Id,
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            VersionNumber = 1,
            TransportLicenseNumber = "LIC-SWEEP-ACT",
            EffectiveFrom = today,
            EffectiveTo = today.AddDays(30),
            OfficialDocumentExpiryDate = today.AddDays(30),
            IsCurrent = true,
            ApprovedLicenseDocumentId = docId,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };

        // 2. Approved license whose previous version expired yesterday (pointer must become NULL)
        var expiredLic = new TransportCompanyLicense
        {
            Id = Guid.NewGuid(),
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.Containers,
            AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved,
            IsCurrent = true,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        var expiredVer = new TransportCompanyLicenseVersion
        {
            Id = Guid.NewGuid(),
            TransportCompanyLicenseId = expiredLic.Id,
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.Containers,
            VersionNumber = 1,
            TransportLicenseNumber = "LIC-SWEEP-EXP",
            EffectiveFrom = today.AddDays(-60),
            EffectiveTo = today.AddDays(-1),
            OfficialDocumentExpiryDate = today.AddDays(-1),
            IsCurrent = true,
            ApprovedLicenseDocumentId = docId,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };

        // 3. Suspended license with valid dates (MUST remain untouched)
        var suspendedLic = new TransportCompanyLicense
        {
            Id = Guid.NewGuid(),
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.RefrigeratedFrozen,
            AuthorizationStatus = TransportCompanyAuthorizationStatus.Suspended,
            SuspendedReason = "Admin suspension test",
            IsCurrent = true,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        var suspendedVer = new TransportCompanyLicenseVersion
        {
            Id = Guid.NewGuid(),
            TransportCompanyLicenseId = suspendedLic.Id,
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.RefrigeratedFrozen,
            VersionNumber = 1,
            TransportLicenseNumber = "LIC-SWEEP-SUSP",
            EffectiveFrom = today,
            EffectiveTo = today.AddDays(30),
            OfficialDocumentExpiryDate = today.AddDays(30),
            IsCurrent = true,
            ApprovedLicenseDocumentId = docId,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };

        userDb.TransportCompanyLicenses.AddRange(approvedLic, expiredLic, suspendedLic);
        userDb.TransportCompanyLicenseVersions.AddRange(activeVer, expiredVer, suspendedVer);
        await userDb.SaveChangesAsync();

        expiredLic.ActiveEffectiveVersionId = expiredVer.Id;
        await userDb.SaveChangesAsync();

        var sweeper = new DailyTransitionSweeper(scopeFactory, NullLogger<DailyTransitionSweeper>.Instance);
        await sweeper.SweepDailyTransitionsAsync(today);

        var refreshedApproved = await userDb.TransportCompanyLicenses.AsNoTracking().FirstAsync(l => l.Id == approvedLic.Id);
        var refreshedExpired = await userDb.TransportCompanyLicenses.AsNoTracking().FirstAsync(l => l.Id == expiredLic.Id);
        var refreshedSuspended = await userDb.TransportCompanyLicenses.AsNoTracking().FirstAsync(l => l.Id == suspendedLic.Id);
        var refreshedProfile = await userDb.TransportCompanyProfiles.AsNoTracking().FirstAsync(p => p.UserProfileId == profileId);

        Assert.Equal(activeVer.Id, refreshedApproved.ActiveEffectiveVersionId);
        Assert.Null(refreshedExpired.ActiveEffectiveVersionId);
        Assert.Null(refreshedSuspended.ActiveEffectiveVersionId);
        Assert.Equal(TransportCompanyAccountVerificationStatus.OperationalWithActiveLicense, refreshedProfile.AccountVerificationStatus);
    }

    [Fact]
    public async Task Scenario26_DailyTransitionSweeper_ConcurrencyConflict_AdminSuspendsBeforeUpdate_AbortsWithoutOverwrite()
    {
        using var scope = _factory.Services.CreateScope();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var scopeFactory = scope.ServiceProvider.GetRequiredService<IServiceScopeFactory>();

        var (profileId, docId) = await SeedCompanyProfileAsync(userDb, "شركة تصادم المجدول والتعليق");
        var today = YemenCalendarTimeProvider.TodayInYemen;

        var lic = new TransportCompanyLicense
        {
            Id = Guid.NewGuid(),
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved,
            IsCurrent = true,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        var ver = new TransportCompanyLicenseVersion
        {
            Id = Guid.NewGuid(),
            TransportCompanyLicenseId = lic.Id,
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            VersionNumber = 1,
            TransportLicenseNumber = "LIC-CONFLICT-01",
            EffectiveFrom = today,
            EffectiveTo = today.AddDays(30),
            OfficialDocumentExpiryDate = today.AddDays(30),
            IsCurrent = true,
            ApprovedLicenseDocumentId = docId,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };
        userDb.TransportCompanyLicenses.Add(lic);
        userDb.TransportCompanyLicenseVersions.Add(ver);
        await userDb.SaveChangesAsync();

        var staleXmin = lic.xmin;
        Guid? staleOldPtr = lic.ActiveEffectiveVersionId;

        // Admin concurrently transitions license to Suspended (changing authorization_status and xmin)
        lic.AuthorizationStatus = TransportCompanyAuthorizationStatus.Suspended;
        lic.SuspendedReason = "Concurrent administrative suspension";
        lic.UpdatedAtUtc = DateTimeOffset.UtcNow;
        await userDb.SaveChangesAsync();

        // Sweeper executes conditional update with stale snapshot (xmin + Approved) -> must detect 0 rows, re-read, and ABORT!
        var sweeper = new DailyTransitionSweeper(scopeFactory, NullLogger<DailyTransitionSweeper>.Instance);
        var updated = await sweeper.ApplyConditionalLicenseUpdateAsync(
            userDb, lic.Id, staleOldPtr, ver.Id, staleXmin, DateTimeOffset.UtcNow, today, CancellationToken.None);

        Assert.False(updated);

        var finalRow = await userDb.TransportCompanyLicenses.AsNoTracking().FirstAsync(l => l.Id == lic.Id);
        Assert.Equal(TransportCompanyAuthorizationStatus.Suspended, finalRow.AuthorizationStatus);
        Assert.Null(finalRow.ActiveEffectiveVersionId);
    }

    [Fact]
    public async Task Scenario26_DailyTransitionSweeper_ConcurrencyConflict_ConcurrentApprovedRenewal_ReEvaluatesSafely()
    {
        using var scope = _factory.Services.CreateScope();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var scopeFactory = scope.ServiceProvider.GetRequiredService<IServiceScopeFactory>();

        var (profileId, docId) = await SeedCompanyProfileAsync(userDb, "شركة تجديد متزامن");
        var today = YemenCalendarTimeProvider.TodayInYemen;

        var lic = new TransportCompanyLicense
        {
            Id = Guid.NewGuid(),
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved,
            IsCurrent = true,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        var ver1 = new TransportCompanyLicenseVersion
        {
            Id = Guid.NewGuid(),
            TransportCompanyLicenseId = lic.Id,
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            VersionNumber = 1,
            TransportLicenseNumber = "LIC-REN-V1",
            EffectiveFrom = today,
            EffectiveTo = today.AddDays(10),
            OfficialDocumentExpiryDate = today.AddDays(10),
            IsCurrent = true,
            ApprovedLicenseDocumentId = docId,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };
        userDb.TransportCompanyLicenses.Add(lic);
        userDb.TransportCompanyLicenseVersions.Add(ver1);
        await userDb.SaveChangesAsync();

        var staleXmin = lic.xmin;

        // Concurrent coordinator approves Version 2 starting after Version 1 and bumps license xmin
        var ver2 = new TransportCompanyLicenseVersion
        {
            Id = Guid.NewGuid(),
            TransportCompanyLicenseId = lic.Id,
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            VersionNumber = 2,
            TransportLicenseNumber = "LIC-REN-V2",
            EffectiveFrom = today.AddDays(11),
            EffectiveTo = today.AddDays(60),
            OfficialDocumentExpiryDate = today.AddDays(60),
            IsCurrent = true,
            ApprovedLicenseDocumentId = docId,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };
        userDb.TransportCompanyLicenseVersions.Add(ver2);
        lic.LatestApprovedVersionId = ver2.Id;
        lic.UpdatedAtUtc = DateTimeOffset.UtcNow;
        await userDb.SaveChangesAsync();

        // Sweeper hits xmin conflict on first update, re-reads fresh Approved row, sees ver1 valid today, and sets ver1 safely
        var sweeper = new DailyTransitionSweeper(scopeFactory, NullLogger<DailyTransitionSweeper>.Instance);
        var updated = await sweeper.ApplyConditionalLicenseUpdateAsync(
            userDb, lic.Id, null, ver1.Id, staleXmin, DateTimeOffset.UtcNow, today, CancellationToken.None);

        Assert.True(updated);
        var finalRow = await userDb.TransportCompanyLicenses.AsNoTracking().FirstAsync(l => l.Id == lic.Id);
        Assert.Equal(ver1.Id, finalRow.ActiveEffectiveVersionId);
    }

    [Fact]
    public async Task Phase6_VerificationRetryWorker_AcquireOneExecuteOne_RecoversPendingPromotion_AndExhaustsSafely()
    {
        using var scope = _factory.Services.CreateScope();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var scopeProvider = scope.ServiceProvider;

        var (profileId, docId) = await SeedCompanyProfileAsync(userDb, "شركة تعافي القرارات");
        var today = YemenCalendarTimeProvider.TodayInYemen;

        // Create a real LicenseDraft + Snapshot + Request + VerificationCase + Claim + PendingPromotion Checkpoint (expired lease -> Crash recovery)
        var draft = new TransportCompanyLicenseDraft
        {
            Id = Guid.NewGuid(),
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            CycleNumber = 1,
            EditVersion = 1,
            DraftStatus = TransportCompanyDraftStatus.Submitted,
            TransportLicenseNumber = $"LIC-RETRY-{Guid.NewGuid():N}"[..20],
            EffectiveFrom = today,
            EffectiveTo = today.AddYears(1),
            OfficialDocumentExpiryDate = today.AddYears(1),
            IsIndefinite = false,
            GeographicScopeType = GeographicScopeType.National,
            TransportLicenseDocumentId = docId,
            SubmittedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-10),
            CreatedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-10),
            UpdatedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-10)
        };
        userDb.TransportCompanyLicenseDrafts.Add(draft);

        var snapshot = new VerificationSnapshot
        {
            Id = Guid.NewGuid(),
            UserProfileId = profileId,
            SubmissionNumber = 1,
            AccountType = UserAccountType.TransportCompany.ToString(),
            DraftSubjectType = DraftSubjectType.TransportCompanyLicense,
            SnapshotDataPayload = JsonSerializer.Serialize(new
            {
                draft.Id,
                draft.TransportCompanyProfileId,
                draft.ActivityKind,
                draft.CycleNumber
            }),
            SnapshotSha256 = "mocksha256",
            CapturedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-10)
        };
        var req = new VerificationRequest
        {
            Id = Guid.NewGuid(),
            UserProfileId = profileId,
            SnapshotId = snapshot.Id,
            SubmissionNumber = 1,
            DraftSubjectType = DraftSubjectType.TransportCompanyLicense,
            RequestStatus = "Submitted",
            SubmittedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-10),
            CreatedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-10),
            UpdatedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-10),
            IngestionStatus = CaseIngestionStatus.Delivered
        };
        userDb.VerificationSnapshots.Add(snapshot);
        userDb.VerificationRequests.Add(req);
        await userDb.SaveChangesAsync();

        var caseId = Guid.NewGuid();
        var claimId = Guid.NewGuid();
        var reviewerId = Guid.NewGuid();

        var vCase = new VerificationCase
        {
            Id = caseId,
            VerificationRequestId = req.Id,
            UserId = profileId,
            UserProfileId = profileId,
            SnapshotId = snapshot.Id,
            AccountType = UserAccountType.TransportCompany.ToString(),
            DraftSubjectType = DraftSubjectType.TransportCompanyLicense,
            SubmissionNumber = 1,
            FullName = "شركة تعافي القرارات",
            PhoneNumber = "+967770009999",
            Status = VerificationCaseStatus.Claimed,
            ActiveClaimId = claimId,
            SubmittedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-10),
            CreatedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-10)
        };
        var claim = new VerificationClaim
        {
            Id = claimId,
            CaseId = caseId,
            ReviewerId = reviewerId,
            ReviewerName = "Reviewer Test",
            Status = VerificationClaimStatus.Active,
            ClaimedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-5),
            ExpiresAtUtc = DateTimeOffset.UtcNow.AddMinutes(25)
        };
        var decision = new VerificationDecision
        {
            Id = Guid.NewGuid(),
            CaseId = caseId,
            ReviewerId = reviewerId,
            ReviewerName = "Reviewer Test",
            DecisionType = VerificationDecisionType.IdentityApproved,
            ProcessingStatus = VerificationProcessingStatus.PendingPromotion,
            TargetDraftId = draft.Id,
            TargetActivityKind = "GeneralCargo",
            LeaseOwner = "crashed-worker",
            LeaseToken = Guid.NewGuid(),
            LeaseExpiresAtUtc = DateTimeOffset.UtcNow.AddMinutes(-1), // Expired lease simulating crash recovery
            DecidedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-5)
        };

        adminDb.VerificationCases.Add(vCase);
        adminDb.VerificationClaims.Add(claim);
        adminDb.VerificationDecisions.Add(decision);
        await adminDb.SaveChangesAsync();

        // Execute Acquire-One-Execute-One retry cycle
        var worker = new VerificationRetryWorker(scopeProvider, NullLogger<VerificationRetryWorker>.Instance, "phase6-test-worker");
        await worker.ProcessPendingRetriesAsync(CancellationToken.None);

        var recoveredDecision = await adminDb.VerificationDecisions.AsNoTracking().FirstAsync(d => d.Id == decision.Id);
        var recoveredCase = await adminDb.VerificationCases.AsNoTracking().FirstAsync(c => c.Id == caseId);
        var recoveredClaim = await adminDb.VerificationClaims.AsNoTracking().FirstAsync(c => c.Id == claimId);
        var versions = await userDb.TransportCompanyLicenseVersions.AsNoTracking()
            .Where(v => v.TransportCompanyProfileId == profileId && v.ActivityKind == TransportCompanyActivityKind.GeneralCargo)
            .ToListAsync();

        Assert.Equal(VerificationProcessingStatus.Completed, recoveredDecision.ProcessingStatus);
        Assert.Null(recoveredDecision.LeaseToken);
        Assert.Equal(VerificationCaseStatus.Completed, recoveredCase.Status);
        Assert.Null(recoveredCase.ActiveClaimId);
        Assert.Equal(VerificationClaimStatus.Released, recoveredClaim.Status);
        Assert.Single(versions);
        Assert.Equal(req.Id, versions[0].SourceVerificationRequestId);
        Assert.Equal(draft.Id, versions[0].SourceDraftId);

        // Now verify Exhaustion releases active claim + logs Critical AdminAuditLog
        // Use a dedicated unseeded profileId + Containers activity so no earlier GeneralCargo draft satisfies fallback resolution
        var exhaustedProfileId = Guid.NewGuid();
        var exhaustedCase = new VerificationCase
        {
            Id = Guid.NewGuid(),
            VerificationRequestId = Guid.NewGuid(),
            UserId = exhaustedProfileId,
            UserProfileId = exhaustedProfileId,
            SnapshotId = Guid.NewGuid(), // Missing snapshot + missing profile causes deterministic failure -> Exhaustion
            AccountType = UserAccountType.TransportCompany.ToString(),
            DraftSubjectType = DraftSubjectType.TransportCompanyLicense,
            SubmissionNumber = 99,
            FullName = "Exhausted Case Test",
            PhoneNumber = "+967770009998",
            Status = VerificationCaseStatus.Claimed,
            SubmittedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-30),
            CreatedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-30)
        };
        var exhaustedClaim = new VerificationClaim
        {
            Id = Guid.NewGuid(),
            CaseId = exhaustedCase.Id,
            ReviewerId = reviewerId,
            ReviewerName = "Reviewer Test",
            Status = VerificationClaimStatus.Active,
            ClaimedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-20),
            ExpiresAtUtc = DateTimeOffset.UtcNow.AddMinutes(10)
        };
        exhaustedCase.ActiveClaimId = exhaustedClaim.Id;

        var failingDecision = new VerificationDecision
        {
            Id = Guid.NewGuid(),
            CaseId = exhaustedCase.Id,
            ReviewerId = reviewerId,
            ReviewerName = "Reviewer Test",
            DecisionType = VerificationDecisionType.IdentityApproved,
            ProcessingStatus = VerificationProcessingStatus.PromotionFailed,
            RetryCount = 4, // Next retry (#5) triggers IsExhausted = true
            NextRetryAtUtc = DateTimeOffset.UtcNow.AddSeconds(-5),
            TargetDraftId = Guid.NewGuid(),
            TargetActivityKind = "Containers",
            DecidedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-25)
        };
        adminDb.VerificationCases.Add(exhaustedCase);
        adminDb.VerificationClaims.Add(exhaustedClaim);
        adminDb.VerificationDecisions.Add(failingDecision);
        await adminDb.SaveChangesAsync();

        await worker.ProcessPendingRetriesAsync(CancellationToken.None);

        var finalExhaustedDecision = await adminDb.VerificationDecisions.AsNoTracking().FirstAsync(d => d.Id == failingDecision.Id);
        var finalExhaustedCase = await adminDb.VerificationCases.AsNoTracking().FirstAsync(c => c.Id == exhaustedCase.Id);
        var finalExhaustedClaim = await adminDb.VerificationClaims.AsNoTracking().FirstAsync(c => c.Id == exhaustedClaim.Id);
        var criticalAudit = await adminDb.AdminAuditLogs.AsNoTracking()
            .FirstOrDefaultAsync(a => a.TargetId == failingDecision.Id.ToString() && a.Action == "VerificationDecisionRetryExhausted");

        Assert.True(finalExhaustedDecision.IsExhausted);
        Assert.Null(finalExhaustedCase.ActiveClaimId);
        Assert.Equal(VerificationClaimStatus.Released, finalExhaustedClaim.Status);
        Assert.NotNull(criticalAudit);
        Assert.Equal(AdminAuditSeverity.Critical, criticalAudit!.Severity);
    }
}

