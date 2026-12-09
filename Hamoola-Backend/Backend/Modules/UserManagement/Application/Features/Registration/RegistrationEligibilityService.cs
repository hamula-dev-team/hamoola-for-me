using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application;

public sealed class RegistrationEligibilityService(RegistrationOptions options) : IRegistrationEligibilityService
{
    public RegistrationEligibilityResult Validate(StartRegistrationRequest request, ClientChannel? channel = null)
    {
        if (request.IdempotencyKey == Guid.Empty)
        {
            return Rejected(RegistrationFailure.InvalidRequest);
        }

        if (!Enum.TryParse<UserAccountType>(request.AccountType, ignoreCase: false, out var accountType) ||
            !Enum.IsDefined(accountType))
        {
            return Rejected(RegistrationFailure.InvalidAccountType);
        }

        if (channel.HasValue)
        {
            if (!channel.Value.IsActiveRegistrationChannel())
            {
                return Rejected(RegistrationFailure.InvalidChannel);
            }

            if (!ChannelAccountTypePolicy.IsAllowed(accountType, channel.Value))
            {
                return Rejected(RegistrationFailure.AccountTypeNotAllowedForChannel);
            }
        }

        var fullName = request.FullName?.Trim();
        if (string.IsNullOrWhiteSpace(fullName))
        {
            return Rejected(RegistrationFailure.InvalidFullName);
        }

        if (!request.TermsAccepted)
        {
            return Rejected(RegistrationFailure.TermsNotAccepted);
        }

        var termsVersion = request.TermsVersion?.Trim();
        if (string.IsNullOrWhiteSpace(termsVersion) ||
            !options.ApprovedTermsVersions.Contains(termsVersion, StringComparer.Ordinal))
        {
            return Rejected(RegistrationFailure.TermsVersionNotApproved);
        }

        return new RegistrationEligibilityResult(true, RegistrationFailure.None, accountType, fullName, channel);
    }

    private static RegistrationEligibilityResult Rejected(RegistrationFailure failure) =>
        new(false, failure, null, null);
}
