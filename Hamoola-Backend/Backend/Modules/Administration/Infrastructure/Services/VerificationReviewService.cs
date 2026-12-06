using Hamoola.Administration.Application.DTOs;
using Hamoola.Administration.Application.Interfaces;
using Hamoola.Administration.Domain.Entities;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace Hamoola.Administration.Infrastructure.Services;

public sealed class VerificationReviewService : IVerificationReviewService
{
    private readonly AdministrationDbContext _dbContext;
    private readonly IVerificationSnapshotReader _snapshotReader;
    private readonly IVehicleSnapshotReader? _vehicleSnapshotReader;
    private readonly ILogger<VerificationReviewService> _logger;

    public VerificationReviewService(
        AdministrationDbContext dbContext,
        IVerificationSnapshotReader snapshotReader,
        ILogger<VerificationReviewService> logger,
        IVehicleSnapshotReader? vehicleSnapshotReader = null)
    {
        _dbContext = dbContext;
        _snapshotReader = snapshotReader;
        _logger = logger;
        _vehicleSnapshotReader = vehicleSnapshotReader;
    }

    public async Task<VerificationCaseDetailDto> GetCaseDetailsAsync(
        Guid caseId,
        Guid claimId,
        Guid reviewerId,
        CancellationToken cancellationToken = default)
    {
        var vCase = await ValidateActiveClaimAsync(caseId, claimId, reviewerId, cancellationToken);

        var snapshot = IsVehicleCase(vCase)
            ? await RequireVehicleSnapshotReader().GetSnapshotDetailsAsync(vCase.SnapshotId, cancellationToken)
            : await _snapshotReader.GetSnapshotDetailsAsync(vCase.SnapshotId, cancellationToken);

        if (snapshot is null)
        {
            throw new InvalidOperationException($"Snapshot {vCase.SnapshotId} could not be retrieved.");
        }

        var audits = await _dbContext.DocumentAuditRecords
            .AsNoTracking()
            .Where(a => a.CaseId == caseId)
            .ToDictionaryAsync(a => a.DocumentId, cancellationToken);

        var docAuditList = snapshot.Documents.Select(doc =>
        {
            if (audits.TryGetValue(doc.DocumentId, out var audit))
            {
                return new DocumentAuditItemDto(
                    doc.DocumentId,
                    doc.DocumentType,
                    doc.FileName,
                    doc.MimeType,
                    doc.FileSizeBytes,
                    doc.Sha256Hash,
                    doc.ExpiryDate,
                    audit.Status,
                    audit.ReasonCode,
                    audit.ReviewerNotes,
                    audit.AuditedAtUtc,
                    audit.ReviewerId);
            }

            return new DocumentAuditItemDto(
                doc.DocumentId,
                doc.DocumentType,
                doc.FileName,
                doc.MimeType,
                doc.FileSizeBytes,
                doc.Sha256Hash,
                doc.ExpiryDate,
                DocumentAuditStatus.PendingReview,
                null,
                null,
                null,
                null);
        }).ToList();

        var activeClaim = vCase.Claims.FirstOrDefault(c => c.Id == claimId);

        return new VerificationCaseDetailDto(
            vCase.Id,
            vCase.VerificationRequestId,
            vCase.UserId,
            vCase.UserProfileId,
            vCase.SnapshotId,
            vCase.AccountType,
            vCase.SubmissionNumber,
            vCase.FullName,
            vCase.PhoneNumber,
            vCase.Status,
            vCase.ActiveClaimId,
            activeClaim?.ReviewerName,
            activeClaim?.ExpiresAtUtc,
            true,
            vCase.SubmissionNumber > 1,
            vCase.SubmittedAtUtc,
            vCase.CreatedAtUtc,
            vCase.LastReopenedAtUtc,
            vCase.ReopenCount,
            snapshot,
            docAuditList,
            vCase.DraftSubjectType);
    }

    public async Task<VerificationDocumentStreamContractDto> PreviewDocumentStreamAsync(
        Guid caseId,
        Guid documentId,
        Guid claimId,
        Guid reviewerId,
        CancellationToken cancellationToken = default)
    {
        var vCase = await ValidateActiveClaimAsync(caseId, claimId, reviewerId, cancellationToken);

        var streamResult = IsVehicleCase(vCase)
            ? await RequireVehicleSnapshotReader().OpenSnapshotDocumentStreamAsync(vCase.SnapshotId, documentId, cancellationToken)
            : await _snapshotReader.OpenSnapshotDocumentStreamAsync(vCase.SnapshotId, documentId, cancellationToken);
        if (streamResult is null)
        {
            throw new KeyNotFoundException($"Document {documentId} not found in snapshot {vCase.SnapshotId}.");
        }

        _dbContext.AdminAuditLogs.Add(new AdminAuditLog
        {
            Id = Guid.NewGuid(),
            PerformedByUserId = reviewerId,
            PerformedByRole = "VerificationReviewer",
            Action = "VerificationDocumentPreviewed",
            TargetType = "VerificationDocument",
            TargetId = documentId.ToString(),
            Details = $"Reviewer previewed document {documentId} ({streamResult.FileName}) for case {caseId}",
            IpAddress = "internal",
            Severity = AdminAuditSeverity.Info,
            TimestampUtc = DateTimeOffset.UtcNow
        });

        await _dbContext.SaveChangesAsync(cancellationToken);

        return streamResult;
    }

