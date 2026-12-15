using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Application.Features.Auth;

/// <summary>
/// Shared helper enforcing OTP cooldown and hourly SIM-protection rate limits across registration and resend flows.
/// </summary>
public sealed class OtpChallengeDispatcher(
    IRegistrationRepository repository,
    IOtpPolicyProvider policyProvider,
    IOtpCodeGenerator codeGenerator,
    IOtpDeliverySender deliverySender,
    TimeProvider timeProvider)
{
    public sealed record IssuedOtpChallenge(
        OtpVerification Challenge,
        OtpPolicy Policy,
        string? DevPreviewCode);

    public async Task<Result<IssuedOtpChallenge>> IssueAndSendAsync(
        Guid userId,
        string portalCode,
        string countryCode,
        string phoneNumber,
        OtpPurpose purpose,
        string language,
        Func<OtpVerification, CancellationToken, Task> persistChallengeAsync,
        CancellationToken cancellationToken)
    {
        var policy = await policyProvider.GetPolicyAsync(cancellationToken);
        var now = timeProvider.GetUtcNow();

        var latestOtp = await repository.GetLatestOpenOtpAsync(countryCode, phoneNumber, portalCode, purpose, cancellationToken);
        if (latestOtp is not null)
        {
            var retryAfter = latestOtp.CreatedAt.AddSeconds(policy.ResendCooldownSeconds) - now;
            if (retryAfter > TimeSpan.Zero)
            {
                var remainingSeconds = (int)Math.Ceiling(retryAfter.TotalSeconds);
                return Result.Failure<IssuedOtpChallenge>(
                    Error.TooManyRequests(
                        IdentityErrors.OtpResendCooldownActive,
                        new Dictionary<string, object?> { ["seconds"] = remainingSeconds }));
            }
        }

        var hourlyCount = await repository.CountRecentOtpRequestsAsync(
            countryCode,
            phoneNumber,
            now.AddHours(-1),
            cancellationToken);

        if (hourlyCount >= policy.MaxRequestsPerHour)
        {
            return Result.Failure<IssuedOtpChallenge>(
                Error.TooManyRequests(
                    IdentityErrors.OtpResendRateLimitExceeded,
                    new Dictionary<string, object?> { ["limit"] = policy.MaxRequestsPerHour }));
        }

        var otpId = Guid.CreateVersion7();
        var plainCode = codeGenerator.GenerateNumericCode(policy.CodeLength);
        var codeHash = codeGenerator.ComputeHash(otpId, plainCode);
        var challenge = OtpVerification.Create(
            otpId,
            userId,
            portalCode,
            countryCode,
            phoneNumber,
            purpose,
            codeHash,
            now.AddSeconds(policy.ExpirySeconds),
            now);

        await persistChallengeAsync(challenge, cancellationToken);

        var normalizedLang = User.NormalizeLanguage(language);
        var brand = normalizedLang == "en" ? policy.SmsBrandEn : policy.SmsBrandAr;
        var template = normalizedLang == "en" ? policy.SmsTemplateEn : policy.SmsTemplateAr;

        var sendResult = await deliverySender.SendAsync(
            new OtpDeliveryMessage(
                countryCode,
                phoneNumber,
                plainCode,
                policy.ExpirySeconds,
                normalizedLang,
                policy.DeliveryProvider,
                policy.DevPreviewEnabled,
                brand,
                template,
                policy.GatewayBaseUrl,
                policy.GatewayTimeoutSeconds),
            cancellationToken);

        if (sendResult.IsFailure)
        {
            await repository.DeleteOtpChallengeAsync(challenge.Id, cancellationToken);
            return Result.Failure<IssuedOtpChallenge>(sendResult.Error);
        }

        return Result.Success(new IssuedOtpChallenge(challenge, policy, sendResult.Value.DevPreviewCode));
    }
}
