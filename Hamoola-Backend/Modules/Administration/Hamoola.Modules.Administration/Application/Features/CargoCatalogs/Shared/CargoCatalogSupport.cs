using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Domain.CargoCatalogs;

namespace Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Shared;

/// <summary>Shared validation and sort-order assignment helpers across all 4 Cargo &amp; Unit catalogs.</summary>
internal static class CargoCatalogSupport
{
    public const string CargoKey = "CARGO_CATEGORIES";
    public const string UnitsKey = "MEASUREMENT_UNITS";
    public const string PackagingKey = "PACKAGING_UNITS";
    public const string DocumentsKey = "DOCUMENT_TYPES";

    public static (string Code, DomainError? Error) ValidateCode(string? rawCode)
    {
        var normalized = (rawCode ?? string.Empty).Trim().ToUpperInvariant();
        if (string.IsNullOrWhiteSpace(normalized))
        {
            return (string.Empty, new DomainError("Administration.CargoCatalogs.CodeRequired", ErrorKind.Validation));
        }
        if (!CargoCategory.CodePattern().IsMatch(normalized))
        {
            return (string.Empty, new DomainError("Administration.CargoCatalogs.CodeFormat", ErrorKind.Validation));
        }
        return (normalized, null);
    }

    public static DomainError? ValidateCommonUpsertFields(
        string? nameAr,
        string? nameEn,
        int sortOrder,
        string? iconKey = null,
        bool requireIcon = false)
    {
        if (string.IsNullOrWhiteSpace(nameAr) || string.IsNullOrWhiteSpace(nameEn))
        {
            return new DomainError("Administration.CargoCatalogs.RequiredNames", ErrorKind.Validation);
        }
        if (requireIcon && string.IsNullOrWhiteSpace(iconKey))
        {
            return new DomainError("Administration.CargoCatalogs.IconRequired", ErrorKind.Validation);
        }
        if (sortOrder < 0)
        {
            return new DomainError("Administration.CargoCatalogs.InvalidSortOrder", ErrorKind.Validation);
        }
        return null;
    }

    public static DomainError? ApplySequentialSortOrder<T>(
        IReadOnlyList<T> items,
        IReadOnlyList<Guid> orderedIds,
        Func<T, Guid> getId,
        Func<T, bool> isProtectedOther,
        Action<T, int, DateTimeOffset> setOrder,
        DateTimeOffset nowUtc)
    {
        if (orderedIds.Count == 0)
        {
            return new DomainError("Administration.Geography.Reorder.EmptyList", ErrorKind.Validation);
        }

        var orderLookup = new Dictionary<Guid, int>(orderedIds.Count);
        for (var i = 0; i < orderedIds.Count; i++)
        {
            orderLookup[orderedIds[i]] = i + 1;
        }

        var nextFallbackOrder = orderedIds.Count + 1;
        foreach (var item in items)
        {
            if (isProtectedOther(item))
            {
                setOrder(item, 999, nowUtc);
                continue;
            }

            if (orderLookup.TryGetValue(getId(item), out var rank))
            {
                setOrder(item, rank, nowUtc);
            }
            else
            {
                setOrder(item, nextFallbackOrder++, nowUtc);
            }
        }

        return null;
    }
}
