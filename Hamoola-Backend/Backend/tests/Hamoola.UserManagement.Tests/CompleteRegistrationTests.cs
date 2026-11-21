using Hamoola.BuildingBlocks.Contracts.Identity;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Xunit;

namespace Hamoola.UserManagement.Tests;

public sealed class CompleteRegistrationTests
{
    [Fact]
    public async Task CompleteRegistration_RequiresVerifiedPhoneAndValidAccessToken()
    {
        var fixture = new CompletionFixture();
        var started = await fixture.StartAsync();

        var beforeOtp = await fixture.CompleteService.CompleteAsync(
            started.RegistrationBindingId, started.RegistrationAccessToken, "StrongPassword123!", CancellationToken.None);
        var wrongToken = await fixture.CompleteService.CompleteAsync(
            started.RegistrationBindingId, "invalid", "StrongPassword123!", CancellationToken.None);

        Assert.Equal(RegistrationFailure.RegistrationNotReady, beforeOtp.Failure);
        Assert.Equal(RegistrationFailure.InvalidAccessToken, wrongToken.Failure);
        Assert.Equal(0, fixture.IdentityProvisioning.Calls);
    }

    [Fact]
    public async Task CompleteRegistration_CreatesIdentityBeforeProfileAndIsIdempotent()
    {
        var fixture = new CompletionFixture();
        var started = await fixture.StartAndVerifyAsync();

        var completed = await fixture.CompleteService.CompleteAsync(
            started.RegistrationBindingId, started.RegistrationAccessToken, "StrongPassword123!", CancellationToken.None);
        var replay = await fixture.CompleteService.CompleteAsync(
            started.RegistrationBindingId, started.RegistrationAccessToken, "StrongPassword123!", CancellationToken.None);

        Assert.True(completed.Succeeded);
        Assert.Equal(RegistrationProcessStatus.Completed, completed.Value!.Status);
        Assert.Equal(fixture.IdentityProvisioning.IdentityUserId, completed.Value.IdentityUserId);
        Assert.True(replay.Succeeded);
        Assert.Equal(completed.Value.IdentityUserId, replay.Value!.IdentityUserId);
        Assert.Equal(1, fixture.IdentityProvisioning.Calls);
        Assert.Equal(1, fixture.ProfileCreator.Calls);
        Assert.Equal("proof-for-provisioning", fixture.IdentityProvisioning.LastRequest!.VerificationProof);
        Assert.Equal("+967777123456", fixture.IdentityProvisioning.LastRequest.PhoneNumber);
    }

    [Fact]
    public async Task CompleteRegistration_ResumesPendingIdentityCreationWithStableProvisioningRequestId()
    {
        var fixture = new CompletionFixture();
        var started = await fixture.StartAndVerifyAsync();
        var operation = fixture.Store.FindOperationByRegistrationBindingId(started.RegistrationBindingId)!;
        var provisioningRequestId = operation.Process.ProvisioningRequestId;
        operation.Process.Status = RegistrationProcessStatus.PendingIdentityCreation;
        fixture.Store.Save(operation);

        var resumed = await fixture.CompleteService.CompleteAsync(
            started.RegistrationBindingId, started.RegistrationAccessToken, "StrongPassword123!", CancellationToken.None);

        Assert.True(resumed.Succeeded);
        Assert.Equal(RegistrationProcessStatus.Completed, resumed.Value!.Status);
        Assert.Equal(provisioningRequestId, fixture.IdentityProvisioning.LastRequest!.ProvisioningRequestId);
        Assert.Equal(1, fixture.IdentityProvisioning.Calls);
    }

