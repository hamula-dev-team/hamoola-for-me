using Hamoola.Identity.Application;
using Microsoft.Extensions.Configuration;

namespace Hamoola.Identity.Infrastructure;

public sealed class ConfiguredIdentityRoleAssignments : IIdentityRoleAssignments
{
    public const string SectionName = "IdentityAuthorization:RoleAssignments";

    private readonly IReadOnlyDictionary<Guid, IReadOnlyList<string>> assignments;

    public ConfiguredIdentityRoleAssignments(IConfiguration configuration)
    {
        var configuredAssignments = new Dictionary<Guid, IReadOnlyList<string>>();
        foreach (var userAssignment in configuration.GetSection(SectionName).GetChildren())
        {
            if (!Guid.TryParse(userAssignment.Key, out var userId))
            {
                throw new InvalidOperationException(
                    $"Each {SectionName} key must be an ApplicationUser UserId in GUID format.");
            }

            var roles = userAssignment.GetChildren()
                .Select(roleSetting => roleSetting.Value)
                .ToArray();
            if (roles.Length == 0 || roles.Any(string.IsNullOrWhiteSpace))
            {
                throw new InvalidOperationException(
                    $"The role assignment for UserId '{userId:D}' must contain at least one role.");
            }

            var uniqueRoles = new HashSet<string>(StringComparer.Ordinal);
            foreach (var role in roles)
            {
                if (!IdentityRoleNames.ApprovedRoles.Contains(role!))
                {
                    throw new InvalidOperationException(
                        $"'{role}' is not an approved Identity role and cannot be assigned through {SectionName}.");
                }

                if (!uniqueRoles.Add(role!))
                {
                    throw new InvalidOperationException(
                        $"Role '{role}' is listed more than once for UserId '{userId:D}'.");
                }
            }

            if (!configuredAssignments.TryAdd(userId, Array.AsReadOnly(roles.Select(role => role!).ToArray())))
            {
                throw new InvalidOperationException(
                    $"UserId '{userId:D}' has more than one role assignment entry in {SectionName}.");
            }
        }

        assignments = configuredAssignments;
    }

    public IReadOnlyList<string> GetRoles(Guid userId) =>
        assignments.TryGetValue(userId, out var roles) ? roles : Array.Empty<string>();
}
