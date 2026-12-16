namespace Hamoola.BuildingBlocks.Security;

/// <summary>
/// Canonical claim names, token purposes, and authorization policy names across Hamoola modules.
/// </summary>
public static class HamoolaAuthConstants
{
    public const string TokenPurposeClaim = "token_purpose";
    public const string AccessTokenPurpose = "access";
    public const string AdminAccessTokenPurpose = "admin_access";
    public const string SetupPasswordTokenPurpose = "setup_password";

    public const string SubjectClaim = "sub";
    public const string JwtIdClaim = "jti";

    public const string PolicyExternalUser = "Hamoola.ExternalUser";
    public const string PolicyAdminStaff = "Hamoola.AdminStaff";
    public const string AdminPermissionPolicyPrefix = "Hamoola.AdminPermission:";
}
