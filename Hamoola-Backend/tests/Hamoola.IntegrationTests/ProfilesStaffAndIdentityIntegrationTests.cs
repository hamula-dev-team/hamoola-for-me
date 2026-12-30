using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Dapper;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Modules.Identity.Application.Contracts;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Xunit;

namespace Hamoola.IntegrationTests;

public sealed class ProfilesStaffAndIdentityIntegrationTests
{
    [Fact]
    public async Task PRF_ADM_01_02_AdminDirectoriesDetailsExpiryRadarAndDocumentContent_Succeed()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-prf-adm01-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        WebApplication? app = null;
        NpgsqlDataSource? ds = null;
        var seededUsers = new List<(Guid UserId, Guid AccountId)>();

        try
        {
            var (startedApp, client) = await IntegrationTestHarness.StartFullTestServerAsync(tempRoot, ct);
            app = startedApp;
            using var _ = client;
            ds = app.Services.GetRequiredService<NpgsqlDataSource>();
            var fileStorage = app.Services.GetRequiredService<IFileStorageService>();

            // 1. Seed verified Shipper (VALID: +365 days)
            var (sUserId, sAccId) = await IntegrationTestHarness.SeedExternalUserAsync(
                ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "VERIFIED", ct);
            seededUsers.Add((sUserId, sAccId));
            var sReqId = Guid.CreateVersion7();
            var sIdentityId = Guid.CreateVersion7();
            var sShipperId = Guid.CreateVersion7();
            var sDocId = Guid.CreateVersion7();

            var savedDoc = await fileStorage.SaveVerificationDocumentAsync(
                sUserId, sReqId, "ID_FRONT", "image/jpeg", IntegrationTestHarness.CreateValidJpegBytes(77), ct);

            await using (var conn = await ds.OpenConnectionAsync(ct))
            {
                var validExp = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(365));
                await conn.ExecuteAsync(new CommandDefinition(
                    """
                    INSERT INTO verification.requests (id, user_id, portal_account_id, request_type, attempt_number, status, submitted_at, reviewed_at, reviewed_by_staff_id)
                    VALUES (@ReqId, @UserId, @AccId, 'PERSONAL_ID', 1, 'APPROVED', NOW(), NOW(), @StaffId);

                    INSERT INTO profiles.identities (
                        id, user_id, id_document_type, first_name, second_name, third_name, last_name,
                        nationality_code, id_number, id_issuing_authority, id_issue_date, id_expiry_date,
                        place_of_birth, date_of_birth, source_request_id, approved_by_staff_id
                    ) VALUES (
                        @IdentityId, @UserId, 'NATIONAL_ID', 'شاحن', 'اختبار', 'أول', 'صالح',
                        'YE', @IdNum, 'الأحوال', DATE '2022-01-01', @ExpDate,
                        'صنعاء', DATE '1990-01-01', @ReqId, @StaffId
                    );

                    INSERT INTO profiles.shippers (
                        id, portal_account_id, personal_identity_id, shipper_type,
                        operational_status, source_request_id, approved_by_staff_id
                    ) VALUES (
                        @ShipperId, @AccId, @IdentityId, 'INDIVIDUAL',
                        'ACTIVE', @ReqId, @StaffId
                    );

                    INSERT INTO documents.approved_attachments (
                        id, entity_type, owner_id, user_id, portal_account_id, document_type,
                        file_storage_key, mime_type, file_size_bytes, expiry_date, is_current, source_request_id, approved_by_staff_id, approved_at
                    ) VALUES (
                        @DocId, 'PERSONAL_ID', @IdentityId, @UserId, @AccId, 'ID_FRONT',
                        @StorageKey, 'image/jpeg', @Size, @ExpDate, TRUE, @ReqId, @StaffId, NOW()
                    );
                    """,
                    new
                    {
                        ReqId = sReqId,
                        UserId = sUserId,
                        AccId = sAccId,
                        IdentityId = sIdentityId,
                        ShipperId = sShipperId,
                        DocId = sDocId,
                        IdNum = $"PRFS-{Random.Shared.Next(100000, 999999)}",
                        ExpDate = validExp,
                        StaffId = IntegrationTestHarness.SuperAdminStaffId,
                        StorageKey = savedDoc.StorageKey,
                        Size = savedDoc.SizeBytes
                    },
                    cancellationToken: ct));
            }

