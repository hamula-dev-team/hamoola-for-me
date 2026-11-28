using System.Data;
using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts.Governance;
using Hamoola.Identity.Infrastructure;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Logging;

namespace Hamoola.Identity.Infrastructure.Services;

public sealed class UserAccountGovernanceCoordinator(
    ApplicationIdentityDbContext dbContext,
    UserManager<ApplicationUser> userManager,
    IAdminAuditWriter adminAuditWriter,
    ILogger<UserAccountGovernanceCoordinator> logger) : IUserAccountGovernanceCoordinator
{
    private static readonly HashSet<string> AllowedActorRoles = new(StringComparer.OrdinalIgnoreCase)
    {
        "SuperAdmin",
        "Admin",
        "Administrator"
    };

    public Task<UserAccountGovernanceResult> SuspendAccountAsync(
        UserAccountSuspendRequest request,
        CancellationToken cancellationToken = default) =>
        ExecuteTransitionAsync(
            userId: request.UserId,
            adminUserId: request.AdminUserId,
            performedByRole: request.PerformedByRole,
            ipAddress: request.IpAddress,
            correlationId: request.CorrelationId,
            reason: request.Reason,
            requireNonEmptyReason: true,
            occurredAtUtc: request.OccurredAtUtc,
            targetStatus: AccountStatus.Suspended,
            auditAction: "UserAccountSuspended",
            auditSeverity: AdminAuditWriteSeverity.Warning,
            sessionRevokePrefix: "Account suspended",
            cancellationToken: cancellationToken);

    public Task<UserAccountGovernanceResult> DisableAccountAsync(
        UserAccountDisableRequest request,
        CancellationToken cancellationToken = default) =>
        ExecuteTransitionAsync(
            userId: request.UserId,
            adminUserId: request.AdminUserId,
            performedByRole: request.PerformedByRole,
            ipAddress: request.IpAddress,
            correlationId: request.CorrelationId,
            reason: request.Reason,
            requireNonEmptyReason: true,
            occurredAtUtc: request.OccurredAtUtc,
            targetStatus: AccountStatus.Disabled,
            auditAction: "UserAccountDisabled",
            auditSeverity: AdminAuditWriteSeverity.Critical,
            sessionRevokePrefix: "Account disabled",
            cancellationToken: cancellationToken);

    public Task<UserAccountGovernanceResult> ReactivateAccountAsync(
        UserAccountReactivateRequest request,
        CancellationToken cancellationToken = default) =>
        ExecuteTransitionAsync(
            userId: request.UserId,
            adminUserId: request.AdminUserId,
            performedByRole: request.PerformedByRole,
            ipAddress: request.IpAddress,
            correlationId: request.CorrelationId,
            reason: string.IsNullOrWhiteSpace(request.Reason) ? "AccountReactivated" : request.Reason,
            requireNonEmptyReason: false,
            occurredAtUtc: request.OccurredAtUtc,
            targetStatus: AccountStatus.Active,
            auditAction: "UserAccountReactivated",
            auditSeverity: AdminAuditWriteSeverity.Info,
            sessionRevokePrefix: "Account reactivated",
            cancellationToken: cancellationToken);

    private async Task<UserAccountGovernanceResult> ExecuteTransitionAsync(
        Guid userId,
        Guid adminUserId,
        string performedByRole,
        string ipAddress,
        string correlationId,
        string reason,
        bool requireNonEmptyReason,
        DateTimeOffset occurredAtUtc,
        AccountStatus targetStatus,
        string auditAction,
        AdminAuditWriteSeverity auditSeverity,
        string sessionRevokePrefix,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            return new UserAccountGovernanceResult(false, 400, "USER_ID_REQUIRED", "User ID cannot be empty.");
        }

        var normalizedRole = string.IsNullOrWhiteSpace(performedByRole) ? "Administrator" : performedByRole.Trim();
        if (!AllowedActorRoles.Contains(normalizedRole))
        {
            return new UserAccountGovernanceResult(
                false,
                403,
                "FORBIDDEN_GOVERNANCE_ACTOR",
                $"Role '{normalizedRole}' is not authorized to change user account status.");
        }

        var trimmedReason = reason?.Trim() ?? string.Empty;
        if (requireNonEmptyReason && string.IsNullOrWhiteSpace(trimmedReason))
        {
            return new UserAccountGovernanceResult(false, 400, "REASON_REQUIRED", "Status transition reason is mandatory.");
        }

        var user = await userManager.FindByIdAsync(userId.ToString());
        if (user is null)
        {
            return new UserAccountGovernanceResult(false, 404, "USER_NOT_FOUND", $"User {userId} not found.");
        }

        var previousStatus = user.AccountStatus;
        var transitionFailure = ValidateTransition(previousStatus, targetStatus);
        if (transitionFailure is not null)
        {
            return transitionFailure;
        }

        var effectiveCorrelationId = string.IsNullOrWhiteSpace(correlationId)
            ? Guid.NewGuid().ToString("N")
            : correlationId.Trim();
        var effectiveIp = string.IsNullOrWhiteSpace(ipAddress) ? "internal" : ipAddress.Trim();
        var sessionRevokeReason = $"{sessionRevokePrefix}: {trimmedReason}";

        await using var transaction = await dbContext.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, cancellationToken);
        try
        {
            user.ApplyAccountStatus(targetStatus);

            var stampResult = await userManager.UpdateSecurityStampAsync(user);
            if (!stampResult.Succeeded)
            {
                await transaction.RollbackAsync(CancellationToken.None);
                var errors = string.Join(", ", stampResult.Errors.Select(e => e.Description));
                return new UserAccountGovernanceResult(false, 500, "UPDATE_FAILED", errors);
            }

            await RevokeAllUserSessionsInTransactionAsync(user.Id, occurredAtUtc, sessionRevokeReason, cancellationToken);

            var metadataJson = JsonSerializer.Serialize(new
            {
                previousStatus = previousStatus.ToString(),
                newStatus = targetStatus.ToString(),
                reason = trimmedReason,
                result = "Succeeded",
                correlationId = effectiveCorrelationId,
                occurredAtUtc
            });

            await adminAuditWriter.WriteAsync(
                new AdminAuditWriteRequest(
                    PerformedByUserId: adminUserId,
                    PerformedByRole: normalizedRole,
                    Action: auditAction,
                    TargetType: "ApplicationUser",
                    TargetId: user.Id.ToString("D"),
                    Details: $"User account {user.Id:D} transitioned from {previousStatus} to {targetStatus}. Reason: {trimmedReason}",
                    MetadataJson: metadataJson,
                    IpAddress: effectiveIp,
                    Severity: auditSeverity,
                    TimestampUtc: occurredAtUtc,
                    SharedTransaction: transaction.GetDbTransaction(),
                    CorrelationId: effectiveCorrelationId),
                cancellationToken);

            await transaction.CommitAsync(cancellationToken);

            logger.LogInformation(
                "Account {UserId} transitioned from {PreviousStatus} to {NewStatus} by Actor {AdminId} ({Role}). CorrelationId={CorrelationId}",
                user.Id,
                previousStatus,
                targetStatus,
                adminUserId,
                normalizedRole,
                effectiveCorrelationId);

            return new UserAccountGovernanceResult(true, 200, null, null, targetStatus, previousStatus);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogError(
                ex,
                "Atomic governance transition {Action} failed for user {UserId}; rolling back status and audit changes. CorrelationId={CorrelationId}",
                auditAction,
                userId,
                effectiveCorrelationId);

            await transaction.RollbackAsync(CancellationToken.None);
            return new UserAccountGovernanceResult(false, 500, "GOVERNANCE_TRANSACTION_FAILED", "Account governance operation failed and was rolled back.");
        }
    }

    private async Task RevokeAllUserSessionsInTransactionAsync(
        Guid userId,
        DateTimeOffset occurredAtUtc,
        string revokeReason,
        CancellationToken cancellationToken)
    {
        var allSessions = await dbContext.UserSessions
            .Where(s => s.UserId == userId)
            .ToListAsync(cancellationToken);

        foreach (var session in allSessions.Where(s => s.IsActive || s.RevokedAtUtc is null))
        {
            session.IsActive = false;
            session.RevokedAtUtc ??= occurredAtUtc;
            session.RevokeReason ??= revokeReason;
        }

        if (allSessions.Count > 0)
        {
            var sessionIds = allSessions.Select(s => s.Id).ToList();
            var activeTokens = await dbContext.RefreshTokens
                .Where(rt => sessionIds.Contains(rt.SessionId) && !rt.IsRevoked)
                .ToListAsync(cancellationToken);

            foreach (var token in activeTokens)
            {
                token.IsRevoked = true;
                token.RevokedAtUtc ??= occurredAtUtc;
            }
        }

        await dbContext.SaveChangesAsync(cancellationToken);
    }

    private static UserAccountGovernanceResult? ValidateTransition(AccountStatus current, AccountStatus target) =>
        (current, target) switch
        {
            (AccountStatus.Suspended, AccountStatus.Suspended) =>
                new UserAccountGovernanceResult(false, 409, "ACCOUNT_ALREADY_SUSPENDED", "Account is already suspended.", current, current),
            (AccountStatus.Disabled, AccountStatus.Suspended) =>
                new UserAccountGovernanceResult(false, 409, "INVALID_STATUS_TRANSITION", "Cannot suspend a disabled account directly; reactivate the account first.", current, current),
            (AccountStatus.Disabled, AccountStatus.Disabled) =>
                new UserAccountGovernanceResult(false, 409, "ACCOUNT_ALREADY_DISABLED", "Account is already disabled.", current, current),
            (AccountStatus.Active, AccountStatus.Active) =>
                new UserAccountGovernanceResult(false, 409, "INVALID_STATUS_TRANSITION", "Account is already active.", current, current),
            _ => null
        };
}
