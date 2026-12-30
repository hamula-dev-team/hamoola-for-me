namespace Hamoola.Modules.Verification.Domain;

/// <summary>
/// Deterministic hierarchical localization keys for the Verification module.
/// </summary>
public static class VerificationErrors
{
    public const string PersonalIdGetMeSuccess = "Verification.PersonalId.GetMe.Success";

    public const string PersonalIdSubmitSuccess = "Verification.PersonalId.Submit.Success";
    public const string PersonalIdSubmitInvalidInput = "Verification.PersonalId.Submit.InvalidInput";
    public const string PersonalIdSubmitInvalidNames = "Verification.PersonalId.Submit.InvalidNames";
    public const string PersonalIdSubmitInvalidNationality = "Verification.PersonalId.Submit.InvalidNationality";
    public const string PersonalIdSubmitInvalidIdNumber = "Verification.PersonalId.Submit.InvalidIdNumber";
    public const string PersonalIdSubmitInvalidDates = "Verification.PersonalId.Submit.InvalidDates";
    public const string PersonalIdSubmitExpiredDocument = "Verification.PersonalId.Submit.ExpiredDocument";
    public const string PersonalIdSubmitMissingDocuments = "Verification.PersonalId.Submit.MissingDocuments";
    public const string PersonalIdSubmitInvalidDocumentPayload = "Verification.PersonalId.Submit.InvalidDocumentPayload";
    public const string PersonalIdSubmitAlreadySubmitted = "Verification.PersonalId.Submit.AlreadySubmitted";
    public const string PersonalIdSubmitLockedForReview = "Verification.PersonalId.Submit.LockedForReview";
    public const string SubmitNoChangesToSubmit = "Verification.Submit.NoChangesToSubmit";
    public const string PersonalIdSubmitAlreadyVerified = "Verification.PersonalId.Submit.AlreadyVerified";
    public const string PersonalIdSubmitDuplicateIdNumber = "Verification.PersonalId.Submit.DuplicateIdNumber";
    public const string PersonalIdSubmitAccountNotActive = "Verification.PersonalId.Submit.AccountNotActive";
    public const string PersonalIdSubmitUnderAge = "Verification.PersonalId.Submit.UnderAge";
    public const string SectionFinalRejected = "Verification.Section.FinalRejected";
    public const string SectionLockedForReview = "Verification.Section.LockedForReview";
    public const string SubmitRateLimited = "Verification.Submit.RateLimited";
    public const string DocumentExpired = "Verification.Document.Expired";

    public const string CompanyGetMeSuccess = "Verification.Company.GetMe.Success";
    public const string CompanySubmitSuccess = "Verification.Company.Submit.Success";
    public const string CompanySubmitPersonalIdRequired = "Verification.Company.Submit.PersonalIdRequired";
    public const string CompanySubmitForbiddenDocument = "Verification.Company.Submit.ForbiddenDocument";

    public const string DriverGetMeSuccess = "Verification.Driver.GetMe.Success";
    public const string DriverSubmitSuccess = "Verification.Driver.Submit.Success";
    public const string DriverSubmitInvalidDriverType = "Verification.Driver.Submit.InvalidDriverType";
    public const string DriverSubmitInvalidLicenseCategory = "Verification.Driver.Submit.InvalidLicenseCategory";

    public const string PartnerGetMeSuccess = "Verification.Partner.GetMe.Success";
    public const string PartnerSubmitSuccess = "Verification.Partner.Submit.Success";
    public const string PartnerSubmitTransportLicenseRequired = "Verification.Partner.Submit.TransportLicenseRequired";

    public const string DocumentsGetNotFound = "Verification.Documents.Get.NotFound";
    public const string DocumentsGetForbidden = "Verification.Documents.Get.Forbidden";

    public const string AdminQueueListSuccess = "Verification.AdminQueue.List.Success";
    public const string AdminQueueSummarySuccess = "Verification.AdminQueue.Summary.Success";
    public const string AdminQueueGetDetailSuccess = "Verification.AdminQueue.GetDetail.Success";
    public const string AdminQueueNotFound = "Verification.AdminQueue.NotFound";
    public const string AdminQueueForbidden = "Verification.AdminQueue.Forbidden";

