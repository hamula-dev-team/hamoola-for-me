using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application;

public sealed class ProfileVerificationApplicationService(
    IUserProfileStore userProfileStore,
    ICommercialProfileStore commercialProfileStore,
    IDriverProfileStore driverProfileStore,
    IProfileDocumentStore documentStore,
    IProfileVerificationStore verificationStore,
    TimeProvider timeProvider)
{
    public async Task<ProfileOperationResult<ProfileRequirementsResponse>> GetRequirementsAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
        var profile = userProfileStore.FindByUserId(userId);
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
        var profile = userProfileStore.FindByUserId(userId);
        if (profile is null)
        {
            return ProfileOperationResult<SubmitVerificationResponse>.Failed(ProfileOperationFailure.ProfileNotFound);
        }

        if (!IsVerificationSupported(profile.ProfileType))
        {
            return ProfileOperationResult<SubmitVerificationResponse>.Failed(ProfileOperationFailure.RequirementsNotSupported);
        }

        var verification = verificationStore.FindByUserProfileId(profile.Id);
        if (verification?.Status is VerificationStatus.Submitted or VerificationStatus.Rejected or VerificationStatus.Approved)
        {
            return ProfileOperationResult<SubmitVerificationResponse>.Failed(ProfileOperationFailure.VerificationAlreadyClosed);
        }

        var missing = FindMissingFields(userId, profile);
        if (missing.Count > 0)
        {
            return ProfileOperationResult<SubmitVerificationResponse>.Failed(
                ProfileOperationFailure.ProfileIncomplete,
                missing);
        }

        var now = timeProvider.GetUtcNow();
        var submissionNumber = (verification?.SubmissionNumber ?? 0) + 1;
        var snapshot = BuildSnapshot(userId, profile, submissionNumber);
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
            if (!verificationStore.TryCreate(verification))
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
            if (!verificationStore.TryUpdate(verification))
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
        var profile = userProfileStore.FindByUserId(userId);
        if (profile is null)
        {
            return ProfileOperationResult<ProfileVerificationStatusView>.Failed(ProfileOperationFailure.ProfileNotFound);
        }

        var verification = verificationStore.FindByUserProfileId(profile.Id);
        return ProfileOperationResult<ProfileVerificationStatusView>.Success(ToOwnerStatus(verification));
    }

    public async Task<ProfileOperationResult<ProfileVerificationStatusView>> GetMyVerificationAsync(
        Guid userId,
        Guid verificationId,
        CancellationToken cancellationToken)
    {
        await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
        var verification = verificationStore.FindById(verificationId);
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
        var all = verificationStore.FindByStatus(VerificationStatus.Submitted)
            .Select(item => (Case: item, Submitted: item.Events.LastOrDefault(entry => entry.Type == VerificationEventType.Submitted)))
            .Where(item => item.Submitted is not null)
            .OrderBy(item => item.Submitted!.OccurredAtUtc)
            .ToArray();
        var items = all
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(item =>
            {
                var profile = userProfileStore.FindByUserId(item.Case.UserId);
                return profile is null
                    ? null
                    : new VerificationReviewQueueItem(
                        item.Case.Id,
                        item.Case.UserId,
                        profile.FullName,
                        profile.ProfileType,
                        item.Case.Status,
                        item.Case.SubmissionNumber,
                        item.Submitted!.OccurredAtUtc);
            })
            .Where(item => item is not null)
            .Cast<VerificationReviewQueueItem>()
            .ToArray();

        return ProfileOperationResult<VerificationReviewQueueResponse>.Success(
            new VerificationReviewQueueResponse(items, page, pageSize, all.Length));
    }

    public async Task<ProfileOperationResult<VerificationReviewDetails>> GetReviewDetailsAsync(
        Guid verificationId,
        CancellationToken cancellationToken)
    {
        await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
        var verification = verificationStore.FindById(verificationId);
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
        var verification = verificationStore.FindById(verificationId);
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
        return verificationStore.TryUpdate(verification)
            ? ProfileOperationResult<VerificationReviewActionResponse>.Success(
                new VerificationReviewActionResponse(verification.Id, verification.Status, verification.SubmissionNumber, now))
            : ProfileOperationResult<VerificationReviewActionResponse>.Failed(ProfileOperationFailure.ReviewFailure);
    }

    public async Task<ProfileOperationResult<ProfileDocumentContent>> GetReviewDocumentAsync(
        Guid documentId,
        CancellationToken cancellationToken)
    {
        await using var lease = await userProfileStore.AcquireLockAsync(cancellationToken);
        var document = documentStore.Find(documentId);
        if (document is null)
        {
            return ProfileOperationResult<ProfileDocumentContent>.Failed(ProfileOperationFailure.DocumentNotFound);
        }

        var profile = userProfileStore.FindByUserId(document.UserId);
        var verification = profile is null ? null : verificationStore.FindByUserProfileId(profile.Id);
        var isPartOfReview = verification is not null &&
            verification.Events
                .Where(item => item.Type == VerificationEventType.Submitted)
                .Any(item => item.Snapshot?.Documents.Any(entry => entry.Id == documentId) == true);

        return !isPartOfReview
            ? ProfileOperationResult<ProfileDocumentContent>.Failed(ProfileOperationFailure.DocumentNotFound)
            : ProfileOperationResult<ProfileDocumentContent>.Success(
                new ProfileDocumentContent(document.ContentType, document.FileName, document.Content));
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
        var verification = verificationStore.FindById(verificationId);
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
        return verificationStore.TryUpdate(verification)
            ? ProfileOperationResult<VerificationReviewActionResponse>.Success(
                new VerificationReviewActionResponse(verification.Id, verification.Status, verification.SubmissionNumber, now))
            : ProfileOperationResult<VerificationReviewActionResponse>.Failed(ProfileOperationFailure.ReviewFailure);
    }

    private IReadOnlyList<string> FindMissingFields(Guid userId, UserProfile profile)
    {
        var missing = new List<string>();
        var identity = profile.IdentityData;
        Require(missing, identity is not null && !string.IsNullOrWhiteSpace(identity.FullName), "IdentityData.FullName");
        Require(missing, identity?.DocumentType is not null, "IdentityData.DocumentType");
        Require(missing, !string.IsNullOrWhiteSpace(identity?.Nationality), "IdentityData.Nationality");
        Require(missing, !string.IsNullOrWhiteSpace(identity?.DocumentNumber), "IdentityData.DocumentNumber");
        Require(missing, !string.IsNullOrWhiteSpace(identity?.IssuingAuthority), "IdentityData.IssuingAuthority");
        Require(missing, HasDocument(userId, identity?.PersonalPhotoDocumentId, ProfileDocumentType.PersonalPhoto), "Documents.PersonalPhoto");
        Require(missing, HasDocument(userId, identity?.IdentityFrontDocumentId, ProfileDocumentType.IdentityFront), "Documents.IdentityFront");
        if (identity?.DocumentType == IdentityDocumentType.NationalId)
        {
            Require(missing, HasDocument(userId, identity.IdentityBackDocumentId, ProfileDocumentType.IdentityBack), "Documents.IdentityBack");
        }

        if (identity?.DocumentType is null)
        {
            Require(missing, false, "Documents.IdentityBack");
        }

        if (profile.ProfileType == UserProfileType.CommercialRequester)
        {
            var commercial = commercialProfileStore.FindByUserProfileId(profile.Id)?.RegistryData;
            var representative = commercialProfileStore.FindByUserProfileId(profile.Id)?.RepresentativeData;
            Require(missing, !string.IsNullOrWhiteSpace(commercial?.BusinessName), "CommercialRegistryData.BusinessName");
            Require(missing, !string.IsNullOrWhiteSpace(commercial?.RegistrationNumber), "CommercialRegistryData.RegistrationNumber");
            Require(missing, !string.IsNullOrWhiteSpace(commercial?.LegalForm), "CommercialRegistryData.LegalForm");
            Require(missing, !string.IsNullOrWhiteSpace(commercial?.BusinessActivity), "CommercialRegistryData.BusinessActivity");
            Require(missing, !string.IsNullOrWhiteSpace(commercial?.IssuingOffice), "CommercialRegistryData.IssuingOffice");
            Require(missing, commercial?.RegistrationDate is not null, "CommercialRegistryData.RegistrationDate");
            Require(missing, !string.IsNullOrWhiteSpace(commercial?.RegisteredAddress), "CommercialRegistryData.RegisteredAddress");
            var hasFront = HasDocument(userId, commercial?.RegistryFrontDocumentId, ProfileDocumentType.CommercialRegistryFront);
            var hasBack = HasDocument(userId, commercial?.RegistryBackDocumentId, ProfileDocumentType.CommercialRegistryBack);
            var hasPdf = HasDocument(userId, commercial?.RegistryPdfDocumentId, ProfileDocumentType.CommercialRegistryPdf);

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
                Require(missing, HasDocument(userId, representative?.AuthorizationDocumentId, ProfileDocumentType.RepresentativeAuthorization), "Documents.RepresentativeAuthorization");
            }
        }
        else if (profile.ProfileType == UserProfileType.Driver)
        {
            var driver = driverProfileStore.FindByUserProfileId(profile.Id);
            var license = driver?.LicenseData;
            var vehicle = driver?.VehicleData;
            Require(missing, !string.IsNullOrWhiteSpace(license?.LicenseNumber), "DriverLicenseData.LicenseNumber");
            Require(missing, !string.IsNullOrWhiteSpace(license?.Category), "DriverLicenseData.Category");
            Require(missing, !string.IsNullOrWhiteSpace(license?.IssuingAuthority), "DriverLicenseData.IssuingAuthority");
            Require(missing, license?.IssueDate is not null, "DriverLicenseData.IssueDate");
            Require(missing, license?.ExpiryDate is not null, "DriverLicenseData.ExpiryDate");
            Require(missing, HasDocument(userId, license?.FrontDocumentId, ProfileDocumentType.DriverLicenseFront), "Documents.DriverLicenseFront");
            Require(missing, HasDocument(userId, license?.BackDocumentId, ProfileDocumentType.DriverLicenseBack), "Documents.DriverLicenseBack");

            Require(missing, !string.IsNullOrWhiteSpace(vehicle?.VehicleType), "VehicleData.VehicleType");
            Require(missing, !string.IsNullOrWhiteSpace(vehicle?.Category), "VehicleData.Category");
            Require(missing, !string.IsNullOrWhiteSpace(vehicle?.Manufacturer), "VehicleData.Manufacturer");
            Require(missing, !string.IsNullOrWhiteSpace(vehicle?.Model), "VehicleData.Model");
            Require(missing, vehicle?.Year is >= 1900 and <= 2100, "VehicleData.Year");
            Require(missing, !string.IsNullOrWhiteSpace(vehicle?.PlateNumber), "VehicleData.PlateNumber");
            Require(missing, !string.IsNullOrWhiteSpace(vehicle?.Color), "VehicleData.Color");
            Require(missing, !string.IsNullOrWhiteSpace(vehicle?.BodyType), "VehicleData.BodyType");
            Require(missing, HasDocument(userId, vehicle?.FrontDocumentId, ProfileDocumentType.VehicleFront), "Documents.VehicleFront");
            Require(missing, HasDocument(userId, vehicle?.BackDocumentId, ProfileDocumentType.VehicleBack), "Documents.VehicleBack");
            Require(missing, HasDocument(userId, vehicle?.SideDocumentId, ProfileDocumentType.VehicleSide), "Documents.VehicleSide");
            Require(missing, HasDocument(userId, vehicle?.PlateDocumentId, ProfileDocumentType.VehiclePlate), "Documents.VehiclePlate");
        }

        return missing;
    }

    private ProfileVerificationSnapshot BuildSnapshot(Guid userId, UserProfile profile, int submissionNumber)
    {
        var commercialProfile = profile.ProfileType == UserProfileType.CommercialRequester
            ? commercialProfileStore.FindByUserProfileId(profile.Id)
            : null;
        var driverProfile = profile.ProfileType == UserProfileType.Driver
            ? driverProfileStore.FindByUserProfileId(profile.Id)
            : null;
        var ids = CollectDocumentIds(profile.IdentityData, commercialProfile, driverProfile);
        var documents = documentStore.FindByUserId(userId)
            .Where(document => ids.Contains(document.Id))
            .Select(document => new ProfileDocumentView(
                document.Id,
                document.Type,
                document.ContentType,
                document.Content.LongLength,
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

        if (profile.ProfileType == UserProfileType.CommercialRequester)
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

    private bool HasDocument(Guid userId, Guid? documentId, ProfileDocumentType type)
    {
        if (documentId is null) return false;
        var document = documentStore.Find(documentId.Value);
        return document is not null && document.UserId == userId && document.Type == type;
    }

    private static bool IsVerificationSupported(UserProfileType profileType) =>
        profileType is UserProfileType.IndividualRequester or UserProfileType.CommercialRequester or UserProfileType.Driver;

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
