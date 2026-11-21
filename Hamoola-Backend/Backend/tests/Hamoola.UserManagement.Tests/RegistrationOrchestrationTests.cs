using Hamoola.BuildingBlocks.Contracts.Identity;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Xunit;

namespace Hamoola.UserManagement.Tests;

public sealed class RegistrationOrchestrationTests
{
    [Theory]
    [InlineData("ServiceRequester", "IndividualRequester")]
    [InlineData("ServiceRequester", "CommercialRequester")]
    [InlineData("Driver", null)]
    [InlineData("TransportOffice", null)]
    public async Task StartRegistration_AcceptsEachApprovedAccountType(
        string accountType,
        string? requesterProfileType)
    {
        var fixture = new RegistrationFixture();
        var request = fixture.Request(accountType: accountType, requesterProfileType: requesterProfileType);

        var result = await fixture.StartService.StartRegistrationAsync(request, "192.0.2.10", CancellationToken.None);

        Assert.True(result.Succeeded);
        Assert.Equal(RegistrationProcessStatus.PendingVerification, result.Value!.Status);
        Assert.Equal(1, fixture.IdentityOtp.StartCalls);
        var process = fixture.Store.FindProcess(result.Value.RegistrationBindingId);
        Assert.NotNull(process);
        Assert.Null(process!.PhoneNumberE164);
        Assert.Equal("Test User", process.FullName);
        Assert.Equal(requesterProfileType, process.RequesterProfileType?.ToString());
        Assert.True(process.TermsAccepted);
        Assert.Equal("local-test-v1", process.TermsVersion);
    }

    [Fact]
    public async Task StartRegistration_RejectsUnknownAccountType()
    {
        var fixture = new RegistrationFixture();

        var result = await fixture.StartService.StartRegistrationAsync(
            fixture.Request(accountType: "Administrator"), "192.0.2.10", CancellationToken.None);

        Assert.Equal(RegistrationFailure.InvalidAccountType, result.Failure);
        Assert.Empty(fixture.Store.GetAllOperations());
    }

    [Theory]
    [InlineData("ServiceRequester", null)]
    [InlineData("ServiceRequester", "Driver")]
    [InlineData("Driver", "IndividualRequester")]
    [InlineData("TransportOffice", "CommercialRequester")]
    public async Task StartRegistration_RejectsInvalidAccountAndRequesterProfileCombinations(
        string accountType,
        string? requesterProfileType)
    {
        var fixture = new RegistrationFixture();

        var result = await fixture.StartService.StartRegistrationAsync(
            fixture.Request(accountType: accountType, requesterProfileType: requesterProfileType),
            "192.0.2.10",
            CancellationToken.None);

        Assert.Equal(RegistrationFailure.InvalidRequesterProfileType, result.Failure);
        Assert.Empty(fixture.Store.GetAllOperations());
    }

    [Theory]
    [InlineData(false, "local-test-v1", RegistrationFailure.TermsNotAccepted)]
    [InlineData(true, "unapproved-v2", RegistrationFailure.TermsVersionNotApproved)]
    public async Task StartRegistration_RequiresApprovedTerms(bool accepted, string version, RegistrationFailure expected)
    {
        var fixture = new RegistrationFixture();
        var request = fixture.Request(termsAccepted: accepted, termsVersion: version);

        var result = await fixture.StartService.StartRegistrationAsync(request, "192.0.2.10", CancellationToken.None);

        Assert.Equal(expected, result.Failure);
        Assert.Empty(fixture.Store.GetAllOperations());
    }

    [Theory]
    [InlineData(false, true, RegistrationFailure.InvalidPhoneNumber)]
    [InlineData(true, false, RegistrationFailure.PhoneNumberAlreadyRegistered)]
    public async Task StartRegistration_ValidatesPhoneBeforeCreatingOperation(
        bool isValid,
        bool isAvailable,
        RegistrationFailure expected)
    {
        var fixture = new RegistrationFixture();
        fixture.IdentityOtp.PhoneValidation = new IdentityPhoneValidationResult(
            isValid, isAvailable, isValid ? "+967777123456" : null);

        var result = await fixture.StartService.StartRegistrationAsync(
            fixture.Request(), "192.0.2.10", CancellationToken.None);

        Assert.Equal(expected, result.Failure);
        Assert.Empty(fixture.Store.GetAllOperations());
        Assert.Equal(0, fixture.IdentityOtp.StartCalls);
    }

