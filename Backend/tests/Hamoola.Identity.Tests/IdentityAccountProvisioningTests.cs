using Hamoola.BuildingBlocks.Contracts.Identity;
using Hamoola.Identity.Application;
using Hamoola.Identity.Infrastructure;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Xunit;

namespace Hamoola.Identity.Tests;

public sealed class IdentityAccountProvisioningTests
{
    [Fact]
    public async Task Provision_RequiresProofAndCreatesConfirmedPhoneWithIdentityPasswordHash()
    {
        var fixture = new ProvisioningFixture();
        var request = fixture.Request(password: "StrongPassword123!");

        var result = await fixture.ProvisionAsync(request);

        Assert.True(result.Succeeded);
        Assert.NotEqual(Guid.Empty, result.IdentityUserId);
        var user = await fixture.FindUserAsync(result.IdentityUserId!.Value);
        Assert.Equal("+967777123456", user.PhoneNumber);
        Assert.True(user.PhoneNumberConfirmed);
        Assert.NotNull(user.PasswordHash);
        Assert.DoesNotContain(request.Password, user.PasswordHash);
        Assert.True(await fixture.CheckPasswordAsync(user, request.Password));
        Assert.True(fixture.ProofService.WasConsumed);
    }

    [Fact]
    public async Task Provision_RejectsInvalidOrPreviouslyConsumedProof()
    {
        var fixture = new ProvisioningFixture();
        fixture.ProofService.IsValid = false;

        var invalid = await fixture.ProvisionAsync(fixture.Request());
        Assert.Equal(IdentityAccountProvisioningFailure.VerificationProofInvalid, invalid.Failure);
        Assert.Empty(fixture.UserStore.Users);

        fixture.ProofService.IsValid = true;
        var first = await fixture.ProvisionAsync(fixture.Request());
        var replayWithNewKey = await fixture.ProvisionAsync(fixture.Request(provisioningRequestId: Guid.NewGuid()));

        Assert.True(first.Succeeded);
        Assert.Equal(IdentityAccountProvisioningFailure.VerificationProofInvalid, replayWithNewKey.Failure);
        Assert.Single(fixture.UserStore.Users);
    }

    [Fact]
    public async Task Provision_RejectsWeakPasswordsAndDoesNotConsumeProofOnRejection()
    {
        var fixture = new ProvisioningFixture();

        var tooShort = await fixture.ProvisionAsync(fixture.Request(password: "12345"));
        var proofConsumedAfterRejectedPassword = fixture.ProofService.WasConsumed;
        var common = await fixture.ProvisionAsync(fixture.Request(password: "123456"));
        var accepted = await fixture.ProvisionAsync(fixture.Request(password: "Zebra74!"));

        Assert.Equal(IdentityAccountProvisioningFailure.PasswordRejected, tooShort.Failure);
        Assert.Equal(IdentityAccountProvisioningFailure.PasswordRejected, common.Failure);
        Assert.False(proofConsumedAfterRejectedPassword);
        Assert.True(accepted.Succeeded);
    }

    [Fact]
    public async Task Provision_IsIdempotentAndReturnsStableUserIdForSameRequestAndPassword()
    {
        var fixture = new ProvisioningFixture();
        var request = fixture.Request(password: "StrongPassword123!");

        var first = await fixture.ProvisionAsync(request);
        var replay = await fixture.ProvisionAsync(request);
        var changedPassword = await fixture.ProvisionAsync(request with { Password = "OtherPassword123!" });

        Assert.True(first.Succeeded);
        Assert.True(replay.Succeeded);
        Assert.Equal(first.IdentityUserId, replay.IdentityUserId);
        Assert.Equal(IdentityAccountProvisioningFailure.IdempotencyConflict, changedPassword.Failure);
        Assert.Single(fixture.UserStore.Users);
        Assert.Equal(1, fixture.ProofService.ConsumeCalls);
    }

    [Fact]
    public async Task Provision_RejectsSameRequestIdWithDifferentBindingOrPhone()
    {
        var fixture = new ProvisioningFixture();
        var request = fixture.Request(password: "StrongPassword123!");
        Assert.True((await fixture.ProvisionAsync(request)).Succeeded);

        var differentBinding = await fixture.ProvisionAsync(request with { RegistrationBindingId = Guid.NewGuid() });
        var differentPhone = await fixture.ProvisionAsync(request with { PhoneNumber = "777123457" });

        Assert.Equal(IdentityAccountProvisioningFailure.IdempotencyConflict, differentBinding.Failure);
        Assert.Equal(IdentityAccountProvisioningFailure.IdempotencyConflict, differentPhone.Failure);
        Assert.Single(fixture.UserStore.Users);
    }

