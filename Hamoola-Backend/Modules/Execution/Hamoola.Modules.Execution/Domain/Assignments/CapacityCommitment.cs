namespace Hamoola.Modules.Execution.Domain.Assignments;

/// <summary>
/// C-Lite operational capacity commitment (<c>execution.capacity_commitments</c>, DEC-PROD-008).
/// Prevents double-counting between award commitment and PH06 assignment, enforces time-window
/// overlap guards on vehicles/drivers (by ID or normalized plate/phone), and releases on completion/reversal.
/// </summary>
public sealed class CapacityCommitment
{
    /// <summary>
    /// Approved default reservation window duration when <see cref="WindowEndUtc"/> is omitted (24 hours).
    /// </summary>
    public static readonly TimeSpan DefaultWindowDuration = TimeSpan.FromHours(24);

    private CapacityCommitment() { }

    public Guid CommitmentId { get; private set; }
    public Guid AssignmentId { get; private set; }
    public Guid AwardId { get; private set; }
    public Guid LoadId { get; private set; }
    public Guid ProviderAccountId { get; private set; }
    public Guid? AssignedVehicleId { get; private set; }
    public Guid? AssignedDriverId { get; private set; }
    public string? AssignedVehiclePlateNormalized { get; private set; }
    public string? AssignedDriverPhoneNormalized { get; private set; }
    public string CommitmentStatus { get; private set; } = "Committed";
    public DateTimeOffset WindowStartUtc { get; private set; }
    public DateTimeOffset? WindowEndUtc { get; private set; }
    public DateTimeOffset? ReleasedAtUtc { get; private set; }
    public string? ReleaseReason { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static CapacityCommitment CommitForAssignment(
        Guid assignmentId,
        Guid awardId,
        Guid loadId,
        Guid providerAccountId,
        DateTimeOffset windowStartUtc,
        DateTimeOffset? windowEndUtc,
        DateTimeOffset nowUtc) => new()
        {
            CommitmentId = Guid.CreateVersion7(),
            AssignmentId = assignmentId,
            AwardId = awardId,
            LoadId = loadId,
            ProviderAccountId = providerAccountId,
            CommitmentStatus = "Committed",
            WindowStartUtc = windowStartUtc,
            WindowEndUtc = windowEndUtc,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };

    public void BindAssignedResources(
        Guid? driverId,
        Guid? vehicleId,
        string? normalizedPlate,
        string? normalizedPhone,
        DateTimeOffset nowUtc)
    {
        AssignedDriverId = driverId;
        AssignedVehicleId = vehicleId;
        AssignedVehiclePlateNormalized = NormalizePlate(normalizedPlate);
        AssignedDriverPhoneNormalized = NormalizePhone(normalizedPhone);
        UpdatedAtUtc = nowUtc;
    }

    public static DateTimeOffset EffectiveEndUtc(DateTimeOffset startUtc, DateTimeOffset? endUtc) =>
        endUtc.HasValue && endUtc.Value > startUtc ? endUtc.Value : startUtc.Add(DefaultWindowDuration);

    /// <summary>
    /// Half-open interval overlap check: back-to-back trips touching at the exact boundary do NOT conflict.
    /// </summary>
    public static bool WindowsOverlap(
        DateTimeOffset startA,
        DateTimeOffset? endA,
        DateTimeOffset startB,
        DateTimeOffset? endB)
    {
        var effEndA = EffectiveEndUtc(startA, endA);
        var effEndB = EffectiveEndUtc(startB, endB);
        return startA < effEndB && startB < effEndA;
    }

    public static string? NormalizePlate(string? plate)
    {
        if (string.IsNullOrWhiteSpace(plate))
        {
            return null;
        }

        var buffer = new char[plate.Length];
        var count = 0;
        foreach (var raw in plate)
        {
            var ch = NormalizeArabicIndicDigit(raw);
            ch = ch switch
            {
                'أ' or 'إ' or 'آ' => 'ا',
                'ة' => 'ه',
                'ى' => 'ي',
                _ => char.ToUpperInvariant(ch),
            };
            if (char.IsLetterOrDigit(ch))
            {
                buffer[count++] = ch;
            }
        }

        return count == 0 ? null : new string(buffer, 0, count);
    }

    public static string? NormalizePhone(string? phone)
    {
        if (string.IsNullOrWhiteSpace(phone))
        {
            return null;
        }

        var buffer = new char[phone.Length];
        var count = 0;
        foreach (var raw in phone)
        {
            var ch = NormalizeArabicIndicDigit(raw);
            if (char.IsAsciiDigit(ch))
            {
                buffer[count++] = ch;
            }
        }

        return count == 0 ? null : new string(buffer, 0, count);
    }

    private static char NormalizeArabicIndicDigit(char ch) => ch switch
    {
        >= '\u0660' and <= '\u0669' => (char)('0' + (ch - '\u0660')),
        >= '\u06F0' and <= '\u06F9' => (char)('0' + (ch - '\u06F0')),
        _ => ch,
    };

    public void Release(string status, string reason, DateTimeOffset nowUtc)
    {
        if (CommitmentStatus != "Committed")
        {
            return;
        }

        CommitmentStatus = status;
        ReleaseReason = reason.Trim();
        ReleasedAtUtc = nowUtc;
        UpdatedAtUtc = nowUtc;
    }
}
