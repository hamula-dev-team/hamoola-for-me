using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.TransportResources.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.TransportResources.Infrastructure.Coordinators;

public sealed class VehicleCombinationCompatibilityCoordinator : IVehicleCombinationCompatibilityCoordinator
{
    private readonly TransportResourcesDbContext _dbContext;
    private readonly IFinalDriverVerificationCoordinator? _finalDriverCoordinator;

    public VehicleCombinationCompatibilityCoordinator(
        TransportResourcesDbContext dbContext,
        IFinalDriverVerificationCoordinator? finalDriverCoordinator = null)
    {
        _dbContext = dbContext;
        _finalDriverCoordinator = finalDriverCoordinator;
    }

    public async Task<VehicleCombinationCompatibilityResult> RecordCompatibilityDecisionAsync(
        VehicleCombinationCompatibilityRequest request,
        CancellationToken cancellationToken = default)
    {
        var combo = await _dbContext.VehicleCombinations
            .FirstOrDefaultAsync(c => c.Id == request.VehicleCombinationId, cancellationToken);

        if (combo is null)
        {
            return new VehicleCombinationCompatibilityResult(false, false, $"VehicleCombination {request.VehicleCombinationId} not found.");
        }

        var tractor = await _dbContext.Vehicles.FirstOrDefaultAsync(v => v.Id == combo.TractorVehicleId, cancellationToken);
        var trailer = await _dbContext.Vehicles.FirstOrDefaultAsync(v => v.Id == combo.TrailerVehicleId, cancellationToken);

        if (tractor is null || trailer is null)
        {
            return new VehicleCombinationCompatibilityResult(false, false, "Combination tractor or trailer record not found.");
        }

        combo.CompatibilityStatus = request.IsCompatible
            ? VehicleCombinationCompatibilityStatus.Compatible
            : VehicleCombinationCompatibilityStatus.Incompatible;
        combo.CompatibilityReviewedByAdminId = request.ReviewerAdminId;
        combo.CompatibilityReviewedAtUtc = request.ReviewedAtUtc;
        combo.CompatibilityNotes = request.Notes;
        combo.UpdatedAtUtc = request.ReviewedAtUtc;

        bool activated = false;
        if (request.IsCompatible && tractor.IsApproved && trailer.IsApproved)
        {
            // Deactivate replaced combination atomically if this was a partial replacement
            if (combo.ReplacedCombinationId.HasValue)
            {
                var oldCombo = await _dbContext.VehicleCombinations
                    .FirstOrDefaultAsync(c => c.Id == combo.ReplacedCombinationId.Value, cancellationToken);
                if (oldCombo is not null)
                {
                    oldCombo.IsActive = false;
                    oldCombo.ReplacedByCombinationId = combo.Id;
                    oldCombo.UpdatedAtUtc = request.ReviewedAtUtc;
                    combo.OfficialVersion = oldCombo.OfficialVersion + 1;
                }
            }
            else if (combo.OfficialVersion == 0)
            {
                combo.OfficialVersion = 1;
            }

            tractor.IsActive = true;
            trailer.IsActive = true;
            combo.IsActive = true;
            activated = true;
        }

        await _dbContext.SaveChangesAsync(cancellationToken);

        if (activated && _finalDriverCoordinator is not null)
        {
            await _finalDriverCoordinator.EvaluateAndPromoteDriverAsync(
                new FinalDriverVerificationRequest(tractor.OwnerUserId, combo.OwnerUserProfileId, request.ReviewedAtUtc),
                cancellationToken);
        }

        return new VehicleCombinationCompatibilityResult(true, activated, null);
    }
}

