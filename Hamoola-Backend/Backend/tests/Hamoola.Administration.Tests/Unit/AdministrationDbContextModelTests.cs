using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Xunit;

namespace Hamoola.Administration.Tests.Unit;

public class AdministrationDbContextModelTests
{
    [Fact]
    public void ModelBuilder_ShouldConfigureAdministrationSchemaAndEntities()
    {
        var options = new DbContextOptionsBuilder<AdministrationDbContext>()
            .UseNpgsql("Host=localhost;Database=test_model")
            .Options;

        using var context = new AdministrationDbContext(options);
        var model = context.GetService<IDesignTimeModel>().Model;

        var defaultSchema = model.GetDefaultSchema();
        Assert.Equal("administration", defaultSchema);

        var caseEntity = model.FindEntityType(typeof(VerificationCase));
        Assert.NotNull(caseEntity);
        Assert.Equal("verification_cases", caseEntity.GetTableName());
        Assert.Equal("administration", caseEntity.GetSchema());
        Assert.Contains(caseEntity.GetCheckConstraints(), c => c.Name == "ck_verification_cases_valid_account_type");

        var claimEntity = model.FindEntityType(typeof(VerificationClaim));
        Assert.NotNull(claimEntity);
        Assert.Equal("verification_claims", claimEntity.GetTableName());

        var decisionEntity = model.FindEntityType(typeof(VerificationDecision));
        Assert.NotNull(decisionEntity);
        Assert.Equal("verification_decisions", decisionEntity.GetTableName());

        var auditRecordEntity = model.FindEntityType(typeof(DocumentAuditRecord));
        Assert.NotNull(auditRecordEntity);
        Assert.Equal("document_audit_records", auditRecordEntity.GetTableName());

        var overrideEntity = model.FindEntityType(typeof(AdminOverrideOperation));
        Assert.NotNull(overrideEntity);
        Assert.Equal("admin_override_operations", overrideEntity.GetTableName());
    }
}
