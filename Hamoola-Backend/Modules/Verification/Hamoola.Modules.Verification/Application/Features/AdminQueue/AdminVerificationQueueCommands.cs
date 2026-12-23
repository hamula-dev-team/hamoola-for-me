using Hamoola.BuildingBlocks.Contracts;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Verification.Application.Abstractions;

namespace Hamoola.Modules.Verification.Application.Features.AdminQueue;

/// <summary>Command for approving a verification request with optional officer corrections.</summary>
public sealed record ApproveVerificationCommand(
    Guid RequestId,
    Guid StaffId,
    IReadOnlyDictionary<string, string>? VerifiedData,
    int? AssignmentVersion = null);

/// <summary>Command for rejecting a verification request with a mandatory rejection reason.</summary>
public sealed record RejectVerificationCommand(
    Guid RequestId,
    Guid StaffId,
    string Reason,
    int? AssignmentVersion = null);

/// <summary>Command for claiming exclusive review ownership of a queued request.</summary>
public sealed record PickVerificationCommand(
    Guid RequestId,
    Guid StaffId);

/// <summary>Command for persisting intermediate verification review notes and corrected draft fields.</summary>
public sealed record SaveVerificationReviewDraftCommand(
    Guid RequestId,
    Guid StaffId,
    int AssignmentVersion,
    IReadOnlyDictionary<string, string>? DraftData,
    string? Notes);

/// <summary>Command for returning an active review assignment back to the shared verification queue.</summary>
public sealed record ReturnVerificationCommand(
    Guid RequestId,
    Guid ActorStaffId,
    int? AssignmentVersion,
    IReadOnlyDictionary<string, string>? DraftData,
    string? Notes,
    bool VoluntaryClose = false);

/// <summary>Command for supervisor takeover of a verification request.</summary>
public sealed record TakeoverVerificationCommand(
    Guid RequestId,
    Guid ActorStaffId);

/// <summary>Command for closing and cancelling an unresolvable verification request.</summary>
public sealed record CloseVerificationCommand(
    Guid RequestId,
    Guid ActorStaffId,
    string? Reason,
    int? AssignmentVersion = null);

internal static class QueuePolicyDefaults
{
    public const string TimeoutSettingKey = "verification.queue.review_timeout_minutes";
    public const string MaxActiveSettingKey = "verification.queue.max_active_assignments_per_staff";
    public const string CooldownSettingKey = "verification.queue.cooldown_minutes";
    public const int DefaultTimeoutMinutes = 20;
    public const int DefaultMaxActiveAssignments = 1;
    public const int DefaultCooldownMinutes = 5;

    public static async Task<(int TimeoutMinutes, int MaxActiveAssignments)> ReadAsync(
        ISystemSettingsReader settingsReader,
        CancellationToken cancellationToken)
    {
        var timeout = Math.Clamp(
            await settingsReader.GetInt32Async(TimeoutSettingKey, DefaultTimeoutMinutes, cancellationToken),
            5,
            180);
        var maxActive = Math.Clamp(
            await settingsReader.GetInt32Async(MaxActiveSettingKey, DefaultMaxActiveAssignments, cancellationToken),
            1,
            10);

        return (timeout, maxActive);
    }

    public static async Task<int> ReadCooldownMinutesAsync(
        ISystemSettingsReader settingsReader,
        CancellationToken cancellationToken)
        => Math.Clamp(
            await settingsReader.GetInt32Async(CooldownSettingKey, DefaultCooldownMinutes, cancellationToken),
            0,
            120);

    public static async Task<AdminQueueVisualPolicyDto> ReadVisualPolicyAsync(
        ISystemSettingsReader settingsReader,
        CancellationToken cancellationToken)
    {
        var values = await settingsReader.GetCategoryValuesAsync("VERIFICATION_QUEUE", cancellationToken);
        return new AdminQueueVisualPolicyDto(
            ParseBool(values, "verification.queue.indicators_enabled", true),
            ParseBool(values, "verification.queue.available_enabled", true),
            ParseHex(values, "verification.queue.available_color", "#10B981"),
            ParseBool(values, "verification.queue.in_review_enabled", true),
            ParseHex(values, "verification.queue.in_review_color", "#F59E0B"),
            ParseBool(values, "verification.queue.rejected_enabled", true),
            ParseHex(values, "verification.queue.rejected_color", "#EF4444"));
    }

    private static bool ParseBool(IReadOnlyDictionary<string, string> values, string key, bool fallback)
        => values.TryGetValue(key, out var raw) && bool.TryParse(raw, out var parsed)
            ? parsed
            : fallback;

    private static string ParseHex(IReadOnlyDictionary<string, string> values, string key, string fallback)
    {
        if (!values.TryGetValue(key, out var raw)) return fallback;
        var clean = raw.Trim();
        return clean.Length == 7 && clean[0] == '#' && clean.AsSpan(1).ToArray().All(Uri.IsHexDigit)
            ? clean.ToUpperInvariant()
            : fallback;
    }
}

