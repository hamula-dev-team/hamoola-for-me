using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.UserManagement.APIs;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Xunit;

namespace Hamoola.Api.IntegrationTests;

public sealed class UserManagementApiIntegrationTests : IClassFixture<HamoolaWebApplicationFactory>
{
    private const string AccessTokenHeader = "X-Registration-Access-Token";
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    private readonly HamoolaWebApplicationFactory _factory;

    public UserManagementApiIntegrationTests(HamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task AccountTypes_Returns200_WithExpectedOptions()
    {
        var client = _factory.CreateClient();
        var response = await client.GetAsync("/api/user-management/account-types");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await response.Content.ReadFromJsonAsync<RegistrationAccountTypesResponse>();
        Assert.NotNull(result);
        Assert.Contains(result.AccountTypes, opt => opt.Code == UserAccountType.Customer.ToString());
        Assert.Contains(result.AccountTypes, opt => opt.Code == UserAccountType.IndividualMerchant.ToString());
        Assert.Contains(result.AccountTypes, opt => opt.Code == UserAccountType.Driver.ToString());
        Assert.Contains(result.AccountTypes, opt => opt.Code == UserAccountType.TransportOffice.ToString());
        Assert.Contains(result.AccountTypes, opt => opt.Code == UserAccountType.TransportCompany.ToString());
    }

    [Fact]
    public async Task PhoneValidate_ValidAndAvailable_Returns200()
    {
        var client = _factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/user-management/registrations/phone/validate", new
        {
            phoneNumber = "+967772222221"
        });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await response.Content.ReadFromJsonAsync<RegistrationPhoneValidationResponse>();
        Assert.NotNull(result);
        Assert.True(result.IsValid);
        Assert.True(result.IsAvailable);
        Assert.Equal("+967772222221", result.PhoneNumberE164);
    }

