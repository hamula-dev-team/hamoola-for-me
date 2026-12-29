using System.IdentityModel.Tokens.Jwt;
using System.Reflection;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Staff.APIs;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Application.Features.Auth;
using Hamoola.Modules.Staff.Application.Features.Staff;
using Hamoola.Modules.Staff.Domain;
using Hamoola.Modules.Staff.Domain.Entities;
using Hamoola.Modules.Staff.Domain.Enums;
using Hamoola.Modules.Staff.Infrastructure.Services;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Xunit;

namespace Hamoola.UnitTests;

public sealed class StaffUnitTests
{
    [Theory]
    [InlineData("integer", SettingValueType.Integer, "INTEGER")]
    [InlineData("DECIMAL", SettingValueType.Decimal, "DECIMAL")]
    [InlineData("boolean", SettingValueType.Boolean, "BOOLEAN")]
    [InlineData("string", SettingValueType.String, "STRING")]
    public void SettingValueTypeCodec_ValidTypes_RoundTripCleanly(string raw, SettingValueType expected, string canonical)
    {
        Assert.True(SettingValueTypeCodec.TryParse(raw, out var actual));
        Assert.Equal(expected, actual);
        Assert.Equal(canonical, SettingValueTypeCodec.ToDatabaseValue(actual));
    }

    [Fact]
    public void BCryptAdminPasswordHasher_VerifiesSeededFormatAndNewHashes()
    {
        var hasher = new BCryptAdminPasswordHasher();
        var hash = hasher.Hash("HamoolaAdmin#2026");

        Assert.StartsWith("$2", hash, StringComparison.Ordinal);
        Assert.True(hasher.Verify("HamoolaAdmin#2026", hash));
        Assert.False(hasher.Verify("WrongPassword!", hash));
        Assert.False(hasher.Verify("HamoolaAdmin#2026", "not-a-bcrypt-hash"));
    }

    [Fact]
    public void JwtAdminAccessTokenIssuer_IssuedToken_UsesAdminAccessPurposeDistinctFromExternalIdentity()
    {
        var services = new ServiceCollection();
        services.AddSingleton(TimeProvider.System);
        services.AddSingleton(Options.Create(new JwtOptions
        {
            Issuer = "hamoola-api",
            Audience = "hamoola-clients",
            SigningKey = "unit-test-jwt-signing-key-at-least-32-bytes!"
        }));
        services.AddSingleton<IHamoolaJwtIssuer, HamoolaJwtIssuer>();

        using var sp = services.BuildServiceProvider();
        var jwtIssuer = sp.GetRequiredService<IHamoolaJwtIssuer>();
        var adminIssuer = new JwtAdminAccessTokenIssuer(jwtIssuer);

        var staff = (AdminStaff)Activator.CreateInstance(typeof(AdminStaff), nonPublic: true)!;
        typeof(AdminStaff).GetProperty(nameof(AdminStaff.Id))!.SetValue(staff, Guid.CreateVersion7());
        typeof(AdminStaff).GetProperty(nameof(AdminStaff.EmployeeCode))!.SetValue(staff, "HML-EMP-001");
        typeof(AdminStaff).GetProperty(nameof(AdminStaff.DepartmentCode))!.SetValue(staff, "EXECUTIVE");
        typeof(AdminStaff).GetProperty(nameof(AdminStaff.IsSystemProtected))!.SetValue(staff, true);

        var token = adminIssuer.IssueAccessToken(staff, ["SUPER_ADMIN"], 30);
        var jwt = new JwtSecurityTokenHandler().ReadJwtToken(token.Token);

        Assert.Equal(staff.Id.ToString("D"), jwt.Subject);
        Assert.Equal("admin_access", jwt.Claims.First(c => c.Type == HamoolaAuthConstants.TokenPurposeClaim).Value);
        Assert.Equal("HML-EMP-001", jwt.Claims.First(c => c.Type == "employee_code").Value);
        Assert.Equal("EXECUTIVE", jwt.Claims.First(c => c.Type == "department_code").Value);
        Assert.Equal("SUPER_ADMIN", jwt.Claims.First(c => c.Type == "roles").Value);
    }

