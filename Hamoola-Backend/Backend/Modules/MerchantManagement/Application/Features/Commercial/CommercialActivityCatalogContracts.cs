using Hamoola.MerchantManagement.Domain.Enums;

namespace Hamoola.MerchantManagement.Application.Features.Commercial;

public sealed record CommercialActivityDto(
    Guid Id,
    string Code,
    string NameAr,
    string NameEn,
    CommercialActivityCategory Category,
    bool IsEligibleForMerchant,
    bool IsActive);

public sealed record CreateCommercialActivityRequest(
    string Code,
    string NameAr,
    string NameEn,
    CommercialActivityCategory Category,
    bool IsEligibleForMerchant = true,
    bool IsActive = true);

public sealed record UpdateCommercialActivityRequest(
    string NameAr,
    string NameEn,
    CommercialActivityCategory Category,
    bool IsEligibleForMerchant,
    bool IsActive);

public interface ICommercialActivityCatalogService
{
    Task<IReadOnlyList<CommercialActivityDto>> GetEligibleActivitiesAsync(CancellationToken cancellationToken = default);
    Task<IReadOnlyList<CommercialActivityDto>> GetAllAsync(CancellationToken cancellationToken = default);
    Task<CommercialActivityDto> CreateAsync(CreateCommercialActivityRequest request, CancellationToken cancellationToken = default);
    Task<CommercialActivityDto?> UpdateAsync(Guid id, UpdateCommercialActivityRequest request, CancellationToken cancellationToken = default);
}

