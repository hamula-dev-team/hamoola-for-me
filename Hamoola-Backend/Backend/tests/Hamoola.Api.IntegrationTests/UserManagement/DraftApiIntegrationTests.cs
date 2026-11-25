using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.Application;
using Hamoola.Identity.Domain.Entities;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Hamoola.Api.IntegrationTests.UserManagement;

public sealed class DraftApiIntegrationTests : IClassFixture<HamoolaWebApplicationFactory>
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    private readonly HamoolaWebApplicationFactory _factory;

    public DraftApiIntegrationTests(HamoolaWebApplicationFactory factory)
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

    [Fact]
    public async Task Draft_GetDraft_Returns200_InitialEmptyDraft_Per_SC01_And_SC02()
    {
        var phone = "+96777" + Random.Shared.Next(1000000, 9999999);
        var password = "StrongPassword#2026";
        await _factory.CreateUserAsync(phone, password, "Draft Initial User", UserAccountType.Individual);

        var authedClient = await _factory.CreateAuthenticatedClientAsync(phone, password);

        var response = await authedClient.GetAsync("/api/user-management/profiles/me/draft");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions);
        Assert.NotNull(result?.Data);
        Assert.Equal("Draft", result.Data.DraftStatus);
        Assert.Equal(1, result.Data.EditVersion);
        Assert.Null(result.Data.CommonIdentity);
        Assert.Empty(result.Data.Documents);
    }

    [Fact]
    public async Task Draft_SaveIdentity_And_ConcurrencyConflict409_Per_SC03_And_SC02_D5()
    {
        var phone = "+96777" + Random.Shared.Next(1000000, 9999999);
        var password = "StrongPassword#2026";
        await _factory.CreateUserAsync(phone, password, "Draft Concurrency User", UserAccountType.Individual);

        var authedClient = await _factory.CreateAuthenticatedClientAsync(phone, password);

        // 1. Successful update with expectedEditVersion: 1
        var saveResponse = await authedClient.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = 1,
            fullName = "Updated Concurrency Name",
            nationalId = "9876543210",
            dateOfBirth = "1992-03-15",
            email = "test@example.com"
        });

        Assert.Equal(HttpStatusCode.OK, saveResponse.StatusCode);
        var saveResult = await saveResponse.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions);
        Assert.Equal(2, saveResult!.Data!.EditVersion);

        // 2. Concurrency Conflict with outdated expectedEditVersion: 1 (current is now 2)
        var conflictResponse = await authedClient.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = 1,
            fullName = "Outdated Attempt",
            nationalId = "9876543210"
        });

        Assert.Equal(HttpStatusCode.Conflict, conflictResponse.StatusCode);
    }

    [Fact]
    public async Task Draft_SaveSpecialized_Returns200_AdvancesVersion_Per_SC04()
    {
        var phone = "+96777" + Random.Shared.Next(1000000, 9999999);
        var password = "StrongPassword#2026";
        await _factory.CreateUserAsync(phone, password, "Commercial Draft User", UserAccountType.Commercial);

        var authedClient = await _factory.CreateAuthenticatedClientAsync(phone, password);

        var response = await authedClient.PutAsJsonAsync("/api/user-management/profiles/me/draft/specialized", new
        {
            expectedEditVersion = 1,
            specializedData = new Dictionary<string, object?>
            {
                ["companyName"] = "Al-Baraka Logistics",
                ["commercialRegisterNumber"] = "CR-12345678"
            }
        });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await response.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions);
        Assert.Equal(2, result!.Data!.EditVersion);
    }

    [Fact]
    public async Task Draft_DocumentLifecycle_Upload_Replace_Stream_Delete_Per_SC05_SC10_OD_SC10_01()
    {
        var phone = "+96777" + Random.Shared.Next(1000000, 9999999);
        var password = "StrongPassword#2026";
        await _factory.CreateUserAsync(phone, password, "Doc Lifecycle User", UserAccountType.Individual);

        var authedClient = await _factory.CreateAuthenticatedClientAsync(phone, password);

        // 1. Upload Document
        var pngBytes = CreateValidPngBytes(1024);
        using var uploadContent = new MultipartFormDataContent();
        using var fileContent = new ByteArrayContent(pngBytes);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        uploadContent.Add(fileContent, "file", "front.png");
        uploadContent.Add(new StringContent("IdentityFront"), "documentType");
        uploadContent.Add(new StringContent("1"), "expectedEditVersion");

        var uploadResponse = await authedClient.PostAsync("/api/user-management/profiles/me/draft/documents", uploadContent);
        Assert.Equal(HttpStatusCode.Created, uploadResponse.StatusCode);

        var uploadResult = await uploadResponse.Content.ReadFromJsonAsync<ApiResponse<DraftDocumentViewDto>>(JsonOptions);
        var initialDocId = uploadResult!.Data!.DocumentId;

        // 2. Stream Document
        var streamResponse = await authedClient.GetAsync($"/api/user-management/profiles/me/draft/documents/{initialDocId}/stream");
        Assert.Equal(HttpStatusCode.OK, streamResponse.StatusCode);
        Assert.Equal("image/png", streamResponse.Content.Headers.ContentType?.MediaType);

        // 3. Replace Document (OD-SC10-01)
        using var replaceContent = new MultipartFormDataContent();
        using var newFileContent = new ByteArrayContent(pngBytes);
        newFileContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        replaceContent.Add(newFileContent, "file", "front_v2.png");
        replaceContent.Add(new StringContent("2"), "expectedEditVersion");

        var replaceResponse = await authedClient.PutAsync($"/api/user-management/profiles/me/draft/documents/{initialDocId}", replaceContent);
        Assert.Equal(HttpStatusCode.OK, replaceResponse.StatusCode);

        var replaceResult = await replaceResponse.Content.ReadFromJsonAsync<ApiResponse<DraftDocumentViewDto>>(JsonOptions);
        var replacedDocId = replaceResult!.Data!.DocumentId;
        Assert.NotEqual(initialDocId, replacedDocId);

        // 4. Delete Replaced Document (expectedEditVersion = 3)
        var deleteResponse = await authedClient.DeleteAsync($"/api/user-management/profiles/me/draft/documents/{replacedDocId}?expectedEditVersion=3");
        Assert.Equal(HttpStatusCode.OK, deleteResponse.StatusCode);
    }

    [Fact]
    public async Task Draft_ReadinessValidation_ReturnsMissingWhenIncomplete_Per_SC08()
    {
        var phone = "+96777" + Random.Shared.Next(1000000, 9999999);
        var password = "StrongPassword#2026";
        await _factory.CreateUserAsync(phone, password, "Readiness Test User", UserAccountType.Individual);

        var authedClient = await _factory.CreateAuthenticatedClientAsync(phone, password);

        var response = await authedClient.GetAsync("/api/user-management/profiles/me/draft/readiness");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        var result = await response.Content.ReadFromJsonAsync<ApiResponse<DraftReadinessDto>>(JsonOptions);
        Assert.False(result!.Data!.IsReady);
        Assert.Contains("FirstName", result.Data.MissingFields);
        Assert.NotEmpty(result.Data.MissingDocuments);
    }

    [Fact]
    public async Task Draft_FullSubmission_CreatesSnapshot_And_PreventsDuplicate_Per_SC09()
    {
        var phone = "+96777" + Random.Shared.Next(1000000, 9999999);
        var password = "StrongPassword#2026";
        await _factory.CreateUserAsync(phone, password, "Submit EndToEnd User", UserAccountType.Individual);

        var authedClient = await _factory.CreateAuthenticatedClientAsync(phone, password);

        // 1. Fill identity
        await authedClient.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = 1,
            firstName = "Submit",
            fatherName = "EndToEnd",
            grandfatherName = "Ali",
            familyName = "User",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = "1122334455",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1985-06-20"
        });

        // 2. Upload required documents (PersonalPhoto, IdentityFront, IdentityBack, IdentitySelfie)
        var pngBytes = CreateValidPngBytes(1024);
        var version = 2;
        foreach (var docType in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            using var form = new MultipartFormDataContent();
            using var file = new ByteArrayContent(pngBytes);
            file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(file, "file", $"{docType}.png");
            form.Add(new StringContent(docType), "documentType");
            form.Add(new StringContent(version.ToString()), "expectedEditVersion");

            var docRes = await authedClient.PostAsync("/api/user-management/profiles/me/draft/documents", form);
            Assert.Equal(HttpStatusCode.Created, docRes.StatusCode);
            version++;
        }

        // 3. Check readiness
        var readinessRes = await authedClient.GetAsync("/api/user-management/profiles/me/draft/readiness");
        var readiness = await readinessRes.Content.ReadFromJsonAsync<ApiResponse<DraftReadinessDto>>(JsonOptions);
        Assert.True(readiness!.Data!.IsReady);

        // 4. Submit
        var submitRes = await authedClient.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = readiness.Data.EditVersion
        });
        Assert.Equal(HttpStatusCode.OK, submitRes.StatusCode);

        var submitResult = await submitRes.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions);
        Assert.NotNull(submitResult?.Data);
        Assert.NotEqual(Guid.Empty, submitResult.Data.SnapshotId);
        Assert.NotEqual(Guid.Empty, submitResult.Data.RequestId);

        // 5. Try submitting again -> 409 Conflict
        var secondSubmitRes = await authedClient.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = readiness.Data.EditVersion + 1
        });
        Assert.Equal(HttpStatusCode.Conflict, secondSubmitRes.StatusCode);
    }

    [Fact]
    public async Task Draft_AdminSnapshotDocumentStream_Succeeds_Per_OD_SC10_02()
    {
        var adminPhone = "+96777" + Random.Shared.Next(1000000, 9999999);
        var adminPassword = "AdminPassword#2026";
        await _factory.CreateAdminUserAsync("AdminOfficer", "admin@hamoola.test", adminPassword, adminPhone, IdentityRoleNames.Admin);

        var userPhone = "+96777" + Random.Shared.Next(1000000, 9999999);
        var userPassword = "UserPassword#2026";
        await _factory.CreateUserAsync(userPhone, userPassword, "Snapshot Stream User", UserAccountType.Individual);

        var userClient = await _factory.CreateAuthenticatedClientAsync(userPhone, userPassword);

        // Upload doc
        var pngBytes = CreateValidPngBytes(1024);
        using var form = new MultipartFormDataContent();
        using var file = new ByteArrayContent(pngBytes);
        file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        form.Add(file, "file", "admin_stream_id.png");
        form.Add(new StringContent("IdentityFront"), "documentType");
        form.Add(new StringContent("1"), "expectedEditVersion");
        var uploadRes = await userClient.PostAsync("/api/user-management/profiles/me/draft/documents", form);
        var docDto = (await uploadRes.Content.ReadFromJsonAsync<ApiResponse<DraftDocumentViewDto>>(JsonOptions))!.Data!;

        // Fill identity and remaining docs
        await userClient.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = 2,
            firstName = "Snapshot",
            fatherName = "Stream",
            grandfatherName = "Ali",
            familyName = "User",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = "9988776655",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1995-10-10"
        });

        var ver = 3;
        foreach (var dt in new[] { "PersonalPhoto", "IdentityBack", "IdentitySelfie" })
        {
            using var f = new MultipartFormDataContent();
            using var b = new ByteArrayContent(pngBytes);
            b.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            f.Add(b, "file", $"{dt}.png");
            f.Add(new StringContent(dt), "documentType");
            f.Add(new StringContent(ver.ToString()), "expectedEditVersion");
            await userClient.PostAsync("/api/user-management/profiles/me/draft/documents", f);
            ver++;
        }

        var readiness = (await (await userClient.GetAsync("/api/user-management/profiles/me/draft/readiness"))
            .Content.ReadFromJsonAsync<ApiResponse<DraftReadinessDto>>(JsonOptions))!.Data!;

        var submitRes = await userClient.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = readiness.EditVersion
        });
        var submitResult = (await submitRes.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;

        // Admin streams historical document via OD-SC10-02 endpoint
        var adminClient = await _factory.CreateAuthenticatedClientAsync(adminPhone, adminPassword, isAdmin: true);
        var adminStreamRes = await adminClient.GetAsync(
            $"/api/user-management/snapshots/{submitResult.SnapshotId}/documents/{docDto.DocumentId}/stream");

        Assert.Equal(HttpStatusCode.OK, adminStreamRes.StatusCode);
        Assert.Equal("image/png", adminStreamRes.Content.Headers.ContentType?.MediaType);
    }

    [Fact]
    public async Task Swagger_OpenApiJson_And_Ui_GenerateCleanly_WithoutFromFormException()
    {
        var client = _factory.CreateClient();

        var swaggerJsonResp = await client.GetAsync("/swagger/v1/swagger.json");
        var swaggerContent = await swaggerJsonResp.Content.ReadAsStringAsync();
        Assert.True(swaggerJsonResp.IsSuccessStatusCode, $"Swagger JSON failed ({swaggerJsonResp.StatusCode}): {swaggerContent}");
        Assert.Contains("/api/user-management/profiles/me/draft/documents", swaggerContent);
        Assert.Contains("/api/administration/verification-queue", swaggerContent);

        var swaggerUiResp = await client.GetAsync("/swagger/index.html");
        Assert.Equal(HttpStatusCode.OK, swaggerUiResp.StatusCode);
    }
}
