using Hamoola.BuildingBlocks.Identity;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Profiles.Application.Contracts;

namespace Hamoola.API.Integration;

/// <summary>
/// Live <see cref="IAccountDisplayReader"/> composed in the API host over public <see cref="IIdentityReader"/>
/// and <see cref="IProfilesReader"/> contracts without coupling modules to each other's persistence internals.
/// </summary>
internal sealed class PortalAccountDisplayReader(
    IIdentityReader identityReader,
    IProfilesReader profilesReader,
    TimeProvider timeProvider) : IAccountDisplayReader
{
    public async Task<IReadOnlyDictionary<Guid, AccountDisplaySummary>> GetAccountSummariesAsync(
        IReadOnlyCollection<Guid> accountIds,
        CancellationToken ct = default)
    {
        var distinctIds = accountIds.Where(id => id != Guid.Empty).Distinct().ToArray();
        var result = new Dictionary<Guid, AccountDisplaySummary>(distinctIds.Length);
        if (distinctIds.Length == 0)
        {
            return result;
        }

        var portalAccounts = new Dictionary<Guid, IdentityPortalAccountSummary>(distinctIds.Length);
        foreach (var accountId in distinctIds)
        {
            var portalAccount = await identityReader.GetPortalAccountSummaryAsync(accountId, ct);
            if (portalAccount is not null)
            {
                portalAccounts[accountId] = portalAccount;
            }
        }

        var userIds = portalAccounts.Values.Select(a => a.UserId).Distinct().ToArray();
        var usersById = userIds.Length > 0
            ? await identityReader.GetUserSummariesByIdsAsync(userIds, ct)
            : new Dictionary<Guid, IdentityUserSummary>();

        var todayUtc = DateOnly.FromDateTime(timeProvider.GetUtcNow().UtcDateTime);

        foreach (var accountId in distinctIds)
        {
            if (!portalAccounts.TryGetValue(accountId, out var portalAccount))
            {
                var shortCode = accountId.ToString("N")[^6..].ToUpperInvariant();
                result[accountId] = new AccountDisplaySummary(
                    AccountId: accountId,
                    DisplayName: $"حساب #{shortCode}",
                    RoleLabel: null,
                    IsCrValid: null);
                continue;
            }

            ShipperProfileSummaryDto? shipperProfile = null;
            if (PortalAccountTypes.IsShipper(portalAccount.AccountType))
            {
                shipperProfile = await profilesReader.GetShipperProfileByPortalAccountAsync(accountId, ct);
            }

            usersById.TryGetValue(portalAccount.UserId, out var user);

            var displayName = ResolveDisplayName(accountId, portalAccount, shipperProfile, user);
            bool? isCrValid = shipperProfile?.CrExpiryDate is { } crExpiry
                ? crExpiry >= todayUtc
                : null;

            result[accountId] = new AccountDisplaySummary(
                AccountId: accountId,
                DisplayName: displayName,
                RoleLabel: portalAccount.AccountType,
                IsCrValid: isCrValid);
        }

        return result;
    }

    private static string ResolveDisplayName(
        Guid accountId,
        IdentityPortalAccountSummary portalAccount,
        ShipperProfileSummaryDto? shipperProfile,
        IdentityUserSummary? user)
    {
        if (!string.IsNullOrWhiteSpace(shipperProfile?.EnterpriseName))
        {
            return shipperProfile.EnterpriseName.Trim();
        }

        if (shipperProfile is not null)
        {
            var profileName = JoinNameParts(
                shipperProfile.FirstName,
                shipperProfile.SecondName,
                shipperProfile.ThirdName,
                shipperProfile.LastName);
            if (!string.IsNullOrWhiteSpace(profileName))
            {
                return profileName;
            }
        }

        if (user is not null)
        {
            var userName = JoinNameParts(user.FirstName, user.SecondName, user.ThirdName, user.LastName);
            if (!string.IsNullOrWhiteSpace(userName))
            {
                return userName;
            }

            if (!string.IsNullOrWhiteSpace(user.CustomerCode))
            {
                return user.CustomerCode;
            }
        }

        var fallbackCode = accountId.ToString("N")[^6..].ToUpperInvariant();
        return $"{portalAccount.PortalCode} #{fallbackCode}";
    }

    private static string JoinNameParts(params string?[] parts) =>
        string.Join(' ', parts.Where(p => !string.IsNullOrWhiteSpace(p)).Select(p => p!.Trim()));
}
