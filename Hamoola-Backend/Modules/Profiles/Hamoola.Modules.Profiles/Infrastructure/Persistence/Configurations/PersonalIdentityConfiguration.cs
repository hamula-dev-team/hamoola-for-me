using Hamoola.Modules.Profiles.Domain.Entities;
using Hamoola.Modules.Profiles.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Profiles.Infrastructure.Persistence.Configurations;

internal sealed class PersonalIdentityConfiguration : IEntityTypeConfiguration<PersonalIdentity>
{
    public void Configure(EntityTypeBuilder<PersonalIdentity> builder)
    {
        builder.ToTable("identities", ProfilesDbContext.Schema);
        builder.HasKey(x => x.Id).HasName("pk_identities");

        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()");
        builder.Property(x => x.UserId).IsRequired();
        builder.Property(x => x.SourceRequestId).IsRequired();
        builder.Property(x => x.FirstName).HasMaxLength(50).IsRequired();
        builder.Property(x => x.SecondName).HasMaxLength(50).IsRequired();
        builder.Property(x => x.ThirdName).HasMaxLength(50).IsRequired();
        builder.Property(x => x.LastName).HasMaxLength(50).IsRequired();

        builder.Property(x => x.IdDocumentType)
            .HasMaxLength(30)
            .HasConversion(
                v => ProfileEnumCodec.ToDatabaseValue(v),
                v => ParseIdDocumentType(v))
            .IsRequired();

        builder.Property(x => x.NationalityCode).HasColumnType("character(2)").IsRequired();
        builder.Property(x => x.IdNumber).HasMaxLength(30).IsRequired();
        builder.Property(x => x.IdIssuingAuthority).HasMaxLength(100).IsRequired();
        builder.Property(x => x.IdIssueDate).HasColumnType("date").IsRequired();
        builder.Property(x => x.IdExpiryDate).HasColumnType("date").IsRequired();
        builder.Property(x => x.PlaceOfBirth).HasMaxLength(100).IsRequired();
        builder.Property(x => x.DateOfBirth).HasColumnType("date").IsRequired();

        builder.Property(x => x.OperationalStatus)
            .HasMaxLength(20)
            .HasConversion(
                v => ProfileEnumCodec.ToDatabaseValue(v),
                v => ParseOperationalStatus(v))
            .IsRequired();

        builder.Property(x => x.ApprovedByStaffId).IsRequired();
        builder.Property(x => x.ApprovedAt).HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.CreatedAt).HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.UpdatedAt).HasDefaultValueSql("now()").IsRequired();
    }

    private static IdDocumentType ParseIdDocumentType(string raw)
        => ProfileEnumCodec.TryParse<IdDocumentType>(raw, out var value)
            ? value
            : throw new InvalidOperationException($"Unsupported id_document_type '{raw}'.");

    private static OperationalStatus ParseOperationalStatus(string raw)
        => ProfileEnumCodec.TryParse<OperationalStatus>(raw, out var value)
            ? value
            : throw new InvalidOperationException($"Unsupported operational_status '{raw}'.");
}
