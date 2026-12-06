using System.Text.Json.Serialization;
using Hamoola.BuildingBlocks.Contracts.Drafts;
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
    IReadOnlyList<DraftDocumentViewDto> Documents,
    IReadOnlyList<PendingDocumentUploadOperationDto>? PendingUploadOperations = null);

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



