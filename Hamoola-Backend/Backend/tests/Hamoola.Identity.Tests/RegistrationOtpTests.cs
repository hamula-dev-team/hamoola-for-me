using Hamoola.BuildingBlocks.Contracts.Identity;
using Hamoola.Identity.Application;
using Hamoola.Identity.Infrastructure;
using System.Text;
using Xunit;

namespace Hamoola.Identity.Tests;

public sealed class RegistrationOtpTests
{
    [Theory]
    [InlineData("777123456", "+967777123456")]
    [InlineData("+967 777 123 456", "+967777123456")]
    [InlineData("00967 777 123 456", "+967777123456")]
    public void NormalizePhoneNumber_FormatsValidYemeniNumbers(string input, string expected)
    {
        var validator = new IdentityPhoneNumberValidator(new AlwaysAvailableIdentityPhoneStore());

        var result = validator.ValidatePhoneNumber(input);

        Assert.True(result.IsValid);
        Assert.Equal(expected, result.PhoneNumberE164);
    }

    [Theory]
    [InlineData("+966501234567")]
    [InlineData("77712345")]
    [InlineData("not-a-phone")]
    public void ValidatePhoneNumber_RejectsInvalidOrUnsupportedNumbers(string input)
    {
        var validator = new IdentityPhoneNumberValidator(new AlwaysAvailableIdentityPhoneStore());

        var result = validator.ValidatePhoneNumber(input);

        Assert.False(result.IsValid);
        Assert.Null(result.PhoneNumberE164);
    }

    [Fact]
    public async Task IsPhoneNumberAvailable_RejectsPreviouslyRegisteredNumber()
    {
        var store = new InMemoryIdentityUserStore();
        Assert.True(store.TryReservePhoneNumber("+967777123456"));
        var validator = new IdentityPhoneNumberValidator(store);

        Assert.False(await validator.IsPhoneNumberAvailableAsync("777123456", CancellationToken.None));
    }

    [Fact]
    public async Task StartOtpChallenge_DoesNotSendToARegisteredPhone()
    {
        var store = new FixedIdentityPhoneStore(isAvailable: false);
        var delivery = new RecordingOtpDeliveryProvider();
        var service = CreateService(store, delivery, new InMemoryOtpStore(), out _, out _, out _);

        var result = await service.StartOtpChallengeAsync(
            Guid.NewGuid(), "777123456", "192.0.2.10", CancellationToken.None);

        Assert.Equal(IdentityOtpFailure.PhoneNumberAlreadyRegistered, result.Failure);
        Assert.Empty(delivery.Messages);
    }

    [Fact]
    public async Task StartAndVerify_ProofIsReturnedInternallyAndCanBeConsumedOnlyOnce()
    {
        var fixture = new OtpFixture();
        var bindingId = Guid.NewGuid();

        var started = await fixture.Service.StartOtpChallengeAsync(
            bindingId, "777123456", "192.0.2.10", CancellationToken.None);

        Assert.True(started.Succeeded);
        Assert.Equal("+967777123456", started.PhoneNumberE164);
        Assert.DoesNotContain(fixture.Delivery.Messages[0].Code, System.Text.Json.JsonSerializer.Serialize(started));

        var verified = await fixture.Service.VerifyOtpAsync(
            bindingId, fixture.Delivery.Messages[0].Code, "192.0.2.10", CancellationToken.None);

        Assert.True(verified.Succeeded);
        var proof = Assert.IsType<string>(verified.VerificationProof);
        Assert.True(await fixture.ProofService.ValidateProofAsync(
            proof, bindingId, "+967777123456", CancellationToken.None));
        Assert.True(await fixture.ProofService.ConsumeProofAsync(
            proof, bindingId, "+967777123456", CancellationToken.None));
        Assert.False(await fixture.ProofService.ConsumeProofAsync(
            proof, bindingId, "+967777123456", CancellationToken.None));
    }

    [Fact]
    public async Task StartOtpChallenge_RepeatedBindingDoesNotSendAnotherCode()
    {
        var fixture = new OtpFixture();
        var bindingId = Guid.NewGuid();
        var first = await fixture.Service.StartOtpChallengeAsync(
            bindingId, "777123456", "192.0.2.10", CancellationToken.None);
        var repeated = await fixture.Service.StartOtpChallengeAsync(
            bindingId, "+967777123456", "192.0.2.10", CancellationToken.None);

        Assert.True(first.Succeeded);
        Assert.True(repeated.Succeeded);
        Assert.Equal(first.ChallengeId, repeated.ChallengeId);
        Assert.Single(fixture.Delivery.Messages);
    }

