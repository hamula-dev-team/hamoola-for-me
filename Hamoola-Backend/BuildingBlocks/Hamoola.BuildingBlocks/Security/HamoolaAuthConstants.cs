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

    /// <summary>Monotonic security version claim (<c>identity.users.token_version</c> or <c>staff.employees.token_version</c>).</summary>
    public const string TokenVersionClaim = "token_version";

    /// <summary>Refresh token family identifier claim (<c>token_family_id</c>) linking an access token to a session.</summary>
    public const string TokenFamilyIdClaim = "token_family_id";

    /// <summary>Trusted device identifier claim (<c>trusted_device_id</c>) for device-bound sessions.</summary>
    public const string TrustedDeviceIdClaim = "trusted_device_id";

    /// <summary><see cref="Microsoft.AspNetCore.Http.HttpContext.Items"/> key carrying the machine-readable auth failure code.</summary>
    public const string AuthErrorCodeItemKey = "HamoolaAuthErrorCode";

    /// <summary>Machine-readable 401 code indicating natural JWT expiration (client should silently refresh).</summary>
    public const string ErrorCodeTokenExpired = "TOKEN_EXPIRED";

    /// <summary>Machine-readable 401 code indicating explicit session or token_version revocation (client opens re-auth).</summary>
    public const string ErrorCodeSessionRevoked = "SESSION_REVOKED";

    /// <summary>Machine-readable 403 code indicating a revoked or expired trusted device (client opens re-auth -> Device OTP).</summary>
    public const string ErrorCodeDeviceUntrusted = "DEVICE_UNTRUSTED";

    /// <summary>Machine-readable 403 code indicating an account lock, ban, or deletion.</summary>
    public const string ErrorCodeAccountLocked = "ACCOUNT_LOCKED";

    /// <summary>Machine-readable 403 code indicating a suspended portal account.</summary>
    public const string ErrorCodePortalSuspended = "PORTAL_SUSPENDED";

    /// <summary>Machine-readable 403 code indicating missing permission for an otherwise valid session.</summary>
    public const string ErrorCodePermissionDenied = "PERMISSION_DENIED";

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
