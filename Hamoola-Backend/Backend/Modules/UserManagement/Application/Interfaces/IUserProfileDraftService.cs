using System.Security.Claims;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;

namespace Hamoola.UserManagement.Application.Interfaces;

public interface IUserProfileDraftService
{
    Task<DraftOperationResult<UserProfileDraftViewDto>> GetMyDraftAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<UserProfileDraftViewDto>> UpdatePersonalIdentityAsync(
        Guid userId,
        UpdatePersonalIdentityRequest request,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<UserProfileDraftViewDto>> UpdateSpecializedDataAsync(
        Guid userId,
        UpdateSpecializedDataRequest request,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<UserProfileDraftViewDto>> ResumeDraftAsync(
        Guid userId,
        ResumeDraftRequest request,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<DraftReadinessDto>> ValidateReadinessAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<SubmitDraftResponse>> SubmitDraftAsync(
        Guid userId,
        SubmitDraftRequest request,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<DraftDocumentViewDto>> UploadDraftDocumentAsync(
        Guid userId,
        string documentType,
        string originalFileName,
        string declaredContentType,
        Stream contentStream,
        int expectedEditVersion,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<DraftDocumentViewDto>> ReplaceDraftDocumentAsync(
        Guid userId,
        Guid documentId,
        string originalFileName,
        string declaredContentType,
        Stream contentStream,
        int expectedEditVersion,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<bool>> DeleteDraftDocumentAsync(
        Guid userId,
        Guid documentId,
        int expectedEditVersion,
        CancellationToken cancellationToken = default);

    Task<DocumentDownloadResult> GetDraftDocumentStreamAsync(
        Guid userId,
        Guid documentId,
        ClaimsPrincipal caller,
        CancellationToken cancellationToken = default);

    Task<DocumentDownloadResult> GetHistoricalSnapshotDocumentStreamAsync(
        Guid snapshotId,
        Guid snapshotDocumentId,
        ClaimsPrincipal adminCaller,
        CancellationToken cancellationToken = default);
}

