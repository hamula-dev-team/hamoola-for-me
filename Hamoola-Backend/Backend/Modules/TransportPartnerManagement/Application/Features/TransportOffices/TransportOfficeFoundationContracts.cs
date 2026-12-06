using Hamoola.BuildingBlocks.Contracts.Drafts;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.TransportPartnerManagement.Domain.Enums;
using Microsoft.AspNetCore.Http;

namespace Hamoola.TransportPartnerManagement.Application.Features.TransportOffices;

public sealed record TransportOfficeFoundationDraftData(
    string? CommercialRegistrationNumber,
    string? LegalEntityName,
    string? RegisteredCommercialActivitiesText,
    string? CommercialIssuingOffice,
    DateOnly? CommercialRegistrationDate,
    DateOnly? CommercialRenewalOrExpiryDate,
    EntityLegalNature? EntityLegalNature,
    string? LegalFormCode,
    string? OtherLegalFormName,
    string? FormationDocumentNumber,
    DateOnly? FormationDate,
    string? RepresentativeCapacity,
    RepresentationBasis? RepresentationBasis,
    string? AuthorizationDocumentNumber,
    DateOnly? AuthorizationIssueDate,
    string? AuthorizationIssuingAuthority,
    DateOnly? AuthorizationExpiryDate,
    string? ChamberMembershipNumber,
    string? ChamberIssuingAuthority,
    DateOnly? ChamberCardExpiryDate);

public sealed record UpdateTransportOfficeFoundationRequest(
    int ExpectedEditVersion,
    string? CommercialRegistrationNumber,
    string? LegalEntityName,
    string? RegisteredCommercialActivitiesText,
    string? CommercialIssuingOffice,
    DateOnly? CommercialRegistrationDate,
    DateOnly? CommercialRenewalOrExpiryDate,
    EntityLegalNature? EntityLegalNature,
    string? LegalFormCode,
    string? OtherLegalFormName,
    string? FormationDocumentNumber,
    DateOnly? FormationDate,
    string? RepresentativeCapacity,
    RepresentationBasis? RepresentationBasis,
    string? AuthorizationDocumentNumber,
    DateOnly? AuthorizationIssueDate,
    string? AuthorizationIssuingAuthority,
    DateOnly? AuthorizationExpiryDate,
    string? ChamberMembershipNumber,
    string? ChamberIssuingAuthority,
    DateOnly? ChamberCardExpiryDate);

public sealed record DerivedRepresentativeIdentityDto(
    string FullName,
    string IdentityType,
    string NationalId);

public sealed record TransportOfficeFoundationDraftViewDto(
    Guid DraftId,
    Guid UserProfileId,
    string DraftStatus,
    int EditVersion,
    Guid SubmissionCycleId,
    bool IsFoundationApproved,
    Guid? ApprovedFoundationSnapshotId,
    int FoundationVerifiedVersion,
    DerivedRepresentativeIdentityDto? RepresentativeIdentity,
    TransportOfficeFoundationDraftData? Foundation,
    IReadOnlyList<DraftDocumentViewDto> Documents,
    DateTimeOffset UpdatedAtUtc);

public sealed record TransportOfficeSubmissionResultDto(
    Guid VerificationRequestId,
    Guid SnapshotId,
    int SubmissionNumber,
    Guid SubmissionCycleId,
    string RequestStatus,
    int EditVersion,
    DateTimeOffset SubmittedAtUtc);

public interface ITransportOfficeFoundationDraftService
{
    Task<DraftOperationResult<TransportOfficeFoundationDraftViewDto>> GetMyFoundationDraftAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<TransportOfficeFoundationDraftViewDto>> SaveFoundationDraftAsync(
        Guid userId,
        UpdateTransportOfficeFoundationRequest request,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<DraftDocumentViewDto>> UploadFoundationDocumentAsync(
        Guid userId,
        string documentType,
        int? expectedEditVersion,
        IFormFile file,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<DraftDocumentViewDto>> ReplaceFoundationDocumentAsync(
        Guid userId,
        Guid documentId,
        int? expectedEditVersion,
        IFormFile file,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<bool>> DeleteFoundationDocumentAsync(
        Guid userId,
        Guid documentId,
        int expectedEditVersion,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<DraftReadinessDto>> GetFoundationReadinessAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<TransportOfficeSubmissionResultDto>> SubmitFoundationDraftAsync(
        Guid userId,
        SubmitDraftRequest request,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<TransportOfficeFoundationDraftViewDto>> StartNewFoundationCycleAsync(
        Guid userId,
        CancellationToken cancellationToken = default);
}

