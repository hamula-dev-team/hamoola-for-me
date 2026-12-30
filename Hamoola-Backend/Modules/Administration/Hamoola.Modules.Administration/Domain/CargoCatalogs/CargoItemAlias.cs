namespace Hamoola.Modules.Administration.Domain.CargoCatalogs;

/// <summary>Links a shipper account following an active cargo item suggestion to receive status notifications.</summary>
public sealed class CargoItemSuggestionFollower
{
    private CargoItemSuggestionFollower() { }

    public Guid SuggestionId { get; private set; }
    public Guid AccountId { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset? HiddenAtUtc { get; private set; }

    public static CargoItemSuggestionFollower Create(Guid suggestionId, Guid accountId, DateTimeOffset nowUtc)
        => new()
        {
            SuggestionId = suggestionId,
            AccountId = accountId,
            CreatedAtUtc = nowUtc,
        };

    public void Hide(DateTimeOffset nowUtc)
    {
        HiddenAtUtc ??= nowUtc;
    }
}

/// <summary>Flat 1-hop searchable synonym created when merging a suggestion into an official <see cref="CargoItemType"/>.</summary>
public sealed class CargoItemAlias
{
    private CargoItemAlias() { }

    public Guid AliasId { get; private set; }
    public Guid CargoItemTypeId { get; private set; }
    public string AliasAr { get; private set; } = string.Empty;
    public string? AliasEn { get; private set; }
    public string NormalizedAlias { get; private set; } = string.Empty;
    public Guid? SourceSuggestionId { get; private set; }
    public Guid? CreatedByStaffId { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset? RevertedAtUtc { get; private set; }

    public static CargoItemAlias Create(
        Guid cargoItemTypeId,
        string aliasAr,
        string? aliasEn,
        string normalizedAlias,
        Guid? sourceSuggestionId,
        Guid? createdByStaffId,
        DateTimeOffset nowUtc)
        => new()
        {
            AliasId = Guid.CreateVersion7(),
            CargoItemTypeId = cargoItemTypeId,
            AliasAr = aliasAr.Trim(),
            AliasEn = string.IsNullOrWhiteSpace(aliasEn) ? null : aliasEn.Trim(),
            NormalizedAlias = normalizedAlias,
            SourceSuggestionId = sourceSuggestionId,
            CreatedByStaffId = createdByStaffId,
            CreatedAtUtc = nowUtc,
        };

    public void Revert(DateTimeOffset nowUtc)
    {
        RevertedAtUtc ??= nowUtc;
    }
}
