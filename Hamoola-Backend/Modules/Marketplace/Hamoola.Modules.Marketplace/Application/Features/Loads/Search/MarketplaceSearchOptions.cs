namespace Hamoola.Modules.Marketplace.Application.Features.Loads.Search;

/// <summary>
/// Configurable runtime options for Marketplace search privacy, timezone fallback,
/// and emergency feature kill-switches (<c>Marketplace</c> configuration section).
/// </summary>
public sealed class MarketplaceSearchOptions
{
    public const string SectionName = "Marketplace";

    /// <summary>
    /// Configurable IANA fallback timezone used for <c>pickupDate</c> local-day bounds
    /// when a load's pickup Logistics Hub and City do not specify a <c>time_zone_id</c>.
    /// Initial approved market baseline: <c>Asia/Aden</c>.
    /// </summary>
    public string DefaultPickupTimeZoneId { get; set; } = "Asia/Aden";

    /// <summary>
    /// Emergency kill-switch allowing spatial radius search to be disabled without rolling back
    /// privacy protections or database migrations.
    /// </summary>
    public bool EnableRadiusSearch { get; set; } = true;

    public static bool IsValidIanaTimeZoneId(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return false;

        var id = value.Trim();
        if (!TimeZoneInfo.TryFindSystemTimeZoneById(id, out _)) return false;

        return string.Equals(id, "UTC", StringComparison.Ordinal)
            || TimeZoneInfo.TryConvertIanaIdToWindowsId(id, out _);
    }

    public string ResolveValidatedDefaultTimeZoneId()
    {
        var candidate = string.IsNullOrWhiteSpace(DefaultPickupTimeZoneId)
            ? throw new InvalidOperationException("Marketplace:DefaultPickupTimeZoneId must be configured to a valid IANA time zone ID.")
            : DefaultPickupTimeZoneId.Trim();

        if (!IsValidIanaTimeZoneId(candidate))
        {
            throw new InvalidOperationException($"Marketplace:DefaultPickupTimeZoneId '{candidate}' is not a valid IANA time zone ID.");
        }

        return candidate;
    }
}
