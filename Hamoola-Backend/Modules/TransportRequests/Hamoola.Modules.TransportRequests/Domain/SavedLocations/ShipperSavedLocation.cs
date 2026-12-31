using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.TransportRequests.Domain.SavedLocations;

/// <summary>
/// Shipper-owned facility address book entry (<c>transport_requests.shipper_saved_locations</c>).
/// Stores private ExactPin, contact, dock hours, and gate instructions that copy independently
/// into <c>LoadLocation</c> stops without mutating historical loads.
/// </summary>
public sealed class ShipperSavedLocation
{
    public static readonly HashSet<string> AllowedRoles = new(StringComparer.Ordinal)
    {
        "Pickup",
        "Dropoff",
        "Both",
    };

    public static readonly HashSet<string> AllowedAppointmentModes = new(StringComparer.Ordinal)
    {
        "FirstComeFirstServed",
        "AppointmentRequired",
    };

    public static readonly HashSet<string> AllowedGateTags = new(StringComparer.Ordinal)
    {
        "truck_gate",
        "entry_permit",
        "forklift_available",
        "weighbridge",
    };

    public static readonly HashSet<string> AllowedPrecisions = new(StringComparer.Ordinal)
    {
        "ExactPin",
        "HubCenter",
        "CityCenterApprox",
    };

    private ShipperSavedLocation() { }

    public Guid SavedLocationId { get; private set; }
    public Guid OwnerAccountId { get; private set; }
    public Guid CreatedByUserId { get; private set; }

    public string Label { get; private set; } = string.Empty;
    public string? FacilityName { get; private set; }
    public string LocationRole { get; private set; } = "Both";

    public bool IsFavorite { get; private set; }
    public bool IsDefaultPickup { get; private set; }
    public bool IsDefaultDropoff { get; private set; }

    public Guid? RegionId { get; private set; }
    public Guid? CityId { get; private set; }
    public Guid? LogisticsHubId { get; private set; }
    public Guid? LogisticsHubAccessPointId { get; private set; }
    public Guid? DistrictId { get; private set; }
    public string? CustomCityName { get; private set; }
    public string? CustomDistrictName { get; private set; }

    public decimal? Latitude { get; private set; }
    public decimal? Longitude { get; private set; }
    public string? CoordinatePrecision { get; private set; }

    public string? AddressLine { get; private set; }
    public string? LocationLandmarkNotes { get; private set; }
    public string? ContactName { get; private set; }
    public string? ContactPhone { get; private set; }

    public string? OperatingHoursSummary { get; private set; }
    public bool Is24Hours { get; private set; }
    public string AppointmentMode { get; private set; } = "FirstComeFirstServed";
    public string? GateInstructions { get; private set; }
    public string[] GateTags { get; private set; } = [];

    public int UsageCount { get; private set; }
    public DateTimeOffset? LastUsedAtUtc { get; private set; }
    public bool IsArchived { get; private set; }

    public int ConcurrencyVersion { get; private set; } = 1;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static Result<ShipperSavedLocation> Create(
        Guid ownerAccountId,
        Guid createdByUserId,
        string label,
        string? facilityName,
        string? locationRole,
        bool isFavorite,
        bool isDefaultPickup,
        bool isDefaultDropoff,
        Guid? regionId,
        Guid? cityId,
        Guid? logisticsHubId,
        Guid? logisticsHubAccessPointId,
        Guid? districtId,
        string? customCityName,
        string? customDistrictName,
        decimal? latitude,
        decimal? longitude,
        string? coordinatePrecision,
        string? addressLine,
        string? locationLandmarkNotes,
        string? contactName,
        string? contactPhone,
        string? operatingHoursSummary,
        bool is24Hours,
        string? appointmentMode,
        string? gateInstructions,
        IReadOnlyCollection<string>? gateTags,
        DateTimeOffset nowUtc)
    {
        var entity = new ShipperSavedLocation
        {
            SavedLocationId = Guid.CreateVersion7(),
            OwnerAccountId = ownerAccountId,
            CreatedByUserId = createdByUserId,
            UsageCount = 0,
            IsArchived = false,
            ConcurrencyVersion = 1,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };

        var applyRes = entity.ApplyFields(
            label, facilityName, locationRole, isFavorite, isDefaultPickup, isDefaultDropoff,
            regionId, cityId, logisticsHubId, logisticsHubAccessPointId, districtId,
            customCityName, customDistrictName, latitude, longitude, coordinatePrecision,
            addressLine, locationLandmarkNotes, contactName, contactPhone,
            operatingHoursSummary, is24Hours, appointmentMode, gateInstructions, gateTags,
            nowUtc, bumpVersion: false);

        return applyRes.IsSuccess
            ? Result<ShipperSavedLocation>.Success(entity)
            : Result<ShipperSavedLocation>.Failure(applyRes.Error!);
    }

