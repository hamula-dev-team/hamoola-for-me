using Hamoola.BuildingBlocks.Identity;
using Hamoola.Modules.Marketplace.Infrastructure.Identity;
using Xunit;

namespace Hamoola.UnitTests.Marketplace;

public sealed class PrivateNetworkPrivacyTests
{
    private sealed class StubNetworkMembershipReader(Guid allowedProviderId, Guid allowedOwnerId)
        : INetworkMembershipReader
    {
        public Task<IReadOnlyList<Guid>> GetMemberNetworkOwnerIdsAsync(
            Guid providerAccountId,
            CancellationToken ct = default)
            => Task.FromResult<IReadOnlyList<Guid>>(
                providerAccountId == allowedProviderId ? [allowedOwnerId] : Array.Empty<Guid>());

        public Task<bool> IsNetworkMemberAsync(
            Guid providerAccountId,
            Guid networkOwnerAccountId,
            CancellationToken ct = default)
            => Task.FromResult(
                providerAccountId == allowedProviderId && networkOwnerAccountId == allowedOwnerId);
    }

    [Fact]
    public async Task FailClosedNetworkMembershipReader_ReturnsEmptyAndFalse()
    {
        var reader = new FailClosedNetworkMembershipReader();
        var providerId = Guid.CreateVersion7();
        var ownerId = Guid.CreateVersion7();

        var ownerIds = await reader.GetMemberNetworkOwnerIdsAsync(providerId);
        var isMember = await reader.IsNetworkMemberAsync(providerId, ownerId);

        Assert.Empty(ownerIds);
        Assert.False(isMember);
    }

    [Fact]
    public async Task PermissiveProviderEligibilityGate_WithFailClosedReader_DeniesPrivateNetworkMembership()
    {
        var gate = new PermissiveProviderEligibilityGate(new FailClosedNetworkMembershipReader());
        var result = await gate.EnsureCanSubmitBidAsync(
            actorUserId: Guid.CreateVersion7(),
            bidderAccountId: Guid.CreateVersion7(),
            bidderType: "TransportPartner",
            proposedVehicleId: null,
            distributionScope: "PrivateNetworkOnly",
            currentDistributionPhase: "PrivateNetwork",
            networkOwnerAccountId: Guid.CreateVersion7());

        Assert.True(result.IsSuccess);
        Assert.False(result.Value!.IsNetworkMemberAtSubmission);
    }

    [Fact]
    public async Task PermissiveProviderEligibilityGate_WithLiveReader_AllowsOnlyMatchingMemberAndOwner()
    {
        var allowedProvider = Guid.CreateVersion7();
        var otherProvider = Guid.CreateVersion7();
        var allowedOwner = Guid.CreateVersion7();
        var otherOwner = Guid.CreateVersion7();
        var gate = new PermissiveProviderEligibilityGate(new StubNetworkMembershipReader(allowedProvider, allowedOwner));

        var memberRes = await gate.EnsureCanSubmitBidAsync(
            allowedProvider, allowedProvider, "TransportPartner", null,
            "PrivateNetworkOnly", "PrivateNetwork", allowedOwner);
        Assert.True(memberRes.IsSuccess);
        Assert.True(memberRes.Value!.IsNetworkMemberAtSubmission);

        var wrongProviderRes = await gate.EnsureCanSubmitBidAsync(
            otherProvider, otherProvider, "TransportPartner", null,
            "PrivateNetworkOnly", "PrivateNetwork", allowedOwner);
        Assert.True(wrongProviderRes.IsSuccess);
        Assert.False(wrongProviderRes.Value!.IsNetworkMemberAtSubmission);

        var wrongOwnerRes = await gate.EnsureCanSubmitBidAsync(
            allowedProvider, allowedProvider, "TransportPartner", null,
            "PrivateNetworkOnly", "PrivateNetwork", otherOwner);
        Assert.True(wrongOwnerRes.IsSuccess);
        Assert.False(wrongOwnerRes.Value!.IsNetworkMemberAtSubmission);

        var nullOwnerRes = await gate.EnsureCanSubmitBidAsync(
            allowedProvider, allowedProvider, "TransportPartner", null,
            "OpenMarketplaceOnly", "OpenMarketplace", null);
        Assert.True(nullOwnerRes.IsSuccess);
        Assert.False(nullOwnerRes.Value!.IsNetworkMemberAtSubmission);
    }
}
