using System.Text;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Xunit;

namespace Hamoola.UserManagement.Tests;

public sealed class ProfileVerificationTests
{
    [Fact]
    public async Task UploadDocument_ValidatesSignatureAndEnforcesImageLimit()
    {
        var fixture = new ProfileFixture(UserAccountType.Customer);
        var valid = await fixture.Profiles.UploadDocumentAsync(
            fixture.UserId,
            ProfileDocumentType.PersonalPhoto,
            "photo.jpg",
            ValidPng(),
            CancellationToken.None);
        var invalid = await fixture.Profiles.UploadDocumentAsync(
            fixture.UserId,
            ProfileDocumentType.IdentityFront,
            "fake.png",
            Encoding.ASCII.GetBytes("not an image"),
            CancellationToken.None);

        var tooLarge = ValidPng(10 * 1024 * 1024 + 1);
        var oversized = await fixture.Profiles.UploadDocumentAsync(
            fixture.UserId,
            ProfileDocumentType.IdentityFront,
            "large.png",
            tooLarge,
            CancellationToken.None);

        Assert.True(valid.Succeeded);
        Assert.Equal("image/png", valid.Value!.Document.ContentType);
        Assert.False(invalid.Succeeded);
        Assert.Equal(ProfileOperationFailure.InvalidImage, invalid.Failure);
        Assert.False(oversized.Succeeded);
        Assert.Equal(ProfileOperationFailure.FileTooLarge, oversized.Failure);
    }

    [Fact]
    public async Task UploadDocument_AllowsRegistryPdfOnlyForCommercialProfile_AndEnforcesPdfLimit()
    {
        var fixture = new ProfileFixture(UserAccountType.IndividualMerchant);
        var pdf = await fixture.Profiles.UploadDocumentAsync(
            fixture.UserId,
            ProfileDocumentType.CommercialRegistryPdf,
            "registry.pdf",
            ValidPdf(),
            CancellationToken.None);
        var pdfForIdentity = await fixture.Profiles.UploadDocumentAsync(
            fixture.UserId,
            ProfileDocumentType.IdentityFront,
            "identity.pdf",
            ValidPdf(),
            CancellationToken.None);

        var oversized = await fixture.Profiles.UploadDocumentAsync(
            fixture.UserId,
            ProfileDocumentType.CommercialRegistryPdf,
            "large.pdf",
            ValidPdf(15 * 1024 * 1024 + 1),
            CancellationToken.None);

        Assert.True(pdf.Succeeded);
        Assert.Equal("application/pdf", pdf.Value!.Document.ContentType);
        Assert.False(pdfForIdentity.Succeeded);
        Assert.Equal(ProfileOperationFailure.InvalidImage, pdfForIdentity.Failure);
        Assert.False(oversized.Succeeded);
        Assert.Equal(ProfileOperationFailure.FileTooLarge, oversized.Failure);
    }

    [Fact]
    public async Task GetOwnedDocument_DoesNotExposeAnotherUsersDocument()
    {
        var fixture = new ProfileFixture(UserAccountType.Customer);
        var uploaded = await fixture.Profiles.UploadDocumentAsync(
            fixture.UserId,
            ProfileDocumentType.PersonalPhoto,
            "photo.png",
            ValidPng(),
            CancellationToken.None);

        var ownerRead = await fixture.Profiles.GetOwnedDocumentAsync(
            fixture.UserId, uploaded.Value!.Document.Id, CancellationToken.None);
        var otherUserRead = await fixture.Profiles.GetOwnedDocumentAsync(
            Guid.NewGuid(), uploaded.Value.Document.Id, CancellationToken.None);

        Assert.True(ownerRead.Succeeded);
        Assert.False(otherUserRead.Succeeded);
        Assert.Equal(ProfileOperationFailure.DocumentNotFound, otherUserRead.Failure);
    }

