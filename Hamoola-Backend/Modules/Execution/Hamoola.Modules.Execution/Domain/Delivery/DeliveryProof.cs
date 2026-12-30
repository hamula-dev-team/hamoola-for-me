using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Hamoola.BuildingBlocks.Results;

namespace Hamoola.Modules.Execution.Domain.Delivery;

public sealed record DeliveryEvidenceFileRef(
    Guid FileId,
    string FileName,
    string MimeType,
    long FileSizeBytes,
    string StorageKey,
    string FileHashSha256,
    DateTimeOffset UploadedAtUtc,
    Guid UploadedByActorId,
    bool LegalHoldActive = false);

/// <summary>
/// PH08 electronic Proof of Delivery (<c>execution.delivery_proofs</c>) with salted SHA-256 OTP,
/// attempt cap, DataProtection-encrypted owner display payload, and idempotent single-payout tracking.
/// </summary>
public sealed class DeliveryProof
{
    public const int DefaultOtpMaxAttempts = 5;
    public const int DefaultOtpValidityHours = 24;

    private DeliveryProof() { }

    public Guid DeliveryProofId { get; private set; }
    public Guid AssignmentId { get; private set; }
    public Guid LoadId { get; private set; }
    public Guid AwardId { get; private set; }

    public string ProofStatus { get; private set; } = "NotSubmitted";

    public string? OtpHashSha256 { get; private set; }
    public string? OtpSalt { get; private set; }
    public string? OtpProtectedPayload { get; private set; }
    public DateTimeOffset? OtpGeneratedAtUtc { get; private set; }
    public DateTimeOffset? OtpExpiresAtUtc { get; private set; }
    public int OtpAttemptCount { get; private set; }
    public int OtpMaxAttempts { get; private set; } = DefaultOtpMaxAttempts;
    public DateTimeOffset? OtpLockedAtUtc { get; private set; }
    public DateTimeOffset? OtpVerifiedAtUtc { get; private set; }
    public Guid? OtpVerifiedByActorId { get; private set; }

    public string? ReceiverName { get; private set; }
    public string? ReceiverPhone { get; private set; }
    public string? DeliveryNotes { get; private set; }
    public string EvidenceFilesJson { get; private set; } = "[]";
    public DateTimeOffset? SubmittedAtUtc { get; private set; }
    public Guid? SubmittedByActorId { get; private set; }

    public DateTimeOffset? ShipperConfirmationDeadlineUtc { get; private set; }
    public DateTimeOffset? ConfirmedAtUtc { get; private set; }
    public Guid? ConfirmedByActorId { get; private set; }
    public string? ConfirmedByRole { get; private set; }
    public string? AdminOverrideReason { get; private set; }

    public string? EscrowReleaseIdempotencyKey { get; private set; }
    public Guid? EscrowReleaseCommitId { get; private set; }
    public DateTimeOffset? EscrowReleasedAtUtc { get; private set; }
    public decimal? ReleasedNetPayoutAmount { get; private set; }
    public decimal? ReleasedPlatformFeeAmount { get; private set; }
    public string? ReleasedCurrencyCode { get; private set; }

