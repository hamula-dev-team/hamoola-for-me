using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Administration.Application.Features.Vehicles.Shared;

/// <summary>Shared catalog keys and input validators across Vehicles &amp; Handling catalogs.</summary>
internal static class VehicleCatalogSupport
{
    public const string PresetsKey = "VEHICLE_PRESETS";
    public const string TrucksKey = "TRUCK_TYPES";
    public const string BodiesKey = "BODY_TYPES";
    public const string TrailersKey = "TRAILER_TYPES";
    public const string HandlingKey = "HANDLING_REQUIREMENTS";

    public static DomainError? ValidateOptionalAssetUrl(string? rawUrl)
    {
        if (string.IsNullOrWhiteSpace(rawUrl))
        {
            return null;
        }

        var trimmed = rawUrl.Trim();
        if (trimmed.StartsWith("/", StringComparison.Ordinal))
        {
            return null;
        }

        if (Uri.TryCreate(trimmed, UriKind.Absolute, out var uri) &&
            (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps))
        {
            return null;
        }

        return new DomainError("Administration.Vehicles.InvalidImageUrl", ErrorKind.Validation);
    }
}
