using System.Text;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.TransportResources.Application.DTOs;
using Hamoola.TransportResources.Application.Interfaces;
using Hamoola.TransportResources.Domain.Enums;
using Hamoola.TransportResources.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Hamoola.Api.IntegrationTests.PhaseC;

[Collection("DatabaseCollection")]
public sealed class PhaseCVehicleManagementTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;

    public PhaseCVehicleManagementTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private static MemoryStream CreateValidPngStream()
    {
        var bytes = new byte[512];
        bytes[0] = 0x89; bytes[1] = 0x50; bytes[2] = 0x4E; bytes[3] = 0x47;
        return new MemoryStream(bytes);
    }

    private static MemoryStream CreatePdfStream() =>
        new(Encoding.ASCII.GetBytes("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF"));

    private async Task UploadAllRequiredDocsAsync(IVehicleDraftService svc, Guid profileId, Guid draftId, int startVersion)
    {
        int ver = startVersion;
        foreach (var imgType in new[] { "VehicleFrontImage", "VehicleBackImage", "VehicleSideImage", "VehiclePlateImage" })
        {
            await using var png = CreateValidPngStream();
            var up = await svc.UploadDocumentAsync(profileId, draftId, imgType, $"{imgType}.png", "image/png", png, ver);
            Assert.True(up.Succeeded);
            ver++;
        }

        foreach (var docType in new[] { "RegistrationCardFront", "RegistrationCardBack", "OwnershipProofDocument" })
        {
            await using var pdf = CreatePdfStream();
            var up = await svc.UploadDocumentAsync(profileId, draftId, docType, $"{docType}.pdf", "application/pdf", pdf, ver);
            Assert.True(up.Succeeded);
            ver++;
        }
    }

    [Fact]
    public async Task IntegratedVehicle_1ToN_MultiVehicleExpiry_PreservesOperationalValidity_WhenAnotherIsValid()
    {
        using var scope = _factory.Services.CreateScope();
        var svc = scope.ServiceProvider.GetRequiredService<IVehicleDraftService>();
        var promo = scope.ServiceProvider.GetRequiredService<IVehiclePromotionCoordinator>();
        var reader = scope.ServiceProvider.GetRequiredService<IDriverVehicleVerificationStatusReader>();

        var userId = Guid.NewGuid();
        var profileId = Guid.NewGuid();
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        // Vehicle 1: expired registration card
        var d1 = (await svc.CreateDraftAsync(userId, profileId, new CreateVehicleDraftRequest(DraftSubjectType.VehicleIntegrated))).Value!;
        var s1 = await svc.SaveDraftAsync(profileId, d1.DraftId, new UpdateVehicleDraftRequest(
            1, VehicleType.HeavyTruck, "Volvo", "FH16", 2021, "PLT-101", "CHS-101", "White",
            null, VehicleBodyType.ClosedBox, 25m, PayloadUnit.Ton, 80m,
            "REG-101", "Traffic", today.AddYears(-2), today.AddDays(-5), OwnershipProofType.OwnershipDeed));
        Assert.True(s1.Succeeded);
        await UploadAllRequiredDocsAsync(svc, profileId, d1.DraftId, s1.Value!.EditVersion);
        var sub1 = await svc.SubmitDraftAsync(profileId, d1.DraftId, new SubmitVehicleDraftRequest(9, "Driver One", "+96777000101"));
        Assert.True(sub1.Succeeded);
        Assert.True((await promo.PromoteVehicleAsync(new PromotionExecutionRequest(
            Guid.NewGuid(), sub1.Value!.RequestId, userId, Guid.NewGuid(), "OK", DateTimeOffset.UtcNow))).Succeeded);

        // With only expired Vehicle 1: IsVehicleApproved = true, HasValidOperationalVehicle = false
        var status1 = await reader.GetDriverVehicleVerificationStatusAsync(userId, profileId);
        Assert.True(status1.IsVehicleApproved);
        Assert.False(status1.HasValidOperationalVehicle);

        // Vehicle 2: valid registration card (1:N)
        var d2 = (await svc.CreateDraftAsync(userId, profileId, new CreateVehicleDraftRequest(DraftSubjectType.VehicleIntegrated))).Value!;
        var s2 = await svc.SaveDraftAsync(profileId, d2.DraftId, new UpdateVehicleDraftRequest(
            1, VehicleType.RefrigeratedTruck, "Mercedes", "Actros", 2023, "PLT-102", "CHS-102", "Silver",
            null, VehicleBodyType.Refrigerated, 18000m, PayloadUnit.Kilogram, 65m,
            "REG-102", "Traffic", today.AddMonths(-1), today.AddYears(1), OwnershipProofType.SaleContract));
        Assert.True(s2.Succeeded);
        await UploadAllRequiredDocsAsync(svc, profileId, d2.DraftId, s2.Value!.EditVersion);
        var sub2 = await svc.SubmitDraftAsync(profileId, d2.DraftId, new SubmitVehicleDraftRequest(9, "Driver One", "+96777000101"));
        Assert.True(sub2.Succeeded);
        Assert.True((await promo.PromoteVehicleAsync(new PromotionExecutionRequest(
            Guid.NewGuid(), sub2.Value!.RequestId, userId, Guid.NewGuid(), "OK", DateTimeOffset.UtcNow))).Succeeded);

        var status2 = await reader.GetDriverVehicleVerificationStatusAsync(userId, profileId);
        Assert.True(status2.IsVehicleApproved);
        Assert.True(status2.HasValidOperationalVehicle);
    }

    [Fact]
    public async Task TractorWithTrailer_CompatibilityGate_And_PartialReplacement_KeepOldActiveUntilApprovedAndCompatible()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();
        var svc = scope.ServiceProvider.GetRequiredService<IVehicleDraftService>();
        var promo = scope.ServiceProvider.GetRequiredService<IVehiclePromotionCoordinator>();
        var compat = scope.ServiceProvider.GetRequiredService<IVehicleCombinationCompatibilityCoordinator>();

        var userId = Guid.NewGuid();
        var profileId = Guid.NewGuid();
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        // 1. Create Tractor + Trailer drafts sharing VehicleCombinationId
        var tractorDraft = (await svc.CreateDraftAsync(userId, profileId, new CreateVehicleDraftRequest(DraftSubjectType.VehicleTractor))).Value!;
        var comboId = tractorDraft.TargetCombinationId!.Value;
        var trailerDraft = (await svc.CreateDraftAsync(userId, profileId, new CreateVehicleDraftRequest(DraftSubjectType.VehicleTrailer, null, comboId))).Value!;

        await svc.SaveDraftAsync(profileId, tractorDraft.DraftId, new UpdateVehicleDraftRequest(
            1, VehicleType.TractorWithTrailer, "SCANIA", "R500", 2022, "TRC-1", "TRC-CHS-1", "Blue",
            null, VehicleBodyType.Custom, 40m, PayloadUnit.Ton, 10m,
            "REG-T1", "Traffic", today.AddMonths(-2), today.AddYears(2), OwnershipProofType.OwnershipDeed));
        await UploadAllRequiredDocsAsync(svc, profileId, tractorDraft.DraftId, 2);
        var subTractor = await svc.SubmitDraftAsync(profileId, tractorDraft.DraftId, new SubmitVehicleDraftRequest(9, "Combo Driver", "+96777000202"));
        Assert.Equal(comboId, subTractor.Value!.VehicleCombinationId);

        // Trailer with optional Make/Model/Color omitted & TrailerType = Flatbed
        await svc.SaveDraftAsync(profileId, trailerDraft.DraftId, new UpdateVehicleDraftRequest(
            1, null, null, null, 2021, "TRL-1", "TRL-CHS-1", null,
            TrailerType.Flatbed, VehicleBodyType.Flatbed, 35m, PayloadUnit.Ton, 70m,
            "REG-L1", "Traffic", today.AddMonths(-2), today.AddYears(2), OwnershipProofType.OfficialOwnershipDocument));
        await UploadAllRequiredDocsAsync(svc, profileId, trailerDraft.DraftId, 2);
        var subTrailer = await svc.SubmitDraftAsync(profileId, trailerDraft.DraftId, new SubmitVehicleDraftRequest(9, "Combo Driver", "+96777000202"));
        Assert.Equal(comboId, subTrailer.Value!.VehicleCombinationId);

        // Approve both parts -> combination stays inactive until compatibility is confirmed
        await promo.PromoteVehicleAsync(new PromotionExecutionRequest(Guid.NewGuid(), subTractor.Value.RequestId, userId, Guid.NewGuid(), "OK", DateTimeOffset.UtcNow));
        await promo.PromoteVehicleAsync(new PromotionExecutionRequest(Guid.NewGuid(), subTrailer.Value.RequestId, userId, Guid.NewGuid(), "OK", DateTimeOffset.UtcNow));

        var comboBeforeCompat = await db.VehicleCombinations.AsNoTracking().FirstAsync(c => c.Id == comboId);
        Assert.False(comboBeforeCompat.IsActive);

        // Confirm manual compatibility -> activates combination
        var compatRes = await compat.RecordCompatibilityDecisionAsync(new VehicleCombinationCompatibilityRequest(
            comboId, true, Guid.NewGuid(), "Compatible flatbed", DateTimeOffset.UtcNow));
        Assert.True(compatRes.Succeeded);
        Assert.True(compatRes.IsCombinationActivated);

        var cOld = await db.VehicleCombinations.AsNoTracking().FirstAsync(c => c.Id == comboId);
        Assert.True(cOld.IsActive);

        // 2. Partial Replacement of Tractor only: C_old remains active while C_new is pending
        var replaceDraft = (await svc.CreateDraftAsync(userId, profileId,
            new CreateVehicleDraftRequest(DraftSubjectType.VehicleTractor, cOld.TractorVehicleId, cOld.Id))).Value!;
        var cNewId = replaceDraft.TargetCombinationId!.Value;
        Assert.NotEqual(cOld.Id, cNewId);

        await svc.SaveDraftAsync(profileId, replaceDraft.DraftId, new UpdateVehicleDraftRequest(
            1, VehicleType.TractorWithTrailer, "MAN", "TGX", 2024, "TRC-2", "TRC-CHS-2", "Red",
            null, VehicleBodyType.Custom, 42m, PayloadUnit.Ton, 12m,
            "REG-T2", "Traffic", today, today.AddYears(2), OwnershipProofType.OwnershipDeed));
        await UploadAllRequiredDocsAsync(svc, profileId, replaceDraft.DraftId, 2);
        var subReplace = await svc.SubmitDraftAsync(profileId, replaceDraft.DraftId, new SubmitVehicleDraftRequest(9, "Combo Driver", "+96777000202"));
        await promo.PromoteVehicleAsync(new PromotionExecutionRequest(Guid.NewGuid(), subReplace.Value!.RequestId, userId, Guid.NewGuid(), "OK", DateTimeOffset.UtcNow));

        // Before compatibility approval on C_new, C_old is STILL active and C_new is inactive
        Assert.True((await db.VehicleCombinations.AsNoTracking().FirstAsync(c => c.Id == cOld.Id)).IsActive);
        Assert.False((await db.VehicleCombinations.AsNoTracking().FirstAsync(c => c.Id == cNewId)).IsActive);

        // After compatibility approval on C_new, C_new activates and C_old deactivates atomically
        var compatNew = await compat.RecordCompatibilityDecisionAsync(new VehicleCombinationCompatibilityRequest(
            cNewId, true, Guid.NewGuid(), "Replacement compatible", DateTimeOffset.UtcNow));
        Assert.True(compatNew.IsCombinationActivated);
        Assert.False((await db.VehicleCombinations.AsNoTracking().FirstAsync(c => c.Id == cOld.Id)).IsActive);
        Assert.True((await db.VehicleCombinations.AsNoTracking().FirstAsync(c => c.Id == cNewId)).IsActive);
    }
}

