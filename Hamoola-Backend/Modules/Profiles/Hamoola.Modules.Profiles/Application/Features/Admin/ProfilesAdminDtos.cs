namespace Hamoola.Modules.Profiles.Application.Features.Admin;

/// <summary>Approved archived document projection returned in admin profile directories.</summary>
public sealed record ApprovedDocumentDto(
    Guid Id,
    string DocumentType,
    string MimeType,
    int FileSizeBytes,
    DateTimeOffset ApprovedAt,
    DateOnly? ExpiryDate,
    string ExpiryStatus);

/// <summary>Internal binary file descriptor for streaming an approved document.</summary>
public sealed record StoredApprovedDocumentDto(
    Guid Id,
    string FileStorageKey,
    string MimeType);

/// <summary>Standard pagination metadata returned inside paged profile responses.</summary>
public sealed record AdminProfilesPaginationDto(
    int Page,
    int PageSize,
    int TotalCount,
    bool HasNextPage);

/// <summary>Paginated list response for admin profile directories.</summary>
public sealed record PagedProfilesResponseDto<T>(
    IReadOnlyList<T> Items,
    AdminProfilesPaginationDto Pagination);

/// <summary>Query parameters for listing shippers in AdminWeb.</summary>
public sealed record AdminShippersListFilter(
    int Page,
    int PageSize,
    string? Search,
    string? Status,
    string? ExpiryStatus,
    string? ShipperType);

/// <summary>Query parameters for listing partners in AdminWeb.</summary>
public sealed record AdminProfilesListFilter(
    int Page,
    int PageSize,
    string? Search,
    string? Status,
    string? ExpiryStatus);

/// <summary>Query parameters for the unified admin profiles directory.</summary>
public sealed record AdminUnifiedDirectoryFilter(
    int Page,
    int PageSize,
    string? Search,
    string? Category,
    string? Status,
    string? ExpiryStatus);

/// <summary>Query parameters for listing drivers in AdminWeb.</summary>
public sealed record AdminDriversListFilter(
    int Page,
    int PageSize,
    string? Search,
    string? Status,
    string? ExpiryStatus,
    string? DriverType);

/// <summary>Verified shipper projection for AdminWeb directory and detail views.</summary>
public sealed record AdminShipperListItemDto(
    Guid ShipperId,
    Guid PortalAccountId,
    Guid UserId,
    string ShipperType,
    string OperationalStatus,
    string? StatusReason,
    string FirstName,
    string SecondName,
    string ThirdName,
    string LastName,
    string FullName,
    string IdDocumentType,
    string NationalityCode,
    string IdNumber,
    string IdIssuingAuthority,
    DateOnly IdIssueDate,
    DateOnly IdExpiryDate,
    string PlaceOfBirth,
    DateOnly DateOfBirth,
    string? CustomerCode,
    string? CountryCode,
    string? PhoneNumber,
    string? Email,
    string? EnterpriseName,
    string? CommercialRegistrationNumber,
    DateOnly? CrExpiryDate,
    Guid SourceRequestId,
    Guid IdentitySourceRequestId,
    Guid ApprovedByStaffId,
    string? ApprovedByStaffCode,
    string? ApprovedByStaffName,
    DateTimeOffset ApprovedAt,
    string ExpiryStatus,
    DateOnly? NextDocumentExpiry,
    string RowVersion,
    IReadOnlyList<ApprovedDocumentDto> ApprovedIdentityDocuments,
    IReadOnlyList<ApprovedDocumentDto> ApprovedCompanyDocuments,
    Guid? OpenUpdateRequestId = null,
    Guid? OpenUpgradeRequestId = null);

/// <summary>Verified driver projection for AdminWeb directory and detail views.</summary>
public sealed record AdminDriverListItemDto(
    Guid DriverId,
    Guid PortalAccountId,
    Guid UserId,
    Guid PersonalIdentityId,
    string DriverType,
    string OperationalStatus,
    string? StatusReason,
    string LicenseNumber,
    string LicenseCategory,
    DateOnly LicenseExpiryDate,
    string FirstName,
    string SecondName,
    string ThirdName,
    string LastName,
    string FullName,
    string IdDocumentType,
    string NationalityCode,
    string IdNumber,
    string IdIssuingAuthority,
    DateOnly IdIssueDate,
    DateOnly IdExpiryDate,
    string PlaceOfBirth,
    DateOnly DateOfBirth,
    string? CustomerCode,
    string? CountryCode,
    string? PhoneNumber,
    string? Email,
    Guid SourceRequestId,
    Guid IdentitySourceRequestId,
    Guid ApprovedByStaffId,
    string? ApprovedByStaffCode,
    string? ApprovedByStaffName,
    DateTimeOffset ApprovedAt,
    string ExpiryStatus,
    DateOnly? NextDocumentExpiry,
    string RowVersion,
    IReadOnlyList<ApprovedDocumentDto> ApprovedIdentityDocuments,
    IReadOnlyList<ApprovedDocumentDto> ApprovedLicenseDocuments,
    Guid? OpenUpdateRequestId = null);