            // 2. Seed verified Driver (EXPIRING_SOON: +10 days)
            var (dUserId, dAccId) = await IntegrationTestHarness.SeedExternalUserAsync(
                ds, "DRIVER", "DRIVER_APP", "DRIVER_FLEET", "VERIFIED", ct);
            seededUsers.Add((dUserId, dAccId));
            var dReqId = Guid.CreateVersion7();
            var dIdentityId = Guid.CreateVersion7();
            var dDriverId = Guid.CreateVersion7();
            await using (var conn = await ds.OpenConnectionAsync(ct))
            {
                var soonExp = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(10));
                await conn.ExecuteAsync(new CommandDefinition(
                    """
                    INSERT INTO verification.requests (id, user_id, portal_account_id, request_type, attempt_number, status, submitted_at, reviewed_at, reviewed_by_staff_id)
                    VALUES (@ReqId, @UserId, @AccId, 'DOSSIER', 1, 'APPROVED', NOW(), NOW(), @StaffId);

                    INSERT INTO profiles.identities (
                        id, user_id, id_document_type, first_name, second_name, third_name, last_name,
                        nationality_code, id_number, id_issuing_authority, id_issue_date, id_expiry_date,
                        place_of_birth, date_of_birth, source_request_id, approved_by_staff_id
                    ) VALUES (
                        @IdentityId, @UserId, 'NATIONAL_ID', 'سائق', 'اختبار', 'ثاني', 'قريب',
                        'YE', @IdNum, 'الأحوال', DATE '2022-01-01', DATE '2032-01-01',
                        'عدن', DATE '1991-01-01', @ReqId, @StaffId
                    );

                    INSERT INTO profiles.drivers (
                        id, portal_account_id, personal_identity_id, driver_type,
                        license_number, license_category, license_expiry_date,
                        operational_status, source_request_id, approved_by_staff_id
                    ) VALUES (
                        @DriverId, @AccId, @IdentityId, 'FLEET',
                        @LicNum, 'HEAVY_TRANSPORT', @SoonExp,
                        'ACTIVE', @ReqId, @StaffId
                    );

                    INSERT INTO documents.approved_attachments (
                        id, entity_type, owner_id, user_id, portal_account_id, document_type,
                        file_storage_key, mime_type, file_size_bytes, expiry_date, is_current, source_request_id, approved_by_staff_id, approved_at
                    ) VALUES (
                        gen_random_uuid(), 'DRIVER', @DriverId, @UserId, @AccId, 'LICENSE_FRONT',
                        'verification/test/driver-lic.jpg', 'image/jpeg', 1200, @SoonExp, TRUE, @ReqId, @StaffId, NOW()
                    );
                    """,
                    new
                    {
                        ReqId = dReqId,
                        UserId = dUserId,
                        AccId = dAccId,
                        IdentityId = dIdentityId,
                        DriverId = dDriverId,
                        IdNum = $"PRFD-{Random.Shared.Next(100000, 999999)}",
                        LicNum = $"LIC-{Random.Shared.Next(100000, 999999)}",
                        SoonExp = soonExp,
                        StaffId = IntegrationTestHarness.SuperAdminStaffId
                    },
                    cancellationToken: ct));
            }

            // 3. Seed verified Partner (EXPIRED: -5 days)
            var (pUserId, pAccId) = await IntegrationTestHarness.SeedExternalUserAsync(
                ds, "PARTNER", "PARTNER_WEB", "TRANSPORT_PARTNER", "VERIFIED", ct);
            seededUsers.Add((pUserId, pAccId));
            var pReqId = Guid.CreateVersion7();
            var pIdentityId = Guid.CreateVersion7();
            var pCompanyId = Guid.CreateVersion7();
            var pPartnerId = Guid.CreateVersion7();
            await using (var conn = await ds.OpenConnectionAsync(ct))
            {
                var expiredDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-5));
                await conn.ExecuteAsync(new CommandDefinition(
                    """
                    INSERT INTO verification.requests (id, user_id, portal_account_id, request_type, attempt_number, status, submitted_at, reviewed_at, reviewed_by_staff_id)
                    VALUES (@ReqId, @UserId, @AccId, 'DOSSIER', 1, 'APPROVED', NOW(), NOW(), @StaffId);

                    INSERT INTO profiles.identities (
                        id, user_id, id_document_type, first_name, second_name, third_name, last_name,
                        nationality_code, id_number, id_issuing_authority, id_issue_date, id_expiry_date,
                        place_of_birth, date_of_birth, source_request_id, approved_by_staff_id
                    ) VALUES (
                        @IdentityId, @UserId, 'NATIONAL_ID', 'شريك', 'اختبار', 'ثالث', 'منتهي',
                        'YE', @IdNum, 'الأحوال', DATE '2022-01-01', DATE '2032-01-01',
                        'تعز', DATE '1988-01-01', @ReqId, @StaffId
                    );

                    INSERT INTO profiles.companies (
                        id, personal_identity_id, enterprise_name, commercial_registration_number, cr_expiry_date,
                        source_request_id, approved_by_staff_id
                    ) VALUES (
                        @CompanyId, @IdentityId, 'شركة الشريك المنتهي', @CrNum, DATE '2030-01-01',
                        @ReqId, @StaffId
                    );

                    INSERT INTO profiles.partners (
                        id, portal_account_id, commercial_entity_id,
                        company_code, transport_license_number, transport_license_expiry_date,
                        operational_status, source_request_id, approved_by_staff_id, approved_at
                    ) VALUES (
                        @PartnerId, @AccId, @CompanyId,
                        @CompanyCode, @TlNum, @ExpiredDate,
                        'ACTIVE', @ReqId, @StaffId, NOW() - INTERVAL '10 days'
                    );

                    INSERT INTO documents.approved_attachments (
                        id, entity_type, owner_id, user_id, portal_account_id, document_type,
                        file_storage_key, mime_type, file_size_bytes, expiry_date, is_current, source_request_id, approved_by_staff_id, approved_at
                    ) VALUES (
                        gen_random_uuid(), 'PERSONAL_ID', @IdentityId, @UserId, @AccId, 'ID_FRONT',
                        'verification/test/partner-id.jpg', 'image/jpeg', 1200, @ExpiredDate, TRUE, @ReqId, @StaffId, NOW() - INTERVAL '10 days'
                    );
                    """,
                    new
                    {
                        ReqId = pReqId,
                        UserId = pUserId,
                        AccId = pAccId,
                        IdentityId = pIdentityId,
                        CompanyId = pCompanyId,
                        PartnerId = pPartnerId,
                        IdNum = $"PRFP-{Random.Shared.Next(100000, 999999)}",
                        CrNum = $"CR-{Random.Shared.Next(100000, 999999)}",
                        CompanyCode = $"HML-CMP-{Random.Shared.Next(10000, 99999)}",
                        TlNum = $"TL-{Random.Shared.Next(100000, 999999)}",
                        ExpiredDate = expiredDate,
                        StaffId = IntegrationTestHarness.SuperAdminStaffId
                    },
                    cancellationToken: ct));
            }

            var superAdminJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, IntegrationTestHarness.SuperAdminStaffId, "HML-EMP-001", "EXECUTIVE", true, ["SUPER_ADMIN"]);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", superAdminJwt);

            // List & filter by expiryStatus
            var shippersRes = await client.GetAsync("/api/v1/profiles/admin/shippers?expiryStatus=VALID&page=1&pageSize=50", ct);
            Assert.Equal(HttpStatusCode.OK, shippersRes.StatusCode);
            using (var doc = JsonDocument.Parse(await shippersRes.Content.ReadAsStringAsync(ct)))
            {
                var ids = doc.RootElement.GetProperty("data").GetProperty("items").EnumerateArray()
                    .Select(x => x.GetProperty("shipperId").GetGuid()).ToList();
                Assert.Contains(sShipperId, ids);
            }

            var driversRes = await client.GetAsync("/api/v1/profiles/admin/drivers?expiryStatus=EXPIRING_SOON&page=1&pageSize=50", ct);
            Assert.Equal(HttpStatusCode.OK, driversRes.StatusCode);
            using (var doc = JsonDocument.Parse(await driversRes.Content.ReadAsStringAsync(ct)))
            {
                var ids = doc.RootElement.GetProperty("data").GetProperty("items").EnumerateArray()
                    .Select(x => x.GetProperty("driverId").GetGuid()).ToList();
                Assert.Contains(dDriverId, ids);
            }

            var partnersRes = await client.GetAsync("/api/v1/profiles/admin/partners?expiryStatus=EXPIRED&page=1&pageSize=50", ct);
            Assert.Equal(HttpStatusCode.OK, partnersRes.StatusCode);
            using (var doc = JsonDocument.Parse(await partnersRes.Content.ReadAsStringAsync(ct)))
            {
                var ids = doc.RootElement.GetProperty("data").GetProperty("items").EnumerateArray()
                    .Select(x => x.GetProperty("partnerId").GetGuid()).ToList();
                Assert.Contains(pPartnerId, ids);
            }

            // Detail endpoints
            Assert.Equal(HttpStatusCode.OK, (await client.GetAsync($"/api/v1/profiles/admin/shippers/{sShipperId}", ct)).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await client.GetAsync($"/api/v1/profiles/admin/drivers/{dDriverId}", ct)).StatusCode);
            Assert.Equal(HttpStatusCode.OK, (await client.GetAsync($"/api/v1/profiles/admin/partners/{pPartnerId}", ct)).StatusCode);

            // Document content streaming + Cache-Control: no-store
            var docRes = await client.GetAsync($"/api/v1/profiles/admin/documents/{sDocId}/content", ct);
            Assert.Equal(HttpStatusCode.OK, docRes.StatusCode);
            Assert.True(docRes.Headers.CacheControl?.NoStore ?? false);

            // Filter shippers by shipperType=INDIVIDUAL vs shipperType=BUSINESS
            var indShippersRes = await client.GetAsync("/api/v1/profiles/admin/shippers?shipperType=INDIVIDUAL&page=1&pageSize=50", ct);
            Assert.Equal(HttpStatusCode.OK, indShippersRes.StatusCode);
            using (var doc = JsonDocument.Parse(await indShippersRes.Content.ReadAsStringAsync(ct)))
            {
                var items = doc.RootElement.GetProperty("data").GetProperty("items").EnumerateArray().ToList();
                Assert.Contains(items, x => x.GetProperty("shipperId").GetGuid() == sShipperId);
                Assert.All(items, x => Assert.Equal("INDIVIDUAL", x.GetProperty("shipperType").GetString()));
            }

            // OpenUpgradeRequestId / OpenUpdateRequestId on shipper detail when active SUBMITTED request exists
            var openUpgradeReqId = Guid.CreateVersion7();
            await using (var conn = await ds.OpenConnectionAsync(ct))
            {
                await conn.ExecuteAsync(new CommandDefinition(
                    """
                    INSERT INTO verification.requests (id, user_id, portal_account_id, request_type, attempt_number, status)
                    VALUES (@ReqId, @UserId, @AccId, 'DOSSIER', 1, 'DRAFT');

                    INSERT INTO verification.request_sections (request_id, section_type, status, submitted_at, reviewed_at, reviewed_by_staff_id)
                    VALUES (@ReqId, 'PERSONAL_ID', 'APPROVED', NOW() - INTERVAL '1 hour', NOW() - INTERVAL '30 minutes', @StaffId);

                    INSERT INTO verification.request_sections (request_id, section_type, status)
                    VALUES (@ReqId, 'COMPANY_DOCS', 'DRAFT');

                    INSERT INTO verification.company_drafts (request_id, company_role, enterprise_name, commercial_registration_number, cr_expiry_date)
                    VALUES (@ReqId, 'BUSINESS_SHIPPER', 'مؤسسة الترقية للاختبار', @CrNum, DATE '2031-01-01');

                    INSERT INTO documents.attachments (request_id, document_type, file_storage_key, mime_type, file_size_bytes)
                    VALUES (@ReqId, 'CR_PDF', @CrKey, 'application/pdf', 1200),
                           (@ReqId, 'TAX_CARD', @TaxKey, 'application/pdf', 1200);

                    UPDATE verification.request_sections
                    SET status = 'SUBMITTED', submitted_at = NOW()
                    WHERE request_id = @ReqId AND section_type = 'COMPANY_DOCS';

                    UPDATE verification.requests
                    SET status = 'SUBMITTED', submitted_at = NOW()
                    WHERE id = @ReqId;
                    """,
                    new { ReqId = openUpgradeReqId, UserId = sUserId, AccId = sAccId, StaffId = IntegrationTestHarness.SuperAdminStaffId, CrNum = $"CR-UPG-{Random.Shared.Next(100000, 999999)}", CrKey = $"verification/test/{openUpgradeReqId}-cr.pdf", TaxKey = $"verification/test/{openUpgradeReqId}-tax.pdf" },
                    cancellationToken: ct));
            }

            var shipperWithUpgradeRes = await client.GetAsync($"/api/v1/profiles/admin/shippers/{sShipperId}", ct);
            Assert.Equal(HttpStatusCode.OK, shipperWithUpgradeRes.StatusCode);
            using (var doc = JsonDocument.Parse(await shipperWithUpgradeRes.Content.ReadAsStringAsync(ct)))
            {
                var data = doc.RootElement.GetProperty("data");
                Assert.Equal(openUpgradeReqId, data.GetProperty("openUpgradeRequestId").GetGuid());
                Assert.Equal(JsonValueKind.Null, data.GetProperty("openUpdateRequestId").ValueKind);
            }

            // Summary endpoint
            var summaryRes = await client.GetAsync("/api/v1/profiles/admin/summary", ct);
            Assert.Equal(HttpStatusCode.OK, summaryRes.StatusCode);
            using (var doc = JsonDocument.Parse(await summaryRes.Content.ReadAsStringAsync(ct)))
            {
                var data = doc.RootElement.GetProperty("data");
                Assert.True(data.GetProperty("allProfilesCount").GetInt32() >= 3);
                Assert.True(data.GetProperty("shippersCount").GetInt32() >= 1);
                Assert.True(data.GetProperty("driversCount").GetInt32() >= 1);
                Assert.True(data.GetProperty("partnersCount").GetInt32() >= 1);
                var expiryCounts = data.GetProperty("expiryCounts");
                Assert.True(expiryCounts.GetProperty("shippers").GetProperty("valid").GetInt32() >= 1);
                Assert.True(expiryCounts.GetProperty("drivers").GetProperty("expiringSoon").GetInt32() >= 1);
                Assert.True(expiryCounts.GetProperty("partners").GetProperty("expired").GetInt32() >= 1);
            }

            string? sCustomerCode;
            string? sCountryCode;
            string sPhone;
            await using (var conn = await ds.OpenConnectionAsync(ct))
            {
                var row = await conn.QuerySingleAsync<(string? CustomerCode, string? CountryCode, string PhoneNumber)>(
                    new CommandDefinition(
                        "SELECT customer_code AS CustomerCode, country_code AS CountryCode, phone_number AS PhoneNumber FROM identity.users WHERE id = @Id",
                        new { Id = sUserId },
                        cancellationToken: ct));
                sCustomerCode = row.CustomerCode;
                sCountryCode = row.CountryCode;
                sPhone = row.PhoneNumber;
            }

            // Unified directory endpoint
            var dirRes = await client.GetAsync($"/api/v1/profiles/admin/directory?category=ALL&search={Uri.EscapeDataString("اختبار")}&page=1&pageSize=50", ct);
            Assert.Equal(HttpStatusCode.OK, dirRes.StatusCode);
            using (var doc = JsonDocument.Parse(await dirRes.Content.ReadAsStringAsync(ct)))
            {
                var data = doc.RootElement.GetProperty("data");
                var items = data.GetProperty("items").EnumerateArray().ToList();
                var ids = items.Select(x => x.GetProperty("profileId").GetGuid()).ToList();
                Assert.Contains(sShipperId, ids);
                Assert.Contains(dDriverId, ids);
                Assert.Contains(pPartnerId, ids);

                var shipperRow = items.Single(x => x.GetProperty("profileId").GetGuid() == sShipperId);
                Assert.Equal(sCustomerCode, shipperRow.GetProperty("customerCode").GetString());
                Assert.Equal(sCountryCode, shipperRow.GetProperty("countryCode").GetString());
            }

            // Search by +967<phone> and 967<phone>
            var plusPhoneRes = await client.GetAsync($"/api/v1/profiles/admin/directory?category=ALL&search={Uri.EscapeDataString($"{sCountryCode}{sPhone}")}&page=1&pageSize=50", ct);
            Assert.Equal(HttpStatusCode.OK, plusPhoneRes.StatusCode);
            using (var doc = JsonDocument.Parse(await plusPhoneRes.Content.ReadAsStringAsync(ct)))
            {
                var ids = doc.RootElement.GetProperty("data").GetProperty("items").EnumerateArray()
                    .Select(x => x.GetProperty("profileId").GetGuid()).ToList();
                Assert.Contains(sShipperId, ids);
            }

            var noPlusPhoneRes = await client.GetAsync($"/api/v1/profiles/admin/directory?category=ALL&search={Uri.EscapeDataString($"967{sPhone}")}&page=1&pageSize=50", ct);
            Assert.Equal(HttpStatusCode.OK, noPlusPhoneRes.StatusCode);
            using (var doc = JsonDocument.Parse(await noPlusPhoneRes.Content.ReadAsStringAsync(ct)))
            {
                var ids = doc.RootElement.GetProperty("data").GetProperty("items").EnumerateArray()
                    .Select(x => x.GetProperty("profileId").GetGuid()).ToList();
                Assert.Contains(sShipperId, ids);
            }

            // Literal % and _ must be escaped and not act as wildcards
            foreach (var wildcardChar in new[] { "%", "_" })
            {
                var wildcardRes = await client.GetAsync($"/api/v1/profiles/admin/directory?category=ALL&search={Uri.EscapeDataString(wildcardChar)}&page=1&pageSize=50", ct);
                Assert.Equal(HttpStatusCode.OK, wildcardRes.StatusCode);
                using var doc = JsonDocument.Parse(await wildcardRes.Content.ReadAsStringAsync(ct));
                var ids = doc.RootElement.GetProperty("data").GetProperty("items").EnumerateArray()
                    .Select(x => x.GetProperty("profileId").GetGuid()).ToList();
                Assert.DoesNotContain(sShipperId, ids);
                Assert.DoesNotContain(dDriverId, ids);
                Assert.DoesNotContain(pPartnerId, ids);
            }

            var dirDriversRes = await client.GetAsync("/api/v1/profiles/admin/directory?category=DRIVERS&expiryStatus=EXPIRING_SOON", ct);
            Assert.Equal(HttpStatusCode.OK, dirDriversRes.StatusCode);
            using (var doc = JsonDocument.Parse(await dirDriversRes.Content.ReadAsStringAsync(ct)))
            {
                var items = doc.RootElement.GetProperty("data").GetProperty("items").EnumerateArray().ToList();
                Assert.Contains(items, x => x.GetProperty("profileId").GetGuid() == dDriverId);
                Assert.All(items, x => Assert.Equal("DRIVER", x.GetProperty("category").GetString()));
            }
        }
        finally
        {
            if (app is not null) await app.DisposeAsync();
            if (ds is not null)
            {
                foreach (var (u, a) in seededUsers)
                {
                    await IntegrationTestHarness.CleanupTestUserGraphAsync(ds, u, a, ct);
                }
            }
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Fact]
    public async Task PRF_ADM_03_STF_AUD_01_OperationalStatusRowVersionAuditAndSixFilterAuditQuery()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-prf-adm03-{Guid.NewGuid():N}");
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
                ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "VERIFIED", ct);

            var reqId = Guid.CreateVersion7();
            var identityId = Guid.CreateVersion7();
            var shipperId = Guid.CreateVersion7();
            await using (var conn = await ds.OpenConnectionAsync(ct))
            {
                await conn.ExecuteAsync(new CommandDefinition(
                    """
                    INSERT INTO verification.requests (id, user_id, portal_account_id, request_type, attempt_number, status, submitted_at, reviewed_at, reviewed_by_staff_id)
                    VALUES (@ReqId, @UserId, @AccId, 'PERSONAL_ID', 1, 'APPROVED', NOW(), NOW(), @StaffId);
                    INSERT INTO profiles.identities (
                        id, user_id, id_document_type, first_name, second_name, third_name, last_name,
                        nationality_code, id_number, id_issuing_authority, id_issue_date, id_expiry_date,
                        place_of_birth, date_of_birth, source_request_id, approved_by_staff_id
                    ) VALUES (
                        @IdentityId, @UserId, 'NATIONAL_ID', 'حسين', 'علي', 'أحمد', 'المعافري',
                        'YE', @IdNum, 'الأحوال', DATE '2022-01-01', DATE '2032-01-01',
                        'إب', DATE '1990-01-01', @ReqId, @StaffId
                    );
                    INSERT INTO profiles.shippers (
                        id, portal_account_id, personal_identity_id, shipper_type,
                        operational_status, source_request_id, approved_by_staff_id
                    ) VALUES (
                        @ShipperId, @AccId, @IdentityId, 'INDIVIDUAL',
                        'ACTIVE', @ReqId, @StaffId
                    );
                    """,
                    new
                    {
                        ReqId = reqId,
                        UserId = userId,
                        AccId = accountId,
                        IdentityId = identityId,
                        ShipperId = shipperId,
                        IdNum = $"OP-{Random.Shared.Next(100000, 999999)}",
                        StaffId = IntegrationTestHarness.SuperAdminStaffId
                    },
                    cancellationToken: ct));
            }

            var superAdminJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, IntegrationTestHarness.SuperAdminStaffId, "HML-EMP-001", "EXECUTIVE", true, ["SUPER_ADMIN"]);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", superAdminJwt);

            var detailRes = await client.GetAsync($"/api/v1/profiles/admin/shippers/{shipperId}", ct);
            Assert.Equal(HttpStatusCode.OK, detailRes.StatusCode);
            string initialRowVersion;
            using (var doc = JsonDocument.Parse(await detailRes.Content.ReadAsStringAsync(ct)))
            {
                initialRowVersion = doc.RootElement.GetProperty("data").GetProperty("rowVersion").GetString()!;
            }

            var beforePatchUtc = DateTimeOffset.UtcNow.AddMinutes(-1);

            // 1. Stale rowVersion -> 409 Conflict (optimistic concurrency guard)
            var staleRowVersion = (uint.Parse(initialRowVersion) + 1).ToString();
            var staleRes = await client.PatchAsJsonAsync(
                $"/api/v1/profiles/admin/shippers/{shipperId}/operational-status",
                new { operationalStatus = "SUSPENDED", reason = "اختبار التزامن", rowVersion = staleRowVersion },
                ct);
            Assert.Equal(HttpStatusCode.Conflict, staleRes.StatusCode);

            // 2. STF-AUD-01: Query /api/v1/staff/audit-logs with all 6 filters + pagination
            var logTargetId = Guid.CreateVersion7();
            await using (var scope = app.Services.CreateAsyncScope())
            {
                var auditWriter = scope.ServiceProvider.GetRequiredService<IStaffAuditWriter>();
                await auditWriter.WriteAsync(
                    new Hamoola.BuildingBlocks.Contracts.StaffAuditEntry(
                        IntegrationTestHarness.SuperAdminStaffId,
                        "PROFILES_SHIPPER_STATUS_SUSPENDED",
                        "profiles",
                        "shippers",
                        logTargetId,
                        "profiles.manage",
                        "اختبار سجل التدقيق"),
                    ct);
            }

            var afterPatchUtc = DateTimeOffset.UtcNow.AddMinutes(1);
            var auditUrl = $"/api/v1/staff/audit-logs" +
                           $"?actionCode=PROFILES_SHIPPER_STATUS_SUSPENDED" +
                           $"&targetSchema=profiles" +
                           $"&category=GOVERNANCE" +
                           $"&search={Uri.EscapeDataString("اختبار سجل التدقيق")}" +
                           $"&actorStaffId={IntegrationTestHarness.SuperAdminStaffId}" +
                           $"&targetId={logTargetId}" +
                           $"&fromUtc={Uri.EscapeDataString(beforePatchUtc.ToString("O"))}" +
                           $"&toUtc={Uri.EscapeDataString(afterPatchUtc.ToString("O"))}" +
                           $"&page=1&pageSize=10";

            var auditRes = await client.GetAsync(auditUrl, ct);
            Assert.Equal(HttpStatusCode.OK, auditRes.StatusCode);
            using (var doc = JsonDocument.Parse(await auditRes.Content.ReadAsStringAsync(ct)))
            {
                var data = doc.RootElement.GetProperty("data");
                var items = data.GetProperty("items");
                Assert.Equal(1, items.GetArrayLength());
                Assert.Equal(logTargetId, items[0].GetProperty("targetId").GetGuid());
                Assert.Equal(1, data.GetProperty("pagination").GetProperty("page").GetInt32());
                var availableActionCodes = data.GetProperty("availableActionCodes")
                    .EnumerateArray()
                    .Select(x => x.GetString())
                    .ToList();
                Assert.Contains("PROFILES_SHIPPER_STATUS_SUSPENDED", availableActionCodes);
                var availableActions = data.GetProperty("availableActions")
                    .EnumerateArray()
                    .Select(x => (
                        ActionCode: x.GetProperty("actionCode").GetString(),
                        TargetSchema: x.GetProperty("targetSchema").GetString()))
                    .ToList();
                Assert.Contains(("PROFILES_SHIPPER_STATUS_SUSPENDED", "profiles"), availableActions);
                var kpis = data.GetProperty("kpis");
                Assert.True(kpis.GetProperty("total").GetInt32() >= 1);
                Assert.True(kpis.GetProperty("governance").GetInt32() >= 1);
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
    public async Task PRF_ADM_04_OperationalStatusStateMachineAndSuperAdminGuards_EnforcedEndToEnd()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-prf-adm04-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        WebApplication? app = null;
        NpgsqlDataSource? ds = null;
        Guid userId = Guid.Empty, accountId = Guid.Empty, complianceStaffId = Guid.Empty;

        try
        {
            var (startedApp, client) = await IntegrationTestHarness.StartFullTestServerAsync(tempRoot, ct);
            app = startedApp;
            using var _ = client;
            ds = app.Services.GetRequiredService<NpgsqlDataSource>();

            (userId, accountId) = await IntegrationTestHarness.SeedExternalUserAsync(
                ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "VERIFIED", ct);

            var reqId = Guid.CreateVersion7();
            var identityId = Guid.CreateVersion7();
            var shipperId = Guid.CreateVersion7();
            await using (var conn = await ds.OpenConnectionAsync(ct))
            {
                await conn.ExecuteAsync(new CommandDefinition(
                    """
                    INSERT INTO verification.requests (id, user_id, portal_account_id, request_type, attempt_number, status, submitted_at, reviewed_at, reviewed_by_staff_id)
                    VALUES (@ReqId, @UserId, @AccId, 'PERSONAL_ID', 1, 'APPROVED', NOW(), NOW(), @StaffId);
                    INSERT INTO profiles.identities (
                        id, user_id, id_document_type, first_name, second_name, third_name, last_name,
                        nationality_code, id_number, id_issuing_authority, id_issue_date, id_expiry_date,
                        place_of_birth, date_of_birth, source_request_id, approved_by_staff_id
                    ) VALUES (
                        @IdentityId, @UserId, 'NATIONAL_ID', 'سالم', 'سعيد', 'أحمد', 'الحارثي',
                        'YE', @IdNum, 'الأحوال', DATE '2022-01-01', DATE '2032-01-01',
                        'صنعاء', DATE '1992-01-01', @ReqId, @StaffId
                    );
                    INSERT INTO profiles.shippers (
                        id, portal_account_id, personal_identity_id, shipper_type,
                        operational_status, source_request_id, approved_by_staff_id
                    ) VALUES (
                        @ShipperId, @AccId, @IdentityId, 'INDIVIDUAL',
                        'ACTIVE', @ReqId, @StaffId
                    );
                    """,
                    new
                    {
                        ReqId = reqId,
                        UserId = userId,
                        AccId = accountId,
                        IdentityId = identityId,
                        ShipperId = shipperId,
                        IdNum = $"SM-{Random.Shared.Next(100000, 999999)}",
                        StaffId = IntegrationTestHarness.SuperAdminStaffId
                    },
                    cancellationToken: ct));
            }

            (complianceStaffId, var complianceCode) = await IntegrationTestHarness.SeedTempStaffAsync(
                ds, "COMPLIANCE", "COMPLIANCE_SUPERVISOR", ct);

            var complianceJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, complianceStaffId, complianceCode, "COMPLIANCE", false, ["COMPLIANCE_SUPERVISOR"]);
            var superAdminJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, IntegrationTestHarness.SuperAdminStaffId, "HML-EMP-001", "EXECUTIVE", true, ["SUPER_ADMIN"]);

            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", complianceJwt);

            var detailRes = await client.GetAsync($"/api/v1/profiles/admin/shippers/{shipperId}", ct);
            Assert.Equal(HttpStatusCode.OK, detailRes.StatusCode);
            string rowVersion;
            using (var doc = JsonDocument.Parse(await detailRes.Content.ReadAsStringAsync(ct)))
            {
                rowVersion = doc.RootElement.GetProperty("data").GetProperty("rowVersion").GetString()!;
            }

            // 1. No-op transition (ACTIVE -> ACTIVE) -> 409 Conflict
            var noOpRes = await client.PatchAsJsonAsync(
                $"/api/v1/profiles/admin/shippers/{shipperId}/operational-status",
                new { operationalStatus = "ACTIVE", reason = "No-op", rowVersion },
                ct);
            Assert.Equal(HttpStatusCode.Conflict, noOpRes.StatusCode);

            // 2. ACTIVE -> REVOKED succeeds (200 OK)
            var revokeRes = await client.PatchAsJsonAsync(
                $"/api/v1/profiles/admin/shippers/{shipperId}/operational-status",
                new { operationalStatus = "REVOKED", reason = "مخالفة جسيمة", rowVersion },
                ct);
            Assert.Equal(HttpStatusCode.OK, revokeRes.StatusCode);
            using (var doc = JsonDocument.Parse(await revokeRes.Content.ReadAsStringAsync(ct)))
            {
                rowVersion = doc.RootElement.GetProperty("data").GetProperty("rowVersion").GetString()!;
            }

            // 3. REVOKED -> SUSPENDED -> 409 Conflict
            var revokedToSuspendedRes = await client.PatchAsJsonAsync(
                $"/api/v1/profiles/admin/shippers/{shipperId}/operational-status",
                new { operationalStatus = "SUSPENDED", reason = "محاولة تعليق بعد الإلغاء", rowVersion },
                ct);
            Assert.Equal(HttpStatusCode.Conflict, revokedToSuspendedRes.StatusCode);

            // 4. Non-SuperAdmin REVOKED -> ACTIVE -> 403 Forbidden
            var nonSuperRestoreRes = await client.PatchAsJsonAsync(
                $"/api/v1/profiles/admin/shippers/{shipperId}/operational-status",
                new { operationalStatus = "ACTIVE", reason = "إعادة تفعيل بدون صلاحية", rowVersion },
                ct);
            Assert.Equal(HttpStatusCode.Forbidden, nonSuperRestoreRes.StatusCode);

            // 5. SuperAdmin REVOKED -> ACTIVE -> 200 OK
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", superAdminJwt);
            var superRestoreRes = await client.PatchAsJsonAsync(
                $"/api/v1/profiles/admin/shippers/{shipperId}/operational-status",
                new { operationalStatus = "ACTIVE", reason = "إعادة اعتماد من المشرف العام", rowVersion },
                ct);
            Assert.Equal(HttpStatusCode.OK, superRestoreRes.StatusCode);
            using (var doc = JsonDocument.Parse(await superRestoreRes.Content.ReadAsStringAsync(ct)))
            {
                rowVersion = doc.RootElement.GetProperty("data").GetProperty("rowVersion").GetString()!;
            }

            // 6. Parent user global_status in (DELETED, BANNED, PENDING_DELETION) blocks operational status change -> 409 Conflict
            foreach (var blockedStatus in new[] { "BANNED", "PENDING_DELETION", "DELETED" })
            {
                await using (var conn = await ds.OpenConnectionAsync(ct))
                {
                    await conn.ExecuteAsync(new CommandDefinition(
                        "UPDATE identity.users SET global_status = @GlobalStatus WHERE id = @UserId;",
                        new { GlobalStatus = blockedStatus, UserId = userId },
                        cancellationToken: ct));
                }

                var blockedRes = await client.PatchAsJsonAsync(
                    $"/api/v1/profiles/admin/shippers/{shipperId}/operational-status",
                    new { operationalStatus = "SUSPENDED", reason = $"Blocked by {blockedStatus}", rowVersion },
                    ct);
                Assert.Equal(HttpStatusCode.Conflict, blockedRes.StatusCode);
            }
        }
        finally
        {
            if (app is not null) await app.DisposeAsync();
            if (ds is not null)
            {
                if (complianceStaffId != Guid.Empty)
                {
                    await IntegrationTestHarness.CleanupTempStaffAsync(ds, complianceStaffId, ct);
                }
                if (userId != Guid.Empty)
                {
                    await IntegrationTestHarness.CleanupTestUserGraphAsync(ds, userId, accountId, ct);
                }
            }
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Fact]
    public async Task STF_MEM_01_GetStaffMembers_EnforcesPaginationAndHierarchyIsolation()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-stf-mem01-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        WebApplication? app = null;
        NpgsqlDataSource? ds = null;
        Guid supervisorId = Guid.Empty;

        try
        {
            var (startedApp, client) = await IntegrationTestHarness.StartFullTestServerAsync(tempRoot, ct);
            app = startedApp;
            using var _ = client;
            ds = app.Services.GetRequiredService<NpgsqlDataSource>();

            // 1. SuperAdmin lists staff with page=1&pageSize=1
            var superAdminJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, IntegrationTestHarness.SuperAdminStaffId, "HML-EMP-001", "EXECUTIVE", true, ["SUPER_ADMIN"]);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", superAdminJwt);

            var pagedRes = await client.GetAsync("/api/v1/staff/members?page=1&pageSize=1", ct);
            Assert.Equal(HttpStatusCode.OK, pagedRes.StatusCode);
            using (var doc = JsonDocument.Parse(await pagedRes.Content.ReadAsStringAsync(ct)))
            {
                var data = doc.RootElement.GetProperty("data");
                Assert.Equal(1, data.GetProperty("items").GetArrayLength());
                Assert.Equal(1, data.GetProperty("pagination").GetProperty("page").GetInt32());
                Assert.Equal(1, data.GetProperty("pagination").GetProperty("pageSize").GetInt32());
            }

            // 2. Non-SuperAdmin EXECUTIVE ADMIN staff (has staff.view) cannot see SuperAdmin
            string supCode;
            (supervisorId, supCode) = await IntegrationTestHarness.SeedTempStaffAsync(ds, "EXECUTIVE", "ADMIN", ct);
            var supervisorJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, supervisorId, supCode, "EXECUTIVE", false, ["ADMIN"]);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", supervisorJwt);

            var officerListRes = await client.GetAsync("/api/v1/staff/members?page=1&pageSize=50", ct);
            Assert.Equal(HttpStatusCode.OK, officerListRes.StatusCode);
            using (var doc = JsonDocument.Parse(await officerListRes.Content.ReadAsStringAsync(ct)))
            {
                var staffIds = doc.RootElement.GetProperty("data").GetProperty("items").EnumerateArray()
                    .Select(x => x.GetProperty("id").GetGuid())
                    .ToList();
                Assert.DoesNotContain(IntegrationTestHarness.SuperAdminStaffId, staffIds);
            }
        }
        finally
        {
            if (app is not null) await app.DisposeAsync();
            if (ds is not null) await IntegrationTestHarness.CleanupTempStaffAsync(ds, supervisorId, ct);
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Fact]
    public async Task IDN_VER_01_02_03_IdentityCoordinatorEligibilityReaderAndExternalTokenIsolation()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-idn-ver-{Guid.NewGuid():N}");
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
                ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "VERIFIED", ct);

            // IDN-VER-01: UserIdentityCoordinator.SyncVerifiedFullNameAsync updates identity.users
            await using (var scope = app.Services.CreateAsyncScope())
            {
                var coordinator = scope.ServiceProvider.GetRequiredService<IUserIdentityCoordinator>();
                await coordinator.SyncVerifiedFullNameAsync(userId, "عبدالله", "محمد", "سعيد", "العمودي", ct);
            }

            await using (var conn = await ds.OpenConnectionAsync(ct))
            {
                var firstName = await conn.ExecuteScalarAsync<string>(new CommandDefinition(
                    "SELECT first_name FROM identity.users WHERE id = @UserId;",
                    new { UserId = userId },
                    cancellationToken: ct));
                Assert.Equal("عبدالله", firstName);

                // Seed expired approved attachment for IDN-VER-02
                var reqId = Guid.CreateVersion7();
                var ownerId = Guid.CreateVersion7();
                await conn.ExecuteAsync(new CommandDefinition(
                    """
                    INSERT INTO verification.requests (id, user_id, portal_account_id, request_type, attempt_number, status, submitted_at, reviewed_at, reviewed_by_staff_id)
                    VALUES (@ReqId, @UserId, @AccId, 'PERSONAL_ID', 1, 'APPROVED', NOW(), NOW(), @StaffId);
                    INSERT INTO documents.approved_attachments (
                        id, entity_type, owner_id, user_id, portal_account_id, document_type,
                        file_storage_key, mime_type, file_size_bytes, expiry_date, is_current, source_request_id, approved_by_staff_id, approved_at
                    ) VALUES (
                        gen_random_uuid(), 'PERSONAL_ID', @OwnerId, @UserId, @AccId, 'ID_FRONT',
                        'verification/test/expired.jpg', 'image/jpeg', 1200, @ExpiredDate, TRUE, @ReqId, @StaffId, NOW()
                    );
                    """,
                    new
                    {
                        ReqId = reqId,
                        UserId = userId,
                        AccId = accountId,
                        OwnerId = ownerId,
                        ExpiredDate = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(-2)),
                        StaffId = IntegrationTestHarness.SuperAdminStaffId
                    },
                    cancellationToken: ct));
            }

            // IDN-VER-02: VerificationOperationalEligibilityReader detects expired document
            await using (var scope = app.Services.CreateAsyncScope())
            {
                var eligibilityReader = scope.ServiceProvider.GetRequiredService<IVerificationOperationalEligibilityReader>();
                var snapshot = await eligibilityReader.CheckOperationalEligibilityAsync(accountId, ct);
                Assert.True(snapshot.HasExpiredMandatoryDocument);
                Assert.Equal("ID_FRONT", snapshot.FirstExpiredDocumentType);
            }

            // IDN-VER-03: External token cannot access admin endpoints
            var externalJwt = IntegrationTestHarness.IssueExternalJwt(app.Services, 
                userId, accountId, "SHIPPER", "SHIPPER_INDIVIDUAL", "SHIPPER_WEB", "VERIFIED");
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", externalJwt);

            Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/v1/profiles/admin/shippers", ct)).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/v1/verification/admin/requests", ct)).StatusCode);
            Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/v1/staff/audit-logs", ct)).StatusCode);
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
}
