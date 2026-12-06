using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Hamoola.UserManagement.Infrastructure.Configurations;

public sealed class CompanyLegalFormCatalogConfiguration : IEntityTypeConfiguration<CompanyLegalFormCatalog>
{
    private static readonly DateTimeOffset SeedTimestamp = new(2026, 11, 26, 0, 0, 0, TimeSpan.Zero);

    public void Configure(EntityTypeBuilder<CompanyLegalFormCatalog> builder)
    {
        builder.ToTable("company_legal_form_catalog", "user_management");

        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("id");
        builder.Property(x => x.Code).HasColumnName("code").HasMaxLength(60).IsRequired();
        builder.Property(x => x.NameAr).HasColumnName("name_ar").HasMaxLength(150).IsRequired();
        builder.Property(x => x.NameEn).HasColumnName("name_en").HasMaxLength(150).IsRequired();
        builder.Property(x => x.RequiredDocumentTypesJson).HasColumnName("required_document_types_json").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.OptionalDocumentTypesJson).HasColumnName("optional_document_types_json").HasColumnType("jsonb").IsRequired();
        builder.Property(x => x.AllowsCombinedFormationDocument).HasColumnName("allows_combined_formation_document").IsRequired().HasDefaultValue(true);
        builder.Property(x => x.RequiresCustomNameInput).HasColumnName("requires_custom_name_input").IsRequired().HasDefaultValue(false);
        builder.Property(x => x.RequiresManualAdminReview).HasColumnName("requires_manual_admin_review").IsRequired().HasDefaultValue(false);
        builder.Property(x => x.IsActive).HasColumnName("is_active").IsRequired().HasDefaultValue(true);
        builder.Property(x => x.DisplayOrder).HasColumnName("display_order").IsRequired();
        builder.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc").IsRequired();
        builder.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc").IsRequired();

        builder.HasIndex(x => x.Code).IsUnique().HasDatabaseName("ix_company_legal_form_catalog_code");

        builder.HasData(
            new CompanyLegalFormCatalog
            {
                Id = new Guid("10000000-0000-0000-0000-000000000001"),
                Code = "LimitedLiabilityCompany",
                NameAr = "شركة ذات مسؤولية محدودة",
                NameEn = "Limited Liability Company",
                RequiredDocumentTypesJson = "[\"ArticlesOfAssociation\",\"Bylaws\"]",
                OptionalDocumentTypesJson = "[]",
                AllowsCombinedFormationDocument = true,
                RequiresCustomNameInput = false,
                RequiresManualAdminReview = false,
                IsActive = true,
                DisplayOrder = 1,
                CreatedAtUtc = SeedTimestamp,
                UpdatedAtUtc = SeedTimestamp
            },
            new CompanyLegalFormCatalog
            {
                Id = new Guid("10000000-0000-0000-0000-000000000002"),
                Code = "JointStockCompany",
                NameAr = "شركة مساهمة",
                NameEn = "Joint Stock Company",
                RequiredDocumentTypesJson = "[\"ArticlesOfAssociation\",\"Bylaws\"]",
                OptionalDocumentTypesJson = "[]",
                AllowsCombinedFormationDocument = true,
                RequiresCustomNameInput = false,
                RequiresManualAdminReview = false,
                IsActive = true,
                DisplayOrder = 2,
                CreatedAtUtc = SeedTimestamp,
                UpdatedAtUtc = SeedTimestamp
            },
            new CompanyLegalFormCatalog
            {
                Id = new Guid("10000000-0000-0000-0000-000000000003"),
                Code = "GeneralPartnership",
                NameAr = "شركة تضامن",
                NameEn = "General Partnership",
                RequiredDocumentTypesJson = "[\"ArticlesOfAssociation\"]",
                OptionalDocumentTypesJson = "[\"Bylaws\"]",
                AllowsCombinedFormationDocument = true,
                RequiresCustomNameInput = false,
                RequiresManualAdminReview = false,
                IsActive = true,
                DisplayOrder = 3,
                CreatedAtUtc = SeedTimestamp,
                UpdatedAtUtc = SeedTimestamp
            },
            new CompanyLegalFormCatalog
            {
                Id = new Guid("10000000-0000-0000-0000-000000000004"),
                Code = "LimitedPartnership",
                NameAr = "شركة توصية بسيطة",
                NameEn = "Limited Partnership",
                RequiredDocumentTypesJson = "[\"ArticlesOfAssociation\",\"Bylaws\"]",
                OptionalDocumentTypesJson = "[]",
                AllowsCombinedFormationDocument = true,
                RequiresCustomNameInput = false,
                RequiresManualAdminReview = false,
                IsActive = true,
                DisplayOrder = 4,
                CreatedAtUtc = SeedTimestamp,
                UpdatedAtUtc = SeedTimestamp
            },
            new CompanyLegalFormCatalog
            {
                Id = new Guid("10000000-0000-0000-0000-000000000005"),
                Code = "PartnershipLimitedByShares",
                NameAr = "شركة توصية بالأسهم",
                NameEn = "Partnership Limited by Shares",
                RequiredDocumentTypesJson = "[\"ArticlesOfAssociation\",\"Bylaws\"]",
                OptionalDocumentTypesJson = "[]",
                AllowsCombinedFormationDocument = true,
                RequiresCustomNameInput = false,
                RequiresManualAdminReview = false,
                IsActive = true,
                DisplayOrder = 5,
                CreatedAtUtc = SeedTimestamp,
                UpdatedAtUtc = SeedTimestamp
            },
            new CompanyLegalFormCatalog
            {
                Id = new Guid("10000000-0000-0000-0000-000000000006"),
                Code = "OtherRegisteredLegalForm",
                NameAr = "شكل قانوني آخر مثبت في السجل التجاري",
                NameEn = "Other Registered Legal Form",
                RequiredDocumentTypesJson = "[\"OtherFormationDocument\"]",
                OptionalDocumentTypesJson = "[\"ArticlesOfAssociation\",\"Bylaws\"]",
                AllowsCombinedFormationDocument = true,
                RequiresCustomNameInput = true,
                RequiresManualAdminReview = true,
                IsActive = true,
                DisplayOrder = 6,
                CreatedAtUtc = SeedTimestamp,
                UpdatedAtUtc = SeedTimestamp
            });
    }
}