    [Fact]
    public async Task ProfileFailure_RetriesWithSameIdentityUserWithoutReprovisioning()
    {
        var fixture = new CompletionFixture(failProfileAttempts: 1);
        var started = await fixture.StartAndVerifyAsync();

        var first = await fixture.CompleteService.CompleteAsync(
            started.RegistrationBindingId, started.RegistrationAccessToken, "StrongPassword123!", CancellationToken.None);
        var immediateReplay = await fixture.CompleteService.CompleteAsync(
            started.RegistrationBindingId, started.RegistrationAccessToken, "StrongPassword123!", CancellationToken.None);
        var processAfterFailure = fixture.Store.FindProcess(started.RegistrationBindingId)!;
        var statusAfterFailure = processAfterFailure.Status;
        var identityUserIdAfterFailure = processAfterFailure.IdentityUserId;
        var retryAtAfterFailure = processAfterFailure.NextRetryAtUtc;
        var profileCallsBeforeDueRetry = fixture.ProfileCreator.Calls;
        fixture.Clock.Advance(TimeSpan.FromMinutes(1));
        await fixture.CompleteService.RetryDueProfilesAsync(CancellationToken.None);
        var processAfterRetry = fixture.Store.FindProcess(started.RegistrationBindingId)!;

        Assert.False(first.Succeeded);
        Assert.Equal(RegistrationFailure.ProfileCreationFailed, immediateReplay.Failure);
        Assert.Equal(RegistrationProcessStatus.RetryPending, immediateReplay.Value!.Status);
        Assert.Equal(1, profileCallsBeforeDueRetry);
        Assert.Equal(RegistrationProcessStatus.RetryPending, statusAfterFailure);
        Assert.Equal(fixture.IdentityProvisioning.IdentityUserId, identityUserIdAfterFailure);
        Assert.Equal(DateTimeOffset.Parse("2026-11-20T12:01:00Z"), retryAtAfterFailure);
        Assert.Equal(RegistrationProcessStatus.Completed, processAfterRetry.Status);
        Assert.Equal(1, fixture.IdentityProvisioning.Calls);
        Assert.Equal(2, fixture.ProfileCreator.Calls);
    }

    [Fact]
    public async Task ConcurrentCompleteRequests_CreateOneAccountAndOneProfile()
    {
        var fixture = new CompletionFixture();
        var started = await fixture.StartAndVerifyAsync();

        var results = await Task.WhenAll(Enumerable.Range(0, 10).Select(_ =>
            fixture.CompleteService.CompleteAsync(
                started.RegistrationBindingId,
                started.RegistrationAccessToken,
                "StrongPassword123!",
                CancellationToken.None)));

        Assert.All(results, result => Assert.True(result.Succeeded));
        Assert.Single(results.Select(result => result.Value!.IdentityUserId).Distinct());
        Assert.Equal(1, fixture.IdentityProvisioning.Calls);
        Assert.Equal(1, fixture.ProfileCreator.Calls);
    }

    [Fact]
    public async Task ProfileRetry_UsesApprovedBackoffAndStopsAfterFiveAutomaticAttempts()
    {
        var fixture = new CompletionFixture(alwaysFailProfile: true);
        var started = await fixture.StartAndVerifyAsync();
        var first = await fixture.CompleteService.CompleteAsync(
            started.RegistrationBindingId, started.RegistrationAccessToken, "StrongPassword123!", CancellationToken.None);
        Assert.Equal(0, first.Value!.RetryCount);

        var delays = new[] { 1, 5, 15, 30, 60 };
        foreach (var delay in delays)
        {
            fixture.Clock.Advance(TimeSpan.FromMinutes(delay));
            await fixture.CompleteService.RetryDueProfilesAsync(CancellationToken.None);
        }

        var process = fixture.Store.FindProcess(started.RegistrationBindingId)!;
        Assert.Equal(RegistrationProcessStatus.Failed, process.Status);
        Assert.Equal(5, process.RetryCount);
        Assert.Null(process.NextRetryAtUtc);
        Assert.Equal(1, fixture.IdentityProvisioning.Calls);
        Assert.Equal(6, fixture.ProfileCreator.Calls);
    }

