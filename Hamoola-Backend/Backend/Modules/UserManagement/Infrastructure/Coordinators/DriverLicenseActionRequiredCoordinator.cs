using Hamoola.BuildingBlocks.Contracts.Verification;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hamoola.UserManagement.Infrastructure.Coordinators;

public sealed class DriverLicenseActionRequiredCoordinator : IDriverLicenseActionRequiredCoordinator
{
    private static readonly string[] LicenseDocumentTypes = ["LicenseFrontImage", "LicenseBackImage"];

    private readonly UserManagementDbContext _dbContext;
    private readonly ILogger<DriverLicenseActionRequiredCoordinator> _logger;

    public DriverLicenseActionRequiredCoordinator(
        UserManagementDbContext dbContext,
        ILogger<DriverLicenseActionRequiredCoordinator> logger)
    {
        _dbContext = dbContext;
        _logger = logger;
    }

    public async Task<DraftReopenExecutionResult> ReopenDriverLicenseDraftAsync(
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

        var profile = vRequest.UserProfile;
        var draft = await _dbContext.DriverLicenseDrafts
            .FirstOrDefaultAsync(d => d.UserProfileId == profile.Id, cancellationToken);

        if (draft is null)
        {
            return new DraftReopenExecutionResult(
                false,
                DraftReopenFailureReason.DraftNotFound,
                $"DriverLicenseDraft for user profile {profile.Id} not found.");
        }

        if (vRequest.RequestStatus == "Rejected")
        {
            return new DraftReopenExecutionResult(true, DraftReopenFailureReason.None, null, draft.Id);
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
                    return new DraftReopenExecutionResult(true, DraftReopenFailureReason.None, null, draft.Id);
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

            draft.DraftStatus = "ActionRequired";
            draft.UpdatedAtUtc = now;
            draft.ConcurrencyVersion++;

            var rejectedTargets = (request.RejectionReasons ?? [])
                .Where(r => r.RequiresReplacement && !string.IsNullOrWhiteSpace(r.TargetIdentifier))
                .ToDictionary(r => r.TargetIdentifier!, r => r.Description, StringComparer.OrdinalIgnoreCase);

            if (rejectedTargets.Count > 0)
            {
                var activeDocs = await _dbContext.ProfileDocuments
                    .Where(d => d.UserProfileId == profile.Id
                             && LicenseDocumentTypes.Contains(d.DocumentType)
                             && d.DocumentStatus != "Superseded")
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
            await transaction.CommitAsync(cancellationToken);

            return new DraftReopenExecutionResult(true, DraftReopenFailureReason.None, null, draft.Id);
        }
        catch (Exception ex)
        {
            await transaction.RollbackAsync(cancellationToken);
            _logger.LogError(ex, "Failed to reopen DriverLicenseDraft for request {RequestId}", request.VerificationRequestId);
            return new DraftReopenExecutionResult(false, DraftReopenFailureReason.DatabaseError, ex.Message);
        }
    }
}
