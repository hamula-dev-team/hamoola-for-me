using System.Security.Claims;
using Hamoola.Administration.APIs;
using Hamoola.Administration.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Responses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace Hamoola.Administration.Tests.Unit.TransportCompanies;

public sealed class TransportCompanyLicenseGovernanceUnitTests : IDisposable
{
    private readonly AdministrationDbContext _adminDb;

    public TransportCompanyLicenseGovernanceUnitTests()
    {
        var opts = new DbContextOptionsBuilder<AdministrationDbContext>()
            .UseNpgsql("Host=localhost;Port=5434;Database=hamoola_unit_tests;Username=postgres;Password=postgres_dev_password;")
            .Options;
        _adminDb = new AdministrationDbContext(opts);
    }

    public void Dispose()
    {
        _adminDb.Dispose();
    }

    private sealed class StubTransportCompanyGovernanceCoordinator : ITransportCompanyGovernanceCoordinator
    {
        public bool SuspendCalled { get; private set; }
        public bool UnsuspendCalled { get; private set; }
        public bool RevokeCalled { get; private set; }

        public Task<TransportCompanyGovernanceResult> SuspendActivityLicenseAsync(
            TransportCompanyActivityGovernanceRequest request,
            CancellationToken cancellationToken = default)
        {
            SuspendCalled = true;
            return Task.FromResult(new TransportCompanyGovernanceResult(true, 200, null, null, Guid.NewGuid(), "Suspended"));
        }

        public Task<TransportCompanyGovernanceResult> UnsuspendActivityLicenseAsync(
            TransportCompanyActivityGovernanceRequest request,
            CancellationToken cancellationToken = default)
        {
            UnsuspendCalled = true;
            return Task.FromResult(new TransportCompanyGovernanceResult(true, 200, null, null, Guid.NewGuid(), "Approved"));
        }

        public Task<TransportCompanyGovernanceResult> RevokeActivityLicenseAsync(
            TransportCompanyActivityGovernanceRequest request,
            CancellationToken cancellationToken = default)
        {
            RevokeCalled = true;
            return Task.FromResult(new TransportCompanyGovernanceResult(true, 200, null, null, Guid.NewGuid(), "Revoked"));
        }
    }

    private static ControllerContext CreateUserContext(Guid userId, string role = "Admin")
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
    public void Controller_RequiresAdminOnlyPolicy()
    {
        var attr = typeof(TransportCompanyGovernanceController)
            .GetCustomAttributes(typeof(AuthorizeAttribute), inherit: true)
            .Cast<AuthorizeAttribute>()
            .SingleOrDefault();

        Assert.NotNull(attr);
        Assert.Equal(AdministrationPolicies.AdminOnly, attr!.Policy);
    }

    [Fact]
    public async Task Scenario25_Scenario36_AdminSuspendsLicense_RecordsAuditLog()
    {
        var stubCoord = new StubTransportCompanyGovernanceCoordinator();
        var controller = new TransportCompanyGovernanceController(stubCoord, _adminDb);
        var adminId = Guid.NewGuid();
        controller.ControllerContext = CreateUserContext(adminId, "SuperAdmin");

        var profileId = Guid.NewGuid();
        var result = await controller.SuspendActivity(profileId, "GeneralCargo", new TransportCompanyGovernanceReasonRequest("Regulatory safety non-compliance"));

        var okResult = Assert.IsType<OkObjectResult>(result);
        Assert.NotNull(okResult.Value);
        Assert.True(stubCoord.SuspendCalled);

        // Verify audit log recorded in DB
        var audit = await _adminDb.AdminAuditLogs
            .OrderByDescending(a => a.TimestampUtc)
            .FirstOrDefaultAsync(a => a.TargetId == profileId.ToString() && a.Action == "TransportCompanyActivitySuspended");

        Assert.NotNull(audit);
        Assert.Equal(adminId, audit.PerformedByUserId);
        Assert.Contains("Regulatory safety non-compliance", audit.Details);
    }

