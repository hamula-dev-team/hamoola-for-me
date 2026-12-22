namespace Hamoola.BuildingBlocks.Contracts;

/// <summary>Standardized pagination metadata included in <see cref="ApiResponse{T}.Meta"/>.</summary>
public sealed record PaginationMeta(
    int Page,
    int PageSize,
    int TotalCount,
    bool HasNextPage)
{
    public const int MaxPageSize = 100;

    public static (int Page, int PageSize) Normalize(int? page, int? pageSize)
    {
        var p = page.GetValueOrDefault(1);
        if (p < 1) p = 1;
        var s = pageSize.GetValueOrDefault(20);
        if (s < 1) s = 20;
        if (s > MaxPageSize) s = MaxPageSize;
        return (p, s);
    }
}
