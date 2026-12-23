namespace Hamoola.BuildingBlocks.Security;

/// <summary>
/// Canonical JWT claim names, token purposes, and authorization policy names across Hamoola modules.
/// </summary>
public static class HamoolaAuthConstants
{
    /// <summary>Scoped token purpose claim (<c>access</c>, <c>admin_access</c>, <c>setup_password</c>).</summary>
    public const string TokenPurposeClaim = "token_purpose";

    /// <summary>Operational access token purpose for external portal users.</summary>
    public const string AccessTokenPurpose = "access";

    /// <summary>Operational access token purpose for internal Staff members.</summary>
    public const string AdminAccessTokenPurpose = "admin_access";

    /// <summary>Short-lived post-OTP token purpose for initial/reset password setup.</summary>
    public const string SetupPasswordTokenPurpose = "setup_password";

    /// <summary>Standard JWT subject claim holding <c>users.id</c> or <c>staff_members.id</c>.</summary>
    public const string SubjectClaim = "sub";

    /// <summary>Canonical external portal account ID claim (<c>user_portal_accounts.id</c>).</summary>
    public const string AccountIdClaim = "account_id";

    /// <summary>Legacy portal account claim kept only as read fallback during transition.</summary>
    public const string LegacyPortalAccountIdClaim = "portal_account_id";

    /// <summary>Canonical actor role claim populated with <see cref="Identity.HamoolaActorRoles"/> values.</summary>
    public const string RoleClaim = "role";

    /// <summary>Granular account type claim (<c>SHIPPER_INDIVIDUAL</c>, <c>SHIPPER_BUSINESS</c>, etc.).</summary>
    public const string AccountTypeClaim = "account_type";

    /// <summary>Portal account verification lifecycle status claim (<c>UNVERIFIED</c>, <c>UNDER_REVIEW</c>, <c>VERIFIED</c>, <c>REJECTED</c>).</summary>
    public const string VerificationStatusClaim = "verification_status";

    /// <summary>Originating portal code claim (<c>SHIPPER_WEB</c>, <c>DRIVER_APP</c>, etc.).</summary>
    public const string PortalClaim = "portal";

    /// <summary>Unified human-readable customer code claim (<c>HML-CUS-00001</c>).</summary>
    public const string CustomerCodeClaim = "customer_code";

    /// <summary>Internal employee code claim for Staff tokens.</summary>
    public const string EmployeeCodeClaim = "employee_code";

    /// <summary>Internal department code claim for Staff tokens.</summary>
    public const string DepartmentCodeClaim = "department_code";

    /// <summary>Granular internal staff role code claim (e.g., <c>VERIFICATION_OFFICER</c>).</summary>
    public const string StaffRoleClaim = "staff_role";

    /// <summary>Standard JWT unique token ID claim.</summary>
    public const string JwtIdClaim = "jti";

    /// <summary>Authorization policy requiring an authenticated external user.</summary>
    public const string PolicyExternalUser = "Hamoola.ExternalUser";

    /// <summary>Authorization policy requiring an active authenticated internal Staff member.</summary>
    public const string PolicyAdminStaff = "Hamoola.AdminStaff";

    /// <summary>Authorization policy requiring an active <c>SUPER_ADMIN</c> role.</summary>
    public const string PolicyAdminSuperAdmin = "Hamoola.AdminSuperAdmin";

    /// <summary>Dynamic authorization policy prefix enforcing a specific staff permission code.</summary>
    public const string AdminPermissionPolicyPrefix = "Hamoola.AdminPermission:";

    /// <summary>Dynamic authorization policy prefix enforcing at least one comma-separated staff permission code.</summary>
    public const string AdminAnyPermissionPolicyPrefix = "Hamoola.AdminAnyPermission:";
}