/// <summary>Verified transport partner projection for AdminWeb directory and detail views.</summary>
public sealed record AdminPartnerListItemDto(
    Guid PartnerId,
    Guid PortalAccountId,
    Guid UserId,
    Guid PersonalIdentityId,
    Guid CommercialEntityId,
    string CompanyCode,
    string TransportLicenseNumber,
    DateOnly TransportLicenseExpiryDate,
    string OperationalStatus,
    string? StatusReason,
    string EnterpriseName,
    string CommercialRegistrationNumber,
    DateOnly CrExpiryDate,
    string RepFirstName,
    string RepSecondName,
    string RepThirdName,
    string RepLastName,
    string RepFullName,
    string RepIdDocumentType,
    string RepNationalityCode,
    string RepIdNumber,
    string RepIdIssuingAuthority,
    DateOnly RepIdIssueDate,
    DateOnly RepIdExpiryDate,
    string RepPlaceOfBirth,
    DateOnly RepDateOfBirth,
    string? CustomerCode,
    string? CountryCode,
    string? PhoneNumber,
    string? Email,
    Guid SourceRequestId,
    Guid IdentitySourceRequestId,
    Guid ApprovedByStaffId,
    string? ApprovedByStaffCode,
    string? ApprovedByStaffName,
    DateTimeOffset ApprovedAt,
    string ExpiryStatus,
    DateOnly? NextDocumentExpiry,
    string RowVersion,
    IReadOnlyList<ApprovedDocumentDto> ApprovedCompanyDocuments,
    IReadOnlyList<ApprovedDocumentDto> ApprovedTransportDocuments,
    IReadOnlyList<ApprovedDocumentDto> ApprovedIdentityDocuments,
    Guid? OpenUpdateRequestId = null);

/// <summary>Expiry radar counts for a single profile category.</summary>
public sealed record ExpiryRadarCountsDto(
    int Valid,
    int ExpiringSoon,
    int Expired);

/// <summary>Expiry radar counts broken down by profile category.</summary>
public sealed record CategoryExpirySummaryDto(
    ExpiryRadarCountsDto All,
    ExpiryRadarCountsDto Shippers,
    ExpiryRadarCountsDto Drivers,
    ExpiryRadarCountsDto Partners);

/// <summary>Server-wide verified profiles counts and expiry radar summary for AdminWeb.</summary>
public sealed record AdminProfilesSummaryDto(
    int TotalUsers,
    int AllProfilesCount,
    int ShippersCount,
    int DriversCount,
    int PartnersCount,
    CategoryExpirySummaryDto ExpiryCounts);

/// <summary>Unified verified profile row for AdminWeb directory.</summary>
public sealed record AdminUnifiedProfileItemDto(
    Guid ProfileId,
    string Category,
    string SubType,
    Guid UserId,
    Guid PortalAccountId,
    string FullName,
    string? CompanyName,
    string? Phone,
    string OperationalStatus,
    string IdentityStatus,
    string ExpiryStatus,
    DateOnly? EarliestExpiryDate,
    DateTimeOffset CreatedAtUtc,
    string DetailRoute,
    string? CustomerCode = null,
    string? CountryCode = null);

/// <summary>Request payload for updating a verified profile's operational status.</summary>
public sealed record UpdateOperationalStatusRequest(
    string OperationalStatus,
    string? Reason,
    string RowVersion);

/// <summary>Response returned after updating a verified profile's operational status.</summary>
public sealed record UpdateOperationalStatusResponse(
    Guid ProfileId,
    string EntityType,
    string OperationalStatus,
    string? StatusReason,
    string RowVersion,
    DateTimeOffset UpdatedAt);
