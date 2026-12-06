namespace Hamoola.MerchantManagement.Application.Features.Commercial;

public static class CompanyDraftDateValidator
{
    public static IReadOnlyList<string> Validate(CompanyMerchantDraftData? data, DateOnly today)
    {
        if (data is null)
        {
            return Array.Empty<string>();
        }

        var errors = new List<string>();

        if (data.RegistrationDate.HasValue && data.RegistrationDate.Value > today)
        {
            errors.Add("RegistrationDate cannot be in the future.");
        }

        if (data.RegistrationDate.HasValue &&
            data.RenewalOrExpiryDate.HasValue &&
            data.RenewalOrExpiryDate.Value < data.RegistrationDate.Value)
        {
            errors.Add("RenewalOrExpiryDate cannot precede RegistrationDate.");
        }

        var rep = data.Representative;
        if (rep is not null)
        {
            if (rep.IssueDate.HasValue && rep.IssueDate.Value > today)
            {
                errors.Add("Representative IssueDate cannot be in the future.");
            }

            var startBoundary = rep.ValidityStartDate ?? rep.IssueDate;
            if (rep.AuthorizationExpiryDate.HasValue &&
                startBoundary.HasValue &&
                rep.AuthorizationExpiryDate.Value < startBoundary.Value)
            {
                errors.Add("Representative AuthorizationExpiryDate cannot precede IssueDate or ValidityStartDate.");
            }
        }

        return errors;
    }
}

