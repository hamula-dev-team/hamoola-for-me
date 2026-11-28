namespace Hamoola.UserManagement.Domain.Entities;

public sealed class CompanyLegalFormCatalog
{
    public Guid Id { get; init; } = Guid.NewGuid();
    public string Code { get; set; } = string.Empty;
    public string NameAr { get; set; } = string.Empty;
    public string NameEn { get; set; } = string.Empty;
    public string RequiredDocumentTypesJson { get; set; } = "[]";
    public string OptionalDocumentTypesJson { get; set; } = "[]";
    public bool AllowsCombinedFormationDocument { get; set; } = true;
    public bool RequiresCustomNameInput { get; set; }
    public bool RequiresManualAdminReview { get; set; }
    public bool IsActive { get; set; } = true;
    public int DisplayOrder { get; set; }
    public DateTimeOffset CreatedAtUtc { get; init; }
    public DateTimeOffset UpdatedAtUtc { get; set; }
}

