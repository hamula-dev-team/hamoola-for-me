namespace Hamoola.Modules.Administration.Application.Features.Geography.Boundaries;

/// <summary>Registered geographic data provider with licensing and commercial-use status.</summary>
public sealed record GeoSourceDto(
    Guid SourceId,
    string SourceCode,
    string NameAr,
    string NameEn,
    string ProducerName,
    string OfficialUrl,
    string AdapterKey,
    string DataCategory,
    string DefaultLicenseCode,
    string? LicenseUrl,
    bool AllowsCommercialUse,
    bool HasShareAlike,
    string AttributionTemplate,
    string TrustTier,
    bool IsActive);

/// <summary>Country- and administrative-level coverage rule pairing a source, level, dataset ref, and effective license.</summary>
public sealed record GeoSourceCoverageRuleDto(
    Guid RuleId,
    Guid SourceId,
    string SourceCode,
    string SourceNameAr,
    string SourceNameEn,
    Guid CountryId,
    string CountryIso2,
    string CountryNameAr,
    string CountryNameEn,
    string ExternalLevelCode,
    short ExternalLevelRank,
    string TargetScope,
    string DatasetRef,
    string PreferenceRole,
    string EffectiveLicenseCode,
    bool EffectiveAllowsCommercial,
    bool EffectiveHasShareAlike,
    string EffectiveAttribution,
    string? Notes,
    bool IsActive);

/// <summary>Combined registry overview of registered geographic sources and coverage rules.</summary>
public sealed record GeoSourcesOverviewDto(
    IReadOnlyList<GeoSourceDto> Sources,
    IReadOnlyList<GeoSourceCoverageRuleDto> CoverageRules);

/// <summary>Request to update preference role, attribution override, or activation of a coverage rule.</summary>
public sealed record UpdateCoverageRuleRequest(
    string PreferenceRole,
    string? AttributionOverride,
    string? Notes,
    bool IsActive);

/// <summary>Request to fetch external boundaries into isolated draft storage (never mutates live tables).</summary>
public sealed record FetchBoundaryDraftRequest(
    Guid CountryId,
    string TargetScope,
    Guid SourceId,
    Guid? CompareSourceId,
    string? ScopeNotes);

/// <summary>Request to stage a national country boundary from a registered provider before administrative coverage is configured.</summary>
public sealed record FetchCountryBoundaryDraftRequest(Guid CountryId, Guid SourceId);

/// <summary>Response returned after staging primary (and optional comparison) draft batches.</summary>
public sealed record FetchBoundaryDraftResponse(
    Guid BatchId,
    string Status,
    int StagedCount,
    IReadOnlyList<string> UnmatchedFeatures,
    Guid? CompareBatchId);

/// <summary>Summary item for listing draft and historical boundary import batches.</summary>
public sealed record BoundaryDraftBatchSummaryDto(
    Guid BatchId,
    Guid? SourceId,
    string SourceName,
    string SourceVersion,
    Guid? CountryId,
    string? TargetScope,
    string Status,
    string LicenseCode,
    bool LegalReviewRequired,
    string? LegalReviewNotes,
    DateTimeOffset? PackageModifiedAtUtc,
    DateOnly? GeometryAsOfDate,
    int RecordsAffectedCount,
    DateTimeOffset ImportedAtUtc,
    DateTimeOffset? ApprovedAtUtc,
    string? RejectionReason);

/// <summary>Individual staged unit inside a draft batch with PostGIS similarity and impact analysis.</summary>
public sealed record BoundaryDraftRevisionItemDto(
    Guid RevisionId,
    string TargetLevel,
    Guid TargetId,
    string TargetNameAr,
    string TargetNameEn,
    int RevisionNo,
    string Status,
    string BoundaryQuality,
    string? ExternalCode,
    string? ExternalName,
    string? MatchMethod,
    decimal? MatchConfidence,
    decimal? IouScore,
    decimal? SymDiffAreaKm2,
    decimal? HausdorffDistanceM,
    int ImpactedChildrenCount,
    bool IsValidGeom,
    string? ValidationSummary,
    string? TargetRowVersion);

/// <summary>Full detail view for reviewing a staged draft batch and its unit diffs.</summary>
public sealed record BoundaryDraftDetailDto(
    BoundaryDraftBatchSummaryDto Batch,
    IReadOnlyList<BoundaryDraftRevisionItemDto> Revisions);

/// <summary>Request to explicitly approve staged revisions with mandatory supervisor reason and optional legal override.</summary>
public sealed record ApproveBoundaryDraftRequest(
    IReadOnlyList<Guid>? RevisionIds,
    string? ExpectedTargetRowVersion,
    bool ConfirmLegalException,
    string Reason);

/// <summary>Request to reject an entire draft batch without touching production polygons.</summary>
public sealed record RejectBoundaryDraftRequest(string Reason);

/// <summary>Historical revision timeline entry for a Country or Region.</summary>
public sealed record BoundaryRevisionHistoryDto(
    Guid RevisionId,
    Guid BatchId,
    string TargetLevel,
    Guid TargetId,
    int RevisionNo,
    string Status,
    string BoundaryQuality,
    string SourceName,
    string SourceVersion,
    string LicenseCode,
    DateOnly? GeometryAsOfDate,
    string? ExternalCode,
    string? MatchMethod,
    decimal? IouScore,
    decimal? SymDiffAreaKm2,
    Guid? RestoredFromRevisionId,
    bool IsGeometryPruned,
    bool CanRestore,
    DateTimeOffset? ReviewedAtUtc,
    string? ReviewNote,
    string TargetRowVersion);

/// <summary>Request to rollback a Country or Region boundary to a preserved Superseded revision.</summary>
public sealed record RestoreBoundaryRevisionRequest(
    string? ExpectedTargetRowVersion,
    string Reason);
