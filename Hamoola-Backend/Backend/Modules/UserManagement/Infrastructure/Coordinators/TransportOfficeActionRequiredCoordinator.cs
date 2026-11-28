using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hamoola.UserManagement.Infrastructure.Coordinators;

public sealed class TransportOfficeActionRequiredCoordinator(
    UserManagementDbContext dbContext,
    ILogger<TransportOfficeActionRequiredCoordinator> logger) : ITransportOfficeActionRequiredCoordinator
{
    public async Task<DraftReopenExecutionResult> ReopenOrFinalizeTransportOfficeDraftAsync(
        TransportOfficeDraftRejectionRequest request,
        CancellationToken cancellationToken = default)
    {
        var vRequest = await dbContext.VerificationRequests
            .Include(r => r.UserProfile)
            .FirstOrDefaultAsync(r => r.Id == request.VerificationRequestId, cancellationToken);

        if (vRequest is null || vRequest.UserProfile is null)
        {
            return new DraftReopenExecutionResult(
                false,
                DraftReopenFailureReason.DraftNotFound,
                $"Verification request {request.VerificationRequestId} not found.");
        }

        var profile = vRequest.UserProfile;
        var now = request.RejectedAtUtc;
        var targetRequestStatus = request.IsFinalRejection ? "FinalRejected" : "Rejected";
        var targetDraftStatus = request.IsFinalRejection ? "FinalRejected" : "ActionRequired";

        await using var transaction = await dbContext.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            vRequest.RequestStatus = targetRequestStatus;
            vRequest.ReviewerAdminId = request.ReviewerAdminId;
            vRequest.DecidedAtUtc = now;
            vRequest.RejectionReasonSummary = request.ReviewNotes;
            vRequest.UpdatedAtUtc = now;

            Guid? draftId = null;

            if (request.DraftSubjectType == DraftSubjectType.TransportOfficeFoundation)
            {
                var draft = await dbContext.UserProfileDrafts
                    .FirstOrDefaultAsync(d => d.UserProfileId == profile.Id, cancellationToken);
                if (draft is not null)
                {
                    draft.OfficeFoundationDraftStatus = targetDraftStatus;
                    draft.OfficeFoundationEditVersion++;
                    draft.OfficeFoundationUpdatedAtUtc = now;
                    draftId = draft.Id;
                }
            }
            else if (request.DraftSubjectType is DraftSubjectType.TransportOfficeCargoOfficeLicense or DraftSubjectType.TransportOfficeCargoAgencyLicense)
            {
                var activityKind = request.DraftSubjectType == DraftSubjectType.TransportOfficeCargoOfficeLicense
                    ? TransportOfficeActivityKind.CargoTransportOffice
                    : TransportOfficeActivityKind.CargoTransportAgency;

                var licenseDraft = await dbContext.TransportOfficeLicenseDrafts
                    .FirstOrDefaultAsync(d => d.UserProfileId == profile.Id && d.ActivityKind == activityKind, cancellationToken);
                if (licenseDraft is not null)
                {
                    licenseDraft.DraftStatus = targetDraftStatus;
                    licenseDraft.EditVersion++;
                    licenseDraft.UpdatedAtUtc = now;
                    draftId = licenseDraft.Id;
                }
                // Note: TransportOfficeActivityAuthorization is NEVER modified on rejection/ActionRequired (Non-Regression).
            }

            // Mark rejected documents on active ProfileDocuments if ActionRequired
            if (!request.IsFinalRejection && request.RejectionReasons is { Count: > 0 })
            {
                var docReasons = request.RejectionReasons
                    .Where(r => r.TargetType.Equals("Document", StringComparison.OrdinalIgnoreCase) && !string.IsNullOrWhiteSpace(r.TargetIdentifier))
                    .ToList();

                if (docReasons.Count > 0)
                {
                    var activeDocs = await dbContext.ProfileDocuments
                        .Where(d => d.UserProfileId == profile.Id && d.DocumentStatus != "Superseded")
                        .ToListAsync(cancellationToken);

                    foreach (var reason in docReasons)
                    {
                        var matched = activeDocs.FirstOrDefault(d =>
                            d.DocumentType.Equals(reason.TargetIdentifier, StringComparison.OrdinalIgnoreCase) ||
                            d.Id.ToString().Equals(reason.TargetIdentifier, StringComparison.OrdinalIgnoreCase));
                        if (matched is not null)
                        {
                            matched.DocumentStatus = "Rejected";
                            matched.RejectionReason = reason.Description;
                            matched.UpdatedAtUtc = now;
                        }
                    }
                }
            }

            await dbContext.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            logger.LogInformation(
                "Updated TransportOffice draft {DraftId} ({SubjectType}) to {Status} (IsFinal={IsFinal}).",
                draftId, request.DraftSubjectType, targetDraftStatus, request.IsFinalRejection);

            return new DraftReopenExecutionResult(true, DraftReopenFailureReason.None, null, draftId);
        }
        catch (Exception ex)
        {
            await transaction.RollbackAsync(cancellationToken);
            logger.LogError(ex, "Failed to update TransportOffice draft on rejection for request {RequestId}", request.VerificationRequestId);
            return new DraftReopenExecutionResult(false, DraftReopenFailureReason.DatabaseError, ex.Message);
        }
    }
}