    [Fact]
    public async Task VerifyOtp_RequiresTheSameRegistrationBindingAndPhone()
    {
        var fixture = new OtpFixture();
        var bindingId = Guid.NewGuid();
        await fixture.StartAsync(bindingId);

        var wrongBinding = await fixture.Service.VerifyOtpAsync(
            Guid.NewGuid(), fixture.Delivery.Messages[0].Code, "192.0.2.10", CancellationToken.None);

        Assert.Equal(IdentityOtpFailure.ChallengeNotFound, wrongBinding.Failure);
    }

    [Fact]
    public async Task OtpAndProofStores_KeepOnlyProtectedMaterial()
    {
        var fixture = new OtpFixture();
        var bindingId = Guid.NewGuid();
        await fixture.StartAsync(bindingId);
        var challenge = Assert.IsType<OtpChallengeRecord>(fixture.OtpStore.FindByRegistrationBindingId(bindingId));
        Assert.Equal(32, challenge.OtpDigest.Length);
        Assert.DoesNotContain(fixture.Delivery.Messages[0].Code, Convert.ToHexString(challenge.OtpDigest));

        var verified = await fixture.Service.VerifyOtpAsync(
            bindingId, fixture.Delivery.Messages[0].Code, "192.0.2.10", CancellationToken.None);
        var proof = Assert.IsType<string>(verified.VerificationProof);
        var proofRecord = Assert.IsType<VerificationProofRecord>(fixture.ProofStore.FindByRegistrationBinding(bindingId));
        Assert.Equal(32, proofRecord.ProofDigest.Length);
        Assert.DoesNotContain(proof, Encoding.UTF8.GetString(proofRecord.EncryptedProof));
        Assert.DoesNotContain(proof, Convert.ToHexString(proofRecord.ProofDigest));
    }

    [Fact]
    public async Task ConsumeProof_ConcurrentRequestsAllowOneConsumer()
    {
        var fixture = new OtpFixture();
        var bindingId = Guid.NewGuid();
        await fixture.StartAsync(bindingId);
        var verified = await fixture.Service.VerifyOtpAsync(
            bindingId, fixture.Delivery.Messages[0].Code, "192.0.2.10", CancellationToken.None);
        var proof = Assert.IsType<string>(verified.VerificationProof);

        var results = await Task.WhenAll(Enumerable.Range(0, 16).Select(_ =>
            fixture.ProofService.ConsumeProofAsync(
                proof, bindingId, "+967777123456", CancellationToken.None)));

        Assert.Single(results, result => result);
    }

    [Fact]
    public async Task VerifyOtp_ExpiresAfterFiveMinutesWithoutCountingAnAttempt()
    {
        var fixture = new OtpFixture();
        var bindingId = Guid.NewGuid();
        await fixture.StartAsync(bindingId);
        fixture.Clock.Advance(TimeSpan.FromMinutes(5));

        var result = await fixture.Service.VerifyOtpAsync(
            bindingId, fixture.Delivery.Messages[0].Code, "192.0.2.10", CancellationToken.None);

        Assert.Equal(IdentityOtpFailure.ChallengeExpired, result.Failure);
        var status = Assert.IsType<IdentityOtpChallengeStatus>(
            await fixture.Service.GetOtpChallengeStatusAsync(bindingId, CancellationToken.None));
        Assert.Equal(0, status.FailedAttempts);
    }

    [Fact]
    public async Task CleanupExpiredChallenges_RetainsRecordsForTwentyFourHoursAfterOtpExpiry()
    {
        var fixture = new OtpFixture();
        var bindingId = Guid.NewGuid();
        await fixture.StartAsync(bindingId);
        var cleanup = new OtpCleanupService(fixture.OtpStore, fixture.ProofStore, fixture.Clock);

        fixture.Clock.Advance(TimeSpan.FromMinutes(5) + TimeSpan.FromHours(23) + TimeSpan.FromMinutes(59));
        await cleanup.CleanupExpiredChallengesAsync(CancellationToken.None);
        var retained = await fixture.Service.GetOtpChallengeStatusAsync(bindingId, CancellationToken.None);

        Assert.NotNull(retained);
        Assert.Equal(IdentityOtpChallengeState.Expired, retained!.State);

        fixture.Clock.Advance(TimeSpan.FromMinutes(1));
        await cleanup.CleanupExpiredChallengesAsync(CancellationToken.None);
        Assert.Null(await fixture.Service.GetOtpChallengeStatusAsync(bindingId, CancellationToken.None));
    }

