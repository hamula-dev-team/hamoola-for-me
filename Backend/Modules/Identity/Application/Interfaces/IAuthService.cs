
using Hamoola.Identity.Application.DTOs;

namespace Hamoola.Identity.Application.Interfaces;

public interface IAuthService
{
    Task<OtpChallengeDto> StartRegistrationAsync(
        RegisterRequest request);

    Task<RegistrationSessionDto> VerifyRegistrationOtpAsync(
        VerifyOtpRequest request);

    Task<IdentityOperationResult> CompleteRegistrationAsync(
        string registrationToken,
        CompleteRegistrationRequest request);

    Task<AuthResult> LoginAsync(
        LoginRequest request);
}
