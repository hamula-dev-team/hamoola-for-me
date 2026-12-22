using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;

namespace Hamoola.Modules.Identity.Application.Features.Auth;

/// <summary>Public read-only snapshot of active OTP and password rules managed in system settings.</summary>
public sealed record PublicAuthPolicyDto(
    int OtpLength,
    int OtpExpiresInSeconds,
    int OtpResendCooldownSeconds,
    int PasswordMinLength,
    int MaxFailedLoginAttempts);

/// <summary>Returns dynamic OTP and password configuration driven by admin system settings.</summary>
public sealed class GetPublicAuthPolicyHandler(
    IOtpPolicyProvider otpPolicyProvider,
    IAuthPolicyProvider authPolicyProvider)
{
    public async Task<Result<PublicAuthPolicyDto>> HandleAsync(CancellationToken cancellationToken)
    {
        var otp = await otpPolicyProvider.GetPolicyAsync(cancellationToken);
        var auth = await authPolicyProvider.GetPolicyAsync(cancellationToken);

        return Result.Success(new PublicAuthPolicyDto(
            otp.CodeLength,
            otp.ExpirySeconds,
            otp.ResendCooldownSeconds,
            auth.PasswordMinLength,
            auth.MaxFailedLoginAttempts));
    }
}
