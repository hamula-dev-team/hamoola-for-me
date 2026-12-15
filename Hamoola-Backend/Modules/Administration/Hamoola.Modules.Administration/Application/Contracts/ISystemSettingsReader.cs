namespace Hamoola.Modules.Administration.Application.Contracts;

/// <summary>
/// Cross-module read contract exposing non-sensitive dynamic system settings configured by Administration.
/// </summary>
public interface ISystemSettingsReader
{
    Task<string?> GetRawValueAsync(string key, CancellationToken cancellationToken);
    Task<int> GetInt32Async(string key, int fallback, CancellationToken cancellationToken);
    Task<IReadOnlyDictionary<string, string>> GetCategoryValuesAsync(string category, CancellationToken cancellationToken);
}
