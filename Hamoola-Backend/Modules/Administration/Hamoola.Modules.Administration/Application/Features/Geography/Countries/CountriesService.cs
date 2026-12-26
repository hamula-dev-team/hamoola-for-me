using System.Text.RegularExpressions;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Geography.Shared;
using Hamoola.Modules.Administration.Domain.Geography;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Administration.Application.Features.Geography.Countries;

/// <summary>Handles Country catalog queries and commands with hierarchy labels, verification metadata, and optimistic concurrency.</summary>
internal sealed partial class CountriesService(
    IAdministrationDbContext db,
    GeographyAccessGuard accessGuard,
    CatalogMutationSupport mutationSupport,
    TimeProvider timeProvider)
{
    public const string CatalogKey = "COUNTRIES";

    [GeneratedRegex("^[A-Z]{2}$")]
    private static partial Regex Iso2Regex();

    [GeneratedRegex("^[A-Z]{3}$")]
    private static partial Regex Iso3Regex();

    public async Task<Result<GeographyVersionsDto>> GetVersionsAsync(CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<GeographyVersionsDto>.Failure(accessErr);
        }

        var map = await db.CatalogVersions
            .AsNoTracking()
            .Where(v => v.CatalogKey == CatalogKey
                     || v.CatalogKey == "REGIONS"
                     || v.CatalogKey == "CITIES"
                     || v.CatalogKey == "DISTRICTS"
                     || v.CatalogKey == "LOGISTICS_HUBS"
                     || v.CatalogKey == "LOGISTICS_HUB_ACCESS_POINTS")
            .ToDictionaryAsync(v => v.CatalogKey, v => v.CurrentVersion, ct);

        return Result<GeographyVersionsDto>.Success(new GeographyVersionsDto(
            Countries: map.GetValueOrDefault(CatalogKey, 1),
            Regions: map.GetValueOrDefault("REGIONS", 1),
            Cities: map.GetValueOrDefault("CITIES", 1),
            Districts: map.GetValueOrDefault("DISTRICTS", 1),
            LogisticsHubs: map.GetValueOrDefault("LOGISTICS_HUBS", 1),
            LogisticsHubAccessPoints: map.GetValueOrDefault("LOGISTICS_HUB_ACCESS_POINTS", 1)));
    }

    public async Task<Result<IReadOnlyList<CountryDto>>> ListAsync(CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<IReadOnlyList<CountryDto>>.Failure(accessErr);
        }

        var items = await db.Countries
            .AsNoTracking()
            .OrderBy(c => c.SortOrder)
            .ThenBy(c => c.NameAr)
            .Select(c => new CountryDto(
                c.CountryId,
                c.IsoAlpha2,
                c.IsoAlpha3,
                c.DialCode,
                c.NameAr,
                c.NameEn,
                c.SortOrder,
                c.IsActive,
                db.Regions.Count(r => r.CountryId == c.CountryId),
                db.Cities.Count(city =>
                    city.IsActive &&
                    db.Regions.Any(r => r.RegionId == city.RegionId && r.CountryId == c.CountryId)),
                c.RowVersion.ToString(),
                c.PrimaryRegionLabelAr,
                c.PrimaryRegionLabelEn,
                c.SecondaryRegionLabelAr,
                c.SecondaryRegionLabelEn,
                c.BoundaryQuality,
                c.BoundaryImportBatchId,
                c.DataSource,
                c.VerificationStatus,
                c.VerificationNotes))
            .ToListAsync(ct);

        return Result<IReadOnlyList<CountryDto>>.Success(items);
    }

    public async Task<Result<CountryDto>> CreateAsync(CountryUpsertRequest request, CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<CountryDto>.Failure(accessErr);
        }

        if (ValidateInput(request) is { } validationErr)
        {
            return Result<CountryDto>.Failure(validationErr);
        }

        var iso2 = request.IsoAlpha2.Trim().ToUpperInvariant();
        var iso3 = request.IsoAlpha3.Trim().ToUpperInvariant();

        if (await db.Countries.AsNoTracking().AnyAsync(c => c.IsoAlpha2 == iso2 || c.IsoAlpha3 == iso3, ct))
        {
            return Result<CountryDto>.Failure(
                new DomainError("Administration.Geography.Countries.DuplicateIso", ErrorKind.Conflict));
        }

        var nowUtc = timeProvider.GetUtcNow();
        var country = Country.Create(
            iso2,
            iso3,
            request.DialCode,
            request.NameAr,
            request.NameEn,
            request.SortOrder,
            nowUtc,
            primaryRegionLabelAr: string.IsNullOrWhiteSpace(request.PrimaryRegionLabelAr) ? "المنطقة الإدارية" : request.PrimaryRegionLabelAr,
            primaryRegionLabelEn: string.IsNullOrWhiteSpace(request.PrimaryRegionLabelEn) ? "Administrative Region" : request.PrimaryRegionLabelEn,
            secondaryRegionLabelAr: request.SecondaryRegionLabelAr,
            secondaryRegionLabelEn: request.SecondaryRegionLabelEn,
            dataSource: string.IsNullOrWhiteSpace(request.DataSource) ? "Manual" : request.DataSource,
            verificationStatus: string.IsNullOrWhiteSpace(request.VerificationStatus) ? "NeedsReview" : request.VerificationStatus,
            verificationNotes: request.VerificationNotes);

        db.Countries.Add(country);
        await mutationSupport.BumpVersionAndAuditAsync(
            CatalogKey,
            "Country",
            country.CountryId,
            "COUNTRY_CREATED",
            $"Created country {country.IsoAlpha2} ({country.NameEn})",
            previousState: null,
            newState: new { country.IsoAlpha2, country.IsoAlpha3, country.DialCode, country.NameAr, country.NameEn, country.IsActive },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (CatalogMutationSupport.IsUniqueViolation(ex))
        {
            return Result<CountryDto>.Failure(
                new DomainError("Administration.Geography.Countries.DuplicateIso", ErrorKind.Conflict));
        }

        return Result<CountryDto>.Success(ToDto(country, 0, 0));
    }

    public async Task<Result<CountryDto>> UpdateAsync(
        Guid countryId,
        CountryUpsertRequest request,
        CancellationToken ct)
    {
        if (accessGuard.EnsureAuthorized() is { } accessErr)
        {
            return Result<CountryDto>.Failure(accessErr);
        }

        if (ValidateInput(request) is { } validationErr)
        {
            return Result<CountryDto>.Failure(validationErr);
        }

        var country = await db.Countries.FirstOrDefaultAsync(c => c.CountryId == countryId, ct);
        if (country is null)
        {
            return Result<CountryDto>.Failure(
                new DomainError("Administration.Geography.Countries.NotFound", ErrorKind.NotFound));
        }

        if (mutationSupport.ApplyExpectedRowVersion(country, request.RowVersion) is { } versionErr)
        {
            return Result<CountryDto>.Failure(versionErr);
        }

        var iso2 = request.IsoAlpha2.Trim().ToUpperInvariant();
        var iso3 = request.IsoAlpha3.Trim().ToUpperInvariant();
        var duplicate = await db.Countries.AsNoTracking()
            .AnyAsync(c => c.CountryId != countryId && (c.IsoAlpha2 == iso2 || c.IsoAlpha3 == iso3), ct);
        if (duplicate)
        {
            return Result<CountryDto>.Failure(
                new DomainError("Administration.Geography.Countries.DuplicateIsoOther", ErrorKind.Conflict));
        }

        var previousState = new { country.IsoAlpha2, country.IsoAlpha3, country.DialCode, country.NameAr, country.NameEn, country.SortOrder, country.VerificationStatus };
        var nowUtc = timeProvider.GetUtcNow();
        country.Update(
            iso2,
            iso3,
            request.DialCode,
            request.NameAr,
            request.NameEn,
            request.SortOrder,
            nowUtc,
            request.PrimaryRegionLabelAr,
            request.PrimaryRegionLabelEn,
            request.SecondaryRegionLabelAr,
            request.SecondaryRegionLabelEn,
            request.DataSource,
            request.VerificationStatus,
            request.VerificationNotes);

        await mutationSupport.BumpVersionAndAuditAsync(
            CatalogKey,
            "Country",
            country.CountryId,
            "COUNTRY_UPDATED",
            $"Updated country {country.IsoAlpha2} ({country.NameEn})",
            previousState,
            new { country.IsoAlpha2, country.IsoAlpha3, country.DialCode, country.NameAr, country.NameEn, country.SortOrder, country.VerificationStatus },
            nowUtc,
            ct);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result<CountryDto>.Failure(CatalogMutationSupport.ConcurrencyConflict());
        }
        catch (DbUpdateException ex) when (CatalogMutationSupport.IsUniqueViolation(ex))
        {
            return Result<CountryDto>.Failure(
                new DomainError("Administration.Geography.Countries.DuplicateIsoOther", ErrorKind.Conflict));
        }

        var counts = await db.Countries.AsNoTracking()
            .Where(c => c.CountryId == countryId)
            .Select(c => new
            {
                RegionsCount = db.Regions.Count(r => r.CountryId == c.CountryId),
                ActiveCitiesCount = db.Cities.Count(city =>
                    city.IsActive &&
                    db.Regions.Any(r => r.RegionId == city.RegionId && r.CountryId == c.CountryId)),
            })
            .FirstAsync(ct);

        return Result<CountryDto>.Success(ToDto(country, counts.RegionsCount, counts.ActiveCitiesCount));
    }

    private static CountryDto ToDto(Country country, int regionsCount, int activeCitiesCount) => new(
        country.CountryId,
        country.IsoAlpha2,
        country.IsoAlpha3,
        country.DialCode,
        country.NameAr,
        country.NameEn,
        country.SortOrder,
        country.IsActive,
        regionsCount,
        activeCitiesCount,
        country.RowVersion.ToString(),
        country.PrimaryRegionLabelAr,
        country.PrimaryRegionLabelEn,
        country.SecondaryRegionLabelAr,
        country.SecondaryRegionLabelEn,
        country.BoundaryQuality,
        country.BoundaryImportBatchId,
        country.DataSource,
        country.VerificationStatus,
        country.VerificationNotes);

    private static DomainError? ValidateInput(CountryUpsertRequest request)
    {
        var iso2 = request.IsoAlpha2?.Trim().ToUpperInvariant() ?? string.Empty;
        var iso3 = request.IsoAlpha3?.Trim().ToUpperInvariant() ?? string.Empty;
        if (!Iso2Regex().IsMatch(iso2) || !Iso3Regex().IsMatch(iso3))
        {
            return new DomainError("Administration.Geography.Countries.InvalidIso", ErrorKind.Unprocessable);
        }

        if (string.IsNullOrWhiteSpace(request.DialCode)
            || string.IsNullOrWhiteSpace(request.NameAr)
            || string.IsNullOrWhiteSpace(request.NameEn))
        {
            return new DomainError("Administration.Geography.Countries.RequiredFields", ErrorKind.Unprocessable);
        }

        var hasSecAr = !string.IsNullOrWhiteSpace(request.SecondaryRegionLabelAr);
        var hasSecEn = !string.IsNullOrWhiteSpace(request.SecondaryRegionLabelEn);
        if (hasSecAr != hasSecEn)
        {
            return new DomainError("Administration.Geography.Countries.SecondaryLabelPair", ErrorKind.Unprocessable);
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
