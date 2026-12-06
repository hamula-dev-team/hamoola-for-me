using Hamoola.MerchantManagement.Application.Features.Commercial;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.UserManagement.Infrastructure.Commercial;

public sealed class CommercialActivityCatalogService(
    UserManagementDbContext dbContext,
    TimeProvider timeProvider) : ICommercialActivityCatalogService
{
    public async Task<IReadOnlyList<CommercialActivityDto>> GetEligibleActivitiesAsync(CancellationToken cancellationToken = default)
    {
        return await dbContext.CommercialActivityCatalog
            .AsNoTracking()
            .Where(x => x.IsActive && x.IsEligibleForMerchant)
            .OrderBy(x => x.Code)
            .Select(x => ToDto(x))
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<CommercialActivityDto>> GetAllAsync(CancellationToken cancellationToken = default)
    {
        return await dbContext.CommercialActivityCatalog
            .AsNoTracking()
            .OrderBy(x => x.Code)
            .Select(x => ToDto(x))
            .ToListAsync(cancellationToken);
    }

    public async Task<CommercialActivityDto> CreateAsync(CreateCommercialActivityRequest request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.Code) ||
            string.IsNullOrWhiteSpace(request.NameAr) ||
            string.IsNullOrWhiteSpace(request.NameEn) ||
            !Enum.IsDefined(request.Category))
        {
            throw new ArgumentException("Invalid commercial activity catalog entry.");
        }

        var normalizedCode = request.Code.Trim().ToUpperInvariant();
        var exists = await dbContext.CommercialActivityCatalog
            .AnyAsync(x => x.Code == normalizedCode, cancellationToken);
        if (exists)
        {
            throw new InvalidOperationException($"Commercial activity code '{normalizedCode}' already exists.");
        }

        var now = timeProvider.GetUtcNow();
        var entity = new CommercialActivityCatalog
        {
            Id = Guid.NewGuid(),
            Code = normalizedCode,
            NameAr = request.NameAr.Trim(),
            NameEn = request.NameEn.Trim(),
            Category = request.Category,
            IsEligibleForMerchant = request.IsEligibleForMerchant,
            IsActive = request.IsActive,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        dbContext.CommercialActivityCatalog.Add(entity);
        await dbContext.SaveChangesAsync(cancellationToken);
        return ToDto(entity);
    }

    public async Task<CommercialActivityDto?> UpdateAsync(Guid id, UpdateCommercialActivityRequest request, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(request.NameAr) ||
            string.IsNullOrWhiteSpace(request.NameEn) ||
            !Enum.IsDefined(request.Category))
        {
            throw new ArgumentException("Invalid commercial activity update payload.");
        }

        var entity = await dbContext.CommercialActivityCatalog.FirstOrDefaultAsync(x => x.Id == id, cancellationToken);
        if (entity is null)
        {
            return null;
        }

        entity.NameAr = request.NameAr.Trim();
        entity.NameEn = request.NameEn.Trim();
        entity.Category = request.Category;
        entity.IsEligibleForMerchant = request.IsEligibleForMerchant;
        entity.IsActive = request.IsActive;
        entity.UpdatedAtUtc = timeProvider.GetUtcNow();

        await dbContext.SaveChangesAsync(cancellationToken);
        return ToDto(entity);
    }

    private static CommercialActivityDto ToDto(CommercialActivityCatalog x) =>
        new(x.Id, x.Code, x.NameAr, x.NameEn, x.Category, x.IsEligibleForMerchant, x.IsActive);
}