    [Fact]
    public async Task StartRegistration_ReplaysSameResultForSameIdempotencyKey()
    {
        var fixture = new RegistrationFixture();
        var request = fixture.Request();

        var first = await fixture.StartService.StartRegistrationAsync(request, "192.0.2.10", CancellationToken.None);
        var retry = await fixture.StartService.StartRegistrationAsync(request, "192.0.2.10", CancellationToken.None);

        Assert.True(first.Succeeded);
        Assert.True(retry.Succeeded);
        Assert.Equal(first.Value!.RegistrationBindingId, retry.Value!.RegistrationBindingId);
        Assert.Equal(first.Value.RegistrationAccessToken, retry.Value.RegistrationAccessToken);
        Assert.Equal(1, fixture.IdentityOtp.StartCalls);
        Assert.Single(fixture.Store.GetAllOperations());
    }

    [Fact]
    public async Task StartRegistration_RejectsDifferentPayloadForSameIdempotencyKey()
    {
        var fixture = new RegistrationFixture();
        var request = fixture.Request();
        await fixture.StartService.StartRegistrationAsync(request, "192.0.2.10", CancellationToken.None);

        var changed = request with { FullName = "Different User" };
        var result = await fixture.StartService.StartRegistrationAsync(changed, "192.0.2.10", CancellationToken.None);

        Assert.Equal(RegistrationFailure.IdempotencyConflict, result.Failure);
        Assert.Equal(1, fixture.IdentityOtp.StartCalls);
    }

    [Fact]
    public async Task ConcurrentStartRequestsWithSameKeyCreateOneRegistrationAndOneOtp()
    {
        var fixture = new RegistrationFixture();
        var request = fixture.Request();

        var results = await Task.WhenAll(Enumerable.Range(0, 16).Select(_ =>
            fixture.StartService.StartRegistrationAsync(request, "192.0.2.10", CancellationToken.None)));

        Assert.All(results, result => Assert.True(result.Succeeded));
        Assert.Single(results.Select(result => result.Value!.RegistrationBindingId).Distinct());
        Assert.Equal(1, fixture.IdentityOtp.StartCalls);
        Assert.Single(fixture.Store.GetAllOperations());
    }

    [Fact]
    public async Task RegistrationAccessToken_IsRequiredAndExpiresAfterThirtyMinutes()
    {
        var fixture = new RegistrationFixture();
        var started = await fixture.StartService.StartRegistrationAsync(
            fixture.Request(), "192.0.2.10", CancellationToken.None);
        var response = started.Value!;

        var valid = await fixture.SessionService.GetRegistrationStatusAsync(
            response.RegistrationBindingId, response.RegistrationAccessToken, CancellationToken.None);
        var invalid = await fixture.SessionService.GetRegistrationStatusAsync(
            response.RegistrationBindingId, "wrong-token", CancellationToken.None);
        fixture.Clock.Advance(TimeSpan.FromMinutes(30));
        var expired = await fixture.SessionService.GetRegistrationStatusAsync(
            response.RegistrationBindingId, response.RegistrationAccessToken, CancellationToken.None);

        Assert.True(valid.Succeeded);
        Assert.Equal(RegistrationFailure.InvalidAccessToken, invalid.Failure);
        Assert.Equal(RegistrationFailure.AccessTokenExpired, expired.Failure);
    }

    [Fact]
    public async Task RefreshRegistrationAccess_RotatesTokenAndReplaysCanRecoverAfterExpiration()
    {
        var fixture = new RegistrationFixture();
        var request = fixture.Request();
        var started = await fixture.StartService.StartRegistrationAsync(request, "192.0.2.10", CancellationToken.None);
        var initial = started.Value!;
        fixture.Clock.Advance(TimeSpan.FromMinutes(10));

        var refreshed = await fixture.SessionService.RefreshRegistrationAccessAsync(
            initial.RegistrationBindingId, initial.RegistrationAccessToken, CancellationToken.None);
        Assert.True(refreshed.Succeeded);
        Assert.NotEqual(initial.RegistrationAccessToken, refreshed.Value!.RegistrationAccessToken);
        Assert.Equal(RegistrationFailure.InvalidAccessToken,
            (await fixture.SessionService.GetRegistrationStatusAsync(
                initial.RegistrationBindingId, initial.RegistrationAccessToken, CancellationToken.None)).Failure);

        fixture.Clock.Advance(TimeSpan.FromMinutes(30));
        var recovered = await fixture.RecoveryService.RecoverRegistrationAsync(
            new RecoverRegistrationRequest(request), "192.0.2.10", CancellationToken.None);
        Assert.True(recovered.Succeeded);
        Assert.Equal(initial.RegistrationBindingId, recovered.Value!.RegistrationBindingId);
        Assert.NotEqual(refreshed.Value.RegistrationAccessToken, recovered.Value.RegistrationAccessToken);
        Assert.Equal(2, fixture.IdentityOtp.StartCalls);
    }

