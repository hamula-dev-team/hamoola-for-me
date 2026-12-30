using Dapper;
using Hamoola.BuildingBlocks;
using Hamoola.Modules.Identity.APIs;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Hamoola.Modules.Identity.Infrastructure.Persistence;
using Hamoola.Modules.Staff.APIs;
using Hamoola.Modules.Staff.Domain.Entities;
using Hamoola.Modules.Staff.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Npgsql;
using Xunit;

namespace Hamoola.IntegrationTests;

public sealed class RealtimePhase1ADatabaseIntegrationTests
{
    private static ServiceProvider BuildServiceProvider()
    {
        var baseConfig = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Issuer"] = "hamoola-api",
                ["Jwt:Audience"] = "hamoola-clients"
            })
            .AddUserSecrets<RealtimePhase1ADatabaseIntegrationTests>()
            .AddEnvironmentVariables()
            .Build();

        var testDbConn = IntegrationTestHarness.ResolveTestDatabaseConnectionString(baseConfig);
        var configuration = new ConfigurationBuilder()
            .AddConfiguration(baseConfig)
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Database:ConnectionString"] = testDbConn
            })
            .Build();

        var services = new ServiceCollection();
        services.AddLogging();
        services.AddSingleton<IHostEnvironment>(new Phase1ATestHostEnvironment(Environments.Development));
        services.AddBuildingBlocks(configuration);
        services.AddStaffModule();
        services.AddIdentityModule(configuration);

        return services.BuildServiceProvider();
    }

    [Fact]
    public async Task CoveringPartialIndexes_ExistOnIdentityAndStaffTables()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
        var ct = TestContext.Current.CancellationToken;

        var expectedIndexes = new Dictionary<string, (string Schema, string Table, bool RequiresRevokedFilter)>
        {
            ["idx_identity_users_auth_validation"] = ("identity", "users", false),
            ["idx_identity_trusted_devices_active_lookup"] = ("identity", "trusted_devices", true),
            ["idx_identity_refresh_tokens_active_family"] = ("identity", "refresh_tokens", true),
            ["idx_staff_employees_auth_validation"] = ("staff", "employees", false),
            ["idx_staff_refresh_tokens_active_family"] = ("staff", "refresh_tokens", true)
        };

        var conn = db.Database.GetDbConnection();
        if (conn.State != System.Data.ConnectionState.Open)
        {
            await conn.OpenAsync(ct);
        }

        var rows = (await conn.QueryAsync<(string SchemaName, string TableName, string IndexName, string IndexDef)>(
            """
            SELECT schemaname, tablename, indexname, indexdef
            FROM pg_indexes
            WHERE (schemaname = 'identity' OR schemaname = 'staff')
              AND indexname = ANY(@Names)
            """,
            new { Names = expectedIndexes.Keys.ToArray() })).ToDictionary(r => r.IndexName);

        Assert.Equal(expectedIndexes.Count, rows.Count);
        foreach (var (name, meta) in expectedIndexes)
        {
            Assert.True(rows.TryGetValue(name, out var row), $"Missing index {name}");
            Assert.Equal(meta.Schema, row.SchemaName);
            Assert.Equal(meta.Table, row.TableName);
            Assert.Contains("INCLUDE", row.IndexDef, StringComparison.OrdinalIgnoreCase);
            if (meta.RequiresRevokedFilter)
            {
                Assert.Contains("WHERE (revoked_at IS NULL)", row.IndexDef, StringComparison.OrdinalIgnoreCase);
            }
        }
    }

    [Fact]
    public async Task TokenVersion_IdentityUser_DefaultsToOne_RejectsNonPositive_AndIncrementsAtomically()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
        var ct = TestContext.Current.CancellationToken;

        await using var tx = await db.Database.BeginTransactionAsync(ct);

        var now = DateTimeOffset.UtcNow;
        var suffix = Random.Shared.Next(1000000, 9999999).ToString();
        var user = User.CreateUnverified(
            "+967",
            $"77{suffix}",
            UserRole.Shipper,
            "أحمد",
            "علي",
            "محمد",
            "سالم",
            "ar",
            now);

        Assert.Equal(1L, user.TokenVersion);

        db.Set<User>().Add(user);
        await db.SaveChangesAsync(ct);
        db.ChangeTracker.Clear();

        var reloaded = await db.Set<User>().AsNoTracking().SingleAsync(x => x.Id == user.Id, ct);
        Assert.Equal(1L, reloaded.TokenVersion);

        // Atomic ExecuteUpdateAsync increment without tracked entity overwrite
        var updated = await db.Set<User>()
            .Where(x => x.Id == user.Id)
            .ExecuteUpdateAsync(s => s.SetProperty(u => u.TokenVersion, u => u.TokenVersion + 1), ct);
        Assert.Equal(1, updated);

        var afterIncrement = await db.Set<User>().AsNoTracking().SingleAsync(x => x.Id == user.Id, ct);
        Assert.Equal(2L, afterIncrement.TokenVersion);

        // CHECK (token_version >= 1) rejects 0 and -1
        foreach (var invalidVersion in new[] { 0L, -1L })
        {
            await db.Database.ExecuteSqlRawAsync("SAVEPOINT sp_invalid_tv", ct);
            var ex = await Assert.ThrowsAsync<PostgresException>(() =>
                db.Database.ExecuteSqlInterpolatedAsync(
                    $"UPDATE identity.users SET token_version = {invalidVersion} WHERE id = {user.Id}", ct));
            Assert.Equal("23514", ex.SqlState);
            await db.Database.ExecuteSqlRawAsync("ROLLBACK TO SAVEPOINT sp_invalid_tv", ct);
        }

        await tx.RollbackAsync(ct);
    }

    [Fact]
    public async Task TokenVersion_StaffEmployee_DefaultsToOne_RejectsNonPositive_AndIncrementsAtomically()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<StaffDbContext>();
        var ct = TestContext.Current.CancellationToken;

        await using var tx = await db.Database.BeginTransactionAsync(ct);

        var now = DateTimeOffset.UtcNow;
        var staffId = Guid.CreateVersion7();
        var empCode = $"TST-{Random.Shared.Next(10000, 99999)}";
        var staff = AdminStaff.Create(
            staffId,
            empCode,
            "موظف اختبار",
            "Test Employee",
            $"test.{staffId:N}@hamoola.local",
            "OPERATIONS",
            "$2a$11$abcdefghijklmnopqrstuvwx1234567890abcdefghijklm",
            IntegrationTestHarness.SuperAdminStaffId,
            now);

        Assert.Equal(1L, staff.TokenVersion);

        db.Set<AdminStaff>().Add(staff);
        await db.SaveChangesAsync(ct);
        db.ChangeTracker.Clear();

        var reloaded = await db.Set<AdminStaff>().AsNoTracking().SingleAsync(x => x.Id == staff.Id, ct);
        Assert.Equal(1L, reloaded.TokenVersion);

        var updated = await db.Set<AdminStaff>()
            .Where(x => x.Id == staff.Id)
            .ExecuteUpdateAsync(s => s.SetProperty(e => e.TokenVersion, e => e.TokenVersion + 1), ct);
        Assert.Equal(1, updated);

        var afterIncrement = await db.Set<AdminStaff>().AsNoTracking().SingleAsync(x => x.Id == staff.Id, ct);
        Assert.Equal(2L, afterIncrement.TokenVersion);

        foreach (var invalidVersion in new[] { 0L, -1L })
        {
            await db.Database.ExecuteSqlRawAsync("SAVEPOINT sp_invalid_staff_tv", ct);
            var ex = await Assert.ThrowsAsync<PostgresException>(() =>
                db.Database.ExecuteSqlInterpolatedAsync(
                    $"UPDATE staff.employees SET token_version = {invalidVersion} WHERE id = {staff.Id}", ct));
            Assert.Equal("23514", ex.SqlState);
            await db.Database.ExecuteSqlRawAsync("ROLLBACK TO SAVEPOINT sp_invalid_staff_tv", ct);
        }

        await tx.RollbackAsync(ct);
    }

    [Fact]
    public async Task OutboxMessages_IdentityAndStaff_Have22Columns_Constraints_UuidV7Insert_AndPgNotify()
    {
        await using var sp = BuildServiceProvider();
        await using var scope = sp.CreateAsyncScope();
        var identityDb = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
        var staffDb = scope.ServiceProvider.GetRequiredService<StaffDbContext>();
        var ct = TestContext.Current.CancellationToken;

        var conn = identityDb.Database.GetDbConnection();
        if (conn.State != System.Data.ConnectionState.Open)
        {
            await conn.OpenAsync(ct);
        }

        var identityColCount = await conn.ExecuteScalarAsync<int>(
            "SELECT count(*) FROM information_schema.columns WHERE table_schema = 'identity' AND table_name = 'outbox_messages'");
        var staffColCount = await conn.ExecuteScalarAsync<int>(
            "SELECT count(*) FROM information_schema.columns WHERE table_schema = 'staff' AND table_name = 'outbox_messages'");

        Assert.Equal(22, identityColCount);
        Assert.Equal(22, staffColCount);

        var now = DateTimeOffset.UtcNow;

        // Identity outbox insert + unique message_id + status check + pg_notify
        await using (var tx = await identityDb.Database.BeginTransactionAsync(ct))
        {
            var msg = IdentityOutboxMessage.CreatePending(
                "Identity.SessionRevokedV1",
                "Realtime",
                "LogoutOthers",
                Guid.CreateVersion7(),
                "{\"userId\":\"00000000-0000-0000-0000-000000000001\"}",
                now);

            Assert.Equal(7, msg.OutboxMessageId.Version);
            Assert.Equal(7, msg.MessageId.Version);

            identityDb.OutboxMessages.Add(msg);
            await identityDb.SaveChangesAsync(ct);

            await identityDb.Database.ExecuteSqlRawAsync("SAVEPOINT sp_id_dup", ct);
            var dupEx = await Assert.ThrowsAsync<PostgresException>(() =>
                identityDb.Database.ExecuteSqlInterpolatedAsync(
                    $"INSERT INTO identity.outbox_messages (message_id, event_type, source_operation_type, source_operation_id, payload_json) VALUES ({msg.MessageId}, 'Identity.DupV1', 'Test', {Guid.CreateVersion7()}, {"{}"}::jsonb)", ct));
            Assert.Equal("23505", dupEx.SqlState);
            await identityDb.Database.ExecuteSqlRawAsync("ROLLBACK TO SAVEPOINT sp_id_dup", ct);

            await identityDb.Database.ExecuteSqlRawAsync("SAVEPOINT sp_id_status", ct);
            var chkEx = await Assert.ThrowsAsync<PostgresException>(() =>
                identityDb.Database.ExecuteSqlInterpolatedAsync(
                    $"UPDATE identity.outbox_messages SET message_status = 'InvalidStatus' WHERE outbox_message_id = {msg.OutboxMessageId}", ct));
            Assert.Equal("23514", chkEx.SqlState);
            await identityDb.Database.ExecuteSqlRawAsync("ROLLBACK TO SAVEPOINT sp_id_status", ct);

            await identityDb.Database.ExecuteSqlRawAsync(
                "SELECT pg_notify('hamoola_outbox_wakeup', 'identity')", ct);

            await tx.RollbackAsync(ct);
        }

        // Staff outbox insert + unique message_id + status check + pg_notify
        await using (var tx = await staffDb.Database.BeginTransactionAsync(ct))
        {
            var msg = StaffOutboxMessage.CreatePending(
                "Staff.SessionRevokedV1",
                "Realtime",
                "LogoutOthers",
                Guid.CreateVersion7(),
                "{\"staffId\":\"00000000-0000-0000-0000-000000000001\"}",
                now);

            Assert.Equal(7, msg.OutboxMessageId.Version);
            Assert.Equal(7, msg.MessageId.Version);

            staffDb.OutboxMessages.Add(msg);
            await staffDb.SaveChangesAsync(ct);

            await staffDb.Database.ExecuteSqlRawAsync("SAVEPOINT sp_st_dup", ct);
            var dupEx = await Assert.ThrowsAsync<PostgresException>(() =>
                staffDb.Database.ExecuteSqlInterpolatedAsync(
                    $"INSERT INTO staff.outbox_messages (message_id, event_type, source_operation_type, source_operation_id, payload_json) VALUES ({msg.MessageId}, 'Staff.DupV1', 'Test', {Guid.CreateVersion7()}, {"{}"}::jsonb)", ct));
            Assert.Equal("23505", dupEx.SqlState);
            await staffDb.Database.ExecuteSqlRawAsync("ROLLBACK TO SAVEPOINT sp_st_dup", ct);

            await staffDb.Database.ExecuteSqlRawAsync("SAVEPOINT sp_st_status", ct);
            var chkEx = await Assert.ThrowsAsync<PostgresException>(() =>
                staffDb.Database.ExecuteSqlInterpolatedAsync(
                    $"UPDATE staff.outbox_messages SET message_status = 'InvalidStatus' WHERE outbox_message_id = {msg.OutboxMessageId}", ct));
            Assert.Equal("23514", chkEx.SqlState);
            await staffDb.Database.ExecuteSqlRawAsync("ROLLBACK TO SAVEPOINT sp_st_status", ct);

            await staffDb.Database.ExecuteSqlRawAsync(
                "SELECT pg_notify('hamoola_outbox_wakeup', 'staff')", ct);

            await tx.RollbackAsync(ct);
        }
    }

    private sealed class Phase1ATestHostEnvironment(string environmentName) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = environmentName;
        public string ApplicationName { get; set; } = "Hamoola.IntegrationTests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }
}
