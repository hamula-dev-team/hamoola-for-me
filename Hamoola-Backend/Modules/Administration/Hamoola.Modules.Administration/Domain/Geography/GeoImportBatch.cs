namespace Hamoola.Modules.Administration.Domain.Geography;

/// <summary>Audit, license provenance, and draft/approval workflow batch for external geographic boundary datasets.</summary>
public sealed class GeoImportBatch
{
    private GeoImportBatch() { }

    public Guid BatchId { get; private set; }
    public string SourceName { get; private set; } = string.Empty;
    public string SourceVersion { get; private set; } = string.Empty;
    public string LicenseCode { get; private set; } = string.Empty;
    public string AttributionText { get; private set; } = string.Empty;
    public string? ScopeNotes { get; private set; }
    public int RecordsAffectedCount { get; private set; }
    public Guid? ImportedByActorId { get; private set; }
    public DateTimeOffset ImportedAtUtc { get; private set; }
    public Guid? SourceId { get; private set; }
    public Guid? CoverageRuleId { get; private set; }
    public Guid? CountryId { get; private set; }
    public string? TargetScope { get; private set; }
    public string Status { get; private set; } = "Approved";
    public DateTimeOffset? PackageModifiedAtUtc { get; private set; }
    public DateOnly? GeometryAsOfDate { get; private set; }
    public bool LegalReviewRequired { get; private set; }
    public string? LegalReviewNotes { get; private set; }
    public Guid? ApprovedByActorId { get; private set; }
    public DateTimeOffset? ApprovedAtUtc { get; private set; }
    public string? RejectionReason { get; private set; }
    public string? PayloadSha256 { get; private set; }

    public static GeoImportBatch Create(
        string sourceName,
        string sourceVersion,
        string licenseCode,
        string attributionText,
        string? scopeNotes,
        int recordsAffectedCount,
        Guid? importedByActorId,
        DateTimeOffset importedAtUtc)
    {
        return new GeoImportBatch
        {
            BatchId = Guid.CreateVersion7(),
            SourceName = sourceName.Trim(),
            SourceVersion = sourceVersion.Trim(),
            LicenseCode = licenseCode.Trim(),
            AttributionText = attributionText.Trim(),
            ScopeNotes = string.IsNullOrWhiteSpace(scopeNotes) ? null : scopeNotes.Trim(),
            RecordsAffectedCount = recordsAffectedCount,
            ImportedByActorId = importedByActorId,
            ImportedAtUtc = importedAtUtc,
            Status = "Approved",
            ApprovedByActorId = importedByActorId,
            ApprovedAtUtc = importedAtUtc,
        };
    }

    public static GeoImportBatch CreateDraftFetch(
        Guid sourceId,
        Guid? coverageRuleId,
        Guid countryId,
        string targetScope,
        string sourceName,
        string sourceVersion,
        string licenseCode,
        string attributionText,
        string? scopeNotes,
        DateTimeOffset? packageModifiedAtUtc,
        DateOnly? geometryAsOfDate,
        bool legalReviewRequired,
        string? legalReviewNotes,
        Guid? importedByActorId,
        DateTimeOffset importedAtUtc)
    {
        return new GeoImportBatch
        {
            BatchId = Guid.CreateVersion7(),
            SourceId = sourceId,
            CoverageRuleId = coverageRuleId,
            CountryId = countryId,
            TargetScope = targetScope,
            SourceName = sourceName.Trim(),
            SourceVersion = sourceVersion.Trim(),
            LicenseCode = licenseCode.Trim(),
            AttributionText = attributionText.Trim(),
            ScopeNotes = string.IsNullOrWhiteSpace(scopeNotes) ? null : scopeNotes.Trim(),
            Status = "Fetching",
            PackageModifiedAtUtc = packageModifiedAtUtc,
            GeometryAsOfDate = geometryAsOfDate,
            LegalReviewRequired = legalReviewRequired,
            LegalReviewNotes = string.IsNullOrWhiteSpace(legalReviewNotes) ? null : legalReviewNotes.Trim(),
            RecordsAffectedCount = 0,
            ImportedByActorId = importedByActorId,
            ImportedAtUtc = importedAtUtc,
        };
    }

    public void MarkReadyForReview(
        string sourceVersion,
        DateTimeOffset? packageModifiedAtUtc,
        DateOnly? geometryAsOfDate,
        string? scopeNotes,
        int stagedCount,
        string? payloadSha256,
        string? licenseCode = null,
        string? attributionText = null,
        bool? legalReviewRequired = null,
        string? legalReviewNotes = null)
    {
        SourceVersion = sourceVersion.Trim();
        PackageModifiedAtUtc = packageModifiedAtUtc;
        GeometryAsOfDate = geometryAsOfDate;
        if (!string.IsNullOrWhiteSpace(scopeNotes))
        {
            ScopeNotes = scopeNotes.Trim();
        }

        Status = "ReadyForReview";
        RecordsAffectedCount = stagedCount;
        PayloadSha256 = payloadSha256;
        if (!string.IsNullOrWhiteSpace(licenseCode)) LicenseCode = licenseCode.Trim();
        if (!string.IsNullOrWhiteSpace(attributionText)) AttributionText = attributionText.Trim();
        if (legalReviewRequired.HasValue)
        {
            LegalReviewRequired = legalReviewRequired.Value;
            if (!legalReviewRequired.Value) LegalReviewNotes = null;
            else if (!string.IsNullOrWhiteSpace(legalReviewNotes)) LegalReviewNotes = legalReviewNotes.Trim();
        }
        else if (!string.IsNullOrWhiteSpace(legalReviewNotes))
        {
            LegalReviewNotes = legalReviewNotes.Trim();
        }
    }

    public void MarkValidationFailed(string reason)
    {
        Status = "ValidationFailed";
        RejectionReason = reason.Trim();
    }

    public void MarkApproved(bool partial, int approvedCount, Guid? actorId, DateTimeOffset approvedAtUtc)
    {
        Status = partial ? "PartiallyApproved" : "Approved";
        RecordsAffectedCount = approvedCount;
        ApprovedByActorId = actorId;
        ApprovedAtUtc = approvedAtUtc;
    }

    public void MarkRejected(string reason, Guid? actorId, DateTimeOffset reviewedAtUtc)
    {
        Status = "Rejected";
        RejectionReason = reason.Trim();
        ApprovedByActorId = actorId;
        ApprovedAtUtc = reviewedAtUtc;
    }
}
