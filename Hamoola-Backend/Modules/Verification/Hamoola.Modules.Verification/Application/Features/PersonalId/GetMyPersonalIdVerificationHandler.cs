using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.Application.Contracts;
using Hamoola.Modules.Verification.Application.Abstractions;

namespace Hamoola.Modules.Verification.Application.Features.PersonalId;

public sealed class GetMyPersonalIdVerificationHandler(
    IVerificationApplicantRepository repository,
    IIdentityReader? identityReader = null)
{
    public async Task<Result<MyPersonalIdVerificationDto>> HandleAsync(
        Guid userId,
        Guid portalAccountId,
        CancellationToken cancellationToken)
    {
        if (userId == Guid.Empty)
        {
            return Result.Failure<MyPersonalIdVerificationDto>(DomainError.Unauthorized("Common.Auth.Unauthorized"));
        }

        if (identityReader is not null && portalAccountId != Guid.Empty)
        {
            var gate = await ApplicantVerificationShared.ValidateActiveApplicantAsync(
                userId, portalAccountId, identityReader, cancellationToken);
            if (gate.IsFailure)
            {
                return Result.Failure<MyPersonalIdVerificationDto>(gate.Error);
            }
        }

        var dto = await repository.GetMyPersonalIdVerificationAsync(userId, portalAccountId, cancellationToken);
        return Result.Success(dto);
    }

    public Task<Result<MyPersonalIdVerificationDto>> HandleAsync(
        Guid userId,
        CancellationToken cancellationToken)
        => HandleAsync(userId, Guid.Empty, cancellationToken);
}
