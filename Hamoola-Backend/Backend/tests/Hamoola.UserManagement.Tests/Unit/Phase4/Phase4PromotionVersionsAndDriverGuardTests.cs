using System.Text.Json;
using System.Text.Json.Nodes;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.Coordinators;
using Hamoola.UserManagement.Tests.Unit.Drafts;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.Phase4;

public sealed class Phase4PromotionVersionsAndDriverGuardTests
{
    private sealed class ConfigurableLicenseReader : IDriverLicenseVerificationStatusReader
    {
        public bool IsAvailable { get; set; } = true;
        public bool IsDriverLicenseApproved { get; set; } = false;
        public bool ThrowException { get; set; } = false;

        public Task<DriverLicenseVerificationStatusResult> GetDriverLicenseVerificationStatusAsync(
            Guid userId,
            Guid userProfileId,
            CancellationToken cancellationToken = default)
        {
            if (ThrowException)
            {
                throw new TimeoutException("Simulated License reader transient timeout.");
            }

            return Task.FromResult(new DriverLicenseVerificationStatusResult(
                IsAvailable,
                IsDriverLicenseApproved,
                IsAvailable ? null : "Driver license status temporarily unavailable."));
        }
    }

    private sealed class ConfigurableVehicleReader : IDriverVehicleVerificationStatusReader
    {
        public bool IsAvailable { get; set; } = true;
        public bool IsVehicleApproved { get; set; } = false;
        public bool ThrowException { get; set; } = false;

        public Task<DriverVehicleVerificationStatusResult> GetDriverVehicleVerificationStatusAsync(
            Guid userId,
            Guid userProfileId,
            CancellationToken cancellationToken = default)
        {
            if (ThrowException)
            {
                throw new TimeoutException("Simulated TransportResources transient timeout.");
            }

            return Task.FromResult(new DriverVehicleVerificationStatusResult(
                IsAvailable,
                IsVehicleApproved,
                IsAvailable ? null : "TransportResources temporarily unreachable."));
        }
    }

    private static string BuildStructuredSnapshotJson(
        string firstName = "Ali",
        string fatherName = "Mohammed",
        string grandfatherName = "Saleh",
        string familyName = "Al-Mansoor",
        string nationalId = "01010101010")
    {
        return JsonSerializer.Serialize(new
        {
            submissionNumber = 1,
            accountType = "Individual",
            fullName = $"{firstName} {fatherName} {grandfatherName} {familyName}",
            commonIdentity = new
            {
                firstName,
                fatherName,
                grandfatherName,
                familyName,
                identityType = "NationalIdCard",
                nationality = "Yemeni",
                nationalId,
                issuingAuthority = "Civil Registry",
                issueDate = "2020-01-01",
                expiryDate = "2030-01-01",
                placeOfBirth = "Sanaa",
                dateOfBirth = "1990-05-15"
            }
        });
    }

