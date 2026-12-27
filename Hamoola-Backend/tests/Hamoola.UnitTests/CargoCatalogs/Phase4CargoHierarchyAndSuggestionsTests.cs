using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs;
using Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Shared;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Infrastructure.Persistence;
using Hamoola.Modules.Marketplace.Application.Features.Loads.Search;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace Hamoola.UnitTests.CargoCatalogs;

public sealed class Phase4CargoHierarchyAndSuggestionsTests
{
    private sealed class FakeActor(
        bool isAuthenticated,
        string? role,
        Guid? accountId,
        string? accountType,
        string? verificationStatus) : ICurrentActorContext
    {
        public bool IsAuthenticated => isAuthenticated;
        public Guid? ActorUserId => isAuthenticated ? Guid.NewGuid() : null;
        public Guid? AccountId => accountId;
        public string? ActorRole => role;
        public string? AccountType => accountType;
        public string? VerificationStatus => verificationStatus;
    }

    private sealed class FakePortalReader(AccountAccessSnapshot? snapshot) : IPortalAccountReader
    {
        public Task<AccountAccessSnapshot?> GetAccountAccessSnapshotAsync(Guid accountId, CancellationToken ct)
            => Task.FromResult(snapshot);
    }

    private sealed class ItemTypeProjectionCatalog(Guid itemTypeId) : ICatalogDisplayReader
    {
        public Task<CatalogDisplayLabelsDto> GetDisplayLabelsAsync(CatalogDisplayLookupRequest request, CancellationToken ct = default)
            => throw new NotSupportedException();

        public Task<PublicCatalogLabels> GetPublicLabelsAsync(CatalogDisplayLookupRequest request, CancellationToken ct = default)
            => Task.FromResult(new PublicCatalogLabels(
                new Dictionary<Guid, CatalogDisplayName>(),
                new Dictionary<Guid, CatalogDisplayName>(),
                new Dictionary<Guid, CatalogDisplayName>(),
                new Dictionary<Guid, CatalogDisplayName>(),
                new Dictionary<Guid, CatalogDisplayName>(),
                new Dictionary<Guid, CatalogDisplayName>(),
                new Dictionary<Guid, CatalogDisplayName>(),
                new Dictionary<Guid, CatalogDisplayName>(),
                new Dictionary<Guid, CatalogDisplayName>(),
                new Dictionary<Guid, CatalogDisplayName>
                {
                    [itemTypeId] = new("الإسمنت", "Cement"),
                }));
    }

    private static string ResolveConnectionString()
    {
        var config = new ConfigurationBuilder()
            .AddUserSecrets("6c2d97f1-99f5-4f72-90bf-3ad42c1a8ad9")
            .AddEnvironmentVariables()
            .Build();
        return config["ConnectionStrings:DefaultConnection"]
            ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection missing in user-secrets.");
    }

    [Fact]
    public void NormalizeSuggestionName_NormalizesArabicVariantsAndWhitespace()
    {
        var a = CargoCatalogSupport.NormalizeSuggestionName("  ألواحُ  عزلٍ  حرارية  ");
        var b = CargoCatalogSupport.NormalizeSuggestionName("الواح عزل حراريه");
        var c = CargoCatalogSupport.NormalizeSuggestionName("إسمنت مقاوم\tللأملاح");
        var d = CargoCatalogSupport.NormalizeSuggestionName("اسمنت مقاوم للاملاح");

        Assert.Equal(b, a);
        Assert.Equal(d, c);
    }

    [Fact]
    public async Task CargoCatalogEligibilityService_RequiresVerifiedBusinessAndOperationalAllowed()
    {
        var accId = Guid.NewGuid();
        var unverifiedBiz = new CargoCatalogEligibilityService(
            new FakeActor(true, HamoolaActorRoles.ShipperOwner, accId, "SHIPPER_BUSINESS", "UNDER_REVIEW"),
            new FakePortalReader(new AccountAccessSnapshot(Guid.NewGuid(), accId, "SHIPPER", "SHIPPER_BUSINESS", "UNDER_REVIEW", "Active", "Active", true)));
        var ctx1 = await unverifiedBiz.ResolveAsync(CancellationToken.None);
        Assert.False(ctx1.CommercialShipperEligible);

        var verifiedBiz = new CargoCatalogEligibilityService(
            new FakeActor(true, HamoolaActorRoles.ShipperOwner, accId, "SHIPPER_BUSINESS", "VERIFIED"),
            new FakePortalReader(new AccountAccessSnapshot(Guid.NewGuid(), accId, "SHIPPER", "SHIPPER_BUSINESS", "VERIFIED", "Active", "Active", true)));
        var ctx2 = await verifiedBiz.ResolveAsync(CancellationToken.None);
        Assert.True(ctx2.CommercialShipperEligible);

        var suspendedBiz = new CargoCatalogEligibilityService(
            new FakeActor(true, HamoolaActorRoles.ShipperOwner, accId, "SHIPPER_BUSINESS", "VERIFIED"),
            new FakePortalReader(new AccountAccessSnapshot(Guid.NewGuid(), accId, "SHIPPER", "SHIPPER_BUSINESS", "VERIFIED", "Suspended", "Active", false)));
        var ctx3 = await suspendedBiz.ResolveAsync(CancellationToken.None);
        Assert.False(ctx3.CommercialShipperEligible);
    }

