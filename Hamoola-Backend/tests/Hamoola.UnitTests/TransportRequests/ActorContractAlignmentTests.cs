using Hamoola.BuildingBlocks.Identity;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Xunit;

namespace Hamoola.UnitTests.TransportRequests;

public sealed class ActorContractAlignmentTests
{
    private sealed class StubActor(string role, string? accountType = null) : ICurrentActorContext
    {
        public bool IsAuthenticated => true;
        public Guid? ActorUserId => Guid.CreateVersion7();
        public Guid? AccountId => Guid.CreateVersion7();
        public string ActorRole => role;
        public string? AccountType => accountType;
        public bool IsInAnyRole(params string[] allowedRoles)
            => allowedRoles.Contains(role, StringComparer.OrdinalIgnoreCase);
    }

    [Theory]
    [InlineData("SHIPPER_INDIVIDUAL", "ShipperLoad", GovernancePolicyEnforcement.IndividualShipper)]
    [InlineData("shipper_individual", "ShipperLoad", GovernancePolicyEnforcement.IndividualShipper)]
    [InlineData("Individual", "ShipperLoad", GovernancePolicyEnforcement.IndividualShipper)]
    [InlineData("SHIPPER_BUSINESS", "ShipperLoad", GovernancePolicyEnforcement.CommercialShipper)]
    [InlineData("Business", "ShipperLoad", GovernancePolicyEnforcement.CommercialShipper)]
    [InlineData("Commercial", "ShipperLoad", GovernancePolicyEnforcement.CommercialShipper)]
    public void ResolveActorRoleCode_MapsCanonicalAndLegacyShipperAccountTypes(
        string accountType,
        string loadSource,
        string expectedRoleCode)
    {
        var actor = new StubActor(HamoolaActorRoles.ShipperOwner, accountType);
        Assert.Equal(expectedRoleCode, GovernancePolicyEnforcement.ResolveActorRoleCode(actor, loadSource));
    }

    [Theory]
    [InlineData(HamoolaActorRoles.PartnerDispatcher, "ShipperLoad", GovernancePolicyEnforcement.TransportPartner)]
    [InlineData(HamoolaActorRoles.ShipperOwner, "Outbound", GovernancePolicyEnforcement.TransportPartner)]
    [InlineData(HamoolaActorRoles.IndependentDriver, "ShipperLoad", GovernancePolicyEnforcement.IndependentDriver)]
    public void ResolveActorRoleCode_PrioritizesProviderRoleAndOutboundSource(
        string role,
        string loadSource,
        string expectedRoleCode)
    {
        var actor = new StubActor(role, "SHIPPER_INDIVIDUAL");
        Assert.Equal(expectedRoleCode, GovernancePolicyEnforcement.ResolveActorRoleCode(actor, loadSource));
    }

    [Fact]
    public void CurrentActorContext_DefaultMembers_BridgeShehabContract()
    {
        ICurrentActorContext actor = new StubActor(HamoolaActorRoles.ShipperOwner, "SHIPPER_INDIVIDUAL");

        Assert.True(actor.IsInRole(HamoolaActorRoles.ShipperOwner));
        Assert.False(actor.IsInRole(HamoolaActorRoles.Admin));
        Assert.Null(actor.VerificationStatus);
        Assert.Null(actor.TokenPurpose);
    }
}
