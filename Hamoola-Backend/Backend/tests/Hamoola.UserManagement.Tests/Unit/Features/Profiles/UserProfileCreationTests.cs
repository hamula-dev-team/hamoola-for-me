using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Xunit;

namespace Hamoola.UserManagement.Tests;

public sealed class UserProfileCreationTests
{
    [Theory]
    [InlineData(UserAccountType.Customer)]
    [InlineData(UserAccountType.IndividualMerchant)]
    [InlineData(UserAccountType.Driver)]
    [InlineData(UserAccountType.TransportOffice)]
    [InlineData(UserAccountType.TransportCompany)]
    public async Task CreateUserProfile_CreatesOnlyOneBaseProfile_WithoutSpecializedSubtype(
        UserAccountType accountType)
    {
        var fixture = new ProfileFixture();
        var userId = Guid.NewGuid();

        var result = await fixture.Service.CreateUserProfileAsync(
            new CreateUserProfileRequest(userId, accountType, "  Test User  "), CancellationToken.None);

        Assert.True(result.Succeeded);
        var profile = fixture.UserProfiles.FindByUserId(userId);
        Assert.NotNull(profile);
        Assert.Equal(result.UserProfileId, profile!.Id);
        Assert.Equal("Test User", profile.FullName);
        Assert.Equal(accountType, profile.AccountType);
        Assert.Equal(DateTimeOffset.Parse("2026-11-20T12:00:00Z"), profile.CreatedAtUtc);
        Assert.Equal(0, fixture.SubtypeCount(profile.Id));
    }

    [Fact]
    public async Task CreateUserProfile_IsIdempotentForSameUserAndRequest()
    {
        var fixture = new ProfileFixture();
        var request = new CreateUserProfileRequest(Guid.NewGuid(), UserAccountType.Driver, "Test User");

        var first = await fixture.Service.CreateUserProfileAsync(request, CancellationToken.None);
        var retry = await fixture.Service.CreateUserProfileAsync(request, CancellationToken.None);

        Assert.True(first.Succeeded);
        Assert.True(retry.Succeeded);
        Assert.Equal(first.UserProfileId, retry.UserProfileId);
        Assert.Single(fixture.Data.UserProfilesByUserId);
        Assert.Equal(0, fixture.SubtypeCount(first.UserProfileId!.Value));
    }

    [Fact]
    public async Task CreateUserProfile_RejectsDifferentTypeOrNameForExistingUser()
    {
        var fixture = new ProfileFixture();
        var userId = Guid.NewGuid();
        var first = await fixture.Service.CreateUserProfileAsync(
            new CreateUserProfileRequest(userId, UserAccountType.Driver, "Test User"), CancellationToken.None);

        var wrongType = await fixture.Service.CreateUserProfileAsync(
            new CreateUserProfileRequest(userId, UserAccountType.TransportOffice, "Test User"), CancellationToken.None);
        var wrongName = await fixture.Service.CreateUserProfileAsync(
            new CreateUserProfileRequest(userId, UserAccountType.Driver, "Other Name"), CancellationToken.None);

        Assert.True(first.Succeeded);
        Assert.False(wrongType.Succeeded);
        Assert.False(wrongName.Succeeded);
        Assert.Equal(0, fixture.SubtypeCount(first.UserProfileId!.Value));
    }

    [Fact]
    public async Task CreateUserProfile_RejectsUnknownAccountTypeAndInvalidIdentityReference()
    {
        var fixture = new ProfileFixture();

        var unknown = await fixture.Service.CreateUserProfileAsync(
            new CreateUserProfileRequest(Guid.NewGuid(), (UserAccountType)99, "Test User"),
            CancellationToken.None);
        var missingIdentity = await fixture.Service.CreateUserProfileAsync(
            new CreateUserProfileRequest(Guid.Empty, UserAccountType.Driver, "Test User"),
            CancellationToken.None);

        Assert.Equal(RegistrationFailure.ProfileCreationFailed, unknown.Failure);
        Assert.Equal(RegistrationFailure.ProfileCreationFailed, missingIdentity.Failure);
        Assert.Empty(fixture.Data.UserProfilesByUserId);
    }

