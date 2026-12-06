using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.UserManagement.Infrastructure.Drafts;

/// <summary>
/// Shared read-model projector for <c>DocumentUploadOperations</c> exposing active
/// promotion/retry operations and non-superseded terminal outcomes using strict UTC comparisons.
/// </summary>
internal static class PendingUploadOperationsReader
{
    internal static async Task<IReadOnlyList<PendingDocumentUploadOperationDto>> GetForSectionAsync(
        UserManagementDbContext dbContext,
        Guid userProfileId,
        IReadOnlyCollection<string> licenseDocumentTypes,
        bool licenseOnly,
        CancellationToken cancellationToken)
    {
        var ops = await dbContext.DocumentUploadOperations
            .AsNoTracking()
            .Where(o => o.UserProfileId == userProfileId
                     && (licenseOnly
                         ? licenseDocumentTypes.Contains(o.DocumentType)
                         : !licenseDocumentTypes.Contains(o.DocumentType)))
            .Select(o => new OperationProjection(
                o.Id,
                o.DocumentType,
                o.OperationKind,
                o.TargetDocumentId,
                o.ReplacedDocumentId,
                o.Status,
                o.FailureReason,
                o.IsPermanentFailure,
                o.IsExhausted,
                o.RetryCount,
                o.NextRetryAtUtc,
                o.CreatedAtUtc,
                o.UpdatedAtUtc,
                o.CompletedAtUtc,
                o.CompensatedAtUtc))
            .ToListAsync(cancellationToken);

        if (ops.Count == 0)
        {
            return [];
        }

        var activeUploadedDocs = await dbContext.ProfileDocuments
            .AsNoTracking()
            .Where(d => d.UserProfileId == userProfileId
                     && d.DocumentStatus == "Uploaded"
                     && (licenseOnly
                         ? licenseDocumentTypes.Contains(d.DocumentType)
                         : !licenseDocumentTypes.Contains(d.DocumentType)))
            .Select(d => new ActiveUploadedDocProjection(d.Id, d.DocumentType, d.CreatedAtUtc))
            .ToListAsync(cancellationToken);

        var result = new List<PendingDocumentUploadOperationDto>();

        // 1. Always surface all active/in-progress/retryable operations.
        foreach (var op in ops.Where(IsActivePendingOperation))
        {
            result.Add(ToDto(op, isPendingPromotion: true));
        }

        // 2. Per DocumentType, surface at most the single latest terminal failure (Compensated or
        //    terminal Failed) unless superseded by a strictly newer Completed op (or independent
        //    Uploaded document) in UTC.
        var byDocType = ops.GroupBy(o => o.DocumentType, StringComparer.OrdinalIgnoreCase);
        foreach (var group in byDocType)
        {
            var latestTerminal = group
                .Where(IsTerminalFailureOperation)
                .OrderByDescending(GetTerminalTimestampUtc)
                .ThenByDescending(o => o.CreatedAtUtc.UtcDateTime)
                .FirstOrDefault();

            if (latestTerminal is null)
            {
                continue;
            }

            var terminalUtc = GetTerminalTimestampUtc(latestTerminal);

            var hasNewerCompletedOp = group
                .Where(o => o.Status == DocumentUploadStatus.Completed)
                .Any(o => (o.CompletedAtUtc ?? o.UpdatedAtUtc).UtcDateTime > terminalUtc);

            if (hasNewerCompletedOp)
            {
                continue;
            }

            var hasNewerUploadedDoc = activeUploadedDocs.Any(d =>
                string.Equals(d.DocumentType, group.Key, StringComparison.OrdinalIgnoreCase) &&
                d.Id != latestTerminal.ReplacedDocumentId &&
                d.CreatedAtUtc.UtcDateTime > terminalUtc);

            if (hasNewerUploadedDoc)
            {
                continue;
            }

            result.Add(ToDto(latestTerminal, isPendingPromotion: false));
        }

        return result
            .OrderByDescending(o => o.UpdatedAtUtc.UtcDateTime)
            .ToList();
    }

    private static bool IsActivePendingOperation(OperationProjection op) =>
        op.Status != DocumentUploadStatus.Completed &&
        op.Status != DocumentUploadStatus.Compensated &&
        !op.IsPermanentFailure &&
        !op.IsExhausted;

    private static bool IsTerminalFailureOperation(OperationProjection op) =>
        op.Status == DocumentUploadStatus.Compensated ||
        (op.Status == DocumentUploadStatus.Failed && (op.IsPermanentFailure || op.IsExhausted));

    private static DateTime GetTerminalTimestampUtc(OperationProjection op) =>
        (op.CompensatedAtUtc ?? op.UpdatedAtUtc).UtcDateTime;

    private static PendingDocumentUploadOperationDto ToDto(OperationProjection op, bool isPendingPromotion) =>
        new(
            op.Id,
            op.DocumentType,
            op.OperationKind,
            op.TargetDocumentId,
            op.ReplacedDocumentId,
            op.Status.ToString(),
            isPendingPromotion,
            op.FailureReason,
            op.IsPermanentFailure,
            op.IsExhausted,
            op.RetryCount,
            op.NextRetryAtUtc?.ToUniversalTime(),
            op.UpdatedAtUtc.ToUniversalTime(),
            op.CompletedAtUtc?.ToUniversalTime(),
            op.CompensatedAtUtc?.ToUniversalTime());

    private sealed record OperationProjection(
        Guid Id,
        string DocumentType,
        string OperationKind,
        Guid TargetDocumentId,
        Guid? ReplacedDocumentId,
        DocumentUploadStatus Status,
        string? FailureReason,
        bool IsPermanentFailure,
        bool IsExhausted,
        int RetryCount,
        DateTimeOffset? NextRetryAtUtc,
        DateTimeOffset CreatedAtUtc,
        DateTimeOffset UpdatedAtUtc,
        DateTimeOffset? CompletedAtUtc,
        DateTimeOffset? CompensatedAtUtc);

    private sealed record ActiveUploadedDocProjection(
        Guid Id,
        string DocumentType,
        DateTimeOffset CreatedAtUtc);
}