    [Fact]
    public async Task PermanentProfileFailure_DoesNotScheduleAutomaticRetries()
    {
        var fixture = new CompletionFixture(alwaysFailProfile: true, transientProfileFailure: false);
        var started = await fixture.StartAndVerifyAsync();
        var first = await fixture.CompleteService.CompleteAsync(
            started.RegistrationBindingId, started.RegistrationAccessToken, "StrongPassword123!", CancellationToken.None);

        fixture.Clock.Advance(TimeSpan.FromHours(2));
        await fixture.CompleteService.RetryDueProfilesAsync(CancellationToken.None);
        var process = fixture.Store.FindProcess(started.RegistrationBindingId)!;

        Assert.False(first.Succeeded);
        Assert.Equal(RegistrationProcessStatus.Failed, process.Status);
        Assert.Null(process.NextRetryAtUtc);
        Assert.Equal(1, fixture.IdentityProvisioning.Calls);
        Assert.Equal(1, fixture.ProfileCreator.Calls);
    }

    private sealed class CompletionFixture
    {
        private readonly RegistrationSecurityKeys _keys = new(
            Enumerable.Range(1, 32).Select(value => (byte)value).ToArray(),
            Enumerable.Range(33, 32).Select(value => (byte)value).ToArray(),
            "completion-test-v1");
        private readonly RegistrationOptions _options = new()
        {
            AccessTokenLifetime = TimeSpan.FromMinutes(30),
            IdempotencyRetention = TimeSpan.FromHours(24),
            ApprovedTermsVersions = ["local-test-v1"]
        };

        public CompletionFixture(
            int failProfileAttempts = 0,
            bool alwaysFailProfile = false,
            bool transientProfileFailure = true)
        {
            Clock = new ManualTimeProvider(DateTimeOffset.Parse("2026-11-20T12:00:00Z"));
            Store = new InMemoryRegistrationStore();
            var tokenProtector = new RegistrationTokenProtector(_keys);
            var eligibility = new RegistrationEligibilityService(_options);
            IdentityOtp = new FakeRegistrationOtp(Clock);
            StartService = new StartRegistrationService(
                Store, IdentityOtp, eligibility, tokenProtector, _options, _keys, Clock);
            PhoneVerificationService = new RegistrationPhoneVerificationService(
                Store, IdentityOtp, tokenProtector, _keys, Clock);
            IdentityProvisioning = new FakeIdentityAccountProvisioning();
            ProfileCreator = new FakeProfileCreator(failProfileAttempts, alwaysFailProfile, transientProfileFailure);
            CompleteService = new CompleteRegistrationService(
                Store, IdentityProvisioning, ProfileCreator, tokenProtector, Clock);
        }

        public ManualTimeProvider Clock { get; }
        public InMemoryRegistrationStore Store { get; }
        public FakeRegistrationOtp IdentityOtp { get; }
        public StartRegistrationService StartService { get; }
        public RegistrationPhoneVerificationService PhoneVerificationService { get; }
        public FakeIdentityAccountProvisioning IdentityProvisioning { get; }
        public FakeProfileCreator ProfileCreator { get; }
        public CompleteRegistrationService CompleteService { get; }

        public async Task<StartRegistrationResponse> StartAsync()
        {
            var result = await StartService.StartRegistrationAsync(
                new StartRegistrationRequest(Guid.NewGuid(), "Driver", null, "Test User", "777123456", true, "local-test-v1"),
                "192.0.2.20",
                CancellationToken.None);
            Assert.True(result.Succeeded);
            return result.Value!;
        }

        public async Task<StartRegistrationResponse> StartAndVerifyAsync()
        {
            var started = await StartAsync();
            var verified = await PhoneVerificationService.VerifyOtpAsync(
                started.RegistrationBindingId,
                started.RegistrationAccessToken,
                "123456",
                "192.0.2.20",
                CancellationToken.None);
            Assert.True(verified.Succeeded);
            Assert.Equal(RegistrationProcessStatus.Verified, verified.Value!.Status);
            return started;
        }
    }

