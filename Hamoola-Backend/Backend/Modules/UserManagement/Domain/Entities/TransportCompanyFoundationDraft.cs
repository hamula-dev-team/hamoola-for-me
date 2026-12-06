using Hamoola.UserManagement.Domain.Guards;

namespace Hamoola.UserManagement.Domain.Entities;

/// <summary>
/// Foundation draft entity for transport company registration, legal identity, and CR documents.
/// Tracks review cycles and supports progressive saving.
/// </summary>
public sealed class TransportCompanyFoundationDraft
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid TransportCompanyProfileId { get; set; }
    public int CycleNumber { get; set; } = 1;
    public int EditVersion { get; set; } = 1;
    public TransportCompanyDraftStatus DraftStatus { get; set; } = TransportCompanyDraftStatus.Draft;

    public string? CompanyNameAr { get; set; }
    public string? CompanyNameEn { get; set; }
    public Guid? LegalFormId { get; set; }
    public string? CommercialRegistrationNumber { get; set; }
    public DateOnly? CommercialRegistrationExpiryDate { get; set; }
    public string? TaxNumber { get; set; }
    public Guid? CommercialRegistrationDocumentId { get; set; }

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
    public CompanyLegalFormCatalog? LegalForm { get; set; }
    public VerificationDocument? CommercialRegistrationDocument { get; set; }

    public void EnsureMutable() => DraftImmutabilityGuard.EnsureMutable(DraftStatus, Id, CycleNumber);
}

