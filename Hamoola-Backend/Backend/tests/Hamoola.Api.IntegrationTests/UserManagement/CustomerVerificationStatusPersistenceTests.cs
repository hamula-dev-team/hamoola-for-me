using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;
using CompleteRegistrationRequest = Hamoola.UserManagement.Application.CompleteRegistrationRequest;

namespace Hamoola.Api.IntegrationTests.UserManagement;

[Collection("DatabaseCollection")]
public sealed class CustomerVerificationStatusPersistenceTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private const string AccessTokenHeader = "X-Registration-Access-Token";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;

    public CustomerVerificationStatusPersistenceTests(PostgreSqlHamoolaWebApplicationFactory factory)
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

    private async Task<(HttpClient Client, Guid UserId, string Phone)> RegisterAndLoginAsync(
        string accountType,
        string fullName,
        string password = "StrongPassword#2026")
    {
        var client = _factory.CreateClient();
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";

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
        var verifyResp = await client.SendAsync(verifyReq);
        Assert.Equal(HttpStatusCode.OK, verifyResp.StatusCode);

        var completeReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startResult.RegistrationBindingId}/complete")
        {
            Content = JsonContent.Create(new CompleteRegistrationRequest(password))
        };
        completeReq.Headers.Add(AccessTokenHeader, startResult.RegistrationAccessToken);
        var completeResp = await client.SendAsync(completeReq);
        Assert.Equal(HttpStatusCode.OK, completeResp.StatusCode);
        var completeResult = (await completeResp.Content.ReadFromJsonAsync<CompleteRegistrationResponse>(JsonOptions))!;

        var authedClient = await LoginAsync(_factory, phone, password);
        return (authedClient, completeResult.IdentityUserId!.Value, phone);
    }

    private static async Task<HttpClient> LoginAsync(
        PostgreSqlHamoolaWebApplicationFactory factory,
        string phone,
        string password)
    {
        var client = factory.CreateClient();
        var loginResp = await client.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var loginResult = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!;

        var authedClient = factory.CreateClient();
        authedClient.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", loginResult.Data!.AccessToken);
        return authedClient;
    }

    private static async Task<int> FillIdentityAndUploadAllCustomerDocsAsync(HttpClient client, int startVersion)
    {
        var identityResp = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = startVersion,
            firstName = "أحمد",
            fatherName = "محمد",
            grandfatherName = "علي",
            familyName = "اليمني",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = "1020304050",
            issuingAuthority = "السجل المدني",
            issueDate = "2021-02-01",
            expiryDate = "2031-02-01",
            placeOfBirth = "صنعاء",
            dateOfBirth = "1993-04-10"
        });
        Assert.Equal(HttpStatusCode.OK, identityResp.StatusCode);

        var version = startVersion + 1;
        var pngBytes = CreateValidPngBytes(1024);

        foreach (var docType in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            using var form = new MultipartFormDataContent();
            using var file = new ByteArrayContent(pngBytes);
            file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(file, "file", $"{docType}.png");
            form.Add(new StringContent(docType), "documentType");
            form.Add(new StringContent(version.ToString()), "expectedEditVersion");

            var docRes = await client.PostAsync("/api/user-management/profiles/me/draft/documents", form);
            Assert.Equal(HttpStatusCode.Created, docRes.StatusCode);
            version++;
        }

        return version;
    }

    [Fact]
    public async Task CustomerVerificationStatus_ReadsPostgreSqlSingleSourceOfTruth_AcrossLifecycleAndHostRestart()
    {
        const string password = "StrongPassword#2026";
        var (client, userId, phone) = await RegisterAndLoginAsync("Customer", "أحمد محمد علي اليمني", password);

        // Ensure DI resolves PostgreSqlProfileVerificationStatusReader in live PostgreSQL setup
        using (var readerScope = _factory.Services.CreateScope())
        {
            var reader = readerScope.ServiceProvider.GetRequiredService<IProfileVerificationStatusReader>();
            Assert.IsType<PostgreSqlProfileVerificationStatusReader>(reader);
        }

        // Scenario 1: Brand new Customer -> Unverified (no draft, no request)
        var initialProfileResp = await client.GetAsync("/api/user-management/profiles/me");
        Assert.Equal(HttpStatusCode.OK, initialProfileResp.StatusCode);
        var initialProfile = (await initialProfileResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileView>>(JsonOptions))!.Data!;
        Assert.Null(initialProfile.Verification.VerificationId);
        Assert.Null(initialProfile.Verification.Status);
        Assert.Equal(0, initialProfile.Verification.SubmissionNumber);
        Assert.True(initialProfile.Verification.CanEdit);

        var initialVerifResp = await client.GetAsync("/api/user-management/verifications/me");
        Assert.Equal(HttpStatusCode.OK, initialVerifResp.StatusCode);
        var initialVerif = (await initialVerifResp.Content.ReadFromJsonAsync<ApiResponse<ProfileVerificationStatusView>>(JsonOptions))!.Data!;
        Assert.Null(initialVerif.VerificationId);
        Assert.Null(initialVerif.Status);
        Assert.Equal(0, initialVerif.SubmissionNumber);
        Assert.True(initialVerif.CanEdit);

        // Scenario 2: Customer creates unsubmitted draft
        var draftResp = await client.GetAsync("/api/user-management/profiles/me/draft");
        Assert.Equal(HttpStatusCode.OK, draftResp.StatusCode);
        var draft = (await draftResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;
        Assert.Equal("Draft", draft.DraftStatus);

        var unsubmittedProfile = (await (await client.GetAsync("/api/user-management/profiles/me"))
            .Content.ReadFromJsonAsync<ApiResponse<UserProfileView>>(JsonOptions))!.Data!;
        Assert.Null(unsubmittedProfile.Verification.VerificationId);
        Assert.Equal(VerificationStatus.Draft, unsubmittedProfile.Verification.Status);
        Assert.Equal(0, unsubmittedProfile.Verification.SubmissionNumber);
        Assert.True(unsubmittedProfile.Verification.CanEdit);

        var unsubmittedVerif = (await (await client.GetAsync("/api/user-management/verifications/me"))
            .Content.ReadFromJsonAsync<ApiResponse<ProfileVerificationStatusView>>(JsonOptions))!.Data!;
        Assert.Null(unsubmittedVerif.VerificationId);
        Assert.Equal(VerificationStatus.Draft, unsubmittedVerif.Status);
        Assert.Equal(0, unsubmittedVerif.SubmissionNumber);
        Assert.True(unsubmittedVerif.CanEdit);

        // Scenario 3: Customer completes draft and submits
        var editVersionAfterUploads = await FillIdentityAndUploadAllCustomerDocsAsync(client, draft.EditVersion);

        var submitResp = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = editVersionAfterUploads
        });
        Assert.Equal(HttpStatusCode.OK, submitResp.StatusCode);
        var submitResult = (await submitResp.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;
        Assert.NotEqual(Guid.Empty, submitResult.RequestId);

        // Scenario 7 (Duplicate prevention): Second submit does NOT create duplicate VerificationRequest
        var duplicateSubmitSameVersionResp = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = editVersionAfterUploads
        });
        Assert.Equal(HttpStatusCode.Conflict, duplicateSubmitSameVersionResp.StatusCode);

        var duplicateSubmitNextVersionResp = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = editVersionAfterUploads + 1
        });
        Assert.Equal(HttpStatusCode.Conflict, duplicateSubmitNextVersionResp.StatusCode);

        // Scenario 4 & 5: Read profiles/me, verifications/me, and verifications/{id} after submission
        var submittedProfile = (await (await client.GetAsync("/api/user-management/profiles/me"))
            .Content.ReadFromJsonAsync<ApiResponse<UserProfileView>>(JsonOptions))!.Data!;
        Assert.Equal(submitResult.RequestId, submittedProfile.Verification.VerificationId);
        Assert.Equal(VerificationStatus.Submitted, submittedProfile.Verification.Status);
        Assert.Equal(1, submittedProfile.Verification.SubmissionNumber);
        Assert.False(submittedProfile.Verification.CanEdit);
        Assert.NotNull(submittedProfile.Verification.SubmittedAtUtc);
        Assert.Null(submittedProfile.Verification.ReviewedAtUtc);

        var submittedVerif = (await (await client.GetAsync("/api/user-management/verifications/me"))
            .Content.ReadFromJsonAsync<ApiResponse<ProfileVerificationStatusView>>(JsonOptions))!.Data!;
        Assert.Equal(submitResult.RequestId, submittedVerif.VerificationId);
        Assert.Equal(VerificationStatus.Submitted, submittedVerif.Status);
        Assert.Equal(1, submittedVerif.SubmissionNumber);
        Assert.False(submittedVerif.CanEdit);
        Assert.NotNull(submittedVerif.SubmittedAtUtc);
        Assert.Null(submittedVerif.ReviewedAtUtc);

        var byIdVerif = (await (await client.GetAsync($"/api/user-management/verifications/{submitResult.RequestId}"))
            .Content.ReadFromJsonAsync<ApiResponse<ProfileVerificationStatusView>>(JsonOptions))!.Data!;
        Assert.Equal(submitResult.RequestId, byIdVerif.VerificationId);
        Assert.Equal(VerificationStatus.Submitted, byIdVerif.Status);

        // Scenario 6: Fresh Scope + In-Memory empty check + Brand new WebApplicationFactory (simulated restart)
        Guid profileId;
        using (var dbScope = _factory.Services.CreateScope())
        {
            var db = dbScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var pgProfile = await db.UserProfiles.AsNoTracking().SingleAsync(p => p.UserId == userId);
            profileId = pgProfile.Id;

            var pgDraft = await db.UserProfileDrafts.AsNoTracking().SingleAsync(d => d.UserProfileId == profileId);
            Assert.Equal("Submitted", pgDraft.DraftStatus);

            var pgRequests = await db.VerificationRequests.AsNoTracking().Where(r => r.UserProfileId == profileId).ToListAsync();
            var singleRequest = Assert.Single(pgRequests);
            Assert.Equal(submitResult.RequestId, singleRequest.Id);
            Assert.Equal("Submitted", singleRequest.RequestStatus);
            Assert.Equal(1, singleRequest.SubmissionNumber);

            var inMemoryVerificationStore = dbScope.ServiceProvider.GetRequiredService<IProfileVerificationStore>();
            Assert.Null(await inMemoryVerificationStore.FindByUserProfileIdAsync(profileId));
        }

        // Brand-new host factory + brand-new DB scope + fresh login simulates full backend & app restart
        await using var restartedFactory = new PostgreSqlHamoolaWebApplicationFactory();
        var freshClient = await LoginAsync(restartedFactory, phone, password);

        var restartedProfile = (await (await freshClient.GetAsync("/api/user-management/profiles/me"))
            .Content.ReadFromJsonAsync<ApiResponse<UserProfileView>>(JsonOptions))!.Data!;
        Assert.Equal(submitResult.RequestId, restartedProfile.Verification.VerificationId);
        Assert.Equal(VerificationStatus.Submitted, restartedProfile.Verification.Status);
        Assert.Equal(1, restartedProfile.Verification.SubmissionNumber);
        Assert.False(restartedProfile.Verification.CanEdit);

        var restartedVerif = (await (await freshClient.GetAsync("/api/user-management/verifications/me"))
            .Content.ReadFromJsonAsync<ApiResponse<ProfileVerificationStatusView>>(JsonOptions))!.Data!;
        Assert.Equal(submitResult.RequestId, restartedVerif.VerificationId);
        Assert.Equal(VerificationStatus.Submitted, restartedVerif.Status);
        Assert.Equal(1, restartedVerif.SubmissionNumber);
        Assert.False(restartedVerif.CanEdit);

        using (var restartedScope = restartedFactory.Services.CreateScope())
        {
            var restartedInMemoryStore = restartedScope.ServiceProvider.GetRequiredService<IProfileVerificationStore>();
            Assert.Null(await restartedInMemoryStore.FindByUserProfileIdAsync(profileId));
        }
    }

    [Fact]
    public async Task OtherAccountType_IndividualMerchantPersonalIdentitySubmission_AlsoPersistsReadableStatusInPostgreSql()
    {
        var (client, userId, _) = await RegisterAndLoginAsync("IndividualMerchant", "تاجر اختبار الصلاحيات");

        var draftResp = await client.GetAsync("/api/user-management/profiles/me/draft");
        Assert.Equal(HttpStatusCode.OK, draftResp.StatusCode);
        var draft = (await draftResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;

        var editVersion = await FillIdentityAndUploadAllCustomerDocsAsync(client, draft.EditVersion);

        var submitResp = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new
        {
            expectedEditVersion = editVersion
        });
        Assert.Equal(HttpStatusCode.OK, submitResp.StatusCode);
        var submitResult = (await submitResp.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;

        var profileView = (await (await client.GetAsync("/api/user-management/profiles/me"))
            .Content.ReadFromJsonAsync<ApiResponse<UserProfileView>>(JsonOptions))!.Data!;
        Assert.Equal(submitResult.RequestId, profileView.Verification.VerificationId);
        Assert.Equal(VerificationStatus.Submitted, profileView.Verification.Status);
        Assert.False(profileView.Verification.CanEdit);

        var statusView = (await (await client.GetAsync("/api/user-management/verifications/me"))
            .Content.ReadFromJsonAsync<ApiResponse<ProfileVerificationStatusView>>(JsonOptions))!.Data!;
        Assert.Equal(submitResult.RequestId, statusView.VerificationId);
        Assert.Equal(VerificationStatus.Submitted, statusView.Status);

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var profile = await db.UserProfiles.AsNoTracking().SingleAsync(p => p.UserId == userId);
        var requests = await db.VerificationRequests.AsNoTracking().Where(r => r.UserProfileId == profile.Id).ToListAsync();
        Assert.Single(requests);
    }
}

