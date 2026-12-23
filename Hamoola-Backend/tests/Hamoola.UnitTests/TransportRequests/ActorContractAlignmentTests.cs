using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Xunit;

namespace Hamoola.UnitTests.TransportRequests;

public sealed class ActorContractAlignmentTests
{
    private sealed class StubActor(string? role, string? accountType = null) : ICurrentActorContext
    {
        public bool IsAuthenticated => !string.IsNullOrWhiteSpace(role);
        public Guid? ActorUserId => IsAuthenticated ? Guid.CreateVersion7() : null;
        public Guid? AccountId => IsAuthenticated ? Guid.CreateVersion7() : null;
        public string? ActorRole => role;
        public string? AccountType => accountType;

        public bool IsInAnyRole(params string[] allowedRoles)
            => !string.IsNullOrWhiteSpace(role) && allowedRoles.Contains(role, StringComparer.OrdinalIgnoreCase);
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

    [Fact]
    public void CurrentActorContext_UnauthenticatedNullRole_ReturnsFalseForRoleChecks()
    {
        ICurrentActorContext actor = new StubActor(null);

        Assert.False(actor.IsAuthenticated);
        Assert.Null(actor.ActorRole);
        Assert.False(actor.IsInAnyRole(HamoolaActorRoles.Admin, HamoolaActorRoles.SuperAdmin));
        Assert.False(actor.IsInRole(HamoolaActorRoles.ShipperOwner));
    }

    [Fact]
    public void DomainError_StaticFactoriesAndNone_MatchExpectedKinds()
    {
        Assert.Equal(string.Empty, DomainError.None.Code);

        var validation = DomainError.Validation("Common.ValidationFailed", "field");
        Assert.Equal(ErrorKind.Validation, validation.Kind);
        Assert.Equal("Common.ValidationFailed", validation.Code);

        var notFound = DomainError.NotFound("Common.NotFound");
        Assert.Equal(ErrorKind.NotFound, notFound.Kind);

        var tooMany = DomainError.TooManyRequests("Common.TooManyRequests");
        Assert.Equal(ErrorKind.TooManyRequests, tooMany.Kind);
    }

    [Fact]
    public void Result_SupportsBothTrackFactoriesAndEnforcesFailFastValue()
    {
        var okFromBase = Result.Success("alpha");
        var okFromGeneric = Result<string>.Success("beta");

        Assert.True(okFromBase.IsSuccess);
        Assert.Equal(DomainError.None, okFromBase.Error);
        Assert.Equal("alpha", okFromBase.Value);

        Assert.True(okFromGeneric.IsSuccess);
        Assert.Equal(DomainError.None, okFromGeneric.Error);
        Assert.Equal("beta", okFromGeneric.Value);

        var failed = Result<string>.Failure(DomainError.Conflict("Common.Conflict"));
        Assert.True(failed.IsFailure);
        Assert.Equal(ErrorKind.Conflict, failed.Error.Kind);
        Assert.Throws<InvalidOperationException>(() => _ = failed.Value);

        var failedFromBase = Result.Failure<int>(DomainError.Forbidden("Common.Auth.Forbidden"));
        Assert.True(failedFromBase.IsFailure);
        Assert.Equal(ErrorKind.Forbidden, failedFromBase.Error.Kind);
        Assert.Throws<InvalidOperationException>(() => _ = failedFromBase.Value);
    }

    [Fact]
    public void ApiResponse_StaticHelpers_PreserveCodeAndEnvelopeShape()
    {
        var ok = ApiResponse.Ok(42, message: "Saved", code: "Common.Success");
        Assert.True(ok.Success);
        Assert.Equal(42, ok.Data);
        Assert.Equal("Saved", ok.Message);
        Assert.Equal("Common.Success", ok.Code);

        var fail = ApiResponse.Fail("Common.Conflict", "Conflict");
        Assert.False(fail.Success);
        Assert.Null(fail.Data);
        Assert.Equal("Common.Conflict", fail.Code);
        Assert.Equal("Conflict", fail.Message);
    }
}
