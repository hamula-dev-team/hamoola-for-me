
using Hamoola.Identity.Application.DTOs;
using Hamoola.Identity.Application.Interfaces;

namespace Hamoola.Identity.Application.Services;

public class AuthService : IAuthService
{
    private readonly IIdentityService _identityService;

    public AuthService(IIdentityService identityService)
    {
        _identityService = identityService;
    }

    public async Task<IdentityOperationResult> RegisterAsync(
        AccountType accountType,
        string fullName,
        string phoneNumber,
        string password,
        string confirmPassword)
    {
        if (password != confirmPassword)
        {
            return new IdentityOperationResult(
                false,
                new[] { "Auth_PasswordsDoNotMatch" });
        }

        // UserManagement profile creation will be integrated here.
        return await _identityService.CreateUserAsync(
            phoneNumber,
            password);
    }

    public async Task<AuthResult> LoginAsync(
        string phoneNumber,
        string password)
    {
        var isValid = await _identityService.ValidateCredentialsAsync(
            phoneNumber,
            password);

        if (!isValid)
        {
            return new AuthResult(
                false,
                null,
                new[] { "Auth_InvalidCredentials" });
        }

        // JWT generation will be implemented later.
        return new AuthResult(
            true,
            null,
            Array.Empty<string>());
    }
}
