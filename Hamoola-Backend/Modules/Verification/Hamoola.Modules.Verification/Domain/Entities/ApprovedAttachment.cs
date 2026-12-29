using Hamoola.Modules.Verification.Domain.Enums;

namespace Hamoola.Modules.Verification.Domain.Entities;

public sealed class ApprovedAttachment
{
    private ApprovedAttachment()
    {
    }

    public Guid Id { get; private set; }
    public VerificationRequestType EntityType { get; private set; }
    public Guid OwnerId { get; private set; }
    public Guid UserId { get; private set; }
    public Guid PortalAccountId { get; private set; }
    public Guid SourceRequestId { get; private set; }
    public VerificationDocumentType DocumentType { get; private set; }
    public string FileStorageKey { get; private set; } = string.Empty;
    public string MimeType { get; private set; } = string.Empty;
    public long FileSizeBytes { get; private set; }
    public string? ChecksumSha256 { get; private set; }
    public Guid ApprovedByStaffId { get; private set; }
    public DateTimeOffset ApprovedAt { get; private set; }
    public DateOnly? ExpiryDate { get; private set; }
    public bool IsCurrent { get; private set; }
    public DateTimeOffset? SupersededAt { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
}
