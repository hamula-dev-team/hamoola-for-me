using System.Data;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Dapper;
using Hamoola.Modules.Verification.Domain;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Xunit;

namespace Hamoola.IntegrationTests;

public sealed class VerificationApplicantHttpIntegrationTests
{
    private static MultipartFormDataContent BuildPersonalIdForm(
        string idNumber,
        DateOnly dateOfBirth,
        byte salt = 1)
    {
        var form = new MultipartFormDataContent();
        form.Add(new StringContent("خالد"), "firstName");
        form.Add(new StringContent("أحمد"), "secondName");
        form.Add(new StringContent("سالم"), "thirdName");
        form.Add(new StringContent("اليافعي"), "lastName");
        form.Add(new StringContent("YE"), "nationalityCode");
        form.Add(new StringContent(idNumber), "idNumber");
        form.Add(new StringContent("الأحوال المدنية"), "idIssuingAuthority");
        form.Add(new StringContent("2022-01-10"), "idIssueDate");
        form.Add(new StringContent("2032-01-10"), "idExpiryDate");
        form.Add(new StringContent("عدن"), "placeOfBirth");
        form.Add(new StringContent(dateOfBirth.ToString("yyyy-MM-dd")), "dateOfBirth");

        AddFile(form, "idFront", "front.jpg", "image/jpeg", IntegrationTestHarness.CreateValidJpegBytes((byte)(salt + 1)));
        AddFile(form, "idBack", "back.jpg", "image/jpeg", IntegrationTestHarness.CreateValidJpegBytes((byte)(salt + 2)));
        AddFile(form, "selfieWithId", "selfie.jpg", "image/jpeg", IntegrationTestHarness.CreateValidJpegBytes((byte)(salt + 3)));
        return form;
    }

    private static void AddFile(MultipartFormDataContent form, string field, string fileName, string mimeType, byte[] bytes)
    {
        var content = new ByteArrayContent(bytes);
        content.Headers.ContentType = new MediaTypeHeaderValue(mimeType);
        form.Add(content, field, fileName);
    }

    [Fact]
    public async Task VER_APP_01_PersonalIdAndCompanyUpgradeFlow_SucceedsEndToEnd()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-ver-app01-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        WebApplication? app = null;
        NpgsqlDataSource? ds = null;
        Guid userId = Guid.Empty, accountId = Guid.Empty;

        try
        {
            var (startedApp, client) = await IntegrationTestHarness.StartFullTestServerAsync(tempRoot, ct);
            app = startedApp;
            using var _ = client;
            ds = app.Services.GetRequiredService<NpgsqlDataSource>();

            (userId, accountId) = await IntegrationTestHarness.SeedExternalUserAsync(
                ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "UNVERIFIED", ct);

            var shipperJwt = IntegrationTestHarness.IssueExternalJwt(app.Services, 
                userId, accountId, "SHIPPER", "SHIPPER_INDIVIDUAL", "SHIPPER_WEB", "UNVERIFIED");
            var superAdminJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, IntegrationTestHarness.SuperAdminStaffId, "HML-EMP-001", "EXECUTIVE", true, ["SUPER_ADMIN"]);

            // 1. Initial /personal-id/me -> no request yet
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", shipperJwt);
            var meBefore = await client.GetAsync("/api/v1/verification/personal-id/me", ct);
            Assert.Equal(HttpStatusCode.OK, meBefore.StatusCode);

            // 2. Submit personal ID
            var idNum = $"ID-{Random.Shared.Next(1000000, 9999999)}";
            using var pidForm = BuildPersonalIdForm(idNum, new DateOnly(1994, 5, 10));
            var pidSubmit = await client.PostAsync("/api/v1/verification/personal-id/submit", pidForm, ct);
            Assert.Equal(HttpStatusCode.OK, pidSubmit.StatusCode);

            Guid requestId;
            using (var doc = JsonDocument.Parse(await pidSubmit.Content.ReadAsStringAsync(ct)))
            {
                var data = doc.RootElement.GetProperty("data");
                requestId = data.GetProperty("requestId").GetGuid();
                Assert.Equal("SUBMITTED", data.GetProperty("status").GetString());
            }

            // 3. SuperAdmin picks & approves PERSONAL_ID
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", superAdminJwt);
            var pickRes = await client.PostAsync($"/api/v1/verification/admin/requests/{requestId}/pick", null, ct);
            Assert.Equal(HttpStatusCode.OK, pickRes.StatusCode);

            var decideRes = await client.PostAsJsonAsync(
                $"/api/v1/verification/admin/requests/{requestId}/decide",
                new
                {
                    sectionDecisions = new[]
                    {
                        new { sectionType = "PERSONAL_ID", decision = "APPROVE" }
                    }
                },
                ct);
            Assert.Equal(HttpStatusCode.OK, decideRes.StatusCode);