    public const string AdminQueuePickSuccess = "Verification.AdminQueue.Pick.Success";
    public const string AdminQueuePickAlreadyAssigned = "Verification.AdminQueue.Pick.AlreadyAssigned";
    public const string AdminQueuePickCooldownActive = "Verification.AdminQueue.Pick.CooldownActive";
    public const string AdminQueuePickMaxActiveReached = "Verification.AdminQueue.Pick.MaxActiveReached";
    public const string AdminQueuePickInvalidStatus = "Verification.AdminQueue.Pick.InvalidStatus";
    public const string AdminQueuePickForbidden = "Verification.AdminQueue.Pick.Forbidden";

    public const string AdminQueueNoticeAckSuccess = "Verification.AdminQueue.NoticeAck.Success";

    public const string AdminQueueReturnSuccess = "Verification.AdminQueue.Return.Success";
    public const string AdminQueueReturnAssignmentStale = "Verification.AdminQueue.Return.AssignmentStale";
    public const string AdminQueueReturnForbidden = "Verification.AdminQueue.Return.Forbidden";
    public const string AdminQueueReturnInvalidStatus = "Verification.AdminQueue.Return.InvalidStatus";

    public const string AdminQueueTakeoverSuccess = "Verification.AdminQueue.Takeover.Success";
    public const string AdminQueueTakeoverMaxActiveReached = "Verification.AdminQueue.Takeover.MaxActiveReached";
    public const string AdminQueueTakeoverForbidden = "Verification.AdminQueue.Takeover.Forbidden";
    public const string AdminQueueTakeoverInvalidStatus = "Verification.AdminQueue.Takeover.InvalidStatus";

    public const string AdminQueueCloseSuccess = "Verification.AdminQueue.Close.Success";
    public const string AdminQueueCloseAssignmentStale = "Verification.AdminQueue.Close.AssignmentStale";
    public const string AdminQueueCloseForbidden = "Verification.AdminQueue.Close.Forbidden";
    public const string AdminQueueCloseInvalidStatus = "Verification.AdminQueue.Close.InvalidStatus";

    public const string AdminApproveSuccess = "Verification.AdminApprove.Success";
    public const string AdminApproveInvalidInput = "Verification.AdminApprove.InvalidInput";
    public const string AdminApproveInvalidStatus = "Verification.AdminApprove.InvalidStatus";
    public const string AdminApproveDuplicateIdNumber = "Verification.AdminApprove.DuplicateIdNumber";
    public const string AdminApproveForbidden = "Verification.AdminApprove.Forbidden";
    public const string AdminApproveAssignmentConflict = "Verification.AdminApprove.AssignmentConflict";
    public const string AdminApproveAssignmentStale = "Verification.AdminApprove.AssignmentStale";

    public const string AdminRejectSuccess = "Verification.AdminReject.Success";
    public const string AdminRejectReasonRequired = "Verification.AdminReject.ReasonRequired";
    public const string AdminRejectInvalidReasonCode = "Verification.AdminReject.InvalidReasonCode";
    public const string AdminRejectInvalidRejectType = "Verification.AdminReject.InvalidRejectType";
    public const string AdminRejectInvalidStatus = "Verification.AdminReject.InvalidStatus";
    public const string AdminRejectForbidden = "Verification.AdminReject.Forbidden";
    public const string AdminRejectAssignmentConflict = "Verification.AdminReject.AssignmentConflict";
    public const string AdminRejectAssignmentStale = "Verification.AdminReject.AssignmentStale";

    public const string RejectionReasonsListSuccess = "Verification.RejectionReasons.List.Success";
    public const string RejectionReasonsUpsertSuccess = "Verification.RejectionReasons.Upsert.Success";
    public const string RejectionReasonsNotFound = "Verification.RejectionReasons.NotFound";
    public const string RejectionReasonsInvalidInput = "Verification.RejectionReasons.InvalidInput";
    public const string RejectionReasonsConcurrencyConflict = "Verification.RejectionReasons.ConcurrencyConflict";
}
