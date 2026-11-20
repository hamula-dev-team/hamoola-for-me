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
        var fixture = new ProfileFixture(UserProfileType.IndividualRequester);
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
        var fixture = new ProfileFixture(UserProfileType.CommercialRequester);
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
        var fixture = new ProfileFixture(UserProfileType.IndividualRequester);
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
        var fixture = new ProfileFixture(UserProfileType.IndividualRequester);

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
    public async Task RejectedRequestRequiresReviewerReopen_AndApprovedDataChangesStartNewSubmission()
    {
        var fixture = new ProfileFixture(UserProfileType.IndividualRequester);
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
        var changedAfterApproval = await fixture.Profiles.UpdateMyProfileAsync(
            fixture.UserId,
            fixture.IndividualProfileRequest("Changed Name"),
            CancellationToken.None);
        var history = await fixture.Verifications.GetReviewDetailsAsync(
            submitted.Value.VerificationId, CancellationToken.None);

        Assert.True(rejected.Succeeded);
        Assert.False(blockedUpdate.Succeeded);
        Assert.Equal(ProfileOperationFailure.VerificationLocked, blockedUpdate.Failure);
        Assert.True(reopened.Succeeded);
        Assert.True(submittedAgain.Succeeded);
        Assert.Equal(2, submittedAgain.Value!.SubmissionNumber);
        Assert.True(approved.Succeeded);
        Assert.True(changedAfterApproval.Succeeded);
        Assert.Equal(VerificationStatus.Draft, changedAfterApproval.Value!.Verification.Status);
        Assert.Contains(history.Value!.History, item => item.Type == VerificationEventType.Rejected);
        Assert.Contains(history.Value.History, item => item.Type == VerificationEventType.Reopened);
        Assert.Contains(history.Value.History, item => item.Type == VerificationEventType.Approved);
        Assert.Contains(history.Value.History, item => item.ActorUserId == reviewerId);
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

        public ProfileFixture(UserProfileType profileType)
        {
            _userProfileStore = new InMemoryUserProfileStore(_data);
            _commercialStore = new InMemoryCommercialProfileStore(_data);
            _driverStore = new InMemoryDriverProfileStore(_data);
            _documentStore = new InMemoryProfileDocumentStore(_data);
            _verificationStore = new InMemoryProfileVerificationStore(_data);
            UserId = Guid.NewGuid();
            ProfileId = Guid.NewGuid();
            var accountType = profileType switch
            {
                UserProfileType.Driver => UserAccountType.Driver,
                UserProfileType.TransportOffice => UserAccountType.TransportOffice,
                _ => UserAccountType.ServiceRequester
            };
            var requesterType = profileType switch
            {
                UserProfileType.IndividualRequester => RequesterProfileType.IndividualRequester,
                UserProfileType.CommercialRequester => RequesterProfileType.CommercialRequester,
                _ => (RequesterProfileType?)null
            };
            var now = DateTimeOffset.UtcNow;
            _userProfileStore.TryCreate(new UserProfile
            {
                Id = ProfileId,
                UserId = UserId,
                FullName = "Test User",
                AccountType = accountType,
                RequesterProfileType = requesterType,
                ProfileType = profileType,
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            });
            if (profileType == UserProfileType.CommercialRequester)
            {
                _commercialStore.TryCreate(new CommercialRequesterProfile(ProfileId));
            }
            else if (profileType == UserProfileType.Driver)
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

        public async Task AddCompleteIndividualIdentityAsync()
        {
            var personalPhoto = await Upload(ProfileDocumentType.PersonalPhoto);
            var identityFront = await Upload(ProfileDocumentType.IdentityFront);
            var identityBack = await Upload(ProfileDocumentType.IdentityBack);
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

        private async Task<Guid> Upload(ProfileDocumentType type)
        {
            var result = await Profiles.UploadDocumentAsync(UserId, type, $"{type}.png", ValidPng(), CancellationToken.None);
            Assert.True(result.Succeeded);
            return result.Value!.Document.Id;
        }
    }
}
