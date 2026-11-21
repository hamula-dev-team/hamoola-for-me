using System.Text.Json;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application;

public sealed class UserProfileApplicationService(
    IUserProfileStore userProfileStore,
    ICommercialProfileStore commercialProfileStore,
    IDriverProfileStore driverProfileStore,
    IProfileDocumentStore documentStore,
    IProfileVerificationStore verificationStore,
    TimeProvider timeProvider)
{
    private const int MaximumImageLength = 10 * 1024 * 1024;
    private const int MaximumPdfLength = 15 * 1024 * 1024;

    public async Task<ProfileOperationResult<UserProfileView>> GetMyProfileAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            return ProfileOperationResult<UserProfileView>.Failed(ProfileOperationFailure.InvalidRequest);
        }

        await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
        var profile = userProfileStore.FindByUserId(userId);
        return profile is null
            ? ProfileOperationResult<UserProfileView>.Failed(ProfileOperationFailure.ProfileNotFound)
            : BuildProfileView(profile);
    }

    public async Task<ProfileOperationResult<UserProfileView>> UpdateMyProfileAsync(
        Guid userId,
        UpdateMyProfileRequest request,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty || request is null || string.IsNullOrWhiteSpace(request.FullName) ||
            request.FullName.Trim().Length > 160)
        {
            return ProfileOperationResult<UserProfileView>.Failed(ProfileOperationFailure.InvalidRequest);
        }

        await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
        var profile = userProfileStore.FindByUserId(userId);
        if (profile is null)
        {
            return ProfileOperationResult<UserProfileView>.Failed(ProfileOperationFailure.ProfileNotFound);
        }

        var verification = verificationStore.FindByUserProfileId(profile.Id);
        if (verification?.Status is VerificationStatus.Submitted or VerificationStatus.Rejected)
        {
            return ProfileOperationResult<UserProfileView>.Failed(ProfileOperationFailure.VerificationLocked);
        }

        if (!HasCompatibleSections(profile.ProfileType, request))
        {
            return ProfileOperationResult<UserProfileView>.Failed(ProfileOperationFailure.InvalidProfileType);
        }

        var fullName = request.FullName.Trim();
        var identityData = request.IdentityData is null
            ? null
            : request.IdentityData with { FullName = fullName };
        if (!ValidateDocumentReferences(userId, profile.ProfileType, identityData,
                request.CommercialRegistryData, request.RepresentativeData,
                request.DriverLicenseData, request.VehicleData))
        {
            return ProfileOperationResult<UserProfileView>.Failed(ProfileOperationFailure.DocumentNotFound);
        }

        var currentCommercial = profile.ProfileType == UserProfileType.CommercialRequester
            ? commercialProfileStore.FindByUserProfileId(profile.Id)
            : null;
        var currentDriver = profile.ProfileType == UserProfileType.Driver
            ? driverProfileStore.FindByUserProfileId(profile.Id)
            : null;
        if (profile.ProfileType == UserProfileType.CommercialRequester && currentCommercial is null ||
            profile.ProfileType == UserProfileType.Driver && currentDriver is null)
        {
            return ProfileOperationResult<UserProfileView>.Failed(ProfileOperationFailure.ProfileInconsistent);
        }

        var changed = !HasSameProfileData(
            profile,
            currentCommercial,
            currentDriver,
            fullName,
            identityData,
            request.CommercialRegistryData,
            request.RepresentativeData,
            request.DriverLicenseData,
            request.VehicleData);

        if (changed)
        {
            profile.FullName = fullName;
            profile.IdentityData = identityData;
            profile.UpdatedAtUtc = timeProvider.GetUtcNow();

            if (currentCommercial is not null && !commercialProfileStore.TryUpdate(currentCommercial with
                {
                    RegistryData = request.CommercialRegistryData,
                    RepresentativeData = request.RepresentativeData
                }))
            {
                return ProfileOperationResult<UserProfileView>.Failed(ProfileOperationFailure.ProfileInconsistent);
            }

            if (currentDriver is not null && !driverProfileStore.TryUpdate(currentDriver with
                {
                    LicenseData = request.DriverLicenseData,
                    VehicleData = request.VehicleData
                }))
            {
                return ProfileOperationResult<UserProfileView>.Failed(ProfileOperationFailure.ProfileInconsistent);
            }

            if (verification?.Status == VerificationStatus.Approved)
            {
                verification.Status = VerificationStatus.Draft;
                verification.UpdatedAtUtc = profile.UpdatedAtUtc;
                verification.Events.Add(new ProfileVerificationEvent(
                    VerificationEventType.DraftedAfterApprovedChange,
                    verification.SubmissionNumber,
                    userId,
                    profile.UpdatedAtUtc,
                    null,
                    null));
                verificationStore.TryUpdate(verification);
            }
        }

        return BuildProfileView(profile);
    }

    public async Task<ProfileOperationResult<ProfileDocumentUploadResponse>> UploadDocumentAsync(
        Guid userId,
        ProfileDocumentType documentType,
        string fileName,
        byte[] content,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty || !Enum.IsDefined(documentType) || content.Length == 0)
        {
            return ProfileOperationResult<ProfileDocumentUploadResponse>.Failed(ProfileOperationFailure.InvalidRequest);
        }

        var contentType = GetValidatedContentType(documentType, content);
        if (contentType is null)
        {
            return ProfileOperationResult<ProfileDocumentUploadResponse>.Failed(ProfileOperationFailure.InvalidImage);
        }

        var maximumLength = contentType == "application/pdf" ? MaximumPdfLength : MaximumImageLength;
        if (content.Length > maximumLength)
        {
            return ProfileOperationResult<ProfileDocumentUploadResponse>.Failed(ProfileOperationFailure.FileTooLarge);
        }

        await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
        var profile = userProfileStore.FindByUserId(userId);
        if (profile is null)
        {
            return ProfileOperationResult<ProfileDocumentUploadResponse>.Failed(ProfileOperationFailure.ProfileNotFound);
        }

        if (!AllowedDocumentTypes(profile.ProfileType).Contains(documentType))
        {
            return ProfileOperationResult<ProfileDocumentUploadResponse>.Failed(ProfileOperationFailure.InvalidDocumentType);
        }

        var verification = verificationStore.FindByUserProfileId(profile.Id);
        if (verification?.Status is VerificationStatus.Submitted or VerificationStatus.Rejected)
        {
            return ProfileOperationResult<ProfileDocumentUploadResponse>.Failed(ProfileOperationFailure.VerificationLocked);
        }

        var document = new ProfileDocumentRecord
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            Type = documentType,
            ContentType = contentType,
            FileName = Path.GetFileName(fileName),
            Content = content.ToArray(),
            UploadedAtUtc = timeProvider.GetUtcNow()
        };
        if (!documentStore.TryCreate(document))
        {
            return ProfileOperationResult<ProfileDocumentUploadResponse>.Failed(ProfileOperationFailure.ReviewFailure);
        }

        if (verification?.Status == VerificationStatus.Approved)
        {
            verification.Status = VerificationStatus.Draft;
            verification.UpdatedAtUtc = document.UploadedAtUtc;
            verification.Events.Add(new ProfileVerificationEvent(
                VerificationEventType.DraftedAfterApprovedChange,
                verification.SubmissionNumber,
                userId,
                document.UploadedAtUtc,
                null,
                null));
            verificationStore.TryUpdate(verification);
        }

        profile.UpdatedAtUtc = document.UploadedAtUtc;
        return ProfileOperationResult<ProfileDocumentUploadResponse>.Success(
            new ProfileDocumentUploadResponse(ToDocumentView(document)));
    }

    public async Task<ProfileOperationResult<bool>> DeleteDocumentAsync(
        Guid userId,
        Guid documentId,
        CancellationToken cancellationToken)
    {
        await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
        var profile = userProfileStore.FindByUserId(userId);
        if (profile is null)
        {
            return ProfileOperationResult<bool>.Failed(ProfileOperationFailure.ProfileNotFound);
        }

        var verification = verificationStore.FindByUserProfileId(profile.Id);
        if (verification?.Status is VerificationStatus.Submitted or VerificationStatus.Rejected)
        {
            return ProfileOperationResult<bool>.Failed(ProfileOperationFailure.VerificationLocked);
        }

        var document = documentStore.Find(documentId);
        if (document is null || document.UserId != userId)
        {
            return ProfileOperationResult<bool>.Failed(ProfileOperationFailure.DocumentNotFound);
        }

        if (!documentStore.Remove(documentId, userId))
        {
            return ProfileOperationResult<bool>.Failed(ProfileOperationFailure.DocumentNotFound);
        }

        var now = timeProvider.GetUtcNow();
        profile.UpdatedAtUtc = now;
        if (verification?.Status == VerificationStatus.Approved)
        {
            verification.Status = VerificationStatus.Draft;
            verification.UpdatedAtUtc = now;
            verification.Events.Add(new ProfileVerificationEvent(
                VerificationEventType.DraftedAfterApprovedChange,
                verification.SubmissionNumber,
                userId,
                now,
                null,
                null));
            verificationStore.TryUpdate(verification);
        }

        return ProfileOperationResult<bool>.Success(true);
    }

    public async Task<ProfileOperationResult<ProfileDocumentContent>> GetOwnedDocumentAsync(
        Guid userId,
        Guid documentId,
        CancellationToken cancellationToken)
    {
        await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
        var document = documentStore.Find(documentId);
        return document is null || document.UserId != userId
            ? ProfileOperationResult<ProfileDocumentContent>.Failed(ProfileOperationFailure.DocumentNotFound)
            : ProfileOperationResult<ProfileDocumentContent>.Success(
                new ProfileDocumentContent(document.ContentType, document.FileName, document.Content));
    }

    private ProfileOperationResult<UserProfileView> BuildProfileView(UserProfile profile)
    {
        var commercial = profile.ProfileType == UserProfileType.CommercialRequester
            ? commercialProfileStore.FindByUserProfileId(profile.Id)
            : null;
        var driver = profile.ProfileType == UserProfileType.Driver
            ? driverProfileStore.FindByUserProfileId(profile.Id)
            : null;
        if (profile.ProfileType == UserProfileType.CommercialRequester && commercial is null ||
            profile.ProfileType == UserProfileType.Driver && driver is null)
        {
            return ProfileOperationResult<UserProfileView>.Failed(ProfileOperationFailure.ProfileInconsistent);
        }

        var documents = documentStore.FindByUserId(profile.UserId)
            .Select(ToDocumentView)
            .OrderBy(document => document.UploadedAtUtc)
            .ToArray();
        var verification = verificationStore.FindByUserProfileId(profile.Id);
        var latestSubmitted = verification?.Events
            .LastOrDefault(item => item.Type == VerificationEventType.Submitted);
        var latestReview = verification?.Events
            .LastOrDefault(item => item.Type is VerificationEventType.Approved or VerificationEventType.Rejected);

        var view = new UserProfileView(
            profile.Id,
            profile.UserId,
            profile.FullName,
            profile.AccountType,
            profile.RequesterProfileType,
            profile.ProfileType,
            profile.IdentityData,
            commercial is null ? null : new CommercialRequesterProfileView(commercial.RegistryData, commercial.RepresentativeData),
            driver is null ? null : new DriverProfileView(driver.LicenseData, driver.VehicleData),
            documents,
            new ProfileVerificationStatusView(
                verification?.Id,
                verification?.Status,
                verification?.SubmissionNumber ?? 0,
                verification?.Status is null or VerificationStatus.Draft,
                latestSubmitted?.OccurredAtUtc,
                latestReview?.OccurredAtUtc),
            profile.CreatedAtUtc,
            profile.UpdatedAtUtc);

        return ProfileOperationResult<UserProfileView>.Success(view);
    }

    private bool ValidateDocumentReferences(
        Guid userId,
        UserProfileType profileType,
        IdentityProfileData? identity,
        CommercialRegistryData? commercial,
        AuthorizedRepresentativeData? representative,
        DriverLicenseData? license,
        DriverVehicleData? vehicle)
    {
        if (identity is not null &&
            (!OwnsDocument(userId, identity.PersonalPhotoDocumentId, ProfileDocumentType.PersonalPhoto) ||
             !OwnsDocument(userId, identity.IdentityFrontDocumentId, ProfileDocumentType.IdentityFront) ||
             !OwnsDocument(userId, identity.IdentityBackDocumentId, ProfileDocumentType.IdentityBack) ||
             !OwnsDocument(userId, identity.SelfieDocumentId, ProfileDocumentType.IdentitySelfie)))
        {
            return false;
        }

        if (profileType == UserProfileType.CommercialRequester &&
            (commercial is not null &&
             (!OwnsDocument(userId, commercial.RegistryFrontDocumentId, ProfileDocumentType.CommercialRegistryFront) ||
              !OwnsDocument(userId, commercial.RegistryBackDocumentId, ProfileDocumentType.CommercialRegistryBack) ||
              !OwnsDocument(userId, commercial.RegistryPdfDocumentId, ProfileDocumentType.CommercialRegistryPdf) ||
              !OwnsDocument(userId, commercial.TaxCardDocumentId, ProfileDocumentType.TaxCard)) ||
             representative is not null &&
             !OwnsDocument(userId, representative.AuthorizationDocumentId, ProfileDocumentType.RepresentativeAuthorization)))
        {
            return false;
        }

        if (profileType == UserProfileType.Driver &&
            (license is not null &&
             (!OwnsDocument(userId, license.FrontDocumentId, ProfileDocumentType.DriverLicenseFront) ||
              !OwnsDocument(userId, license.BackDocumentId, ProfileDocumentType.DriverLicenseBack)) ||
             vehicle is not null &&
             (!OwnsDocument(userId, vehicle.FrontDocumentId, ProfileDocumentType.VehicleFront) ||
              !OwnsDocument(userId, vehicle.BackDocumentId, ProfileDocumentType.VehicleBack) ||
              !OwnsDocument(userId, vehicle.SideDocumentId, ProfileDocumentType.VehicleSide) ||
              !OwnsDocument(userId, vehicle.PlateDocumentId, ProfileDocumentType.VehiclePlate))))
        {
            return false;
        }

        return true;
    }

    private bool OwnsDocument(Guid userId, Guid? documentId, ProfileDocumentType expectedType)
    {
        if (documentId is null) return true;
        var document = documentStore.Find(documentId.Value);
        return document is not null && document.UserId == userId && document.Type == expectedType;
    }

    private static bool HasCompatibleSections(UserProfileType profileType, UpdateMyProfileRequest request) =>
        profileType switch
        {
            UserProfileType.IndividualRequester => request.CommercialRegistryData is null &&
                request.RepresentativeData is null && request.DriverLicenseData is null && request.VehicleData is null,
            UserProfileType.CommercialRequester => request.DriverLicenseData is null && request.VehicleData is null,
            UserProfileType.Driver => request.CommercialRegistryData is null && request.RepresentativeData is null,
            UserProfileType.TransportOffice => request.IdentityData is null && request.CommercialRegistryData is null &&
                request.RepresentativeData is null && request.DriverLicenseData is null && request.VehicleData is null,
            _ => false
        };

    private static bool HasSameProfileData(
        UserProfile profile,
        CommercialRequesterProfile? commercial,
        DriverProfile? driver,
        string fullName,
        IdentityProfileData? identity,
        CommercialRegistryData? registry,
        AuthorizedRepresentativeData? representative,
        DriverLicenseData? license,
        DriverVehicleData? vehicle)
    {
        var sameRoot = profile.FullName == fullName && profile.IdentityData == identity;
        if (!sameRoot) return false;
        if (commercial is not null)
        {
            return commercial.RegistryData == registry && commercial.RepresentativeData == representative;
        }

        if (driver is not null)
        {
            return driver.LicenseData == license && VehicleDataEquals(driver.VehicleData, vehicle);
        }

        return true;
    }

    private static bool VehicleDataEquals(DriverVehicleData? left, DriverVehicleData? right) =>
        left is null && right is null || left is not null && right is not null &&
        left with { CargoTypes = [], ServiceAreas = [] } == right with { CargoTypes = [], ServiceAreas = [] } &&
        left.CargoTypes.SequenceEqual(right.CargoTypes, StringComparer.Ordinal) &&
        left.ServiceAreas.SequenceEqual(right.ServiceAreas, StringComparer.Ordinal);

    private static IReadOnlySet<ProfileDocumentType> AllowedDocumentTypes(UserProfileType profileType) =>
        profileType switch
        {
            UserProfileType.IndividualRequester => new HashSet<ProfileDocumentType>
            {
                ProfileDocumentType.PersonalPhoto,
                ProfileDocumentType.IdentityFront,
                ProfileDocumentType.IdentityBack,
                ProfileDocumentType.IdentitySelfie
            },
            UserProfileType.CommercialRequester => new HashSet<ProfileDocumentType>
            {
                ProfileDocumentType.PersonalPhoto,
                ProfileDocumentType.IdentityFront,
                ProfileDocumentType.IdentityBack,
                ProfileDocumentType.IdentitySelfie,
                ProfileDocumentType.CommercialRegistryFront,
                ProfileDocumentType.CommercialRegistryBack,
                ProfileDocumentType.CommercialRegistryPdf,
                ProfileDocumentType.TaxCard,
                ProfileDocumentType.RepresentativeAuthorization
            },
            UserProfileType.Driver => new HashSet<ProfileDocumentType>
            {
                ProfileDocumentType.PersonalPhoto,
                ProfileDocumentType.IdentityFront,
                ProfileDocumentType.IdentityBack,
                ProfileDocumentType.IdentitySelfie,
                ProfileDocumentType.DriverLicenseFront,
                ProfileDocumentType.DriverLicenseBack,
                ProfileDocumentType.VehicleFront,
                ProfileDocumentType.VehicleBack,
                ProfileDocumentType.VehicleSide,
                ProfileDocumentType.VehiclePlate
            },
            _ => new HashSet<ProfileDocumentType>()
        };

    private static string? GetValidatedContentType(ProfileDocumentType documentType, ReadOnlySpan<byte> content)
    {
        if (documentType == ProfileDocumentType.CommercialRegistryPdf)
        {
            return IsPdf(content) ? "application/pdf" : null;
        }

        ReadOnlySpan<byte> png = [137, 80, 78, 71, 13, 10, 26, 10];
        if (content.Length >= png.Length && content[..png.Length].SequenceEqual(png)) return "image/png";
        if (content.Length >= 3 && content[0] == 0xFF && content[1] == 0xD8 && content[2] == 0xFF)
        {
            return "image/jpeg";
        }

        return null;
    }

    private static bool IsPdf(ReadOnlySpan<byte> content)
    {
        ReadOnlySpan<byte> header = "%PDF-"u8;
        ReadOnlySpan<byte> eof = "%%EOF"u8;
        if (content.Length < header.Length + eof.Length || !content[..header.Length].SequenceEqual(header))
        {
            return false;
        }

        var tailLength = Math.Min(content.Length, 1024);
        return content[^tailLength..].IndexOf(eof) >= 0;
    }

    private static ProfileDocumentView ToDocumentView(ProfileDocumentRecord document) =>
        new(document.Id, document.Type, document.ContentType, document.Content.LongLength, document.UploadedAtUtc);
}