    [Fact]
    public async Task VerifyRegistrationOtp_StoresProofEncryptedAndOnlyThenStoresNormalizedPhone()
    {
        var fixture = new RegistrationFixture();
        var started = await fixture.StartService.StartRegistrationAsync(
            fixture.Request(), "192.0.2.10", CancellationToken.None);
        var response = started.Value!;

        var verified = await fixture.PhoneVerificationService.VerifyOtpAsync(
            response.RegistrationBindingId,
            response.RegistrationAccessToken,
            "123456",
            "192.0.2.10",
            CancellationToken.None);

        Assert.True(verified.Succeeded);
        Assert.Equal(RegistrationProcessStatus.Verified, verified.Value!.Status);
        Assert.Equal("+967777123456", fixture.Store.FindProcess(response.RegistrationBindingId)!.PhoneNumberE164);
        var operation = fixture.Store.FindOperationByRegistrationBindingId(response.RegistrationBindingId)!;
        Assert.NotNull(operation.EncryptedVerificationProof);
        Assert.DoesNotContain("proof-for-tests", Convert.ToHexString(operation.EncryptedVerificationProof!));
        Assert.DoesNotContain("proof-for-tests", System.Text.Json.JsonSerializer.Serialize(verified.Value));
    }

    [Fact]
    public async Task VerifyRegistrationOtp_InvalidCodeDoesNotSavePhoneOrProof()
    {
        var fixture = new RegistrationFixture();
        var started = await fixture.StartService.StartRegistrationAsync(
            fixture.Request(), "192.0.2.10", CancellationToken.None);
        fixture.IdentityOtp.VerificationResult = new IdentityOtpResult(
            false, IdentityOtpFailure.InvalidCode, PhoneNumberE164: "+967777123456");

        var result = await fixture.PhoneVerificationService.VerifyOtpAsync(
            started.Value!.RegistrationBindingId,
            started.Value.RegistrationAccessToken,
            "wrong",
            "192.0.2.10",
            CancellationToken.None);

        Assert.Equal(RegistrationFailure.InvalidOtp, result.Failure);
        var process = fixture.Store.FindProcess(started.Value.RegistrationBindingId)!;
        Assert.Equal(RegistrationProcessStatus.PendingVerification, process.Status);
        Assert.Null(process.PhoneNumberE164);
        Assert.Null(fixture.Store.FindOperationByRegistrationBindingId(started.Value.RegistrationBindingId)!
            .EncryptedVerificationProof);
    }

    [Fact]
    public async Task ResendRegistrationOtp_DelegatesCooldownAndUpdatesChallengeTimes()
    {
        var fixture = new RegistrationFixture();
        var started = await fixture.StartService.StartRegistrationAsync(
            fixture.Request(), "192.0.2.10", CancellationToken.None);
        fixture.IdentityOtp.ResendResult = new IdentityOtpResult(
            true,
            IdentityOtpFailure.None,
            ExpiresAtUtc: fixture.Clock.GetUtcNow().AddMinutes(5),
            ResendAvailableAtUtc: fixture.Clock.GetUtcNow().AddSeconds(60));

        var result = await fixture.PhoneVerificationService.ResendOtpAsync(
            started.Value!.RegistrationBindingId,
            started.Value.RegistrationAccessToken,
            "192.0.2.10",
            CancellationToken.None);

        Assert.True(result.Succeeded);
        Assert.Equal(fixture.Clock.GetUtcNow().AddSeconds(60), result.Value!.ResendAvailableAtUtc);
    }

    private sealed class RegistrationFixture
    {
        private readonly RegistrationSecurityKeys _keys = new(
            Enumerable.Range(1, 32).Select(value => (byte)value).ToArray(),
            Enumerable.Range(33, 32).Select(value => (byte)value).ToArray(),
            "test-v1");

        public RegistrationFixture()
        {
            Clock = new ManualTimeProvider(DateTimeOffset.Parse("2026-11-20T12:00:00Z"));
            Options = new RegistrationOptions
            {
                AccessTokenLifetime = TimeSpan.FromMinutes(30),
                IdempotencyRetention = TimeSpan.FromHours(24),
                ApprovedTermsVersions = ["local-test-v1"]
            };
            Store = new InMemoryRegistrationStore();
            IdentityOtp = new FakeIdentityRegistrationOtp(Clock);
            var protector = new RegistrationTokenProtector(_keys);
            var eligibility = new RegistrationEligibilityService(Options);
            StartService = new StartRegistrationService(
                Store, IdentityOtp, eligibility, protector, Options, _keys, Clock);
            SessionService = new RegistrationSessionService(Store, protector, Options, Clock);
            RecoveryService = new RegistrationRecoveryService(StartService);
            PhoneVerificationService = new RegistrationPhoneVerificationService(
                Store, IdentityOtp, protector, _keys, Clock);
        }

