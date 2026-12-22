using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Domain;

namespace Hamoola.Modules.Staff.Application.Features.Auth;

public sealed record AdminLoginCommand(
    string Email,
    string Password,
    StaffRefreshMetadata? ClientMetadata = null);

public sealed class AdminLoginHandler(
    IAdminAuthRepository repository,
    IStaffRefreshTokenRepository refreshTokenRepository,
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
            return Result.Failure<AdminLoginResponse>(DomainError.Validation(StaffErrors.AuthLoginInvalidInput));
        }

        var normalizedEmail = command.Email.Trim().ToLowerInvariant();
        if (normalizedEmail.Length is < 5 or > 254 || !normalizedEmail.Contains('@', StringComparison.Ordinal))
        {
            return Result.Failure<AdminLoginResponse>(DomainError.Validation(StaffErrors.AuthLoginInvalidInput));
        }

        var policy = await policyProvider.GetPolicyAsync(cancellationToken);
        var now = timeProvider.GetUtcNow();

        var loginResult = await repository.ExecuteLoginTransactionAsync(
            normalizedEmail,
            ctx => EvaluateLogin(ctx, command.Password, policy, now),
            cancellationToken);

        if (loginResult.IsFailure)
        {
            return loginResult;
        }

        var meta = command.ClientMetadata ?? new StaffRefreshMetadata("WEB", null, null, null);
        var refreshExpiresAt = now.AddHours(policy.RefreshTokenHours);
        var refresh = await refreshTokenRepository.CreateAsync(
            loginResult.Value.Staff.StaffId,
            meta,
            refreshExpiresAt,
            now,
            cancellationToken);

        return Result.Success(loginResult.Value with
        {
            RefreshToken = refresh.RawToken,
            RefreshExpiresAt = refresh.ExpiresAt
        });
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
                Result.Failure<AdminLoginResponse>(DomainError.Unauthorized(StaffErrors.AuthLoginInvalidCredentials)),
                PersistStaffChanges: false);
        }

        var staff = ctx.Staff;

        if (!staff.CanSignIn())
        {
            return new AdminLoginEvaluationOutcome<AdminLoginResponse>(
                Result.Failure<AdminLoginResponse>(DomainError.Forbidden(StaffErrors.AuthLoginAccountInactive)),
                PersistStaffChanges: false);
        }

        if (staff.IsTemporarilyLocked(now))
        {
            var remainingMinutes = Math.Max(1, (int)Math.Ceiling((staff.LockedUntil!.Value - now).TotalMinutes));
            return new AdminLoginEvaluationOutcome<AdminLoginResponse>(
                Result.Failure<AdminLoginResponse>(
                    DomainError.TooManyRequests(StaffErrors.AuthLoginAccountLocked, remainingMinutes)),
                PersistStaffChanges: false);
        }

        if (!passwordHasher.Verify(password, staff.PasswordHash))
        {
            var justLocked = staff.RecordFailedLogin(
                policy.MaxFailedLoginAttempts,
                TimeSpan.FromMinutes(policy.LockoutMinutes),
                now);

            var actionCode = justLocked ? "STAFF_LOGIN_LOCKED" : "STAFF_LOGIN_FAILED";
            var error = justLocked
                ? DomainError.TooManyRequests(StaffErrors.AuthLoginAccountLocked, policy.LockoutMinutes)
                : DomainError.Unauthorized(StaffErrors.AuthLoginInvalidCredentials);

            return new AdminLoginEvaluationOutcome<AdminLoginResponse>(
                Result.Failure<AdminLoginResponse>(error),
                PersistStaffChanges: true,
                new AdminAuditEntry(
                    staff.Id,
                    actionCode,
                    "employees",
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
                Result.Failure<AdminLoginResponse>(DomainError.Forbidden(StaffErrors.AuthLoginNoActivePermissions)),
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
                "STAFF_LOGIN_SUCCESS",
                "employees",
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