    public async Task<DocumentAuditRecordDto> ReviewDocumentAsync(
        Guid caseId,
        Guid documentId,
        Guid claimId,
        Guid reviewerId,
        ReviewDocumentRequest request,
        CancellationToken cancellationToken = default)
    {
        var vCase = await ValidateActiveClaimAsync(caseId, claimId, reviewerId, cancellationToken);

        if (request.Status is DocumentAuditStatus.Rejected or DocumentAuditStatus.RequiresResubmissionOrClarification)
        {
            if (string.IsNullOrWhiteSpace(request.ReasonCode))
            {
                throw new ArgumentException("ReasonCode is required when rejecting or requiring resubmission of a document.");
            }
        }

        var now = DateTimeOffset.UtcNow;

        var audit = await _dbContext.DocumentAuditRecords
            .FirstOrDefaultAsync(a => a.CaseId == caseId && a.DocumentId == documentId, cancellationToken);

        if (audit is null)
        {
            audit = new DocumentAuditRecord
            {
                Id = Guid.NewGuid(),
                CaseId = caseId,
                DocumentId = documentId,
                ReviewerId = reviewerId,
                Status = request.Status,
                ReasonCode = request.ReasonCode,
                ReviewerNotes = request.Notes,
                AuditedAtUtc = now
            };
            _dbContext.DocumentAuditRecords.Add(audit);
        }
        else
        {
            audit.Status = request.Status;
            audit.ReasonCode = request.ReasonCode;
            audit.ReviewerNotes = request.Notes;
            audit.ReviewerId = reviewerId;
            audit.AuditedAtUtc = now;
        }

        _dbContext.AdminAuditLogs.Add(new AdminAuditLog
        {
            Id = Guid.NewGuid(),
            PerformedByUserId = reviewerId,
            PerformedByRole = "VerificationReviewer",
            Action = "VerificationDocumentReviewed",
            TargetType = "DocumentAuditRecord",
            TargetId = audit.Id.ToString(),
            Details = $"Document {documentId} evaluated as {request.Status}. Reason: {request.ReasonCode ?? "None"}",
            IpAddress = "internal",
            Severity = AdminAuditSeverity.Info,
            TimestampUtc = now
        });

        await _dbContext.SaveChangesAsync(cancellationToken);

        return new DocumentAuditRecordDto(
            audit.Id,
            audit.CaseId,
            audit.DocumentId,
            audit.ReviewerId,
            audit.Status,
            audit.ReasonCode,
            audit.ReviewerNotes,
            audit.AuditedAtUtc);
    }

    private async Task<VerificationCase> ValidateActiveClaimAsync(
        Guid caseId,
        Guid claimId,
        Guid reviewerId,
        CancellationToken cancellationToken)
    {
        var now = DateTimeOffset.UtcNow;

        var vCase = await _dbContext.VerificationCases
            .Include(c => c.Claims)
            .FirstOrDefaultAsync(c => c.Id == caseId, cancellationToken);

        if (vCase is null)
        {
            throw new KeyNotFoundException($"Verification case {caseId} not found.");
        }

        if (vCase.ActiveClaimId != claimId)
        {
            throw new InvalidOperationException("Supplied claim ID is not the active claim for this case.");
        }

        var claim = vCase.Claims.FirstOrDefault(c => c.Id == claimId);
        if (claim is null || claim.Status != VerificationClaimStatus.Active)
        {
            throw new InvalidOperationException("Claim is not active.");
        }

        if (claim.ReviewerId != reviewerId)
        {
            throw new UnauthorizedAccessException("Claim belongs to another reviewer.");
        }

        if (claim.ExpiresAtUtc <= now)
        {
            claim.Status = VerificationClaimStatus.Expired;
            await _dbContext.SaveChangesAsync(cancellationToken);
            throw new InvalidOperationException("Claim has expired. Please claim the case again.");
        }

        return vCase;
    }

    private static bool IsVehicleCase(VerificationCase vCase) =>
        vCase.DraftSubjectType is DraftSubjectType.VehicleIntegrated
            or DraftSubjectType.VehicleTractor
            or DraftSubjectType.VehicleTrailer;

    private IVehicleSnapshotReader RequireVehicleSnapshotReader() =>
        _vehicleSnapshotReader ?? throw new InvalidOperationException("IVehicleSnapshotReader is not registered.");
}

