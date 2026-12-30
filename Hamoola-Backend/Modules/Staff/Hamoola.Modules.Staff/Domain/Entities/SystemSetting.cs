using System.Globalization;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Staff.Domain.Enums;

namespace Hamoola.Modules.Staff.Domain.Entities;

/// <summary>
/// Represents an operational system configuration setting stored in <c>settings.entries</c>.
/// </summary>
public sealed class SystemSetting
{
    public const string MaskedSecretSentinel = "••••••••";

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
    public uint RowVersion { get; private set; }

    public Result<string> TryUpdateValue(string? rawValue, Guid actorStaffId, DateTimeOffset updatedAt)
    {
        if (!IsEditable)
        {
            return Result.Failure<string>(DomainError.Forbidden(StaffErrors.SystemSettingsUpdateReadOnly));
        }

        if (string.IsNullOrWhiteSpace(rawValue))
        {
            return Result.Failure<string>(DomainError.Validation(StaffErrors.SystemSettingsUpdateInvalidValue));
        }

        var normalized = rawValue.Trim();
        switch (ValueType)
        {
            case SettingValueType.Integer:
                if (!long.TryParse(normalized, NumberStyles.Integer, CultureInfo.InvariantCulture, out var intVal))
                {
                    return Result.Failure<string>(DomainError.Validation(StaffErrors.SystemSettingsUpdateInvalidValue));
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
                    return Result.Failure<string>(DomainError.Validation(StaffErrors.SystemSettingsUpdateInvalidValue));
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
                    return Result.Failure<string>(DomainError.Validation(StaffErrors.SystemSettingsUpdateInvalidValue));
                }

                normalized = boolVal ? "true" : "false";
                break;

            case SettingValueType.String:
                if (StringKeyValidators.TryGetValue(Key, out var validator))
                {
                    var keyValidation = validator(normalized);
                    if (keyValidation.IsFailure)
                    {
                        return keyValidation;
                    }

                    normalized = keyValidation.Value;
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

    internal void ApplyProtectedValue(string protectedValueText)
    {
        ValueText = protectedValueText;
    }

    private bool IsWithinNumericBounds(decimal value)
        => (!MinNumericValue.HasValue || value >= MinNumericValue.Value)
           && (!MaxNumericValue.HasValue || value <= MaxNumericValue.Value);

    private DomainError BuildOutOfBoundsError()
        => DomainError.Validation(
            StaffErrors.SystemSettingsUpdateOutOfBounds,
            MinNumericValue?.ToString("0.####", CultureInfo.InvariantCulture) ?? "-",
            MaxNumericValue?.ToString("0.####", CultureInfo.InvariantCulture) ?? "-");

    private static readonly Dictionary<string, Func<string, Result<string>>> StringKeyValidators =
        new(StringComparer.Ordinal)
        {
            ["identity.otp.delivery_provider"] = ValidateDeliveryProvider,
            ["identity.otp.sms_brand_ar"] = ValidateSmsBrand,
            ["identity.otp.sms_brand_en"] = ValidateSmsBrand,
            ["identity.otp.sms_template_ar"] = ValidateSmsTemplate,
            ["identity.otp.sms_template_en"] = ValidateSmsTemplate,
            ["identity.sms_gateway.base_url"] = ValidateGatewayBaseUrl,
            ["verification.queue.available_color"] = ValidateHexColor,
            ["verification.queue.in_review_color"] = ValidateHexColor,
            ["verification.queue.rejected_color"] = ValidateHexColor
        };

    private static Result<string> ValidateDeliveryProvider(string raw)
    {
        var normalized = raw.ToUpperInvariant();
        return normalized is "DEV_PREVIEW" or "ANDROID_SMS_GATEWAY"
            ? Result.Success(normalized)
            : Result.Failure<string>(DomainError.Validation(StaffErrors.SystemSettingsUpdateInvalidValue));
    }

    private static Result<string> ValidateSmsBrand(string raw) =>
        raw.Length <= 100
            ? Result.Success(raw)
            : Result.Failure<string>(DomainError.Validation(StaffErrors.SystemSettingsUpdateInvalidValue));

    private static Result<string> ValidateSmsTemplate(string raw) =>
        raw.Length <= 500 && raw.Contains("{code}", StringComparison.Ordinal)
            ? Result.Success(raw)
            : Result.Failure<string>(DomainError.Validation(StaffErrors.SystemSettingsUpdateInvalidValue));

    private static Result<string> ValidateGatewayBaseUrl(string raw) =>
        Uri.TryCreate(raw, UriKind.Absolute, out var uri) && uri.Scheme is "http" or "https"
            ? Result.Success(raw.TrimEnd('/'))
            : Result.Failure<string>(DomainError.Validation(StaffErrors.SystemSettingsUpdateInvalidValue));

    private static Result<string> ValidateHexColor(string raw) =>
        raw.Length == 7 && raw[0] == '#' && raw.AsSpan(1).ToArray().All(Uri.IsHexDigit)
            ? Result.Success(raw.ToUpperInvariant())
            : Result.Failure<string>(DomainError.Validation(StaffErrors.SystemSettingsUpdateInvalidValue));
}
