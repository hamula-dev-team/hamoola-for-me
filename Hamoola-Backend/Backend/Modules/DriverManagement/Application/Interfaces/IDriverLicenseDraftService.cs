using System.Security.Claims;
using Hamoola.BuildingBlocks.Contracts.Drafts;
using Hamoola.DriverManagement.Application.DTOs;

namespace Hamoola.DriverManagement.Application.Interfaces;

public interface IDriverLicenseDraftService
{
    Task<DraftOperationResult<DriverLicenseDraftViewDto>> GetMyLicenseDraftAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<DriverLicenseDraftViewDto>> SaveLicenseDraftAsync(
        Guid userId,
        UpdateDriverLicenseDraftRequest request,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<DraftDocumentViewDto>> UploadLicenseDocumentAsync(
        Guid userId,
        string documentType,
        string originalFileName,
        string declaredContentType,
        Stream contentStream,
        int expectedEditVersion,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<DraftDocumentViewDto>> ReplaceLicenseDocumentAsync(
        Guid userId,
        Guid documentId,
        string originalFileName,
        string declaredContentType,
        Stream contentStream,
        int expectedEditVersion,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<bool>> DeleteLicenseDocumentAsync(
        Guid userId,
        Guid documentId,
        int expectedEditVersion,
        CancellationToken cancellationToken = default);

    Task<DocumentDownloadResult> GetLicenseDocumentStreamAsync(
        Guid userId,
        Guid documentId,
        ClaimsPrincipal caller,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<DriverLicenseReadinessDto>> GetLicenseReadinessAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<SubmitDriverLicenseDraftResponse>> SubmitLicenseDraftAsync(
        Guid userId,
        SubmitDriverLicenseDraftRequest request,
        CancellationToken cancellationToken = default);
}
