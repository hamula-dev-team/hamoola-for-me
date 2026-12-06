using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application.Interfaces;

public sealed record PagedResult<T>(
    IReadOnlyList<T> Items,
    int Page,
    int PageSize,
    int TotalCount,
    int TotalPages)
{
    public static PagedResult<T> Create(IReadOnlyList<T> items, int page, int pageSize, int totalCount)
    {
        var totalPages = pageSize > 0 ? (int)Math.Ceiling((double)totalCount / pageSize) : 0;
        return new PagedResult<T>(items, page, pageSize, totalCount, totalPages);
    }
}

public interface IUserProfileStore
{
    ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken);
    Task<UserProfile?> FindByUserIdAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<bool> TryCreateAsync(UserProfile profile, CancellationToken cancellationToken = default);
    UserProfile? FindByUserId(Guid userId) => FindByUserIdAsync(userId).GetAwaiter().GetResult();
    bool TryCreate(UserProfile profile) => TryCreateAsync(profile).GetAwaiter().GetResult();
}

public interface IIndividualProfileStore
{
    Task<IndividualRequesterProfile?> FindByUserProfileIdAsync(Guid userProfileId, CancellationToken cancellationToken = default);
    Task<bool> TryCreateAsync(IndividualRequesterProfile profile, CancellationToken cancellationToken = default);
    IndividualRequesterProfile? FindByUserProfileId(Guid userProfileId) => FindByUserProfileIdAsync(userProfileId).GetAwaiter().GetResult();
    bool TryCreate(IndividualRequesterProfile profile) => TryCreateAsync(profile).GetAwaiter().GetResult();
}

public interface ICommercialProfileStore
{
    Task<CommercialRequesterProfile?> FindByUserProfileIdAsync(Guid userProfileId, CancellationToken cancellationToken = default);
    Task<bool> TryCreateAsync(CommercialRequesterProfile profile, CancellationToken cancellationToken = default);
    Task<bool> TryUpdateAsync(CommercialRequesterProfile profile, CancellationToken cancellationToken = default);
    CommercialRequesterProfile? FindByUserProfileId(Guid userProfileId) => FindByUserProfileIdAsync(userProfileId).GetAwaiter().GetResult();
    bool TryCreate(CommercialRequesterProfile profile) => TryCreateAsync(profile).GetAwaiter().GetResult();
    bool TryUpdate(CommercialRequesterProfile profile) => TryUpdateAsync(profile).GetAwaiter().GetResult();
}

public interface IDriverProfileStore
{
    Task<DriverProfile?> FindByUserProfileIdAsync(Guid userProfileId, CancellationToken cancellationToken = default);
    Task<bool> TryCreateAsync(DriverProfile profile, CancellationToken cancellationToken = default);
    Task<bool> TryUpdateAsync(DriverProfile profile, CancellationToken cancellationToken = default);
    DriverProfile? FindByUserProfileId(Guid userProfileId) => FindByUserProfileIdAsync(userProfileId).GetAwaiter().GetResult();
    bool TryCreate(DriverProfile profile) => TryCreateAsync(profile).GetAwaiter().GetResult();
    bool TryUpdate(DriverProfile profile) => TryUpdateAsync(profile).GetAwaiter().GetResult();
}

public interface ITransportOfficeProfileStore
{
    Task<TransportOfficeProfile?> FindByUserProfileIdAsync(Guid userProfileId, CancellationToken cancellationToken = default);
    Task<bool> TryCreateAsync(TransportOfficeProfile profile, CancellationToken cancellationToken = default);
    TransportOfficeProfile? FindByUserProfileId(Guid userProfileId) => FindByUserProfileIdAsync(userProfileId).GetAwaiter().GetResult();
    bool TryCreate(TransportOfficeProfile profile) => TryCreateAsync(profile).GetAwaiter().GetResult();
}

public interface ITransportCompanyProfileStore
{
    Task<TransportCompanyProfile?> FindByUserProfileIdAsync(Guid userProfileId, CancellationToken cancellationToken = default);
    Task<bool> TryCreateAsync(TransportCompanyProfile profile, CancellationToken cancellationToken = default);
    TransportCompanyProfile? FindByUserProfileId(Guid userProfileId) => FindByUserProfileIdAsync(userProfileId).GetAwaiter().GetResult();
    bool TryCreate(TransportCompanyProfile profile) => TryCreateAsync(profile).GetAwaiter().GetResult();
}

public interface IProfileTypeResolver
{
    UserProfileType? Resolve(UserAccountType accountType);
}

public sealed record ProfileDocumentMetadata(
    Guid Id,
    Guid UserId,
    ProfileDocumentType Type,
    string ContentType,
    string FileName,
    long Length,
    DateTimeOffset UploadedAtUtc);

public interface IProfileDocumentStore
{
    Task<ProfileDocumentMetadata?> FindMetadataAsync(Guid documentId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ProfileDocumentMetadata>> FindByUserIdAsync(Guid userId, CancellationToken cancellationToken = default);
    Task<byte[]?> GetContentAsync(Guid documentId, CancellationToken cancellationToken = default);
    Task<ProfileDocumentRecord?> FindAsync(Guid documentId, CancellationToken cancellationToken = default);
    Task<bool> TryCreateAsync(ProfileDocumentRecord document, CancellationToken cancellationToken = default);
    Task<bool> RemoveAsync(Guid documentId, Guid ownerUserId, CancellationToken cancellationToken = default);

    ProfileDocumentRecord? Find(Guid documentId) => FindAsync(documentId).GetAwaiter().GetResult();
    IReadOnlyList<ProfileDocumentMetadata> FindByUserId(Guid userId) => FindByUserIdAsync(userId).GetAwaiter().GetResult();
    bool TryCreate(ProfileDocumentRecord document) => TryCreateAsync(document).GetAwaiter().GetResult();
    bool Remove(Guid documentId, Guid ownerUserId) => RemoveAsync(documentId, ownerUserId).GetAwaiter().GetResult();
}

public interface IProfileVerificationStore
{
    Task<ProfileVerificationCase?> FindByIdAsync(Guid verificationId, CancellationToken cancellationToken = default);
    Task<ProfileVerificationCase?> FindByUserProfileIdAsync(Guid userProfileId, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<ProfileVerificationCase>> FindByStatusAsync(VerificationStatus status, CancellationToken cancellationToken = default);
    Task<PagedResult<ProfileVerificationCase>> GetQueueAsync(VerificationStatus status, int page, int pageSize, CancellationToken cancellationToken = default);
    Task<bool> TryCreateAsync(ProfileVerificationCase verificationCase, CancellationToken cancellationToken = default);
    Task<bool> TryUpdateAsync(ProfileVerificationCase verificationCase, CancellationToken cancellationToken = default);

    ProfileVerificationCase? FindById(Guid verificationId) => FindByIdAsync(verificationId).GetAwaiter().GetResult();
    ProfileVerificationCase? FindByUserProfileId(Guid userProfileId) => FindByUserProfileIdAsync(userProfileId).GetAwaiter().GetResult();
    IReadOnlyList<ProfileVerificationCase> FindByStatus(VerificationStatus status) => FindByStatusAsync(status).GetAwaiter().GetResult();
    bool TryCreate(ProfileVerificationCase verificationCase) => TryCreateAsync(verificationCase).GetAwaiter().GetResult();
    bool TryUpdate(ProfileVerificationCase verificationCase) => TryUpdateAsync(verificationCase).GetAwaiter().GetResult();
}
