using Xunit;

namespace Hamoola.UnitTests;

public sealed class TestDatabaseGuardTests
{
    [Theory]
    [InlineData("hamoola_db_test")]
    [InlineData("HAMOOLA_DB_TEST")]
    [InlineData("hamoola_db_test_ci")]
    [InlineData("hamoola_db_test_01")]
    [InlineData("hamoola_ci_test")]
    [InlineData("unit_test")]
    [InlineData("hamoola_db_tmp_1234")]
    [InlineData("hamoola_tmp_restore")]
    [InlineData("test_tmp_abc")]
    public void IsAllowedTestDatabaseName_AcceptsExplicitTestAndTempNames(string dbName)
    {
        Assert.True(TestDatabaseGuard.IsAllowedTestDatabaseName(dbName));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("hamoola_latest")]
    [InlineData("hamoola_contest")]
    [InlineData("hamoola_testing_prod")]
    [InlineData("hamoola_db")]
    [InlineData("hamoola_prod")]
    [InlineData("hamoola_production")]
    [InlineData("neondb")]
    [InlineData("postgres")]
    [InlineData("hamoola_prod_tmp_x")]
    [InlineData("test_prod")]
    [InlineData("hamoola_db_test-bad")]
    public void IsAllowedTestDatabaseName_RejectsNonTestOrAmbiguousNames(string? dbName)
    {
        Assert.False(TestDatabaseGuard.IsAllowedTestDatabaseName(dbName));
    }

    [Fact]
    public void ValidateConnectionString_ThrowsForNonTestDatabase()
    {
        var ex = Assert.Throws<InvalidOperationException>(() =>
            TestDatabaseGuard.ValidateConnectionString("Host=localhost;Port=5432;Database=hamoola_latest;Username=postgres"));

        Assert.Contains("hamoola_latest", ex.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void ValidateConnectionString_ReturnsConnectionStringForAllowedTestDatabase()
    {
        const string cs = "Host=localhost;Port=5432;Database=hamoola_db_test;Username=postgres";
        Assert.Equal(cs, TestDatabaseGuard.ValidateConnectionString(cs));
    }
}
