using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;
using Hamoola.Modules.Identity.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence;

internal sealed class IdentityCatalogAdminRepository(IdentityDbContext dbContext) : IIdentityCatalogAdminRepository
{
    public async Task<IReadOnlyList<AdminPortalCatalogItemDto>> ListPortalsAsync(CancellationToken cancellationToken)
    {
        var rows = await dbContext.Set<Portal>()
            .AsNoTracking()
            .OrderBy(x => x.Code)
            .Select(x => new
            {
                x.Code,
                x.NameAr,
                x.NameEn,
                x.PortalCategory,
                x.IsActive,
                x.RowVersion
            })
            .ToListAsync(cancellationToken);

        return rows.Select(x => new AdminPortalCatalogItemDto(
            x.Code,
            x.NameAr,
            x.NameEn,
            IdentityEnumCodec.ToDatabaseValue(x.PortalCategory),
            x.IsActive,
            RowVersionToken.Format(x.RowVersion))).ToList();
    }

    public async Task<Result> TogglePortalAsync(string portalCode, uint expectedRowVersion, CancellationToken cancellationToken)
    {
        var normalized = portalCode.Trim().ToUpperInvariant();
        if (string.Equals(normalized, "ADMIN_WEB", StringComparison.Ordinal))
        {
            return Result.Failure(DomainError.Forbidden(IdentityErrors.AdminPortalsCannotDisableAdmin));
        }

        var portal = await dbContext.Set<Portal>().FirstOrDefaultAsync(x => x.Code == normalized, cancellationToken);
        if (portal is null)
        {
            return Result.Failure(DomainError.NotFound(IdentityErrors.AdminPortalsNotFound));
        }

        if (portal.RowVersion != expectedRowVersion)
        {
            return Result.Failure(DomainError.Conflict("Common.Concurrency.Conflict"));
        }

        portal.ToggleActive();
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            return Result.Success();
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result.Failure(DomainError.Conflict("Common.Concurrency.Conflict"));
        }
    }

    public async Task<AdminPagedResult<AdminNationalityCatalogItemDto>> ListNationalitiesAsync(
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        var query = dbContext.Set<ArabNationality>().AsNoTracking();
        var totalCount = await query.CountAsync(cancellationToken);
        var rows = await query
            .OrderBy(x => x.Code)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(x => new { x.Code, x.NameAr, x.NameEn, x.IsActive, x.RowVersion })
            .ToListAsync(cancellationToken);

        var items = rows.Select(x => new AdminNationalityCatalogItemDto(
            x.Code,
            x.NameAr,
            x.NameEn,
            x.IsActive,
            RowVersionToken.Format(x.RowVersion))).ToList();

        return new AdminPagedResult<AdminNationalityCatalogItemDto>(items, page, pageSize, totalCount);
    }

    public async Task<Result<string>> CreateNationalityAsync(string code, string nameAr, string nameEn, CancellationToken cancellationToken)
    {
        var normalized = code.Trim().ToUpperInvariant();
        var exists = await dbContext.Set<ArabNationality>().AsNoTracking().AnyAsync(x => x.Code == normalized, cancellationToken);
        if (exists)
        {
            return Result.Failure<string>(DomainError.Conflict(IdentityErrors.AdminNationalitiesConflict));
        }

        var entity = ArabNationality.Create(normalized, nameAr, nameEn);
        dbContext.Set<ArabNationality>().Add(entity);
        await dbContext.SaveChangesAsync(cancellationToken);
        return Result.Success(entity.Code);
    }

    public async Task<Result> UpdateNationalityAsync(string code, uint expectedRowVersion, string nameAr, string nameEn, CancellationToken cancellationToken)
    {
        var normalized = code.Trim().ToUpperInvariant();
        var entity = await dbContext.Set<ArabNationality>().FirstOrDefaultAsync(x => x.Code == normalized, cancellationToken);
        if (entity is null)
        {
            return Result.Failure(DomainError.NotFound(IdentityErrors.AdminNationalitiesNotFound));
        }

        if (entity.RowVersion != expectedRowVersion)
        {
            return Result.Failure(DomainError.Conflict("Common.Concurrency.Conflict"));
        }

        entity.Update(nameAr, nameEn);
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            return Result.Success();
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result.Failure(DomainError.Conflict("Common.Concurrency.Conflict"));
        }
    }

    public async Task<Result> ToggleNationalityAsync(string code, uint expectedRowVersion, CancellationToken cancellationToken)
    {
        var normalized = code.Trim().ToUpperInvariant();
        var entity = await dbContext.Set<ArabNationality>().FirstOrDefaultAsync(x => x.Code == normalized, cancellationToken);
        if (entity is null)
        {
            return Result.Failure(DomainError.NotFound(IdentityErrors.AdminNationalitiesNotFound));
        }

        if (entity.RowVersion != expectedRowVersion)
        {
            return Result.Failure(DomainError.Conflict("Common.Concurrency.Conflict"));
        }

        entity.ToggleActive();
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
            return Result.Success();
        }
        catch (DbUpdateConcurrencyException)
        {
            return Result.Failure(DomainError.Conflict("Common.Concurrency.Conflict"));
        }
    }

    public async Task<AdminPagedResult<AdminTermsVersionItemDto>> ListTermsAsync(
        string? targetRole,
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        var query = dbContext.Set<TermsVersion>().AsNoTracking();
        if (!string.IsNullOrWhiteSpace(targetRole) && IdentityEnumCodec.TryParse<UserRole>(targetRole, out var parsedRole))
        {
            query = query.Where(x => x.TargetRole == parsedRole);
        }

        var totalCount = await query.CountAsync(cancellationToken);
        var items = await query
            .OrderByDescending(x => x.PublishedAt)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(x => new AdminTermsVersionItemDto(
                x.Id,
                IdentityEnumCodec.ToDatabaseValue(x.TargetRole),
                x.VersionCode,
                x.TitleAr,
                x.TitleEn,
                x.ContentAr,
                x.ContentEn,
                x.IsActive,
                x.PublishedAt))
            .ToListAsync(cancellationToken);

        return new AdminPagedResult<AdminTermsVersionItemDto>(items, page, pageSize, totalCount);
    }

    public async Task<Result<Guid>> PublishTermsAsync(
        string targetRole,
        string versionCode,
        string titleAr,
        string titleEn,
        string contentAr,
        string contentEn,
        Guid staffId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        if (!IdentityEnumCodec.TryParse<UserRole>(targetRole, out var role))
        {
            return Result.Failure<Guid>(DomainError.Validation(IdentityErrors.TermsGetActiveInvalidRole));
        }

        var trimmedVersion = versionCode.Trim();
        var duplicate = await dbContext.Set<TermsVersion>()
            .AsNoTracking()
            .AnyAsync(x => x.TargetRole == role && x.VersionCode == trimmedVersion, cancellationToken);
        if (duplicate)
        {
            return Result.Failure<Guid>(DomainError.Conflict(IdentityErrors.AdminTermsConflict));
        }

        await using var ownedTx = dbContext.Database.CurrentTransaction is null
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        try
        {
            var activeOnes = await dbContext.Set<TermsVersion>()
                .Where(x => x.TargetRole == role && x.IsActive)
                .ToListAsync(cancellationToken);

            foreach (var old in activeOnes)
            {
                old.Deactivate();
            }

            if (activeOnes.Count > 0)
            {
                await dbContext.SaveChangesAsync(cancellationToken);
            }

            var created = TermsVersion.CreateActive(role, trimmedVersion, titleAr, titleEn, contentAr, contentEn, staffId, nowUtc);
            dbContext.Set<TermsVersion>().Add(created);
            await dbContext.SaveChangesAsync(cancellationToken);

            if (ownedTx is not null) await ownedTx.CommitAsync(cancellationToken);
            return Result.Success(created.Id);
        }
        catch
        {
            if (ownedTx is not null) await ownedTx.RollbackAsync(cancellationToken);
            throw;
        }
    }
}
