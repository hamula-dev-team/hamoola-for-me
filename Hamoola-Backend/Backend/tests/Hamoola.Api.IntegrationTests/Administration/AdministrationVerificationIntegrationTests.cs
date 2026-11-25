using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.Application;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Hamoola.Api.IntegrationTests.Administration;

public sealed class AdministrationVerificationIntegrationTests : IClassFixture<HamoolaWebApplicationFactory>
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    private readonly HamoolaWebApplicationFactory _factory;

    public AdministrationVerificationIntegrationTests(HamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private async Task<HttpClient> CreateReviewerClientAsync(string role = "VerificationReviewer")
    {
        var username = "reviewer_" + Guid.NewGuid().ToString("N")[..8];
        var email = $"{username}@hamoola.test";
        var password = "ReviewerPass#2026";
        var phone = "+96777" + Random.Shared.Next(1000000, 9999999);

        await _factory.CreateAdminUserAsync(username, email, password, phone, role);
        return await _factory.CreateAuthenticatedClientAsync(phone, password, isAdmin: true);
    }

    private async Task<(Guid CaseId, Guid RequestId, Guid UserId, Guid ProfileId)> SeedOpenVerificationCaseAsync(
        string accountType = "Individual",
        int submissionNumber = 1)
    {
        using var scope = _factory.Services.CreateScope();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var userId = Guid.NewGuid();
        var profileId = Guid.NewGuid();
        var requestId = Guid.NewGuid();
        var snapshotId = Guid.NewGuid();
        var caseId = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;

        var parsedAccountType = Enum.Parse<UserAccountType>(accountType);

        // 1. Seed UserManagement records
        var profile = new UserProfile
        {
            Id = profileId,
            UserId = userId,
            FullName = "Ahmed Test User",
            AccountType = parsedAccountType,
            ProfileType = (UserProfileType)parsedAccountType,
            VerificationStatus = "Unverified",
            VerifiedVersion = 0,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
        userDb.UserProfiles.Add(profile);

        var draft = new UserProfileDraft
        {
            Id = Guid.NewGuid(),
            UserProfileId = profileId,
            FullName = profile.FullName,
            DraftStatus = "Submitted",
            EditVersion = 1,
            LastActivityAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
        userDb.UserProfileDrafts.Add(draft);

        var snapshot = new VerificationSnapshot
        {
            Id = snapshotId,
            UserProfileId = profileId,
            SubmissionNumber = submissionNumber,
            AccountType = accountType,
            SnapshotDataPayload = $"{{\"fullName\":\"{profile.FullName}\",\"accountType\":\"{accountType}\"}}",
            SnapshotSha256 = "dummyhash123",
            CapturedAtUtc = now
        };
        userDb.VerificationSnapshots.Add(snapshot);

        var vRequest = new VerificationRequest
        {
            Id = requestId,
            UserProfileId = profileId,
            SnapshotId = snapshotId,
            SubmissionNumber = submissionNumber,
            RequestStatus = "Submitted",
            SubmittedAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
        userDb.VerificationRequests.Add(vRequest);

        await userDb.SaveChangesAsync();

        // 2. Seed Administration case
        var vCase = new VerificationCase
        {
            Id = caseId,
            VerificationRequestId = requestId,
            UserId = userId,
            UserProfileId = profileId,
            SnapshotId = snapshotId,
            AccountType = accountType,
            SubmissionNumber = submissionNumber,
            FullName = profile.FullName,
            PhoneNumber = "+967771234567",
            Status = submissionNumber > 1 ? VerificationCaseStatus.Reopened : VerificationCaseStatus.Open,
            ReopenCount = submissionNumber > 1 ? submissionNumber - 1 : 0,
            SubmittedAtUtc = now,
            CreatedAtUtc = now
        };
        adminDb.VerificationCases.Add(vCase);
        await adminDb.SaveChangesAsync();

        return (caseId, requestId, userId, profileId);
    }

    [Fact]
    public async Task ScenarioA_FullReviewAndApprovalHappyPath_SucceedsEndToEnd()
    {
        // 1. Seed Case
        var (caseId, requestId, userId, profileId) = await SeedOpenVerificationCaseAsync();

        // 2. Reviewer checks Queue
        var reviewerClient = await CreateReviewerClientAsync("VerificationReviewer");
        var queueRes = await reviewerClient.GetAsync($"/api/administration/verification-queue?accountType=Individual&searchTerm={caseId}");
        Assert.Equal(HttpStatusCode.OK, queueRes.StatusCode);

        var queueData = await queueRes.Content.ReadFromJsonAsync<ApiResponse<PagedResult<VerificationQueueItemDto>>>(JsonOptions);
        Assert.NotNull(queueData?.Data);
        Assert.Contains(queueData.Data.Items, item => item.CaseId == caseId);

        // 3. Reviewer Claims Case (SC-ADM-02)
        var claimRes = await reviewerClient.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null);
        var claimContent = await claimRes.Content.ReadAsStringAsync();
        Assert.True(claimRes.IsSuccessStatusCode, $"Claim failed with {claimRes.StatusCode}: {claimContent}");

        var claimData = await claimRes.Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions);
        Assert.NotNull(claimData?.Data);
        var claimId = claimData.Data.ClaimId;
        Assert.Equal(VerificationClaimStatus.Active, claimData.Data.Status);
        Assert.Equal(1800, claimData.Data.TtlSecondsRemaining);

        // 4. Reviewer gets details with X-Claim-Id header (SC-ADM-03)
        var detailsReq = new HttpRequestMessage(HttpMethod.Get, $"/api/administration/verification-cases/{caseId}");
        detailsReq.Headers.Add("X-Claim-Id", claimId.ToString());
        var detailsRes = await reviewerClient.SendAsync(detailsReq);
        Assert.Equal(HttpStatusCode.OK, detailsRes.StatusCode);

        var detailsData = await detailsRes.Content.ReadFromJsonAsync<ApiResponse<VerificationCaseDetailDto>>(JsonOptions);
        Assert.NotNull(detailsData?.Data);
        Assert.Equal(VerificationCaseStatus.Claimed, detailsData.Data.Status);

        // 5. Reviewer Approves Case (SC-ADM-04)
        var approveReq = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{caseId}/decisions/approve");
        approveReq.Headers.Add("X-Claim-Id", claimId.ToString());
        approveReq.Content = JsonContent.Create(new ApproveVerificationCaseRequest("All identity details valid and verified."));

        var approveRes = await reviewerClient.SendAsync(approveReq);
        Assert.Equal(HttpStatusCode.OK, approveRes.StatusCode);

        var approveData = await approveRes.Content.ReadFromJsonAsync<ApiResponse<VerificationDecisionResultDto>>(JsonOptions);
        Assert.NotNull(approveData?.Data);
        Assert.Equal(VerificationDecisionType.IdentityApproved, approveData.Data.DecisionType);
        Assert.Equal(VerificationProcessingStatus.Completed, approveData.Data.ProcessingStatus);

        // 6. Verify Database State
        using var scope = _factory.Services.CreateScope();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var updatedCase = await adminDb.VerificationCases.FindAsync(caseId);
        Assert.NotNull(updatedCase);
        Assert.Equal(VerificationCaseStatus.Completed, updatedCase.Status);
        Assert.Null(updatedCase.ActiveClaimId);

        var updatedProfile = await userDb.UserProfiles.FindAsync(profileId);
        Assert.NotNull(updatedProfile);
        Assert.Equal("Verified", updatedProfile.VerificationStatus);
        Assert.Equal(1, updatedProfile.VerifiedVersion);
        Assert.NotNull(updatedProfile.ApprovedAtUtc);
    }

    [Fact]
    public async Task ScenarioB_ConcurrencyCollision_Returns409Conflict_WhenSecondReviewerClaims()
    {
        // 1. Seed Case
        var (caseId, _, _, _) = await SeedOpenVerificationCaseAsync();

        // 2. Reviewer 1 Claims Case
        var reviewerClient1 = await CreateReviewerClientAsync("VerificationReviewer");
        var claim1Res = await reviewerClient1.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null);
        Assert.Equal(HttpStatusCode.OK, claim1Res.StatusCode);

        // 3. Reviewer 2 Attempts to Claim the same Case
        var reviewerClient2 = await CreateReviewerClientAsync("VerificationReviewer");
        var claim2Res = await reviewerClient2.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null);
        Assert.Equal(HttpStatusCode.Conflict, claim2Res.StatusCode);

        // 4. Reviewer 1 Claims again -> Idempotent Success
        var claim1AgainRes = await reviewerClient1.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null);
        Assert.Equal(HttpStatusCode.OK, claim1AgainRes.StatusCode);
    }

    [Fact]
    public async Task ScenarioD_TargetedRejection_ReopensDraftAs_ActionRequired()
    {
        // 1. Seed Case
        var (caseId, requestId, _, profileId) = await SeedOpenVerificationCaseAsync();

        // 2. Reviewer Claims Case
        var reviewerClient = await CreateReviewerClientAsync("VerificationReviewer");
        var claimRes = await reviewerClient.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null);
        var claimData = await claimRes.Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions);
        var claimId = claimData!.Data!.ClaimId;

        // 3. Reviewer Rejects Case with structured reason (SC-ADM-05)
        var rejectReq = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{caseId}/decisions/reject");
        rejectReq.Headers.Add("X-Claim-Id", claimId.ToString());
        rejectReq.Content = JsonContent.Create(new RejectVerificationCaseRequest(
            Notes: "National ID is unreadable.",
            RejectionReasons: [
                new RejectionReasonInputDto(
                    TargetType: RejectionTargetType.Document,
                    TargetIdentifier: Guid.NewGuid().ToString(),
                    ReasonCode: "BLURRY_IMAGE",
                    Description: "ID document image is blurry and cut off at corners.",
                    RequiresReplacement: true)
            ]));

        var rejectRes = await reviewerClient.SendAsync(rejectReq);
        Assert.Equal(HttpStatusCode.OK, rejectRes.StatusCode);

        // 4. Verify Database State
        using var scope = _factory.Services.CreateScope();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var updatedCase = await adminDb.VerificationCases.FindAsync(caseId);
        Assert.NotNull(updatedCase);
        Assert.Equal(VerificationCaseStatus.RejectedWaitingAction, updatedCase.Status);
        Assert.Null(updatedCase.ActiveClaimId);

        var updatedDraft = await userDb.UserProfileDrafts.FirstOrDefaultAsync(d => d.UserProfileId == profileId);
        Assert.NotNull(updatedDraft);
        Assert.Equal("ActionRequired", updatedDraft.DraftStatus);
        Assert.Equal(2, updatedDraft.EditVersion);
    }

    [Fact]
    public async Task ScenarioE_AdministrativeOverride_ReopenCase_BySuperAdmin_Succeeds()
    {
        // 1. Seed Case in Closed State (Completed)
        var (caseId, _, _, _) = await SeedOpenVerificationCaseAsync();

        using (var setupScope = _factory.Services.CreateScope())
        {
            var db = setupScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var c = await db.VerificationCases.FindAsync(caseId);
            c!.Status = VerificationCaseStatus.Completed;
            c.CompletedAtUtc = DateTimeOffset.UtcNow;
            await db.SaveChangesAsync();
        }

        // 2. SuperAdmin calls Reopen endpoint (SC-ADM-06)
        var superAdminClient = await CreateReviewerClientAsync("SuperAdmin");
        var reopenRes = await superAdminClient.PostAsJsonAsync(
            $"/api/administration/verification-cases/{caseId}/reopen",
            new CaseReopenRequest("Applicant submitted valid civil status clarification."));

        Assert.Equal(HttpStatusCode.OK, reopenRes.StatusCode);

        var overrideData = await reopenRes.Content.ReadFromJsonAsync<ApiResponse<AdminOverrideOperationDto>>(JsonOptions);
        Assert.NotNull(overrideData?.Data);
        Assert.Equal(AdminOverrideType.CaseReopening, overrideData.Data.OperationType);

        // 3. Verify Database State
        using var verifyScope = _factory.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();

        var reopenedCase = await verifyDb.VerificationCases.FindAsync(caseId);
        Assert.NotNull(reopenedCase);
        Assert.Equal(VerificationCaseStatus.Reopened, reopenedCase.Status);
        Assert.Equal(1, reopenedCase.ReopenCount);
        Assert.NotNull(reopenedCase.LastReopenedAtUtc);
    }

    [Fact]
    public async Task ScenarioF_AdministrativeOverride_ForceReleaseClaim_BySuperAdmin_Succeeds()
    {
        // 1. Seed Case and Claim it
        var (caseId, _, _, _) = await SeedOpenVerificationCaseAsync();
        var reviewerClient = await CreateReviewerClientAsync("VerificationReviewer");
        var claimRes = await reviewerClient.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null);
        Assert.Equal(HttpStatusCode.OK, claimRes.StatusCode);

        // 2. SuperAdmin Force Releases Claim
        var superAdminClient = await CreateReviewerClientAsync("SuperAdmin");
        var forceRes = await superAdminClient.PostAsJsonAsync(
            $"/api/administration/verification-cases/{caseId}/force-release-claim",
            new ForceReleaseClaimRequest("Reviewer is absent on unexpected emergency leave."));

        Assert.Equal(HttpStatusCode.OK, forceRes.StatusCode);

        // 3. Verify Case is back to Open
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();

        var c = await db.VerificationCases.Include(x => x.Claims).FirstOrDefaultAsync(x => x.Id == caseId);
        Assert.NotNull(c);
        Assert.Null(c.ActiveClaimId);
        Assert.Equal(VerificationCaseStatus.Open, c.Status);

        var lastClaim = c.Claims.OrderByDescending(x => x.ClaimedAtUtc).First();
        Assert.Equal(VerificationClaimStatus.ForceReleased, lastClaim.Status);
    }

    [Fact]
    public async Task ScenarioG_RBAC_NonSuperAdmin_Returns403Forbidden_ForOverrideEndpoints()
    {
        // 1. Seed Case
        var (caseId, _, _, _) = await SeedOpenVerificationCaseAsync();

        // 2. Regular Reviewer attempts to call Reopen endpoint
        var reviewerClient = await CreateReviewerClientAsync("VerificationReviewer");
        var res = await reviewerClient.PostAsJsonAsync(
            $"/api/administration/verification-cases/{caseId}/reopen",
            new CaseReopenRequest("Unauthorized attempt."));

        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
    }
}

