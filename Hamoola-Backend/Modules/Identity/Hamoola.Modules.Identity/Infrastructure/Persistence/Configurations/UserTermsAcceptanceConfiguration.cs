using Hamoola.Modules.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.Modules.Identity.Infrastructure.Persistence.Configurations;

internal sealed class UserTermsAcceptanceConfiguration : IEntityTypeConfiguration<UserTermsAcceptance>
{
    public void Configure(EntityTypeBuilder<UserTermsAcceptance> builder)
    {
        builder.ToTable("user_terms_acceptances", IdentityDbContext.Schema);

        builder.HasKey(x => x.Id).HasName("pk_user_terms_acceptances");

        builder.Property(x => x.Id).HasDefaultValueSql("gen_random_uuid()").IsRequired();
        builder.Property(x => x.UserId).IsRequired();
        builder.Property(x => x.TermsVersionId).IsRequired();
        builder.Property(x => x.AcceptedAt).HasColumnType("timestamp with time zone").HasDefaultValueSql("now()").IsRequired();

        builder.HasIndex(x => new { x.UserId, x.TermsVersionId }).IsUnique().HasDatabaseName("uq_user_terms_acceptances_user_version");

        builder.HasOne(x => x.User)
            .WithMany()
            .HasForeignKey(x => x.UserId)
            .HasConstraintName("fk_user_terms_acceptances_user")
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.TermsVersion)
            .WithMany()
            .HasForeignKey(x => x.TermsVersionId)
            .HasConstraintName("fk_user_terms_acceptances_version")
            .OnDelete(DeleteBehavior.Restrict);
    }
}
