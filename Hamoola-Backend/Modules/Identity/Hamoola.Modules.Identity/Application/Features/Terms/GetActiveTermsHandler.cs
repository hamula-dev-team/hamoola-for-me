using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Enums;

namespace Hamoola.Modules.Identity.Application.Features.Terms;

public sealed record ActiveTermsDto(
    Guid Id,
    string TargetRole,
    string VersionCode,
    string TitleAr,
    string TitleEn,
    string ContentAr,
    string ContentEn,
    DateTimeOffset PublishedAt);

public sealed class GetActiveTermsHandler(IIdentityQueries queries)
{
    public async Task<Result<ActiveTermsDto>> HandleAsync(
        string? targetRole,
        CancellationToken cancellationToken)
    {
        if (!IdentityEnumCodec.TryParse<UserRole>(targetRole, out var role))
        {
            return Result.Failure<ActiveTermsDto>(
                DomainError.Validation(IdentityErrors.TermsGetActiveInvalidRole));
        }

        var terms = await queries.GetActiveTermsByRoleAsync(role, cancellationToken);
        if (terms is null)
        {
            return Result.Failure<ActiveTermsDto>(
                DomainError.NotFound(IdentityErrors.TermsGetActiveNotFound));
        }

        return Result.Success(terms);
    }
}
