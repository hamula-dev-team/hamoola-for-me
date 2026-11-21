
namespace Hamoola.Identity.Application.DTOs;

public record RegistrationSessionDto(
    string RegistrationToken,
    DateTime ExpiresAt
);
