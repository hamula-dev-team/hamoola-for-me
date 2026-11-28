namespace Hamoola.UserManagement.Domain.Guards;

/// <summary>
/// Provides canonical official Yemen time (Asia/Aden - UTC+3) for license validity,
/// day transitions, and expiry calculations.
/// </summary>
public static class YemenCalendarTimeProvider
{
    public static readonly TimeZoneInfo YemenTimeZone = TimeZoneInfo.CreateCustomTimeZone(
        "Yemen Standard Time",
        TimeSpan.FromHours(3),
        "Yemen Standard Time",
        "Yemen Standard Time");

    public static DateTimeOffset UtcNow => DateTimeOffset.UtcNow;

    public static DateOnly TodayInYemen
    {
        get
        {
            var yemenTime = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, YemenTimeZone);
            return DateOnly.FromDateTime(yemenTime);
        }
    }

    public static DateOnly ToYemenDate(DateTimeOffset utcDateTime)
    {
        var yemenTime = TimeZoneInfo.ConvertTime(utcDateTime, YemenTimeZone);
        return DateOnly.FromDateTime(yemenTime.DateTime);
    }
}

