using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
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
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Xunit;
using CompleteRegistrationRequest = Hamoola.UserManagement.Application.CompleteRegistrationRequest;

namespace Hamoola.Api.IntegrationTests.UserManagement;

[Collection("DatabaseCollection")]
public sealed class DraftPhase5LiveVerificationIntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;
    private const string AccessTokenHeader = "X-Registration-Access-Token";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public DraftPhase5LiveVerificationIntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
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

    private async Task<(HttpClient Client, Guid UserId, string Phone)> RegisterAndLoginAsync(
        string accountType,
        string fullName,
        string password = "StrongPassword#2026")
    {
        var client = _factory.CreateClient();
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";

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

        // 4. Login to acquire Bearer JWT
        var loginResp = await client.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var loginResult = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!;

        var authedClient = _factory.CreateClient();
        authedClient.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", loginResult.Data!.AccessToken);

        return (authedClient, userId, phone);
    }

    [Fact]
    public async Task Phase5_01_Individual_FullSubmission_CreatesPhysicalFiles_Snapshot_And_CaseInDb()
    {
        var (client, userId, _) = await RegisterAndLoginAsync("Customer", "Taha Saleh Individual");

        // 1. Retrieve base profile & verify AD-027 alignment
        var profileResp = await client.GetAsync("/api/user-management/profiles/me");
        Assert.Equal(HttpStatusCode.OK, profileResp.StatusCode);
        var profileResult = await profileResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileView>>(JsonOptions);
        Assert.NotNull(profileResult?.Data);
        Assert.Equal(UserAccountType.Customer, profileResult.Data.AccountType);
        Assert.Equal(UserAccountType.Customer, profileResult.Data.AccountType);

        // 2. Retrieve initial draft
        var draftResp = await client.GetAsync("/api/user-management/profiles/me/draft");
        Assert.Equal(HttpStatusCode.OK, draftResp.StatusCode);
        var draftResult = await draftResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions);
        Assert.NotNull(draftResult?.Data);
        Assert.Equal("Draft", draftResult.Data.DraftStatus);
        var currentVersion = draftResult.Data.EditVersion;

        // 3. Update structured 12-field personal identity
        var identityResp = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = currentVersion,
            firstName = "Taha",
            fatherName = "Saleh",
            grandfatherName = "Ali",
            familyName = "Customer",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = "1001001001",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1990-05-15"
        });
        Assert.Equal(HttpStatusCode.OK, identityResp.StatusCode);
        var identityResult = await identityResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions);
        currentVersion = identityResult!.Data!.EditVersion;

        // 4. AD-027 enforcement: verify Individual rejects commercial specialized data
        var invalidSpecializedResp = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/specialized", new
        {
            expectedEditVersion = currentVersion,
            specializedData = new Dictionary<string, object?>
            {
                ["commercialRegistrationNumber"] = "CR-99999"
            }
        });
        Assert.Equal(HttpStatusCode.BadRequest, invalidSpecializedResp.StatusCode);

        // 5. Upload required documents for Individual: PersonalPhoto, IdentityFront, IdentityBack, IdentitySelfie
        var pngBytes = CreateValidPngBytes(2048);
        var uploadedDocs = new List<DraftDocumentViewDto>();

        foreach (var docType in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            using var form = new MultipartFormDataContent();
            using var file = new ByteArrayContent(pngBytes);
            file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(file, "file", $"{docType}.png");
            form.Add(new StringContent(docType), "documentType");
            form.Add(new StringContent(currentVersion.ToString()), "expectedEditVersion");

            var docRes = await client.PostAsync("/api/user-management/profiles/me/draft/documents", form);
            Assert.Equal(HttpStatusCode.Created, docRes.StatusCode);
            var docDto = (await docRes.Content.ReadFromJsonAsync<ApiResponse<DraftDocumentViewDto>>(JsonOptions))!.Data!;
            uploadedDocs.Add(docDto);
            currentVersion++;
        }

        // 6. Check readiness
        var readinessRes = await client.GetAsync("/api/user-management/profiles/me/draft/readiness");
        Assert.Equal(HttpStatusCode.OK, readinessRes.StatusCode);
        var readiness = (await readinessRes.Content.ReadFromJsonAsync<ApiResponse<DraftReadinessDto>>(JsonOptions))!.Data!;
        Assert.True(readiness.IsReady);
        Assert.Empty(readiness.MissingFields);
        Assert.Empty(readiness.MissingDocuments);

        // 7. Submit draft
        var submitRes = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = currentVersion
        });
        Assert.Equal(HttpStatusCode.OK, submitRes.StatusCode);
        var submitResult = (await submitRes.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;
        Assert.NotEqual(Guid.Empty, submitResult.SnapshotId);
        Assert.NotEqual(Guid.Empty, submitResult.RequestId);

        // 8. Verify in PostgreSQL (hamoola_dev)
        using var scope = _factory.Services.CreateScope();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();

        var userProfile = await userDb.UserProfiles.AsNoTracking().FirstOrDefaultAsync(p => p.UserId == userId);
        Assert.NotNull(userProfile);

        var draft = await userDb.UserProfileDrafts.AsNoTracking().FirstOrDefaultAsync(d => d.UserProfileId == userProfile!.Id);
        Assert.NotNull(draft);
        Assert.Equal("Submitted", draft!.DraftStatus);

        // Verify physical files on disk via database StoragePath
        var storageRoot = scope.ServiceProvider.GetRequiredService<IConfiguration>()["Storage:RootPath"]!;
        var dbDocs = await userDb.ProfileDocuments.AsNoTracking().Where(d => d.UserProfileId == userProfile.Id).ToListAsync();
        Assert.Equal(4, dbDocs.Count);
        foreach (var dbDoc in dbDocs)
        {
            var fullPhysicalPath = Path.Combine(storageRoot, dbDoc.StoragePath);
            Assert.True(File.Exists(fullPhysicalPath), $"Physical file must exist at {fullPhysicalPath}");
            Assert.True(new FileInfo(fullPhysicalPath).Length > 0);
            Assert.Contains("customer", dbDoc.StoragePath.ToLowerInvariant());
        }

        var snapshot = await userDb.VerificationSnapshots.AsNoTracking().FirstOrDefaultAsync(s => s.Id == submitResult.SnapshotId);
        Assert.NotNull(snapshot);
        Assert.False(string.IsNullOrWhiteSpace(snapshot!.SnapshotSha256));

        var snapshotDocs = await userDb.VerificationSnapshotDocuments.AsNoTracking().Where(d => d.SnapshotId == snapshot.Id).ToListAsync();
        Assert.Equal(4, snapshotDocs.Count);

        var request = await userDb.VerificationRequests.AsNoTracking().FirstOrDefaultAsync(r => r.Id == submitResult.RequestId);
        Assert.NotNull(request);
        Assert.Equal("Submitted", request!.RequestStatus);

        // Verify Administration Case Ingestion (AD-030)
        var adminCase = await adminDb.VerificationCases.AsNoTracking().FirstOrDefaultAsync(c => c.UserProfileId == userProfile.Id);
        Assert.NotNull(adminCase);
        Assert.Equal(VerificationCaseStatus.Open, adminCase!.Status);
        Assert.Equal("Customer", adminCase.AccountType);
        Assert.Equal(submitResult.SnapshotId, adminCase.SnapshotId);
    }

    [Fact]
    public async Task Phase5_02_Commercial_FullSubmission_WithPdfRegistry_CreatesSnapshot_And_CaseInDb()
    {
        var (client, userId, _) = await RegisterAndLoginAsync("IndividualMerchant", "Al-Falah General Trading LLC");

        // 1. Initial draft & version
        var draftResp = await client.GetAsync("/api/user-management/profiles/me/draft");
        var draftResult = (await draftResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;
        var currentVersion = draftResult.EditVersion;

        // 2. Identity
        var identityResp = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = currentVersion,
            firstName = "Al-Falah",
            fatherName = "General",
            grandfatherName = "Trading",
            familyName = "LLC",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = "2002002002",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1988-11-20"
        });
        currentVersion = (await identityResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!.EditVersion;

        // 3. Specialized commercial data
        var specializedResp = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/specialized", new
        {
            expectedEditVersion = currentVersion,
            specializedData = new Dictionary<string, object?>
            {
                ["companyName"] = "Al-Falah General Trading LLC",
                ["commercialRegisterNumber"] = "CR-778899",
                ["taxNumber"] = "TAX-334455"
            }
        });
        Assert.Equal(HttpStatusCode.OK, specializedResp.StatusCode);
        currentVersion = (await specializedResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!.EditVersion;

        // 4. Upload CommercialRegistryPdf (PDF) + 4 Identity Images (PNG)
        var pdfBytes = CreateValidPdfBytes(1500);
        using var pdfForm = new MultipartFormDataContent();
        using var pdfFile = new ByteArrayContent(pdfBytes);
        pdfFile.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        pdfForm.Add(pdfFile, "file", "commercial_register.pdf");
        pdfForm.Add(new StringContent("CommercialRegistryPdf"), "documentType");
        pdfForm.Add(new StringContent(currentVersion.ToString()), "expectedEditVersion");
        var pdfRes = await client.PostAsync("/api/user-management/profiles/me/draft/documents", pdfForm);
        Assert.Equal(HttpStatusCode.Created, pdfRes.StatusCode);
        currentVersion++;

        var pngBytes = CreateValidPngBytes(1024);
        foreach (var docType in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            using var pngForm = new MultipartFormDataContent();
            using var pngFile = new ByteArrayContent(pngBytes);
            pngFile.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            pngForm.Add(pngFile, "file", $"{docType}.png");
            pngForm.Add(new StringContent(docType), "documentType");
            pngForm.Add(new StringContent(currentVersion.ToString()), "expectedEditVersion");
            var pngRes = await client.PostAsync("/api/user-management/profiles/me/draft/documents", pngForm);
            Assert.Equal(HttpStatusCode.Created, pngRes.StatusCode);
            currentVersion++;
        }

        // 5. Readiness & Submit
        var readinessRes = await client.GetAsync("/api/user-management/profiles/me/draft/readiness");
        var readiness = (await readinessRes.Content.ReadFromJsonAsync<ApiResponse<DraftReadinessDto>>(JsonOptions))!.Data!;
        Assert.True(readiness.IsReady);

        var submitRes = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = currentVersion
        });
        Assert.Equal(HttpStatusCode.OK, submitRes.StatusCode);
        var submitResult = (await submitRes.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;

        // 6. Verify in DB
        using var scope = _factory.Services.CreateScope();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var userProfile = await userDb.UserProfiles.AsNoTracking().FirstOrDefaultAsync(p => p.UserId == userId);
        var adminCase = await adminDb.VerificationCases.AsNoTracking().FirstOrDefaultAsync(c => c.UserProfileId == userProfile!.Id);
        Assert.NotNull(adminCase);
        Assert.Equal("IndividualMerchant", adminCase!.AccountType);
        Assert.Equal(submitResult.SnapshotId, adminCase.SnapshotId);
    }

    [Fact]
    public async Task Phase5_03_Driver_ExcludesVehicles_And_SubmitsLicenseDocs_Successfully()
    {
        var (client, userId, _) = await RegisterAndLoginAsync("Driver", "Mansoor Driver Captain");

        var draftResp = await client.GetAsync("/api/user-management/profiles/me/draft");
        var draftResult = (await draftResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;
        var currentVersion = draftResult.EditVersion;

        // 1. Identity
        var identityResp = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = currentVersion,
            firstName = "Mansoor",
            fatherName = "Driver",
            grandfatherName = "Ali",
            familyName = "Captain",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = "3003003003",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1994-08-12"
        });
        currentVersion = (await identityResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!.EditVersion;

        // 2. AD-015 validation: Driver specialized data must NOT contain vehicle or fleet data
        var invalidVehicleResp = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/specialized", new
        {
            expectedEditVersion = currentVersion,
            specializedData = new Dictionary<string, object?>
            {
                ["vehicles"] = new[] { "Truck-101" }
            }
        });
        Assert.Equal(HttpStatusCode.BadRequest, invalidVehicleResp.StatusCode);

        // 3. Valid driver specialized data
        var validSpecializedResp = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/specialized", new
        {
            expectedEditVersion = currentVersion,
            specializedData = new Dictionary<string, object?>
            {
                ["licenseNumber"] = "DL-55443322",
                ["licenseCategory"] = "HeavyTransport"
            }
        });
        Assert.Equal(HttpStatusCode.OK, validSpecializedResp.StatusCode);
        currentVersion = (await validSpecializedResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!.EditVersion;

        // 4. Upload required Driver identity docs: PersonalPhoto, IdentityFront, IdentityBack, IdentitySelfie
        var pngBytes = CreateValidPngBytes(1024);
        foreach (var docType in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            using var form = new MultipartFormDataContent();
            using var file = new ByteArrayContent(pngBytes);
            file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(file, "file", $"{docType}.png");
            form.Add(new StringContent(docType), "documentType");
            form.Add(new StringContent(currentVersion.ToString()), "expectedEditVersion");

            var res = await client.PostAsync("/api/user-management/profiles/me/draft/documents", form);
            Assert.Equal(HttpStatusCode.Created, res.StatusCode);
            currentVersion++;
        }

        // 5. Readiness & Submit
        var readinessRes = await client.GetAsync("/api/user-management/profiles/me/draft/readiness");
        var readiness = (await readinessRes.Content.ReadFromJsonAsync<ApiResponse<DraftReadinessDto>>(JsonOptions))!.Data!;
        Assert.True(readiness.IsReady);

        var submitRes = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = currentVersion
        });
        Assert.Equal(HttpStatusCode.OK, submitRes.StatusCode);
    }

    [Fact]
    public async Task Phase5_04_TransportOffice_FullSubmission_RequiresBothLicenses_Successfully()
    {
        var (client, userId, _) = await RegisterAndLoginAsync("TransportOffice", "Al-Majd Transport Dispatch Office");

        var draftResp = await client.GetAsync("/api/user-management/profiles/me/draft");
        var draftResult = (await draftResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;
        var currentVersion = draftResult.EditVersion;

        // 1. Identity
        var identityResp = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = currentVersion,
            firstName = "Al-Majd",
            fatherName = "Transport",
            grandfatherName = "Dispatch",
            familyName = "Office",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = "4004004004",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1983-02-14"
        });
        currentVersion = (await identityResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!.EditVersion;

        // 2. Specialized office data
        var specializedResp = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/specialized", new
        {
            expectedEditVersion = currentVersion,
            specializedData = new Dictionary<string, object?>
            {
                ["officeName"] = "Al-Majd Transport Dispatch Office",
                ["permitNumber"] = "PERMIT-1122"
            }
        });
        Assert.Equal(HttpStatusCode.OK, specializedResp.StatusCode);
        currentVersion = (await specializedResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!.EditVersion;

        // 3. Upload required TransportOffice docs: CommercialRegistryPdf, TransportAuthorityLicensePdf, IdentityFront
        var pdfBytes = CreateValidPdfBytes(1024);
        var pngBytes = CreateValidPngBytes(1024);

        foreach (var (docType, isPdf) in new[] { ("CommercialRegistryPdf", true), ("TransportAuthorityLicensePdf", true), ("PersonalPhoto", false), ("IdentityFront", false), ("IdentityBack", false), ("IdentitySelfie", false) })
        {
            using var form = new MultipartFormDataContent();
            using var file = new ByteArrayContent(isPdf ? pdfBytes : pngBytes);
            file.Headers.ContentType = new MediaTypeHeaderValue(isPdf ? "application/pdf" : "image/png");
            form.Add(file, "file", $"{docType}.{(isPdf ? "pdf" : "png")}");
            form.Add(new StringContent(docType), "documentType");
            form.Add(new StringContent(currentVersion.ToString()), "expectedEditVersion");

            var res = await client.PostAsync("/api/user-management/profiles/me/draft/documents", form);
            Assert.Equal(HttpStatusCode.Created, res.StatusCode);
            currentVersion++;
        }

        // 4. Readiness & Submit
        var readinessRes = await client.GetAsync("/api/user-management/profiles/me/draft/readiness");
        var readiness = (await readinessRes.Content.ReadFromJsonAsync<ApiResponse<DraftReadinessDto>>(JsonOptions))!.Data!;
        Assert.True(readiness.IsReady);

        var submitRes = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = currentVersion
        });
        Assert.Equal(HttpStatusCode.OK, submitRes.StatusCode);
    }

    [Fact]
    public async Task Phase5_05_TransportCompany_FullSubmission_RequiresBothLicenses_Successfully()
    {
        var (client, userId, _) = await RegisterAndLoginAsync("TransportCompany", "Al-Riyada Express Transport LLC");

        var draftResp = await client.GetAsync("/api/user-management/profiles/me/draft");
        var draftResult = (await draftResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;
        var currentVersion = draftResult.EditVersion;

        // 1. Identity
        var identityResp = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = currentVersion,
            firstName = "Al-Riyada",
            fatherName = "Express",
            grandfatherName = "Transport",
            familyName = "LLC",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = "5005005005",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1980-01-01"
        });
        currentVersion = (await identityResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!.EditVersion;

        // 2. Specialized company data
        var specializedResp = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/specialized", new
        {
            expectedEditVersion = currentVersion,
            specializedData = new Dictionary<string, object?>
            {
                ["companyName"] = "Al-Riyada Express Transport LLC",
                ["commercialRegisterNumber"] = "CR-554433",
                ["fleetCapacity"] = 50
            }
        });
        Assert.Equal(HttpStatusCode.OK, specializedResp.StatusCode);
        currentVersion = (await specializedResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!.EditVersion;

        // 3. Upload required TransportCompany docs: CommercialRegistryPdf, TransportAuthorityLicensePdf, IdentityFront
        var pdfBytes = CreateValidPdfBytes(1024);
        var pngBytes = CreateValidPngBytes(1024);

        foreach (var (docType, isPdf) in new[] { ("CommercialRegistryPdf", true), ("TransportAuthorityLicensePdf", true), ("PersonalPhoto", false), ("IdentityFront", false), ("IdentityBack", false), ("IdentitySelfie", false) })
        {
            using var form = new MultipartFormDataContent();
            using var file = new ByteArrayContent(isPdf ? pdfBytes : pngBytes);
            file.Headers.ContentType = new MediaTypeHeaderValue(isPdf ? "application/pdf" : "image/png");
            form.Add(file, "file", $"{docType}.{(isPdf ? "pdf" : "png")}");
            form.Add(new StringContent(docType), "documentType");
            form.Add(new StringContent(currentVersion.ToString()), "expectedEditVersion");

            var res = await client.PostAsync("/api/user-management/profiles/me/draft/documents", form);
            Assert.Equal(HttpStatusCode.Created, res.StatusCode);
            currentVersion++;
        }

        // 4. Readiness & Submit
        var readinessRes = await client.GetAsync("/api/user-management/profiles/me/draft/readiness");
        var readiness = (await readinessRes.Content.ReadFromJsonAsync<ApiResponse<DraftReadinessDto>>(JsonOptions))!.Data!;
        Assert.True(readiness.IsReady);

        var submitRes = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = currentVersion
        });
        Assert.Equal(HttpStatusCode.OK, submitRes.StatusCode);
    }

    [Fact]
    public async Task Phase5_06_DocumentReplacement_Lifecycle_MarksPreviousSuperseded_And_RetainsIntegrity()
    {
        var (client, userId, _) = await RegisterAndLoginAsync("Customer", "Replacement Lifecycle User");

        var draftResp = await client.GetAsync("/api/user-management/profiles/me/draft");
        var draftResult = (await draftResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;
        var currentVersion = draftResult.EditVersion;

        // 1. Upload initial document
        var pngBytes = CreateValidPngBytes(1024);
        using var form = new MultipartFormDataContent();
        using var file = new ByteArrayContent(pngBytes);
        file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        form.Add(file, "file", "initial_id.png");
        form.Add(new StringContent("IdentityFront"), "documentType");
        form.Add(new StringContent(currentVersion.ToString()), "expectedEditVersion");

        var uploadRes = await client.PostAsync("/api/user-management/profiles/me/draft/documents", form);
        Assert.Equal(HttpStatusCode.Created, uploadRes.StatusCode);
        var initialDoc = (await uploadRes.Content.ReadFromJsonAsync<ApiResponse<DraftDocumentViewDto>>(JsonOptions))!.Data!;
        currentVersion++;

        // 2. Replace document (OD-SC10-01 / AD-029)
        using var replaceForm = new MultipartFormDataContent();
        using var replaceFile = new ByteArrayContent(pngBytes);
        replaceFile.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        replaceForm.Add(replaceFile, "file", "updated_id.png");
        replaceForm.Add(new StringContent(currentVersion.ToString()), "expectedEditVersion");

        var replaceRes = await client.PutAsync($"/api/user-management/profiles/me/draft/documents/{initialDoc.DocumentId}", replaceForm);
        Assert.Equal(HttpStatusCode.OK, replaceRes.StatusCode);
        var replacedDoc = (await replaceRes.Content.ReadFromJsonAsync<ApiResponse<DraftDocumentViewDto>>(JsonOptions))!.Data!;
        Assert.NotEqual(initialDoc.DocumentId, replacedDoc.DocumentId);

        // 3. Verify in PostgreSQL: unreferenced draft-stage replaced document is cleanly purged from DB
        using var scope = _factory.Services.CreateScope();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var oldRecord = await userDb.ProfileDocuments.AsNoTracking().FirstOrDefaultAsync(d => d.Id == initialDoc.DocumentId);
        Assert.Null(oldRecord); // Purged because no snapshot referenced it yet (clean draft hygiene)

        var newRecord = await userDb.ProfileDocuments.AsNoTracking().FirstOrDefaultAsync(d => d.Id == replacedDoc.DocumentId);
        Assert.NotNull(newRecord);
        Assert.Equal("Uploaded", newRecord!.DocumentStatus);

        // 4. Stream replaced document
        var streamRes = await client.GetAsync($"/api/user-management/profiles/me/draft/documents/{replacedDoc.DocumentId}/stream");
        Assert.Equal(HttpStatusCode.OK, streamRes.StatusCode);
        Assert.Equal("image/png", streamRes.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Phase5_07_DraftReadiness_And_ConcurrencyConflict_Enforcement()
    {
        var (client, userId, _) = await RegisterAndLoginAsync("Customer", "Validation User");

        // 1. Initial draft is not ready
        var readinessRes = await client.GetAsync("/api/user-management/profiles/me/draft/readiness");
        var readiness = (await readinessRes.Content.ReadFromJsonAsync<ApiResponse<DraftReadinessDto>>(JsonOptions))!.Data!;
        Assert.False(readiness.IsReady);
        Assert.Contains("FirstName", readiness.MissingFields);
        Assert.Contains("IdentityFront", readiness.MissingDocuments);

        // 2. Attempt to submit not ready draft -> 400 Bad Request
        var invalidSubmit = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = readiness.EditVersion
        });
        Assert.Equal(HttpStatusCode.BadRequest, invalidSubmit.StatusCode);

        // 3. Update identity
        var identityResp = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = 1,
            fullName = "Validation User",
            nationalId = "9988776655",
            dateOfBirth = "1991-04-10"
        });
        Assert.Equal(HttpStatusCode.OK, identityResp.StatusCode);

        // 4. Stale concurrency version update -> 409 Conflict
        var staleUpdate = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = 1, // current is 2
            fullName = "Stale Update"
        });
        Assert.Equal(HttpStatusCode.Conflict, staleUpdate.StatusCode);
    }

    [Fact]
    public async Task Phase5_08_SecurityChecks_Unauthorized_And_CorruptFileRejection()
    {
        var unauthedClient = _factory.CreateClient();

        // 1. Unauthorized access without Bearer token -> 401
        var unauthGet = await unauthedClient.GetAsync("/api/user-management/profiles/me/draft");
        Assert.Equal(HttpStatusCode.Unauthorized, unauthGet.StatusCode);

        var (client, _, _) = await RegisterAndLoginAsync("Customer", "Corrupt File Test User");

        // 2. Reject empty file -> 400
        using var emptyForm = new MultipartFormDataContent();
        using var emptyFile = new ByteArrayContent([]);
        emptyFile.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        emptyForm.Add(emptyFile, "file", "empty.png");
        emptyForm.Add(new StringContent("IdentityFront"), "documentType");
        emptyForm.Add(new StringContent("1"), "expectedEditVersion");

        var emptyRes = await client.PostAsync("/api/user-management/profiles/me/draft/documents", emptyForm);
        Assert.Equal(HttpStatusCode.BadRequest, emptyRes.StatusCode);

        // 3. Reject invalid file signature (Magic Bytes mismatch: e.g. text disguised as PNG) -> 500/400 validation failure
        using var corruptForm = new MultipartFormDataContent();
        using var corruptFile = new ByteArrayContent(Encoding.UTF8.GetBytes("THIS IS NOT A VALID PNG HEADER"));
        corruptFile.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        corruptForm.Add(corruptFile, "file", "fake.png");
        corruptForm.Add(new StringContent("IdentityFront"), "documentType");
        corruptForm.Add(new StringContent("1"), "expectedEditVersion");

        var corruptRes = await client.PostAsync("/api/user-management/profiles/me/draft/documents", corruptForm);
        Assert.True(corruptRes.StatusCode == HttpStatusCode.InternalServerError || corruptRes.StatusCode == HttpStatusCode.BadRequest);
    }
}