    [Fact]
    public async Task GeographyReferenceReader_EnforcesCategoryAndCommercialVisibilityAgainstPostgres()
    {
        var options = new DbContextOptionsBuilder<AdministrationDbContext>()
            .UseNpgsql(ResolveConnectionString(), n => n.UseNetTopologySuite())
            .UseSnakeCaseNamingConvention()
            .Options;

        await using var db = new AdministrationDbContext(options);
        var reader = new GeographyReferenceReader(db);

        var foodId = Guid.Parse("50000000-0000-0000-0000-000000000001");
        var constructionId = Guid.Parse("50000000-0000-0000-0000-000000000002");
        var chemicalsId = Guid.Parse("50000000-0000-0000-0000-000000000005");
        var cementId = Guid.Parse("55000000-0000-0000-0000-000000000021");
        var bulkFoodCommercialId = Guid.Parse("55000000-0000-0000-0000-000000000010");

        // CHEMICALS stays closed for both audiences
        Assert.False(await reader.IsCargoCategoryEligibleAsync(chemicalsId, commercialEligible: false));
        Assert.False(await reader.IsCargoCategoryEligibleAsync(chemicalsId, commercialEligible: true));

        // CEMENT belongs to CONSTRUCTION only, not FOOD
        Assert.True(await reader.IsActiveCargoItemTypeForCategoryAsync(cementId, constructionId, commercialEligible: false));
        Assert.False(await reader.IsActiveCargoItemTypeForCategoryAsync(cementId, foodId, commercialEligible: true));

        // Bulk Food Ingredients is commercial-only
        Assert.False(await reader.IsActiveCargoItemTypeForCategoryAsync(bulkFoodCommercialId, foodId, commercialEligible: false));
        Assert.True(await reader.IsActiveCargoItemTypeForCategoryAsync(bulkFoodCommercialId, foodId, commercialEligible: true));
    }

    [Fact]
    public async Task MarketplacePublicProjection_ResolvesCargoItemTypeLabelsAuthoritatively()
    {
        var itemTypeId = Guid.Parse("55000000-0000-0000-0000-000000000021");
        var payload = JsonSerializer.Serialize(new
        {
            items = new[]
            {
                new
                {
                    cargoItemTypeId = itemTypeId,
                    cargoItemTypeNameAr = "SPOOFED_NAME",
                    cargoItemTypeNameEn = "SPOOFED_EN",
                    hsCodePrefix = "2523",
                    requiresSpecialHandlingNotice = false,
                },
            },
        });

        var src = new MarketplacePublicSource(
            Guid.NewGuid(), Guid.NewGuid(), "LD-100", "OpenBidding", "AllProviders",
            "YER", 1000m, 5000m, null,
            Guid.Parse("50000000-0000-0000-0000-000000000002"), null,
            new PublicStopReference(1, "Pickup", null, null, null),
            new PublicStopReference(2, "Dropoff", null, null, null),
            2, DateTimeOffset.UtcNow, DateTimeOffset.UtcNow.AddHours(2),
            DateTimeOffset.UtcNow, null, null, payload);

        var result = await MarketplacePublicProjection.ProjectAsync([src], new ItemTypeProjectionCatalog(itemTypeId), CancellationToken.None);
        var projectedItem = Assert.Single(result[0].CargoItemTypes!);
        Assert.Equal("الإسمنت", projectedItem.DisplayAr);
        Assert.Equal("Cement", projectedItem.DisplayEn);
        Assert.Equal("2523", projectedItem.HsCodePrefix);
    }
}
