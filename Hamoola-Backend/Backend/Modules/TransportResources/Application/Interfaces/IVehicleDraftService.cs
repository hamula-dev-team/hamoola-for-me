using Hamoola.TransportResources.Application.DTOs;

namespace Hamoola.TransportResources.Application.Interfaces;

public interface IVehicleDraftService
{
    Task<VehicleOperationResult<DriverVehiclesOverviewDto>> GetDriverVehiclesAsync(
        Guid userProfileId,
        CancellationToken cancellationToken = default);

    Task<VehicleOperationResult<IReadOnlyList<VehicleDraftViewDto>>> GetDriverDraftsAsync(
        Guid userProfileId,
        CancellationToken cancellationToken = default);

    Task<VehicleOperationResult<VehicleDraftViewDto>> CreateDraftAsync(
        Guid userId,
        Guid userProfileId,
        CreateVehicleDraftRequest request,
        CancellationToken cancellationToken = default);

    Task<VehicleOperationResult<VehicleDraftViewDto>> SaveDraftAsync(
        Guid userProfileId,
        Guid draftId,
        UpdateVehicleDraftRequest request,
        CancellationToken cancellationToken = default);

    Task<VehicleOperationResult<VehicleDocumentDto>> UploadDocumentAsync(
        Guid userProfileId,
        Guid draftId,
        string documentType,
        string originalFileName,
        string declaredContentType,
        Stream contentStream,
        int? expectedEditVersion,
        CancellationToken cancellationToken = default);

    Task<VehicleOperationResult<VehicleReadinessDto>> GetReadinessAsync(
        Guid userProfileId,
        Guid draftId,
        CancellationToken cancellationToken = default);

    Task<VehicleOperationResult<SubmitVehicleDraftResponse>> SubmitDraftAsync(
        Guid userProfileId,
        Guid draftId,
        SubmitVehicleDraftRequest request,
        CancellationToken cancellationToken = default);
}

