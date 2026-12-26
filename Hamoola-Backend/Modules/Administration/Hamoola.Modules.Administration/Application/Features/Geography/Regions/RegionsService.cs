using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.Geography;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Regions;

/// <summary>Handles Level-1 &amp; optional Level-2 Administrative Region queries and commands under a Country.</summary>
internal sealed class RegionsService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    TimeProvider timeProvider)
{
    public const string CatalogKey = "REGIONS";

    public async Task<Result<IReadOnlyList<RegionDto>>> ListByCountryAsync(
        Guid countryId,
        short? adminLevel,
        Guid? parentRegionId,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<IReadOnlyList<RegionDto>>.Failure(accessErr);
        }

        var query = db.Regions.AsNoTracking().Where(r => r.CountryId == countryId);
        if (adminLevel.HasValue)
        {
            query = query.Where(r => r.AdminLevel == adminLevel.Value);
        }
        if (parentRegionId.HasValue)
        {
            query = query.Where(r => r.ParentRegionId == parentRegionId.Value);
        }

        var items = await query
            .OrderBy(r => r.AdminLevel)
            .ThenBy(r => r.SortOrder)
            .ThenBy(r => r.NameAr)
            .Select(r => new RegionDto(
                r.RegionId,
                r.CountryId,
                r.NameAr,
                r.NameEn,
                r.SortOrder,
                r.IsActive,
                db.Cities.Count(c => c.RegionId == r.RegionId && c.IsActive),
                r.RowVersion.ToString(),
                r.ParentRegionId,
                r.AdminLevel,
                r.ParentAdminLevel,
                r.BoundaryQuality,
                r.BoundaryImportBatchId,
                r.DataSource,
                r.VerificationStatus,
                r.VerificationNotes,
                db.Regions.Count(sub => sub.ParentRegionId == r.RegionId),
                db.LogisticsHubs.Count(h => h.RegionId == r.RegionId && h.IsActive)))
            .ToListAsync(ct);

