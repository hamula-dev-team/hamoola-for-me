using Hamoola.Modules.TransportRequests.Domain.Loads;
using Xunit;

namespace Hamoola.UnitTests.TransportRequests;

public sealed class Task2CDraftAudienceTests
{
    private static readonly DateTimeOffset Now = new(2027, 1, 1, 18, 0, 0, TimeSpan.Zero);

    [Fact]
    public void UpdateDraftDetails_OmittedAudiencePreservesSavedChoice_AndExplicitChoiceReplacesIt()
    {
        var load = Load.CreateDraft(
            Guid.CreateVersion7(),
            loadSource: "ShipperLoad",
            bookingModel: "Spot",
            idempotencyKey: null,
            nowUtc: Now);

        UpdateDraft(load, isInitialCreate: true, draftAudience: "TransportPartnersOnly");
        UpdateDraft(load, isInitialCreate: false);

        Assert.Equal("TransportPartnersOnly", load.DraftAudience);

        UpdateDraft(load, isInitialCreate: false, draftAudience: "IndependentDriversOnly");

        Assert.Equal("IndependentDriversOnly", load.DraftAudience);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("AllProviders")]
    [InlineData("TransportPartnersOnly")]
    public void UpdateDraftDetails_OutboundAlwaysUsesIndependentDriversOnly(string? requestedAudience)
    {
        var load = Load.CreateDraft(
            Guid.CreateVersion7(),
            loadSource: "Outbound",
            bookingModel: "Spot",
            idempotencyKey: null,
            nowUtc: Now);

        UpdateDraft(load, isInitialCreate: true, draftAudience: requestedAudience);

        Assert.Equal("IndependentDriversOnly", load.DraftAudience);
    }

    private static void UpdateDraft(Load load, bool isInitialCreate, string? draftAudience = null) =>
        load.UpdateDraftDetails(
            shipperReferenceNumber: null,
            externalClientName: null,
            externalClientReference: null,
            primaryCargoCategoryId: null,
            customCargoCategoryName: null,
            weightInputMode: null,
            enteredWeightValue: null,
            preferredWeightUnitId: null,
            estimatedTotalWeightKg: null,
            estimatedTotalVolumeCbm: null,
            pickupWindowStartUtc: null,
            pickupWindowEndUtc: null,
            deliveryDeadlineUtc: null,
            estimatedDistanceKm: null,
            truckTypeSelectionMode: "Standard",
            selectedPresetId: null,
            truckTypeId: null,
            customTruckSpecification: null,
            bodyTypeId: null,
            trailerTypeId: null,
            requiredTempMinC: null,
            requiredTempMaxC: null,
            tempControlMode: null,
            requiresSpecialPermit: false,
            handlingInstructions: null,
            declaredCargoValue: null,
            declaredCargoCurrencyCode: null,
            isNegotiable: true,
            freightPriceAmount: null,
            loadCurrency: null,
            nowUtc: Now,
            isInitialCreate: isInitialCreate,
            draftAudience: draftAudience);
}