    public Result Update(
        string label,
        string? facilityName,
        string? locationRole,
        bool isFavorite,
        bool isDefaultPickup,
        bool isDefaultDropoff,
        Guid? regionId,
        Guid? cityId,
        Guid? logisticsHubId,
        Guid? logisticsHubAccessPointId,
        Guid? districtId,
        string? customCityName,
        string? customDistrictName,
        decimal? latitude,
        decimal? longitude,
        string? coordinatePrecision,
        string? addressLine,
        string? locationLandmarkNotes,
        string? contactName,
        string? contactPhone,
        string? operatingHoursSummary,
        bool is24Hours,
        string? appointmentMode,
        string? gateInstructions,
        IReadOnlyCollection<string>? gateTags,
        DateTimeOffset nowUtc) =>
        ApplyFields(
            label, facilityName, locationRole, isFavorite, isDefaultPickup, isDefaultDropoff,
            regionId, cityId, logisticsHubId, logisticsHubAccessPointId, districtId,
            customCityName, customDistrictName, latitude, longitude, coordinatePrecision,
            addressLine, locationLandmarkNotes, contactName, contactPhone,
            operatingHoursSummary, is24Hours, appointmentMode, gateInstructions, gateTags,
            nowUtc, bumpVersion: true);

    public Result UpdatePins(
        bool? isFavorite,
        bool? isDefaultPickup,
        bool? isDefaultDropoff,
        DateTimeOffset nowUtc)
    {
        var nextPickup = isDefaultPickup ?? IsDefaultPickup;
        var nextDropoff = isDefaultDropoff ?? IsDefaultDropoff;
        if ((nextPickup && LocationRole == "Dropoff") || (nextDropoff && LocationRole == "Pickup"))
        {
            return Result.Failure(
                new DomainError("TransportRequests.SavedLocations.DefaultRoleMismatch", ErrorKind.Unprocessable));
        }

        if (isFavorite.HasValue) IsFavorite = isFavorite.Value;
        if (isDefaultPickup.HasValue) IsDefaultPickup = isDefaultPickup.Value;
        if (isDefaultDropoff.HasValue) IsDefaultDropoff = isDefaultDropoff.Value;
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public void ClearDefaultPickup(DateTimeOffset nowUtc)
    {
        if (!IsDefaultPickup) return;
        IsDefaultPickup = false;
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
    }

    public void ClearDefaultDropoff(DateTimeOffset nowUtc)
    {
        if (!IsDefaultDropoff) return;
        IsDefaultDropoff = false;
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
    }

    public void RecordUsage(DateTimeOffset nowUtc)
    {
        UsageCount++;
        LastUsedAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;
    }

    public void Archive(DateTimeOffset nowUtc)
    {
        IsArchived = true;
        IsDefaultPickup = false;
        IsDefaultDropoff = false;
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
    }

    public void Restore(DateTimeOffset nowUtc)
    {
        IsArchived = false;
        IsDefaultPickup = false;
        IsDefaultDropoff = false;
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
    }

    private Result ApplyFields(
        string label,
        string? facilityName,
        string? locationRole,
        bool isFavorite,
        bool isDefaultPickup,
        bool isDefaultDropoff,
        Guid? regionId,
        Guid? cityId,
        Guid? logisticsHubId,
        Guid? logisticsHubAccessPointId,
        Guid? districtId,
        string? customCityName,
        string? customDistrictName,
        decimal? latitude,
        decimal? longitude,
        string? coordinatePrecision,
        string? addressLine,
        string? locationLandmarkNotes,
        string? contactName,
        string? contactPhone,
        string? operatingHoursSummary,
        bool is24Hours,
        string? appointmentMode,
        string? gateInstructions,
        IReadOnlyCollection<string>? gateTags,
        DateTimeOffset nowUtc,
        bool bumpVersion)
    {
        var trimmedLabel = label?.Trim() ?? string.Empty;
        if (trimmedLabel.Length < 2 || trimmedLabel.Length > 120)
        {
            return Result.Failure(
                new DomainError("TransportRequests.SavedLocations.InvalidLabel", ErrorKind.Validation));
        }

        var normalizedRole = string.IsNullOrWhiteSpace(locationRole) ? "Both" : locationRole.Trim();
        if (!AllowedRoles.Contains(normalizedRole))
        {
            return Result.Failure(
                new DomainError("TransportRequests.SavedLocations.InvalidRole", ErrorKind.Validation));
        }

        var normalizedAppointment = string.IsNullOrWhiteSpace(appointmentMode)
            ? "FirstComeFirstServed"
            : appointmentMode.Trim();
        if (!AllowedAppointmentModes.Contains(normalizedAppointment))
        {
            return Result.Failure(
                new DomainError("TransportRequests.SavedLocations.InvalidAppointmentMode", ErrorKind.Validation));
        }

        if (latitude.HasValue != longitude.HasValue)
        {
            return Result.Failure(
                new DomainError("TransportRequests.SavedLocations.InvalidCoordinates", ErrorKind.Validation));
        }

        if ((isDefaultPickup && normalizedRole == "Dropoff")
            || (isDefaultDropoff && normalizedRole == "Pickup"))
        {
            return Result.Failure(
                new DomainError("TransportRequests.SavedLocations.DefaultRoleMismatch", ErrorKind.Unprocessable));
        }

        if (latitude.HasValue && (latitude.Value < -90m || latitude.Value > 90m || longitude!.Value < -180m || longitude.Value > 180m))
        {
            return Result.Failure(
                new DomainError("TransportRequests.SavedLocations.InvalidCoordinates", ErrorKind.Validation));
        }

        string? normalizedPrecision = null;
        if (latitude.HasValue)
        {
            if (string.IsNullOrWhiteSpace(coordinatePrecision))
            {
                return Result.Failure(
                    new DomainError("TransportRequests.SavedLocations.CoordinatePrecisionRequired", ErrorKind.Validation));
            }
            normalizedPrecision = coordinatePrecision.Trim();
            if (!AllowedPrecisions.Contains(normalizedPrecision))
            {
                return Result.Failure(
                    new DomainError("TransportRequests.SavedLocations.InvalidCoordinates", ErrorKind.Validation));
            }
        }

        var trimmedCustomCity = TrimOrNull(customCityName);
        if (!cityId.HasValue && !logisticsHubId.HasValue && trimmedCustomCity is null && !latitude.HasValue)
        {
            return Result.Failure(
                new DomainError("TransportRequests.SavedLocations.AnchorRequired", ErrorKind.Unprocessable));
        }

        var normalizedTags = (gateTags ?? [])
            .Where(t => !string.IsNullOrWhiteSpace(t))
            .Select(t => t.Trim())
            .Distinct(StringComparer.Ordinal)
            .ToArray();

        if (normalizedTags.Any(t => !AllowedGateTags.Contains(t)))
        {
            return Result.Failure(
                new DomainError("TransportRequests.SavedLocations.InvalidGateTag", ErrorKind.Validation));
        }

        Label = trimmedLabel;
        FacilityName = TrimOrNull(facilityName);
        LocationRole = normalizedRole;
        IsFavorite = isFavorite;
        IsDefaultPickup = isDefaultPickup;
        IsDefaultDropoff = isDefaultDropoff;

        RegionId = regionId;
        CityId = cityId;
        LogisticsHubId = logisticsHubId;
        LogisticsHubAccessPointId = logisticsHubId.HasValue ? logisticsHubAccessPointId : null;
        DistrictId = districtId;
        CustomCityName = trimmedCustomCity;
        CustomDistrictName = TrimOrNull(customDistrictName);

        Latitude = latitude.HasValue ? decimal.Round(latitude.Value, 6, MidpointRounding.AwayFromZero) : null;
        Longitude = longitude.HasValue ? decimal.Round(longitude.Value, 6, MidpointRounding.AwayFromZero) : null;
        CoordinatePrecision = normalizedPrecision;

        AddressLine = TrimOrNull(addressLine);
        LocationLandmarkNotes = TrimOrNull(locationLandmarkNotes);
        ContactName = TrimOrNull(contactName);
        ContactPhone = TrimOrNull(contactPhone);

        Is24Hours = is24Hours;
        OperatingHoursSummary = is24Hours ? "24/7" : TrimOrNull(operatingHoursSummary);
        AppointmentMode = normalizedAppointment;
        GateInstructions = TrimOrNull(gateInstructions);
        GateTags = normalizedTags;

        if (bumpVersion)
        {
            ConcurrencyVersion++;
        }

        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    private static string? TrimOrNull(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
