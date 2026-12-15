namespace Hamoola.BuildingBlocks.Localization;

/// <summary>
/// Resolves hierarchical localization keys (<c>Module.Feature.Endpoint.Case</c>) into Arabic or English messages.
/// </summary>
public interface ILocalizationCatalog
{
    string Resolve(string code, IReadOnlyDictionary<string, object?>? args = null, string? fallbackCode = null);
    string ResolveForCulture(string code, string culture, IReadOnlyDictionary<string, object?>? args = null, string? fallbackCode = null);
}
