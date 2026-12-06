using Hamoola.BuildingBlocks.Contracts.Drafts;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.TransportPartnerManagement.Domain.Enums;

namespace Hamoola.TransportPartnerManagement.Application.Features.TransportCompanies;

// Foundation DTOs
public sealed record TransportCompanyFoundationDraftViewDto(
    Guid Id,
    Guid TransportCompanyProfileId,
    int CycleNumber,
    int EditVersion,
    TransportCompanyDraftStatus DraftStatus,
    string? CompanyNameAr,
    string? CompanyNameEn,
    Guid? LegalFormId,
    string? LegalFormNameAr,
    string? CommercialRegistrationNumber,
    DateOnly? CommercialRegistrationExpiryDate,
    string? TaxNumber,
    Guid? CommercialRegistrationDocumentId,
    string? CommercialRegistrationDocumentUrl,
    string? RejectionReason,
    string? ActionRequiredNotes,
    DateTimeOffset? SubmittedAtUtc,
    DateTimeOffset? ReviewedAtUtc,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    bool CanSubmit,
    IReadOnlyList<string> MissingRequirements);

public sealed record UpdateTransportCompanyFoundationRequest(
    string? CompanyNameAr,
    string? CompanyNameEn,
    Guid? LegalFormId,
    string? CommercialRegistrationNumber,
    DateOnly? CommercialRegistrationExpiryDate,
    string? TaxNumber,
    Guid? CommercialRegistrationDocumentId,
    int ExpectedEditVersion);

// License DTOs
public sealed record TransportCompanyLicenseDraftViewDto(
    Guid Id,
    Guid TransportCompanyProfileId,
    TransportCompanyActivityKind ActivityKind,
    int CycleNumber,
    int EditVersion,
    TransportCompanyDraftStatus DraftStatus,
    DateOnly? EffectiveFrom,
    DateOnly? EffectiveTo,
    bool IsIndefinite,
    DateOnly? OfficialDocumentExpiryDate,
    string? TransportLicenseNumber,
    GeographicScopeType GeographicScopeType,
    IReadOnlyList<string> AuthorizedGovernorates,
    Guid? TransportLicenseDocumentId,
    string? TransportLicenseDocumentUrl,
    string? RejectionReason,
    string? ActionRequiredNotes,
    DateTimeOffset? SubmittedAtUtc,
    DateTimeOffset? ReviewedAtUtc,
    DateTimeOffset CreatedAtUtc,
    DateTimeOffset UpdatedAtUtc,
    bool CanSubmit,
    IReadOnlyList<string> MissingRequirements,
    IReadOnlyList<TransportCompanyLicenseDraftDocumentDto> Documents);

public sealed record TransportCompanyLicenseDraftDocumentDto(
    Guid Id,
    Guid LicenseDraftId,
    Guid DocumentId,
    LicenseDocumentRole DocumentRole,
    string? DocumentRoleName,
    int SequenceOrder,
    string? Description,
    bool IsCurrentCertificate,
    Guid? SupersededDocumentId,
    string FilePath,
    string OriginalFileName,
    string ContentType,
    long FileSizeBytes,
    string Sha256Checksum,
    DateTimeOffset CreatedAtUtc);

public sealed record UpdateTransportCompanyLicenseRequest(
    DateOnly? EffectiveFrom,
    DateOnly? EffectiveTo,
    bool IsIndefinite,
    DateOnly? OfficialDocumentExpiryDate,
    string? TransportLicenseNumber,
    GeographicScopeType GeographicScopeType,
    IReadOnlyList<string>? AuthorizedGovernorates,
    Guid? TransportLicenseDocumentId,
    int ExpectedEditVersion);

// Activity Selection
public sealed record SelectTransportCompanyActivitiesRequest(
    IReadOnlyList<TransportCompanyActivityKind> ActivityKinds);

// Operational Eligibility DTOs
public sealed record TransportCompanyActivityEligibilityDto(
    TransportCompanyActivityKind ActivityKind,
    TransportCompanyAuthorizationStatus AuthorizationStatus,
    bool IsOperationallyEligible,
    bool IsApproved,
    Guid? ActiveEffectiveVersionId,
    DateOnly? EffectiveFrom,
    DateOnly? EffectiveTo,
    bool IsIndefinite,
    IReadOnlyList<string> IneligibilityReasons);

