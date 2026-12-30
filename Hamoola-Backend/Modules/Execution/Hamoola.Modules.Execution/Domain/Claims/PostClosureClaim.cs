using System.Text.Json;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Execution.Domain.Delivery;

namespace Hamoola.Modules.Execution.Domain.Claims;

/// <summary>
/// Independent post-closure claim mapped to <c>execution.post_closure_claims</c> (PH09 &amp; DEC-PROD-013).
/// Never reopens ePOD/OTP or reverses the settled freight payout; enforces attachment LegalHold.
/// </summary>
public sealed class PostClosureClaim
{
    public static readonly HashSet<string> AllowedCategories = new(StringComparer.Ordinal)
    {
        "CargoDamage",
        "CargoShortage",
        "LateDeliveryPenalty",
        "DocumentDiscrepancy",
        "OtherOperationalClaim",
    };

    public static readonly HashSet<string> AllowedLiableParties = new(StringComparer.Ordinal)
    {
        "None", "Provider", "Owner", "Shared", "ForceMajeure",
    };

    private PostClosureClaim() { }

    public Guid ClaimId { get; private set; }
    public string ClaimCode { get; private set; } = string.Empty;
    public Guid AssignmentId { get; private set; }
    public Guid LoadId { get; private set; }
    public Guid AwardId { get; private set; }
    public string PublicLoadNumber { get; private set; } = string.Empty;

    public Guid FiledByAccountId { get; private set; }
    public Guid FiledByActorUserId { get; private set; }
    public string FiledByRole { get; private set; } = string.Empty;
    public Guid AgainstAccountId { get; private set; }

    public string ClaimCategory { get; private set; } = string.Empty;
    public string ClaimSummary { get; private set; } = string.Empty;
    public decimal? ClaimedAmount { get; private set; }
    public string CurrencyCode { get; private set; } = "YER";
    public string EvidenceFilesJson { get; private set; } = "[]";

    public string ClaimStatus { get; private set; } = "Filed";
    public bool LegalHoldApplied { get; private set; } = true;

    public Guid? InvestigatedByAdminId { get; private set; }
    public string? InvestigationNotes { get; private set; }
    public DateTimeOffset? InvestigatedAtUtc { get; private set; }

    public string? LiableParty { get; private set; }
    public decimal? ApprovedCompensationAmount { get; private set; }
    public string? SettlementChannel { get; private set; }
    public Guid? SecurityDepositCaseId { get; private set; }
    public string? DecisionNotes { get; private set; }
    public Guid? DecidedBySuperAdminId { get; private set; }
    public DateTimeOffset? DecidedAtUtc { get; private set; }

    public int ConcurrencyVersion { get; private set; } = 1;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static Result<PostClosureClaim> File(
        Guid assignmentId,
        Guid loadId,
        Guid awardId,
        string publicLoadNumber,
        Guid filedByAccountId,
        Guid filedByActorUserId,
        string filedByRole,
        Guid againstAccountId,
        string category,
        string summary,
        decimal? claimedAmount,
        string currencyCode,
        DateTimeOffset nowUtc)
    {
        if (!AllowedCategories.Contains(category) || string.IsNullOrWhiteSpace(summary) || summary.Trim().Length < 10)
        {
            return Result<PostClosureClaim>.Failure(
                new DomainError("Execution.Claims.InvalidPayload", ErrorKind.Validation));
        }

        if (claimedAmount.HasValue && claimedAmount.Value <= 0m)
        {
            return Result<PostClosureClaim>.Failure(
                new DomainError("Execution.Claims.InvalidPayload", ErrorKind.Validation));
        }

        var id = Guid.CreateVersion7();
        var fallbackCode = $"CLM-{nowUtc:yy}-{id.ToString("N")[..6].ToUpperInvariant()}";

        return Result<PostClosureClaim>.Success(new PostClosureClaim
        {
            ClaimId = id,
            ClaimCode = fallbackCode,
            AssignmentId = assignmentId,
            LoadId = loadId,
            AwardId = awardId,
            PublicLoadNumber = publicLoadNumber,
            FiledByAccountId = filedByAccountId,
            FiledByActorUserId = filedByActorUserId,
            FiledByRole = filedByRole,
            AgainstAccountId = againstAccountId,
            ClaimCategory = category,
            ClaimSummary = summary.Trim(),
            ClaimedAmount = claimedAmount.HasValue ? decimal.Round(claimedAmount.Value, 2, MidpointRounding.AwayFromZero) : null,
            CurrencyCode = currencyCode.Trim().ToUpperInvariant(),
            EvidenceFilesJson = "[]",
            ClaimStatus = "Filed",
            LegalHoldApplied = true,
            ConcurrencyVersion = 1,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        });
    }

