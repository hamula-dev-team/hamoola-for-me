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

public sealed class TransportCompanyFoundationDraftUnitTests : IDisposable
{
    private readonly UserManagementDbContext _db;

    public TransportCompanyFoundationDraftUnitTests()
    {
        _db = TestDbContextHelper.CreateDbContext();
    }

    public void Dispose()
    {
        _db.Dispose();
    }

    [Fact]
    public async Task Scenario01_GetOrCreateDraft_ReturnsInitialDraftWithDefaults()
    {
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(_db);
        var service = new TransportCompanyFoundationDraftService(_db);

        var result = await service.GetMyFoundationDraftAsync(userId);

        Assert.True(result.Succeeded);
        Assert.NotNull(result.Value);
        Assert.Equal(1, result.Value.CycleNumber);
        Assert.Equal(TransportCompanyDraftStatus.Draft, result.Value.DraftStatus);
        Assert.Equal(1, result.Value.EditVersion);
    }

    [Fact]
    public async Task Scenario02_ProgressiveSaving_UpdatesFieldsWithoutRequiringCompleteness()
    {
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(_db);
        var service = new TransportCompanyFoundationDraftService(_db);

        var initRes = await service.GetMyFoundationDraftAsync(userId);
        Assert.True(initRes.Succeeded);

        // Save only commercial name, leaving CR number, tax number and document empty
        var saveRes = await service.SaveFoundationDraftAsync(userId, new UpdateTransportCompanyFoundationRequest(
            ExpectedEditVersion: initRes.Value!.EditVersion,
            CompanyNameAr: "شركة الأمل للنقل البري",
            CompanyNameEn: "Al-Amal Transport Co.",
            LegalFormId: null,
            CommercialRegistrationNumber: null,
            CommercialRegistrationExpiryDate: null,
            TaxNumber: null,
            CommercialRegistrationDocumentId: null
        ));

        Assert.True(saveRes.Succeeded);
        Assert.NotNull(saveRes.Value);
        Assert.Equal("شركة الأمل للنقل البري", saveRes.Value.CompanyNameAr);
        Assert.Equal(2, saveRes.Value.EditVersion);
        Assert.Equal(TransportCompanyDraftStatus.Draft, saveRes.Value.DraftStatus);
    }

    [Fact]
    public async Task Scenario03_SubmitDraft_FailsWhenRequiredFieldsAreMissing()
    {
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(_db);
        var service = new TransportCompanyFoundationDraftService(_db);

        var initRes = await service.GetMyFoundationDraftAsync(userId);
        Assert.True(initRes.Succeeded);

        // Try submitting incomplete draft
        var submitRes = await service.SubmitFoundationDraftAsync(userId);

        Assert.False(submitRes.Succeeded);
        Assert.Equal(400, submitRes.StatusCode);
        Assert.Equal("FOUNDATION_INCOMPLETE", submitRes.ErrorCode);
    }

    [Fact]
    public async Task Scenario04_SubmitDraft_SucceedsWhenComplete_TransitionsToSubmitted()
    {
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(_db);
        var legalForm = await TransportCompanyTestFixture.EnsureLegalFormAsync(_db);
        var doc = await TransportCompanyTestFixture.CreateVerificationDocumentAsync(_db, profileId);
        var service = new TransportCompanyFoundationDraftService(_db);

        var initRes = await service.GetMyFoundationDraftAsync(userId);
        Assert.True(initRes.Succeeded);

        // Complete all required fields
        var saveRes = await service.SaveFoundationDraftAsync(userId, new UpdateTransportCompanyFoundationRequest(
            ExpectedEditVersion: initRes.Value!.EditVersion,
            CompanyNameAr: "شركة الأمل للنقل السريع",
            CompanyNameEn: "Al-Amal Express Transport Co.",
            LegalFormId: legalForm.Id,
            CommercialRegistrationNumber: "CR-12345678",
            CommercialRegistrationExpiryDate: DateOnly.FromDateTime(DateTime.UtcNow.AddYears(1)),
            TaxNumber: "TAX-98765432",
            CommercialRegistrationDocumentId: doc.Id
        ));
        Assert.True(saveRes.Succeeded);

        // Submit
        var submitRes = await service.SubmitFoundationDraftAsync(userId);

        Assert.True(submitRes.Succeeded);
        Assert.Equal(TransportCompanyDraftStatus.Submitted, submitRes.Value!.DraftStatus);
        Assert.NotNull(submitRes.Value.SubmittedAtUtc);
    }

