using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Xunit;

namespace Hamoola.UserManagement.Tests;

public sealed class UserProfileCreationTests
{
    [Theory]
    [InlineData(UserAccountType.Customer, UserProfileType.Customer)]
    [InlineData(UserAccountType.IndividualMerchant, UserProfileType.IndividualMerchant)]
    [InlineData(UserAccountType.Driver, UserProfileType.Driver)]
    [InlineData(UserAccountType.TransportOffice, UserProfileType.TransportOffice)]
    [InlineData(UserAccountType.TransportCompany, UserProfileType.TransportCompany)]
    public async Task CreateUserProfile_CreatesOneBaseAndMatchingSpecializedProfile(
        UserAccountType accountType,
        UserProfileType expectedType)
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
        Assert.Equal(expectedType, profile.ProfileType);
        Assert.Equal(DateTimeOffset.Parse("2026-11-20T12:00:00Z"), profile.CreatedAtUtc);
        Assert.Equal(expectedType, fixture.GetCreatedSubtype(expectedType, profile.Id));
        Assert.Equal(1, fixture.SubtypeCount(profile.Id));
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
        Assert.Equal(1, fixture.SubtypeCount(first.UserProfileId!.Value));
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
        Assert.Equal(1, fixture.SubtypeCount(first.UserProfileId!.Value));
    }

    [Fact]
    public async Task CreateUserProfile_RejectsUnknownProfileTypeAndInvalidIdentityReference()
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
    public async Task CreateUserProfile_RetryCompletesSpecializedProfileWithoutDuplicatingBase()
    {
        var fixture = new ProfileFixture(failFirstDriverWrite: true);
        var userId = Guid.NewGuid();
        var request = new CreateUserProfileRequest(userId, UserAccountType.Driver, "Test User");

        var failed = await fixture.Service.CreateUserProfileAsync(request, CancellationToken.None);
        var baseAfterFailure = fixture.UserProfiles.FindByUserId(userId);
        var retried = await fixture.Service.CreateUserProfileAsync(request, CancellationToken.None);

        Assert.False(failed.Succeeded);
        Assert.NotNull(baseAfterFailure);
        Assert.True(retried.Succeeded);
        Assert.Equal(baseAfterFailure!.Id, retried.UserProfileId);
        Assert.Single(fixture.Data.UserProfilesByUserId);
        Assert.Equal(1, fixture.SubtypeCount(baseAfterFailure.Id));
    }

    [Fact]
    public async Task ConcurrentRetriesCreateOnlyOneOfEachProfile()
    {
        var fixture = new ProfileFixture();
        var userId = Guid.NewGuid();
        var request = new CreateUserProfileRequest(
            userId, UserAccountType.IndividualMerchant, "Test User");

        var results = await Task.WhenAll(Enumerable.Range(0, 12).Select(_ =>
            fixture.Service.CreateUserProfileAsync(request, CancellationToken.None)));

        Assert.All(results, result => Assert.True(result.Succeeded));
        Assert.Single(fixture.Data.UserProfilesByUserId);
        Assert.Equal(1, fixture.SubtypeCount(results[0].UserProfileId!.Value));
    }

    private sealed class ProfileFixture
    {
        public ProfileFixture(bool failFirstDriverWrite = false)
        {
            Data = new InMemoryProfileData();
            UserProfiles = new InMemoryUserProfileStore(Data);
            var individual = new InMemoryIndividualProfileStore(Data);
            var commercial = new InMemoryCommercialProfileStore(Data);
            IDriverProfileStore driver = new InMemoryDriverProfileStore(Data);
            var office = new InMemoryTransportOfficeProfileStore(Data);
            var company = new InMemoryTransportCompanyProfileStore(Data);
            IProfileTypeResolver resolver = new ProfileTypeResolver();
            if (failFirstDriverWrite)
            {
                driver = new FailOnceDriverProfileStore(driver);
            }

            Service = new UserProfileCreationService(
                UserProfiles, resolver, individual, commercial, driver, office, company, new FixedTimeProvider());
            Individual = individual;
            Commercial = commercial;
            Driver = driver;
            Office = office;
            Company = company;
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

        public UserProfileType? GetCreatedSubtype(UserProfileType type, Guid id) => type switch
        {
            UserProfileType.Customer when Individual.FindByUserProfileId(id) is not null => type,
            UserProfileType.IndividualMerchant when Commercial.FindByUserProfileId(id) is not null => type,
            UserProfileType.Driver when Driver.FindByUserProfileId(id) is not null => type,
            UserProfileType.TransportOffice when Office.FindByUserProfileId(id) is not null => type,
            UserProfileType.TransportCompany when Company.FindByUserProfileId(id) is not null => type,
            _ => null
        };
    }

    private sealed class FailOnceDriverProfileStore(IDriverProfileStore inner) : IDriverProfileStore
    {
        private int _calls;
        public Task<DriverProfile?> FindByUserProfileIdAsync(Guid userProfileId, CancellationToken cancellationToken = default) =>
            inner.FindByUserProfileIdAsync(userProfileId, cancellationToken);
        public Task<bool> TryCreateAsync(DriverProfile profile, CancellationToken cancellationToken = default) =>
            Interlocked.Increment(ref _calls) == 1 ? Task.FromResult(false) : inner.TryCreateAsync(profile, cancellationToken);
        public Task<bool> TryUpdateAsync(DriverProfile profile, CancellationToken cancellationToken = default) =>
            inner.TryUpdateAsync(profile, cancellationToken);

        public DriverProfile? FindByUserProfileId(Guid userProfileId) => inner.FindByUserProfileId(userProfileId);
        public bool TryCreate(DriverProfile profile) =>
            Interlocked.Increment(ref _calls) == 1 ? false : inner.TryCreate(profile);
        public bool TryUpdate(DriverProfile profile) => inner.TryUpdate(profile);
    }

    private sealed class FixedTimeProvider : TimeProvider
    {
        private static readonly DateTimeOffset Now = DateTimeOffset.Parse("2026-11-20T12:00:00Z");
        public override DateTimeOffset GetUtcNow() => Now;
    }
}
