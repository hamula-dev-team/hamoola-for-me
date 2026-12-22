using System.Globalization;
using System.Security.Claims;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Http;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Resources;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Localization;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;

namespace Hamoola.UnitTests;

public sealed class ActorContextAndJwtAlignmentTests
{
    [Theory]
    [InlineData("SHIPPER_INDIVIDUAL", null, HamoolaActorRoles.ShipperOwner)]
    [InlineData("SHIPPER_BUSINESS", null, HamoolaActorRoles.ShipperOwner)]
    [InlineData("TRANSPORT_PARTNER", null, HamoolaActorRoles.PartnerDispatcher)]
    [InlineData("DRIVER_INDEPENDENT", null, HamoolaActorRoles.IndependentDriver)]
    [InlineData("DRIVER", null, HamoolaActorRoles.IndependentDriver)]
    [InlineData("DRIVER_FLEET", null, HamoolaActorRoles.FleetDriver)]
    [InlineData(null, "SHIPPER", HamoolaActorRoles.ShipperOwner)]
    [InlineData(null, "PARTNER", HamoolaActorRoles.PartnerDispatcher)]
    [InlineData(null, "DRIVER", HamoolaActorRoles.IndependentDriver)]
    public void ActorRoleMapper_ExternalRoles_MapToCanonicalHamoolaRoles(
        string? accountType,
        string? primaryRole,
        string expected)
    {
        Assert.Equal(expected, ActorRoleMapper.MapExternalPortalRole(accountType, primaryRole));
    }

    [Theory]
    [InlineData(new[] { "SUPER_ADMIN" }, HamoolaActorRoles.SuperAdmin)]
    [InlineData(new[] { "FINANCE_AUDITOR" }, HamoolaActorRoles.FinanceAdmin)]
    [InlineData(new[] { "VERIFICATION_OFFICER" }, HamoolaActorRoles.Admin)]
    [InlineData(new[] { "OPERATIONS_SUPERVISOR" }, HamoolaActorRoles.Admin)]
    [InlineData(new[] { "COMPLIANCE_SUPERVISOR" }, HamoolaActorRoles.Admin)]
    [InlineData(new[] { "CUSTOMER_SUPPORT_AGENT" }, HamoolaActorRoles.Admin)]
    [InlineData(new[] { "FINANCE_AUDITOR", "SUPER_ADMIN" }, HamoolaActorRoles.SuperAdmin)]
    public void ActorRoleMapper_StaffRoles_MapToCanonicalTriad(
        string[] activeRoles,
        string expected)
    {
        Assert.Equal(expected, ActorRoleMapper.MapStaffRole(activeRoles));
    }

    [Fact]
    public void HttpCurrentActorContext_ExternalUserToken_ReadsCanonicalClaims()
    {
        var userId = Guid.NewGuid();
        var accountId = Guid.NewGuid();
        var context = new DefaultHttpContext
        {
            User = new ClaimsPrincipal(new ClaimsIdentity(
            [
                new Claim(HamoolaAuthConstants.SubjectClaim, userId.ToString()),
                new Claim(HamoolaAuthConstants.AccountIdClaim, accountId.ToString()),
                new Claim(HamoolaAuthConstants.RoleClaim, HamoolaActorRoles.ShipperOwner),
                new Claim(HamoolaAuthConstants.AccountTypeClaim, "SHIPPER_BUSINESS"),
                new Claim(HamoolaAuthConstants.VerificationStatusClaim, "VERIFIED"),
                new Claim(HamoolaAuthConstants.TokenPurposeClaim, HamoolaAuthConstants.AccessTokenPurpose)
            ], "Bearer"))
        };

        var accessor = new HttpContextAccessor { HttpContext = context };
        var actor = new HttpCurrentActorContext(accessor);

        Assert.True(actor.IsAuthenticated);
        Assert.Equal(userId, actor.ActorUserId);
        Assert.Equal(accountId, actor.AccountId);
        Assert.Equal(HamoolaActorRoles.ShipperOwner, actor.ActorRole);
        Assert.Equal("SHIPPER_BUSINESS", actor.AccountType);
        Assert.Equal("VERIFIED", actor.VerificationStatus);
        Assert.Equal(HamoolaAuthConstants.AccessTokenPurpose, actor.TokenPurpose);
        Assert.True(actor.IsInRole(HamoolaActorRoles.ShipperOwner, HamoolaActorRoles.PartnerDispatcher));
        Assert.False(actor.IsInRole(HamoolaActorRoles.SuperAdmin));
    }

