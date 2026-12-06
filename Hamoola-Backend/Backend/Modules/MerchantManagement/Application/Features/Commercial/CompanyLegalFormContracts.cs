namespace Hamoola.MerchantManagement.Application.Features.Commercial;

public sealed record CompanyLegalFormDto(
    Guid Id,
    string Code,
    string NameAr,
    string NameEn,
    IReadOnlyList<string> RequiredDocumentTypes,
    IReadOnlyList<string> OptionalDocumentTypes,
    bool AllowsCombinedFormationDocument,
    bool RequiresCustomNameInput,
    bool RequiresManualAdminReview,
    int DisplayOrder);

public interface ICompanyLegalFormCatalogService
{
    Task<IReadOnlyList<CompanyLegalFormDto>> GetActiveLegalFormsAsync(CancellationToken cancellationToken = default);
}

