using Hamoola.BuildingBlocks.Geography;
using Hamoola.Modules.TransportRequests.Domain.Loads;

namespace Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;

/// <summary>
/// Evaluates declarative <c>administration.document_requirement_rules</c> against a load's live attributes.
/// Keeps <c>RequiredBeforePublish</c> strictly separated from non-blocking <c>RequiredBeforeDispatch</c> warnings.
/// </summary>
internal static class DocumentRequirementRuleEvaluator
{
    public sealed record EvaluatedDocumentRequirements(
        IReadOnlyList<CatalogDocumentRequirementRuleSummary> MissingBeforePublish,
        IReadOnlyList<CatalogDocumentRequirementRuleSummary> MissingBeforeDispatch,
        IReadOnlyList<CatalogDocumentRequirementRuleSummary>? BlockedCommercialOnlyBeforePublish = null,
        IReadOnlyList<CatalogDocumentRequirementRuleSummary>? MatchedRulesList = null)
    {
        public IReadOnlyList<CatalogDocumentRequirementRuleSummary> BlockedCommercialOnly { get; } =
            BlockedCommercialOnlyBeforePublish ?? [];

        public IReadOnlyList<CatalogDocumentRequirementRuleSummary> MatchedRules { get; } =
            MatchedRulesList ?? [];
    }

    public static async Task<EvaluatedDocumentRequirements> EvaluateAsync(
        IGeographyReferenceReader geoReader,
        Load load,
        IReadOnlyList<LoadLocation> stops,
        IReadOnlyList<LoadItem> items,
        CatalogCargoCategorySummary? cargoCategory,
        IReadOnlyList<LoadAttachment> attachments,
        CancellationToken ct,
        bool isCommercialShipper = true)
    {
        var rules = await geoReader.GetActiveDocumentRequirementRulesAsync(ct);
        if (rules.Count == 0)
        {
            return new EvaluatedDocumentRequirements([], [], []);
        }

        var isHazardous = cargoCategory?.IsRestrictedOrHazardous ?? false;

        if (!isHazardous && items.Any(i => i.CargoItemTypeId.HasValue))
        {
            foreach (var itemTypeId in items.Where(i => i.CargoItemTypeId.HasValue).Select(i => i.CargoItemTypeId!.Value).Distinct())
            {
                var itemType = await geoReader.GetActiveCargoItemTypeAsync(itemTypeId, ct);
                if (itemType?.IsRestrictedOrHazardous == true)
                {
                    isHazardous = true;
                    break;
                }
            }
        }

        var isPortPickup = false;
        foreach (var hubId in stops.Where(s => s.LocationType == "Pickup" && s.LogisticsHubId.HasValue).Select(s => s.LogisticsHubId!.Value).Distinct())
        {
            var hub = await geoReader.GetVerifiedLogisticsHubAsync(hubId, ct);
            if (hub is not null && string.Equals(hub.HubKind, "Port", StringComparison.OrdinalIgnoreCase))
            {
                isPortPickup = true;
                break;
            }
        }

        var requiresTemp = await geoReader.DoesTruckSpecRequireTemperatureAsync(load.BodyTypeId, load.TrailerTypeId, ct);

        var attachedCleanDocTypeIds = attachments
            .Where(a => !a.IsDeleted
                     && a.AttachmentCategory == "SupportingDocument"
                     && a.UploadStatus == "Uploaded"
                     && a.ScanStatus == "Clean"
                     && a.DocumentTypeId.HasValue)
            .Select(a => a.DocumentTypeId!.Value)
            .ToHashSet();

        var missingPublish = new List<CatalogDocumentRequirementRuleSummary>();
        var missingDispatch = new List<CatalogDocumentRequirementRuleSummary>();
        var blockedCommercialOnly = new List<CatalogDocumentRequirementRuleSummary>();
        var matchedRules = new List<CatalogDocumentRequirementRuleSummary>();

        foreach (var rule in rules)
        {
            var triggered = rule.TriggerKind switch
            {
                "CargoCategory" => load.PrimaryCargoCategoryId.HasValue && rule.TriggerRefId == load.PrimaryCargoCategoryId.Value,
                "CargoHazardous" => isHazardous,
                "PortPickup" => isPortPickup,
                "SpecialPermit" => load.RequiresSpecialPermit,
                "TemperatureControl" => requiresTemp,
                "BodyType" => load.BodyTypeId.HasValue && rule.TriggerRefId == load.BodyTypeId.Value,
                "TrailerType" => load.TrailerTypeId.HasValue && rule.TriggerRefId == load.TrailerTypeId.Value,
                _ => false,
            };

            if (!triggered)
            {
                continue;
            }

            if (rule.RequirementStage == "Recommended")
            {
                if (!isCommercialShipper && !rule.VisibleToIndividualShipper)
                {
                    continue;
                }

                matchedRules.Add(rule);
                continue;
            }

            if (!isCommercialShipper && !rule.VisibleToIndividualShipper)
            {
                if (blockedCommercialOnly.All(x => x.DocumentTypeId != rule.DocumentTypeId))
                {
                    blockedCommercialOnly.Add(rule);
                }
                continue;
            }

            // Record only rules applicable to this shipper's eligibility in the immutable publish snapshot (1C.1).
            matchedRules.Add(rule);

            if (attachedCleanDocTypeIds.Contains(rule.DocumentTypeId))
            {
                continue;
            }

            if (rule.RequirementStage == "RequiredBeforePublish")
            {
                if (missingPublish.All(x => x.DocumentTypeId != rule.DocumentTypeId))
                {
                    missingPublish.Add(rule);
                }
            }
            else if (rule.RequirementStage == "RequiredBeforeDispatch")
            {
                if (missingDispatch.All(x => x.DocumentTypeId != rule.DocumentTypeId))
                {
                    missingDispatch.Add(rule);
                }
            }
        }

        return new EvaluatedDocumentRequirements(missingPublish, missingDispatch, blockedCommercialOnly, matchedRules);
    }
}
