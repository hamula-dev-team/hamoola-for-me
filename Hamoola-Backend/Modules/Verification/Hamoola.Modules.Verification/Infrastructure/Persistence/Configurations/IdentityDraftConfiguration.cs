using Hamoola.Modules.Verification.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Verification.Infrastructure.Persistence.Configurations;

internal sealed class IdentityDraftConfiguration : IEntityTypeConfiguration<IdentityDraft>
{
    public void Configure(EntityTypeBuilder<IdentityDraft> builder)
    {
        builder.ToTable("id_drafts", VerificationDbContext.Schema);
        builder.HasKey(x => x.RequestId).HasName("pk_id_drafts");

        builder.Property(x => x.FirstName).HasMaxLength(50);
        builder.Property(x => x.SecondName).HasMaxLength(50);
        builder.Property(x => x.ThirdName).HasMaxLength(50);
        builder.Property(x => x.LastName).HasMaxLength(50);
        builder.Property(x => x.IdDocumentType).HasMaxLength(30);
        builder.Property(x => x.NationalityCode).HasColumnType("character(2)");
        builder.Property(x => x.IdNumber).HasMaxLength(30);
        builder.Property(x => x.IdIssuingAuthority).HasMaxLength(100);
        builder.Property(x => x.IdIssueDate).HasColumnType("date");
        builder.Property(x => x.IdExpiryDate).HasColumnType("date");
        builder.Property(x => x.PlaceOfBirth).HasMaxLength(100);
        builder.Property(x => x.DateOfBirth).HasColumnType("date");
        builder.Property(x => x.CreatedAt).HasDefaultValueSql("now()").IsRequired();
        builder.Property(x => x.UpdatedAt).HasDefaultValueSql("now()").IsRequired();
    }
}
