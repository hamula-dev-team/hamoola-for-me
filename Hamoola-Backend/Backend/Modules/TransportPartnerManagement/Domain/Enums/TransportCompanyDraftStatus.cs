namespace Hamoola.TransportPartnerManagement.Domain.Enums;

/// <summary>
/// Lifecycle status of foundation and license drafts:
/// Draft (1), Submitted (2), ActionRequired (3), Approved (4), FinalRejected (5).
/// </summary>
public enum TransportCompanyDraftStatus
{
    Draft = 1,
    Submitted = 2,
    ActionRequired = 3,
    Approved = 4,
    FinalRejected = 5
}

