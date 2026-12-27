using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace Hamoola.Modules.Marketplace.Application.Features.Loads.Search;

/// <summary>
/// Canonical evaluator for Phase 5 Marketplace Disclosure Gate:
/// computes whether restricted/hazardous cargo or special permits require explicit provider acknowledgement,
/// generates a deterministic SHA-256 hash over disclosure-relevant snapshot fields, and checks
/// whether a fixed-price instant-book load is complete enough for unconditional booking.
/// </summary>
internal static class DisclosurePolicyEvaluator
{
    public sealed record EvaluationResult(
        bool IsRestrictedOrHazardous,
        bool RequiresDisclosureAcknowledgement,
        string? DisclosureSnapshotHash,
        bool InstantBookBlockedForReview,
        string? InstantBookBlockReasonCode);

    public static EvaluationResult Evaluate(
        Guid loadId,
        Guid publishingCycleId,
        Guid primaryCargoCategoryId,
        bool categoryIsRestrictedOrHazardous,
        IReadOnlyCollection<Guid> cargoItemTypeIds,
        IReadOnlyCollection<Guid> restrictedCargoItemTypeIds,
        bool requiresSpecialPermit,
        IReadOnlyCollection<Guid> handlingRequirementIds,
        decimal? requiredTempMinC,
        decimal? requiredTempMaxC,
        int cargoPhotoCount,
        string pricingMode,
        bool hasAnyItemizedDeclaration)
    {
        var hasRestrictedItem = restrictedCargoItemTypeIds.Count > 0;
        var isRestrictedOrHazardous = categoryIsRestrictedOrHazardous || hasRestrictedItem;
        var requiresDisclosure = isRestrictedOrHazardous || requiresSpecialPermit;

        if (!requiresDisclosure)
        {
            return new EvaluationResult(
                IsRestrictedOrHazardous: false,
                RequiresDisclosureAcknowledgement: false,
                DisclosureSnapshotHash: null,
                InstantBookBlockedForReview: false,
                InstantBookBlockReasonCode: null);
        }

        var hash = ComputeSnapshotHash(
            loadId,
            publishingCycleId,
            primaryCargoCategoryId,
            cargoItemTypeIds,
            isRestrictedOrHazardous,
            requiresSpecialPermit,
            handlingRequirementIds,
            requiredTempMinC,
            requiredTempMaxC);

        // Incomplete restricted/hazardous/special-permit FixedPriceInstantBook loads cannot bypass review.
        var instantBookBlocked = false;
        string? blockReason = null;
        if (string.Equals(pricingMode, "FixedPriceInstantBook", StringComparison.Ordinal))
        {
            if (isRestrictedOrHazardous && (cargoPhotoCount <= 0 || !hasAnyItemizedDeclaration))
            {
                instantBookBlocked = true;
                blockReason = "Marketplace.Awards.RestrictedLoadRequiresReview";
            }
            else if (requiresSpecialPermit && cargoPhotoCount <= 0 && !hasAnyItemizedDeclaration)
            {
                instantBookBlocked = true;
                blockReason = "Marketplace.Awards.RestrictedLoadRequiresReview";
            }
        }

        return new EvaluationResult(
            IsRestrictedOrHazardous: isRestrictedOrHazardous,
            RequiresDisclosureAcknowledgement: true,
            DisclosureSnapshotHash: hash,
            InstantBookBlockedForReview: instantBookBlocked,
            InstantBookBlockReasonCode: blockReason);
    }

    public static string ComputeSnapshotHash(
        Guid loadId,
        Guid publishingCycleId,
        Guid primaryCargoCategoryId,
        IReadOnlyCollection<Guid> cargoItemTypeIds,
        bool isRestrictedOrHazardous,
        bool requiresSpecialPermit,
        IReadOnlyCollection<Guid> handlingRequirementIds,
        decimal? requiredTempMinC,
        decimal? requiredTempMaxC)
    {
        var canonical = new
        {
            v = 1,
            loadId,
            publishingCycleId,
            primaryCargoCategoryId,
            cargoItemTypeIds = cargoItemTypeIds.Distinct().OrderBy(x => x).ToArray(),
            isRestrictedOrHazardous,
            requiresSpecialPermit,
            handlingRequirementIds = handlingRequirementIds.Distinct().OrderBy(x => x).ToArray(),
            requiredTempMinC,
            requiredTempMaxC,
        };

        var json = JsonSerializer.Serialize(canonical);
        var digest = SHA256.HashData(Encoding.UTF8.GetBytes(json));
        return Convert.ToHexStringLower(digest);
    }

    public static int CountCargoPhotos(string snapshotPayload)
    {
        try
        {
            using var doc = JsonDocument.Parse(snapshotPayload);
            if (doc.RootElement.ValueKind == JsonValueKind.Object
                && doc.RootElement.TryGetProperty("cargoPhotos", out var photos)
                && photos.ValueKind == JsonValueKind.Array)
            {
                return photos.GetArrayLength();
            }
            return 0;
        }
        catch (JsonException)
        {
            return 0;
        }
    }

    public static int CountItems(string snapshotPayload)
    {
        try
        {
            using var doc = JsonDocument.Parse(snapshotPayload);
            if (doc.RootElement.ValueKind == JsonValueKind.Object
                && doc.RootElement.TryGetProperty("items", out var items)
                && items.ValueKind == JsonValueKind.Array)
            {
                return items.GetArrayLength();
            }
            return 0;
        }
        catch (JsonException)
        {
            return 0;
        }
    }

    public static IReadOnlyList<Guid> ReadCargoItemTypeIds(string snapshotPayload)
    {
        try
        {
            using var doc = JsonDocument.Parse(snapshotPayload);
            if (doc.RootElement.ValueKind != JsonValueKind.Object
                || !doc.RootElement.TryGetProperty("items", out var arr)
                || arr.ValueKind != JsonValueKind.Array)
            {
                return [];
            }

            var ids = new List<Guid>();
            foreach (var item in arr.EnumerateArray())
            {
                if (item.ValueKind == JsonValueKind.Object
                    && item.TryGetProperty("cargoItemTypeId", out var prop)
                    && prop.ValueKind == JsonValueKind.String
                    && prop.TryGetGuid(out var id))
                {
                    ids.Add(id);
                }
            }
            return ids;
        }
        catch (JsonException)
        {
            return [];
        }
    }

    public static IReadOnlyList<Guid> ReadHandlingRequirementIds(string snapshotPayload)
    {
        try
        {
            using var doc = JsonDocument.Parse(snapshotPayload);
            if (doc.RootElement.ValueKind != JsonValueKind.Object
                || !doc.RootElement.TryGetProperty("handlingRequirements", out var arr)
                || arr.ValueKind != JsonValueKind.Array)
            {
                return [];
            }

            var ids = new List<Guid>();
            foreach (var item in arr.EnumerateArray())
            {
                if (item.ValueKind == JsonValueKind.Object
                    && item.TryGetProperty("requirementId", out var prop)
                    && prop.ValueKind == JsonValueKind.String
                    && prop.TryGetGuid(out var id))
                {
                    ids.Add(id);
                }
            }
            return ids;
        }
        catch (JsonException)
        {
            return [];
        }
    }
}
