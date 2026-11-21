using System.Collections.Concurrent;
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

    public UserProfile? FindByUserId(Guid userId) => data.UserProfilesByUserId.GetValueOrDefault(userId);

    public bool TryCreate(UserProfile profile) => data.UserProfilesByUserId.TryAdd(profile.UserId, profile);
}

public sealed class InMemoryIndividualProfileStore(InMemoryProfileData data) : IIndividualProfileStore
{
    public IndividualRequesterProfile? FindByUserProfileId(Guid userProfileId) =>
        data.IndividualProfilesByUserProfileId.GetValueOrDefault(userProfileId);

    public bool TryCreate(IndividualRequesterProfile profile) =>
        data.IndividualProfilesByUserProfileId.TryAdd(profile.UserProfileId, profile);
}

public sealed class InMemoryCommercialProfileStore(InMemoryProfileData data) : ICommercialProfileStore
{
    public CommercialRequesterProfile? FindByUserProfileId(Guid userProfileId) =>
        data.CommercialProfilesByUserProfileId.GetValueOrDefault(userProfileId);

    public bool TryCreate(CommercialRequesterProfile profile) =>
        data.CommercialProfilesByUserProfileId.TryAdd(profile.UserProfileId, profile);

    public bool TryUpdate(CommercialRequesterProfile profile) =>
        data.CommercialProfilesByUserProfileId.TryUpdateExisting(profile.UserProfileId, profile);
}

public sealed class InMemoryDriverProfileStore(InMemoryProfileData data) : IDriverProfileStore
{
    public DriverProfile? FindByUserProfileId(Guid userProfileId) =>
        data.DriverProfilesByUserProfileId.GetValueOrDefault(userProfileId);

    public bool TryCreate(DriverProfile profile) =>
        data.DriverProfilesByUserProfileId.TryAdd(profile.UserProfileId, profile);

    public bool TryUpdate(DriverProfile profile) =>
        data.DriverProfilesByUserProfileId.TryUpdateExisting(profile.UserProfileId, profile);
}

public sealed class InMemoryTransportOfficeProfileStore(InMemoryProfileData data) : ITransportOfficeProfileStore
{
    public TransportOfficeProfile? FindByUserProfileId(Guid userProfileId) =>
        data.TransportOfficeProfilesByUserProfileId.GetValueOrDefault(userProfileId);

    public bool TryCreate(TransportOfficeProfile profile) =>
        data.TransportOfficeProfilesByUserProfileId.TryAdd(profile.UserProfileId, profile);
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
