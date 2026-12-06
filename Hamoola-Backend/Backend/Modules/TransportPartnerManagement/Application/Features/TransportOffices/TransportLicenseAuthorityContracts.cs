using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.TransportPartnerManagement.Domain.Enums;

namespace Hamoola.TransportPartnerManagement.Application.Features.TransportOffices;

public sealed record TransportLicenseAuthorityDto(
    Guid Id,
    string Code,
    string AuthorityNameAr,
    string AuthorityNameEn,
    IssuingAuthorityType AuthorityType,
    string? BranchName,
    string GovernorateCode,
    IssuingAuthorityGeographicScope GeographicScope,
    IReadOnlyList<string> AllowedGovernorates,
    IReadOnlyList<TransportOfficeActivityKind> AllowedActivityKinds,
    string LegalBasisReference,
    IssuingAuthorityStatus Status,
    bool RequiresExtraVerification,
    DateTimeOffset UpdatedAtUtc);

public sealed record CreateTransportLicenseAuthorityRequest(
    string Code,
    string AuthorityNameAr,
    string AuthorityNameEn,
    IssuingAuthorityType AuthorityType,
    string? BranchName,
    string GovernorateCode,
    IssuingAuthorityGeographicScope GeographicScope,
    IReadOnlyList<string> AllowedGovernorates,
    IReadOnlyList<TransportOfficeActivityKind> AllowedActivityKinds,
    string LegalBasisReference,
    bool RequiresExtraVerification = false);

public sealed record UpdateTransportLicenseAuthorityRequest(
    string AuthorityNameAr,
    string AuthorityNameEn,
    IssuingAuthorityType AuthorityType,
    string? BranchName,
    string GovernorateCode,
    IssuingAuthorityGeographicScope GeographicScope,
    IReadOnlyList<string> AllowedGovernorates,
    IReadOnlyList<TransportOfficeActivityKind> AllowedActivityKinds,
    string LegalBasisReference,
    IssuingAuthorityStatus Status,
    bool RequiresExtraVerification,
    string ChangeReason);

public sealed record TransportLicenseAuthorityResult<T>(
    bool Succeeded,
    int StatusCode,
    T? Value = default,
    string? ErrorCode = null,
    string? ErrorMessage = null)
{
    public static TransportLicenseAuthorityResult<T> Ok(T value, int statusCode = 200) =>
        new(true, statusCode, value);

    public static TransportLicenseAuthorityResult<T> Fail(int statusCode, string errorCode, string errorMessage) =>
        new(false, statusCode, default, errorCode, errorMessage);
}

public interface ITransportLicenseAuthorityService
{
    Task<IReadOnlyList<TransportLicenseAuthorityDto>> GetActiveAuthoritiesAsync(
        string? governorateCode,
        TransportOfficeActivityKind? activityKind,
        CancellationToken cancellationToken = default);

    Task<IReadOnlyList<TransportLicenseAuthorityDto>> GetAllAuthoritiesForAdminAsync(
        CancellationToken cancellationToken = default);

    Task<TransportLicenseAuthorityResult<TransportLicenseAuthorityDto>> CreateAuthorityAsync(
        Guid adminUserId,
        CreateTransportLicenseAuthorityRequest request,
        CancellationToken cancellationToken = default);

    Task<TransportLicenseAuthorityResult<TransportLicenseAuthorityDto>> UpdateAuthorityAsync(
        Guid id,
        Guid adminUserId,
        UpdateTransportLicenseAuthorityRequest request,
        CancellationToken cancellationToken = default);
}