    [Fact]
    public async Task CreateUserProfile_RetryRecoversAfterTransientFailureWithoutDuplicatingBase()
    {
        var fixture = new ProfileFixture(failFirstUserProfileWrite: true);
        var userId = Guid.NewGuid();
        var request = new CreateUserProfileRequest(userId, UserAccountType.Driver, "Test User");

        var failed = await fixture.Service.CreateUserProfileAsync(request, CancellationToken.None);
        var retried = await fixture.Service.CreateUserProfileAsync(request, CancellationToken.None);

        Assert.False(failed.Succeeded);
        Assert.True(retried.Succeeded);
        Assert.Single(fixture.Data.UserProfilesByUserId);
        Assert.Equal(0, fixture.SubtypeCount(retried.UserProfileId!.Value));
    }

    [Fact]
    public async Task ConcurrentRetriesCreateOnlyOneBaseProfile()
    {
        var fixture = new ProfileFixture();
        var userId = Guid.NewGuid();
        var request = new CreateUserProfileRequest(
            userId, UserAccountType.IndividualMerchant, "Test User");

        var results = await Task.WhenAll(Enumerable.Range(0, 12).Select(_ =>
            fixture.Service.CreateUserProfileAsync(request, CancellationToken.None)));

        Assert.All(results, result => Assert.True(result.Succeeded));
        Assert.Single(fixture.Data.UserProfilesByUserId);
        Assert.Equal(0, fixture.SubtypeCount(results[0].UserProfileId!.Value));
    }

    private sealed class ProfileFixture
    {
        public ProfileFixture(bool failFirstUserProfileWrite = false)
        {
            Data = new InMemoryProfileData();
            UserProfiles = new InMemoryUserProfileStore(Data);
            IUserProfileStore store = failFirstUserProfileWrite
                ? new FailOnceUserProfileStore(UserProfiles)
                : UserProfiles;
            Individual = new InMemoryIndividualProfileStore(Data);
            Commercial = new InMemoryCommercialProfileStore(Data);
            Driver = new InMemoryDriverProfileStore(Data);
            Office = new InMemoryTransportOfficeProfileStore(Data);
            Company = new InMemoryTransportCompanyProfileStore(Data);

            Service = new UserProfileCreationService(store, new FixedTimeProvider());
        }

        public InMemoryProfileData Data { get; }
        public InMemoryUserProfileStore UserProfiles { get; }
        public IUserProfileCreationService Service { get; }
        private IIndividualProfileStore Individual { get; }
        private ICommercialProfileStore Commercial { get; }
        private IDriverProfileStore Driver { get; }
        private ITransportOfficeProfileStore Office { get; }
        private ITransportCompanyProfileStore Company { get; }

        public int SubtypeCount(Guid id) =>
            (Individual.FindByUserProfileId(id) is not null ? 1 : 0) +
            (Commercial.FindByUserProfileId(id) is not null ? 1 : 0) +
            (Driver.FindByUserProfileId(id) is not null ? 1 : 0) +
            (Office.FindByUserProfileId(id) is not null ? 1 : 0) +
            (Company.FindByUserProfileId(id) is not null ? 1 : 0);
    }

    private sealed class FailOnceUserProfileStore(IUserProfileStore inner) : IUserProfileStore
    {
        private int _calls;
        public ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken) =>
            inner.AcquireLockAsync(cancellationToken);

        public Task<UserProfile?> FindByUserIdAsync(Guid userId, CancellationToken cancellationToken = default) =>
            inner.FindByUserIdAsync(userId, cancellationToken);

        public Task<bool> TryCreateAsync(UserProfile profile, CancellationToken cancellationToken = default)
        {
            if (Interlocked.Increment(ref _calls) == 1)
            {
                throw new InvalidOperationException("Transient store write failure.");
            }

            return inner.TryCreateAsync(profile, cancellationToken);
        }
    }

    private sealed class FixedTimeProvider : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => DateTimeOffset.Parse("2026-11-20T12:00:00Z");
    }
}
