using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Application.Features.TransportCompanies;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Domain.Guards;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Xunit;

namespace Hamoola.Api.IntegrationTests.TransportCompanies;

[Collection("DatabaseCollection")]
public sealed class TransportCompanyPhase7ComprehensiveScenariosTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;

    public TransportCompanyPhase7ComprehensiveScenariosTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private static byte[] CreateValidPngBytes(int size = 512)
    {
        var bytes = new byte[Math.Max(size, 16)];
        byte[] header = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
        Array.Copy(header, bytes, header.Length);
        return bytes;
    }

    private static byte[] CreateValidPdfBytes(string marker = "default") =>
        System.Text.Encoding.UTF8.GetBytes($"%PDF-1.7\n% {marker}\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<<>>\n%%EOF\n");

    private async Task<(HttpClient Client, Guid UserId, Guid ProfileId, string Phone)> RegisterAndLoginCompanyAsync(string companyName)
    {
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        var client = _factory.CreateClient();

        var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        startReq.Headers.Add("X-Hamoola-Client-Channel", "TransportCompanyWeb");
        startReq.Content = JsonContent.Create(new
        {
            idempotencyKey = Guid.NewGuid(),
            accountType = "TransportCompany",
            fullName = companyName,
            phoneNumber = phone,
            termsAccepted = true,
            termsVersion = "local-test-v1"
        });
        var startResp = await client.SendAsync(startReq);
        Assert.Equal(HttpStatusCode.OK, startResp.StatusCode);

        var startDoc = JsonDocument.Parse(await startResp.Content.ReadAsStringAsync()).RootElement;
        var bindingId = startDoc.GetProperty("registrationBindingId").GetGuid();
        var accessToken = startDoc.GetProperty("registrationAccessToken").GetString()!;

        var otp = _factory.LogSink.ExtractLatestDevOtp(phone) ?? "123456";
        var verifyReq = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{bindingId}/otp/verify");
        verifyReq.Headers.Add("X-Registration-Access-Token", accessToken);
        verifyReq.Content = JsonContent.Create(new { otp });
        var verifyResp = await client.SendAsync(verifyReq);
        Assert.Equal(HttpStatusCode.OK, verifyResp.StatusCode);

        var completeReq = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{bindingId}/complete");
        completeReq.Headers.Add("X-Registration-Access-Token", accessToken);
        completeReq.Content = JsonContent.Create(new { password = "Phase7Company#2026!" });
        var completeResp = await client.SendAsync(completeReq);
        Assert.Equal(HttpStatusCode.OK, completeResp.StatusCode);

        var userId = JsonDocument.Parse(await completeResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("identityUserId").GetGuid();

        var loginResp = await client.PostAsJsonAsync("/api/identity/auth/login", new { phoneNumber = phone, password = "Phase7Company#2026!" });
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var jwt = JsonDocument.Parse(await loginResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", jwt);

        Guid profileId;
        using (var scope = _factory.Services.CreateScope())
        {
            var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            profileId = (await userDb.UserProfiles.AsNoTracking().SingleAsync(p => p.UserId == userId)).Id;
        }

        return (client, userId, profileId, phone);
    }

    private async Task<Guid> EnsureLegalFormAsync()
    {
        using var scope = _factory.Services.CreateScope();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var existing = await userDb.CompanyLegalFormCatalog.AsNoTracking().FirstOrDefaultAsync();
        if (existing is not null) return existing.Id;

        var lf = new CompanyLegalFormCatalog
        {
            Id = Guid.NewGuid(),
            Code = "LLC",
            NameAr = "شركة ذات مسؤولية محدودة",
            NameEn = "Limited Liability Company",
            IsActive = true,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        userDb.CompanyLegalFormCatalog.Add(lf);
        await userDb.SaveChangesAsync();
        return lf.Id;
    }

    private static async Task<Guid> UploadCompanyDocAsync(HttpClient client, string fileName, byte[]? bytes = null)
    {
        using var form = new MultipartFormDataContent();
        using var content = new ByteArrayContent(bytes ?? CreateValidPdfBytes(fileName));
        content.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        form.Add(content, "file", fileName);
        var resp = await client.PostAsync("/api/user-management/transport-companies/documents/upload", form);
        Assert.Equal(HttpStatusCode.Created, resp.StatusCode);
        return JsonDocument.Parse(await resp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("id").GetGuid();
    }

    private async Task ApproveLatestCaseAsync(Guid caseUserIdOrProfileId, DraftSubjectType subjectType, string notes = "Approved")
    {
        using var scope = _factory.Services.CreateScope();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var claimSvc = scope.ServiceProvider.GetRequiredService<IVerificationClaimService>();
        var decisionSvc = scope.ServiceProvider.GetRequiredService<IVerificationDecisionService>();

        var vCase = await adminDb.VerificationCases
            .OrderByDescending(c => c.SubmittedAtUtc)
            .FirstAsync(c => c.UserProfileId == caseUserIdOrProfileId && c.DraftSubjectType == subjectType);

        var reviewerId = Guid.NewGuid();
        var claimRes = await claimSvc.ClaimCaseAsync(vCase.Id, reviewerId, "Phase7Reviewer");

        var decRes = await decisionSvc.ApproveCaseAsync(
            vCase.Id, claimRes.ClaimId, reviewerId, "Phase7Reviewer",
            new ApproveVerificationCaseRequest(notes));
        Assert.Equal(VerificationProcessingStatus.Completed, decRes.ProcessingStatus);
    }

    private async Task RejectLatestCaseAsync(
        Guid caseUserIdOrProfileId,
        DraftSubjectType subjectType,
        bool isFinal,
        string reasonCode,
        string description)
    {
        using var scope = _factory.Services.CreateScope();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var claimSvc = scope.ServiceProvider.GetRequiredService<IVerificationClaimService>();
        var decisionSvc = scope.ServiceProvider.GetRequiredService<IVerificationDecisionService>();

        var vCase = await adminDb.VerificationCases
            .OrderByDescending(c => c.SubmittedAtUtc)
            .FirstAsync(c => c.UserProfileId == caseUserIdOrProfileId && c.DraftSubjectType == subjectType);

        var reviewerId = Guid.NewGuid();
        var claimRes = await claimSvc.ClaimCaseAsync(vCase.Id, reviewerId, "Phase7Reviewer");

        var decRes = await decisionSvc.RejectCaseAsync(
            vCase.Id, claimRes.ClaimId, reviewerId, "Phase7Reviewer",
            new RejectVerificationCaseRequest(
                description,
                [new RejectionReasonInputDto(
                    RejectionTargetType.Document,
                    null,
                    isFinal ? "FINAL_REJECTION" : reasonCode,
                    description,
                    !isFinal)]));
        Assert.Equal(VerificationProcessingStatus.Completed, decRes.ProcessingStatus);
    }

    private async Task CompleteIdentityAndFoundationAsync(HttpClient client, Guid userId, Guid profileId, string companyName)
    {
        // Gate 1: Personal Identity
        var draftResp = await client.GetAsync("/api/user-management/profiles/me/draft");
        Assert.Equal(HttpStatusCode.OK, draftResp.StatusCode);
        var ver = JsonDocument.Parse(await draftResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        var idResp = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = ver,
            firstName = "Tariq",
            fatherName = "Ahmed",
            grandfatherName = "Nasser",
            familyName = "Al-Hamdani",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = $"NID-{Random.Shared.Next(10000000, 99999999)}",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2033-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1988-03-20"
        });
        Assert.Equal(HttpStatusCode.OK, idResp.StatusCode);
        ver++;

        var specResp = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/specialized", new
        {
            expectedEditVersion = ver,
            specializedData = new Dictionary<string, object?> { ["companyName"] = companyName }
        });
        Assert.Equal(HttpStatusCode.OK, specResp.StatusCode);
        ver++;

        var png = CreateValidPngBytes();
        foreach (var dt in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            using var form = new MultipartFormDataContent();
            using var img = new ByteArrayContent(png);
            img.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(img, "file", $"{dt}.png");
            form.Add(new StringContent(dt), "documentType");
            form.Add(new StringContent(ver.ToString()), "expectedEditVersion");
            var up = await client.PostAsync("/api/user-management/profiles/me/draft/documents", form);
            Assert.Equal(HttpStatusCode.Created, up.StatusCode);
            ver++;
        }

        var idSubmit = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = ver });
        Assert.Equal(HttpStatusCode.OK, idSubmit.StatusCode);

        await ApproveLatestCaseAsync(profileId, DraftSubjectType.PersonalIdentity, "Identity approved");

        // Gate 2: Foundation
        var lfId = await EnsureLegalFormAsync();
        var crDocId = await UploadCompanyDocAsync(client, "cr_foundation.pdf");
        var fGet = await client.GetAsync("/api/user-management/transport-companies/me/draft/foundation");
        Assert.Equal(HttpStatusCode.OK, fGet.StatusCode);
        var fVer = JsonDocument.Parse(await fGet.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        var fPut = await client.PutAsJsonAsync("/api/user-management/transport-companies/me/draft/foundation", new
        {
            expectedEditVersion = fVer,
            companyNameAr = $"{companyName} للتجارة والنقل",
            companyNameEn = companyName,
            legalFormId = lfId,
            commercialRegistrationNumber = $"CR-{Random.Shared.Next(100000, 999999)}",
            commercialRegistrationExpiryDate = YemenCalendarTimeProvider.TodayInYemen.AddYears(2),
            taxNumber = $"TAX-{Random.Shared.Next(100000, 999999)}",
            commercialRegistrationDocumentId = crDocId
        });
        Assert.Equal(HttpStatusCode.OK, fPut.StatusCode);

        var fSubmit = await client.PostAsync("/api/user-management/transport-companies/me/draft/foundation/submit", null);
        Assert.Equal(HttpStatusCode.OK, fSubmit.StatusCode);

        await ApproveLatestCaseAsync(profileId, DraftSubjectType.TransportCompanyFoundation, "Foundation approved");
    }

    [Fact]
    public async Task Scenario01_02_Registration_UniquePhone_RejectsDuplicate_BlocksPreOtp_AllowsPreVerificationLogin()
    {
        var (client, userId, _, phone) = await RegisterAndLoginCompanyAsync("Scenario 01-02 Co");

        // Pre-verification login succeeded (TC-D18), while operational eligibility is inactive
        var eligResp = await client.GetAsync("/api/user-management/transport-companies/me/eligibility");
        Assert.Equal(HttpStatusCode.OK, eligResp.StatusCode);

        // Duplicate phone registration MUST be rejected
        using var anonClient = _factory.CreateClient();
        var dupReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        dupReq.Headers.Add("X-Hamoola-Client-Channel", "TransportCompanyWeb");
        dupReq.Content = JsonContent.Create(new
        {
            idempotencyKey = Guid.NewGuid(),
            accountType = "TransportCompany",
            fullName = "Duplicate Phone Co",
            phoneNumber = phone,
            termsAccepted = true,
            termsVersion = "local-test-v1"
        });
        var dupResp = await anonClient.SendAsync(dupReq);
        Assert.Equal(HttpStatusCode.Conflict, dupResp.StatusCode);

        // New phone: completing BEFORE OTP verification is blocked (Scenario 2)
        var freshPhone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        startReq.Headers.Add("X-Hamoola-Client-Channel", "TransportCompanyWeb");
        startReq.Content = JsonContent.Create(new
        {
            idempotencyKey = Guid.NewGuid(),
            accountType = "TransportCompany",
            fullName = "Unverified OTP Co",
            phoneNumber = freshPhone,
            termsAccepted = true,
            termsVersion = "local-test-v1"
        });
        var startResp = await anonClient.SendAsync(startReq);
        Assert.Equal(HttpStatusCode.OK, startResp.StatusCode);
        var startJson = JsonDocument.Parse(await startResp.Content.ReadAsStringAsync()).RootElement;
        var bindingId = startJson.GetProperty("registrationBindingId").GetGuid();
        var regToken = startJson.GetProperty("registrationAccessToken").GetString()!;

        var prematureComplete = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{bindingId}/complete");
        prematureComplete.Headers.Add("X-Registration-Access-Token", regToken);
        prematureComplete.Content = JsonContent.Create(new { password = "AnyPassword#2026!" });
        var prematureResp = await anonClient.SendAsync(prematureComplete);
        Assert.Equal(HttpStatusCode.Conflict, prematureResp.StatusCode);
        Assert.NotEqual(Guid.Empty, userId);
    }

    [Fact]
    public async Task Scenario05_06_IdentityActionRequired_FoundationFinalRejected_PreservesIdentity_And_StartsCycle2()
    {
        var (client, userId, profileId, _) = await RegisterAndLoginCompanyAsync("Scenario 05-06 Co");

        // Submit Personal Identity
        var draftResp = await client.GetAsync("/api/user-management/profiles/me/draft");
        var ver = JsonDocument.Parse(await draftResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = ver,
            firstName = "Hadi",
            fatherName = "Saleh",
            grandfatherName = "Omar",
            familyName = "Al-Kindi",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = $"NID-{Random.Shared.Next(10000000, 99999999)}",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2033-01-01",
            placeOfBirth = "Aden",
            dateOfBirth = "1990-02-02"
        });
        ver++;

        await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/specialized", new
        {
            expectedEditVersion = ver,
            specializedData = new Dictionary<string, object?> { ["companyName"] = "Scenario 05-06 Co" }
        });
        ver++;

        var png = CreateValidPngBytes();
        foreach (var dt in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            using var form = new MultipartFormDataContent();
            using var img = new ByteArrayContent(png);
            img.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(img, "file", $"{dt}.png");
            form.Add(new StringContent(dt), "documentType");
            form.Add(new StringContent(ver.ToString()), "expectedEditVersion");
            await client.PostAsync("/api/user-management/profiles/me/draft/documents", form);
            ver++;
        }

        Assert.Equal(HttpStatusCode.OK, (await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = ver })).StatusCode);

        // Scenario 5: ActionRequired on Personal Identity -> Gate 1 stays locked -> resubmit -> Approve
        await RejectLatestCaseAsync(profileId, DraftSubjectType.PersonalIdentity, isFinal: false, "ID_BLURRY", "Clarify personal photo");

        var blockedFoundation = await client.GetAsync("/api/user-management/transport-companies/me/draft/foundation");
        Assert.Equal(HttpStatusCode.Forbidden, blockedFoundation.StatusCode);

        var draftAfterReopen = await client.GetAsync("/api/user-management/profiles/me/draft");
        var reopenedJson = JsonDocument.Parse(await draftAfterReopen.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        Assert.Equal("ActionRequired", reopenedJson.GetProperty("draftStatus").GetString());
        var reopenVer = reopenedJson.GetProperty("editVersion").GetInt32();

        var resubmitIdResp = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = reopenVer });
        Assert.Equal(HttpStatusCode.OK, resubmitIdResp.StatusCode);

        await ApproveLatestCaseAsync(profileId, DraftSubjectType.PersonalIdentity, "Identity approved on resubmit");

        // Now Foundation unlocks; submit Foundation Cycle 1 -> FinalRejected (TC-D28)
        var lfId = await EnsureLegalFormAsync();
        var cr1 = await UploadCompanyDocAsync(client, "cr_cycle1.pdf");
        var fGet = await client.GetAsync("/api/user-management/transport-companies/me/draft/foundation");
        Assert.Equal(HttpStatusCode.OK, fGet.StatusCode);
        var fVer = JsonDocument.Parse(await fGet.Content.ReadAsStringAsync()).RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        Assert.Equal(HttpStatusCode.OK, (await client.PutAsJsonAsync("/api/user-management/transport-companies/me/draft/foundation", new
        {
            expectedEditVersion = fVer,
            companyNameAr = "شركة الدورة الأولى",
            companyNameEn = "Cycle 1 Co",
            legalFormId = lfId,
            commercialRegistrationNumber = "CR-C1",
            commercialRegistrationExpiryDate = YemenCalendarTimeProvider.TodayInYemen.AddYears(1),
            taxNumber = "TAX-C1",
            commercialRegistrationDocumentId = cr1
        })).StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync("/api/user-management/transport-companies/me/draft/foundation/submit", null)).StatusCode);
        await RejectLatestCaseAsync(profileId, DraftSubjectType.TransportCompanyFoundation, isFinal: true, "FINAL_REJECTION", "CR invalid - final");

        // TC-D28 assertions: Identity remains approved, Foundation cannot submit licenses, Cycle 2 starts cleanly
        using (var checkScope = _factory.Services.CreateScope())
        {
            var userDb = checkScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var prof = await userDb.UserProfiles.Include(p => p.TransportCompanyProfile).AsNoTracking().SingleAsync(p => p.UserId == userId);
            Assert.True(prof.IsIdentityApproved);
            Assert.False(prof.TransportCompanyProfile!.IsFoundationApproved);
        }

        // Start Foundation Cycle 2 -> submit -> approve -> Gate 2 unlocks!
        var cycle2Resp = await client.PostAsync("/api/user-management/transport-companies/me/draft/foundation/new-cycle", null);
        Assert.Equal(HttpStatusCode.OK, cycle2Resp.StatusCode);
        var cycle2Data = JsonDocument.Parse(await cycle2Resp.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        Assert.Equal(2, cycle2Data.GetProperty("cycleNumber").GetInt32());
        var c2Ver = cycle2Data.GetProperty("editVersion").GetInt32();

        var cr2 = await UploadCompanyDocAsync(client, "cr_cycle2.pdf");
        Assert.Equal(HttpStatusCode.OK, (await client.PutAsJsonAsync("/api/user-management/transport-companies/me/draft/foundation", new
        {
            expectedEditVersion = c2Ver,
            companyNameAr = "شركة الدورة الثانية",
            companyNameEn = "Cycle 2 Co",
            legalFormId = lfId,
            commercialRegistrationNumber = "CR-C2",
            commercialRegistrationExpiryDate = YemenCalendarTimeProvider.TodayInYemen.AddYears(2),
            taxNumber = "TAX-C2",
            commercialRegistrationDocumentId = cr2
        })).StatusCode);

        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync("/api/user-management/transport-companies/me/draft/foundation/submit", null)).StatusCode);
        await ApproveLatestCaseAsync(profileId, DraftSubjectType.TransportCompanyFoundation, "Foundation Cycle 2 approved");
    }

    [Fact]
    public async Task Scenario08_to_15_AllSixActivities_GoldenRule_SubsequentRejectionPreservesVerified_And_NewCycle()
    {
        var (client, userId, profileId, _) = await RegisterAndLoginCompanyAsync("Six Activities Co");
        await CompleteIdentityAndFoundationAsync(client, userId, profileId, "Six Activities Co");

        // Select ALL 6 transport company activities (TC-D10)
        var actResp = await client.PostAsJsonAsync("/api/user-management/transport-companies/activities", new
        {
            activityKinds = new[] { 1, 2, 3, 4, 5, 6 }
        });
        Assert.Equal(HttpStatusCode.OK, actResp.StatusCode);

        var today = YemenCalendarTimeProvider.TodayInYemen;
        var doc1 = await UploadCompanyDocAsync(client, "cargo_1.pdf");
        var doc2 = await UploadCompanyDocAsync(client, "containers_1.pdf");

        // Prepare & submit Activity 1 (GeneralCargo) and Activity 3 (Containers) independently
        var gDraft = JsonDocument.Parse(await (await client.GetAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo")).Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        await client.PutAsJsonAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo", new
        {
            expectedEditVersion = gDraft.GetProperty("editVersion").GetInt32(),
            transportLicenseNumber = "LIC-CARGO-701",
            geographicScopeType = 1,
            authorizedGovernorates = new[] { "Sanaa" },
            effectiveFrom = today,
            effectiveTo = today.AddDays(180),
            isIndefinite = false,
            officialDocumentExpiryDate = today.AddDays(180),
            transportLicenseDocumentId = doc1
        });
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo/submit", null)).StatusCode);
        await ApproveLatestCaseAsync(profileId, DraftSubjectType.TransportCompanyLicense, "Approve GeneralCargo");

        // Golden Rule (Scenario 10 & 11): OperationalWithActiveLicense unlocked immediately; ONLY GeneralCargo is eligible!
        using (var gateScope = _factory.Services.CreateScope())
        {
            var eligSvc = gateScope.ServiceProvider.GetRequiredService<ITransportCompanyOperationalEligibilityService>();
            var elig = (await eligSvc.EvaluateMyEligibilityAsync(userId)).Value!;
            Assert.Equal(TransportCompanyAccountVerificationStatus.OperationalWithActiveLicense, elig.AccountVerificationStatus);
            Assert.True(elig.Activities.Single(a => a.ActivityKind == TransportCompanyActivityKind.GeneralCargo).IsOperationallyEligible);
            Assert.False(elig.Activities.Single(a => a.ActivityKind == TransportCompanyActivityKind.Containers).IsOperationallyEligible);
            Assert.False(elig.Activities.Single(a => a.ActivityKind == TransportCompanyActivityKind.HazardousMaterials).IsOperationallyEligible);
        }

        // Scenarios 12, 13, 14: Submit Containers -> ActionRequired -> FinalRejected => GeneralCargo & AccountVerificationStatus remain unaffected!
        var cDraft = JsonDocument.Parse(await (await client.GetAsync("/api/user-management/transport-companies/me/draft/licenses/Containers")).Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        await client.PutAsJsonAsync("/api/user-management/transport-companies/me/draft/licenses/Containers", new
        {
            expectedEditVersion = cDraft.GetProperty("editVersion").GetInt32(),
            transportLicenseNumber = "LIC-CONT-702",
            geographicScopeType = 2,
            authorizedGovernorates = new[] { "Aden" },
            effectiveFrom = today,
            effectiveTo = today.AddDays(180),
            isIndefinite = false,
            officialDocumentExpiryDate = today.AddDays(180),
            transportLicenseDocumentId = doc2
        });
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync("/api/user-management/transport-companies/me/draft/licenses/Containers/submit", null)).StatusCode);

        // Scenario 12: Containers under review does NOT drop company status
        var eligUnderReview = JsonDocument.Parse(await (await client.GetAsync("/api/user-management/transport-companies/me/eligibility")).Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        Assert.Equal("OperationalWithActiveLicense", eligUnderReview.GetProperty("accountVerificationStatus").GetString());

        // Scenario 13: ActionRequired on Containers does NOT drop company status
        await RejectLatestCaseAsync(profileId, DraftSubjectType.TransportCompanyLicense, isFinal: false, "MISSING_STAMP", "Stamp unclear");
        var eligActionReq = JsonDocument.Parse(await (await client.GetAsync("/api/user-management/transport-companies/me/eligibility")).Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        Assert.Equal("OperationalWithActiveLicense", eligActionReq.GetProperty("accountVerificationStatus").GetString());

        // Resubmit and FinalReject Containers (Scenario 14)
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync("/api/user-management/transport-companies/me/draft/licenses/Containers/submit", null)).StatusCode);
        await RejectLatestCaseAsync(profileId, DraftSubjectType.TransportCompanyLicense, isFinal: true, "FINAL_REJECTION", "Containers permit invalid");

        var eligFinalRej = JsonDocument.Parse(await (await client.GetAsync("/api/user-management/transport-companies/me/eligibility")).Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        Assert.Equal("OperationalWithActiveLicense", eligFinalRej.GetProperty("accountVerificationStatus").GetString());

        // Scenario 15: Start Cycle 2 for Containers with dense cycle numbering (CycleNumber = 2)
        var newCycleResp = await client.PostAsync("/api/user-management/transport-companies/me/draft/licenses/Containers/new-cycle", null);
        Assert.Equal(HttpStatusCode.OK, newCycleResp.StatusCode);
        var c2 = JsonDocument.Parse(await newCycleResp.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        Assert.Equal(2, c2.GetProperty("cycleNumber").GetInt32());
    }

    [Fact]
    public async Task Scenario17_18_19_EarlyRenewal_PreservesActiveV1_Then_ReadRepairPromotesV2OnExpiry()
    {
        var (client, userId, profileId, _) = await RegisterAndLoginCompanyAsync("Early Renewal Co");
        await CompleteIdentityAndFoundationAsync(client, userId, profileId, "Early Renewal Co");
        await client.PostAsJsonAsync("/api/user-management/transport-companies/activities", new { activityKinds = new[] { 1 } });

        var today = YemenCalendarTimeProvider.TodayInYemen;
        var doc1 = await UploadCompanyDocAsync(client, "v1.pdf");
        var doc2 = await UploadCompanyDocAsync(client, "v2.pdf");

        var d1 = JsonDocument.Parse(await (await client.GetAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo")).Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        await client.PutAsJsonAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo", new
        {
            expectedEditVersion = d1.GetProperty("editVersion").GetInt32(),
            transportLicenseNumber = "LIC-REN-V1",
            geographicScopeType = 1,
            authorizedGovernorates = new[] { "Sanaa" },
            effectiveFrom = today.AddDays(-10),
            effectiveTo = today.AddDays(5),
            isIndefinite = false,
            officialDocumentExpiryDate = today.AddDays(5),
            transportLicenseDocumentId = doc1
        });
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo/submit", null)).StatusCode);
        await ApproveLatestCaseAsync(profileId, DraftSubjectType.TransportCompanyLicense, "Approve V1");

        // Early renewal: V2 starts on T2 + 1 (no overlap!)
        var renewResp = await client.PostAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo/renew", null);
        Assert.Equal(HttpStatusCode.OK, renewResp.StatusCode);
        var d2 = JsonDocument.Parse(await renewResp.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        Assert.Equal(2, d2.GetProperty("cycleNumber").GetInt32());

        await client.PutAsJsonAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo", new
        {
            expectedEditVersion = d2.GetProperty("editVersion").GetInt32(),
            transportLicenseNumber = "LIC-REN-V2",
            geographicScopeType = 1,
            authorizedGovernorates = new[] { "Sanaa" },
            effectiveFrom = today.AddDays(6),
            effectiveTo = today.AddDays(365),
            isIndefinite = false,
            officialDocumentExpiryDate = today.AddDays(365),
            transportLicenseDocumentId = doc2
        });
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo/submit", null)).StatusCode);
        await ApproveLatestCaseAsync(profileId, DraftSubjectType.TransportCompanyLicense, "Approve Early Renewal V2");

        // Scenario 17 & 18: ActiveEffectiveVersionId MUST still be V1 while LatestApprovedVersionId is V2
        Guid v1Id;
        Guid v2Id;
        Guid licId;
        using (var scope = _factory.Services.CreateScope())
        {
            var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var lic = await userDb.TransportCompanyLicenses.AsNoTracking()
                .Include(l => l.Versions)
                .SingleAsync(l => l.TransportCompanyProfileId == profileId && l.ActivityKind == TransportCompanyActivityKind.GeneralCargo);
            licId = lic.Id;
            v1Id = lic.Versions.Single(v => v.VersionNumber == 1).Id;
            v2Id = lic.Versions.Single(v => v.VersionNumber == 2).Id;

            Assert.Equal(v1Id, lic.ActiveEffectiveVersionId);
            Assert.Equal(v2Id, lic.LatestApprovedVersionId);

            // Simulate calendar advance: V1 expired yesterday and V2 starts today while cached pointer still points to V1
            await userDb.Database.ExecuteSqlInterpolatedAsync(
                $"UPDATE user_management.transport_company_license_versions SET effective_to = {today.AddDays(-1)} WHERE id = {v1Id}");
            await userDb.Database.ExecuteSqlInterpolatedAsync(
                $"UPDATE user_management.transport_company_license_versions SET effective_from = {today} WHERE id = {v2Id}");
        }

        // Scenario 19: SSOT + Read-Repair advances ActiveEffectiveVersionId from stale V1 to V2 automatically
        var eligResp = await client.GetAsync("/api/user-management/transport-companies/me/eligibility");
        Assert.Equal(HttpStatusCode.OK, eligResp.StatusCode);

        using (var verifyScope = _factory.Services.CreateScope())
        {
            var userDb = verifyScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var repairedLic = await userDb.TransportCompanyLicenses.AsNoTracking().SingleAsync(l => l.Id == licId);
            Assert.Equal(v2Id, repairedLic.ActiveEffectiveVersionId);
        }
    }

    [Fact]
    public async Task Scenario22_23_27_ConcurrentSuspendBlocksPromotion_GaplessRollback_And_PessimisticLockRace()
    {
        var (client, userId, profileId, _) = await RegisterAndLoginCompanyAsync("Concurrency Co");
        await CompleteIdentityAndFoundationAsync(client, userId, profileId, "Concurrency Co");
        await client.PostAsJsonAsync("/api/user-management/transport-companies/activities", new { activityKinds = new[] { 1, 2 } });

        var today = YemenCalendarTimeProvider.TodayInYemen;
        var doc1 = await UploadCompanyDocAsync(client, "c22_v1.pdf");
        var doc2 = await UploadCompanyDocAsync(client, "c22_v2.pdf");

        // Approve V1 for GeneralCargo
        var d1 = JsonDocument.Parse(await (await client.GetAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo")).Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        await client.PutAsJsonAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo", new
        {
            expectedEditVersion = d1.GetProperty("editVersion").GetInt32(),
            transportLicenseNumber = "LIC-22-V1",
            geographicScopeType = 1,
            authorizedGovernorates = new[] { "Sanaa" },
            effectiveFrom = today,
            effectiveTo = today.AddDays(10),
            isIndefinite = false,
            officialDocumentExpiryDate = today.AddDays(10),
            transportLicenseDocumentId = doc1
        });
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo/submit", null)).StatusCode);
        await ApproveLatestCaseAsync(profileId, DraftSubjectType.TransportCompanyLicense, "Approve V1");

        // Submit early renewal Cycle 2
        var r2 = JsonDocument.Parse(await (await client.PostAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo/renew", null)).Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        await client.PutAsJsonAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo", new
        {
            expectedEditVersion = r2.GetProperty("editVersion").GetInt32(),
            transportLicenseNumber = "LIC-22-V2",
            geographicScopeType = 1,
            authorizedGovernorates = new[] { "Sanaa" },
            effectiveFrom = today.AddDays(11),
            effectiveTo = today.AddDays(100),
            isIndefinite = false,
            officialDocumentExpiryDate = today.AddDays(100),
            transportLicenseDocumentId = doc2
        });
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo/submit", null)).StatusCode);

        // Scenario 22: Admin suspends license BEFORE coordinator approves renewal -> Promotion refuses & keeps Suspended
        using (var scope = _factory.Services.CreateScope())
        {
            var govCoord = scope.ServiceProvider.GetRequiredService<ITransportCompanyGovernanceCoordinator>();
            var susp = await govCoord.SuspendActivityLicenseAsync(new TransportCompanyActivityGovernanceRequest(
                profileId, TransportCompanyActivityKind.GeneralCargo.ToString(), Guid.NewGuid(), "Concurrent suspension", DateTimeOffset.UtcNow));
            Assert.True(susp.Succeeded);

            var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
            var claimSvc = scope.ServiceProvider.GetRequiredService<IVerificationClaimService>();
            var decisionSvc = scope.ServiceProvider.GetRequiredService<IVerificationDecisionService>();
            var vCase = await adminDb.VerificationCases.OrderByDescending(c => c.SubmittedAtUtc)
                .FirstAsync(c => c.UserProfileId == profileId && c.DraftSubjectType == DraftSubjectType.TransportCompanyLicense);
            var revId = Guid.NewGuid();
            var claim = await claimSvc.ClaimCaseAsync(vCase.Id, revId, "Rev22");
            var res = await decisionSvc.ApproveCaseAsync(vCase.Id, claim.ClaimId, revId, "Rev22", new ApproveVerificationCaseRequest("Try approve after suspend"));
            Assert.Equal(VerificationProcessingStatus.PromotionFailed, res.ProcessingStatus);

            var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var lic = await userDb.TransportCompanyLicenses.AsNoTracking()
                .Include(l => l.Versions)
                .SingleAsync(l => l.TransportCompanyProfileId == profileId && l.ActivityKind == TransportCompanyActivityKind.GeneralCargo && l.IsCurrent);
            Assert.Equal(TransportCompanyAuthorizationStatus.Suspended, lic.AuthorizationStatus);
            Assert.Single(lic.Versions); // Renewal V2 was NOT promoted

            var gate = scope.ServiceProvider.GetRequiredService<ITransportCompanyOperationalGate>();
            var gateRes = await gate.EvaluateOperationalGateAsync(userId, "GeneralCargo");
            Assert.False(gateRes.IsEligible);
            Assert.Equal(403, gateRes.StatusCode);
        }

        // Scenario 23: Gapless Rollback Guarantee on RefrigeratedFrozen cycle numbering
        using (var rollbackScope = _factory.Services.CreateScope())
        {
            var userDb = rollbackScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            await using var tx = await userDb.Database.BeginTransactionAsync();
            await userDb.Database.ExecuteSqlInterpolatedAsync(
                $"SELECT user_profile_id FROM user_management.transport_company_profiles WHERE user_profile_id = {profileId} FOR UPDATE");
            var maxCycle = await userDb.TransportCompanyLicenseDrafts
                .Where(d => d.TransportCompanyProfileId == profileId && d.ActivityKind == TransportCompanyActivityKind.RefrigeratedFrozen)
                .MaxAsync(d => (int?)d.CycleNumber) ?? 0;
            Assert.Equal(0, maxCycle);
            userDb.TransportCompanyLicenseDrafts.Add(new TransportCompanyLicenseDraft
            {
                Id = Guid.NewGuid(),
                TransportCompanyProfileId = profileId,
                ActivityKind = TransportCompanyActivityKind.RefrigeratedFrozen,
                CycleNumber = maxCycle + 1,
                DraftStatus = TransportCompanyDraftStatus.Draft
            });
            await userDb.SaveChangesAsync();
            await tx.RollbackAsync();
        }

        // Scenario 27: Two parallel StartNewLicenseCycleAsync calls -> exact CycleNumber = 1 (gapless!), one succeeds, one returns 409 OPEN_DRAFT_EXISTS
        var t1 = Task.Run(async () =>
        {
            using var s = _factory.Services.CreateScope();
            return await s.ServiceProvider.GetRequiredService<ITransportCompanyLicenseDraftService>()
                .StartNewLicenseCycleAsync(userId, TransportCompanyActivityKind.RefrigeratedFrozen);
        });
        var t2 = Task.Run(async () =>
        {
            using var s = _factory.Services.CreateScope();
            return await s.ServiceProvider.GetRequiredService<ITransportCompanyLicenseDraftService>()
                .StartNewLicenseCycleAsync(userId, TransportCompanyActivityKind.RefrigeratedFrozen);
        });
        var results = await Task.WhenAll(t1, t2);
        var succeeded = Assert.Single(results, r => r.Succeeded);
        var conflicted = Assert.Single(results, r => !r.Succeeded);
        Assert.Equal(1, succeeded.Value!.CycleNumber);
        Assert.Equal(409, conflicted.StatusCode);
    }

    [Fact]
    public async Task Scenario16_28_29_31_DbConstraints_ActionRequiredProgressiveSave_And_ApprovedImmutability()
    {
        var (client, userId, profileId, _) = await RegisterAndLoginCompanyAsync("Constraints Co");
        await CompleteIdentityAndFoundationAsync(client, userId, profileId, "Constraints Co");
        await client.PostAsJsonAsync("/api/user-management/transport-companies/activities", new { activityKinds = new[] { 1 } });

        var today = YemenCalendarTimeProvider.TodayInYemen;
        var doc1 = await UploadCompanyDocAsync(client, "const1.pdf");

        // Scenario 28: Progressive save in Draft = 1 with null dates succeeds in PostgreSQL
        var d1 = JsonDocument.Parse(await (await client.GetAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo")).Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        var draftId = d1.GetProperty("id").GetGuid();
        var putIncomplete = await client.PutAsJsonAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo", new
        {
            expectedEditVersion = d1.GetProperty("editVersion").GetInt32(),
            transportLicenseNumber = "LIC-INC-01",
            geographicScopeType = 1,
            isIndefinite = false
        });
        Assert.Equal(HttpStatusCode.OK, putIncomplete.StatusCode);

        // Scenario 28: Direct SQL forcing Submitted = 2 with incomplete dates fails chk_company_license_draft_validity_consistency (23514)
        // AND Scenario 16: Inserting a second open draft fails uq_single_open_company_license_draft (23505)
        using (var dbScope = _factory.Services.CreateScope())
        {
            var userDb = dbScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var checkEx = await Assert.ThrowsAsync<PostgresException>(() =>
                userDb.Database.ExecuteSqlInterpolatedAsync(
                    $"UPDATE user_management.transport_company_license_drafts SET draft_status = 2 WHERE id = {draftId}"));
            Assert.Equal("23514", checkEx.SqlState);

            var dupEx = await Assert.ThrowsAsync<PostgresException>(() =>
                userDb.Database.ExecuteSqlInterpolatedAsync($@"
                    INSERT INTO user_management.transport_company_license_drafts
                    (id, transport_company_profile_id, activity_kind, cycle_number, edit_version, draft_status, is_indefinite, created_at_utc, updated_at_utc)
                    VALUES ({Guid.NewGuid()}, {profileId}, 1, 2, 1, 1, false, NOW(), NOW())"));
            Assert.Equal("23505", dupEx.SqlState);
        }

        // Complete & submit -> ActionRequired (Scenario 29)
        var afterPut = JsonDocument.Parse(await putIncomplete.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        await client.PutAsJsonAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo", new
        {
            expectedEditVersion = afterPut.GetProperty("editVersion").GetInt32(),
            transportLicenseNumber = "LIC-29-01",
            geographicScopeType = 1,
            authorizedGovernorates = new[] { "Sanaa" },
            effectiveFrom = today,
            effectiveTo = today.AddDays(90),
            isIndefinite = false,
            officialDocumentExpiryDate = today.AddDays(90),
            transportLicenseDocumentId = doc1
        });
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo/submit", null)).StatusCode);
        await RejectLatestCaseAsync(profileId, DraftSubjectType.TransportCompanyLicense, isFinal: false, "FIX_DATES", "Verify official expiry");

        // Scenario 29: ActionRequired allows partial progressive PUT and clears officialDocumentExpiryDate, while submit blocks incomplete, then complete submit succeeds
        using (var clearScope = _factory.Services.CreateScope())
        {
            var userDb = clearScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            await userDb.Database.ExecuteSqlInterpolatedAsync(
                $"UPDATE user_management.transport_company_license_drafts SET official_document_expiry_date = NULL WHERE id = {draftId}");
        }

        var dAction = JsonDocument.Parse(await (await client.GetAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo")).Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        Assert.Equal("ActionRequired", dAction.GetProperty("draftStatus").GetString());

        var progPut = await client.PutAsJsonAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo", new
        {
            expectedEditVersion = dAction.GetProperty("editVersion").GetInt32(),
            transportLicenseNumber = "LIC-29-02",
            geographicScopeType = 1,
            isIndefinite = false
        });
        Assert.Equal(HttpStatusCode.OK, progPut.StatusCode);

        // Resubmit before filling OfficialDocumentExpiryDate -> 400 LICENSE_INCOMPLETE
        var blockedSubmit = await client.PostAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo/submit", null);
        Assert.Equal(HttpStatusCode.BadRequest, blockedSubmit.StatusCode);

        // Complete & resubmit -> Submitted -> Approve (Scenario 31: Approved draft cannot be edited via API)
        var afterProg = JsonDocument.Parse(await progPut.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        await client.PutAsJsonAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo", new
        {
            expectedEditVersion = afterProg.GetProperty("editVersion").GetInt32(),
            transportLicenseNumber = "LIC-29-02",
            geographicScopeType = 1,
            authorizedGovernorates = new[] { "Sanaa" },
            effectiveFrom = today,
            effectiveTo = today.AddDays(90),
            isIndefinite = false,
            officialDocumentExpiryDate = today.AddDays(90),
            transportLicenseDocumentId = doc1
        });
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo/submit", null)).StatusCode);
        await ApproveLatestCaseAsync(profileId, DraftSubjectType.TransportCompanyLicense, "Approved Scenario 31");

        var approvedEdit = await client.PutAsJsonAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo", new
        {
            expectedEditVersion = afterProg.GetProperty("editVersion").GetInt32() + 1,
            transportLicenseNumber = "MUTATE-APPROVED",
            geographicScopeType = 1,
            isIndefinite = false
        });
        Assert.Equal(HttpStatusCode.Conflict, approvedEdit.StatusCode);
    }

    [Fact]
    public async Task Scenario32_to_39_DocumentChainOfCustody_MultiDoc_FreezeActiveOnly_Restrict_Worm_And_LegacyCheck()
    {
        var (client, userId, profileId, _) = await RegisterAndLoginCompanyAsync("Doc Custody Co");
        await CompleteIdentityAndFoundationAsync(client, userId, profileId, "Doc Custody Co");
        await client.PostAsJsonAsync("/api/user-management/transport-companies/activities", new { activityKinds = new[] { 1, 2 } });

        // Scenario 37: WORM - uploading twice with identical filename creates 2 distinct GUIDs & physical paths without overwriting D1
        var bytes1 = CreateValidPdfBytes("branch-mistake-d1");
        var bytes2 = CreateValidPdfBytes("correct-certificate-d2");
        var d1Id = await UploadCompanyDocAsync(client, "certificate.pdf", bytes1);
        var d2Id = await UploadCompanyDocAsync(client, "certificate.pdf", bytes2);
        Assert.NotEqual(d1Id, d2Id);

        using (var storageScope = _factory.Services.CreateScope())
        {
            var userDb = storageScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var storageEngine = storageScope.ServiceProvider.GetRequiredService<IPhysicalStorageEngine>();
            var doc1Entity = await userDb.VerificationDocuments.AsNoTracking().SingleAsync(d => d.Id == d1Id);
            var doc2Entity = await userDb.VerificationDocuments.AsNoTracking().SingleAsync(d => d.Id == d2Id);
            Assert.NotEqual(doc1Entity.StoragePath, doc2Entity.StoragePath);
            Assert.NotEqual(doc1Entity.Sha256Checksum, doc2Entity.Sha256Checksum);
            Assert.True(await storageEngine.FileExistsAsync(doc1Entity.StoragePath));
            Assert.True(await storageEngine.FileExistsAsync(doc2Entity.StoragePath));
        }

        var today = YemenCalendarTimeProvider.TodayInYemen;
        var draftGet = JsonDocument.Parse(await (await client.GetAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo")).Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        var draftId = draftGet.GetProperty("id").GetGuid();

        // Scenario 33 & 39: Attach mistaken D1, then replace with D2 -> both stay in draft_documents (D1 IsCurrentCertificate=false)
        var put1 = await client.PutAsJsonAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo", new
        {
            expectedEditVersion = draftGet.GetProperty("editVersion").GetInt32(),
            transportLicenseNumber = "LIC-DOC-33",
            geographicScopeType = 1,
            authorizedGovernorates = new[] { "Sanaa" },
            effectiveFrom = today,
            effectiveTo = today.AddDays(60),
            isIndefinite = false,
            officialDocumentExpiryDate = today.AddDays(60),
            transportLicenseDocumentId = d1Id
        });
        var verAfter1 = JsonDocument.Parse(await put1.Content.ReadAsStringAsync()).RootElement.GetProperty("data").GetProperty("editVersion").GetInt32();

        var put2 = await client.PutAsJsonAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo", new
        {
            expectedEditVersion = verAfter1,
            transportLicenseNumber = "LIC-DOC-33",
            geographicScopeType = 1,
            authorizedGovernorates = new[] { "Sanaa" },
            effectiveFrom = today,
            effectiveTo = today.AddDays(60),
            isIndefinite = false,
            officialDocumentExpiryDate = today.AddDays(60),
            transportLicenseDocumentId = d2Id
        });
        Assert.Equal(HttpStatusCode.OK, put2.StatusCode);

        // Scenario 34: Multi-document support (OperationalEndorsement + SupplementaryDocument active alongside single PrimaryCertificate)
        var d3Id = await UploadCompanyDocAsync(client, "endorsement_d3.pdf", CreateValidPdfBytes("endorsement-d3"));
        using (var multiDocScope = _factory.Services.CreateScope())
        {
            var userDb = multiDocScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            userDb.TransportCompanyLicenseDraftDocuments.Add(new TransportCompanyLicenseDraftDocument
            {
                Id = Guid.NewGuid(),
                LicenseDraftId = draftId,
                DocumentId = d3Id,
                DocumentRole = LicenseDocumentRole.OperationalEndorsement,
                IsCurrentCertificate = true,
                UploadedAtUtc = DateTimeOffset.UtcNow
            });
            await userDb.SaveChangesAsync();

            var draftDocs = await userDb.TransportCompanyLicenseDraftDocuments.AsNoTracking()
                .Where(dd => dd.LicenseDraftId == draftId)
                .ToListAsync();
            Assert.Equal(3, draftDocs.Count);
            Assert.Single(draftDocs, dd => dd.DocumentId == d1Id && !dd.IsCurrentCertificate);
            Assert.Single(draftDocs, dd => dd.DocumentId == d2Id && dd.IsCurrentCertificate && dd.SupersededDocumentId == d1Id);
            Assert.Single(draftDocs, dd => dd.DocumentId == d3Id && dd.DocumentRole == LicenseDocumentRole.OperationalEndorsement && dd.IsCurrentCertificate);
        }

        // Submit & Approve -> Scenario 35: Freeze ONLY active docs (D2, D3) into version_documents, excluding superseded D1!
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync("/api/user-management/transport-companies/me/draft/licenses/GeneralCargo/submit", null)).StatusCode);
        await ApproveLatestCaseAsync(profileId, DraftSubjectType.TransportCompanyLicense, "Approve multi-doc freeze");

        using (var verifyScope = _factory.Services.CreateScope())
        {
            var userDb = verifyScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var version = await userDb.TransportCompanyLicenseVersions.AsNoTracking()
                .SingleAsync(v => v.SourceDraftId == draftId);
            var frozenDocs = await userDb.TransportCompanyLicenseVersionDocuments.AsNoTracking()
                .Where(vd => vd.LicenseVersionId == version.Id)
                .ToListAsync();

            Assert.Equal(2, frozenDocs.Count);
            Assert.Contains(frozenDocs, vd => vd.DocumentId == d2Id);
            Assert.Contains(frozenDocs, vd => vd.DocumentId == d3Id);
            Assert.DoesNotContain(frozenDocs, vd => vd.DocumentId == d1Id);

            // Scenarios 32 & 36: ON DELETE RESTRICT blocks deleting BOTH superseded historical D1 (in draft_documents) and frozen D2 (in version_documents)
            var del1 = await Assert.ThrowsAsync<PostgresException>(() =>
                userDb.Database.ExecuteSqlInterpolatedAsync(
                    $"DELETE FROM user_management.verification_documents WHERE id = {d1Id}"));
            Assert.Equal("23503", del1.SqlState);

            var del2 = await Assert.ThrowsAsync<PostgresException>(() =>
                userDb.Database.ExecuteSqlInterpolatedAsync(
                    $"DELETE FROM user_management.verification_documents WHERE id = {d2Id}"));
            Assert.Equal("23503", del2.SqlState);
        }

        // Scenario 38: Cycle 1 FinalRejected vs Cycle 2 document isolation on RefrigeratedFrozen
        var rDraft1 = JsonDocument.Parse(await (await client.GetAsync("/api/user-management/transport-companies/me/draft/licenses/RefrigeratedFrozen")).Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        var cycle1DraftId = rDraft1.GetProperty("id").GetGuid();
        var c1DocId = await UploadCompanyDocAsync(client, "ref_c1.pdf", CreateValidPdfBytes("ref-c1"));
        await client.PutAsJsonAsync("/api/user-management/transport-companies/me/draft/licenses/RefrigeratedFrozen", new
        {
            expectedEditVersion = rDraft1.GetProperty("editVersion").GetInt32(),
            transportLicenseNumber = "LIC-REF-C1",
            geographicScopeType = 1,
            authorizedGovernorates = new[] { "Aden" },
            effectiveFrom = today,
            effectiveTo = today.AddDays(60),
            isIndefinite = false,
            officialDocumentExpiryDate = today.AddDays(60),
            transportLicenseDocumentId = c1DocId
        });
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync("/api/user-management/transport-companies/me/draft/licenses/RefrigeratedFrozen/submit", null)).StatusCode);
        await RejectLatestCaseAsync(profileId, DraftSubjectType.TransportCompanyLicense, isFinal: true, "FINAL_REJECTION", "Cycle 1 final rejection");

        var rDraft2 = JsonDocument.Parse(await (await client.PostAsync("/api/user-management/transport-companies/me/draft/licenses/RefrigeratedFrozen/new-cycle", null)).Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        var cycle2DraftId = rDraft2.GetProperty("id").GetGuid();
        var c2DocId = await UploadCompanyDocAsync(client, "ref_c2.pdf", CreateValidPdfBytes("ref-c2"));
        await client.PutAsJsonAsync("/api/user-management/transport-companies/me/draft/licenses/RefrigeratedFrozen", new
        {
            expectedEditVersion = rDraft2.GetProperty("editVersion").GetInt32(),
            transportLicenseNumber = "LIC-REF-C2",
            geographicScopeType = 1,
            authorizedGovernorates = new[] { "Aden" },
            effectiveFrom = today,
            effectiveTo = today.AddDays(90),
            isIndefinite = false,
            officialDocumentExpiryDate = today.AddDays(90),
            transportLicenseDocumentId = c2DocId
        });

        using (var isoScope = _factory.Services.CreateScope())
        {
            var userDb = isoScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var c1Docs = await userDb.TransportCompanyLicenseDraftDocuments.AsNoTracking().Where(x => x.LicenseDraftId == cycle1DraftId).ToListAsync();
            var c2Docs = await userDb.TransportCompanyLicenseDraftDocuments.AsNoTracking().Where(x => x.LicenseDraftId == cycle2DraftId).ToListAsync();
            Assert.Single(c1Docs, x => x.DocumentId == c1DocId);
            Assert.Single(c2Docs, x => x.DocumentId == c2DocId);
            Assert.DoesNotContain(c2Docs, x => x.DocumentId == c1DocId);

            // Plan Legacy Rule: pre-existing is_legacy_record = true rows NEVER grant operational eligibility
            var legacyUserId = await userDb.TransportCompanyLicenseVersions
                .AsNoTracking()
                .Where(v => v.IsLegacyRecord && v.IsCurrent)
                .Join(userDb.UserProfiles.AsNoTracking(), v => v.TransportCompanyProfileId, p => p.Id, (v, p) => (Guid?)p.UserId)
                .FirstOrDefaultAsync();

            if (legacyUserId.HasValue)
            {
                var eligSvc = isoScope.ServiceProvider.GetRequiredService<ITransportCompanyOperationalEligibilityService>();
                var legacyElig = await eligSvc.EvaluateMyEligibilityAsync(legacyUserId.Value);
                if (legacyElig.Succeeded && legacyElig.Value is not null)
                {
                    var onlyLegacyVersions = await userDb.TransportCompanyLicenseVersions
                        .AsNoTracking()
                        .Where(v => v.TransportCompanyProfileId == legacyElig.Value.TransportCompanyProfileId && v.IsCurrent)
                        .AllAsync(v => v.IsLegacyRecord);
                    if (onlyLegacyVersions)
                    {
                        Assert.All(legacyElig.Value.Activities, a => Assert.False(a.IsOperationallyEligible));
                    }
                }
            }
        }
    }
}

