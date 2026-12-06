using Hamoola.BuildingBlocks.Contracts.Drafts;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Microsoft.AspNetCore.Http;

namespace Hamoola.MerchantManagement.Application.Features.Commercial;

public sealed record IndividualMerchantDraftData(
    string? BusinessName,
    string? CommercialRegistrationNumber,
    string? PrimaryActivityCode,
    string? BusinessActivityName,
    string? IssuingOffice,
    DateOnly? RegistrationDate,
    DateOnly? RenewalOrExpiryDate,
    string? RegisteredAddress,
    string? City,
    string? BusinessDescription,
    string? TaxNumber);

public sealed record AuthorizedRepresentativeDraftData(
    string? FullName,
    IdentityDocumentType? IdentityDocumentType,
    string? IdentityDocumentNumber,
    string? RepresentativeCapacity,
    DateOnly? AuthorizationExpiryDate,
    RepresentationBasis? RepresentationBasis = null,
    string? ProofDocumentType = null,
    string? DocumentNumber = null,
    string? IssuingAuthority = null,
    DateOnly? IssueDate = null,
    DateOnly? ValidityStartDate = null,
    string? ScopeOfPowers = null,
    Guid? ApprovedIdentitySnapshotId = null,
    int ApprovedIdentityVersion = 0,
    RepresentativeStatus RepresentativeStatus = RepresentativeStatus.Pending);

public sealed record CompanyMerchantDraftData(
    string? CompanyLegalName,
    string? TradeName,
    string? LegalForm,
    string? CommercialRegistrationNumber,
    string? TaxNumber,
    string? PrimaryActivityCode,
    string? SecondaryActivitySummary,
    string? IssuingOffice,
    DateOnly? RegistrationDate,
    DateOnly? RenewalOrExpiryDate,
    string? Governorate,
    string? RegisteredAddress,
    string? OfficialEmail,
    string? OfficialPhone,
    string? BusinessDescription,
    AuthorizedRepresentativeDraftData? Representative,
    string? LegalFormCode = null,
    string? OtherLegalFormName = null,
    string? District = null,
    string? CompanyPurpose = null,
    string? RegisteredActivitiesText = null,
    decimal? RegisteredCapital = null,
    IReadOnlyList<Guid>? DraftSelectedActivityIds = null);

public sealed record UpdateIndividualMerchantDraftRequest(
    int ExpectedEditVersion,
    string? BusinessName,
    string? CommercialRegistrationNumber,
    string? PrimaryActivityCode,
    string? BusinessActivityName,
    string? IssuingOffice,
    DateOnly? RegistrationDate,
    DateOnly? RenewalOrExpiryDate,
    string? RegisteredAddress,
    string? City,
    string? BusinessDescription,
    string? TaxNumber,
    IReadOnlyList<Guid>? SelectedActivityIds);

public sealed record UpdateCompanyMerchantDraftRequest(
    int ExpectedEditVersion,
    string? CompanyLegalName,
    string? TradeName,
    string? LegalForm,
    string? CommercialRegistrationNumber,
    string? TaxNumber,
    string? PrimaryActivityCode,
    string? SecondaryActivitySummary,
    string? IssuingOffice,
    DateOnly? RegistrationDate,
    DateOnly? RenewalOrExpiryDate,
    string? Governorate,
    string? RegisteredAddress,
    string? OfficialEmail,
    string? OfficialPhone,
    string? BusinessDescription,
    string? RepresentativeCapacity,
    string? RepresentativeFullName,
    IdentityDocumentType? RepresentativeIdentityDocumentType,
    string? RepresentativeIdentityDocumentNumber,
    DateOnly? RepresentativeAuthorizationExpiryDate,
    IReadOnlyList<Guid>? SelectedActivityIds,
    string? LegalFormCode = null,
    string? OtherLegalFormName = null,
    string? District = null,
    string? CompanyPurpose = null,
    string? RegisteredActivitiesText = null,
    decimal? RegisteredCapital = null,
    RepresentationBasis? RepresentationBasis = null,
    string? ProofDocumentType = null,
    string? RepresentativeDocumentNumber = null,
    string? RepresentativeIssuingAuthority = null,
    DateOnly? RepresentativeIssueDate = null,
    DateOnly? RepresentativeValidityStartDate = null,
    string? RepresentativeScopeOfPowers = null);

public sealed record CommercialSubmissionResultDto(
    Guid VerificationRequestId,
    Guid SnapshotId,
    int SubmissionNumber,
    string RequestStatus,
    int EditVersion,
    DateTimeOffset SubmittedAtUtc);

public sealed record CommercialMerchantDraftViewDto(
    Guid DraftId,
    Guid UserProfileId,
    UserAccountType AccountType,
    string DraftStatus,
    int EditVersion,
    bool IsCommercialApproved,
    IndividualMerchantDraftData? IndividualMerchant,
    CompanyMerchantDraftData? CompanyMerchant,
    IReadOnlyList<Guid> SelectedActivityIds,
    IReadOnlyList<DraftDocumentViewDto> Documents,
    DateTimeOffset UpdatedAtUtc);

public interface ICommercialMerchantDraftService
{
    Task<DraftOperationResult<CommercialMerchantDraftViewDto>> GetMyCommercialDraftAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<CommercialMerchantDraftViewDto>> SaveIndividualMerchantDraftAsync(
        Guid userId,
        UpdateIndividualMerchantDraftRequest request,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<CommercialMerchantDraftViewDto>> SaveCompanyMerchantDraftAsync(
        Guid userId,
        UpdateCompanyMerchantDraftRequest request,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<DraftDocumentViewDto>> UploadCommercialDocumentAsync(
        Guid userId,
        string documentType,
        int? expectedEditVersion,
        IFormFile file,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<DraftReadinessDto>> GetCommercialReadinessAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<CommercialSubmissionResultDto>> SubmitCommercialDraftAsync(
        Guid userId,
        SubmitDraftRequest request,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<CommercialMerchantDraftViewDto>> DeleteCommercialDocumentAsync(
        Guid userId,
        Guid documentId,
        int expectedEditVersion,
        CancellationToken cancellationToken = default);
}
