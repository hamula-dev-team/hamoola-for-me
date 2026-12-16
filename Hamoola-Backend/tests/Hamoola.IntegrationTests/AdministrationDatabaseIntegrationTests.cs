using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Dapper;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Administration.APIs;
using Hamoola.Modules.Administration.APIs.Security;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Contracts;
using Hamoola.Modules.Administration.Application.Features.Auth;
using Hamoola.Modules.Administration.Application.Features.Staff;
using Hamoola.Modules.Administration.Application.Features.SystemSettings;
using Hamoola.Modules.Administration.Domain;
using Hamoola.Modules.Administration.Infrastructure.Health;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Xunit;

namespace Hamoola.IntegrationTests;

public sealed class AdministrationDatabaseIntegrationTests
{
    private static readonly Guid SuperAdminStaffId = Guid.Parse("d7afeed3-116c-4b27-81fb-ab887b6cf645");

    private static ServiceProvider BuildServiceProvider()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Issuer"] = "hamoola-api",
                ["Jwt:Audience"] = "hamoola-clients"
            })
            .AddUserSecrets<AdministrationDatabaseIntegrationTests>()
            .AddEnvironmentVariables()
            .Build();

        var services = new ServiceCollection();
        services.AddLogging();
        services.AddBuildingBlocks(configuration);
        services.AddAdministrationModule();

        return services.BuildServiceProvider();
    }

    [Fact]
    public async Task AdministrationDbContext_LiveDatabase_HasZeroPendingMigrations()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();

        var pending = await dbContext.Database.GetPendingMigrationsAsync(TestContext.Current.CancellationToken);

        Assert.Empty(pending);
    }

    [Fact]
    public async Task GetSystemSettingsHandler_LiveDatabase_ReturnsSeededOtpPolicySettings()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var handler = scope.ServiceProvider.GetRequiredService<GetSystemSettingsHandler>();

        var result = await handler.HandleAsync("IDENTITY_OTP", TestContext.Current.CancellationToken);
        var gwResult = await handler.HandleAsync("SMS_GATEWAY", TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.Equal(12, result.Value.Count);
        Assert.Contains(result.Value, s => s.Key == "identity.otp.code_length" && s.ValueText == "6");
        Assert.Contains(result.Value, s => s.Key == "identity.otp.max_requests_per_hour" && s.ValueText == "5");
        Assert.Contains(result.Value, s => s.Key == "identity.otp.delivery_provider" && s.ValueText == "ANDROID_SMS_GATEWAY");
        Assert.Contains(result.Value, s => s.Key == "identity.otp.sms_brand_ar" && s.ValueText == "حمولة");

        Assert.True(gwResult.IsSuccess);
        Assert.Equal(2, gwResult.Value.Count);
        Assert.Contains(gwResult.Value, s => s.Key == "identity.sms_gateway.base_url" && s.ValueText.StartsWith("http", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task SystemSettingsReader_LiveDatabase_ReadsConfiguredOtpIntegers()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var reader = scope.ServiceProvider.GetRequiredService<ISystemSettingsReader>();
        var ct = TestContext.Current.CancellationToken;

        Assert.Equal(6, await reader.GetInt32Async("identity.otp.code_length", 0, ct));
        Assert.Equal(300, await reader.GetInt32Async("identity.otp.expiry_seconds", 0, ct));
        Assert.Equal(5, await reader.GetInt32Async("identity.otp.max_attempts", 0, ct));
        Assert.Equal(60, await reader.GetInt32Async("identity.otp.resend_cooldown_seconds", 0, ct));
        Assert.Equal(5, await reader.GetInt32Async("identity.otp.max_requests_per_hour", 0, ct));
        Assert.Equal(15, await reader.GetInt32Async("identity.otp.setup_token_minutes", 0, ct));
        Assert.Equal(10, await reader.GetInt32Async("identity.sms_gateway.timeout_seconds", 0, ct));
        Assert.Equal("ANDROID_SMS_GATEWAY", await reader.GetRawValueAsync("identity.otp.delivery_provider", ct));
        Assert.Equal(60, await reader.GetInt32Async("identity.auth.access_token_minutes", 0, ct));
        Assert.Equal(5, await reader.GetInt32Async("identity.auth.max_failed_login_attempts", 0, ct));
        Assert.Equal(15, await reader.GetInt32Async("identity.auth.lockout_minutes", 0, ct));
        Assert.Equal(8, await reader.GetInt32Async("identity.auth.password_min_length", 0, ct));
        Assert.Equal(30, await reader.GetInt32Async("admin.auth.access_token_minutes", 0, ct));
        Assert.Equal(5, await reader.GetInt32Async("admin.auth.max_failed_login_attempts", 0, ct));
        Assert.Equal(15, await reader.GetInt32Async("admin.auth.lockout_minutes", 0, ct));
        Assert.Equal(10, await reader.GetInt32Async("admin.auth.password_min_length", 0, ct));
    }

    [Fact]
    public async Task UpdateSystemSettingHandler_InsideRolledBackTx_ValidatesBoundsLogsAuditAndInvalidatesCache()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var updateHandler = scope.ServiceProvider.GetRequiredService<UpdateSystemSettingHandler>();
        var getHandler = scope.ServiceProvider.GetRequiredService<GetSystemSettingsHandler>();
        var reader = scope.ServiceProvider.GetRequiredService<ISystemSettingsReader>();
        var ct = TestContext.Current.CancellationToken;

        await using var tx = await dbContext.Database.BeginTransactionAsync(ct);
        try
        {
            // Warm cache first
            Assert.Equal(6, await reader.GetInt32Async("identity.otp.code_length", 0, ct));

            var current = await getHandler.GetByKeyAsync("identity.otp.code_length", ct);
            Assert.True(current.IsSuccess);

            // Out-of-bounds fails cleanly
            var tooHigh = await updateHandler.HandleAsync(
                new UpdateSystemSettingCommand("identity.otp.code_length", "12", current.Value.Version, SuperAdminStaffId, "test"),
                ct);
            Assert.True(tooHigh.IsFailure);
            Assert.Equal(AdministrationErrors.SystemSettingsUpdateOutOfBounds, tooHigh.Error.Code);

            var beforeAuditCount = await dbContext.Database.GetDbConnection().ExecuteScalarAsync<int>(
                new CommandDefinition(
                    "SELECT count(*)::int FROM administration.admin_audit_logs WHERE action_code = 'SYSTEM_SETTING_UPDATED';",
                    transaction: tx.GetDbTransaction(),
                    cancellationToken: ct));

            // Valid update succeeds, writes audit log, bumps version, and invalidates cache
            var updated = await updateHandler.HandleAsync(
                new UpdateSystemSettingCommand("identity.otp.code_length", "8", current.Value.Version, SuperAdminStaffId, "Integration verification"),
                ct);
            Assert.True(updated.IsSuccess);
            Assert.Equal("8", updated.Value.ValueText);
            Assert.Equal(current.Value.Version + 1, updated.Value.Version);
            Assert.Equal(8, await reader.GetInt32Async("identity.otp.code_length", 0, ct));

            var auditCount = await dbContext.Database.GetDbConnection().ExecuteScalarAsync<int>(
                new CommandDefinition(
                    "SELECT count(*)::int FROM administration.admin_audit_logs WHERE action_code = 'SYSTEM_SETTING_UPDATED';",
                    transaction: tx.GetDbTransaction(),
                    cancellationToken: ct));
            Assert.Equal(beforeAuditCount + 1, auditCount);

            // Stale version triggers optimistic concurrency conflict
            var staleUpdate = await updateHandler.HandleAsync(
                new UpdateSystemSettingCommand("identity.otp.code_length", "6", current.Value.Version, SuperAdminStaffId, "stale"),
                ct);
            Assert.True(staleUpdate.IsFailure);
            Assert.Equal(AdministrationErrors.SystemSettingsUpdateConcurrencyConflict, staleUpdate.Error.Code);
        }
        finally
        {
            await tx.RollbackAsync(ct);
        }
    }

    [Fact]
    public async Task AdministrationDatabaseHealthCheck_LiveDatabase_ReturnsHealthy()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var dataSource = scope.ServiceProvider.GetRequiredService<Npgsql.NpgsqlDataSource>();
        var check = new AdministrationDatabaseHealthCheck(dataSource);

        var result = await check.CheckHealthAsync(new HealthCheckContext(), TestContext.Current.CancellationToken);

        Assert.Equal(HealthStatus.Healthy, result.Status);
    }

    [Fact]
    public async Task AdminAuthAndPermissions_LiveDatabaseRolledBack_EnforcesSuperAdminStaffAndLockout()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var ct = TestContext.Current.CancellationToken;

        var dbContext = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var loginHandler = scope.ServiceProvider.GetRequiredService<AdminLoginHandler>();
        var meHandler = scope.ServiceProvider.GetRequiredService<GetCurrentAdminStaffHandler>();
        var hasher = scope.ServiceProvider.GetRequiredService<IAdminPasswordHasher>();

        // Root Super Admin seeded in hamoola exposes full permissions on /me
        var rootMe = await meHandler.HandleAsync(SuperAdminStaffId, ct);
        Assert.True(rootMe.IsSuccess);
        Assert.Equal("HML-EMP-001", rootMe.Value.EmployeeCode);
        Assert.True(rootMe.Value.IsSuperAdmin);
        Assert.True(rootMe.Value.IsSystemProtected);
        Assert.Contains("SUPER_ADMIN", rootMe.Value.Roles);
        Assert.Contains("administration.settings.manage", rootMe.Value.Permissions);

        // Unknown / customer email fails cleanly without DB lock
        var unknownLogin = await loginHandler.HandleAsync(
            new AdminLoginCommand("shipper@hamoola.com", "AnyPassword123!"),
            ct);
        Assert.True(unknownLogin.IsFailure);
        Assert.Equal(AdministrationErrors.AuthLoginInvalidCredentials, unknownLogin.Error.Code);

        await using var tx = await dbContext.Database.BeginTransactionAsync(ct);
        try
        {
            var conn = dbContext.Database.GetDbConnection();
            var dbTx = tx.GetDbTransaction();

            var officerId = Guid.CreateVersion7();
            var officerHash = hasher.Hash("OfficerPass#2026");

            await conn.ExecuteAsync(new CommandDefinition(
                """
                INSERT INTO administration.admin_staff (
                    id, employee_code, full_name_ar, full_name_en,
                    job_title_ar, job_title_en, department_code,
                    employment_status, created_by_staff_id, email, password_hash
                ) VALUES (
                    @Id, 'HML-TST-01', 'موظف توثيق اختباري', 'Test Verification Officer',
                    'مسؤول تدقيق', 'Verification Officer', 'VERIFICATION',
                    'ACTIVE', @CreatorId, 'officer.test@hamoola.com', @Hash
                );
                INSERT INTO administration.admin_staff_roles (
                    staff_id, role_code, assignment_status, assigned_by_staff_id
                ) VALUES (
                    @Id, 'VERIFICATION_OFFICER', 'ACTIVE', @CreatorId
                );
                """,
                new { Id = officerId, CreatorId = SuperAdminStaffId, Hash = officerHash },
                transaction: dbTx,
                cancellationToken: ct));

            // 1. Valid VERIFICATION_OFFICER login returns non-SuperAdmin staff profile + scoped permissions
            var officerLogin = await loginHandler.HandleAsync(
                new AdminLoginCommand("Officer.Test@hamoola.com", "OfficerPass#2026"),
                ct);
            Assert.True(officerLogin.IsSuccess);
            Assert.False(officerLogin.Value.Staff.IsSuperAdmin);
            Assert.False(officerLogin.Value.Staff.IsSystemProtected);
            Assert.Contains("VERIFICATION_OFFICER", officerLogin.Value.Staff.Roles);
            Assert.Contains("verification.requests.view", officerLogin.Value.Staff.Permissions);
            Assert.DoesNotContain("administration.settings.manage", officerLogin.Value.Staff.Permissions);

            // 2. Employee with 0 active roles/permissions is blocked (403)
            var noRoleId = Guid.CreateVersion7();
            await conn.ExecuteAsync(new CommandDefinition(
                """
                INSERT INTO administration.admin_staff (
                    id, employee_code, full_name_ar, full_name_en,
                    job_title_ar, job_title_en, department_code,
                    employment_status, created_by_staff_id, email, password_hash
                ) VALUES (
                    @Id, 'HML-TST-02', 'موظف بلا صلاحية', 'No Role Staff',
                    'متدرب', 'Trainee', 'VERIFICATION',
                    'ACTIVE', @CreatorId, 'norole.test@hamoola.com', @Hash
                );
                """,
                new { Id = noRoleId, CreatorId = SuperAdminStaffId, Hash = officerHash },
                transaction: dbTx,
                cancellationToken: ct));

            var noRoleLogin = await loginHandler.HandleAsync(
                new AdminLoginCommand("norole.test@hamoola.com", "OfficerPass#2026"),
                ct);
            Assert.True(noRoleLogin.IsFailure);
            Assert.Equal(AdministrationErrors.AuthLoginNoActivePermissions, noRoleLogin.Error.Code);

            // 3. 5 consecutive failed logins trigger lockout + write audit log entries
            for (var i = 1; i <= 4; i++)
            {
                var wrong = await loginHandler.HandleAsync(
                    new AdminLoginCommand("officer.test@hamoola.com", "BadPassword!"),
                    ct);
                Assert.True(wrong.IsFailure);
                Assert.Equal(AdministrationErrors.AuthLoginInvalidCredentials, wrong.Error.Code);
            }

            var lockingAttempt = await loginHandler.HandleAsync(
                new AdminLoginCommand("officer.test@hamoola.com", "BadPassword!"),
                ct);
            Assert.True(lockingAttempt.IsFailure);
            Assert.Equal(AdministrationErrors.AuthLoginAccountLocked, lockingAttempt.Error.Code);

            var lockedRightPassword = await loginHandler.HandleAsync(
                new AdminLoginCommand("officer.test@hamoola.com", "OfficerPass#2026"),
                ct);
            Assert.True(lockedRightPassword.IsFailure);
            Assert.Equal(AdministrationErrors.AuthLoginAccountLocked, lockedRightPassword.Error.Code);

            var auditCount = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
                """
                SELECT count(*)::int
                FROM administration.admin_audit_logs
                WHERE actor_staff_id = @Id
                  AND action_code IN ('ADMIN_LOGIN_SUCCESS', 'ADMIN_LOGIN_FAILED', 'ADMIN_LOGIN_LOCKED');
                """,
                new { Id = officerId },
                transaction: dbTx,
                cancellationToken: ct));
            Assert.Equal(6, auditCount);
        }
        finally
        {
            await tx.RollbackAsync(ct);
        }
    }

    [Fact]
    public async Task StaffReadCatalogsAndDirectory_LiveDatabase_ReturnRealDepartmentsRolesPermissionsAndSuperAdmin()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var ct = TestContext.Current.CancellationToken;

        var deptHandler = scope.ServiceProvider.GetRequiredService<GetDepartmentsHandler>();
        var rolesHandler = scope.ServiceProvider.GetRequiredService<GetRolesCatalogHandler>();
        var permsHandler = scope.ServiceProvider.GetRequiredService<GetPermissionsCatalogHandler>();
        var dirHandler = scope.ServiceProvider.GetRequiredService<GetStaffDirectoryHandler>();
        var detailHandler = scope.ServiceProvider.GetRequiredService<GetStaffDetailHandler>();

        var depts = await deptHandler.HandleAsync(ct);
        Assert.True(depts.IsSuccess);
        Assert.Equal(6, depts.Value.Count);
        Assert.Contains(depts.Value, d => d.Code == "EXECUTIVE" && d.DefaultRoleCode == "EXECUTIVE_SUPERVISOR" && d.ActiveStaffCount >= 1);
        Assert.Contains(depts.Value, d => d.Code == "VERIFICATION" && d.DefaultRoleCode == "VERIFICATION_OFFICER");

        var roles = await rolesHandler.HandleAsync(ct);
        Assert.True(roles.IsSuccess);
        Assert.Equal(7, roles.Value.Count);
        Assert.Contains(roles.Value, r => r.Code == "SUPER_ADMIN" && r.PermissionCodes.Count == 16);
        Assert.Contains(roles.Value, r => r.Code == "EXECUTIVE_SUPERVISOR" && r.PermissionCodes.Count == 4);

        var perms = await permsHandler.HandleAsync(ct);
        Assert.True(perms.IsSuccess);
        Assert.Equal(16, perms.Value.Permissions.Count);
        Assert.Equal(11, perms.Value.Dependencies.Count);

        var dir = await dirHandler.HandleAsync("EXECUTIVE", "ACTIVE", "HML-EMP-001", ct);
        Assert.True(dir.IsSuccess);
        var root = Assert.Single(dir.Value);
        Assert.Equal("superadmin@hamoola.com", root.Email);
        Assert.True(root.IsSystemProtected);
        Assert.Contains("SUPER_ADMIN", root.ActiveRoleCodes);

        var detail = await detailHandler.HandleAsync(SuperAdminStaffId, ct);
        Assert.True(detail.IsSuccess);
        Assert.Equal("HML-EMP-001", detail.Value.EmployeeCode);
        Assert.Equal(16, detail.Value.EffectivePermissions.Count);
        Assert.Contains(detail.Value.ActiveRoles, r => r.RoleCode == "SUPER_ADMIN");
    }

    [Fact]
    public async Task CreateAdminStaff_LiveDatabaseRolledBack_AssignsSequenceCodeHashesPasswordTriggersDependenciesAndLogsAudit()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var ct = TestContext.Current.CancellationToken;

        var dbContext = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var createHandler = scope.ServiceProvider.GetRequiredService<CreateAdminStaffHandler>();
        var loginHandler = scope.ServiceProvider.GetRequiredService<AdminLoginHandler>();

        await using var tx = await dbContext.Database.BeginTransactionAsync(ct);
        try
        {
            var conn = dbContext.Database.GetDbConnection();
            var dbTx = tx.GetDbTransaction();

            // 1. Duplicate corporate email returns 409 conflict without touching sequence
            var duplicateEmail = await createHandler.HandleAsync(
                new CreateAdminStaffCommand(
                    "مكرر", "Duplicate", "موظف", "Staff",
                    "SuperAdmin@Hamoola.com", "VERIFICATION", "StrongPass#2026",
                    null, SuperAdminStaffId, "اختبار البريد المكرر"),
                ct);
            Assert.True(duplicateEmail.IsFailure);
            Assert.Equal(AdministrationErrors.StaffCreateEmailAlreadyExists, duplicateEmail.Error.Code);

            // 2. Direct permission outside assigned department is rejected cleanly before insert
            var crossDeptDirect = await createHandler.HandleAsync(
                new CreateAdminStaffCommand(
                    "خالد اليافعي", "Khaled Al-Yafai", "موظف تدقيق", "Verification Staff",
                    "khaled.verif@hamoola.com", "VERIFICATION", "StrongPass#2026",
                    ["administration.settings.view"],
                    SuperAdminStaffId, "اختبار قيد صلاحيات القسم"),
                ct);
            Assert.True(crossDeptDirect.IsFailure);
            Assert.Equal(AdministrationErrors.StaffCreateDirectPermissionDepartmentMismatch, crossDeptDirect.Error.Code);

            // 2b. Creating normal staff in EXECUTIVE assigns EXECUTIVE_SUPERVISOR automatically (never SUPER_ADMIN)
            var execStaff = await createHandler.HandleAsync(
                new CreateAdminStaffCommand(
                    "ماجد باحشوان", "Majed Bahashwan", "مشرف متابعة تنفيذية", "Executive Coordinator",
                    "majed.exec@hamoola.com", "EXECUTIVE", "StrongPass#2026",
                    null, SuperAdminStaffId, "تعيين موظف متابعة في الإدارة العليا"),
                ct);
            Assert.True(execStaff.IsSuccess);
            var execRole = Assert.Single(execStaff.Value.ActiveRoles);
            Assert.Equal("EXECUTIVE_SUPERVISOR", execRole.RoleCode);
            Assert.DoesNotContain(execStaff.Value.ActiveRoles, r => r.RoleCode == "SUPER_ADMIN");
            Assert.DoesNotContain(execStaff.Value.EffectivePermissions, p => p.PermissionCode == "administration.roles.manage");

            // 3. Valid creation provisions sequential code, automatic department role, BCrypt hash, AUTO_IMPLIED trigger permissions, audit log, and instant login capability
            var created = await createHandler.HandleAsync(
                new CreateAdminStaffCommand(
                    "سالم باوزير", "Salem Bawazir", "مسؤول اعتماد السائقين", "Driver Approval Officer",
                    "salem.verif@hamoola.com", "VERIFICATION", "StrongPass#2026",
                    ["verification.drivers.approve"],
                    SuperAdminStaffId, "تعيين مسؤول اعتماد جديد لقسم التوثيق"),
                ct);

            Assert.True(created.IsSuccess);
            Assert.Matches(@"^HML-EMP-[0-9]{3,}$", created.Value.EmployeeCode);
            Assert.Equal("salem.verif@hamoola.com", created.Value.Email);
            Assert.Equal("VERIFICATION", created.Value.DepartmentCode);
            Assert.Equal("ACTIVE", created.Value.EmploymentStatus);
            Assert.False(created.Value.IsSystemProtected);
            Assert.NotNull(created.Value.PasswordUpdatedAt);
            Assert.Equal(SuperAdminStaffId, created.Value.PasswordUpdatedByStaffId);
            var assignedRole = Assert.Single(created.Value.ActiveRoles);
            Assert.Equal("VERIFICATION_OFFICER", assignedRole.RoleCode);
            Assert.Contains(created.Value.ActiveDirectAndDependencyGrants, p => p.PermissionCode == "verification.drivers.approve" && p.GrantSource == "DIRECT");
            Assert.Contains(created.Value.ActiveDirectAndDependencyGrants, p => p.PermissionCode == "verification.requests.view" && p.GrantSource == "DEPENDENCY");

            var auditCount = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
                """
                SELECT count(*)::int
                FROM administration.admin_audit_logs
                WHERE target_id = @TargetId
                  AND action_code = 'STAFF_CREATED'
                  AND permission_used = 'administration.staff.manage';
                """,
                new { TargetId = created.Value.Id },
                transaction: dbTx,
                cancellationToken: ct));
            Assert.Equal(1, auditCount);

            var loginResult = await loginHandler.HandleAsync(
                new AdminLoginCommand("salem.verif@hamoola.com", "StrongPass#2026"),
                ct);
            Assert.True(loginResult.IsSuccess);
            Assert.Equal(created.Value.EmployeeCode, loginResult.Value.Staff.EmployeeCode);
            Assert.Contains("verification.drivers.approve", loginResult.Value.Staff.Permissions);
            Assert.Contains("verification.requests.view", loginResult.Value.Staff.Permissions);
        }
        finally
        {
            await tx.RollbackAsync(ct);

            // Reset non-transactional sequence cleanly after rolled-back test transaction
            await dbContext.Database.ExecuteSqlRawAsync(
                """
                SELECT setval(
                    'administration.seq_admin_staff_employee_code',
                    GREATEST(2, COALESCE((SELECT MAX(substring(employee_code from 9)::bigint) + 1 FROM administration.admin_staff WHERE employee_code ~ '^HML-EMP-[0-9]+$'), 2)),
                    false);
                """,
                ct);
        }
    }

    [Fact]
    public async Task UpdateAdminStaffAccess_LiveDatabaseRolledBack_EnforcesConcurrencyGuardsTransfersDepartmentTriggersDependenciesAndLogsAudit()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var ct = TestContext.Current.CancellationToken;

        var dbContext = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var createHandler = scope.ServiceProvider.GetRequiredService<CreateAdminStaffHandler>();
        var updateAccessHandler = scope.ServiceProvider.GetRequiredService<UpdateAdminStaffAccessHandler>();
        var detailHandler = scope.ServiceProvider.GetRequiredService<GetStaffDetailHandler>();

        await using var tx = await dbContext.Database.BeginTransactionAsync(ct);
        try
        {
            var conn = dbContext.Database.GetDbConnection();
            var dbTx = tx.GetDbTransaction();

            // 1. Protected root HML-EMP-001 cannot be moved out of EXECUTIVE or lose SUPER_ADMIN
            var rootDetail = await detailHandler.HandleAsync(SuperAdminStaffId, ct);
            Assert.True(rootDetail.IsSuccess);

            var moveProtectedDept = await updateAccessHandler.HandleAsync(
                new UpdateAdminStaffAccessCommand(
                    SuperAdminStaffId,
                    "COMPLIANCE",
                    ["SUPER_ADMIN"],
                    null,
                    rootDetail.Value.UpdatedAt,
                    Guid.CreateVersion7(),
                    "محاولة نقل الحساب المحمي"),
                ct);
            Assert.True(moveProtectedDept.IsFailure);
            Assert.Equal(AdministrationErrors.StaffUpdateAccessProtectedDepartmentLocked, moveProtectedDept.Error.Code);

            var stripProtectedRole = await updateAccessHandler.HandleAsync(
                new UpdateAdminStaffAccessCommand(
                    SuperAdminStaffId,
                    "EXECUTIVE",
                    ["COMPLIANCE_SUPERVISOR"],
                    null,
                    rootDetail.Value.UpdatedAt,
                    Guid.CreateVersion7(),
                    "محاولة سحب دور السوبر أدمن من الحساب المحمي"),
                ct);
            Assert.True(stripProtectedRole.IsFailure);
            Assert.Equal(AdministrationErrors.StaffUpdateAccessProtectedSuperAdminRequired, stripProtectedRole.Error.Code);

            // 2. Create a staff member in VERIFICATION (gets VERIFICATION_OFFICER automatically) + direct permission verification.drivers.approve
            var created = await createHandler.HandleAsync(
                new CreateAdminStaffCommand(
                    "نبيل الحداد", "Nabil Al-Haddad", "أخصائي توثيق", "Verification Specialist",
                    "nabil.access@hamoola.com", "VERIFICATION", "StrongPass#2026",
                    ["verification.drivers.approve"],
                    SuperAdminStaffId, "إنشاء موظف لاختبار تحديث الصلاحيات"),
                ct);
            Assert.True(created.IsSuccess);
            var staffId = created.Value.Id;
            Assert.Equal("VERIFICATION_OFFICER", Assert.Single(created.Value.ActiveRoles).RoleCode);

            // 3. Stale ExpectedUpdatedAt returns 409 ConcurrencyConflict
            var staleUpdate = await updateAccessHandler.HandleAsync(
                new UpdateAdminStaffAccessCommand(
                    staffId,
                    "COMPLIANCE",
                    null,
                    ["fleet.compatibilities.manage"],
                    created.Value.UpdatedAt.AddSeconds(-5),
                    SuperAdminStaffId,
                    "تحديث بنسخة قديمة"),
                ct);
            Assert.True(staleUpdate.IsFailure);
            Assert.Equal(AdministrationErrors.StaffUpdateAccessConcurrencyConflict, staleUpdate.Error.Code);

            // 4. Actor cannot self-transfer department / self-grant new role or direct permission
            var selfGrant = await updateAccessHandler.HandleAsync(
                new UpdateAdminStaffAccessCommand(
                    staffId,
                    "COMPLIANCE",
                    null,
                    ["fleet.compatibilities.manage"],
                    created.Value.UpdatedAt,
                    staffId,
                    "محاولة ترقية ذاتية"),
                ct);
            Assert.True(selfGrant.IsFailure);
            Assert.Equal(AdministrationErrors.StaffUpdateAccessCannotSelfGrantAccess, selfGrant.Error.Code);

            // 5. Transfer VERIFICATION -> COMPLIANCE automatically replaces VERIFICATION_OFFICER with COMPLIANCE_SUPERVISOR
            var transferred = await updateAccessHandler.HandleAsync(
                new UpdateAdminStaffAccessCommand(
                    staffId,
                    "COMPLIANCE",
                    ["SUPER_ADMIN"], // Adversarial input ignored: department COMPLIANCE forces COMPLIANCE_SUPERVISOR
                    ["fleet.compatibilities.manage"],
                    created.Value.UpdatedAt,
                    SuperAdminStaffId,
                    "ترقية ونقل الموظف إلى قسم الرقابة والامتثال"),
                ct);

            Assert.True(transferred.IsSuccess);
            Assert.Equal("COMPLIANCE", transferred.Value.DepartmentCode);
            Assert.Equal("COMPLIANCE_SUPERVISOR", Assert.Single(transferred.Value.ActiveRoles).RoleCode);
            Assert.DoesNotContain(transferred.Value.ActiveRoles, r => r.RoleCode == "VERIFICATION_OFFICER");
            Assert.DoesNotContain(transferred.Value.ActiveRoles, r => r.RoleCode == "SUPER_ADMIN");

            // Old department DIRECT + DEPENDENCY grants revoked automatically by DB trigger
            Assert.DoesNotContain(transferred.Value.ActiveDirectAndDependencyGrants, p => p.PermissionCode == "verification.drivers.approve");
            Assert.DoesNotContain(transferred.Value.ActiveDirectAndDependencyGrants, p => p.PermissionCode == "verification.requests.view");

            // New department DIRECT + AUTO_IMPLIED DEPENDENCY active
            Assert.Contains(transferred.Value.ActiveDirectAndDependencyGrants, p => p.PermissionCode == "fleet.compatibilities.manage" && p.GrantSource == "DIRECT");
            Assert.Contains(transferred.Value.ActiveDirectAndDependencyGrants, p => p.PermissionCode == "fleet.assignments.view" && p.GrantSource == "DEPENDENCY");
            Assert.Contains(transferred.Value.EffectivePermissions, p => p.PermissionCode == "fleet.compatibilities.manage");
            Assert.Contains(transferred.Value.EffectivePermissions, p => p.PermissionCode == "fleet.assignments.view");
            Assert.DoesNotContain(transferred.Value.EffectivePermissions, p => p.PermissionCode == "verification.drivers.approve");

            var oldPermStatus = await conn.ExecuteScalarAsync<string>(new CommandDefinition(
                """
                SELECT assignment_status
                FROM administration.admin_staff_permissions
                WHERE staff_id = @StaffId AND permission_code = 'verification.drivers.approve'
                ORDER BY granted_at DESC
                LIMIT 1;
                """,
                new { StaffId = staffId },
                transaction: dbTx,
                cancellationToken: ct));
            Assert.Equal("REVOKED", oldPermStatus);

            var auditCount = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
                """
                SELECT count(*)::int
                FROM administration.admin_audit_logs
                WHERE target_id = @TargetId
                  AND action_code = 'STAFF_ACCESS_UPDATED'
                  AND permission_used = 'administration.staff.manage';
                """,
                new { TargetId = staffId },
                transaction: dbTx,
                cancellationToken: ct));
            Assert.Equal(1, auditCount);
        }
        finally
        {
            await tx.RollbackAsync(ct);

            await dbContext.Database.ExecuteSqlRawAsync(
                """
                SELECT setval(
                    'administration.seq_admin_staff_employee_code',
                    GREATEST(2, COALESCE((SELECT MAX(substring(employee_code from 9)::bigint) + 1 FROM administration.admin_staff WHERE employee_code ~ '^HML-EMP-[0-9]+$'), 2)),
                    false);
                """,
                ct);
        }
    }

    [Fact]
    public async Task StaffLifecycleOperations_LiveDatabaseRolledBack_FreezeSuspendReactivateResetUnlockAndTerminateSafely()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var ct = TestContext.Current.CancellationToken;

        var dbContext = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var createHandler = scope.ServiceProvider.GetRequiredService<CreateAdminStaffHandler>();
        var statusHandler = scope.ServiceProvider.GetRequiredService<ChangeAdminStaffStatusHandler>();
        var resetHandler = scope.ServiceProvider.GetRequiredService<ResetAdminStaffPasswordHandler>();
        var unlockHandler = scope.ServiceProvider.GetRequiredService<UnlockAdminStaffHandler>();
        var detailHandler = scope.ServiceProvider.GetRequiredService<GetStaffDetailHandler>();
        var loginHandler = scope.ServiceProvider.GetRequiredService<AdminLoginHandler>();

        await using var tx = await dbContext.Database.BeginTransactionAsync(ct);
        try
        {
            var conn = dbContext.Database.GetDbConnection();
            var dbTx = tx.GetDbTransaction();

            // 1. Protected root HML-EMP-001 status is locked and password cannot be reset by another staff member
            var rootDetail = await detailHandler.HandleAsync(SuperAdminStaffId, ct);
            Assert.True(rootDetail.IsSuccess);

            var suspendRoot = await statusHandler.HandleAsync(
                new ChangeAdminStaffStatusCommand(
                    SuperAdminStaffId, "SUSPENDED", "محاولة إيقاف", rootDetail.Value.UpdatedAt,
                    Guid.CreateVersion7(), "اختبار حماية الحساب الجذري"),
                ct);
            Assert.True(suspendRoot.IsFailure);
            Assert.Equal(AdministrationErrors.StaffChangeStatusProtectedAccountLocked, suspendRoot.Error.Code);

            var externalResetRoot = await resetHandler.HandleAsync(
                new ResetAdminStaffPasswordCommand(
                    SuperAdminStaffId, "AnotherPass#2026", rootDetail.Value.UpdatedAt,
                    Guid.CreateVersion7(), "محاولة تصفير كلمة مرور الحساب الجذري"),
                ct);
            Assert.True(externalResetRoot.IsFailure);
            Assert.Equal(AdministrationErrors.StaffResetPasswordProtectedAccountSelfOnly, externalResetRoot.Error.Code);

            // 2. Create employee to test full lifecycle
            var created = await createHandler.HandleAsync(
                new CreateAdminStaffCommand(
                    "طارق السقاف", "Tarek Al-Saqqaf", "مراجع التوثيق", "Verification Reviewer",
                    "tarek.life@hamoola.com", "VERIFICATION", "InitialPass#2026",
                    ["verification.drivers.approve"],
                    SuperAdminStaffId, "إنشاء موظف لاختبار دورة الحالة والأمان"),
                ct);
            Assert.True(created.IsSuccess);
            var staffId = created.Value.Id;

            // Self-deactivation blocked
            var selfSuspend = await statusHandler.HandleAsync(
                new ChangeAdminStaffStatusCommand(staffId, "SUSPENDED", "سبب", created.Value.UpdatedAt, staffId, "محاولة إيقاف ذاتي"),
                ct);
            Assert.True(selfSuspend.IsFailure);
            Assert.Equal(AdministrationErrors.StaffChangeStatusCannotSelfDeactivate, selfSuspend.Error.Code);

            // 3. Suspend freezes login immediately while preserving roles/permissions for instant reactivation
            var suspended = await statusHandler.HandleAsync(
                new ChangeAdminStaffStatusCommand(
                    staffId, "SUSPENDED", "إيقاف إداري مؤقت", created.Value.UpdatedAt,
                    SuperAdminStaffId, "مراجعة إدارية مؤقتة"),
                ct);
            Assert.True(suspended.IsSuccess);
            Assert.Equal("SUSPENDED", suspended.Value.EmploymentStatus);
            Assert.Equal("إيقاف إداري مؤقت", suspended.Value.StatusReason);
            Assert.Contains(suspended.Value.ActiveRoles, r => r.RoleCode == "VERIFICATION_OFFICER");
            Assert.Contains(suspended.Value.ActiveDirectAndDependencyGrants, p => p.PermissionCode == "verification.drivers.approve");

            var loginWhileSuspended = await loginHandler.HandleAsync(new AdminLoginCommand("tarek.life@hamoola.com", "InitialPass#2026"), ct);
            Assert.True(loginWhileSuspended.IsFailure);
            Assert.Equal(AdministrationErrors.AuthLoginAccountInactive, loginWhileSuspended.Error.Code);

            // 4. Reactivate restores login and keeps all original roles/permissions intact
            var reactivated = await statusHandler.HandleAsync(
                new ChangeAdminStaffStatusCommand(
                    staffId, "ACTIVE", null, suspended.Value.UpdatedAt,
                    SuperAdminStaffId, "انتهاء المراجعة وإعادة التفعيل"),
                ct);
            Assert.True(reactivated.IsSuccess);
            Assert.Equal("ACTIVE", reactivated.Value.EmploymentStatus);
            Assert.Null(reactivated.Value.StatusReason);
            Assert.Contains(reactivated.Value.ActiveRoles, r => r.RoleCode == "VERIFICATION_OFFICER");
            Assert.Contains(reactivated.Value.ActiveDirectAndDependencyGrants, p => p.PermissionCode == "verification.requests.view" && p.GrantSource == "DEPENDENCY");

            var loginReactivated = await loginHandler.HandleAsync(new AdminLoginCommand("tarek.life@hamoola.com", "InitialPass#2026"), ct);
            Assert.True(loginReactivated.IsSuccess);

            // 5. Unlock fails when not locked, then succeeds after 5 failed attempts
            var unlockUnneeded = await unlockHandler.HandleAsync(
                new UnlockAdminStaffCommand(staffId, reactivated.Value.UpdatedAt, SuperAdminStaffId, "محاولة فك غير مقفل"),
                ct);
            Assert.True(unlockUnneeded.IsFailure);
            Assert.Equal(AdministrationErrors.StaffUnlockAccountNotLocked, unlockUnneeded.Error.Code);

            for (var i = 0; i < 5; i++)
            {
                await loginHandler.HandleAsync(new AdminLoginCommand("tarek.life@hamoola.com", "WrongPass#999"), ct);
            }

            var lockedDetail = await detailHandler.HandleAsync(staffId, ct);
            Assert.True(lockedDetail.IsSuccess);
            Assert.NotNull(lockedDetail.Value.LockedUntil);

            var unlocked = await unlockHandler.HandleAsync(
                new UnlockAdminStaffCommand(staffId, lockedDetail.Value.UpdatedAt, SuperAdminStaffId, "فك القفل بطلب الموظف"),
                ct);
            Assert.True(unlocked.IsSuccess);
            Assert.Equal((short)0, unlocked.Value.FailedLoginAttempts);
            Assert.Null(unlocked.Value.LockedUntil);

            var loginAfterUnlock = await loginHandler.HandleAsync(new AdminLoginCommand("tarek.life@hamoola.com", "InitialPass#2026"), ct);
            Assert.True(loginAfterUnlock.IsSuccess);

            // 6. Lock again, then ResetPassword updates hash AND automatically clears lock
            for (var i = 0; i < 5; i++)
            {
                await loginHandler.HandleAsync(new AdminLoginCommand("tarek.life@hamoola.com", "WrongPass#999"), ct);
            }

            var beforeReset = await detailHandler.HandleAsync(staffId, ct);
            Assert.True(beforeReset.IsSuccess);
            Assert.NotNull(beforeReset.Value.LockedUntil);

            var reset = await resetHandler.HandleAsync(
                new ResetAdminStaffPasswordCommand(
                    staffId, "ResetPass#2026", beforeReset.Value.UpdatedAt,
                    SuperAdminStaffId, "نسيان كلمة المرور وفك القفل تلقائياً"),
                ct);
            Assert.True(reset.IsSuccess);
            Assert.Equal((short)0, reset.Value.FailedLoginAttempts);
            Assert.Null(reset.Value.LockedUntil);

            var loginNewPassword = await loginHandler.HandleAsync(new AdminLoginCommand("tarek.life@hamoola.com", "ResetPass#2026"), ct);
            Assert.True(loginNewPassword.IsSuccess);

            // 7. Terminate permanently revokes all active roles and direct/dependency permissions and seals future edits
            var terminated = await statusHandler.HandleAsync(
                new ChangeAdminStaffStatusCommand(
                    staffId, "TERMINATED", "استقالة رسمية", reset.Value.UpdatedAt,
                    SuperAdminStaffId, "إنهاء خدمة رسمي"),
                ct);
            Assert.True(terminated.IsSuccess);
            Assert.Equal("TERMINATED", terminated.Value.EmploymentStatus);
            Assert.Empty(terminated.Value.ActiveRoles);
            Assert.Empty(terminated.Value.ActiveDirectAndDependencyGrants);

            var reopenAttempt = await statusHandler.HandleAsync(
                new ChangeAdminStaffStatusCommand(
                    staffId, "ACTIVE", null, terminated.Value.UpdatedAt,
                    SuperAdminStaffId, "محاولة إعادة فتح سجل منتهٍ"),
                ct);
            Assert.True(reopenAttempt.IsFailure);
            Assert.Equal(AdministrationErrors.StaffChangeStatusAlreadyTerminated, reopenAttempt.Error.Code);

            var editAccessAfterTerminate = await scope.ServiceProvider.GetRequiredService<UpdateAdminStaffAccessHandler>().HandleAsync(
                new UpdateAdminStaffAccessCommand(
                    staffId, "VERIFICATION", null, null, terminated.Value.UpdatedAt,
                    SuperAdminStaffId, "محاولة تعديل صلاحيات منتهي خدمة"),
                ct);
            Assert.True(editAccessAfterTerminate.IsFailure);
            Assert.Equal(AdministrationErrors.StaffUpdateAccessInactiveStaff, editAccessAfterTerminate.Error.Code);

            var resetAfterTerminate = await resetHandler.HandleAsync(
                new ResetAdminStaffPasswordCommand(
                    staffId, "AnotherPass#2026", terminated.Value.UpdatedAt,
                    SuperAdminStaffId, "محاولة تصفير كلمة مرور منتهي خدمة"),
                ct);
            Assert.True(resetAfterTerminate.IsFailure);
            Assert.Equal(AdministrationErrors.StaffResetPasswordTerminatedStaff, resetAfterTerminate.Error.Code);

            var unlockAfterTerminate = await unlockHandler.HandleAsync(
                new UnlockAdminStaffCommand(
                    staffId, terminated.Value.UpdatedAt,
                    SuperAdminStaffId, "محاولة فك قفل منتهي خدمة"),
                ct);
            Assert.True(unlockAfterTerminate.IsFailure);
            Assert.Equal(AdministrationErrors.StaffUnlockTerminatedStaff, unlockAfterTerminate.Error.Code);

            var lifecycleAuditCount = await conn.ExecuteScalarAsync<int>(new CommandDefinition(
                """
                SELECT count(*)::int
                FROM administration.admin_audit_logs
                WHERE target_id = @TargetId
                  AND action_code IN ('STAFF_STATUS_UPDATED', 'STAFF_ACCOUNT_UNLOCKED', 'STAFF_PASSWORD_RESET');
                """,
                new { TargetId = staffId },
                transaction: dbTx,
                cancellationToken: ct));
            Assert.Equal(5, lifecycleAuditCount);
        }
        finally
        {
            await tx.RollbackAsync(ct);

            await dbContext.Database.ExecuteSqlRawAsync(
                """
                SELECT setval(
                    'administration.seq_admin_staff_employee_code',
                    GREATEST(2, COALESCE((SELECT MAX(substring(employee_code from 9)::bigint) + 1 FROM administration.admin_staff WHERE employee_code ~ '^HML-EMP-[0-9]+$'), 2)),
                    false);
                """,
                ct);
        }
    }

    [Fact]
    public async Task StaffGovernanceEdgeCases_LiveDatabaseRolledBack_EnforcesLiveJwtSuspensionMultiSuperAdminOnLeaveSameDeptCascadeAndRootSelfReset()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var ct = TestContext.Current.CancellationToken;

        var dbContext = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var createHandler = scope.ServiceProvider.GetRequiredService<CreateAdminStaffHandler>();
        var updateAccessHandler = scope.ServiceProvider.GetRequiredService<UpdateAdminStaffAccessHandler>();
        var statusHandler = scope.ServiceProvider.GetRequiredService<ChangeAdminStaffStatusHandler>();
        var resetHandler = scope.ServiceProvider.GetRequiredService<ResetAdminStaffPasswordHandler>();
        var detailHandler = scope.ServiceProvider.GetRequiredService<GetStaffDetailHandler>();
        var dirHandler = scope.ServiceProvider.GetRequiredService<GetStaffDirectoryHandler>();
        var loginHandler = scope.ServiceProvider.GetRequiredService<AdminLoginHandler>();
        var handler = new AdminAuthorizationHandler(new NonDisposingScopeFactory(scope));

        await using var tx = await dbContext.Database.BeginTransactionAsync(ct);
        try
        {
            var conn = dbContext.Database.GetDbConnection();
            var dbTx = tx.GetDbTransaction();

            // 1. Live JWT authorization policy check: staff.view granted (EXECUTIVE_SUPERVISOR) vs staff.manage denied; instant block on SUSPENDED and restore on ACTIVE
            var viewerCreated = await createHandler.HandleAsync(
                new CreateAdminStaffCommand(
                    "سارة العولقي", "Sarah Al-Aulaqi", "مراقب إداري", "Admin Viewer",
                    "sarah.viewer@hamoola.com", "EXECUTIVE", "StrongPass#2026",
                    null,
                    SuperAdminStaffId, "إنشاء حساب مراقبة بصلاحية العرض فقط"),
                ct);
            Assert.True(viewerCreated.IsSuccess);
            Assert.Equal("EXECUTIVE_SUPERVISOR", Assert.Single(viewerCreated.Value.ActiveRoles).RoleCode);
            var viewerId = viewerCreated.Value.Id;

            var viewerPrincipal = new ClaimsPrincipal(
                new ClaimsIdentity(
                [
                    new Claim(JwtRegisteredClaimNames.Sub, viewerId.ToString("D")),
                    new Claim(HamoolaAuthConstants.SubjectClaim, viewerId.ToString("D")),
                    new Claim(HamoolaAuthConstants.TokenPurposeClaim, HamoolaAuthConstants.AdminAccessTokenPurpose)
                ],
                authenticationType: "TestJwt"));

            Assert.True(await AuthorizeRequirementAsync(handler, viewerPrincipal, "administration.staff.view"));
            Assert.False(await AuthorizeRequirementAsync(handler, viewerPrincipal, "administration.staff.manage"));

            var suspendedViewer = await statusHandler.HandleAsync(
                new ChangeAdminStaffStatusCommand(
                    viewerId, "SUSPENDED", "فحص التجميد اللحظي للـ JWT", viewerCreated.Value.UpdatedAt,
                    SuperAdminStaffId, "تجميد لحظي للجلسة القائمة"),
                ct);
            Assert.True(suspendedViewer.IsSuccess);

            Assert.False(await AuthorizeRequirementAsync(handler, viewerPrincipal, "administration.staff.view"));

            var editWhileSuspended = await updateAccessHandler.HandleAsync(
                new UpdateAdminStaffAccessCommand(
                    viewerId, "EXECUTIVE", null, null, suspendedViewer.Value.UpdatedAt,
                    SuperAdminStaffId, "محاولة تعديل صلاحية موظف موقوف"),
                ct);
            Assert.True(editWhileSuspended.IsFailure);
            Assert.Equal(AdministrationErrors.StaffUpdateAccessInactiveStaff, editWhileSuspended.Error.Code);

            var reactivatedViewer = await statusHandler.HandleAsync(
                new ChangeAdminStaffStatusCommand(
                    viewerId, "ACTIVE", null, suspendedViewer.Value.UpdatedAt,
                    SuperAdminStaffId, "إعادة تفعيل بعد التحقق"),
                ct);
            Assert.True(reactivatedViewer.IsSuccess);

            Assert.True(await AuthorizeRequirementAsync(handler, viewerPrincipal, "administration.staff.view"));

            // 2. Same-department direct permission removal automatically cascades REVOKED to orphan DEPENDENCY row
            var verifCreated = await createHandler.HandleAsync(
                new CreateAdminStaffCommand(
                    "مروان المحمدي", "Marwan Al-Mohammadi", "مدقق رخص", "License Auditor",
                    "marwan.verif@hamoola.com", "COMPLIANCE", "StrongPass#2026",
                    ["fleet.compatibilities.manage"],
                    SuperAdminStaffId, "إنشاء موظف لاختبار سحب التبعيات داخل نفس القسم"),
                ct);
            Assert.True(verifCreated.IsSuccess);
            var verifId = verifCreated.Value.Id;

            var sameDeptCleared = await updateAccessHandler.HandleAsync(
                new UpdateAdminStaffAccessCommand(
                    verifId, "COMPLIANCE", null, [],
                    verifCreated.Value.UpdatedAt, SuperAdminStaffId, "إزالة الصلاحية المباشرة داخل نفس القسم"),
                ct);
            Assert.True(sameDeptCleared.IsSuccess);
            Assert.DoesNotContain(sameDeptCleared.Value.ActiveDirectAndDependencyGrants, p => p.PermissionCode == "fleet.compatibilities.manage");
            Assert.DoesNotContain(sameDeptCleared.Value.ActiveDirectAndDependencyGrants, p => p.PermissionCode == "fleet.assignments.view");

            var cascadedDepStatus = await conn.ExecuteScalarAsync<string>(new CommandDefinition(
                """
                SELECT assignment_status
                FROM administration.admin_staff_permissions
                WHERE staff_id = @StaffId
                  AND permission_code = 'fleet.assignments.view'
                  AND grant_source = 'DEPENDENCY'
                ORDER BY granted_at DESC
                LIMIT 1;
                """,
                new { StaffId = verifId },
                transaction: dbTx,
                cancellationToken: ct));
            Assert.Equal("REVOKED", cascadedDepStatus);

            // 3. ON_LEAVE freezes login/auth yet allows UpdateAccess maintenance (transferring COMPLIANCE -> VERIFICATION auto-assigns VERIFICATION_OFFICER), then restores updated login on ACTIVE
            var onLeave = await statusHandler.HandleAsync(
                new ChangeAdminStaffStatusCommand(
                    verifId, "ON_LEAVE", "إجازة سنوية", sameDeptCleared.Value.UpdatedAt,
                    SuperAdminStaffId, "بدء إجازة سنوية"),
                ct);
            Assert.True(onLeave.IsSuccess);
            Assert.Equal("ON_LEAVE", onLeave.Value.EmploymentStatus);

            var loginOnLeave = await loginHandler.HandleAsync(new AdminLoginCommand("marwan.verif@hamoola.com", "StrongPass#2026"), ct);
            Assert.True(loginOnLeave.IsFailure);
            Assert.Equal(AdministrationErrors.AuthLoginAccountInactive, loginOnLeave.Error.Code);

            var updatedOnLeave = await updateAccessHandler.HandleAsync(
                new UpdateAdminStaffAccessCommand(
                    verifId, "VERIFICATION", null, null,
                    onLeave.Value.UpdatedAt, SuperAdminStaffId, "ترقية الدور تلقائياً بالنقل أثناء الإجازة"),
                ct);
            Assert.True(updatedOnLeave.IsSuccess);
            Assert.Equal("VERIFICATION_OFFICER", Assert.Single(updatedOnLeave.Value.ActiveRoles).RoleCode);

            var backFromLeave = await statusHandler.HandleAsync(
                new ChangeAdminStaffStatusCommand(
                    verifId, "ACTIVE", null, updatedOnLeave.Value.UpdatedAt,
                    SuperAdminStaffId, "عودة من الإجازة"),
                ct);
            Assert.True(backFromLeave.IsSuccess);

            var loginBackFromLeave = await loginHandler.HandleAsync(new AdminLoginCommand("marwan.verif@hamoola.com", "StrongPass#2026"), ct);
            Assert.True(loginBackFromLeave.IsSuccess);
            Assert.Contains("VERIFICATION_OFFICER", loginBackFromLeave.Value.Staff.Roles);

            // 4. Multi-SUPER_ADMIN rules (seeded via DB bootstrap): self-revoke forbidden on protected/department transfer, peer revoke via department reset allowed
            var secondAdminId = Guid.CreateVersion7();
            var secondHash = scope.ServiceProvider.GetRequiredService<IAdminPasswordHasher>().Hash("StrongPass#2026");
            await conn.ExecuteAsync(new CommandDefinition(
                """
                INSERT INTO administration.admin_staff (
                    id, employee_code, full_name_ar, full_name_en,
                    job_title_ar, job_title_en, department_code,
                    employment_status, created_by_staff_id, email, password_hash
                ) VALUES (
                    @Id, 'HML-TST-99', 'ياسر المقطري', 'Yasser Al-Maqtari',
                    'نائب المدير العام', 'Deputy Director', 'EXECUTIVE',
                    'ACTIVE', @CreatorId, 'yasser.admin@hamoola.com', @Hash
                );
                INSERT INTO administration.admin_staff_roles (
                    staff_id, role_code, assignment_status, assigned_by_staff_id
                ) VALUES (
                    @Id, 'SUPER_ADMIN', 'ACTIVE', @CreatorId
                );
                """,
                new { Id = secondAdminId, CreatorId = SuperAdminStaffId, Hash = secondHash },
                transaction: dbTx,
                cancellationToken: ct));

            var secondDetail = await detailHandler.HandleAsync(secondAdminId, ct);
            Assert.True(secondDetail.IsSuccess);

            var selfRevokeSuperAdmin = await updateAccessHandler.HandleAsync(
                new UpdateAdminStaffAccessCommand(
                    secondAdminId, "EXECUTIVE", null, null,
                    secondDetail.Value.UpdatedAt, secondAdminId, "محاولة سحب ذاتي لسوبر أدمن"),
                ct);
            Assert.True(selfRevokeSuperAdmin.IsFailure);
            Assert.Equal(AdministrationErrors.StaffUpdateAccessCannotSelfRevokeSuperAdmin, selfRevokeSuperAdmin.Error.Code);

            var rootRevokesSecondAdmin = await updateAccessHandler.HandleAsync(
                new UpdateAdminStaffAccessCommand(
                    secondAdminId, "EXECUTIVE", null, null,
                    secondDetail.Value.UpdatedAt, SuperAdminStaffId, "تحويل المدير الثاني للدور التنفيذي الافتراضي"),
                ct);
            Assert.True(rootRevokesSecondAdmin.IsSuccess);
            Assert.Equal("EXECUTIVE_SUPERVISOR", Assert.Single(rootRevokesSecondAdmin.Value.ActiveRoles).RoleCode);
            Assert.DoesNotContain(rootRevokesSecondAdmin.Value.ActiveRoles, r => r.RoleCode == "SUPER_ADMIN");

            // 5. Directory search by Arabic name, English name, employeeCode, email + NotFound detail check
            var searchAr = await dirHandler.HandleAsync("EXECUTIVE", null, "سارة العولقي", ct);
            Assert.True(searchAr.IsSuccess);
            Assert.Contains(searchAr.Value, s => s.Id == viewerId);

            var searchEmail = await dirHandler.HandleAsync(null, "ACTIVE", "marwan.verif@hamoola.com", ct);
            Assert.True(searchEmail.IsSuccess);
            Assert.Single(searchEmail.Value);

            var missingDetail = await detailHandler.HandleAsync(Guid.NewGuid(), ct);
            Assert.True(missingDetail.IsFailure);
            Assert.Equal(AdministrationErrors.StaffGetByIdNotFound, missingDetail.Error.Code);

            // 6. Protected root HML-EMP-001 self password reset succeeds inside rolled-back tx
            var rootDetail = await detailHandler.HandleAsync(SuperAdminStaffId, ct);
            Assert.True(rootDetail.IsSuccess);

            var rootSelfReset = await resetHandler.HandleAsync(
                new ResetAdminStaffPasswordCommand(
                    SuperAdminStaffId, "TempRootPass#2026", rootDetail.Value.UpdatedAt,
                    SuperAdminStaffId, "تحديث ذاتي لكلمة مرور الحساب المحمي"),
                ct);
            Assert.True(rootSelfReset.IsSuccess);

            var rootLoginNewPwd = await loginHandler.HandleAsync(new AdminLoginCommand("superadmin@hamoola.com", "TempRootPass#2026"), ct);
            Assert.True(rootLoginNewPwd.IsSuccess);
        }
        finally
        {
            await tx.RollbackAsync(ct);

            await dbContext.Database.ExecuteSqlRawAsync(
                """
                SELECT setval(
                    'administration.seq_admin_staff_employee_code',
                    GREATEST(2, COALESCE((SELECT MAX(substring(employee_code from 9)::bigint) + 1 FROM administration.admin_staff WHERE employee_code ~ '^HML-EMP-[0-9]+$'), 2)),
                    false);
                """,
                ct);
        }
    }

    private static async Task<bool> AuthorizeRequirementAsync(
        IAuthorizationHandler handler,
        ClaimsPrincipal user,
        string permission)
    {
        var req = new AdminStaffRequirement(permission);
        var authContext = new AuthorizationHandlerContext([req], user, resource: null);
        await handler.HandleAsync(authContext);
        return authContext.HasSucceeded;
    }

    private sealed class NonDisposingScopeFactory(IServiceScope innerScope) : IServiceScopeFactory
    {
        public IServiceScope CreateScope() => new NonDisposingScope(innerScope);

        private sealed class NonDisposingScope(IServiceScope wrapped) : IServiceScope
        {
            public IServiceProvider ServiceProvider => wrapped.ServiceProvider;
            public void Dispose() { }
        }
    }
}
