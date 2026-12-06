using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.TransportResources.Domain.Entities;
using Hamoola.TransportResources.Domain.Enums;

namespace Hamoola.TransportResources.Application.DTOs;

public sealed record VehicleOperationResult<T>
{
    public bool Succeeded { get; init; }
    public int StatusCode { get; init; } = 200;
    public string? ErrorCode { get; init; }
    public string? ErrorMessage { get; init; }
    public T? Value { get; init; }

    public static VehicleOperationResult<T> Success(T value, int statusCode = 200) =>
        new() { Succeeded = true, StatusCode = statusCode, Value = value };

    public static VehicleOperationResult<T> BadRequest(string message, string errorCode = "BAD_REQUEST") =>
        new() { Succeeded = false, StatusCode = 400, ErrorCode = errorCode, ErrorMessage = message };

    public static VehicleOperationResult<T> NotFound(string message, string errorCode = "NOT_FOUND") =>
        new() { Succeeded = false, StatusCode = 404, ErrorCode = errorCode, ErrorMessage = message };

    public static VehicleOperationResult<T> Conflict(string message, string errorCode = "CONCURRENCY_CONFLICT") =>
        new() { Succeeded = false, StatusCode = 409, ErrorCode = errorCode, ErrorMessage = message };

    public static VehicleOperationResult<T> Unprocessable(string message, string errorCode = "UNPROCESSABLE_ENTITY") =>
        new() { Succeeded = false, StatusCode = 422, ErrorCode = errorCode, ErrorMessage = message };
}

public sealed record CreateVehicleDraftRequest(
    DraftSubjectType DraftSubjectType,
    Guid? TargetVehicleId = null,
    Guid? TargetCombinationId = null);

public sealed record UpdateVehicleDraftRequest(
    int ExpectedEditVersion,
    VehicleType? VehicleType = null,
    string? Make = null,
    string? Model = null,
    int? ManufactureYear = null,
    string? PlateNumber = null,
    string? ChassisNumber = null,
    string? Color = null,
    TrailerType? TrailerType = null,
    VehicleBodyType? BodyType = null,
    decimal? MaxPayload = null,
    PayloadUnit? PayloadUnit = null,
    decimal? VolumeCapacityCubicMeters = null,
    string? RegistrationCardNumber = null,
    string? RegistrationIssuingAuthority = null,
    DateOnly? RegistrationIssueDate = null,
    DateOnly? RegistrationExpiryDate = null,
    OwnershipProofType? OwnershipProofType = null);

public sealed record VehicleDocumentDto(
    Guid DocumentId,
    string DocumentType,
    string FileName,
    string MimeType,
    long FileSizeBytes,
    string DocumentStatus,
    string? RejectionReason,
    DateTimeOffset UpdatedAtUtc);

public sealed record VehicleDraftViewDto(
    Guid DraftId,
    Guid OwnerUserProfileId,
    DraftSubjectType DraftSubjectType,
    Guid? TargetVehicleId,
    Guid? TargetCombinationId,
    string DraftStatus,
    VehicleDraftPayload? Payload,
    int EditVersion,
    IReadOnlyList<VehicleDocumentDto> Documents,
    string? RejectionReasonSummary = null);

public sealed record VehicleReadinessDto(
    bool IsReady,
    IReadOnlyList<string> MissingFields,
    IReadOnlyList<string> MissingDocuments,
    IReadOnlyList<string> RejectedDocumentsToReplace,
    IReadOnlyList<string> ValidationErrors);

public sealed record SubmitVehicleDraftRequest(
    int ExpectedEditVersion,
    string OwnerFullName = "",
    string OwnerPhoneNumber = "");

public sealed record SubmitVehicleDraftResponse(
    Guid SnapshotId,
    Guid RequestId,
    Guid? VerificationCaseId,
    Guid? VehicleCombinationId,
    DraftSubjectType DraftSubjectType,
    string Status,
    int SubmissionNumber);

public sealed record DriverVehiclesOverviewDto(
    IReadOnlyList<Vehicle> Vehicles,
    IReadOnlyList<VehicleCombination> Combinations);

public sealed record VehicleDocumentDownloadResult
{
    public bool Succeeded { get; init; }
    public string? ErrorCode { get; init; }
    public string? ErrorMessage { get; init; }
    public Stream? ContentStream { get; init; }
    public string? FileName { get; init; }
    public string? MimeType { get; init; }
    public long FileSizeBytes { get; init; }
    public string? Sha256Hash { get; init; }

    public static VehicleDocumentDownloadResult Success(
        Stream stream,
        string fileName,
        string mimeType,
        long fileSizeBytes,
        string sha256Hash) =>
        new()
        {
            Succeeded = true,
            ContentStream = stream,
            FileName = fileName,
            MimeType = mimeType,
            FileSizeBytes = fileSizeBytes,
            Sha256Hash = sha256Hash
        };

    public static VehicleDocumentDownloadResult Failed(string errorCode, string errorMessage) =>
        new() { Succeeded = false, ErrorCode = errorCode, ErrorMessage = errorMessage };
}

