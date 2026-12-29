using Hamoola.Modules.TransportRequests.Application.Features.Loads.Operations;
using Hamoola.Modules.TransportRequests.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace Hamoola.UnitTests.Marketplace;

public sealed class WaveCAdminPaginationTests
{
    private static string? ResolveConnectionString()
    {
        var env = Environment.GetEnvironmentVariable("HAMOOLA_TEST_DB_CONNECTION");
        if (!string.IsNullOrWhiteSpace(env)) return env;

        var config = new ConfigurationBuilder()
            .AddUserSecrets("6c2d97f1-99f5-4f72-90bf-3ad42c1a8ad9")
            .Build();
        return config.GetConnectionString("HamoolaDb")
            ?? config["Database:ConnectionString"];
    }

    [Fact]
    public async Task ListOperationalLoadsPagedAsync_FiltersAndPaginates_OnRealPostgreSql()
    {
        var connStr = ResolveConnectionString();
        if (string.IsNullOrWhiteSpace(connStr)) return;

        var opts = new DbContextOptionsBuilder<TransportRequestsDbContext>()
            .UseNpgsql(connStr, o => o.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;

        await using var db = new TransportRequestsDbContext(opts);
        var hasDemo = await db.Loads.AsNoTracking().AnyAsync(l => l.PublicLoadNumber == "HML-DEMO-017");
        if (!hasDemo) return;

        var gateway = new TransportLoadOperationsGateway(db, TimeProvider.System);

        var (page1, meta1) = await gateway.ListOperationalLoadsPagedAsync(
            status: null, search: null, currency: null, page: 1, pageSize: 5);
        Assert.Equal(5, page1.Count);
        Assert.True(meta1.TotalCount >= 19);
        Assert.True(meta1.HasNextPage);

        var (filtered, metaFiltered) = await gateway.ListOperationalLoadsPagedAsync(
            status: "Published", search: "hml-demo-019", currency: "USD", page: 1, pageSize: 10);
        Assert.Single(filtered);
        Assert.Equal("HML-DEMO-019", filtered[0].PublicLoadNumber);
        Assert.Equal(1, metaFiltered.TotalCount);
        Assert.False(metaFiltered.HasNextPage);
    }
}
