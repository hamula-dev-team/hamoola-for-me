using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hamoola.UserManagement.Infrastructure.Coordinators;

public sealed class DriverLicensePromotionCoordinator : IDriverLicensePromotionCoordinator
{
    private readonly UserManagementDbContext _dbContext;
    private readonly ILogger<DriverLicensePromotionCoordinator> _logger;
    private readonly IFinalDriverVerificationCoordinator? _finalDriverVerificationCoordinator;

    public DriverLicensePromotionCoordinator(
        UserManagementDbContext dbContext,
        ILogger<DriverLicensePromotionCoordinator> logger,
        IFinalDriverVerificationCoordinator? finalDriverVerificationCoordinator = null)
    {
        _dbContext = dbContext;
        _logger = logger;
        _finalDriverVerificationCoordinator = finalDriverVerificationCoordinator;
    }

    public async Task<PromotionExecutionResult> PromoteDriverLicenseAsync(
        PromotionExecutionRequest request,
        CancellationToken cancellationToken = default)
    {
        var vRequest = await _dbContext.VerificationRequests
            .Include(r => r.UserProfile)
            .Include(r => r.Snapshot)
            .FirstOrDefaultAsync(r => r.Id == request.VerificationRequestId, cancellationToken);

        if (vRequest is null || vRequest.UserProfile is null || vRequest.Snapshot is null)
        {
            return new PromotionExecutionResult(
                false,
                PromotionFailureReason.RequestNotFound,
                $"Driver license verification request {request.VerificationRequestId} not found.");
        }

        var profile = vRequest.UserProfile;

        if (vRequest.RequestStatus == "Approved")
        {
            return new PromotionExecutionResult(
                true,
                PromotionFailureReason.None,
                null,
                profile.VerifiedVersion,
                profile.Id);
        }

        await using var transaction = await _dbContext.Database.BeginTransactionAsync(cancellationToken);
        try
        {
            var now = request.ApprovedAtUtc;

            if (_dbContext.Database.IsRelational())
            {
                var claimedRows = await _dbContext.VerificationRequests
                    .Where(r => r.Id == vRequest.Id && r.RequestStatus != "Approved")
                    .ExecuteUpdateAsync(setters => setters
                        .SetProperty(r => r.RequestStatus, "Approved")
                        .SetProperty(r => r.ReviewerAdminId, request.ReviewerAdminId)
                        .SetProperty(r => r.DecidedAtUtc, now)
                        .SetProperty(r => r.UpdatedAtUtc, now), cancellationToken);

                if (claimedRows == 0)
                {
                    await transaction.RollbackAsync(cancellationToken);
                    var currentVersion = await _dbContext.UserProfiles
                        .AsNoTracking()
                        .Where(p => p.Id == profile.Id)
                        .Select(p => p.VerifiedVersion)
                        .FirstOrDefaultAsync(cancellationToken);

                    return new PromotionExecutionResult(true, PromotionFailureReason.None, null, currentVersion, profile.Id);
                }

                _dbContext.Entry(vRequest).State = EntityState.Detached;
            }
            else
            {
                vRequest.RequestStatus = "Approved";
                vRequest.ReviewerAdminId = request.ReviewerAdminId;
                vRequest.DecidedAtUtc = now;
                vRequest.UpdatedAtUtc = now;
            }

            using var doc = JsonDocument.Parse(vRequest.Snapshot.SnapshotDataPayload);
            var root = doc.RootElement;

            var licenseNumber = root.TryGetProperty("licenseNumber", out var ln) ? ln.GetString() : null;
            var licenseType = root.TryGetProperty("licenseType", out var lt) ? lt.GetString() : null;
            var issueDateStr = root.TryGetProperty("issueDate", out var id) ? id.GetString() : null;
            var expiryDateStr = root.TryGetProperty("expiryDate", out var ed) ? ed.GetString() : null;
            var issuingAuthority = root.TryGetProperty("issuingAuthority", out var ia) ? ia.GetString() : null;

            DateOnly? issueDate = DateOnly.TryParse(issueDateStr, out var parsedIssue) ? parsedIssue : null;
            DateOnly? expiryDate = DateOnly.TryParse(expiryDateStr, out var parsedExpiry) ? parsedExpiry : null;

            var driverProfile = await _dbContext.DriverProfiles
                .FirstOrDefaultAsync(d => d.UserProfileId == profile.Id, cancellationToken);

            if (driverProfile is null)
            {
                driverProfile = new DriverProfile(profile.Id);
                _dbContext.DriverProfiles.Add(driverProfile);
            }

            driverProfile.DriverLicenseNumber = licenseNumber;
            driverProfile.LicenseType = licenseType;
            driverProfile.LicenseIssueDate = issueDate;
            driverProfile.LicenseExpiryDate = expiryDate;
            driverProfile.LicenseIssuingAuthority = issuingAuthority;
            driverProfile.IsDriverLicenseApproved = true;
            driverProfile.ApprovedLicenseSnapshotId = vRequest.SnapshotId;
            driverProfile.OfficialLicenseVersion = driverProfile.OfficialLicenseVersion + 1;
            driverProfile.UpdatedAtUtc = now;

            var draft = await _dbContext.DriverLicenseDrafts
                .FirstOrDefaultAsync(d => d.UserProfileId == profile.Id, cancellationToken);
            if (draft is not null)
            {
                draft.DraftStatus = "Approved";
                draft.UpdatedAtUtc = now;
                draft.ConcurrencyVersion++;
            }

            await _dbContext.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            if (_finalDriverVerificationCoordinator is not null && profile.AccountType == UserAccountType.Driver)
            {
                var finalResult = await _finalDriverVerificationCoordinator.EvaluateAndPromoteDriverAsync(
                    new FinalDriverVerificationRequest(profile.UserId, profile.Id, now),
                    cancellationToken);

                if (finalResult.IsTransientFailure)
                {
                    return new PromotionExecutionResult(
                        false,
                        PromotionFailureReason.TransientError,
                        finalResult.ErrorMessage ?? "Transient failure evaluating final driver verification.",
                        profile.VerifiedVersion,
                        profile.Id);
                }
            }

            var updatedVersion = await _dbContext.UserProfiles
                .AsNoTracking()
                .Where(p => p.Id == profile.Id)
                .Select(p => p.VerifiedVersion)
                .FirstOrDefaultAsync(cancellationToken);

            return new PromotionExecutionResult(true, PromotionFailureReason.None, null, updatedVersion, profile.Id);
        }
        catch (Exception ex)
        {
            await transaction.RollbackAsync(cancellationToken);
            _logger.LogError(ex, "Failed to promote driver license for request {RequestId}", request.VerificationRequestId);
            return new PromotionExecutionResult(false, PromotionFailureReason.DatabaseError, ex.Message);
        }
    }
}