    public IReadOnlyList<DeliveryEvidenceFileRef> ParseEvidenceFiles()
    {
        try
        {
            return JsonSerializer.Deserialize<List<DeliveryEvidenceFileRef>>(EvidenceFilesJson) ?? [];
        }
        catch
        {
            return [];
        }
    }

    public void AddEvidenceFile(DeliveryEvidenceFileRef file, DateTimeOffset nowUtc)
    {
        var files = ParseEvidenceFiles().ToList();
        files.Add(file with { LegalHoldActive = true });
        EvidenceFilesJson = JsonSerializer.Serialize(files);
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
    }

    public Result RecordInvestigation(
        Guid adminUserId,
        string notes,
        string? preliminaryLiableParty,
        DateTimeOffset nowUtc)
    {
        if (ClaimStatus is not ("Filed" or "UnderInvestigation" or "LiabilityDetermined"))
        {
            return Result.Failure(new DomainError("Execution.Claims.InvalidTransition", ErrorKind.Conflict));
        }

        if (string.IsNullOrWhiteSpace(notes) || notes.Trim().Length < 5)
        {
            return Result.Failure(new DomainError("Execution.Milestone.NotesRequired", ErrorKind.Validation));
        }

        if (!string.IsNullOrWhiteSpace(preliminaryLiableParty) && !AllowedLiableParties.Contains(preliminaryLiableParty))
        {
            return Result.Failure(new DomainError("Execution.Claims.DecisionNotesRequired", ErrorKind.Validation));
        }

        InvestigatedByAdminId = adminUserId;
        InvestigationNotes = notes.Trim();
        InvestigatedAtUtc = nowUtc;
        if (!string.IsNullOrWhiteSpace(preliminaryLiableParty))
        {
            LiableParty = preliminaryLiableParty;
            ClaimStatus = "LiabilityDetermined";
        }
        else
        {
            ClaimStatus = "UnderInvestigation";
        }

        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public Result FinalizeDecision(
        Guid superAdminUserId,
        string outcomeStatus,
        string liableParty,
        decimal? approvedCompensationAmount,
        string settlementChannel,
        Guid? securityDepositCaseId,
        string decisionNotes,
        DateTimeOffset nowUtc)
    {
        if (ClaimStatus is "SettledViaSecurityDeposit" or "SettledManually" or "RejectedClosed")
        {
            return Result.Failure(new DomainError("Execution.Claims.InvalidTransition", ErrorKind.Conflict));
        }

        if (outcomeStatus is not ("CompensationApproved" or "SettledViaSecurityDeposit" or "SettledManually" or "RejectedClosed"))
        {
            return Result.Failure(new DomainError("Execution.Claims.InvalidTransition", ErrorKind.Validation));
        }

        if (!AllowedLiableParties.Contains(liableParty) || string.IsNullOrWhiteSpace(decisionNotes) || decisionNotes.Trim().Length < 10)
        {
            return Result.Failure(new DomainError("Execution.Claims.DecisionNotesRequired", ErrorKind.Validation));
        }

        if (settlementChannel is not ("SecurityDepositDeduction" or "ManualSettlement" or "NoCompensation"))
        {
            return Result.Failure(new DomainError("Execution.Claims.InvalidTransition", ErrorKind.Validation));
        }

        ClaimStatus = outcomeStatus;
        LiableParty = liableParty;
        ApprovedCompensationAmount = approvedCompensationAmount.HasValue
            ? decimal.Round(Math.Max(0m, approvedCompensationAmount.Value), 2, MidpointRounding.AwayFromZero)
            : null;
        SettlementChannel = settlementChannel;
        SecurityDepositCaseId = securityDepositCaseId;
        DecisionNotes = decisionNotes.Trim();
        DecidedBySuperAdminId = superAdminUserId;
        DecidedAtUtc = nowUtc;
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }
}
