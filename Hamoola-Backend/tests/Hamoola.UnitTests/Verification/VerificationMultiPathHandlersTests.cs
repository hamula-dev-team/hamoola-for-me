using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Profiles.Application.Contracts;
using Hamoola.Modules.Verification.Application.Abstractions;
using Hamoola.Modules.Verification.Application.Features.Company;
using Hamoola.Modules.Verification.Application.Features.Driver;
using Hamoola.Modules.Verification.Application.Features.Partner;
using Hamoola.Modules.Verification.Application.Features.PersonalId;
using Hamoola.Modules.Verification.Domain;
using Xunit;

namespace Hamoola.UnitTests.Verification;

public sealed class VerificationMultiPathHandlersTests
{
    private static readonly byte[] DummyImage = [0xFF, 0xD8, 0xFF, 0xE0, 1, 2, 3, 4];

    private static PersonalIdUpsertFields ValidPersonalIdFields() => new(
        "أحمد", "محمد", "علي", "الحميري",
        "YE", "1234567890", "الأحوال المدنية",
        new DateOnly(2022, 1, 1), new DateOnly(2030, 1, 1),
        "صنعاء", new DateOnly(1995, 5, 5));

    private static UploadedDocumentInput Doc(string type) =>
        new(type, "image/jpeg", DummyImage);