    [Fact]
    public async Task PhoneValidate_Invalid_Returns422UnprocessableEntity()
    {
        var client = _factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/user-management/registrations/phone/validate", new
        {
            phoneNumber = "not_a_phone_number"
        });

        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
    }

    [Fact]
    public async Task PhoneValidate_AlreadyRegistered_Returns409Conflict()
    {
        var phone = "+967772222222";
        await _factory.CreateUserAsync(phone, "AnyPassword123", "Existing User", UserAccountType.Customer);

        var client = _factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/user-management/registrations/phone/validate", new
        {
            phoneNumber = phone
        });

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Fact]
    public async Task Registration_EndToEnd_Start_VerifyOtp_Complete_LogsInSuccessfully()
    {
        var client = _factory.CreateClient();
        var phone = "+967772222223";
        var password = "Strong_Password#2026";

        // 1. Start registration
        using var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        startReq.Headers.Add("X-Hamoola-Client-Channel", "Mobile");
        startReq.Content = JsonContent.Create(new
        {
            idempotencyKey = Guid.NewGuid(),
            accountType = UserAccountType.Customer.ToString(),
            fullName = "EndToEnd Registered User",
            phoneNumber = phone,
            termsAccepted = true,
            termsVersion = "local-test-v1"
        });
        var startResponse = await client.SendAsync(startReq);
        Assert.Equal(HttpStatusCode.OK, startResponse.StatusCode);
        var startResult = await startResponse.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions);
        Assert.NotNull(startResult);
        var bindingId = startResult.RegistrationBindingId;
        var regToken = startResult.RegistrationAccessToken;

        // 2. Obtain delivered OTP
        var otp = _factory.OtpDelivery.GetLatestOtp(phone);
        Assert.NotNull(otp);

        // 3. Verify OTP
        using var verifyRequest = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{bindingId}/otp/verify");
        verifyRequest.Headers.Add(AccessTokenHeader, regToken);
        verifyRequest.Content = JsonContent.Create(new { otp });
        var verifyResponse = await client.SendAsync(verifyRequest);
        Assert.Equal(HttpStatusCode.OK, verifyResponse.StatusCode);

        // 4. Complete registration
        using var completeRequest = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{bindingId}/complete");
        completeRequest.Headers.Add(AccessTokenHeader, regToken);
        completeRequest.Content = JsonContent.Create(new { password });
        var completeResponse = await client.SendAsync(completeRequest);
        Assert.Equal(HttpStatusCode.OK, completeResponse.StatusCode);

        // 5. User can log in immediately with phone + password
        var loginResponse = await client.PostAsJsonAsync("/api/identity/auth/login", new
        {
            phoneNumber = phone,
            password = password
        });
        Assert.Equal(HttpStatusCode.OK, loginResponse.StatusCode);
        var loginResult = await loginResponse.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>();
        Assert.NotNull(loginResult?.Data?.AccessToken);
    }

    [Fact]
    public async Task Registration_InvalidOtp_Returns422UnprocessableEntity()
    {
        var client = _factory.CreateClient();
        var phone = "+967772222224";

        using var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        startReq.Headers.Add("X-Hamoola-Client-Channel", "Mobile");
        startReq.Content = JsonContent.Create(new
        {
            idempotencyKey = Guid.NewGuid(),
            accountType = UserAccountType.Customer.ToString(),
            fullName = "Wrong OTP User",
            phoneNumber = phone,
            termsAccepted = true,
            termsVersion = "local-test-v1"
        });
        var startResponse = await client.SendAsync(startReq);
        Assert.Equal(HttpStatusCode.OK, startResponse.StatusCode);
        var startResult = await startResponse.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions);

        using var verifyRequest = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startResult!.RegistrationBindingId}/otp/verify");
        verifyRequest.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);
        verifyRequest.Content = JsonContent.Create(new { otp = "000000" });

        var verifyResponse = await client.SendAsync(verifyRequest);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, verifyResponse.StatusCode);
    }

    [Fact]
    public async Task Profile_GetAndUpdate_Succeeds()
    {
        var phone = "+967772222225";
        var password = "ProfilePassword123";
        await _factory.CreateUserAsync(phone, password, "Profile User", UserAccountType.Customer);

        var authedClient = await _factory.CreateAuthenticatedClientAsync(phone, password);

        // 1. Get profile
        var getResponse = await authedClient.GetAsync("/api/user-management/profiles/me");
        Assert.Equal(HttpStatusCode.OK, getResponse.StatusCode);
        var getResult = await getResponse.Content.ReadFromJsonAsync<ApiResponse<UserProfileView>>(JsonOptions);
        Assert.NotNull(getResult?.Data);
        Assert.Equal("Profile User", getResult.Data.FullName);

        // 2. Update profile
        var updateResponse = await authedClient.PutAsJsonAsync("/api/user-management/profiles/me", new
        {
            fullName = "Updated Profile User",
            identityData = new
            {
                fullName = "Updated Profile User",
                documentType = IdentityDocumentType.NationalId,
                nationality = "Yemeni",
                documentNumber = "0099887766",
                issuingAuthority = "Civil Affairs"
            }
        });
        Assert.Equal(HttpStatusCode.OK, updateResponse.StatusCode);
        var updateResult = await updateResponse.Content.ReadFromJsonAsync<ApiResponse<UserProfileView>>(JsonOptions);
        Assert.Equal("Updated Profile User", updateResult!.Data!.FullName);
        Assert.Equal("0099887766", updateResult.Data.IdentityData?.DocumentNumber);
    }

    [Fact]
    public async Task Documents_UploadPngAndPdf_AndDownload_Succeeds()
    {
        var phone = "+967772222226";
        var password = "DocPassword123";
        await _factory.CreateUserAsync(phone, password, "Doc User", UserAccountType.IndividualMerchant);

        var authedClient = await _factory.CreateAuthenticatedClientAsync(phone, password);

        // 1. Upload PNG for PersonalPhoto
        var pngBytes = ValidPng(100);
        using var pngContent = new MultipartFormDataContent();
        using var pngByteArrayContent = new ByteArrayContent(pngBytes);
        pngByteArrayContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        pngContent.Add(pngByteArrayContent, "file", "photo.png");

        var uploadPngResponse = await authedClient.PostAsync(
            $"/api/user-management/profiles/me/documents/{ProfileDocumentType.PersonalPhoto}", pngContent);
        Assert.Equal(HttpStatusCode.OK, uploadPngResponse.StatusCode);
        var pngResult = await uploadPngResponse.Content.ReadFromJsonAsync<ApiResponse<ProfileDocumentUploadResponse>>(JsonOptions);
        var photoDocId = pngResult!.Data!.Document.Id;

        // 2. Upload PDF for CommercialRegistryPdf
        var pdfBytes = ValidPdf(200);
        using var pdfContent = new MultipartFormDataContent();
        using var pdfByteArrayContent = new ByteArrayContent(pdfBytes);
        pdfByteArrayContent.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        pdfContent.Add(pdfByteArrayContent, "file", "registry.pdf");

        var uploadPdfResponse = await authedClient.PostAsync(
            $"/api/user-management/profiles/me/documents/{ProfileDocumentType.CommercialRegistryPdf}", pdfContent);
        Assert.Equal(HttpStatusCode.OK, uploadPdfResponse.StatusCode);
        var pdfResult = await uploadPdfResponse.Content.ReadFromJsonAsync<ApiResponse<ProfileDocumentUploadResponse>>(JsonOptions);
        var pdfDocId = pdfResult!.Data!.Document.Id;

        // 3. Download the PDF content
        var downloadResponse = await authedClient.GetAsync(
            $"/api/user-management/profiles/me/documents/{pdfDocId}/content");
        Assert.Equal(HttpStatusCode.OK, downloadResponse.StatusCode);
        Assert.Equal("application/pdf", downloadResponse.Content.Headers.ContentType?.MediaType);
        var downloadedBytes = await downloadResponse.Content.ReadAsByteArrayAsync();
        Assert.Equal(pdfBytes, downloadedBytes);
    }

    [Fact]
    public async Task Documents_UploadOversized_Returns413PayloadTooLarge()
    {
        var phone = "+967772222227";
        var password = "OversizedDocPass1";
        await _factory.CreateUserAsync(phone, password, "Oversized User", UserAccountType.IndividualMerchant);

        var authedClient = await _factory.CreateAuthenticatedClientAsync(phone, password);

        // 16 MiB payload exceeds 15 MiB limit
        var hugeBytes = new byte[16 * 1024 * 1024];
        using var content = new MultipartFormDataContent();
        using var byteContent = new ByteArrayContent(hugeBytes);
        byteContent.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        content.Add(byteContent, "file", "huge.pdf");

        var response = await authedClient.PostAsync(
            $"/api/user-management/profiles/me/documents/{ProfileDocumentType.CommercialRegistryPdf}", content);
        Assert.Equal(HttpStatusCode.RequestEntityTooLarge, response.StatusCode);
    }

    [Fact]
    public async Task Verification_GetRequirements_CommercialRequester_ShowsConditionalRegistryDocuments()
    {
        var phone = "+967772222228";
        var password = "ReqPassword123";
        await _factory.CreateUserAsync(phone, password, "Req User", UserAccountType.IndividualMerchant);

        var authedClient = await _factory.CreateAuthenticatedClientAsync(phone, password);
        var response = await authedClient.GetAsync("/api/user-management/verifications/requirements");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await response.Content.ReadFromJsonAsync<ApiResponse<ProfileRequirementsResponse>>(JsonOptions);
        Assert.NotNull(result?.Data);
        Assert.True(result.Data.VerificationSupported);

        var docs = result.Data.Documents;
        var crFront = Assert.Single(docs, d => d.Code == "CommercialRegistryFront");
        var crBack = Assert.Single(docs, d => d.Code == "CommercialRegistryBack");
        var crPdf = Assert.Single(docs, d => d.Code == "CommercialRegistryPdf");

        Assert.True(crFront.Conditional);
        Assert.False(crFront.Required);
        Assert.True(crBack.Conditional);
        Assert.False(crBack.Required);
        Assert.True(crPdf.Conditional);
        Assert.False(crPdf.Required);
    }

    [Fact]
    public async Task Verification_Submit_IncompleteProfile_Returns422UnprocessableEntity()
    {
        var phone = "+967772222229";
        var password = "IncompletePassword1";
        await _factory.CreateUserAsync(phone, password, "Incomplete User", UserAccountType.Customer);

        var authedClient = await _factory.CreateAuthenticatedClientAsync(phone, password);
        var response = await authedClient.PostAsync("/api/user-management/verifications", null);

        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
    }

    [Fact]
    public async Task Verification_Submit_WithCommercialRegistryPdf_Returns202Accepted()
    {
        var phone = "+967772222230";
        var password = "SubmitPdfPass123";
        await _factory.CreateUserAsync(phone, password, "Commercial PDF Submitter", UserAccountType.IndividualMerchant);

        var authedClient = await _factory.CreateAuthenticatedClientAsync(phone, password);

        // 1. Upload required Identity images
        var photoId = await UploadDocumentAsync(authedClient, ProfileDocumentType.PersonalPhoto, ValidPng());
        var idFrontId = await UploadDocumentAsync(authedClient, ProfileDocumentType.IdentityFront, ValidPng());
        var idBackId = await UploadDocumentAsync(authedClient, ProfileDocumentType.IdentityBack, ValidPng());

        // 2. Upload Commercial Registry PDF
        var crPdfId = await UploadDocumentAsync(authedClient, ProfileDocumentType.CommercialRegistryPdf, ValidPdf());

        // 3. Update profile with complete data and the PDF document ID (without front/back images)
        var updateResponse = await authedClient.PutAsJsonAsync("/api/user-management/profiles/me", new
        {
            fullName = "Commercial PDF Submitter",
            identityData = new
            {
                fullName = "Commercial PDF Submitter",
                documentType = IdentityDocumentType.NationalId,
                nationality = "Yemeni",
                documentNumber = "0011223344",
                issuingAuthority = "Civil Registry",
                personalPhotoDocumentId = photoId,
                identityFrontDocumentId = idFrontId,
                identityBackDocumentId = idBackId
            },
            commercialRegistryData = new
            {
                businessName = "Hamoola Logistics Hub",
                registrationNumber = "CR-998877",
                legalForm = "LLC",
                businessActivity = "Transportation",
                issuingOffice = "Ministry of Trade",
                registrationDate = "2023-01-15",
                registeredAddress = "Al-Zubairi St, Sanaa",
                applicantIsRegisteredOwnerOrManager = true,
                registryPdfDocumentId = crPdfId
            }
        });
        Assert.Equal(HttpStatusCode.OK, updateResponse.StatusCode);

        // 4. Submit verification
        var submitResponse = await authedClient.PostAsync("/api/user-management/verifications", null);
        Assert.Equal(HttpStatusCode.Accepted, submitResponse.StatusCode);

        var submitResult = await submitResponse.Content.ReadFromJsonAsync<ApiResponse<SubmitVerificationResponse>>(JsonOptions);
        Assert.NotNull(submitResult?.Data);
        Assert.Equal(VerificationStatus.Submitted, submitResult.Data.Status);
    }

    [Fact]
    public async Task Verification_ReviewerEndpoints_RequireRole_Enforces403()
    {
        var phone = "+967772222231";
        var password = "RegularUserPass1";
        await _factory.CreateUserAsync(phone, password, "Regular Review Attempt User", UserAccountType.Customer);

        var authedClient = await _factory.CreateAuthenticatedClientAsync(phone, password);
        var response = await authedClient.GetAsync("/api/user-management/verifications/review-queue");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Verification_FullLifecycle_Submit_Queue_Reject_Reopen_Approve_Succeeds()
    {
        var userPhone = "+967772222232";
        var userPassword = "UserPass123";
        await _factory.CreateUserAsync(userPhone, userPassword, "Lifecycle Submitter", UserAccountType.IndividualMerchant);

        var reviewerUsername = "reviewer_lifecycle";
        var reviewerPassword = "ReviewerPass123";
        var reviewerPhone = "+967770999003";
        await _factory.CreateAdminUserAsync(reviewerUsername, "reviewer@hamoola.com", reviewerPassword, reviewerPhone, IdentityRoleNames.VerificationReviewer);

        var userClient = await _factory.CreateAuthenticatedClientAsync(userPhone, userPassword);
        var reviewerClient = await _factory.CreateAuthenticatedClientAsync(reviewerPhone, reviewerPassword, isAdmin: true);

        // 1. Upload documents and submit
        var photoId = await UploadDocumentAsync(userClient, ProfileDocumentType.PersonalPhoto, ValidPng());
        var idFrontId = await UploadDocumentAsync(userClient, ProfileDocumentType.IdentityFront, ValidPng());
        var idBackId = await UploadDocumentAsync(userClient, ProfileDocumentType.IdentityBack, ValidPng());
        var crPdfId = await UploadDocumentAsync(userClient, ProfileDocumentType.CommercialRegistryPdf, ValidPdf());

        await userClient.PutAsJsonAsync("/api/user-management/profiles/me", new
        {
            fullName = "Lifecycle Submitter",
            identityData = new
            {
                fullName = "Lifecycle Submitter",
                documentType = IdentityDocumentType.NationalId,
                nationality = "Yemeni",
                documentNumber = "0055667788",
                issuingAuthority = "Civil Registry",
                personalPhotoDocumentId = photoId,
                identityFrontDocumentId = idFrontId,
                identityBackDocumentId = idBackId
            },
            commercialRegistryData = new
            {
                businessName = "Hamoola Express",
                registrationNumber = "CR-554433",
                legalForm = "LLC",
                businessActivity = "Logistics",
                issuingOffice = "Ministry of Trade",
                registrationDate = "2023-05-20",
                registeredAddress = "Airport Rd, Sanaa",
                applicantIsRegisteredOwnerOrManager = true,
                registryPdfDocumentId = crPdfId
            }
        });

        var submitResponse = await userClient.PostAsync("/api/user-management/verifications", null);
        Assert.Equal(HttpStatusCode.Accepted, submitResponse.StatusCode);
        var submitResult = await submitResponse.Content.ReadFromJsonAsync<ApiResponse<SubmitVerificationResponse>>(JsonOptions);
        var verificationId = submitResult!.Data!.VerificationId;

        // 2. Reviewer inspects review queue
        var queueResponse = await reviewerClient.GetAsync("/api/user-management/verifications/review-queue");
        Assert.Equal(HttpStatusCode.OK, queueResponse.StatusCode);
        var queueResult = await queueResponse.Content.ReadFromJsonAsync<ApiResponse<VerificationReviewQueueResponse>>(JsonOptions);
        Assert.Contains(queueResult!.Data!.Items, item => item.VerificationId == verificationId);

        // 3. Reviewer inspects review details
        var detailsResponse = await reviewerClient.GetAsync($"/api/user-management/verifications/{verificationId}/review");
        Assert.Equal(HttpStatusCode.OK, detailsResponse.StatusCode);

        // 4. Reviewer rejects case
        var rejectResponse = await reviewerClient.PostAsJsonAsync(
            $"/api/user-management/verifications/{verificationId}/reject",
            new { internalReason = "Please re-upload a clearer PDF copy." });
        Assert.Equal(HttpStatusCode.OK, rejectResponse.StatusCode);

        // 5. Reviewer reopens case
        var reopenResponse = await reviewerClient.PostAsJsonAsync(
            $"/api/user-management/verifications/{verificationId}/reopen",
            new { internalReason = "Applicant contacted support with explanations." });
        Assert.Equal(HttpStatusCode.OK, reopenResponse.StatusCode);

        // 6. User re-submits
        var reSubmitResponse = await userClient.PostAsync("/api/user-management/verifications", null);
        Assert.Equal(HttpStatusCode.Accepted, reSubmitResponse.StatusCode);

        // 7. Reviewer approves case
        var approveResponse = await reviewerClient.PostAsync(
            $"/api/user-management/verifications/{verificationId}/approve", null);
        Assert.Equal(HttpStatusCode.OK, approveResponse.StatusCode);

        // 8. User checks verification status -> Approved
        var myStatusResponse = await userClient.GetAsync("/api/user-management/verifications/me");
        Assert.Equal(HttpStatusCode.OK, myStatusResponse.StatusCode);
        var myStatus = await myStatusResponse.Content.ReadFromJsonAsync<ApiResponse<ProfileVerificationStatusView>>(JsonOptions);
        Assert.Equal(VerificationStatus.Approved, myStatus!.Data!.Status);
    }

    [Fact]
    public async Task PhysicalDocumentStorageEndpoints_EndToEnd_Upload_Download_Ownership_Delete()
    {
        var suffix = Random.Shared.Next(100000, 999999);
        var ownerPhone = $"+967770{suffix}";
        var strangerPhone = $"+967780{suffix}";
        var password = "DocStrongPassword123";

        var (ownerUser, _) = await _factory.CreateUserAsync(ownerPhone, password, "Doc Owner", UserAccountType.Driver);
        var (strangerUser, _) = await _factory.CreateUserAsync(strangerPhone, password, "Doc Stranger", UserAccountType.Customer);

        var ownerClient = await _factory.CreateAuthenticatedClientAsync(ownerPhone, password);
        var strangerClient = await _factory.CreateAuthenticatedClientAsync(strangerPhone, password);

        // 1. Upload valid document via /api/user-management/documents/upload
        using var form = new MultipartFormDataContent();
        byte[] pngBytes = ValidPng(32);
        using var fileContent = new ByteArrayContent(pngBytes);
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        form.Add(fileContent, "File", "driver_license.png");
        form.Add(new StringContent("DriverLicenseFront"), "DocumentType");

        var uploadResponse = await ownerClient.PostAsync("/api/user-management/documents/upload", form);
        Assert.Equal(HttpStatusCode.Created, uploadResponse.StatusCode);

        var uploadResult = await uploadResponse.Content.ReadFromJsonAsync<ApiResponse<ProfileDocumentDto>>(JsonOptions);
        Assert.NotNull(uploadResult?.Data);
        var docId = uploadResult.Data.Id;
        Assert.Equal("driver_license.png", uploadResult.Data.FileName);
        Assert.Equal("image/png", uploadResult.Data.MimeType);
        Assert.Equal("Uploaded", uploadResult.Data.DocumentStatus);

        // 2. Owner downloads document
        var downloadResponse = await ownerClient.GetAsync($"/api/user-management/documents/{docId}");
        Assert.Equal(HttpStatusCode.OK, downloadResponse.StatusCode);
        Assert.Equal("image/png", downloadResponse.Content.Headers.ContentType?.MediaType);
        var downloadedBytes = await downloadResponse.Content.ReadAsByteArrayAsync();
        Assert.Equal(pngBytes, downloadedBytes);

        // 3. Stranger tries to download -> 403 Forbidden
        var strangerResponse = await strangerClient.GetAsync($"/api/user-management/documents/{docId}");
        Assert.Equal(HttpStatusCode.Forbidden, strangerResponse.StatusCode);

        // 4. List owner documents
        var listResponse = await ownerClient.GetAsync("/api/user-management/documents/me");
        Assert.Equal(HttpStatusCode.OK, listResponse.StatusCode);
        var listResult = await listResponse.Content.ReadFromJsonAsync<ApiResponse<IReadOnlyList<ProfileDocumentDto>>>(JsonOptions);
        Assert.NotNull(listResult?.Data);
        Assert.Contains(listResult.Data, d => d.Id == docId);

        // 5. Delete document
        var deleteResponse = await ownerClient.DeleteAsync($"/api/user-management/documents/{docId}");
        Assert.Equal(HttpStatusCode.NoContent, deleteResponse.StatusCode);

        // 6. Subsequent download returns 404
        var afterDeleteResponse = await ownerClient.GetAsync($"/api/user-management/documents/{docId}");
        Assert.Equal(HttpStatusCode.NotFound, afterDeleteResponse.StatusCode);
    }

    private static async Task<Guid> UploadDocumentAsync(HttpClient client, ProfileDocumentType docType, byte[] bytes)
    {
        var isPdf = docType == ProfileDocumentType.CommercialRegistryPdf;
        var extension = isPdf ? "pdf" : "png";
        var mime = isPdf ? "application/pdf" : "image/png";

        using var content = new MultipartFormDataContent();
        using var byteContent = new ByteArrayContent(bytes);
        byteContent.Headers.ContentType = new MediaTypeHeaderValue(mime);
        content.Add(byteContent, "file", $"doc.{extension}");

        var response = await client.PostAsync($"/api/user-management/profiles/me/documents/{docType}", content);
        response.EnsureSuccessStatusCode();

        var result = await response.Content.ReadFromJsonAsync<ApiResponse<ProfileDocumentUploadResponse>>(JsonOptions);
        return result!.Data!.Document.Id;
    }

    private static byte[] ValidPng(int length = 8) =>
        [137, 80, 78, 71, 13, 10, 26, 10, .. new byte[Math.Max(0, length - 8)]];

    private static byte[] ValidPdf(int length = 16)
    {
        var content = new byte[length];
        "%PDF-1.7"u8.CopyTo(content);
        "%%EOF"u8.CopyTo(content.AsSpan(Math.Max(8, length - 5)));
        return content;
    }
}