    [Fact]
    public async Task Submit_RequiresOnlyApprovedCommonIdentityFieldsAndRequiredImages()
    {
        var fixture = new ProfileFixture(UserAccountType.Customer);

        var incomplete = await fixture.Verifications.SubmitAsync(fixture.UserId, CancellationToken.None);
        await fixture.AddCompleteIndividualIdentityAsync();
        var complete = await fixture.Verifications.SubmitAsync(fixture.UserId, CancellationToken.None);

        Assert.False(incomplete.Succeeded);
        Assert.Equal(ProfileOperationFailure.ProfileIncomplete, incomplete.Failure);
        Assert.Contains("IdentityData.DocumentNumber", incomplete.MissingFields!);
        Assert.True(complete.Succeeded);
        Assert.Equal(VerificationStatus.Submitted, complete.Value!.Status);
    }

    [Fact]
    public async Task RejectedRequestRequiresReviewerReopen_AndApprovedDataChangesAreBlockedWithDraftApproved()
    {
        var fixture = new ProfileFixture(UserAccountType.Customer);
        await fixture.AddCompleteIndividualIdentityAsync();
        var submitted = await fixture.Verifications.SubmitAsync(fixture.UserId, CancellationToken.None);
        var reviewerId = Guid.NewGuid();

        var rejected = await fixture.Verifications.RejectAsync(
            reviewerId, submitted.Value!.VerificationId, "Please correct the document number.", CancellationToken.None);
        var blockedUpdate = await fixture.Profiles.UpdateMyProfileAsync(
            fixture.UserId,
            fixture.IndividualProfileRequest("Changed Name"),
            CancellationToken.None);
        var reopened = await fixture.Verifications.ReopenAsync(
            reviewerId, submitted.Value.VerificationId, "Owner provided corrected information.", CancellationToken.None);
        var submittedAgain = await fixture.Verifications.SubmitAsync(fixture.UserId, CancellationToken.None);
        var approved = await fixture.Verifications.ApproveAsync(
            reviewerId, submitted.Value.VerificationId, CancellationToken.None);
        var blockedAfterApproval = await fixture.Profiles.UpdateMyProfileAsync(
            fixture.UserId,
            fixture.IndividualProfileRequest("Changed Name"),
            CancellationToken.None);
        var blockedUploadAfterApproval = await fixture.Profiles.UploadDocumentAsync(
            fixture.UserId,
            ProfileDocumentType.PersonalPhoto,
            "new_photo.png",
            ValidPng(),
            CancellationToken.None);
        var blockedSubmitAfterApproval = await fixture.Verifications.SubmitAsync(fixture.UserId, CancellationToken.None);
        var history = await fixture.Verifications.GetReviewDetailsAsync(
            submitted.Value.VerificationId, CancellationToken.None);

        Assert.True(rejected.Succeeded);
        Assert.False(blockedUpdate.Succeeded);
        Assert.Equal(ProfileOperationFailure.VerificationLocked, blockedUpdate.Failure);
        Assert.True(reopened.Succeeded);
        Assert.True(submittedAgain.Succeeded);
        Assert.Equal(2, submittedAgain.Value!.SubmissionNumber);
        Assert.True(approved.Succeeded);
        Assert.False(blockedAfterApproval.Succeeded);
        Assert.Equal(ProfileOperationFailure.DraftApproved, blockedAfterApproval.Failure);
        Assert.False(blockedUploadAfterApproval.Succeeded);
        Assert.Equal(ProfileOperationFailure.DraftApproved, blockedUploadAfterApproval.Failure);
        Assert.False(blockedSubmitAfterApproval.Succeeded);
        Assert.Equal(ProfileOperationFailure.DraftApproved, blockedSubmitAfterApproval.Failure);
        Assert.Contains(history.Value!.History, item => item.Type == VerificationEventType.Rejected);
        Assert.Contains(history.Value.History, item => item.Type == VerificationEventType.Reopened);
        Assert.Contains(history.Value.History, item => item.Type == VerificationEventType.Approved);
        Assert.Contains(history.Value.History, item => item.ActorUserId == reviewerId);
    }

