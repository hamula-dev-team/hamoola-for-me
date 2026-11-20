using Microsoft.AspNetCore.Identity;
using Hamoola.Identity.Infrastructure;

namespace Hamoola.Identity.Application;

public sealed class IdentityPasswordValidator : IPasswordValidator<ApplicationUser>
{
    private const int MinimumLength = 6;
    private const int MaximumLength = 64;

    private static readonly HashSet<string> CommonPasswords = new(StringComparer.OrdinalIgnoreCase)
    {
        "123456",
        "1234567",
        "12345678",
        "123456789",
        "1234567890",
        "123123",
        "654321",
        "0987654321",
        "000000",
        "111111",
        "222222",
        "123456a",
        "password",
        "password1",
        "password12",
        "password123",
        "passw0rd",
        "p@ssw0rd",
        "letmein",
        "letmein1",
        "letmein123",
        "welcome",
        "welcome1",
        "welcome123",
        "iloveyou",
        "monkey",
        "dragon",
        "sunshine",
        "princess",
        "football",
        "baseball",
        "master",
        "login",
        "admin",
        "admin123",
        "root123",
        "test123",
        "qwertyuiop",
        "qwerty",
        "qwerty123",
        "1q2w3e4r",
        "1q2w3e",
        "zaq12wsx",
        "asdfgh",
        "asdfghjkl",
        "zxcvbn",
        "abc123",
        "abcdef",
        "football1",
        "trustno1"
    };

    public Task<IdentityResult> ValidateAsync(
        UserManager<ApplicationUser> manager,
        ApplicationUser user,
        string? password)
    {
        var error = Validate(password);
        return Task.FromResult(error is null
            ? IdentityResult.Success
            : IdentityResult.Failed(new IdentityError { Code = error, Description = error }));
    }

    private static string? Validate(string? password)
    {
        if (string.IsNullOrEmpty(password) || password.Length < MinimumLength)
        {
            return "PasswordTooShort";
        }

        if (password.Length > MaximumLength)
        {
            return "PasswordTooLong";
        }

        if (password.Any(character => character < '!' || character > '~'))
        {
            return "PasswordCharactersNotAllowed";
        }

        if (IsVeryWeak(password))
        {
            return "PasswordTooCommon";
        }

        return null;
    }

    private static bool IsVeryWeak(string password)
    {
        var normalized = new string(password
            .Where(char.IsAsciiLetterOrDigit)
            .Select(char.ToLowerInvariant)
            .ToArray());
        if (CommonPasswords.Contains(normalized))
        {
            return true;
        }

        if (normalized.Length >= MinimumLength && normalized.All(character => character == normalized[0]))
        {
            return true;
        }

        const string digitsAscending = "01234567890123456789";
        const string digitsDescending = "98765432109876543210";
        const string lettersAscending = "abcdefghijklmnopqrstuvwxyzabcdefghijklmnopqrstuvwxyz";
        const string lettersDescending = "zyxwvutsrqponmlkjihgfedcbazyxwvutsrqponmlkjihgfedcba";
        return ContainsSequence(digitsAscending, normalized)
            || ContainsSequence(digitsDescending, normalized)
            || ContainsSequence(lettersAscending, normalized)
            || ContainsSequence(lettersDescending, normalized);
    }

    private static bool ContainsSequence(string sequence, string password)
    {
        for (var index = 0; index <= sequence.Length - MinimumLength; index++)
        {
            if (password.Contains(sequence.AsSpan(index, MinimumLength), StringComparison.Ordinal))
            {
                return true;
            }
        }

        return false;
    }
}
