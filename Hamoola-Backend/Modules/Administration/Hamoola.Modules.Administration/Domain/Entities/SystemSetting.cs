using System.Globalization;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Domain.Enums;

namespace Hamoola.Modules.Administration.Domain.Entities;

/// <summary>
/// Represents an operational system configuration setting stored in <c>administration.system_settings</c>.
/// </summary>
public sealed class SystemSetting
{
    private SystemSetting() { }

    public string Key { get; private set; } = string.Empty;
    public string Category { get; private set; } = string.Empty;
    public SettingValueType ValueType { get; private set; }
    public string ValueText { get; private set; } = string.Empty;
    public string DefaultValueText { get; private set; } = string.Empty;
    public decimal? MinNumericValue { get; private set; }
    public decimal? MaxNumericValue { get; private set; }
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public string? DescriptionAr { get; private set; }
    public string? DescriptionEn { get; private set; }
    public string? UnitAr { get; private set; }
    public string? UnitEn { get; private set; }
    public bool IsEditable { get; private set; }
    public bool IsSensitive { get; private set; }
    public int Version { get; private set; }
    public Guid? UpdatedByStaffId { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }

    public Result<string> TryUpdateValue(string? rawValue, Guid actorStaffId, DateTimeOffset updatedAt)
    {
        if (!IsEditable)
        {
            return Result.Failure<string>(Error.Forbidden(AdministrationErrors.SystemSettingsUpdateReadOnly));
        }

        if (string.IsNullOrWhiteSpace(rawValue))
        {
            return Result.Failure<string>(Error.Validation(AdministrationErrors.SystemSettingsUpdateInvalidValue));
        }

        var normalized = rawValue.Trim();
        switch (ValueType)
        {
            case SettingValueType.Integer:
                if (!long.TryParse(normalized, NumberStyles.Integer, CultureInfo.InvariantCulture, out var intVal))
                {
                    return Result.Failure<string>(Error.Validation(AdministrationErrors.SystemSettingsUpdateInvalidValue));
                }

                if (!IsWithinNumericBounds(intVal))
                {
                    return Result.Failure<string>(BuildOutOfBoundsError());
                }

                normalized = intVal.ToString(CultureInfo.InvariantCulture);
                break;

            case SettingValueType.Decimal:
                if (!decimal.TryParse(normalized, NumberStyles.Number, CultureInfo.InvariantCulture, out var decVal))
                {
                    return Result.Failure<string>(Error.Validation(AdministrationErrors.SystemSettingsUpdateInvalidValue));
                }

                if (!IsWithinNumericBounds(decVal))
                {
                    return Result.Failure<string>(BuildOutOfBoundsError());
                }

                normalized = decVal.ToString(CultureInfo.InvariantCulture);
                break;

            case SettingValueType.Boolean:
                if (!bool.TryParse(normalized, out var boolVal))
                {
                    return Result.Failure<string>(Error.Validation(AdministrationErrors.SystemSettingsUpdateInvalidValue));
                }

                normalized = boolVal ? "true" : "false";
                break;

            case SettingValueType.String:
                if (Key == "identity.otp.delivery_provider")
                {
                    normalized = normalized.ToUpperInvariant();
                    if (normalized is not ("DEV_PREVIEW" or "ANDROID_SMS_GATEWAY"))
                    {
                        return Result.Failure<string>(Error.Validation(AdministrationErrors.SystemSettingsUpdateInvalidValue));
                    }
                }
                else if (Key is "identity.otp.sms_template_ar" or "identity.otp.sms_template_en")
                {
                    if (!normalized.Contains("{code}", StringComparison.Ordinal))
                    {
                        return Result.Failure<string>(Error.Validation(AdministrationErrors.SystemSettingsUpdateInvalidValue));
                    }
                }
                else if (Key == "identity.sms_gateway.base_url")
                {
                    if (!Uri.TryCreate(normalized, UriKind.Absolute, out var uri) ||
                        uri.Scheme is not ("http" or "https"))
                    {
                        return Result.Failure<string>(Error.Validation(AdministrationErrors.SystemSettingsUpdateInvalidValue));
                    }

                    normalized = normalized.TrimEnd('/');
                }
                break;
        }

        var oldValue = ValueText;
        ValueText = normalized;
        Version += 1;
        UpdatedByStaffId = actorStaffId;
        UpdatedAt = updatedAt;

        return Result.Success(oldValue);
    }

    private bool IsWithinNumericBounds(decimal value)
        => (!MinNumericValue.HasValue || value >= MinNumericValue.Value)
           && (!MaxNumericValue.HasValue || value <= MaxNumericValue.Value);

    private Error BuildOutOfBoundsError()
        => Error.Validation(
            AdministrationErrors.SystemSettingsUpdateOutOfBounds,
            new Dictionary<string, object?>
            {
                ["min"] = MinNumericValue?.ToString("0.####", CultureInfo.InvariantCulture) ?? "-",
                ["max"] = MaxNumericValue?.ToString("0.####", CultureInfo.InvariantCulture) ?? "-"
            });
}
