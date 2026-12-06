using Hamoola.BuildingBlocks.Responses;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application;

public sealed class ProfileVerificationApplicationService(
    IUserProfileStore userProfileStore,
    ICommercialProfileStore commercialProfileStore,
    IDriverProfileStore driverProfileStore,
    IProfileDocumentStore documentStore,
    IProfileVerificationStore verificationStore,
    TimeProvider timeProvider,
    IProfileVerificationStatusReader? verificationStatusReader = null)
{
    public async Task<ProfileOperationResult<ProfileRequirementsResponse>> GetRequirementsAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
        var profile = await userProfileStore.FindByUserIdAsync(userId, cancellationToken);
        if (profile is null)
        {
            return ProfileOperationResult<ProfileRequirementsResponse>.Failed(ProfileOperationFailure.ProfileNotFound);
        }

        return ProfileOperationResult<ProfileRequirementsResponse>.Success(BuildRequirements(profile));
    }

    public async Task<ProfileOperationResult<SubmitVerificationResponse>> SubmitAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
        var profile = await userProfileStore.FindByUserIdAsync(userId, cancellationToken);
        if (profile is null)
        {
            return ProfileOperationResult<SubmitVerificationResponse>.Failed(ProfileOperationFailure.ProfileNotFound);
        }

        if (!IsVerificationSupported(profile.ProfileType))
        {
            return ProfileOperationResult<SubmitVerificationResponse>.Failed(ProfileOperationFailure.RequirementsNotSupported);
        }

        var verification = await verificationStore.FindByUserProfileIdAsync(profile.Id, cancellationToken);
        if (verification?.Status == VerificationStatus.Approved ||
            profile.IsIdentityApproved ||
            string.Equals(profile.VerificationStatus, "Verified", StringComparison.Ordinal) ||
            (verificationStatusReader is not null &&
             (await verificationStatusReader.GetStatusByUserProfileIdAsync(profile.Id, cancellationToken)).Status == VerificationStatus.Approved))
        {
            return ProfileOperationResult<SubmitVerificationResponse>.Failed(ProfileOperationFailure.DraftApproved);
        }

        if (verification?.Status is VerificationStatus.Submitted or VerificationStatus.Rejected)
        {
            return ProfileOperationResult<SubmitVerificationResponse>.Failed(ProfileOperationFailure.VerificationAlreadyClosed);
        }

        var missing = await FindMissingFieldsAsync(userId, profile, cancellationToken);
        if (missing.Count > 0)
        {
            return ProfileOperationResult<SubmitVerificationResponse>.Failed(
                ProfileOperationFailure.ProfileIncomplete,
                missing);
        }

        var now = timeProvider.GetUtcNow();
        var submissionNumber = (verification?.SubmissionNumber ?? 0) + 1;
        var snapshot = await BuildSnapshotAsync(userId, profile, submissionNumber, cancellationToken);
        if (verification is null)
        {
            verification = new ProfileVerificationCase
            {
                Id = Guid.NewGuid(),
                UserProfileId = profile.Id,
                UserId = userId,
                Status = VerificationStatus.Submitted,
                SubmissionNumber = submissionNumber,
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            };
            verification.Events.Add(new ProfileVerificationEvent(
                VerificationEventType.Submitted,
                submissionNumber,
                userId,
                now,
                null,
                snapshot));
            if (!await verificationStore.TryCreateAsync(verification, cancellationToken))
            {
                return ProfileOperationResult<SubmitVerificationResponse>.Failed(ProfileOperationFailure.ReviewFailure);
            }
        }
        else
        {
            verification.Status = VerificationStatus.Submitted;
            verification.SubmissionNumber = submissionNumber;
            verification.UpdatedAtUtc = now;
            verification.Events.Add(new ProfileVerificationEvent(
                VerificationEventType.Submitted,
                submissionNumber,
                userId,
                now,
                null,
                snapshot));
            if (!await verificationStore.TryUpdateAsync(verification, cancellationToken))
            {
                return ProfileOperationResult<SubmitVerificationResponse>.Failed(ProfileOperationFailure.ReviewFailure);
            }
        }

        profile.UpdatedAtUtc = now;
        return ProfileOperationResult<SubmitVerificationResponse>.Success(
            new SubmitVerificationResponse(verification.Id, verification.Status, submissionNumber, now));
    }

    public async Task<ProfileOperationResult<ProfileVerificationStatusView>> GetMyStatusAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
        var profile = await userProfileStore.FindByUserIdAsync(userId, cancellationToken);
        if (profile is null)
        {
            return ProfileOperationResult<ProfileVerificationStatusView>.Failed(ProfileOperationFailure.ProfileNotFound);
        }

        if (verificationStatusReader is not null)
        {
            var persistedStatus = await verificationStatusReader.GetStatusByUserProfileIdAsync(profile.Id, cancellationToken);
            return ProfileOperationResult<ProfileVerificationStatusView>.Success(persistedStatus);
        }

        var verification = await verificationStore.FindByUserProfileIdAsync(profile.Id, cancellationToken);
        return ProfileOperationResult<ProfileVerificationStatusView>.Success(ToOwnerStatus(verification));
    }

    public async Task<ProfileOperationResult<ProfileVerificationStatusView>> GetMyVerificationAsync(
        Guid userId,
        Guid verificationId,
        CancellationToken cancellationToken)
    {
        await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
        if (verificationStatusReader is not null)
        {
            var persistedVerification = await verificationStatusReader.GetByVerificationIdAsync(userId, verificationId, cancellationToken);
            return persistedVerification is null
                ? ProfileOperationResult<ProfileVerificationStatusView>.Failed(ProfileOperationFailure.VerificationNotFound)
                : ProfileOperationResult<ProfileVerificationStatusView>.Success(persistedVerification);
        }

        var verification = await verificationStore.FindByIdAsync(verificationId, cancellationToken);
        return verification is null || verification.UserId != userId
            ? ProfileOperationResult<ProfileVerificationStatusView>.Failed(ProfileOperationFailure.VerificationNotFound)
            : ProfileOperationResult<ProfileVerificationStatusView>.Success(ToOwnerStatus(verification));
    }

    public async Task<ProfileOperationResult<VerificationReviewQueueResponse>> GetReviewQueueAsync(
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        if (page < 1 || pageSize is < 1 or > 100)
        {
            return ProfileOperationResult<VerificationReviewQueueResponse>.Failed(ProfileOperationFailure.InvalidRequest);
        }

        await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
        var pagedResult = await verificationStore.GetQueueAsync(VerificationStatus.Submitted, page, pageSize, cancellationToken);

        var items = new List<VerificationReviewQueueItem>();
        foreach (var item in pagedResult.Items)
        {
            var profile = await userProfileStore.FindByUserIdAsync(item.UserId, cancellationToken);
            var submitted = item.Events.LastOrDefault(entry => entry.Type == VerificationEventType.Submitted);
            if (profile is not null && submitted is not null)
            {
                items.Add(new VerificationReviewQueueItem(
                    item.Id,
                    item.UserId,
                    profile.FullName,
                    profile.ProfileType,
                    item.Status,
                    item.SubmissionNumber,
                    submitted.OccurredAtUtc));
            }
        }

        return ProfileOperationResult<VerificationReviewQueueResponse>.Success(
            new VerificationReviewQueueResponse(items, page, pageSize, pagedResult.TotalCount));
    }

    public async Task<ProfileOperationResult<VerificationReviewDetails>> GetReviewDetailsAsync(
        Guid verificationId,
        CancellationToken cancellationToken)
    {
        await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
        var verification = await verificationStore.FindByIdAsync(verificationId, cancellationToken);
        if (verification is null || !verification.Events.Any(item => item.Type == VerificationEventType.Submitted))
        {
            return ProfileOperationResult<VerificationReviewDetails>.Failed(ProfileOperationFailure.VerificationNotFound);
        }

        return ProfileOperationResult<VerificationReviewDetails>.Success(ToReviewDetails(verification));
    }

    public async Task<ProfileOperationResult<VerificationReviewActionResponse>> ApproveAsync(
        Guid reviewerUserId,
        Guid verificationId,
        CancellationToken cancellationToken)
    {
        return await DecideAsync(reviewerUserId, verificationId, VerificationEventType.Approved, null, cancellationToken);
    }

    public async Task<ProfileOperationResult<VerificationReviewActionResponse>> RejectAsync(
        Guid reviewerUserId,
        Guid verificationId,
        string? internalReason,
        CancellationToken cancellationToken)
    {
        var reason = NormalizeOptionalReason(internalReason);
        if (reason is { Length: > 1000 })
        {
            return ProfileOperationResult<VerificationReviewActionResponse>.Failed(ProfileOperationFailure.InvalidRequest);
        }

        return await DecideAsync(reviewerUserId, verificationId, VerificationEventType.Rejected, reason, cancellationToken);
    }

    public async Task<ProfileOperationResult<VerificationReviewActionResponse>> ReopenAsync(
        Guid reviewerUserId,
        Guid verificationId,
        string internalReason,
        CancellationToken cancellationToken)
    {
        var reason = NormalizeOptionalReason(internalReason);
        if (reviewerUserId == Guid.Empty || string.IsNullOrWhiteSpace(reason))
        {
            return ProfileOperationResult<VerificationReviewActionResponse>.Failed(ProfileOperationFailure.ReopenReasonRequired);
        }

        if (reason.Length > 1000)
        {
            return ProfileOperationResult<VerificationReviewActionResponse>.Failed(ProfileOperationFailure.InvalidRequest);
        }

        await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
        var verification = await verificationStore.FindByIdAsync(verificationId, cancellationToken);
        if (verification is null)
        {
            return ProfileOperationResult<VerificationReviewActionResponse>.Failed(ProfileOperationFailure.VerificationNotFound);
        }

        if (verification.Status != VerificationStatus.Rejected)
        {
            return ProfileOperationResult<VerificationReviewActionResponse>.Failed(ProfileOperationFailure.VerificationAlreadyClosed);
        }

        var now = timeProvider.GetUtcNow();
        verification.Status = VerificationStatus.Draft;
        verification.UpdatedAtUtc = now;
        verification.Events.Add(new ProfileVerificationEvent(
            VerificationEventType.Reopened,
            verification.SubmissionNumber,
            reviewerUserId,
            now,
            reason,
            null));
        return await verificationStore.TryUpdateAsync(verification, cancellationToken)
            ? ProfileOperationResult<VerificationReviewActionResponse>.Success(
                new VerificationReviewActionResponse(verification.Id, verification.Status, verification.SubmissionNumber, now))
            : ProfileOperationResult<VerificationReviewActionResponse>.Failed(ProfileOperationFailure.ReviewFailure);
    }

    public async Task<ProfileOperationResult<ProfileDocumentContent>> GetReviewDocumentAsync(
        Guid documentId,
        CancellationToken cancellationToken)
    {
        await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
        var metadata = await documentStore.FindMetadataAsync(documentId, cancellationToken);
        if (metadata is null)
        {
            return ProfileOperationResult<ProfileDocumentContent>.Failed(ProfileOperationFailure.DocumentNotFound);
        }

        var profile = await userProfileStore.FindByUserIdAsync(metadata.UserId, cancellationToken);
        var verification = profile is null ? null : await verificationStore.FindByUserProfileIdAsync(profile.Id, cancellationToken);
        var isPartOfReview = verification is not null &&
            verification.Events
                .Where(item => item.Type == VerificationEventType.Submitted)
                .Any(item => item.Snapshot?.Documents.Any(entry => entry.Id == documentId) == true);

        if (!isPartOfReview)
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

    private async Task<ProfileOperationResult<VerificationReviewActionResponse>> DecideAsync(
        Guid reviewerUserId,
        Guid verificationId,
        VerificationEventType decision,
        string? internalReason,
        CancellationToken cancellationToken)
    {
        if (reviewerUserId == Guid.Empty)
        {
            return ProfileOperationResult<VerificationReviewActionResponse>.Failed(ProfileOperationFailure.InvalidRequest);
        }

        await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
        var verification = await verificationStore.FindByIdAsync(verificationId, cancellationToken);
        if (verification is null)
        {
            return ProfileOperationResult<VerificationReviewActionResponse>.Failed(ProfileOperationFailure.VerificationNotFound);
        }

        if (verification.Status != VerificationStatus.Submitted)
        {
            return ProfileOperationResult<VerificationReviewActionResponse>.Failed(ProfileOperationFailure.VerificationNotSubmitted);
        }

        var now = timeProvider.GetUtcNow();
        verification.Status = decision == VerificationEventType.Approved
            ? VerificationStatus.Approved
            : VerificationStatus.Rejected;
        verification.UpdatedAtUtc = now;
        verification.Events.Add(new ProfileVerificationEvent(
            decision,
            verification.SubmissionNumber,
            reviewerUserId,
            now,
            internalReason,
            null));
        return await verificationStore.TryUpdateAsync(verification, cancellationToken)
            ? ProfileOperationResult<VerificationReviewActionResponse>.Success(
                new VerificationReviewActionResponse(verification.Id, verification.Status, verification.SubmissionNumber, now))
            : ProfileOperationResult<VerificationReviewActionResponse>.Failed(ProfileOperationFailure.ReviewFailure);
    }

    private async Task<IReadOnlyList<string>> FindMissingFieldsAsync(
        Guid userId,
        UserProfile profile,
        CancellationToken cancellationToken)
    {
        var missing = new List<string>();
        var identity = profile.IdentityData;
        Require(missing, identity is not null && !string.IsNullOrWhiteSpace(identity.FullName), "IdentityData.FullName");
        Require(missing, identity?.DocumentType is not null, "IdentityData.DocumentType");
        Require(missing, !string.IsNullOrWhiteSpace(identity?.Nationality), "IdentityData.Nationality");
        Require(missing, !string.IsNullOrWhiteSpace(identity?.DocumentNumber), "IdentityData.DocumentNumber");
        Require(missing, !string.IsNullOrWhiteSpace(identity?.IssuingAuthority), "IdentityData.IssuingAuthority");
        Require(missing, await HasDocumentAsync(userId, identity?.PersonalPhotoDocumentId, ProfileDocumentType.PersonalPhoto, cancellationToken), "Documents.PersonalPhoto");
        Require(missing, await HasDocumentAsync(userId, identity?.IdentityFrontDocumentId, ProfileDocumentType.IdentityFront, cancellationToken), "Documents.IdentityFront");
        if (identity?.DocumentType == IdentityDocumentType.NationalId)
        {
            Require(missing, await HasDocumentAsync(userId, identity.IdentityBackDocumentId, ProfileDocumentType.IdentityBack, cancellationToken), "Documents.IdentityBack");
        }

        if (identity?.DocumentType is null)
        {
            Require(missing, false, "Documents.IdentityBack");
        }

        if (profile.ProfileType is UserProfileType.IndividualMerchant or UserProfileType.CompanyMerchant)
        {
            var commercialProfile = await commercialProfileStore.FindByUserProfileIdAsync(profile.Id, cancellationToken);
            var commercial = commercialProfile?.RegistryData;
            var representative = commercialProfile?.RepresentativeData;
            Require(missing, !string.IsNullOrWhiteSpace(commercial?.BusinessName), "CommercialRegistryData.BusinessName");
            Require(missing, !string.IsNullOrWhiteSpace(commercial?.RegistrationNumber), "CommercialRegistryData.RegistrationNumber");
            Require(missing, !string.IsNullOrWhiteSpace(commercial?.LegalForm), "CommercialRegistryData.LegalForm");
            Require(missing, !string.IsNullOrWhiteSpace(commercial?.BusinessActivity), "CommercialRegistryData.BusinessActivity");
            Require(missing, !string.IsNullOrWhiteSpace(commercial?.IssuingOffice), "CommercialRegistryData.IssuingOffice");
            Require(missing, commercial?.RegistrationDate is not null, "CommercialRegistryData.RegistrationDate");
            Require(missing, !string.IsNullOrWhiteSpace(commercial?.RegisteredAddress), "CommercialRegistryData.RegisteredAddress");
            var hasFront = await HasDocumentAsync(userId, commercial?.RegistryFrontDocumentId, ProfileDocumentType.CommercialRegistryFront, cancellationToken);
            var hasBack = await HasDocumentAsync(userId, commercial?.RegistryBackDocumentId, ProfileDocumentType.CommercialRegistryBack, cancellationToken);
            var hasPdf = await HasDocumentAsync(userId, commercial?.RegistryPdfDocumentId, ProfileDocumentType.CommercialRegistryPdf, cancellationToken);

            if (!hasPdf)
            {
                if (hasFront && !hasBack)
                {
                    missing.Add("Documents.CommercialRegistryBack");
                }
                else if (!hasFront && hasBack)
                {
                    missing.Add("Documents.CommercialRegistryFront");
                }
                else if (!hasFront && !hasBack)
                {
                    missing.Add("Documents.CommercialRegistryDocument");
                }
            }
            Require(missing, commercial?.ApplicantIsRegisteredOwnerOrManager is not null, "CommercialRegistryData.ApplicantIsRegisteredOwnerOrManager");

            if (commercial?.ApplicantIsRegisteredOwnerOrManager == false)
            {
                Require(missing, !string.IsNullOrWhiteSpace(representative?.FullName), "RepresentativeData.FullName");
                Require(missing, representative?.IdentityDocumentType is not null, "RepresentativeData.IdentityDocumentType");
                Require(missing, !string.IsNullOrWhiteSpace(representative?.IdentityDocumentNumber), "RepresentativeData.IdentityDocumentNumber");
                Require(missing, await HasDocumentAsync(userId, representative?.AuthorizationDocumentId, ProfileDocumentType.RepresentativeAuthorization, cancellationToken), "Documents.RepresentativeAuthorization");
            }
        }
        else if (profile.ProfileType == UserProfileType.Driver)
        {
            var driver = await driverProfileStore.FindByUserProfileIdAsync(profile.Id, cancellationToken);
            var license = driver?.LicenseData;
            var vehicle = driver?.VehicleData;
            Require(missing, !string.IsNullOrWhiteSpace(license?.LicenseNumber), "DriverLicenseData.LicenseNumber");
            Require(missing, !string.IsNullOrWhiteSpace(license?.Category), "DriverLicenseData.Category");
            Require(missing, !string.IsNullOrWhiteSpace(license?.IssuingAuthority), "DriverLicenseData.IssuingAuthority");
            Require(missing, license?.IssueDate is not null, "DriverLicenseData.IssueDate");
            Require(missing, license?.ExpiryDate is not null, "DriverLicenseData.ExpiryDate");
            Require(missing, await HasDocumentAsync(userId, license?.FrontDocumentId, ProfileDocumentType.DriverLicenseFront, cancellationToken), "Documents.DriverLicenseFront");
            Require(missing, await HasDocumentAsync(userId, license?.BackDocumentId, ProfileDocumentType.DriverLicenseBack, cancellationToken), "Documents.DriverLicenseBack");

            Require(missing, !string.IsNullOrWhiteSpace(vehicle?.VehicleType), "VehicleData.VehicleType");
            Require(missing, !string.IsNullOrWhiteSpace(vehicle?.Category), "VehicleData.Category");
            Require(missing, !string.IsNullOrWhiteSpace(vehicle?.Manufacturer), "VehicleData.Manufacturer");
            Require(missing, !string.IsNullOrWhiteSpace(vehicle?.Model), "VehicleData.Model");
            Require(missing, vehicle?.Year is >= 1900 and <= 2100, "VehicleData.Year");
            Require(missing, !string.IsNullOrWhiteSpace(vehicle?.PlateNumber), "VehicleData.PlateNumber");
            Require(missing, !string.IsNullOrWhiteSpace(vehicle?.Color), "VehicleData.Color");
            Require(missing, !string.IsNullOrWhiteSpace(vehicle?.BodyType), "VehicleData.BodyType");
            Require(missing, await HasDocumentAsync(userId, vehicle?.FrontDocumentId, ProfileDocumentType.VehicleFront, cancellationToken), "Documents.VehicleFront");
            Require(missing, await HasDocumentAsync(userId, vehicle?.BackDocumentId, ProfileDocumentType.VehicleBack, cancellationToken), "Documents.VehicleBack");
            Require(missing, await HasDocumentAsync(userId, vehicle?.SideDocumentId, ProfileDocumentType.VehicleSide, cancellationToken), "Documents.VehicleSide");
            Require(missing, await HasDocumentAsync(userId, vehicle?.PlateDocumentId, ProfileDocumentType.VehiclePlate, cancellationToken), "Documents.VehiclePlate");
        }

        return missing;
    }

    private async Task<ProfileVerificationSnapshot> BuildSnapshotAsync(
        Guid userId,
        UserProfile profile,
        int submissionNumber,
        CancellationToken cancellationToken)
    {
        var commercialProfile = profile.ProfileType is UserProfileType.IndividualMerchant or UserProfileType.CompanyMerchant
            ? await commercialProfileStore.FindByUserProfileIdAsync(profile.Id, cancellationToken)
            : null;
        var driverProfile = profile.ProfileType == UserProfileType.Driver
            ? await driverProfileStore.FindByUserProfileIdAsync(profile.Id, cancellationToken)
            : null;
        var ids = CollectDocumentIds(profile.IdentityData, commercialProfile, driverProfile);
        var metadataList = await documentStore.FindByUserIdAsync(userId, cancellationToken);
        var documents = metadataList
            .Where(document => ids.Contains(document.Id))
            .Select(document => new ProfileDocumentView(
                document.Id,
                document.Type,
                document.ContentType,
                document.Length,
                document.UploadedAtUtc))
            .OrderBy(document => document.Type)
            .ToArray();

        return new ProfileVerificationSnapshot(
            submissionNumber,
            profile.ProfileType,
            profile.FullName,
            profile.IdentityData,
            commercialProfile?.RegistryData,
            commercialProfile?.RepresentativeData,
            driverProfile?.LicenseData,
            driverProfile?.VehicleData,
            documents);
    }

    private static HashSet<Guid> CollectDocumentIds(
        IdentityProfileData? identity,
        CommercialRequesterProfile? commercial,
        DriverProfile? driver)
    {
        var ids = new HashSet<Guid>();
        Add(ids, identity?.PersonalPhotoDocumentId);
        Add(ids, identity?.IdentityFrontDocumentId);
        Add(ids, identity?.IdentityBackDocumentId);
        Add(ids, identity?.SelfieDocumentId);
        Add(ids, commercial?.RegistryData?.RegistryFrontDocumentId);
        Add(ids, commercial?.RegistryData?.RegistryBackDocumentId);
        Add(ids, commercial?.RegistryData?.RegistryPdfDocumentId);
        Add(ids, commercial?.RegistryData?.TaxCardDocumentId);
        Add(ids, commercial?.RepresentativeData?.AuthorizationDocumentId);
        Add(ids, driver?.LicenseData?.FrontDocumentId);
        Add(ids, driver?.LicenseData?.BackDocumentId);
        Add(ids, driver?.VehicleData?.FrontDocumentId);
        Add(ids, driver?.VehicleData?.BackDocumentId);
        Add(ids, driver?.VehicleData?.SideDocumentId);
        Add(ids, driver?.VehicleData?.PlateDocumentId);
        return ids;
    }

    private static ProfileRequirementsResponse BuildRequirements(UserProfile profile)
    {
        if (!IsVerificationSupported(profile.ProfileType))
        {
            return new ProfileRequirementsResponse(profile.ProfileType, false, [], []);
        }

        var fields = new List<ProfileRequirement>
        {
            new("IdentityData.FullName", true),
            new("IdentityData.DocumentType", true),
            new("IdentityData.Nationality", true),
            new("IdentityData.DocumentNumber", true),
            new("IdentityData.IssuingAuthority", true),
            new("IdentityData.IssueDate", false),
            new("IdentityData.ExpiryDate", false),
            new("IdentityData.BirthPlace", false),
            new("IdentityData.BirthDate", false)
        };
        var documents = new List<ProfileRequirement>
        {
            new("PersonalPhoto", true),
            new("IdentityFront", true),
            new("IdentityBack", false, true),
            new("IdentitySelfie", false)
        };

        if (profile.ProfileType is UserProfileType.IndividualMerchant or UserProfileType.CompanyMerchant)
        {
            fields.AddRange([
                new("CommercialRegistryData.BusinessName", true),
                new("CommercialRegistryData.RegistrationNumber", true),
                new("CommercialRegistryData.LegalForm", true),
                new("CommercialRegistryData.BusinessActivity", true),
                new("CommercialRegistryData.IssuingOffice", true),
                new("CommercialRegistryData.RegistrationDate", true),
                new("CommercialRegistryData.RenewalOrExpiryDate", false),
                new("CommercialRegistryData.RegisteredAddress", true),
                new("CommercialRegistryData.BusinessDescription", false),
                new("CommercialRegistryData.TaxNumber", false),
                new("CommercialRegistryData.ApplicantIsRegisteredOwnerOrManager", true),
                new("RepresentativeData.FullName", false, true),
                new("RepresentativeData.IdentityDocumentType", false, true),
                new("RepresentativeData.IdentityDocumentNumber", false, true)
            ]);
            documents.AddRange([
                new("CommercialRegistryFront", false, true),
                new("CommercialRegistryBack", false, true),
                new("CommercialRegistryPdf", false, true),
                new("TaxCard", false, true),
                new("RepresentativeAuthorization", false, true)
            ]);
        }
        else if (profile.ProfileType == UserProfileType.Driver)
        {
            fields.AddRange([
                new("DriverLicenseData.LicenseNumber", true),
                new("DriverLicenseData.Category", true),
                new("DriverLicenseData.IssuingAuthority", true),
                new("DriverLicenseData.IssueDate", true),
                new("DriverLicenseData.ExpiryDate", true),
                new("VehicleData.VehicleType", true),
                new("VehicleData.Category", true),
                new("VehicleData.Manufacturer", true),
                new("VehicleData.Model", true),
                new("VehicleData.Year", true),
                new("VehicleData.PlateNumber", true),
                new("VehicleData.Color", true),
                new("VehicleData.BodyType", true),
                new("VehicleData.MaximumCapacity", false),
                new("VehicleData.CapacityUnit", false),
                new("VehicleData.Volume", false),
                new("VehicleData.TrailersCount", false),
                new("VehicleData.CargoTypes", false),
                new("VehicleData.ServiceAreas", false),
                new("VehicleData.OperatingNotes", false)
            ]);
            documents.AddRange([
                new("DriverLicenseFront", true),
                new("DriverLicenseBack", true),
                new("VehicleFront", true),
                new("VehicleBack", true),
                new("VehicleSide", true),
                new("VehiclePlate", true)
            ]);
        }

        return new ProfileRequirementsResponse(profile.ProfileType, true, fields, documents);
    }

    private static VerificationReviewDetails ToReviewDetails(ProfileVerificationCase verification)
    {
        var latestSubmission = verification.Events.LastOrDefault(item => item.Type == VerificationEventType.Submitted);
        var history = verification.Events
            .Select(item => new VerificationHistoryItem(
                item.Type,
                item.SubmissionNumber,
                item.ActorUserId,
                item.OccurredAtUtc,
                item.InternalReason))
            .ToArray();
        return new VerificationReviewDetails(
            verification.Id,
            verification.UserId,
            verification.Status,
            latestSubmission?.Snapshot,
            history);
    }

    private ProfileVerificationStatusView ToOwnerStatus(ProfileVerificationCase? verification)
    {
        if (verification is null)
        {
            return new ProfileVerificationStatusView(null, null, 0, true, null, null);
        }

        var submitted = verification.Events.LastOrDefault(item => item.Type == VerificationEventType.Submitted);
        var reviewed = verification.Events.LastOrDefault(item => item.Type is VerificationEventType.Approved or VerificationEventType.Rejected);
        return new ProfileVerificationStatusView(
            verification.Id,
            verification.Status,
            verification.SubmissionNumber,
            verification.Status == VerificationStatus.Draft,
            submitted?.OccurredAtUtc,
            reviewed?.OccurredAtUtc);
    }

    private async Task<bool> HasDocumentAsync(Guid userId, Guid? documentId, ProfileDocumentType type, CancellationToken cancellationToken)
    {
        if (documentId is null) return false;
        var metadata = await documentStore.FindMetadataAsync(documentId.Value, cancellationToken);
        return metadata is not null && metadata.UserId == userId && metadata.Type == type;
    }

    private static bool IsVerificationSupported(UserProfileType profileType) =>
        profileType is UserProfileType.Customer or UserProfileType.IndividualMerchant or UserProfileType.CompanyMerchant or UserProfileType.Driver;

    private static void Require(ICollection<string> missing, bool isValid, string code)
    {
        if (!isValid) missing.Add(code);
    }

    private static void Add(ISet<Guid> ids, Guid? id)
    {
        if (id is not null) ids.Add(id.Value);
    }

    private static string? NormalizeOptionalReason(string? reason) =>
        string.IsNullOrWhiteSpace(reason) ? null : reason.Trim();
}
