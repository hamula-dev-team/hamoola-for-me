using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Application;

public sealed class RegistrationEligibilityService(RegistrationOptions options) : IRegistrationEligibilityService
{
    public RegistrationEligibilityResult Validate(StartRegistrationRequest request)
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

        RequesterProfileType? requesterProfileType = null;
        if (accountType == UserAccountType.ServiceRequester)
        {
            if (!Enum.TryParse<RequesterProfileType>(request.RequesterProfileType, ignoreCase: false, out var parsedType) ||
                !Enum.IsDefined(parsedType))
            {
                return Rejected(RegistrationFailure.InvalidRequesterProfileType);
            }

            requesterProfileType = parsedType;
        }
        else if (!string.IsNullOrWhiteSpace(request.RequesterProfileType))
        {
            return Rejected(RegistrationFailure.InvalidRequesterProfileType);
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

        return new RegistrationEligibilityResult(true, RegistrationFailure.None, accountType, requesterProfileType, fullName);
    }

    private static RegistrationEligibilityResult Rejected(RegistrationFailure failure) =>
        new(false, failure, null, null, null);
}
