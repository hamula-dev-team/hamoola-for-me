using Hamoola.Modules.Profiles.Application.Features.Shippers;

namespace Hamoola.Modules.Profiles.Application.Abstractions;

public interface IProfilesQueries
{
    Task<IReadOnlyList<AdminShipperListItemDto>> ListShippersAsync(CancellationToken cancellationToken);

    Task<StoredApprovedDocumentDto?> GetApprovedDocumentByIdAsync(Guid documentId, CancellationToken cancellationToken);
}