    [Fact]
    public async Task Scenario34_AdminUnsuspendsLicense_RestoresStatus_AndRecordsAuditLog()
    {
        var stubCoord = new StubTransportCompanyGovernanceCoordinator();
        var controller = new TransportCompanyGovernanceController(stubCoord, _adminDb);
        var adminId = Guid.NewGuid();
        controller.ControllerContext = CreateUserContext(adminId, "SuperAdmin");

        var profileId = Guid.NewGuid();
        var result = await controller.UnsuspendActivity(profileId, "GeneralCargo", new TransportCompanyGovernanceReasonRequest("Compliance requirements rectified"));

        var okResult = Assert.IsType<OkObjectResult>(result);
        Assert.NotNull(okResult.Value);
        Assert.True(stubCoord.UnsuspendCalled);

        var audit = await _adminDb.AdminAuditLogs
            .OrderByDescending(a => a.TimestampUtc)
            .FirstOrDefaultAsync(a => a.TargetId == profileId.ToString() && a.Action == "TransportCompanyActivityUnsuspended");

        Assert.NotNull(audit);
        Assert.Equal(adminId, audit.PerformedByUserId);
    }

    [Fact]
    public async Task Scenario35_AdminRevokesLicense_PermanentRevocation_RecordsAuditLog()
    {
        var stubCoord = new StubTransportCompanyGovernanceCoordinator();
        var controller = new TransportCompanyGovernanceController(stubCoord, _adminDb);
        var adminId = Guid.NewGuid();
        controller.ControllerContext = CreateUserContext(adminId, "SuperAdmin");

        var profileId = Guid.NewGuid();
        var result = await controller.RevokeActivity(profileId, "GeneralCargo", new TransportCompanyGovernanceReasonRequest("Gross misconduct and license forgery"));

        var okResult = Assert.IsType<OkObjectResult>(result);
        Assert.NotNull(okResult.Value);
        Assert.True(stubCoord.RevokeCalled);

        var audit = await _adminDb.AdminAuditLogs
            .OrderByDescending(a => a.TimestampUtc)
            .FirstOrDefaultAsync(a => a.TargetId == profileId.ToString() && a.Action == "TransportCompanyActivityRevoked");

        Assert.NotNull(audit);
        Assert.Equal(adminId, audit.PerformedByUserId);
    }

    [Fact]
    public async Task Controller_UnauthenticatedOrFailedCoordinator_ReturnsUnauthorizedOrErrorWithoutAudit()
    {
        var stubCoord = new StubTransportCompanyGovernanceCoordinator();
        var controller = new TransportCompanyGovernanceController(stubCoord, _adminDb)
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity()) }
            }
        };

        var profileId = Guid.NewGuid();
        var req = new TransportCompanyGovernanceReasonRequest("Missing identity check");

        Assert.IsType<UnauthorizedObjectResult>(await controller.SuspendActivity(profileId, "GeneralCargo", req));
        Assert.IsType<UnauthorizedObjectResult>(await controller.UnsuspendActivity(profileId, "GeneralCargo", req));
        Assert.IsType<UnauthorizedObjectResult>(await controller.RevokeActivity(profileId, "GeneralCargo", req));

        // Failing coordinator path returns exact status code and writes NO audit record
        var failingCoord = new FailingTransportCompanyGovernanceCoordinator();
        var failingController = new TransportCompanyGovernanceController(failingCoord, _adminDb);
        var adminId = Guid.NewGuid();
        failingController.ControllerContext = CreateUserContext(adminId, "SuperAdmin");

        var failResult = await failingController.SuspendActivity(profileId, "InvalidKind", req);
        var objectResult = Assert.IsType<ObjectResult>(failResult);
        Assert.Equal(409, objectResult.StatusCode);

        var writtenAudit = await _adminDb.AdminAuditLogs
            .FirstOrDefaultAsync(a => a.TargetId == profileId.ToString());
        Assert.Null(writtenAudit);
    }

    private sealed class FailingTransportCompanyGovernanceCoordinator : ITransportCompanyGovernanceCoordinator
    {
        public Task<TransportCompanyGovernanceResult> SuspendActivityLicenseAsync(
            TransportCompanyActivityGovernanceRequest request,
            CancellationToken cancellationToken = default) =>
            Task.FromResult(new TransportCompanyGovernanceResult(false, 409, "INVALID_STATE_TRANSITION", "Already revoked."));

        public Task<TransportCompanyGovernanceResult> UnsuspendActivityLicenseAsync(
            TransportCompanyActivityGovernanceRequest request,
            CancellationToken cancellationToken = default) =>
            Task.FromResult(new TransportCompanyGovernanceResult(false, 409, "INVALID_STATE_TRANSITION", "Revoked."));

        public Task<TransportCompanyGovernanceResult> RevokeActivityLicenseAsync(
            TransportCompanyActivityGovernanceRequest request,
            CancellationToken cancellationToken = default) =>
            Task.FromResult(new TransportCompanyGovernanceResult(false, 404, "LICENSE_NOT_FOUND", "Not found."));
    }
}