    [Fact]
    public async Task CommercialRegistry_ValidPdfOnly_SubmitsSuccessfully()
    {
        var fixture = new ProfileFixture(UserAccountType.IndividualMerchant);
        var pdfId = await fixture.UploadDocumentAsync(ProfileDocumentType.CommercialRegistryPdf);
        await fixture.AddCompleteCommercialProfileAsync(pdfId: pdfId);

        var result = await fixture.Verifications.SubmitAsync(fixture.UserId, CancellationToken.None);

        Assert.True(result.Succeeded);
        Assert.Equal(VerificationStatus.Submitted, result.Value!.Status);
        Assert.Equal(1, result.Value.SubmissionNumber);
    }

    [Fact]
    public async Task CommercialRegistry_FrontAndBackImages_SubmitsSuccessfully()
    {
        var fixture = new ProfileFixture(UserAccountType.IndividualMerchant);
        var frontId = await fixture.UploadDocumentAsync(ProfileDocumentType.CommercialRegistryFront);
        var backId = await fixture.UploadDocumentAsync(ProfileDocumentType.CommercialRegistryBack);
        await fixture.AddCompleteCommercialProfileAsync(frontId: frontId, backId: backId);

        var result = await fixture.Verifications.SubmitAsync(fixture.UserId, CancellationToken.None);

        Assert.True(result.Succeeded);
        Assert.Equal(VerificationStatus.Submitted, result.Value!.Status);
    }

    [Fact]
    public async Task CommercialRegistry_InvalidOrUnownedPdf_RejectedByProfileUpdate()
    {
        var fixture = new ProfileFixture(UserAccountType.IndividualMerchant);
        var otherFixture = new ProfileFixture(UserAccountType.IndividualMerchant);
        var otherUserPdfId = await otherFixture.UploadDocumentAsync(ProfileDocumentType.CommercialRegistryPdf);

        // 1. Profile update rejects non-existent Guid
        var nonExistentUpdate = await fixture.UpdateCommercialProfileAsync(pdfId: Guid.NewGuid());
        Assert.False(nonExistentUpdate.Succeeded);
        Assert.Equal(ProfileOperationFailure.DocumentNotFound, nonExistentUpdate.Failure);

        // 2. Profile update rejects document owned by another user
        var unownedUpdate = await fixture.UpdateCommercialProfileAsync(pdfId: otherUserPdfId);
        Assert.False(unownedUpdate.Succeeded);
        Assert.Equal(ProfileOperationFailure.DocumentNotFound, unownedUpdate.Failure);
    }

    [Fact]
    public async Task BaseProfile_WithoutSpecializedSubtype_SupportsProfileReadAndPersonalVerification()
    {
        var fixture = new ProfileFixture(UserAccountType.TransportCompany);
        var getResult = await fixture.Profiles.GetMyProfileAsync(fixture.UserId, CancellationToken.None);
        Assert.True(getResult.Succeeded);
        Assert.Null(getResult.Value!.TransportCompany);

        await fixture.AddCompleteIndividualIdentityAsync();
        var submitResult = await fixture.Verifications.SubmitAsync(fixture.UserId, CancellationToken.None);
        Assert.True(submitResult.Succeeded);
        Assert.Equal(VerificationStatus.Submitted, submitResult.Value!.Status);
    }

