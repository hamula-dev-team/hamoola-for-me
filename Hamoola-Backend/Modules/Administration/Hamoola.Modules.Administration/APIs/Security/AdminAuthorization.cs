using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Administration.Application.Abstractions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace Hamoola.Modules.Administration.APIs.Security;

internal sealed class AdminStaffRequirement(string? requiredPermission) : IAuthorizationRequirement
{
    public string? RequiredPermission { get; } = requiredPermission;
}

internal sealed class AdminAuthorizationHandler(IServiceScopeFactory scopeFactory)
    : AuthorizationHandler<AdminStaffRequirement>
{
    protected override async Task HandleRequirementAsync(
        AuthorizationHandlerContext context,
        AdminStaffRequirement requirement)
    {
        var purpose = context.User.FindFirst(HamoolaAuthConstants.TokenPurposeClaim)?.Value;
        if (!string.Equals(purpose, HamoolaAuthConstants.AdminAccessTokenPurpose, StringComparison.Ordinal))
        {
            return;
        }

        var sub = context.User.FindFirst(HamoolaAuthConstants.SubjectClaim)?.Value;
        if (!Guid.TryParse(sub, out var staffId) || staffId == Guid.Empty)
        {
            return;
        }

        await using var scope = scopeFactory.CreateAsyncScope();
        var repository = scope.ServiceProvider.GetRequiredService<IAdminAuthRepository>();
        var staffContext = await repository.GetStaffAuthContextReadOnlyAsync(staffId, CancellationToken.None);

        if (staffContext is null ||
            !staffContext.Staff.CanSignIn() ||
            staffContext.ActiveRoles.Count == 0 ||
            staffContext.EffectivePermissions.Count == 0)
        {
            return;
        }

        if (string.IsNullOrWhiteSpace(requirement.RequiredPermission) ||
            staffContext.EffectivePermissions.Any(p =>
                string.Equals(p, requirement.RequiredPermission, StringComparison.OrdinalIgnoreCase)))
        {
            context.Succeed(requirement);
        }
    }
}

internal sealed class AdminAuthorizationPolicyProvider(IOptions<AuthorizationOptions> options)
    : DefaultAuthorizationPolicyProvider(options)
{
    public override Task<AuthorizationPolicy?> GetPolicyAsync(string policyName)
    {
        if (string.Equals(policyName, HamoolaAuthConstants.PolicyAdminStaff, StringComparison.Ordinal))
        {
            return Task.FromResult<AuthorizationPolicy?>(
                new AuthorizationPolicyBuilder()
                    .RequireAuthenticatedUser()
                    .AddRequirements(new AdminStaffRequirement(null))
                    .Build());
        }

        if (policyName.StartsWith(HamoolaAuthConstants.AdminPermissionPolicyPrefix, StringComparison.Ordinal))
        {
            var permCode = policyName[HamoolaAuthConstants.AdminPermissionPolicyPrefix.Length..];
            return Task.FromResult<AuthorizationPolicy?>(
                new AuthorizationPolicyBuilder()
                    .RequireAuthenticatedUser()
                    .AddRequirements(new AdminStaffRequirement(permCode))
                    .Build());
        }

        return base.GetPolicyAsync(policyName);
    }
}
