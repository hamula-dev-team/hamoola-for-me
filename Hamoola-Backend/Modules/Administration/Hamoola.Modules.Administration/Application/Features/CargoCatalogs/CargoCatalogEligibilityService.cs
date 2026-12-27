using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Identity;

namespace Hamoola.Modules.Administration.Application.Features.CargoCatalogs;

/// <summary>
/// Authoritative eligibility resolver determining whether the authenticated caller may see and
/// select commercial-shipper cargo items based on <see cref="ICurrentActorContext"/> and
/// <see cref="IPortalAccountReader"/> (never trusting client-supplied flags).
/// </summary>
internal sealed class CargoCatalogEligibilityService(
    ICurrentActorContext actor,
    IPortalAccountReader portalAccountReader)
{
    public sealed record CargoAudienceContext(
        bool IsAuthenticated,
        bool IsStaff,
        bool IsTransportPartner,
        bool CommercialShipperEligible,
        string NormalizedAccountType);

    public async Task<CargoAudienceContext> ResolveAsync(CancellationToken ct)
    {
        if (!actor.IsAuthenticated)
        {
            return new CargoAudienceContext(
                IsAuthenticated: false,
                IsStaff: false,
                IsTransportPartner: false,
                CommercialShipperEligible: false,
                NormalizedAccountType: "ANONYMOUS");
        }

        if (actor.IsInRole(HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.Admin, HamoolaActorRoles.FinanceAdmin))
        {
            return new CargoAudienceContext(
                IsAuthenticated: true,
                IsStaff: true,
                IsTransportPartner: false,
                CommercialShipperEligible: true,
                NormalizedAccountType: "STAFF");
        }

        var role = (actor.ActorRole ?? string.Empty).Trim();
        var isPartner = string.Equals(role, HamoolaActorRoles.PartnerDispatcher, StringComparison.OrdinalIgnoreCase);

        var accountType = (actor.AccountType ?? string.Empty).Trim().ToUpperInvariant();
        var verificationStatus = (actor.VerificationStatus ?? string.Empty).Trim().ToUpperInvariant();
        var operationalAllowed = false;

        if (actor.AccountId.HasValue)
        {
            var snapshot = await portalAccountReader.GetAccountAccessSnapshotAsync(actor.AccountId.Value, ct);
            if (snapshot is not null)
            {
                accountType = snapshot.AccountType.Trim().ToUpperInvariant();
                verificationStatus = snapshot.VerificationStatus.Trim().ToUpperInvariant();
                operationalAllowed = snapshot.IsOperationalAllowed;
            }
        }

        if (string.IsNullOrWhiteSpace(accountType))
        {
            accountType = isPartner ? "TRANSPORT_PARTNER" : "SHIPPER_INDIVIDUAL";
        }

        var isBusiness = string.Equals(accountType, "SHIPPER_BUSINESS", StringComparison.OrdinalIgnoreCase);
        var commercialEligible = isBusiness
            && string.Equals(verificationStatus, "VERIFIED", StringComparison.OrdinalIgnoreCase)
            && operationalAllowed;

        return new CargoAudienceContext(
            IsAuthenticated: true,
            IsStaff: false,
            IsTransportPartner: isPartner,
            CommercialShipperEligible: commercialEligible,
            NormalizedAccountType: accountType);
    }
}
