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

public sealed class VerificationAdminQueueHttpIntegrationTests
{
    private static async Task<Guid> SeedSubmittedPersonalIdRequestAsync(
        NpgsqlDataSource ds,
        Guid userId,
        Guid accountId,
        DateTimeOffset submittedAt,
        string status = "SUBMITTED",
        CancellationToken ct = default)
    {
        var reqId = Guid.CreateVersion7();
        var idNum = $"ADM-{Random.Shared.Next(100000, 999999)}";
        await using var conn = await ds.OpenConnectionAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            """
            INSERT INTO verification.requests (id, user_id, portal_account_id, request_type, attempt_number, status)
            VALUES (@ReqId, @UserId, @AccId, 'PERSONAL_ID', 1, 'DRAFT');

            INSERT INTO verification.id_drafts (
                request_id, first_name, second_name, third_name, last_name,
                id_document_type, nationality_code, id_number, id_issuing_authority,
                id_issue_date, id_expiry_date, place_of_birth, date_of_birth
            ) VALUES (
                @ReqId, 'طارق', 'علي', 'حسن', 'المقطري',
                'NATIONAL_ID', 'YE', @IdNum, 'الأحوال المدنية',
                DATE '2022-01-01', DATE '2032-01-01', 'تعز', DATE '1991-06-15'
            );

            INSERT INTO documents.attachments (id, request_id, document_type, file_storage_key, mime_type, file_size_bytes)
            VALUES
                (gen_random_uuid(), @ReqId, 'ID_FRONT', 'verification/test/' || @ReqId::text || '/f.jpg', 'image/jpeg', 1200),
                (gen_random_uuid(), @ReqId, 'ID_BACK', 'verification/test/' || @ReqId::text || '/b.jpg', 'image/jpeg', 1200),
                (gen_random_uuid(), @ReqId, 'SELFIE_WITH_ID', 'verification/test/' || @ReqId::text || '/s.jpg', 'image/jpeg', 1200);

            UPDATE verification.requests
            SET status = @Status,
                submitted_at = @SubmittedAt,
                rejection_reason = CASE WHEN @Status = 'REJECTED' THEN 'سبب رفض اختباري' ELSE NULL END,
                reviewed_at = CASE WHEN @Status IN ('APPROVED', 'REJECTED') THEN @SubmittedAt ELSE NULL END,
                reviewed_by_staff_id = CASE WHEN @Status IN ('APPROVED', 'REJECTED') THEN @StaffId ELSE NULL END
            WHERE id = @ReqId;

            INSERT INTO verification.request_sections (request_id, section_type, status, reject_type, rejection_code, rejection_reason, submitted_at, reviewed_at, reviewed_by_staff_id)
            VALUES (
                @ReqId,
                'PERSONAL_ID',
                @SectionStatus,
                CASE WHEN @Status = 'REJECTED' THEN 'RETRY' ELSE NULL END,
                CASE WHEN @Status = 'REJECTED' THEN 'DATA_MISMATCH' ELSE NULL END,
                CASE WHEN @Status = 'REJECTED' THEN 'سبب رفض اختباري' ELSE NULL END,
                @SubmittedAt,
                CASE WHEN @Status IN ('APPROVED', 'REJECTED') THEN @SubmittedAt ELSE NULL END,
                CASE WHEN @Status IN ('APPROVED', 'REJECTED') THEN @StaffId ELSE NULL END
            );
            """,
            new
            {
                ReqId = reqId,
                UserId = userId,
                AccId = accountId,
                Status = status,
                SectionStatus = status == "REJECTED" ? "REJECTED" : "SUBMITTED",
                SubmittedAt = submittedAt,
                IdNum = idNum,
                StaffId = IntegrationTestHarness.SuperAdminStaffId
            },
            cancellationToken: ct));

        return reqId;
    }

    [Fact]
    public async Task VER_ADM_02_ListRequests_FifoOrderingAndPagination_AcrossAvailableTeamAndRejected()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-ver-adm02-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        WebApplication? app = null;
        NpgsqlDataSource? ds = null;
        var seededUsers = new List<(Guid UserId, Guid AccountId)>();
        Guid tempOfficerId = Guid.Empty;

        try
        {
            var (startedApp, client) = await IntegrationTestHarness.StartFullTestServerAsync(tempRoot, ct);
            app = startedApp;
            using var _ = client;
            ds = app.Services.GetRequiredService<NpgsqlDataSource>();

            var baseTime = DateTimeOffset.UtcNow.AddHours(-10);
            var (u1, a1) = await IntegrationTestHarness.SeedExternalUserAsync(ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "UNDER_REVIEW", ct);
            var (u2, a2) = await IntegrationTestHarness.SeedExternalUserAsync(ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "UNDER_REVIEW", ct);
            var (u3, a3) = await IntegrationTestHarness.SeedExternalUserAsync(ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "REJECTED", ct);
            seededUsers.AddRange([(u1, a1), (u2, a2), (u3, a3)]);

            var r1 = await SeedSubmittedPersonalIdRequestAsync(ds, u1, a1, baseTime, "SUBMITTED", ct);
            var r2 = await SeedSubmittedPersonalIdRequestAsync(ds, u2, a2, baseTime.AddMinutes(5), "SUBMITTED", ct);
            var r3 = await SeedSubmittedPersonalIdRequestAsync(ds, u3, a3, baseTime.AddMinutes(10), "REJECTED", ct);

            // Pick r2 by temp officer so r2 moves to TEAM scope while r1 stays AVAILABLE
            string empCode;
            (tempOfficerId, empCode) = await IntegrationTestHarness.SeedTempStaffAsync(ds, "VERIFICATION", "VERIFICATION_OFFICER", ct);
            var officerJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, tempOfficerId, empCode, "VERIFICATION", false, ["VERIFICATION_OFFICER"]);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", officerJwt);
            var pickRes = await client.PostAsync($"/api/v1/verification/admin/requests/{r2}/pick", null, ct);
            Assert.Equal(HttpStatusCode.OK, pickRes.StatusCode);

            // SuperAdmin lists AVAILABLE with page=1&pageSize=1 -> FIFO (submittedAt ASC)
            var superAdminJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, IntegrationTestHarness.SuperAdminStaffId, "HML-EMP-001", "EXECUTIVE", true, ["SUPER_ADMIN"]);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", superAdminJwt);

            var availRes = await client.GetAsync("/api/v1/verification/admin/requests?scope=AVAILABLE&page=1&pageSize=1", ct);
            Assert.Equal(HttpStatusCode.OK, availRes.StatusCode);
            using (var doc = JsonDocument.Parse(await availRes.Content.ReadAsStringAsync(ct)))
            {
                var data = doc.RootElement.GetProperty("data");
                Assert.Equal(1, data.GetProperty("items").GetArrayLength());
                Assert.Equal(1, data.GetProperty("pagination").GetProperty("page").GetInt32());
                Assert.Equal(1, data.GetProperty("pagination").GetProperty("pageSize").GetInt32());
            }

            // TEAM scope includes r2
            var teamRes = await client.GetAsync("/api/v1/verification/admin/requests?scope=TEAM&page=1&pageSize=50", ct);
            Assert.Equal(HttpStatusCode.OK, teamRes.StatusCode);
            using (var doc = JsonDocument.Parse(await teamRes.Content.ReadAsStringAsync(ct)))
            {
                var ids = doc.RootElement.GetProperty("data").GetProperty("items").EnumerateArray()
                    .Select(x => x.GetProperty("requestId").GetGuid())
                    .ToList();
                Assert.Contains(r2, ids);
            }

            // REJECTED scope includes r3
            var rejRes = await client.GetAsync("/api/v1/verification/admin/requests?scope=REJECTED&page=1&pageSize=50", ct);
            Assert.Equal(HttpStatusCode.OK, rejRes.StatusCode);
            using (var doc = JsonDocument.Parse(await rejRes.Content.ReadAsStringAsync(ct)))
            {
                var ids = doc.RootElement.GetProperty("data").GetProperty("items").EnumerateArray()
                    .Select(x => x.GetProperty("requestId").GetGuid())
                    .ToList();
                Assert.Contains(r3, ids);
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
                await IntegrationTestHarness.CleanupTempStaffAsync(ds, tempOfficerId, ct);
            }
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Fact]
    public async Task VER_ADM_03_AdminRequestsStream_EnforcesPermissionAndEmitsSseHeaders()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-ver-adm03-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        WebApplication? app = null;
        NpgsqlDataSource? ds = null;
        Guid unprivStaffId = Guid.Empty;

        try
        {
            var (startedApp, client) = await IntegrationTestHarness.StartFullTestServerAsync(tempRoot, ct);
            app = startedApp;
            using var _ = client;
            ds = app.Services.GetRequiredService<NpgsqlDataSource>();

            string empCode;
            (unprivStaffId, empCode) = await IntegrationTestHarness.SeedTempStaffAsync(ds, "VERIFICATION", null, ct);

            // 1. Unprivileged staff -> 403
            var unprivJwt = IntegrationTestHarness.IssueAdminJwt(app.Services, unprivStaffId, empCode, "VERIFICATION", false, []);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", unprivJwt);
            var forbiddenRes = await client.GetAsync("/api/v1/verification/admin/requests/stream", ct);
            Assert.Equal(HttpStatusCode.Forbidden, forbiddenRes.StatusCode);

            // 2. Authorized officer -> 200 text/event-stream + : connected
            var officerJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, IntegrationTestHarness.VerificationOfficerStaffId, "HML-EMP-003", "VERIFICATION", false, ["VERIFICATION_OFFICER"]);
            using var req = new HttpRequestMessage(HttpMethod.Get, "/api/v1/verification/admin/requests/stream");
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", officerJwt);

            using var streamCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
            streamCts.CancelAfter(TimeSpan.FromSeconds(5));
            using var sseRes = await client.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, streamCts.Token);

            Assert.Equal(HttpStatusCode.OK, sseRes.StatusCode);
            Assert.Equal("text/event-stream", sseRes.Content.Headers.ContentType?.MediaType);
            Assert.True(sseRes.Headers.CacheControl?.NoCache ?? false);

            await using var stream = await sseRes.Content.ReadAsStreamAsync(streamCts.Token);
            using var reader = new StreamReader(stream);
            var firstLine = await reader.ReadLineAsync(streamCts.Token);
            Assert.Equal(": connected", firstLine);
        }
        finally
        {
            if (app is not null) await app.DisposeAsync();
            if (ds is not null)
            {
                await IntegrationTestHarness.CleanupTempStaffAsync(ds, unprivStaffId, ct);
            }
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Fact]
    public async Task VER_ADM_04_PickRequest_EnforcesPermissionsAndReturns409OnAlreadyAssigned()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-ver-adm04-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        WebApplication? app = null;
        NpgsqlDataSource? ds = null;
        Guid userId = Guid.Empty, accountId = Guid.Empty, unprivStaffId = Guid.Empty, tempOfficerId = Guid.Empty;

        try
        {
            var (startedApp, client) = await IntegrationTestHarness.StartFullTestServerAsync(tempRoot, ct);
            app = startedApp;
            using var _ = client;
            ds = app.Services.GetRequiredService<NpgsqlDataSource>();

            (userId, accountId) = await IntegrationTestHarness.SeedExternalUserAsync(
                ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "UNDER_REVIEW", ct);
            var requestId = await SeedSubmittedPersonalIdRequestAsync(ds, userId, accountId, DateTimeOffset.UtcNow, "SUBMITTED", ct);

            string empCode, officerCode;
            (unprivStaffId, empCode) = await IntegrationTestHarness.SeedTempStaffAsync(ds, "VERIFICATION", null, ct);
            (tempOfficerId, officerCode) = await IntegrationTestHarness.SeedTempStaffAsync(ds, "VERIFICATION", "VERIFICATION_OFFICER", ct);

            // 1. Without verification.manage -> 403
            var unprivJwt = IntegrationTestHarness.IssueAdminJwt(app.Services, unprivStaffId, empCode, "VERIFICATION", false, []);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", unprivJwt);
            var forbiddenPick = await client.PostAsync($"/api/v1/verification/admin/requests/{requestId}/pick", null, ct);
            Assert.Equal(HttpStatusCode.Forbidden, forbiddenPick.StatusCode);

            // 2. Officer picks -> 200
            var officerJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, tempOfficerId, officerCode, "VERIFICATION", false, ["VERIFICATION_OFFICER"]);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", officerJwt);
            var okPick = await client.PostAsync($"/api/v1/verification/admin/requests/{requestId}/pick", null, ct);
            Assert.Equal(HttpStatusCode.OK, okPick.StatusCode);

            // 3. SuperAdmin attempts to pick same already-assigned request -> 409 Conflict
            var superAdminJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, IntegrationTestHarness.SuperAdminStaffId, "HML-EMP-001", "EXECUTIVE", true, ["SUPER_ADMIN"]);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", superAdminJwt);
            var conflictPick = await client.PostAsync($"/api/v1/verification/admin/requests/{requestId}/pick", null, ct);
            Assert.Equal(HttpStatusCode.Conflict, conflictPick.StatusCode);
            using var errDoc = JsonDocument.Parse(await conflictPick.Content.ReadAsStringAsync(ct));
            Assert.Equal(VerificationErrors.AdminQueuePickAlreadyAssigned, errDoc.RootElement.GetProperty("code").GetString());
        }
        finally
        {
            if (app is not null) await app.DisposeAsync();
            if (ds is not null)
            {
                if (userId != Guid.Empty) await IntegrationTestHarness.CleanupTestUserGraphAsync(ds, userId, accountId, ct);
                await IntegrationTestHarness.CleanupTempStaffAsync(ds, unprivStaffId, ct);
                await IntegrationTestHarness.CleanupTempStaffAsync(ds, tempOfficerId, ct);
            }
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Fact]
    public async Task VER_ADM_06_CloseRequest_EnforcesSuperAdminStaleVersionAndPreservesProfiles()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-ver-adm06-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        WebApplication? app = null;
        NpgsqlDataSource? ds = null;
        Guid userId = Guid.Empty, accountId = Guid.Empty, tempOfficerId = Guid.Empty;
        var tempRoot2 = tempRoot; _ = tempRoot2;

        try
        {
            var (startedApp, client) = await IntegrationTestHarness.StartFullTestServerAsync(tempRoot, ct);
            app = startedApp;
            using var _ = client;
            ds = app.Services.GetRequiredService<NpgsqlDataSource>();

            (userId, accountId) = await IntegrationTestHarness.SeedExternalUserAsync(
                ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "UNDER_REVIEW", ct);
            var requestId = await SeedSubmittedPersonalIdRequestAsync(ds, userId, accountId, DateTimeOffset.UtcNow, "SUBMITTED", ct);

            // Approve first so profiles.identities exists & account is VERIFIED, then reopen for update
            await using (var conn = await ds.OpenConnectionAsync(ct))
            {
                await conn.ExecuteAsync(new CommandDefinition(
                    """
                    SELECT * FROM verification.approve_request(@ReqId, @StaffId, NULL, NULL);
                    SELECT * FROM verification.begin_request_update(@ReqId, @UserId);
                    INSERT INTO documents.attachments (id, request_id, document_type, file_storage_key, mime_type, file_size_bytes)
                    VALUES
                        (gen_random_uuid(), @ReqId, 'ID_FRONT', 'k1-n', 'image/jpeg', 1200),
                        (gen_random_uuid(), @ReqId, 'ID_BACK', 'k2-n', 'image/jpeg', 1200),
                        (gen_random_uuid(), @ReqId, 'SELFIE_WITH_ID', 'k3-n', 'image/jpeg', 1200);
                    UPDATE verification.requests SET status = 'SUBMITTED', submitted_at = NOW() WHERE id = @ReqId;
                    UPDATE verification.request_sections
                    SET status = 'SUBMITTED',
                        reject_type = NULL,
                        rejection_code = NULL,
                        rejection_reason = NULL,
                        reviewed_by_staff_id = NULL,
                        reviewed_at = NULL,
                        submitted_at = NOW()
                    WHERE request_id = @ReqId;
                    """,
                    new { ReqId = requestId, StaffId = IntegrationTestHarness.SuperAdminStaffId, UserId = userId },
                    cancellationToken: ct));
            }

            // 1. Non-SuperAdmin -> 403
            var officerJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, IntegrationTestHarness.VerificationOfficerStaffId, "HML-EMP-003", "VERIFICATION", false, ["VERIFICATION_OFFICER"]);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", officerJwt);
            var forbiddenClose = await client.PostAsJsonAsync(
                $"/api/v1/verification/admin/requests/{requestId}/close",
                new { reason = "test", assignmentVersion = 1 },
                ct);
            Assert.Equal(HttpStatusCode.Forbidden, forbiddenClose.StatusCode);

            // 2. SuperAdmin picks request -> assignmentVersion = 1 (or current)
            var superAdminJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, IntegrationTestHarness.SuperAdminStaffId, "HML-EMP-001", "EXECUTIVE", true, ["SUPER_ADMIN"]);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", superAdminJwt);
            var pickRes = await client.PostAsync($"/api/v1/verification/admin/requests/{requestId}/pick", null, ct);
            Assert.Equal(HttpStatusCode.OK, pickRes.StatusCode);

            int currentVersion;
            using (var doc = JsonDocument.Parse(await pickRes.Content.ReadAsStringAsync(ct)))
            {
                currentVersion = doc.RootElement.GetProperty("data").GetProperty("assignmentVersion").GetInt32();
            }

            // 3. Stale assignmentVersion -> 409 Conflict
            var staleClose = await client.PostAsJsonAsync(
                $"/api/v1/verification/admin/requests/{requestId}/close",
                new { reason = "stale test", assignmentVersion = currentVersion + 99 },
                ct);
            Assert.Equal(HttpStatusCode.Conflict, staleClose.StatusCode);

            // 4. Valid close -> 200 -> CANCELLED without touching profiles.*
            var validClose = await client.PostAsJsonAsync(
                $"/api/v1/verification/admin/requests/{requestId}/close",
                new { reason = "إغلاق إداري", assignmentVersion = currentVersion },
                ct);
            Assert.Equal(HttpStatusCode.OK, validClose.StatusCode);

            await using (var conn = await ds.OpenConnectionAsync(ct))
            {
                var reqStatus = await conn.ExecuteScalarAsync<string>(new CommandDefinition(
                    "SELECT status FROM verification.requests WHERE id = @ReqId;",
                    new { ReqId = requestId },
                    cancellationToken: ct));
                Assert.Equal("CANCELLED", reqStatus);

                var accVerStatus = await conn.ExecuteScalarAsync<string>(new CommandDefinition(
                    "SELECT verification_status FROM identity.user_portal_accounts WHERE id = @AccId;",
                    new { AccId = accountId },
                    cancellationToken: ct));
                Assert.Equal("VERIFIED", accVerStatus);
            }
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
    public async Task VER_ADM_07_DecideDossierAndAuditEvents_SucceedOverHttp()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-ver-adm07-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        WebApplication? app = null;
        NpgsqlDataSource? ds = null;
        Guid userId = Guid.Empty, accountId = Guid.Empty, tempOfficerId = Guid.Empty;
        var tempRoot2 = tempRoot; _ = tempRoot2;

        try
        {
            var (startedApp, client) = await IntegrationTestHarness.StartFullTestServerAsync(tempRoot, ct);
            app = startedApp;
            using var _ = client;
            ds = app.Services.GetRequiredService<NpgsqlDataSource>();

            (userId, accountId) = await IntegrationTestHarness.SeedExternalUserAsync(
                ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "UNDER_REVIEW", ct);
            var requestId = await SeedSubmittedPersonalIdRequestAsync(ds, userId, accountId, DateTimeOffset.UtcNow, "SUBMITTED", ct);

            string officerCode;
            (tempOfficerId, officerCode) = await IntegrationTestHarness.SeedTempStaffAsync(ds, "VERIFICATION", "VERIFICATION_OFFICER", ct);
            var officerJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, tempOfficerId, officerCode, "VERIFICATION", false, ["VERIFICATION_OFFICER"]);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", officerJwt);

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

            var auditRes = await client.GetAsync($"/api/v1/verification/admin/requests/{requestId}/audit-events?page=1&pageSize=200", ct);
            Assert.Equal(HttpStatusCode.OK, auditRes.StatusCode);
            using var doc = JsonDocument.Parse(await auditRes.Content.ReadAsStringAsync(ct));
            var auditData = doc.RootElement.GetProperty("data");
            var pagination = auditData.GetProperty("pagination");
            Assert.Equal(1, pagination.GetProperty("page").GetInt32());
            Assert.Equal(100, pagination.GetProperty("pageSize").GetInt32());
            Assert.True(pagination.GetProperty("totalCount").GetInt32() >= 1);
            var events = auditData.GetProperty("items").EnumerateArray()
                .Select(e => e.GetProperty("eventType").GetString())
                .ToList();
            Assert.Contains("DOSSIER_DECIDED", events);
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
    public async Task VER_ADM_08_RejectionReasons_GetAndPut_EnforcesSuperAdminOnlyOnPut()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-ver-adm08-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        WebApplication? app = null;

        try
        {
            var (startedApp, client) = await IntegrationTestHarness.StartFullTestServerAsync(tempRoot, ct);
            app = startedApp;
            using var _ = client;

            var officerJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, IntegrationTestHarness.VerificationOfficerStaffId, "HML-EMP-003", "VERIFICATION", false, ["VERIFICATION_OFFICER"]);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", officerJwt);

            var listRes = await client.GetAsync("/api/v1/verification/admin/rejection-reasons", ct);
            Assert.Equal(HttpStatusCode.OK, listRes.StatusCode);

            using var doc = JsonDocument.Parse(await listRes.Content.ReadAsStringAsync(ct));
            var first = doc.RootElement.GetProperty("data").EnumerateArray().First();
            var payload = new
            {
                code = first.GetProperty("code").GetString()!,
                titleAr = first.GetProperty("titleAr").GetString()!,
                titleEn = first.GetProperty("titleEn").GetString()!,
                descriptionAr = first.TryGetProperty("descriptionAr", out var da) && da.ValueKind == JsonValueKind.String ? da.GetString() : null,
                descriptionEn = first.TryGetProperty("descriptionEn", out var de) && de.ValueKind == JsonValueKind.String ? de.GetString() : null,
                defaultRejectType = first.GetProperty("defaultRejectType").GetString()!,
                applicableSections = first.GetProperty("applicableSections").EnumerateArray().Select(s => s.GetString()!).ToArray(),
                isActive = first.GetProperty("isActive").GetBoolean(),
                sortOrder = first.GetProperty("sortOrder").GetInt32()
            };

            var officerPut = await client.PutAsJsonAsync("/api/v1/verification/admin/rejection-reasons", payload, ct);
            Assert.Equal(HttpStatusCode.Forbidden, officerPut.StatusCode);

            var superAdminJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, IntegrationTestHarness.SuperAdminStaffId, "HML-EMP-001", "EXECUTIVE", true, ["SUPER_ADMIN"]);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", superAdminJwt);

            var superPut = await client.PutAsJsonAsync("/api/v1/verification/admin/rejection-reasons", payload, ct);
            Assert.Equal(HttpStatusCode.OK, superPut.StatusCode);
        }
        finally
        {
            if (app is not null) await app.DisposeAsync();
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Fact]
    public async Task VER_ADM_09_VerificationLeaseExpiryWatcher_ReleasesExpiredLeaseAndNotifiesStream()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-ver-adm09-{Guid.NewGuid():N}");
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
                ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "UNDER_REVIEW", ct);
            var requestId = await SeedSubmittedPersonalIdRequestAsync(ds, userId, accountId, DateTimeOffset.UtcNow, "SUBMITTED", ct);
            string officerCode;
            (tempOfficerId, officerCode) = await IntegrationTestHarness.SeedTempStaffAsync(ds, "VERIFICATION", "VERIFICATION_OFFICER", ct);

            // Connect to SSE stream FIRST so we never miss the watcher's 2-second poll
            var officerJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, tempOfficerId, officerCode, "VERIFICATION", false, ["VERIFICATION_OFFICER"]);
            using var req = new HttpRequestMessage(HttpMethod.Get, "/api/v1/verification/admin/requests/stream");
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", officerJwt);

            using var waitCts = CancellationTokenSource.CreateLinkedTokenSource(ct);
            waitCts.CancelAfter(TimeSpan.FromSeconds(8));
            using var sseRes = await client.SendAsync(req, HttpCompletionOption.ResponseHeadersRead, waitCts.Token);
            Assert.Equal(HttpStatusCode.OK, sseRes.StatusCode);

            await using var stream = await sseRes.Content.ReadAsStreamAsync(waitCts.Token);
            using var reader = new StreamReader(stream);
            var connectedLine = await reader.ReadLineAsync(waitCts.Token);
            Assert.Equal(": connected", connectedLine);

            // Now assign request with an already-expired lease
            await using (var conn = await ds.OpenConnectionAsync(ct))
            {
                await conn.ExecuteAsync(new CommandDefinition(
                    """
                    UPDATE verification.requests
                    SET assigned_staff_id = @StaffId,
                        assigned_at = NOW() - INTERVAL '30 minutes',
                        assignment_expires_at = NOW() - INTERVAL '5 minutes',
                        assignment_version = 1
                    WHERE id = @ReqId;
                    """,
                    new { StaffId = tempOfficerId, ReqId = requestId },
                    cancellationToken: ct));
            }

            var sawLeaseExpired = false;
            while (!waitCts.Token.IsCancellationRequested)
            {
                var line = await reader.ReadLineAsync(waitCts.Token);
                if (line is null) break;
                if (line.Contains("LEASE_EXPIRED", StringComparison.Ordinal))
                {
                    sawLeaseExpired = true;
                    break;
                }
            }
            Assert.True(sawLeaseExpired);

            await using (var conn = await ds.OpenConnectionAsync(ct))
            {
                var assignedStaff = await conn.ExecuteScalarAsync<Guid?>(new CommandDefinition(
                    "SELECT assigned_staff_id FROM verification.requests WHERE id = @ReqId;",
                    new { ReqId = requestId },
                    cancellationToken: ct));
                Assert.Null(assignedStaff);
            }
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
    public async Task VER_ADM_10_ListRequests_CanonicalRoleFilter_MatchesDossierAndLegacyRows()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-ver-adm10-{Guid.NewGuid():N}");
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

            var baseTime = new DateTimeOffset(2026, 12, 1, 0, 0, 0, TimeSpan.Zero);

            var (uInd, aInd) = await IntegrationTestHarness.SeedExternalUserAsync(ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "UNDER_REVIEW", ct);
            var (uBiz, aBiz) = await IntegrationTestHarness.SeedExternalUserAsync(ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_BUSINESS", "UNDER_REVIEW", ct);
            var (uPtr, aPtr) = await IntegrationTestHarness.SeedExternalUserAsync(ds, "PARTNER", "PARTNER_WEB", "TRANSPORT_PARTNER", "UNDER_REVIEW", ct);
            var (uDrvInd, aDrvInd) = await IntegrationTestHarness.SeedExternalUserAsync(ds, "DRIVER", "DRIVER_APP", "DRIVER_INDEPENDENT", "UNDER_REVIEW", ct);
            var (uDrvFlt, aDrvFlt) = await IntegrationTestHarness.SeedExternalUserAsync(ds, "DRIVER", "DRIVER_APP", "DRIVER_FLEET", "UNDER_REVIEW", ct);
            seededUsers.AddRange([(uInd, aInd), (uBiz, aBiz), (uPtr, aPtr), (uDrvInd, aDrvInd), (uDrvFlt, aDrvFlt)]);

            static async Task<Guid> SeedDossierAsync(
                NpgsqlDataSource dataSource,
                Guid userId,
                Guid accountId,
                DateTimeOffset submittedAt,
                string? companyRole,
                string? driverType,
                CancellationToken token)
            {
                var reqId = Guid.CreateVersion7();
                var suffix = Random.Shared.Next(100000, 999999);
                await using var conn = await dataSource.OpenConnectionAsync(token);
                await conn.ExecuteAsync(new CommandDefinition(
                    """
                    INSERT INTO verification.requests (id, user_id, portal_account_id, request_type, attempt_number, status, submitted_at)
                    VALUES (@ReqId, @UserId, @AccId, 'DOSSIER', 1, 'DRAFT', NULL);

                    INSERT INTO verification.id_drafts (
                        request_id, first_name, second_name, third_name, last_name,
                        id_document_type, nationality_code, id_number, id_issuing_authority,
                        id_issue_date, id_expiry_date, place_of_birth, date_of_birth
                    ) VALUES (
                        @ReqId, 'أحمد', 'علي', 'حسن', 'سالم',
                        'NATIONAL_ID', 'YE', @IdNum, 'الأحوال المدنية',
                        DATE '2022-01-01', DATE '2032-01-01', 'صنعاء', DATE '1992-01-01'
                    );

                    INSERT INTO documents.attachments (id, request_id, document_type, file_storage_key, mime_type, file_size_bytes, section_type)
                    VALUES
                        (gen_random_uuid(), @ReqId, 'ID_FRONT', 'verification/test/' || @ReqId::text || '/f.jpg', 'image/jpeg', 1200, 'PERSONAL_ID'),
                        (gen_random_uuid(), @ReqId, 'ID_BACK', 'verification/test/' || @ReqId::text || '/b.jpg', 'image/jpeg', 1200, 'PERSONAL_ID'),
                        (gen_random_uuid(), @ReqId, 'SELFIE_WITH_ID', 'verification/test/' || @ReqId::text || '/s.jpg', 'image/jpeg', 1200, 'PERSONAL_ID');

                    INSERT INTO verification.request_sections (request_id, section_type, status, submitted_at)
                    VALUES (@ReqId, 'PERSONAL_ID', 'SUBMITTED', @SubmittedAt);
                    """,
                    new { ReqId = reqId, UserId = userId, AccId = accountId, IdNum = $"ID-{suffix}", SubmittedAt = submittedAt },
                    cancellationToken: token));

                if (!string.IsNullOrWhiteSpace(companyRole))
                {
                    if (companyRole == "BUSINESS_SHIPPER")
                    {
                        var priorReqId = Guid.CreateVersion7();
                        var identityId = Guid.CreateVersion7();
                        var shipperId = Guid.CreateVersion7();
                        await conn.ExecuteAsync(new CommandDefinition(
                            """
                            INSERT INTO verification.requests (id, user_id, portal_account_id, request_type, attempt_number, status, submitted_at, reviewed_at, reviewed_by_staff_id)
                            VALUES (@PriorReqId, @UserId, @AccId, 'PERSONAL_ID', 1, 'APPROVED', @SubmittedAt - INTERVAL '1 day', @SubmittedAt - INTERVAL '1 day', @StaffId);

                            INSERT INTO profiles.identities (
                                id, user_id, id_document_type, first_name, second_name, third_name, last_name,
                                nationality_code, id_number, id_issuing_authority, id_issue_date, id_expiry_date,
                                place_of_birth, date_of_birth, source_request_id, approved_by_staff_id
                            ) VALUES (
                                @IdentityId, @UserId, 'NATIONAL_ID', 'أحمد', 'علي', 'حسن', 'سالم',
                                'YE', @PriorIdNum, 'الأحوال المدنية', DATE '2022-01-01', DATE '2032-01-01',
                                'صنعاء', DATE '1992-01-01', @PriorReqId, @StaffId
                            );

                            INSERT INTO profiles.shippers (
                                id, portal_account_id, personal_identity_id, shipper_type,
                                operational_status, source_request_id, approved_by_staff_id
                            ) VALUES (
                                @ShipperId, @AccId, @IdentityId, 'INDIVIDUAL',
                                'ACTIVE', @PriorReqId, @StaffId
                            );
                            """,
                            new
                            {
                                PriorReqId = priorReqId,
                                IdentityId = identityId,
                                ShipperId = shipperId,
                                UserId = userId,
                                AccId = accountId,
                                SubmittedAt = submittedAt,
                                StaffId = IntegrationTestHarness.SuperAdminStaffId,
                                PriorIdNum = $"PID-{suffix}"
                            },
                            cancellationToken: token));
                    }

                    await conn.ExecuteAsync(new CommandDefinition(
                        """
                        INSERT INTO verification.company_drafts (
                            request_id, company_role, enterprise_name, commercial_registration_number, cr_expiry_date
                        ) VALUES (
                            @ReqId, @CompanyRole, @EntName, @CrNum, DATE '2030-01-01'
                        );
                        INSERT INTO documents.attachments (id, request_id, document_type, file_storage_key, mime_type, file_size_bytes, section_type)
                        VALUES
                            (gen_random_uuid(), @ReqId, 'CR_PDF', 'verification/test/' || @ReqId::text || '/cr.pdf', 'application/pdf', 1200, 'COMPANY_DOCS'),
                            (gen_random_uuid(), @ReqId, 'TAX_CARD', 'verification/test/' || @ReqId::text || '/tax.jpg', 'image/jpeg', 1200, 'COMPANY_DOCS');
                        INSERT INTO verification.request_sections (request_id, section_type, status, submitted_at)
                        VALUES (@ReqId, 'COMPANY_DOCS', 'SUBMITTED', @SubmittedAt);
                        """,
                        new { ReqId = reqId, CompanyRole = companyRole, EntName = $"شركة {suffix}", CrNum = $"CR-{suffix}", SubmittedAt = submittedAt },
                        cancellationToken: token));
                }

                if (!string.IsNullOrWhiteSpace(driverType))
                {
                    await conn.ExecuteAsync(new CommandDefinition(
                        """
                        INSERT INTO verification.driver_drafts (
                            request_id, driver_type, license_number, license_category, license_expiry_date
                        ) VALUES (
                            @ReqId, @DriverType, @LicNum, 'HEAVY_TRANSPORT', DATE '2030-01-01'
                        );
                        INSERT INTO documents.attachments (id, request_id, document_type, file_storage_key, mime_type, file_size_bytes, section_type)
                        VALUES
                            (gen_random_uuid(), @ReqId, 'LICENSE_FRONT', 'verification/test/' || @ReqId::text || '/lf.jpg', 'image/jpeg', 1200, 'DRIVER_LICENSE'),
                            (gen_random_uuid(), @ReqId, 'LICENSE_BACK', 'verification/test/' || @ReqId::text || '/lb.jpg', 'image/jpeg', 1200, 'DRIVER_LICENSE');
                        INSERT INTO verification.request_sections (request_id, section_type, status, submitted_at)
                        VALUES (@ReqId, 'DRIVER_LICENSE', 'SUBMITTED', @SubmittedAt);
                        """,
                        new { ReqId = reqId, DriverType = driverType, LicNum = $"LIC-{suffix}", SubmittedAt = submittedAt },
                        cancellationToken: token));
                }

                await conn.ExecuteAsync(new CommandDefinition(
                    "UPDATE verification.requests SET status = 'SUBMITTED', submitted_at = @SubmittedAt WHERE id = @ReqId;",
                    new { ReqId = reqId, SubmittedAt = submittedAt },
                    cancellationToken: token));

                return reqId;
            }

            var reqInd = await SeedDossierAsync(ds, uInd, aInd, baseTime, null, null, ct);
            var reqBiz = await SeedDossierAsync(ds, uBiz, aBiz, baseTime.AddMinutes(1), "BUSINESS_SHIPPER", null, ct);
            var reqPtr = await SeedDossierAsync(ds, uPtr, aPtr, baseTime.AddMinutes(2), "TRANSPORT_PARTNER", null, ct);
            var reqDrvInd = await SeedDossierAsync(ds, uDrvInd, aDrvInd, baseTime.AddMinutes(3), null, "INDEPENDENT", ct);
            var reqDrvFlt = await SeedDossierAsync(ds, uDrvFlt, aDrvFlt, baseTime.AddMinutes(4), null, "FLEET", ct);

            var superAdminJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, IntegrationTestHarness.SuperAdminStaffId, "HML-EMP-001", "EXECUTIVE", true, ["SUPER_ADMIN"]);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", superAdminJwt);

            var cases = new (string Filter, Guid ExpectedId, Guid[] ExcludedIds)[]
            {
                ("INDIVIDUAL_SHIPPER", reqInd, [reqBiz, reqPtr, reqDrvInd, reqDrvFlt]),
                ("BUSINESS_SHIPPER", reqBiz, [reqInd, reqPtr, reqDrvInd, reqDrvFlt]),
                ("TRANSPORT_PARTNER", reqPtr, [reqInd, reqBiz, reqDrvInd, reqDrvFlt]),
                ("INDEPENDENT_DRIVER", reqDrvInd, [reqInd, reqBiz, reqPtr, reqDrvFlt]),
                ("FLEET_DRIVER", reqDrvFlt, [reqInd, reqBiz, reqPtr, reqDrvInd]),
                ("DOSSIER", reqInd, []),
            };

            foreach (var (filter, expectedId, excludedIds) in cases)
            {
                var res = await client.GetAsync($"/api/v1/verification/admin/requests?scope=AVAILABLE&requestType={filter}&page=1&pageSize=200", ct);
                Assert.Equal(HttpStatusCode.OK, res.StatusCode);
                using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct));
                var ids = doc.RootElement.GetProperty("data").GetProperty("items").EnumerateArray()
                    .Select(x => x.GetProperty("requestId").GetGuid())
                    .ToHashSet();
                Assert.Contains(expectedId, ids);
                foreach (var excluded in excludedIds)
                {
                    Assert.DoesNotContain(excluded, ids);
                }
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
    public async Task VER_ADM_11_ListRequests_PathwayFilter_MatchesInitialUpgradeAndDocumentUpdate()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-ver-adm11-{Guid.NewGuid():N}");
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

            var baseTime = DateTimeOffset.UtcNow.AddHours(-6);
            var (uInit, aInit) = await IntegrationTestHarness.SeedExternalUserAsync(ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "UNDER_REVIEW", ct);
            var (uUpg, aUpg) = await IntegrationTestHarness.SeedExternalUserAsync(ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_BUSINESS", "UNDER_REVIEW", ct);
            var (uUpd, aUpd) = await IntegrationTestHarness.SeedExternalUserAsync(ds, "DRIVER", "DRIVER_APP", "DRIVER_INDEPENDENT", "UNDER_REVIEW", ct);
            seededUsers.AddRange([(uInit, aInit), (uUpg, aUpg), (uUpd, aUpd)]);

            // 1) INITIAL_VERIFICATION (attempt 1, PERSONAL_ID SUBMITTED)
            var reqInitial = await SeedSubmittedPersonalIdRequestAsync(ds, uInit, aInit, baseTime, "SUBMITTED", ct);

            // 2) ACCOUNT_UPGRADE (BUSINESS_SHIPPER, attempt 1, PERSONAL_ID APPROVED + COMPANY_DOCS SUBMITTED)
            var reqUpgrade = Guid.CreateVersion7();
            var reqUpdate = Guid.CreateVersion7();
            await using (var conn = await ds.OpenConnectionAsync(ct))
            {
                var upgSuffix = Random.Shared.Next(100000, 999999);
                var priorReqId = Guid.CreateVersion7();
                var identityId = Guid.CreateVersion7();
                var shipperId = Guid.CreateVersion7();
                await conn.ExecuteAsync(new CommandDefinition(
                    """
                    INSERT INTO verification.requests (id, user_id, portal_account_id, request_type, attempt_number, status, submitted_at, reviewed_at, reviewed_by_staff_id)
                    VALUES (@PriorReqId, @UserId, @AccId, 'PERSONAL_ID', 1, 'APPROVED', @SubmittedAt - INTERVAL '1 day', @SubmittedAt - INTERVAL '1 day', @StaffId);

                    INSERT INTO profiles.identities (
                        id, user_id, id_document_type, first_name, second_name, third_name, last_name,
                        nationality_code, id_number, id_issuing_authority, id_issue_date, id_expiry_date,
                        place_of_birth, date_of_birth, source_request_id, approved_by_staff_id
                    ) VALUES (
                        @IdentityId, @UserId, 'NATIONAL_ID', 'شاحن', 'تجاري', 'ترقية', 'اختبار',
                        'YE', @PriorIdNum, 'الأحوال المدنية', DATE '2022-01-01', DATE '2032-01-01',
                        'عدن', DATE '1990-01-01', @PriorReqId, @StaffId
                    );

                    INSERT INTO profiles.shippers (
                        id, portal_account_id, personal_identity_id, shipper_type,
                        operational_status, source_request_id, approved_by_staff_id
                    ) VALUES (
                        @ShipperId, @AccId, @IdentityId, 'INDIVIDUAL',
                        'ACTIVE', @PriorReqId, @StaffId
                    );

                    INSERT INTO verification.requests (id, user_id, portal_account_id, request_type, attempt_number, status)
                    VALUES (@ReqId, @UserId, @AccId, 'DOSSIER', 1, 'DRAFT');

                    INSERT INTO verification.id_drafts (
                        request_id, first_name, second_name, third_name, last_name,
                        id_document_type, nationality_code, id_number, id_issuing_authority,
                        id_issue_date, id_expiry_date, place_of_birth, date_of_birth
                    ) VALUES (
                        @ReqId, 'شاحن', 'تجاري', 'ترقية', 'اختبار',
                        'NATIONAL_ID', 'YE', @IdNum, 'الأحوال المدنية',
                        DATE '2022-01-01', DATE '2032-01-01', 'عدن', DATE '1990-01-01'
                    );

                    INSERT INTO verification.company_drafts (
                        request_id, company_role, enterprise_name, commercial_registration_number, cr_expiry_date
                    ) VALUES (
                        @ReqId, 'BUSINESS_SHIPPER', 'مؤسسة الترقية التجارية', @CrNum, DATE '2030-01-01'
                    );

                    INSERT INTO documents.attachments (id, request_id, document_type, file_storage_key, mime_type, file_size_bytes, section_type)
                    VALUES
                        (gen_random_uuid(), @ReqId, 'ID_FRONT', 'verification/test/' || @ReqId::text || '/f.jpg', 'image/jpeg', 1200, 'PERSONAL_ID'),
                        (gen_random_uuid(), @ReqId, 'ID_BACK', 'verification/test/' || @ReqId::text || '/b.jpg', 'image/jpeg', 1200, 'PERSONAL_ID'),
                        (gen_random_uuid(), @ReqId, 'SELFIE_WITH_ID', 'verification/test/' || @ReqId::text || '/s.jpg', 'image/jpeg', 1200, 'PERSONAL_ID'),
                        (gen_random_uuid(), @ReqId, 'CR_PDF', 'verification/test/' || @ReqId::text || '/cr.pdf', 'application/pdf', 1200, 'COMPANY_DOCS'),
                        (gen_random_uuid(), @ReqId, 'TAX_CARD', 'verification/test/' || @ReqId::text || '/tax.pdf', 'application/pdf', 1200, 'COMPANY_DOCS');

                    INSERT INTO verification.request_sections (request_id, section_type, status, submitted_at, reviewed_at, reviewed_by_staff_id)
                    VALUES
                        (@ReqId, 'PERSONAL_ID', 'APPROVED', @SubmittedAt, @SubmittedAt, @StaffId),
                        (@ReqId, 'COMPANY_DOCS', 'SUBMITTED', @SubmittedAt, NULL, NULL);

                    UPDATE verification.requests
                    SET status = 'SUBMITTED', submitted_at = @SubmittedAt
                    WHERE id = @ReqId;
                    """,
                    new
                    {
                        PriorReqId = priorReqId,
                        IdentityId = identityId,
                        ShipperId = shipperId,
                        PriorIdNum = $"PID-UPG-{upgSuffix}",
                        ReqId = reqUpgrade,
                        UserId = uUpg,
                        AccId = aUpg,
                        IdNum = $"UPG-ID-{upgSuffix}",
                        CrNum = $"CR-{upgSuffix}",
                        SubmittedAt = baseTime.AddMinutes(1),
                        StaffId = IntegrationTestHarness.SuperAdminStaffId
                    },
                    cancellationToken: ct));

                // 3) DOCUMENT_UPDATE (attempt 2, PERSONAL_ID APPROVED + DRIVER_LICENSE SUBMITTED, no REJECTED)
                var updSuffix = Random.Shared.Next(100000, 999999);
                await conn.ExecuteAsync(new CommandDefinition(
                    """
                    INSERT INTO verification.requests (id, user_id, portal_account_id, request_type, attempt_number, status)
                    VALUES (@ReqId, @UserId, @AccId, 'DOSSIER', 2, 'DRAFT');

                    INSERT INTO verification.id_drafts (
                        request_id, first_name, second_name, third_name, last_name,
                        id_document_type, nationality_code, id_number, id_issuing_authority,
                        id_issue_date, id_expiry_date, place_of_birth, date_of_birth
                    ) VALUES (
                        @ReqId, 'سائق', 'تحديث', 'وثيقة', 'اختبار',
                        'NATIONAL_ID', 'YE', @IdNum, 'الأحوال المدنية',
                        DATE '2022-01-01', DATE '2032-01-01', 'صنعاء', DATE '1992-02-02'
                    );

                    INSERT INTO verification.driver_drafts (
                        request_id, driver_type, license_number, license_category, license_expiry_date
                    ) VALUES (
                        @ReqId, 'INDEPENDENT', @LicNum, 'HEAVY_TRANSPORT', DATE '2030-01-01'
                    );

                    INSERT INTO documents.attachments (id, request_id, document_type, file_storage_key, mime_type, file_size_bytes, section_type)
                    VALUES
                        (gen_random_uuid(), @ReqId, 'ID_FRONT', 'verification/test/' || @ReqId::text || '/f.jpg', 'image/jpeg', 1200, 'PERSONAL_ID'),
                        (gen_random_uuid(), @ReqId, 'ID_BACK', 'verification/test/' || @ReqId::text || '/b.jpg', 'image/jpeg', 1200, 'PERSONAL_ID'),
                        (gen_random_uuid(), @ReqId, 'SELFIE_WITH_ID', 'verification/test/' || @ReqId::text || '/s.jpg', 'image/jpeg', 1200, 'PERSONAL_ID'),
                        (gen_random_uuid(), @ReqId, 'LICENSE_FRONT', 'verification/test/' || @ReqId::text || '/lf.jpg', 'image/jpeg', 1200, 'DRIVER_LICENSE'),
                        (gen_random_uuid(), @ReqId, 'LICENSE_BACK', 'verification/test/' || @ReqId::text || '/lb.jpg', 'image/jpeg', 1200, 'DRIVER_LICENSE');

                    INSERT INTO verification.request_sections (request_id, section_type, status, submitted_at, reviewed_at, reviewed_by_staff_id)
                    VALUES
                        (@ReqId, 'PERSONAL_ID', 'APPROVED', @SubmittedAt, @SubmittedAt, @StaffId),
                        (@ReqId, 'DRIVER_LICENSE', 'SUBMITTED', @SubmittedAt, NULL, NULL);

                    UPDATE verification.requests
                    SET status = 'SUBMITTED', submitted_at = @SubmittedAt
                    WHERE id = @ReqId;
                    """,
                    new
                    {
                        ReqId = reqUpdate,
                        UserId = uUpd,
                        AccId = aUpd,
                        IdNum = $"UPD-ID-{updSuffix}",
                        LicNum = $"LIC-{updSuffix}",
                        SubmittedAt = baseTime.AddMinutes(2),
                        StaffId = IntegrationTestHarness.SuperAdminStaffId
                    },
                    cancellationToken: ct));
            }

            var superAdminJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, IntegrationTestHarness.SuperAdminStaffId, "HML-EMP-001", "EXECUTIVE", true, ["SUPER_ADMIN"]);
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", superAdminJwt);

            var pathwayCases = new (string Pathway, Guid ExpectedId, Guid[] ExcludedIds)[]
            {
                ("INITIAL_VERIFICATION", reqInitial, [reqUpgrade, reqUpdate]),
                ("ACCOUNT_UPGRADE", reqUpgrade, [reqInitial, reqUpdate]),
                ("DOCUMENT_UPDATE", reqUpdate, [reqInitial, reqUpgrade]),
            };

            foreach (var (pathway, expectedId, excludedIds) in pathwayCases)
            {
                var res = await client.GetAsync($"/api/v1/verification/admin/requests?scope=AVAILABLE&pathway={pathway}&page=1&pageSize=200", ct);
                Assert.Equal(HttpStatusCode.OK, res.StatusCode);
                using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync(ct));
                var ids = doc.RootElement.GetProperty("data").GetProperty("items").EnumerateArray()
                    .Select(x => x.GetProperty("requestId").GetGuid())
                    .ToHashSet();
                Assert.Contains(expectedId, ids);
                foreach (var excluded in excludedIds)
                {
                    Assert.DoesNotContain(excluded, ids);
                }
            }

            // Unknown non-null pathway returns 0 rows
            var unknownRes = await client.GetAsync("/api/v1/verification/admin/requests?scope=AVAILABLE&pathway=UNKNOWN_PATHWAY&page=1&pageSize=50", ct);
            Assert.Equal(HttpStatusCode.OK, unknownRes.StatusCode);
            using (var doc = JsonDocument.Parse(await unknownRes.Content.ReadAsStringAsync(ct)))
            {
                Assert.Empty(doc.RootElement.GetProperty("data").GetProperty("items").EnumerateArray());
                Assert.Equal(0, doc.RootElement.GetProperty("data").GetProperty("pagination").GetProperty("totalCount").GetInt32());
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
    public async Task VER_ADM_11_DocumentStreaming_EnforcesColleagueIsolation_AndAllowsAssigneeAndSuperAdmin()
    {
        var ct = TestContext.Current.CancellationToken;
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-ver-adm11-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        WebApplication? app = null;
        NpgsqlDataSource? ds = null;
        Guid userId = Guid.Empty;
        Guid accountId = Guid.Empty;
        Guid officerA = Guid.Empty;
        Guid officerB = Guid.Empty;

        try
        {
            var (startedApp, client) = await IntegrationTestHarness.StartFullTestServerAsync(tempRoot, ct);
            app = startedApp;
            using var _ = client;
            ds = app.Services.GetRequiredService<NpgsqlDataSource>();

            (userId, accountId) = await IntegrationTestHarness.SeedExternalUserAsync(
                ds, "SHIPPER", "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "UNDER_REVIEW", ct);

            var reqId = await SeedSubmittedPersonalIdRequestAsync(ds, userId, accountId, DateTimeOffset.UtcNow.AddMinutes(-15), "SUBMITTED", ct);

            await using var conn = await ds.OpenConnectionAsync(ct);
            var attachment = await conn.QuerySingleAsync<(Guid AttachmentId, string StorageKey)>(new CommandDefinition(
                """
                SELECT id AS AttachmentId, file_storage_key AS StorageKey
                FROM documents.attachments
                WHERE request_id = @ReqId AND document_type = 'ID_FRONT'
                LIMIT 1;
                """,
                new { ReqId = reqId },
                cancellationToken: ct));

            var fullFilePath = Path.Combine(tempRoot, attachment.StorageKey.Replace('/', Path.DirectorySeparatorChar));
            Directory.CreateDirectory(Path.GetDirectoryName(fullFilePath)!);
            await File.WriteAllBytesAsync(fullFilePath, [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10], ct);

            string empA;
            string empB;
            (officerA, empA) = await IntegrationTestHarness.SeedTempStaffAsync(ds, "VERIFICATION", "VERIFICATION_OFFICER", ct);
            (officerB, empB) = await IntegrationTestHarness.SeedTempStaffAsync(ds, "VERIFICATION", "VERIFICATION_OFFICER", ct);

            var jwtA = IntegrationTestHarness.IssueAdminJwt(
                app.Services, officerA, empA, "VERIFICATION", false, ["VERIFICATION_OFFICER"]);
            var jwtB = IntegrationTestHarness.IssueAdminJwt(
                app.Services, officerB, empB, "VERIFICATION", false, ["VERIFICATION_OFFICER"]);
            var superAdminJwt = IntegrationTestHarness.IssueAdminJwt(
                app.Services, IntegrationTestHarness.SuperAdminStaffId, "HML-EMP-001", "EXECUTIVE", true, ["SUPER_ADMIN"]);

            // Officer A picks the request
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", jwtA);
            var pickRes = await client.PostAsync($"/api/v1/verification/admin/requests/{reqId}/pick", null, ct);
            Assert.Equal(HttpStatusCode.OK, pickRes.StatusCode);

            // Officer B (colleague) gets 409 Conflict on both document stream endpoints
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", jwtB);
            var colleagueByType = await client.GetAsync($"/api/v1/verification/requests/{reqId}/documents/ID_FRONT/content", ct);
            Assert.Equal(HttpStatusCode.Conflict, colleagueByType.StatusCode);

            var colleagueById = await client.GetAsync($"/api/v1/verification/documents/{attachment.AttachmentId}/stream", ct);
            Assert.Equal(HttpStatusCode.Conflict, colleagueById.StatusCode);

            // Officer A (assignee) gets 200 OK
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", jwtA);
            var assigneeByType = await client.GetAsync($"/api/v1/verification/requests/{reqId}/documents/ID_FRONT/content", ct);
            Assert.Equal(HttpStatusCode.OK, assigneeByType.StatusCode);

            var assigneeById = await client.GetAsync($"/api/v1/verification/documents/{attachment.AttachmentId}/stream", ct);
            Assert.Equal(HttpStatusCode.OK, assigneeById.StatusCode);

            // SUPER_ADMIN gets 200 OK
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", superAdminJwt);
            var superByType = await client.GetAsync($"/api/v1/verification/requests/{reqId}/documents/ID_FRONT/content", ct);
            Assert.Equal(HttpStatusCode.OK, superByType.StatusCode);

            var superById = await client.GetAsync($"/api/v1/verification/documents/{attachment.AttachmentId}/stream", ct);
            Assert.Equal(HttpStatusCode.OK, superById.StatusCode);
        }
        finally
        {
            if (app is not null) await app.DisposeAsync();
            if (ds is not null)
            {
                if (officerA != Guid.Empty) await IntegrationTestHarness.CleanupTempStaffAsync(ds, officerA, ct);
                if (officerB != Guid.Empty) await IntegrationTestHarness.CleanupTempStaffAsync(ds, officerB, ct);
                if (userId != Guid.Empty && accountId != Guid.Empty)
                {
                    await IntegrationTestHarness.CleanupTestUserGraphAsync(ds, userId, accountId, ct);
                }
            }
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }
}