    [Fact]
    public void HttpCurrentActorContext_StaffToken_HasNullAccountId()
    {
        var staffId = Guid.NewGuid();
        var context = new DefaultHttpContext
        {
            User = new ClaimsPrincipal(new ClaimsIdentity(
            [
                new Claim(HamoolaAuthConstants.SubjectClaim, staffId.ToString()),
                new Claim(HamoolaAuthConstants.RoleClaim, HamoolaActorRoles.SuperAdmin),
                new Claim(HamoolaAuthConstants.TokenPurposeClaim, HamoolaAuthConstants.AdminAccessTokenPurpose)
            ], "Bearer"))
        };

        var accessor = new HttpContextAccessor { HttpContext = context };
        var actor = new HttpCurrentActorContext(accessor);

        Assert.True(actor.IsAuthenticated);
        Assert.Equal(staffId, actor.ActorUserId);
        Assert.Null(actor.AccountId);
        Assert.Equal(HamoolaActorRoles.SuperAdmin, actor.ActorRole);
        Assert.True(actor.IsInRole(HamoolaActorRoles.SuperAdmin));
    }

    [Theory]
    [InlineData(12345u, "12345")]
    [InlineData(1u, "1")]
    public void RowVersionTokenHelper_RoundTripsValidPostgreSqlXmin(uint xmin, string formatted)
    {
        Assert.Equal(formatted, RowVersionTokenHelper.Format(xmin));
        Assert.True(RowVersionTokenHelper.TryParse(formatted, out var parsed));
        Assert.Equal(xmin, parsed);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("0")]
    [InlineData("-1")]
    [InlineData("abc")]
    public void RowVersionTokenHelper_RejectsInvalidTokens(string? raw)
    {
        Assert.False(RowVersionTokenHelper.TryParse(raw, out _));
    }

    [Fact]
    public async Task EndpointResultMapper_LocalizesEnglishByDefaultAndArabicWhenRequested()
    {
        var factory = new ResourceManagerStringLocalizerFactory(
            Options.Create(new LocalizationOptions()),
            NullLoggerFactory.Instance);
        var sharedLocalizer = new StringLocalizer<SharedResource>(factory);

        var services = new ServiceCollection()
            .AddLogging()
            .AddControllers()
            .Services
            .BuildServiceProvider();

        var originalCulture = CultureInfo.CurrentCulture;
        var originalUiCulture = CultureInfo.CurrentUICulture;

        try
        {
            CultureInfo.CurrentCulture = CultureInfo.GetCultureInfo("en");
            CultureInfo.CurrentUICulture = CultureInfo.GetCultureInfo("en");
            var enHttpContext = new DefaultHttpContext { RequestServices = services, TraceIdentifier = "trace-en" };
            var okResult = Result.Success("payload").ToHttpResult("Common.Success", sharedLocalizer, sharedLocalizer, enHttpContext);
            await okResult.ExecuteAsync(enHttpContext);

            Assert.Equal(StatusCodes.Status200OK, enHttpContext.Response.StatusCode);

            CultureInfo.CurrentCulture = CultureInfo.GetCultureInfo("ar");
            CultureInfo.CurrentUICulture = CultureInfo.GetCultureInfo("ar");
            var arHttpContext = new DefaultHttpContext { RequestServices = services, TraceIdentifier = "trace-ar" };
            var errResult = Result.Failure<string>(DomainError.Conflict("Common.Concurrency.Conflict"))
                .ToHttpResult("Common.Success", sharedLocalizer, sharedLocalizer, arHttpContext);
            await errResult.ExecuteAsync(arHttpContext);

            Assert.Equal(StatusCodes.Status409Conflict, arHttpContext.Response.StatusCode);
        }
        finally
        {
            CultureInfo.CurrentCulture = originalCulture;
            CultureInfo.CurrentUICulture = originalUiCulture;
        }
    }
}
