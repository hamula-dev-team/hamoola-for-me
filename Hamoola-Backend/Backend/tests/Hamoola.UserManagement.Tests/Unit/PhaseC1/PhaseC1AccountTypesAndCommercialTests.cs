using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Domain.Entities;
using Xunit;

namespace Hamoola.UserManagement.Tests.Unit.PhaseC1;

public sealed class PhaseC1AccountTypesAndCommercialTests
{
    [Fact]
    public void UserAccountType_And_UserProfileType_ShouldContainOnlyTheSixFinalTypes()
    {
        var accountTypes = Enum.GetNames<UserAccountType>();
        var profileTypes = Enum.GetNames<UserProfileType>();

        string[] expected =
        [
            "Customer",
            "IndividualMerchant",
            "CompanyMerchant",
            "Driver",
            "TransportOffice",
            "TransportCompany"
        ];

        Assert.Equal(expected.OrderBy(x => x), accountTypes.OrderBy(x => x));
        Assert.Equal(expected.OrderBy(x => x), profileTypes.OrderBy(x => x));

        Assert.DoesNotContain("Individual", accountTypes);
        Assert.DoesNotContain("Commercial", accountTypes);
        Assert.DoesNotContain("LegacyCommercial", accountTypes);
        Assert.DoesNotContain("PlatformManager", accountTypes);
        Assert.DoesNotContain("Admin", accountTypes);
        Assert.DoesNotContain("SuperAdmin", accountTypes);
    }

    [Fact]
    public void UserProfile_AccountType_ShouldBeImmutableAfterCreation()
    {
        var prop = typeof(UserProfile).GetProperty(nameof(UserProfile.AccountType));
        Assert.NotNull(prop);
        var setMethod = prop!.GetSetMethod(nonPublic: true);
        Assert.NotNull(setMethod);
        // C# init-only setters have IsExternalInit modreq on ReturnParameter
        var modreqs = setMethod!.ReturnParameter.GetRequiredCustomModifiers();
        Assert.Contains(modreqs, t => t.FullName == "System.Runtime.CompilerServices.IsExternalInit");
    }

    [Theory]
    [InlineData(UserAccountType.Customer, ClientChannel.Mobile, true)]
    [InlineData(UserAccountType.IndividualMerchant, ClientChannel.Mobile, true)]
    [InlineData(UserAccountType.Driver, ClientChannel.Mobile, true)]
    [InlineData(UserAccountType.CompanyMerchant, ClientChannel.Mobile, false)]
    [InlineData(UserAccountType.TransportOffice, ClientChannel.Mobile, false)]
    [InlineData(UserAccountType.TransportCompany, ClientChannel.Mobile, false)]
    [InlineData(UserAccountType.CompanyMerchant, ClientChannel.WebPlatform, true)]
    [InlineData(UserAccountType.Customer, ClientChannel.WebPlatform, false)]
    [InlineData(UserAccountType.TransportCompany, ClientChannel.WebPlatform, false)]
    [InlineData(UserAccountType.TransportOffice, ClientChannel.PartnerWeb, true)]
    [InlineData(UserAccountType.TransportCompany, ClientChannel.PartnerWeb, true)]
    [InlineData(UserAccountType.CompanyMerchant, ClientChannel.PartnerWeb, false)]
#pragma warning disable CS0618
    [InlineData(UserAccountType.CompanyMerchant, ClientChannel.CompanyWeb, false)]
    [InlineData(UserAccountType.TransportOffice, ClientChannel.OfficeWeb, false)]
    [InlineData(UserAccountType.TransportCompany, ClientChannel.OfficeWeb, false)]
    [InlineData(UserAccountType.TransportCompany, ClientChannel.TransportCompanyWeb, false)]
    [InlineData(UserAccountType.CompanyMerchant, ClientChannel.TransportCompanyWeb, false)]
#pragma warning restore CS0618
    [InlineData(UserAccountType.Customer, ClientChannel.AdminWeb, false)]
    public void ChannelAccountTypePolicy_ShouldEnforceExactChannelMapping(
        UserAccountType accountType,
        ClientChannel channel,
        bool expectedAllowed)
    {
        Assert.Equal(expectedAllowed, ChannelAccountTypePolicy.IsAllowed(accountType, channel));
    }

