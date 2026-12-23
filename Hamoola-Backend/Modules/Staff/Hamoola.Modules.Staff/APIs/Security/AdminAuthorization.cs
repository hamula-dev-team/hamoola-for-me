using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Staff.Application.Abstractions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace Hamoola.Modules.Staff.APIs.Security;

internal sealed class AdminStaffRequirement(
    IReadOnlyList<string> anyRequiredPermissions,
    bool requireSuperAdmin = false) : IAuthorizationRequirement
{
    public AdminStaffRequirement(string? requiredPermission, bool requireSuperAdmin = false)
        : this(
            string.IsNullOrWhiteSpace(requiredPermission) ? [] : [requiredPermission],
            requireSuperAdmin)
    {
    }

    public IReadOnlyList<string> AnyRequiredPermissions { get; } = anyRequiredPermissions;
    public bool RequireSuperAdmin { get; } = requireSuperAdmin;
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
            staffContext.ActiveRoles.Count == 0)
        {
            return;
        }

        if (staffContext.ActiveRoles.Any(r => string.Equals(r, "SUPER_ADMIN", StringComparison.Ordinal)))
        {
            context.Succeed(requirement);
            return;
        }

        if (staffContext.EffectivePermissions.Count == 0)
        {
            return;
        }

        if (requirement.RequireSuperAdmin)
        {
            return;
        }

        if (requirement.AnyRequiredPermissions.Count == 0 ||
            requirement.AnyRequiredPermissions.Any(required =>
                staffContext.EffectivePermissions.Any(p =>
                    string.Equals(p, required, StringComparison.OrdinalIgnoreCase))))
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
                    .AddRequirements(new AdminStaffRequirement((string?)null))
                    .Build());
        }

        if (string.Equals(policyName, HamoolaAuthConstants.PolicyAdminSuperAdmin, StringComparison.Ordinal))
        {
            return Task.FromResult<AuthorizationPolicy?>(
                new AuthorizationPolicyBuilder()
                    .RequireAuthenticatedUser()
                    .AddRequirements(new AdminStaffRequirement((string?)null, requireSuperAdmin: true))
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

        if (policyName.StartsWith(HamoolaAuthConstants.AdminAnyPermissionPolicyPrefix, StringComparison.Ordinal))
        {
            var permCodes = policyName[HamoolaAuthConstants.AdminAnyPermissionPolicyPrefix.Length..]
                .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
            return Task.FromResult<AuthorizationPolicy?>(
                new AuthorizationPolicyBuilder()
                    .RequireAuthenticatedUser()
                    .AddRequirements(new AdminStaffRequirement(permCodes))
                    .Build());
        }

        return base.GetPolicyAsync(policyName);
    }
}
