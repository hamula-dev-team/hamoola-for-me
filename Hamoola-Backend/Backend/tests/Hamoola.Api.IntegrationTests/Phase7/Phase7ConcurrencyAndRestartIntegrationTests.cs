using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.Administration.Infrastructure.Workers;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Identity;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.Identity.Infrastructure;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Xunit;
using CompleteRegistrationRequest = Hamoola.UserManagement.Application.CompleteRegistrationRequest;

namespace Hamoola.Api.IntegrationTests.Phase7;

[Collection("DatabaseCollection")]
public sealed class Phase7ConcurrencyAndRestartIntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;
    private const string AccessTokenHeader = "X-Registration-Access-Token";
    private const string ReviewerPhone = "+967770000001";
    private const string ReviewerPassword = "ReviewerDevPass123!";
    private const string StorageRoot = @"C:\Users\shiha\Desktop\HamoolaStorage\identity-documents";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public Phase7ConcurrencyAndRestartIntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private sealed class FaultState
    {
        public int RemainingProfileFailures { get; set; }
    }

    private sealed class FaultInjectingUserProfileCreationService(
        PostgreSqlUserProfileCreationService inner,
        FaultState state) : IUserProfileCreationService
    {
        public int Calls { get; private set; }

        public Task<ProfileCreationResult> CreateUserProfileAsync(
            CreateUserProfileRequest request,
            CancellationToken cancellationToken)
        {
            Calls++;
            if (state.RemainingProfileFailures > 0)
            {
                state.RemainingProfileFailures--;
                return Task.FromResult(new ProfileCreationResult(
                    false, null, RegistrationFailure.ProfileCreationFailed, true));
            }

            return inner.CreateUserProfileAsync(request, cancellationToken);
        }
    }

    private static Dictionary<string, string?> CreateSharedRestartKeyConfig() => new()
    {
        ["IdentitySecurity:OtpHmacKey"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
        ["IdentitySecurity:OtpEncryptionKey"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
        ["IdentitySecurity:OtpKeyVersion"] = "phase7-restart-otp-v1",
        ["IdentitySecurity:ProvisioningHmacKey"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
        ["RegistrationSecurity:HmacKey"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
        ["RegistrationSecurity:EncryptionKey"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
        ["RegistrationSecurity:KeyVersion"] = "phase7-restart-reg-v1"
    };

    private static byte[] ValidPngBytes(int size = 1024)
    {
        var bytes = new byte[Math.Max(size, 8)];
        byte[] header = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
        Array.Copy(header, bytes, header.Length);
        return bytes;
    }

    private static byte[] ValidPdfBytes() =>
        System.Text.Encoding.UTF8.GetBytes("%PDF-1.7\n1 0 obj<</Type/Catalog>>endobj\ntrailer<<>>\n%%EOF\n");

    private static async Task<(HttpClient Client, Guid UserId, string Phone)> RegisterAndLoginAsync(
        PostgreSqlHamoolaWebApplicationFactory factory,
        string accountType,
        string fullName,
        string password = "Phase7Pass#2026")
    {
        var anon = factory.CreateClient();
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        var channel = accountType switch { "CompanyMerchant" => "WebPlatform", "TransportOffice" or "TransportCompany" => "PartnerWeb", _ => "Mobile" };
        using var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        startReq.Headers.Add("X-Hamoola-Client-Channel", channel);
        startReq.Content = JsonContent.Create(new StartRegistrationRequest(
            Guid.NewGuid(), accountType, fullName, phone, true, "local-test-v1"));
        var startResp = await anon.SendAsync(startReq);
        Assert.Equal(HttpStatusCode.OK, startResp.StatusCode);
        var started = (await startResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions))!;

        var otp = factory.LogSink.ExtractLatestDevOtp(phone)!;
        var verifyReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{started.RegistrationBindingId}/otp/verify")
        {
            Content = JsonContent.Create(new VerifyRegistrationOtpRequest(otp))
        };
        verifyReq.Headers.Add(AccessTokenHeader, started.RegistrationAccessToken);
        Assert.Equal(HttpStatusCode.OK, (await anon.SendAsync(verifyReq)).StatusCode);

        var completeReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{started.RegistrationBindingId}/complete")
        {
            Content = JsonContent.Create(new CompleteRegistrationRequest(password))
        };
        completeReq.Headers.Add(AccessTokenHeader, started.RegistrationAccessToken);
        var compResp = await anon.SendAsync(completeReq);
        Assert.Equal(HttpStatusCode.OK, compResp.StatusCode);
        var compData = (await compResp.Content.ReadFromJsonAsync<CompleteRegistrationResponse>(JsonOptions))!;

        var loginResp = await anon.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var tokens = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;

        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);
        return (client, compData.IdentityUserId!.Value, phone);
    }

    private static async Task<HttpClient> LoginAdminAsync(
        PostgreSqlHamoolaWebApplicationFactory factory,
        string phone,
        string password)
    {
        var anon = factory.CreateClient();
        var loginResp = await anon.PostAsJsonAsync("/api/identity/auth/admin/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var tokens = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;

        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);
        return client;
    }

    private static async Task<int> FillReadyIndividualDraftAsync(HttpClient userClient, string fullName)
    {
        var editResp = await userClient.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = 1,
            firstName = fullName,
            fatherName = "Ali",
            grandfatherName = "Saleh",
            familyName = "Concurrency",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = "1020304050",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1992-07-10"
        });
        Assert.Equal(HttpStatusCode.OK, editResp.StatusCode);
        var version = (await editResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!.EditVersion;

        foreach (var docType in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            using var form = new MultipartFormDataContent();
            using var file = new ByteArrayContent(ValidPngBytes());
            file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(file, "file", $"{docType}.png");
            form.Add(new StringContent(docType), "documentType");
            form.Add(new StringContent(version.ToString()), "expectedEditVersion");
            var upRes = await userClient.PostAsync("/api/user-management/profiles/me/draft/documents", form);
            Assert.Equal(HttpStatusCode.Created, upRes.StatusCode);
            version++;
        }

        return version;
    }

    [Fact]
    public async Task Section5_1_OtpFailures_Cooldown_Lockout_And_ParallelIdempotentStart()
    {
        var anon = _factory.CreateClient();
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        var idempotencyKey = Guid.NewGuid();
        var startReq = new StartRegistrationRequest(idempotencyKey, "Driver", "OTP Failure User", phone, true, "local-test-v1");

        // 1. Concurrent identical StartRegistration requests -> idempotent single binding
        var parallelStarts = await Task.WhenAll(Enumerable.Range(0, 5).Select(_ =>
        {
            var c = _factory.CreateClient();
            c.DefaultRequestHeaders.Add("X-Hamoola-Client-Channel", "Mobile");
            return c.PostAsJsonAsync("/api/user-management/registrations", startReq);
        }));
        Assert.All(parallelStarts, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));

        var responses = await Task.WhenAll(parallelStarts.Select(r => r.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions)));
        Assert.Single(responses.Select(x => x!.RegistrationBindingId).Distinct());
        var started = responses[0]!;

        // 2. Completing registration before OTP verification -> 409 RegistrationNotReady
        var earlyComplete = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{started.RegistrationBindingId}/complete")
        {
            Content = JsonContent.Create(new CompleteRegistrationRequest("StrongPass#2026"))
        };
        earlyComplete.Headers.Add(AccessTokenHeader, started.RegistrationAccessToken);
        Assert.Equal(HttpStatusCode.Conflict, (await anon.SendAsync(earlyComplete)).StatusCode);

        // 3. Immediate resend within 60s cooldown -> 429 TooManyRequests
        var earlyResend = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{started.RegistrationBindingId}/otp/resend");
        earlyResend.Headers.Add(AccessTokenHeader, started.RegistrationAccessToken);
        Assert.Equal(HttpStatusCode.TooManyRequests, (await anon.SendAsync(earlyResend)).StatusCode);

        // 4. Repeated wrong OTPs trigger lockout (429 TooManyRequests) even if real OTP submitted afterward
        for (int attempt = 1; attempt <= 5; attempt++)
        {
            var badVerify = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{started.RegistrationBindingId}/otp/verify")
            {
                Content = JsonContent.Create(new VerifyRegistrationOtpRequest("000000"))
            };
            badVerify.Headers.Add(AccessTokenHeader, started.RegistrationAccessToken);
            var res = await anon.SendAsync(badVerify);
            if (attempt < 5)
                Assert.Equal(HttpStatusCode.UnprocessableEntity, res.StatusCode);
            else
                Assert.True(res.StatusCode is HttpStatusCode.TooManyRequests or HttpStatusCode.UnprocessableEntity);
        }

        var realOtp = _factory.LogSink.ExtractLatestDevOtp(phone)!;
        var postLockVerify = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{started.RegistrationBindingId}/otp/verify")
        {
            Content = JsonContent.Create(new VerifyRegistrationOtpRequest(realOtp))
        };
        postLockVerify.Headers.Add(AccessTokenHeader, started.RegistrationAccessToken);
        Assert.Equal(HttpStatusCode.TooManyRequests, (await anon.SendAsync(postLockVerify)).StatusCode);

        using var scope = _factory.Services.CreateScope();
        var identityDb = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        Assert.Equal(1, await identityDb.OtpChallenges.CountAsync(c => c.RegistrationBindingId == started.RegistrationBindingId));
        Assert.Equal(1, await userDb.RegistrationProcesses.CountAsync(p => p.RegistrationBindingId == started.RegistrationBindingId));
    }

    [Theory]
    [InlineData("Customer")]
    [InlineData("IndividualMerchant")]
    [InlineData("Driver")]
    [InlineData("TransportOffice")]
    [InlineData("TransportCompany")]
    public async Task Section5_2_ProfileCreationFailure_RecoversViaRetry_AcrossAll5AccountTypes(string accountType)
    {
        var faultState = new FaultState { RemainingProfileFailures = 1 };
        await using var faultFactory = new PostgreSqlHamoolaWebApplicationFactory(
            CreateSharedRestartKeyConfig(),
            services =>
            {
                services.RemoveAll<IUserProfileCreationService>();
                services.AddSingleton<IUserProfileCreationService>(sp =>
                    new FaultInjectingUserProfileCreationService(
                        sp.GetRequiredService<PostgreSqlUserProfileCreationService>(),
                        faultState));
            });

        var anon = faultFactory.CreateClient();
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        var fullName = $"Phase7 Retry {accountType}";
        var channel = accountType switch { "CompanyMerchant" => "WebPlatform", "TransportOffice" or "TransportCompany" => "PartnerWeb", _ => "Mobile" };
        using var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        startReq.Headers.Add("X-Hamoola-Client-Channel", channel);
        startReq.Content = JsonContent.Create(new StartRegistrationRequest(
            Guid.NewGuid(), accountType, fullName, phone, true, "local-test-v1"));
        var startResp = await anon.SendAsync(startReq);
        var started = (await startResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions))!;

        var otp = faultFactory.LogSink.ExtractLatestDevOtp(phone)!;
        var verifyReq = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{started.RegistrationBindingId}/otp/verify")
        {
            Content = JsonContent.Create(new VerifyRegistrationOtpRequest(otp))
        };
        verifyReq.Headers.Add(AccessTokenHeader, started.RegistrationAccessToken);
        Assert.Equal(HttpStatusCode.OK, (await anon.SendAsync(verifyReq)).StatusCode);

        // 1. First Complete fails profile creation -> 202 RetryPending, Identity exists, ZERO profile yet
        var completeReq1 = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{started.RegistrationBindingId}/complete")
        {
            Content = JsonContent.Create(new CompleteRegistrationRequest("StrongPass#2026"))
        };
        completeReq1.Headers.Add(AccessTokenHeader, started.RegistrationAccessToken);
        var comp1 = await anon.SendAsync(completeReq1);
        Assert.Equal(HttpStatusCode.Accepted, comp1.StatusCode);
        var compData1 = (await comp1.Content.ReadFromJsonAsync<CompleteRegistrationResponse>(JsonOptions))!;
        Assert.Equal(RegistrationProcessStatus.RetryPending, compData1.Status);
        Assert.NotNull(compData1.IdentityUserId);
        var userId = compData1.IdentityUserId!.Value;

        // 2. Immediate replay while RetryPending -> stays idempotent 202 with same IdentityUserId
        var completeReq2 = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{started.RegistrationBindingId}/complete")
        {
            Content = JsonContent.Create(new CompleteRegistrationRequest("StrongPass#2026"))
        };
        completeReq2.Headers.Add(AccessTokenHeader, started.RegistrationAccessToken);
        var comp2 = await anon.SendAsync(completeReq2);
        Assert.Equal(HttpStatusCode.Accepted, comp2.StatusCode);
        Assert.Equal(userId, (await comp2.Content.ReadFromJsonAsync<CompleteRegistrationResponse>(JsonOptions))!.IdentityUserId);

        // 3. Make due in PostgreSQL and trigger background retry service
        using (var scope = faultFactory.Services.CreateScope())
        {
            var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var proc = await userDb.RegistrationProcesses.FirstAsync(p => p.RegistrationBindingId == started.RegistrationBindingId);
            proc.NextRetryAtUtc = DateTimeOffset.UtcNow.AddSeconds(-5);
            await userDb.SaveChangesAsync();

            var completeService = scope.ServiceProvider.GetRequiredService<CompleteRegistrationService>();
            await completeService.RetryDueProfilesAsync(CancellationToken.None);
        }

        // 4. Subsequent Complete returns 200 Completed & PostgreSQL has 1 UserProfile + 1 specialized subtype
        var completeReq3 = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{started.RegistrationBindingId}/complete")
        {
            Content = JsonContent.Create(new CompleteRegistrationRequest("StrongPass#2026"))
        };
        completeReq3.Headers.Add(AccessTokenHeader, started.RegistrationAccessToken);
        var comp3 = await anon.SendAsync(completeReq3);
        Assert.Equal(HttpStatusCode.OK, comp3.StatusCode);
        var compData3 = (await comp3.Content.ReadFromJsonAsync<CompleteRegistrationResponse>(JsonOptions))!;
        Assert.Equal(RegistrationProcessStatus.Completed, compData3.Status);
        Assert.Equal(userId, compData3.IdentityUserId);

        using (var verifyScope = faultFactory.Services.CreateScope())
        {
            var userDb = verifyScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var profiles = await userDb.UserProfiles.AsNoTracking().Where(p => p.UserId == userId).ToListAsync();
            var profile = Assert.Single(profiles);
            Assert.Equal(accountType, profile.AccountType.ToString());

            var subtypeCount = accountType switch
            {
                "Customer" => await userDb.IndividualProfiles.CountAsync(x => x.UserProfileId == profile.Id),
                "IndividualMerchant" => await userDb.IndividualMerchantProfiles.CountAsync(x => x.UserProfileId == profile.Id),
                "Driver" => await userDb.DriverProfiles.CountAsync(x => x.UserProfileId == profile.Id),
                "TransportOffice" => await userDb.TransportOfficeProfiles.CountAsync(x => x.UserProfileId == profile.Id),
                "TransportCompany" => await userDb.TransportCompanyProfiles.CountAsync(x => x.UserProfileId == profile.Id),
                _ => 0
            };
            Assert.Equal(1, subtypeCount);
        }
    }

    [Fact]
    public async Task Section5_2_ParallelCompleteRequests_CreateSingleIdentityAndSingleProfile()
    {
        var anon = _factory.CreateClient();
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        using var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        startReq.Headers.Add("X-Hamoola-Client-Channel", "PartnerWeb");
        startReq.Content = JsonContent.Create(new StartRegistrationRequest(
            Guid.NewGuid(), "TransportCompany", "Parallel Complete Co.", phone, true, "local-test-v1"));
        var startResp = await anon.SendAsync(startReq);
        var started = (await startResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions))!;

        var otp = _factory.LogSink.ExtractLatestDevOtp(phone)!;
        var verifyReq = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{started.RegistrationBindingId}/otp/verify")
        {
            Content = JsonContent.Create(new VerifyRegistrationOtpRequest(otp))
        };
        verifyReq.Headers.Add(AccessTokenHeader, started.RegistrationAccessToken);
        Assert.Equal(HttpStatusCode.OK, (await anon.SendAsync(verifyReq)).StatusCode);

        var responses = await Task.WhenAll(Enumerable.Range(0, 5).Select(_ =>
        {
            var req = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{started.RegistrationBindingId}/complete")
            {
                Content = JsonContent.Create(new CompleteRegistrationRequest("StrongPass#2026"))
            };
            req.Headers.Add(AccessTokenHeader, started.RegistrationAccessToken);
            return _factory.CreateClient().SendAsync(req);
        }));

        Assert.All(responses, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
        var payloadIds = (await Task.WhenAll(responses.Select(r => r.Content.ReadFromJsonAsync<CompleteRegistrationResponse>(JsonOptions))))
            .Select(x => x!.IdentityUserId!.Value)
            .Distinct()
            .ToList();
        var userId = Assert.Single(payloadIds);

        using var scope = _factory.Services.CreateScope();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var profile = Assert.Single(await userDb.UserProfiles.AsNoTracking().Where(p => p.UserId == userId).ToListAsync());
        Assert.Equal(1, await userDb.TransportCompanyProfiles.CountAsync(t => t.UserProfileId == profile.Id));
    }

    [Fact]
    public async Task Section7_And_Section8_ConcurrentDraftUpdatesAndSubmits_PreventLostUpdatesAndDuplicates()
    {
        var (client, userId, _) = await RegisterAndLoginAsync(_factory, "Driver", "Concurrent Draft Driver");

        // 1. Two parallel PUT /identity updates with ExpectedEditVersion = 1 -> strictly 1 OK, 1 409 Conflict
        var r1 = client.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = 1,
            firstName = "Driver",
            fatherName = "Race",
            grandfatherName = "Ali",
            familyName = "Alpha",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = "9001112221",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1991-01-01"
        });
        var r2 = client.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = 1,
            firstName = "Driver",
            fatherName = "Race",
            grandfatherName = "Ali",
            familyName = "Beta",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = "9001112222",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1991-01-02"
        });
        var identityRace = await Task.WhenAll(r1, r2);
        Assert.Equal(1, identityRace.Count(x => x.StatusCode == HttpStatusCode.OK));
        Assert.Equal(1, identityRace.Count(x => x.StatusCode == HttpStatusCode.Conflict));

        // 2. Parallel PUT /specialized vs POST /documents at version = 2 -> strictly 1 succeeds, 1 gets 409 Conflict!
        using var form = new MultipartFormDataContent();
        using var file = new ByteArrayContent(ValidPngBytes());
        file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        form.Add(file, "file", "id.png");
        form.Add(new StringContent("IdentityFront"), "documentType");
        form.Add(new StringContent("2"), "expectedEditVersion");

        var specTask = client.PutAsJsonAsync("/api/user-management/profiles/me/draft/specialized", new
        {
            expectedEditVersion = 2,
            specializedData = new Dictionary<string, object?> { ["licenseNumber"] = "DL-7788" }
        });
        var docTask = client.PostAsync("/api/user-management/profiles/me/draft/documents", form);
        var mixedRace = await Task.WhenAll(specTask, docTask);
        Assert.Equal(1, mixedRace.Count(x => x.StatusCode is HttpStatusCode.OK or HttpStatusCode.Created));
        Assert.Equal(1, mixedRace.Count(x => x.StatusCode == HttpStatusCode.Conflict));

        // Ensure draft has required docs & data for clean submit
        var currentDraft = (await (await client.GetAsync("/api/user-management/profiles/me/draft"))
            .Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;
        var version = currentDraft.EditVersion;

        if (currentDraft.SpecializedData is null)
        {
            var specFix = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/specialized", new
            {
                expectedEditVersion = version,
                specializedData = new Dictionary<string, object?> { ["licenseNumber"] = "DL-7788" }
            });
            Assert.Equal(HttpStatusCode.OK, specFix.StatusCode);
            version++;
        }

        foreach (var reqDoc in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            if (currentDraft.Documents.Any(d => d.DocumentType == reqDoc)) continue;
            using var df = new MultipartFormDataContent();
            using var dc = new ByteArrayContent(ValidPngBytes());
            dc.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            df.Add(dc, "file", $"{reqDoc}.png");
            df.Add(new StringContent(reqDoc), "documentType");
            df.Add(new StringContent(version.ToString()), "expectedEditVersion");
            Assert.Equal(HttpStatusCode.Created, (await client.PostAsync("/api/user-management/profiles/me/draft/documents", df)).StatusCode);
            version++;
        }

        // 3. Fire 4 parallel POST /submit calls at same expectedEditVersion -> strictly 1 OK, 3 Conflict!
        var submitTasks = Enumerable.Range(0, 4).Select(_ =>
            client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = version }));
        var submitResults = await Task.WhenAll(submitTasks);
        Assert.Equal(1, submitResults.Count(x => x.StatusCode == HttpStatusCode.OK));
        Assert.Equal(3, submitResults.Count(x => x.StatusCode == HttpStatusCode.Conflict));

        // 4. Verify PostgreSQL: 1 Snapshot, 1 VerificationRequest, 1 VerificationCase, unchanged AccountType = Driver
        using var scope = _factory.Services.CreateScope();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var profile = await userDb.UserProfiles.AsNoTracking().FirstAsync(p => p.UserId == userId);

        Assert.Equal(UserAccountType.Driver, profile.AccountType);
        Assert.Equal(1, await userDb.VerificationSnapshots.CountAsync(s => s.UserProfileId == profile.Id));
        Assert.Equal(1, await userDb.VerificationRequests.CountAsync(r => r.UserProfileId == profile.Id));
        Assert.Equal(1, await adminDb.VerificationCases.CountAsync(c => c.UserProfileId == profile.Id));
    }

    [Fact]
    public async Task Section9_ClaimAndDecisionConcurrency_AndExpiredClaim_OverHttp()
    {
        var reviewer2Id = Guid.NewGuid();
        var reviewer2Phone = $"+967770{Random.Shared.Next(100000, 999999)}";
        const string reviewer2Password = "ReviewerTwoPass#2026";
        var config = CreateSharedRestartKeyConfig();
        config[$"IdentityAuthorization:RoleAssignments:{reviewer2Id:D}:0"] = IdentityRoleNames.VerificationReviewer;

        await using var multiReviewerFactory = new PostgreSqlHamoolaWebApplicationFactory(config);
        using (var seedScope = multiReviewerFactory.Services.CreateScope())
        {
            var um = seedScope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            var res = await um.CreateAsync(new ApplicationUser
            {
                Id = reviewer2Id,
                UserName = reviewer2Phone,
                PhoneNumber = reviewer2Phone,
                PhoneNumberConfirmed = true
            }, reviewer2Password);
            Assert.True(res.Succeeded);
        }

        var (userClient, userId, _) = await RegisterAndLoginAsync(multiReviewerFactory, "Customer", "Concurrent Claim Subject");
        var submitVersion = await FillReadyIndividualDraftAsync(userClient, "Concurrent Claim Subject");
        var submitResp = await userClient.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = submitVersion });
        var submitData = (await submitResp.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;

        Guid caseId;
        Guid profileId;
        using (var scope = multiReviewerFactory.Services.CreateScope())
        {
            var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var vCase = await adminDb.VerificationCases.AsNoTracking().FirstAsync(c => c.VerificationRequestId == submitData.RequestId);
            caseId = vCase.Id;
            profileId = (await userDb.UserProfiles.AsNoTracking().FirstAsync(p => p.UserId == userId)).Id;
        }

        var reviewer1Client = await LoginAdminAsync(multiReviewerFactory, ReviewerPhone, ReviewerPassword);
        var reviewer2Client = await LoginAdminAsync(multiReviewerFactory, reviewer2Phone, reviewer2Password);

        // 1. Two different reviewers race to claim the same case -> strictly 1 OK, 1 409 Conflict!
        var claimRace = await Task.WhenAll(
            reviewer1Client.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null),
            reviewer2Client.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null));
        Assert.Equal(1, claimRace.Count(x => x.StatusCode == HttpStatusCode.OK));
        Assert.Equal(1, claimRace.Count(x => x.StatusCode == HttpStatusCode.Conflict));

        var winnerClient = claimRace[0].StatusCode == HttpStatusCode.OK ? reviewer1Client : reviewer2Client;
        var winnerClaimId = (await claimRace.First(x => x.StatusCode == HttpStatusCode.OK)
            .Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!.ClaimId;

        // 2. Claim expiry during decision -> 409 Conflict, claim marked Expired, zero decisions created
        using (var expireScope = multiReviewerFactory.Services.CreateScope())
        {
            var adminDb = expireScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var claimRow = await adminDb.VerificationClaims.FirstAsync(c => c.Id == winnerClaimId);
            claimRow.ExpiresAtUtc = DateTimeOffset.UtcNow.AddMinutes(-5);
            await adminDb.SaveChangesAsync();
        }

        var expiredDecisionReq = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{caseId}/decisions/approve")
        {
            Content = JsonContent.Create(new ApproveVerificationCaseRequest("Should fail on expired claim"))
        };
        expiredDecisionReq.Headers.Add("X-Claim-Id", winnerClaimId.ToString());
        Assert.Equal(HttpStatusCode.Conflict, (await winnerClient.SendAsync(expiredDecisionReq)).StatusCode);

        // Re-claim freshly after expiry by Reviewer 1
        var freshClaimResp = await reviewer1Client.PostAsync($"/api/administration/verification-cases/{caseId}/claim", null);
        Assert.Equal(HttpStatusCode.OK, freshClaimResp.StatusCode);
        var freshClaimId = (await freshClaimResp.Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!.ClaimId;

        // 3. Decision Concurrency: Fire simultaneous Approve + Approve + Reject -> strictly 1 wins (200), others 409!
        var d1 = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{caseId}/decisions/approve")
        {
            Content = JsonContent.Create(new ApproveVerificationCaseRequest("Concurrent approve 1"))
        };
        d1.Headers.Add("X-Claim-Id", freshClaimId.ToString());

        var d2 = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{caseId}/decisions/approve")
        {
            Content = JsonContent.Create(new ApproveVerificationCaseRequest("Concurrent approve 2"))
        };
        d2.Headers.Add("X-Claim-Id", freshClaimId.ToString());

        var d3 = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{caseId}/decisions/reject")
        {
            Content = JsonContent.Create(new RejectVerificationCaseRequest("Concurrent reject",
                [new RejectionReasonInputDto(RejectionTargetType.Field, "fullName", "BAD", "Conflict", false)]))
        };
        d3.Headers.Add("X-Claim-Id", freshClaimId.ToString());

        var decisionRace = await Task.WhenAll(
            reviewer1Client.SendAsync(d1),
            reviewer1Client.SendAsync(d2),
            reviewer1Client.SendAsync(d3));

        Assert.Equal(1, decisionRace.Count(r => r.StatusCode == HttpStatusCode.OK));
        Assert.Equal(2, decisionRace.Count(r => r.StatusCode == HttpStatusCode.Conflict));

        using var verifyScope = multiReviewerFactory.Services.CreateScope();
        var verifyAdmin = verifyScope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var verifyUser = verifyScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        Assert.Equal(1, await verifyAdmin.VerificationDecisions.CountAsync(d => d.CaseId == caseId));
        var finalProfile = await verifyUser.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profileId);
        Assert.Equal("Verified", finalProfile.VerificationStatus);
        Assert.Equal(1, finalProfile.VerifiedVersion);
    }

    [Fact]
    public async Task Section11_ApiHostRestart_MidRegistration_Draft_Files_Claim_And_RetryWorker_Survive()
    {
        var sharedKeys = new Dictionary<string, string?>(CreateSharedRestartKeyConfig())
        {
            ["Storage:RootPath"] = Path.Combine(Path.GetTempPath(), "HamoolaRestartTest_" + Guid.NewGuid().ToString("N"))
        };

        StartRegistrationResponse userAStart;
        string userAOtp;
        string userAPhone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        StartRegistrationResponse userBStart;
        string userBPhone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        string userCAccessToken;
        string userCRefreshToken;
        Guid userCDocId;
        Guid userCSnapshotId;
        Guid caseCId;
        Guid claimCId;
        Guid userDProfileId;
        Guid decisionDId;

        // === HOST 1: Create mid-flight states across Identity, UserManagement, Storage, and Administration ===
        {
            await using var host1 = new PostgreSqlHamoolaWebApplicationFactory(sharedKeys);
            var anon1 = host1.CreateClient();

            // User A: Started registration ONLY (PendingVerification) -> Host restarts before OTP verification
            using var startAReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
            startAReq.Headers.Add("X-Hamoola-Client-Channel", "Mobile");
            startAReq.Content = JsonContent.Create(new StartRegistrationRequest(
                Guid.NewGuid(), "Driver", "Restart User A", userAPhone, true, "local-test-v1"));
            var startAResp = await anon1.SendAsync(startAReq);
            Assert.Equal(HttpStatusCode.OK, startAResp.StatusCode);
            userAStart = (await startAResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions))!;
            userAOtp = host1.LogSink.ExtractLatestDevOtp(userAPhone)!;

            // User B: Verified OTP (Verified) -> Host restarts before /complete
            using var startBReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
            startBReq.Headers.Add("X-Hamoola-Client-Channel", "Mobile");
            startBReq.Content = JsonContent.Create(new StartRegistrationRequest(
                Guid.NewGuid(), "IndividualMerchant", "Restart User B", userBPhone, true, "local-test-v1"));
            var startBResp = await anon1.SendAsync(startBReq);
            userBStart = (await startBResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions))!;
            var userBOtp = host1.LogSink.ExtractLatestDevOtp(userBPhone)!;
            var verifyB = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{userBStart.RegistrationBindingId}/otp/verify")
            {
                Content = JsonContent.Create(new VerifyRegistrationOtpRequest(userBOtp))
            };
            verifyB.Headers.Add(AccessTokenHeader, userBStart.RegistrationAccessToken);
            Assert.Equal(HttpStatusCode.OK, (await anon1.SendAsync(verifyB)).StatusCode);

            // User C: Full submission + Active Claim + Physical document + Session/Refresh tokens
            var (userCClient, userCId, userCPhone) = await RegisterAndLoginAsync(host1, "Customer", "Restart User C");
            var loginC = await anon1.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(userCPhone, "Phase7Pass#2026"));
            var tokensC = (await loginC.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;
            userCAccessToken = tokensC.AccessToken;
            userCRefreshToken = tokensC.RefreshToken;

            var authedC = host1.CreateClient();
            authedC.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", userCAccessToken);
            var submitVerC = await FillReadyIndividualDraftAsync(authedC, "Restart User C");
            var draftViewC = (await (await authedC.GetAsync("/api/user-management/profiles/me/draft"))
                .Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;
            userCDocId = draftViewC.Documents[0].DocumentId;

            var submitC = (await (await authedC.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = submitVerC }))
                .Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;
            userCSnapshotId = submitC.SnapshotId;

            var reviewer1 = await LoginAdminAsync(host1, ReviewerPhone, ReviewerPassword);
            using (var scope = host1.Services.CreateScope())
            {
                var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
                caseCId = (await adminDb.VerificationCases.AsNoTracking().FirstAsync(c => c.VerificationRequestId == submitC.RequestId)).Id;
            }
            var claimCResp = await reviewer1.PostAsync($"/api/administration/verification-cases/{caseCId}/claim", null);
            claimCId = (await claimCResp.Content.ReadFromJsonAsync<ApiResponse<ClaimCaseResponseDto>>(JsonOptions))!.Data!.ClaimId;

            // User D: Persisted PromotionFailed decision awaiting RetryWorker on next Host startup!
            var (userDClient, userDId, _) = await RegisterAndLoginAsync(host1, "Customer", "Restart Retry User D");
            var submitVerD = await FillReadyIndividualDraftAsync(userDClient, "Restart Retry User D");
            var submitD = (await (await userDClient.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = submitVerD }))
                .Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;

            using (var scope = host1.Services.CreateScope())
            {
                var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
                var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
                userDProfileId = (await userDb.UserProfiles.AsNoTracking().FirstAsync(p => p.UserId == userDId)).Id;
                var caseD = await adminDb.VerificationCases.FirstAsync(c => c.VerificationRequestId == submitD.RequestId);
                var claimD = new VerificationClaim
                {
                    Id = Guid.NewGuid(),
                    CaseId = caseD.Id,
                    ReviewerId = Guid.Parse("11111111-1111-1111-1111-111111111111"),
                    ReviewerName = "DevReviewer",
                    ClaimedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-2),
                    ExpiresAtUtc = DateTimeOffset.UtcNow.AddMinutes(28),
                    Status = VerificationClaimStatus.Active
                };
                caseD.Status = VerificationCaseStatus.Claimed;
                caseD.ActiveClaimId = claimD.Id;
                caseD.ConcurrencyVersion++;
                adminDb.VerificationClaims.Add(claimD);
                var decD = new VerificationDecision
                {
                    Id = Guid.NewGuid(),
                    CaseId = caseD.Id,
                    ReviewerId = claimD.ReviewerId,
                    ReviewerName = "DevReviewer",
                    DecisionType = VerificationDecisionType.IdentityApproved,
                    ProcessingStatus = VerificationProcessingStatus.PromotionFailed,
                    RetryCount = 1,
                    LastFailureError = "Pre-restart simulated failure",
                    NextRetryAtUtc = DateTimeOffset.UtcNow.AddSeconds(-5),
                    DecidedAtUtc = DateTimeOffset.UtcNow.AddMinutes(-1)
                };
                adminDb.VerificationDecisions.Add(decD);
                await adminDb.SaveChangesAsync();
                decisionDId = decD.Id;
            }
        }

        // === HOST 2: Completely fresh DI container & Host booting against PostgreSQL + Storage ===
        {
            await using var host2 = new PostgreSqlHamoolaWebApplicationFactory(sharedKeys);
            var anon2 = host2.CreateClient();

            // 1. User A verifies pre-restart OTP & completes registration on Host 2!
            var verifyA2 = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{userAStart.RegistrationBindingId}/otp/verify")
            {
                Content = JsonContent.Create(new VerifyRegistrationOtpRequest(userAOtp))
            };
            verifyA2.Headers.Add(AccessTokenHeader, userAStart.RegistrationAccessToken);
            Assert.Equal(HttpStatusCode.OK, (await anon2.SendAsync(verifyA2)).StatusCode);

            var completeA2 = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{userAStart.RegistrationBindingId}/complete")
            {
                Content = JsonContent.Create(new CompleteRegistrationRequest("RestartPass#2026"))
            };
            completeA2.Headers.Add(AccessTokenHeader, userAStart.RegistrationAccessToken);
            Assert.Equal(HttpStatusCode.OK, (await anon2.SendAsync(completeA2)).StatusCode);

            // 2. User B completes registration using pre-restart Verified proof on Host 2!
            var completeB2 = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{userBStart.RegistrationBindingId}/complete")
            {
                Content = JsonContent.Create(new CompleteRegistrationRequest("RestartPass#2026"))
            };
            completeB2.Headers.Add(AccessTokenHeader, userBStart.RegistrationAccessToken);
            Assert.Equal(HttpStatusCode.OK, (await anon2.SendAsync(completeB2)).StatusCode);

            // 3. User C's pre-restart JWT, Refresh, Physical file & Snapshot streaming, and Case C Claim survive on Host 2!
            var authedC2 = host2.CreateClient();
            authedC2.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", userCAccessToken);
            Assert.Equal(HttpStatusCode.OK, (await authedC2.GetAsync("/api/identity/auth/me")).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await authedC2.GetAsync($"/api/user-management/profiles/me/draft/documents/{userCDocId}/stream")).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await authedC2.GetAsync($"/api/user-management/snapshots/{userCSnapshotId}/documents/{userCDocId}/stream")).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await anon2.PostAsJsonAsync("/api/identity/auth/refresh", new RefreshTokenRequest(userCRefreshToken))).StatusCode);

            var reviewer2 = await LoginAdminAsync(host2, ReviewerPhone, ReviewerPassword);
            Assert.Equal(HttpStatusCode.OK, (await reviewer2.GetAsync($"/api/user-management/snapshots/{userCSnapshotId}/documents/{userCDocId}/stream")).StatusCode);
            var approveC = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{caseCId}/decisions/approve")
            {
                Content = JsonContent.Create(new ApproveVerificationCaseRequest("Approved cleanly after API Host restart"))
            };
            approveC.Headers.Add("X-Claim-Id", claimCId.ToString());
            Assert.Equal(HttpStatusCode.OK, (await reviewer2.SendAsync(approveC)).StatusCode);

            // 4. VerificationRetryWorker on Host 2 picks up pending PromotionFailed Decision D from PostgreSQL!
            using var scope2 = host2.Services.CreateScope();
            var retryWorker = new VerificationRetryWorker(
                host2.Services,
                Microsoft.Extensions.Logging.Abstractions.NullLogger<VerificationRetryWorker>.Instance);
            await retryWorker.ProcessPendingRetriesAsync();

            var adminDb2 = scope2.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var userDb2 = scope2.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var decD2 = await adminDb2.VerificationDecisions.AsNoTracking().FirstAsync(d => d.Id == decisionDId);
            var profileD2 = await userDb2.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == userDProfileId);
            Assert.Equal(VerificationProcessingStatus.Completed, decD2.ProcessingStatus);
            Assert.Equal("Verified", profileD2.VerificationStatus);
            Assert.Equal(1, profileD2.VerifiedVersion);
        }
    }
}