    private static async Task<(VerificationSnapshot Snapshot, VerificationRequest Request)> CreateSubmittedSnapshotAndRequestAsync(
        UserManagementDbContext db,
        UserProfile profile,
        int submissionNumber,
        string payloadJson,
        string sha256)
    {
        var now = DateTimeOffset.UtcNow;
        var snapshot = new VerificationSnapshot
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SubmissionNumber = submissionNumber,
            AccountType = profile.AccountType.ToString(),
            DraftSubjectType = DraftSubjectType.PersonalIdentity,
            SnapshotDataPayload = payloadJson,
            SnapshotSha256 = sha256,
            CapturedAtUtc = now
        };
        var request = new VerificationRequest
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SnapshotId = snapshot.Id,
            SubmissionNumber = submissionNumber,
            DraftSubjectType = DraftSubjectType.PersonalIdentity,
            RequestStatus = "Submitted",
            SubmittedAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
        db.VerificationSnapshots.Add(snapshot);
        db.VerificationRequests.Add(request);
        await db.SaveChangesAsync();
        return (snapshot, request);
    }

    [Fact]
    public async Task StructuredPromotion_SetsOfficialIdentityAndVersions_AndIsIdempotentOnRetry()
    {
        await using var db = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Individual, "Initial Name");
        var (snap1, req1) = await CreateSubmittedSnapshotAndRequestAsync(
            db, profile, 1, BuildStructuredSnapshotJson(), "sha-1");

        var coordinator = new VerificationPromotionCoordinator(db, NullLogger<VerificationPromotionCoordinator>.Instance);
        var adminId = Guid.NewGuid();
        var res1 = await coordinator.PromoteVerifiedProfileAsync(
            new PromotionExecutionRequest(Guid.NewGuid(), req1.Id, profile.UserId, adminId, "Approved", DateTimeOffset.UtcNow));

        Assert.True(res1.Succeeded);
        Assert.Equal(1, res1.NewVerifiedVersion);

        var reloaded = await db.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profile.Id);
        Assert.Equal("Verified", reloaded.VerificationStatus);
        Assert.Equal(1, reloaded.VerifiedVersion);
        Assert.Equal(1, reloaded.OfficialIdentityVersion);
        Assert.True(reloaded.IsIdentityApproved);
        Assert.Equal(snap1.Id, reloaded.ApprovedIdentitySnapshotId);
        Assert.NotNull(reloaded.OfficialIdentityPayload);
        Assert.Equal("Ali Mohammed Saleh Al-Mansoor", reloaded.FullName);

        // Retry same request -> idempotent, NO version increments
        var retryRes = await coordinator.PromoteVerifiedProfileAsync(
            new PromotionExecutionRequest(Guid.NewGuid(), req1.Id, profile.UserId, adminId, "Retry", DateTimeOffset.UtcNow));
        Assert.True(retryRes.Succeeded);

        var afterRetry = await db.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profile.Id);
        Assert.Equal(1, afterRetry.VerifiedVersion);
        Assert.Equal(1, afterRetry.OfficialIdentityVersion);

        // Subsequent approved update -> OfficialIdentityVersion increases to 2, VerifiedVersion stays 1!
        var (snap2, req2) = await CreateSubmittedSnapshotAndRequestAsync(
            db, profile, 2, BuildStructuredSnapshotJson(firstName: "Omar"), "sha-2");
        var res2 = await coordinator.PromoteVerifiedProfileAsync(
            new PromotionExecutionRequest(Guid.NewGuid(), req2.Id, profile.UserId, adminId, "Update approved", DateTimeOffset.UtcNow));
        Assert.True(res2.Succeeded);

        var afterUpdate = await db.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profile.Id);
        Assert.Equal("Verified", afterUpdate.VerificationStatus);
        Assert.Equal(1, afterUpdate.VerifiedVersion);
        Assert.Equal(2, afterUpdate.OfficialIdentityVersion);
        Assert.Equal(snap2.Id, afterUpdate.ApprovedIdentitySnapshotId);
        Assert.Equal("Omar Mohammed Saleh Al-Mansoor", afterUpdate.FullName);
    }

    [Fact]
    public async Task LegacySnapshotPromotion_PreservesFullNameWithoutSplitting_AndKeepsOfficialPayloadNullAndVersionZero()
    {
        await using var db = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Commercial, "Legacy Commercial Owner");
        const string legacyJson = "{\"submissionNumber\":1,\"accountType\":\"Commercial\",\"fullName\":\"Legacy Commercial Owner\",\"commonIdentity\":{\"fullName\":\"Legacy Commercial Owner\"}}";
        const string legacySha = "legacy-immutable-sha-256";
        var (legacySnap, legacyReq) = await CreateSubmittedSnapshotAndRequestAsync(db, profile, 1, legacyJson, legacySha);

        var coordinator = new VerificationPromotionCoordinator(db, NullLogger<VerificationPromotionCoordinator>.Instance);
        var res = await coordinator.PromoteVerifiedProfileAsync(
            new PromotionExecutionRequest(Guid.NewGuid(), legacyReq.Id, profile.UserId, Guid.NewGuid(), "Legacy approved", DateTimeOffset.UtcNow));

        Assert.True(res.Succeeded);

        var reloadedProfile = await db.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profile.Id);
        var reloadedSnap = await db.VerificationSnapshots.AsNoTracking().FirstAsync(s => s.Id == legacySnap.Id);

        Assert.True(reloadedProfile.IsIdentityApproved);
        Assert.Equal(legacySnap.Id, reloadedProfile.ApprovedIdentitySnapshotId);
        Assert.Null(reloadedProfile.OfficialIdentityPayload);
        Assert.Equal(0, reloadedProfile.OfficialIdentityVersion);
        Assert.Equal("Legacy Commercial Owner", reloadedProfile.FullName);
        Assert.Equal("Verified", reloadedProfile.VerificationStatus);
        Assert.Equal(1, reloadedProfile.VerifiedVersion);

        // Snapshot untouched
        Assert.True(JsonNode.DeepEquals(JsonNode.Parse(legacyJson), JsonNode.Parse(reloadedSnap.SnapshotDataPayload)));
        Assert.Equal(legacySha, reloadedSnap.SnapshotSha256);
    }

    [Fact]
    public async Task DriverGuard_DriverLicenseNumberAlone_WithoutOfficialLicenseApproval_KeepsDriverUnverified()
    {
        await using var db = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Driver, "Driver Candidate");
        var (_, req1) = await CreateSubmittedSnapshotAndRequestAsync(
            db, profile, 1, BuildStructuredSnapshotJson(), "driver-sha-1");

        var failClosedLicenseReader = new ConfigurableLicenseReader { IsAvailable = true, IsDriverLicenseApproved = false };
        var approvedVehicleReader = new ConfigurableVehicleReader { IsAvailable = true, IsVehicleApproved = true };
        var driverGuard = new FinalDriverVerificationCoordinator(
            db, failClosedLicenseReader, approvedVehicleReader, NullLogger<FinalDriverVerificationCoordinator>.Instance);
        var promo = new VerificationPromotionCoordinator(
            db, NullLogger<VerificationPromotionCoordinator>.Instance, driverGuard);

        // 1. Identity approved + Vehicle approved, but License NOT approved -> Unverified, VerifiedVersion=0
        var res = await promo.PromoteVerifiedProfileAsync(
            new PromotionExecutionRequest(Guid.NewGuid(), req1.Id, profile.UserId, Guid.NewGuid(), "ID ok", DateTimeOffset.UtcNow));
        Assert.True(res.Succeeded);
        Assert.Equal(0, res.NewVerifiedVersion);

        // 2. Populate unapproved DriverLicenseNumber directly (as UserProfileApplicationService can) -> STILL Unverified!
        var dp = await db.DriverProfiles.FirstAsync(d => d.UserProfileId == profile.Id);
        dp.DriverLicenseNumber = "DL-UNAPPROVED-998877";
        await db.SaveChangesAsync();

        var evalWithUnapprovedNumber = await driverGuard.EvaluateAndPromoteDriverAsync(
            new FinalDriverVerificationRequest(profile.UserId, profile.Id, DateTimeOffset.UtcNow));
        Assert.True(evalWithUnapprovedNumber.Succeeded);
        Assert.False(evalWithUnapprovedNumber.IsTransientFailure);
        Assert.True(evalWithUnapprovedNumber.IsIdentityApproved);
        Assert.False(evalWithUnapprovedNumber.IsDriverLicenseApproved);
        Assert.True(evalWithUnapprovedNumber.IsVehicleApproved);
        Assert.False(evalWithUnapprovedNumber.IsDriverVerified);
        Assert.Equal(0, evalWithUnapprovedNumber.VerifiedVersion);

        var reloaded = await db.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profile.Id);
        Assert.Equal("Unverified", reloaded.VerificationStatus);
        Assert.Equal(0, reloaded.VerifiedVersion);
    }

    [Fact]
    public async Task DriverGuard_LicenseReaderUnavailableOrThrows_TriggersTransientFailureWithoutPromotion_AndAllThreeApprovedPromotesOnce()
    {
        await using var db = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Driver, "Driver Complete");
        profile.IsIdentityApproved = true;
        profile.ApprovedIdentitySnapshotId = Guid.NewGuid();
        profile.OfficialIdentityVersion = 1;
        await db.SaveChangesAsync();

        var licenseReader = new ConfigurableLicenseReader { IsAvailable = false, IsDriverLicenseApproved = false };
        var vehicleReader = new ConfigurableVehicleReader { IsAvailable = true, IsVehicleApproved = true };
        var driverGuard = new FinalDriverVerificationCoordinator(
            db, licenseReader, vehicleReader, NullLogger<FinalDriverVerificationCoordinator>.Instance);

        // Test 3: License reader IsAvailable = false -> IsTransientFailure = true, no promotion
        var unavailable = await driverGuard.EvaluateAndPromoteDriverAsync(
            new FinalDriverVerificationRequest(profile.UserId, profile.Id, DateTimeOffset.UtcNow));
        Assert.False(unavailable.Succeeded);
        Assert.True(unavailable.IsTransientFailure);
        Assert.False(unavailable.IsDriverVerified);
        Assert.Equal(0, unavailable.VerifiedVersion);

        // Test 4: License reader throws exception -> IsTransientFailure = true, no promotion
        licenseReader.ThrowException = true;
        var threw = await driverGuard.EvaluateAndPromoteDriverAsync(
            new FinalDriverVerificationRequest(profile.UserId, profile.Id, DateTimeOffset.UtcNow));
        Assert.False(threw.Succeeded);
        Assert.True(threw.IsTransientFailure);
        Assert.False(threw.IsDriverVerified);
        Assert.Equal(0, threw.VerifiedVersion);

        // Test 5: License approved + Identity approved + Vehicle approved -> Verified, VerifiedVersion = 1
        licenseReader.ThrowException = false;
        licenseReader.IsAvailable = true;
        licenseReader.IsDriverLicenseApproved = true;

        var promoted = await driverGuard.EvaluateAndPromoteDriverAsync(
            new FinalDriverVerificationRequest(profile.UserId, profile.Id, DateTimeOffset.UtcNow));
        Assert.True(promoted.Succeeded);
        Assert.False(promoted.IsTransientFailure);
        Assert.True(promoted.IsDriverVerified);
        Assert.Equal(1, promoted.VerifiedVersion);

        // Test 6: Retry / re-evaluation -> VerifiedVersion stays 1
        var retry = await driverGuard.EvaluateAndPromoteDriverAsync(
            new FinalDriverVerificationRequest(profile.UserId, profile.Id, DateTimeOffset.UtcNow));
        Assert.True(retry.Succeeded);
        Assert.True(retry.IsDriverVerified);
        Assert.Equal(1, retry.VerifiedVersion);
    }

    [Fact]
    public async Task DriverGuard_TransientVehicleReaderFailure_TriggersRetryWithoutRejection_AndAllThreeApprovedPromotesOnce()
    {
        await using var db = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Driver, "Driver Vehicle Retry");
        profile.IsIdentityApproved = true;
        profile.ApprovedIdentitySnapshotId = Guid.NewGuid();
        profile.OfficialIdentityVersion = 1;
        await db.SaveChangesAsync();

        var licenseReader = new ConfigurableLicenseReader { IsAvailable = true, IsDriverLicenseApproved = true };
        var vehicleReader = new ConfigurableVehicleReader { IsAvailable = false, IsVehicleApproved = false };
        var driverGuard = new FinalDriverVerificationCoordinator(
            db, licenseReader, vehicleReader, NullLogger<FinalDriverVerificationCoordinator>.Instance);

        // 1. Transient failure (IsAvailable = false) -> Succeeded=false, IsTransientFailure=true, Driver stays Unverified
        var transient1 = await driverGuard.EvaluateAndPromoteDriverAsync(
            new FinalDriverVerificationRequest(profile.UserId, profile.Id, DateTimeOffset.UtcNow));
        Assert.False(transient1.Succeeded);
        Assert.True(transient1.IsTransientFailure);
        Assert.False(transient1.IsDriverVerified);
        Assert.Equal(0, transient1.VerifiedVersion);

        // 2. Exception from TransportResources -> also treated as transient failure for retry
        vehicleReader.ThrowException = true;
        var transient2 = await driverGuard.EvaluateAndPromoteDriverAsync(
            new FinalDriverVerificationRequest(profile.UserId, profile.Id, DateTimeOffset.UtcNow));
        Assert.False(transient2.Succeeded);
        Assert.True(transient2.IsTransientFailure);
        Assert.Equal(0, transient2.VerifiedVersion);

        // 3. Vehicle becomes available & approved -> promotes to Verified (VerifiedVersion = 1)
        vehicleReader.ThrowException = false;
        vehicleReader.IsAvailable = true;
        vehicleReader.IsVehicleApproved = true;

        var promoted = await driverGuard.EvaluateAndPromoteDriverAsync(
            new FinalDriverVerificationRequest(profile.UserId, profile.Id, DateTimeOffset.UtcNow));
        Assert.True(promoted.Succeeded);
        Assert.False(promoted.IsTransientFailure);
        Assert.True(promoted.IsDriverVerified);
        Assert.Equal(1, promoted.VerifiedVersion);

        // 4. Subsequent re-evaluation / retry -> VerifiedVersion remains 1 (no double increment)
        var reEval = await driverGuard.EvaluateAndPromoteDriverAsync(
            new FinalDriverVerificationRequest(profile.UserId, profile.Id, DateTimeOffset.UtcNow));
        Assert.True(reEval.Succeeded);
        Assert.True(reEval.IsDriverVerified);
        Assert.Equal(1, reEval.VerifiedVersion);
    }
}
