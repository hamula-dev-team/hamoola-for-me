using System.Collections.Concurrent;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Infrastructure;

public sealed class InMemoryProfileData
{
    public SemaphoreSlim Mutex { get; } = new(1, 1);
    public ConcurrentDictionary<Guid, UserProfile> UserProfilesByUserId { get; } = new();
    public ConcurrentDictionary<Guid, IndividualRequesterProfile> IndividualProfilesByUserProfileId { get; } = new();
    public ConcurrentDictionary<Guid, CommercialRequesterProfile> CommercialProfilesByUserProfileId { get; } = new();
    public ConcurrentDictionary<Guid, DriverProfile> DriverProfilesByUserProfileId { get; } = new();
    public ConcurrentDictionary<Guid, TransportOfficeProfile> TransportOfficeProfilesByUserProfileId { get; } = new();
    public ConcurrentDictionary<Guid, TransportCompanyProfile> TransportCompanyProfilesByUserProfileId { get; } = new();
    public ConcurrentDictionary<Guid, ProfileDocumentRecord> DocumentsById { get; } = new();
    public ConcurrentDictionary<Guid, ProfileVerificationCase> VerificationCasesById { get; } = new();
}

public sealed class InMemoryUserProfileStore(InMemoryProfileData data) : IUserProfileStore
{
    public async ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken)
    {
        await data.Mutex.WaitAsync(cancellationToken);
        return new ProfileStoreLease(data.Mutex);
    }

    public Task<UserProfile?> FindByUserIdAsync(Guid userId, CancellationToken cancellationToken = default) =>
        Task.FromResult(FindByUserId(userId));

    public Task<bool> TryCreateAsync(UserProfile profile, CancellationToken cancellationToken = default) =>
        Task.FromResult(TryCreate(profile));

    public UserProfile? FindByUserId(Guid userId) => data.UserProfilesByUserId.GetValueOrDefault(userId);

    public bool TryCreate(UserProfile profile) => data.UserProfilesByUserId.TryAdd(profile.UserId, profile);
}

public sealed class InMemoryIndividualProfileStore(InMemoryProfileData data) : IIndividualProfileStore
{
    public Task<IndividualRequesterProfile?> FindByUserProfileIdAsync(Guid userProfileId, CancellationToken cancellationToken = default) =>
        Task.FromResult(FindByUserProfileId(userProfileId));

    public Task<bool> TryCreateAsync(IndividualRequesterProfile profile, CancellationToken cancellationToken = default) =>
        Task.FromResult(TryCreate(profile));

    public IndividualRequesterProfile? FindByUserProfileId(Guid userProfileId) =>
        data.IndividualProfilesByUserProfileId.GetValueOrDefault(userProfileId);

    public bool TryCreate(IndividualRequesterProfile profile) =>
        data.IndividualProfilesByUserProfileId.TryAdd(profile.UserProfileId, profile);
}

public sealed class InMemoryCommercialProfileStore(InMemoryProfileData data) : ICommercialProfileStore
{
    public Task<CommercialRequesterProfile?> FindByUserProfileIdAsync(Guid userProfileId, CancellationToken cancellationToken = default) =>
        Task.FromResult(FindByUserProfileId(userProfileId));

    public Task<bool> TryCreateAsync(CommercialRequesterProfile profile, CancellationToken cancellationToken = default) =>
        Task.FromResult(TryCreate(profile));

    public Task<bool> TryUpdateAsync(CommercialRequesterProfile profile, CancellationToken cancellationToken = default) =>
        Task.FromResult(TryUpdate(profile));

    public CommercialRequesterProfile? FindByUserProfileId(Guid userProfileId) =>
        data.CommercialProfilesByUserProfileId.GetValueOrDefault(userProfileId);

    public bool TryCreate(CommercialRequesterProfile profile) =>
        data.CommercialProfilesByUserProfileId.TryAdd(profile.UserProfileId, profile);

    public bool TryUpdate(CommercialRequesterProfile profile) =>
        data.CommercialProfilesByUserProfileId.TryUpdateExisting(profile.UserProfileId, profile);
}

public sealed class InMemoryDriverProfileStore(InMemoryProfileData data) : IDriverProfileStore
{
    public Task<DriverProfile?> FindByUserProfileIdAsync(Guid userProfileId, CancellationToken cancellationToken = default) =>
        Task.FromResult(FindByUserProfileId(userProfileId));

    public Task<bool> TryCreateAsync(DriverProfile profile, CancellationToken cancellationToken = default) =>
        Task.FromResult(TryCreate(profile));

