using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.TransportPartnerManagement.Application.Features.TransportCompanies;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.TransportCompanies;
using Hamoola.UserManagement.Tests.Unit.Drafts;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.TransportCompanies;

public sealed class TransportCompanyLicenseDraftUnitTests : IDisposable
{
    private readonly UserManagementDbContext _db;

    public TransportCompanyLicenseDraftUnitTests()
    {
        _db = TestDbContextHelper.CreateDbContext();
    }

    public void Dispose()
    {
        _db.Dispose();
    }

    [Fact]
    public async Task Scenario11_Gate2_AllowsDraftPreparation_BlocksSubmission_UntilFoundationApproved()
    {
        // Company has Identity approved but Foundation NOT approved
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(
            _db, "Company Gate 2", true, false, TransportCompanyActivityKind.GeneralCargo);

        var authority = await TransportCompanyTestFixture.EnsureIssuingAuthorityAsync(_db);
        var doc = await TransportCompanyTestFixture.CreateVerificationDocumentAsync(_db, profileId, "TransportLicense", "license.pdf");
        var service = new TransportCompanyLicenseDraftService(_db);

        // Preparation (Get + Save) is allowed
        var getRes = await service.GetLicenseDraftAsync(userId, TransportCompanyActivityKind.GeneralCargo);
        Assert.True(getRes.Succeeded);

        var saveRes = await service.SaveLicenseDraftAsync(userId, TransportCompanyActivityKind.GeneralCargo, new UpdateTransportCompanyLicenseRequest(
            EffectiveFrom: DateOnly.FromDateTime(DateTime.UtcNow.AddDays(1)),
            EffectiveTo: DateOnly.FromDateTime(DateTime.UtcNow.AddYears(1)),
            IsIndefinite: false,
            OfficialDocumentExpiryDate: DateOnly.FromDateTime(DateTime.UtcNow.AddYears(1)),
            TransportLicenseNumber: "LIC-GEN-001",
            GeographicScopeType: GeographicScopeType.National,
            AuthorizedGovernorates: ["Sanaa", "Aden"],
            TransportLicenseDocumentId: doc.Id,
            ExpectedEditVersion: getRes.Value!.EditVersion
        ));
        Assert.True(saveRes.Succeeded);

        // Submit MUST fail with 409 FOUNDATION_APPROVAL_REQUIRED because Foundation is not approved
        var submitRes = await service.SubmitLicenseDraftAsync(userId, TransportCompanyActivityKind.GeneralCargo);

        Assert.False(submitRes.Succeeded);
        Assert.Equal(409, submitRes.StatusCode);
        Assert.Equal("FOUNDATION_APPROVAL_REQUIRED", submitRes.ErrorCode);
    }

    [Fact]
    public async Task Scenario12_CustomIssuingAuthority_TC_D13_TC_D14_Supported()
    {
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(
            _db, "Company Custom Auth", true, true, TransportCompanyActivityKind.GeneralCargo);

        var service = new TransportCompanyLicenseDraftService(_db);
        var getRes = await service.GetLicenseDraftAsync(userId, TransportCompanyActivityKind.GeneralCargo);

        var saveRes = await service.SaveLicenseDraftAsync(userId, TransportCompanyActivityKind.GeneralCargo, new UpdateTransportCompanyLicenseRequest(
            EffectiveFrom: null,
            EffectiveTo: null,
            IsIndefinite: false,
            OfficialDocumentExpiryDate: null,
            TransportLicenseNumber: "LIC-CUSTOM-99",
            GeographicScopeType: GeographicScopeType.Governorates,
            AuthorizedGovernorates: ["Marib"],
            TransportLicenseDocumentId: null,
            ExpectedEditVersion: getRes.Value!.EditVersion
        ));

        Assert.True(saveRes.Succeeded);
        Assert.Equal("LIC-CUSTOM-99", saveRes.Value!.TransportLicenseNumber);
        Assert.Equal(GeographicScopeType.Governorates, saveRes.Value.GeographicScopeType);
    }

    [Fact]
    public async Task Scenario13_ProgressiveSaving_UpdatesFieldsIncrementally()
    {
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(
            _db, "Company Prog Save", true, true, TransportCompanyActivityKind.RefrigeratedFrozen);

        var service = new TransportCompanyLicenseDraftService(_db);
        var getRes = await service.GetLicenseDraftAsync(userId, TransportCompanyActivityKind.RefrigeratedFrozen);

        var save1 = await service.SaveLicenseDraftAsync(userId, TransportCompanyActivityKind.RefrigeratedFrozen, new UpdateTransportCompanyLicenseRequest(
            EffectiveFrom: null,
            EffectiveTo: null,
            IsIndefinite: false,
            OfficialDocumentExpiryDate: null,
            TransportLicenseNumber: "LIC-REF-100",
            GeographicScopeType: GeographicScopeType.National,
            AuthorizedGovernorates: null,
            TransportLicenseDocumentId: null,
            ExpectedEditVersion: getRes.Value!.EditVersion
        ));
        Assert.True(save1.Succeeded);
        Assert.Equal(2, save1.Value!.EditVersion);

        var save2 = await service.SaveLicenseDraftAsync(userId, TransportCompanyActivityKind.RefrigeratedFrozen, new UpdateTransportCompanyLicenseRequest(
            EffectiveFrom: null,
            EffectiveTo: null,
            IsIndefinite: false,
            OfficialDocumentExpiryDate: null,
            TransportLicenseNumber: "LIC-REF-100",
            GeographicScopeType: GeographicScopeType.National,
            AuthorizedGovernorates: ["Aden"],
            TransportLicenseDocumentId: null,
            ExpectedEditVersion: save1.Value.EditVersion
        ));
        Assert.True(save2.Succeeded);
        Assert.Equal(3, save2.Value!.EditVersion);
        Assert.Contains("Aden", save2.Value.AuthorizedGovernorates);
    }

