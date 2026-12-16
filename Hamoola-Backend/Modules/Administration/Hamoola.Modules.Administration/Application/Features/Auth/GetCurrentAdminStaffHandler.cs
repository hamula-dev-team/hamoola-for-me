using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Domain;

namespace Hamoola.Modules.Administration.Application.Features.Auth;

public sealed class GetCurrentAdminStaffHandler(IAdminAuthRepository repository)
{
    public async Task<Result<AdminStaffProfileDto>> HandleAsync(
        Guid staffId,
        CancellationToken cancellationToken)
    {
        if (staffId == Guid.Empty)
        {
            return Result.Failure<AdminStaffProfileDto>(Error.Unauthorized(AdministrationErrors.AuthMeUnauthorized));
        }

        var ctx = await repository.GetStaffAuthContextReadOnlyAsync(staffId, cancellationToken);
        if (ctx is null)
        {
            return Result.Failure<AdminStaffProfileDto>(Error.Unauthorized(AdministrationErrors.AuthMeUnauthorized));
        }

        if (!ctx.Staff.CanSignIn())
        {
            return Result.Failure<AdminStaffProfileDto>(Error.Forbidden(AdministrationErrors.AuthMeAccountInactive));
        }

        if (ctx.ActiveRoles.Count == 0 || ctx.EffectivePermissions.Count == 0)
        {
            return Result.Failure<AdminStaffProfileDto>(Error.Forbidden(AdministrationErrors.AuthMeNoActivePermissions));
        }

        return Result.Success(AdminStaffProfileDto.FromContext(ctx));
    }
}