    public Task<bool> TryUpdateAsync(DriverProfile profile, CancellationToken cancellationToken = default) =>
        Task.FromResult(TryUpdate(profile));

    public DriverProfile? FindByUserProfileId(Guid userProfileId) =>
        data.DriverProfilesByUserProfileId.GetValueOrDefault(userProfileId);

    public bool TryCreate(DriverProfile profile) =>
        data.DriverProfilesByUserProfileId.TryAdd(profile.UserProfileId, profile);

    public bool TryUpdate(DriverProfile profile) =>
        data.DriverProfilesByUserProfileId.TryUpdateExisting(profile.UserProfileId, profile);
}

public sealed class InMemoryTransportOfficeProfileStore(InMemoryProfileData data) : ITransportOfficeProfileStore
{
    public Task<TransportOfficeProfile?> FindByUserProfileIdAsync(Guid userProfileId, CancellationToken cancellationToken = default) =>
        Task.FromResult(FindByUserProfileId(userProfileId));

    public Task<bool> TryCreateAsync(TransportOfficeProfile profile, CancellationToken cancellationToken = default) =>
        Task.FromResult(TryCreate(profile));

    public TransportOfficeProfile? FindByUserProfileId(Guid userProfileId) =>
        data.TransportOfficeProfilesByUserProfileId.GetValueOrDefault(userProfileId);

    public bool TryCreate(TransportOfficeProfile profile) =>
        data.TransportOfficeProfilesByUserProfileId.TryAdd(profile.UserProfileId, profile);
}

public sealed class InMemoryTransportCompanyProfileStore(InMemoryProfileData data) : ITransportCompanyProfileStore
{
    public Task<TransportCompanyProfile?> FindByUserProfileIdAsync(Guid userProfileId, CancellationToken cancellationToken = default) =>
        Task.FromResult(FindByUserProfileId(userProfileId));

    public Task<bool> TryCreateAsync(TransportCompanyProfile profile, CancellationToken cancellationToken = default) =>
        Task.FromResult(TryCreate(profile));

    public TransportCompanyProfile? FindByUserProfileId(Guid userProfileId) =>
        data.TransportCompanyProfilesByUserProfileId.GetValueOrDefault(userProfileId);

    public bool TryCreate(TransportCompanyProfile profile) =>
        data.TransportCompanyProfilesByUserProfileId.TryAdd(profile.UserProfileId, profile);
}

internal sealed class ProfileStoreLease(SemaphoreSlim mutex) : IAsyncDisposable
{
    private SemaphoreSlim? _mutex = mutex;

    public ValueTask DisposeAsync()
    {
        Interlocked.Exchange(ref _mutex, null)?.Release();
        return ValueTask.CompletedTask;
    }
}

public sealed class InMemoryProfileDocumentStore(InMemoryProfileData data) : IProfileDocumentStore
{
    public Task<ProfileDocumentMetadata?> FindMetadataAsync(Guid documentId, CancellationToken cancellationToken = default)
    {
        if (!data.DocumentsById.TryGetValue(documentId, out var document))
        {
            return Task.FromResult<ProfileDocumentMetadata?>(null);
        }

        return Task.FromResult<ProfileDocumentMetadata?>(ToMetadata(document));
    }

    public Task<IReadOnlyList<ProfileDocumentMetadata>> FindByUserIdAsync(Guid userId, CancellationToken cancellationToken = default)
    {
        var list = data.DocumentsById.Values
            .Where(document => document.UserId == userId)
            .Select(ToMetadata)
            .ToArray();
        return Task.FromResult<IReadOnlyList<ProfileDocumentMetadata>>(list);
    }

    public Task<byte[]?> GetContentAsync(Guid documentId, CancellationToken cancellationToken = default)
    {
        if (!data.DocumentsById.TryGetValue(documentId, out var document))
        {
            return Task.FromResult<byte[]?>(null);
        }

        return Task.FromResult<byte[]?>(document.Content.ToArray());
    }

    public Task<ProfileDocumentRecord?> FindAsync(Guid documentId, CancellationToken cancellationToken = default) =>
        Task.FromResult(Find(documentId));

    public Task<bool> TryCreateAsync(ProfileDocumentRecord document, CancellationToken cancellationToken = default) =>
        Task.FromResult(TryCreate(document));

    public Task<bool> RemoveAsync(Guid documentId, Guid ownerUserId, CancellationToken cancellationToken = default) =>
        Task.FromResult(Remove(documentId, ownerUserId));

