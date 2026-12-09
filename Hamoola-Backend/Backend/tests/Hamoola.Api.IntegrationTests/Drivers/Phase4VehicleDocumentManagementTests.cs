using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hamoola.Administration.APIs.Controllers;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.TransportResources.Application.DTOs;
using Hamoola.TransportResources.Application.Interfaces;
using Hamoola.TransportResources.Application.Options;
using Hamoola.TransportResources.Domain.Enums;
using Hamoola.TransportResources.Infrastructure;
using Hamoola.TransportResources.Infrastructure.Services;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;
using CompleteRegistrationRequest = Hamoola.UserManagement.Application.CompleteRegistrationRequest;

namespace Hamoola.Api.IntegrationTests.Drivers;

[Collection("DatabaseCollection")]
public sealed class Phase4VehicleDocumentManagementTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;
    private const string AccessTokenHeader = "X-Registration-Access-Token";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public Phase4VehicleDocumentManagementTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private static byte[] CreateValidPngBytes()
    {
        var bytes = new byte[128];
        bytes[0] = 0x89; bytes[1] = 0x50; bytes[2] = 0x4E; bytes[3] = 0x47;
        bytes[4] = 0x0D; bytes[5] = 0x0A; bytes[6] = 0x1A; bytes[7] = 0x0A;
        return bytes;
    }

    private static byte[] CreateValidPdfBytes() =>
        Encoding.ASCII.GetBytes("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n");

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
        var password = "Phase4Password#2026";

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

    private async Task<HttpClient> CreateReviewerClientAsync()
    {
        var anon = _factory.CreateClient();
        var loginResp = await anon.PostAsJsonAsync(
            "/api/identity/auth/admin/login",
            new LoginRequest("+967770000001", "ReviewerDevPass123!"));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var tokens = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;
        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);
        return client;
    }

    private static async Task ClaimAndApproveAsync(HttpClient reviewerClient, Guid caseId)
    {
        var claimResp = await reviewerClient.PostAsJsonAsync($"/api/administration/verification-cases/{caseId}/claim", new { });
        Assert.Equal(HttpStatusCode.OK, claimResp.StatusCode);
        var claim = (await claimResp.Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!;

        var req = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{caseId}/decisions/approve")
        {
            Content = JsonContent.Create(new ApproveVerificationCaseRequest("Approved in Phase 4 vehicle doc test"))
        };
        req.Headers.Add("X-Claim-Id", claim.ClaimId.ToString());
        var resp = await reviewerClient.SendAsync(req);
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
    }

    private static void AssertPrivateNoStore(HttpResponseMessage resp)
    {
        Assert.True(resp.Headers.CacheControl?.Private == true && resp.Headers.CacheControl?.NoStore == true);
    }

    [Fact]
    public async Task VehicleDocument_FullHttpCrud_Preview_Pdf_Range_CacheControl_AndIdor_EndToEnd()
    {
        var (customerClient, _, _) = await RegisterAndLoginUserAsync("Customer", $"Ph4 VehCust {Guid.NewGuid():N}");
        var (driverAClient, _, profileIdA) = await RegisterAndLoginUserAsync("Driver", $"Ph4 VehDrvA {Guid.NewGuid():N}");
        var (driverBClient, _, _) = await RegisterAndLoginUserAsync("Driver", $"Ph4 VehDrvB {Guid.NewGuid():N}");

        var draft1Resp = await driverAClient.PostAsJsonAsync(
            "/api/transport-resources/drivers/me/vehicle-drafts",
            new { draftSubjectType = "VehicleIntegrated" });
        Assert.Equal(HttpStatusCode.Created, draft1Resp.StatusCode);
        var draft1Id = (await draft1Resp.Content.ReadFromJsonAsync<ApiResponse<VehicleDraftViewDto>>(JsonOptions))!.Data!.DraftId;

        var draft2Resp = await driverAClient.PostAsJsonAsync(
            "/api/transport-resources/drivers/me/vehicle-drafts",
            new { draftSubjectType = "VehicleIntegrated" });
        Assert.Equal(HttpStatusCode.Created, draft2Resp.StatusCode);
        var draft2Id = (await draft2Resp.Content.ReadFromJsonAsync<ApiResponse<VehicleDraftViewDto>>(JsonOptions))!.Data!.DraftId;

        var dummyDocId = Guid.NewGuid();
        var baseUrl = $"/api/transport-resources/drivers/me/vehicle-drafts/{draft1Id}/documents";

        // 1. Auth & Role checks
        Assert.Equal(HttpStatusCode.Unauthorized, (await _factory.CreateClient().GetAsync($"{baseUrl}/{dummyDocId}/stream")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.DeleteAsync($"{baseUrl}/{dummyDocId}?expectedEditVersion=1")).StatusCode);
        using (var custPut = CreateReplaceForm(1, "x.png", "image/png", CreateValidPngBytes()))
        {
            Assert.Equal(HttpStatusCode.Forbidden, (await customerClient.PutAsync($"{baseUrl}/{dummyDocId}", custPut)).StatusCode);
        }

        // 2. Mandatory expectedEditVersion on POST, PUT, DELETE
        using (var noVerPost = new MultipartFormDataContent())
        {
            var fc = new ByteArrayContent(CreateValidPngBytes());
            fc.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            noVerPost.Add(fc, "file", "f.png");
            noVerPost.Add(new StringContent("VehicleFrontImage"), "documentType");
            var r = await driverAClient.PostAsync(baseUrl, noVerPost);
            Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
            Assert.Contains("EXPECTED_EDIT_VERSION_REQUIRED", await r.Content.ReadAsStringAsync());
        }
        using (var zeroPut = CreateReplaceForm(0, "r.png", "image/png", CreateValidPngBytes()))
        {
            var r = await driverAClient.PutAsync($"{baseUrl}/{dummyDocId}", zeroPut);
            Assert.Equal(HttpStatusCode.BadRequest, r.StatusCode);
            Assert.Contains("EXPECTED_EDIT_VERSION_REQUIRED", await r.Content.ReadAsStringAsync());
        }
        Assert.Equal(HttpStatusCode.BadRequest, (await driverAClient.DeleteAsync($"{baseUrl}/{dummyDocId}")).StatusCode);

        // 3. POST PNG (VehicleFrontImage) & PDF (OwnershipProofDocument) -> exact physical StoragePath match
        var pngV1 = CreateValidPngBytes();
        Guid frontDoc1Id;
        using (var f = CreateUploadForm("VehicleFrontImage", 1, "vfront1.png", "image/png", pngV1))
        {
            var r = await driverAClient.PostAsync(baseUrl, f);
            Assert.Equal(HttpStatusCode.Created, r.StatusCode);
            frontDoc1Id = (await r.Content.ReadFromJsonAsync<ApiResponse<VehicleDocumentDto>>(JsonOptions))!.Data!.DocumentId;
        }

        var pdfBytes = CreateValidPdfBytes();
        Guid pdfDocId;
        using (var f = CreateUploadForm("OwnershipProofDocument", 2, "deed.pdf", "application/pdf", pdfBytes))
        {
            var r = await driverAClient.PostAsync(baseUrl, f);
            Assert.Equal(HttpStatusCode.Created, r.StatusCode);
            pdfDocId = (await r.Content.ReadFromJsonAsync<ApiResponse<VehicleDocumentDto>>(JsonOptions))!.Data!.DocumentId;
        }

        string frontV1Path;
        using (var scope = _factory.Services.CreateScope())
        {
            var trDb = scope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();
            var storage = scope.ServiceProvider.GetRequiredService<IPhysicalStorageEngine>();
            var docRow = await trDb.VehicleDocuments.AsNoTracking().FirstAsync(d => d.Id == frontDoc1Id);
            var pdfRow = await trDb.VehicleDocuments.AsNoTracking().FirstAsync(d => d.Id == pdfDocId);
            frontV1Path = docRow.StoragePath;

            Assert.True(await storage.FileExistsAsync(docRow.StoragePath));
            Assert.Equal(docRow.Sha256Hash, await storage.ComputeFileSha256Async(docRow.StoragePath));
            Assert.True(await storage.FileExistsAsync(pdfRow.StoragePath));
            Assert.Equal(pdfRow.Sha256Hash, await storage.ComputeFileSha256Async(pdfRow.StoragePath));
        }

        // 4. Duplicate POST returns 409 DOCUMENT_ALREADY_EXISTS
        using (var dupForm = CreateUploadForm("VehicleFrontImage", 3, "dup.png", "image/png", pngV1))
        {
            var dup = await driverAClient.PostAsync(baseUrl, dupForm);
            Assert.Equal(HttpStatusCode.Conflict, dup.StatusCode);
            Assert.Contains("DOCUMENT_ALREADY_EXISTS", await dup.Content.ReadAsStringAsync());
        }

        // 5. Stale expectedEditVersion on PUT/DELETE + IDOR (other driver OR wrong draftId of same driver)
        using (var stalePut = CreateReplaceForm(2, "stale.png", "image/png", pngV1))
        {
            Assert.Equal(HttpStatusCode.Conflict, (await driverAClient.PutAsync($"{baseUrl}/{frontDoc1Id}", stalePut)).StatusCode);
        }
        Assert.Equal(HttpStatusCode.Conflict, (await driverAClient.DeleteAsync($"{baseUrl}/{frontDoc1Id}?expectedEditVersion=2")).StatusCode);

        using (var crossPut = CreateReplaceForm(1, "evil.png", "image/png", pngV1))
        {
            Assert.Equal(HttpStatusCode.NotFound, (await driverBClient.PutAsync($"{baseUrl}/{frontDoc1Id}", crossPut)).StatusCode);
        }
        Assert.Equal(HttpStatusCode.NotFound, (await driverBClient.DeleteAsync($"{baseUrl}/{frontDoc1Id}?expectedEditVersion=1")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await driverBClient.GetAsync($"{baseUrl}/{frontDoc1Id}/stream")).StatusCode);

        // Same driver B's draftId vs draft2Id mismatch check: using draft2Id to access draft1's document must 404
        using (var mismatchPut = CreateReplaceForm(1, "wrongdraft.png", "image/png", pngV1))
        {
            Assert.Equal(HttpStatusCode.NotFound, (await driverAClient.PutAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{draft2Id}/documents/{frontDoc1Id}", mismatchPut)).StatusCode);
        }
        Assert.Equal(HttpStatusCode.NotFound, (await driverAClient.GetAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{draft2Id}/documents/{frontDoc1Id}/stream")).StatusCode);

        // 6. PUT replace unreferenced VehicleFrontImage (EditVersion 3 -> 4): new file matches path, old unreferenced file removed
        var pngV2 = CreateValidPngBytes();
        pngV2[10] = 0x7F;
        Guid frontDoc2Id;
        using (var putForm = CreateReplaceForm(3, "vfront2.png", "image/png", pngV2))
        {
            var putResp = await driverAClient.PutAsync($"{baseUrl}/{frontDoc1Id}", putForm);
            Assert.Equal(HttpStatusCode.OK, putResp.StatusCode);
            frontDoc2Id = (await putResp.Content.ReadFromJsonAsync<ApiResponse<VehicleDocumentDto>>(JsonOptions))!.Data!.DocumentId;
            Assert.NotEqual(frontDoc1Id, frontDoc2Id);
        }

        using (var scope = _factory.Services.CreateScope())
        {
            var trDb = scope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();
            var storage = scope.ServiceProvider.GetRequiredService<IPhysicalStorageEngine>();
            Assert.False(await storage.FileExistsAsync(frontV1Path));
            Assert.Null(await trDb.VehicleDocuments.AsNoTracking().FirstOrDefaultAsync(d => d.Id == frontDoc1Id));

            var doc2Row = await trDb.VehicleDocuments.AsNoTracking().FirstAsync(d => d.Id == frontDoc2Id);
            Assert.True(await storage.FileExistsAsync(doc2Row.StoragePath));
            Assert.Equal(doc2Row.Sha256Hash, await storage.ComputeFileSha256Async(doc2Row.StoragePath));
        }

        // 7. GET stream for PNG & PDF + Cache-Control + download=true + Range 206
        var pngPreview = await driverAClient.GetAsync($"{baseUrl}/{frontDoc2Id}/stream");
        Assert.Equal(HttpStatusCode.OK, pngPreview.StatusCode);
        Assert.Equal("image/png", pngPreview.Content.Headers.ContentType?.MediaType);
        AssertPrivateNoStore(pngPreview);
        Assert.Null(pngPreview.Content.Headers.ContentDisposition);
        Assert.Equal(pngV2, await pngPreview.Content.ReadAsByteArrayAsync());

        var pdfPreview = await driverAClient.GetAsync($"{baseUrl}/{pdfDocId}/stream");
        Assert.Equal(HttpStatusCode.OK, pdfPreview.StatusCode);
        Assert.Equal("application/pdf", pdfPreview.Content.Headers.ContentType?.MediaType);
        AssertPrivateNoStore(pdfPreview);
        Assert.Equal(pdfBytes, await pdfPreview.Content.ReadAsByteArrayAsync());

        var pdfDl = await driverAClient.GetAsync($"{baseUrl}/{pdfDocId}/stream?download=true");
        Assert.Equal(HttpStatusCode.OK, pdfDl.StatusCode);
        AssertPrivateNoStore(pdfDl);
        Assert.Equal("attachment", pdfDl.Content.Headers.ContentDisposition?.DispositionType);
        Assert.Contains("deed.pdf", pdfDl.Content.Headers.ContentDisposition?.FileNameStar ?? pdfDl.Content.Headers.ContentDisposition?.FileName ?? string.Empty);

        using (var rangeReq = new HttpRequestMessage(HttpMethod.Get, $"{baseUrl}/{pdfDocId}/stream"))
        {
            rangeReq.Headers.Range = new RangeHeaderValue(0, 7);
            var rangeResp = await driverAClient.SendAsync(rangeReq);
            Assert.Equal(HttpStatusCode.PartialContent, rangeResp.StatusCode);
            AssertPrivateNoStore(rangeResp);
            Assert.Equal("%PDF-1.4", Encoding.ASCII.GetString(await rangeResp.Content.ReadAsByteArrayAsync()));
        }

        // 8. DELETE unreferenced PDF doc (EditVersion 4 -> 5): returns 200 OK ApiResponse<bool>, removes DB row & disk file
        var delResp = await driverAClient.DeleteAsync($"{baseUrl}/{pdfDocId}?expectedEditVersion=4");
        Assert.Equal(HttpStatusCode.OK, delResp.StatusCode);
        var delBody = await delResp.Content.ReadFromJsonAsync<ApiResponse<bool>>(JsonOptions);
        Assert.True(delBody!.Data);

        using (var scope = _factory.Services.CreateScope())
        {
            var trDb = scope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();
            var storage = scope.ServiceProvider.GetRequiredService<IPhysicalStorageEngine>();
            Assert.Null(await trDb.VehicleDocuments.AsNoTracking().FirstOrDefaultAsync(d => d.Id == pdfDocId));
            var freshDraft = await trDb.VehicleDrafts.AsNoTracking().FirstAsync(d => d.Id == draft1Id);
            Assert.Equal(5, freshDraft.EditVersion);
            Assert.Equal(profileIdA, freshDraft.OwnerUserProfileId);
        }
    }

    [Fact]
    public async Task VehicleDocument_DraftStates_HistoricalProtection_And_ApprovedImmutability_EndToEnd()
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var (driverClient, _, profileId) = await RegisterAndLoginUserAsync("Driver", $"Ph4 StateDrv {Guid.NewGuid():N}");
        var reviewerClient = await CreateReviewerClientAsync();

        var draftId = (await (await driverClient.PostAsJsonAsync(
                "/api/transport-resources/drivers/me/vehicle-drafts",
                new { draftSubjectType = "VehicleIntegrated" }))
            .Content.ReadFromJsonAsync<ApiResponse<VehicleDraftViewDto>>(JsonOptions))!.Data!.DraftId;
        var docsUrl = $"/api/transport-resources/drivers/me/vehicle-drafts/{draftId}/documents";

        // Populate metadata & upload all 7 docs
        Assert.Equal(HttpStatusCode.OK, (await driverClient.PutAsJsonAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{draftId}", new
        {
            expectedEditVersion = 1,
            vehicleType = "HeavyTruck",
            make = "MAN",
            model = "TGX",
            manufactureYear = 2023,
            plateNumber = $"PH4-{Random.Shared.Next(1000, 9999)}",
            chassisNumber = $"CHS-PH4-{Random.Shared.Next(1000, 9999)}",
            color = "White",
            bodyType = "ClosedBox",
            maxPayload = 20m,
            payloadUnit = "Ton",
            volumeCapacityCubicMeters = 60m,
            registrationCardNumber = $"REG-PH4-{Random.Shared.Next(1000, 9999)}",
            registrationIssuingAuthority = "Traffic",
            registrationIssueDate = today.AddMonths(-1).ToString("yyyy-MM-dd"),
            registrationExpiryDate = today.AddYears(1).ToString("yyyy-MM-dd"),
            ownershipProofType = "OwnershipDeed"
        })).StatusCode);

        var ver = 2;
        var docIds = new Dictionary<string, Guid>();
        foreach (var img in new[] { "VehicleFrontImage", "VehicleBackImage", "VehicleSideImage", "VehiclePlateImage" })
        {
            using var form = CreateUploadForm(img, ver++, $"{img}.png", "image/png", CreateValidPngBytes());
            var r = await driverClient.PostAsync(docsUrl, form);
            Assert.Equal(HttpStatusCode.Created, r.StatusCode);
            docIds[img] = (await r.Content.ReadFromJsonAsync<ApiResponse<VehicleDocumentDto>>(JsonOptions))!.Data!.DocumentId;
        }
        foreach (var pdf in new[] { "RegistrationCardFront", "RegistrationCardBack", "OwnershipProofDocument" })
        {
            using var form = CreateUploadForm(pdf, ver++, $"{pdf}.pdf", "application/pdf", CreateValidPdfBytes());
            var r = await driverClient.PostAsync(docsUrl, form);
            Assert.Equal(HttpStatusCode.Created, r.StatusCode);
            docIds[pdf] = (await r.Content.ReadFromJsonAsync<ApiResponse<VehicleDocumentDto>>(JsonOptions))!.Data!.DocumentId;
        }

        var frontId = docIds["VehicleFrontImage"];
        var proofId = docIds["OwnershipProofDocument"];

        // 1. Frozen state: preview works (200), ALL edits/POST/PUT/DELETE/Submit rejected with 409 DRAFT_FROZEN
        using (var freezeScope = _factory.Services.CreateScope())
        {
            var trDb = freezeScope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();
            var d = await trDb.VehicleDrafts.FirstAsync(x => x.Id == draftId);
            d.DraftStatus = "Frozen";
            await trDb.SaveChangesAsync();
        }

        Assert.Equal(HttpStatusCode.OK, (await driverClient.GetAsync($"{docsUrl}/{frontId}/stream")).StatusCode);
        var frozenSave = await driverClient.PutAsJsonAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{draftId}", new { expectedEditVersion = ver, make = "Hacked" });
        Assert.Equal(HttpStatusCode.Conflict, frozenSave.StatusCode);
        Assert.Contains("DRAFT_FROZEN", await frozenSave.Content.ReadAsStringAsync());

        using (var fp = CreateReplaceForm(ver, "f.png", "image/png", CreateValidPngBytes()))
        {
            var r = await driverClient.PutAsync($"{docsUrl}/{frontId}", fp);
            Assert.Equal(HttpStatusCode.Conflict, r.StatusCode);
            Assert.Contains("DRAFT_FROZEN", await r.Content.ReadAsStringAsync());
        }
        var frozenDel = await driverClient.DeleteAsync($"{docsUrl}/{frontId}?expectedEditVersion={ver}");
        Assert.Equal(HttpStatusCode.Conflict, frozenDel.StatusCode);
        Assert.Contains("DRAFT_FROZEN", await frozenDel.Content.ReadAsStringAsync());

        // Restore Draft & submit -> Submitted & UnderReview checks
        using (var restoreScope = _factory.Services.CreateScope())
        {
            var trDb = restoreScope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();
            var d = await trDb.VehicleDrafts.FirstAsync(x => x.Id == draftId);
            d.DraftStatus = "Draft";
            await trDb.SaveChangesAsync();
        }

        var sub1Resp = await driverClient.PostAsJsonAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{draftId}/submit", new { expectedEditVersion = ver });
        Assert.Equal(HttpStatusCode.OK, sub1Resp.StatusCode);
        var case1Id = (await sub1Resp.Content.ReadFromJsonAsync<ApiResponse<SubmitVehicleDraftResponse>>(JsonOptions))!.Data!.VerificationCaseId!.Value;

        using (var subDel = await driverClient.DeleteAsync($"{docsUrl}/{frontId}?expectedEditVersion={ver}"))
        {
            Assert.Equal(HttpStatusCode.Conflict, subDel.StatusCode);
            Assert.Contains("DRAFT_LOCKED", await subDel.Content.ReadAsStringAsync());
        }

        // 2. Reject -> ActionRequired: DELETE historical proof doc preserves DB row + disk file; PUT replace rejected front preserves old row + file
        var claim1 = (await (await reviewerClient.PostAsync($"/api/administration/verification-cases/{case1Id}/claim", null))
            .Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!;
        var rejReq = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{case1Id}/decisions/reject");
        rejReq.Headers.Add("X-Claim-Id", claim1.ClaimId.ToString());
        rejReq.Content = JsonContent.Create(new RejectVerificationCaseRequest(
            "Replace blurry vehicle front",
            [new RejectionReasonInputDto(RejectionTargetType.Document, "VehicleFrontImage", "BLURRY", "Front blurry", true)]));
        Assert.Equal(HttpStatusCode.OK, (await reviewerClient.SendAsync(rejReq)).StatusCode);

        string proofOldPath;
        string frontOldPath;
        using (var scope = _factory.Services.CreateScope())
        {
            var trDb = scope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();
            proofOldPath = (await trDb.VehicleDocuments.AsNoTracking().FirstAsync(d => d.Id == proofId)).StoragePath;
            frontOldPath = (await trDb.VehicleDocuments.AsNoTracking().FirstAsync(d => d.Id == frontId)).StoragePath;
        }

        // Delete historically referenced proofId -> 200 OK, becomes Superseded, file preserved!
        Assert.Equal(HttpStatusCode.OK, (await driverClient.DeleteAsync($"{docsUrl}/{proofId}?expectedEditVersion={ver}")).StatusCode);
        ver++;

        // Put replace rejected frontId -> 200 OK, old row Superseded + file preserved!
        using (var fixFront = CreateReplaceForm(ver, "front-fixed.png", "image/png", CreateValidPngBytes()))
        {
            Assert.Equal(HttpStatusCode.OK, (await driverClient.PutAsync($"{docsUrl}/{frontId}", fixFront)).StatusCode);
            ver++;
        }

        using (var scope = _factory.Services.CreateScope())
        {
            var trDb = scope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();
            var storage = scope.ServiceProvider.GetRequiredService<IPhysicalStorageEngine>();
            var oldProof = await trDb.VehicleDocuments.AsNoTracking().FirstAsync(d => d.Id == proofId);
            var oldFront = await trDb.VehicleDocuments.AsNoTracking().FirstAsync(d => d.Id == frontId);
            Assert.Equal("Superseded", oldProof.DocumentStatus);
            Assert.Equal("Superseded", oldFront.DocumentStatus);
            Assert.NotNull(oldFront.ReplacedByDocumentId);
            Assert.True(await storage.FileExistsAsync(proofOldPath));
            Assert.True(await storage.FileExistsAsync(frontOldPath));
        }

        // Re-upload OwnershipProofDocument via POST, resubmit, and Approve
        using (var reProof = CreateUploadForm("OwnershipProofDocument", ver, "deed2.pdf", "application/pdf", CreateValidPdfBytes()))
        {
            Assert.Equal(HttpStatusCode.Created, (await driverClient.PostAsync(docsUrl, reProof)).StatusCode);
            ver++;
        }

        var resubResp = await driverClient.PostAsJsonAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{draftId}/submit", new { expectedEditVersion = ver });
        Assert.Equal(HttpStatusCode.OK, resubResp.StatusCode);
        var case2Id = (await resubResp.Content.ReadFromJsonAsync<ApiResponse<SubmitVehicleDraftResponse>>(JsonOptions))!.Data!.VerificationCaseId!.Value;
        await ClaimAndApproveAsync(reviewerClient, case2Id);

        // 3. Approved state: SaveDraft + document edits blocked with 409 DRAFT_APPROVED, DraftStatus stays Approved
        var saveApproved = await driverClient.PutAsJsonAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{draftId}", new
        {
            expectedEditVersion = ver,
            make = "TAMPERED-MAKE"
        });
        Assert.Equal(HttpStatusCode.Conflict, saveApproved.StatusCode);
        Assert.Contains("DRAFT_APPROVED", await saveApproved.Content.ReadAsStringAsync());

        using (var scope = _factory.Services.CreateScope())
        {
            var trDb = scope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();
            var freshDraft = await trDb.VehicleDrafts.AsNoTracking().FirstAsync(d => d.Id == draftId);
            Assert.Equal("Approved", freshDraft.DraftStatus);
            Assert.Contains("MAN", freshDraft.PayloadJson);
            Assert.DoesNotContain("TAMPERED-MAKE", freshDraft.PayloadJson);
            Assert.Equal(profileId, freshDraft.OwnerUserProfileId);
        }

        Assert.Equal(HttpStatusCode.Conflict, (await driverClient.DeleteAsync($"{docsUrl}/{docIds["VehicleBackImage"]}?expectedEditVersion={ver}")).StatusCode);
        using (var appPut = CreateReplaceForm(ver, "x.png", "image/png", CreateValidPngBytes()))
        {
            Assert.Equal(HttpStatusCode.Conflict, (await driverClient.PutAsync($"{docsUrl}/{docIds["VehicleBackImage"]}", appPut)).StatusCode);
        }
    }

    [Fact]
    public async Task VehicleDraftService_StorageFault_PathMismatch_AndConcurrency_CompensateCleanly()
    {
        using var scope = _factory.Services.CreateScope();
        var realStorage = scope.ServiceProvider.GetRequiredService<IPhysicalStorageEngine>();
        var valOpts = scope.ServiceProvider.GetRequiredService<IOptions<VehicleValidationOptions>>();

        var userId = Guid.NewGuid();
        var profileId = Guid.NewGuid();

        using var db1 = CreateNewDbContext();
        var faultStorage = new FaultInjectingVehicleStorageEngine(realStorage);
        var svc1 = new VehicleDraftService(db1, faultStorage, valOpts, TimeProvider.System, NullLogger<VehicleDraftService>.Instance);

        var draft = (await svc1.CreateDraftAsync(userId, profileId, new CreateVehicleDraftRequest(DraftSubjectType.VehicleIntegrated))).Value!;

        // 1. Storage promotion failure on initial POST: rolls back EditVersion, leaves zero DB row & zero orphan files
        faultStorage.FailOnPromote = true;
        await using (var s = new MemoryStream(CreateValidPngBytes()))
        {
            var failUp = await svc1.UploadDocumentAsync(profileId, draft.DraftId, "VehicleFrontImage", "fail.png", "image/png", s, 1);
            Assert.False(failUp.Succeeded);
            Assert.Equal(500, failUp.StatusCode);
            Assert.Equal("STORAGE_PROMOTION_FAILED", failUp.ErrorCode);
        }
        Assert.False(await realStorage.FileExistsAsync(faultStorage.LastTempRelativePath!));

        using (var checkDb = CreateNewDbContext())
        {
            Assert.Empty(await checkDb.VehicleDocuments.Where(d => d.VehicleDraftId == draft.DraftId).ToListAsync());
            var d = await checkDb.VehicleDrafts.AsNoTracking().FirstAsync(x => x.Id == draft.DraftId);
            Assert.Equal(1, d.EditVersion);
        }

        // 2. Upload valid doc cleanly (EditVersion 1 -> 2), then inject wrong-path promotion failure on PUT -> old doc preserved!
        faultStorage.FailOnPromote = false;
        Guid doc1Id;
        string doc1Path;
        await using (var s = new MemoryStream(CreateValidPngBytes()))
        {
            var okUp = await svc1.UploadDocumentAsync(profileId, draft.DraftId, "VehicleFrontImage", "good.png", "image/png", s, 1);
            Assert.True(okUp.Succeeded);
            doc1Id = okUp.Value!.DocumentId;
        }
        using (var checkDb = CreateNewDbContext())
        {
            doc1Path = (await checkDb.VehicleDocuments.AsNoTracking().FirstAsync(d => d.Id == doc1Id)).StoragePath;
            Assert.True(await realStorage.FileExistsAsync(doc1Path));
        }

        faultStorage.ReturnMismatchedPath = true;
        await using (var s = new MemoryStream(CreateValidPngBytes()))
        {
            var mismatchRes = await svc1.ReplaceDocumentAsync(profileId, draft.DraftId, doc1Id, "mismatch.png", "image/png", s, 2);
            Assert.False(mismatchRes.Succeeded);
            Assert.Equal(500, mismatchRes.StatusCode);
            Assert.Equal("STORAGE_PROMOTION_FAILED", mismatchRes.ErrorCode);
        }
        Assert.False(await realStorage.FileExistsAsync(faultStorage.LastPromotedRelativePath!));
        Assert.True(await realStorage.FileExistsAsync(doc1Path));
        faultStorage.ReturnMismatchedPath = false;

        // 3. Concurrent DB modification (DbUpdateConcurrencyException) during PUT: Promote NEVER called, temp deleted, old doc intact!
        using var dbConcurrent = CreateNewDbContext();
        var svcConcurrent = new VehicleDraftService(dbConcurrent, realStorage, valOpts, TimeProvider.System, NullLogger<VehicleDraftService>.Instance);
        // Re-read draft in svc1 (EditVersion=2) before external SaveDraft bumps EditVersion -> 3
        using var db1Fresh = CreateNewDbContext();
        var svc1Fresh = new VehicleDraftService(db1Fresh, faultStorage, valOpts, TimeProvider.System, NullLogger<VehicleDraftService>.Instance);
        var loaded = await svc1Fresh.GetReadinessAsync(profileId, draft.DraftId);
        Assert.True(loaded.Succeeded);
        // Load tracked entity in db1Fresh via a Get/tracking read? Better: load draft tracked via SaveDraft? No, let's simulate concurrent edit AFTER db1Fresh has loaded draft in ReplaceDocumentAsync:
        // Directly bump ConcurrencyVersion in dbConcurrent while db1Fresh tracks EditVersion=2 via SaveDraftAsync? Wait: if db1Fresh calls UploadDocumentAsync on VehicleBackImage first (EditVersion=2->3), then db1Fresh holds EditVersion=3.
        await using (var sBack = new MemoryStream(CreateValidPngBytes()))
        {
            Assert.True((await svc1Fresh.UploadDocumentAsync(profileId, draft.DraftId, "VehicleBackImage", "back.png", "image/png", sBack, 2)).Succeeded);
        }

        // Now db1Fresh tracks draft at EditVersion=3, ConcurrencyVersion=3; external dbConcurrent bumps it to 4!
        Assert.True((await svcConcurrent.SaveDraftAsync(profileId, draft.DraftId, new UpdateVehicleDraftRequest(3, Make: "ConcurrentMake"))).Succeeded);

        faultStorage.ResetCounters();
        await using (var s = new MemoryStream(CreateValidPngBytes()))
        {
            var concurrencyRes = await svc1Fresh.ReplaceDocumentAsync(profileId, draft.DraftId, doc1Id, "race.png", "image/png", s, 3);
            Assert.False(concurrencyRes.Succeeded);
            Assert.Equal(409, concurrencyRes.StatusCode);
            Assert.Equal("CONCURRENCY_CONFLICT", concurrencyRes.ErrorCode);
        }

        // SaveChanges threw inside TX before PromoteTempFileToPathAsync! Temp file cleaned, zero permanent file promoted, doc1 intact!
        Assert.Equal(0, faultStorage.PromoteToPathCalls);
        Assert.False(await realStorage.FileExistsAsync(faultStorage.LastTempRelativePath!));
        Assert.True(await realStorage.FileExistsAsync(doc1Path));

        using var finalVerifyDb = CreateNewDbContext();
        var oldStillActive = await finalVerifyDb.VehicleDocuments.AsNoTracking().FirstAsync(d => d.Id == doc1Id);
        Assert.Equal("Uploaded", oldStillActive.DocumentStatus);
        var finalDraft = await finalVerifyDb.VehicleDrafts.AsNoTracking().FirstAsync(d => d.Id == draft.DraftId);
        Assert.Equal(4, finalDraft.EditVersion);
    }

    [Fact]
    public async Task VehicleDraftService_DbUpdateException_RollsBackCleanly_DeletesFiles_AndPreservesPreviousDocAndVersions()
    {
        using var scope = _factory.Services.CreateScope();
        var realStorage = scope.ServiceProvider.GetRequiredService<IPhysicalStorageEngine>();
        var valOpts = scope.ServiceProvider.GetRequiredService<IOptions<VehicleValidationOptions>>();

        var userId = Guid.NewGuid();
        var profileId = Guid.NewGuid();

        using var dbSetup = CreateNewDbContext();
        var faultStorage = new FaultInjectingVehicleStorageEngine(realStorage);
        var svcSetup = new VehicleDraftService(dbSetup, faultStorage, valOpts, TimeProvider.System, NullLogger<VehicleDraftService>.Instance);

        var draft = (await svcSetup.CreateDraftAsync(userId, profileId, new CreateVehicleDraftRequest(DraftSubjectType.VehicleIntegrated))).Value!;
        var frontBytes = CreateValidPngBytes();
        Guid frontId;
        string frontPath;
        await using (var s = new MemoryStream(frontBytes))
        {
            var up = await svcSetup.UploadDocumentAsync(profileId, draft.DraftId, "VehicleFrontImage", "front.png", "image/png", s, 1);
            Assert.True(up.Succeeded);
            frontId = up.Value!.DocumentId;
        }
        using (var checkDb = CreateNewDbContext())
        {
            var fDoc = await checkDb.VehicleDocuments.AsNoTracking().FirstAsync(d => d.Id == frontId);
            var dRow = await checkDb.VehicleDrafts.AsNoTracking().FirstAsync(d => d.Id == draft.DraftId);
            frontPath = fDoc.StoragePath;
            Assert.Equal(2, dRow.EditVersion);
            Assert.Equal(2, dRow.ConcurrencyVersion);
        }

        // Inject real PostgreSQL unique constraint DbUpdateException during SaveTempFileAsync read BEFORE Flush:
        // Insert an active VehicleBackImage via another context WITHOUT touching VehicleDraft.ConcurrencyVersion!
        Guid externalBackId = Guid.NewGuid();
        faultStorage.ResetCounters();
        using var dbRace = CreateNewDbContext();
        var svcRace = new VehicleDraftService(dbRace, faultStorage, valOpts, TimeProvider.System, NullLogger<VehicleDraftService>.Instance);
        await using (var callbackStream = new CallbackOnFirstReadStream(CreateValidPngBytes(), () =>
        {
            using var insertDb = CreateNewDbContext();
            insertDb.VehicleDocuments.Add(new Hamoola.TransportResources.Domain.Entities.VehicleDocument
            {
                Id = externalBackId,
                VehicleDraftId = draft.DraftId,
                OwnerUserProfileId = profileId,
                DocumentType = "VehicleBackImage",
                FileName = "winner.png",
                MimeType = "image/png",
                FileSizeBytes = 128,
                StoragePath = $"driver/vehicles/test/{externalBackId:N}.png",
                Sha256Hash = "external-sha",
                DocumentStatus = "Uploaded",
                CreatedAtUtc = DateTimeOffset.UtcNow,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            });
            insertDb.SaveChanges();
        }))
        {
            var dbExResult = await svcRace.UploadDocumentAsync(profileId, draft.DraftId, "VehicleBackImage", "loser.png", "image/png", callbackStream, 2);
            Assert.False(dbExResult.Succeeded);
            Assert.Equal(409, dbExResult.StatusCode);
            Assert.Equal("DOCUMENT_ALREADY_EXISTS", dbExResult.ErrorCode);
        }

        // Verify: zero promotion calls, temp file cleaned up, versions & existing front doc intact!
        Assert.Equal(0, faultStorage.PromoteToPathCalls);
        Assert.False(await realStorage.FileExistsAsync(faultStorage.LastTempRelativePath!));
        Assert.True(await realStorage.FileExistsAsync(frontPath));

        using var verifyDb = CreateNewDbContext();
        var draftAfter = await verifyDb.VehicleDrafts.AsNoTracking().FirstAsync(d => d.Id == draft.DraftId);
        Assert.Equal(2, draftAfter.EditVersion);
        Assert.Equal(2, draftAfter.ConcurrencyVersion);

        var frontAfter = await verifyDb.VehicleDocuments.AsNoTracking().FirstAsync(d => d.Id == frontId);
        Assert.Equal("Uploaded", frontAfter.DocumentStatus);
        Assert.Equal(frontPath, frontAfter.StoragePath);

        var backWinner = await verifyDb.VehicleDocuments.AsNoTracking().SingleAsync(d => d.VehicleDraftId == draft.DraftId && d.DocumentType == "VehicleBackImage");
        Assert.Equal(externalBackId, backWinner.Id);
    }

    private sealed class CallbackOnFirstReadStream(byte[] data, Action onFirstRead) : Stream
    {
        private readonly MemoryStream _inner = new(data);
        private bool _triggered;

        private void TriggerOnce()
        {
            if (_triggered) return;
            _triggered = true;
            onFirstRead();
        }

        public override bool CanRead => _inner.CanRead;
        public override bool CanSeek => _inner.CanSeek;
        public override bool CanWrite => false;
        public override long Length => _inner.Length;
        public override long Position { get => _inner.Position; set => _inner.Position = value; }
        public override void Flush() => _inner.Flush();
        public override long Seek(long offset, SeekOrigin origin) => _inner.Seek(offset, origin);
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();

        public override int Read(byte[] buffer, int offset, int count)
        {
            TriggerOnce();
            return _inner.Read(buffer, offset, count);
        }

        public override ValueTask<int> ReadAsync(Memory<byte> buffer, CancellationToken cancellationToken = default)
        {
            TriggerOnce();
            return _inner.ReadAsync(buffer, cancellationToken);
        }

        public override Task<int> ReadAsync(byte[] buffer, int offset, int count, CancellationToken cancellationToken)
        {
            TriggerOnce();
            return _inner.ReadAsync(buffer, offset, count, cancellationToken);
        }
    }

    private static TransportResourcesDbContext CreateNewDbContext()
    {
        var opts = new DbContextOptionsBuilder<TransportResourcesDbContext>()
            .UseNpgsql(PostgreSqlHamoolaWebApplicationFactory.TestConnectionString,
                b => b.MigrationsHistoryTable("__EFMigrationsHistory", "transport_resources"))
            .Options;
        return new TransportResourcesDbContext(opts);
    }

    private sealed class FaultInjectingVehicleStorageEngine(IPhysicalStorageEngine inner) : IPhysicalStorageEngine
    {
        public bool FailOnPromote { get; set; }
        public bool ReturnMismatchedPath { get; set; }
        public int PromoteToPathCalls { get; private set; }
        public string? LastTempRelativePath { get; private set; }
        public string? LastPromotedRelativePath { get; private set; }

        public void ResetCounters()
        {
            PromoteToPathCalls = 0;
        }

        public Task<TempFileResult> SaveTempFileAsync(Stream contentStream, string originalFileName, string declaredContentType, CancellationToken cancellationToken = default) =>
            SaveTempFileAsync(contentStream, originalFileName, declaredContentType, null, cancellationToken);

        public async Task<TempFileResult> SaveTempFileAsync(Stream contentStream, string originalFileName, string declaredContentType, IReadOnlyCollection<string>? allowedExtensions, CancellationToken cancellationToken = default)
        {
            var res = await inner.SaveTempFileAsync(contentStream, originalFileName, declaredContentType, allowedExtensions, cancellationToken);
            LastTempRelativePath = res.TempRelativePath;
            return res;
        }

        public Task<string> PromoteTempFileAsync(string tempRelativePath, string accountType, string extension, CancellationToken cancellationToken = default) =>
            inner.PromoteTempFileAsync(tempRelativePath, accountType, extension, cancellationToken);

        public async Task<string> PromoteTempFileToPathAsync(string tempRelativePath, string destinationRelativePath, CancellationToken cancellationToken = default)
        {
            PromoteToPathCalls++;
            if (FailOnPromote)
            {
                throw new IOException("Simulated vehicle storage promotion failure.");
            }

            var path = await inner.PromoteTempFileToPathAsync(tempRelativePath, destinationRelativePath, cancellationToken);
            LastPromotedRelativePath = path;
            return ReturnMismatchedPath ? "driver/vehicles/wrong/mismatch.png" : path;
        }

        public Task<Stream> OpenReadStreamAsync(string relativePath, CancellationToken cancellationToken = default) =>
            inner.OpenReadStreamAsync(relativePath, cancellationToken);

        public Task<bool> DeleteFileAsync(string relativePath, CancellationToken cancellationToken = default) =>
            inner.DeleteFileAsync(relativePath, cancellationToken);

        public Task<bool> FileExistsAsync(string relativePath, CancellationToken cancellationToken = default) =>
            inner.FileExistsAsync(relativePath, cancellationToken);

        public Task<string> ComputeFileSha256Async(string relativePath, CancellationToken cancellationToken = default) =>
            inner.ComputeFileSha256Async(relativePath, cancellationToken);

        public Task<IReadOnlyList<PhysicalStorageFileInfo>> ListExpiredTempFilesAsync(TimeSpan olderThan, CancellationToken cancellationToken = default) =>
            inner.ListExpiredTempFilesAsync(olderThan, cancellationToken);

        public Task<IReadOnlyList<PhysicalStorageFileInfo>> ListPermanentFilesAsync(TimeSpan olderThan, CancellationToken cancellationToken = default) =>
            inner.ListPermanentFilesAsync(olderThan, cancellationToken);

        public string ResolveAndValidatePath(string relativePath) => inner.ResolveAndValidatePath(relativePath);
    }
}

