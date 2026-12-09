using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hamoola.Administration.APIs.Controllers;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.TransportResources.Application.DTOs;
using Hamoola.TransportResources.Domain.Enums;
using Hamoola.TransportResources.Infrastructure;
using Hamoola.UserManagement.Application;
using Hamoola.DriverManagement.Application.DTOs;
using Hamoola.DriverManagement.Domain.Enums;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;
using CompleteRegistrationRequest = Hamoola.UserManagement.Application.CompleteRegistrationRequest;

namespace Hamoola.Api.IntegrationTests.Administration;

[Collection("DatabaseCollection")]
public sealed class Phase5VehicleDocumentPreviewIntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;
    private const string AccessTokenHeader = "X-Registration-Access-Token";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public Phase5VehicleDocumentPreviewIntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private static byte[] CreateMarkedPngBytes(byte marker)
    {
        var bytes = new byte[128];
        bytes[0] = 0x89; bytes[1] = 0x50; bytes[2] = 0x4E; bytes[3] = 0x47;
        bytes[4] = 0x0D; bytes[5] = 0x0A; bytes[6] = 0x1A; bytes[7] = 0x0A;
        bytes[20] = marker;
        return bytes;
    }

    private static byte[] CreateMarkedPdfBytes(string tag) =>
        Encoding.ASCII.GetBytes($"%PDF-1.4\n% {tag}\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n");

    private static MultipartFormDataContent CreateUploadForm(
        string documentType,
        int expectedEditVersion,
        string fileName,
        string mediaType,
        byte[] bytes)
    {
        var form = new MultipartFormDataContent();
        var content = new ByteArrayContent(bytes);
        content.Headers.ContentType = new MediaTypeHeaderValue(mediaType);
        form.Add(content, "file", fileName);
        form.Add(new StringContent(documentType), "documentType");
        form.Add(new StringContent(expectedEditVersion.ToString()), "expectedEditVersion");
        return form;
    }

    private static MultipartFormDataContent CreateReplaceForm(
        int expectedEditVersion,
        string fileName,
        string mediaType,
        byte[] bytes)
    {
        var form = new MultipartFormDataContent();
        var content = new ByteArrayContent(bytes);
        content.Headers.ContentType = new MediaTypeHeaderValue(mediaType);
        form.Add(content, "file", fileName);
        form.Add(new StringContent(expectedEditVersion.ToString()), "expectedEditVersion");
        return form;
    }

    private async Task<(HttpClient Client, Guid UserId, Guid ProfileId)> RegisterAndLoginUserAsync(
        string accountType,
        string fullName)
    {
        var anon = _factory.CreateClient();
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        var password = "Phase5Password#2026";

        var channel = accountType switch { "CompanyMerchant" => "WebPlatform", "TransportOffice" or "TransportCompany" => "PartnerWeb", _ => "Mobile" };
        using var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        startReq.Headers.Add("X-Hamoola-Client-Channel", channel);
        startReq.Content = JsonContent.Create(new StartRegistrationRequest(
            Guid.NewGuid(), accountType, fullName, phone, true, "local-test-v1"));
        var startResp = await anon.SendAsync(startReq);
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
        Assert.Equal(HttpStatusCode.OK, (await anon.SendAsync(verifyReq)).StatusCode);

        var completeReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startResult.RegistrationBindingId}/complete")
        {
            Content = JsonContent.Create(new CompleteRegistrationRequest(password))
        };
        completeReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);
        Assert.Equal(HttpStatusCode.OK, (await anon.SendAsync(completeReq)).StatusCode);

        var loginResp = await anon.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var tokens = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;

        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);

        using var scope = _factory.Services.CreateScope();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var profile = await userDb.UserProfiles.AsNoTracking().FirstAsync(p => p.FullName == fullName);

        return (client, profile.UserId, profile.Id);
    }

    private async Task<HttpClient> LoginAdminAsync(string phone, string password)
    {
        var anon = _factory.CreateClient();
        var loginResp = await anon.PostAsJsonAsync("/api/identity/auth/admin/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var tokens = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);
        return client;
    }

    private static async Task<(Guid DraftId, int EditVersion, Dictionary<string, Guid> DocIds, SubmitVehicleDraftResponse Submission)>
        CreatePopulateAndSubmitVehicleDraftAsync(
            HttpClient driverClient,
            byte pngMarker,
            string pdfTag)
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var draftId = (await (await driverClient.PostAsJsonAsync(
                "/api/transport-resources/drivers/me/vehicle-drafts",
                new { draftSubjectType = "VehicleIntegrated" }))
            .Content.ReadFromJsonAsync<ApiResponse<VehicleDraftViewDto>>(JsonOptions))!.Data!.DraftId;

        var saveResp = await driverClient.PutAsJsonAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{draftId}", new
        {
            expectedEditVersion = 1,
            vehicleType = "HeavyTruck",
            make = "Volvo",
            model = "FH",
            manufactureYear = 2023,
            plateNumber = $"PH5-{Random.Shared.Next(1000, 9999)}",
            chassisNumber = $"CHS-PH5-{Random.Shared.Next(1000, 9999)}",
            color = "White",
            bodyType = "ClosedBox",
            maxPayload = 20m,
            payloadUnit = "Ton",
            volumeCapacityCubicMeters = 65m,
            registrationCardNumber = $"REG-PH5-{Random.Shared.Next(1000, 9999)}",
            registrationIssuingAuthority = "Sanaa Traffic",
            registrationIssueDate = today.AddMonths(-1).ToString("yyyy-MM-dd"),
            registrationExpiryDate = today.AddYears(1).ToString("yyyy-MM-dd"),
            ownershipProofType = "OwnershipDeed"
        });
        Assert.Equal(HttpStatusCode.OK, saveResp.StatusCode);

        var ver = 2;
        var docsUrl = $"/api/transport-resources/drivers/me/vehicle-drafts/{draftId}/documents";
        var docIds = new Dictionary<string, Guid>();

        foreach (var img in new[] { "VehicleFrontImage", "VehicleBackImage", "VehicleSideImage", "VehiclePlateImage" })
        {
            using var form = CreateUploadForm(img, ver++, $"{img}.png", "image/png", CreateMarkedPngBytes(pngMarker));
            var r = await driverClient.PostAsync(docsUrl, form);
            Assert.Equal(HttpStatusCode.Created, r.StatusCode);
            docIds[img] = (await r.Content.ReadFromJsonAsync<ApiResponse<VehicleDocumentDto>>(JsonOptions))!.Data!.DocumentId;
        }

        foreach (var pdf in new[] { "RegistrationCardFront", "RegistrationCardBack", "OwnershipProofDocument" })
        {
            using var form = CreateUploadForm(pdf, ver++, $"{pdf}.pdf", "application/pdf", CreateMarkedPdfBytes($"{pdfTag}-{pdf}"));
            var r = await driverClient.PostAsync(docsUrl, form);
            Assert.Equal(HttpStatusCode.Created, r.StatusCode);
            docIds[pdf] = (await r.Content.ReadFromJsonAsync<ApiResponse<VehicleDocumentDto>>(JsonOptions))!.Data!.DocumentId;
        }

        var subResp = await driverClient.PostAsJsonAsync(
            $"/api/transport-resources/drivers/me/vehicle-drafts/{draftId}/submit",
            new { expectedEditVersion = ver });
        Assert.Equal(HttpStatusCode.OK, subResp.StatusCode);
        var submission = (await subResp.Content.ReadFromJsonAsync<ApiResponse<SubmitVehicleDraftResponse>>(JsonOptions))!.Data!;
        return (draftId, ver, docIds, submission);
    }

    [Fact]
    public async Task AdminReviewer_CanInspectAndPreview_HistoricalVehicleDocuments_WithRangePdfAuditAndIsolation()
    {
        var (driverAClient, _, _) = await RegisterAndLoginUserAsync("Driver", $"Ph5 DriverA {Guid.NewGuid():N}");
        var (driverBClient, _, _) = await RegisterAndLoginUserAsync("Driver", $"Ph5 DriverB {Guid.NewGuid():N}");
        var reviewerClient = await LoginAdminAsync("+967770000001", "ReviewerDevPass123!");
        var otherAdminClient = await LoginAdminAsync("+967770000002", "SuperAdminDevPass123!");

        // Driver A & Driver B submit separate vehicle drafts; Driver A also submits a Driver License to prove no regression
        var vehA = await CreatePopulateAndSubmitVehicleDraftAsync(driverAClient, pngMarker: 0x33, pdfTag: "V1-A");
        var vehB = await CreatePopulateAndSubmitVehicleDraftAsync(driverBClient, pngMarker: 0x44, pdfTag: "V1-B");

        var caseAId = vehA.Submission.VerificationCaseId!.Value;
        var snapA1Id = vehA.Submission.SnapshotId;
        var frontA1Id = vehA.DocIds["VehicleFrontImage"];
        var proofA1Id = vehA.DocIds["OwnershipProofDocument"];
        var frontB1Id = vehB.DocIds["VehicleFrontImage"];

        var expectedPngV1 = CreateMarkedPngBytes(0x33);
        var expectedPdfV1 = CreateMarkedPdfBytes("V1-A-OwnershipProofDocument");

        // 1. Reviewer claims Case A -> GetCaseDetails returns historical Vehicle snapshot & all 7 documents
        var claimAResp = await reviewerClient.PostAsync($"/api/administration/verification-cases/{caseAId}/claim", null);
        Assert.Equal(HttpStatusCode.OK, claimAResp.StatusCode);
        var claimA1Id = (await claimAResp.Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!.ClaimId;

        var detailsReq = new HttpRequestMessage(HttpMethod.Get, $"/api/administration/verification-cases/{caseAId}");
        detailsReq.Headers.Add("X-Claim-Id", claimA1Id.ToString());
        var detailsResp = await reviewerClient.SendAsync(detailsReq);
        Assert.Equal(HttpStatusCode.OK, detailsResp.StatusCode);
        var detail = (await detailsResp.Content.ReadFromJsonAsync<ApiResponse<VerificationCaseDetailDto>>(JsonOptions))!.Data!;
        Assert.Equal(snapA1Id, detail.SnapshotId);
        Assert.Equal(DraftSubjectType.VehicleIntegrated, detail.DraftSubjectType);
        Assert.Equal(7, detail.DocumentAudits.Count);
        Assert.Contains(detail.DocumentAudits, d => d.DocumentId == frontA1Id && d.DocumentType == "VehicleFrontImage");
        Assert.Contains(detail.DocumentAudits, d => d.DocumentId == proofA1Id && d.DocumentType == "OwnershipProofDocument");

        // 2. Authorization & cross-case / cross-account isolation checks on /preview
        var previewFrontUrl = $"/api/administration/verification-cases/{caseAId}/documents/{frontA1Id}/preview";
        Assert.Equal(HttpStatusCode.Unauthorized, (await _factory.CreateClient().GetAsync(previewFrontUrl)).StatusCode);

        // Driver JWT cannot access Admin preview -> 403 Forbidden
        using (var drvReq = new HttpRequestMessage(HttpMethod.Get, previewFrontUrl))
        {
            drvReq.Headers.Add("X-Claim-Id", claimA1Id.ToString());
            Assert.Equal(HttpStatusCode.Forbidden, (await driverAClient.SendAsync(drvReq)).StatusCode);
        }

        // Another Admin/Reviewer who does NOT hold the active claim cannot preview -> 403 Forbidden
        using (var otherAdminReq = new HttpRequestMessage(HttpMethod.Get, previewFrontUrl))
        {
            otherAdminReq.Headers.Add("X-Claim-Id", claimA1Id.ToString());
            Assert.Equal(HttpStatusCode.Forbidden, (await otherAdminClient.SendAsync(otherAdminReq)).StatusCode);
        }

        // Reviewer holding Claim A cannot preview Driver B's document via Case A -> 404 NotFound
        using (var crossDocReq = new HttpRequestMessage(HttpMethod.Get, $"/api/administration/verification-cases/{caseAId}/documents/{frontB1Id}/preview"))
        {
            crossDocReq.Headers.Add("X-Claim-Id", claimA1Id.ToString());
            Assert.Equal(HttpStatusCode.NotFound, (await reviewerClient.SendAsync(crossDocReq)).StatusCode);
        }

        // 3. Valid PNG preview (200 OK + Cache-Control: private, no-store + exact bytes) + Range (206 Partial Content)
        using (var pngReq = new HttpRequestMessage(HttpMethod.Get, previewFrontUrl))
        {
            pngReq.Headers.Add("X-Claim-Id", claimA1Id.ToString());
            var pngResp = await reviewerClient.SendAsync(pngReq);
            Assert.Equal(HttpStatusCode.OK, pngResp.StatusCode);
            Assert.Equal("image/png", pngResp.Content.Headers.ContentType?.MediaType);
            Assert.True(pngResp.Headers.CacheControl?.Private == true && pngResp.Headers.CacheControl?.NoStore == true);
            Assert.Equal(expectedPngV1, await pngResp.Content.ReadAsByteArrayAsync());
        }

        using (var pngRangeReq = new HttpRequestMessage(HttpMethod.Get, previewFrontUrl))
        {
            pngRangeReq.Headers.Add("X-Claim-Id", claimA1Id.ToString());
            pngRangeReq.Headers.Range = new RangeHeaderValue(0, 15);
            var pngRangeResp = await reviewerClient.SendAsync(pngRangeReq);
            Assert.Equal(HttpStatusCode.PartialContent, pngRangeResp.StatusCode);
            Assert.True(pngRangeResp.Headers.CacheControl?.Private == true && pngRangeResp.Headers.CacheControl?.NoStore == true);
            Assert.Equal(16, (await pngRangeResp.Content.ReadAsByteArrayAsync()).Length);
        }

        // 4. Valid PDF preview (200 OK + Cache-Control + exact bytes) + Range (206 Partial Content)
        var previewProofUrl = $"/api/administration/verification-cases/{caseAId}/documents/{proofA1Id}/preview";
        using (var pdfReq = new HttpRequestMessage(HttpMethod.Get, previewProofUrl))
        {
            pdfReq.Headers.Add("X-Claim-Id", claimA1Id.ToString());
            var pdfResp = await reviewerClient.SendAsync(pdfReq);
            Assert.Equal(HttpStatusCode.OK, pdfResp.StatusCode);
            Assert.Equal("application/pdf", pdfResp.Content.Headers.ContentType?.MediaType);
            Assert.True(pdfResp.Headers.CacheControl?.Private == true && pdfResp.Headers.CacheControl?.NoStore == true);
            Assert.Equal(expectedPdfV1, await pdfResp.Content.ReadAsByteArrayAsync());
        }

        using (var pdfRangeReq = new HttpRequestMessage(HttpMethod.Get, previewProofUrl))
        {
            pdfRangeReq.Headers.Add("X-Claim-Id", claimA1Id.ToString());
            pdfRangeReq.Headers.Range = new RangeHeaderValue(0, 7);
            var pdfRangeResp = await reviewerClient.SendAsync(pdfRangeReq);
            Assert.Equal(HttpStatusCode.PartialContent, pdfRangeResp.StatusCode);
            Assert.True(pdfRangeResp.Headers.CacheControl?.Private == true && pdfRangeResp.Headers.CacheControl?.NoStore == true);
            Assert.Equal("%PDF-1.4", Encoding.ASCII.GetString(await pdfRangeResp.Content.ReadAsByteArrayAsync()));
        }

        // 5. Verify AdminAuditLog records "VerificationDocumentPreviewed"
        using (var auditScope = _factory.Services.CreateScope())
        {
            var adminDb = auditScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var logs = await adminDb.AdminAuditLogs.AsNoTracking()
                .Where(l => l.Action == "VerificationDocumentPreviewed" &&
                            (l.TargetId == frontA1Id.ToString() || l.TargetId == proofA1Id.ToString()))
                .ToListAsync();
            Assert.Contains(logs, l => l.TargetId == frontA1Id.ToString() && l.Details!.Contains(caseAId.ToString()));
            Assert.Contains(logs, l => l.TargetId == proofA1Id.ToString() && l.Details!.Contains(caseAId.ToString()));
        }

        // 6. Reject Case A (ActionRequired) -> Driver replaces VehicleFrontImage (V2) & OwnershipProofDocument (V2) -> Resubmits (Case A2)
        //    Verify Snapshot 1 STILL streams exact original V1 bytes while Case A2 previews new V2 bytes!
        var rejReq = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{caseAId}/decisions/reject");
        rejReq.Headers.Add("X-Claim-Id", claimA1Id.ToString());
        rejReq.Content = JsonContent.Create(new RejectVerificationCaseRequest(
            "Need clearer V2 documents",
            [new RejectionReasonInputDto(RejectionTargetType.Document, "VehicleFrontImage", "BLURRY", "Front blurry", true)]));
        Assert.Equal(HttpStatusCode.OK, (await reviewerClient.SendAsync(rejReq)).StatusCode);

        var ver = vehA.EditVersion;
        var expectedPngV2 = CreateMarkedPngBytes(0x77);
        var expectedPdfV2 = CreateMarkedPdfBytes("V2-A-OwnershipProofDocument");
        Guid frontA2Id;
        Guid proofA2Id;

        using (var fixFront = CreateReplaceForm(ver++, "vfront-v2.png", "image/png", expectedPngV2))
        {
            var r = await driverAClient.PutAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{vehA.DraftId}/documents/{frontA1Id}", fixFront);
            Assert.Equal(HttpStatusCode.OK, r.StatusCode);
            frontA2Id = (await r.Content.ReadFromJsonAsync<ApiResponse<VehicleDocumentDto>>(JsonOptions))!.Data!.DocumentId;
        }
        using (var fixProof = CreateReplaceForm(ver++, "deed-v2.pdf", "application/pdf", expectedPdfV2))
        {
            var r = await driverAClient.PutAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{vehA.DraftId}/documents/{proofA1Id}", fixProof);
            Assert.Equal(HttpStatusCode.OK, r.StatusCode);
            proofA2Id = (await r.Content.ReadFromJsonAsync<ApiResponse<VehicleDocumentDto>>(JsonOptions))!.Data!.DocumentId;
        }

        var resubResp = await driverAClient.PostAsJsonAsync(
            $"/api/transport-resources/drivers/me/vehicle-drafts/{vehA.DraftId}/submit",
            new { expectedEditVersion = ver });
        Assert.Equal(HttpStatusCode.OK, resubResp.StatusCode);
        var caseA2Id = (await resubResp.Content.ReadFromJsonAsync<ApiResponse<SubmitVehicleDraftResponse>>(JsonOptions))!.Data!.VerificationCaseId!.Value;

        // Reviewer claims Case A2 -> previews V2 bytes
        var claimA2Id = (await (await reviewerClient.PostAsync($"/api/administration/verification-cases/{caseA2Id}/claim", null))
            .Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!.ClaimId;
        using (var v2Req = new HttpRequestMessage(HttpMethod.Get, $"/api/administration/verification-cases/{caseA2Id}/documents/{frontA2Id}/preview"))
        {
            v2Req.Headers.Add("X-Claim-Id", claimA2Id.ToString());
            var v2Resp = await reviewerClient.SendAsync(v2Req);
            Assert.Equal(HttpStatusCode.OK, v2Resp.StatusCode);
            Assert.Equal(expectedPngV2, await v2Resp.Content.ReadAsByteArrayAsync());
        }

        // Snapshot 1 historical immutability check: still returns exact V1 PNG & PDF bytes!
        using (var snapScope = _factory.Services.CreateScope())
        {
            var vehReader = snapScope.ServiceProvider.GetRequiredService<IVehicleSnapshotReader>();
            var s1Png = await vehReader.OpenSnapshotDocumentStreamAsync(snapA1Id, frontA1Id);
            Assert.NotNull(s1Png);
            await using (s1Png!.ContentStream)
            {
                using var msPng = new MemoryStream();
                await s1Png.ContentStream.CopyToAsync(msPng);
                Assert.Equal(expectedPngV1, msPng.ToArray());
            }

            var s1Pdf = await vehReader.OpenSnapshotDocumentStreamAsync(snapA1Id, proofA1Id);
            Assert.NotNull(s1Pdf);
            await using (s1Pdf!.ContentStream)
            {
                using var msPdf = new MemoryStream();
                await s1Pdf.ContentStream.CopyToAsync(msPdf);
                Assert.Equal(expectedPdfV1, msPdf.ToArray());
            }
        }

        // 7. Regression check: Driver License preview through the exact same Admin controller still works cleanly
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        Assert.Equal(HttpStatusCode.OK, (await driverAClient.PutAsJsonAsync("/api/user-management/drivers/me/draft/license", new
        {
            expectedEditVersion = 1,
            licenseNumber = $"DL-PH5-{Random.Shared.Next(1000, 9999)}",
            licenseType = "HeavyTransport",
            issueDate = today.AddYears(-1).ToString("yyyy-MM-dd"),
            expiryDate = today.AddYears(4).ToString("yyyy-MM-dd"),
            issuingAuthority = "Traffic"
        })).StatusCode);

        var licPng = CreateMarkedPngBytes(0x55);
        Guid licFrontId;
        using (var lf = CreateUploadForm("LicenseFrontImage", 2, "lic-front.png", "image/png", licPng))
        {
            var lr = await driverAClient.PostAsync("/api/user-management/drivers/me/draft/license/documents", lf);
            Assert.Equal(HttpStatusCode.Created, lr.StatusCode);
            licFrontId = (await lr.Content.ReadFromJsonAsync<ApiResponse<Hamoola.BuildingBlocks.Contracts.Drafts.DraftDocumentViewDto>>(JsonOptions))!.Data!.DocumentId;
        }
        using (var lb = CreateUploadForm("LicenseBackImage", 3, "lic-back.png", "image/png", CreateMarkedPngBytes(0x56)))
        {
            Assert.Equal(HttpStatusCode.Created, (await driverAClient.PostAsync("/api/user-management/drivers/me/draft/license/documents", lb)).StatusCode);
        }

        var licSubResp = await driverAClient.PostAsJsonAsync("/api/user-management/drivers/me/draft/license/submit", new { expectedEditVersion = 4 });
        Assert.Equal(HttpStatusCode.OK, licSubResp.StatusCode);
        var licCaseId = (await licSubResp.Content.ReadFromJsonAsync<ApiResponse<SubmitDriverLicenseDraftResponse>>(JsonOptions))!.Data!.VerificationCaseId!.Value;

        var licClaimId = (await (await reviewerClient.PostAsync($"/api/administration/verification-cases/{licCaseId}/claim", null))
            .Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!.ClaimId;
        using var licPreviewReq = new HttpRequestMessage(HttpMethod.Get, $"/api/administration/verification-cases/{licCaseId}/documents/{licFrontId}/preview");
        licPreviewReq.Headers.Add("X-Claim-Id", licClaimId.ToString());
        var licPreviewResp = await reviewerClient.SendAsync(licPreviewReq);
        Assert.Equal(HttpStatusCode.OK, licPreviewResp.StatusCode);
        Assert.Equal(licPng, await licPreviewResp.Content.ReadAsByteArrayAsync());
    }
}

