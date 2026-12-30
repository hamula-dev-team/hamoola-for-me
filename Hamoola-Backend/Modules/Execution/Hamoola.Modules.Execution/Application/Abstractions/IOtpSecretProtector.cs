namespace Hamoola.Modules.Execution.Application.Abstractions;

/// <summary>
/// Application-layer cryptographic protector encrypting delivery OTP for exclusive owner display
/// without ever storing plaintext OTP in PostgreSQL or logs.
/// </summary>
internal interface IOtpSecretProtector
{
    string ProtectOtp(string plainOtp);
    string? TryUnprotectOtp(string? protectedPayload);
}
