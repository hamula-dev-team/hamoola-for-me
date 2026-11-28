using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.Phase1;

public class Phase1PersonalIdentityModelTests
{
    [Fact]
    public void PersonalIdentityPayload_ShouldHaveExact12ApprovedProperties_WithoutForbiddenFields()
    {
        var props = typeof(PersonalIdentityPayload).GetProperties().Select(p => p.Name).ToHashSet();

        var expected = new[]
        {
            nameof(PersonalIdentityPayload.FirstName),
            nameof(PersonalIdentityPayload.FatherName),
            nameof(PersonalIdentityPayload.GrandfatherName),
            nameof(PersonalIdentityPayload.FamilyName),
            nameof(PersonalIdentityPayload.IdentityType),
            nameof(PersonalIdentityPayload.Nationality),
            nameof(PersonalIdentityPayload.NationalId),
            nameof(PersonalIdentityPayload.IssuingAuthority),
            nameof(PersonalIdentityPayload.IssueDate),
            nameof(PersonalIdentityPayload.ExpiryDate),
            nameof(PersonalIdentityPayload.PlaceOfBirth),
            nameof(PersonalIdentityPayload.DateOfBirth)
        };

        Assert.Equal(12, props.Count);
        foreach (var name in expected)
        {
            Assert.Contains(name, props);
        }

        Assert.DoesNotContain("Gender", props);
        Assert.DoesNotContain("Email", props);
        Assert.DoesNotContain("AdditionalFields", props);
    }

    [Fact]
    public void ApprovedEnums_ShouldContainRequiredValues_WithoutLegacyCombinedProfile()
    {
        Assert.True(Enum.IsDefined(IdentityDocumentType.NationalIdCard));
        Assert.True(Enum.IsDefined(NationalityCode.Yemeni));

        var subjectNames = Enum.GetNames<DraftSubjectType>();
        Assert.Equal(12, subjectNames.Length);
        Assert.Contains("PersonalIdentity", subjectNames);
        Assert.Contains("DriverLicense", subjectNames);
        Assert.Contains("VehicleIntegrated", subjectNames);
        Assert.Contains("VehicleTractor", subjectNames);
        Assert.Contains("VehicleTrailer", subjectNames);
        Assert.Contains("IndividualMerchantCommercial", subjectNames);
        Assert.Contains("CompanyMerchantCommercial", subjectNames);
        Assert.Contains("TransportOfficeFoundation", subjectNames);
        Assert.Contains("TransportCompanyFoundation", subjectNames);
        Assert.Contains("TransportCompanyLicense", subjectNames);
        Assert.Contains("TransportOfficeCargoOfficeLicense", subjectNames);
        Assert.Contains("TransportOfficeCargoAgencyLicense", subjectNames);
        Assert.DoesNotContain("LegacyCombinedProfile", subjectNames);
    }

    [Fact]
    public void UserManagementDbContext_Model_ShouldMatchPhase1SchemaAndLegacyProtection()
    {
        var options = new DbContextOptionsBuilder<UserManagementDbContext>()
            .UseNpgsql("Host=localhost;Port=5434;Database=hamoola_test;Username=postgres;Password=postgres_dev_password;")
            .Options;

        using var db = new UserManagementDbContext(options);
        var model = db.GetService<IDesignTimeModel>().Model;

        var userProfileEntity = model.FindEntityType(typeof(UserProfile))!;
        Assert.NotNull(userProfileEntity.FindProperty(nameof(UserProfile.OfficialIdentityPayload)));
        Assert.NotNull(userProfileEntity.FindProperty(nameof(UserProfile.OfficialIdentityVersion)));
        Assert.NotNull(userProfileEntity.FindProperty(nameof(UserProfile.IsIdentityApproved)));
        Assert.NotNull(userProfileEntity.FindProperty(nameof(UserProfile.ApprovedIdentitySnapshotId)));
        Assert.NotNull(userProfileEntity.FindProperty(nameof(UserProfile.FullName)));
        Assert.Null(userProfileEntity.FindProperty("IdentitySchemaVersion"));

        var officialPayloadProp = userProfileEntity.FindProperty(nameof(UserProfile.OfficialIdentityPayload))!;
        Assert.True(officialPayloadProp.IsNullable);
        Assert.Equal("jsonb", officialPayloadProp.GetColumnType());

        var uploadOpEntity = model.FindEntityType(typeof(DocumentUploadOperation))!;
        var prevStatusProp = uploadOpEntity.FindProperty(nameof(DocumentUploadOperation.ReplacedDocumentPreviousStatus))!;
        Assert.True(prevStatusProp.IsNullable);
        Assert.Equal("replaced_document_previous_status", prevStatusProp.GetColumnName());
        Assert.Equal(50, prevStatusProp.GetMaxLength());

        var snapshotEntity = model.FindEntityType(typeof(VerificationSnapshot))!;
        var snapshotSubjectProp = snapshotEntity.FindProperty(nameof(VerificationSnapshot.DraftSubjectType))!;
        Assert.True(snapshotSubjectProp.IsNullable);
        Assert.Null(snapshotSubjectProp.GetDefaultValue());
        Assert.Equal("draft_subject_type", snapshotSubjectProp.GetColumnName());
        Assert.Contains(snapshotEntity.GetCheckConstraints(), c => c.Name == "ck_verification_snapshots_valid_draft_subject_type");

        var requestEntity = model.FindEntityType(typeof(VerificationRequest))!;
        var requestSubjectProp = requestEntity.FindProperty(nameof(VerificationRequest.DraftSubjectType))!;
        Assert.True(requestSubjectProp.IsNullable);
        Assert.Null(requestSubjectProp.GetDefaultValue());
        Assert.Equal("draft_subject_type", requestSubjectProp.GetColumnName());
        Assert.Contains(requestEntity.GetCheckConstraints(), c => c.Name == "ck_verification_requests_valid_draft_subject_type");
    }

    [Fact]
    public void UserManagementModule_ShouldNotReferenceAdministrationOrTransportResourcesAssemblies()
    {
        var referencedNames = typeof(UserManagementDbContext).Assembly
            .GetReferencedAssemblies()
            .Select(a => a.Name)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        Assert.DoesNotContain("Hamoola.Administration", referencedNames);
        Assert.DoesNotContain("Hamoola.TransportResources", referencedNames);
        Assert.Contains("Hamoola.BuildingBlocks", referencedNames);
    }
}