    [Fact]
    public async Task CompanySubmit_Fails_WhenPersonalIdNotVerified()
    {
        var userId = Guid.NewGuid();
        var accId = Guid.NewGuid();
        var identityReader = new FakeIdentityReader(userId, accId, "ACTIVE", "ACTIVE", "UNVERIFIED");
        var handler = new SubmitCompanyVerificationHandler(
            new FakeApplicantRepo(), identityReader, new FakeStorage(), TimeProvider.System);

        var result = await handler.HandleAsync(new SubmitCompanyCommand(
            userId, accId, "شركة النجم", "CR-100", new DateOnly(2029, 1, 1),
            [Doc("CR_PDF"), Doc("TAX_CARD")]), TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(VerificationErrors.CompanySubmitPersonalIdRequired, result.Error.Code);
    }

    [Fact]
    public async Task CompanySubmit_Rejects_TransportLicense()
    {
        var userId = Guid.NewGuid();
        var accId = Guid.NewGuid();
        var identityReader = new FakeIdentityReader(userId, accId, "ACTIVE", "ACTIVE", "VERIFIED");
        var handler = new SubmitCompanyVerificationHandler(
            new FakeApplicantRepo(), identityReader, new FakeStorage(), TimeProvider.System);

        var result = await handler.HandleAsync(new SubmitCompanyCommand(
            userId, accId, "شركة النجم", "CR-100", new DateOnly(2029, 1, 1),
            [Doc("CR_PDF"), Doc("TAX_CARD"), Doc("TRANSPORT_LICENSE")]), TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(VerificationErrors.CompanySubmitForbiddenDocument, result.Error.Code);
    }

    [Fact]
    public async Task CompanySubmit_Succeeds_WhenPersonalIdVerified_WithCrFrontBackAndTaxCard()
    {
        var userId = Guid.NewGuid();
        var accId = Guid.NewGuid();
        var repo = new FakeApplicantRepo();
        var identityReader = new FakeIdentityReader(userId, accId, "ACTIVE", "ACTIVE", "VERIFIED");
        var handler = new SubmitCompanyVerificationHandler(
            repo, identityReader, new FakeStorage(), TimeProvider.System);

        var result = await handler.HandleAsync(new SubmitCompanyCommand(
            userId, accId, "شركة النجم", "CR-100", new DateOnly(2029, 1, 1),
            [Doc("CR_FRONT"), Doc("CR_BACK"), Doc("TAX_CARD")]), TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.True(repo.CompanySaved);
    }

    [Fact]
    public async Task DriverSubmit_Independent_RequiresCommercialGuarantee()
    {
        var userId = Guid.NewGuid();
        var accId = Guid.NewGuid();
        var identityReader = new FakeIdentityReader(userId, accId, "ACTIVE", "ACTIVE", "UNVERIFIED", "DRIVER", "DRIVER_APP");
        var handler = new SubmitDriverVerificationHandler(
            new FakeApplicantRepo(), identityReader, new FakeIdentityCoordinator(), new FakeProfilesReader(),
            new FakeStorage(), TimeProvider.System);

        var result = await handler.HandleAsync(new SubmitDriverCommand(
            userId, accId, ValidPersonalIdFields(), "INDEPENDENT", "LIC-1", "HEAVY_TRANSPORT",
            new DateOnly(2029, 1, 1),
            [Doc("ID_FRONT"), Doc("ID_BACK"), Doc("SELFIE_WITH_ID"), Doc("LICENSE_FRONT"), Doc("LICENSE_BACK")]),
            TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(VerificationErrors.PersonalIdSubmitMissingDocuments, result.Error.Code);
    }

    [Fact]
    public async Task DriverSubmit_Fleet_RejectsCommercialGuarantee()
    {
        var userId = Guid.NewGuid();
        var accId = Guid.NewGuid();
        var identityReader = new FakeIdentityReader(userId, accId, "ACTIVE", "ACTIVE", "UNVERIFIED", "DRIVER", "DRIVER_APP");
        var handler = new SubmitDriverVerificationHandler(
            new FakeApplicantRepo(), identityReader, new FakeIdentityCoordinator(), new FakeProfilesReader(),
            new FakeStorage(), TimeProvider.System);

        var result = await handler.HandleAsync(new SubmitDriverCommand(
            userId, accId, ValidPersonalIdFields(), "FLEET", "LIC-1", "HEAVY_TRANSPORT",
            new DateOnly(2029, 1, 1),
            [Doc("ID_FRONT"), Doc("ID_BACK"), Doc("SELFIE_WITH_ID"), Doc("LICENSE_FRONT"), Doc("LICENSE_BACK"), Doc("COMMERCIAL_GUARANTEE")]),
            TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(VerificationErrors.CompanySubmitForbiddenDocument, result.Error.Code);
    }

    [Fact]
    public async Task DriverSubmit_PostApprovalUpdate_PreservesVerifiedStatus_AndSkipsPersonalId()
    {
        var userId = Guid.NewGuid();
        var accId = Guid.NewGuid();
        var repo = new FakeApplicantRepo();
        var coord = new FakeIdentityCoordinator();
        var identityReader = new FakeIdentityReader(userId, accId, "ACTIVE", "ACTIVE", "VERIFIED", "DRIVER", "DRIVER_APP");
        var handler = new SubmitDriverVerificationHandler(
            repo, identityReader, coord, new FakeProfilesReader(),
            new FakeStorage(), TimeProvider.System);

        var result = await handler.HandleAsync(new SubmitDriverCommand(
            userId, accId, null, "FLEET", "LIC-2", "HEAVY_TRANSPORT",
            new DateOnly(2030, 1, 1),
            [Doc("LICENSE_FRONT"), Doc("LICENSE_BACK")]),
            TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.True(repo.DriverSaved);
        Assert.False(coord.UnderReviewMarked);
    }

    [Fact]
    public async Task DriverSubmit_PostCommitFailure_DoesNotDeleteCommittedFiles()
    {
        var userId = Guid.NewGuid();
        var accId = Guid.NewGuid();
        var repo = new FakeApplicantRepo();
        var storage = new FakeStorage();
        var coord = new ThrowingUnderReviewCoordinator();
        var identityReader = new FakeIdentityReader(userId, accId, "ACTIVE", "ACTIVE", "UNVERIFIED", "DRIVER", "DRIVER_APP");
        var handler = new SubmitDriverVerificationHandler(
            repo, identityReader, coord, new FakeProfilesReader(),
            storage, TimeProvider.System);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            handler.HandleAsync(new SubmitDriverCommand(
                userId, accId, ValidPersonalIdFields(), "INDEPENDENT", "LIC-3", "HEAVY_TRANSPORT",
                new DateOnly(2030, 1, 1),
                [
                    Doc("ID_FRONT"), Doc("ID_BACK"), Doc("SELFIE_WITH_ID"),
                    Doc("LICENSE_FRONT"), Doc("LICENSE_BACK"), Doc("COMMERCIAL_GUARANTEE")
                ]),
                TestContext.Current.CancellationToken));

        Assert.True(repo.DriverSaved);
        Assert.Empty(storage.DeletedKeys);
    }

    [Fact]
    public async Task PartnerSubmit_RequiresTransportLicense()
    {
        var userId = Guid.NewGuid();
        var accId = Guid.NewGuid();
        var identityReader = new FakeIdentityReader(userId, accId, "ACTIVE", "ACTIVE", "UNVERIFIED", "PARTNER", "PARTNER_WEB");
        var handler = new SubmitPartnerVerificationHandler(
            new FakeApplicantRepo(), identityReader, new FakeIdentityCoordinator(), new FakeProfilesReader(),
            new FakeStorage(), TimeProvider.System);

        var result = await handler.HandleAsync(new SubmitPartnerCommand(
            userId, accId, ValidPersonalIdFields(), "شركة النقل", "CR-200", new DateOnly(2029, 1, 1),
            "TL-99", new DateOnly(2029, 1, 1),
            [Doc("ID_FRONT"), Doc("ID_BACK"), Doc("SELFIE_WITH_ID"), Doc("CR_PDF"), Doc("TAX_CARD")]),
            TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(VerificationErrors.PartnerSubmitTransportLicenseRequired, result.Error.Code);
    }

    [Fact]
    public async Task PartnerSubmit_PostApprovalUpdate_PreservesVerifiedStatus()
    {
        var userId = Guid.NewGuid();
        var accId = Guid.NewGuid();
        var repo = new FakeApplicantRepo();
        var coord = new FakeIdentityCoordinator();
        var identityReader = new FakeIdentityReader(userId, accId, "ACTIVE", "ACTIVE", "VERIFIED", "PARTNER", "PARTNER_WEB");
        var handler = new SubmitPartnerVerificationHandler(
            repo, identityReader, coord, new FakeProfilesReader(),
            new FakeStorage(), TimeProvider.System);

        var result = await handler.HandleAsync(new SubmitPartnerCommand(
            userId, accId, null, "شركة النقل", "CR-200", new DateOnly(2030, 1, 1),
            "TL-99", new DateOnly(2030, 1, 1),
            [Doc("CR_PDF"), Doc("TAX_CARD"), Doc("TRANSPORT_LICENSE")]),
            TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.True(repo.PartnerSaved);
        Assert.False(coord.UnderReviewMarked);
    }

    [Fact]
    public async Task PreSubmitGate_BlocksLockedUser_AcrossPaths()
    {
        var userId = Guid.NewGuid();
        var accId = Guid.NewGuid();
        var identityReader = new FakeIdentityReader(userId, accId, "LOCKED", "ACTIVE", "VERIFIED");
        var handler = new SubmitCompanyVerificationHandler(
            new FakeApplicantRepo(), identityReader, new FakeStorage(), TimeProvider.System);

        var result = await handler.HandleAsync(new SubmitCompanyCommand(
            userId, accId, "شركة النجم", "CR-100", new DateOnly(2029, 1, 1),
            [Doc("CR_PDF"), Doc("TAX_CARD")]), TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(VerificationErrors.PersonalIdSubmitAccountNotActive, result.Error.Code);
    }

    private sealed class FakeIdentityReader(
        Guid userId,
        Guid accountId,
        string globalStatus,
        string accountStatus,
        string verificationStatus,
        string primaryRole = "SHIPPER",
        string portalCode = "SHIPPER_WEB") : IIdentityReader
    {
        public Task<IdentityUserSummary?> GetUserSummaryAsync(Guid id, CancellationToken ct) =>
            Task.FromResult<IdentityUserSummary?>(id == userId
                ? new IdentityUserSummary(userId, "HML-001", "+967", "770000000", primaryRole, globalStatus, "أحمد", "محمد", "علي", "الحميري", true, "ar")
                : null);

        public Task<IdentityPortalAccountSummary?> GetPortalAccountSummaryAsync(Guid id, CancellationToken ct) =>
            Task.FromResult<IdentityPortalAccountSummary?>(id == accountId
                ? new IdentityPortalAccountSummary(accountId, userId, portalCode, primaryRole, verificationStatus, accountStatus, null)
                : null);

        public Task<IReadOnlyDictionary<Guid, IdentityUserSummary>> GetUserSummariesByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken ct) =>
            Task.FromResult<IReadOnlyDictionary<Guid, IdentityUserSummary>>(new Dictionary<Guid, IdentityUserSummary>());

        public Task<bool> IsActiveNationalityAsync(string nationalityCode, CancellationToken ct) =>
            Task.FromResult(string.Equals(nationalityCode, "YE", StringComparison.OrdinalIgnoreCase));

        public Task<bool> IsActiveTransactionalPortalAsync(string portalCode, CancellationToken ct) =>
            Task.FromResult(true);
    }

    private sealed class FakeIdentityCoordinator : IUserIdentityCoordinator
    {
        public bool UnderReviewMarked { get; private set; }

        public Task MarkPortalAccountUnderReviewAsync(Guid portalAccountId, CancellationToken ct, string? accountType = null)
        {
            UnderReviewMarked = true;
            return Task.CompletedTask;
        }

        public Task SyncVerifiedFullNameAsync(Guid userId, string firstName, string secondName, string thirdName, string lastName, CancellationToken ct) =>
            Task.CompletedTask;
    }

    private sealed class ThrowingUnderReviewCoordinator : IUserIdentityCoordinator
    {
        public Task MarkPortalAccountUnderReviewAsync(Guid portalAccountId, CancellationToken ct, string? accountType = null) =>
            throw new InvalidOperationException("Simulated post-commit coordinator failure.");

        public Task SyncVerifiedFullNameAsync(Guid userId, string firstName, string secondName, string thirdName, string lastName, CancellationToken ct) =>
            Task.CompletedTask;
    }

    private sealed class FakeProfilesReader : IProfilesReader
    {
        public Task<bool> HasActivePersonalIdentityAsync(Guid userId, CancellationToken ct) =>
            Task.FromResult(false);

        public Task<bool> IsIdNumberTakenAsync(string nationalityCode, string idNumber, Guid excludeUserId, CancellationToken ct) =>
            Task.FromResult(false);

        public Task<ShipperProfileSummaryDto?> GetShipperProfileByPortalAccountAsync(Guid portalAccountId, CancellationToken ct) =>
            Task.FromResult<ShipperProfileSummaryDto?>(null);
    }

    private sealed class FakeStorage : IFileStorageService
    {
        public List<string> DeletedKeys { get; } = [];
        public int MaxFileSizeBytes => 10 * 1024 * 1024;

        public bool IsAllowedDocumentPayload(ReadOnlySpan<byte> content, string declaredMimeType, out string normalizedMimeType, out string extension)
        {
            normalizedMimeType = "image/jpeg";
            extension = ".jpg";
            return true;
        }

        public Task<StoredFileDescriptor> SaveVerificationDocumentAsync(Guid userId, Guid requestId, string documentType, string declaredMimeType, ReadOnlyMemory<byte> content, CancellationToken ct) =>
            Task.FromResult(new StoredFileDescriptor($"verif/{requestId}/{documentType}.jpg", "image/jpeg", content.Length));

        public Task<RetrievedFileStream?> OpenReadAsync(string storageKey, CancellationToken ct) =>
            Task.FromResult<RetrievedFileStream?>(null);

        public Task DeleteIfExistsAsync(string storageKey, CancellationToken ct)
        {
            DeletedKeys.Add(storageKey);
            return Task.CompletedTask;
        }
    }

    private sealed class FakeApplicantRepo : IVerificationApplicantRepository
    {
        public bool CompanySaved { get; private set; }
        public bool DriverSaved { get; private set; }
        public bool PartnerSaved { get; private set; }

        public Task<MyPersonalIdVerificationDto> GetMyPersonalIdVerificationAsync(Guid userId, Guid portalAccountId, CancellationToken ct) =>
            Task.FromResult(new MyPersonalIdVerificationDto(null, "NOT_SUBMITTED", 0, null, null, null, false, true, null, []));

        public Task<PersonalIdEditEligibility?> GetPersonalIdEditEligibilityAsync(Guid userId, CancellationToken ct) =>
            Task.FromResult<PersonalIdEditEligibility?>(null);

        public Task<Guid> FindEditablePersonalIdDraftIdAsync(Guid userId, CancellationToken ct) =>
            Task.FromResult(Guid.NewGuid());

        public Task<SubmitPersonalIdPersistenceOutcome> SaveAndSubmitPersonalIdAsync(Guid requestId, Guid userId, Guid portalAccountId, PersonalIdUpsertFields fields, IReadOnlyList<PreparedVerificationDocument> uploadedDocuments, DateTimeOffset submittedAtUtc, CancellationToken ct) =>
            Task.FromResult(new SubmitPersonalIdPersistenceOutcome(true, null, requestId, []));

        public Task<MyCompanyVerificationDto> GetMyCompanyVerificationAsync(Guid userId, Guid portalAccountId, bool isPersonalIdVerified, CancellationToken ct) =>
            Task.FromResult(new MyCompanyVerificationDto(Guid.NewGuid(), "SUBMITTED", 1, DateTimeOffset.UtcNow, null, null, false, isPersonalIdVerified, isPersonalIdVerified, null, []));

        public Task<SubmitBundlePersistenceOutcome> SaveAndSubmitCompanyAsync(Guid userId, Guid portalAccountId, CompanyUpsertFields fields, IReadOnlyList<PreparedVerificationDocument> uploadedDocuments, DateTimeOffset submittedAtUtc, CancellationToken ct)
        {
            CompanySaved = true;
            return Task.FromResult(new SubmitBundlePersistenceOutcome(true, null, Guid.NewGuid(), null, null, []));
        }

        public Task<MyDriverVerificationDto> GetMyDriverVerificationAsync(Guid userId, Guid portalAccountId, bool isAlreadyVerified, CancellationToken ct) =>
            Task.FromResult(new MyDriverVerificationDto(Guid.NewGuid(), null, null, "SUBMITTED", 1, DateTimeOffset.UtcNow, null, null, false, true, isAlreadyVerified, null, null, []));

        public Task<SubmitBundlePersistenceOutcome> SaveAndSubmitDriverAsync(Guid userId, Guid portalAccountId, bool isAlreadyVerified, PersonalIdUpsertFields? idFields, DriverUpsertFields driverFields, IReadOnlyList<PreparedVerificationDocument> idDocuments, IReadOnlyList<PreparedVerificationDocument> driverDocuments, DateTimeOffset submittedAtUtc, CancellationToken ct)
        {
            DriverSaved = true;
            return Task.FromResult(new SubmitBundlePersistenceOutcome(true, null, Guid.NewGuid(), null, null, []));
        }

        public Task<MyPartnerVerificationDto> GetMyPartnerVerificationAsync(Guid userId, Guid portalAccountId, bool isAlreadyVerified, CancellationToken ct) =>
            Task.FromResult(new MyPartnerVerificationDto(Guid.NewGuid(), null, null, "SUBMITTED", 1, DateTimeOffset.UtcNow, null, null, false, true, isAlreadyVerified, null, null, []));

        public Task<SubmitBundlePersistenceOutcome> SaveAndSubmitPartnerAsync(Guid userId, Guid portalAccountId, bool isAlreadyVerified, PersonalIdUpsertFields? idFields, CompanyUpsertFields companyFields, IReadOnlyList<PreparedVerificationDocument> idDocuments, IReadOnlyList<PreparedVerificationDocument> companyDocuments, DateTimeOffset submittedAtUtc, CancellationToken ct)
        {
            PartnerSaved = true;
            return Task.FromResult(new SubmitBundlePersistenceOutcome(true, null, Guid.NewGuid(), null, null, []));
        }

        public Task<StoredDocumentAccessDto?> GetStoredDocumentForAccessAsync(Guid requestId, string documentType, CancellationToken ct) =>
            Task.FromResult<StoredDocumentAccessDto?>(null);

        public Task<StoredDocumentAccessDto?> GetStoredDocumentByIdAsync(Guid attachmentId, CancellationToken ct) =>
            Task.FromResult<StoredDocumentAccessDto?>(null);
    }
}
