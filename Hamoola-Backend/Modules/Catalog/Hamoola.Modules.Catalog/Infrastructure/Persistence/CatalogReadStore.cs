using Dapper;
using Hamoola.Modules.Catalog.Application.Abstractions;
using Hamoola.Modules.Catalog.Application.Contracts;
using Hamoola.Modules.Catalog.Application.Features.LicenseCompatibilities;
using Hamoola.Modules.Catalog.Application.Features.Nationalities;
using Hamoola.Modules.Catalog.Application.Features.VehicleBodyTypes;
using Hamoola.Modules.Catalog.Application.Features.VehicleUnitTypes;
using Hamoola.Modules.Catalog.Domain.Entities;
using Hamoola.Modules.Catalog.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Hamoola.Modules.Catalog.Infrastructure.Persistence;

/// <summary>
/// Implements Catalog reference reads via EF Core NoTracking projections and cross-module scalar checks via Dapper.
/// </summary>
internal sealed class CatalogReadStore(
    CatalogDbContext dbContext,
    NpgsqlDataSource dataSource) : ICatalogQueries, ICatalogReader
{
    public async Task<IReadOnlyList<NationalityDto>> GetNationalitiesAsync(
        bool includeInactive,
        CancellationToken cancellationToken)
    {
        var query = dbContext.Set<ArabNationality>().AsNoTracking();
        if (!includeInactive)
        {
            query = query.Where(x => x.IsActive);
        }

        return await query
            .OrderBy(x => x.Code)
            .Select(x => new NationalityDto(x.Code, x.NameAr, x.NameEn, x.IsActive))
            .ToListAsync(cancellationToken);
    }

    public async Task<NationalityDto?> GetNationalityByCodeAsync(
        string code,
        CancellationToken cancellationToken)
    {
        return await dbContext.Set<ArabNationality>()
            .AsNoTracking()
            .Where(x => x.Code == code)
            .Select(x => new NationalityDto(x.Code, x.NameAr, x.NameEn, x.IsActive))
            .FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<VehicleUnitTypeDto>> GetVehicleUnitTypesAsync(
        bool includeInactive,
        CancellationToken cancellationToken)
    {
        var query = dbContext.Set<VehicleUnitType>().AsNoTracking();
        if (!includeInactive)
        {
            query = query.Where(x => x.IsActive);
        }

        return await query
            .OrderBy(x => x.Code)
            .Select(x => new VehicleUnitTypeDto(x.Code, x.NameAr, x.NameEn, x.IsActive))
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<VehicleBodyTypeDto>> GetVehicleBodyTypesAsync(
        bool includeInactive,
        CancellationToken cancellationToken)
    {
        var query = dbContext.Set<VehicleBodyType>().AsNoTracking();
        if (!includeInactive)
        {
            query = query.Where(x => x.IsActive);
        }

        return await query
            .OrderBy(x => x.Code)
            .Select(x => new VehicleBodyTypeDto(x.Code, x.NameAr, x.NameEn, x.IsActive))
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<LicenseCompatibilityDto>> GetLicenseCompatibilitiesAsync(
        LicenseCategory? licenseCategory,
        bool includeInactive,
        CancellationToken cancellationToken)
    {
        var query = dbContext.Set<LicenseVehicleCompatibility>().AsNoTracking();

        if (!includeInactive)
        {
            query = query.Where(x => x.IsActive);
        }

        if (licenseCategory is { } category)
        {
            query = query.Where(x => x.LicenseCategory == category);
        }

        var rows = await query
            .OrderBy(x => x.LicenseCategory)
            .ThenBy(x => x.TransportUnitType)
            .Select(x => new
            {
                x.LicenseCategory,
                x.TransportUnitType,
                UnitNameAr = x.UnitType != null ? x.UnitType.NameAr : string.Empty,
                UnitNameEn = x.UnitType != null ? x.UnitType.NameEn : string.Empty,
                x.IsActive,
                x.NotesAr
            })
            .ToListAsync(cancellationToken);

        return rows
            .Select(x => new LicenseCompatibilityDto(
                LicenseCategoryCodec.ToDatabaseValue(x.LicenseCategory),
                x.TransportUnitType,
                x.UnitNameAr,
                x.UnitNameEn,
                x.IsActive,
                x.NotesAr))
            .ToList();
    }

    public async Task<bool> CheckLicenseCompatibilityAsync(
        LicenseCategory licenseCategory,
        string transportUnitTypeCode,
        CancellationToken cancellationToken)
    {
        return await IsLicenseCompatibleWithUnitTypeAsync(
            LicenseCategoryCodec.ToDatabaseValue(licenseCategory),
            transportUnitTypeCode,
            cancellationToken);
    }

    public Task<bool> IsActiveNationalityAsync(string nationalityCode, CancellationToken cancellationToken)
        => ExistsActiveCodeAsync(
            "SELECT EXISTS (SELECT 1 FROM catalog.arab_nationalities WHERE code = @Code AND is_active = TRUE);",
            nationalityCode,
            cancellationToken);

    public Task<bool> IsActiveVehicleUnitTypeAsync(string transportUnitTypeCode, CancellationToken cancellationToken)
        => ExistsActiveCodeAsync(
            "SELECT EXISTS (SELECT 1 FROM catalog.vehicle_unit_types WHERE code = @Code AND is_active = TRUE);",
            transportUnitTypeCode,
            cancellationToken);

    public Task<bool> IsActiveVehicleBodyTypeAsync(string bodyTypeCode, CancellationToken cancellationToken)
        => ExistsActiveCodeAsync(
            "SELECT EXISTS (SELECT 1 FROM catalog.vehicle_body_types WHERE code = @Code AND is_active = TRUE);",
            bodyTypeCode,
            cancellationToken);

    private async Task<bool> ExistsActiveCodeAsync(string sql, string code, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(code))
        {
            return false;
        }

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        return await conn.ExecuteScalarAsync<bool>(
            new CommandDefinition(sql, new { Code = code.Trim().ToUpperInvariant() }, cancellationToken: cancellationToken));
    }

    public async Task<bool> IsLicenseCompatibleWithUnitTypeAsync(
        string licenseCategory,
        string transportUnitTypeCode,
        CancellationToken cancellationToken)
    {
        const string sql = """
            SELECT EXISTS (
                SELECT 1
                FROM catalog.license_vehicle_compatibilities
                WHERE license_category = @Category
                  AND transport_unit_type = @UnitType
                  AND is_active = TRUE
            );
            """;

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        return await conn.ExecuteScalarAsync<bool>(
            new CommandDefinition(
                sql,
                new
                {
                    Category = licenseCategory.Trim().ToUpperInvariant(),
                    UnitType = transportUnitTypeCode.Trim().ToUpperInvariant()
                },
                cancellationToken: cancellationToken));
    }
}
