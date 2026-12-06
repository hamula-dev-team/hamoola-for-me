using System.Security.Cryptography;
using Hamoola.Identity.Application;
using Hamoola.Identity.Infrastructure;
using Xunit;

namespace Hamoola.Identity.Tests.Unit.Features.PhoneVerification;

public sealed class VerificationProofPersistenceTests
{
    private static IdentityOtpSecurityKeys CreateKeys() => new(
        RandomNumberGenerator.GetBytes(32),
        RandomNumberGenerator.GetBytes(32),
        "proof-v1");

    [Fact]
    public async Task InMemoryProofStore_ConcurrentConsume_AllowsExactlyOneWinner_AndSetsIsConsumed()
    {
        var store = new InMemoryVerificationProofStore();
        var service = new VerificationProofService(store, TimeProvider.System, CreateKeys());
        var bindingId = Guid.NewGuid();
        const string phone = "+967777123456";

        var proof = await service.GenerateProofAsync(bindingId, phone, CancellationToken.None);

        var attempts = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ =>
            service.ConsumeProofAsync(proof, bindingId, phone, CancellationToken.None)));

        Assert.Single(attempts, result => result);
        Assert.Equal(7, attempts.Count(result => !result));
        Assert.False(await service.ValidateProofAsync(proof, bindingId, phone, CancellationToken.None));
        Assert.Null(await service.GetCurrentProofAsync(bindingId, CancellationToken.None));

        var record = store.FindByRegistrationBinding(bindingId);
        Assert.NotNull(record);
        Assert.True(record.IsConsumed);
        Assert.NotNull(record.ConsumedAtUtc);
    }
}
