using Hamoola.Modules.Administration.Domain.Enums;

namespace Hamoola.Modules.Administration.Domain.Entities;

/// <summary>
/// Represents an internal Hamoola staff member or root Super Admin in <c>administration.admin_staff</c>.
/// </summary>
public sealed class AdminStaff
{
    private AdminStaff() { }

    public Guid Id { get; private set; }
    public string EmployeeCode { get; private set; } = string.Empty;
    public string FullNameAr { get; private set; } = string.Empty;
    public string FullNameEn { get; private set; } = string.Empty;
    public string JobTitleAr { get; private set; } = string.Empty;
    public string JobTitleEn { get; private set; } = string.Empty;
    public string DepartmentCode { get; private set; } = string.Empty;
    public AdminEmploymentStatus EmploymentStatus { get; private set; }
    public DateOnly HiredAt { get; private set; }
    public Guid? CreatedByStaffId { get; private set; }
    public string? StatusReason { get; private set; }
    public Guid? TerminatedByStaffId { get; private set; }
    public DateTimeOffset? TerminatedAt { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset UpdatedAt { get; private set; }
    public string Email { get; private set; } = string.Empty;
    public string PasswordHash { get; private set; } = string.Empty;
    public bool IsSystemProtected { get; private set; }
    public DateTimeOffset? LastLoginAt { get; private set; }
    public short FailedLoginAttempts { get; private set; }
    public DateTimeOffset? LockedUntil { get; private set; }
    public DateTimeOffset? PasswordUpdatedAt { get; private set; }
    public Guid? PasswordUpdatedByStaffId { get; private set; }

    public static string FormatEmployeeCode(long sequenceNumber)
        => $"HML-EMP-{sequenceNumber:D3}";

    public static AdminStaff Create(
        Guid id,
        string employeeCode,
        string fullNameAr,
        string fullNameEn,
        string jobTitleAr,
        string jobTitleEn,
        string email,
        string departmentCode,
        string passwordHash,
        Guid createdByStaffId,
        DateTimeOffset now)
    {
        return new AdminStaff
        {
            Id = id,
            EmployeeCode = employeeCode.Trim().ToUpperInvariant(),
            FullNameAr = fullNameAr.Trim(),
            FullNameEn = fullNameEn.Trim(),
            JobTitleAr = jobTitleAr.Trim(),
            JobTitleEn = jobTitleEn.Trim(),
            Email = email.Trim().ToLowerInvariant(),
            DepartmentCode = departmentCode.Trim().ToUpperInvariant(),
            EmploymentStatus = AdminEmploymentStatus.Active,
            HiredAt = DateOnly.FromDateTime(now.UtcDateTime),
            CreatedByStaffId = createdByStaffId,
            StatusReason = null,
            TerminatedByStaffId = null,
            TerminatedAt = null,
            CreatedAt = now,
            UpdatedAt = now,
            PasswordHash = passwordHash,
            IsSystemProtected = false,
            FailedLoginAttempts = 0,
            PasswordUpdatedAt = now,
            PasswordUpdatedByStaffId = createdByStaffId
        };
    }

    public bool CanSignIn() => EmploymentStatus == AdminEmploymentStatus.Active;

    public bool IsTemporarilyLocked(DateTimeOffset now)
        => LockedUntil.HasValue && LockedUntil.Value > now;

    public bool RecordFailedLogin(int maxFailedAttempts, TimeSpan lockoutDuration, DateTimeOffset now)
    {
        var effectiveNow = now < CreatedAt ? CreatedAt : now;

        // Clear an expired lockout window before incrementing the new failed count.
        if (LockedUntil.HasValue && LockedUntil.Value <= effectiveNow)
        {
            FailedLoginAttempts = 0;
            LockedUntil = null;
        }

        if (FailedLoginAttempts < short.MaxValue)
        {
            FailedLoginAttempts += 1;
        }

        if (FailedLoginAttempts >= Math.Max(1, maxFailedAttempts))
        {
            LockedUntil = effectiveNow.Add(lockoutDuration);
            return true;
        }

        return false;
    }

    public void RecordSuccessfulLogin(DateTimeOffset now)
    {
        // Note: Never mutate PasswordHash here; DB trigger validate_admin_staff() guards password changes.
        var effectiveNow = now < CreatedAt ? CreatedAt : now;
        FailedLoginAttempts = 0;
        LockedUntil = null;
        LastLoginAt = effectiveNow;
    }
}