    [Fact]
    public async Task Provision_ConcurrentRequestsWithSameKeyCreateOneIdentityUser()
    {
        var fixture = new ProvisioningFixture();
        var request = fixture.Request(password: "StrongPassword123!");

        var results = await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => fixture.ProvisionAsync(request)));

        Assert.All(results, result => Assert.True(result.Succeeded));
        Assert.Single(results.Select(result => result.IdentityUserId).Distinct());
        Assert.Single(fixture.UserStore.Users);
    }

    private sealed class ProvisioningFixture
    {
        private readonly ServiceProvider _services;
        private readonly IServiceScopeFactory _scopeFactory;

        public ProvisioningFixture()
        {
            UserStore = new InMemoryIdentityUserStore();
            ProofService = new FakeVerificationProofService();
            var services = new ServiceCollection();
            services.AddLogging();
            var identityBuilder = services.AddIdentityCore<ApplicationUser>(options =>
            {
                options.Password.RequiredLength = 6;
                options.Password.RequiredUniqueChars = 1;
                options.Password.RequireDigit = false;
                options.Password.RequireLowercase = false;
                options.Password.RequireUppercase = false;
                options.Password.RequireNonAlphanumeric = false;
            });
            identityBuilder.AddPasswordValidator<IdentityPasswordValidator>();
            services.AddSingleton<IUserStore<ApplicationUser>>(UserStore);
            services.AddSingleton<IIdentityPhoneStore>(UserStore);
            services.AddSingleton<IIdentityPhoneNumberValidator, IdentityPhoneNumberValidator>();
            services.AddSingleton<IVerificationProofService>(ProofService);
            services.AddSingleton<IProvisioningRequestStore, InMemoryProvisioningRequestStore>();
            services.AddSingleton(new ProvisioningSecurityKey(Enumerable.Range(1, 32).Select(n => (byte)n).ToArray()));
            services.AddSingleton<TimeProvider>(TimeProvider.System);
            services.AddScoped<IPasswordPolicyValidator, IdentityPasswordPolicyValidator>();
            services.AddScoped<IIdentityAccountProvisioning, IdentityAccountProvisioningService>();
            _services = services.BuildServiceProvider();
            _scopeFactory = _services.GetRequiredService<IServiceScopeFactory>();
        }

        public InMemoryIdentityUserStore UserStore { get; }
        public FakeVerificationProofService ProofService { get; }

        public IdentityAccountProvisioningRequest Request(
            string password = "StrongPassword123!",
            Guid? provisioningRequestId = null) => new(
                provisioningRequestId ?? Guid.NewGuid(),
                Guid.Parse("c772aa29-8b03-4f3d-9e24-06e3c170f208"),
                "proof-test-value",
                "+967777123456",
                password);

        public async Task<IdentityAccountProvisioningResult> ProvisionAsync(IdentityAccountProvisioningRequest request)
        {
            using var scope = _scopeFactory.CreateScope();
            return await scope.ServiceProvider.GetRequiredService<IIdentityAccountProvisioning>()
                .ProvisionAsync(request, CancellationToken.None);
        }

        public async Task<ApplicationUser> FindUserAsync(Guid userId)
        {
            using var scope = _scopeFactory.CreateScope();
            return Assert.IsType<ApplicationUser>(await scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>()
                .FindByIdAsync(userId.ToString()));
        }

        public async Task<bool> CheckPasswordAsync(ApplicationUser user, string password)
        {
            using var scope = _scopeFactory.CreateScope();
            var manager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();
            return await manager.CheckPasswordAsync(user, password);
        }
    }

    public sealed class FakeVerificationProofService : IVerificationProofService
    {
        public bool IsValid { get; set; } = true;
        public bool WasConsumed { get; private set; }
        public int ConsumeCalls { get; private set; }

        public Task<string> GenerateProofAsync(Guid registrationBindingId, string phoneNumberE164, CancellationToken cancellationToken) =>
            Task.FromResult("proof-test-value");

        public Task<VerificationProofValue?> GetCurrentProofAsync(Guid registrationBindingId, CancellationToken cancellationToken) =>
            Task.FromResult<VerificationProofValue?>(null);

        public Task<bool> ValidateProofAsync(string proof, Guid registrationBindingId, string phoneNumberE164, CancellationToken cancellationToken) =>
            Task.FromResult(IsValid && !WasConsumed && proof == "proof-test-value");

        public Task<bool> ConsumeProofAsync(string proof, Guid registrationBindingId, string phoneNumberE164, CancellationToken cancellationToken)
        {
            ConsumeCalls++;
            if (!IsValid || WasConsumed || proof != "proof-test-value") return Task.FromResult(false);
            WasConsumed = true;
            return Task.FromResult(true);
        }
    }
}
