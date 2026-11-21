
using Hamoola.Identity.Application.DTOs;

namespace Hamoola.Identity.Application.Interfaces;

public interface IIdentityService
{
    Task<bool> IsPhoneNumberRegisteredAsync(
        string phoneNumber);

    Task<IdentityOperationResult> CreateUserAsync(
        string phoneNumber,
        string password);

    Task<bool> ValidateCredentialsAsync(
        string phoneNumber,
        string password);
}
