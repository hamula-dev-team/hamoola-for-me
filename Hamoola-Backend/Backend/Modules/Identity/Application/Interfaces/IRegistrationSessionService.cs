
using Hamoola.Identity.Application.DTOs;
using Hamoola.Identity.Domain.Enums;

namespace Hamoola.Identity.Application.Interfaces;

public interface IRegistrationSessionService
{
    Task<RegistrationSessionDto> CreateSessionAsync(
        string phoneNumber,
        AccountType accountType);

    Task<RegistrationSessionData?> GetSessionAsync(
        string registrationToken);

    Task InvalidateSessionAsync(
        string registrationToken);
}
