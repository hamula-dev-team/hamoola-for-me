using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.Administration.Infrastructure.Services;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;
using CompleteRegistrationRequest = Hamoola.UserManagement.Application.CompleteRegistrationRequest;

namespace Hamoola.Api.IntegrationTests.Phase5;

[Collection("DatabaseCollection")]
public sealed class Phase5AdministrationDraftSubjectTypeIntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;
    private const string AccessTokenHeader = "X-Registration-Access-Token";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public Phase5AdministrationDraftSubjectTypeIntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private static byte[] CreateValidPngBytes()
    {
        var bytes = new byte[1024];
        bytes[0] = 0x89;
        bytes[1] = 0x50;
        bytes[2] = 0x4E;
        bytes[3] = 0x47;
        return bytes;
    }

    private async Task<HttpClient> RegisterAndLoginIndividualAsync(string fullName)
    {
        var anon = _factory.CreateClient();
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        const string password = "StrongPassword#2026";

        using var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        startReq.Headers.Add("X-Hamoola-Client-Channel", "Mobile");
        startReq.Content = JsonContent.Create(new StartRegistrationRequest(
            Guid.NewGuid(), "Customer", fullName, phone, true, "local-test-v1"));
        var startResp = await anon.SendAsync(startReq);
        Assert.Equal(HttpStatusCode.OK, startResp.StatusCode);
        var startData = (await startResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions))!;

        var otp = _factory.LogSink.ExtractLatestDevOtp(phone);
        Assert.NotNull(otp);

        var verifyReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startData.RegistrationBindingId}/otp/verify")
        {
            Content = JsonContent.Create(new VerifyRegistrationOtpRequest(otp!))
        };
        verifyReq.Headers.Add(AccessTokenHeader, startData.RegistrationAccessToken);
        Assert.Equal(HttpStatusCode.OK, (await anon.SendAsync(verifyReq)).StatusCode);

        var completeReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startData.RegistrationBindingId}/complete")
        {
            Content = JsonContent.Create(new CompleteRegistrationRequest(password))
        };
        completeReq.Headers.Add(AccessTokenHeader, startData.RegistrationAccessToken);
        var completeResp = await anon.SendAsync(completeReq);
        Assert.Equal(HttpStatusCode.OK, completeResp.StatusCode);

        var loginResp = await anon.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var tokens = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;

        var userClient = _factory.CreateClient();
        userClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);
        return userClient;
    }

    private async Task<HttpClient> CreateReviewerClientAsync()
    {
        var anon = _factory.CreateClient();
        var loginResp = await anon.PostAsJsonAsync("/api/identity/auth/admin/login", new LoginRequest("+967770000001", "ReviewerDevPass123!"));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var tokens = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);
        return client;
    }

    [Fact]
    public async Task PersonalIdentitySubmission_PropagatesDraftSubjectTypeThroughSnapshotRequestAndCase_AndFiltersQueue()
    {
        var userClient = await RegisterAndLoginIndividualAsync("Phase5 Subject User");

        await userClient.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = 1,
            firstName = "Phase5",
            fatherName = "Subject",
            grandfatherName = "Type",
            familyName = "Tester",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = "5566778899",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1992-01-01"
        });

        var ver = 2;
        foreach (var docType in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            using var form = new MultipartFormDataContent();
            using var file = new ByteArrayContent(CreateValidPngBytes());
            file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(file, "file", $"{docType}.png");
            form.Add(new StringContent(docType), "documentType");
            form.Add(new StringContent(ver.ToString()), "expectedEditVersion");
            Assert.Equal(HttpStatusCode.Created, (await userClient.PostAsync("/api/user-management/profiles/me/draft/documents", form)).StatusCode);
            ver++;
        }

        var submitResp = await userClient.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = ver });
        Assert.Equal(HttpStatusCode.OK, submitResp.StatusCode);
        var submitData = (await submitResp.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;

        Guid caseId;
        using (var scope = _factory.Services.CreateScope())
        {
            var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();

            var snap = await userDb.VerificationSnapshots.AsNoTracking().FirstAsync(s => s.Id == submitData.SnapshotId);
            var req = await userDb.VerificationRequests.AsNoTracking().FirstAsync(r => r.Id == submitData.RequestId);
            var vCase = await adminDb.VerificationCases.AsNoTracking().FirstAsync(c => c.VerificationRequestId == submitData.RequestId);

            Assert.Equal(DraftSubjectType.PersonalIdentity, snap.DraftSubjectType);
            Assert.Equal(DraftSubjectType.PersonalIdentity, req.DraftSubjectType);
            Assert.Equal(DraftSubjectType.PersonalIdentity, vCase.DraftSubjectType);
            caseId = vCase.Id;
        }

        var reviewerClient = await CreateReviewerClientAsync();

        var matchingQueueResp = await reviewerClient.GetAsync($"/api/administration/verification-queue?draftSubjectType=PersonalIdentity&searchTerm={caseId}");
        Assert.Equal(HttpStatusCode.OK, matchingQueueResp.StatusCode);
        var matchingQueue = (await matchingQueueResp.Content.ReadFromJsonAsync<ApiResponse<PagedResult<VerificationQueueItemDto>>>(JsonOptions))!.Data!;
        Assert.Contains(matchingQueue.Items, i => i.CaseId == caseId && i.DraftSubjectType == DraftSubjectType.PersonalIdentity);

        var nonMatchingQueueResp = await reviewerClient.GetAsync($"/api/administration/verification-queue?draftSubjectType=DriverLicense&searchTerm={caseId}");
        Assert.Equal(HttpStatusCode.OK, nonMatchingQueueResp.StatusCode);
        var nonMatchingQueue = (await nonMatchingQueueResp.Content.ReadFromJsonAsync<ApiResponse<PagedResult<VerificationQueueItemDto>>>(JsonOptions))!.Data!;
        Assert.Empty(nonMatchingQueue.Items);

        var invalidQueueResp = await reviewerClient.GetAsync("/api/administration/verification-queue?draftSubjectType=999");
        Assert.Equal(HttpStatusCode.BadRequest, invalidQueueResp.StatusCode);
    }

    [Theory]
    [InlineData(DraftSubjectType.PersonalIdentity)]
    [InlineData(DraftSubjectType.DriverLicense)]
    [InlineData(DraftSubjectType.VehicleIntegrated)]
    [InlineData(DraftSubjectType.VehicleTractor)]
    [InlineData(DraftSubjectType.VehicleTrailer)]
    public async Task Ingestion_SupportsAllFiveApprovedTypes_Idempotency_AndBlocksCrossDraftRouting(DraftSubjectType subjectType)
    {
        using var scope = _factory.Services.CreateScope();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var ingestion = scope.ServiceProvider.GetRequiredService<IVerificationCaseIngestionService>();
        var queue = scope.ServiceProvider.GetRequiredService<IVerificationQueueService>();
        var decisions = scope.ServiceProvider.GetRequiredService<IVerificationDecisionService>();
        var claims = scope.ServiceProvider.GetRequiredService<IVerificationClaimService>();

        var requestId = Guid.NewGuid();
        var req = new VerificationCaseIngestionRequest(
            requestId,
            Guid.NewGuid(),
            Guid.NewGuid(),
            Guid.NewGuid(),
            "Driver",
            1,
            $"Subject {subjectType}",
            "+967770001122",
            DateTimeOffset.UtcNow,
            subjectType);

        var res1 = await ingestion.IngestCaseAsync(req);
        Assert.True(res1.Succeeded);
        var caseId = res1.VerificationCaseId!.Value;

        // Idempotent re-ingestion
        var res2 = await ingestion.IngestCaseAsync(req);
        Assert.True(res2.Succeeded);
        Assert.Equal(caseId, res2.VerificationCaseId);

        var q = await queue.GetQueueAsync(new VerificationQueueFilter(DraftSubjectType: subjectType, SearchTerm: caseId.ToString()));
        Assert.Single(q.Items);
        Assert.Equal(subjectType, q.Items[0].DraftSubjectType);

        if (subjectType != DraftSubjectType.PersonalIdentity)
        {
            // Non-PersonalIdentity decisions must NOT route to PersonalIdentity promotion coordinator
            var reviewerId = Guid.Parse("11111111-1111-1111-1111-111111111111");
            var claim = await claims.ClaimCaseAsync(caseId, reviewerId, "DevReviewer");
            var decision = await decisions.ApproveCaseAsync(caseId, claim.ClaimId, reviewerId, "DevReviewer", new ApproveVerificationCaseRequest("Test"));
            Assert.Equal(VerificationProcessingStatus.PromotionFailed, decision.ProcessingStatus);
        }
    }

    [Fact]
    public async Task Ingestion_RejectsNullAndUndefinedDraftSubjectType_ForNewCases()
    {
        using var scope = _factory.Services.CreateScope();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var ingestion = scope.ServiceProvider.GetRequiredService<IVerificationCaseIngestionService>();

        var nullReqId = Guid.NewGuid();
        var nullRes = await ingestion.IngestCaseAsync(new VerificationCaseIngestionRequest(
            nullReqId, Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(),
            "Customer", 1, "Null Subject", "+967770000000", DateTimeOffset.UtcNow, null));
        Assert.False(nullRes.Succeeded);
        Assert.Null(nullRes.VerificationCaseId);
        Assert.Contains("DraftSubjectType", nullRes.ErrorMessage, StringComparison.OrdinalIgnoreCase);
        Assert.False(await adminDb.VerificationCases.AnyAsync(c => c.VerificationRequestId == nullReqId));

        var invalidReqId = Guid.NewGuid();
        var invalidRes = await ingestion.IngestCaseAsync(new VerificationCaseIngestionRequest(
            invalidReqId, Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(),
            "Customer", 1, "Invalid Subject", "+967770000001", DateTimeOffset.UtcNow, (DraftSubjectType)999));
        Assert.False(invalidRes.Succeeded);
        Assert.Null(invalidRes.VerificationCaseId);
        Assert.False(await adminDb.VerificationCases.AnyAsync(c => c.VerificationRequestId == invalidReqId));
    }

    [Fact]
    public async Task HistoricalNullCase_PreservesNullOnReIngestion_Queue_AndRetryWorker()
    {
        using var scope = _factory.Services.CreateScope();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var ingestion = scope.ServiceProvider.GetRequiredService<IVerificationCaseIngestionService>();
        var queue = scope.ServiceProvider.GetRequiredService<IVerificationQueueService>();

        // Seed a genuine historical VerificationCase with DraftSubjectType = NULL
        var historicalReqId = Guid.NewGuid();
        var historicalCase = new VerificationCase
        {
            Id = Guid.NewGuid(),
            VerificationRequestId = historicalReqId,
            UserId = Guid.NewGuid(),
            UserProfileId = Guid.NewGuid(),
            SnapshotId = Guid.NewGuid(),
            AccountType = "IndividualMerchant",
            DraftSubjectType = null,
            SubmissionNumber = 1,
            FullName = "Historical Null Case",
            PhoneNumber = "+967770000002",
            SubmittedAtUtc = DateTimeOffset.UtcNow.AddDays(-10),
            Status = VerificationCaseStatus.Open,
            ReopenCount = 0,
            CreatedAtUtc = DateTimeOffset.UtcNow.AddDays(-10)
        };
        adminDb.VerificationCases.Add(historicalCase);
        await adminDb.SaveChangesAsync();

        // 1. Re-ingestion of an existing historical NULL request remains idempotent and does NOT backfill DraftSubjectType
        var reIngestRes = await ingestion.IngestCaseAsync(new VerificationCaseIngestionRequest(
            historicalReqId,
            historicalCase.UserId,
            historicalCase.UserProfileId,
            historicalCase.SnapshotId,
            historicalCase.AccountType,
            historicalCase.SubmissionNumber,
            historicalCase.FullName,
            historicalCase.PhoneNumber,
            historicalCase.SubmittedAtUtc,
            null));
        Assert.True(reIngestRes.Succeeded);
        Assert.Equal(historicalCase.Id, reIngestRes.VerificationCaseId);
        Assert.Equal(1, await adminDb.VerificationCases.CountAsync(c => c.VerificationRequestId == historicalReqId));

        // 2. Queue preserves NULL without speculative backfill
        var q = await queue.GetQueueAsync(new VerificationQueueFilter(SearchTerm: historicalCase.Id.ToString()));
        Assert.Single(q.Items);
        Assert.Null(q.Items[0].DraftSubjectType);

        // 3. Retry worker processes historical NULL decision using legacy PersonalIdentity path without backfilling
        var historicalDecision = new VerificationDecision
        {
            Id = Guid.NewGuid(),
            CaseId = historicalCase.Id,
            ReviewerId = Guid.NewGuid(),
            ReviewerName = "Historical Reviewer",
            DecisionType = VerificationDecisionType.IdentityApproved,
            ProcessingStatus = VerificationProcessingStatus.PromotionFailed,
            RetryCount = 0,
            IsExhausted = false,
            NextRetryAtUtc = DateTimeOffset.UtcNow.AddMinutes(-1),
            DecidedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-5)
        };
        adminDb.VerificationDecisions.Add(historicalDecision);
        await adminDb.SaveChangesAsync();

        var worker = new Hamoola.Administration.Infrastructure.Workers.VerificationRetryWorker(
            _factory.Services,
            NullLogger<Hamoola.Administration.Infrastructure.Workers.VerificationRetryWorker>.Instance);
        await worker.ProcessPendingRetriesAsync();

        var reloadedCase = await adminDb.VerificationCases.AsNoTracking().FirstAsync(c => c.Id == historicalCase.Id);
        var reloadedDecision = await adminDb.VerificationDecisions.AsNoTracking().FirstAsync(d => d.Id == historicalDecision.Id);
        Assert.Null(reloadedCase.DraftSubjectType);
        Assert.Equal(1, reloadedDecision.RetryCount);
    }
}
