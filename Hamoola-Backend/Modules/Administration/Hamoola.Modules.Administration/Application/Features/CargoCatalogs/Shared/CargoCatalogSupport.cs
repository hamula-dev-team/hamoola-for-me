using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Domain.CargoCatalogs;

namespace Hamoola.Modules.Administration.Application.Features.CargoCatalogs.Shared;

/// <summary>Shared validation and sort-order assignment helpers across all 4 Cargo &amp; Unit catalogs.</summary>
internal static class CargoCatalogSupport
{
    public const string CargoKey = "CARGO_CATEGORIES";
    public const string ItemTypesKey = "CARGO_ITEM_TYPES";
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

    /// <summary>Normalizes Arabic and English suggestion names for v1 duplicate prevention.</summary>
    public static string NormalizeSuggestionName(string? rawName)
    {
        if (string.IsNullOrWhiteSpace(rawName)) return string.Empty;
        var chars = new List<char>(rawName.Length);
        var lastWasSpace = true;
        foreach (var ch in rawName.Trim())
        {
            // Strip Arabic harakat / tatweel
            if (ch is >= '\u064B' and <= '\u065F' or '\u0670' or '\u0640')
            {
                continue;
            }
            if (char.IsWhiteSpace(ch))
            {
                if (!lastWasSpace)
                {
                    chars.Add(' ');
                    lastWasSpace = true;
                }
                continue;
            }
            var mapped = ch switch
            {
                '\u0622' or '\u0623' or '\u0625' or '\u0671' => '\u0627', // آ أ إ ٱ -> ا
                '\u0629' => '\u0647', // ة -> ه
                '\u0649' => '\u064A', // ى -> ي
                _ => char.ToLowerInvariant(ch),
            };
            chars.Add(mapped);
            lastWasSpace = false;
        }
        return new string(chars.ToArray()).Trim();
    }
}
