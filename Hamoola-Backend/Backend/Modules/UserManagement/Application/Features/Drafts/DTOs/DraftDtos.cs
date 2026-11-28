using System.Text.Json.Serialization;
using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application.Features.Drafts.DTOs;

public sealed record UserProfileDraftViewDto(
    Guid DraftId,
    string DraftStatus,
    string AccountType,
    string FullName,
    int EditVersion,
    DateTimeOffset LastActivityAtUtc,
    DateTimeOffset? FrozenAtUtc,
    DateTimeOffset? ResumedAtUtc,
    object? CommonIdentity,
    object? SpecializedData,
    DraftRejectionInfoDto? RejectionInfo,
    IReadOnlyList<DraftDocumentViewDto> Documents);

public sealed record DraftDocumentViewDto(
    Guid DocumentId,
    string DocumentType,
    string FileName,
    string MimeType,
    long FileSizeBytes,
    string DocumentStatus,
    string? DocumentNumber,
    DateOnly? IssueDate,
    DateOnly? ExpiryDate,
    string? RejectionReason,
    DateTimeOffset UploadedAtUtc);

public sealed record DraftRejectionInfoDto(
    DateTimeOffset RejectedAtUtc,
    string? RejectionReasonSummary,
    int SubmissionNumber);

public sealed record UpdatePersonalIdentityRequest(
    [property: JsonPropertyName("expectedEditVersion")] int ExpectedEditVersion,
    [property: JsonPropertyName("firstName")] string? FirstName = null,
    [property: JsonPropertyName("fatherName")] string? FatherName = null,
    [property: JsonPropertyName("grandfatherName")] string? GrandfatherName = null,
    [property: JsonPropertyName("familyName")] string? FamilyName = null,
    [property: JsonPropertyName("identityType")] IdentityDocumentType? IdentityType = null,
    [property: JsonPropertyName("nationality")] NationalityCode? Nationality = null,
    [property: JsonPropertyName("nationalId")] string? NationalId = null,
    [property: JsonPropertyName("issuingAuthority")] string? IssuingAuthority = null,
    [property: JsonPropertyName("issueDate")] DateOnly? IssueDate = null,
    [property: JsonPropertyName("expiryDate")] DateOnly? ExpiryDate = null,
    [property: JsonPropertyName("placeOfBirth")] string? PlaceOfBirth = null,
    [property: JsonPropertyName("dateOfBirth")] DateOnly? DateOfBirth = null);

public sealed record UpdateSpecializedDataRequest(
    [property: JsonPropertyName("expectedEditVersion")] int ExpectedEditVersion,
    [property: JsonPropertyName("specializedData")] Dictionary<string, object?> SpecializedData);

public sealed record ResumeDraftRequest(
    [property: JsonPropertyName("expectedEditVersion")] int? ExpectedEditVersion = null);

public sealed record SubmitDraftRequest(
    [property: JsonPropertyName("expectedEditVersion")] int ExpectedEditVersion);

public sealed record DraftReadinessDto(
    bool IsReady,
    string DraftStatus,
    int EditVersion,
    IReadOnlyList<string> MissingFields,
    IReadOnlyList<string> MissingDocuments,
    IReadOnlyList<string> ValidationErrors);

public sealed record SubmitDraftResponse(
    Guid SnapshotId,
    Guid RequestId,
    int SubmissionNumber,
    string Status,
    DateTimeOffset SubmittedAtUtc,
    string? IngestionStatus = null,
    Guid? CaseId = null);

public sealed record DraftOperationResult<T>
{
    public bool Succeeded { get; init; }
    public int StatusCode { get; init; } = 200;
    public string? ErrorCode { get; init; }
    public string? ErrorMessage { get; init; }
    public T? Value { get; init; }

    public static DraftOperationResult<T> Success(T value, int statusCode = 200) =>
        new() { Succeeded = true, StatusCode = statusCode, Value = value };

    public static DraftOperationResult<T> Conflict(string message, string errorCode = "CONCURRENCY_CONFLICT") =>
        new() { Succeeded = false, StatusCode = 409, ErrorCode = errorCode, ErrorMessage = message };

    public static DraftOperationResult<T> BadRequest(string message, string errorCode = "BAD_REQUEST") =>
        new() { Succeeded = false, StatusCode = 400, ErrorCode = errorCode, ErrorMessage = message };

    public static DraftOperationResult<T> NotFound(string message, string errorCode = "NOT_FOUND") =>
        new() { Succeeded = false, StatusCode = 404, ErrorCode = errorCode, ErrorMessage = message };

    public static DraftOperationResult<T> Forbidden(string message, string errorCode = "FORBIDDEN") =>
        new() { Succeeded = false, StatusCode = 403, ErrorCode = errorCode, ErrorMessage = message };

    public static DraftOperationResult<T> InternalError(string message, string errorCode = "INTERNAL_ERROR") =>
        new() { Succeeded = false, StatusCode = 500, ErrorCode = errorCode, ErrorMessage = message };
}

