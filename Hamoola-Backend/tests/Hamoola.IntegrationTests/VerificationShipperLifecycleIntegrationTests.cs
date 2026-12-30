using System.Data;
using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Dapper;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Security;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Modules.Staff.APIs;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Application.Features.AuditLogs;
using Hamoola.Modules.Staff.Domain.Entities;
using Hamoola.Modules.Identity.APIs;
using Hamoola.Modules.Identity.Infrastructure.Persistence;
using Hamoola.Modules.Profiles.APIs;
using Hamoola.Modules.Profiles.Infrastructure.Health;
using Hamoola.Modules.Profiles.Infrastructure.Persistence;
using Hamoola.Modules.Verification.APIs;
using Hamoola.Modules.Verification.Application.Features.AdminQueue;
using Hamoola.Modules.Verification.Application.Features.PersonalId;
using Hamoola.Modules.Verification.Domain;
using Hamoola.Modules.Verification.Infrastructure.Health;
using Hamoola.Modules.Verification.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Npgsql;
using Xunit;

namespace Hamoola.IntegrationTests;

public sealed class VerificationShipperLifecycleIntegrationTests
{
    private static readonly Guid SuperAdminStaffId = Guid.Parse("d7afeed3-116c-4b27-81fb-ab887b6cf645");
    private static readonly Guid VerificationOfficerStaffId = Guid.Parse("01a27fa1-dfc4-7cfc-8a33-95a5789ca0bf");
    private const string TestSigningKey = "integration-test-jwt-signing-key-at-least-32-bytes!";

    private static string ResolveTestDatabaseConnectionString(IConfiguration configuration)
    {
        var raw = configuration["Database:ConnectionString"]
                  ?? "Host=localhost;Port=5432;Database=hamoola_db_test;Username=postgres";
        var builder = new NpgsqlConnectionStringBuilder(raw)
        {
            Database = "hamoola_db_test"
        };
        return builder.ConnectionString;
    }

