
using Hamoola.Identity.Application.DTOs;
using Hamoola.Identity.Application.Interfaces;
using Microsoft.AspNetCore.Identity;

namespace Hamoola.Identity.Infrastructure.Services;

public class IdentityService : IIdentityService
{
    private readonly UserManager<ApplicationUser> _userManager;

    public IdentityService(UserManager<ApplicationUser> userManager)
    {
        _userManager = userManager;
    }

    public async Task<bool> IsPhoneNumberRegisteredAsync(string phoneNumber)
    {
        return await _userManager.FindByNameAsync(phoneNumber) is not null;
    }

    public async Task<IdentityOperationResult> CreateUserAsync(
        string phoneNumber,
        string password)
    {
        var user = new ApplicationUser
        {
            UserName = phoneNumber,
            PhoneNumber = phoneNumber,
            LockoutEnabled = true
        };

        var result = await _userManager.CreateAsync(user, password);

        return new IdentityOperationResult(
            result.Succeeded,
            result.Errors
                .Select(error => error.Code)
                .ToList());
    }

    public async Task<bool> ValidateCredentialsAsync(
        string phoneNumber,
        string password)
    {
        var user = await _userManager.FindByNameAsync(phoneNumber);

        if (user is null)
            return false;

        return await _userManager.CheckPasswordAsync(user, password);
    }
}
