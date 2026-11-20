namespace Hamoola.Administration.Infrastructure;

public static class AdministrationRoleNames
{
    public const string SuperAdmin = "SuperAdmin";
    public const string Admin = "Admin";
    public const string Support = "Support";
    public const string FinanceAdmin = "FinanceAdmin";
    public const string VerificationReviewer = "VerificationReviewer";
}

public static class AdministrationPolicies
{
    public const string SuperAdminOnly = "SuperAdminOnly";
    public const string AdminOnly = "AdminOnly";
    public const string OperationsReviewer = "OperationsReviewer";
}
