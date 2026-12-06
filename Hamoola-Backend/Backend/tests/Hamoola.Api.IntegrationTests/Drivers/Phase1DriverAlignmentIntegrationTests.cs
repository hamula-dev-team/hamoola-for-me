using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.TransportResources.Application.DTOs;
using Hamoola.TransportResources.Domain.Entities;
using Hamoola.TransportResources.Domain.Enums;
using Hamoola.TransportResources.Infrastructure;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.DriverManagement.Application.DTOs;
using Hamoola.DriverManagement.Domain.Enums;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.Drafts;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;
using CompleteRegistrationRequest = Hamoola.UserManagement.Application.CompleteRegistrationRequest;

namespace Hamoola.Api.IntegrationTests.Drivers;

[Collection("DatabaseCollection")]
public sealed class Phase1DriverAlignmentIntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private const string AccessTokenHeader = "X-Registration-Access-Token";
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public Phase1DriverAlignmentIntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private static byte[] ValidPngBytes()
    {
        var bytes = new byte[512];
        bytes[0] = 0x89;
        bytes[1] = 0x50;
        bytes[2] = 0x4E;
        bytes[3] = 0x47;
        return bytes;
    }

    private Task<(HttpClient Client, Guid UserId, Guid ProfileId, string Phone)> RegisterDriverAndLoginAsync(string fullName) =>
        RegisterAndLoginAsync("Driver", fullName);

    private async Task<(HttpClient Client, Guid UserId, Guid ProfileId, string Phone)> RegisterAndLoginAsync(string accountType, string fullName)
    {
        var anon = _factory.CreateClient();
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        const string password = "StrongPassword#2026";

        var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations")
        {
            Content = JsonContent.Create(new StartRegistrationRequest(
                Guid.NewGuid(), accountType, fullName, phone, true, "local-test-v1"))
        };
        startReq.Headers.Add("X-Hamoola-Client-Channel", "Mobile");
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
        Assert.Equal(HttpStatusCode.OK, (await anon.SendAsync(completeReq)).StatusCode);

        var loginResp = await anon.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var tokens = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;

        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var profile = await db.UserProfiles.AsNoTracking().FirstAsync(p => p.FullName == fullName);

        return (client, profile.UserId, profile.Id, phone);
    }

    [Fact]
    public async Task Http_PersonalIdentityIsolation_PendingOperations_ActionRequired_AndApprovedGuard_WorkEndToEnd()
    {
        var (client, userId, profileId, _) = await RegisterDriverAndLoginAsync($"AlignmentDriver_{Guid.NewGuid():N}"[..24]);

        // Initialize drafts via HTTP GET
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/user-management/profiles/me/draft")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/user-management/drivers/me/draft/license")).StatusCode);

        Guid licReqId;
        Guid idReqId;
        Guid? vehicleDraftId = null;

        // 1. Seed cross-section verification requests (null Rejected, DriverLicense Rejected, PersonalIdentity Approved later)
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var t0 = DateTimeOffset.UtcNow.AddMinutes(-20);

            var nullSnap = new VerificationSnapshot
            {
                Id = Guid.NewGuid(),
                UserProfileId = profileId,
                SubmissionNumber = 1,
                AccountType = "Driver",
                DraftSubjectType = null,
                SnapshotDataPayload = "{}",
                SnapshotSha256 = "h1",
                CapturedAtUtc = t0
            };
            db.VerificationSnapshots.Add(nullSnap);
            db.VerificationRequests.Add(new VerificationRequest
            {
                Id = Guid.NewGuid(),
                UserProfileId = profileId,
                SnapshotId = nullSnap.Id,
                SubmissionNumber = 1,
                DraftSubjectType = null,
                RequestStatus = "Rejected",
                RejectionReasonSummary = "Legacy Null Rejected",
                SubmittedAtUtc = t0,
                DecidedAtUtc = t0,
                CreatedAtUtc = t0,
                UpdatedAtUtc = t0
            });

            var licSnap = new VerificationSnapshot
            {
                Id = Guid.NewGuid(),
                UserProfileId = profileId,
                SubmissionNumber = 2,
                AccountType = "Driver",
                DraftSubjectType = DraftSubjectType.DriverLicense,
                SnapshotDataPayload = "{}",
                SnapshotSha256 = "h2",
                CapturedAtUtc = t0.AddMinutes(5)
            };
            db.VerificationSnapshots.Add(licSnap);
            var licReq = new VerificationRequest
            {
                Id = Guid.NewGuid(),
                UserProfileId = profileId,
                SnapshotId = licSnap.Id,
                SubmissionNumber = 2,
                DraftSubjectType = DraftSubjectType.DriverLicense,
                RequestStatus = "Rejected",
                RejectionReasonSummary = "License needs clearer front image",
                SubmittedAtUtc = t0.AddMinutes(5),
                DecidedAtUtc = t0.AddMinutes(5),
                CreatedAtUtc = t0.AddMinutes(5),
                UpdatedAtUtc = t0.AddMinutes(5)
            };
            db.VerificationRequests.Add(licReq);
            licReqId = licReq.Id;

            var licDraft = await db.DriverLicenseDrafts.FirstAsync(d => d.UserProfileId == profileId);
            licDraft.DraftStatus = "ActionRequired";

            // PendingUploadOperations (UTC test: compensated then newer completed vs active pending)
            db.DocumentUploadOperations.AddRange(
                new DocumentUploadOperation
                {
                    Id = Guid.NewGuid(),
                    UserId = userId,
                    UserProfileId = profileId,
                    OperationKind = "DraftUpload",
                    DocumentType = "PersonalPhoto",
                    AccountType = "Driver",
                    OriginalFileName = "p.png",
                    DeclaredContentType = "image/png",
                    FileSizeBytes = 256,
                    Status = DocumentUploadStatus.DatabaseCommitted,
                    CreatedAtUtc = t0,
                    UpdatedAtUtc = t0.AddMinutes(1)
                },
                new DocumentUploadOperation
                {
                    Id = Guid.NewGuid(),
                    UserId = userId,
                    UserProfileId = profileId,
                    OperationKind = "DraftUpload",
                    DocumentType = DriverLicenseDraftService.LicenseFrontDocumentType,
                    AccountType = "Driver",
                    OriginalFileName = "lf_old.png",
                    DeclaredContentType = "image/png",
                    FileSizeBytes = 256,
                    Status = DocumentUploadStatus.Compensated,
                    FailureReason = "OLD_ERR",
                    IsPermanentFailure = true,
                    CreatedAtUtc = t0,
                    CompensatedAtUtc = t0.AddMinutes(2),
                    UpdatedAtUtc = t0.AddMinutes(2)
                },
                new DocumentUploadOperation
                {
                    Id = Guid.NewGuid(),
                    UserId = userId,
                    UserProfileId = profileId,
                    OperationKind = "DraftUpload",
                    DocumentType = DriverLicenseDraftService.LicenseFrontDocumentType,
                    AccountType = "Driver",
                    OriginalFileName = "lf_ok.png",
                    DeclaredContentType = "image/png",
                    FileSizeBytes = 256,
                    Status = DocumentUploadStatus.Completed,
                    CreatedAtUtc = t0,
                    CompletedAtUtc = t0.AddMinutes(3),
                    UpdatedAtUtc = t0.AddMinutes(3)
                },
                new DocumentUploadOperation
                {
                    Id = Guid.NewGuid(),
                    UserId = userId,
                    UserProfileId = profileId,
                    OperationKind = "DraftUpload",
                    DocumentType = DriverLicenseDraftService.LicenseBackDocumentType,
                    AccountType = "Driver",
                    OriginalFileName = "lb_fail.png",
                    DeclaredContentType = "image/png",
                    FileSizeBytes = 256,
                    Status = DocumentUploadStatus.Compensated,
                    FailureReason = "BACK_FAIL",
                    IsPermanentFailure = true,
                    CreatedAtUtc = t0,
                    CompensatedAtUtc = t0.AddMinutes(4),
                    UpdatedAtUtc = t0.AddMinutes(4)
                });

            await db.SaveChangesAsync();
        }

        // Verify /verifications/me & /profiles/me ignore DriverLicense + null requests
        var verifMeResp = await client.GetAsync("/api/user-management/verifications/me");
        Assert.Equal(HttpStatusCode.OK, verifMeResp.StatusCode);
        var verifMe = (await verifMeResp.Content.ReadFromJsonAsync<ApiResponse<ProfileVerificationStatusView>>(JsonOptions))!.Data!;
        Assert.Null(verifMe.VerificationId);
        Assert.Equal(VerificationStatus.Draft, verifMe.Status);

        var verifByLicIdResp = await client.GetAsync($"/api/user-management/verifications/{licReqId}");
        Assert.Equal(HttpStatusCode.OK, verifByLicIdResp.StatusCode);
        var verifByLicId = (await verifByLicIdResp.Content.ReadFromJsonAsync<ApiResponse<ProfileVerificationStatusView>>(JsonOptions))!.Data!;
        Assert.Equal(VerificationStatus.Rejected, verifByLicId.Status);
        Assert.False(verifByLicId.CanEdit);

        // Verify Identity draft ViewDTO: no leaked rejection, PendingUploadOperations has PersonalPhoto only
        var idDraftResp = await client.GetAsync("/api/user-management/profiles/me/draft");
        Assert.Equal(HttpStatusCode.OK, idDraftResp.StatusCode);
        var idDraft = (await idDraftResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;
        Assert.Null(idDraft.RejectionInfo);
        Assert.Single(idDraft.PendingUploadOperations!);
        Assert.Equal("PersonalPhoto", idDraft.PendingUploadOperations![0].DocumentType);
        Assert.True(idDraft.PendingUploadOperations[0].IsPendingPromotion);

        // Verify DriverLicense draft ViewDTO: ActionRequired RejectionReasonSummary + Compensated Back (Front cleared by Completed)
        var licDraftResp = await client.GetAsync("/api/user-management/drivers/me/draft/license");
        Assert.Equal(HttpStatusCode.OK, licDraftResp.StatusCode);
        var licDraftView = (await licDraftResp.Content.ReadFromJsonAsync<ApiResponse<DriverLicenseDraftViewDto>>(JsonOptions))!.Data!;
        Assert.Equal("License needs clearer front image", licDraftView.RejectionReasonSummary);
        var licPending = Assert.Single(licDraftView.PendingUploadOperations!);
        Assert.Equal(DriverLicenseDraftService.LicenseBackDocumentType, licPending.DocumentType);
        Assert.Equal("Compensated", licPending.Status);
        Assert.False(licPending.IsPendingPromotion);

        // Verify Vehicle ActionRequired RejectionReasonSummary
        var createVehResp = await client.PostAsJsonAsync("/api/transport-resources/drivers/me/vehicle-drafts", new CreateVehicleDraftRequest(DraftSubjectType.VehicleIntegrated));
        Assert.Equal(HttpStatusCode.Created, createVehResp.StatusCode);
        var createdVeh = (await createVehResp.Content.ReadFromJsonAsync<ApiResponse<VehicleDraftViewDto>>(JsonOptions))!.Data!;
        vehicleDraftId = createdVeh.DraftId;

        using (var scope = _factory.Services.CreateScope())
        {
            var tdb = scope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();
            var vDraft = await tdb.VehicleDrafts.FirstAsync(d => d.Id == vehicleDraftId.Value);
            vDraft.DraftStatus = "ActionRequired";
            var vSnap = new VehicleVerificationSnapshot
            {
                Id = Guid.NewGuid(),
                VehicleDraftId = vDraft.Id,
                OwnerUserProfileId = profileId,
                SubmissionNumber = 1,
                DraftSubjectType = DraftSubjectType.VehicleIntegrated,
                SnapshotDataPayload = "{}",
                SnapshotSha256 = "vh1",
                CapturedAtUtc = DateTimeOffset.UtcNow
            };
            tdb.VehicleVerificationSnapshots.Add(vSnap);
            tdb.VehicleVerificationRequests.Add(new VehicleVerificationRequest
            {
                Id = Guid.NewGuid(),
                VehicleDraftId = vDraft.Id,
                OwnerUserProfileId = profileId,
                SnapshotId = vSnap.Id,
                SubmissionNumber = 1,
                DraftSubjectType = DraftSubjectType.VehicleIntegrated,
                RequestStatus = "Rejected",
                RejectionReasonSummary = "Chassis photo unreadable",
                SubmittedAtUtc = DateTimeOffset.UtcNow,
                DecidedAtUtc = DateTimeOffset.UtcNow,
                CreatedAtUtc = DateTimeOffset.UtcNow,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            });
            await tdb.SaveChangesAsync();
        }

        var vehDraftsResp = await client.GetAsync("/api/transport-resources/drivers/me/vehicle-drafts");
        Assert.Equal(HttpStatusCode.OK, vehDraftsResp.StatusCode);
        var vehDrafts = (await vehDraftsResp.Content.ReadFromJsonAsync<ApiResponse<List<VehicleDraftViewDto>>>(JsonOptions))!.Data!;
        Assert.Equal("Chassis photo unreadable", Assert.Single(vehDrafts).RejectionReasonSummary);

        // 2. Upload an identity doc while still Draft, then mark Approved and verify 409 DRAFT_APPROVED across ALL legacy & new endpoints
        using var uploadForm = new MultipartFormDataContent();
        var png1 = new ByteArrayContent(ValidPngBytes());
        png1.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        uploadForm.Add(png1, "file", "id_front.png");
        uploadForm.Add(new StringContent("IdentityFront"), "documentType");
        uploadForm.Add(new StringContent(idDraft.EditVersion.ToString()), "expectedEditVersion");
        var draftUpResp = await client.PostAsync("/api/user-management/profiles/me/draft/documents", uploadForm);
        Assert.Equal(HttpStatusCode.Created, draftUpResp.StatusCode);
        var uploadedDoc = (await draftUpResp.Content.ReadFromJsonAsync<ApiResponse<DraftDocumentViewDto>>(JsonOptions))!.Data!;

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var prof = await db.UserProfiles.FirstAsync(p => p.Id == profileId);
            var idD = await db.UserProfileDrafts.FirstAsync(d => d.UserProfileId == profileId);
            prof.IsIdentityApproved = true;
            prof.VerificationStatus = "Verified";
            idD.DraftStatus = "Approved";
            var idReq = await SeedPersonalApprovedRequestAsync(db, prof);
            idReqId = idReq.Id;
        }

        // Legacy PUT /profiles/me -> 409 DRAFT_APPROVED
        var legacyPut = await client.PutAsJsonAsync("/api/user-management/profiles/me", new { fullName = "Attempt Edit" });
        Assert.Equal(HttpStatusCode.Conflict, legacyPut.StatusCode);
        Assert.Contains("DRAFT_APPROVED", await legacyPut.Content.ReadAsStringAsync());

        // Legacy POST /profiles/me/documents/PersonalPhoto -> 409 DRAFT_APPROVED
        using (var legForm = new MultipartFormDataContent())
        {
            var lc = new ByteArrayContent(ValidPngBytes());
            lc.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            legForm.Add(lc, "file", "p.png");
            var legacyPostDoc = await client.PostAsync("/api/user-management/profiles/me/documents/PersonalPhoto", legForm);
            Assert.Equal(HttpStatusCode.Conflict, legacyPostDoc.StatusCode);
            Assert.Contains("DRAFT_APPROVED", await legacyPostDoc.Content.ReadAsStringAsync());
        }

        // Legacy POST /documents/upload -> 409 DRAFT_APPROVED
        using (var storForm = new MultipartFormDataContent())
        {
            var sc = new ByteArrayContent(ValidPngBytes());
            sc.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            storForm.Add(sc, "File", "s.png");
            storForm.Add(new StringContent("IdentityBack"), "DocumentType");
            var storPost = await client.PostAsync("/api/user-management/documents/upload", storForm);
            Assert.Equal(HttpStatusCode.Conflict, storPost.StatusCode);
            Assert.Contains("DRAFT_APPROVED", await storPost.Content.ReadAsStringAsync());
        }

        // Legacy DELETE /documents/{id} -> 409 DRAFT_APPROVED
        var storDel = await client.DeleteAsync($"/api/user-management/documents/{uploadedDoc.DocumentId}");
        Assert.Equal(HttpStatusCode.Conflict, storDel.StatusCode);
        Assert.Contains("DRAFT_APPROVED", await storDel.Content.ReadAsStringAsync());

        // New draft endpoints -> 409 DRAFT_APPROVED (including resume & submit)
        var newPutId = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new UpdatePersonalIdentityRequest(idDraft.EditVersion, FirstName: "Hack"));
        Assert.Equal(HttpStatusCode.Conflict, newPutId.StatusCode);
        Assert.Contains("DRAFT_APPROVED", await newPutId.Content.ReadAsStringAsync());

        var newResume = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/resume", new ResumeDraftRequest(idDraft.EditVersion));
        Assert.Equal(HttpStatusCode.Conflict, newResume.StatusCode);
        Assert.Contains("DRAFT_APPROVED", await newResume.Content.ReadAsStringAsync());

        var newSubmit = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new SubmitDraftRequest(idDraft.EditVersion));
        Assert.Equal(HttpStatusCode.Conflict, newSubmit.StatusCode);
        Assert.Contains("DRAFT_APPROVED", await newSubmit.Content.ReadAsStringAsync());

        // Reads & previews MUST remain accessible (200 OK)
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/user-management/profiles/me")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/user-management/profiles/me/draft")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync($"/api/user-management/documents/{uploadedDoc.DocumentId}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync($"/api/user-management/profiles/me/draft/documents/{uploadedDoc.DocumentId}/stream")).StatusCode);

        var finalVerifMe = (await (await client.GetAsync("/api/user-management/verifications/me"))
            .Content.ReadFromJsonAsync<ApiResponse<ProfileVerificationStatusView>>(JsonOptions))!.Data!;
        Assert.Equal(idReqId, finalVerifMe.VerificationId);
        Assert.Equal(VerificationStatus.Approved, finalVerifMe.Status);
        Assert.False(finalVerifMe.CanEdit);
    }

    [Fact]
    public async Task Http_ApprovedCustomer_PreservesAD013_Round2Updates_WhileLegacyEndpointsReturn409DraftApproved()
    {
        var (client, _, profileId, _) = await RegisterAndLoginAsync("Customer", $"AlignmentCust_{Guid.NewGuid():N}"[..24]);

        var initResp = await client.GetAsync("/api/user-management/profiles/me/draft");
        Assert.Equal(HttpStatusCode.OK, initResp.StatusCode);
        var initDraft = (await initResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;

        Guid uploadedDocId = Guid.Empty;
        var editVer = initDraft.EditVersion;
        foreach (var docType in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            using var form = new MultipartFormDataContent();
            var content = new ByteArrayContent(ValidPngBytes());
            content.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(content, "file", $"{docType}.png");
            form.Add(new StringContent(docType), "documentType");
            form.Add(new StringContent(editVer.ToString()), "expectedEditVersion");
            editVer++;
            var upResp = await client.PostAsync("/api/user-management/profiles/me/draft/documents", form);
            Assert.Equal(HttpStatusCode.Created, upResp.StatusCode);
            if (docType == "IdentityFront")
            {
                uploadedDocId = (await upResp.Content.ReadFromJsonAsync<ApiResponse<DraftDocumentViewDto>>(JsonOptions))!.Data!.DocumentId;
            }
        }

        // Complete identity fields & mark Approved (simulating Round-1 approval under AD-013)
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var prof = await db.UserProfiles.FirstAsync(p => p.Id == profileId);
            var idD = await db.UserProfileDrafts.FirstAsync(d => d.UserProfileId == profileId);
            idD.CommonIdentityPayload = """{"firstName":"OfficialCust","fatherName":"Saleh","grandfatherName":"Nasser","familyName":"Qahtan","identityType":"NationalIdCard","nationality":"Yemeni","nationalId":"9876543210","issuingAuthority":"Sanaa","issueDate":"2020-01-01","expiryDate":"2030-01-01","placeOfBirth":"Sanaa","dateOfBirth":"1990-01-01"}""";
            idD.DraftStatus = "Approved";
            prof.IsIdentityApproved = true;
            prof.VerificationStatus = "Verified";
            prof.OfficialIdentityVersion = 1;
            prof.OfficialIdentityPayload = idD.CommonIdentityPayload;
            await db.SaveChangesAsync();
            await SeedPersonalApprovedRequestAsync(db, prof);
        }

        // Legacy endpoints MUST return 409 DRAFT_APPROVED for Customer too
        var legacyPut = await client.PutAsJsonAsync("/api/user-management/profiles/me", new { fullName = "Attempt Edit" });
        Assert.Equal(HttpStatusCode.Conflict, legacyPut.StatusCode);
        Assert.Contains("DRAFT_APPROVED", await legacyPut.Content.ReadAsStringAsync());

        using (var legForm = new MultipartFormDataContent())
        {
            var lc = new ByteArrayContent(ValidPngBytes());
            lc.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            legForm.Add(lc, "file", "p.png");
            var legacyPostDoc = await client.PostAsync("/api/user-management/profiles/me/documents/PersonalPhoto", legForm);
            Assert.Equal(HttpStatusCode.Conflict, legacyPostDoc.StatusCode);
            Assert.Contains("DRAFT_APPROVED", await legacyPostDoc.Content.ReadAsStringAsync());
        }

        using (var storForm = new MultipartFormDataContent())
        {
            var sc = new ByteArrayContent(ValidPngBytes());
            sc.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            storForm.Add(sc, "File", "s.png");
            storForm.Add(new StringContent("IdentityBack"), "DocumentType");
            var storPost = await client.PostAsync("/api/user-management/documents/upload", storForm);
            Assert.Equal(HttpStatusCode.Conflict, storPost.StatusCode);
            Assert.Contains("DRAFT_APPROVED", await storPost.Content.ReadAsStringAsync());
        }

        var storDel = await client.DeleteAsync($"/api/user-management/documents/{uploadedDocId}");
        Assert.Equal(HttpStatusCode.Conflict, storDel.StatusCode);
        Assert.Contains("DRAFT_APPROVED", await storDel.Content.ReadAsStringAsync());

        var legacySubmit = await client.PostAsync("/api/user-management/verifications", null);
        Assert.Equal(HttpStatusCode.Conflict, legacySubmit.StatusCode);
        Assert.Contains("DRAFT_APPROVED", await legacySubmit.Content.ReadAsStringAsync());

        // New draft endpoints MUST preserve AD-013 for Customer (Round-2 edit & submit -> 200 OK)
        var latestDraft = (await (await client.GetAsync("/api/user-management/profiles/me/draft"))
            .Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;

        var newPutId = await client.PutAsJsonAsync(
            "/api/user-management/profiles/me/draft/identity",
            new UpdatePersonalIdentityRequest(latestDraft.EditVersion, FirstName: "CustRound2"));
        Assert.Equal(HttpStatusCode.OK, newPutId.StatusCode);
        var updatedDraft = (await newPutId.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;
        Assert.Equal("Draft", updatedDraft.DraftStatus);

        var newSubmit = await client.PostAsJsonAsync(
            "/api/user-management/profiles/me/draft/submit",
            new SubmitDraftRequest(updatedDraft.EditVersion));
        Assert.Equal(HttpStatusCode.OK, newSubmit.StatusCode);
        var submittedDraft = (await newSubmit.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;
        Assert.Equal("Submitted", submittedDraft.Status);

        // Verify official approved data stays untouched during Round 2 review
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var reloaded = await db.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profileId);
            Assert.Equal("Verified", reloaded.VerificationStatus);
            Assert.Equal(1, reloaded.OfficialIdentityVersion);
            Assert.Contains("OfficialCust", reloaded.OfficialIdentityPayload);
        }
    }

    private static async Task<VerificationRequest> SeedPersonalApprovedRequestAsync(UserManagementDbContext db, UserProfile profile)
    {
        var now = DateTimeOffset.UtcNow;
        var snap = new VerificationSnapshot
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SubmissionNumber = 99,
            AccountType = "Driver",
            DraftSubjectType = DraftSubjectType.PersonalIdentity,
            SnapshotDataPayload = "{}",
            SnapshotSha256 = "h99",
            CapturedAtUtc = now
        };
        db.VerificationSnapshots.Add(snap);
        var req = new VerificationRequest
        {
            Id = Guid.NewGuid(),
            UserProfileId = profile.Id,
            SnapshotId = snap.Id,
            SubmissionNumber = 99,
            DraftSubjectType = DraftSubjectType.PersonalIdentity,
            RequestStatus = "Approved",
            SubmittedAtUtc = now,
            DecidedAtUtc = now,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };
        db.VerificationRequests.Add(req);
        await db.SaveChangesAsync();
        return req;
    }
}
