namespace Hamoola.TransportResources.Domain.Enums;

public enum VehicleUnitRole
{
    Integrated = 1,
    Tractor = 2,
    Trailer = 3
}

public enum VehicleType
{
    TractorOnly = 1,
    TractorWithTrailer = 2,
    HeavyTruck = 3,
    DumpTruck = 4,
    RefrigeratedTruck = 5,
    Dyna = 6,
    Tanker = 7,
    HeavyEquipmentCarrier = 8
}

public enum VehicleBodyType
{
    ClosedBox = 1,
    OpenSideBox = 2,
    Flatbed = 3,
    Refrigerated = 4,
    LiquidTanker = 5,
    HeavyEquipmentCarrier = 6,
    ContainerCarrier = 7,
    Tipper = 8,
    Custom = 9
}

public enum TrailerType
{
    Flatbed = 1,
    Box = 2,
    Refrigerated = 3,
    Tanker = 4,
    Tipper = 5,
    Lowbed = 6,
    ContainerChassis = 7,
    Curtainsider = 8,
    Custom = 9
}

public enum PayloadUnit
{
    Ton = 1,
    Kilogram = 2
}

public enum OwnershipProofType
{
    OwnershipDeed = 1,
    SaleContract = 2,
    OfficialOwnershipDocument = 3
}

public enum VehicleCombinationCompatibilityStatus
{
    PendingReview = 1,
    Compatible = 2,
    Incompatible = 3
}

