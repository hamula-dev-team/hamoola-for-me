
namespace Hamoola.Identity.Application.DTOs;

public record IdentityOperationResult(
    bool Succeeded,
    IReadOnlyList<string> Errors
);