public sealed record TransportCompanyOperationalEligibilityDto(
    Guid UserId,
    Guid TransportCompanyProfileId,
    bool IsIdentityApproved,
    bool IsFoundationApproved,
    TransportCompanyAccountVerificationStatus AccountVerificationStatus,
    IReadOnlyList<TransportCompanyActivityEligibilityDto> Activities);

// Interfaces
public interface ITransportCompanyFoundationDraftService
{
    Task<DraftOperationResult<TransportCompanyFoundationDraftViewDto>> GetMyFoundationDraftAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<TransportCompanyFoundationDraftViewDto>> SaveFoundationDraftAsync(
        Guid userId,
        UpdateTransportCompanyFoundationRequest request,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<TransportCompanyFoundationDraftViewDto>> SubmitFoundationDraftAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<TransportCompanyFoundationDraftViewDto>> StartNewFoundationCycleAsync(
        Guid userId,
        CancellationToken cancellationToken = default);
}

public interface ITransportCompanyLicenseDraftService
{
    Task<DraftOperationResult<TransportCompanyLicenseDraftViewDto>> GetLicenseDraftAsync(
        Guid userId,
        TransportCompanyActivityKind activityKind,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<TransportCompanyLicenseDraftViewDto>> SaveLicenseDraftAsync(
        Guid userId,
        TransportCompanyActivityKind activityKind,
        UpdateTransportCompanyLicenseRequest request,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<TransportCompanyLicenseDraftViewDto>> SubmitLicenseDraftAsync(
        Guid userId,
        TransportCompanyActivityKind activityKind,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<TransportCompanyLicenseDraftViewDto>> StartNewLicenseCycleAsync(
        Guid userId,
        TransportCompanyActivityKind activityKind,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<TransportCompanyLicenseDraftViewDto>> StartEarlyRenewalAsync(
        Guid userId,
        TransportCompanyActivityKind activityKind,
        CancellationToken cancellationToken = default);
}

public interface ITransportCompanyOperationalEligibilityService
{
    Task<DraftOperationResult<TransportCompanyOperationalEligibilityDto>> EvaluateMyEligibilityAsync(
        Guid userId,
        CancellationToken cancellationToken = default);
}

public sealed record TransportCompanyDocumentSecurityKeys(byte[] HmacKey);

public sealed record TransportCompanyDocumentDownloadStreamResult(
    Stream Stream,
    string ContentType,
    string FileName);

public sealed record TransportCompanyUploadedDocumentDto(
    Guid Id,
    string OriginalFileName,
    string ContentType,
    long FileSizeBytes,
    string Sha256Checksum,
    DateTimeOffset CreatedAtUtc,
    string? StoragePath = null);

public interface ITransportCompanyDocumentService
{
    Task<DraftOperationResult<TransportCompanyUploadedDocumentDto>> UploadDocumentAsync(
        Guid ownerUserId,
        Stream fileStream,
        string fileName,
        string contentType,
        long fileSizeBytes,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<string>> GeneratePresignedDownloadUrlAsync(
        Guid documentId,
        Guid requestingUserId,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<string>> GeneratePresignedDownloadUrlAsync(
        Guid documentId,
        Guid requestingUserId,
        bool isAuthorizedAdmin,
        string? requestingRole,
        string? ipAddress,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<TransportCompanyDocumentDownloadStreamResult>> OpenPresignedDocumentStreamAsync(
        Guid documentId,
        long expiresUnixSeconds,
        Guid signedUserId,
        Guid authenticatedUserId,
        bool isAuthorizedAdmin,
        string? authenticatedRole,
        string? ipAddress,
        string signature,
        CancellationToken cancellationToken = default);
}

public interface ITransportCompanyRegistrationService
{
    Task<DraftOperationResult<Guid>> RegisterTransportCompanyAsync(
        Guid userId,
        string companyNameAr,
        string? companyNameEn,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<IReadOnlyList<TransportCompanyActivityKind>>> SelectActivitiesAsync(
        Guid userId,
        IReadOnlyList<TransportCompanyActivityKind> activities,
        CancellationToken cancellationToken = default);
}

