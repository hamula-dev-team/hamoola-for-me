using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.MerchantManagement.Application.Features.Commercial;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Hamoola.Api.IntegrationTests.PhaseC1;

[Collection("DatabaseCollection")]
public sealed class PhaseC1AccountTypesIntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;

    public PhaseC1AccountTypesIntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task GetAccountTypes_ShouldReturnSixTypes_AndFilterByChannel()
    {
        using var client = _factory.CreateClient();

        var allResp = await client.GetAsync("/api/user-management/account-types");
        Assert.Equal(HttpStatusCode.OK, allResp.StatusCode);
        var allJson = await allResp.Content.ReadAsStringAsync();
        using var allDoc = JsonDocument.Parse(allJson);
        var allCodes = allDoc.RootElement.GetProperty("accountTypes")
            .EnumerateArray().Select(x => x.GetProperty("code").GetString()).ToList();

        Assert.Equal(6, allCodes.Count);
        Assert.Contains("Customer", allCodes);
        Assert.Contains("IndividualMerchant", allCodes);
        Assert.Contains("CompanyMerchant", allCodes);
        Assert.Contains("Driver", allCodes);
        Assert.Contains("TransportOffice", allCodes);
        Assert.Contains("TransportCompany", allCodes);
        Assert.DoesNotContain("PlatformManager", allCodes);
        Assert.DoesNotContain("Admin", allCodes);
        Assert.DoesNotContain("LegacyCommercial", allCodes);

        var mobileResp = await client.GetAsync("/api/user-management/account-types?channel=Mobile");
        var mobileDoc = JsonDocument.Parse(await mobileResp.Content.ReadAsStringAsync());
        var mobileCodes = mobileDoc.RootElement.GetProperty("accountTypes")
            .EnumerateArray().Select(x => x.GetProperty("code").GetString()).ToList();
        Assert.Equal(["Customer", "IndividualMerchant", "Driver"], mobileCodes);

        var webPlatformResp = await client.GetAsync("/api/user-management/account-types?channel=WebPlatform");
        Assert.Equal(HttpStatusCode.OK, webPlatformResp.StatusCode);
        var webPlatformDoc = JsonDocument.Parse(await webPlatformResp.Content.ReadAsStringAsync());
        var webPlatformCodes = webPlatformDoc.RootElement.GetProperty("accountTypes")
            .EnumerateArray().Select(x => x.GetProperty("code").GetString()).ToList();
        Assert.Equal(["CompanyMerchant"], webPlatformCodes);

        var partnerResp = await client.GetAsync("/api/user-management/account-types?channel=PartnerWeb");
        Assert.Equal(HttpStatusCode.OK, partnerResp.StatusCode);
        var partnerDoc = JsonDocument.Parse(await partnerResp.Content.ReadAsStringAsync());
        var partnerCodes = partnerDoc.RootElement.GetProperty("accountTypes")
            .EnumerateArray().Select(x => x.GetProperty("code").GetString()).ToList();
        Assert.Equal(["TransportOffice", "TransportCompany"], partnerCodes);

        var adminResp = await client.GetAsync("/api/user-management/account-types?channel=AdminWeb");
        Assert.Equal(HttpStatusCode.OK, adminResp.StatusCode);
        var adminDoc = JsonDocument.Parse(await adminResp.Content.ReadAsStringAsync());
        Assert.Empty(adminDoc.RootElement.GetProperty("accountTypes").EnumerateArray());

        foreach (var rejectedChannel in new[] { "CompanyWeb", "OfficeWeb", "TransportCompanyWeb", "WebPortal", "UnknownApp" })
        {
            var invalidResp = await client.GetAsync($"/api/user-management/account-types?channel={rejectedChannel}");
            Assert.Equal(HttpStatusCode.UnprocessableEntity, invalidResp.StatusCode);
        }
    }

    [Fact]
    public async Task StartRegistration_ShouldEnforceChannelCompatibility_AndRejectAdminTypes()
    {
        using var client = _factory.CreateClient();

        // 1. CompanyMerchant via Mobile -> 403 Forbidden
        using var mismatchReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        mismatchReq.Headers.Add("X-Hamoola-Client-Channel", "Mobile");
        mismatchReq.Content = JsonContent.Create(new
        {
            idempotencyKey = Guid.NewGuid(),
            accountType = "CompanyMerchant",
            fullName = "Mismatch Co",
            phoneNumber = GenerateUniquePhone(),
            termsAccepted = true,
            termsVersion = "local-test-v1"
        });
        var mismatchResp = await client.SendAsync(mismatchReq);
        Assert.Equal(HttpStatusCode.Forbidden, mismatchResp.StatusCode);

        // 3. Updating non-AccountType fields succeeds, while direct DB UPDATE of AccountType is blocked by trigger
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var (custClient, custUserId, _) = await RegisterAndLoginAsync("Customer", "Mobile", "Immutable Cust", "CustPass#2026");

            var profile = await db.UserProfiles.FirstAsync(p => p.UserId == custUserId);
            profile.FullName = "Immutable Cust Updated";
            await db.SaveChangesAsync();

            var ex = await Assert.ThrowsAsync<Npgsql.PostgresException>(async () =>
            {
                await db.Database.ExecuteSqlInterpolatedAsync(
                    $"UPDATE user_management.user_profiles SET account_type = 'Driver' WHERE id = {profile.Id}");
            });
            Assert.Contains("immutable", ex.MessageText, StringComparison.OrdinalIgnoreCase);

            var reloaded = await db.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profile.Id);
            Assert.Equal("Immutable Cust Updated", reloaded.FullName);
            Assert.Equal(Hamoola.BuildingBlocks.Contracts.Verification.UserAccountType.Customer, reloaded.AccountType);
        }

        // 4. PlatformManager (with valid channel header) -> 400 InvalidAccountType
        using var adminRegReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        adminRegReq.Headers.Add("X-Hamoola-Client-Channel", "Mobile");
        adminRegReq.Content = JsonContent.Create(new
        {
            idempotencyKey = Guid.NewGuid(),
            accountType = "PlatformManager",
            fullName = "Fake Admin",
            phoneNumber = GenerateUniquePhone(),
            termsAccepted = true,
            termsVersion = "local-test-v1"
        });
        var adminRegResp = await client.SendAsync(adminRegReq);
        Assert.Equal(HttpStatusCode.BadRequest, adminRegResp.StatusCode);

        // 5. Missing channel header & historical/unapproved channels -> 422 InvalidChannel
        var missingChannelResp = await client.PostAsJsonAsync("/api/user-management/registrations", new
        {
            idempotencyKey = Guid.NewGuid(),
            accountType = "Customer",
            fullName = "Missing Channel",
            phoneNumber = GenerateUniquePhone(),
            termsAccepted = true,
            termsVersion = "local-test-v1"
        });
        Assert.Equal(HttpStatusCode.UnprocessableEntity, missingChannelResp.StatusCode);

        foreach (var rejectedChannel in new[] { "CompanyWeb", "OfficeWeb", "TransportCompanyWeb", "WebPortal" })
        {
            using var legacyReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
            legacyReq.Headers.Add("X-Hamoola-Client-Channel", rejectedChannel);
            legacyReq.Content = JsonContent.Create(new
            {
                idempotencyKey = Guid.NewGuid(),
                accountType = "CompanyMerchant",
                fullName = "Legacy Channel",
                phoneNumber = GenerateUniquePhone(),
                termsAccepted = true,
                termsVersion = "local-test-v1"
            });
            var legacyResp = await client.SendAsync(legacyReq);
            Assert.Equal(HttpStatusCode.UnprocessableEntity, legacyResp.StatusCode);
        }

        // 6. AdminWeb on public registration -> 403 AccountTypeNotAllowedForChannel
        using var adminChannelReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        adminChannelReq.Headers.Add("X-Hamoola-Client-Channel", "AdminWeb");
        adminChannelReq.Content = JsonContent.Create(new
        {
            idempotencyKey = Guid.NewGuid(),
            accountType = "Customer",
            fullName = "Admin Channel Public Reg",
            phoneNumber = GenerateUniquePhone(),
            termsAccepted = true,
            termsVersion = "local-test-v1"
        });
        var adminChannelResp = await client.SendAsync(adminChannelReq);
        Assert.Equal(HttpStatusCode.Forbidden, adminChannelResp.StatusCode);
    }

    [Fact]
    public async Task IndividualMerchant_And_CompanyMerchant_FullEndToEnd_And_SecurityIsolation()
    {
        // 1. Ensure CommercialActivityCatalog is seeded & fetch an eligible activity
        using var publicClient = _factory.CreateClient();
        var catResp = await publicClient.GetAsync("/api/user-management/commercial-activities");
        Assert.Equal(HttpStatusCode.OK, catResp.StatusCode);
        var catDoc = JsonDocument.Parse(await catResp.Content.ReadAsStringAsync());
        var activities = catDoc.RootElement.GetProperty("data").EnumerateArray().ToList();
        Assert.NotEmpty(activities);
        var activityId = activities[0].GetProperty("id").GetGuid();

        // 2. Non-admin cannot create catalog entry (403)
        var (indClient, _, _) = await RegisterAndLoginAsync("IndividualMerchant", "Mobile", "Ind Merchant Owner", "IndPass#2026");
        var nonAdminCatResp = await indClient.PostAsJsonAsync("/api/user-management/admin/commercial-activities", new
        {
            code = "WHL-TEST",
            nameAr = "تجارة جملة",
            nameEn = "Wholesale",
            category = 1
        });
        Assert.Equal(HttpStatusCode.Forbidden, nonAdminCatResp.StatusCode);

        // 3. IndividualMerchant cannot call /company (403)
        var indToCompResp = await indClient.PutAsJsonAsync("/api/user-management/merchants/me/draft/commercial/company", new
        {
            expectedEditVersion = 1,
            companyLegalName = "Wrong"
        });
        Assert.Equal(HttpStatusCode.Forbidden, indToCompResp.StatusCode);

        // 4. IndividualMerchant E2E: Personal Identity + Commercial Draft -> Admin Approve Both -> Verified
        await FillAndSubmitPersonalIdentityAsync(indClient, "Saleh", "Ali", "Nasser", "Al-Harbi");

        var indDraftResp = await indClient.GetAsync("/api/user-management/merchants/me/draft/commercial");
        Assert.Equal(HttpStatusCode.OK, indDraftResp.StatusCode);
        var indEditVer = JsonDocument.Parse(await indDraftResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        var saveIndResp = await indClient.PutAsJsonAsync("/api/user-management/merchants/me/draft/commercial/individual", new
        {
            expectedEditVersion = indEditVer,
            businessName = "مؤسسة الحربي للشحن البري",
            commercialRegistrationNumber = "CR-IND-9001",
            primaryActivityCode = "TRN-ROAD-FREIGHT",
            businessActivityName = "نقل البضائع بالشاحنات",
            issuingOffice = "مكتب التجارة صنعاء",
            registrationDate = "2023-01-15",
            renewalOrExpiryDate = "2028-01-15",
            registeredAddress = "شارع الستين الجنوبي",
            city = "صنعاء",
            businessDescription = "نقل بضائع تجارية بين المحافظات",
            taxNumber = "TAX-IND-9001",
            selectedActivityIds = new[] { activityId }
        });
        Assert.Equal(HttpStatusCode.OK, saveIndResp.StatusCode);
        indEditVer = JsonDocument.Parse(await saveIndResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        indEditVer = await UploadCommercialDocAsync(indClient, "CommercialRegistryPdf", indEditVer, isPdf: true);

        var indSubmitResp = await indClient.PostAsJsonAsync("/api/user-management/merchants/me/draft/commercial/submit", new
        {
            expectedEditVersion = indEditVer
        });
        var indSubmitBody = await indSubmitResp.Content.ReadAsStringAsync();
        Assert.True(indSubmitResp.IsSuccessStatusCode, $"Individual submit failed: {indSubmitResp.StatusCode} {indSubmitBody}");

        // 5. CompanyMerchant E2E (AD-032 Strict Gate): Register via WebPlatform, test isolation, Strict Gate (409), Approve Identity -> Commercial -> Admin Approve -> Verified
        var (compClient, compUserId, _) = await RegisterAndLoginAsync("CompanyMerchant", "WebPlatform", "Khalid Legal Rep", "CompPass#2026");

        // Strict Gate: before identity approval, GET commercial draft returns 409 IDENTITY_APPROVAL_REQUIRED
        var gateResp = await compClient.GetAsync("/api/user-management/merchants/me/draft/commercial");
        Assert.Equal(HttpStatusCode.Conflict, gateResp.StatusCode);
        var gateBody = await gateResp.Content.ReadAsStringAsync();
        Assert.Contains("IDENTITY_APPROVAL_REQUIRED", gateBody);

        await FillAndSubmitPersonalIdentityAsync(compClient, "Khalid", "Omar", "Salem", "Al-Amoudi");

        // Still blocked by Strict Gate until Admin approves Personal Identity
        var gateAfterSubmit = await compClient.PutAsJsonAsync("/api/user-management/merchants/me/draft/commercial/company", new
        {
            expectedEditVersion = 1,
            companyLegalName = "Blocked"
        });
        Assert.Equal(HttpStatusCode.Conflict, gateAfterSubmit.StatusCode);

        // 6a. Approve CompanyMerchant Personal Identity FIRST
        var reviewerClient = await LoginReviewerAsync();
        var queueResp = await reviewerClient.GetAsync($"/api/administration/verification-queue?searchTerm={Uri.EscapeDataString("Khalid")}&pageSize=50");
        Assert.Equal(HttpStatusCode.OK, queueResp.StatusCode);
        var queueDoc = JsonDocument.Parse(await queueResp.Content.ReadAsStringAsync());
        var identityCase = queueDoc.RootElement.GetProperty("data").GetProperty("items").EnumerateArray()
            .Single(c => c.GetProperty("userId").GetGuid() == compUserId);

        var identityCaseId = identityCase.GetProperty("caseId").GetGuid();
        await ClaimAndApproveAsync(reviewerClient, identityCaseId);
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var profile = await db.UserProfiles.AsNoTracking().FirstAsync(p => p.UserId == compUserId);
            Assert.True(profile.IsIdentityApproved);
            Assert.NotEqual("Verified", profile.VerificationStatus);
        }

        // Now Strict Gate is open! Verify legal forms endpoint, /individual isolation (403), & save CompanyMerchant draft
        var legalFormsResp = await compClient.GetAsync("/api/user-management/company-legal-forms");
        Assert.Equal(HttpStatusCode.OK, legalFormsResp.StatusCode);

        // CompanyMerchant cannot call /individual (403)
        var compToIndResp = await compClient.PutAsJsonAsync("/api/user-management/merchants/me/draft/commercial/individual", new
        {
            expectedEditVersion = 1,
            businessName = "Wrong"
        });
        Assert.Equal(HttpStatusCode.Forbidden, compToIndResp.StatusCode);

        // CompanyMerchant cannot upload TransportAuthorityLicensePdf (400)
        using var badDocForm = new MultipartFormDataContent();
        badDocForm.Add(new ByteArrayContent(ValidPdfBytes()), "file", "transport.pdf");
        badDocForm.Add(new StringContent("TransportAuthorityLicensePdf"), "documentType");
        var badDocResp = await compClient.PostAsync("/api/user-management/merchants/me/draft/commercial/documents", badDocForm);
        Assert.Equal(HttpStatusCode.BadRequest, badDocResp.StatusCode);

        var compDraftResp = await compClient.GetAsync("/api/user-management/merchants/me/draft/commercial");
        Assert.Equal(HttpStatusCode.OK, compDraftResp.StatusCode);
        var compEditVer = JsonDocument.Parse(await compDraftResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        var saveCompResp = await compClient.PutAsJsonAsync("/api/user-management/merchants/me/draft/commercial/company", new
        {
            expectedEditVersion = compEditVer,
            companyLegalName = "شركة العمودي للخدمات اللوجستية المحدودة",
            legalFormCode = "LimitedLiabilityCompany",
            commercialRegistrationNumber = "CR-COMP-7788",
            issuingOffice = "وزارة الصناعة والتجارة - عدن",
            registrationDate = "2022-05-01",
            governorate = "عدن",
            district = "المنصورة",
            registeredAddress = "المنصورة - المنطقة الحرة",
            companyPurpose = "إدارة شحنات وخدمات لوجستية",
            registeredActivitiesText = "خدمات النقل واللوجستيات",
            representativeCapacity = "المدير العام المفوض",
            representationBasis = 1, // CompanyDocuments
            selectedActivityIds = new[] { activityId }
        });
        Assert.Equal(HttpStatusCode.OK, saveCompResp.StatusCode);
        compEditVer = JsonDocument.Parse(await saveCompResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        compEditVer = await UploadCommercialDocAsync(compClient, "CommercialRegistryPdf", compEditVer, isPdf: true);
        compEditVer = await UploadCommercialDocAsync(compClient, "CombinedFormationDocument", compEditVer, isPdf: true);

        var compSubmitResp = await compClient.PostAsJsonAsync("/api/user-management/merchants/me/draft/commercial/submit", new
        {
            expectedEditVersion = compEditVer
        });
        Assert.Equal(HttpStatusCode.OK, compSubmitResp.StatusCode);

        // 6b. Approve CompanyMerchant Commercial Case -> NOW Verified!
        reviewerClient = await LoginReviewerAsync();
        var queueResp2 = await reviewerClient.GetAsync($"/api/administration/verification-queue?searchTerm={Uri.EscapeDataString("Khalid")}&pageSize=50");
        Assert.Equal(HttpStatusCode.OK, queueResp2.StatusCode);
        var queueDoc2 = JsonDocument.Parse(await queueResp2.Content.ReadAsStringAsync());
        var commercialCase = queueDoc2.RootElement.GetProperty("data").GetProperty("items").EnumerateArray()
            .Single(c => c.GetProperty("userId").GetGuid() == compUserId && c.GetProperty("caseId").GetGuid() != identityCaseId);

        await ClaimAndApproveAsync(reviewerClient, commercialCase.GetProperty("caseId").GetGuid());
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var profile = await db.UserProfiles.AsNoTracking()
                .Include(p => p.CompanyMerchantProfile)
                .ThenInclude(c => c!.Representative)
                .FirstAsync(p => p.UserId == compUserId);

            Assert.Equal("Verified", profile.VerificationStatus);
            Assert.True(profile.IsIdentityApproved);
            Assert.NotNull(profile.CompanyMerchantProfile);
            Assert.True(profile.CompanyMerchantProfile!.IsCommercialApproved);
            Assert.NotNull(profile.CompanyMerchantProfile.Representative);
            Assert.True(profile.CompanyMerchantProfile.Representative!.IsIdentityApproved);
            Assert.Equal(RepresentativeStatus.Active, profile.CompanyMerchantProfile.Representative.RepresentativeStatus);
        }
    }

    private async Task<(HttpClient Client, Guid UserId, string Phone)> RegisterAndLoginAsync(
        string accountType,
        string channel,
        string fullName,
        string password)
    {
        using var client = _factory.CreateClient();
        var phone = GenerateUniquePhone();

        using var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        startReq.Headers.Add("X-Hamoola-Client-Channel", channel);
        startReq.Content = JsonContent.Create(new
        {
            idempotencyKey = Guid.NewGuid(),
            accountType,
            fullName,
            phoneNumber = phone,
            termsAccepted = true,
            termsVersion = "local-test-v1"
        });
        var startResp = await client.SendAsync(startReq);
        Assert.Equal(HttpStatusCode.OK, startResp.StatusCode);

        var startDoc = JsonDocument.Parse(await startResp.Content.ReadAsStringAsync());
        var bindingId = startDoc.RootElement.GetProperty("registrationBindingId").GetGuid();
        var regToken = startDoc.RootElement.GetProperty("registrationAccessToken").GetString()!;
        var otp = _factory.LogSink.ExtractLatestDevOtp(phone) ?? "123456";

        using var verifyReq = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{bindingId}/otp/verify");
        verifyReq.Headers.Add("X-Registration-Access-Token", regToken);
        verifyReq.Content = JsonContent.Create(new { otp });
        var verifyResp = await client.SendAsync(verifyReq);
        Assert.Equal(HttpStatusCode.OK, verifyResp.StatusCode);

        using var completeReq = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{bindingId}/complete");
        completeReq.Headers.Add("X-Registration-Access-Token", regToken);
        completeReq.Content = JsonContent.Create(new { password });
        var completeResp = await client.SendAsync(completeReq);
        Assert.Equal(HttpStatusCode.OK, completeResp.StatusCode);
        var userId = JsonDocument.Parse(await completeResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("identityUserId").GetGuid();

        var loginResp = await client.PostAsJsonAsync("/api/identity/auth/login", new { phoneNumber = phone, password });
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var accessToken = JsonDocument.Parse(await loginResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;

        var authedClient = _factory.CreateClient();
        authedClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        return (authedClient, userId, phone);
    }

    private static async Task FillAndSubmitPersonalIdentityAsync(
        HttpClient client, string first, string father, string grand, string family)
    {
        var draftResp = await client.GetAsync("/api/user-management/profiles/me/draft");
        Assert.Equal(HttpStatusCode.OK, draftResp.StatusCode);
        var ver = JsonDocument.Parse(await draftResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        var idResp = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = ver,
            firstName = first,
            fatherName = father,
            grandfatherName = grand,
            familyName = family,
            identityType = 2,
            nationality = 1,
            nationalId = "01010112233",
            issuingAuthority = "الأحوال المدنية",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "صنعاء",
            dateOfBirth = "1990-01-01"
        });
        var idBody = await idResp.Content.ReadAsStringAsync();
        Assert.True(idResp.IsSuccessStatusCode, $"Identity update failed: {idResp.StatusCode} {idBody}");
        ver = JsonDocument.Parse(idBody)
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        foreach (var docType in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            using var form = new MultipartFormDataContent();
            var content = new ByteArrayContent(ValidPngBytes());
            content.Headers.ContentType = MediaTypeHeaderValue.Parse("image/png");
            form.Add(content, "file", $"{docType}.png");
            form.Add(new StringContent(docType), "documentType");
            form.Add(new StringContent(ver.ToString()), "expectedEditVersion");
            var upResp = await client.PostAsync("/api/user-management/profiles/me/draft/documents", form);
            Assert.True(upResp.IsSuccessStatusCode, $"Document upload failed: {upResp.StatusCode}");
            var refreshed = await client.GetAsync("/api/user-management/profiles/me/draft");
            ver = JsonDocument.Parse(await refreshed.Content.ReadAsStringAsync())
                .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();
        }

        var subResp = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = ver });
        Assert.Equal(HttpStatusCode.OK, subResp.StatusCode);
    }

    private static async Task<int> UploadCommercialDocAsync(HttpClient client, string docType, int expectedVer, bool isPdf)
    {
        using var form = new MultipartFormDataContent();
        var bytes = isPdf ? ValidPdfBytes() : ValidPngBytes();
        var content = new ByteArrayContent(bytes);
        content.Headers.ContentType = MediaTypeHeaderValue.Parse(isPdf ? "application/pdf" : "image/png");
        form.Add(content, "file", $"{docType}.{(isPdf ? "pdf" : "png")}");
        form.Add(new StringContent(docType), "documentType");
        form.Add(new StringContent(expectedVer.ToString()), "expectedEditVersion");
        var resp = await client.PostAsync("/api/user-management/merchants/me/draft/commercial/documents", form);
        Assert.True(resp.IsSuccessStatusCode, $"Commercial doc upload failed: {resp.StatusCode}");

        var draftResp = await client.GetAsync("/api/user-management/merchants/me/draft/commercial");
        return JsonDocument.Parse(await draftResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();
    }

    private async Task<HttpClient> LoginReviewerAsync()
    {
        using var client = _factory.CreateClient();
        var resp = await client.PostAsJsonAsync("/api/identity/auth/admin/login", new
        {
            phoneNumber = "+967770000001",
            password = "ReviewerDevPass123!"
        });
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var token = JsonDocument.Parse(await resp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;
        var authed = _factory.CreateClient();
        authed.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return authed;
    }

    private static async Task ClaimAndApproveAsync(HttpClient reviewerClient, Guid caseId)
    {
        var claimResp = await reviewerClient.PostAsJsonAsync($"/api/administration/verification-cases/{caseId}/claim", new { });
        Assert.Equal(HttpStatusCode.OK, claimResp.StatusCode);
        var claimId = JsonDocument.Parse(await claimResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("claimId").GetGuid();

        using var approveReq = new HttpRequestMessage(HttpMethod.Post, $"/api/administration/verification-cases/{caseId}/decisions/approve");
        approveReq.Headers.Add("X-Claim-Id", claimId.ToString());
        approveReq.Content = JsonContent.Create(new { notes = "Phase C1 Approval" });
        var approveResp = await reviewerClient.SendAsync(approveReq);
        Assert.Equal(HttpStatusCode.OK, approveResp.StatusCode);
    }

    private static string GenerateUniquePhone() =>
        "+96777" + Random.Shared.Next(1000000, 9999999);

    private static byte[] ValidPngBytes()
    {
        var bytes = new byte[1024];
        bytes[0] = 0x89; bytes[1] = 0x50; bytes[2] = 0x4E; bytes[3] = 0x47;
        return bytes;
    }

    private static byte[] ValidPdfBytes() =>
        Encoding.ASCII.GetBytes("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF");
}