    [Fact]
    public async Task Scenario05_EditSubmittedDraft_ReturnsConflict_MutationBlocked()
    {
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(_db);
        var legalForm = await TransportCompanyTestFixture.EnsureLegalFormAsync(_db);
        var doc = await TransportCompanyTestFixture.CreateVerificationDocumentAsync(_db, profileId);
        var service = new TransportCompanyFoundationDraftService(_db);

        var initRes = await service.GetMyFoundationDraftAsync(userId);
        var save1 = await service.SaveFoundationDraftAsync(userId, new UpdateTransportCompanyFoundationRequest(
            ExpectedEditVersion: initRes.Value!.EditVersion,
            CompanyNameAr: "شركة الأمل للنقل",
            CompanyNameEn: "Al-Amal Co",
            LegalFormId: legalForm.Id,
            CommercialRegistrationNumber: "CR-12345678",
            CommercialRegistrationExpiryDate: DateOnly.FromDateTime(DateTime.UtcNow.AddYears(1)),
            TaxNumber: "TAX-98765432",
            CommercialRegistrationDocumentId: doc.Id
        ));

        var submitRes = await service.SubmitFoundationDraftAsync(userId);
        Assert.True(submitRes.Succeeded);

        // Attempt to save while Submitted
        var mutateRes = await service.SaveFoundationDraftAsync(userId, new UpdateTransportCompanyFoundationRequest(
            ExpectedEditVersion: submitRes.Value!.EditVersion,
            CompanyNameAr: "محاولة تعديل غير مسموحة",
            CompanyNameEn: null,
            LegalFormId: null,
            CommercialRegistrationNumber: null,
            CommercialRegistrationExpiryDate: null,
            TaxNumber: null,
            CommercialRegistrationDocumentId: null
        ));

        Assert.False(mutateRes.Succeeded);
        Assert.Equal(409, mutateRes.StatusCode);
        Assert.Equal("FOUNDATION_DRAFT_LOCKED", mutateRes.ErrorCode);
    }

    [Fact]
    public async Task Scenario09_Immutability_DirectDatabaseMutationOfSubmittedDraft_ThrowsException()
    {
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(_db);
        var legalForm = await TransportCompanyTestFixture.EnsureLegalFormAsync(_db);
        var doc = await TransportCompanyTestFixture.CreateVerificationDocumentAsync(_db, profileId);

        var draft = new TransportCompanyFoundationDraft
        {
            Id = Guid.NewGuid(),
            TransportCompanyProfileId = profileId,
            CycleNumber = 1,
            DraftStatus = TransportCompanyDraftStatus.FinalRejected,
            CompanyNameAr = "شركة الحماية",
            CompanyNameEn = "Protection Co",
            CommercialRegistrationNumber = "CR-9999",
            CommercialRegistrationExpiryDate = DateOnly.FromDateTime(DateTime.UtcNow.AddYears(1)),
            TaxNumber = "TAX-9999",
            LegalFormId = legalForm.Id,
            CommercialRegistrationDocumentId = doc.Id,
            SubmittedAtUtc = DateTimeOffset.UtcNow,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };

        _db.TransportCompanyFoundationDrafts.Add(draft);
        await _db.SaveChangesAsync();

        // Mutating a Submitted draft directly in DB triggers the Postgres immutability trigger
        draft.CompanyNameAr = "Attempted Unauthorized Trigger Bypass";
        await Assert.ThrowsAnyAsync<Exception>(() => _db.SaveChangesAsync());
    }

    [Fact]
    public async Task Scenario10_NewCycle_IncrementsCycleNumberDensly()
    {
        var (userId, profileId) = await TransportCompanyTestFixture.CreateTransportCompanyUserAsync(_db);
        var legalForm = await TransportCompanyTestFixture.EnsureLegalFormAsync(_db);
        var doc = await TransportCompanyTestFixture.CreateVerificationDocumentAsync(_db, profileId);

        // Seed Cycle 1 as FinalRejected
        var draft1 = new TransportCompanyFoundationDraft
        {
            Id = Guid.NewGuid(),
            TransportCompanyProfileId = profileId,
            CycleNumber = 1,
            DraftStatus = TransportCompanyDraftStatus.FinalRejected,
            CompanyNameAr = "شركة الدورة الأولى",
            CompanyNameEn = "Cycle 1 Co",
            LegalFormId = legalForm.Id,
            CommercialRegistrationNumber = "CR-1",
            CommercialRegistrationExpiryDate = DateOnly.FromDateTime(DateTime.UtcNow.AddYears(1)),
            TaxNumber = "TAX-1",
            CommercialRegistrationDocumentId = doc.Id,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        _db.TransportCompanyFoundationDrafts.Add(draft1);
        await _db.SaveChangesAsync();

        var service = new TransportCompanyFoundationDraftService(_db);
        var cycleRes = await service.StartNewFoundationCycleAsync(userId);

        Assert.True(cycleRes.Succeeded);
        Assert.NotNull(cycleRes.Value);
        Assert.Equal(2, cycleRes.Value.CycleNumber);
        Assert.Equal(TransportCompanyDraftStatus.Draft, cycleRes.Value.DraftStatus);
    }
}
