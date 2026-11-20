namespace Hamoola.Identity.Application;

public static class IdentityOtpPolicy
{
    public static readonly TimeSpan OtpLifetime = TimeSpan.FromMinutes(5);
    public const int MaximumFailedAttempts = 5;
    public static readonly TimeSpan ResendCooldown = TimeSpan.FromSeconds(60);
    public const int MaximumAdditionalResendsPerHour = 5;
    public static readonly TimeSpan ResendWindow = TimeSpan.FromHours(1);
    public static readonly TimeSpan VerificationProofLifetime = TimeSpan.FromMinutes(10);
    public static readonly TimeSpan ExpiredChallengeRetention = TimeSpan.FromHours(24);
}