    [Fact]
    public async Task Scenario14_SubmissionReadinessValidation_EnforcesMandatoryFields()
    {
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(
            _db, "Company Incomplete", true, true, TransportCompanyActivityKind.Containers);

        var service = new TransportCompanyLicenseDraftService(_db);
        var getRes = await service.GetLicenseDraftAsync(userId, TransportCompanyActivityKind.Containers);

        // Try submitting incomplete license
        var submitRes = await service.SubmitLicenseDraftAsync(userId, TransportCompanyActivityKind.Containers);

        Assert.False(submitRes.Succeeded);
        Assert.Equal(400, submitRes.StatusCode);
        Assert.Equal("LICENSE_INCOMPLETE", submitRes.ErrorCode);
    }

    [Fact]
    public async Task Scenario15_SuccessfulSubmission_TransitionsToSubmitted()
    {
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(
            _db, "Company Submit Success", true, true, TransportCompanyActivityKind.GeneralCargo);

        var authority = await TransportCompanyTestFixture.EnsureIssuingAuthorityAsync(_db);
        var doc = await TransportCompanyTestFixture.CreateVerificationDocumentAsync(_db, profileId, "TransportLicense", "gen_lic.pdf");
        var service = new TransportCompanyLicenseDraftService(_db);

        var getRes = await service.GetLicenseDraftAsync(userId, TransportCompanyActivityKind.GeneralCargo);
        var saveRes = await service.SaveLicenseDraftAsync(userId, TransportCompanyActivityKind.GeneralCargo, new UpdateTransportCompanyLicenseRequest(
            EffectiveFrom: DateOnly.FromDateTime(DateTime.UtcNow.AddDays(1)),
            EffectiveTo: DateOnly.FromDateTime(DateTime.UtcNow.AddYears(1)),
            IsIndefinite: false,
            OfficialDocumentExpiryDate: DateOnly.FromDateTime(DateTime.UtcNow.AddYears(1)),
            TransportLicenseNumber: "LIC-GEN-8888",
            GeographicScopeType: GeographicScopeType.National,
            AuthorizedGovernorates: ["Sanaa"],
            TransportLicenseDocumentId: doc.Id,
            ExpectedEditVersion: getRes.Value!.EditVersion
        ));
        Assert.True(saveRes.Succeeded);

        var submitRes = await service.SubmitLicenseDraftAsync(userId, TransportCompanyActivityKind.GeneralCargo);

        Assert.True(submitRes.Succeeded);
        Assert.Equal(TransportCompanyDraftStatus.Submitted, submitRes.Value!.DraftStatus);
        Assert.NotNull(submitRes.Value.SubmittedAtUtc);
    }

    [Fact]
    public async Task Scenario16_DocumentReplacementTracking_RetainsHistoryInDraftDocuments()
    {
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(
            _db, "Company Doc Replace", true, true, TransportCompanyActivityKind.PetroleumDerivatives);

        var doc1 = await TransportCompanyTestFixture.CreateVerificationDocumentAsync(_db, profileId, "TransportLicense", "initial_doc.pdf");
        var doc2 = await TransportCompanyTestFixture.CreateVerificationDocumentAsync(_db, profileId, "TransportLicense", "replaced_doc.pdf");

        var service = new TransportCompanyLicenseDraftService(_db);
        var getRes = await service.GetLicenseDraftAsync(userId, TransportCompanyActivityKind.PetroleumDerivatives);

        // Upload doc1
        var save1 = await service.SaveLicenseDraftAsync(userId, TransportCompanyActivityKind.PetroleumDerivatives, new UpdateTransportCompanyLicenseRequest(
            EffectiveFrom: null,
            EffectiveTo: null,
            IsIndefinite: false,
            OfficialDocumentExpiryDate: null,
            TransportLicenseNumber: "LIC-PETRO-1",
            GeographicScopeType: GeographicScopeType.National,
            AuthorizedGovernorates: null,
            TransportLicenseDocumentId: doc1.Id,
            ExpectedEditVersion: getRes.Value!.EditVersion
        ));
        Assert.True(save1.Succeeded);

        // Replace with doc2
        var save2 = await service.SaveLicenseDraftAsync(userId, TransportCompanyActivityKind.PetroleumDerivatives, new UpdateTransportCompanyLicenseRequest(
            EffectiveFrom: null,
            EffectiveTo: null,
            IsIndefinite: false,
            OfficialDocumentExpiryDate: null,
            TransportLicenseNumber: "LIC-PETRO-1",
            GeographicScopeType: GeographicScopeType.National,
            AuthorizedGovernorates: null,
            TransportLicenseDocumentId: doc2.Id,
            ExpectedEditVersion: save1.Value!.EditVersion
        ));
        Assert.True(save2.Succeeded);

        // Verify draft documents in DB retain both documents
        var draft = await _db.TransportCompanyLicenseDrafts
            .Include(d => d.DraftDocuments)
            .FirstAsync(d => d.TransportCompanyProfileId == profileId && d.ActivityKind == TransportCompanyActivityKind.PetroleumDerivatives);

        Assert.Equal(2, draft.DraftDocuments.Count);
        Assert.Contains(draft.DraftDocuments, d => d.DocumentId == doc1.Id);
        Assert.Contains(draft.DraftDocuments, d => d.DocumentId == doc2.Id);
    }

