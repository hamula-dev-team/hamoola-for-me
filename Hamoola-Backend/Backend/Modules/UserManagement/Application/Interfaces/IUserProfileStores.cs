using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application.Interfaces;

public interface IUserProfileStore
{
    ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken);
    UserProfile? FindByUserId(Guid userId);
    bool TryCreate(UserProfile profile);
}

public interface IIndividualProfileStore
{
    IndividualRequesterProfile? FindByUserProfileId(Guid userProfileId);
    bool TryCreate(IndividualRequesterProfile profile);
}

public interface ICommercialProfileStore
{
    CommercialRequesterProfile? FindByUserProfileId(Guid userProfileId);
    bool TryCreate(CommercialRequesterProfile profile);
    bool TryUpdate(CommercialRequesterProfile profile);
}

public interface IDriverProfileStore
{
    DriverProfile? FindByUserProfileId(Guid userProfileId);
    bool TryCreate(DriverProfile profile);
    bool TryUpdate(DriverProfile profile);
}

public interface ITransportOfficeProfileStore
{
    TransportOfficeProfile? FindByUserProfileId(Guid userProfileId);
    bool TryCreate(TransportOfficeProfile profile);
}

public interface IProfileTypeResolver
{
    UserProfileType? Resolve(UserAccountType accountType, RequesterProfileType? requesterProfileType);
}

public interface IProfileDocumentStore
{
    ProfileDocumentRecord? Find(Guid documentId);
    IReadOnlyList<ProfileDocumentRecord> FindByUserId(Guid userId);
    bool TryCreate(ProfileDocumentRecord document);
    bool Remove(Guid documentId, Guid ownerUserId);
}

public interface IProfileVerificationStore
{
    ProfileVerificationCase? FindById(Guid verificationId);
    ProfileVerificationCase? FindByUserProfileId(Guid userProfileId);
    IReadOnlyList<ProfileVerificationCase> FindByStatus(UserManagement.Domain.Entities.VerificationStatus status);
    bool TryCreate(ProfileVerificationCase verificationCase);
    bool TryUpdate(ProfileVerificationCase verificationCase);
}