    public ProfileDocumentRecord? Find(Guid documentId) =>
        data.DocumentsById.TryGetValue(documentId, out var document) ? Copy(document) : null;

    public IReadOnlyList<ProfileDocumentRecord> FindByUserId(Guid userId) =>
        data.DocumentsById.Values
            .Where(document => document.UserId == userId)
            .Select(Copy)
            .ToArray();

    public bool TryCreate(ProfileDocumentRecord document) =>
        data.DocumentsById.TryAdd(document.Id, Copy(document));

    public bool Remove(Guid documentId, Guid ownerUserId)
    {
        if (!data.DocumentsById.TryGetValue(documentId, out var document) || document.UserId != ownerUserId)
        {
            return false;
        }

        return data.DocumentsById.TryRemove(documentId, out _);
    }

    private static ProfileDocumentMetadata ToMetadata(ProfileDocumentRecord document) =>
        new(
            document.Id,
            document.UserId,
            document.Type,
            document.ContentType,
            document.FileName,
            document.Content.LongLength,
            document.UploadedAtUtc);

    private static ProfileDocumentRecord Copy(ProfileDocumentRecord document) => new()
    {
        Id = document.Id,
        UserId = document.UserId,
        Type = document.Type,
        ContentType = document.ContentType,
        FileName = document.FileName,
        Content = document.Content.ToArray(),
        UploadedAtUtc = document.UploadedAtUtc
    };
}

public sealed class InMemoryProfileVerificationStore(InMemoryProfileData data) : IProfileVerificationStore
{
    public Task<ProfileVerificationCase?> FindByIdAsync(Guid verificationId, CancellationToken cancellationToken = default) =>
        Task.FromResult(FindById(verificationId));

    public Task<ProfileVerificationCase?> FindByUserProfileIdAsync(Guid userProfileId, CancellationToken cancellationToken = default) =>
        Task.FromResult(FindByUserProfileId(userProfileId));

    public Task<IReadOnlyList<ProfileVerificationCase>> FindByStatusAsync(VerificationStatus status, CancellationToken cancellationToken = default) =>
        Task.FromResult(FindByStatus(status));

    public Task<PagedResult<ProfileVerificationCase>> GetQueueAsync(
        VerificationStatus status,
        int page,
        int pageSize,
        CancellationToken cancellationToken = default)
    {
        var cases = data.VerificationCasesById.Values
            .Where(item => item.Status == status)
            .OrderBy(item => item.Events.LastOrDefault(entry => entry.Type == VerificationEventType.Submitted)?.OccurredAtUtc ?? item.UpdatedAtUtc)
            .ToArray();

        var totalCount = cases.Length;
        var pagedItems = cases
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToArray();

        return Task.FromResult(PagedResult<ProfileVerificationCase>.Create(pagedItems, page, pageSize, totalCount));
    }

    public Task<bool> TryCreateAsync(ProfileVerificationCase verificationCase, CancellationToken cancellationToken = default) =>
        Task.FromResult(TryCreate(verificationCase));

    public Task<bool> TryUpdateAsync(ProfileVerificationCase verificationCase, CancellationToken cancellationToken = default) =>
        Task.FromResult(TryUpdate(verificationCase));

    public ProfileVerificationCase? FindById(Guid verificationId) =>
        data.VerificationCasesById.GetValueOrDefault(verificationId);

    public ProfileVerificationCase? FindByUserProfileId(Guid userProfileId) =>
        data.VerificationCasesById.Values.FirstOrDefault(item => item.UserProfileId == userProfileId);

    public IReadOnlyList<ProfileVerificationCase> FindByStatus(VerificationStatus status) =>
        data.VerificationCasesById.Values
            .Where(item => item.Status == status)
            .OrderBy(item => item.UpdatedAtUtc)
            .ToArray();

    public bool TryCreate(ProfileVerificationCase verificationCase) =>
        data.VerificationCasesById.TryAdd(verificationCase.Id, verificationCase);

    public bool TryUpdate(ProfileVerificationCase verificationCase) =>
        data.VerificationCasesById.TryUpdateExisting(verificationCase.Id, verificationCase);
}

internal static class InMemoryStoreUpdates
{
    public static bool TryUpdateExisting<TKey, TValue>(
        this ConcurrentDictionary<TKey, TValue> dictionary,
        TKey key,
        TValue value)
        where TKey : notnull
        where TValue : class
    {
        while (dictionary.TryGetValue(key, out var current))
        {
            if (dictionary.TryUpdate(key, value, current))
            {
                return true;
            }
        }

        return false;
    }
}
