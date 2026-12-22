namespace Hamoola.Modules.Administration.Application.Features.Geography.Shared;

internal static class IanaTimeZoneId
{
    public static bool IsValid(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return true;
        }

        var id = value.Trim();
        try
        {
            _ = TimeZoneInfo.FindSystemTimeZoneById(id);
            return id == "UTC" || TimeZoneInfo.TryConvertIanaIdToWindowsId(id, out _);
        }
        catch (TimeZoneNotFoundException)
        {
            return false;
        }
        catch (InvalidTimeZoneException)
        {
            return false;
        }
    }
}
