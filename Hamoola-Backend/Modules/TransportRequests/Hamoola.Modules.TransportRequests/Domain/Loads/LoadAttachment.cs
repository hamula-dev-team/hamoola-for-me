using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.TransportRequests.Domain.Loads;

/// <summary>Child entity mapped to <c>transport_requests.load_attachments</c> (PH01-F06).</summary>
public sealed class LoadAttachment
{
    private LoadAttachment() { }

    public Guid AttachmentId { get; private set; }
    public Guid LoadId { get; private set; }
    public Guid UploadedByAccountId { get; private set; }
    public string AttachmentCategory { get; private set; } = string.Empty;
    public Guid? DocumentTypeId { get; private set; }
    public string? CustomDocumentTypeName { get; private set; }
    public int DisplayOrder { get; private set; } = 1;

    public string OriginalFileName { get; private set; } = string.Empty;
    public string MimeType { get; private set; } = string.Empty;
    public string FileExtension { get; private set; } = string.Empty;
    public long FileSizeBytes { get; private set; }
    public string? FileHashSha256 { get; private set; }

    public string StorageBucket { get; private set; } = string.Empty;
    public string StorageObjectKey { get; private set; } = string.Empty;
    public string UploadStatus { get; private set; } = "Uploaded";
    public string ScanStatus { get; private set; } = "Clean";
    public string? QuarantinedReason { get; private set; }
    public Guid? ModeratedByAdminUserId { get; private set; }
    public DateTimeOffset? ModeratedAtUtc { get; private set; }

    /// <summary>Evidence preservation Legal Hold (DEC-PROD-014); blocks deletion while active.</summary>
    public bool LegalHoldActive { get; private set; }
    public string? LegalHoldReason { get; private set; }
    public Guid? LegalHoldDisputeId { get; private set; }
    public DateTimeOffset? LegalHoldSetAtUtc { get; private set; }
    public Guid? LegalHoldSetByActorId { get; private set; }

    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public bool IsDeleted { get; private set; }
    public DateTimeOffset? DeletedAtUtc { get; private set; }
    public Guid? ReplacedByAttachmentId { get; private set; }

    public static LoadAttachment CreateUploadedClean(
        Guid attachmentId,
        Guid loadId,
        Guid uploadedByAccountId,
        string attachmentCategory,
        Guid? documentTypeId,
        string? customDocumentTypeName,
        int displayOrder,
        string originalFileName,
        string mimeType,
        string fileExtension,
        long fileSizeBytes,
        string fileHashSha256,
        string storageBucket,
        string storageObjectKey,
        DateTimeOffset nowUtc)
    {
        var isPhoto = string.Equals(attachmentCategory, "CargoPhoto", StringComparison.Ordinal);

        return new LoadAttachment
        {
            AttachmentId = attachmentId,
            LoadId = loadId,
            UploadedByAccountId = uploadedByAccountId,
            AttachmentCategory = attachmentCategory,
            DocumentTypeId = isPhoto ? null : documentTypeId,
            CustomDocumentTypeName = isPhoto ? null : TrimOrNull(customDocumentTypeName),
            DisplayOrder = Math.Max(1, displayOrder),
            OriginalFileName = originalFileName.Trim(),
            MimeType = mimeType,
            FileExtension = fileExtension,
            FileSizeBytes = fileSizeBytes,
            FileHashSha256 = fileHashSha256,
            StorageBucket = storageBucket,
            StorageObjectKey = storageObjectKey,
            UploadStatus = "Uploaded",
            ScanStatus = "Clean",
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
            IsDeleted = false,
            DeletedAtUtc = null,
        };
    }

    public void UpdateMetadata(
        string? customDocumentTypeName,
        int? displayOrder,
        DateTimeOffset nowUtc)
    {
        if (AttachmentCategory == "SupportingDocument" && customDocumentTypeName is not null)
        {
            CustomDocumentTypeName = TrimOrNull(customDocumentTypeName);
        }

        if (displayOrder is >= 1)
        {
            DisplayOrder = displayOrder.Value;
        }

        UpdatedAtUtc = nowUtc;
    }

    public void MarkSoftDeleted(DateTimeOffset nowUtc)
    {
        IsDeleted = true;
        DeletedAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;
    }

    public void MarkReplacedBy(Guid replacementAttachmentId, DateTimeOffset nowUtc)
    {
        ReplacedByAttachmentId = replacementAttachmentId;
        IsDeleted = true;
        DeletedAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;
    }

    public void SetReplacedBy(Guid replacementAttachmentId, DateTimeOffset nowUtc)
    {
        ReplacedByAttachmentId = replacementAttachmentId;
        UpdatedAtUtc = nowUtc;
    }

    public void SetLegalHold(bool active, Guid? disputeId, Guid actorUserId, string? reason, DateTimeOffset nowUtc)
    {
        LegalHoldActive = active;
        if (active)
        {
            LegalHoldDisputeId = disputeId;
            LegalHoldReason = TrimOrNull(reason);
            LegalHoldSetAtUtc = nowUtc;
            LegalHoldSetByActorId = actorUserId;
        }
        else
        {
            LegalHoldReason = null;
            LegalHoldSetAtUtc = null;
            LegalHoldSetByActorId = null;
        }

        UpdatedAtUtc = nowUtc;
    }

    public Result Quarantine(Guid adminUserId, string reason, DateTimeOffset nowUtc)
    {
        if (LegalHoldActive)
        {
            return Result.Failure(
                new DomainError("TransportRequests.Loads.AttachmentUnderLegalHold", ErrorKind.Conflict));
        }

        if (ScanStatus == "Quarantined")
        {
            return Result.Failure(
                new DomainError("TransportRequests.Loads.AttachmentAlreadyQuarantined", ErrorKind.Conflict));
        }

        if (string.IsNullOrWhiteSpace(reason))
        {
            return Result.Failure(
                new DomainError("TransportRequests.Loads.QuarantineReasonRequired", ErrorKind.Validation));
        }

        ScanStatus = "Quarantined";
        QuarantinedReason = reason.Trim();
        ModeratedByAdminUserId = adminUserId;
        ModeratedAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;

        return Result.Success();
    }

    private static string? TrimOrNull(string? v) =>
        string.IsNullOrWhiteSpace(v) ? null : v.Trim();
}
