using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.Entities;

public class UserManagementEntityAndConfigurationTests
{
    private static UserManagementDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<UserManagementDbContext>()
            .UseNpgsql("Host=localhost;Database=HamoolaTestUserManagement;Username=postgres;Password=postgres")
            .Options;

        return new UserManagementDbContext(options);
    }

    [Fact]
    public void UserProfile_DefaultValues_ShouldBeCorrect()
    {
        var profile = new UserProfile();

        Assert.NotEqual(Guid.Empty, profile.Id);
        Assert.Equal(Guid.Empty, profile.UserId);
        Assert.Equal(string.Empty, profile.FullName);
        Assert.Equal("Unverified", profile.VerificationStatus);
        Assert.Equal(0, profile.VerifiedVersion);
        Assert.Null(profile.ApprovedAtUtc);
    }

    [Fact]
    public void UserProfileDraft_DefaultValues_ShouldSupportFrozenFields()
    {
        var draft = new UserProfileDraft();

        Assert.NotEqual(Guid.Empty, draft.Id);
        Assert.Equal("Draft", draft.DraftStatus);
        Assert.Equal(1, draft.EditVersion);
        Assert.Null(draft.FrozenAtUtc);
        Assert.Null(draft.ResumedAtUtc);
        Assert.Null(draft.CommonIdentityPayload);
        Assert.Null(draft.SpecializedPayload);
    }

    [Fact]
    public void DriverProfile_ShouldNotStoreVehicleData_InRelationalSchema()
    {
        var driver = new DriverProfile(Guid.NewGuid())
        {
            DriverLicenseNumber = "DL12345",
            LicenseType = "HeavyTruck",
            LicenseExpiryDate = new DateOnly(2030, 1, 1),
            UpdatedAtUtc = DateTimeOffset.UtcNow
        };

        Assert.NotEqual(Guid.Empty, driver.UserProfileId);
        Assert.Equal("DL12345", driver.DriverLicenseNumber);

        using var dbContext = CreateDbContext();
        var entityType = dbContext.Model.FindEntityType(typeof(DriverProfile));
        Assert.NotNull(entityType);

        // VehicleData must NOT be mapped to any relational column in driver_profiles per AD-015
        Assert.Null(entityType.FindProperty("VehicleData"));
    }

    [Fact]
    public void ProfileDocument_ShouldNotContainBinaryContent()
    {
        var doc = new ProfileDocument
        {
            UserProfileId = Guid.NewGuid(),
            DocumentType = "NationalId",
            FileName = "id.jpg",
            MimeType = "image/jpeg",
            FileSizeBytes = 1024,
            StoragePath = "documents/user1/id.jpg",
            Sha256Hash = "abc123hash",
            DocumentStatus = "Uploaded"
        };

        Assert.NotEqual(Guid.Empty, doc.Id);
        Assert.Equal("Uploaded", doc.DocumentStatus);

        using var dbContext = CreateDbContext();
        var entityType = dbContext.Model.FindEntityType(typeof(ProfileDocument));
        Assert.NotNull(entityType);

        // Zero bytea binary property mapped in ProfileDocument
        Assert.Null(entityType.FindProperty("Content"));
        Assert.NotNull(entityType.FindProperty(nameof(ProfileDocument.StoragePath)));
        Assert.NotNull(entityType.FindProperty(nameof(ProfileDocument.Sha256Hash)));
    }

    [Fact]
    public void VerificationRequest_And_Snapshots_ShouldBeConfiguredCorrectly()
    {
        var request = new VerificationRequest();
        var snapshot = new VerificationSnapshot();
        var snapDoc = new VerificationSnapshotDocument();

        Assert.NotEqual(Guid.Empty, request.Id);
        Assert.Equal("Pending", request.RequestStatus);
        Assert.NotEqual(Guid.Empty, snapshot.Id);
        Assert.NotEqual(Guid.Empty, snapDoc.Id);

        using var dbContext = CreateDbContext();
        var reqEntity = dbContext.Model.FindEntityType(typeof(VerificationRequest));
        var snapEntity = dbContext.Model.FindEntityType(typeof(VerificationSnapshot));
        var docEntity = dbContext.Model.FindEntityType(typeof(VerificationSnapshotDocument));

        Assert.NotNull(reqEntity);
        Assert.NotNull(snapEntity);
        Assert.NotNull(docEntity);

        Assert.Equal("verification_requests", reqEntity.GetTableName());
        Assert.Equal("verification_snapshots", snapEntity.GetTableName());
        Assert.Equal("verification_snapshot_documents", docEntity.GetTableName());
    }

    [Fact]
    public void TransportCompanyProfile_ShouldBeMapped_Per_AD024()
    {
        var company = new TransportCompanyProfile
        {
            UserProfileId = Guid.NewGuid(),
            CommercialRegistrationNumber = "CR-123",
            FleetOperatorLicenseNumber = "FOL-456",
            AuthorizedManagerName = "Manager Name"
        };

        Assert.Equal("CR-123", company.CommercialRegistrationNumber);

        using var dbContext = CreateDbContext();
        var entityType = dbContext.Model.FindEntityType(typeof(TransportCompanyProfile));
        Assert.NotNull(entityType);
        Assert.Equal("transport_company_profiles", entityType.GetTableName());
        Assert.Equal("user_management", entityType.GetSchema());
    }

    [Fact]
    public void ModelSchema_ShouldBeUserManagement_And_AllTablesSnakeCase()
    {
        using var dbContext = CreateDbContext();
        var model = dbContext.Model;

        Assert.Equal("user_management", model.GetDefaultSchema());

        var expectedTables = new Dictionary<Type, string>
        {
            { typeof(UserProfile), "user_profiles" },
            { typeof(UserProfileDraft), "user_profile_drafts" },
            { typeof(IndividualProfile), "individual_profiles" },
            { typeof(IndividualMerchantProfile), "individual_merchant_profiles" },
            { typeof(CompanyMerchantProfile), "company_merchant_profiles" },
            { typeof(CompanyLegalFormCatalog), "company_legal_form_catalog" },
            { typeof(AuthorizedRepresentative), "authorized_representatives" },
            { typeof(CommercialActivityCatalog), "commercial_activity_catalog" },
            { typeof(MerchantSelectedActivity), "merchant_selected_activities" },
            { typeof(DriverProfile), "driver_profiles" },
            { typeof(TransportOfficeProfile), "transport_office_profiles" },
            { typeof(TransportCompanyProfile), "transport_company_profiles" },
            { typeof(ProfileDocument), "profile_documents" },
            { typeof(VerificationRequest), "verification_requests" },
            { typeof(VerificationSnapshot), "verification_snapshots" },
            { typeof(VerificationSnapshotDocument), "verification_snapshot_documents" },
            { typeof(RegistrationProcess), "registration_processes" },
            { typeof(RegistrationOperation), "registration_operations" }
        };

        foreach (var (type, tableName) in expectedTables)
        {
            var entity = model.FindEntityType(type);
            Assert.NotNull(entity);
            Assert.Equal(tableName, entity.GetTableName());
            Assert.Equal("user_management", entity.GetSchema());
        }
    }

    [Fact]
    public void PhaseC2_CompanyMerchant_And_LegalFormCatalog_ShouldBeConfigured_And_Seeded()
    {
        using var dbContext = CreateDbContext();
        var model = dbContext.Model;

        // 1. CompanyLegalFormCatalog seed & mapping
        var designTimeModel = dbContext.GetService<IDesignTimeModel>().Model;
        var legalFormEntity = designTimeModel.FindEntityType(typeof(CompanyLegalFormCatalog));
        Assert.NotNull(legalFormEntity);
        var seeds = legalFormEntity.GetSeedData().ToList();
        Assert.Equal(6, seeds.Count);

        var codes = seeds.Select(s => s["Code"]?.ToString()).ToHashSet();
        Assert.Contains("LimitedLiabilityCompany", codes);
        Assert.Contains("JointStockCompany", codes);
        Assert.Contains("GeneralPartnership", codes);
        Assert.Contains("LimitedPartnership", codes);
        Assert.Contains("PartnershipLimitedByShares", codes);
        Assert.Contains("OtherRegisteredLegalForm", codes);

        var otherSeed = seeds.Single(s => (string)s["Code"]! == "OtherRegisteredLegalForm");
        Assert.True((bool)otherSeed["RequiresCustomNameInput"]!);
        Assert.True((bool)otherSeed["RequiresManualAdminReview"]!);

        var gpSeed = seeds.Single(s => (string)s["Code"]! == "GeneralPartnership");
        Assert.Equal("[\"ArticlesOfAssociation\"]", (string)gpSeed["RequiredDocumentTypesJson"]!);

        // 2. AuthorizedRepresentative defaults to Pending and has immutable identity snapshot fields
        var rep = new AuthorizedRepresentative();
        Assert.Equal(RepresentativeStatus.Pending, rep.RepresentativeStatus);

        var repEntity = model.FindEntityType(typeof(AuthorizedRepresentative));
        Assert.NotNull(repEntity);
        Assert.NotNull(repEntity.FindProperty(nameof(AuthorizedRepresentative.RepresentationBasis)));
        Assert.NotNull(repEntity.FindProperty(nameof(AuthorizedRepresentative.ApprovedIdentitySnapshotId)));
        Assert.NotNull(repEntity.FindProperty(nameof(AuthorizedRepresentative.ApprovedIdentityVersion)));

        // 3. UserProfileDraft has independent CommercialEditVersion concurrency token
        var draftEntity = model.FindEntityType(typeof(UserProfileDraft));
        Assert.NotNull(draftEntity);
        var commercialEditVersionProp = draftEntity.FindProperty(nameof(UserProfileDraft.CommercialEditVersion));
        Assert.NotNull(commercialEditVersionProp);
        Assert.True(commercialEditVersionProp.IsConcurrencyToken);
        Assert.NotNull(draftEntity.FindProperty(nameof(UserProfileDraft.CommercialPayload)));
        Assert.NotNull(draftEntity.FindProperty(nameof(UserProfileDraft.CommercialDraftStatus)));
        Assert.NotNull(draftEntity.FindProperty(nameof(UserProfileDraft.CommercialLastActivityAtUtc)));
        Assert.NotNull(draftEntity.FindProperty(nameof(UserProfileDraft.CommercialUpdatedAtUtc)));
    }
}