    [Fact]
    public async Task IndividualAndDriverProfiles_RemainUnaffected()
    {
        // 1. Individual
        var individualFixture = new ProfileFixture(UserAccountType.Customer);
        await individualFixture.AddCompleteIndividualIdentityAsync();
        var individualResult = await individualFixture.Verifications.SubmitAsync(individualFixture.UserId, CancellationToken.None);

        Assert.True(individualResult.Succeeded);
        Assert.Equal(VerificationStatus.Submitted, individualResult.Value!.Status);

        // 2. Driver
        var driverFixture = new ProfileFixture(UserAccountType.Driver);
        await driverFixture.AddCompleteDriverProfileAsync();
        var driverResult = await driverFixture.Verifications.SubmitAsync(driverFixture.UserId, CancellationToken.None);

        Assert.True(driverResult.Succeeded);
        Assert.Equal(VerificationStatus.Submitted, driverResult.Value!.Status);
    }

    [Fact]
    public async Task GetRequirements_ReturnsPersonalIdentityRequirements_IndependentOfAccountType()
    {
        var fixture = new ProfileFixture(UserAccountType.IndividualMerchant);
        var requirements = await fixture.Verifications.GetRequirementsAsync(fixture.UserId, CancellationToken.None);

        Assert.True(requirements.Succeeded);
        Assert.True(requirements.Value!.VerificationSupported);

        var docs = requirements.Value.Documents;
        Assert.Single(docs, d => d.Code == "PersonalPhoto" && d.Required);
        Assert.Single(docs, d => d.Code == "IdentityFront" && d.Required);
        Assert.Single(docs, d => d.Code == "IdentityBack" && d.Conditional);
        Assert.Single(docs, d => d.Code == "IdentitySelfie");
        Assert.DoesNotContain(docs, d => d.Code == "CommercialRegistryFront");
    }

    [Fact]
    public async Task UpdateProfile_WithoutSpecializedCapability_ReturnsUnsupportedCapability()
    {
        var fixture = new ProfileFixture(UserAccountType.Customer);
        var update = await fixture.Profiles.UpdateMyProfileAsync(
            fixture.UserId,
            new UpdateMyProfileRequest(
                "Test User",
                null,
                new CommercialRegistryData { BusinessName = "Test Biz" },
                null,
                null,
                null),
            CancellationToken.None);

        Assert.False(update.Succeeded);
        Assert.Equal(ProfileOperationFailure.UnsupportedCapability, update.Failure);
    }

    [Fact]
    public async Task UploadAndDeleteDocument_EnforcesCapabilityOwnership_AndPreservesPersonalIdentityFlow()
    {
        var baseFixture = new ProfileFixture(UserAccountType.Customer);

        // 1. Commercial document without commercial capability -> UnsupportedCapability
        var commercialWithoutCap = await baseFixture.Profiles.UploadDocumentAsync(
            baseFixture.UserId,
            ProfileDocumentType.CommercialRegistryPdf,
            "registry.pdf",
            ValidPdf(),
            CancellationToken.None);
        Assert.False(commercialWithoutCap.Succeeded);
        Assert.Equal(ProfileOperationFailure.UnsupportedCapability, commercialWithoutCap.Failure);

        // 2. Driver document without driver capability -> UnsupportedCapability
        var driverWithoutCap = await baseFixture.Profiles.UploadDocumentAsync(
            baseFixture.UserId,
            ProfileDocumentType.DriverLicenseFront,
            "license.png",
            ValidPng(),
            CancellationToken.None);
        Assert.False(driverWithoutCap.Succeeded);
        Assert.Equal(ProfileOperationFailure.UnsupportedCapability, driverWithoutCap.Failure);

        // 3. Invalid/undefined document type -> InvalidRequest (existing enum validation)
        var invalidDocType = await baseFixture.Profiles.UploadDocumentAsync(
            baseFixture.UserId,
            (ProfileDocumentType)999,
            "unknown.png",
            ValidPng(),
            CancellationToken.None);
        Assert.False(invalidDocType.Succeeded);
        Assert.Equal(ProfileOperationFailure.InvalidRequest, invalidDocType.Failure);

        // 4. Deleting specialized document without owning capability -> UnsupportedCapability
        var orphanSpecializedDocId = Guid.NewGuid();
        baseFixture.SeedDocumentDirectly(orphanSpecializedDocId, ProfileDocumentType.CommercialRegistryPdf, ValidPdf());
        var deleteWithoutCap = await baseFixture.Profiles.DeleteDocumentAsync(
            baseFixture.UserId,
            orphanSpecializedDocId,
            CancellationToken.None);
        Assert.False(deleteWithoutCap.Succeeded);
        Assert.Equal(ProfileOperationFailure.UnsupportedCapability, deleteWithoutCap.Failure);

        // 5. Personal identity upload & deletion remain valid
        var personalUpload = await baseFixture.Profiles.UploadDocumentAsync(
            baseFixture.UserId,
            ProfileDocumentType.PersonalPhoto,
            "me.png",
            ValidPng(),
            CancellationToken.None);
        Assert.True(personalUpload.Succeeded);

        var personalDelete = await baseFixture.Profiles.DeleteDocumentAsync(
            baseFixture.UserId,
            personalUpload.Value!.Document.Id,
            CancellationToken.None);
        Assert.True(personalDelete.Succeeded);
    }

