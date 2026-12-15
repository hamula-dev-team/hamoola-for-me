namespace Hamoola.Modules.Administration.Domain.Enums;

public enum SettingValueType
{
    Integer = 1,
    Decimal = 2,
    Boolean = 3,
    String = 4
}

public static class SettingValueTypeCodec
{
    public static string ToDatabaseValue(SettingValueType type) => type switch
    {
        SettingValueType.Integer => "INTEGER",
        SettingValueType.Decimal => "DECIMAL",
        SettingValueType.Boolean => "BOOLEAN",
        SettingValueType.String => "STRING",
        _ => throw new ArgumentOutOfRangeException(nameof(type), type, "Unsupported setting value type.")
    };

    public static bool TryParse(string? raw, out SettingValueType type)
    {
        switch (raw?.Trim().ToUpperInvariant())
        {
            case "INTEGER":
                type = SettingValueType.Integer;
                return true;
            case "DECIMAL":
                type = SettingValueType.Decimal;
                return true;
            case "BOOLEAN":
                type = SettingValueType.Boolean;
                return true;
            case "STRING":
                type = SettingValueType.String;
                return true;
            default:
                type = default;
                return false;
        }
    }

    public static SettingValueType ParseFromDatabase(string raw)
        => TryParse(raw, out var value)
            ? value
            : throw new InvalidOperationException($"Unknown SettingValueType '{raw}' in database.");
}
