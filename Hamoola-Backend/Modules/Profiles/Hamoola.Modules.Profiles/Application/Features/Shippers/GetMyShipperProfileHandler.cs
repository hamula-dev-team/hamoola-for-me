using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Modules.Profiles.Application.Abstractions;
using Hamoola.Modules.Profiles.Application.Contracts;
using Hamoola.Modules.Profiles.Domain;

namespace Hamoola.Modules.Profiles.Application.Features.Shippers;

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
