namespace Hamoola.Modules.Verification.Application.Abstractions;

public sealed record PersonalIdUpsertFields(
    string FirstName,
    string SecondName,
    string ThirdName,
    string LastName,
    string NationalityCode,
    string IdNumber,
    string IdIssuingAuthority,
    DateOnly IdIssueDate,
    DateOnly IdExpiryDate,
    string PlaceOfBirth,
    DateOnly DateOfBirth);

public sealed record PreparedVerificationDocument(
    string DocumentType,
    string StorageKey,
    string MimeType,
    int FileSizeBytes);

public sealed record SubmitPersonalIdPersistenceOutcome(
    bool Succeeded,
    string? ErrorCode,
    Guid RequestId,
    IReadOnlyList<string> ReplacedOldStorageKeys);

public sealed record CompanyUpsertFields(
    string CompanyRole,
    string EnterpriseName,
    string CommercialRegistrationNumber,
    DateOnly CrExpiryDate,
    string? TransportLicenseNumber,
    DateOnly? TransportLicenseExpiryDate);

public sealed record DriverUpsertFields(
    string DriverType,
    string LicenseNumber,
    string LicenseCategory,
    DateOnly LicenseExpiryDate);

public sealed record SubmitBundlePersistenceOutcome(
    bool Succeeded,
    string? ErrorCode,
    Guid PrimaryRequestId,
    Guid? SecondaryRequestId,
    Guid? SubmissionGroupId,
    IReadOnlyList<string> ReplacedOldStorageKeys);

public interface IVerificationApplicantRepository
{
    Task<MyPersonalIdVerificationDto> GetMyPersonalIdVerificationAsync(
        Guid userId,
        CancellationToken cancellationToken);

    Task<PersonalIdEditEligibility?> GetPersonalIdEditEligibilityAsync(
        Guid userId,
        CancellationToken cancellationToken);

    Task<Guid> FindEditablePersonalIdDraftIdAsync(
        Guid userId,
        CancellationToken cancellationToken);

    Task<SubmitPersonalIdPersistenceOutcome> SaveAndSubmitPersonalIdAsync(
        Guid requestId,
        Guid userId,
        Guid portalAccountId,
        PersonalIdUpsertFields fields,
        IReadOnlyList<PreparedVerificationDocument> uploadedDocuments,
        DateTimeOffset submittedAtUtc,
        CancellationToken cancellationToken);

    Task<MyCompanyVerificationDto> GetMyCompanyVerificationAsync(
        Guid userId,
        Guid portalAccountId,
        bool isPersonalIdVerified,
        CancellationToken cancellationToken);

    Task<SubmitBundlePersistenceOutcome> SaveAndSubmitCompanyAsync(
        Guid userId,
        Guid portalAccountId,
        CompanyUpsertFields fields,
        IReadOnlyList<PreparedVerificationDocument> uploadedDocuments,
        DateTimeOffset submittedAtUtc,
        CancellationToken cancellationToken);

    Task<MyDriverVerificationDto> GetMyDriverVerificationAsync(
        Guid userId,
        Guid portalAccountId,
        bool isAlreadyVerified,
        CancellationToken cancellationToken);

    Task<SubmitBundlePersistenceOutcome> SaveAndSubmitDriverAsync(
        Guid userId,
        Guid portalAccountId,
        bool isAlreadyVerified,
        PersonalIdUpsertFields? idFields,
        DriverUpsertFields driverFields,
        IReadOnlyList<PreparedVerificationDocument> idDocuments,
        IReadOnlyList<PreparedVerificationDocument> driverDocuments,
        DateTimeOffset submittedAtUtc,
        CancellationToken cancellationToken);

    Task<MyPartnerVerificationDto> GetMyPartnerVerificationAsync(
        Guid userId,
        Guid portalAccountId,
        bool isAlreadyVerified,
        CancellationToken cancellationToken);

    Task<SubmitBundlePersistenceOutcome> SaveAndSubmitPartnerAsync(
        Guid userId,
        Guid portalAccountId,
        bool isAlreadyVerified,
        PersonalIdUpsertFields? idFields,
        CompanyUpsertFields companyFields,
        IReadOnlyList<PreparedVerificationDocument> idDocuments,
        IReadOnlyList<PreparedVerificationDocument> companyDocuments,
        DateTimeOffset submittedAtUtc,
        CancellationToken cancellationToken);

    Task<StoredDocumentAccessDto?> GetStoredDocumentForAccessAsync(
        Guid requestId,
        string documentType,
        CancellationToken cancellationToken);
}

public interface IVerificationQueueRepository
{
    Task<(int AvailableCount, int MyActiveCount, int TeamActiveCount, int RejectedCount)> GetAdminQueueCountsAsync(
        Guid callerStaffId,
        bool applyCooldownFilter,
        IReadOnlyCollection<Guid> superAdminStaffIds,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<AdminQueueNoticeDto>> ListPendingStaffNoticesAsync(
        Guid staffId,
        CancellationToken cancellationToken);

    Task AcknowledgeStaffNoticeAsync(
        Guid staffId,
        Guid requestId,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<AdminVerificationRequestRecord>> ListAdminVerificationRequestsAsync(
        string? statusFilter,
        string? requestTypeFilter,
        string? scopeFilter,
        Guid callerStaffId,
        bool canManageQueue,
        IReadOnlyCollection<Guid> superAdminStaffIds,
        CancellationToken cancellationToken);

    Task<AdminVerificationRequestRecord?> GetAdminVerificationRequestByIdAsync(
        Guid requestId,
        CancellationToken cancellationToken);

    Task<QueueOperationOutcome> PickRequestAtomicAsync(
        Guid requestId,
        Guid staffId,
        int timeoutMinutes,
        int maxActiveAssignments,
        bool ignoreMaxLimit,
        CancellationToken cancellationToken);

    Task<QueueOperationOutcome> SaveReviewDraftAtomicAsync(
        Guid requestId,
        Guid staffId,
        int expectedAssignmentVersion,
        IReadOnlyDictionary<string, string>? draftData,
        string? notes,
        CancellationToken cancellationToken);

    Task<QueueOperationOutcome> ReturnRequestToQueueAtomicAsync(
        Guid requestId,
        Guid actorStaffId,
        int? expectedAssignmentVersion,
        IReadOnlyDictionary<string, string>? draftData,
        string? notes,
        bool isVoluntaryClose,
        int cooldownMinutes,
        CancellationToken cancellationToken);

    Task<QueueOperationOutcome> TakeoverRequestAtomicAsync(
        Guid requestId,
        Guid actorStaffId,
        int timeoutMinutes,
        int maxActiveAssignments,
        bool ignoreMaxLimit,
        int cooldownMinutes,
        CancellationToken cancellationToken);

    Task<CloseVerificationOutcome> CloseRequestAtomicAsync(
        Guid requestId,
        Guid actorStaffId,
        string? closureReason,
        int? expectedAssignmentVersion,
        CancellationToken cancellationToken);

    Task<int> ReleaseStaffAssignmentsAsync(
        Guid staffId,
        CancellationToken cancellationToken);
}

public interface IVerificationDecisionRepository
{
    Task<ApproveVerificationOutcome> ApproveRequestAtomicAsync(
        Guid requestId,
        Guid staffId,
        IReadOnlyDictionary<string, string>? verifiedData,
        int? expectedAssignmentVersion,
        CancellationToken cancellationToken);

    Task<RejectVerificationOutcome> RejectRequestAtomicAsync(
        Guid requestId,
        Guid staffId,
        string rejectionReason,
        int? expectedAssignmentVersion,
        CancellationToken cancellationToken);
}
