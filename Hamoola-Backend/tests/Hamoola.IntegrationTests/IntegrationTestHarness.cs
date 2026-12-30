using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Dapper;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Identity.APIs;
using Hamoola.Modules.Profiles.APIs;
using Hamoola.Modules.Staff.APIs;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Domain.Entities;
using Hamoola.Modules.Verification.APIs;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Npgsql;

namespace Hamoola.IntegrationTests;

internal static class IntegrationTestHarness
{
    public static readonly Guid SuperAdminStaffId = Guid.Parse("d7afeed3-116c-4b27-81fb-ab887b6cf645");
    public static readonly Guid VerificationOfficerStaffId = Guid.Parse("01a27fa1-dfc4-7cfc-8a33-95a5789ca0bf");
    public const string TestSigningKey = "integration-test-jwt-signing-key-at-least-32-bytes!";

    public static string ResolveTestDatabaseConnectionString(IConfiguration configuration)
    {
        var raw = configuration["Database:ConnectionString"]
                  ?? "Host=localhost;Port=5432;Database=hamoola_db_test;Username=postgres;Password=123456";
        var builder = new NpgsqlConnectionStringBuilder(raw)
        {
            Database = "hamoola_db_test"
        };
        return builder.ConnectionString;
    }

    public static async Task<(WebApplication App, HttpClient Client)> StartFullTestServerAsync(
        string tempStorageRoot,
        CancellationToken ct)
    {
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseUrls("http://127.0.0.1:0");
        builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Jwt:Issuer"] = "hamoola-api",
            ["Jwt:Audience"] = "hamoola-clients",
            ["Jwt:SigningKey"] = TestSigningKey,
            ["FileStorage:RootPath"] = tempStorageRoot
        });
        builder.Configuration.AddUserSecrets<VerificationShipperLifecycleIntegrationTests>();
        builder.Configuration.AddEnvironmentVariables();
        builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Database:ConnectionString"] = ResolveTestDatabaseConnectionString(builder.Configuration)
        });

        builder.Services.AddSingleton<IHostEnvironment>(new TestHostEnvironment(tempStorageRoot));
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
                    RoleClaimType = HamoolaAuthConstants.RoleClaim
                };
            });

        builder.Services.AddStaffModule();
        builder.Services.AddIdentityModule(builder.Configuration);
        builder.Services.AddProfilesModule();
        builder.Services.AddVerificationModule();

        var app = builder.Build();
        app.UseRequestLocalization();
        app.UseAuthentication();
        app.UseAuthorization();
        app.MapStaffModuleEndpoints();
        app.MapIdentityModuleEndpoints();
        app.MapProfilesModuleEndpoints();
        app.MapVerificationModuleEndpoints();

        await app.StartAsync(ct);

        var address = app.Services.GetRequiredService<IServer>()
            .Features.Get<IServerAddressesFeature>()!
            .Addresses.Single();
        var client = new HttpClient { BaseAddress = new Uri(address) };
        return (app, client);
    }

    public static string IssueAdminJwt(
        IServiceProvider services,
        Guid staffId,
        string employeeCode,
        string departmentCode,
        bool isSystemProtected,
        IReadOnlyList<string> roles)
    {
        var tokenIssuer = services.GetRequiredService<IAdminAccessTokenIssuer>();
        var staff = (AdminStaff)Activator.CreateInstance(typeof(AdminStaff), nonPublic: true)!;
        typeof(AdminStaff).GetProperty(nameof(AdminStaff.Id))!.SetValue(staff, staffId);
        typeof(AdminStaff).GetProperty(nameof(AdminStaff.EmployeeCode))!.SetValue(staff, employeeCode);
        typeof(AdminStaff).GetProperty(nameof(AdminStaff.DepartmentCode))!.SetValue(staff, departmentCode);
        typeof(AdminStaff).GetProperty(nameof(AdminStaff.IsSystemProtected))!.SetValue(staff, isSystemProtected);
        return tokenIssuer.IssueAccessToken(staff, roles, 15).Token;
    }

    public static string IssueExternalJwt(
        IServiceProvider services,
        Guid userId,
        Guid accountId,
        string primaryRole,
        string accountType,
        string portalCode,
        string verificationStatus = "UNVERIFIED")
    {
        var jwtOptions = services.GetRequiredService<IOptions<JwtOptions>>().Value;
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtOptions.SigningKey));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
        var claims = new List<Claim>
        {
            new(HamoolaAuthConstants.SubjectClaim, userId.ToString()),
            new(HamoolaAuthConstants.AccountIdClaim, accountId.ToString()),
            new(HamoolaAuthConstants.TokenPurposeClaim, HamoolaAuthConstants.AccessTokenPurpose),
            new(HamoolaAuthConstants.RoleClaim, primaryRole),
            new(HamoolaAuthConstants.AccountTypeClaim, accountType),
            new(HamoolaAuthConstants.PortalClaim, portalCode),
            new(HamoolaAuthConstants.VerificationStatusClaim, verificationStatus),
            new(HamoolaAuthConstants.JwtIdClaim, Guid.NewGuid().ToString("N"))
        };

        var token = new JwtSecurityToken(
            issuer: jwtOptions.Issuer,
            audience: jwtOptions.Audience,
            claims: claims,
            notBefore: DateTime.UtcNow.AddMinutes(-1),
            expires: DateTime.UtcNow.AddMinutes(15),
            signingCredentials: creds);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    public static async Task<(Guid UserId, Guid AccountId)> SeedExternalUserAsync(
        NpgsqlDataSource ds,
        string primaryRole,
        string portalCode,
        string accountType,
        string verificationStatus = "UNVERIFIED",
        CancellationToken ct = default)
    {
        var userId = Guid.CreateVersion7();
        var accountId = Guid.CreateVersion7();
        var phone = $"77{Random.Shared.Next(1000000, 9999999)}";
        await using var conn = await ds.OpenConnectionAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            """
            INSERT INTO identity.users (
                id, country_code, phone_number, is_phone_verified, global_status,
                preferred_language, primary_role, first_name, second_name, third_name, last_name
            ) VALUES (
                @UserId, '+967', @Phone, TRUE, 'ACTIVE',
                'ar', @PrimaryRole, 'اختبار', 'محمد', 'علي', 'الحمولي'
            );
            INSERT INTO identity.user_portal_accounts (
                id, user_id, portal_code, account_type, verification_status, verified_at, account_status
            ) VALUES (
                @AccountId, @UserId, @PortalCode, @AccountType, @VerificationStatus,
                CASE WHEN @VerificationStatus = 'VERIFIED' THEN NOW() ELSE NULL END,
                'ACTIVE'
            );
            """,
            new
            {
                UserId = userId,
                AccountId = accountId,
                Phone = phone,
                PrimaryRole = primaryRole,
                PortalCode = portalCode,
                AccountType = accountType,
                VerificationStatus = verificationStatus
            },
            cancellationToken: ct));

        return (userId, accountId);
    }

    public static async Task CleanupTestUserGraphAsync(
        NpgsqlDataSource ds,
        Guid userId,
        Guid accountId,
        CancellationToken ct = default)
    {
        try
        {
            await using var conn = await ds.OpenConnectionAsync(ct);
            await using var tx = await conn.BeginTransactionAsync(ct);
            await conn.ExecuteAsync(new CommandDefinition(
                "SELECT set_config('hamoola.allow_attachment_cleanup', 'true', true);",
                transaction: tx,
                cancellationToken: ct));

            const string cleanupSql = """
                UPDATE verification.requests
                SET assigned_staff_id = NULL, assigned_at = NULL, assignment_expires_at = NULL
                WHERE user_id = @UserId;
                DELETE FROM documents.approved_attachments WHERE portal_account_id = @AccountId;
                DELETE FROM documents.attachments WHERE request_id IN (SELECT id FROM verification.requests WHERE user_id = @UserId);
                DELETE FROM profiles.drivers WHERE portal_account_id = @AccountId;
                DELETE FROM profiles.partners WHERE portal_account_id = @AccountId;
                DELETE FROM profiles.shippers WHERE portal_account_id = @AccountId;
                DELETE FROM profiles.companies WHERE personal_identity_id IN (SELECT id FROM profiles.identities WHERE user_id = @UserId);
                DELETE FROM profiles.identities WHERE user_id = @UserId;
                DELETE FROM verification.staff_queue_restrictions WHERE request_id IN (SELECT id FROM verification.requests WHERE user_id = @UserId);
                DELETE FROM verification.audit_events WHERE request_id IN (SELECT id FROM verification.requests WHERE user_id = @UserId);
                DELETE FROM verification.request_sections WHERE request_id IN (SELECT id FROM verification.requests WHERE user_id = @UserId);
                DELETE FROM verification.driver_drafts WHERE request_id IN (SELECT id FROM verification.requests WHERE user_id = @UserId);
                DELETE FROM verification.company_drafts WHERE request_id IN (SELECT id FROM verification.requests WHERE user_id = @UserId);
                DELETE FROM verification.id_drafts WHERE request_id IN (SELECT id FROM verification.requests WHERE user_id = @UserId);
                DELETE FROM verification.requests WHERE user_id = @UserId;
                DELETE FROM identity.user_portal_accounts WHERE user_id = @UserId;
                DELETE FROM identity.users WHERE id = @UserId;
                """;

            await conn.ExecuteAsync(new CommandDefinition(
                cleanupSql,
                new { UserId = userId, AccountId = accountId },
                transaction: tx,
                cancellationToken: ct));
            await tx.CommitAsync(ct);
        }
        catch
        {
            // Best-effort cleanup in finally block
        }
    }

    public static async Task<(Guid StaffId, string EmployeeCode)> SeedTempStaffAsync(
        NpgsqlDataSource ds,
        string departmentCode,
        string? roleCode,
        CancellationToken ct = default)
    {
        var staffId = Guid.CreateVersion7();
        var empCode = $"HML-T-{Random.Shared.Next(10000, 99999)}";
        await using var conn = await ds.OpenConnectionAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(
            """
            INSERT INTO staff.employees (
                id, employee_code, full_name_ar, full_name_en, email, password_hash,
                department_code, employment_status, is_system_protected, created_by_staff_id
            ) VALUES (
                @StaffId, @EmpCode, 'موظف اختبار', 'Test Staff', @Email, '$2a$11$abcdefghijklmnopqrstuvABCDEFGHIJKLMNOPQRSTUVWXYZ01234',
                @DepartmentCode, 'ACTIVE', FALSE, @SuperId
            );
            """,
            new
            {
                StaffId = staffId,
                EmpCode = empCode,
                Email = $"{empCode.ToLowerInvariant()}@hamoola.test",
                DepartmentCode = departmentCode,
                SuperId = SuperAdminStaffId
            },
            cancellationToken: ct));

        if (!string.IsNullOrWhiteSpace(roleCode))
        {
            await conn.ExecuteAsync(new CommandDefinition(
                """
                INSERT INTO staff.employee_roles (staff_id, role_code, assignment_status, assigned_by_staff_id)
                VALUES (@StaffId, @RoleCode, 'ACTIVE', @SuperId);
                """,
                new { StaffId = staffId, RoleCode = roleCode, SuperId = SuperAdminStaffId },
                cancellationToken: ct));
        }

        return (staffId, empCode);
    }

    public static async Task CleanupTempStaffAsync(
        NpgsqlDataSource ds,
        Guid staffId,
        CancellationToken ct = default)
    {
        if (staffId == Guid.Empty) return;
        try
        {
            await using var conn = await ds.OpenConnectionAsync(ct);
            await conn.ExecuteAsync(new CommandDefinition(
                """
                DELETE FROM staff.employee_permissions WHERE staff_id = @Id;
                DELETE FROM staff.employee_roles WHERE staff_id = @Id;
                DELETE FROM staff.employees WHERE id = @Id;
                """,
                new { Id = staffId },
                cancellationToken: ct));
        }
        catch { }
    }

    public static byte[] CreateValidJpegBytes(byte salt)
    {
        var bytes = new byte[64];
        bytes[0] = 0xFF;
        bytes[1] = 0xD8;
        bytes[2] = 0xFF;
        bytes[3] = 0xE0;
        bytes[4] = 0x00;
        bytes[5] = 0x10;
        bytes[6] = (byte)'J';
        bytes[7] = (byte)'F';
        bytes[8] = (byte)'I';
        bytes[9] = (byte)'F';
        bytes[10] = 0x00;
        bytes[11] = 0x01;
        bytes[12] = salt;
        bytes[^2] = 0xFF;
        bytes[^1] = 0xD9;
        return bytes;
    }

    public static byte[] CreateValidPdfBytes(byte salt)
    {
        var header = Encoding.ASCII.GetBytes($"%PDF-1.4\n%test-{salt}\n%%EOF\n");
        return header;
    }

    private sealed class TestHostEnvironment(string contentRootPath) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = Environments.Development;
        public string ApplicationName { get; set; } = "Hamoola.IntegrationTests";
        public string ContentRootPath { get; set; } = contentRootPath;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }
}
