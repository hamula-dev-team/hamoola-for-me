using Hamoola.BuildingBlocks.Identity;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Hamoola.API.Integration;

/// <summary>Localization keys (SharedResource) for cross-team account gates.</summary>
internal static class CrossTeamErrorCodes
{
    public const string AccountAccessDenied = "Common.Account.AccessDenied";
    public const string AccountVerificationRequired = "Common.Account.VerificationRequired";
}

/// <summary>Canonical Identity <c>account_type</c> codes emitted by <c>IdentityEnumCodec</c>.</summary>
internal static class PortalAccountTypes
{
    public const string ShipperIndividual = "SHIPPER_INDIVIDUAL";
    public const string ShipperBusiness = "SHIPPER_BUSINESS";
    public const string TransportPartner = "TRANSPORT_PARTNER";
    public const string DriverIndependent = "DRIVER_INDEPENDENT";

    public static bool IsShipper(string accountType) =>
        string.Equals(accountType, ShipperIndividual, StringComparison.OrdinalIgnoreCase)
        || string.Equals(accountType, ShipperBusiness, StringComparison.OrdinalIgnoreCase);

    public static bool IsTransportPartner(string accountType) =>
        string.Equals(accountType, TransportPartner, StringComparison.OrdinalIgnoreCase);

    /// <summary>Maps Marketplace bidder types (<c>TransportPartner</c>/<c>IndependentDriver</c>) to Identity account types.</summary>
    public static bool MatchesBidderType(string accountType, string bidderType) => bidderType switch
    {
        "TransportPartner" => string.Equals(accountType, TransportPartner, StringComparison.OrdinalIgnoreCase),
        "IndependentDriver" => string.Equals(accountType, DriverIndependent, StringComparison.OrdinalIgnoreCase),
        _ => false,
    };
}

/// <summary>
/// Registers live cross-team gates in the composition root. Must run after <c>AddIdentityModule</c>
/// and before Mustafa's modules so their <c>TryAddScoped</c> permissive defaults are skipped.
/// <see cref="INetworkMembershipReader"/> intentionally stays on its fail-closed default.
/// </summary>
internal static class CrossTeamIdentityAdapters
{
    public static IServiceCollection AddCrossTeamIdentityAdapters(this IServiceCollection services)
    {
        services.Replace(ServiceDescriptor.Scoped<IShipperVerificationGate, PortalAccountShipperVerificationGate>());
        services.Replace(ServiceDescriptor.Scoped<IAccountDisplayReader, PortalAccountDisplayReader>());
        services.Replace(ServiceDescriptor.Scoped<IProviderEligibilityGate, PortalAccountProviderEligibilityGate>());
        return services;
    }
}
