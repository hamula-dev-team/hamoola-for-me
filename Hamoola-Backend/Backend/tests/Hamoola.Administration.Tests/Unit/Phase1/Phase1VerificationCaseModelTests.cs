using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Xunit;

namespace Hamoola.Administration.Tests.Unit.Phase1;

public class Phase1VerificationCaseModelTests
{
    [Fact]
    public void AdministrationDbContext_Model_ShouldMapNullableDraftSubjectType_WithIndexAndConstraint()
    {
        var options = new DbContextOptionsBuilder<AdministrationDbContext>()
            .UseNpgsql("Host=localhost;Port=5434;Database=hamoola_test;Username=postgres;Password=postgres_dev_password;")
            .Options;

        using var db = new AdministrationDbContext(options);
        var model = db.GetService<IDesignTimeModel>().Model;

        var caseEntity = model.FindEntityType(typeof(VerificationCase))!;
        var subjectProp = caseEntity.FindProperty(nameof(VerificationCase.DraftSubjectType))!;

        Assert.True(subjectProp.IsNullable);
        Assert.Null(subjectProp.GetDefaultValue());
        Assert.Equal("draft_subject_type", subjectProp.GetColumnName());
        Assert.Equal(50, subjectProp.GetMaxLength());
        Assert.Contains(caseEntity.GetIndexes(), i => i.GetDatabaseName() == "ix_verification_cases_draft_subject_type");
        Assert.Contains(caseEntity.GetCheckConstraints(), c => c.Name == "ck_verification_cases_valid_draft_subject_type");
    }

    [Fact]
    public void AdministrationModule_ShouldNotReferenceUserManagementOrTransportResourcesAssemblies()
    {
        var referencedNames = typeof(AdministrationDbContext).Assembly
            .GetReferencedAssemblies()
            .Select(a => a.Name)
            .ToHashSet(StringComparer.OrdinalIgnoreCase);

        Assert.DoesNotContain("Hamoola.UserManagement", referencedNames);
        Assert.DoesNotContain("Hamoola.TransportResources", referencedNames);
        Assert.Contains("Hamoola.BuildingBlocks", referencedNames);
    }
}
