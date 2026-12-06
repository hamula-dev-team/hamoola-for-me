using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application.Interfaces;

/// <summary>
/// Reads persisted verification status directly from PostgreSQL for authenticated user profiles.
/// </summary>
public interface IProfileVerificationStatusReader
{
    Task<ProfileVerificationStatusView> GetStatusByUserProfileIdAsync(
        Guid userProfileId,
        CancellationToken cancellationToken = default);

    Task<ProfileVerificationStatusView?> GetByVerificationIdAsync(
        Guid userId,
        Guid verificationId,
        CancellationToken cancellationToken = default);
}

