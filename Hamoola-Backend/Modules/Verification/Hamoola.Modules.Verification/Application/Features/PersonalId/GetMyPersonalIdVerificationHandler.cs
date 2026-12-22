using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Verification.Application.Abstractions;

namespace Hamoola.Modules.Verification.Application.Features.PersonalId;

public sealed class GetMyPersonalIdVerificationHandler(IVerificationApplicantRepository repository)
{
    public async Task<Result<MyPersonalIdVerificationDto>> HandleAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            return Result.Failure<MyPersonalIdVerificationDto>(DomainError.Unauthorized("Common.Auth.Unauthorized"));
        }

        var dto = await repository.GetMyPersonalIdVerificationAsync(userId, cancellationToken);
        return Result.Success(dto);
    }
}