    private static byte[] ValidPng(int length = 8) =>
        [137, 80, 78, 71, 13, 10, 26, 10, .. new byte[Math.Max(0, length - 8)]];

    private static byte[] ValidPdf(int length = 16)
    {
        var content = new byte[length];
        "%PDF-1.7"u8.CopyTo(content);
        "%%EOF"u8.CopyTo(content.AsSpan(Math.Max(8, length - 5)));
        return content;
    }

    private sealed class ProfileFixture
    {
        private readonly InMemoryProfileData _data = new();
        private readonly InMemoryUserProfileStore _userProfileStore;
        private readonly InMemoryCommercialProfileStore _commercialStore;
        private readonly InMemoryDriverProfileStore _driverStore;
        private readonly InMemoryProfileDocumentStore _documentStore;
        private readonly InMemoryProfileVerificationStore _verificationStore;

        public ProfileFixture(UserAccountType accountType)
        {
            _userProfileStore = new InMemoryUserProfileStore(_data);
            _commercialStore = new InMemoryCommercialProfileStore(_data);
            _driverStore = new InMemoryDriverProfileStore(_data);
            _documentStore = new InMemoryProfileDocumentStore(_data);
            _verificationStore = new InMemoryProfileVerificationStore(_data);
            UserId = Guid.NewGuid();
            ProfileId = Guid.NewGuid();
            var now = DateTimeOffset.UtcNow;
            _userProfileStore.TryCreate(new UserProfile
            {
                Id = ProfileId,
                UserId = UserId,
                FullName = "Test User",
                AccountType = accountType,
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            });
            if (accountType == UserAccountType.IndividualMerchant)
            {
                _commercialStore.TryCreate(new CommercialRequesterProfile(ProfileId));
            }
            else if (accountType == UserAccountType.Driver)
            {
                _driverStore.TryCreate(new DriverProfile(ProfileId));
            }

            Profiles = new UserProfileApplicationService(
                _userProfileStore,
                _commercialStore,
                _driverStore,
                _documentStore,
                _verificationStore,
                TimeProvider.System);
            Verifications = new ProfileVerificationApplicationService(
                _userProfileStore,
                _commercialStore,
                _driverStore,
                _documentStore,
                _verificationStore,
                TimeProvider.System);
        }

        public Guid UserId { get; }
        public Guid ProfileId { get; }
        public UserProfileApplicationService Profiles { get; }
        public ProfileVerificationApplicationService Verifications { get; }

        public async Task<Guid> UploadDocumentAsync(ProfileDocumentType type, byte[]? content = null)
        {
            var isPdf = type == ProfileDocumentType.CommercialRegistryPdf;
            var bytes = content ?? (isPdf ? ValidPdf() : ValidPng());
            var extension = isPdf ? "pdf" : "png";
            var result = await Profiles.UploadDocumentAsync(UserId, type, $"{type}.{extension}", bytes, CancellationToken.None);
            Assert.True(result.Succeeded);
            return result.Value!.Document.Id;
        }

