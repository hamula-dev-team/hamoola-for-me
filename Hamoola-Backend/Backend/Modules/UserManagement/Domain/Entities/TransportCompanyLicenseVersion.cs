namespace Hamoola.UserManagement.Domain.Entities;

/// <summary>
/// Immutable approved version of an activity license with defined validity period and frozen documents.
/// </summary>
public sealed class TransportCompanyLicenseVersion
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid TransportCompanyLicenseId { get; set; }
    public Guid TransportCompanyProfileId { get; set; }
    public TransportCompanyActivityKind ActivityKind { get; set; }
    public bool IsCurrent { get; set; } = true;
    public int VersionNumber { get; set; }

    public DateOnly EffectiveFrom { get; set; }
    public DateOnly? EffectiveTo { get; set; }
    public bool IsIndefinite { get; set; }
    public DateOnly? OfficialDocumentExpiryDate { get; set; }

    public string TransportLicenseNumber { get; set; } = string.Empty;
    public GeographicScopeType GeographicScopeType { get; set; } = GeographicScopeType.National;
    public string[] AuthorizedGovernorates { get; set; } = [];
    public Guid ApprovedLicenseDocumentId { get; set; }

    /// <summary>
    /// Marks historical records that predate mandatory official_document_expiry_date hardening.
    /// Always false for new records; read-only in domain/application and excluded from active eligibility.
    /// </summary>
    public bool IsLegacyRecord { get; private set; }

    public Guid? SourceVerificationRequestId { get; set; }
    public Guid? SourceDraftId { get; set; }

    public DateTimeOffset CreatedAtUtc { get; set; } = DateTimeOffset.UtcNow;

    // Navigation
    public TransportCompanyLicense? License { get; set; }
    public TransportCompanyProfile? Profile { get; set; }
    public VerificationDocument? ApprovedLicenseDocument { get; set; }
    public ICollection<TransportCompanyLicenseVersionDocument> VersionDocuments { get; set; } = [];
}