    public int ConcurrencyVersion { get; private set; } = 1;
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }

    public static DeliveryProof CreateInitial(Guid assignmentId, Guid loadId, Guid awardId, DateTimeOffset nowUtc) => new()
    {
        DeliveryProofId = Guid.CreateVersion7(),
        AssignmentId = assignmentId,
        LoadId = loadId,
        AwardId = awardId,
        ProofStatus = "NotSubmitted",
        OtpMaxAttempts = DefaultOtpMaxAttempts,
        EvidenceFilesJson = "[]",
        ConcurrencyVersion = 1,
        CreatedAtUtc = nowUtc,
        UpdatedAtUtc = nowUtc,
    };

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
        files.Add(file);
        EvidenceFilesJson = JsonSerializer.Serialize(files);
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
    }

    public void ApplyLegalHoldToEvidenceFiles(DateTimeOffset nowUtc)
    {
        var files = ParseEvidenceFiles()
            .Select(f => f with { LegalHoldActive = true })
            .ToList();
        EvidenceFilesJson = JsonSerializer.Serialize(files);
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
    }

    public void IssueOtp(
        string otpHashSha256,
        string otpSalt,
        string otpProtectedPayload,
        DateTimeOffset nowUtc,
        int validityHours = DefaultOtpValidityHours)
    {
        OtpHashSha256 = otpHashSha256;
        OtpSalt = otpSalt;
        OtpProtectedPayload = otpProtectedPayload;
        OtpGeneratedAtUtc = nowUtc;
        OtpExpiresAtUtc = nowUtc.AddHours(Math.Max(1, validityHours));
        OtpAttemptCount = 0;
        OtpLockedAtUtc = null;
        if (ProofStatus == "NotSubmitted")
        {
            ProofStatus = "OtpIssued";
        }
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
    }

    public Result VerifyOtpCode(string candidateCode, Guid actorUserId, DateTimeOffset nowUtc)
    {
        if (string.IsNullOrWhiteSpace(OtpHashSha256) || string.IsNullOrWhiteSpace(OtpSalt))
        {
            return Result.Failure(new DomainError("Execution.Delivery.OtpExpired", ErrorKind.Conflict));
        }

        if (OtpLockedAtUtc.HasValue || OtpAttemptCount >= OtpMaxAttempts)
        {
            return Result.Failure(new DomainError("Execution.Delivery.OtpLocked", ErrorKind.Conflict));
        }

        if (OtpExpiresAtUtc.HasValue && nowUtc > OtpExpiresAtUtc.Value)
        {
            return Result.Failure(new DomainError("Execution.Delivery.OtpExpired", ErrorKind.Conflict));
        }

        var candidateHash = ComputeSaltedOtpHash(candidateCode.Trim(), OtpSalt);
        var expectedBytes = Encoding.UTF8.GetBytes(OtpHashSha256);
        var actualBytes = Encoding.UTF8.GetBytes(candidateHash);

        if (!CryptographicOperations.FixedTimeEquals(expectedBytes, actualBytes))
        {
            OtpAttemptCount++;
            if (OtpAttemptCount >= OtpMaxAttempts)
            {
                OtpLockedAtUtc = nowUtc;
            }
            ConcurrencyVersion++;
            UpdatedAtUtc = nowUtc;

            return Result.Failure(new DomainError(
                OtpLockedAtUtc.HasValue ? "Execution.Delivery.OtpLocked" : "Execution.Delivery.OtpInvalid",
                ErrorKind.Validation));
        }

        OtpVerifiedAtUtc = nowUtc;
        OtpVerifiedByActorId = actorUserId;
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
        return Result.Success();
    }

    public void RecordSubmission(
        string? receiverName,
        string? receiverPhone,
        string? deliveryNotes,
        Guid submittedByActorId,
        bool verifiedByOtp,
        DateTimeOffset nowUtc,
        int autoConfirmHours)
    {
        ReceiverName = string.IsNullOrWhiteSpace(receiverName) ? null : receiverName.Trim();
        ReceiverPhone = string.IsNullOrWhiteSpace(receiverPhone) ? null : receiverPhone.Trim();
        DeliveryNotes = string.IsNullOrWhiteSpace(deliveryNotes) ? null : deliveryNotes.Trim();
        SubmittedAtUtc = nowUtc;
        SubmittedByActorId = submittedByActorId;
        ProofStatus = verifiedByOtp ? "VerifiedByOtp" : "PendingShipperConfirmation";
        ShipperConfirmationDeadlineUtc = verifiedByOtp ? null : nowUtc.AddHours(Math.Max(1, autoConfirmHours));
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
    }

    public void MarkSettled(
        string finalProofStatus,
        Guid confirmedByActorId,
        string confirmedByRole,
        string idempotencyKey,
        Guid ledgerCommitId,
        decimal netPayout,
        decimal platformFee,
        string currencyCode,
        DateTimeOffset nowUtc,
        string? overrideReason = null)
    {
        ProofStatus = finalProofStatus;
        ConfirmedAtUtc = nowUtc;
        ConfirmedByActorId = confirmedByActorId;
        ConfirmedByRole = confirmedByRole;
        AdminOverrideReason = string.IsNullOrWhiteSpace(overrideReason) ? null : overrideReason.Trim();
        EscrowReleaseIdempotencyKey = idempotencyKey;
        EscrowReleaseCommitId = ledgerCommitId;
        EscrowReleasedAtUtc = nowUtc;
        ReleasedNetPayoutAmount = netPayout;
        ReleasedPlatformFeeAmount = platformFee;
        ReleasedCurrencyCode = currencyCode;
        ConcurrencyVersion++;
        UpdatedAtUtc = nowUtc;
    }

    public static string GenerateNumericOtp(int digits = 6)
    {
        var max = (int)Math.Pow(10, digits);
        var value = RandomNumberGenerator.GetInt32(0, max);
        return value.ToString($"D{digits}");
    }

    public static string GenerateSalt() =>
        Convert.ToHexString(RandomNumberGenerator.GetBytes(16));

    public static string ComputeSaltedOtpHash(string otpCode, string salt)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes($"{salt}:{otpCode.Trim()}"));
        return Convert.ToHexString(bytes);
    }
}
