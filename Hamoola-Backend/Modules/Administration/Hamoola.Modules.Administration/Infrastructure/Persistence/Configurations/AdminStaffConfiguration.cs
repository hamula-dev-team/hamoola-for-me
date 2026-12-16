using Hamoola.Modules.Administration.Domain.Entities;
using Hamoola.Modules.Administration.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;

namespace Hamoola.Modules.Administration.Infrastructure.Persistence.Configurations;

internal sealed class AdminStaffConfiguration : IEntityTypeConfiguration<AdminStaff>
{
    private static readonly ValueConverter<AdminEmploymentStatus, string> EmploymentStatusConverter = new(
        v => AdminEnumCodec.ToDatabaseValue(v),
        v => AdminEnumCodec.ParseEmploymentStatusFromDatabase(v));

    public void Configure(EntityTypeBuilder<AdminStaff> builder)
    {
        builder.ToTable("admin_staff", AdministrationDbContext.Schema, t =>
        {
            t.HasCheckConstraint(
                "chk_admin_staff_email_format",
                "email = btrim(lower(email)) AND length(email) >= 5 AND length(email) <= 254 AND email ~ '^[^@\\s]+@[^@\\s.]+\\.[^@\\s]+$'");
            t.HasCheckConstraint(
                "chk_admin_staff_employee_code_format",
                "employee_code = btrim(upper(employee_code)) AND employee_code ~ '^[A-Z0-9-]{4,20}$'");
            t.HasCheckConstraint(
                "chk_admin_staff_employment_status",
                "employment_status IN ('ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED')");
            t.HasCheckConstraint("chk_admin_staff_failed_login_attempts_non_negative", "failed_login_attempts >= 0");
            t.HasCheckConstraint(
                "chk_admin_staff_job_titles_non_empty",
                "length(btrim(job_title_ar)) > 0 AND length(btrim(job_title_en)) > 0");
            t.HasCheckConstraint(
                "chk_admin_staff_last_login_after_created",
                "last_login_at IS NULL OR last_login_at >= created_at");
            t.HasCheckConstraint(
                "chk_admin_staff_locked_until_after_created",
                "locked_until IS NULL OR locked_until >= created_at");
            t.HasCheckConstraint(
                "chk_admin_staff_names_non_empty",
                "length(btrim(full_name_ar)) > 0 AND length(btrim(full_name_en)) > 0");
            t.HasCheckConstraint(
                "chk_admin_staff_no_self_termination",
                "terminated_by_staff_id IS NULL OR terminated_by_staff_id <> id");
            t.HasCheckConstraint(
                "chk_admin_staff_password_audit_consistency",
                "(password_updated_at IS NULL AND password_updated_by_staff_id IS NULL) OR (password_updated_at IS NOT NULL AND password_updated_by_staff_id IS NOT NULL AND password_updated_at >= created_at)");
            t.HasCheckConstraint("chk_admin_staff_password_hash_non_empty", "length(btrim(password_hash)) >= 20");
            t.HasCheckConstraint(
                "chk_admin_staff_status_reason",
                "(employment_status IN ('SUSPENDED', 'TERMINATED') AND status_reason IS NOT NULL AND length(btrim(status_reason)) > 0) OR (employment_status = 'ACTIVE' AND status_reason IS NULL) OR (employment_status = 'ON_LEAVE' AND (status_reason IS NULL OR length(btrim(status_reason)) > 0))");
            t.HasCheckConstraint(
                "chk_admin_staff_termination_lifecycle",
                "(employment_status = 'TERMINATED' AND terminated_by_staff_id IS NOT NULL AND terminated_at IS NOT NULL AND terminated_at >= created_at) OR (employment_status IN ('ACTIVE', 'ON_LEAVE', 'SUSPENDED') AND terminated_by_staff_id IS NULL AND terminated_at IS NULL)");
            t.HasCheckConstraint("chk_admin_staff_updated_after_created", "updated_at >= created_at");
        });

        builder.HasKey(x => x.Id).HasName("pk_admin_staff");

        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()").IsRequired();
        builder.Property(x => x.EmployeeCode).HasMaxLength(20).IsRequired();
        builder.Property(x => x.FullNameAr).HasMaxLength(150).IsRequired();
        builder.Property(x => x.FullNameEn).HasMaxLength(150).IsRequired();
        builder.Property(x => x.JobTitleAr).HasMaxLength(100).IsRequired();
        builder.Property(x => x.JobTitleEn).HasMaxLength(100).IsRequired();
        builder.Property(x => x.DepartmentCode).HasMaxLength(30).IsRequired();
        builder.Property(x => x.EmploymentStatus)
            .HasConversion(EmploymentStatusConverter)
            .HasMaxLength(20)
            .HasDefaultValue(AdminEmploymentStatus.Active)
            .HasSentinel((AdminEmploymentStatus)0)
            .IsRequired();
        builder.Property(x => x.HiredAt).HasColumnType("date").HasDefaultValueSql("(now() AT TIME ZONE 'UTC')::date").IsRequired();
        builder.Property(x => x.CreatedByStaffId);
        builder.Property(x => x.StatusReason).HasColumnType("text");
        builder.Property(x => x.TerminatedByStaffId);
        builder.Property(x => x.TerminatedAt).HasColumnType("timestamp with time zone");
        builder.Property(x => x.CreatedAt).HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.UpdatedAt).HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.Email).HasMaxLength(254).IsRequired();
        builder.Property(x => x.PasswordHash).HasColumnType("text").IsRequired();
        builder.Property(x => x.IsSystemProtected).HasDefaultValue(false).IsRequired();
        builder.Property(x => x.LastLoginAt).HasColumnType("timestamp with time zone");
        builder.Property(x => x.FailedLoginAttempts).HasColumnType("smallint").HasDefaultValue((short)0).IsRequired();
        builder.Property(x => x.LockedUntil).HasColumnType("timestamp with time zone");
        builder.Property(x => x.PasswordUpdatedAt).HasColumnType("timestamp with time zone");
        builder.Property(x => x.PasswordUpdatedByStaffId);

        builder.HasIndex(x => x.Email).IsUnique().HasDatabaseName("uq_admin_staff_email");
        builder.HasIndex(x => x.EmployeeCode).IsUnique().HasDatabaseName("uq_admin_staff_employee_code");
    }
}