    [Fact]
    public async Task VerifyOtp_FiveWrongAttemptsInvalidateTheChallenge()
    {
        var fixture = new OtpFixture();
        var bindingId = Guid.NewGuid();
        await fixture.StartAsync(bindingId);

        for (var attempt = 0; attempt < 4; attempt++)
        {
            var result = await fixture.Service.VerifyOtpAsync(
                bindingId, "000000", "192.0.2.10", CancellationToken.None);
            Assert.Equal(IdentityOtpFailure.InvalidCode, result.Failure);
        }

        var fifthAttempt = await fixture.Service.VerifyOtpAsync(
            bindingId, "000000", "192.0.2.10", CancellationToken.None);
        Assert.Equal(IdentityOtpFailure.TooManyAttempts, fifthAttempt.Failure);

        var locked = await fixture.Service.VerifyOtpAsync(
            bindingId, fixture.Delivery.Messages[0].Code, "192.0.2.10", CancellationToken.None);
        Assert.Equal(IdentityOtpFailure.TooManyAttempts, locked.Failure);
    }

    [Fact]
    public async Task Resend_RequiresSixtySecondCooldownAndInvalidatesPreviousOtp()
    {
        var fixture = new OtpFixture();
        var bindingId = Guid.NewGuid();
        await fixture.StartAsync(bindingId);

        var tooSoon = await fixture.Service.ResendOtpAsync(
            bindingId, "192.0.2.10", CancellationToken.None);
        Assert.Equal(IdentityOtpFailure.ResendCooldown, tooSoon.Failure);
        Assert.Single(fixture.Delivery.Messages);

        fixture.Clock.Advance(TimeSpan.FromSeconds(60));
        var resent = await fixture.Service.ResendOtpAsync(
            bindingId, "192.0.2.10", CancellationToken.None);
        Assert.True(resent.Succeeded);
        Assert.Equal(2, fixture.Delivery.Messages.Count);

        var oldCode = await fixture.Service.VerifyOtpAsync(
            bindingId, fixture.Delivery.Messages[0].Code, "192.0.2.10", CancellationToken.None);
        var newCode = await fixture.Service.VerifyOtpAsync(
            bindingId, fixture.Delivery.Messages[1].Code, "192.0.2.10", CancellationToken.None);

        Assert.NotEqual(IdentityOtpFailure.None, oldCode.Failure);
        Assert.True(newCode.Succeeded);
    }

    [Fact]
    public async Task Resend_AllowsFiveAdditionalResendsInRollingHour()
    {
        var fixture = new OtpFixture();
        var bindingId = Guid.NewGuid();
        await fixture.StartAsync(bindingId);

        for (var resend = 0; resend < 5; resend++)
        {
            fixture.Clock.Advance(TimeSpan.FromSeconds(60));
            var result = await fixture.Service.ResendOtpAsync(
                bindingId, "192.0.2.10", CancellationToken.None);
            Assert.True(result.Succeeded);
        }

        fixture.Clock.Advance(TimeSpan.FromSeconds(60));
        var blocked = await fixture.Service.ResendOtpAsync(
            bindingId, "192.0.2.10", CancellationToken.None);
        Assert.Equal(IdentityOtpFailure.HourlyResendLimit, blocked.Failure);
        Assert.Equal(6, fixture.Delivery.Messages.Count);
    }

    [Fact]
    public async Task VerifyOtp_ConcurrentRequestsIssueAtMostOneProof()
    {
        var fixture = new OtpFixture();
        var bindingId = Guid.NewGuid();
        await fixture.StartAsync(bindingId);
        var code = fixture.Delivery.Messages[0].Code;

        var results = await Task.WhenAll(Enumerable.Range(0, 16).Select(_ =>
            fixture.Service.VerifyOtpAsync(
                bindingId, code, "192.0.2.10", CancellationToken.None)));

        Assert.Single(results, result => result.Succeeded);
        Assert.Single(results, result => result.VerificationProof is not null);
        Assert.Equal(15, results.Count(result => result.Failure == IdentityOtpFailure.AlreadyVerified));
        Assert.Equal(results.Single(result => result.Succeeded).VerificationProof,
            (await fixture.Service.GetCurrentVerificationProofAsync(bindingId, CancellationToken.None))?.Proof);
    }

    [Fact]
    public async Task VerificationProof_ExpiresAfterTenMinutes()
    {
        var fixture = new OtpFixture();
        var bindingId = Guid.NewGuid();
        await fixture.StartAsync(bindingId);
        var verified = await fixture.Service.VerifyOtpAsync(
            bindingId, fixture.Delivery.Messages[0].Code, "192.0.2.10", CancellationToken.None);
        Assert.True(verified.Succeeded);

        fixture.Clock.Advance(TimeSpan.FromMinutes(10));

        Assert.False(await fixture.ProofService.ValidateProofAsync(
            Assert.IsType<string>(verified.VerificationProof), bindingId, "+967777123456", CancellationToken.None));
    }

