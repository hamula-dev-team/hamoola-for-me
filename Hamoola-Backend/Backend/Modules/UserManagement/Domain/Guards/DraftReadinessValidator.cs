using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Domain.Guards;

public sealed record DraftValidationResult(bool IsValid, string? ErrorCode = null, string? ErrorMessage = null);

/// <summary>
/// Enforces business rules and catalog validations before foundation and license drafts can be submitted.
/// Enforces Foundation Gate (Gate 2: is_foundation_approved must be true before submitting license).
/// </summary>
public static class DraftReadinessValidator
{
    public const string FoundationApprovalRequired = "FOUNDATION_APPROVAL_REQUIRED";
    public const string MissingRequiredFields = "DRAFT_MISSING_REQUIRED_FIELDS";
    public const string InvalidDateRange = "DRAFT_INVALID_DATE_RANGE";
    public const string DocumentExpired = "OFFICIAL_DOCUMENT_EXPIRED";
    public const string MissingDocument = "DRAFT_PRIMARY_DOCUMENT_REQUIRED";
    public const string IndefiniteNotAllowed = "INDEFINITE_LICENSE_NOT_ALLOWED";

    public static List<string> ValidateFoundationDraftReadiness(TransportCompanyFoundationDraft draft)
    {
        var errors = new List<string>();

        if (string.IsNullOrWhiteSpace(draft.CompanyNameAr))
        {
            errors.Add("Arabic company name is required.");
        }

        if (draft.LegalFormId is null || draft.LegalFormId == Guid.Empty)
        {
            errors.Add("Company legal form is required.");
        }

        if (string.IsNullOrWhiteSpace(draft.CommercialRegistrationNumber))
        {
            errors.Add("Commercial registration number is required.");
        }

        if (draft.CommercialRegistrationExpiryDate is null)
        {
            errors.Add("Commercial registration expiry date is required.");
        }

        if (string.IsNullOrWhiteSpace(draft.TaxNumber))
        {
            errors.Add("Tax number is required.");
        }

        if (draft.CommercialRegistrationDocumentId is null || draft.CommercialRegistrationDocumentId == Guid.Empty)
        {
            errors.Add("Commercial registration document is required.");
        }

        return errors;
    }

    public static List<string> ValidateLicenseDraftReadiness(
        TransportCompanyLicenseDraft draft,
        bool isFoundationApproved,
        bool authorityAllowsIndefinite = false)
    {
        var errors = new List<string>();

        if (!isFoundationApproved)
        {
            errors.Add("Company foundation must be administratively approved before license drafts can be submitted.");
        }

        if (string.IsNullOrWhiteSpace(draft.TransportLicenseNumber))
        {
            errors.Add("Transport license number is required.");
        }

        if (draft.TransportLicenseDocumentId is null || draft.TransportLicenseDocumentId == Guid.Empty)
        {
            errors.Add("Primary transport license document is required.");
        }

        if (draft.EffectiveFrom is null)
        {
            errors.Add("EffectiveFrom date is required.");
        }

        if (draft.IsIndefinite)
        {
            if (!authorityAllowsIndefinite)
            {
                errors.Add("The selected issuing authority does not permit indefinite licenses.");
            }

            if (draft.EffectiveTo.HasValue || draft.OfficialDocumentExpiryDate.HasValue)
            {
                errors.Add("EffectiveTo and OfficialDocumentExpiryDate must be empty for indefinite licenses.");
            }
        }
        else
        {
            if (draft.EffectiveTo is null)
            {
                errors.Add("EffectiveTo date is required for non-indefinite licenses.");
            }
            else if (draft.EffectiveFrom.HasValue && draft.EffectiveTo.Value < draft.EffectiveFrom.Value)
            {
                errors.Add("EffectiveTo cannot be earlier than EffectiveFrom.");
            }

            if (draft.OfficialDocumentExpiryDate is null)
            {
                errors.Add("OfficialDocumentExpiryDate is required for non-indefinite licenses.");
            }
            else if (draft.EffectiveTo.HasValue && draft.EffectiveTo.Value > draft.OfficialDocumentExpiryDate.Value)
            {
                errors.Add("EffectiveTo cannot exceed OfficialDocumentExpiryDate.");
            }
        }

        // TC-D3: Expired official documents may still be submitted for administrative review/archival proof;
        // operational eligibility remains blocked whenever effective_to <= official_document_expiry_date < today.
        return errors;
    }

    public static DraftValidationResult ValidateSubmission(
        TransportCompanyLicenseDraft draft,
        bool isFoundationApproved,
        bool authorityAllowsIndefinite = false)
    {
        var errors = ValidateLicenseDraftReadiness(draft, isFoundationApproved, authorityAllowsIndefinite);
        if (errors.Count == 0)
        {
            return new DraftValidationResult(true);
        }

        if (errors.Any(e => e.Contains("foundation must be administratively approved", StringComparison.OrdinalIgnoreCase)))
        {
            return new DraftValidationResult(false, FoundationApprovalRequired, errors[0]);
        }

        if (errors.Any(e => e.Contains("earlier than", StringComparison.OrdinalIgnoreCase)
                         || e.Contains("cannot exceed", StringComparison.OrdinalIgnoreCase)
                         || e.Contains("must be empty", StringComparison.OrdinalIgnoreCase)))
        {
            return new DraftValidationResult(false, InvalidDateRange, errors[0]);
        }

        return new DraftValidationResult(false, MissingRequiredFields, string.Join("; ", errors));
    }
}
