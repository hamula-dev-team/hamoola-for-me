using System.Text.Json;
using Hamoola.MerchantManagement.Application.Features.Commercial;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.UserManagement.Infrastructure.Commercial;

public sealed class CompanyLegalFormCatalogService(UserManagementDbContext dbContext) : ICompanyLegalFormCatalogService
{
    public async Task<IReadOnlyList<CompanyLegalFormDto>> GetActiveLegalFormsAsync(CancellationToken cancellationToken = default)
    {
        var items = await dbContext.CompanyLegalFormCatalog
            .AsNoTracking()
            .Where(x => x.IsActive)
            .OrderBy(x => x.DisplayOrder)
            .ToListAsync(cancellationToken);

        return items.Select(x => new CompanyLegalFormDto(
            x.Id,
            x.Code,
            x.NameAr,
            x.NameEn,
            DeserializeList(x.RequiredDocumentTypesJson),
            DeserializeList(x.OptionalDocumentTypesJson),
            x.AllowsCombinedFormationDocument,
            x.RequiresCustomNameInput,
            x.RequiresManualAdminReview,
            x.DisplayOrder)).ToList();
    }

    private static IReadOnlyList<string> DeserializeList(string json)
    {
        if (string.IsNullOrWhiteSpace(json)) return Array.Empty<string>();
        try
        {
            return JsonSerializer.Deserialize<List<string>>(json) ?? [];
        }
        catch
        {
            return Array.Empty<string>();
        }
    }
}

