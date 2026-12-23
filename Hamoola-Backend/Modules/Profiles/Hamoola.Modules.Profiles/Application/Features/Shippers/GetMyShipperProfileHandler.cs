using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Profiles.Application.Abstractions;
using Hamoola.Modules.Profiles.Application.Contracts;
using Hamoola.Modules.Profiles.Domain;

namespace Hamoola.Modules.Profiles.Application.Features.Shippers;

public sealed record ApprovedDocumentDto(
    Guid Id,
    string DocumentType,
    string MimeType,
    int FileSizeBytes,
    DateTimeOffset ApprovedAt);

public sealed record StoredApprovedDocumentDto(
    Guid Id,
    string FileStorageKey,
    string MimeType);

public sealed record AdminShipperListItemDto(
    Guid ShipperId,
    Guid PortalAccountId,
    Guid UserId,
    string ShipperType,
    string OperationalStatus,
    string? StatusReason,
    string FirstName,
    string SecondName,
    string ThirdName,
    string LastName,
    string FullName,
    string IdDocumentType,
    string NationalityCode,
    string IdNumber,
    string IdIssuingAuthority,
    DateOnly IdIssueDate,
    DateOnly IdExpiryDate,
    string PlaceOfBirth,
    DateOnly DateOfBirth,
    string? CustomerCode,
    string? CountryCode,
    string? PhoneNumber,
    string? EnterpriseName,
    string? CommercialRegistrationNumber,
    DateOnly? CrExpiryDate,
    Guid SourceRequestId,
    Guid IdentitySourceRequestId,
    Guid ApprovedByStaffId,
    string? ApprovedByStaffCode,
    DateTimeOffset ApprovedAt,
    IReadOnlyList<ApprovedDocumentDto> ApprovedIdentityDocuments,
    IReadOnlyList<ApprovedDocumentDto> ApprovedCompanyDocuments);

public sealed class GetMyShipperProfileHandler(IProfilesReader profilesReader)
{
    public async Task<Result<ShipperProfileSummaryDto>> HandleAsync(
        Guid portalAccountId,
        CancellationToken cancellationToken)
    {
        if (portalAccountId == Guid.Empty)
        {
            return Result.Failure<ShipperProfileSummaryDto>(DomainError.NotFound(ProfilesErrors.ShipperGetMeNotFound));
        }

        var profile = await profilesReader.GetShipperProfileByPortalAccountAsync(portalAccountId, cancellationToken);
        if (profile is null)
        {
            return Result.Failure<ShipperProfileSummaryDto>(DomainError.NotFound(ProfilesErrors.ShipperGetMeNotFound));
        }

        return Result.Success(profile);
    }
}

public sealed class ListShippersForAdminHandler(
    IProfilesQueries queries,
    IIdentityReader identityReader,
    IStaffSummaryReader staffSummaryReader)
{
    public async Task<Result<IReadOnlyList<AdminShipperListItemDto>>> HandleAsync(
        CancellationToken cancellationToken)
    {
        var items = await queries.ListShippersAsync(cancellationToken);
        if (items.Count == 0)
        {
            return Result.Success(items);
        }

        var staffIds = items
            .Select(x => x.ApprovedByStaffId)
            .Where(id => id != Guid.Empty)
            .Distinct()
            .ToArray();

        var staffCodes = await staffSummaryReader.GetEmployeeCodesByIdsAsync(staffIds, cancellationToken);
        var userIds = items
            .Select(x => x.UserId)
            .Distinct()
            .ToArray();
        var usersById = await identityReader.GetUserSummariesByIdsAsync(userIds, cancellationToken);

        var enriched = new List<AdminShipperListItemDto>(items.Count);
        foreach (var item in items)
        {
            usersById.TryGetValue(item.UserId, out var identityUser);
            staffCodes.TryGetValue(item.ApprovedByStaffId, out var staffCode);
            enriched.Add(item with
            {
                CustomerCode = identityUser?.CustomerCode,
                CountryCode = identityUser?.CountryCode,
                PhoneNumber = identityUser?.PhoneNumber,
                ApprovedByStaffCode = staffCode
            });
        }

        return Result.Success<IReadOnlyList<AdminShipperListItemDto>>(enriched);
    }
}

public sealed class GetApprovedDocumentContentForAdminHandler(
    IProfilesQueries queries,
    IFileStorageService fileStorage)
{
    public async Task<Result<RetrievedFileStream>> HandleAsync(
        Guid documentId,
        CancellationToken cancellationToken)
    {
        if (documentId == Guid.Empty)
        {
            return Result.Failure<RetrievedFileStream>(
                DomainError.NotFound(ProfilesErrors.ApprovedDocumentNotFound));
        }

        var doc = await queries.GetApprovedDocumentByIdAsync(documentId, cancellationToken);
        if (doc is null)
        {
            return Result.Failure<RetrievedFileStream>(
                DomainError.NotFound(ProfilesErrors.ApprovedDocumentNotFound));
        }

        var stream = await fileStorage.OpenReadAsync(doc.FileStorageKey, cancellationToken);
        if (stream is null)
        {
            return Result.Failure<RetrievedFileStream>(
                DomainError.NotFound(ProfilesErrors.ApprovedDocumentNotFound));
        }

        return Result.Success(stream);
    }
}
