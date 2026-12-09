using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;
using CompleteRegistrationRequest = Hamoola.UserManagement.Application.CompleteRegistrationRequest;

namespace Hamoola.Api.IntegrationTests.Administration;

[Collection("DatabaseCollection")]
public sealed class AdministrationPhase6LiveVerificationIntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;
    private const string AccessTokenHeader = "X-Registration-Access-Token";
    private const string ReviewerPhone = "+967770000001";
    private const string ReviewerPassword = "ReviewerDevPass123!";
    private const string SuperAdminPhone = "+967770000002";
    private const string SuperAdminPassword = "SuperAdminDevPass123!";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public AdministrationPhase6LiveVerificationIntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private static byte[] CreateValidPngBytes(int size = 1024)
    {
        var bytes = new byte[Math.Max(size, 8)];
        byte[] header = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
        Array.Copy(header, bytes, header.Length);
        return bytes;
    }

    private static byte[] CreateValidPdfBytes(int size = 1024)
    {
        var content = "%PDF-1.4\n1 0 obj\n<<\n/Type /Catalog\n>>\nendobj\ntrailer\n<<\n>>\n%%EOF\n";
        var raw = Encoding.UTF8.GetBytes(content);
        if (raw.Length >= size) return raw;
        var padded = new byte[size];
        Array.Copy(raw, padded, raw.Length);
        return padded;
    }

    private async Task<HttpClient> CreateAdminClientAsync(string phone, string password)
    {
        var client = _factory.CreateClient();
        var loginResp = await client.PostAsJsonAsync("/api/identity/auth/admin/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);

        var loginResult = await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions);
        Assert.NotNull(loginResult?.Data);

        var authedClient = _factory.CreateClient();
        authedClient.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", loginResult.Data!.AccessToken);

        return authedClient;
    }

    private Task<HttpClient> CreateReviewerClientAsync() =>
        CreateAdminClientAsync(ReviewerPhone, ReviewerPassword);

    private Task<HttpClient> CreateSuperAdminClientAsync() =>
        CreateAdminClientAsync(SuperAdminPhone, SuperAdminPassword);

    private async Task<(HttpClient Client, Guid UserId, Guid CaseId, Guid SnapshotId, Guid RequestId)> RegisterSubmitAndGetCaseAsync(
        string accountType,
        string fullName)
    {
        var client = _factory.CreateClient();
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        var password = "StrongPassword#2026";

        // 1. Start registration
        var channel = accountType switch { "CompanyMerchant" => "WebPlatform", "TransportOffice" or "TransportCompany" => "PartnerWeb", _ => "Mobile" };
        using var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        startReq.Headers.Add("X-Hamoola-Client-Channel", channel);
        startReq.Content = JsonContent.Create(new StartRegistrationRequest(
            Guid.NewGuid(), accountType, fullName, phone, true, "local-test-v1"));
        var startResp = await client.SendAsync(startReq);
        Assert.Equal(HttpStatusCode.OK, startResp.StatusCode);
        var startResult = (await startResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions))!;

        var otp = _factory.LogSink.ExtractLatestDevOtp(phone);
        Assert.NotNull(otp);

        // 2. Verify OTP
        var verifyReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startResult.RegistrationBindingId}/otp/verify")
        {
            Content = JsonContent.Create(new VerifyRegistrationOtpRequest(otp!))
        };
        verifyReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);
        var verifyResp = await client.SendAsync(verifyReq);
        Assert.Equal(HttpStatusCode.OK, verifyResp.StatusCode);

        // 3. Complete registration
        var completeReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startResult.RegistrationBindingId}/complete")
        {
            Content = JsonContent.Create(new CompleteRegistrationRequest(password))
        };
        completeReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);
        var completeResp = await client.SendAsync(completeReq);
        Assert.Equal(HttpStatusCode.OK, completeResp.StatusCode);
        var completeResult = (await completeResp.Content.ReadFromJsonAsync<CompleteRegistrationResponse>(JsonOptions))!;
        var userId = completeResult.IdentityUserId!.Value;

        // 4. Login user
        var loginResp = await client.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var loginResult = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!;

        var userClient = _factory.CreateClient();
        userClient.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", loginResult.Data!.AccessToken);

        // 5. Fill common identity
        var draftResp = await userClient.GetAsync("/api/user-management/profiles/me/draft");
        var draftResult = (await draftResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;
        var currentVersion = draftResult.EditVersion;

        await userClient.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = currentVersion,
            firstName = fullName,
            fatherName = "Ali",
            grandfatherName = "Saleh",
            familyName = "Hamoola",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = "9988776655",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1990-01-01"
        });
        currentVersion++;

        // 6. Specialized payload based on AccountType
        if (accountType != "Customer")
        {
            await userClient.PutAsJsonAsync("/api/user-management/profiles/me/draft/specialized", new
            {
                expectedEditVersion = currentVersion,
                specializedData = new Dictionary<string, object?>
                {
                    ["companyName"] = fullName,
                    ["commercialRegisterNumber"] = "CR-123456",
                    ["licenseNumber"] = "LIC-998877"
                }
            });
            currentVersion++;
        }

        // 7. Upload required documents
        var pngBytes = CreateValidPngBytes(1024);
        var pdfBytes = CreateValidPdfBytes(1024);

        var docTypes = accountType switch
        {
            "IndividualMerchant" => new[] { ("PersonalPhoto", false), ("IdentityFront", false), ("IdentityBack", false), ("IdentitySelfie", false), ("CommercialRegistryPdf", true) },
            "TransportOffice" or "TransportCompany" => new[] { ("PersonalPhoto", false), ("IdentityFront", false), ("IdentityBack", false), ("IdentitySelfie", false), ("CommercialRegistryPdf", true), ("TransportAuthorityLicensePdf", true) },
            _ => new[] { ("PersonalPhoto", false), ("IdentityFront", false), ("IdentityBack", false), ("IdentitySelfie", false) }
        };

        foreach (var (docType, isPdf) in docTypes)
        {
            using var form = new MultipartFormDataContent();
            using var file = new ByteArrayContent(isPdf ? pdfBytes : pngBytes);
            file.Headers.ContentType = new MediaTypeHeaderValue(isPdf ? "application/pdf" : "image/png");
            form.Add(file, "file", $"{docType}.{(isPdf ? "pdf" : "png")}");
            form.Add(new StringContent(docType), "documentType");
            form.Add(new StringContent(currentVersion.ToString()), "expectedEditVersion");

            var res = await userClient.PostAsync("/api/user-management/profiles/me/draft/documents", form);
            Assert.Equal(HttpStatusCode.Created, res.StatusCode);
            currentVersion++;
        }

        // 8. Submit draft
        var submitRes = await userClient.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = currentVersion
        });
        Assert.Equal(HttpStatusCode.OK, submitRes.StatusCode);
        var submitResult = (await submitRes.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;

        // 9. Query case id from AdministrationDbContext
        using var scope = _factory.Services.CreateScope();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var vCase = await adminDb.VerificationCases.AsNoTracking().FirstOrDefaultAsync(c => c.VerificationRequestId == submitResult.RequestId);
        Assert.NotNull(vCase);

        return (userClient, userId, vCase!.Id, submitResult.SnapshotId, submitResult.RequestId);
    }

    [Fact]
    public async Task Phase6_01_Reviewer_Can_List_And_Filter_VerificationQueue_Across_All_5_AccountTypes()
    {
        var reviewerClient = await CreateReviewerClientAsync();

        // Ensure cases exist for each account type
        var types = new[] { "Customer", "IndividualMerchant", "Driver", "TransportOffice", "TransportCompany" };
        var createdCases = new List<(string Type, Guid CaseId)>();

        foreach (var type in types)
        {
            var (_, _, caseId, _, _) = await RegisterSubmitAndGetCaseAsync(type, $"Queue Test {type} Entity");
            createdCases.Add((type, caseId));
        }

        // 1. Unfiltered queue listing (verify FIFO ordering & absence of legacy profile strings)
        var queueResp = await reviewerClient.GetAsync("/api/administration/verification-queue?pageSize=50");
        Assert.Equal(HttpStatusCode.OK, queueResp.StatusCode);
        var queueRaw = await queueResp.Content.ReadAsStringAsync();
        Assert.DoesNotContain("ServiceRequester", queueRaw, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("RequesterProfileType", queueRaw, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("IndividualRequester", queueRaw, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("CommercialRequester", queueRaw, StringComparison.OrdinalIgnoreCase);

        var queueResult = JsonSerializer.Deserialize<ApiResponse<PagedResult<VerificationQueueItemDto>>>(queueRaw, JsonOptions);
        Assert.NotNull(queueResult?.Data);
        Assert.NotEmpty(queueResult.Data.Items);

        for (int i = 1; i < queueResult.Data.Items.Count; i++)
        {
            Assert.True(
                queueResult.Data.Items[i - 1].SubmittedAtUtc <= queueResult.Data.Items[i].SubmittedAtUtc,
                "Verification queue must follow FIFO ordering (SubmittedAtUtc ascending).");
        }

        // 2. Filter queue by each of the 5 AccountTypes
        foreach (var (type, caseId) in createdCases)
        {
            var filterResp = await reviewerClient.GetAsync($"/api/administration/verification-queue?accountType={type}&pageSize=50");
            Assert.Equal(HttpStatusCode.OK, filterResp.StatusCode);
            var filterResult = await filterResp.Content.ReadFromJsonAsync<ApiResponse<PagedResult<VerificationQueueItemDto>>>(JsonOptions);
            Assert.NotNull(filterResult?.Data);
            Assert.All(filterResult.Data.Items, item => Assert.Equal(type, item.AccountType));

            var exactResp = await reviewerClient.GetAsync($"/api/administration/verification-queue?accountType={type}&searchTerm={caseId}");
            Assert.Equal(HttpStatusCode.OK, exactResp.StatusCode);
            var exactResult = await exactResp.Content.ReadFromJsonAsync<ApiResponse<PagedResult<VerificationQueueItemDto>>>(JsonOptions);
            Assert.NotNull(exactResult?.Data);
            Assert.Contains(exactResult.Data.Items, item => item.CaseId == caseId && item.AccountType == type && item.Status == VerificationCaseStatus.Open);
        }

        // 3. Filter by Status = Open and IsResubmission = false
        var statusResp = await reviewerClient.GetAsync("/api/administration/verification-queue?status=Open&isResubmission=false&pageSize=50");
        Assert.Equal(HttpStatusCode.OK, statusResp.StatusCode);
        var statusResult = await statusResp.Content.ReadFromJsonAsync<ApiResponse<PagedResult<VerificationQueueItemDto>>>(JsonOptions);
        Assert.NotNull(statusResult?.Data);
        Assert.All(statusResult.Data.Items, item =>
        {
            Assert.Equal(VerificationCaseStatus.Open, item.Status);
            Assert.False(item.IsResubmission);
        });

        // 4. Verify pagination
        var pagedResp = await reviewerClient.GetAsync("/api/administration/verification-queue?page=1&pageSize=2");
        Assert.Equal(HttpStatusCode.OK, pagedResp.StatusCode);
        var pagedResult = await pagedResp.Content.ReadFromJsonAsync<ApiResponse<PagedResult<VerificationQueueItemDto>>>(JsonOptions);
        Assert.NotNull(pagedResult?.Data);
        Assert.True(pagedResult.Data.Items.Count <= 2);
        Assert.True(pagedResult.Data.TotalCount >= 5);
    }

    [Fact]
    public async Task Phase6_02_ClaimLifecycle_Claim_Renew_Release_And_ConcurrencyConflict_Enforced()
    {
        var (_, _, caseId, _, _) = await RegisterSubmitAndGetCaseAsync("Driver", "Claim Lifecycle Driver");
        var reviewerClient = await CreateReviewerClientAsync();
        var superAdminClient = await CreateSuperAdminClientAsync();

        // 1. Reviewer claims case (SC-ADM-02)
        var claimResp = await reviewerClient.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null);
        Assert.Equal(HttpStatusCode.OK, claimResp.StatusCode);
        var claimResult = (await claimResp.Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!;
        Assert.Equal(VerificationClaimStatus.Active, claimResult.Status);
        Assert.Equal(1800, claimResult.TtlSecondsRemaining);
        var claimId = claimResult.ClaimId;

        // 2. Concurrency collision: SuperAdmin attempts to claim already claimed case -> 409 Conflict
        var conflictResp = await superAdminClient.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null);
        Assert.Equal(HttpStatusCode.Conflict, conflictResp.StatusCode);

        // 3. Idempotent claim: Reviewer claims same case again -> 200 OK with same ClaimId
        var idempotentResp = await reviewerClient.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null);
        Assert.Equal(HttpStatusCode.OK, idempotentResp.StatusCode);
        var idempotentResult = (await idempotentResp.Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!;
        Assert.Equal(claimId, idempotentResult.ClaimId);

        // 4. Renew claim: Reviewer extends claim validity
        var renewResp = await reviewerClient.PostAsync($"/api/administration/verification-cases/{caseId}/claims/{claimId}/renew", null);
        Assert.Equal(HttpStatusCode.OK, renewResp.StatusCode);
        var renewResult = (await renewResp.Content.ReadFromJsonAsync<ApiResponse<RenewClaimResponseDto>>(JsonOptions))!.Data!;
        Assert.Equal(1800, renewResult.TtlSecondsRemaining);

        // 5. Release claim: Reviewer voluntarily releases claim
        var releaseResp = await reviewerClient.PostAsJsonAsync($"/api/administration/verification-cases/{caseId}/claims/{claimId}/release", new
        {
            reason = "Temporarily reassigned to another task."
        });
        Assert.Equal(HttpStatusCode.OK, releaseResp.StatusCode);

        // 6. Case returns to Open state and can now be claimed by SuperAdmin
        using var scope = _factory.Services.CreateScope();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var vCase = await adminDb.VerificationCases.FindAsync(caseId);
        Assert.Equal(VerificationCaseStatus.Open, vCase!.Status);
        Assert.Null(vCase.ActiveClaimId);

        var secondClaimResp = await superAdminClient.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null);
        Assert.Equal(HttpStatusCode.OK, secondClaimResp.StatusCode);
    }

    [Fact]
    public async Task Phase6_03_SnapshotAndDocumentInspection_Preview_Audit_And_HeaderEnforcement()
    {
        var (_, _, caseId, snapshotId, _) = await RegisterSubmitAndGetCaseAsync("Customer", "Snapshot Inspection User");
        var reviewerClient = await CreateReviewerClientAsync();

        // 1. Claim case to acquire ClaimId
        var claimResp = await reviewerClient.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null);
        var claimResult = (await claimResp.Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!;
        var claimId = claimResult.ClaimId;

        // 2. Reject request missing X-Claim-Id header -> 400 Bad Request
        var missingHeaderReq = new HttpRequestMessage(HttpMethod.Get, $"/api/administration/verification-cases/{caseId}");
        var missingHeaderResp = await reviewerClient.SendAsync(missingHeaderReq);
        Assert.Equal(HttpStatusCode.BadRequest, missingHeaderResp.StatusCode);

        // 3. Reject invalid X-Claim-Id header -> 409 Conflict
        var badHeaderReq = new HttpRequestMessage(HttpMethod.Get, $"/api/administration/verification-cases/{caseId}");
        badHeaderReq.Headers.Add("X-Claim-Id", Guid.NewGuid().ToString());
        var badHeaderResp = await reviewerClient.SendAsync(badHeaderReq);
        Assert.Equal(HttpStatusCode.Conflict, badHeaderResp.StatusCode);

        // 4. Inspect details with valid X-Claim-Id (SC-ADM-03)
        var detailReq = new HttpRequestMessage(HttpMethod.Get, $"/api/administration/verification-cases/{caseId}");
        detailReq.Headers.Add("X-Claim-Id", claimId.ToString());
        var detailResp = await reviewerClient.SendAsync(detailReq);
        Assert.Equal(HttpStatusCode.OK, detailResp.StatusCode);

        var detail = (await detailResp.Content.ReadFromJsonAsync<ApiResponse<VerificationCaseDetailDto>>(JsonOptions))!.Data!;
        Assert.Equal(snapshotId, detail.SnapshotId);
        Assert.NotNull(detail.Snapshot);
        Assert.Equal("Customer", detail.AccountType);
        Assert.NotEmpty(detail.DocumentAudits);

        var targetDoc = detail.DocumentAudits.First();

        // 5. Preview document stream (with Cache-Control: private, no-store)
        var previewReq = new HttpRequestMessage(
            HttpMethod.Get,
            $"/api/administration/verification-cases/{caseId}/documents/{targetDoc.DocumentId}/preview");
        previewReq.Headers.Add("X-Claim-Id", claimId.ToString());
        var previewResp = await reviewerClient.SendAsync(previewReq);
        Assert.Equal(HttpStatusCode.OK, previewResp.StatusCode);
        Assert.Equal("image/png", previewResp.Content.Headers.ContentType?.MediaType);
        Assert.True(previewResp.Headers.CacheControl?.Private);
        Assert.True(previewResp.Headers.CacheControl?.NoStore);

        // 5b. Historical Snapshot Document Stream endpoint (OD-SC10-02)
        var snapshotStreamResp = await reviewerClient.GetAsync(
            $"/api/user-management/snapshots/{snapshotId}/documents/{targetDoc.DocumentId}/stream");
        Assert.Equal(HttpStatusCode.OK, snapshotStreamResp.StatusCode);
        Assert.Equal("image/png", snapshotStreamResp.Content.Headers.ContentType?.MediaType);
        Assert.True(snapshotStreamResp.Headers.CacheControl?.Private);
        Assert.True(snapshotStreamResp.Headers.CacheControl?.NoStore);

        // 6. Review document item (PUT /review)
        var reviewDocReq = new HttpRequestMessage(
            HttpMethod.Put,
            $"/api/administration/verification-cases/{caseId}/documents/{targetDoc.DocumentId}/review");
        reviewDocReq.Headers.Add("X-Claim-Id", claimId.ToString());
        reviewDocReq.Content = JsonContent.Create(new ReviewDocumentRequest(
            DocumentAuditStatus.Accepted,
            null,
            "National ID is clear and matches common identity."));

        var reviewDocResp = await reviewerClient.SendAsync(reviewDocReq);
        Assert.Equal(HttpStatusCode.OK, reviewDocResp.StatusCode);

        // 7. Verify admin audit log in PostgreSQL
        using var scope = _factory.Services.CreateScope();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var auditLogs = await adminDb.AdminAuditLogs.AsNoTracking()
            .Where(l => l.Details != null && l.Details.Contains(targetDoc.DocumentId.ToString()))
            .ToListAsync();
        Assert.NotEmpty(auditLogs);
        Assert.Contains(auditLogs, l => l.Action == "VerificationDocumentPreviewed");
        Assert.Contains(auditLogs, l => l.Action == "VerificationDocumentReviewed");
    }

    [Theory]
    [InlineData("Customer", "Ahmed Approved Individual")]
    [InlineData("IndividualMerchant", "Baraka Logistics Commercial")]
    [InlineData("Driver", "Mansoor Captain Driver")]
    [InlineData("TransportOffice", "Al-Majd Dispatch Office")]
    [InlineData("TransportCompany", "FastRoute Cargo Logistics")]
    public async Task Phase6_04_ApprovalDecision_Across_All_5_AccountTypes_PromotesOfficialProfile(
        string accountType,
        string fullName)
    {
        var (userClient, userId, caseId, snapshotId, requestId) = await RegisterSubmitAndGetCaseAsync(accountType, fullName);
        var reviewerClient = await CreateReviewerClientAsync();

        // 1. Claim case
        var claimResp = await reviewerClient.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null);
        var claimId = (await claimResp.Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!.ClaimId;

        // 2. Issue Approval Decision (SC-ADM-04)
        var approveReq = new HttpRequestMessage(
            HttpMethod.Post,
            $"/api/administration/verification-cases/{caseId}/decisions/approve");
        approveReq.Headers.Add("X-Claim-Id", claimId.ToString());
        approveReq.Content = JsonContent.Create(new ApproveVerificationCaseRequest("All credentials and documents fully verified."));

        var approveResp = await reviewerClient.SendAsync(approveReq);
        Assert.Equal(HttpStatusCode.OK, approveResp.StatusCode);
        var decisionResult = (await approveResp.Content.ReadFromJsonAsync<ApiResponse<VerificationDecisionResultDto>>(JsonOptions))!.Data!;
        Assert.Equal(VerificationDecisionType.IdentityApproved, decisionResult.DecisionType);
        Assert.Equal(VerificationProcessingStatus.Completed, decisionResult.ProcessingStatus);

        // 3. Verify Administration module state in PostgreSQL
        using var scope = _factory.Services.CreateScope();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var vCase = await adminDb.VerificationCases.FindAsync(caseId);
        Assert.NotNull(vCase);
        Assert.Equal(VerificationCaseStatus.Completed, vCase!.Status);
        Assert.Null(vCase.ActiveClaimId);

        var claim = await adminDb.VerificationClaims.FindAsync(claimId);
        Assert.NotNull(claim);
        Assert.Equal(VerificationClaimStatus.Released, claim!.Status);
        Assert.Equal("IdentityApproved", claim.ReleaseReason);

        var decision = await adminDb.VerificationDecisions.FirstOrDefaultAsync(d => d.CaseId == caseId);
        Assert.NotNull(decision);
        Assert.Equal(VerificationProcessingStatus.Completed, decision!.ProcessingStatus);

        // 4. Verify UserManagement official profile promotion (AD-013 / AD-030)
        var userProfile = await userDb.UserProfiles.FirstOrDefaultAsync(p => p.UserId == userId);
        Assert.NotNull(userProfile);
        Assert.True(userProfile!.IsIdentityApproved);
        Assert.Equal(snapshotId, userProfile.ApprovedIdentitySnapshotId);
        Assert.Equal(1, userProfile.OfficialIdentityVersion);
        Assert.NotNull(userProfile.OfficialIdentityPayload);

        if (accountType is "Driver" or "IndividualMerchant" or "CompanyMerchant" or "TransportOffice")
        {
            // Driver (Identity+License+Vehicle) & Merchants (Identity+Commercial) must NOT become Verified by Identity alone
            Assert.Equal("Unverified", userProfile.VerificationStatus);
            Assert.Equal(0, userProfile.VerifiedVersion);
            Assert.Null(userProfile.ApprovedAtUtc);
        }
        else
        {
            Assert.Equal("Verified", userProfile.VerificationStatus);
            Assert.Equal(1, userProfile.VerifiedVersion);
            Assert.NotNull(userProfile.ApprovedAtUtc);
        }

        var vRequest = await userDb.VerificationRequests.FindAsync(requestId);
        Assert.NotNull(vRequest);
        Assert.Equal("Approved", vRequest!.RequestStatus);

        var draft = await userDb.UserProfileDrafts.FirstOrDefaultAsync(d => d.UserProfileId == userProfile.Id);
        Assert.NotNull(draft);
        Assert.Equal("Approved", draft!.DraftStatus);

        // 5. User checks /me profile endpoint via HTTP
        var profileResp = await userClient.GetAsync("/api/user-management/profiles/me");
        Assert.Equal(HttpStatusCode.OK, profileResp.StatusCode);
        var profileView = (await profileResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileView>>(JsonOptions))!.Data!;
        Assert.Equal(accountType, profileView.AccountType.ToString());
        Assert.Equal(accountType, profileView.ProfileType.ToString());
    }

    [Fact]
    public async Task Phase6_05_RejectionDecision_SetsActionRequired_PreservesOfficialData_AndEnablesResubmission()
    {
        var (userClient, userId, caseId, _, requestId) = await RegisterSubmitAndGetCaseAsync("Customer", "Rejection Test Candidate");
        var reviewerClient = await CreateReviewerClientAsync();

        // 1. Claim case
        var claimResp = await reviewerClient.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null);
        var claimId = (await claimResp.Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!.ClaimId;

        // 2. Reject Case with structured reasons (SC-ADM-05)
        var rejectReq = new HttpRequestMessage(
            HttpMethod.Post,
            $"/api/administration/verification-cases/{caseId}/decisions/reject");
        rejectReq.Headers.Add("X-Claim-Id", claimId.ToString());
        rejectReq.Content = JsonContent.Create(new RejectVerificationCaseRequest(
            Notes: "Civil registration photo is unreadable and blurred.",
            RejectionReasons: [
                new RejectionReasonInputDto(
                    TargetType: RejectionTargetType.Document,
                    TargetIdentifier: "IdentityFront",
                    ReasonCode: "BLURRY_IMAGE",
                    Description: "The identity front photo is severely out of focus.",
                    RequiresReplacement: true)
            ]));

        var rejectResp = await reviewerClient.SendAsync(rejectReq);
        Assert.Equal(HttpStatusCode.OK, rejectResp.StatusCode);

        // 3. Verify Administration state in PostgreSQL
        using var scope = _factory.Services.CreateScope();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var vCase = await adminDb.VerificationCases.FindAsync(caseId);
        Assert.NotNull(vCase);
        Assert.Equal(VerificationCaseStatus.RejectedWaitingAction, vCase!.Status);
        Assert.Null(vCase.ActiveClaimId);

        // 4. Verify UserManagement state in PostgreSQL
        var vRequest = await userDb.VerificationRequests.FindAsync(requestId);
        Assert.NotNull(vRequest);
        Assert.Equal("Rejected", vRequest!.RequestStatus);

        var profile = await userDb.UserProfiles.FirstOrDefaultAsync(p => p.UserId == userId);
        Assert.NotNull(profile);
        Assert.Equal("Unverified", profile!.VerificationStatus); // Official data NOT modified!
        Assert.Equal(0, profile.VerifiedVersion);

        var draft = await userDb.UserProfileDrafts.FirstOrDefaultAsync(d => d.UserProfileId == profile.Id);
        Assert.NotNull(draft);
        Assert.Equal("ActionRequired", draft!.DraftStatus); // Reopened for user action!

        // 5. User inspects draft via HTTP
        var draftResp = await userClient.GetAsync("/api/user-management/profiles/me/draft");
        Assert.Equal(HttpStatusCode.OK, draftResp.StatusCode);
        var draftView = (await draftResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;
        Assert.Equal("ActionRequired", draftView.DraftStatus);
    }

    [Fact]
    public async Task Phase6_06_HistoricalMultiRoundLifecycle_Snapshot1_Rejected_Snapshot2_Approved_PromotionFromSnapshot2Only()
    {
        var (userClient, userId, caseId, snapshot1Id, request1Id) = await RegisterSubmitAndGetCaseAsync("Customer", "MultiRound Candidate");
        var reviewerClient = await CreateReviewerClientAsync();

        // --- ROUND 1: REJECTION ---
        // 1. Reviewer claims Round 1 case
        var claim1Resp = await reviewerClient.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null);
        var claim1Id = (await claim1Resp.Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!.ClaimId;

        // 2. Reviewer rejects Round 1
        var rejectReq = new HttpRequestMessage(
            HttpMethod.Post,
            $"/api/administration/verification-cases/{caseId}/decisions/reject");
        rejectReq.Headers.Add("X-Claim-Id", claim1Id.ToString());
        rejectReq.Content = JsonContent.Create(new RejectVerificationCaseRequest(
            Notes: "National ID copy requires replacement.",
            RejectionReasons: [
                new RejectionReasonInputDto(
                    TargetType: RejectionTargetType.Document,
                    TargetIdentifier: "IdentityFront",
                    ReasonCode: "ILLEGIBLE",
                    Description: "ID Front document was illegible.",
                    RequiresReplacement: true)
            ]));
        var rejectResp = await reviewerClient.SendAsync(rejectReq);
        Assert.Equal(HttpStatusCode.OK, rejectResp.StatusCode);

        // --- USER ACTION: REPLACE DOCUMENT & RESUBMIT ---
        // 3. User checks draft
        var draftResp = await userClient.GetAsync("/api/user-management/profiles/me/draft");
        var draft = (await draftResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;
        Assert.Equal("ActionRequired", draft.DraftStatus);
        var editVersion = draft.EditVersion;

        // Find existing IdentityFront doc to replace
        var existingFrontDoc = draft.Documents.First(d => d.DocumentType == "IdentityFront");

        // 4. User replaces document (PUT /documents/{id})
        var pngBytes = CreateValidPngBytes(2048);
        using var replaceForm = new MultipartFormDataContent();
        using var replaceFile = new ByteArrayContent(pngBytes);
        replaceFile.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        replaceForm.Add(replaceFile, "file", "front_clear_v2.png");
        replaceForm.Add(new StringContent(editVersion.ToString()), "expectedEditVersion");

        var replaceResp = await userClient.PutAsync($"/api/user-management/profiles/me/draft/documents/{existingFrontDoc.DocumentId}", replaceForm);
        Assert.Equal(HttpStatusCode.OK, replaceResp.StatusCode);
        editVersion++;

        // 5. User updates first/family name in Round 2
        await userClient.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = editVersion,
            firstName = "MultiRound",
            fatherName = "Candidate",
            grandfatherName = "Ali",
            familyName = "Corrected",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = "9988776655",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1990-01-01"
        });
        editVersion++;

        // 6. User re-submits draft (Round 2 Submission)
        var submit2Resp = await userClient.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = editVersion
        });
        Assert.Equal(HttpStatusCode.OK, submit2Resp.StatusCode);
        var submit2Result = (await submit2Resp.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;
        var snapshot2Id = submit2Result.SnapshotId;
        var request2Id = submit2Result.RequestId;

        Assert.NotEqual(snapshot1Id, snapshot2Id);
        Assert.NotEqual(request1Id, request2Id);

        // --- VERIFY REOPENED CASE IN ADMINISTRATION ---
        Guid case2Id;
        using (var scope = _factory.Services.CreateScope())
        {
            var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

            var case1AfterResubmit = await adminDb.VerificationCases.FindAsync(caseId);
            Assert.NotNull(case1AfterResubmit);
            Assert.Equal(VerificationCaseStatus.RejectedWaitingAction, case1AfterResubmit!.Status);
            Assert.Equal(snapshot1Id, case1AfterResubmit.SnapshotId);

            var case2 = await adminDb.VerificationCases.FirstOrDefaultAsync(c => c.VerificationRequestId == request2Id);
            Assert.NotNull(case2);
            Assert.Equal(VerificationCaseStatus.Reopened, case2!.Status);
            Assert.Equal(1, case2.ReopenCount);
            Assert.Equal(2, case2.SubmissionNumber);
            Assert.Equal(snapshot2Id, case2.SnapshotId);
            case2Id = case2.Id;

            // Verify both snapshots exist in UserManagement
            var snap1 = await userDb.VerificationSnapshots.FindAsync(snapshot1Id);
            Assert.NotNull(snap1);
            Assert.Equal(1, snap1!.SubmissionNumber);

            var snap2 = await userDb.VerificationSnapshots.FindAsync(snapshot2Id);
            Assert.NotNull(snap2);
            Assert.Equal(2, snap2!.SubmissionNumber);

            // Verify old document is preserved as Superseded (AD-029) because Snapshot 1 references it!
            var oldDoc = await userDb.ProfileDocuments.FindAsync(existingFrontDoc.DocumentId);
            Assert.NotNull(oldDoc);
            Assert.Equal("Superseded", oldDoc!.DocumentStatus);
        }

        // Verify queue surfaces Round 2 as resubmission
        var resubQueueResp = await reviewerClient.GetAsync($"/api/administration/verification-queue?isResubmission=true&searchTerm={case2Id}");
        Assert.Equal(HttpStatusCode.OK, resubQueueResp.StatusCode);
        var resubQueue = await resubQueueResp.Content.ReadFromJsonAsync<ApiResponse<PagedResult<VerificationQueueItemDto>>>(JsonOptions);
        Assert.Contains(resubQueue!.Data!.Items, i => i.CaseId == case2Id && i.IsResubmission && i.SubmissionNumber == 2 && i.Status == VerificationCaseStatus.Reopened);

        // --- ROUND 2: REVIEWER APPROVES REOPENED CASE ---
        // 7. Reviewer claims reopened case (Case 2)
        var claim2Resp = await reviewerClient.PostAsync($"/api/administration/verification-cases/{case2Id}/claim", null);
        Assert.Equal(HttpStatusCode.OK, claim2Resp.StatusCode);
        var claim2Id = (await claim2Resp.Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!.ClaimId;

        // 8. Reviewer approves Round 2 (Case 2)
        var approve2Req = new HttpRequestMessage(
            HttpMethod.Post,
            $"/api/administration/verification-cases/{case2Id}/decisions/approve");
        approve2Req.Headers.Add("X-Claim-Id", claim2Id.ToString());
        approve2Req.Content = JsonContent.Create(new ApproveVerificationCaseRequest("Clear replaced document accepted."));

        var approve2Resp = await reviewerClient.SendAsync(approve2Req);
        Assert.Equal(HttpStatusCode.OK, approve2Resp.StatusCode);

        // 9. Final PostgreSQL state: Official profile promoted from Snapshot 2 ONLY & Case 1 stays RejectedWaitingAction!
        using (var finalScope = _factory.Services.CreateScope())
        {
            var adminDb = finalScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var userDb = finalScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

            var finalCase1 = await adminDb.VerificationCases.FindAsync(caseId);
            Assert.Equal(VerificationCaseStatus.RejectedWaitingAction, finalCase1!.Status);

            var finalCase2 = await adminDb.VerificationCases.FindAsync(case2Id);
            Assert.Equal(VerificationCaseStatus.Completed, finalCase2!.Status);
            Assert.Equal(snapshot2Id, finalCase2.SnapshotId);

            var finalProfile = await userDb.UserProfiles.FirstOrDefaultAsync(p => p.UserId == userId);
            Assert.NotNull(finalProfile);
            Assert.Equal("Verified", finalProfile!.VerificationStatus);
            Assert.Equal(1, finalProfile.VerifiedVersion);
            Assert.Equal("MultiRound Candidate Ali Corrected", finalProfile.FullName); // From Snapshot 2!
        }
    }

    [Fact]
    public async Task Phase6_07_SuperAdmin_Overrides_ForceRelease_And_Reopen_Succeeds()
    {
        var (_, _, caseId, _, _) = await RegisterSubmitAndGetCaseAsync("Customer", "Override Test Individual");
        var reviewerClient = await CreateReviewerClientAsync();
        var superAdminClient = await CreateSuperAdminClientAsync();

        // 1. Reviewer claims case
        var claimResp = await reviewerClient.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null);
        Assert.Equal(HttpStatusCode.OK, claimResp.StatusCode);

        // 2. Regular reviewer cannot force release claim -> 403 Forbidden
        var unauthorizedForceResp = await reviewerClient.PostAsJsonAsync(
            $"/api/administration/verification-cases/{caseId}/force-release-claim",
            new ForceReleaseClaimRequest("Unauthorized reviewer attempt."));
        Assert.Equal(HttpStatusCode.Forbidden, unauthorizedForceResp.StatusCode);

        // 3. SuperAdmin force releases claim (SC-ADM-06)
        var superAdminForceResp = await superAdminClient.PostAsJsonAsync(
            $"/api/administration/verification-cases/{caseId}/force-release-claim",
            new ForceReleaseClaimRequest("Reviewer unresponsive on urgent case."));
        Assert.Equal(HttpStatusCode.OK, superAdminForceResp.StatusCode);

        var overrideDto = (await superAdminForceResp.Content.ReadFromJsonAsync<ApiResponse<AdminOverrideOperationDto>>(JsonOptions))!.Data!;
        Assert.Equal(AdminOverrideType.ForceReleaseClaim, overrideDto.OperationType);

        // Case is back to Open
        using (var scope = _factory.Services.CreateScope())
        {
            var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var vCase = await adminDb.VerificationCases.FindAsync(caseId);
            Assert.Equal(VerificationCaseStatus.Open, vCase!.Status);
            Assert.Null(vCase.ActiveClaimId);
        }

        // 4. SuperAdmin claims & completes case
        var claim2 = (await (await superAdminClient.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null))
            .Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!;

        var appReq = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{caseId}/decisions/approve");
        appReq.Headers.Add("X-Claim-Id", claim2.ClaimId.ToString());
        appReq.Content = JsonContent.Create(new ApproveVerificationCaseRequest("SuperAdmin direct approval."));
        await superAdminClient.SendAsync(appReq);

        // 5. Regular reviewer cannot reopen closed case -> 403 Forbidden
        var unauthReopenResp = await reviewerClient.PostAsJsonAsync(
            $"/api/administration/verification-cases/{caseId}/reopen",
            new CaseReopenRequest("Reviewer reopening attempt."));
        Assert.Equal(HttpStatusCode.Forbidden, unauthReopenResp.StatusCode);

        // 6. SuperAdmin reopens completed case
        var superAdminReopenResp = await superAdminClient.PostAsJsonAsync(
            $"/api/administration/verification-cases/{caseId}/reopen",
            new CaseReopenRequest("New evidence discovered requiring re-audit."));
        Assert.Equal(HttpStatusCode.OK, superAdminReopenResp.StatusCode);

        using (var scope = _factory.Services.CreateScope())
        {
            var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var vCase = await adminDb.VerificationCases.FindAsync(caseId);
            Assert.Equal(VerificationCaseStatus.Reopened, vCase!.Status);
        }

        // 7. SuperAdmin queries case override history (GET /overrides -> 200 OK), Reviewer gets 403 Forbidden
        var unauthOverridesResp = await reviewerClient.GetAsync($"/api/administration/verification-cases/{caseId}/overrides");
        Assert.Equal(HttpStatusCode.Forbidden, unauthOverridesResp.StatusCode);

        var overridesResp = await superAdminClient.GetAsync($"/api/administration/verification-cases/{caseId}/overrides");
        Assert.Equal(HttpStatusCode.OK, overridesResp.StatusCode);
        var overridesResult = await overridesResp.Content.ReadFromJsonAsync<ApiResponse<List<AdminOverrideOperationDto>>>(JsonOptions);
        Assert.NotNull(overridesResult?.Data);
        Assert.Contains(overridesResult.Data, o => o.OperationType == AdminOverrideType.ForceReleaseClaim);
        Assert.Contains(overridesResult.Data, o => o.OperationType == AdminOverrideType.CaseReopening);
    }

    [Fact]
    public async Task Phase6_09_AlreadyVerifiedUser_UpdateRejected_PreservesPriorVerifiedIdentity_AD013()
    {
        var originalName = "Verified Original Identity";
        var (userClient, userId, case1Id, _, _) = await RegisterSubmitAndGetCaseAsync("Customer", originalName);
        var reviewerClient = await CreateReviewerClientAsync();

        // 1. Round 1 approved -> Official profile becomes Verified v1
        var claim1Resp = await reviewerClient.PostAsync($"/api/administration/verification-cases/{case1Id}/claim", null);
        Assert.Equal(HttpStatusCode.OK, claim1Resp.StatusCode);
        var claim1Id = (await claim1Resp.Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!.ClaimId;

        var approve1Req = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{case1Id}/decisions/approve");
        approve1Req.Headers.Add("X-Claim-Id", claim1Id.ToString());
        approve1Req.Content = JsonContent.Create(new ApproveVerificationCaseRequest("Initial verification approved."));
        var approve1Resp = await reviewerClient.SendAsync(approve1Req);
        Assert.Equal(HttpStatusCode.OK, approve1Resp.StatusCode);

        // 2. Verified user updates draft and submits Round 2 update
        var draftResp = await userClient.GetAsync("/api/user-management/profiles/me/draft");
        Assert.Equal(HttpStatusCode.OK, draftResp.StatusCode);
        var draft = (await draftResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;
        var version = draft.EditVersion;

        var editResp = await userClient.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = version,
            firstName = "Rejected",
            fatherName = "Update",
            grandfatherName = "Candidate",
            familyName = "Name",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = "9988776655",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1990-01-01"
        });
        Assert.Equal(HttpStatusCode.OK, editResp.StatusCode);
        version++;

        var submit2Resp = await userClient.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = version
        });
        Assert.Equal(HttpStatusCode.OK, submit2Resp.StatusCode);
        var submit2Result = (await submit2Resp.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;

        // 3. Reviewer claims & rejects Round 2 update
        Guid case2Id;
        using (var scope = _factory.Services.CreateScope())
        {
            var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var case2 = await adminDb.VerificationCases.FirstOrDefaultAsync(c => c.VerificationRequestId == submit2Result.RequestId);
            Assert.NotNull(case2);
            Assert.Equal(VerificationCaseStatus.Reopened, case2!.Status);
            case2Id = case2.Id;
        }

        var claim2Resp = await reviewerClient.PostAsync($"/api/administration/verification-cases/{case2Id}/claim", null);
        Assert.Equal(HttpStatusCode.OK, claim2Resp.StatusCode);
        var claim2Id = (await claim2Resp.Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!.ClaimId;

        var reject2Req = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{case2Id}/decisions/reject");
        reject2Req.Headers.Add("X-Claim-Id", claim2Id.ToString());
        reject2Req.Content = JsonContent.Create(new RejectVerificationCaseRequest(
            Notes: "Updated full name mismatch with official document.",
            RejectionReasons: [
                new RejectionReasonInputDto(
                    TargetType: RejectionTargetType.Field,
                    TargetIdentifier: "fullName",
                    ReasonCode: "NAME_MISMATCH",
                    Description: "Submitted update name does not match ID.",
                    RequiresReplacement: false)
            ]));
        var reject2Resp = await reviewerClient.SendAsync(reject2Req);
        Assert.Equal(HttpStatusCode.OK, reject2Resp.StatusCode);

        // 4. Verify AD-013: Draft is ActionRequired, Case 2 is RejectedWaitingAction, Official Profile REMAINS Verified v1 with Original Name!
        using (var finalScope = _factory.Services.CreateScope())
        {
            var adminDb = finalScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var userDb = finalScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

            var finalCase2 = await adminDb.VerificationCases.FindAsync(case2Id);
            Assert.Equal(VerificationCaseStatus.RejectedWaitingAction, finalCase2!.Status);

            var officialProfile = await userDb.UserProfiles.FirstOrDefaultAsync(p => p.UserId == userId);
            Assert.NotNull(officialProfile);
            Assert.Equal("Verified", officialProfile!.VerificationStatus);
            Assert.Equal(1, officialProfile.VerifiedVersion);
            Assert.Equal($"{originalName} Ali Saleh Hamoola", officialProfile.FullName);

            var finalDraft = await userDb.UserProfileDrafts.FirstOrDefaultAsync(d => d.UserProfileId == officialProfile.Id);
            Assert.Equal("ActionRequired", finalDraft!.DraftStatus);
        }
    }

    [Fact]
    public async Task Phase6_08_Security_RBAC_And_NegativeValidation_Enforced()
    {
        var unauthedClient = _factory.CreateClient();

        // 1. Unauthenticated request without JWT -> 401 Unauthorized
        var unauthQueue = await unauthedClient.GetAsync("/api/administration/verification-queue");
        Assert.Equal(HttpStatusCode.Unauthorized, unauthQueue.StatusCode);

        // 2. Regular user cannot access administration endpoints -> 403 Forbidden
        var (regularClient, _, caseId, _, _) = await RegisterSubmitAndGetCaseAsync("Customer", "Regular User Perm Check");
        var regularQueueResp = await regularClient.GetAsync("/api/administration/verification-queue");
        Assert.Equal(HttpStatusCode.Forbidden, regularQueueResp.StatusCode);

        var regularClaimResp = await regularClient.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null);
        Assert.Equal(HttpStatusCode.Forbidden, regularClaimResp.StatusCode);

        var reviewerClient = await CreateReviewerClientAsync();

        // 3. Reject decision without X-Claim-Id header -> 400 Bad Request
        var noHeaderApprove = new HttpRequestMessage(
            HttpMethod.Post,
            $"/api/administration/verification-cases/{caseId}/decisions/approve");
        var noHeaderResp = await reviewerClient.SendAsync(noHeaderApprove);
        Assert.Equal(HttpStatusCode.BadRequest, noHeaderResp.StatusCode);

        // 4. Claim case
        var claimResp = await reviewerClient.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null);
        var claimId = (await claimResp.Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!.ClaimId;

        // 5. Reject without rejection reasons -> 400 Bad Request
        var emptyRejectReq = new HttpRequestMessage(
            HttpMethod.Post,
            $"/api/administration/verification-cases/{caseId}/decisions/reject");
        emptyRejectReq.Headers.Add("X-Claim-Id", claimId.ToString());
        emptyRejectReq.Content = JsonContent.Create(new RejectVerificationCaseRequest(
            Notes: "Missing reasons.",
            RejectionReasons: []));
        var emptyRejectResp = await reviewerClient.SendAsync(emptyRejectReq);
        Assert.Equal(HttpStatusCode.BadRequest, emptyRejectResp.StatusCode);
    }
}