            // 4. Shipper checks /personal-id/me and /company/me
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", shipperJwt);
            var pidMeAfter = await client.GetAsync("/api/v1/verification/personal-id/me", ct);
            Assert.Equal(HttpStatusCode.OK, pidMeAfter.StatusCode);
            using (var doc = JsonDocument.Parse(await pidMeAfter.Content.ReadAsStringAsync(ct)))
            {
                Assert.Equal("APPROVED", doc.RootElement.GetProperty("data").GetProperty("status").GetString());
            }

            var compMeBefore = await client.GetAsync("/api/v1/verification/company/me", ct);
            Assert.Equal(HttpStatusCode.OK, compMeBefore.StatusCode);

            // 5. Shipper submits /company/submit upgrade
            using var compForm = new MultipartFormDataContent();
            compForm.Add(new StringContent("شركة حمولة التجارية"), "enterpriseName");
            compForm.Add(new StringContent($"CR-{Random.Shared.Next(100000, 999999)}"), "commercialRegistrationNumber");
            compForm.Add(new StringContent("2030-06-30"), "crExpiryDate");
            AddFile(compForm, "crPdf", "cr.pdf", "application/pdf", IntegrationTestHarness.CreateValidPdfBytes(10));
            AddFile(compForm, "taxCard", "tax.jpg", "image/jpeg", IntegrationTestHarness.CreateValidJpegBytes(11));

            var compSubmit = await client.PostAsync("/api/v1/verification/company/submit", compForm, ct);
            Assert.Equal(HttpStatusCode.OK, compSubmit.StatusCode);

            Guid companyRequestId;
            using (var doc = JsonDocument.Parse(await compSubmit.Content.ReadAsStringAsync(ct)))
            {
                companyRequestId = doc.RootElement.GetProperty("data").GetProperty("requestId").GetGuid();
            }

            // 6. SuperAdmin picks & approves COMPANY
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", superAdminJwt);
            var pickComp = await client.PostAsync($"/api/v1/verification/admin/requests/{companyRequestId}/pick", null, ct);
            Assert.Equal(HttpStatusCode.OK, pickComp.StatusCode);

            var decideComp = await client.PostAsJsonAsync(
                $"/api/v1/verification/admin/requests/{companyRequestId}/decide",
                new
                {
                    sectionDecisions = new[]
                    {
                        new { sectionType = "COMPANY_DOCS", decision = "APPROVE" }
                    }
                },
                ct);
            Assert.Equal(HttpStatusCode.OK, decideComp.StatusCode);

