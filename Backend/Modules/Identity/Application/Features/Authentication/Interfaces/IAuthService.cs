using Hamoola.Identity.Application.DTOs;

namespace Hamoola.Identity.Application.Interfaces;

public interface IAuthService
{
    Task<AuthenticationResult> LoginAsync(LoginRequest request, CancellationToken cancellationToken);
    Task<AuthenticationResult> AdminLoginAsync(LoginRequest request, CancellationToken cancellationToken);
    Task<AuthenticationResult> RefreshAsync(string refreshToken, CancellationToken cancellationToken);
    Task<bool> RevokeSessionAsync(Guid userId, Guid sessionId, string reason, CancellationToken cancellationToken);
    Task<int> RevokeAllSessionsAsync(Guid userId, string reason, CancellationToken cancellationToken);
    Task<IdentitySessionView?> GetCurrentSessionAsync(Guid userId, Guid sessionId, CancellationToken cancellationToken);
    Task<IdentityCurrentUserView?> GetCurrentUserAsync(Guid userId, CancellationToken cancellationToken);
}