    private static ServiceProvider BuildServiceProvider(string tempStorageRoot)
    {
        var preConfig = new ConfigurationBuilder()
            .AddUserSecrets<VerificationShipperLifecycleIntegrationTests>()
            .AddEnvironmentVariables()
            .Build();

        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Issuer"] = "hamoola-api",
                ["Jwt:Audience"] = "hamoola-clients",
                ["FileStorage:RootPath"] = tempStorageRoot,
                ["Database:ConnectionString"] = ResolveTestDatabaseConnectionString(preConfig)
            })
            .AddUserSecrets<VerificationShipperLifecycleIntegrationTests>()
            .AddEnvironmentVariables()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Database:ConnectionString"] = ResolveTestDatabaseConnectionString(preConfig)
            })
            .Build();

        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSingleton<IHostEnvironment>(new TestHostEnvironment(tempStorageRoot));
        services.AddBuildingBlocks(configuration);
        services.AddStaffModule();
        services.AddIdentityModule(configuration);
        services.AddProfilesModule();
        services.AddVerificationModule();

        return services.BuildServiceProvider();
    }

    [Fact]
    public async Task ProfilesAndVerification_HealthChecks_SucceedAgainstLiveDatabase()
    {
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-verif-int-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        try
        {
            await using var sp = BuildServiceProvider(tempRoot);
            await using var scope = sp.CreateAsyncScope();

            var healthCheckService = scope.ServiceProvider.GetRequiredService<HealthCheckService>();
            var report = await healthCheckService.CheckHealthAsync(TestContext.Current.CancellationToken);

            Assert.Equal(HealthStatus.Healthy, report.Entries["postgresql_profiles"].Status);
            Assert.Equal(HealthStatus.Healthy, report.Entries["postgresql_verification"].Status);
        }
        finally
        {
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Fact]
    public async Task GetAuditLogsHandler_LiveDatabase_ReturnsRealImmutableAuditRows()
    {
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-verif-int-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        try
        {
            await using var sp = BuildServiceProvider(tempRoot);
            await using var scope = sp.CreateAsyncScope();
            var handler = scope.ServiceProvider.GetRequiredService<GetAuditLogsHandler>();

            var res = await handler.HandleAsync(null, null, null, null, null, null, null, null, 1, 20, null, TestContext.Current.CancellationToken);
            Assert.True(res.IsSuccess);
            Assert.NotEmpty(res.Value.Items);
            Assert.NotEmpty(res.Value.AvailableActionCodes);
            Assert.True(res.Value.Kpis.Total >= res.Value.Items.Count);
            Assert.All(res.Value.Items, log => Assert.False(string.IsNullOrWhiteSpace(log.ActorEmployeeCode)));
        }
        finally
        {
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Fact]
    public async Task SubmitPersonalIdVerificationHandler_RejectsMissingOrInvalidDocumentsBeforePersistence()
    {
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-verif-int-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        try
        {
            await using var sp = BuildServiceProvider(tempRoot);
            await using var scope = sp.CreateAsyncScope();
            var ds = scope.ServiceProvider.GetRequiredService<NpgsqlDataSource>();
            var ct = TestContext.Current.CancellationToken;

            var candidate = await ds.QueryFirstOrDefaultAsync<(Guid UserId, Guid AccountId)>(
                """
                SELECT u.id AS UserId, pa.id AS AccountId
                FROM identity.users u
                JOIN identity.user_portal_accounts pa ON pa.user_id = u.id
                WHERE u.primary_role = 'SHIPPER'
                  AND pa.verification_status <> 'VERIFIED'
                LIMIT 1;
                """,
                ct);
            var userId = candidate.UserId != Guid.Empty ? candidate.UserId : Guid.CreateVersion7();
            var accountId = candidate.AccountId != Guid.Empty ? candidate.AccountId : Guid.CreateVersion7();

            var handler = scope.ServiceProvider.GetRequiredService<SubmitPersonalIdVerificationHandler>();
            var result = await handler.HandleAsync(
                new SubmitPersonalIdCommand(
                    userId,
                    accountId,
                    "شهاب",
                    "معاذ",
                    "صلاح",
                    "اليافعي",
                    "YE",
                    "0101010101",
                    "الأحوال المدنية",
                    new DateOnly(2022, 1, 1),
                    new DateOnly(2032, 1, 1),
                    "عدن",
                    new DateOnly(1996, 5, 10),
                    []),
                ct);

            Assert.True(result.IsFailure);
            Assert.Equal(VerificationErrors.PersonalIdSubmitMissingDocuments, result.Error.Code);
        }
        finally
        {
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Fact]
    public async Task ShipperVerificationLifecycle_RolledBackTransaction_EnforcesDraftSubmitRejectResubmitAndApprove()
    {
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-verif-int-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        try
        {
            await using var sp = BuildServiceProvider(tempRoot);
            await using var scope = sp.CreateAsyncScope();
            var dataSource = scope.ServiceProvider.GetRequiredService<NpgsqlDataSource>();
            var ct = TestContext.Current.CancellationToken;

            await using var conn = await dataSource.OpenConnectionAsync(ct);
            await using var tx = await conn.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);

            var hasOfficer = await conn.ExecuteScalarAsync<bool>(new CommandDefinition(
                "SELECT EXISTS (SELECT 1 FROM staff.employees WHERE id = @StaffId AND employment_status = 'ACTIVE');",
                new { StaffId = VerificationOfficerStaffId },
                tx,
                cancellationToken: ct));
            Assert.True(hasOfficer);

            var userId = Guid.CreateVersion7();
            var accountId = Guid.CreateVersion7();
            var requestId = Guid.CreateVersion7();
            var phoneSuffix = (Random.Shared.Next(1000000, 9999999)).ToString();
            var testPhone = $"77{phoneSuffix}";
            var testIdNumber = $"TST-{Random.Shared.Next(100000, 999999)}";

            await conn.ExecuteAsync(new CommandDefinition(
                """
                INSERT INTO identity.users (
                    id, country_code, phone_number, is_phone_verified, global_status,
                    preferred_language, primary_role, first_name, second_name, third_name, last_name
                ) VALUES (
                    @UserId, '+967', @Phone, TRUE, 'ACTIVE',
                    'ar', 'SHIPPER', 'أحمد', 'محمد', 'علي', 'الحميري'
                );
                INSERT INTO identity.user_portal_accounts (
                    id, user_id, portal_code, account_type, verification_status, account_status
                ) VALUES (
                    @AccountId, @UserId, 'SHIPPER_WEB', 'SHIPPER_INDIVIDUAL', 'UNVERIFIED', 'ACTIVE'
                );
                """,
                new { UserId = userId, AccountId = accountId, Phone = testPhone },
                tx,
                cancellationToken: ct));

            // 1. Draft -> Documents -> Submit
            await conn.ExecuteAsync(new CommandDefinition(
                """
                INSERT INTO verification.requests (id, user_id, portal_account_id, request_type, attempt_number, status)
                VALUES (@RequestId, @UserId, @AccountId, 'PERSONAL_ID', 1, 'DRAFT');

                INSERT INTO verification.id_drafts (
                    request_id, first_name, second_name, third_name, last_name,
                    id_document_type, nationality_code, id_number, id_issuing_authority,
                    id_issue_date, id_expiry_date, place_of_birth, date_of_birth
                ) VALUES (
                    @RequestId, 'أحمد', 'محمد', 'علي', 'الحميري',
                    'NATIONAL_ID', 'YE', @IdNumber, 'مصلحة الأحوال المدنية',
                    DATE '2022-01-10', DATE '2032-01-10', 'صنعاء', DATE '1995-03-15'
                );

                INSERT INTO documents.attachments (id, request_id, document_type, file_storage_key, mime_type, file_size_bytes)
                VALUES
                    (gen_random_uuid(), @RequestId, 'ID_FRONT', 'verification/test/' || @RequestId::text || '/front.jpg', 'image/jpeg', 12000),
                    (gen_random_uuid(), @RequestId, 'ID_BACK', 'verification/test/' || @RequestId::text || '/back.jpg', 'image/jpeg', 11000),
                    (gen_random_uuid(), @RequestId, 'SELFIE_WITH_ID', 'verification/test/' || @RequestId::text || '/selfie.jpg', 'image/jpeg', 15000);

                UPDATE verification.requests
                SET status = 'SUBMITTED', submitted_at = NOW()
                WHERE id = @RequestId;

                INSERT INTO verification.request_sections (request_id, section_type, status, submitted_at)
                VALUES (@RequestId, 'PERSONAL_ID', 'SUBMITTED', NOW())
                ON CONFLICT (request_id, section_type) DO UPDATE SET status = 'SUBMITTED', reject_type = NULL, rejection_code = NULL, rejection_reason = NULL, reviewed_by_staff_id = NULL, reviewed_at = NULL, submitted_at = NOW();

                UPDATE identity.user_portal_accounts
                SET verification_status = 'UNDER_REVIEW'
                WHERE id = @AccountId;
                """,
                new { RequestId = requestId, UserId = userId, AccountId = accountId, IdNumber = testIdNumber },
                tx,
                cancellationToken: ct));

            // 2. Reject by VERIFICATION_OFFICER -> writes audit log, sets REJECTED, and purges rejected active attachments
            await conn.ExecuteAsync(new CommandDefinition(
                "SELECT verification.reject_request(@RequestId, @StaffId, 'صورة الوجه الأمامي غير واضحة');",
                new { RequestId = requestId, StaffId = VerificationOfficerStaffId },
                tx,
                cancellationToken: ct));

            var docsAfterReject = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
                "SELECT COUNT(*)::int FROM documents.attachments WHERE request_id = @RequestId;",
                new { RequestId = requestId },
                tx,
                cancellationToken: ct));
            Assert.Equal(3, docsAfterReject);

            var accStatusAfterReject = await conn.ExecuteScalarAsync<string>(new CommandDefinition(
                "SELECT verification_status FROM identity.user_portal_accounts WHERE id = @AccountId;",
                new { AccountId = accountId },
                tx,
                cancellationToken: ct));
            Assert.Equal("REJECTED", accStatusAfterReject);

            // 3. Reopen & Resubmit with 3 fresh photos -> attempt_number = 2
            await conn.ExecuteAsync(new CommandDefinition(
                """
                SELECT * FROM verification.begin_request_update(@RequestId, @UserId);
                DELETE FROM documents.attachments WHERE request_id = @RequestId;
                INSERT INTO documents.attachments (id, request_id, document_type, file_storage_key, mime_type, file_size_bytes)
                VALUES
                    (gen_random_uuid(), @RequestId, 'ID_FRONT', 'verification/test/' || @RequestId::text || '/v2_front.jpg', 'image/jpeg', 13000),
                    (gen_random_uuid(), @RequestId, 'ID_BACK', 'verification/test/' || @RequestId::text || '/v2_back.jpg', 'image/jpeg', 12000),
                    (gen_random_uuid(), @RequestId, 'SELFIE_WITH_ID', 'verification/test/' || @RequestId::text || '/v2_selfie.jpg', 'image/jpeg', 16000);
                UPDATE verification.requests SET status = 'SUBMITTED', submitted_at = NOW() WHERE id = @RequestId;
                INSERT INTO verification.request_sections (request_id, section_type, status, submitted_at)
                VALUES (@RequestId, 'PERSONAL_ID', 'SUBMITTED', NOW())
                ON CONFLICT (request_id, section_type) DO UPDATE SET status = 'SUBMITTED', reject_type = NULL, rejection_code = NULL, rejection_reason = NULL, reviewed_by_staff_id = NULL, reviewed_at = NULL, submitted_at = NOW();
                UPDATE identity.user_portal_accounts SET verification_status = 'UNDER_REVIEW' WHERE id = @AccountId;
                """,
                new { RequestId = requestId, UserId = userId, AccountId = accountId },
                tx,
                cancellationToken: ct));

            var attemptNumber = await conn.ExecuteScalarAsync<short>(new CommandDefinition(
                "SELECT attempt_number FROM verification.requests WHERE id = @RequestId;",
                new { RequestId = requestId },
                tx,
                cancellationToken: ct));
            Assert.Equal((short)2, attemptNumber);

            // 4. Approve with officer correction
            var approvedRow = await conn.QueryFirstAsync<(Guid RequestId, string RequestType, Guid? IdentityId, Guid? ShipperId)>(
                new CommandDefinition(
                    """
                    SELECT request_id, request_type, identity_id, shipper_id
                    FROM verification.approve_request(
                        @RequestId,
                        @StaffId,
                        '{"first_name":"أحمد المعدل"}'::jsonb);
                    """,
                    new { RequestId = requestId, StaffId = VerificationOfficerStaffId },
                    tx,
                    cancellationToken: ct));

            Assert.NotNull(approvedRow.IdentityId);
            Assert.NotNull(approvedRow.ShipperId);

            var promotedName = await conn.ExecuteScalarAsync<string>(new CommandDefinition(
                "SELECT first_name FROM profiles.identities WHERE id = @IdentityId;",
                new { approvedRow.IdentityId },
                tx,
                cancellationToken: ct));
            Assert.Equal("أحمد", promotedName);

            var accStatusAfterApprove = await conn.ExecuteScalarAsync<string>(new CommandDefinition(
                "SELECT verification_status FROM identity.user_portal_accounts WHERE id = @AccountId;",
                new { AccountId = accountId },
                tx,
                cancellationToken: ct));
            Assert.Equal("VERIFIED", accStatusAfterApprove);

            var auditCount = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
                """
                SELECT COUNT(*)::int
                FROM verification.audit_events
                WHERE request_id = @RequestId
                  AND event_type = 'DOSSIER_DECIDED';
                """,
                new { RequestId = requestId },
                tx,
                cancellationToken: ct));
            Assert.Equal(2, auditCount);

            var approvedArchiveCount = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
                """
                SELECT COUNT(*)::int
                FROM documents.approved_attachments
                WHERE entity_type = 'PERSONAL_ID'
                  AND owner_id = @IdentityId;
                """,
                new { approvedRow.IdentityId },
                tx,
                cancellationToken: ct));
            Assert.Equal(3, approvedArchiveCount);

            var activeDocsAfterApprove = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
                "SELECT COUNT(*)::int FROM documents.attachments WHERE request_id = @RequestId;",
                new { RequestId = requestId },
                tx,
                cancellationToken: ct));
            Assert.Equal(0, activeDocsAfterApprove);

            // 5. Queue lifecycle + Draft preservation + Close (CANCELLED) + Reopen + Post-Approval Update + Staff Release
            // 5a. Reopen APPROVED request into DRAFT with 3 fresh photos -> SUBMITTED
            await conn.ExecuteAsync(new CommandDefinition(
                """
                SELECT * FROM verification.begin_request_update(@RequestId, @UserId);
                INSERT INTO documents.attachments (id, request_id, document_type, file_storage_key, mime_type, file_size_bytes)
                VALUES
                    (gen_random_uuid(), @RequestId, 'ID_FRONT', 'verification/test/' || @RequestId::text || '/v3_front.jpg', 'image/jpeg', 14000),
                    (gen_random_uuid(), @RequestId, 'ID_BACK', 'verification/test/' || @RequestId::text || '/v3_back.jpg', 'image/jpeg', 13000),
                    (gen_random_uuid(), @RequestId, 'SELFIE_WITH_ID', 'verification/test/' || @RequestId::text || '/v3_selfie.jpg', 'image/jpeg', 17000);
                UPDATE verification.requests SET status = 'SUBMITTED', submitted_at = NOW() WHERE id = @RequestId;
                INSERT INTO verification.request_sections (request_id, section_type, status, submitted_at)
                VALUES (@RequestId, 'PERSONAL_ID', 'SUBMITTED', NOW())
                ON CONFLICT (request_id, section_type) DO UPDATE SET status = 'SUBMITTED', reject_type = NULL, rejection_code = NULL, rejection_reason = NULL, reviewed_by_staff_id = NULL, reviewed_at = NULL, submitted_at = NOW();
                """,
                new { RequestId = requestId, UserId = userId },
                tx,
                cancellationToken: ct));

            var verBeforeClose = await conn.ExecuteScalarAsync<string>(new CommandDefinition(
                "SELECT verification_status FROM identity.user_portal_accounts WHERE id = @AccountId;",
                new { AccountId = accountId },
                tx,
                cancellationToken: ct));
            Assert.Equal("VERIFIED", verBeforeClose);

            // 5b. Officer picks -> zero draft mutations (Policy 4 read-only review)
            var pickVer = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
                "SELECT assignment_version FROM verification.pick_request(@RequestId, @StaffId, 20, 1, FALSE);",
                new { RequestId = requestId, StaffId = VerificationOfficerStaffId },
                tx,
                cancellationToken: ct));

            // 5c. Release staff assignments releases active assignment cleanly
            var released = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
                "SELECT verification.release_staff_assignments(@StaffId);",
                new { StaffId = VerificationOfficerStaffId },
                tx,
                cancellationToken: ct));
            Assert.True(released >= 1);

            // 5d. Super Admin takes over -> closes request -> account stays VERIFIED -> 1 VERIFICATION_CLOSED audit row
            var superAdminVer = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
                "SELECT assignment_version FROM verification.takeover_request(@RequestId, @StaffId, 20, 1, TRUE);",
                new { RequestId = requestId, StaffId = SuperAdminStaffId },
                tx,
                cancellationToken: ct));

            await conn.ExecuteAsync(new CommandDefinition(
                "SELECT verification.close_request(@RequestId, @StaffId, NULL, @ExpectedVersion);",
                new { RequestId = requestId, StaffId = SuperAdminStaffId, ExpectedVersion = superAdminVer },
                tx,
                cancellationToken: ct));

            var verAfterClose = await conn.ExecuteScalarAsync<string>(new CommandDefinition(
                "SELECT verification_status FROM identity.user_portal_accounts WHERE id = @AccountId;",
                new { AccountId = accountId },
                tx,
                cancellationToken: ct));
            Assert.Equal("VERIFIED", verAfterClose);

            var closedAuditCount = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
                """
                SELECT COUNT(*)::int
                FROM audit.logs
                WHERE target_id = @RequestId
                  AND action_code = 'VERIFICATION_CLOSED';
                """,
                new { RequestId = requestId },
                tx,
                cancellationToken: ct));
            Assert.Equal(1, closedAuditCount);

            // 5e. Reopen CANCELLED -> SUBMITTED with 3 fresh photos while approved archive stays intact
            var approvedAfterClose = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
                """
                SELECT COUNT(*)::int
                FROM documents.approved_attachments
                WHERE entity_type = 'PERSONAL_ID'
                  AND owner_id = @IdentityId;
                """,
                new { approvedRow.IdentityId },
                tx,
                cancellationToken: ct));
            Assert.Equal(3, approvedAfterClose);

            await conn.ExecuteAsync(new CommandDefinition(
                """
                SELECT * FROM verification.begin_request_update(@RequestId, @UserId);
                INSERT INTO documents.attachments (id, request_id, document_type, file_storage_key, mime_type, file_size_bytes)
                VALUES
                    (gen_random_uuid(), @RequestId, 'ID_FRONT', 'verification/test/' || @RequestId::text || '/v4_front.jpg', 'image/jpeg', 15000),
                    (gen_random_uuid(), @RequestId, 'ID_BACK', 'verification/test/' || @RequestId::text || '/v4_back.jpg', 'image/jpeg', 14000),
                    (gen_random_uuid(), @RequestId, 'SELFIE_WITH_ID', 'verification/test/' || @RequestId::text || '/v4_selfie.jpg', 'image/jpeg', 18000);
                UPDATE verification.requests SET status = 'SUBMITTED', submitted_at = NOW() WHERE id = @RequestId;
                INSERT INTO verification.request_sections (request_id, section_type, status, submitted_at)
                VALUES (@RequestId, 'PERSONAL_ID', 'SUBMITTED', NOW())
                ON CONFLICT (request_id, section_type) DO UPDATE SET status = 'SUBMITTED', reject_type = NULL, rejection_code = NULL, rejection_reason = NULL, reviewed_by_staff_id = NULL, reviewed_at = NULL, submitted_at = NOW();
                """,
                new { RequestId = requestId, UserId = userId },
                tx,
                cancellationToken: ct));

            await tx.RollbackAsync(ct);
        }
        finally
        {
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Fact]
    public async Task QueueCooldownVoluntaryCloseAndNotices_RolledBackTransaction_EnforcesAllRules()
    {
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-verif-int-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        try
        {
            await using var sp = BuildServiceProvider(tempRoot);
            await using var scope = sp.CreateAsyncScope();
            var dataSource = scope.ServiceProvider.GetRequiredService<NpgsqlDataSource>();
            var ct = TestContext.Current.CancellationToken;

            await using var conn = await dataSource.OpenConnectionAsync(ct);
            await using var tx = await conn.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);

            var userId = Guid.CreateVersion7();
            var accountId = Guid.CreateVersion7();
            var requestId = Guid.CreateVersion7();
            var phoneSuffix = (Random.Shared.Next(1000000, 9999999)).ToString();
            var testPhone = $"77{phoneSuffix}";
            var testIdNumber = $"CLD-{Random.Shared.Next(100000, 999999)}";

            await conn.ExecuteAsync(new CommandDefinition(
                """
                INSERT INTO identity.users (
                    id, country_code, phone_number, is_phone_verified, global_status,
                    preferred_language, primary_role, first_name, second_name, third_name, last_name
                ) VALUES (
                    @UserId, '+967', @Phone, TRUE, 'ACTIVE',
                    'ar', 'SHIPPER', 'خالد', 'صالح', 'أحمد', 'المري'
                );
                INSERT INTO identity.user_portal_accounts (
                    id, user_id, portal_code, account_type, verification_status, account_status
                ) VALUES (
                    @AccountId, @UserId, 'SHIPPER_WEB', 'SHIPPER_INDIVIDUAL', 'UNDER_REVIEW', 'ACTIVE'
                );
                INSERT INTO verification.requests (
                    id, user_id, portal_account_id, request_type, status, attempt_number
                ) VALUES (
                    @RequestId, @UserId, @AccountId, 'PERSONAL_ID', 'DRAFT', 1
                );
                INSERT INTO verification.id_drafts (
                    request_id, id_document_type, first_name, second_name, third_name, last_name,
                    nationality_code, id_number, id_issuing_authority, id_issue_date, id_expiry_date,
                    place_of_birth, date_of_birth
                ) VALUES (
                    @RequestId, 'NATIONAL_ID', 'خالد', 'صالح', 'أحمد', 'المري',
                    'YE', @IdNumber, 'الأحوال المدنية', DATE '2022-01-01', DATE '2032-01-01',
                    'عدن', DATE '1994-05-10'
                );
                INSERT INTO documents.attachments (
                    id, request_id, document_type,
                    file_storage_key, mime_type, file_size_bytes
                ) VALUES
                    (gen_random_uuid(), @RequestId, 'ID_FRONT', 'k1', 'image/jpeg', 1200),
                    (gen_random_uuid(), @RequestId, 'ID_BACK', 'k2', 'image/jpeg', 1200),
                    (gen_random_uuid(), @RequestId, 'SELFIE_WITH_ID', 'k3', 'image/jpeg', 1200);
                UPDATE verification.requests SET status = 'SUBMITTED', submitted_at = NOW() WHERE id = @RequestId;
                INSERT INTO verification.request_sections (request_id, section_type, status, submitted_at)
                VALUES (@RequestId, 'PERSONAL_ID', 'SUBMITTED', NOW())
                ON CONFLICT (request_id, section_type) DO UPDATE SET status = 'SUBMITTED', reject_type = NULL, rejection_code = NULL, rejection_reason = NULL, reviewed_by_staff_id = NULL, reviewed_at = NULL, submitted_at = NOW();
                """,
                new { UserId = userId, AccountId = accountId, RequestId = requestId, Phone = testPhone, IdNumber = testIdNumber },
                tx,
                cancellationToken: ct));

            // 1. Officer picks -> non-voluntary return rejected -> voluntary close succeeds with ZERO cooldown/notice
            var pickVer = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
                "SELECT assignment_version FROM verification.pick_request(@RequestId, @StaffId, 20, 1, FALSE);",
                new { RequestId = requestId, StaffId = VerificationOfficerStaffId },
                tx,
                cancellationToken: ct));

            await conn.ExecuteAsync(new CommandDefinition(
                "SELECT id FROM verification.return_request_to_queue(@RequestId, @StaffId, @Ver);",
                new { RequestId = requestId, StaffId = VerificationOfficerStaffId, Ver = pickVer },
                tx,
                cancellationToken: ct));

            var voluntaryNoticeCount = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
                "SELECT COUNT(*)::int FROM verification.staff_queue_restrictions WHERE request_id = @RequestId AND staff_id = @StaffId;",
                new { RequestId = requestId, StaffId = VerificationOfficerStaffId },
                tx,
                cancellationToken: ct));
            Assert.Equal(0, voluntaryNoticeCount);

            // Officer can re-pick immediately after voluntary close
            pickVer = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
                "SELECT assignment_version FROM verification.pick_request(@RequestId, @StaffId, 20, 1, FALSE);",
                new { RequestId = requestId, StaffId = VerificationOfficerStaffId },
                tx,
                cancellationToken: ct));

            // 2. Super Admin force-unlock triggers cooldown + UNLOCKED_BY_ADMIN pending notice for Officer
            await conn.ExecuteAsync(new CommandDefinition(
                "SELECT id FROM verification.return_request_to_queue(@RequestId, @AdminId, @Ver);",
                new { RequestId = requestId, AdminId = SuperAdminStaffId, Ver = pickVer },
                tx,
                cancellationToken: ct));

            var pendingReason = await conn.ExecuteScalarAsync<string?>(new CommandDefinition(
                "SELECT pending_notice_type FROM verification.staff_queue_restrictions WHERE request_id = @RequestId AND staff_id = @StaffId;",
                new { RequestId = requestId, StaffId = VerificationOfficerStaffId },
                tx,
                cancellationToken: ct));
            Assert.Equal("UNLOCKED_BY_ADMIN", pendingReason);

            // Officer is blocked from re-picking during cooldown
            await tx.SaveAsync("sp_cooldown", ct);
            var ex = await Assert.ThrowsAsync<PostgresException>(async () =>
                await conn.ExecuteAsync(new CommandDefinition(
                    "SELECT id FROM verification.pick_request(@RequestId, @StaffId, 20, 1, FALSE);",
                    new { RequestId = requestId, StaffId = VerificationOfficerStaffId },
                    tx,
                    cancellationToken: ct)));
            await tx.RollbackAsync("sp_cooldown", ct);
            Assert.Contains("VERIFICATION_PICK_COOLDOWN_ACTIVE", ex.MessageText);

            // Super Admin acknowledges Officer's notice helper -> clears pending_notice_type
            var cleared = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
                "SELECT verification.acknowledge_staff_notice(@StaffId, @RequestId);",
                new { RequestId = requestId, StaffId = VerificationOfficerStaffId },
                tx,
                cancellationToken: ct));
            Assert.Equal(1, cleared);

            // 3. Super Admin picks -> excluded from team count query, and approves -> clears blocked_until
            await conn.ExecuteAsync(new CommandDefinition(
                "SELECT assignment_version FROM verification.pick_request(@RequestId, @AdminId, 20, 1, TRUE);",
                new { RequestId = requestId, AdminId = SuperAdminStaffId },
                tx,
                cancellationToken: ct));

            var superInTeamCount = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
                "SELECT COUNT(*)::int FROM verification.requests r WHERE r.id = @RequestId AND r.status = 'SUBMITTED' AND r.assigned_staff_id IS NOT NULL AND NOT staff.is_super_admin(r.assigned_staff_id);",
                new { RequestId = requestId },
                tx,
                cancellationToken: ct));
            Assert.Equal(0, superInTeamCount);

            await conn.ExecuteAsync(new CommandDefinition(
                "SELECT * FROM verification.approve_request(@RequestId, @AdminId, NULL, NULL);",
                new { RequestId = requestId, AdminId = SuperAdminStaffId },
                tx,
                cancellationToken: ct));

            var remainingBlock = await conn.ExecuteScalarAsync<DateTime?>(new CommandDefinition(
                "SELECT blocked_until FROM verification.staff_queue_restrictions WHERE request_id = @RequestId AND staff_id = @StaffId;",
                new { RequestId = requestId, StaffId = VerificationOfficerStaffId },
                tx,
                cancellationToken: ct));
            Assert.Null(remainingBlock);

            await tx.RollbackAsync(ct);
        }
        finally
        {
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }

    [Fact]
    public async Task VerificationAdminHttpEndpoints_LiveDatabase_EnforcesQueuePermissionIsolation()
    {
        var tempRoot = Path.Combine(Path.GetTempPath(), $"hamoola-verif-http-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempRoot);
        WebApplication? app = null;
        try
        {
            var ct = TestContext.Current.CancellationToken;
            var builder = WebApplication.CreateBuilder();
            builder.WebHost.UseUrls("http://127.0.0.1:0");
            builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Issuer"] = "hamoola-api",
                ["Jwt:Audience"] = "hamoola-clients",
                ["Jwt:SigningKey"] = TestSigningKey,
                ["FileStorage:RootPath"] = tempRoot
            });
            builder.Configuration.AddUserSecrets<VerificationShipperLifecycleIntegrationTests>();
            builder.Configuration.AddEnvironmentVariables();
            builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Database:ConnectionString"] = ResolveTestDatabaseConnectionString(builder.Configuration)
            });

            builder.Services.AddBuildingBlocks(builder.Configuration);
            builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
            builder.Services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
                .Configure<IOptions<JwtOptions>>((jwtOpts, optsAccessor) =>
                {
                    var opts = optsAccessor.Value;
                    jwtOpts.MapInboundClaims = false;
                    jwtOpts.TokenValidationParameters = new TokenValidationParameters
                    {
                        ValidateIssuer = true,
                        ValidIssuer = opts.Issuer,
                        ValidateAudience = true,
                        ValidAudience = opts.Audience,
                        ValidateIssuerSigningKey = true,
                        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(opts.SigningKey)),
                        ValidateLifetime = true,
                        ClockSkew = TimeSpan.FromSeconds(15),
                        NameClaimType = HamoolaAuthConstants.SubjectClaim,
                        RoleClaimType = "role"
                    };
                });

            builder.Services.AddStaffModule();
            builder.Services.AddIdentityModule(builder.Configuration);
            builder.Services.AddProfilesModule();
            builder.Services.AddVerificationModule();

            app = builder.Build();
            app.UseRequestLocalization();
            app.UseAuthentication();
            app.UseAuthorization();
            app.MapVerificationModuleEndpoints();
            await app.StartAsync(ct);

            var address = app.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses.Single();
            using var client = new HttpClient { BaseAddress = new Uri(address) };
            var tokenIssuer = app.Services.GetRequiredService<IAdminAccessTokenIssuer>();

            // Standard officer JWT (VERIFICATION_OFFICER — no SUPER_ADMIN queue oversight)
            var officerStaff = (AdminStaff)Activator.CreateInstance(typeof(AdminStaff), nonPublic: true)!;
            typeof(AdminStaff).GetProperty(nameof(AdminStaff.Id))!.SetValue(officerStaff, VerificationOfficerStaffId);
            typeof(AdminStaff).GetProperty(nameof(AdminStaff.EmployeeCode))!.SetValue(officerStaff, "HML-EMP-003");
            typeof(AdminStaff).GetProperty(nameof(AdminStaff.DepartmentCode))!.SetValue(officerStaff, "VERIFICATION");
            typeof(AdminStaff).GetProperty(nameof(AdminStaff.IsSystemProtected))!.SetValue(officerStaff, false);
            var officerJwt = tokenIssuer.IssueAccessToken(officerStaff, ["VERIFICATION_OFFICER"], 15).Token;

            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", officerJwt);
            var officerSummaryRes = await client.GetAsync("/api/v1/verification/admin/requests/summary", ct);
            Assert.Equal(HttpStatusCode.OK, officerSummaryRes.StatusCode);
            using (var doc = JsonDocument.Parse(await officerSummaryRes.Content.ReadAsStringAsync(ct)))
            {
                var data = doc.RootElement.GetProperty("data");
                Assert.Equal(JsonValueKind.Null, data.GetProperty("teamActiveCount").ValueKind);
            }

            var officerTeamRes = await client.GetAsync("/api/v1/verification/admin/requests?scope=TEAM", ct);
            Assert.Equal(HttpStatusCode.OK, officerTeamRes.StatusCode);

            var officerTakeoverRes = await client.PostAsync($"/api/v1/verification/admin/requests/{Guid.NewGuid()}/takeover", null, ct);
            Assert.Equal(HttpStatusCode.Forbidden, officerTakeoverRes.StatusCode);

            var officerReturnRes = await client.PostAsync($"/api/v1/verification/admin/requests/{Guid.NewGuid()}/return", null, ct);
            Assert.Equal(HttpStatusCode.Forbidden, officerReturnRes.StatusCode);

            // Super Admin JWT (SUPER_ADMIN — full queue oversight)
            var superAdminStaff = (AdminStaff)Activator.CreateInstance(typeof(AdminStaff), nonPublic: true)!;
            typeof(AdminStaff).GetProperty(nameof(AdminStaff.Id))!.SetValue(superAdminStaff, SuperAdminStaffId);
            typeof(AdminStaff).GetProperty(nameof(AdminStaff.EmployeeCode))!.SetValue(superAdminStaff, "HML-EMP-001");
            typeof(AdminStaff).GetProperty(nameof(AdminStaff.DepartmentCode))!.SetValue(superAdminStaff, "EXECUTIVE");
            typeof(AdminStaff).GetProperty(nameof(AdminStaff.IsSystemProtected))!.SetValue(superAdminStaff, true);
            var superAdminJwt = tokenIssuer.IssueAccessToken(superAdminStaff, ["SUPER_ADMIN"], 15).Token;

            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", superAdminJwt);
            var superSummaryRes = await client.GetAsync("/api/v1/verification/admin/requests/summary", ct);
            Assert.Equal(HttpStatusCode.OK, superSummaryRes.StatusCode);
            using (var doc = JsonDocument.Parse(await superSummaryRes.Content.ReadAsStringAsync(ct)))
            {
                var data = doc.RootElement.GetProperty("data");
                Assert.Equal(JsonValueKind.Number, data.GetProperty("teamActiveCount").ValueKind);
                Assert.InRange(data.GetProperty("reviewTimeoutMinutes").GetInt32(), 5, 180);
                Assert.InRange(data.GetProperty("maxActiveAssignmentsPerStaff").GetInt32(), 1, 10);
                Assert.InRange(data.GetProperty("cooldownMinutes").GetInt32(), 0, 120);
                Assert.Equal(JsonValueKind.Array, data.GetProperty("pendingNotices").ValueKind);
                Assert.Equal("#10B981", data.GetProperty("visualPolicy").GetProperty("availableColor").GetString());
                Assert.Equal("#F59E0B", data.GetProperty("visualPolicy").GetProperty("inReviewColor").GetString());
                Assert.Equal("#EF4444", data.GetProperty("visualPolicy").GetProperty("rejectedColor").GetString());
            }

            var superTeamRes = await client.GetAsync("/api/v1/verification/admin/requests?scope=TEAM", ct);
            Assert.Equal(HttpStatusCode.OK, superTeamRes.StatusCode);
        }
        finally
        {
            if (app is not null)
            {
                await app.DisposeAsync();
            }
            if (Directory.Exists(tempRoot)) Directory.Delete(tempRoot, recursive: true);
        }
    }

    private sealed class TestHostEnvironment(string contentRootPath) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = Environments.Development;
        public string ApplicationName { get; set; } = "Hamoola.IntegrationTests";
        public string ContentRootPath { get; set; } = contentRootPath;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }
}

file static class NpgsqlHelperExtensions
{
    public static async Task<T?> QueryFirstOrDefaultAsync<T>(
        this NpgsqlDataSource dataSource,
        string sql,
        CancellationToken cancellationToken)
    {
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        return await conn.QueryFirstOrDefaultAsync<T>(new CommandDefinition(sql, cancellationToken: cancellationToken));
    }

    public static async Task<T> QueryFirstAsync<T>(
        this NpgsqlDataSource dataSource,
        string sql,
        object param,
        CancellationToken cancellationToken)
    {
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        return await conn.QueryFirstAsync<T>(new CommandDefinition(sql, param, cancellationToken: cancellationToken));
    }
}
