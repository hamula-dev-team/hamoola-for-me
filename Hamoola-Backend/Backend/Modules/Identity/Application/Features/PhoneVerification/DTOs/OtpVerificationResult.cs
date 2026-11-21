
namespace Hamoola.Identity.Application.DTOs;

public enum OtpVerificationStatus
{
    Verified = 1,
    InvalidCode = 2,
    Expired = 3,
    AlreadyUsed = 4,
    MaxAttemptsExceeded = 5
}

public record OtpVerificationResult(
    bool Succeeded,
    OtpVerificationStatus Status
);
