namespace Hamoola.TransportPartnerManagement.Application.Features.TransportOffices;

public static class TransportOfficeDateValidator
{
    public static IReadOnlyList<string> ValidateFoundationDates(TransportOfficeFoundationDraftData? data, DateOnly today)
    {
        if (data is null) return [];
        var errors = new List<string>();

        if (data.CommercialRegistrationDate.HasValue && data.CommercialRegistrationDate.Value > today)
        {
            errors.Add("CommercialRegistrationDate cannot be in the future.");
        }

        if (data.CommercialRegistrationDate.HasValue &&
            data.CommercialRenewalOrExpiryDate.HasValue &&
            data.CommercialRenewalOrExpiryDate.Value < data.CommercialRegistrationDate.Value)
        {
            errors.Add("CommercialRenewalOrExpiryDate cannot precede CommercialRegistrationDate.");
        }

        if (data.FormationDate.HasValue && data.FormationDate.Value > today)
        {
            errors.Add("FormationDate cannot be in the future.");
        }

        if (data.AuthorizationIssueDate.HasValue && data.AuthorizationIssueDate.Value > today)
        {
            errors.Add("AuthorizationIssueDate cannot be in the future.");
        }

        if (data.AuthorizationIssueDate.HasValue &&
            data.AuthorizationExpiryDate.HasValue &&
            data.AuthorizationExpiryDate.Value < data.AuthorizationIssueDate.Value)
        {
            errors.Add("AuthorizationExpiryDate cannot precede AuthorizationIssueDate.");
        }

        return errors;
    }

    public static IReadOnlyList<string> ValidateLicenseDates(TransportOfficeLicenseDraftData? data, DateOnly today)
    {
        if (data is null) return [];
        var errors = new List<string>();

        if (data.LicenseIssueDate.HasValue && data.LicenseIssueDate.Value > today)
        {
            errors.Add("LicenseIssueDate cannot be in the future.");
        }

        if (data.LicenseIssueDate.HasValue &&
            data.LicenseExpiryDate.HasValue &&
            data.LicenseExpiryDate.Value < data.LicenseIssueDate.Value)
        {
            errors.Add("LicenseExpiryDate cannot precede LicenseIssueDate.");
        }

        return errors;
    }
}

