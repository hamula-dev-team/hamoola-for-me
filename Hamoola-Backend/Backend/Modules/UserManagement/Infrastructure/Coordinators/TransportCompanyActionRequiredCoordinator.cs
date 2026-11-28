using System.Data.Common;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.Logging;

namespace Hamoola.UserManagement.Infrastructure.Coordinators;

public sealed class TransportCompanyActionRequiredCoordinator(
    UserManagementDbContext dbContext,
    ILogger<TransportCompanyActionRequiredCoordinator> logger) : ITransportCompanyActionRequiredCoordinator
{
    public async Task<DraftReopenExecutionResult> ReopenOrFinalizeTransportCompanyDraftAsync(
        TransportCompanyDraftRejectionRequest request,
        CancellationToken cancellationToken = default)
    {
        if (request.DraftSubjectType == DraftSubjectType.TransportCompanyFoundation)
        {
            return await HandleFoundationRejectionAsync(request, cancellationToken);
        }

        if (request.DraftSubjectType == DraftSubjectType.TransportCompanyLicense)
        {
            return await HandleLicenseRejectionAsync(request, cancellationToken);
        }

        return new DraftReopenExecutionResult(
            false,
            DraftReopenFailureReason.InvalidState,
            $"Unsupported draft subject type {request.DraftSubjectType} for TransportCompany.");
    }

    private async Task<DraftReopenExecutionResult> HandleFoundationRejectionAsync(
        TransportCompanyDraftRejectionRequest request,
        CancellationToken cancellationToken)
    {
        var ownsTransaction = request.SharedTransaction is null;
        IDbContextTransaction? ownedTx = null;

        try
        {
            ownedTx = await AttachOrBeginTransactionAsync(request.SharedTransaction, cancellationToken);

            var vRequest = await dbContext.VerificationRequests
                .Include(r => r.Snapshot)
                .FirstOrDefaultAsync(r => r.Id == request.VerificationRequestId, cancellationToken);

            var (snapshotDraftId, _) = TransportCompanyVerificationCoordinator.ExtractSnapshotMetadata(vRequest?.Snapshot?.SnapshotDataPayload);
            var targetDraftId = request.TargetDraftId ?? snapshotDraftId;

            var draft = targetDraftId.HasValue
                ? await dbContext.TransportCompanyFoundationDrafts
                    .FirstOrDefaultAsync(d => d.Id == targetDraftId.Value && d.TransportCompanyProfileId == request.UserId, cancellationToken)
                : await dbContext.TransportCompanyFoundationDrafts
                    .OrderByDescending(d => d.CycleNumber)
                    .FirstOrDefaultAsync(d => d.TransportCompanyProfileId == request.UserId, cancellationToken);

            if (draft is null)
            {
                await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                return new DraftReopenExecutionResult(
                    false,
                    DraftReopenFailureReason.DraftNotFound,
                    $"Foundation draft not found for user {request.UserId}.");
            }

            if (draft.DraftStatus == TransportCompanyDraftStatus.Approved)
            {
                await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                return new DraftReopenExecutionResult(
                    false,
                    DraftReopenFailureReason.InvalidState,
                    "Approved foundation draft cannot be reopened or rejected.");
            }

            // Guard FinalRejected immutability strictly: FinalRejected can NEVER return to Draft or ActionRequired
            if (draft.DraftStatus == TransportCompanyDraftStatus.FinalRejected)
            {
                if (request.IsFinalRejection)
                {
                    if (ownedTx is not null)
                    {
                        await ownedTx.CommitAsync(cancellationToken);
                    }
                    return new DraftReopenExecutionResult(true, DraftReopenFailureReason.None, null, draft.Id);
                }

                await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                return new DraftReopenExecutionResult(
                    false,
                    DraftReopenFailureReason.InvalidState,
                    "FinalRejected foundation draft cannot be reopened to ActionRequired or Draft.");
            }

            if (!request.IsFinalRejection &&
                draft.DraftStatus == TransportCompanyDraftStatus.ActionRequired &&
                vRequest?.RequestStatus == "Rejected")
            {
                if (ownedTx is not null)
                {
                    await ownedTx.CommitAsync(cancellationToken);
                }
                return new DraftReopenExecutionResult(true, DraftReopenFailureReason.None, null, draft.Id);
            }

            var now = request.RejectedAtUtc;
            var formattedReasons = string.Join("\n", request.RejectionReasons.Select(r => $"[{r.ReasonCode}] {r.Description}"));

            if (request.IsFinalRejection)
            {
                draft.DraftStatus = TransportCompanyDraftStatus.FinalRejected;
                draft.RejectionReason = formattedReasons;
                draft.ReviewedByAdminId = request.ReviewerAdminId;
                draft.ReviewedAtUtc = now;
                draft.UpdatedAtUtc = now;
            }
            else
            {
                draft.DraftStatus = TransportCompanyDraftStatus.ActionRequired;
                draft.ActionRequiredNotes = string.IsNullOrWhiteSpace(request.ReviewNotes)
                    ? formattedReasons
                    : $"{request.ReviewNotes}\n{formattedReasons}";
                draft.ReviewedByAdminId = request.ReviewerAdminId;
                draft.ReviewedAtUtc = now;
                draft.EditVersion += 1;
                draft.UpdatedAtUtc = now;
            }

            if (vRequest is not null)
            {
                vRequest.RequestStatus = "Rejected";
                vRequest.ReviewerAdminId = request.ReviewerAdminId;
                vRequest.DecidedAtUtc = now;
                vRequest.RejectionReasonSummary = request.ReviewNotes;
                vRequest.UpdatedAtUtc = now;
            }

            await dbContext.SaveChangesAsync(cancellationToken);
            if (ownedTx is not null)
            {
                await ownedTx.CommitAsync(cancellationToken);
            }

            logger.LogInformation(
                "Foundation draft {DraftId} for User {UserId} transitioned to {Status} (EditVersion: {EditVersion})",
                draft.Id, request.UserId, draft.DraftStatus, draft.EditVersion);

            return new DraftReopenExecutionResult(
                true,
                DraftReopenFailureReason.None,
                null,
                draft.Id);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            if (ownsTransaction)
            {
                await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                return new DraftReopenExecutionResult(false, DraftReopenFailureReason.DatabaseError, ex.Message);
            }

            dbContext.ChangeTracker.Clear();
            throw;
        }
        finally
        {
            if (ownedTx is not null)
            {
                await ownedTx.DisposeAsync();
            }
        }
    }

    private async Task<DraftReopenExecutionResult> HandleLicenseRejectionAsync(
        TransportCompanyDraftRejectionRequest request,
        CancellationToken cancellationToken)
    {
        var ownsTransaction = request.SharedTransaction is null;
        IDbContextTransaction? ownedTx = null;

        try
        {
            ownedTx = await AttachOrBeginTransactionAsync(request.SharedTransaction, cancellationToken);

            var vRequest = await dbContext.VerificationRequests
                .Include(r => r.Snapshot)
                .FirstOrDefaultAsync(r => r.Id == request.VerificationRequestId, cancellationToken);

            var (snapshotDraftId, snapshotActivityKind) = TransportCompanyVerificationCoordinator.ExtractSnapshotMetadata(vRequest?.Snapshot?.SnapshotDataPayload);
            var targetDraftId = request.TargetDraftId ?? snapshotDraftId;
            var resolvedActivityString = !string.IsNullOrWhiteSpace(request.ActivityKind)
                ? request.ActivityKind
                : snapshotActivityKind;

            TransportCompanyLicenseDraft? draft = null;
            if (targetDraftId.HasValue)
            {
                draft = await dbContext.TransportCompanyLicenseDrafts
                    .FirstOrDefaultAsync(
                        d => d.Id == targetDraftId.Value && d.TransportCompanyProfileId == request.UserId,
                        cancellationToken);
            }

            TransportCompanyActivityKind activityKind;
            if (draft is not null)
            {
                activityKind = draft.ActivityKind;
            }
            else if (TransportCompanyVerificationCoordinator.TryParseActivityKind(resolvedActivityString, out activityKind))
            {
                draft = await dbContext.TransportCompanyLicenseDrafts
                    .OrderByDescending(d => d.CycleNumber)
                    .FirstOrDefaultAsync(
                        d => d.TransportCompanyProfileId == request.UserId && d.ActivityKind == activityKind,
                        cancellationToken);
            }
            else
            {
                var submittedDraft = await dbContext.TransportCompanyLicenseDrafts
                    .OrderByDescending(d => d.SubmittedAtUtc)
                    .FirstOrDefaultAsync(
                        d => d.TransportCompanyProfileId == request.UserId && d.DraftStatus == TransportCompanyDraftStatus.Submitted,
                        cancellationToken);

                if (submittedDraft is null)
                {
                    await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                    return new DraftReopenExecutionResult(
                        false,
                        DraftReopenFailureReason.InvalidState,
                        $"Activity kind could not be determined for user {request.UserId}.");
                }

                draft = submittedDraft;
                activityKind = submittedDraft.ActivityKind;
            }

            if (draft is null)
            {
                await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                return new DraftReopenExecutionResult(
                    false,
                    DraftReopenFailureReason.DraftNotFound,
                    $"License draft for activity {activityKind} not found for user {request.UserId}.");
            }

            if (draft.DraftStatus == TransportCompanyDraftStatus.Approved)
            {
                await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                return new DraftReopenExecutionResult(
                    false,
                    DraftReopenFailureReason.InvalidState,
                    "Approved license draft cannot be reopened or rejected.");
            }

            if (draft.DraftStatus == TransportCompanyDraftStatus.FinalRejected)
            {
                if (request.IsFinalRejection)
                {
                    if (ownedTx is not null)
                    {
                        await ownedTx.CommitAsync(cancellationToken);
                    }
                    return new DraftReopenExecutionResult(true, DraftReopenFailureReason.None, null, draft.Id);
                }

                await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                return new DraftReopenExecutionResult(
                    false,
                    DraftReopenFailureReason.InvalidState,
                    "FinalRejected license draft cannot be reopened to ActionRequired or Draft.");
            }

            if (!request.IsFinalRejection &&
                draft.DraftStatus == TransportCompanyDraftStatus.ActionRequired &&
                vRequest?.RequestStatus == "Rejected")
            {
                if (ownedTx is not null)
                {
                    await ownedTx.CommitAsync(cancellationToken);
                }
                return new DraftReopenExecutionResult(true, DraftReopenFailureReason.None, null, draft.Id);
            }

            var now = request.RejectedAtUtc;
            var formattedReasons = string.Join("\n", request.RejectionReasons.Select(r => $"[{r.ReasonCode}] {r.Description}"));

            if (request.IsFinalRejection)
            {
                draft.DraftStatus = TransportCompanyDraftStatus.FinalRejected;
                draft.RejectionReason = formattedReasons;
                draft.ReviewedByAdminId = request.ReviewerAdminId;
                draft.ReviewedAtUtc = now;
                draft.UpdatedAtUtc = now;
            }
            else
            {
                draft.DraftStatus = TransportCompanyDraftStatus.ActionRequired;
                draft.ActionRequiredNotes = string.IsNullOrWhiteSpace(request.ReviewNotes)
                    ? formattedReasons
                    : $"{request.ReviewNotes}\n{formattedReasons}";
                draft.ReviewedByAdminId = request.ReviewerAdminId;
                draft.ReviewedAtUtc = now;
                draft.EditVersion += 1;
                draft.UpdatedAtUtc = now;
            }

            if (vRequest is not null)
            {
                vRequest.RequestStatus = "Rejected";
                vRequest.ReviewerAdminId = request.ReviewerAdminId;
                vRequest.DecidedAtUtc = now;
                vRequest.RejectionReasonSummary = request.ReviewNotes;
                vRequest.UpdatedAtUtc = now;
            }

            await dbContext.SaveChangesAsync(cancellationToken);
            if (ownedTx is not null)
            {
                await ownedTx.CommitAsync(cancellationToken);
            }

            logger.LogInformation(
                "License draft {DraftId} (Activity: {ActivityKind}) for User {UserId} transitioned to {Status} (EditVersion: {EditVersion})",
                draft.Id, activityKind, request.UserId, draft.DraftStatus, draft.EditVersion);

            return new DraftReopenExecutionResult(
                true,
                DraftReopenFailureReason.None,
                null,
                draft.Id);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            if (ownsTransaction)
            {
                await RollbackIfOwnedAsync(ownedTx, cancellationToken);
                return new DraftReopenExecutionResult(false, DraftReopenFailureReason.DatabaseError, ex.Message);
            }

            dbContext.ChangeTracker.Clear();
            throw;
        }
        finally
        {
            if (ownedTx is not null)
            {
                await ownedTx.DisposeAsync();
            }
        }
    }

    private async Task<IDbContextTransaction?> AttachOrBeginTransactionAsync(
        DbTransaction? sharedTransaction,
        CancellationToken cancellationToken)
    {
        if (sharedTransaction is not null)
        {
            var connection = sharedTransaction.Connection
                ?? throw new InvalidOperationException("SharedTransaction must have an open database connection.");

            if (dbContext.Database.GetDbConnection() != connection)
            {
                dbContext.Database.SetDbConnection(connection);
            }

            await dbContext.Database.UseTransactionAsync(sharedTransaction, cancellationToken);
            return null;
        }

        return dbContext.Database.IsRelational()
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;
    }

    private static async Task RollbackIfOwnedAsync(IDbContextTransaction? ownedTx, CancellationToken cancellationToken)
    {
        if (ownedTx is not null)
        {
            await ownedTx.RollbackAsync(cancellationToken);
        }
    }
}
