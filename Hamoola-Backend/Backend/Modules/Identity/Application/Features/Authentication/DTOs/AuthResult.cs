
namespace Hamoola.Identity.Application.DTOs;

public record AuthResult(
    bool Succeeded,
    string? AccessToken,
    string? RefreshToken,
    DateTime? AccessTokenExpiresAt,
    IReadOnlyList<string> Errors
);
