using System.Text.Json;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure.Drafts;
using Hamoola.UserManagement.Infrastructure.Storage;
using Hamoola.UserManagement.Infrastructure.Workers;
using Hamoola.UserManagement.Tests.Unit.Drafts;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.Phase3;

public sealed class Phase3PersonalIdentityDraftTests : IDisposable
{
    private readonly TestStorageFixture _storageFixture = new();

    public void Dispose() => _storageFixture.Dispose();

    private sealed class AdjustableClock(DateTimeOffset now) : TimeProvider
    {
        private DateTimeOffset _now = now;
        public override DateTimeOffset GetUtcNow() => _now;
        public void Advance(TimeSpan delta) => _now = _now.Add(delta);
    }

    private UserProfileDraftService CreateService(
        Hamoola.UserManagement.Infrastructure.UserManagementDbContext db,
        TimeProvider? timeProvider = null,
        IVerificationCaseIngestionService? ingestion = null)
    {
        return new UserProfileDraftService(
            db,
            _storageFixture.StorageEngine,
            new DocumentReferenceGuard(db),
            timeProvider ?? TimeProvider.System,
            NullLogger<UserProfileDraftService>.Instance,
            ingestion);
    }

    private static UpdatePersonalIdentityRequest FullValidRequest(int expectedVersion, string nationalId = "01010101010") =>
        new(
            ExpectedEditVersion: expectedVersion,
            FirstName: "Ali",
            FatherName: "Mohammed",
            GrandfatherName: "Saleh",
            FamilyName: "Al-Mansoor",
            IdentityType: IdentityDocumentType.NationalIdCard,
            Nationality: NationalityCode.Yemeni,
            NationalId: nationalId,
            IssuingAuthority: "Civil Status Authority",
            IssueDate: new DateOnly(2020, 2, 10),
            ExpiryDate: new DateOnly(2019, 1, 1), // Expired allowed for admin review
            PlaceOfBirth: "Sanaa",
            DateOfBirth: new DateOnly(1992, 7, 20));

    private static async Task UploadAll4IdentityImagesAsync(UserProfileDraftService service, Guid userId, int startVersion)
    {
        var version = startVersion;
        foreach (var docType in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack", "IdentitySelfie" })
        {
            await using var s = new MemoryStream(TestStorageFixture.ValidPngBytes());
            var res = await service.UploadDraftDocumentAsync(userId, docType, $"{docType}.png", "image/png", s, version);
            Assert.True(res.Succeeded);
            version++;
        }
    }

    [Fact]
    public void UpdatePersonalIdentityRequest_ShouldHaveExact12FieldsPlusEditVersion_WithoutForbiddenFields()
    {
        var props = typeof(UpdatePersonalIdentityRequest).GetProperties().Select(p => p.Name).ToHashSet();
        Assert.Equal(13, props.Count); // ExpectedEditVersion + 12 identity fields
        Assert.DoesNotContain("Gender", props);
        Assert.DoesNotContain("Email", props);
        Assert.DoesNotContain("AdditionalFields", props);
        Assert.DoesNotContain("FullName", props);
    }

    [Theory]
    [InlineData("123")] // Short NationalId (format/length is Flutter responsibility, not Backend)
    [InlineData("ABC-999999999999-XYZ")] // Arbitrary NationalId
    public async Task SaveAndReadiness_AcceptsAnyNonEmptyNationalId_WithoutBackendFormatOrLengthValidation(string nationalId)
    {
        await using var db = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db);
        var service = CreateService(db);

        var save = await service.UpdatePersonalIdentityAsync(profile.UserId, FullValidRequest(1, nationalId));
        Assert.True(save.Succeeded);

        await UploadAll4IdentityImagesAsync(service, profile.UserId, 2);

        var readiness = await service.ValidateReadinessAsync(profile.UserId);
        Assert.True(readiness.Succeeded);
        Assert.True(readiness.Value!.IsReady);
    }

    [Fact]
    public async Task PartialDraftSave_IsAllowed_WithoutChangingOfficialProfileData()
    {
        await using var db = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Customer, "Original Official Name");
        var service = CreateService(db);