        return Result<IReadOnlyList<RegionDto>>.Success(items);
    }

    public async Task<Result<RegionDto>> CreateAsync(RegionUpsertRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<RegionDto>.Failure(accessErr);
        }

        if (ValidateInput(request) is { } validationErr)
        {
            return Result<RegionDto>.Failure(validationErr);
        }

        var country = await db.Countries.AsNoTracking().FirstOrDefaultAsync(c => c.CountryId == request.CountryId, ct);
        if (country is null)
        {
            return Result<RegionDto>.Failure(
                new DomainError("Administration.Geography.Countries.NotFound", ErrorKind.NotFound));
        }

        if (await ValidateParentHierarchyAsync(null, country, request.ParentRegionId, ct) is { } hierarchyErr)
        {
            return Result<RegionDto>.Failure(hierarchyErr);
        }

        var nowUtc = timeProvider.GetUtcNow();
        var region = Region.Create(
            request.CountryId,
            request.NameAr,
            request.NameEn,
            request.SortOrder,
            nowUtc,
            parentRegionId: request.ParentRegionId,
            dataSource: string.IsNullOrWhiteSpace(request.DataSource) ? "Manual" : request.DataSource,
            verificationStatus: string.IsNullOrWhiteSpace(request.VerificationStatus) ? "NeedsReview" : request.VerificationStatus,
            verificationNotes: request.VerificationNotes);

        db.Regions.Add(region);
        await mutationSupport.BumpVersionAndAuditAsync(
            CatalogKey,
            "Region",
            region.RegionId,
            "REGION_CREATED",
            $"Created L{region.AdminLevel} region {region.NameEn}",
            previousState: null,
            newState: new { region.CountryId, region.ParentRegionId, region.AdminLevel, region.NameAr, region.NameEn, region.SortOrder, region.IsActive },
            nowUtc,
            ct);

        await db.SaveChangesAsync(ct);

        return Result<RegionDto>.Success(ToDto(region, 0, 0, 0));
    }

    public async Task<Result<RegionDto>> UpdateAsync(Guid regionId, RegionUpsertRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<RegionDto>.Failure(accessErr);
        }

        if (ValidateInput(request) is { } validationErr)
        {
            return Result<RegionDto>.Failure(validationErr);
        }

        var region = await db.Regions.FirstOrDefaultAsync(r => r.RegionId == regionId, ct);
        if (region is null)
        {
            return Result<RegionDto>.Failure(
                new DomainError("Administration.Geography.Regions.NotFound", ErrorKind.NotFound));
        }

        if (mutationSupport.ApplyExpectedRowVersion(region, request.RowVersion) is { } versionErr)
        {
            return Result<RegionDto>.Failure(versionErr);
        }

        var updateCountry = await db.Countries.AsNoTracking().FirstOrDefaultAsync(c => c.CountryId == request.CountryId, ct);
        if (updateCountry is null)
        {
            return Result<RegionDto>.Failure(
                new DomainError("Administration.Geography.Countries.NotFound", ErrorKind.NotFound));
        }

        if (await ValidateParentHierarchyAsync(region, updateCountry, request.ParentRegionId, ct) is { } hierarchyErr)
        {
            return Result<RegionDto>.Failure(hierarchyErr);
        }

        var previousState = new { region.CountryId, region.ParentRegionId, region.AdminLevel, region.NameAr, region.NameEn, region.SortOrder, region.VerificationStatus };
        var nowUtc = timeProvider.GetUtcNow();
        region.Update(
            request.CountryId,
            request.NameAr,
            request.NameEn,
            request.SortOrder,
            nowUtc,
            request.ParentRegionId,
            request.DataSource,
            request.VerificationStatus,
            request.VerificationNotes);

        await mutationSupport.BumpVersionAndAuditAsync(
            CatalogKey,
            "Region",
            region.RegionId,
            "REGION_UPDATED",
            $"Updated L{region.AdminLevel} region {region.NameEn}",
            previousState,
            new { region.CountryId, region.ParentRegionId, region.AdminLevel, region.NameAr, region.NameEn, region.SortOrder, region.VerificationStatus },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<RegionDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }

        var activeCitiesCount = await db.Cities.AsNoTracking()
            .CountAsync(c => c.RegionId == region.RegionId && c.IsActive, ct);
        var subRegionsCount = await db.Regions.AsNoTracking()
            .CountAsync(sub => sub.ParentRegionId == region.RegionId, ct);
        var activeHubsCount = await db.LogisticsHubs.AsNoTracking()
            .CountAsync(h => h.RegionId == region.RegionId && h.IsActive, ct);

        return Result<RegionDto>.Success(ToDto(region, activeCitiesCount, subRegionsCount, activeHubsCount));
    }

    private async Task<DomainError?> ValidateParentHierarchyAsync(
        Region? existingRegion,
        Country country,
        Guid? parentRegionId,
        CancellationToken ct)
    {
        var countryId = country.CountryId;
        if (existingRegion is not null)
        {
            var hasChildren = await db.Regions.AsNoTracking().AnyAsync(r => r.ParentRegionId == existingRegion.RegionId, ct);
            if (hasChildren && (parentRegionId.HasValue || existingRegion.CountryId != countryId))
            {
                return new DomainError("Administration.Geography.Regions.ParentWithChildrenLocked", ErrorKind.Unprocessable);
            }
        }

        if (!parentRegionId.HasValue)
        {
            return null;
        }

        if (string.IsNullOrWhiteSpace(country.SecondaryRegionLabelAr)
            || string.IsNullOrWhiteSpace(country.SecondaryRegionLabelEn))
        {
            return new DomainError("Administration.Geography.Regions.SecondaryLevelDisabled", ErrorKind.Unprocessable);
        }

        if (existingRegion is not null && parentRegionId.Value == existingRegion.RegionId)
        {
            return new DomainError("Administration.Geography.Regions.SelfParentInvalid", ErrorKind.Unprocessable);
        }

        var parent = await db.Regions.AsNoTracking().FirstOrDefaultAsync(r => r.RegionId == parentRegionId.Value, ct);
        if (parent is null)
        {
            return new DomainError("Administration.Geography.Regions.ParentNotFound", ErrorKind.NotFound);
        }

        if (parent.CountryId != countryId)
        {
            return new DomainError("Administration.Geography.Regions.ParentCrossCountry", ErrorKind.Unprocessable);
        }

        if (parent.AdminLevel != 1)
        {
            return new DomainError("Administration.Geography.Regions.MaxTwoLevels", ErrorKind.Unprocessable);
        }

        return null;
    }

    private static RegionDto ToDto(Region region, int activeCitiesCount, int subRegionsCount, int activeHubsCount) => new(
        region.RegionId,
        region.CountryId,
        region.NameAr,
        region.NameEn,
        region.SortOrder,
        region.IsActive,
        activeCitiesCount,
        region.RowVersion.ToString(),
        region.ParentRegionId,
        region.AdminLevel,
        region.ParentAdminLevel,
        region.BoundaryQuality,
        region.BoundaryImportBatchId,
        region.DataSource,
        region.VerificationStatus,
        region.VerificationNotes,
        subRegionsCount,
        activeHubsCount);

    private static DomainError? ValidateInput(RegionUpsertRequest request)
    {
        if (request.CountryId == Guid.Empty)
        {
            return new DomainError("Administration.Geography.Regions.CountryRequired", ErrorKind.Unprocessable);
        }

        if (string.IsNullOrWhiteSpace(request.NameAr) || string.IsNullOrWhiteSpace(request.NameEn))
        {
            return new DomainError("Administration.Geography.Regions.RequiredNames", ErrorKind.Unprocessable);
        }

        if (!string.IsNullOrWhiteSpace(request.DataSource)
            && !GeographyGovernanceConstants.DataSources.Contains(request.DataSource.Trim()))
        {
            return new DomainError("Administration.Geography.InvalidGovernanceValue", ErrorKind.Validation);
        }

        if (!string.IsNullOrWhiteSpace(request.VerificationStatus)
            && !GeographyGovernanceConstants.VerificationStatuses.Contains(request.VerificationStatus.Trim()))
        {
            return new DomainError("Administration.Geography.InvalidGovernanceValue", ErrorKind.Validation);
        }

        return null;
    }
}