        public ManualTimeProvider Clock { get; }
        public RegistrationOptions Options { get; }
        public InMemoryRegistrationStore Store { get; }
        public FakeIdentityRegistrationOtp IdentityOtp { get; }
        public StartRegistrationService StartService { get; }
        public RegistrationSessionService SessionService { get; }
        public RegistrationRecoveryService RecoveryService { get; }
        public RegistrationPhoneVerificationService PhoneVerificationService { get; }

        public StartRegistrationRequest Request(
            string accountType = "ServiceRequester",
            string? requesterProfileType = "IndividualRequester",
            string fullName = "Test User",
            string phoneNumber = "777123456",
            bool termsAccepted = true,
            string termsVersion = "local-test-v1") =>
            new(Guid.NewGuid(), accountType, requesterProfileType, fullName, phoneNumber, termsAccepted, termsVersion);
    }

    private sealed class FakeIdentityRegistrationOtp(TimeProvider clock) : IIdentityRegistrationOtp
    {
        public int StartCalls { get; private set; }
        public IdentityPhoneValidationResult PhoneValidation { get; set; } = new(true, true, "+967777123456");
        public Guid? BindingId { get; private set; }
        public IdentityOtpChallengeState State { get; set; } = IdentityOtpChallengeState.Pending;
        public IdentityOtpResult? VerificationResult { get; set; }
        public IdentityOtpResult? ResendResult { get; set; }
        private DateTimeOffset _challengeExpiresAtUtc;
        private DateTimeOffset _resendAvailableAtUtc;

        public Task<IdentityPhoneValidationResult> ValidatePhoneNumberAsync(string phoneNumber, CancellationToken cancellationToken) =>
            Task.FromResult(PhoneValidation);

        public Task<IdentityOtpResult> StartOtpChallengeAsync(
            Guid registrationBindingId, string phoneNumber, string clientIpAddress, CancellationToken cancellationToken)
        {
            StartCalls++;
            BindingId = registrationBindingId;
            _challengeExpiresAtUtc = clock.GetUtcNow().AddMinutes(5);
            _resendAvailableAtUtc = clock.GetUtcNow().AddSeconds(60);
            return Task.FromResult(new IdentityOtpResult(
                true,
                IdentityOtpFailure.None,
                Guid.NewGuid(),
                "+967777123456",
                _challengeExpiresAtUtc,
                _resendAvailableAtUtc));
        }

        public Task<IdentityOtpResult> VerifyOtpAsync(
            Guid registrationBindingId, string otp, string clientIpAddress, CancellationToken cancellationToken) =>
            Task.FromResult(VerificationResult ?? new IdentityOtpResult(
                true,
                IdentityOtpFailure.None,
                Guid.NewGuid(),
                "+967777123456",
                clock.GetUtcNow().AddMinutes(5),
                clock.GetUtcNow().AddSeconds(60),
                VerificationProof: "proof-for-tests",
                VerificationProofExpiresAtUtc: clock.GetUtcNow().AddMinutes(10)));

        public async Task<IdentityOtpResult> ResendOtpAsync(
            Guid registrationBindingId, string clientIpAddress, CancellationToken cancellationToken) =>
            ResendResult ?? await StartOtpChallengeAsync(
                registrationBindingId, "777123456", clientIpAddress, cancellationToken);

        public Task<IdentityOtpChallengeStatus?> GetOtpChallengeStatusAsync(
            Guid registrationBindingId, CancellationToken cancellationToken) =>
            Task.FromResult<IdentityOtpChallengeStatus?>(BindingId == registrationBindingId
                ? new IdentityOtpChallengeStatus(registrationBindingId, "+967*****56",
                    clock.GetUtcNow() >= _challengeExpiresAtUtc ? IdentityOtpChallengeState.Expired : State,
                    _challengeExpiresAtUtc, _resendAvailableAtUtc, 0, 0)
                : null);

        public Task<IdentityVerificationProof?> GetCurrentVerificationProofAsync(
            Guid registrationBindingId, CancellationToken cancellationToken) =>
            Task.FromResult<IdentityVerificationProof?>(
                new IdentityVerificationProof("proof-for-tests", clock.GetUtcNow().AddMinutes(10)));
    }

    private sealed class ManualTimeProvider(DateTimeOffset now) : TimeProvider
    {
        private DateTimeOffset _now = now;
        public override DateTimeOffset GetUtcNow() => _now;
        public void Advance(TimeSpan duration) => _now += duration;
    }
}
