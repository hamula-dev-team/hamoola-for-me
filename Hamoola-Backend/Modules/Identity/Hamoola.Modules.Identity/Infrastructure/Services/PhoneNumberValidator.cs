using System.Text.RegularExpressions;
using Hamoola.Modules.Identity.Application.Abstractions;
using PhoneNumbers;

namespace Hamoola.Modules.Identity.Infrastructure.Services;

/// <summary>
/// Normalizes and validates mobile numbers using libphonenumber-csharp and Hamoola PostgreSQL format rules.
/// </summary>
internal sealed partial class PhoneNumberValidator : IPhoneNumberValidator
{
    private static readonly PhoneNumberUtil PhoneUtil = PhoneNumberUtil.GetInstance();

    public bool TryNormalize(string? rawCountryCode, string? rawPhoneNumber, out NormalizedPhoneNumber normalized)
    {
        normalized = default!;
        if (string.IsNullOrWhiteSpace(rawCountryCode) || string.IsNullOrWhiteSpace(rawPhoneNumber))
        {
            return false;
        }

        var countryCode = rawCountryCode.Trim();
        if (!countryCode.StartsWith('+'))
        {
            countryCode = "+" + countryCode;
        }

        if (!CountryCodeRegex().IsMatch(countryCode))
        {
            return false;
        }

        var digitsOnly = NonDigitRegex().Replace(rawPhoneNumber.Trim(), string.Empty);
        if (digitsOnly.StartsWith('0'))
        {
            digitsOnly = digitsOnly.TrimStart('0');
        }

        if (!MatchesHamoolaCountryRule(countryCode, digitsOnly))
        {
            return false;
        }

        try
        {
            var parsed = PhoneUtil.Parse(countryCode + digitsOnly, null);
            if (!PhoneUtil.IsPossibleNumber(parsed))
            {
                return false;
            }
        }
        catch (NumberParseException)
        {
            return false;
        }

        normalized = new NormalizedPhoneNumber(countryCode, digitsOnly);
        return true;
    }

    private static readonly Dictionary<string, Regex> CountryPhoneRules = new(StringComparer.Ordinal)
    {
        ["+967"] = YemenPhoneRegex(),
        ["+968"] = EightDigitsRegex(),
        ["+966"] = NineDigitsRegex(),
        ["+971"] = NineDigitsRegex()
    };

    private static bool MatchesHamoolaCountryRule(string countryCode, string phoneNumber) =>
        (CountryPhoneRules.TryGetValue(countryCode, out var rule) ? rule : GenericPhoneRegex())
        .IsMatch(phoneNumber);

    [GeneratedRegex(@"^\+[0-9]{1,4}$")]
    private static partial Regex CountryCodeRegex();

    [GeneratedRegex(@"[^0-9]")]
    private static partial Regex NonDigitRegex();

    [GeneratedRegex(@"^(70|71|73|77|78)[0-9]{7}$")]
    private static partial Regex YemenPhoneRegex();

    [GeneratedRegex(@"^[0-9]{8}$")]
    private static partial Regex EightDigitsRegex();

    [GeneratedRegex(@"^[0-9]{9}$")]
    private static partial Regex NineDigitsRegex();

    [GeneratedRegex(@"^[0-9]{8,12}$")]
    private static partial Regex GenericPhoneRegex();
}