    [Fact]
    public async Task CleanupExpiredChallengesAndProofs_RemovesExpiredRecords()
    {
        var fixture = new OtpFixture();
        var bindingId = Guid.NewGuid();
        await fixture.StartAsync(bindingId);
        var verified = await fixture.Service.VerifyOtpAsync(
            bindingId, fixture.Delivery.Messages[0].Code, "192.0.2.10", CancellationToken.None);
        Assert.True(verified.Succeeded);
        fixture.Clock.Advance(TimeSpan.FromHours(24) + TimeSpan.FromMinutes(10));
        var cleanup = new OtpCleanupService(fixture.OtpStore, fixture.ProofStore, fixture.Clock);

        await cleanup.CleanupExpiredChallengesAsync(CancellationToken.None);
        await cleanup.CleanupExpiredProofsAsync(CancellationToken.None);

        Assert.Null(await fixture.Service.GetOtpChallengeStatusAsync(bindingId, CancellationToken.None));
        Assert.Null(await fixture.Service.GetCurrentVerificationProofAsync(bindingId, CancellationToken.None));
    }

    private sealed class OtpFixture
    {
        private readonly byte[] _hmacKey = Enumerable.Range(1, 32).Select(value => (byte)value).ToArray();
        private readonly byte[] _encryptionKey = Enumerable.Range(33, 32).Select(value => (byte)value).ToArray();

        public OtpFixture()
        {
            Clock = new ManualTimeProvider(DateTimeOffset.Parse("2026-11-20T12:00:00Z"));
            Delivery = new RecordingOtpDeliveryProvider();
            var proofStore = new InMemoryVerificationProofStore();
            ProofStore = proofStore;
            OtpStore = new InMemoryOtpStore();
            var keys = new IdentityOtpSecurityKeys(_hmacKey, _encryptionKey, "test-v1");
            ProofService = new VerificationProofService(proofStore, Clock, keys);
            Service = new IdentityRegistrationOtpService(
                new IdentityPhoneNumberValidator(new AlwaysAvailableIdentityPhoneStore()),
                OtpStore,
                new SequenceOtpGenerator(),
                Delivery,
                ProofService,
                Clock,
                keys);
        }

        public ManualTimeProvider Clock { get; }
        public RecordingOtpDeliveryProvider Delivery { get; }
        public InMemoryOtpStore OtpStore { get; }
        public InMemoryVerificationProofStore ProofStore { get; }
        public VerificationProofService ProofService { get; }
        public IdentityRegistrationOtpService Service { get; }

        public async Task StartAsync(Guid bindingId) =>
            Assert.True((await Service.StartOtpChallengeAsync(
                bindingId, "777123456", "192.0.2.10", CancellationToken.None)).Succeeded);
    }

    private static IdentityRegistrationOtpService CreateService(
        IIdentityPhoneStore phoneStore,
        IOtpDeliveryProvider delivery,
        IOtpStore otpStore,
        out VerificationProofService proofService,
        out InMemoryVerificationProofStore proofStore,
        out ManualTimeProvider clock)
    {
        clock = new ManualTimeProvider(DateTimeOffset.Parse("2026-11-20T12:00:00Z"));
        proofStore = new InMemoryVerificationProofStore();
        var keys = new IdentityOtpSecurityKeys(
            Enumerable.Range(1, 32).Select(value => (byte)value).ToArray(),
            Enumerable.Range(33, 32).Select(value => (byte)value).ToArray(),
            "test-v1");
        proofService = new VerificationProofService(proofStore, clock, keys);
        return new IdentityRegistrationOtpService(
            new IdentityPhoneNumberValidator(phoneStore), otpStore, new SequenceOtpGenerator(),
            delivery, proofService, clock, keys);
    }

    private sealed class AlwaysAvailableIdentityPhoneStore : IIdentityPhoneStore
    {
        public ValueTask<bool> IsAvailableAsync(string phoneNumberE164, CancellationToken cancellationToken) =>
            ValueTask.FromResult(true);
    }

    private sealed class FixedIdentityPhoneStore(bool isAvailable) : IIdentityPhoneStore
    {
        public ValueTask<bool> IsAvailableAsync(string phoneNumberE164, CancellationToken cancellationToken) =>
            ValueTask.FromResult(isAvailable);
    }

    private sealed class SequenceOtpGenerator : IOtpGenerator
    {
        private int _next;
        public string GenerateOtp() => Interlocked.Increment(ref _next).ToString("D6");
    }

    private sealed class RecordingOtpDeliveryProvider : IOtpDeliveryProvider
    {
        public List<DeliveredOtp> Messages { get; } = [];

        public ValueTask DeliverAsync(DeliveredOtp message, CancellationToken cancellationToken)
        {
            Messages.Add(message);
            return ValueTask.CompletedTask;
        }
    }

    private sealed class ManualTimeProvider(DateTimeOffset now) : TimeProvider
    {
        private DateTimeOffset _now = now;
        public override DateTimeOffset GetUtcNow() => _now;
        public void Advance(TimeSpan duration) => _now += duration;
    }
}