    [Theory]
    [InlineData("", "Password123")]
    [InlineData("not-an-email", "Password123")]
    [InlineData("superadmin@hamoola.com", "")]
    public async Task AdminLoginHandler_InvalidInput_ReturnsValidationError(string email, string password)
    {
        var handler = new AdminLoginHandler(
            new UnusedAdminAuthRepository(),
            new UnusedStaffRefreshTokenRepository(),
            new StaticAdminAuthPolicyProvider(),
            new BCryptAdminPasswordHasher(),
            new UnusedAdminTokenIssuer(),
            TimeProvider.System);

        var result = await handler.HandleAsync(new AdminLoginCommand(email, password), TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(StaffErrors.AuthLoginInvalidInput, result.Error.Code);
    }

    [Fact]
    public async Task GetStaffDirectoryHandler_NormalizesFilterArguments_BeforeCallingRepository()
    {
        var spyRepo = new SpyStaffReadRepository();
        var handler = new GetStaffDirectoryHandler(spyRepo);

        var result = await handler.HandleAsync("  executive ", " active ", "  superadmin  ", TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.Equal("EXECUTIVE", spyRepo.CapturedDepartmentCode);
        Assert.Equal("ACTIVE", spyRepo.CapturedEmploymentStatus);
        Assert.Equal("superadmin", spyRepo.CapturedSearch);
        Assert.NotNull(result.Value.StatusCounts);
        Assert.NotNull(result.Value.DepartmentCounts);
    }

    [Fact]
    public async Task GetStaffDetailHandler_EmptyOrMissingStaffId_ReturnsNotFoundError()
    {
        var spyRepo = new SpyStaffReadRepository();
        var handler = new GetStaffDetailHandler(spyRepo);

        var emptyResult = await handler.HandleAsync(Guid.Empty, TestContext.Current.CancellationToken);
        var missingResult = await handler.HandleAsync(Guid.NewGuid(), TestContext.Current.CancellationToken);

        Assert.True(emptyResult.IsFailure);
        Assert.Equal(StaffErrors.StaffGetByIdNotFound, emptyResult.Error.Code);
        Assert.True(missingResult.IsFailure);
        Assert.Equal(StaffErrors.StaffGetByIdNotFound, missingResult.Error.Code);
    }

    [Fact]
    public async Task CreateAdminStaffHandler_EnforcesRequiredFieldsPasswordPolicyAndAuditReason()
    {
        var handler = new CreateAdminStaffHandler(
            new UnusedStaffWriteRepository(),
            new StaticAdminAuthPolicyProvider(),
            new BCryptAdminPasswordHasher(),
            TimeProvider.System);
        var actorId = Guid.CreateVersion7();
        var ct = TestContext.Current.CancellationToken;

        Assert.Equal("HML-EMP-002", AdminStaff.FormatEmployeeCode(2));
        Assert.Equal("HML-EMP-1000", AdminStaff.FormatEmployeeCode(1000));

        var badEmail = await handler.HandleAsync(
            new CreateAdminStaffCommand("أحمد", "Ahmed", "bad-email", "VERIFICATION", "StrongPass#123", null, actorId, "تعيين جديد"),
            ct);
        Assert.True(badEmail.IsFailure);
        Assert.Equal(StaffErrors.StaffCreateInvalidInput, badEmail.Error.Code);

        var badReason = await handler.HandleAsync(
            new CreateAdminStaffCommand("أحمد", "Ahmed", "ahmed@hamoola.com", "VERIFICATION", "StrongPass#123", null, actorId, "ab"),
            ct);
        Assert.True(badReason.IsFailure);
        Assert.Equal(StaffErrors.StaffCreateAuditReasonRequired, badReason.Error.Code);

        var badDept = await handler.HandleAsync(
            new CreateAdminStaffCommand("أحمد", "Ahmed", "ahmed@hamoola.com", "EX", "StrongPass#123", null, actorId, "تعيين موظف جديد"),
            ct);
        Assert.True(badDept.IsFailure);
        Assert.Equal(StaffErrors.StaffCreateInvalidInput, badDept.Error.Code);

        var weakPassword = await handler.HandleAsync(
            new CreateAdminStaffCommand("أحمد", "Ahmed", "ahmed@hamoola.com", "VERIFICATION", "short9", null, actorId, "تعيين موظف جديد"),
            ct);
        Assert.True(weakPassword.IsFailure);
        Assert.Equal(StaffErrors.StaffCreateWeakPassword, weakPassword.Error.Code);

        var secondSuperAdmin = await handler.HandleAsync(
            new CreateAdminStaffCommand("أحمد", "Ahmed", "ahmed@hamoola.com", "EXECUTIVE", "StrongPass#123", null, actorId, "تعيين مدير", "SUPER_ADMIN"),
            ct);
        Assert.True(secondSuperAdmin.IsFailure);
        Assert.Equal(StaffErrors.StaffCreateSuperAdminSingletonLocked, secondSuperAdmin.Error.Code);
    }

    [Fact]
    public async Task UpdateAdminStaffAccessHandler_EnforcesValidInputsAndAuditReason()
    {
        var handler = new UpdateAdminStaffAccessHandler(new UnusedStaffWriteRepository());
        var actorId = Guid.CreateVersion7();
        var staffId = Guid.CreateVersion7();
        var expectedUpdatedAt = DateTimeOffset.UtcNow;
        var ct = TestContext.Current.CancellationToken;

        var forbiddenActor = await handler.HandleAsync(
            new UpdateAdminStaffAccessCommand(staffId, "COMPLIANCE", null, null, expectedUpdatedAt, Guid.Empty, "تحديث الصلاحيات"),
            ct);
        Assert.True(forbiddenActor.IsFailure);
        Assert.Equal(StaffErrors.StaffUpdateAccessForbidden, forbiddenActor.Error.Code);

        var emptyStaff = await handler.HandleAsync(
            new UpdateAdminStaffAccessCommand(Guid.Empty, "COMPLIANCE", null, null, expectedUpdatedAt, actorId, "تحديث الصلاحيات"),
            ct);
        Assert.True(emptyStaff.IsFailure);
        Assert.Equal(StaffErrors.StaffUpdateAccessInvalidInput, emptyStaff.Error.Code);

        var missingTimestamp = await handler.HandleAsync(
            new UpdateAdminStaffAccessCommand(staffId, "COMPLIANCE", null, null, default, actorId, "تحديث الصلاحيات"),
            ct);
        Assert.True(missingTimestamp.IsFailure);
        Assert.Equal(StaffErrors.StaffUpdateAccessInvalidInput, missingTimestamp.Error.Code);

        var emptyReasonAllowed = await handler.HandleAsync(
            new UpdateAdminStaffAccessCommand(staffId, "X", null, null, expectedUpdatedAt, actorId, null),
            ct);
        Assert.True(emptyReasonAllowed.IsFailure);
        Assert.Equal(StaffErrors.StaffUpdateAccessInvalidInput, emptyReasonAllowed.Error.Code);

        var badDept = await handler.HandleAsync(
            new UpdateAdminStaffAccessCommand(staffId, "X", null, null, expectedUpdatedAt, actorId, null),
            ct);
        Assert.True(badDept.IsFailure);
        Assert.Equal(StaffErrors.StaffUpdateAccessInvalidInput, badDept.Error.Code);
    }

    [Fact]
    public async Task StaffLifecycleHandlers_EnforceValidationStatusReasonsPasswordPolicyAndAuditReason()
    {
        var repo = new UnusedStaffWriteRepository();
        var statusHandler = new ChangeAdminStaffStatusHandler(repo);
        var resetHandler = new ResetAdminStaffPasswordHandler(repo, new StaticAdminAuthPolicyProvider(), new BCryptAdminPasswordHasher());
        var unlockHandler = new UnlockAdminStaffHandler(repo);

        var actorId = Guid.CreateVersion7();
        var staffId = Guid.CreateVersion7();
        var expectedUpdatedAt = DateTimeOffset.UtcNow;
        var ct = TestContext.Current.CancellationToken;

        var badStatus = await statusHandler.HandleAsync(
            new ChangeAdminStaffStatusCommand(staffId, "UNKNOWN", "سبب", expectedUpdatedAt, actorId, "تحديث الحالة"),
            ct);
        Assert.True(badStatus.IsFailure);
        Assert.Equal(StaffErrors.StaffChangeStatusInvalidInput, badStatus.Error.Code);

        var suspendNoReason = await statusHandler.HandleAsync(
            new ChangeAdminStaffStatusCommand(staffId, "SUSPENDED", "   ", expectedUpdatedAt, actorId, "تحديث الحالة"),
            ct);
        Assert.True(suspendNoReason.IsFailure);
        Assert.Equal(StaffErrors.StaffChangeStatusStatusReasonRequired, suspendNoReason.Error.Code);

        var weakReset = await resetHandler.HandleAsync(
            new ResetAdminStaffPasswordCommand(staffId, "short", expectedUpdatedAt, actorId, "إعادة تعيين كلمة المرور"),
            ct);
        Assert.True(weakReset.IsFailure);
        Assert.Equal(StaffErrors.StaffResetPasswordWeakPassword, weakReset.Error.Code);

        var unlockShortAudit = await unlockHandler.HandleAsync(
            new UnlockAdminStaffCommand(staffId, expectedUpdatedAt, actorId, "ok"),
            ct);
        Assert.True(unlockShortAudit.IsFailure);
        Assert.Equal(StaffErrors.StaffUnlockAuditReasonRequired, unlockShortAudit.Error.Code);
    }

    [Fact]
    public async Task UpdatePermissionHandler_MissingOrInvalidRowVersion_ReturnsConflictWithoutCallingRepository()
    {
        var repo = new SpyRbacManagementRepository();
        var handler = new UpdatePermissionHandler(repo);
        var actorId = Guid.CreateVersion7();
        var ct = TestContext.Current.CancellationToken;

        foreach (var badRowVersion in new[] { null, "", "   ", "0", "abc", "-1" })
        {
            var result = await handler.HandleAsync(
                new UpdatePermissionCommand(
                    "verification.view",
                    "عرض طلبات التوثيق",
                    "View Verification Requests",
                    "VERIFICATION",
                    false,
                    actorId,
                    badRowVersion),
                ct);

            Assert.True(result.IsFailure);
            Assert.Equal(ErrorKind.Conflict, result.Error.Kind);
            Assert.Equal("Common.Concurrency.InvalidToken", result.Error.Code);
        }

        Assert.Null(repo.CapturedUpdatePermissionRequest);

        var validResult = await handler.HandleAsync(
            new UpdatePermissionCommand(
                "verification.view",
                "عرض طلبات التوثيق",
                "View Verification Requests",
                "VERIFICATION",
                false,
                actorId,
                " 42 "),
            ct);

        Assert.True(validResult.IsSuccess);
        Assert.NotNull(repo.CapturedUpdatePermissionRequest);
        Assert.Equal("42", repo.CapturedUpdatePermissionRequest!.RowVersion);
    }

    private sealed class UnusedStaffWriteRepository : IAdminStaffWriteRepository
    {
        public Task<Result<AdminStaffDetailDto>> CreateStaffAsync(
            CreateAdminStaffPersistenceRequest request,
            CancellationToken cancellationToken)
            => throw new InvalidOperationException("Repository should not be called on failed handler validation.");

        public Task<Result<AdminStaffDetailDto>> UpdateStaffAccessAsync(
            UpdateAdminStaffAccessPersistenceRequest request,
            CancellationToken cancellationToken)
            => throw new InvalidOperationException("Repository should not be called on failed handler validation.");

        public Task<Result<AdminStaffDetailDto>> ChangeStaffStatusAsync(
            ChangeAdminStaffStatusPersistenceRequest request,
            CancellationToken cancellationToken)
            => throw new InvalidOperationException("Repository should not be called on failed handler validation.");

        public Task<Result<AdminStaffDetailDto>> ResetStaffPasswordAsync(
            ResetAdminStaffPasswordPersistenceRequest request,
            CancellationToken cancellationToken)
            => throw new InvalidOperationException("Repository should not be called on failed handler validation.");

        public Task<Result<AdminStaffDetailDto>> UnlockStaffAsync(
            UnlockAdminStaffPersistenceRequest request,
            CancellationToken cancellationToken)
            => throw new InvalidOperationException("Repository should not be called on failed handler validation.");
    }

    private sealed class SpyStaffReadRepository : IAdminStaffReadRepository
    {
        public string? CapturedDepartmentCode { get; private set; }
        public string? CapturedEmploymentStatus { get; private set; }
        public string? CapturedSearch { get; private set; }

        public Task<IReadOnlyList<AdminDepartmentSummaryDto>> GetDepartmentsAsync(CancellationToken cancellationToken, Guid? actorStaffId = null)
            => Task.FromResult<IReadOnlyList<AdminDepartmentSummaryDto>>([]);

        public Task<IReadOnlyList<AdminRoleCatalogDto>> GetRolesAsync(CancellationToken cancellationToken, Guid? actorStaffId = null)
            => Task.FromResult<IReadOnlyList<AdminRoleCatalogDto>>([]);

        public Task<AdminPermissionsCatalogResponse> GetPermissionsCatalogAsync(CancellationToken cancellationToken, Guid? actorStaffId = null)
            => Task.FromResult(new AdminPermissionsCatalogResponse([], []));

        public Task<StaffDirectoryReadResult> GetStaffDirectoryAsync(
            string? departmentCode,
            string? employmentStatus,
            string? search,
            int page,
            int pageSize,
            CancellationToken cancellationToken,
            Guid? actorStaffId = null)
        {
            CapturedDepartmentCode = departmentCode;
            CapturedEmploymentStatus = employmentStatus;
            CapturedSearch = search;
            return Task.FromResult(new StaffDirectoryReadResult(
                [],
                0,
                new StaffDirectoryStatusCountsDto(0, 0, 0, 0, 0),
                new Dictionary<string, int>(StringComparer.Ordinal)));
        }

        public Task<AdminStaffDetailDto?> GetStaffDetailByIdAsync(Guid staffId, CancellationToken cancellationToken, Guid? actorStaffId = null)
            => Task.FromResult<AdminStaffDetailDto?>(null);
    }

    private sealed class StaticAdminAuthPolicyProvider : IAdminAuthPolicyProvider
    {
        public Task<AdminAuthPolicy> GetPolicyAsync(CancellationToken cancellationToken)
            => Task.FromResult(new AdminAuthPolicy(30, 5, 15, 10));
    }

    private sealed class UnusedAdminAuthRepository : IAdminAuthRepository
    {
        public Task<Result<T>> ExecuteLoginTransactionAsync<T>(
            string normalizedEmail,
            Func<AdminStaffAuthContext?, AdminLoginEvaluationOutcome<T>> evaluate,
            CancellationToken cancellationToken)
            => Task.FromResult(evaluate(null).Result);

        public Task<AdminStaffAuthContext?> GetStaffAuthContextReadOnlyAsync(Guid staffId, CancellationToken cancellationToken)
            => Task.FromResult<AdminStaffAuthContext?>(null);
    }

    private sealed class UnusedAdminTokenIssuer : IAdminAccessTokenIssuer
    {
        public AdminAccessTokenResult IssueAccessToken(AdminStaff staff, IReadOnlyList<string> roles, int lifetimeMinutes)
            => new("unused", DateTimeOffset.UtcNow.AddMinutes(lifetimeMinutes));
    }

    private sealed class UnusedStaffRefreshTokenRepository : IStaffRefreshTokenRepository
    {
        public Task<IssuedStaffRefreshToken> CreateAsync(
            Guid staffId,
            StaffRefreshMetadata metadata,
            DateTimeOffset expiresAt,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.FromResult(new IssuedStaffRefreshToken("unused", expiresAt));

        public Task<StaffRefreshRotationResult> RotateAsync(
            string tokenHash,
            StaffRefreshMetadata metadata,
            DateTimeOffset newExpiresAt,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.FromResult(new StaffRefreshRotationResult(StaffRefreshRotationStatus.InvalidOrExpired));

        public Task RevokeByTokenHashAsync(
            string tokenHash,
            string reason,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.CompletedTask;
    }

    private sealed class SpyRbacManagementRepository : IRbacManagementRepository
    {
        public UpdatePermissionPersistenceRequest? CapturedUpdatePermissionRequest { get; private set; }

        public Task<Result<AdminDepartmentSummaryDto>> CreateDepartmentAsync(
            CreateDepartmentPersistenceRequest request,
            CancellationToken cancellationToken)
            => throw new NotSupportedException();

        public Task<Result<AdminDepartmentSummaryDto>> UpdateDepartmentAsync(
            UpdateDepartmentPersistenceRequest request,
            CancellationToken cancellationToken)
            => throw new NotSupportedException();

        public Task<Result<AdminRoleCatalogDto>> CreateRoleAsync(
            CreateRolePersistenceRequest request,
            CancellationToken cancellationToken)
            => throw new NotSupportedException();

        public Task<Result<AdminRoleCatalogDto>> UpdateRoleAsync(
            UpdateRolePersistenceRequest request,
            CancellationToken cancellationToken)
            => throw new NotSupportedException();

        public Task<Result<AdminPermissionCatalogDto>> UpdatePermissionAsync(
            UpdatePermissionPersistenceRequest request,
            CancellationToken cancellationToken)
        {
            CapturedUpdatePermissionRequest = request;
            return Task.FromResult(Result.Success(new AdminPermissionCatalogDto(
                request.PermissionCode,
                request.DepartmentCode,
                request.NameAr,
                request.NameEn,
                null,
                null,
                request.IsActive,
                "43")));
        }
    }
}