            // 7. /company/me reflects APPROVED
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", shipperJwt);
            var compMeAfter = await client.GetAsync("/api/v1/verification/company/me", ct);
            Assert.Equal(HttpStatusCode.OK, compMeAfter.StatusCode);
            using (var doc = JsonDocument.Parse(await compMeAfter.Content.ReadAsStringAsync(ct)))
            {
                Assert.Equal("APPROVED", doc.RootElement.GetProperty("data").GetProperty("status").GetString());
            }
        }
        finally
        {
            if (app is not null) await app.DisposeAsync();
            if (ds is not null && userId != Guid.Empty)
            {
                await IntegrationTestHarness.CleanupTestUserGraphAsync(ds, userId, accountId, ct);
            }
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Fact]
    public async Task VER_APP_02_RoleAndDocumentRestrictions_EnforceMatrixOnHttpAndDatabase()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-ver-app02-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        WebApplication? app = null;
        NpgsqlDataSource? ds = null;
        var createdUsers = new List<(Guid UserId, Guid AccountId)>();

        try
        {
            var (startedApp, client) = await IntegrationTestHarness.StartFullTestServerAsync(tempRoot, ct);
            app = startedApp;
            using var _ = client;
            ds = app.Services.GetRequiredService<NpgsqlDataSource>();

            // A) SHIPPER + TRANSPORT_LICENSE -> 400 Verification.Company.Submit.ForbiddenDocument
            var (shipperId, shipperAccId) = await IntegrationTestHarness.SeedExternalUserAsync(
                ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "VERIFIED", ct);
            createdUsers.Add((shipperId, shipperAccId));

            // Seed a personal identity so Company handler doesn't fail on PersonalIdRequired
            await using (var conn = await ds.OpenConnectionAsync(ct))
            {
                var reqId = Guid.CreateVersion7();
                await conn.ExecuteAsync(new CommandDefinition(
                    """
                    INSERT INTO verification.requests (id, user_id, portal_account_id, request_type, status, attempt_number, submitted_at, reviewed_at, reviewed_by_staff_id)
                    VALUES (@ReqId, @UserId, @AccId, 'PERSONAL_ID', 'APPROVED', 1, NOW(), NOW(), @StaffId);
                    INSERT INTO profiles.identities (
                        id, user_id, id_document_type, first_name, second_name, third_name, last_name,
                        nationality_code, id_number, id_issuing_authority, id_issue_date, id_expiry_date,
                        place_of_birth, date_of_birth, source_request_id, approved_by_staff_id
                    ) VALUES (
                        gen_random_uuid(), @UserId, 'NATIONAL_ID', 'اختبار', 'محمد', 'علي', 'الحمولي',
                        'YE', @IdNum, 'الأحوال', DATE '2022-01-01', DATE '2032-01-01',
                        'عدن', DATE '1994-01-01', @ReqId, @StaffId
                    );
                    """,
                    new { ReqId = reqId, UserId = shipperId, AccId = shipperAccId, IdNum = $"SHP-{Random.Shared.Next(100000, 999999)}", StaffId = IntegrationTestHarness.SuperAdminStaffId },
                    cancellationToken: ct));
            }

            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
                "Bearer",
                IntegrationTestHarness.IssueExternalJwt(app.Services, shipperId, shipperAccId, "SHIPPER", "SHIPPER_INDIVIDUAL", "SHIPPER_WEB", "VERIFIED"));
            using var shipperForbiddenForm = new MultipartFormDataContent();
            shipperForbiddenForm.Add(new StringContent("مؤسسة الشاحن"), "enterpriseName");
            shipperForbiddenForm.Add(new StringContent($"CR-{Random.Shared.Next(100000, 999999)}"), "commercialRegistrationNumber");
            shipperForbiddenForm.Add(new StringContent("2030-06-30"), "crExpiryDate");
            AddFile(shipperForbiddenForm, "crPdf", "cr.pdf", "application/pdf", IntegrationTestHarness.CreateValidPdfBytes(1));
            AddFile(shipperForbiddenForm, "taxCard", "tax.jpg", "image/jpeg", IntegrationTestHarness.CreateValidJpegBytes(2));
            AddFile(shipperForbiddenForm, "transportLicense", "tl.pdf", "application/pdf", IntegrationTestHarness.CreateValidPdfBytes(3));

            var shipperResp = await client.PostAsync("/api/v1/verification/company/submit", shipperForbiddenForm, ct);
            Assert.Equal(HttpStatusCode.BadRequest, shipperResp.StatusCode);
            using (var doc = JsonDocument.Parse(await shipperResp.Content.ReadAsStringAsync(ct)))
            {
                Assert.Equal(VerificationErrors.CompanySubmitForbiddenDocument, doc.RootElement.GetProperty("code").GetString());
            }

            // B) FLEET driver + COMMERCIAL_GUARANTEE -> 400 ForbiddenDocument
            var (fleetId, fleetAccId) = await IntegrationTestHarness.SeedExternalUserAsync(
                ds, "DRIVER", "DRIVER_APP", "DRIVER_FLEET", "UNVERIFIED", ct);
            createdUsers.Add((fleetId, fleetAccId));
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
                "Bearer",
                IntegrationTestHarness.IssueExternalJwt(app.Services, fleetId, fleetAccId, "DRIVER", "DRIVER_FLEET", "DRIVER_APP", "UNVERIFIED"));

            using var fleetForm = BuildPersonalIdForm($"FLT-{Random.Shared.Next(100000, 999999)}", new DateOnly(1992, 3, 15), 20);
            fleetForm.Add(new StringContent("FLEET"), "driverType");
            fleetForm.Add(new StringContent($"LIC-{Random.Shared.Next(100000, 999999)}"), "licenseNumber");
            fleetForm.Add(new StringContent("HEAVY_TRANSPORT"), "licenseCategory");
            fleetForm.Add(new StringContent("2030-05-01"), "licenseExpiryDate");
            AddFile(fleetForm, "licenseFront", "lf.jpg", "image/jpeg", IntegrationTestHarness.CreateValidJpegBytes(31));
            AddFile(fleetForm, "licenseBack", "lb.jpg", "image/jpeg", IntegrationTestHarness.CreateValidJpegBytes(32));
            AddFile(fleetForm, "commercialGuarantee", "cg.pdf", "application/pdf", IntegrationTestHarness.CreateValidPdfBytes(33));

            var fleetResp = await client.PostAsync("/api/v1/verification/driver/submit", fleetForm, ct);
            Assert.Equal(HttpStatusCode.BadRequest, fleetResp.StatusCode);
            using (var doc = JsonDocument.Parse(await fleetResp.Content.ReadAsStringAsync(ct)))
            {
                Assert.Equal(VerificationErrors.CompanySubmitForbiddenDocument, doc.RootElement.GetProperty("code").GetString());
            }

            // C) INDEPENDENT driver without COMMERCIAL_GUARANTEE -> 400 MissingDocuments
            var (indepId, indepAccId) = await IntegrationTestHarness.SeedExternalUserAsync(
                ds, "DRIVER", "DRIVER_APP", "DRIVER_INDEPENDENT", "UNVERIFIED", ct);
            createdUsers.Add((indepId, indepAccId));
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
                "Bearer",
                IntegrationTestHarness.IssueExternalJwt(app.Services, indepId, indepAccId, "DRIVER", "DRIVER_INDEPENDENT", "DRIVER_APP", "UNVERIFIED"));

            using var indepForm = BuildPersonalIdForm($"IND-{Random.Shared.Next(100000, 999999)}", new DateOnly(1991, 7, 20), 40);
            indepForm.Add(new StringContent("INDEPENDENT"), "driverType");
            indepForm.Add(new StringContent($"LIC-{Random.Shared.Next(100000, 999999)}"), "licenseNumber");
            indepForm.Add(new StringContent("HEAVY_TRANSPORT"), "licenseCategory");
            indepForm.Add(new StringContent("2030-05-01"), "licenseExpiryDate");
            AddFile(indepForm, "licenseFront", "lf.jpg", "image/jpeg", IntegrationTestHarness.CreateValidJpegBytes(41));
            AddFile(indepForm, "licenseBack", "lb.jpg", "image/jpeg", IntegrationTestHarness.CreateValidJpegBytes(42));

            var indepResp = await client.PostAsync("/api/v1/verification/driver/submit", indepForm, ct);
            Assert.Equal(HttpStatusCode.BadRequest, indepResp.StatusCode);
            using (var doc = JsonDocument.Parse(await indepResp.Content.ReadAsStringAsync(ct)))
            {
                Assert.Equal(VerificationErrors.PersonalIdSubmitMissingDocuments, doc.RootElement.GetProperty("code").GetString());
            }

            // D) PARTNER without TRANSPORT_LICENSE -> 400 TransportLicenseRequired
            var (partnerId, partnerAccId) = await IntegrationTestHarness.SeedExternalUserAsync(
                ds, "PARTNER", "PARTNER_WEB", "TRANSPORT_PARTNER", "UNVERIFIED", ct);
            createdUsers.Add((partnerId, partnerAccId));
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
                "Bearer",
                IntegrationTestHarness.IssueExternalJwt(app.Services, partnerId, partnerAccId, "PARTNER", "TRANSPORT_PARTNER", "PARTNER_WEB", "UNVERIFIED"));

            using var partnerForm = BuildPersonalIdForm($"PRT-{Random.Shared.Next(100000, 999999)}", new DateOnly(1989, 11, 1), 50);
            partnerForm.Add(new StringContent("شركة النقل المحدودة"), "enterpriseName");
            partnerForm.Add(new StringContent($"CR-{Random.Shared.Next(100000, 999999)}"), "commercialRegistrationNumber");
            partnerForm.Add(new StringContent("2030-08-01"), "crExpiryDate");
            partnerForm.Add(new StringContent($"TL-{Random.Shared.Next(100000, 999999)}"), "transportLicenseNumber");
            partnerForm.Add(new StringContent("2030-08-01"), "transportLicenseExpiryDate");
            AddFile(partnerForm, "crPdf", "cr.pdf", "application/pdf", IntegrationTestHarness.CreateValidPdfBytes(51));
            AddFile(partnerForm, "taxCard", "tax.jpg", "image/jpeg", IntegrationTestHarness.CreateValidJpegBytes(52));

            var partnerResp = await client.PostAsync("/api/v1/verification/partner/submit", partnerForm, ct);
            Assert.Equal(HttpStatusCode.BadRequest, partnerResp.StatusCode);
            using (var doc = JsonDocument.Parse(await partnerResp.Content.ReadAsStringAsync(ct)))
            {
                Assert.Equal(VerificationErrors.PartnerSubmitTransportLicenseRequired, doc.RootElement.GetProperty("code").GetString());
            }
        }
        finally
        {
            if (app is not null) await app.DisposeAsync();
            if (ds is not null)
            {
                foreach (var (u, a) in createdUsers)
                {
                    await IntegrationTestHarness.CleanupTestUserGraphAsync(ds, u, a, ct);
                }
            }
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Fact]
    public async Task VER_APP_03_PersonalIdSubmit_Under18Age_Returns400UnderAge()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-ver-app03-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        WebApplication? app = null;
        NpgsqlDataSource? ds = null;
        Guid userId = Guid.Empty, accountId = Guid.Empty;

        try
        {
            var (startedApp, client) = await IntegrationTestHarness.StartFullTestServerAsync(tempRoot, ct);
            app = startedApp;
            using var _ = client;
            ds = app.Services.GetRequiredService<NpgsqlDataSource>();

            (userId, accountId) = await IntegrationTestHarness.SeedExternalUserAsync(
                ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "UNVERIFIED", ct);

            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
                "Bearer",
                IntegrationTestHarness.IssueExternalJwt(app.Services, userId, accountId, "SHIPPER", "SHIPPER_INDIVIDUAL", "SHIPPER_WEB"));

            var under18Dob = DateOnly.FromDateTime(DateTime.UtcNow.AddYears(-17));
            using var form = BuildPersonalIdForm($"AGE-{Random.Shared.Next(100000, 999999)}", under18Dob);
            var resp = await client.PostAsync("/api/v1/verification/personal-id/submit", form, ct);

            Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
            using var doc = JsonDocument.Parse(await resp.Content.ReadAsStringAsync(ct));
            Assert.Equal(VerificationErrors.PersonalIdSubmitUnderAge, doc.RootElement.GetProperty("code").GetString());
        }
        finally
        {
            if (app is not null) await app.DisposeAsync();
            if (ds is not null && userId != Guid.Empty)
            {
                await IntegrationTestHarness.CleanupTestUserGraphAsync(ds, userId, accountId, ct);
            }
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Fact]
    public async Task VER_APP_04_SubmitRateLimiter_ExceedingLimit_Returns429WithRetryAfter()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-ver-app04-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        WebApplication? app = null;

        try
        {
            var (startedApp, client) = await IntegrationTestHarness.StartFullTestServerAsync(tempRoot, ct);
            app = startedApp;
            using var _ = client;

            var userId = Guid.CreateVersion7();
            var accountId = Guid.CreateVersion7();
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
                "Bearer",
                IntegrationTestHarness.IssueExternalJwt(app.Services, userId, accountId, "SHIPPER", "SHIPPER_INDIVIDUAL", "SHIPPER_WEB"));

            // Rate limiter allows 5 attempts per 15 minutes; 6th returns 429 + Retry-After
            for (var i = 0; i < 5; i++)
            {
                using var form = new MultipartFormDataContent();
                form.Add(new StringContent("bad-date"), "idIssueDate");
                var attempt = await client.PostAsync("/api/v1/verification/personal-id/submit", form, ct);
                Assert.NotEqual(HttpStatusCode.TooManyRequests, attempt.StatusCode);
            }

            using var sixthForm = new MultipartFormDataContent();
            sixthForm.Add(new StringContent("bad-date"), "idIssueDate");
            var limited = await client.PostAsync("/api/v1/verification/personal-id/submit", sixthForm, ct);

            Assert.Equal(HttpStatusCode.TooManyRequests, limited.StatusCode);
            Assert.True(limited.Headers.TryGetValues("Retry-After", out var retryValues));
            Assert.True(int.TryParse(retryValues.FirstOrDefault(), out var retrySeconds) && retrySeconds > 0);
        }
        finally
        {
            if (app is not null) await app.DisposeAsync();
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Fact]
    public async Task VER_APP_05_SubmitWhileClaimedForReview_Returns409LockedForReview()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-ver-app05-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        WebApplication? app = null;
        NpgsqlDataSource? ds = null;
        Guid userId = Guid.Empty, accountId = Guid.Empty, tempOfficerId = Guid.Empty;

        try
        {
            var (startedApp, client) = await IntegrationTestHarness.StartFullTestServerAsync(tempRoot, ct);
            app = startedApp;
            using var _ = client;
            ds = app.Services.GetRequiredService<NpgsqlDataSource>();

            (userId, accountId) = await IntegrationTestHarness.SeedExternalUserAsync(
                ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "UNVERIFIED", ct);
            string empCode;
            (tempOfficerId, empCode) = await IntegrationTestHarness.SeedTempStaffAsync(
                ds, "VERIFICATION", "VERIFICATION_OFFICER", ct);

            var shipperJwt = IntegrationTestHarness.IssueExternalJwt(app.Services, 
                userId, accountId, "SHIPPER", "SHIPPER_INDIVIDUAL", "SHIPPER_WEB");
            var officerJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, tempOfficerId, empCode, "VERIFICATION", false, ["VERIFICATION_OFFICER"]);

            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", shipperJwt);
            var idNum = $"LCK-{Random.Shared.Next(100000, 999999)}";
            using var pidForm = BuildPersonalIdForm(idNum, new DateOnly(1993, 4, 12));
            var submitRes = await client.PostAsync("/api/v1/verification/personal-id/submit", pidForm, ct);
            Assert.Equal(HttpStatusCode.OK, submitRes.StatusCode);

            Guid requestId;
            using (var doc = JsonDocument.Parse(await submitRes.Content.ReadAsStringAsync(ct)))
            {
                requestId = doc.RootElement.GetProperty("data").GetProperty("requestId").GetGuid();
            }

            // Officer claims request -> actively locked for review
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", officerJwt);
            var pickRes = await client.PostAsync($"/api/v1/verification/admin/requests/{requestId}/pick", null, ct);
            Assert.Equal(HttpStatusCode.OK, pickRes.StatusCode);

            // Applicant attempts to resubmit while claimed -> 409 Conflict
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", shipperJwt);
            using var retryForm = BuildPersonalIdForm(idNum, new DateOnly(1993, 4, 12), 25);
            var lockedRes = await client.PostAsync("/api/v1/verification/personal-id/submit", retryForm, ct);
            Assert.Equal(HttpStatusCode.Conflict, lockedRes.StatusCode);

            using var errDoc = JsonDocument.Parse(await lockedRes.Content.ReadAsStringAsync(ct));
            var errCode = errDoc.RootElement.GetProperty("code").GetString();
            Assert.True(
                errCode == VerificationErrors.PersonalIdSubmitLockedForReview ||
                errCode == VerificationErrors.SectionLockedForReview);
        }
        finally
        {
            if (app is not null) await app.DisposeAsync();
            if (ds is not null)
            {
                if (userId != Guid.Empty) await IntegrationTestHarness.CleanupTestUserGraphAsync(ds, userId, accountId, ct);
                await IntegrationTestHarness.CleanupTempStaffAsync(ds, tempOfficerId, ct);
            }
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Fact]
    public async Task VER_APP_07_RenewalBeginSectionUpdateAndDecide_KeepsPersonalIdApproved()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-ver-app07-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        WebApplication? app = null;
        NpgsqlDataSource? ds = null;
        Guid userId = Guid.Empty, accountId = Guid.Empty;

        try
        {
            var (startedApp, client) = await IntegrationTestHarness.StartFullTestServerAsync(tempRoot, ct);
            app = startedApp;
            using var _ = client;
            ds = app.Services.GetRequiredService<NpgsqlDataSource>();

            (userId, accountId) = await IntegrationTestHarness.SeedExternalUserAsync(
                ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "UNVERIFIED", ct);

            await using var conn = await ds.OpenConnectionAsync(ct);
            await using var tx = await conn.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);

            var requestId = Guid.CreateVersion7();
            var idNum = $"RNW-{Random.Shared.Next(100000, 999999)}";
            var expiringDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(10));

            await conn.ExecuteAsync(new CommandDefinition(
                """
                INSERT INTO verification.requests (id, user_id, portal_account_id, request_type, attempt_number, status)
                VALUES (@ReqId, @UserId, @AccId, 'PERSONAL_ID', 1, 'DRAFT');
                INSERT INTO verification.id_drafts (
                    request_id, first_name, second_name, third_name, last_name,
                    id_document_type, nationality_code, id_number, id_issuing_authority,
                    id_issue_date, id_expiry_date, place_of_birth, date_of_birth
                ) VALUES (
                    @ReqId, 'سمير', 'علي', 'سعيد', 'الهاشمي',
                    'NATIONAL_ID', 'YE', @IdNum, 'الأحوال المدنية',
                    DATE '2020-01-01', @ExpDate, 'تعز', DATE '1990-01-01'
                );
                INSERT INTO documents.attachments (id, request_id, document_type, file_storage_key, mime_type, file_size_bytes)
                VALUES
                    (gen_random_uuid(), @ReqId, 'ID_FRONT', 'k1', 'image/jpeg', 1200),
                    (gen_random_uuid(), @ReqId, 'ID_BACK', 'k2', 'image/jpeg', 1200),
                    (gen_random_uuid(), @ReqId, 'SELFIE_WITH_ID', 'k3', 'image/jpeg', 1200);
                UPDATE verification.requests SET status = 'SUBMITTED', submitted_at = NOW() WHERE id = @ReqId;
                INSERT INTO verification.request_sections (request_id, section_type, status, submitted_at)
                VALUES (@ReqId, 'PERSONAL_ID', 'SUBMITTED', NOW());
                """,
                new { ReqId = requestId, UserId = userId, AccId = accountId, IdNum = idNum, ExpDate = expiringDate },
                tx,
                cancellationToken: ct));

            // Approve initial request
            await conn.ExecuteAsync(new CommandDefinition(
                "SELECT * FROM verification.approve_request(@ReqId, @StaffId, NULL, NULL);",
                new { ReqId = requestId, StaffId = IntegrationTestHarness.SuperAdminStaffId },
                tx,
                cancellationToken: ct));

            // Begin renewal update on APPROVED PERSONAL_ID section
            await conn.ExecuteAsync(new CommandDefinition(
                "SELECT * FROM verification.begin_section_update(@ReqId, @UserId, 'PERSONAL_ID');",
                new { ReqId = requestId, UserId = userId },
                tx,
                cancellationToken: ct));

            // Account must remain VERIFIED during renewal
            var statusDuringRenewal = await conn.ExecuteScalarAsync<string>(new CommandDefinition(
                "SELECT verification_status FROM identity.user_portal_accounts WHERE id = @AccId;",
                new { AccId = accountId },
                tx,
                cancellationToken: ct));
            Assert.Equal("VERIFIED", statusDuringRenewal);

            // Upload new renewed docs & mark SUBMITTED
            var newExpiry = DateOnly.FromDateTime(DateTime.UtcNow.AddYears(5));
            await conn.ExecuteAsync(new CommandDefinition(
                """
                UPDATE verification.id_drafts SET id_expiry_date = @NewExp WHERE request_id = @ReqId;
                INSERT INTO documents.attachments (id, request_id, document_type, file_storage_key, mime_type, file_size_bytes)
                VALUES
                    (gen_random_uuid(), @ReqId, 'ID_FRONT', 'k1-v2', 'image/jpeg', 1200),
                    (gen_random_uuid(), @ReqId, 'ID_BACK', 'k2-v2', 'image/jpeg', 1200),
                    (gen_random_uuid(), @ReqId, 'SELFIE_WITH_ID', 'k3-v2', 'image/jpeg', 1200);
                UPDATE verification.requests SET status = 'SUBMITTED', submitted_at = NOW() WHERE id = @ReqId;
                UPDATE verification.request_sections SET status = 'SUBMITTED', submitted_at = NOW() WHERE request_id = @ReqId AND section_type = 'PERSONAL_ID';
                """,
                new { ReqId = requestId, NewExp = newExpiry },
                tx,
                cancellationToken: ct));

            var ver = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
                "SELECT assignment_version FROM verification.pick_request(@ReqId, @StaffId, 20, 1, TRUE);",
                new { ReqId = requestId, StaffId = IntegrationTestHarness.SuperAdminStaffId },
                tx,
                cancellationToken: ct));

            await conn.ExecuteAsync(new CommandDefinition(
                """
                SELECT * FROM verification.decide_dossier(
                    @ReqId,
                    @StaffId,
                    '[{"sectionType":"PERSONAL_ID","decision":"APPROVE"}]'::jsonb,
                    @Ver);
                """,
                new { ReqId = requestId, StaffId = IntegrationTestHarness.SuperAdminStaffId, Ver = ver },
                tx,
                cancellationToken: ct));

            var sectionStatus = await conn.ExecuteScalarAsync<string>(new CommandDefinition(
                "SELECT status FROM verification.request_sections WHERE request_id = @ReqId AND section_type = 'PERSONAL_ID';",
                new { ReqId = requestId },
                tx,
                cancellationToken: ct));
            Assert.Equal("APPROVED", sectionStatus);

            var promotedExpiry = await conn.ExecuteScalarAsync<DateOnly>(new CommandDefinition(
                "SELECT id_expiry_date FROM profiles.identities WHERE user_id = @UserId;",
                new { UserId = userId },
                tx,
                cancellationToken: ct));
            Assert.Equal(newExpiry, promotedExpiry);

            await tx.RollbackAsync(ct);
        }
        finally
        {
            if (app is not null) await app.DisposeAsync();
            if (ds is not null && userId != Guid.Empty)
            {
                await IntegrationTestHarness.CleanupTestUserGraphAsync(ds, userId, accountId, ct);
            }
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Fact]
    public async Task VER_APP_08_ProtectedDocumentStream_EnforcesAuthOwnershipAndNoStoreHeader()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-ver-app08-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        WebApplication? app = null;
        NpgsqlDataSource? ds = null;
        Guid ownerId = Guid.Empty, ownerAccId = Guid.Empty;
        Guid otherUserId = Guid.Empty, otherAccId = Guid.Empty;
        Guid unprivStaffId = Guid.Empty;

        try
        {
            var (startedApp, client) = await IntegrationTestHarness.StartFullTestServerAsync(tempRoot, ct);
            app = startedApp;
            using var _ = client;
            ds = app.Services.GetRequiredService<NpgsqlDataSource>();

            (ownerId, ownerAccId) = await IntegrationTestHarness.SeedExternalUserAsync(
                ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "UNVERIFIED", ct);
            (otherUserId, otherAccId) = await IntegrationTestHarness.SeedExternalUserAsync(
                ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "UNVERIFIED", ct);

            // Seed temporary staff member with no verification.view permission
            string unprivEmpCode;
            (unprivStaffId, unprivEmpCode) = await IntegrationTestHarness.SeedTempStaffAsync(
                ds, "VERIFICATION", null, ct);

            // Owner submits personal ID
            var ownerJwt = IntegrationTestHarness.IssueExternalJwt(app.Services, 
                ownerId, ownerAccId, "SHIPPER", "SHIPPER_INDIVIDUAL", "SHIPPER_WEB");
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", ownerJwt);

            using var pidForm = BuildPersonalIdForm($"STR-{Random.Shared.Next(100000, 999999)}", new DateOnly(1994, 5, 10));
            var submitRes = await client.PostAsync("/api/v1/verification/personal-id/submit", pidForm, ct);
            Assert.Equal(HttpStatusCode.OK, submitRes.StatusCode);

            Guid attachmentId;
            await using (var conn = await ds.OpenConnectionAsync(ct))
            {
                attachmentId = await conn.ExecuteScalarAsync<Guid>(new CommandDefinition(
                    """
                    SELECT a.id
                    FROM documents.attachments a
                    JOIN verification.requests r ON r.id = a.request_id
                    WHERE r.user_id = @UserId
                    LIMIT 1;
                    """,
                    new { UserId = ownerId },
                    cancellationToken: ct));
            }
            Assert.NotEqual(Guid.Empty, attachmentId);

            var streamUrl = $"/api/v1/verification/documents/{attachmentId}/stream";

            // 1. Unauthenticated -> 401
            client.DefaultRequestHeaders.Authorization = null;
            var unauthRes = await client.GetAsync(streamUrl, ct);
            Assert.Equal(HttpStatusCode.Unauthorized, unauthRes.StatusCode);

            // 2. Owner -> 200 + Cache-Control: no-store
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", ownerJwt);
            var ownerRes = await client.GetAsync(streamUrl, ct);
            Assert.Equal(HttpStatusCode.OK, ownerRes.StatusCode);
            Assert.True(ownerRes.Headers.CacheControl?.NoStore ?? false);

            // 3. Staff with verification.view -> 200 + Cache-Control: no-store
            var officerJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, IntegrationTestHarness.VerificationOfficerStaffId, "HML-EMP-003", "VERIFICATION", false, ["VERIFICATION_OFFICER"]);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", officerJwt);
            var officerRes = await client.GetAsync(streamUrl, ct);
            Assert.Equal(HttpStatusCode.OK, officerRes.StatusCode);
            Assert.True(officerRes.Headers.CacheControl?.NoStore ?? false);

            // 4. Other external user -> 403
            var otherJwt = IntegrationTestHarness.IssueExternalJwt(app.Services, 
                otherUserId, otherAccId, "SHIPPER", "SHIPPER_INDIVIDUAL", "SHIPPER_WEB");
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", otherJwt);
            var otherRes = await client.GetAsync(streamUrl, ct);
            Assert.Equal(HttpStatusCode.Forbidden, otherRes.StatusCode);

            // 4b. Same external user on a different portal account -> 403
            var sameUserDifferentPortalJwt = IntegrationTestHarness.IssueExternalJwt(
                app.Services,
                ownerId,
                Guid.CreateVersion7(),
                "SHIPPER",
                "SHIPPER_BUSINESS",
                "SHIPPER_WEB");
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", sameUserDifferentPortalJwt);
            var crossPortalRes = await client.GetAsync(streamUrl, ct);
            Assert.Equal(HttpStatusCode.Forbidden, crossPortalRes.StatusCode);

            // 5. Unprivileged staff -> 403
            var unprivJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, unprivStaffId, unprivEmpCode, "VERIFICATION", false, []);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", unprivJwt);
            var unprivRes = await client.GetAsync(streamUrl, ct);
            Assert.Equal(HttpStatusCode.Forbidden, unprivRes.StatusCode);
        }
        finally
        {
            if (app is not null) await app.DisposeAsync();
            if (ds is not null)
            {
                if (ownerId != Guid.Empty) await IntegrationTestHarness.CleanupTestUserGraphAsync(ds, ownerId, ownerAccId, ct);
                if (otherUserId != Guid.Empty) await IntegrationTestHarness.CleanupTestUserGraphAsync(ds, otherUserId, otherAccId, ct);
                await IntegrationTestHarness.CleanupTempStaffAsync(ds, unprivStaffId, ct);
            }
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }
}
