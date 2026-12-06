using System.Security.Claims;
using Hamoola.Administration.APIs;
using Hamoola.Administration.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Hamoola.Administration.Tests.Unit.PhaseC2;

public sealed class CompanyRepresentativeGovernanceControllerTests
{
    private sealed class StubGovernanceCoordinator : ICompanyRepresentativeGovernanceCoordinator
    {
        public Task<RepresentativeGovernanceResult> SuspendRepresentativeAsync(
            CompanyRepresentativeSuspendRequest request,
            CancellationToken cancellationToken = default) =>
            Task.FromResult(new RepresentativeGovernanceResult(true, 200, null, null, Guid.NewGuid(), "Suspended"));

        public Task<RepresentativeGovernanceResult> ReactivateRepresentativeAsync(
            CompanyRepresentativeReactivateRequest request,
            CancellationToken cancellationToken = default) =>
            Task.FromResult(new RepresentativeGovernanceResult(true, 200, null, null, Guid.NewGuid(), "Active"));
    }

    private static AdministrationDbContext CreateTestDb()
    {
        var opts = new DbContextOptionsBuilder<AdministrationDbContext>()
            .UseNpgsql("Host=localhost;Port=5434;Database=hamoola_unit_tests;Username=postgres;Password=postgres_dev_password;")
            .Options;
        return new AdministrationDbContext(opts);
    }

    private static ControllerContext CreateUserContext(Guid userId, string role)
    {
        var identity = new ClaimsIdentity(
            [new Claim(ClaimTypes.NameIdentifier, userId.ToString()), new Claim(ClaimTypes.Role, role)],
            "TestAuth");
        return new ControllerContext
        {
            HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(identity) }
        };
    }

    [Fact]
    public void Controller_ShouldRequireAdminOnlyPolicy_ExcludingVerificationReviewer()
    {
        var attr = typeof(CompanyRepresentativeGovernanceController)
            .GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true)
            .Cast<AuthorizeAttribute>()
            .SingleOrDefault();

        Assert.NotNull(attr);
        Assert.Equal(AdministrationPolicies.AdminOnly, attr!.Policy);
    }

    [Fact]
    public async Task SuspendAndReactivate_ShouldRecordAdminAuditLogs()
    {
        using var db = CreateTestDb();
        var controller = new CompanyRepresentativeGovernanceController(new StubGovernanceCoordinator(), db);
        var adminId = Guid.NewGuid();
        var profileId = Guid.NewGuid();
        controller.ControllerContext = CreateUserContext(adminId, AdministrationRoleNames.Admin);

        var suspendResult = await controller.SuspendRepresentative(
            profileId,
            new SuspendCompanyRepresentativeRequest("AUTHORITY_REVOKED", "فقد الممثل صلاحيته"),
            CancellationToken.None);

        var okSuspend = Assert.IsType<OkObjectResult>(suspendResult);
        Assert.Equal(200, okSuspend.StatusCode);

        var reactivateResult = await controller.ReactivateRepresentative(
            profileId,
            new ReactivateCompanyRepresentativeRequest("تم تجديد الصلاحية"),
            CancellationToken.None);

        var okReactivate = Assert.IsType<OkObjectResult>(reactivateResult);
        Assert.Equal(200, okReactivate.StatusCode);

        var logs = await db.AdminAuditLogs
            .Where(l => l.PerformedByUserId == adminId)
            .OrderBy(l => l.TimestampUtc)
            .ToListAsync();
        Assert.Equal(2, logs.Count);
        Assert.Equal("CompanyRepresentativeSuspended", logs[0].Action);
        Assert.Equal("CompanyRepresentativeReactivated", logs[1].Action);
        Assert.Equal(adminId, logs[0].PerformedByUserId);
    }
}
