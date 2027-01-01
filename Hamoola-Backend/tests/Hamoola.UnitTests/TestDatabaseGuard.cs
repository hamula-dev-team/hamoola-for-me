using System.Text.RegularExpressions;
using Microsoft.Extensions.Configuration;
using Npgsql;

namespace Hamoola.UnitTests;

/// <summary>
/// Shared fail-closed resolver and strict database-name allowlist guard for PostgreSQL integration tests.
/// Rejects accidental non-test databases such as <c>hamoola_latest</c> or <c>hamoola_contest</c>.
/// </summary>
internal static partial class TestDatabaseGuard
{
    public const string DefaultApiUserSecretsId = "6c2d97f1-99f5-4f72-90bf-3ad42c1a8ad9";

    [GeneratedRegex(
        @"^(?:hamoola_db_test(?:_[a-z0-9_]+)?|[a-z0-9]+(?:_[a-z0-9]+)*_test|(?:hamoola(?:_db)?|test)_tmp_[a-z0-9_]+)$",
        RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex AllowedTestDatabaseNameRegex();

    public static bool IsAllowedTestDatabaseName(string? databaseName)
    {
        if (string.IsNullOrWhiteSpace(databaseName))
        {
            return false;
        }

        return AllowedTestDatabaseNameRegex().IsMatch(databaseName.Trim());
    }

    public static string ValidateConnectionString(string? connectionString)
    {
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException(
                "Database connection string missing (set HAMOOLA_TEST_CONNECTION or API UserSecrets).");
        }

        var builder = new NpgsqlConnectionStringBuilder(connectionString);
        var dbName = builder.Database;
        if (!IsAllowedTestDatabaseName(dbName))
        {
            throw new InvalidOperationException(
                $"Refusing to run integration test against non-test database '{dbName ?? "<empty>"}'. " +
                "Allowed patterns: 'hamoola_db_test', 'hamoola_db_test_<suffix>', '<name>_test', or 'hamoola_tmp_<suffix>' / 'hamoola_db_tmp_<suffix>'.");
        }

        return connectionString;
    }

    public static string ResolveConnectionString()
    {
        var connStr = Environment.GetEnvironmentVariable("HAMOOLA_TEST_CONNECTION");
        if (string.IsNullOrWhiteSpace(connStr))
        {
            var config = new ConfigurationBuilder()
                .AddUserSecrets(DefaultApiUserSecretsId)
                .AddEnvironmentVariables()
                .Build();
            connStr = config["Database:ConnectionString"]
                ?? config["ConnectionStrings:DefaultConnection"];
        }

        return ValidateConnectionString(connStr);
    }
}
