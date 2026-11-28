using Hamoola.UserManagement.Domain.Entities;

namespace Hamoola.UserManagement.Domain.Guards;

/// <summary>
/// Calculates overall account verification status according to the approved matrix (TC-D22).
/// Golden Rule: Account becomes operational when foundation is approved AND at least ONE activity license is approved and currently active.
/// </summary>
public static class AccountVerificationStatusCalculator
{
    public static TransportCompanyAccountVerificationStatus Calculate(
        bool hasPersonalIdentityApproved,
        TransportCompanyFoundationDraft? currentFoundationDraft,
        bool isFoundationApproved,
        IReadOnlyCollection<TransportCompanyLicense> licenses,
        DateOnly today)
    {
        if (!hasPersonalIdentityApproved)
        {
            return TransportCompanyAccountVerificationStatus.PendingIdentity;
        }

        if (!isFoundationApproved)
        {
            if (currentFoundationDraft is null || currentFoundationDraft.DraftStatus == TransportCompanyDraftStatus.Draft)
            {
                return TransportCompanyAccountVerificationStatus.IdentityVerified;
            }

            if (currentFoundationDraft.DraftStatus == TransportCompanyDraftStatus.Submitted)
            {
                return TransportCompanyAccountVerificationStatus.FoundationSubmitted;
            }

            if (currentFoundationDraft.DraftStatus == TransportCompanyDraftStatus.ActionRequired)
            {
                return TransportCompanyAccountVerificationStatus.FoundationActionRequired;
            }

            if (currentFoundationDraft.DraftStatus == TransportCompanyDraftStatus.FinalRejected)
            {
                return TransportCompanyAccountVerificationStatus.RejectedOrDisabled;
            }

            return TransportCompanyAccountVerificationStatus.IdentityVerified;
        }

        // Foundation is approved
        if (licenses.Count == 0)
        {
            return TransportCompanyAccountVerificationStatus.FoundationVerified;
        }

        // Check if at least one license is approved, non-legacy, and operational today
        bool hasActiveOperationalLicense = licenses.Any(l =>
            l.IsCurrent &&
            l.AuthorizationStatus == TransportCompanyAuthorizationStatus.Approved &&
            l.ActiveEffectiveVersion != null &&
            !l.ActiveEffectiveVersion.IsLegacyRecord &&
            l.ActiveEffectiveVersion.EffectiveFrom <= today &&
            (l.ActiveEffectiveVersion.IsIndefinite || l.ActiveEffectiveVersion.EffectiveTo >= today));

        if (hasActiveOperationalLicense)
        {
            return TransportCompanyAccountVerificationStatus.OperationalWithActiveLicense;
        }

        bool hasApprovedLicenses = licenses.Any(l =>
            l.IsCurrent &&
            l.AuthorizationStatus == TransportCompanyAuthorizationStatus.Approved &&
            (l.ActiveEffectiveVersion is null || !l.ActiveEffectiveVersion.IsLegacyRecord));
        if (hasApprovedLicenses)
        {
            // Licenses exist but are either future, suspended, or expired
            return TransportCompanyAccountVerificationStatus.NonOperationalAllLicensesSuspendedOrExpired;
        }

        return TransportCompanyAccountVerificationStatus.FoundationVerified;
    }
}

