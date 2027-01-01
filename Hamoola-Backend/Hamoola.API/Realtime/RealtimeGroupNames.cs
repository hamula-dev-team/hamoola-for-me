namespace Hamoola.API.Realtime;

internal static class RealtimeGroupNames
{
    public static string AdminStaff(Guid staffId) => $"staff:{staffId:D}";
    public static string AdminFamily(Guid tokenFamilyId) => $"admin-family:{tokenFamilyId:D}";
    public static string AdminPermission(string permissionCode) => $"admin-perm:{permissionCode}";

    public static string PortalUser(Guid userId) => $"user:{userId:D}";
    public static string PortalAccount(Guid accountId) => $"account:{accountId:D}";
    public static string PortalDevice(Guid trustedDeviceId) => $"device:{trustedDeviceId:D}";
    public static string PortalFamily(Guid tokenFamilyId) => $"family:{tokenFamilyId:D}";
}