        var partial = await service.UpdatePersonalIdentityAsync(profile.UserId, new UpdatePersonalIdentityRequest(
            ExpectedEditVersion: 1,
            FirstName: "Ali"));

        Assert.True(partial.Succeeded);
        Assert.Equal(2, partial.Value!.EditVersion);

        var reloadedProfile = await db.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profile.Id);
        Assert.Equal("Original Official Name", reloadedProfile.FullName);
        Assert.Null(reloadedProfile.OfficialIdentityPayload);
        Assert.Equal(0, reloadedProfile.OfficialIdentityVersion);
        Assert.False(reloadedProfile.IsIdentityApproved);
        Assert.Equal("Unverified", reloadedProfile.VerificationStatus);
    }

    [Fact]
    public async Task Readiness_RejectsMissingFieldOrMissingIdentityImage_AcrossAll5AccountTypes()
    {
        foreach (var profileType in Enum.GetValues<UserProfileType>())
        {
            await using var db = TestDbContextHelper.CreateDbContext();
            var profile = await TestDbContextHelper.CreateTestProfileAsync(db, profileType);
            var service = CreateService(db);

            // Save 11 fields (missing PlaceOfBirth)
            var incompleteReq = FullValidRequest(1) with { PlaceOfBirth = null };
            var save = await service.UpdatePersonalIdentityAsync(profile.UserId, incompleteReq);
            Assert.True(save.Succeeded);

            // Upload only 3 of 4 identity images (missing IdentitySelfie)
            var v = 2;
            foreach (var docType in new[] { "PersonalPhoto", "IdentityFront", "IdentityBack" })
            {
                await using var s = new MemoryStream(TestStorageFixture.ValidPngBytes());
                await service.UploadDraftDocumentAsync(profile.UserId, docType, $"{docType}.png", "image/png", s, v++);
            }

            var readiness = await service.ValidateReadinessAsync(profile.UserId);
            Assert.True(readiness.Succeeded);
            Assert.False(readiness.Value!.IsReady);
            Assert.Contains("PlaceOfBirth", readiness.Value.MissingFields);
            Assert.Contains("IdentitySelfie", readiness.Value.MissingDocuments);

            var submitFail = await service.SubmitDraftAsync(profile.UserId, new SubmitDraftRequest(v));
            Assert.False(submitFail.Succeeded);
            Assert.Equal("DRAFT_NOT_READY", submitFail.ErrorCode);
        }
    }

    [Fact]
    public async Task SubmitDraft_CreatesImmutableSnapshotWithPersonalIdentitySubject_AndPreservesOnSubsequentEdit()
    {
        await using var db = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db);
        var service = CreateService(db);

        await service.UpdatePersonalIdentityAsync(profile.UserId, FullValidRequest(1));
        await UploadAll4IdentityImagesAsync(service, profile.UserId, 2);

        var submit = await service.SubmitDraftAsync(profile.UserId, new SubmitDraftRequest(6));
        Assert.True(submit.Succeeded);

        var snap = await db.VerificationSnapshots.AsNoTracking().FirstAsync(s => s.Id == submit.Value!.SnapshotId);
        var req = await db.VerificationRequests.AsNoTracking().FirstAsync(r => r.Id == submit.Value!.RequestId);

        Assert.Equal(DraftSubjectType.PersonalIdentity, snap.DraftSubjectType);
        Assert.Equal(DraftSubjectType.PersonalIdentity, req.DraftSubjectType);

        var originalPayload = snap.SnapshotDataPayload;
        var originalSha = snap.SnapshotSha256;

        // Simulate rejection -> ActionRequired -> Unlimited resubmission on same draft
        var trackedDraft = await db.UserProfileDrafts.FirstAsync(d => d.UserProfileId == profile.Id);
        trackedDraft.DraftStatus = "ActionRequired";
        req = await db.VerificationRequests.FirstAsync(r => r.Id == submit.Value.RequestId);
        req.RequestStatus = "Rejected";
        await db.SaveChangesAsync();

        var editAfterReject = await service.UpdatePersonalIdentityAsync(profile.UserId, FullValidRequest(7) with { FirstName = "UpdatedAli" });
        Assert.True(editAfterReject.Succeeded);
        Assert.Equal(8, editAfterReject.Value!.EditVersion);

        // Prior snapshot must remain completely immutable
        var reloadedSnap = await db.VerificationSnapshots.AsNoTracking().FirstAsync(s => s.Id == snap.Id);
        Assert.Equal(originalPayload, reloadedSnap.SnapshotDataPayload);
        Assert.Equal(originalSha, reloadedSnap.SnapshotSha256);

        var resubmit = await service.SubmitDraftAsync(profile.UserId, new SubmitDraftRequest(8));
        Assert.True(resubmit.Succeeded);
        Assert.Equal(2, resubmit.Value!.SubmissionNumber);
    }

    [Theory]
    [InlineData(UserProfileType.IndividualMerchant)]
    [InlineData(UserProfileType.TransportOffice)]
    [InlineData(UserProfileType.TransportCompany)]
    public async Task UpdatingPersonalIdentity_PreservesSpecializedPayloadAndAccountType(UserProfileType profileType)
    {
        await using var db = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db, profileType);
        var service = CreateService(db);

        var specRes = await service.UpdateSpecializedDataAsync(profile.UserId, new UpdateSpecializedDataRequest(
            1, new Dictionary<string, object?> { ["businessName"] = "Hamoola Logistics", ["registrationNumber"] = "CR-9988" }));
        Assert.True(specRes.Succeeded);
        var savedSpecializedJson = (await db.UserProfileDrafts.AsNoTracking().FirstAsync(d => d.UserProfileId == profile.Id)).SpecializedPayload;

        var idRes = await service.UpdatePersonalIdentityAsync(profile.UserId, FullValidRequest(2));
        Assert.True(idRes.Succeeded);

        var reloadedDraft = await db.UserProfileDrafts.AsNoTracking().FirstAsync(d => d.UserProfileId == profile.Id);
        var reloadedProfile = await db.UserProfiles.AsNoTracking().FirstAsync(p => p.Id == profile.Id);

        Assert.Equal(savedSpecializedJson, reloadedDraft.SpecializedPayload);
        Assert.Equal(profileType.ToString(), reloadedProfile.AccountType.ToString());
    }

    [Fact]
    public async Task LegacyDraft_WithFullNameOnly_IsNotAutoSplit_AndEmptyDraftDoesNotFreeze()
    {
        var start = new DateTimeOffset(2026, 1, 1, 0, 0, 0, TimeSpan.Zero);
        var clock = new AdjustableClock(start);

        await using var db = TestDbContextHelper.CreateDbContext();
        var profile = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Customer, "Legacy Full Name Only");
        var service = CreateService(db, clock);

        // Initial empty draft (EditVersion=1, no payloads)
        var initial = await service.GetMyDraftAsync(profile.UserId);
        Assert.True(initial.Succeeded);
        Assert.Equal("Legacy Full Name Only", initial.Value!.FullName);

        // Advance 100 days -> empty draft MUST NOT freeze
        clock.Advance(TimeSpan.FromDays(100));
        var services = new ServiceCollection();
        services.AddScoped(_ => TestDbContextHelper.CreateDbContext());
        await using var sp = services.BuildServiceProvider();
        var worker = new DraftInactivityWorker(sp.GetRequiredService<IServiceScopeFactory>(), clock, NullLogger<DraftInactivityWorker>.Instance);
        await worker.FreezeInactiveDraftsAsync();

        var afterWorker = await db.UserProfileDrafts.AsNoTracking().FirstAsync(d => d.UserProfileId == profile.Id);
        Assert.Equal("Draft", afterWorker.DraftStatus);
        Assert.Equal("Legacy Full Name Only", afterWorker.FullName);

        // Readiness on legacy FullName-only draft must require the 4 name parts + remaining fields without splitting FullName
        var readiness = await service.ValidateReadinessAsync(profile.UserId);
        Assert.False(readiness.Value!.IsReady);
        Assert.Contains("FirstName", readiness.Value.MissingFields);
        Assert.Contains("FatherName", readiness.Value.MissingFields);
        Assert.Contains("GrandfatherName", readiness.Value.MissingFields);
        Assert.Contains("FamilyName", readiness.Value.MissingFields);
    }
}
