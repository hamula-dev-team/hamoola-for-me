
namespace Hamoola.Identity.Application.DTOs;

public record RegistrationStatusDto(
    bool IsCompleted,
    string Status,
    DateTime? ExpiresAt
);
