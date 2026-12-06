using Hamoola.BuildingBlocks.Contracts.Verification;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.TransportResources.Infrastructure.Coordinators;

public sealed class VehicleActionRequiredCoordinator : IVehicleActionRequiredCoordinator
{
    private readonly TransportResourcesDbContext _dbContext;

    public VehicleActionRequiredCoordinator(TransportResourcesDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<DraftReopenExecutionResult> ReopenVehicleDraftAsync(
        DraftReopenExecutionRequest request,
        CancellationToken cancellationToken = default)
    {
        var vRequest = await _dbContext.VehicleVerificationRequests
            .FirstOrDefaultAsync(r => r.Id == request.VerificationRequestId, cancellationToken);

        if (vRequest is null)
        {
            return new DraftReopenExecutionResult(
                false,
                DraftReopenFailureReason.DraftNotFound,
                $"Vehicle verification request {request.VerificationRequestId} not found.");
        }

        var draft = await _dbContext.VehicleDrafts
            .FirstOrDefaultAsync(d => d.Id == vRequest.VehicleDraftId, cancellationToken);

        if (draft is null)
        {
            return new DraftReopenExecutionResult(
                false,
                DraftReopenFailureReason.DraftNotFound,
                $"VehicleDraft {vRequest.VehicleDraftId} not found.");
        }

        if (vRequest.RequestStatus == "Rejected")
        {
            return new DraftReopenExecutionResult(true, DraftReopenFailureReason.None, null, draft.Id);
        }

        var now = request.RejectedAtUtc;
        vRequest.RequestStatus = "Rejected";
        vRequest.ReviewerAdminId = request.ReviewerAdminId;
        vRequest.DecidedAtUtc = now;
        vRequest.RejectionReasonSummary = request.ReviewNotes;
        vRequest.UpdatedAtUtc = now;

        draft.DraftStatus = "ActionRequired";
        draft.UpdatedAtUtc = now;
        draft.ConcurrencyVersion++;

        var rejectedTargets = (request.RejectionReasons ?? [])
            .Where(r => r.RequiresReplacement && !string.IsNullOrWhiteSpace(r.TargetIdentifier))
            .ToDictionary(r => r.TargetIdentifier!, r => r.Description, StringComparer.OrdinalIgnoreCase);

        if (rejectedTargets.Count > 0)
        {
            var activeDocs = await _dbContext.VehicleDocuments
                .Where(d => d.VehicleDraftId == draft.Id && d.DocumentStatus != "Superseded")
                .ToListAsync(cancellationToken);

            foreach (var doc in activeDocs)
            {
                if (rejectedTargets.TryGetValue(doc.DocumentType, out var reason) ||
                    rejectedTargets.TryGetValue(doc.Id.ToString(), out reason))
                {
                    doc.DocumentStatus = "Rejected";
                    doc.RejectionReason = reason;
                    doc.UpdatedAtUtc = now;
                }
            }
        }

        await _dbContext.SaveChangesAsync(cancellationToken);
        return new DraftReopenExecutionResult(true, DraftReopenFailureReason.None, null, draft.Id);
    }
}

