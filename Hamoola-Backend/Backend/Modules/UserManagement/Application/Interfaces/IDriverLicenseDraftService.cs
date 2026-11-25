using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Application.Features.DriverLicense.DTOs;

namespace Hamoola.UserManagement.Application.Interfaces;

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
        int? expectedEditVersion,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<DriverLicenseReadinessDto>> GetLicenseReadinessAsync(
        Guid userId,
        CancellationToken cancellationToken = default);

    Task<DraftOperationResult<SubmitDriverLicenseDraftResponse>> SubmitLicenseDraftAsync(
        Guid userId,
        SubmitDriverLicenseDraftRequest request,
        CancellationToken cancellationToken = default);
}

