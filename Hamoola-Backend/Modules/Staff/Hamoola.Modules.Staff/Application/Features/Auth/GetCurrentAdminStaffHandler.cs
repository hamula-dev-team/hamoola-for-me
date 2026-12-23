using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Domain;

namespace Hamoola.Modules.Staff.Application.Features.Auth;

public sealed class GetCurrentAdminStaffHandler(IAdminAuthRepository repository)
{
    public async Task<Result<AdminStaffProfileDto>> HandleAsync(
        Guid staffId,
        CancellationToken cancellationToken)
    {
        if (staffId == Guid.Empty)
        {
            return Result.Failure<AdminStaffProfileDto>(DomainError.Unauthorized(StaffErrors.AuthMeUnauthorized));
        }

        var ctx = await repository.GetStaffAuthContextReadOnlyAsync(staffId, cancellationToken);
        if (ctx is null)
        {
            return Result.Failure<AdminStaffProfileDto>(DomainError.Unauthorized(StaffErrors.AuthMeUnauthorized));
        }

        if (!ctx.Staff.CanSignIn())
        {
            return Result.Failure<AdminStaffProfileDto>(DomainError.Forbidden(StaffErrors.AuthMeAccountInactive));
        }

        if (ctx.ActiveRoles.Count == 0 || ctx.EffectivePermissions.Count == 0)
        {
            return Result.Failure<AdminStaffProfileDto>(DomainError.Forbidden(StaffErrors.AuthMeNoActivePermissions));
        }

        return Result.Success(AdminStaffProfileDto.FromContext(ctx));
    }
}
