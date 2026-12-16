using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Domain;

namespace Hamoola.Modules.Administration.Application.Features.Auth;

public sealed record AdminLoginCommand(string Email, string Password);

public sealed class AdminLoginHandler(
    IAdminAuthRepository repository,
    IAdminAuthPolicyProvider policyProvider,
    IAdminPasswordHasher passwordHasher,
    IAdminAccessTokenIssuer tokenIssuer,
    TimeProvider timeProvider)
{
    public async Task<Result<AdminLoginResponse>> HandleAsync(
        AdminLoginCommand command,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(command.Email) || string.IsNullOrWhiteSpace(command.Password))
        {
            return Result.Failure<AdminLoginResponse>(Error.Validation(AdministrationErrors.AuthLoginInvalidInput));
        }

        var normalizedEmail = command.Email.Trim().ToLowerInvariant();
        if (normalizedEmail.Length is < 5 or > 254 || !normalizedEmail.Contains('@', StringComparison.Ordinal))
        {
            return Result.Failure<AdminLoginResponse>(Error.Validation(AdministrationErrors.AuthLoginInvalidInput));
        }

        var policy = await policyProvider.GetPolicyAsync(cancellationToken);
        var now = timeProvider.GetUtcNow();

        return await repository.ExecuteLoginTransactionAsync(
            normalizedEmail,
            ctx => EvaluateLogin(ctx, command.Password, policy, now),
            cancellationToken);
    }

    private AdminLoginEvaluationOutcome<AdminLoginResponse> EvaluateLogin(
        AdminStaffAuthContext? ctx,
        string password,
        AdminAuthPolicy policy,
        DateTimeOffset now)
    {
        if (ctx is null)
        {
            return new AdminLoginEvaluationOutcome<AdminLoginResponse>(
                Result.Failure<AdminLoginResponse>(Error.Unauthorized(AdministrationErrors.AuthLoginInvalidCredentials)),
                PersistStaffChanges: false);
        }

        var staff = ctx.Staff;

        if (!staff.CanSignIn())
        {
            return new AdminLoginEvaluationOutcome<AdminLoginResponse>(
                Result.Failure<AdminLoginResponse>(Error.Forbidden(AdministrationErrors.AuthLoginAccountInactive)),
                PersistStaffChanges: false);
        }

        if (staff.IsTemporarilyLocked(now))
        {
            var remainingMinutes = Math.Max(1, (int)Math.Ceiling((staff.LockedUntil!.Value - now).TotalMinutes));
            return new AdminLoginEvaluationOutcome<AdminLoginResponse>(
                Result.Failure<AdminLoginResponse>(
                    Error.TooManyRequests(
                        AdministrationErrors.AuthLoginAccountLocked,
                        new Dictionary<string, object?> { ["minutes"] = remainingMinutes })),
                PersistStaffChanges: false);
        }

        if (!passwordHasher.Verify(password, staff.PasswordHash))
        {
            var justLocked = staff.RecordFailedLogin(
                policy.MaxFailedLoginAttempts,
                TimeSpan.FromMinutes(policy.LockoutMinutes),
                now);

            var actionCode = justLocked ? "ADMIN_LOGIN_LOCKED" : "ADMIN_LOGIN_FAILED";
            var error = justLocked
                ? Error.TooManyRequests(
                    AdministrationErrors.AuthLoginAccountLocked,
                    new Dictionary<string, object?> { ["minutes"] = policy.LockoutMinutes })
                : Error.Unauthorized(AdministrationErrors.AuthLoginInvalidCredentials);

            return new AdminLoginEvaluationOutcome<AdminLoginResponse>(
                Result.Failure<AdminLoginResponse>(error),
                PersistStaffChanges: true,
                new AdminAuditEntry(
                    staff.Id,
                    actionCode,
                    "admin_staff",
                    staff.Id,
                    null,
                    new
                    {
                        email = staff.Email,
                        failed_attempts = staff.FailedLoginAttempts,
                        locked_until = staff.LockedUntil
                    }));
        }

        if (ctx.ActiveRoles.Count == 0 || ctx.EffectivePermissions.Count == 0)
        {
            return new AdminLoginEvaluationOutcome<AdminLoginResponse>(
                Result.Failure<AdminLoginResponse>(Error.Forbidden(AdministrationErrors.AuthLoginNoActivePermissions)),
                PersistStaffChanges: false);
        }

        staff.RecordSuccessfulLogin(now);
        var token = tokenIssuer.IssueAccessToken(staff, ctx.ActiveRoles, policy.AccessTokenMinutes);

        return new AdminLoginEvaluationOutcome<AdminLoginResponse>(
            Result.Success(new AdminLoginResponse(
                token.Token,
                "Bearer",
                token.ExpiresAt,
                AdminStaffProfileDto.FromContext(ctx))),
            PersistStaffChanges: true,
            new AdminAuditEntry(
                staff.Id,
                "ADMIN_LOGIN_SUCCESS",
                "admin_staff",
                staff.Id,
                null,
                new
                {
                    email = staff.Email,
                    employee_code = staff.EmployeeCode,
                    roles = ctx.ActiveRoles
                }));
    }
}