    private sealed class FakeRegistrationOtp(TimeProvider clock) : IIdentityRegistrationOtp
    {
        private readonly DateTimeOffset _proofExpiry = clock.GetUtcNow().AddMinutes(10);

        public Task<IdentityPhoneValidationResult> ValidatePhoneNumberAsync(string phoneNumber, CancellationToken cancellationToken) =>
            Task.FromResult(new IdentityPhoneValidationResult(true, true, "+967777123456"));

        public Task<IdentityOtpResult> StartOtpChallengeAsync(Guid registrationBindingId, string phoneNumber, string clientIpAddress, CancellationToken cancellationToken) =>
            Task.FromResult(new IdentityOtpResult(true, IdentityOtpFailure.None, Guid.NewGuid(), "+967777123456",
                clock.GetUtcNow().AddMinutes(5), clock.GetUtcNow().AddSeconds(60)));

        public Task<IdentityOtpResult> VerifyOtpAsync(Guid registrationBindingId, string otp, string clientIpAddress, CancellationToken cancellationToken) =>
            Task.FromResult(otp == "123456"
                ? new IdentityOtpResult(true, IdentityOtpFailure.None, Guid.NewGuid(), "+967777123456",
                    clock.GetUtcNow().AddMinutes(5), clock.GetUtcNow().AddSeconds(60),
                    VerificationProof: "proof-for-provisioning", VerificationProofExpiresAtUtc: _proofExpiry)
                : new IdentityOtpResult(false, IdentityOtpFailure.InvalidCode));

        public Task<IdentityOtpResult> ResendOtpAsync(Guid registrationBindingId, string clientIpAddress, CancellationToken cancellationToken) =>
            Task.FromResult(new IdentityOtpResult(false, IdentityOtpFailure.ResendCooldown));

        public Task<IdentityOtpChallengeStatus?> GetOtpChallengeStatusAsync(Guid registrationBindingId, CancellationToken cancellationToken) =>
            Task.FromResult<IdentityOtpChallengeStatus?>(null);

        public Task<IdentityVerificationProof?> GetCurrentVerificationProofAsync(Guid registrationBindingId, CancellationToken cancellationToken) =>
            Task.FromResult<IdentityVerificationProof?>(new IdentityVerificationProof("proof-for-provisioning", _proofExpiry));
    }

    private sealed class FakeIdentityAccountProvisioning : IIdentityAccountProvisioning
    {
        public Guid IdentityUserId { get; } = Guid.NewGuid();
        public int Calls { get; private set; }
        public IdentityAccountProvisioningRequest? LastRequest { get; private set; }

        public Task<IdentityAccountProvisioningResult> ProvisionAsync(
            IdentityAccountProvisioningRequest request,
            CancellationToken cancellationToken)
        {
            Calls++;
            LastRequest = request;
            return Task.FromResult(new IdentityAccountProvisioningResult(
                true, IdentityAccountProvisioningFailure.None, IdentityUserId));
        }
    }

    private sealed class FakeProfileCreator(int failAttempts, bool alwaysFail, bool transientFailure) : IUserProfileCreationService
    {
        public int Calls { get; private set; }

        public Task<ProfileCreationResult> CreateUserProfileAsync(CreateUserProfileRequest request, CancellationToken cancellationToken)
        {
            Calls++;
            var shouldFail = alwaysFail || Calls <= failAttempts;
            return Task.FromResult(shouldFail
                ? new ProfileCreationResult(false, null, RegistrationFailure.ProfileCreationFailed, transientFailure)
                : new ProfileCreationResult(true, Guid.NewGuid()));
        }
    }

    private sealed class ManualTimeProvider(DateTimeOffset now) : TimeProvider
    {
        private DateTimeOffset _now = now;
        public override DateTimeOffset GetUtcNow() => _now;
        public void Advance(TimeSpan duration) => _now += duration;
    }
}