    [Fact]
    public void ChannelAccountTypePolicy_ShouldUseActiveChannels_AndRejectHistoricalChannelsInNewRegistrations()
    {
        Assert.Equal(ClientChannel.WebPlatform, ChannelAccountTypePolicy.GetRequiredChannel(UserAccountType.CompanyMerchant));
        Assert.Equal(ClientChannel.PartnerWeb, ChannelAccountTypePolicy.GetRequiredChannel(UserAccountType.TransportCompany));
        Assert.Equal(ClientChannel.PartnerWeb, ChannelAccountTypePolicy.GetRequiredChannel(UserAccountType.TransportOffice));

        var partnerWebTypes = ChannelAccountTypePolicy.GetAllowedAccountTypes(ClientChannel.PartnerWeb);
        Assert.Equal(2, partnerWebTypes.Count);
        Assert.Contains(UserAccountType.TransportOffice, partnerWebTypes);
        Assert.Contains(UserAccountType.TransportCompany, partnerWebTypes);

        Assert.True(ClientChannel.Mobile.IsActiveRegistrationChannel());
        Assert.True(ClientChannel.WebPlatform.IsActiveRegistrationChannel());
        Assert.True(ClientChannel.PartnerWeb.IsActiveRegistrationChannel());
        Assert.True(ClientChannel.AdminWeb.IsActiveRegistrationChannel());
        Assert.Empty(ChannelAccountTypePolicy.GetAllowedAccountTypes(ClientChannel.AdminWeb));

#pragma warning disable CS0618
        Assert.False(ClientChannel.CompanyWeb.IsActiveRegistrationChannel());
        Assert.False(ClientChannel.OfficeWeb.IsActiveRegistrationChannel());
        Assert.False(ClientChannel.TransportCompanyWeb.IsActiveRegistrationChannel());
        Assert.Empty(ChannelAccountTypePolicy.GetAllowedAccountTypes(ClientChannel.CompanyWeb));
        Assert.Empty(ChannelAccountTypePolicy.GetAllowedAccountTypes(ClientChannel.OfficeWeb));
        Assert.Empty(ChannelAccountTypePolicy.GetAllowedAccountTypes(ClientChannel.TransportCompanyWeb));
        Assert.False(ChannelAccountTypePolicy.IsAllowed(UserAccountType.CompanyMerchant, ClientChannel.CompanyWeb));
        Assert.False(ChannelAccountTypePolicy.IsAllowed(UserAccountType.TransportCompany, ClientChannel.OfficeWeb));
        Assert.False(ChannelAccountTypePolicy.IsAllowed(UserAccountType.TransportCompany, ClientChannel.TransportCompanyWeb));

        var service = new RegistrationEligibilityService(new RegistrationOptions { ApprovedTermsVersions = ["v1"] });
        var req = new StartRegistrationRequest(Guid.NewGuid(), "CompanyMerchant", "Test Co", "+967777123456", true, "v1");
        Assert.Equal(RegistrationFailure.InvalidChannel, service.Validate(req, ClientChannel.CompanyWeb).Failure);
#pragma warning restore CS0618
    }

    [Theory]
    [InlineData("Individual")]
    [InlineData("Commercial")]
    [InlineData("LegacyCommercial")]
    [InlineData("PlatformManager")]
    [InlineData("Admin")]
    [InlineData("SuperAdmin")]
    [InlineData("VerificationReviewer")]
    public void RegistrationEligibilityService_ShouldRejectLegacyAndAdminAccountTypes(string accountType)
    {
        var service = new RegistrationEligibilityService(new RegistrationOptions
        {
            ApprovedTermsVersions = ["v1"]
        });

        var result = service.Validate(new StartRegistrationRequest(
            Guid.NewGuid(),
            accountType,
            "Test User",
            "+967770001111",
            true,
            "v1"));

        Assert.False(result.IsEligible);
        Assert.Equal(RegistrationFailure.InvalidAccountType, result.Failure);
    }

    [Fact]
    public void RegistrationEligibilityService_ShouldRejectMismatchedChannel()
    {
        var service = new RegistrationEligibilityService(new RegistrationOptions
        {
            ApprovedTermsVersions = ["v1"]
        });

        var result = service.Validate(new StartRegistrationRequest(
            Guid.NewGuid(),
            "CompanyMerchant",
            "Al-Noor Trading Co",
            "+967770002222",
            true,
            "v1"), ClientChannel.Mobile);

        Assert.False(result.IsEligible);
        Assert.Equal(RegistrationFailure.AccountTypeNotAllowedForChannel, result.Failure);
    }

    [Fact]
    public void UserManagement_ShouldNotDependOnTransportResourcesAssembly()
    {
        var umAssembly = typeof(UserProfile).Assembly;
        var referenced = umAssembly.GetReferencedAssemblies().Select(a => a.Name).ToList();
        Assert.DoesNotContain("Hamoola.TransportResources", referenced);
    }
}

