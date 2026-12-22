using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Application.Features.Auth;

/// <summary>
/// Evaluates Layer 1 (<see cref="User.GlobalStatus"/>) and Layer 2 (<see cref="UserPortalAccount.AccountStatus"/>)
/// access gates uniformly across all external Identity endpoints.
/// </summary>
internal static class UserAccessGuard
{
    public static DomainError? EvaluateLogin(User user, UserPortalAccount account, DateTimeOffset now)
    {
        var globalError = user.GlobalStatus switch
        {
            UserGlobalStatus.Locked => DomainError.Forbidden(IdentityErrors.AuthLoginAccountLocked),
            UserGlobalStatus.Banned => DomainError.Forbidden(IdentityErrors.AuthLoginAccountBanned),
            UserGlobalStatus.PendingDeletion => DomainError.Forbidden(IdentityErrors.AuthLoginAccountPendingDeletion),
            UserGlobalStatus.Deleted => DomainError.Forbidden(IdentityErrors.AuthLoginAccountDeleted),
            _ => null
        };
        if (globalError is not null)
        {
            return globalError;
        }

        if (user.IsTemporarilyLocked(now))
        {
            var remainingMinutes = Math.Max(1, (int)Math.Ceiling((user.LockedUntil!.Value - now).TotalMinutes));
            return DomainError.TooManyRequests(IdentityErrors.AuthLoginAccountLocked, remainingMinutes);
        }

        return account.AccountStatus switch
        {
            PortalAccountStatus.Suspended => DomainError.Forbidden(IdentityErrors.AuthLoginAccountSuspended),
            PortalAccountStatus.Revoked => DomainError.Forbidden(IdentityErrors.AuthLoginAccountRevoked),
            _ => null
        };
    }

    public static DomainError? EvaluateMe(User user, UserPortalAccount account)
    {
        var globalError = user.GlobalStatus switch
        {
            UserGlobalStatus.Locked => DomainError.Forbidden(IdentityErrors.AuthMeAccountLocked),
            UserGlobalStatus.Banned => DomainError.Forbidden(IdentityErrors.AuthMeAccountBanned),
            UserGlobalStatus.Deleted => DomainError.Forbidden(IdentityErrors.AuthMeAccountDeleted),
            _ => null
        };
        if (globalError is not null)
        {
            return globalError;
        }

        return account.AccountStatus switch
        {
            PortalAccountStatus.Suspended => DomainError.Forbidden(IdentityErrors.AuthMeAccountSuspended),
            PortalAccountStatus.Revoked => DomainError.Forbidden(IdentityErrors.AuthMeAccountRevoked),
            _ => null
        };
    }

    public static DomainError EvaluateRefreshFailure(User? user, UserPortalAccount? account, DateTimeOffset now)
    {
        if (user is null || account is null)
        {
            return DomainError.Unauthorized(IdentityErrors.AuthRefreshAccountInactive);
        }

        var globalError = user.GlobalStatus switch
        {
            UserGlobalStatus.Locked => DomainError.Unauthorized(IdentityErrors.AuthRefreshAccountLocked),
            UserGlobalStatus.Banned => DomainError.Unauthorized(IdentityErrors.AuthRefreshAccountBanned),
            UserGlobalStatus.PendingDeletion => DomainError.Unauthorized(IdentityErrors.AuthRefreshAccountPendingDeletion),
            UserGlobalStatus.Deleted => DomainError.Unauthorized(IdentityErrors.AuthRefreshAccountDeleted),
            _ => null
        };
        if (globalError is not null)
        {
            return globalError;
        }

        if (user.IsTemporarilyLocked(now))
        {
            return DomainError.Unauthorized(IdentityErrors.AuthRefreshAccountLocked);
        }

        return account.AccountStatus switch
        {
            PortalAccountStatus.Suspended => DomainError.Unauthorized(IdentityErrors.AuthRefreshAccountSuspended),
            PortalAccountStatus.Revoked => DomainError.Unauthorized(IdentityErrors.AuthRefreshAccountRevoked),
            _ => DomainError.Unauthorized(IdentityErrors.AuthRefreshAccountInactive)
        };
    }

    public static DomainError? EvaluatePasswordResetStart(User user, UserPortalAccount account)
    {
        // Automatic login lockout (GlobalStatus == Active && LockedUntil > now) intentionally allows password reset.
        var globalError = user.GlobalStatus switch
        {
            UserGlobalStatus.Locked => DomainError.Forbidden(IdentityErrors.PasswordResetStartAccountLocked),
            UserGlobalStatus.Banned => DomainError.Forbidden(IdentityErrors.PasswordResetStartAccountBanned),
            UserGlobalStatus.PendingDeletion => DomainError.Forbidden(IdentityErrors.PasswordResetStartAccountPendingDeletion),
            UserGlobalStatus.Deleted => DomainError.Forbidden(IdentityErrors.PasswordResetStartAccountDeleted),
            _ => null
        };
        if (globalError is not null)
        {
            return globalError;
        }

        return account.AccountStatus switch
        {
            PortalAccountStatus.Suspended => DomainError.Forbidden(IdentityErrors.PasswordResetStartAccountSuspended),
            PortalAccountStatus.Revoked => DomainError.Forbidden(IdentityErrors.PasswordResetStartAccountRevoked),
            _ => null
        };
    }
}
