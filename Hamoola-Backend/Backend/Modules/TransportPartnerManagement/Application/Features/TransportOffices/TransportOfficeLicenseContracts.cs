using Hamoola.BuildingBlocks.Contracts.Drafts;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.TransportPartnerManagement.Domain.Enums;
using Microsoft.AspNetCore.Http;

namespace Hamoola.TransportPartnerManagement.Application.Features.TransportOffices;

public sealed record TransportOfficeLicenseDraftData(
    TransportOfficeActivityKind ActivityKind,
    string? TransportLicenseNumber,
    Guid? IssuingAuthorityId,
    bool IsOtherIssuingAuthority,
    string? CustomIssuingAuthorityName,
    string? LicenseGovernorateCode,
    string? LicenseBranchName,
    string? LicensedEntityName,
    string? LicensedActivityText,
    string? TransportCategory,
    DateOnly? LicenseIssueDate,
    DateOnly? LicenseExpiryDate);

public sealed record UpdateTransportOfficeLicenseRequest(
    int ExpectedEditVersion,
    string? TransportLicenseNumber,
    Guid? IssuingAuthorityId,
    bool IsOtherIssuingAuthority,
    string? CustomIssuingAuthorityName,
    string? LicenseGovernorateCode,
    string? LicenseBranchName,
    string? LicensedEntityName,
    string? LicensedActivityText,
    string? TransportCategory,
    DateOnly? LicenseIssueDate,
    DateOnly? LicenseExpiryDate);

public sealed record TransportOfficeLicenseDraftViewDto(
    Guid DraftId,
    Guid UserProfileId,
    TransportOfficeActivityKind ActivityKind,
    string DraftStatus,
    int EditVersion,
    Guid SubmissionCycleId,
    TransportOfficeAuthorizationStatus CurrentAuthorizationStatus,
    Guid? CurrentApprovedVersionId,
    int CurrentVersionNumber,
    TransportOfficeLicenseDraftData? License,
    IReadOnlyList<DraftDocumentViewDto> Documents,
    DateTimeOffset UpdatedAtUtc);

public sealed record TransportOfficeActivityEligibilityDto(
    TransportOfficeActivityKind ActivityKind,
    TransportOfficeAuthorizationStatus AuthorizationStatus,
    bool IsApproved,
    bool IsOperationallyEligible,
    Guid? CurrentApprovedVersionId,
    int CurrentVersionNumber,
    DateOnly? LicenseExpiryDate,
    bool FoundationChangeReviewRecommended,
    IReadOnlyList<string> BlockingReasons);

public sealed record TransportOfficeOperationalEligibilityDto(
    Guid UserProfileId,
    string VerificationStatus,
    bool IsIdentityApproved,
    bool IsFoundationApproved,
    bool IsOfficeApproved,
    IReadOnlyList<TransportOfficeActivityEligibilityDto> Activities);

public interface ITransportOfficeLicenseDraftService
{
    Task<DraftOperationResult<TransportOfficeLicenseDraftViewDto>> GetLicenseDraftAsync(
        Guid userId,
        TransportOfficeActivityKind activityKind,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<TransportOfficeLicenseDraftViewDto>> SaveLicenseDraftAsync(
        Guid userId,
        TransportOfficeActivityKind activityKind,
        UpdateTransportOfficeLicenseRequest request,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<DraftDocumentViewDto>> UploadLicenseDocumentAsync(
        Guid userId,
        TransportOfficeActivityKind activityKind,
        string documentType,
        int? expectedEditVersion,
        IFormFile file,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<DraftDocumentViewDto>> ReplaceLicenseDocumentAsync(
        Guid userId,
        TransportOfficeActivityKind activityKind,
        Guid documentId,
        int? expectedEditVersion,
        IFormFile file,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<DraftReadinessDto>> GetLicenseReadinessAsync(
        Guid userId,
        TransportOfficeActivityKind activityKind,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<TransportOfficeSubmissionResultDto>> SubmitLicenseDraftAsync(
        Guid userId,
        TransportOfficeActivityKind activityKind,
        SubmitDraftRequest request,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<TransportOfficeLicenseDraftViewDto>> StartNewLicenseCycleAsync(
        Guid userId,
        TransportOfficeActivityKind activityKind,
        CancellationToken cancellationToken = default);
}

public interface ITransportOfficeOperationalEligibilityService
{
    Task<DraftOperationResult<TransportOfficeOperationalEligibilityDto>> EvaluateMyEligibilityAsync(
        Guid userId,
        CancellationToken cancellationToken = default);
}

