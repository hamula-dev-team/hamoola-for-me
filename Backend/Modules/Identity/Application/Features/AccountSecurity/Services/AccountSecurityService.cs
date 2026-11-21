using Hamoola.Identity.Application.Interfaces;
using Hamoola.Identity.Infrastructure;
using Microsoft.AspNetCore.Identity;

namespace Hamoola.Identity.Application.Services;

public sealed class AccountSecurityService(
    UserManager<ApplicationUser> userManager,
    IIdentitySessionStore sessionStore,
    IIdentityUserOperationLocker userOperationLocker,
    TimeProvider timeProvider) : IAccountSecurityService
{
    public async Task<bool> DisableAccountAsync(
        Guid userId,
        string reason,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        await using var userLease = await userOperationLocker.AcquireAsync(userId, cancellationToken);
        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null)
        {
            return false;
        }

        user.IsEnabled = false;

        await using (await sessionStore.AcquireLockAsync(cancellationToken))
        {
            await sessionStore.RevokeAllSessionsAsync(userId, timeProvider.GetUtcNow(), "AccountDisabled", cancellationToken);
        }

        var updateResult = await userManager.UpdateAsync(user);
        return updateResult.Succeeded;
    }

    public async Task<bool> ReactivateAccountAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        await using var userLease = await userOperationLocker.AcquireAsync(userId, cancellationToken);
        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null)
        {
            return false;
        }

        user.IsEnabled = true;
        var updateResult = await userManager.UpdateAsync(user);
        return updateResult.Succeeded;
    }

    public async Task<AccountSecurityDetails?> GetAccountSecurityAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null)
        {
            return null;
        }

        var isLockedOut = await userManager.IsLockedOutAsync(user);
        var lockoutEnd = user.LockoutEnd;
        var now = timeProvider.GetUtcNow();
        var sessions = await sessionStore.FindSessionsForUserAsync(userId, cancellationToken);
        var activeSessionsCount = 0;
        foreach (var session in sessions)
        {
            if (await sessionStore.IsSessionActiveAsync(session.SessionId, userId, now, cancellationToken))
            {
                activeSessionsCount++;
            }
        }

        return new AccountSecurityDetails(
            user.Id,
            user.PhoneNumber,
            user.IsEnabled,
            isLockedOut,
            lockoutEnd,
            activeSessionsCount);
    }

    public async Task<AccountSecuritySummary?> GetMyAccountSecurityAsync(
        Guid currentUserId,
        CancellationToken cancellationToken = default)
    {
        var details = await GetAccountSecurityAsync(currentUserId, cancellationToken);
        if (details is null)
        {
            return null;
        }

        return new AccountSecuritySummary(
            details.UserId,
            details.PhoneNumber,
            details.IsEnabled,
            details.IsLockedOut,
            details.LockoutEnd,
            details.ActiveSessionsCount);
    }
}
