namespace Hamoola.Modules.Identity.Application.Abstractions;

public sealed record NormalizedPhoneNumber(string CountryCode, string PhoneNumber);

public interface IPhoneNumberValidator
{
    bool TryNormalize(string? rawCountryCode, string? rawPhoneNumber, out NormalizedPhoneNumber normalized);
}
