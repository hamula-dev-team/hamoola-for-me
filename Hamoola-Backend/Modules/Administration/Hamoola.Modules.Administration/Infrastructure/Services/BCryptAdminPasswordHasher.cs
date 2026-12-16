using Hamoola.Modules.Administration.Application.Abstractions;

namespace Hamoola.Modules.Administration.Infrastructure.Services;

internal sealed class BCryptAdminPasswordHasher : IAdminPasswordHasher
{
    public bool Verify(string password, string passwordHash)
    {
        if (string.IsNullOrEmpty(password) || string.IsNullOrWhiteSpace(passwordHash))
        {
            return false;
        }

        try
        {
            return BCrypt.Net.BCrypt.Verify(password, passwordHash);
        }
        catch
        {
            return false;
        }
    }

    public string Hash(string password)
        => BCrypt.Net.BCrypt.HashPassword(password, workFactor: 12);
}
