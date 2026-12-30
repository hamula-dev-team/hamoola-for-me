namespace Hamoola.Modules.Profiles.Domain;

/// <summary>
/// Computes Document Expiry Radar health (<c>VALID</c> | <c>EXPIRING_SOON</c> | <c>EXPIRED</c>)
/// against <c>todayUtc</c> and <c>verification.expiry_alert_days</c> (default 30).
/// </summary>
public static class ExpiryRadarCalculator
{
    public const string Valid = "VALID";
    public const string ExpiringSoon = "EXPIRING_SOON";
    public const string Expired = "EXPIRED";
    public const int DefaultAlertDays = 30;

    public static int NormalizeAlertDays(int configuredDays)
        => configuredDays is >= 1 and <= 365 ? configuredDays : DefaultAlertDays;

    public static DateOnly? ComputeNextExpiry(IEnumerable<DateOnly?> expiryDates)
    {
        DateOnly? earliest = null;
        foreach (var date in expiryDates)
        {
            if (date is null)
            {
                continue;
            }

            if (earliest is null || date.Value < earliest.Value)
            {
                earliest = date.Value;
            }
        }

        return earliest;
    }

    public static string CalculateStatus(DateOnly? nextDocumentExpiry, DateOnly todayUtc, int alertDays)
    {
        if (nextDocumentExpiry is null)
        {
            return Valid;
        }

        if (nextDocumentExpiry.Value < todayUtc)
        {
            return Expired;
        }

        var normalizedWindow = NormalizeAlertDays(alertDays);
        if (nextDocumentExpiry.Value <= todayUtc.AddDays(normalizedWindow))
        {
            return ExpiringSoon;
        }

        return Valid;
    }
}
