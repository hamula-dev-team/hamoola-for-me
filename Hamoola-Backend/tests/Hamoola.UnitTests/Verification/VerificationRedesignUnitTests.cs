using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Verification.Application.Abstractions;
using Hamoola.Modules.Verification.Application.Features.AdminQueue;
using Hamoola.Modules.Verification.Application.Features.PersonalId;
using Hamoola.Modules.Verification.Domain;
using Hamoola.Modules.Verification.Infrastructure.Persistence;
using Hamoola.Modules.Verification.Infrastructure.Services;
using Npgsql;
using Xunit;

namespace Hamoola.UnitTests.Verification;

public sealed class VerificationRedesignUnitTests
{
    private static readonly Guid StaffId = Guid.Parse("11111111-1111-1111-1111-111111111111");
    private static readonly Guid UserId = Guid.Parse("22222222-2222-2222-2222-222222222222");
    private static readonly Guid PortalAccountId = Guid.Parse("33333333-3333-3333-3333-333333333333");
    private static readonly Guid RequestId = Guid.Parse("44444444-4444-4444-4444-444444444444");

    [Theory]
    [InlineData("VERIFICATION_SECTION_FINAL_REJECTED: final", VerificationErrors.SectionFinalRejected)]
    [InlineData("VERIFICATION_SECTION_LOCKED: locked", VerificationErrors.SectionLockedForReview)]
    [InlineData("VERIFICATION_UNDER_AGE: under 18", VerificationErrors.PersonalIdSubmitUnderAge)]
    [InlineData("VERIFICATION_LOCKED_FOR_REVIEW: under review", VerificationErrors.PersonalIdSubmitLockedForReview)]
    public void ExceptionMapper_MapSubmit_MapsAllLockedCodes(string messageText, string expectedCode)
    {
        var ex = new PostgresException(messageText, "ERROR", "ERROR", "P0001");
        var mapped = VerificationPostgresExceptionMapper.MapSubmit(ex);
        Assert.Equal(expectedCode, mapped);
    }

    [Theory]
    [InlineData("VERIFICATION_INVALID_REJECTION_CODE: bad code", VerificationErrors.AdminRejectInvalidReasonCode)]
    [InlineData("VERIFICATION_INVALID_REJECT_TYPE: bad type", VerificationErrors.AdminRejectInvalidRejectType)]
    [InlineData("VERIFICATION_ASSIGNMENT_STALE: stale", VerificationErrors.AdminRejectAssignmentStale)]
    public void ExceptionMapper_MapReject_MapsAllLockedCodes(string messageText, string expectedCode)
    {
        var ex = new PostgresException(messageText, "ERROR", "ERROR", "P0001");
        var mapped = VerificationPostgresExceptionMapper.MapReject(ex);
        Assert.Equal(expectedCode, mapped);
    }

    [Fact]
    public void ExceptionMapper_MapQueue_MapsStaleAssignment()
    {
        var ex = new PostgresException("VERIFICATION_ASSIGNMENT_STALE: mismatch", "ERROR", "ERROR", "P0001");
        var mapped = VerificationPostgresExceptionMapper.MapQueue(ex, VerificationErrors.AdminQueueReturnInvalidStatus);
        Assert.Equal(VerificationErrors.AdminQueueReturnAssignmentStale, mapped);
    }

