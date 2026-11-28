namespace Hamoola.Administration.Domain.Enums;

public enum VerificationCaseStatus
{
    Open,
    Claimed,
    Completed,
    RejectedWaitingAction,
    Reopened
}

public enum VerificationClaimStatus
{
    Active,
    Renewed,
    Released,
    Expired,
    ForceReleased
}

public enum VerificationDecisionType
{
    IdentityApproved,
    IdentityRejected
}

public enum VerificationProcessingStatus
{
    PendingPromotion,
    Completed,
    PromotionFailed,
    PendingDraftReopen,
    DraftReopenFailed,
    RetryingUnderAdminOverride
}

public enum RejectionTargetType
{
    Document,
    Field,
    GeneralClarification
}

public enum DocumentAuditStatus
{
    PendingReview,
    Accepted,
    Rejected,
    RequiresResubmissionOrClarification
}

public enum AdminOverrideType
{
    CaseReopening,
    ForceReleaseClaim,
    StuckProcessingRecovery
}

