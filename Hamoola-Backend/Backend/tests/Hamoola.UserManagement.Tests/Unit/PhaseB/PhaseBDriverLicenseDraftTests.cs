using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Application.Features.DriverLicense.DTOs;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.Coordinators;
using Hamoola.UserManagement.Infrastructure.Drafts;
using Hamoola.UserManagement.Infrastructure.Storage;
using Hamoola.UserManagement.Tests.Unit.Drafts;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.PhaseB;

public sealed class PhaseBDriverLicenseDraftTests : IDisposable
{
    private readonly TestStorageFixture _storage = new();

    public void Dispose() => _storage.Dispose();

    private DriverLicenseDraftService CreateService(UserManagementDbContext db) =>
        new(
            db,
            _storage.StorageEngine,
            new DocumentReferenceGuard(db),
            TimeProvider.System,
            NullLogger<DriverLicenseDraftService>.Instance);

    [Fact]
    public async Task SaveLicenseDraft_RejectsNonDriver_AndEnforcesFiveYearExpiryConsistency()
    {
        using var db = TestDbContextHelper.CreateDbContext();
        var individualProfile = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Individual, "Individual User");
        var driverProfile = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Driver, "Driver User");

        var svc = CreateService(db);

        var forbidden = await svc.GetMyLicenseDraftAsync(individualProfile.UserId);
        Assert.False(forbidden.Succeeded);
        Assert.Equal(403, forbidden.StatusCode);

        var mismatchedExpiry = await svc.SaveLicenseDraftAsync(driverProfile.UserId, new UpdateDriverLicenseDraftRequest(
            1, "001234", DriverLicenseType.HeavyTransport, new DateOnly(2025, 8, 17), new DateOnly(2029, 8, 17), "Traffic Authority"));
        Assert.False(mismatchedExpiry.Succeeded);
        Assert.Equal(400, mismatchedExpiry.StatusCode);

        var validSave = await svc.SaveLicenseDraftAsync(driverProfile.UserId, new UpdateDriverLicenseDraftRequest(
            1, "001234", DriverLicenseType.HeavyTransport, new DateOnly(2025, 8, 17), new DateOnly(2030, 8, 17), "Traffic Authority"));
        Assert.True(validSave.Succeeded);
        Assert.Equal("001234", validSave.Value!.LicenseNumber);
        Assert.Equal(2, validSave.Value.EditVersion);
    }

    [Fact]
    public async Task UploadAndSubmit_RejectsPdf_AllowsExpiredLicenseSubmission_AndPromotesDriverLicense()
    {
        using var db = TestDbContextHelper.CreateDbContext();
        var driverProfile = await TestDbContextHelper.CreateTestProfileAsync(db, UserProfileType.Driver, "Expired License Driver");
        var now = DateTimeOffset.UtcNow;

        var svc = CreateService(db);
        var saveRes = await svc.SaveLicenseDraftAsync(driverProfile.UserId, new UpdateDriverLicenseDraftRequest(
            1, "DL-998877", DriverLicenseType.PublicWorksVehicles, new DateOnly(2018, 1, 10), new DateOnly(2023, 1, 10), "Sanaa Traffic"));
        Assert.True(saveRes.Succeeded);

        await using var pdf = new MemoryStream(TestStorageFixture.ValidPdfBytes());
        var pdfReject = await svc.UploadLicenseDocumentAsync(driverProfile.UserId, "LicenseFrontImage", "bad.pdf", "application/pdf", pdf, 2);
        Assert.False(pdfReject.Succeeded);
        Assert.Equal(400, pdfReject.StatusCode);

        await using var frontPng = new MemoryStream(TestStorageFixture.ValidPngBytes());
        var frontUp = await svc.UploadLicenseDocumentAsync(driverProfile.UserId, "LicenseFrontImage", "front.png", "image/png", frontPng, 2);
        Assert.True(frontUp.Succeeded);

        await using var backPng = new MemoryStream(TestStorageFixture.ValidPngBytes());
        var backUp = await svc.UploadLicenseDocumentAsync(driverProfile.UserId, "LicenseBackImage", "back.png", "image/png", backPng, 3);
        Assert.True(backUp.Succeeded);

        var readiness = await svc.GetLicenseReadinessAsync(driverProfile.UserId);
        Assert.True(readiness.Value!.IsReady);

        var submitRes = await svc.SubmitLicenseDraftAsync(driverProfile.UserId, new SubmitDriverLicenseDraftRequest(4));
        Assert.True(submitRes.Succeeded);

        var snapshot = await db.VerificationSnapshots.FirstAsync(s => s.Id == submitRes.Value!.SnapshotId);
        Assert.Equal(DraftSubjectType.DriverLicense, snapshot.DraftSubjectType);

        var promoCoordinator = new DriverLicensePromotionCoordinator(
            db,
            NullLogger<DriverLicensePromotionCoordinator>.Instance);
        var promoRes = await promoCoordinator.PromoteDriverLicenseAsync(new PromotionExecutionRequest(
            Guid.NewGuid(), submitRes.Value.RequestId, driverProfile.UserId, Guid.NewGuid(), "Approved", now));
        Assert.True(promoRes.Succeeded);

        var reader = new DriverLicenseVerificationStatusReader(db);
        var status = await reader.GetDriverLicenseVerificationStatusAsync(driverProfile.UserId, driverProfile.Id);
        Assert.True(status.IsAvailable);
        Assert.True(status.IsDriverLicenseApproved);

        var dp = await db.DriverProfiles.FirstAsync(d => d.UserProfileId == driverProfile.Id);
        Assert.Equal("DL-998877", dp.DriverLicenseNumber);
        Assert.Equal(1, dp.OfficialLicenseVersion);
    }
}
