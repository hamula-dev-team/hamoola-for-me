namespace Hamoola.UserManagement.Domain.Entities;

/// <summary>
/// Operational activity license container for a transport company.
/// Maintains pointers to active effective version and latest approved version.
/// </summary>
public sealed class TransportCompanyLicense
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid TransportCompanyProfileId { get; set; }
    public TransportCompanyActivityKind ActivityKind { get; set; }
    public TransportCompanyAuthorizationStatus AuthorizationStatus { get; set; } = TransportCompanyAuthorizationStatus.NotApproved;
    public bool IsCurrent { get; set; } = true;

    public Guid? ActiveEffectiveVersionId { get; set; }
    public Guid? LatestApprovedVersionId { get; set; }

    public string? SuspendedReason { get; set; }
    public string? RevokedReason { get; set; }

    public DateTimeOffset CreatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAtUtc { get; set; } = DateTimeOffset.UtcNow;
    public uint xmin { get; set; }

    // Navigation
    public TransportCompanyProfile? Profile { get; set; }
    public TransportCompanyLicenseVersion? ActiveEffectiveVersion { get; set; }
    public TransportCompanyLicenseVersion? LatestApprovedVersion { get; set; }
    public ICollection<TransportCompanyLicenseVersion> Versions { get; set; } = [];
}

