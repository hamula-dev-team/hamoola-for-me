using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.Identity.Infrastructure;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using Xunit;

namespace Hamoola.Api.IntegrationTests.TransportCompanies;

[Collection("DatabaseCollection")]
public sealed class TransportCompanyDatabaseConstraintIntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;

    public TransportCompanyDatabaseConstraintIntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private static async Task<(Guid ProfileId, Guid DocumentId, Guid LegalFormId)> EnsureBasePrerequisitesAsync(UserManagementDbContext db, string name)
    {
        var profileId = Guid.NewGuid();
        var userProfile = new UserProfile
        {
            Id = profileId,
            UserId = profileId,
            FullName = name,
            AccountType = UserAccountType.TransportCompany,
            ProfileType = UserProfileType.TransportCompany,
            VerificationStatus = "Verified",
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        db.UserProfiles.Add(userProfile);

        var profile = new TransportCompanyProfile
        {
            UserProfileId = profileId,
            CompanyNameAr = name,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        db.TransportCompanyProfiles.Add(profile);

        var doc = new VerificationDocument
        {
            Id = Guid.NewGuid(),
            OwnerUserId = profileId,
            StoragePath = $"/storage/docs/{Guid.NewGuid()}_doc.pdf",
            OriginalFileName = "doc.pdf",
            ContentType = "application/pdf",
            FileSizeBytes = 1024,
            Sha256Checksum = "mocksha256gistdoc",
            CreatedAtUtc = DateTimeOffset.UtcNow
        };
        db.VerificationDocuments.Add(doc);

        var form = await db.CompanyLegalFormCatalog.FirstOrDefaultAsync();
        if (form is null)
        {
            form = new CompanyLegalFormCatalog
            {
                Id = Guid.NewGuid(),
                Code = "LLC",
                NameAr = "ذات مسؤولية محدودة",
                NameEn = "LLC",
                IsActive = true,
                CreatedAtUtc = DateTimeOffset.UtcNow,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            };
            db.CompanyLegalFormCatalog.Add(form);
        }

        await db.SaveChangesAsync();
        return (profileId, doc.Id, form.Id);
    }

    [Fact]
    public async Task Scenario24_GistExclusionConstraint_PreventsOverlappingDateRanges_ForSameActivity()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var (profileId, docId, _) = await EnsureBasePrerequisitesAsync(db, "شركة اختبار التداخل");
        var licenseId = Guid.NewGuid();

        var license = new TransportCompanyLicense
        {
            Id = licenseId,
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        db.TransportCompanyLicenses.Add(license);

        // Version 1: 2026-01-01 to 2026-12-30
        var v1 = new TransportCompanyLicenseVersion
        {
            Id = Guid.NewGuid(),
            TransportCompanyLicenseId = licenseId,
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            VersionNumber = 1,
            TransportLicenseNumber = "LIC-RANGE-1",
            EffectiveFrom = new DateOnly(2026, 1, 1),
            EffectiveTo = new DateOnly(2026, 12, 30),
            OfficialDocumentExpiryDate = new DateOnly(2026, 12, 30),
            IsCurrent = true,
            ApprovedLicenseDocumentId = docId,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };
        db.TransportCompanyLicenseVersions.Add(v1);
        await db.SaveChangesAsync();

        // Version 2: Overlapping range (2026-06-01 to 2027-06-01) with is_current = true
        var v2Overlapping = new TransportCompanyLicenseVersion
        {
            Id = Guid.NewGuid(),
            TransportCompanyLicenseId = licenseId,
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            VersionNumber = 2,
            TransportLicenseNumber = "LIC-RANGE-2",
            EffectiveFrom = new DateOnly(2026, 6, 1),
            EffectiveTo = new DateOnly(2027, 6, 1),
            OfficialDocumentExpiryDate = new DateOnly(2027, 6, 1),
            IsCurrent = true,
            ApprovedLicenseDocumentId = docId,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };
        db.TransportCompanyLicenseVersions.Add(v2Overlapping);

        // GiST exclusion constraint MUST throw PostgresException with SQLSTATE 23P01 (exclusion_violation)
        var ex = await Assert.ThrowsAsync<DbUpdateException>(() => db.SaveChangesAsync());
        var postgresEx = ex.GetBaseException() as PostgresException;
        Assert.NotNull(postgresEx);
        Assert.Equal("23P01", postgresEx.SqlState);
    }

    [Fact]
    public async Task Scenario24_NonOverlappingAdjacentRanges_Succeeds()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var (profileId, docId, _) = await EnsureBasePrerequisitesAsync(db, "شركة السريان المتتابع");
        var licenseId = Guid.NewGuid();

        var license = new TransportCompanyLicense
        {
            Id = licenseId,
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        db.TransportCompanyLicenses.Add(license);

        // Version 1: Ends 2026-12-30
        var v1 = new TransportCompanyLicenseVersion
        {
            Id = Guid.NewGuid(),
            TransportCompanyLicenseId = licenseId,
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            VersionNumber = 1,
            TransportLicenseNumber = "LIC-SEQ-1",
            EffectiveFrom = new DateOnly(2026, 1, 1),
            EffectiveTo = new DateOnly(2026, 12, 30),
            OfficialDocumentExpiryDate = new DateOnly(2026, 12, 30),
            IsCurrent = true,
            ApprovedLicenseDocumentId = docId,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };
        db.TransportCompanyLicenseVersions.Add(v1);

        // Version 2: Starts 2026-12-31 (Strict non-overlapping per TC-D12)
        var v2Adjacent = new TransportCompanyLicenseVersion
        {
            Id = Guid.NewGuid(),
            TransportCompanyLicenseId = licenseId,
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            VersionNumber = 2,
            TransportLicenseNumber = "LIC-SEQ-2",
            EffectiveFrom = new DateOnly(2026, 12, 31),
            EffectiveTo = new DateOnly(2027, 12, 30),
            OfficialDocumentExpiryDate = new DateOnly(2027, 12, 30),
            IsCurrent = true,
            ApprovedLicenseDocumentId = docId,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };
        db.TransportCompanyLicenseVersions.Add(v2Adjacent);

        // Non-overlapping range save MUST succeed
        await db.SaveChangesAsync();
    }

    [Fact]
    public async Task Scenario09_ImmutabilityTrigger_BlocksRawSqlMutation_OnSubmittedDraft()
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var (profileId, docId, legalFormId) = await EnsureBasePrerequisitesAsync(db, "شركة فحص القوادح");

        var draftId = Guid.NewGuid();
        var draft = new TransportCompanyFoundationDraft
        {
            Id = draftId,
            TransportCompanyProfileId = profileId,
            CycleNumber = 1,
            DraftStatus = TransportCompanyDraftStatus.FinalRejected, // Status 5
            CompanyNameAr = "شركة الأمان",
            CommercialRegistrationNumber = "CR-12345",
            CommercialRegistrationExpiryDate = DateOnly.FromDateTime(DateTime.UtcNow.AddYears(1)),
            TaxNumber = "TAX-12345",
            LegalFormId = legalFormId,
            CommercialRegistrationDocumentId = docId,
            SubmittedAtUtc = DateTimeOffset.UtcNow,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        db.TransportCompanyFoundationDrafts.Add(draft);
        await db.SaveChangesAsync();

        // Attempt raw SQL UPDATE on the FinalRejected draft
        var ex = await Assert.ThrowsAnyAsync<Exception>(() =>
            db.Database.ExecuteSqlRawAsync(
                "UPDATE user_management.transport_company_foundation_drafts SET company_name_ar = 'Hacked' WHERE id = {0}",
                draftId));

        var postgresEx = ex as PostgresException ?? ex.GetBaseException() as PostgresException;
        Assert.NotNull(postgresEx);
        Assert.Equal("23514", postgresEx.SqlState);
    }

    private async Task<Guid> SeedFoundationDraftAsync(
        UserManagementDbContext db,
        TransportCompanyDraftStatus status,
        string companyName = "شركة اختبار الثبات",
        int cycleNumber = 1)
    {
        var (profileId, docId, legalFormId) = await EnsureBasePrerequisitesAsync(db, companyName);
        var draftId = Guid.NewGuid();
        var draft = new TransportCompanyFoundationDraft
        {
            Id = draftId,
            TransportCompanyProfileId = profileId,
            CycleNumber = cycleNumber,
            DraftStatus = status,
            CompanyNameAr = companyName,
            CommercialRegistrationNumber = $"CR-{draftId.ToString("N")[..8]}",
            CommercialRegistrationExpiryDate = DateOnly.FromDateTime(DateTime.UtcNow.AddYears(1)),
            TaxNumber = $"TAX-{draftId.ToString("N")[..8]}",
            LegalFormId = legalFormId,
            CommercialRegistrationDocumentId = docId,
            SubmittedAtUtc = status == TransportCompanyDraftStatus.Draft ? null : DateTimeOffset.UtcNow,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        db.TransportCompanyFoundationDrafts.Add(draft);
        await db.SaveChangesAsync();
        return draftId;
    }

    private async Task<Guid> SeedLicenseDraftAsync(
        UserManagementDbContext db,
        TransportCompanyDraftStatus status,
        string licenseNumber = "LIC-IMMUT-001",
        int cycleNumber = 1)
    {
        var (profileId, docId, _) = await EnsureBasePrerequisitesAsync(db, $"شركة ترخيص {licenseNumber}");
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var draftId = Guid.NewGuid();
        var draft = new TransportCompanyLicenseDraft
        {
            Id = draftId,
            TransportCompanyProfileId = profileId,
            ActivityKind = TransportCompanyActivityKind.GeneralCargo,
            CycleNumber = cycleNumber,
            DraftStatus = status,
            TransportLicenseNumber = licenseNumber,
            EffectiveFrom = today,
            EffectiveTo = today.AddYears(1),
            IsIndefinite = false,
            OfficialDocumentExpiryDate = today.AddYears(1),
            GeographicScopeType = GeographicScopeType.National,
            AuthorizedGovernorates = ["Sanaa"],
            TransportLicenseDocumentId = docId,
            SubmittedAtUtc = status == TransportCompanyDraftStatus.Draft ? null : DateTimeOffset.UtcNow,
            CreatedAtUtc = DateTimeOffset.UtcNow,
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };
        db.TransportCompanyLicenseDrafts.Add(draft);
        await db.SaveChangesAsync();
        return draftId;
    }

    private async Task<Guid> SeedDraftByTableAsync(UserManagementDbContext db, string tableKind, TransportCompanyDraftStatus status) =>
        tableKind == "foundation"
            ? await SeedFoundationDraftAsync(db, status)
            : await SeedLicenseDraftAsync(db, status);

    private static string GetTableSqlName(string tableKind) =>
        tableKind == "foundation"
            ? "user_management.transport_company_foundation_drafts"
            : "user_management.transport_company_license_drafts";

    private static string GetMutableColumnSqlName(string tableKind) =>
        tableKind == "foundation" ? "company_name_ar" : "transport_license_number";

    private async Task<string?> ReadMutableColumnAsync(UserManagementDbContext db, string tableKind, Guid draftId)
    {
        if (tableKind == "foundation")
        {
            return await db.TransportCompanyFoundationDrafts.AsNoTracking()
                .Where(d => d.Id == draftId)
                .Select(d => d.CompanyNameAr)
                .FirstOrDefaultAsync();
        }

        return await db.TransportCompanyLicenseDrafts.AsNoTracking()
            .Where(d => d.Id == draftId)
            .Select(d => d.TransportLicenseNumber)
            .FirstOrDefaultAsync();
    }

    private async Task<TransportCompanyDraftStatus?> ReadDraftStatusAsync(UserManagementDbContext db, string tableKind, Guid draftId)
    {
        if (tableKind == "foundation")
        {
            return await db.TransportCompanyFoundationDrafts.AsNoTracking()
                .Where(d => d.Id == draftId)
                .Select(d => (TransportCompanyDraftStatus?)d.DraftStatus)
                .FirstOrDefaultAsync();
        }

        return await db.TransportCompanyLicenseDrafts.AsNoTracking()
            .Where(d => d.Id == draftId)
            .Select(d => (TransportCompanyDraftStatus?)d.DraftStatus)
            .FirstOrDefaultAsync();
    }

    private static PostgresException AssertSqlState23514(Exception ex)
    {
        var postgresEx = ex as PostgresException ?? ex.GetBaseException() as PostgresException;
        Assert.NotNull(postgresEx);
        Assert.Equal("23514", postgresEx.SqlState);
        return postgresEx;
    }

    [Theory]
    [InlineData("foundation")]
    [InlineData("license")]
    public async Task PhaseE1_Trigger_BlocksUpdate_OnApprovedDraft_WithSqlState23514(string tableKind)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var draftId = await SeedDraftByTableAsync(db, tableKind, TransportCompanyDraftStatus.Approved);
        var originalValue = await ReadMutableColumnAsync(db, tableKind, draftId);

        var sql = $"UPDATE {GetTableSqlName(tableKind)} SET {GetMutableColumnSqlName(tableKind)} = 'MUTATED-APPROVED' WHERE id = {{0}}";
        var ex = await Assert.ThrowsAnyAsync<Exception>(() => db.Database.ExecuteSqlRawAsync(sql, draftId));

        AssertSqlState23514(ex);
        Assert.Equal(originalValue, await ReadMutableColumnAsync(db, tableKind, draftId));
    }

    [Theory]
    [InlineData("foundation")]
    [InlineData("license")]
    public async Task PhaseE1_Trigger_BlocksDelete_OnApprovedDraft_WithSqlState23514(string tableKind)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var draftId = await SeedDraftByTableAsync(db, tableKind, TransportCompanyDraftStatus.Approved);

        var sql = $"DELETE FROM {GetTableSqlName(tableKind)} WHERE id = {{0}}";
        var ex = await Assert.ThrowsAnyAsync<Exception>(() => db.Database.ExecuteSqlRawAsync(sql, draftId));

        AssertSqlState23514(ex);
        Assert.Equal(TransportCompanyDraftStatus.Approved, await ReadDraftStatusAsync(db, tableKind, draftId));
    }

    [Theory]
    [InlineData("foundation")]
    [InlineData("license")]
    public async Task PhaseE1_Trigger_BlocksUpdateAndDelete_OnFinalRejectedDraft_WithSqlState23514(string tableKind)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var draftId = await SeedDraftByTableAsync(db, tableKind, TransportCompanyDraftStatus.FinalRejected);
        var originalValue = await ReadMutableColumnAsync(db, tableKind, draftId);

        var updateSql = $"UPDATE {GetTableSqlName(tableKind)} SET {GetMutableColumnSqlName(tableKind)} = 'MUTATED-REJECTED' WHERE id = {{0}}";
        var updateEx = await Assert.ThrowsAnyAsync<Exception>(() => db.Database.ExecuteSqlRawAsync(updateSql, draftId));
        AssertSqlState23514(updateEx);
        Assert.Equal(originalValue, await ReadMutableColumnAsync(db, tableKind, draftId));

        var deleteSql = $"DELETE FROM {GetTableSqlName(tableKind)} WHERE id = {{0}}";
        var deleteEx = await Assert.ThrowsAnyAsync<Exception>(() => db.Database.ExecuteSqlRawAsync(deleteSql, draftId));
        AssertSqlState23514(deleteEx);
        Assert.Equal(TransportCompanyDraftStatus.FinalRejected, await ReadDraftStatusAsync(db, tableKind, draftId));
    }

    [Theory]
    [InlineData("foundation")]
    [InlineData("license")]
    public async Task PhaseE1_Trigger_AllowsUpdate_OnActionRequiredDraft(string tableKind)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var draftId = await SeedDraftByTableAsync(db, tableKind, TransportCompanyDraftStatus.ActionRequired);
        const string updatedValue = "UPDATED-ACTION-REQUIRED";

        var sql = $"UPDATE {GetTableSqlName(tableKind)} SET {GetMutableColumnSqlName(tableKind)} = {{0}}, edit_version = edit_version + 1 WHERE id = {{1}}";
        var rowsAffected = await db.Database.ExecuteSqlRawAsync(sql, updatedValue, draftId);

        Assert.Equal(1, rowsAffected);
        Assert.Equal(updatedValue, await ReadMutableColumnAsync(db, tableKind, draftId));
    }

    [Theory]
    [InlineData("foundation")]
    [InlineData("license")]
    public async Task PhaseE1_Trigger_AllowsDelete_OnDraftStatus(string tableKind)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var draftId = await SeedDraftByTableAsync(db, tableKind, TransportCompanyDraftStatus.Draft);

        var sql = $"DELETE FROM {GetTableSqlName(tableKind)} WHERE id = {{0}}";
        var rowsAffected = await db.Database.ExecuteSqlRawAsync(sql, draftId);

        Assert.Equal(1, rowsAffected);
        Assert.Null(await ReadDraftStatusAsync(db, tableKind, draftId));
    }

    [Theory]
    [InlineData("foundation", TransportCompanyDraftStatus.Approved)]
    [InlineData("foundation", TransportCompanyDraftStatus.ActionRequired)]
    [InlineData("foundation", TransportCompanyDraftStatus.FinalRejected)]
    [InlineData("license", TransportCompanyDraftStatus.Approved)]
    [InlineData("license", TransportCompanyDraftStatus.ActionRequired)]
    [InlineData("license", TransportCompanyDraftStatus.FinalRejected)]
    public async Task PhaseE1_Trigger_AllowsSubmittedTransition_ToTargetDecisionStatus(
        string tableKind,
        TransportCompanyDraftStatus targetStatus)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var draftId = await SeedDraftByTableAsync(db, tableKind, TransportCompanyDraftStatus.Submitted);

        var sql = $"UPDATE {GetTableSqlName(tableKind)} SET draft_status = {{0}}, reviewed_at_utc = NOW() WHERE id = {{1}}";
        var rowsAffected = await db.Database.ExecuteSqlRawAsync(sql, (int)targetStatus, draftId);

        Assert.Equal(1, rowsAffected);
        Assert.Equal(targetStatus, await ReadDraftStatusAsync(db, tableKind, draftId));
    }

    [Fact]
    public async Task CheckConstraint_IdentityAccountStatus_SyncWithIsEnabled()
    {
        using var scope = _factory.Services.CreateScope();
        var identityDb = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();

        var invalidUserId = Guid.NewGuid();

        // Attempt to insert account_status = 3 (Disabled) with IsEnabled = true -> violates check constraint!
        var ex = await Assert.ThrowsAnyAsync<Exception>(() =>
            identityDb.Database.ExecuteSqlRawAsync(
                "INSERT INTO identity.\"AspNetUsers\" (\"Id\", \"UserName\", \"NormalizedUserName\", account_status, \"IsEnabled\", \"AccessFailedCount\", \"ConcurrencyStamp\", \"EmailConfirmed\", \"LockoutEnabled\", \"PhoneNumberConfirmed\", \"TwoFactorEnabled\", \"CreatedAt\") " +
                "VALUES ({0}, 'invalid_user', 'INVALID_USER', 3, true, 0, 'stamp', false, false, false, false, now())",
                invalidUserId));

        var postgresEx = ex as PostgresException ?? ex.GetBaseException() as PostgresException;
        Assert.NotNull(postgresEx);
        Assert.Equal("23514", postgresEx.SqlState); // check_violation
    }
}