internal static class AdminVerificationDtoMapper
{
    public static async Task<IReadOnlyList<AdminVerificationRequestDto>> MapListAsync(
        IReadOnlyList<AdminVerificationRequestRecord> records,
        IIdentityReader identityReader,
        IStaffSummaryReader staffSummaryReader,
        Guid callerStaffId,
        bool canManageQueue,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        if (records.Count == 0)
        {
            return [];
        }

        IReadOnlyDictionary<Guid, StaffDisplaySummary> staffMap = new Dictionary<Guid, StaffDisplaySummary>();
        if (canManageQueue || records.Any(r => r.AssignedStaffId == callerStaffId))
        {
            var visibleAssigneeIds = records
                .Where(r => r.AssignedStaffId.HasValue && (canManageQueue || r.AssignedStaffId == callerStaffId))
                .Select(r => r.AssignedStaffId!.Value)
                .Distinct()
                .ToArray();

            if (visibleAssigneeIds.Length > 0)
            {
                staffMap = await staffSummaryReader.GetStaffDisplaySummariesByIdsAsync(
                    visibleAssigneeIds,
                    cancellationToken);
            }
        }

        var applicantUserIds = records
            .Select(r => r.UserId)
            .Distinct()
            .ToArray();
        var usersById = await identityReader.GetUserSummariesByIdsAsync(applicantUserIds, cancellationToken);

        var items = new List<AdminVerificationRequestDto>(records.Count);
        foreach (var rec in records)
        {
            usersById.TryGetValue(rec.UserId, out var user);
            items.Add(MapRecord(rec, user, staffMap, callerStaffId, canManageQueue, nowUtc));
        }

        return items;
    }

    public static async Task<AdminVerificationRequestDto> MapSingleAsync(
        AdminVerificationRequestRecord rec,
        IIdentityReader identityReader,
        IReadOnlyDictionary<Guid, StaffDisplaySummary> staffMap,
        Guid callerStaffId,
        bool canManageQueue,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken)
    {
        var user = await identityReader.GetUserSummaryAsync(rec.UserId, cancellationToken);
        return MapRecord(rec, user, staffMap, callerStaffId, canManageQueue, nowUtc);
    }

    private static AdminVerificationRequestDto MapRecord(
        AdminVerificationRequestRecord rec,
        IdentityUserSummary? user,
        IReadOnlyDictionary<Guid, StaffDisplaySummary> staffMap,
        Guid callerStaffId,
        bool canManageQueue,
        DateTimeOffset nowUtc)
    {
        var applicantName = user is not null
            ? string.Join(' ', new[] { user.FirstName, user.SecondName, user.ThirdName, user.LastName }
                .Where(s => !string.IsNullOrWhiteSpace(s)))
            : BuildNameFromDraft(rec.SubmittedDraft);
        var phone = user is not null ? $"{user.CountryCode} {user.PhoneNumber}" : "—";
        var subRoleLabel = ResolveSubRoleLabel(rec.RequestType, rec.SubmittedDraft, user?.PrimaryRole);

        var hasActiveLease = string.Equals(rec.Status, "SUBMITTED", StringComparison.OrdinalIgnoreCase)
            && rec.AssignedStaffId.HasValue
            && rec.AssignmentExpiresAt.HasValue
            && rec.AssignmentExpiresAt.Value > nowUtc;

        var isAssignedToCaller = hasActiveLease && rec.AssignedStaffId == callerStaffId;
        var isAssignedToOther = hasActiveLease && rec.AssignedStaffId != callerStaffId;
        var canSeeAssignmentMetadata = isAssignedToCaller || (hasActiveLease && canManageQueue);

        StaffDisplaySummary? staffSummary = null;
        if (canSeeAssignmentMetadata && rec.AssignedStaffId.HasValue)
        {
            staffMap.TryGetValue(rec.AssignedStaffId.Value, out staffSummary);
        }

        var canSeeDraftContent = isAssignedToCaller || canManageQueue;
        var hasSavedDraft = (rec.ReviewDraftData is { Count: > 0 }) || !string.IsNullOrWhiteSpace(rec.ReviewDraftNotes);

        return new AdminVerificationRequestDto(
            rec.RequestId,
            rec.UserId,
            rec.PortalAccountId,
            rec.RequestType,
            subRoleLabel,
            rec.SubmissionGroupId,
            rec.AttemptNumber,
            rec.Status,
            applicantName,
            phone,
            rec.SubmittedAt,
            rec.ReviewedAt,
            rec.ReviewedByStaffId,
            rec.RejectionReason,
            isAssignedToCaller,
            isAssignedToOther,
            canSeeAssignmentMetadata ? rec.AssignedStaffId : null,
            staffSummary?.FullNameAr,
            staffSummary?.FullNameEn,
            staffSummary?.EmployeeCode,
            canSeeAssignmentMetadata ? rec.AssignedAt : null,
            canSeeAssignmentMetadata ? rec.AssignmentExpiresAt : null,
            canSeeAssignmentMetadata ? rec.AssignmentVersion : null,
            hasSavedDraft,
            canSeeDraftContent ? rec.ReviewDraftData : null,
            canSeeDraftContent ? rec.ReviewDraftNotes : null,
            rec.SubmittedDraft,
            rec.Documents);
    }

    private static string BuildNameFromDraft(IReadOnlyDictionary<string, string> draft)
    {
        var parts = new[] { "first_name", "second_name", "third_name", "last_name" }
            .Select(k => draft.TryGetValue(k, out var val) ? val : null)
            .Where(v => !string.IsNullOrWhiteSpace(v));
        var joined = string.Join(' ', parts);
        return string.IsNullOrWhiteSpace(joined) ? "—" : joined;
    }

    private static string ResolveSubRoleLabel(
        string requestType,
        IReadOnlyDictionary<string, string> draft,
        string? primaryRole)
    {
        if (requestType == "DRIVER" && draft.TryGetValue("driver_type", out var driverType))
        {
            return driverType;
        }
        if (requestType == "COMPANY" && draft.TryGetValue("company_role", out var companyRole))
        {
            return companyRole;
        }
        return primaryRole ?? "SHIPPER";
    }
}
