using Hamoola.UserManagement.Domain.Guards;

namespace Hamoola.UserManagement.Domain.Entities;

/// <summary>
/// Draft entity for transport company activity license applications, renewals, and re-submissions.
/// Enforces dense cycle numbering (MAX + 1) and optimistic concurrency.
/// </summary>
public sealed class TransportCompanyLicenseDraft
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid TransportCompanyProfileId { get; set; }
    public TransportCompanyActivityKind ActivityKind { get; set; }
    public int CycleNumber { get; set; } = 1;
    public int EditVersion { get; set; } = 1;
    public TransportCompanyDraftStatus DraftStatus { get; set; } = TransportCompanyDraftStatus.Draft;

    public DateOnly? EffectiveFrom { get; set; }
    public DateOnly? EffectiveTo { get; set; }
    public bool IsIndefinite { get; set; }
    public DateOnly? OfficialDocumentExpiryDate { get; set; }

    public string? TransportLicenseNumber { get; set; }
    public GeographicScopeType? GeographicScopeType { get; set; }
    public string[]? AuthorizedGovernorates { get; set; }
    public Guid? TransportLicenseDocumentId { get; set; }

    public string? RejectionReason { get; set; }
    public string? ActionRequiredNotes { get; set; }
    public DateTimeOffset? SubmittedAtUtc { get; set; }
    public DateTimeOffset? ReviewedAtUtc { get; set; }
    public Guid? ReviewedByAdminId { get; set; }

    public DateTimeOffset CreatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public uint xmin { get; set; }

    // Navigation
    public TransportCompanyProfile? Profile { get; set; }
    public VerificationDocument? TransportLicenseDocument { get; set; }
    public ICollection<TransportCompanyLicenseDraftDocument> DraftDocuments { get; set; } = [];

    public void EnsureMutable() => DraftImmutabilityGuard.EnsureMutable(DraftStatus, Id, CycleNumber);
}

