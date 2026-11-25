using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.AspNetCore.Http;

namespace Hamoola.UserManagement.Application.Features.Commercial;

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
    DateOnly? AuthorizationExpiryDate);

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
    AuthorizedRepresentativeDraftData? Representative);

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
    IReadOnlyList<Guid>? SelectedActivityIds);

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
}
