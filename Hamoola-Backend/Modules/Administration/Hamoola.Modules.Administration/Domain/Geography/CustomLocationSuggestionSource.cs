namespace Hamoola.Modules.Administration.Domain.Geography;

/// <summary>Idempotency source record guaranteeing a load stop is counted at most once per target level.</summary>
public sealed class CustomLocationSuggestionSource
{
    private CustomLocationSuggestionSource() { }

    public Guid SourceLoadLocationId { get; private set; }
    public string TargetLevel { get; private set; } = string.Empty;
    public Guid SuggestionId { get; private set; }
    public DateTimeOffset RecordedAtUtc { get; private set; }

    public static CustomLocationSuggestionSource Create(
        Guid sourceLoadLocationId,
        string targetLevel,
        Guid suggestionId,
        DateTimeOffset recordedAtUtc)
    {
        return new CustomLocationSuggestionSource
        {
            SourceLoadLocationId = sourceLoadLocationId,
            TargetLevel = targetLevel.Trim(),
            SuggestionId = suggestionId,
            RecordedAtUtc = recordedAtUtc,
        };
    }
}
