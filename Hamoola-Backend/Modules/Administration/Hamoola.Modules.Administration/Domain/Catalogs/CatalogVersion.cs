namespace Hamoola.Modules.Administration.Domain.Catalogs;

public sealed class CatalogVersion
{
    private CatalogVersion() { }

    public string CatalogKey { get; private set; } = string.Empty;
    public long CurrentVersion { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public void Bump(DateTimeOffset nowUtc)
    {
        CurrentVersion += 1;
        UpdatedAtUtc = nowUtc;
    }
}
