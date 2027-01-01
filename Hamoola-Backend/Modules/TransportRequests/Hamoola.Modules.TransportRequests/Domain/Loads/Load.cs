namespace Hamoola.Modules.TransportRequests.Domain.Loads;

/// <summary>Core Load aggregate mapped to <c>transport_requests.loads</c> (PH01–PH02).</summary>
public sealed class Load
{
    private Load() { }

    public Guid LoadId { get; private set; }
    public string PublicLoadNumber { get; private set; } = null!;
    public Guid OwnerAccountId { get; private set; }
    public string LoadSource { get; private set; } = "ShipperLoad";
    public string BookingModel { get; private set; } = "Spot";
    public string LoadStatus { get; private set; } = "Draft";
    public int DraftVersion { get; private set; } = 1;
    public string? IdempotencyKey { get; private set; }
    public DateTimeOffset? FirstPublishedAtUtc { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public bool IsDeleted { get; private set; }
    public DateTimeOffset? DeletedAtUtc { get; private set; }
    public Guid? DeletedByActorUserId { get; private set; }
    public string? DeletionReason { get; private set; }

    public string? ShipperReferenceNumber { get; private set; }
    public Guid? CreationBatchId { get; private set; }
    public int? BatchSequenceNumber { get; private set; }
    public Guid? ExternalClientId { get; private set; }
    public string? ExternalClientName { get; private set; }
    public string? ExternalClientReference { get; private set; }

    public Guid? PrimaryCargoCategoryId { get; private set; }
    public string? CustomCargoCategoryName { get; private set; }
    public string? WeightInputMode { get; private set; }
    public decimal? EnteredWeightValue { get; private set; }
    public Guid? PreferredWeightUnitId { get; private set; }
    public decimal? EstimatedTotalWeightKg { get; private set; }
    public decimal? EstimatedTotalVolumeCbm { get; private set; }

    public DateTimeOffset? PickupWindowStartUtc { get; private set; }
    public DateTimeOffset? PickupWindowEndUtc { get; private set; }
    public DateTimeOffset? DeliveryDeadlineUtc { get; private set; }
    public decimal? EstimatedDistanceKm { get; private set; }
    public int? EstimatedDurationMinutes { get; private set; }

    public string TruckTypeSelectionMode { get; private set; } = "Standard";
    public Guid? SelectedPresetId { get; private set; }
    public Guid? TruckTypeId { get; private set; }
    public string? CustomTruckSpecification { get; private set; }
    public Guid? BodyTypeId { get; private set; }
    public Guid? TrailerTypeId { get; private set; }
    public decimal? RequiredTempMinC { get; private set; }
    public decimal? RequiredTempMaxC { get; private set; }
    public string? TempControlMode { get; private set; }
    public bool RequiresSpecialPermit { get; private set; }
    public string? HandlingInstructions { get; private set; }

    public decimal? DeclaredCargoValue { get; private set; }
    public string? DeclaredCargoCurrencyCode { get; private set; }
    public bool IsNegotiable { get; private set; }
    public decimal? FreightPriceAmount { get; private set; }
    public string? LoadCurrency { get; private set; }
    public string? DraftAudience { get; private set; }
    public bool HasDocRulesSnapshot { get; private set; }
    public int? LatestDocSnapshotCycle { get; private set; }

    public uint RowVersion { get; private set; }

    public static Load CreateDraft(
        Guid ownerAccountId,
        string loadSource,
        string bookingModel,
        string? idempotencyKey,
        DateTimeOffset nowUtc)
    {
        return new Load
        {
            LoadId = Guid.CreateVersion7(),
            OwnerAccountId = ownerAccountId,
            LoadSource = loadSource.Trim(),
            BookingModel = bookingModel.Trim(),
            LoadStatus = "Draft",
            DraftVersion = 1,
            IdempotencyKey = string.IsNullOrWhiteSpace(idempotencyKey) ? null : idempotencyKey.Trim(),
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
            IsDeleted = false,
            TruckTypeSelectionMode = "Standard",
        };
    }

    public void UpdateDraftDetails(
        string? shipperReferenceNumber,
        string? externalClientName,
        string? externalClientReference,
        Guid? primaryCargoCategoryId,
        string? customCargoCategoryName,
        string? weightInputMode,
        decimal? enteredWeightValue,
        Guid? preferredWeightUnitId,
        decimal? estimatedTotalWeightKg,
        decimal? estimatedTotalVolumeCbm,
        DateTimeOffset? pickupWindowStartUtc,
        DateTimeOffset? pickupWindowEndUtc,
        DateTimeOffset? deliveryDeadlineUtc,
        decimal? estimatedDistanceKm,
        string truckTypeSelectionMode,
        Guid? selectedPresetId,
        Guid? truckTypeId,
        string? customTruckSpecification,
        Guid? bodyTypeId,
        Guid? trailerTypeId,
        decimal? requiredTempMinC,
        decimal? requiredTempMaxC,
        string? tempControlMode,
        bool requiresSpecialPermit,
        string? handlingInstructions,
        decimal? declaredCargoValue,
        string? declaredCargoCurrencyCode,
        bool isNegotiable,
        decimal? freightPriceAmount,
        string? loadCurrency,
        DateTimeOffset nowUtc,
        bool isInitialCreate = false,
        string? draftAudience = null)
    {
        ShipperReferenceNumber = LoadSource == "ShipperLoad" ? TrimOrNull(shipperReferenceNumber) : null;
        ExternalClientName = LoadSource == "Outbound" ? TrimOrNull(externalClientName) : null;
        ExternalClientReference = LoadSource == "Outbound" ? TrimOrNull(externalClientReference) : null;
        PrimaryCargoCategoryId = primaryCargoCategoryId;
        CustomCargoCategoryName = TrimOrNull(customCargoCategoryName);
        WeightInputMode = TrimOrNull(weightInputMode);
        EnteredWeightValue = enteredWeightValue;
        PreferredWeightUnitId = preferredWeightUnitId;
        EstimatedTotalWeightKg = estimatedTotalWeightKg;
        EstimatedTotalVolumeCbm = estimatedTotalVolumeCbm;
        PickupWindowStartUtc = pickupWindowStartUtc;
        PickupWindowEndUtc = pickupWindowEndUtc;
        DeliveryDeadlineUtc = deliveryDeadlineUtc;
        if (estimatedDistanceKm.HasValue || isInitialCreate)
        {
            EstimatedDistanceKm = estimatedDistanceKm;
        }
        TruckTypeSelectionMode = string.IsNullOrWhiteSpace(truckTypeSelectionMode) ? "Standard" : truckTypeSelectionMode.Trim();
        SelectedPresetId = selectedPresetId;
        TruckTypeId = truckTypeId;
        CustomTruckSpecification = TrimOrNull(customTruckSpecification);
        BodyTypeId = bodyTypeId;
        TrailerTypeId = trailerTypeId;
        RequiredTempMinC = requiredTempMinC;
        RequiredTempMaxC = requiredTempMaxC;
        TempControlMode = TrimOrNull(tempControlMode);
        RequiresSpecialPermit = requiresSpecialPermit;
        HandlingInstructions = TrimOrNull(handlingInstructions);
        DeclaredCargoValue = declaredCargoValue;
        DeclaredCargoCurrencyCode = TrimOrNull(declaredCargoCurrencyCode)?.ToUpperInvariant();
        IsNegotiable = isNegotiable;
        FreightPriceAmount = freightPriceAmount;
        LoadCurrency = TrimOrNull(loadCurrency)?.ToUpperInvariant();
        if (string.Equals(LoadSource, "Outbound", StringComparison.OrdinalIgnoreCase))
        {
            DraftAudience = "IndependentDriversOnly";
        }
        else if (!string.IsNullOrWhiteSpace(draftAudience))
        {
            DraftAudience = draftAudience.Trim();
        }
        if (!isInitialCreate)
        {
            DraftVersion++;
        }
        UpdatedAtUtc = nowUtc;
    }

    public void SetDraftAudience(string audience)
    {
        if (!string.IsNullOrWhiteSpace(audience))
        {
            DraftAudience = audience.Trim();
        }
    }

    public void SoftDeleteDraft(Guid actorUserId, string? reason, DateTimeOffset nowUtc)
    {
        IsDeleted = true;
        DeletedAtUtc = nowUtc;
        DeletedByActorUserId = actorUserId;
        DeletionReason = TrimOrNull(reason);
        UpdatedAtUtc = nowUtc;
    }

    public void AssignCreationBatch(Guid creationBatchId, int batchSequenceNumber)
    {
        CreationBatchId = creationBatchId;
        BatchSequenceNumber = batchSequenceNumber;
    }

    public void BumpLocationsUpdated(decimal? estimatedDistanceKm, DateTimeOffset nowUtc)
    {
        if (estimatedDistanceKm.HasValue)
        {
            EstimatedDistanceKm = estimatedDistanceKm;
        }
        DraftVersion++;
        UpdatedAtUtc = nowUtc;
    }

    public void ApplyItemAggregates(
        decimal? itemizedWeightKg,
        decimal? itemizedVolumeCbm)
    {
        if (string.Equals(WeightInputMode, "ItemizedWeightRequired", StringComparison.Ordinal))
        {
            EnteredWeightValue = null;
            PreferredWeightUnitId = null;
            EstimatedTotalWeightKg = itemizedWeightKg;
        }

        if (itemizedVolumeCbm is > 0)
        {
            EstimatedTotalVolumeCbm = decimal.Round(itemizedVolumeCbm.Value, 3, MidpointRounding.AwayFromZero);
        }
    }

    public void BumpItemsUpdated(DateTimeOffset nowUtc)
    {
        DraftVersion++;
        UpdatedAtUtc = nowUtc;
    }

    public void BumpDraftUpdated(DateTimeOffset nowUtc)
    {
        DraftVersion++;
        UpdatedAtUtc = nowUtc;
    }

    public void MarkPublished(DateTimeOffset nowUtc)
    {
        FirstPublishedAtUtc ??= nowUtc;
        LoadStatus = "Published";
        DraftVersion++;
        UpdatedAtUtc = nowUtc;
    }

    public void MarkDocRulesSnapshotCaptured(int cycleNumber)
    {
        HasDocRulesSnapshot = true;
        LatestDocSnapshotCycle = Math.Max(1, cycleNumber);
    }

    public void SetOperationalStatus(string targetStatus, DateTimeOffset nowUtc)
    {
        if (LoadStatus != targetStatus)
        {
            LoadStatus = targetStatus;
            DraftVersion++;
        }
        UpdatedAtUtc = nowUtc;
    }

    private static string? TrimOrNull(string? v) =>
        string.IsNullOrWhiteSpace(v) ? null : v.Trim();
}
