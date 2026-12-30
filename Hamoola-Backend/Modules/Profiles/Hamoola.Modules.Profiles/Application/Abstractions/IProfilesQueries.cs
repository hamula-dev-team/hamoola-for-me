using Hamoola.Modules.Profiles.Application.Features.Admin;

namespace Hamoola.Modules.Profiles.Application.Abstractions;

public interface IProfilesQueries
{
    Task<PagedProfilesResponseDto<AdminShipperListItemDto>> ListShippersPagedAsync(
        AdminShippersListFilter filter,
        DateOnly todayUtc,
        int alertDays,
        CancellationToken cancellationToken);

    Task<AdminShipperListItemDto?> GetShipperByIdAsync(
        Guid shipperId,
        DateOnly todayUtc,
        int alertDays,
        CancellationToken cancellationToken);

    Task<PagedProfilesResponseDto<AdminDriverListItemDto>> ListDriversPagedAsync(
        AdminDriversListFilter filter,
        DateOnly todayUtc,
        int alertDays,
        CancellationToken cancellationToken);

    Task<AdminDriverListItemDto?> GetDriverByIdAsync(
        Guid driverId,
        DateOnly todayUtc,
        int alertDays,
        CancellationToken cancellationToken);

    Task<PagedProfilesResponseDto<AdminPartnerListItemDto>> ListPartnersPagedAsync(
        AdminProfilesListFilter filter,
        DateOnly todayUtc,
        int alertDays,
        CancellationToken cancellationToken);

    Task<AdminPartnerListItemDto?> GetPartnerByIdAsync(
        Guid partnerId,
        DateOnly todayUtc,
        int alertDays,
        CancellationToken cancellationToken);

    Task<AdminProfilesSummaryDto> GetAdminSummaryAsync(
        DateOnly todayUtc,
        int alertDays,
        CancellationToken cancellationToken);

    Task<PagedProfilesResponseDto<AdminUnifiedProfileItemDto>> ListUnifiedDirectoryPagedAsync(
        AdminUnifiedDirectoryFilter filter,
        DateOnly todayUtc,
        int alertDays,
        CancellationToken cancellationToken);

    Task<StoredApprovedDocumentDto?> GetApprovedDocumentByIdAsync(Guid documentId, CancellationToken cancellationToken);
}
