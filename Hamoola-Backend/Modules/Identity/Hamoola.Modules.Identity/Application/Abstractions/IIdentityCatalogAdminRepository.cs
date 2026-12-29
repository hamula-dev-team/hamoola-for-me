using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Identity.Application.Abstractions;

public sealed record AdminPortalCatalogItemDto(
    string Code,
    string NameAr,
    string NameEn,
    string PortalCategory,
    bool IsActive,
    string RowVersion);

public sealed record AdminNationalityCatalogItemDto(
    string Code,
    string NameAr,
    string NameEn,
    bool IsActive,
    string RowVersion);

public sealed record AdminTermsVersionItemDto(
    Guid Id,
    string TargetRole,
    string VersionCode,
    string TitleAr,
    string TitleEn,
    string ContentAr,
    string ContentEn,
    bool IsActive,
    DateTimeOffset PublishedAt);

/// <summary>ISP-segregated repository for AdminWeb portals, nationalities, and terms catalogs.</summary>
public interface IIdentityCatalogAdminRepository
{
    Task<IReadOnlyList<AdminPortalCatalogItemDto>> ListPortalsAsync(CancellationToken cancellationToken);
    Task<Result> TogglePortalAsync(string portalCode, uint expectedRowVersion, CancellationToken cancellationToken);

    Task<AdminPagedResult<AdminNationalityCatalogItemDto>> ListNationalitiesAsync(
        int page,
        int pageSize,
        CancellationToken cancellationToken);
    Task<Result<string>> CreateNationalityAsync(string code, string nameAr, string nameEn, CancellationToken cancellationToken);
    Task<Result> UpdateNationalityAsync(string code, uint expectedRowVersion, string nameAr, string nameEn, CancellationToken cancellationToken);
    Task<Result> ToggleNationalityAsync(string code, uint expectedRowVersion, CancellationToken cancellationToken);

    Task<AdminPagedResult<AdminTermsVersionItemDto>> ListTermsAsync(
        string? targetRole,
        int page,
        int pageSize,
        CancellationToken cancellationToken);
    Task<Result<Guid>> PublishTermsAsync(
        string targetRole,
        string versionCode,
        string titleAr,
        string titleEn,
        string contentAr,
        string contentEn,
        Guid staffId,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken);
}