    [Theory]
    [InlineData("SUBMITTED", false, true)]
    [InlineData("REJECTED", true, true)]
    [InlineData("APPROVED", false, false)]
    public async Task GetMyPersonalIdVerificationHandler_ReturnsExpectedStateAndDocuments(
        string status,
        bool canEdit,
        bool expectDocuments)
    {
        var docId = Guid.NewGuid();
        var docs = expectDocuments
            ? new List<VerificationDocumentDto>
            {
                new(docId, "ID_FRONT", "image/jpeg", 1024, DateTimeOffset.UtcNow, "PERSONAL_ID",
                    $"/api/v1/verification/documents/{docId}/stream", "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef")
            }
            : new List<VerificationDocumentDto>();

        var repo = new FakeApplicantRepository(
            new MyPersonalIdVerificationDto(
                RequestId,
                status,
                1,
                DateTimeOffset.UtcNow.AddMinutes(-10),
                status == "SUBMITTED" ? null : DateTimeOffset.UtcNow,
                status == "REJECTED" ? "Image blurry" : null,
                IsLockedForReview: status == "SUBMITTED",
                CanEdit: canEdit,
                Draft: new PersonalIdDraftDto("أحمد", "علي", "سالم", "اليافعي", "NATIONAL_ID", "YE", "12345678", "الأحوال", new DateOnly(2022, 1, 1), new DateOnly(2030, 1, 1), "صنعاء", new DateOnly(1995, 1, 1)),
                Documents: docs,
                Sections: null,
                ExpiryStatus: "VALID",
                NextDocumentExpiry: new DateOnly(2030, 1, 1)));

        var handler = new GetMyPersonalIdVerificationHandler(repo, new FakeIdentityReader());
        var result = await handler.HandleAsync(UserId, PortalAccountId, TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.Equal(status, result.Value.Status);
        Assert.Equal(canEdit, result.Value.CanEdit);
        Assert.Equal("VALID", result.Value.ExpiryStatus);
        Assert.Equal(expectDocuments ? 1 : 0, result.Value.Documents.Count);
        if (expectDocuments)
        {
            Assert.Contains("/stream", result.Value.Documents[0].DownloadUrl);
        }
    }

    [Fact]
    public async Task DecideDossierHandler_RejectsInvalidRejectType()
    {
        var queueRepo = new FakeQueueAndDecisionRepository();
        var coordinator = new FakeIdentityCoordinator();
        var notifier = new FakeVerificationUserNotifier();
        var handler = new DecideDossierHandler(queueRepo, queueRepo, coordinator, userNotifier: notifier);

        var res = await handler.HandleAsync(
            new DecideDossierCommand(
                RequestId,
                StaffId,
                [new AdminSectionDecisionInput("PERSONAL_ID", "REJECT", "Blurry", "IMAGE_BLURRY", "INVALID_TYPE")],
                AssignmentVersion: 1),
            TestContext.Current.CancellationToken);

        Assert.True(res.IsFailure);
        Assert.Equal(ErrorKind.Validation, res.Error.Kind);
        Assert.Equal(VerificationErrors.AdminRejectInvalidRejectType, res.Error.Code);
        Assert.Null(notifier.LastPayload);
    }

    [Fact]
    public async Task DecideDossierHandler_ApprovesPersonalId_SyncsFullName_AndNotifiesUser()
    {
        var queueRepo = new FakeQueueAndDecisionRepository();
        var coordinator = new FakeIdentityCoordinator();
        var notifier = new FakeVerificationUserNotifier();
        var handler = new DecideDossierHandler(queueRepo, queueRepo, coordinator, userNotifier: notifier);

        var res = await handler.HandleAsync(
            new DecideDossierCommand(
                RequestId,
                StaffId,
                [new AdminSectionDecisionInput("PERSONAL_ID", "APPROVE")],
                AssignmentVersion: 1),
            TestContext.Current.CancellationToken);

        Assert.True(res.IsSuccess);
        Assert.Equal("أحمد", coordinator.SyncedFirstName);
        Assert.NotNull(notifier.LastPayload);
        Assert.Equal("DOSSIER_APPROVED", notifier.LastPayload!.EventType);
        Assert.Equal(UserId, notifier.LastPayload.UserId);
        Assert.Equal(PortalAccountId, notifier.LastPayload.PortalAccountId);
    }

    [Fact]
    public async Task DecideDossierHandler_FinalRejectsSection_EmitsFinalRejectedNotification()
    {
        var queueRepo = new FakeQueueAndDecisionRepository();
        var coordinator = new FakeIdentityCoordinator();
        var notifier = new FakeVerificationUserNotifier();
        var handler = new DecideDossierHandler(queueRepo, queueRepo, coordinator, userNotifier: notifier);

        var res = await handler.HandleAsync(
            new DecideDossierCommand(
                RequestId,
                StaffId,
                [new AdminSectionDecisionInput("PERSONAL_ID", "REJECT", "Forgery suspected", "FORGERY_SUSPECTED", "FINAL")],
                AssignmentVersion: 1),
            TestContext.Current.CancellationToken);

        Assert.True(res.IsSuccess);
        Assert.Null(coordinator.SyncedFirstName);
        Assert.NotNull(notifier.LastPayload);
        Assert.Equal("DOSSIER_FINAL_REJECTED", notifier.LastPayload!.EventType);
        Assert.Equal("FORGERY_SUSPECTED", notifier.LastPayload.RejectionCode);
        Assert.Equal("FINAL", notifier.LastPayload.RejectType);
    }

    [Fact]
    public async Task RateLimiter_BlocksAfterFiveAttempts_AndReturnsRetryAfter()
    {
        var now = new DateTimeOffset(2026, 12, 27, 12, 0, 0, TimeSpan.Zero);
        var limiter = new VerificationSubmitRateLimiter(new FixedTimeProvider(now));

        for (var i = 0; i < 5; i++)
        {
            Assert.True(limiter.TryAcquire(PortalAccountId, out _));
        }

        Assert.False(limiter.TryAcquire(PortalAccountId, out var retryAfter));
        Assert.True(retryAfter > 0);
    }

    [Fact]
    public async Task OperationalEligibilityReader_DefaultPermissive_ReturnsNotExpired()
    {
        var reader = new PermissiveVerificationOperationalEligibilityReader();
        var snapshot = await reader.CheckOperationalEligibilityAsync(PortalAccountId, TestContext.Current.CancellationToken);
        Assert.False(snapshot.HasExpiredMandatoryDocument);
    }

    private sealed class FixedTimeProvider(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }

    private sealed class FakeVerificationUserNotifier : IVerificationUserNotifier
    {
        public VerificationUserNotificationPayload? LastPayload { get; private set; }

        public Task NotifyAsync(VerificationUserNotificationPayload payload, CancellationToken cancellationToken)
        {
            LastPayload = payload;
            return Task.CompletedTask;
        }
    }

    private sealed class FakeIdentityCoordinator : IUserIdentityCoordinator
    {
        public string? SyncedFirstName { get; private set; }

        public Task SyncVerifiedFullNameAsync(Guid userId, string firstName, string secondName, string thirdName, string lastName, CancellationToken cancellationToken)
        {
            SyncedFirstName = firstName;
            return Task.CompletedTask;
        }

        public Task MarkPortalAccountUnderReviewAsync(Guid portalAccountId, CancellationToken cancellationToken, string? accountType = null)
            => Task.CompletedTask;
    }

    private sealed class FakeIdentityReader : IIdentityReader
    {
        public Task<IdentityUserSummary?> GetUserSummaryAsync(Guid userId, CancellationToken cancellationToken)
            => Task.FromResult<IdentityUserSummary?>(new IdentityUserSummary(
                userId, "HML-001", "+967", "771234567", "SHIPPER", "ACTIVE", "أحمد", "علي", "سالم", "اليافعي", true, "ar"));

        public Task<IReadOnlyDictionary<Guid, IdentityUserSummary>> GetUserSummariesByIdsAsync(IReadOnlyCollection<Guid> userIds, CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyDictionary<Guid, IdentityUserSummary>>(new Dictionary<Guid, IdentityUserSummary>());

        public Task<IdentityPortalAccountSummary?> GetPortalAccountSummaryAsync(Guid portalAccountId, CancellationToken cancellationToken)
            => Task.FromResult<IdentityPortalAccountSummary?>(new IdentityPortalAccountSummary(
                portalAccountId, UserId, "SHIPPER_WEB", "SHIPPER_INDIVIDUAL", "UNDER_REVIEW", "ACTIVE", null));

        public Task<bool> IsActiveTransactionalPortalAsync(string portalCode, CancellationToken cancellationToken) => Task.FromResult(true);
        public Task<bool> IsActiveNationalityAsync(string nationalityCode, CancellationToken cancellationToken) => Task.FromResult(true);
    }

    private sealed class FakeApplicantRepository(MyPersonalIdVerificationDto dto) : IVerificationApplicantRepository
    {
        public Task<MyPersonalIdVerificationDto> GetMyPersonalIdVerificationAsync(Guid userId, Guid portalAccountId, CancellationToken cancellationToken)
            => Task.FromResult(dto);

        public Task<PersonalIdEditEligibility?> GetPersonalIdEditEligibilityAsync(Guid userId, CancellationToken cancellationToken)
            => Task.FromResult<PersonalIdEditEligibility?>(null);

        public Task<Guid> FindEditablePersonalIdDraftIdAsync(Guid userId, CancellationToken cancellationToken)
            => Task.FromResult(RequestId);

        public Task<SubmitPersonalIdPersistenceOutcome> SaveAndSubmitPersonalIdAsync(Guid requestId, Guid userId, Guid portalAccountId, PersonalIdUpsertFields fields, IReadOnlyList<PreparedVerificationDocument> uploadedDocuments, DateTimeOffset submittedAtUtc, CancellationToken cancellationToken)
            => Task.FromResult(new SubmitPersonalIdPersistenceOutcome(true, null, requestId, []));

        public Task<MyCompanyVerificationDto> GetMyCompanyVerificationAsync(Guid userId, Guid portalAccountId, bool isPersonalIdVerified, CancellationToken cancellationToken)
            => throw new NotImplementedException();

        public Task<SubmitBundlePersistenceOutcome> SaveAndSubmitCompanyAsync(Guid userId, Guid portalAccountId, CompanyUpsertFields fields, IReadOnlyList<PreparedVerificationDocument> uploadedDocuments, DateTimeOffset submittedAtUtc, CancellationToken cancellationToken)
            => throw new NotImplementedException();

        public Task<MyDriverVerificationDto> GetMyDriverVerificationAsync(Guid userId, Guid portalAccountId, bool isAlreadyVerified, CancellationToken cancellationToken)
            => throw new NotImplementedException();

        public Task<SubmitBundlePersistenceOutcome> SaveAndSubmitDriverAsync(Guid userId, Guid portalAccountId, bool isAlreadyVerified, PersonalIdUpsertFields? idFields, DriverUpsertFields driverFields, IReadOnlyList<PreparedVerificationDocument> idDocuments, IReadOnlyList<PreparedVerificationDocument> driverDocuments, DateTimeOffset submittedAtUtc, CancellationToken cancellationToken)
            => throw new NotImplementedException();

        public Task<MyPartnerVerificationDto> GetMyPartnerVerificationAsync(Guid userId, Guid portalAccountId, bool isAlreadyVerified, CancellationToken cancellationToken)
            => throw new NotImplementedException();

        public Task<SubmitBundlePersistenceOutcome> SaveAndSubmitPartnerAsync(Guid userId, Guid portalAccountId, bool isAlreadyVerified, PersonalIdUpsertFields? idFields, CompanyUpsertFields companyFields, IReadOnlyList<PreparedVerificationDocument> idDocuments, IReadOnlyList<PreparedVerificationDocument> companyDocuments, DateTimeOffset submittedAtUtc, CancellationToken cancellationToken)
            => throw new NotImplementedException();

        public Task<StoredDocumentAccessDto?> GetStoredDocumentForAccessAsync(Guid requestId, string documentType, CancellationToken cancellationToken)
            => Task.FromResult<StoredDocumentAccessDto?>(null);

        public Task<StoredDocumentAccessDto?> GetStoredDocumentByIdAsync(Guid attachmentId, CancellationToken cancellationToken)
            => Task.FromResult<StoredDocumentAccessDto?>(null);
    }

    private sealed class FakeQueueAndDecisionRepository : IVerificationQueueRepository, IVerificationDecisionRepository
    {
        public Task<AdminVerificationRequestRecord?> GetAdminVerificationRequestByIdAsync(Guid requestId, CancellationToken cancellationToken)
            => Task.FromResult<AdminVerificationRequestRecord?>(new AdminVerificationRequestRecord(
                RequestId, UserId, PortalAccountId, "DOSSIER", null, 1, "SUBMITTED",
                DateTimeOffset.UtcNow.AddMinutes(-10), null, null, null, StaffId,
                DateTimeOffset.UtcNow.AddMinutes(-2), DateTimeOffset.UtcNow.AddMinutes(18), 1,
                new Dictionary<string, string>
                {
                    ["first_name"] = "أحمد",
                    ["second_name"] = "علي",
                    ["third_name"] = "سالم",
                    ["last_name"] = "اليافعي"
                },
                []));

        public Task<DecideDossierOutcome> DecideDossierAtomicAsync(
            Guid requestId, Guid staffId, IReadOnlyList<AdminSectionDecisionInput> sectionDecisions,
            int? expectedAssignmentVersion, CancellationToken cancellationToken)
        {
            var hasReject = sectionDecisions.Any(d => d.Decision is "REJECT" or "REJECTED");
            var dossierStatus = hasReject ? "REJECTED" : "APPROVED";
            var accountStatus = hasReject ? "REJECTED" : "VERIFIED";
            return Task.FromResult(new DecideDossierOutcome(true, null, requestId, dossierStatus, accountStatus, Guid.NewGuid(), null, null, null, null));
        }

        public Task<(int AvailableCount, int MyActiveCount, int TeamActiveCount, int RejectedCount)> GetAdminQueueCountsAsync(Guid callerStaffId, bool applyCooldownFilter, IReadOnlyCollection<Guid> superAdminStaffIds, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<IReadOnlyList<AdminQueueNoticeDto>> ListPendingStaffNoticesAsync(Guid staffId, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task AcknowledgeStaffNoticeAsync(Guid staffId, Guid requestId, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<(IReadOnlyList<AdminVerificationRequestRecord> Items, int TotalCount)> ListAdminVerificationRequestsAsync(string? statusFilter, string? requestTypeFilter, string? scopeFilter, string? pathwayFilter, Guid callerStaffId, bool canManageQueue, IReadOnlyCollection<Guid> superAdminStaffIds, int page, int pageSize, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<QueueOperationOutcome> PickRequestAtomicAsync(Guid requestId, Guid staffId, int timeoutMinutes, int maxActiveAssignments, bool ignoreMaxLimit, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<QueueOperationOutcome> ReturnRequestToQueueAtomicAsync(Guid requestId, Guid actorStaffId, int? expectedAssignmentVersion, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<QueueOperationOutcome> TakeoverRequestAtomicAsync(Guid requestId, Guid actorStaffId, int timeoutMinutes, int maxActiveAssignments, bool ignoreMaxLimit, int cooldownMinutes, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<CloseVerificationOutcome> CloseRequestAtomicAsync(Guid requestId, Guid actorStaffId, string? closureReason, int? expectedAssignmentVersion, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<int> ReleaseStaffAssignmentsAsync(Guid staffId, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<IReadOnlyList<RejectionReasonDto>> ListRejectionReasonsAsync(bool activeOnly, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<RejectionReasonDto?> UpsertRejectionReasonAsync(UpsertRejectionReasonRequest request, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<(IReadOnlyList<VerificationAuditEventDto> Items, int TotalCount)> ListAuditEventsAsync(Guid requestId, int page, int pageSize, CancellationToken cancellationToken) => throw new NotImplementedException();
    }
}