    [Fact]
    public async Task Scenario17_OptimisticConcurrency_MismatchedVersion_ReturnsConflict()
    {
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(
            _db, "Company Concurrency", true, true, TransportCompanyActivityKind.HazardousMaterials);

        var service = new TransportCompanyLicenseDraftService(_db);
        var getRes = await service.GetLicenseDraftAsync(userId, TransportCompanyActivityKind.HazardousMaterials);

        var staleRes = await service.SaveLicenseDraftAsync(userId, TransportCompanyActivityKind.HazardousMaterials, new UpdateTransportCompanyLicenseRequest(
            EffectiveFrom: null,
            EffectiveTo: null,
            IsIndefinite: false,
            OfficialDocumentExpiryDate: null,
            TransportLicenseNumber: "LIC-HAZ-123",
            GeographicScopeType: GeographicScopeType.National,
            AuthorizedGovernorates: null,
            TransportLicenseDocumentId: null,
            ExpectedEditVersion: 999 // Stale version
        ));

        Assert.False(staleRes.Succeeded);
        Assert.Equal(409, staleRes.StatusCode);
        Assert.Equal("CONCURRENCY_CONFLICT", staleRes.ErrorCode);
    }

    [Fact]
    public async Task Scenario18_ActivityIsolation_DraftsForDifferentActivitiesAreDistinct()
    {
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(
            _db, "Company Multi Activity", true, true,
            TransportCompanyActivityKind.GeneralCargo, TransportCompanyActivityKind.RefrigeratedFrozen);

        var service = new TransportCompanyLicenseDraftService(_db);

        var d1 = await service.GetLicenseDraftAsync(userId, TransportCompanyActivityKind.GeneralCargo);
        var d2 = await service.GetLicenseDraftAsync(userId, TransportCompanyActivityKind.RefrigeratedFrozen);

        Assert.True(d1.Succeeded);
        Assert.True(d2.Succeeded);
        Assert.NotEqual(d1.Value!.Id, d2.Value!.Id);
        Assert.Equal(TransportCompanyActivityKind.GeneralCargo, d1.Value.ActivityKind);
        Assert.Equal(TransportCompanyActivityKind.RefrigeratedFrozen, d2.Value.ActivityKind);
    }

    [Fact]
    public async Task Scenario23_EarlyRenewal_CreatesRenewalDraftForActiveLicense()
    {
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(
            _db, "Company Early Renewal", true, true, TransportCompanyActivityKind.GeneralCargo);

        // Seed an active license
        var license = new TransportCompanyLicense
        {
            Id = Guid.NewGuid(),
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        _db.TransportCompanyLicenses.Add(license);

        var doc = await TransportCompanyTestFixture.CreateVerificationDocumentAsync(_db, profileId, "TransportLicense", "approved_lic.pdf");

        var version1 = new TransportCompanyLicenseVersion
        {
            Id = Guid.NewGuid(),
            TransportCompanyLicenseId = license.Id,
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            VersionNumber = 1,
            TransportLicenseNumber = "LIC-ACTIVE-001",
            EffectiveFrom = DateOnly.FromDateTime(DateTime.UtcNow.AddMonths(-6)),
            EffectiveTo = DateOnly.FromDateTime(DateTime.UtcNow.AddMonths(6)),
            OfficialDocumentExpiryDate = DateOnly.FromDateTime(DateTime.UtcNow.AddMonths(6)),
            IsCurrent = true,
            ApprovedLicenseDocumentId = doc.Id,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };
        _db.TransportCompanyLicenseVersions.Add(version1);
        await _db.SaveChangesAsync();

        var service = new TransportCompanyLicenseDraftService(_db);
        var renewRes = await service.StartEarlyRenewalAsync(userId, TransportCompanyActivityKind.GeneralCargo);

        Assert.True(renewRes.Succeeded);
        Assert.NotNull(renewRes.Value);
        Assert.Equal(TransportCompanyDraftStatus.Draft, renewRes.Value.DraftStatus);
    }
}