        public async Task AddCompleteIndividualIdentityAsync()
        {
            var personalPhoto = await UploadDocumentAsync(ProfileDocumentType.PersonalPhoto);
            var identityFront = await UploadDocumentAsync(ProfileDocumentType.IdentityFront);
            var identityBack = await UploadDocumentAsync(ProfileDocumentType.IdentityBack);
            var request = IndividualProfileRequest("Test User") with
            {
                IdentityData = new IdentityProfileData
                {
                    FullName = "Test User",
                    DocumentType = IdentityDocumentType.NationalId,
                    Nationality = "Yemeni",
                    DocumentNumber = "001234567",
                    IssuingAuthority = "Civil Registry",
                    PersonalPhotoDocumentId = personalPhoto,
                    IdentityFrontDocumentId = identityFront,
                    IdentityBackDocumentId = identityBack
                }
            };
            var update = await Profiles.UpdateMyProfileAsync(UserId, request, CancellationToken.None);
            Assert.True(update.Succeeded);
        }

        public async Task<ProfileOperationResult<UserProfileView>> UpdateCommercialProfileAsync(Guid? frontId = null, Guid? backId = null, Guid? pdfId = null)
        {
            var personalPhoto = await UploadDocumentAsync(ProfileDocumentType.PersonalPhoto);
            var identityFront = await UploadDocumentAsync(ProfileDocumentType.IdentityFront);
            var identityBack = await UploadDocumentAsync(ProfileDocumentType.IdentityBack);

            var request = new UpdateMyProfileRequest(
                "Commercial Representative",
                new IdentityProfileData
                {
                    FullName = "Commercial Representative",
                    DocumentType = IdentityDocumentType.NationalId,
                    Nationality = "Yemeni",
                    DocumentNumber = "001234567",
                    IssuingAuthority = "Civil Registry",
                    PersonalPhotoDocumentId = personalPhoto,
                    IdentityFrontDocumentId = identityFront,
                    IdentityBackDocumentId = identityBack
                },
                new CommercialRegistryData
                {
                    BusinessName = "Hamoola Logistics LLC",
                    RegistrationNumber = "CR-100200",
                    LegalForm = "LLC",
                    BusinessActivity = "Freight Transport",
                    IssuingOffice = "Ministry of Trade",
                    RegistrationDate = new DateOnly(2022, 5, 10),
                    RegisteredAddress = "Main Boulevard, Sanaa",
                    ApplicantIsRegisteredOwnerOrManager = true,
                    RegistryFrontDocumentId = frontId,
                    RegistryBackDocumentId = backId,
                    RegistryPdfDocumentId = pdfId
                },
                null,
                null,
                null);

            return await Profiles.UpdateMyProfileAsync(UserId, request, CancellationToken.None);
        }

        public async Task AddCompleteCommercialProfileAsync(Guid? frontId = null, Guid? backId = null, Guid? pdfId = null)
        {
            var update = await UpdateCommercialProfileAsync(frontId, backId, pdfId);
            Assert.True(update.Succeeded);
        }

        public void SetCommercialRegistryDataDirectly(CommercialRegistryData registryData)
        {
            var commercial = _commercialStore.FindByUserProfileId(ProfileId);
            if (commercial is not null)
            {
                var updated = new CommercialRequesterProfile(commercial.UserProfileId)
                {
                    RegistryData = registryData,
                    RepresentativeData = commercial.RepresentativeData
                };
                _commercialStore.TryUpdate(updated);
            }
        }

