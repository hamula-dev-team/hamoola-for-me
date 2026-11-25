using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.TransportResources.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.TransportResources.Infrastructure;

/// <summary>
/// Reads the driver's approved vehicles and active compatible combinations from TransportResources.
/// Supports 1:N vehicles per driver (Q1) and operational expiry checks (Q3).
/// </summary>
public sealed class DriverVehicleVerificationStatusReader : IDriverVehicleVerificationStatusReader
{
    private readonly TransportResourcesDbContext _dbContext;
    private readonly TimeProvider _timeProvider;

    public DriverVehicleVerificationStatusReader(
        TransportResourcesDbContext dbContext,
        TimeProvider? timeProvider = null)
    {
        _dbContext = dbContext;
        _timeProvider = timeProvider ?? TimeProvider.System;
    }

    public async Task<DriverVehicleVerificationStatusResult> GetDriverVehicleVerificationStatusAsync(
        Guid userId,
        Guid userProfileId,
        CancellationToken cancellationToken = default)
    {
        var todayUtc = DateOnly.FromDateTime(_timeProvider.GetUtcNow().UtcDateTime);

        var integratedVehicles = await _dbContext.Vehicles
            .AsNoTracking()
            .Where(v => (v.OwnerUserProfileId == userProfileId || v.OwnerUserId == userId)
                     && v.UnitRole == VehicleUnitRole.Integrated
                     && v.IsApproved
                     && v.IsActive)
            .Select(v => new { v.RegistrationExpiryDate })
            .ToListAsync(cancellationToken);

        var activeCombinations = await _dbContext.VehicleCombinations
            .AsNoTracking()
            .Where(c => (c.OwnerUserProfileId == userProfileId || c.OwnerUserProfileId == userId)
                     && c.IsActive
                     && c.CompatibilityStatus == VehicleCombinationCompatibilityStatus.Compatible)
            .ToListAsync(cancellationToken);

        bool hasApprovedIntegrated = integratedVehicles.Count > 0;
        bool hasValidIntegrated = integratedVehicles.Any(v =>
            !v.RegistrationExpiryDate.HasValue || v.RegistrationExpiryDate.Value >= todayUtc);

        bool hasApprovedCombination = false;
        bool hasValidCombination = false;

        if (activeCombinations.Count > 0)
        {
            var partIds = activeCombinations
                .SelectMany(c => new[] { c.TractorVehicleId, c.TrailerVehicleId })
                .Distinct()
                .ToList();

            var parts = await _dbContext.Vehicles
                .AsNoTracking()
                .Where(v => partIds.Contains(v.Id))
                .ToDictionaryAsync(v => v.Id, cancellationToken);

            foreach (var combo in activeCombinations)
            {
                if (parts.TryGetValue(combo.TractorVehicleId, out var tractor) &&
                    parts.TryGetValue(combo.TrailerVehicleId, out var trailer) &&
                    tractor.IsApproved && trailer.IsApproved)
                {
                    hasApprovedCombination = true;

                    bool tractorValid = !tractor.RegistrationExpiryDate.HasValue || tractor.RegistrationExpiryDate.Value >= todayUtc;
                    bool trailerValid = !trailer.RegistrationExpiryDate.HasValue || trailer.RegistrationExpiryDate.Value >= todayUtc;
                    if (tractorValid && trailerValid)
                    {
                        hasValidCombination = true;
                        break;
                    }
                }
            }
        }

        return new DriverVehicleVerificationStatusResult(
            IsAvailable: true,
            IsVehicleApproved: hasApprovedIntegrated || hasApprovedCombination,
            ErrorMessage: null,
            HasValidOperationalVehicle: hasValidIntegrated || hasValidCombination);
    }
}
