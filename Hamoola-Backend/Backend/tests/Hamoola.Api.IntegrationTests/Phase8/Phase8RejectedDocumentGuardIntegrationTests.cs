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

namespace Hamoola.Api.IntegrationTests.Phase8;

[Collection("DatabaseCollection")]
public sealed class Phase8RejectedDocumentGuardIntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;
    private const string AccessTokenHeader = "X-Registration-Access-Token";
    private const string ReviewerPhone = "+967770000001";
    private const string ReviewerPassword = "ReviewerDevPass123!";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public Phase8RejectedDocumentGuardIntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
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

    private async Task<HttpClient> CreateReviewerClientAsync()
    {
        var client = _factory.CreateClient();
        var loginResp = await client.PostAsJsonAsync("/api/identity/auth/admin/login", new LoginRequest(ReviewerPhone, ReviewerPassword));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var loginResult = await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions);
        var authedClient = _factory.CreateClient();
        authedClient.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", loginResult!.Data!.AccessToken);
        return authedClient;
    }

    private async Task<(HttpClient Client, Guid UserId, Guid ProfileId, Guid CaseId, Guid SnapshotId, Guid RequestId)> RegisterSubmitAndGetCaseAsync(
        string accountType,
        string fullName)
    {
        var client = _factory.CreateClient();
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        var password = "StrongPassword#2026";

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

        var verifyReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startResult.RegistrationBindingId}/otp/verify")
        {
            Content = JsonContent.Create(new VerifyRegistrationOtpRequest(otp!))
        };
        verifyReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);
        Assert.Equal(HttpStatusCode.OK, (await client.SendAsync(verifyReq)).StatusCode);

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

        var loginResp = await client.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var tokenResult = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!;

        var authed = _factory.CreateClient();
        authed.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokenResult.Data!.AccessToken);

        var draftInitResp = await authed.GetAsync("/api/user-management/profiles/me/draft");
        Assert.Equal(HttpStatusCode.OK, draftInitResp.StatusCode);
        var draft = (await draftInitResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;
        var ev = draft.EditVersion;

        var idResp = await authed.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = ev,
            firstName = fullName,
            fatherName = "Ali",
            grandfatherName = "Saleh",
            familyName = "Guard",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = "1234567890",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1990-01-01"
        });
        Assert.Equal(HttpStatusCode.OK, idResp.StatusCode);
        ev++;

        if (accountType != "Customer")
        {
            object specData = accountType switch
            {
                "Driver" => new { licenseNumber = "DRV-81", licenseExpiry = "2029-12-31" },
                "IndividualMerchant" => new { businessName = fullName, commercialRegisterNumber = "CR-81" },
                "TransportOffice" => new { officeName = fullName, permitNumber = "OFF-81" },
                "TransportCompany" => new { companyName = fullName, commercialRegisterNumber = "COMP-81", fleetCapacity = 10 },
                _ => new { }
            };

            var specResp = await authed.PutAsJsonAsync("/api/user-management/profiles/me/draft/specialized", new
            {
                expectedEditVersion = ev,
                specializedData = specData
            });
            Assert.Equal(HttpStatusCode.OK, specResp.StatusCode);
            ev++;
        }

        string[] requiredDocs = accountType switch
        {
            "Driver" => ["PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie", "DriverLicenseFront"],
            "IndividualMerchant" => ["PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie", "CommercialRegistryPdf"],
            "TransportOffice" => ["PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie", "CommercialRegistryPdf", "TransportAuthorityLicensePdf"],
            "TransportCompany" => ["PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie", "CommercialRegistryPdf", "TransportAuthorityLicensePdf"],
            _ => ["PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie"]
        };

        foreach (var docType in requiredDocs)
        {
            var isPdf = docType.EndsWith("Pdf", StringComparison.OrdinalIgnoreCase);
            using var form = new MultipartFormDataContent();
            using var fileContent = new ByteArrayContent(isPdf ? CreateValidPdfBytes() : CreateValidPngBytes());
            fileContent.Headers.ContentType = new MediaTypeHeaderValue(isPdf ? "application/pdf" : "image/png");
            form.Add(fileContent, "file", isPdf ? $"{docType}.pdf" : $"{docType}.png");
            form.Add(new StringContent(docType), "documentType");
            form.Add(new StringContent(ev.ToString()), "expectedEditVersion");

            var upResp = await authed.PostAsync("/api/user-management/profiles/me/draft/documents", form);
            Assert.Equal(HttpStatusCode.Created, upResp.StatusCode);
            ev++;
        }

        var submitResp = await authed.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = ev
        });
        Assert.Equal(HttpStatusCode.OK, submitResp.StatusCode);
        var submitData = (await submitResp.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;

        using var scope = _factory.Services.CreateScope();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var vCase = await adminDb.VerificationCases.FirstOrDefaultAsync(c => c.VerificationRequestId == submitData.RequestId);
        Assert.NotNull(vCase);
        var profile = await userDb.UserProfiles.FirstAsync(p => p.UserId == userId);

        return (authed, userId, profile.Id, vCase!.Id, submitData.SnapshotId, submitData.RequestId);
    }

    private static async Task RejectCaseAsync(HttpClient reviewerClient, Guid caseId, params RejectionReasonInputDto[] reasons)
    {
        var claimResp = await reviewerClient.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null);
        Assert.Equal(HttpStatusCode.OK, claimResp.StatusCode);
        var claimId = (await claimResp.Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!.ClaimId;

        var req = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{caseId}/decisions/reject");
        req.Headers.Add("X-Claim-Id", claimId.ToString());
        req.Content = JsonContent.Create(new RejectVerificationCaseRequest("Please replace rejected documents.", reasons));
        var resp = await reviewerClient.SendAsync(req);
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
    }

    private static async Task ApproveCaseAsync(HttpClient reviewerClient, Guid caseId)
    {
        var claimResp = await reviewerClient.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null);
        Assert.Equal(HttpStatusCode.OK, claimResp.StatusCode);
        var claimId = (await claimResp.Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!.ClaimId;

        var req = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{caseId}/decisions/approve");
        req.Headers.Add("X-Claim-Id", claimId.ToString());
        req.Content = JsonContent.Create(new ApproveVerificationCaseRequest("Verified after replacement."));
        var resp = await reviewerClient.SendAsync(req);
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
    }

    private static async Task<int> ReplaceDocAsync(HttpClient userClient, Guid documentId, int editVersion)
    {
        using var form = new MultipartFormDataContent();
        using var fileContent = new ByteArrayContent(CreateValidPngBytes(2048));
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        form.Add(fileContent, "file", "replaced.png");
        form.Add(new StringContent(editVersion.ToString()), "expectedEditVersion");

        var resp = await userClient.PutAsync($"/api/user-management/profiles/me/draft/documents/{documentId}", form);
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        return editVersion + 1;
    }

    [Fact]
    public async Task CommercialRejection_BlocksResubmissionUntilReplaced_PreservesOldSnapshotAndDocument_ThenApproves()
    {
        var (userClient, userId, profileId, case1Id, snapshot1Id, request1Id) =
            await RegisterSubmitAndGetCaseAsync("IndividualMerchant", "Phase8.1 Guard Commercial");
        var reviewerClient = await CreateReviewerClientAsync();

        // 1. Reject only IdentityFront
        await RejectCaseAsync(reviewerClient, case1Id,
            new RejectionReasonInputDto(RejectionTargetType.Document, "IdentityFront", "BLURRY_IMAGE", "Blurry ID front", true));

        // 2. Verify IdentityFront is Rejected, CommercialRegistryPdf remains Uploaded
        var draftResp = await userClient.GetAsync("/api/user-management/profiles/me/draft");
        Assert.Equal(HttpStatusCode.OK, draftResp.StatusCode);
        var draft = (await draftResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;
        Assert.Equal("ActionRequired", draft.DraftStatus);

        var idDoc = draft.Documents.First(d => d.DocumentType == "IdentityFront");
        var crDoc = draft.Documents.First(d => d.DocumentType == "CommercialRegistryPdf");
        Assert.Equal("Rejected", idDoc.DocumentStatus);
        Assert.Contains("BLURRY_IMAGE", idDoc.RejectionReason);
        Assert.Equal("Uploaded", crDoc.DocumentStatus);
        Assert.Null(crDoc.RejectionReason);

        // 3. Premature resubmit MUST FAIL with 409 REJECTED_DOCUMENTS_NOT_REPLACED and create NO new snapshot/request
        var prematureResp = await userClient.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = draft.EditVersion
        });
        Assert.Equal(HttpStatusCode.Conflict, prematureResp.StatusCode);
        var prematureError = await prematureResp.Content.ReadFromJsonAsync<ApiResponse<object>>(JsonOptions);
        Assert.Contains("REJECTED_DOCUMENTS_NOT_REPLACED", prematureError!.Errors!);

        using (var checkScope = _factory.Services.CreateScope())
        {
            var userDb = checkScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            Assert.Equal(1, await userDb.VerificationSnapshots.CountAsync(s => s.UserProfileId == profileId));
            Assert.Equal(1, await userDb.VerificationRequests.CountAsync(r => r.UserProfileId == profileId));
            var unchangedDraft = await userDb.UserProfileDrafts.FirstAsync(d => d.UserProfileId == profileId);
            Assert.Equal("ActionRequired", unchangedDraft.DraftStatus);
        }

        // 4. Concurrency check on replacement with stale editVersion
        using (var staleForm = new MultipartFormDataContent())
        using (var staleFile = new ByteArrayContent(CreateValidPngBytes()))
        {
            staleFile.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            staleForm.Add(staleFile, "file", "stale.png");
            staleForm.Add(new StringContent((draft.EditVersion - 1).ToString()), "expectedEditVersion");
            var staleResp = await userClient.PutAsync($"/api/user-management/profiles/me/draft/documents/{idDoc.DocumentId}", staleForm);
            Assert.Equal(HttpStatusCode.Conflict, staleResp.StatusCode);
        }

        // 5. Replace IdentityFront with correct editVersion
        var nextVersion = await ReplaceDocAsync(userClient, idDoc.DocumentId, draft.EditVersion);

        // 6. Verify old document is Superseded with historical RejectionReason preserved & Snapshot #1 untouched
        using (var postReplaceScope = _factory.Services.CreateScope())
        {
            var userDb = postReplaceScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var oldDoc = await userDb.ProfileDocuments.FirstAsync(d => d.Id == idDoc.DocumentId);
            Assert.Equal("Superseded", oldDoc.DocumentStatus);
            Assert.Contains("BLURRY_IMAGE", oldDoc.RejectionReason);

            var newDoc = await userDb.ProfileDocuments.FirstOrDefaultAsync(d =>
                d.UserProfileId == profileId && d.DocumentType == "IdentityFront" && d.DocumentStatus == "Uploaded");
            Assert.NotNull(newDoc);
            Assert.NotEqual(oldDoc.Id, newDoc!.Id);

            var snap1Docs = await userDb.VerificationSnapshotDocuments
                .Where(sd => sd.SnapshotId == snapshot1Id)
                .ToListAsync();
            Assert.Contains(snap1Docs, sd => sd.DocumentId == oldDoc.Id);
            Assert.DoesNotContain(snap1Docs, sd => sd.DocumentId == newDoc.Id);
        }

        // 7. Resubmit succeeds, creates Snapshot #2 and reopened Case #2, and Reviewer approves
        var resubmitResp = await userClient.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = nextVersion
        });
        Assert.Equal(HttpStatusCode.OK, resubmitResp.StatusCode);
        var resubmitData = (await resubmitResp.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;
        Assert.NotEqual(snapshot1Id, resubmitData.SnapshotId);
        Assert.NotEqual(request1Id, resubmitData.RequestId);

        Guid case2Id;
        using (var caseScope = _factory.Services.CreateScope())
        {
            var adminDb = caseScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var case2 = await adminDb.VerificationCases.FirstOrDefaultAsync(c => c.VerificationRequestId == resubmitData.RequestId);
            Assert.NotNull(case2);
            case2Id = case2!.Id;
        }

        await ApproveCaseAsync(reviewerClient, case2Id);

        using (var finalScope = _factory.Services.CreateScope())
        {
            var userDb = finalScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var finalProfile = await userDb.UserProfiles.FirstAsync(p => p.UserId == userId);
            Assert.True(finalProfile.IsIdentityApproved);
            Assert.Equal("Unverified", finalProfile.VerificationStatus);
        }
    }

    [Fact]
    public async Task DriverTwoDocumentsRejected_ReplacingOnlyOneStillBlocks_ReplacingBothAllowsResubmission()
    {
        var (userClient, _, profileId, case1Id, _, _) =
            await RegisterSubmitAndGetCaseAsync("Driver", "Phase8.1 TwoDocs Driver");
        var reviewerClient = await CreateReviewerClientAsync();

        await RejectCaseAsync(reviewerClient, case1Id,
            new RejectionReasonInputDto(RejectionTargetType.Document, "IdentityFront", "BLURRY_IMAGE", "Blurry ID", true),
            new RejectionReasonInputDto(RejectionTargetType.Document, "DriverLicenseFront", "EXPIRED", "Expired license", true));

        var draft = (await (await userClient.GetAsync("/api/user-management/profiles/me/draft"))
            .Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;
        var idDoc = draft.Documents.First(d => d.DocumentType == "IdentityFront");
        var licenseDoc = draft.Documents.First(d => d.DocumentType == "DriverLicenseFront");
        var photoDoc = draft.Documents.First(d => d.DocumentType == "PersonalPhoto");

        Assert.Equal("Rejected", idDoc.DocumentStatus);
        Assert.Equal("Rejected", licenseDoc.DocumentStatus);
        Assert.Equal("Uploaded", photoDoc.DocumentStatus);

        // Replace ONLY IdentityFront
        var ev = await ReplaceDocAsync(userClient, idDoc.DocumentId, draft.EditVersion);

        // Resubmit MUST STILL FAIL because DriverLicenseFront is still Rejected
        var partialSubmit = await userClient.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = ev
        });
        Assert.Equal(HttpStatusCode.Conflict, partialSubmit.StatusCode);
        var err = await partialSubmit.Content.ReadFromJsonAsync<ApiResponse<object>>(JsonOptions);
        Assert.Contains("REJECTED_DOCUMENTS_NOT_REPLACED", err!.Errors!);

        using (var checkScope = _factory.Services.CreateScope())
        {
            var userDb = checkScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            Assert.Equal(1, await userDb.VerificationSnapshots.CountAsync(s => s.UserProfileId == profileId));
        }

        // Now replace DriverLicenseFront as well
        ev = await ReplaceDocAsync(userClient, licenseDoc.DocumentId, ev);

        // Resubmit MUST SUCCEED now
        var fullSubmit = await userClient.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = ev
        });
        Assert.Equal(HttpStatusCode.OK, fullSubmit.StatusCode);
    }

    [Theory]
    [InlineData("Customer")]
    [InlineData("IndividualMerchant")]
    [InlineData("Driver")]
    [InlineData("TransportOffice")]
    [InlineData("TransportCompany")]
    public async Task AllFiveAccountTypes_EnforceRejectedDocumentGuard_ThenApproveAfterReplacement(string accountType)
    {
        var (userClient, userId, _, case1Id, _, _) =
            await RegisterSubmitAndGetCaseAsync(accountType, $"Phase8.1 Guard {accountType}");
        var reviewerClient = await CreateReviewerClientAsync();

        await RejectCaseAsync(reviewerClient, case1Id,
            new RejectionReasonInputDto(RejectionTargetType.Document, "IdentityFront", "BLURRY_IMAGE", "Blurry ID", true));

        var draft = (await (await userClient.GetAsync("/api/user-management/profiles/me/draft"))
            .Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;
        var idDoc = draft.Documents.First(d => d.DocumentType == "IdentityFront");
        Assert.Equal("Rejected", idDoc.DocumentStatus);

        var blockedResp = await userClient.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = draft.EditVersion
        });
        Assert.Equal(HttpStatusCode.Conflict, blockedResp.StatusCode);

        var nextVersion = await ReplaceDocAsync(userClient, idDoc.DocumentId, draft.EditVersion);
        var submit2Resp = await userClient.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = nextVersion
        });
        Assert.Equal(HttpStatusCode.OK, submit2Resp.StatusCode);
        var submit2Data = (await submit2Resp.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;

        Guid case2Id;
        using (var caseScope = _factory.Services.CreateScope())
        {
            var adminDb = caseScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            case2Id = (await adminDb.VerificationCases.FirstAsync(c => c.VerificationRequestId == submit2Data.RequestId)).Id;
        }

        await ApproveCaseAsync(reviewerClient, case2Id);

        using (var finalScope = _factory.Services.CreateScope())
        {
            var userDb = finalScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var profile = await userDb.UserProfiles.FirstAsync(p => p.UserId == userId);
            Assert.True(profile.IsIdentityApproved);
            Assert.Equal(1, profile.OfficialIdentityVersion);
            if (accountType is "Driver" or "IndividualMerchant" or "CompanyMerchant" or "TransportOffice")
            {
                Assert.Equal("Unverified", profile.VerificationStatus);
                Assert.Equal(0, profile.VerifiedVersion);
            }
            else
            {
                Assert.Equal("Verified", profile.VerificationStatus);
                Assert.Equal(1, profile.VerifiedVersion);
            }
        }
    }
}