        public async Task AddCompleteDriverProfileAsync()
        {
            var personalPhoto = await UploadDocumentAsync(ProfileDocumentType.PersonalPhoto);
            var identityFront = await UploadDocumentAsync(ProfileDocumentType.IdentityFront);
            var identityBack = await UploadDocumentAsync(ProfileDocumentType.IdentityBack);
            var licenseFront = await UploadDocumentAsync(ProfileDocumentType.DriverLicenseFront);
            var licenseBack = await UploadDocumentAsync(ProfileDocumentType.DriverLicenseBack);
            var vehicleFront = await UploadDocumentAsync(ProfileDocumentType.VehicleFront);
            var vehicleBack = await UploadDocumentAsync(ProfileDocumentType.VehicleBack);
            var vehicleSide = await UploadDocumentAsync(ProfileDocumentType.VehicleSide);
            var vehiclePlate = await UploadDocumentAsync(ProfileDocumentType.VehiclePlate);

            var request = new UpdateMyProfileRequest(
                "Driver User",
                new IdentityProfileData
                {
                    FullName = "Driver User",
                    DocumentType = IdentityDocumentType.NationalId,
                    Nationality = "Yemeni",
                    DocumentNumber = "009876543",
                    IssuingAuthority = "Civil Registry",
                    PersonalPhotoDocumentId = personalPhoto,
                    IdentityFrontDocumentId = identityFront,
                    IdentityBackDocumentId = identityBack
                },
                null,
                null,
                new DriverLicenseData
                {
                    LicenseNumber = "DL-554433",
                    Category = "Heavy",
                    IssuingAuthority = "Traffic Police",
                    IssueDate = new DateOnly(2020, 1, 1),
                    ExpiryDate = new DateOnly(2030, 1, 1),
                    FrontDocumentId = licenseFront,
                    BackDocumentId = licenseBack
                },
                new DriverVehicleData
                {
                    VehicleType = "Truck",
                    Category = "IndividualMerchant",
                    Manufacturer = "Mercedes",
                    Model = "Actros",
                    Year = 2021,
                    PlateNumber = "YE-12345",
                    Color = "White",
                    BodyType = "Flatbed",
                    FrontDocumentId = vehicleFront,
                    BackDocumentId = vehicleBack,
                    SideDocumentId = vehicleSide,
                    PlateDocumentId = vehiclePlate
                });

            var update = await Profiles.UpdateMyProfileAsync(UserId, request, CancellationToken.None);
            Assert.True(update.Succeeded);
        }

        public UpdateMyProfileRequest IndividualProfileRequest(string fullName) =>
            new(
                fullName,
                new IdentityProfileData
                {
                    FullName = fullName,
                    DocumentType = IdentityDocumentType.NationalId,
                    Nationality = "Yemeni",
                    DocumentNumber = "001234567",
                    IssuingAuthority = "Civil Registry",
                    PersonalPhotoDocumentId = _data.DocumentsById.Values.FirstOrDefault(item => item.Type == ProfileDocumentType.PersonalPhoto)?.Id,
                    IdentityFrontDocumentId = _data.DocumentsById.Values.FirstOrDefault(item => item.Type == ProfileDocumentType.IdentityFront)?.Id,
                    IdentityBackDocumentId = _data.DocumentsById.Values.FirstOrDefault(item => item.Type == ProfileDocumentType.IdentityBack)?.Id
                },
                null,
                null,
                null,
                null);

        public void SeedDocumentDirectly(Guid id, ProfileDocumentType type, byte[] content)
        {
            _documentStore.TryCreate(new ProfileDocumentRecord
            {
                Id = id,
                UserId = UserId,
                Type = type,
                ContentType = type == ProfileDocumentType.CommercialRegistryPdf ? "application/pdf" : "image/png",
                FileName = "seeded",
                Content = content,
                UploadedAtUtc = DateTimeOffset.UtcNow
            });
        }

        private Task<Guid> Upload(ProfileDocumentType type) => UploadDocumentAsync(type);
    }
}
