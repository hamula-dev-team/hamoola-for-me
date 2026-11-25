using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hamoola.UserManagement.Infrastructure.Coordinators;

public sealed class DraftActionRequiredCoordinator : IDraftActionRequiredCoordinator
{
    private readonly UserManagementDbContext _dbContext;
    private readonly ILogger<DraftActionRequiredCoordinator> _logger;

    public DraftActionRequiredCoordinator(
        UserManagementDbContext dbContext,
        ILogger<DraftActionRequiredCoordinator> logger)
    {
        _dbContext = dbContext;
        _logger = logger;
    }

    public async Task<DraftReopenExecutionResult> ReopenDraftForActionRequiredAsync(
        DraftReopenExecutionRequest request,
        CancellationToken cancellationToken = default)
    {
        var vRequest = await _dbContext.VerificationRequests
            .Include(r => r.UserProfile)
            .FirstOrDefaultAsync(r => r.Id == request.VerificationRequestId, cancellationToken);

        if (vRequest is null || vRequest.UserProfile is null)
        {
            return new DraftReopenExecutionResult(
                false,
                DraftReopenFailureReason.DraftNotFound,
                $"Verification request {request.VerificationRequestId} not found.");
        }

        if (vRequest.RequestStatus == "Rejected")
        {
            var existingDraftId = await _dbContext.UserProfileDrafts
                .Where(d => d.UserProfileId == vRequest.UserProfile.Id)
                .Select(d => d.Id)
                .FirstOrDefaultAsync(cancellationToken);

            return new DraftReopenExecutionResult(
                true,
                DraftReopenFailureReason.None,
                null,
                existingDraftId);
        }

        var profile = vRequest.UserProfile;

        var draft = await _dbContext.UserProfileDrafts
            .FirstOrDefaultAsync(d => d.UserProfileId == profile.Id, cancellationToken);

        if (draft is null)
        {
            return new DraftReopenExecutionResult(
                false,
                DraftReopenFailureReason.DraftNotFound,
                $"UserProfileDraft for user profile {profile.Id} not found.");
        }

        await using var transaction = await _dbContext.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            var now = request.RejectedAtUtc;

            if (_dbContext.Database.IsRelational())
            {
                var claimedRows = await _dbContext.VerificationRequests
                    .Where(r => r.Id == vRequest.Id && r.RequestStatus != "Rejected")
                    .ExecuteUpdateAsync(setters => setters
                        .SetProperty(r => r.RequestStatus, "Rejected")
                        .SetProperty(r => r.ReviewerAdminId, request.ReviewerAdminId)
                        .SetProperty(r => r.DecidedAtUtc, now)
                        .SetProperty(r => r.RejectionReasonSummary, request.ReviewNotes)
                        .SetProperty(r => r.UpdatedAtUtc, now), cancellationToken);

                if (claimedRows == 0)
                {
                    await transaction.RollbackAsync(cancellationToken);
                    return new DraftReopenExecutionResult(
                        true,
                        DraftReopenFailureReason.None,
                        null,
                        draft.Id);
                }

                _dbContext.Entry(vRequest).State = EntityState.Detached;
            }
            else
            {
                vRequest.RequestStatus = "Rejected";
                vRequest.ReviewerAdminId = request.ReviewerAdminId;
                vRequest.DecidedAtUtc = now;
                vRequest.RejectionReasonSummary = request.ReviewNotes;
                vRequest.UpdatedAtUtc = now;
            }

            // 2. Reopen draft as ActionRequired
            draft.DraftStatus = "ActionRequired";
            draft.EditVersion++;
            draft.LastActivityAtUtc = now;
            draft.UpdatedAtUtc = now;

            // 3. Mark targeted rejected documents as Rejected while leaving non-targeted documents untouched
            var documentRejections = (request.RejectionReasons ?? [])
                .Where(r => string.Equals(r.TargetType, "Document", StringComparison.OrdinalIgnoreCase)
                         && !string.IsNullOrWhiteSpace(r.TargetIdentifier))
                .ToList();

            if (documentRejections.Count > 0)
            {
                var targetDocTypes = documentRejections
                    .Select(r => r.TargetIdentifier!.Trim())
                    .ToHashSet(StringComparer.OrdinalIgnoreCase);

                var activeDocs = await _dbContext.ProfileDocuments
                    .Where(d => d.UserProfileId == profile.Id
                             && d.DocumentStatus != "Superseded"
                             && d.DocumentStatus != "PendingPromotion")
                    .ToListAsync(cancellationToken);

                foreach (var doc in activeDocs)
                {
                    if (!targetDocTypes.Contains(doc.DocumentType))
                    {
                        continue;
                    }

                    var matchedReasons = documentRejections
                        .Where(r => string.Equals(r.TargetIdentifier!.Trim(), doc.DocumentType, StringComparison.OrdinalIgnoreCase))
                        .Select(r => FormatRejectionReason(r.ReasonCode, r.Description))
                        .Where(s => !string.IsNullOrWhiteSpace(s))
                        .Distinct();

                    var combinedReason = string.Join("; ", matchedReasons);
                    if (combinedReason.Length > 500)
                    {
                        combinedReason = combinedReason[..500];
                    }

                    doc.DocumentStatus = "Rejected";
                    doc.RejectionReason = string.IsNullOrWhiteSpace(combinedReason) ? null : combinedReason;
                    doc.UpdatedAtUtc = now;
                }
            }

            await _dbContext.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            _logger.LogInformation("Successfully transitioned Draft {DraftId} to ActionRequired for user profile {ProfileId}",
                draft.Id, profile.Id);

            return new DraftReopenExecutionResult(
                true,
                DraftReopenFailureReason.None,
                null,
                draft.Id);
        }
        catch (Exception ex)
        {
            await transaction.RollbackAsync(cancellationToken);
            _logger.LogError(ex, "Failed to reopen draft for ActionRequired on request {RequestId}", request.VerificationRequestId);
            return new DraftReopenExecutionResult(
                false,
                DraftReopenFailureReason.DatabaseError,
                ex.Message);
        }
    }

    private static string FormatRejectionReason(string? reasonCode, string? description)
    {
        var hasCode = !string.IsNullOrWhiteSpace(reasonCode);
        var hasDesc = !string.IsNullOrWhiteSpace(description);

        if (hasCode && hasDesc)
        {
            return $"{reasonCode!.Trim()}: {description!.Trim()}";
        }

        if (hasCode)
        {
            return reasonCode!.Trim();
        }

        return hasDesc ? description!.Trim() : string.Empty;
    }
}

