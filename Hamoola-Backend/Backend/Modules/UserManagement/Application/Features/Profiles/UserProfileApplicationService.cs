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
    TimeProvider timeProvider,
    ITransportOfficeProfileStore? transportOfficeProfileStore = null,
    ITransportCompanyProfileStore? transportCompanyProfileStore = null,
    IProfileVerificationStatusReader? verificationStatusReader = null)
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
        var profile = await userProfileStore.FindByUserIdAsync(userId, cancellationToken);
        return profile is null
            ? ProfileOperationResult<UserProfileView>.Failed(ProfileOperationFailure.ProfileNotFound)
            : await BuildProfileViewAsync(profile, cancellationToken);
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
        var profile = await userProfileStore.FindByUserIdAsync(userId, cancellationToken);
        if (profile is null)
        {
            return ProfileOperationResult<UserProfileView>.Failed(ProfileOperationFailure.ProfileNotFound);
        }

        var currentCommercial = profile.ProfileType is UserProfileType.IndividualMerchant or UserProfileType.CompanyMerchant
            ? await commercialProfileStore.FindByUserProfileIdAsync(profile.Id, cancellationToken)
            : null;
        var currentDriver = profile.ProfileType == UserProfileType.Driver
            ? await driverProfileStore.FindByUserProfileIdAsync(profile.Id, cancellationToken)
            : null;

        var verification = await verificationStore.FindByUserProfileIdAsync(profile.Id, cancellationToken);
        if (await IsApprovedLockedAsync(
                profile,
                verification,
                cancellationToken,
                currentDriver,
                touchingDriverLicense: request.DriverLicenseData is not null))
        {
            return ProfileOperationResult<UserProfileView>.Failed(ProfileOperationFailure.DraftApproved);
        }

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
        if (!await ValidateDocumentReferencesAsync(userId, profile.ProfileType, identityData,
                request.CommercialRegistryData, request.RepresentativeData,
                request.DriverLicenseData, request.VehicleData, cancellationToken))
        {
            return ProfileOperationResult<UserProfileView>.Failed(ProfileOperationFailure.DocumentNotFound);
        }

        if (profile.ProfileType is UserProfileType.IndividualMerchant or UserProfileType.CompanyMerchant && currentCommercial is null ||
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

            if (currentCommercial is not null && !await commercialProfileStore.TryUpdateAsync(currentCommercial with
                {
                    RegistryData = request.CommercialRegistryData,
                    RepresentativeData = request.RepresentativeData
                }, cancellationToken))
            {
                return ProfileOperationResult<UserProfileView>.Failed(ProfileOperationFailure.ProfileInconsistent);
            }

            if (currentDriver is not null && !await driverProfileStore.TryUpdateAsync(currentDriver with
                {
                    LicenseData = request.DriverLicenseData,
                    VehicleData = request.VehicleData
                }, cancellationToken))
            {
                return ProfileOperationResult<UserProfileView>.Failed(ProfileOperationFailure.ProfileInconsistent);
            }
        }

        return await BuildProfileViewAsync(profile, cancellationToken);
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
        var profile = await userProfileStore.FindByUserIdAsync(userId, cancellationToken);
        if (profile is null)
        {
            return ProfileOperationResult<ProfileDocumentUploadResponse>.Failed(ProfileOperationFailure.ProfileNotFound);
        }

        if (!AllowedDocumentTypes(profile.ProfileType).Contains(documentType))
        {
            return ProfileOperationResult<ProfileDocumentUploadResponse>.Failed(ProfileOperationFailure.InvalidDocumentType);
        }

        var currentDriver = profile.ProfileType == UserProfileType.Driver
            ? await driverProfileStore.FindByUserProfileIdAsync(profile.Id, cancellationToken)
            : null;
        var verification = await verificationStore.FindByUserProfileIdAsync(profile.Id, cancellationToken);
        if (await IsApprovedLockedAsync(
                profile,
                verification,
                cancellationToken,
                currentDriver,
                touchingDriverLicense: documentType is ProfileDocumentType.DriverLicenseFront or ProfileDocumentType.DriverLicenseBack))
        {
            return ProfileOperationResult<ProfileDocumentUploadResponse>.Failed(ProfileOperationFailure.DraftApproved);
        }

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
        if (!await documentStore.TryCreateAsync(document, cancellationToken))
        {
            return ProfileOperationResult<ProfileDocumentUploadResponse>.Failed(ProfileOperationFailure.ReviewFailure);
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
        var profile = await userProfileStore.FindByUserIdAsync(userId, cancellationToken);
        if (profile is null)
        {
            return ProfileOperationResult<bool>.Failed(ProfileOperationFailure.ProfileNotFound);
        }

        var metadata = await documentStore.FindMetadataAsync(documentId, cancellationToken);
        if (metadata is null || metadata.UserId != userId)
        {
            return ProfileOperationResult<bool>.Failed(ProfileOperationFailure.DocumentNotFound);
        }

        var currentDriver = profile.ProfileType == UserProfileType.Driver
            ? await driverProfileStore.FindByUserProfileIdAsync(profile.Id, cancellationToken)
            : null;
        var verification = await verificationStore.FindByUserProfileIdAsync(profile.Id, cancellationToken);
        if (await IsApprovedLockedAsync(
                profile,
                verification,
                cancellationToken,
                currentDriver,
                touchingDriverLicense: metadata.Type is ProfileDocumentType.DriverLicenseFront or ProfileDocumentType.DriverLicenseBack))
        {
            return ProfileOperationResult<bool>.Failed(ProfileOperationFailure.DraftApproved);
        }

        if (verification?.Status is VerificationStatus.Submitted or VerificationStatus.Rejected)
        {
            return ProfileOperationResult<bool>.Failed(ProfileOperationFailure.VerificationLocked);
        }

        if (!await documentStore.RemoveAsync(documentId, userId, cancellationToken))
        {
            return ProfileOperationResult<bool>.Failed(ProfileOperationFailure.DocumentNotFound);
        }

        profile.UpdatedAtUtc = timeProvider.GetUtcNow();
        return ProfileOperationResult<bool>.Success(true);
    }

    private async Task<bool> IsApprovedLockedAsync(
        UserProfile profile,
        ProfileVerificationCase? verification,
        CancellationToken cancellationToken,
        DriverProfile? driver = null,
        bool touchingDriverLicense = false)
    {
        if (verification?.Status == VerificationStatus.Approved ||
            profile.IsIdentityApproved ||
            string.Equals(profile.VerificationStatus, "Verified", StringComparison.Ordinal))
        {
            return true;
        }

        if (touchingDriverLicense && driver?.IsDriverLicenseApproved == true)
        {
            return true;
        }

        if (verificationStatusReader is not null)
        {
            var readerStatus = await verificationStatusReader.GetStatusByUserProfileIdAsync(profile.Id, cancellationToken);
            if (readerStatus.Status == VerificationStatus.Approved)
            {
                return true;
            }
        }

        return false;
    }

    public async Task<ProfileOperationResult<ProfileDocumentContent>> GetOwnedDocumentAsync(
        Guid userId,
        Guid documentId,
        CancellationToken cancellationToken)
    {
        await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
        var metadata = await documentStore.FindMetadataAsync(documentId, cancellationToken);
        if (metadata is null || metadata.UserId != userId)
        {
            return ProfileOperationResult<ProfileDocumentContent>.Failed(ProfileOperationFailure.DocumentNotFound);
        }

        var content = await documentStore.GetContentAsync(documentId, cancellationToken);
        if (content is null)
        {
            return ProfileOperationResult<ProfileDocumentContent>.Failed(ProfileOperationFailure.DocumentNotFound);
        }

        return ProfileOperationResult<ProfileDocumentContent>.Success(
            new ProfileDocumentContent(metadata.ContentType, metadata.FileName, content));
    }

    private async Task<ProfileOperationResult<UserProfileView>> BuildProfileViewAsync(
        UserProfile profile,
        CancellationToken cancellationToken)
    {
        var commercial = profile.ProfileType is UserProfileType.IndividualMerchant or UserProfileType.CompanyMerchant
            ? await commercialProfileStore.FindByUserProfileIdAsync(profile.Id, cancellationToken)
            : null;
        var driver = profile.ProfileType == UserProfileType.Driver
            ? await driverProfileStore.FindByUserProfileIdAsync(profile.Id, cancellationToken)
            : null;
        var office = profile.ProfileType == UserProfileType.TransportOffice && transportOfficeProfileStore is not null
            ? await transportOfficeProfileStore.FindByUserProfileIdAsync(profile.Id, cancellationToken)
            : null;
        var company = profile.ProfileType == UserProfileType.TransportCompany && transportCompanyProfileStore is not null
            ? await transportCompanyProfileStore.FindByUserProfileIdAsync(profile.Id, cancellationToken)
            : null;

        if (profile.ProfileType is UserProfileType.IndividualMerchant or UserProfileType.CompanyMerchant && commercial is null ||
            profile.ProfileType == UserProfileType.Driver && driver is null ||
            profile.ProfileType == UserProfileType.TransportOffice && transportOfficeProfileStore is not null && office is null ||
            profile.ProfileType == UserProfileType.TransportCompany && transportCompanyProfileStore is not null && company is null)
        {
            return ProfileOperationResult<UserProfileView>.Failed(ProfileOperationFailure.ProfileInconsistent);
        }

        var documentMetadataList = await documentStore.FindByUserIdAsync(profile.UserId, cancellationToken);
        var documents = documentMetadataList
            .Select(ToDocumentView)
            .OrderBy(document => document.UploadedAtUtc)
            .ToArray();
        ProfileVerificationStatusView verificationView;
        if (verificationStatusReader is not null)
        {
            verificationView = await verificationStatusReader.GetStatusByUserProfileIdAsync(profile.Id, cancellationToken);
        }
        else
        {
            var verification = await verificationStore.FindByUserProfileIdAsync(profile.Id, cancellationToken);
            var latestSubmitted = verification?.Events
                .LastOrDefault(item => item.Type == VerificationEventType.Submitted);
            var latestReview = verification?.Events
                .LastOrDefault(item => item.Type is VerificationEventType.Approved or VerificationEventType.Rejected);
            verificationView = new ProfileVerificationStatusView(
                verification?.Id,
                verification?.Status,
                verification?.SubmissionNumber ?? 0,
                verification?.Status is null or VerificationStatus.Draft,
                latestSubmitted?.OccurredAtUtc,
                latestReview?.OccurredAtUtc);
        }

        var view = new UserProfileView(
            profile.Id,
            profile.UserId,
            profile.FullName,
            profile.AccountType,
            profile.ProfileType,
            profile.IdentityData,
            commercial is null ? null : new CommercialRequesterProfileView(commercial.RegistryData, commercial.RepresentativeData),
            driver is null ? null : new DriverProfileView(driver.LicenseData, driver.VehicleData),
            documents,
            verificationView,
            profile.CreatedAtUtc,
            profile.UpdatedAtUtc,
            office is null ? null : new TransportOfficeProfileView(
                office.CommercialRegistrationNumber,
                office.BrokerLicenseNumber,
                office.BrokerLicenseExpiryDate,
                office.OfficeManagerName),
            company is null ? null : new TransportCompanyProfileView(
                company.CommercialRegistrationNumber,
                company.TaxNumber,
                company.FleetOperatorLicenseNumber,
                company.FleetOperatorLicenseExpiryDate,
                company.AuthorizedManagerName));

        return ProfileOperationResult<UserProfileView>.Success(view);
    }

    private async Task<bool> ValidateDocumentReferencesAsync(
        Guid userId,
        UserProfileType profileType,
        IdentityProfileData? identity,
        CommercialRegistryData? commercial,
        AuthorizedRepresentativeData? representative,
        DriverLicenseData? license,
        DriverVehicleData? vehicle,
        CancellationToken cancellationToken)
    {
        if (identity is not null &&
            (!await OwnsDocumentAsync(userId, identity.PersonalPhotoDocumentId, ProfileDocumentType.PersonalPhoto, cancellationToken) ||
             !await OwnsDocumentAsync(userId, identity.IdentityFrontDocumentId, ProfileDocumentType.IdentityFront, cancellationToken) ||
             !await OwnsDocumentAsync(userId, identity.IdentityBackDocumentId, ProfileDocumentType.IdentityBack, cancellationToken) ||
             !await OwnsDocumentAsync(userId, identity.SelfieDocumentId, ProfileDocumentType.IdentitySelfie, cancellationToken)))
        {
            return false;
        }

        if (profileType is UserProfileType.IndividualMerchant or UserProfileType.CompanyMerchant &&
            (commercial is not null &&
             (!await OwnsDocumentAsync(userId, commercial.RegistryFrontDocumentId, ProfileDocumentType.CommercialRegistryFront, cancellationToken) ||
              !await OwnsDocumentAsync(userId, commercial.RegistryBackDocumentId, ProfileDocumentType.CommercialRegistryBack, cancellationToken) ||
              !await OwnsDocumentAsync(userId, commercial.RegistryPdfDocumentId, ProfileDocumentType.CommercialRegistryPdf, cancellationToken) ||
              !await OwnsDocumentAsync(userId, commercial.TaxCardDocumentId, ProfileDocumentType.TaxCard, cancellationToken)) ||
             representative is not null &&
             !await OwnsDocumentAsync(userId, representative.AuthorizationDocumentId, ProfileDocumentType.RepresentativeAuthorization, cancellationToken)))
        {
            return false;
        }

        if (profileType == UserProfileType.Driver &&
            (license is not null &&
             (!await OwnsDocumentAsync(userId, license.FrontDocumentId, ProfileDocumentType.DriverLicenseFront, cancellationToken) ||
              !await OwnsDocumentAsync(userId, license.BackDocumentId, ProfileDocumentType.DriverLicenseBack, cancellationToken)) ||
             vehicle is not null &&
             (!await OwnsDocumentAsync(userId, vehicle.FrontDocumentId, ProfileDocumentType.VehicleFront, cancellationToken) ||
              !await OwnsDocumentAsync(userId, vehicle.BackDocumentId, ProfileDocumentType.VehicleBack, cancellationToken) ||
              !await OwnsDocumentAsync(userId, vehicle.SideDocumentId, ProfileDocumentType.VehicleSide, cancellationToken) ||
              !await OwnsDocumentAsync(userId, vehicle.PlateDocumentId, ProfileDocumentType.VehiclePlate, cancellationToken))))
        {
            return false;
        }

        return true;
    }

    private async Task<bool> OwnsDocumentAsync(
        Guid userId,
        Guid? documentId,
        ProfileDocumentType expectedType,
        CancellationToken cancellationToken)
    {
        if (documentId is null) return true;
        var metadata = await documentStore.FindMetadataAsync(documentId.Value, cancellationToken);
        return metadata is not null && metadata.UserId == userId && metadata.Type == expectedType;
    }

    private static bool HasCompatibleSections(UserProfileType profileType, UpdateMyProfileRequest request) =>
        profileType switch
        {
            UserProfileType.Customer => request.CommercialRegistryData is null &&
                request.RepresentativeData is null && request.DriverLicenseData is null && request.VehicleData is null,
            UserProfileType.IndividualMerchant or UserProfileType.CompanyMerchant => request.DriverLicenseData is null && request.VehicleData is null,
            UserProfileType.Driver => request.CommercialRegistryData is null && request.RepresentativeData is null,
            UserProfileType.TransportOffice => request.IdentityData is null && request.CommercialRegistryData is null &&
                request.RepresentativeData is null && request.DriverLicenseData is null && request.VehicleData is null,
            UserProfileType.TransportCompany => request.IdentityData is null && request.CommercialRegistryData is null &&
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
            UserProfileType.Customer => new HashSet<ProfileDocumentType>
            {
                ProfileDocumentType.PersonalPhoto,
                ProfileDocumentType.IdentityFront,
                ProfileDocumentType.IdentityBack,
                ProfileDocumentType.IdentitySelfie
            },
            UserProfileType.IndividualMerchant or UserProfileType.CompanyMerchant => new HashSet<ProfileDocumentType>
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

    private static ProfileDocumentView ToDocumentView(ProfileDocumentMetadata metadata) =>
        new(metadata.Id, metadata.Type, metadata.ContentType, metadata.Length, metadata.UploadedAtUtc);
}
