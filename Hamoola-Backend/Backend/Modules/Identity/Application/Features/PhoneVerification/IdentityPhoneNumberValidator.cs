using Hamoola.Identity.Infrastructure;
using PhoneNumbers;

namespace Hamoola.Identity.Application;

public interface IIdentityPhoneNumberValidator
{
    string? NormalizePhoneNumber(string phoneNumber);
    PhoneNumberValidationResult ValidatePhoneNumber(string phoneNumber);
    ValueTask<bool> IsPhoneNumberAvailableAsync(string phoneNumber, CancellationToken cancellationToken);
}

public sealed record PhoneNumberValidationResult(bool IsValid, string? PhoneNumberE164)
{
    public static PhoneNumberValidationResult Invalid { get; } = new(false, null);
}

public interface IIdentityPhoneStore
{
    ValueTask<bool> IsAvailableAsync(string phoneNumberE164, CancellationToken cancellationToken);
}

public sealed class IdentityPhoneNumberValidator(IIdentityPhoneStore phoneStore) : IIdentityPhoneNumberValidator
{
    private const string RegistrationRegion = "YE";
    private static readonly PhoneNumberUtil PhoneNumbers = PhoneNumberUtil.GetInstance();

    public string? NormalizePhoneNumber(string phoneNumber) => ValidatePhoneNumber(phoneNumber).PhoneNumberE164;

    public PhoneNumberValidationResult ValidatePhoneNumber(string phoneNumber)
    {
        if (string.IsNullOrWhiteSpace(phoneNumber) || phoneNumber.Length > 40)
        {
            return PhoneNumberValidationResult.Invalid;
        }

        if (phoneNumber.Any(character =>
                !char.IsDigit(character) && character is not ('+' or ' ' or '-' or '(' or ')' or '.')))
        {
            return PhoneNumberValidationResult.Invalid;
        }

        try
        {
            var parsed = PhoneNumbers.Parse(phoneNumber.Trim(), RegistrationRegion);
            if (!PhoneNumbers.IsValidNumber(parsed) ||
                !string.Equals(PhoneNumbers.GetRegionCodeForNumber(parsed), RegistrationRegion, StringComparison.Ordinal))
            {
                return PhoneNumberValidationResult.Invalid;
            }

            var normalized = PhoneNumbers.Format(parsed, PhoneNumberFormat.E164);
            return normalized.IsValidPhoneE164()
                ? new PhoneNumberValidationResult(true, normalized)
                : PhoneNumberValidationResult.Invalid;
        }
        catch (NumberParseException)
        {
            return PhoneNumberValidationResult.Invalid;
        }
    }

    public async ValueTask<bool> IsPhoneNumberAvailableAsync(
        string phoneNumber,
        CancellationToken cancellationToken)
    {
        var normalized = NormalizePhoneNumber(phoneNumber);
        return normalized is not null && await phoneStore.IsAvailableAsync(normalized, cancellationToken);
    }
}

internal static class PhoneNumberValidationExtensions
{
    public static bool IsValidPhoneE164(this string value) =>
        value.Length is >= 4 and <= 16 && value[0] == '+' && value.AsSpan(1).ToString().All(char.IsAsciiDigit);
}
