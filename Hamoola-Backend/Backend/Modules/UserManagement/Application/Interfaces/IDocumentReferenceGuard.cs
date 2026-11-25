namespace Hamoola.UserManagement.Application.Interfaces;

public interface IDocumentReferenceGuard
{
    Task<bool> HasHistoricalReferencesAsync(string storagePath, CancellationToken cancellationToken = default);
    Task<bool> HasHistoricalReferencesByDocumentIdAsync(Guid documentId, CancellationToken cancellationToken = default);
}

