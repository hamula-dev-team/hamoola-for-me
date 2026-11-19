
namespace Hamoola.Identity.Application.DTOs;

public record OtpChallengeDto(
    bool Succeeded,
    string MaskedPhoneNumber,
    DateTime ExpiresAt,
    DateTime ResendAvailableAt
);
