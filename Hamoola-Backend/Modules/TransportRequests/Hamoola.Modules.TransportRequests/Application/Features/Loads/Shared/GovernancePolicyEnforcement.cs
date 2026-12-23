using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;

/// <summary>Evaluates Administration governance policies and SystemSettings rules for Load drafts and publishing.</summary>
internal static class GovernancePolicyEnforcement
{
    public const string IndividualShipper = "IndividualShipper";
    public const string CommercialShipper = "CommercialShipper";
    public const string TransportPartner = "TransportPartner";
    public const string IndependentDriver = "IndependentDriver";

    public static string ResolveActorRoleCode(ICurrentActorContext actor, string loadSource)
    {
        if (string.Equals(loadSource.Trim(), "Outbound", StringComparison.OrdinalIgnoreCase)
            || actor.IsInAnyRole(HamoolaActorRoles.PartnerDispatcher))
        {
            return TransportPartner;
        }

        if (actor.IsInAnyRole(HamoolaActorRoles.IndependentDriver))
        {
            return IndependentDriver;
        }

        var acctType = actor.AccountType?.Trim();
        if (string.Equals(acctType, "SHIPPER_INDIVIDUAL", StringComparison.OrdinalIgnoreCase)
            || string.Equals(acctType, "Individual", StringComparison.OrdinalIgnoreCase)
            || string.Equals(acctType, IndividualShipper, StringComparison.OrdinalIgnoreCase))
        {
            return IndividualShipper;
        }

        if (string.Equals(acctType, "SHIPPER_BUSINESS", StringComparison.OrdinalIgnoreCase)
            || string.Equals(acctType, "Business", StringComparison.OrdinalIgnoreCase)
            || string.Equals(acctType, "Commercial", StringComparison.OrdinalIgnoreCase)
            || string.Equals(acctType, CommercialShipper, StringComparison.OrdinalIgnoreCase))
        {
            return CommercialShipper;
        }

        return CommercialShipper;
    }

    public static bool IsAllowedForRole(GovernanceMatrixPolicyDto policy, string roleCode)
    {
        if (!policy.IsActive) return false;

        return roleCode switch
        {
            IndividualShipper => policy.AllowedForIndividualShipper,
            CommercialShipper => policy.AllowedForCommercialShipper,
            TransportPartner => policy.AllowedForOutboundPartner,
            _ => false,
        };
    }

    public static DomainError? ValidateStopsGovernance(
        GovernanceSystemSettingsDto settings,
        string roleCode,
        int stopCount)
    {
        if (stopCount <= 0) return null;

        if (stopCount > settings.MaxStopsPerLoad)
        {
            return new DomainError("TransportRequests.Loads.MaxStopsExceeded", ErrorKind.Unprocessable);
        }

        if (roleCode == IndividualShipper && !settings.AllowMultistopForIndividual && stopCount > 2)
        {
            return new DomainError("TransportRequests.Loads.MultistopNotAllowedForIndividual", ErrorKind.Unprocessable);
        }

        return null;
    }
}
