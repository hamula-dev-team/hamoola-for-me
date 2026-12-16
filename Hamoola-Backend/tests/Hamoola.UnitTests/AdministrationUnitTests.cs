using System.IdentityModel.Tokens.Jwt;
using System.Reflection;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Localization;
using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Administration.APIs;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Application.Features.Auth;
using Hamoola.Modules.Administration.Application.Features.Staff;
using Hamoola.Modules.Administration.Domain;
using Hamoola.Modules.Administration.Domain.Entities;
using Hamoola.Modules.Administration.Domain.Enums;
using Hamoola.Modules.Administration.Infrastructure.Services;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Xunit;

namespace Hamoola.UnitTests;

public sealed class AdministrationUnitTests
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
    public void LocalizationCatalog_AllAdministrationErrorKeys_ExistInArabicAndEnglish()
    {
        var catalog = new JsonLocalizationCatalog([new LocalizationResourceSource(typeof(AdministrationModuleExtensions).Assembly)]);
        var keys = typeof(AdministrationErrors)
            .GetFields(BindingFlags.Public | BindingFlags.Static | BindingFlags.FlattenHierarchy)
            .Where(f => f.IsLiteral && !f.IsInitOnly && f.FieldType == typeof(string))
            .Select(f => (string)f.GetRawConstantValue()!)
            .ToList();

        Assert.NotEmpty(keys);

        foreach (var key in keys)
        {
            var ar = catalog.ResolveForCulture(key, "ar");
            var en = catalog.ResolveForCulture(key, "en");

            Assert.NotEqual(key, ar);
            Assert.NotEqual(key, en);
        }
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
            new StaticAdminAuthPolicyProvider(),
            new BCryptAdminPasswordHasher(),
            new UnusedAdminTokenIssuer(),
            TimeProvider.System);

        var result = await handler.HandleAsync(new AdminLoginCommand(email, password), TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(AdministrationErrors.AuthLoginInvalidInput, result.Error.Code);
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
    }

    [Fact]
    public async Task GetStaffDetailHandler_EmptyOrMissingStaffId_ReturnsNotFoundError()
    {
        var spyRepo = new SpyStaffReadRepository();
        var handler = new GetStaffDetailHandler(spyRepo);

        var emptyResult = await handler.HandleAsync(Guid.Empty, TestContext.Current.CancellationToken);
        var missingResult = await handler.HandleAsync(Guid.NewGuid(), TestContext.Current.CancellationToken);

        Assert.True(emptyResult.IsFailure);
        Assert.Equal(AdministrationErrors.StaffGetByIdNotFound, emptyResult.Error.Code);
        Assert.True(missingResult.IsFailure);
        Assert.Equal(AdministrationErrors.StaffGetByIdNotFound, missingResult.Error.Code);
    }

    [Fact]
    public async Task CreateAdminStaffHandler_EnforcesRequiredFieldsRolesPasswordPolicyAndAuditReason()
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
            new CreateAdminStaffCommand("أحمد", "Ahmed", "مسؤول", "Officer", "bad-email", "VERIFICATION", "StrongPass#123", ["VERIFICATION_OFFICER"], null, actorId, "تعيين جديد"),
            ct);
        Assert.True(badEmail.IsFailure);
        Assert.Equal(AdministrationErrors.StaffCreateInvalidInput, badEmail.Error.Code);

        var badReason = await handler.HandleAsync(
            new CreateAdminStaffCommand("أحمد", "Ahmed", "مسؤول", "Officer", "ahmed@hamoola.com", "VERIFICATION", "StrongPass#123", ["VERIFICATION_OFFICER"], null, actorId, "ab"),
            ct);
        Assert.True(badReason.IsFailure);
        Assert.Equal(AdministrationErrors.StaffCreateAuditReasonRequired, badReason.Error.Code);

        var noRole = await handler.HandleAsync(
            new CreateAdminStaffCommand("أحمد", "Ahmed", "مسؤول", "Officer", "ahmed@hamoola.com", "VERIFICATION", "StrongPass#123", [], null, actorId, "تعيين موظف جديد"),
            ct);
        Assert.True(noRole.IsFailure);
        Assert.Equal(AdministrationErrors.StaffCreateAtLeastOneRoleRequired, noRole.Error.Code);

        var weakPassword = await handler.HandleAsync(
            new CreateAdminStaffCommand("أحمد", "Ahmed", "مسؤول", "Officer", "ahmed@hamoola.com", "VERIFICATION", "short9", ["VERIFICATION_OFFICER"], null, actorId, "تعيين موظف جديد"),
            ct);
        Assert.True(weakPassword.IsFailure);
        Assert.Equal(AdministrationErrors.StaffCreateWeakPassword, weakPassword.Error.Code);
    }

    [Fact]
    public async Task UpdateAdminStaffAccessHandler_EnforcesValidInputsRolesAndAuditReason()
    {
        var handler = new UpdateAdminStaffAccessHandler(new UnusedStaffWriteRepository());
        var actorId = Guid.CreateVersion7();
        var staffId = Guid.CreateVersion7();
        var expectedUpdatedAt = DateTimeOffset.UtcNow;
        var ct = TestContext.Current.CancellationToken;

        var forbiddenActor = await handler.HandleAsync(
            new UpdateAdminStaffAccessCommand(staffId, "COMPLIANCE", ["OPERATIONS_DISPATCHER"], null, expectedUpdatedAt, Guid.Empty, "تحديث الصلاحيات"),
            ct);
        Assert.True(forbiddenActor.IsFailure);
        Assert.Equal(AdministrationErrors.StaffUpdateAccessForbidden, forbiddenActor.Error.Code);

        var emptyStaff = await handler.HandleAsync(
            new UpdateAdminStaffAccessCommand(Guid.Empty, "COMPLIANCE", ["OPERATIONS_DISPATCHER"], null, expectedUpdatedAt, actorId, "تحديث الصلاحيات"),
            ct);
        Assert.True(emptyStaff.IsFailure);
        Assert.Equal(AdministrationErrors.StaffUpdateAccessInvalidInput, emptyStaff.Error.Code);

        var missingTimestamp = await handler.HandleAsync(
            new UpdateAdminStaffAccessCommand(staffId, "COMPLIANCE", ["OPERATIONS_DISPATCHER"], null, default, actorId, "تحديث الصلاحيات"),
            ct);
        Assert.True(missingTimestamp.IsFailure);
        Assert.Equal(AdministrationErrors.StaffUpdateAccessInvalidInput, missingTimestamp.Error.Code);

        var shortReason = await handler.HandleAsync(
            new UpdateAdminStaffAccessCommand(staffId, "COMPLIANCE", ["OPERATIONS_DISPATCHER"], null, expectedUpdatedAt, actorId, "ab"),
            ct);
        Assert.True(shortReason.IsFailure);
        Assert.Equal(AdministrationErrors.StaffUpdateAccessAuditReasonRequired, shortReason.Error.Code);

        var noRole = await handler.HandleAsync(
            new UpdateAdminStaffAccessCommand(staffId, "COMPLIANCE", [], null, expectedUpdatedAt, actorId, "تحديث صلاحيات الموظف"),
            ct);
        Assert.True(noRole.IsFailure);
        Assert.Equal(AdministrationErrors.StaffUpdateAccessAtLeastOneRoleRequired, noRole.Error.Code);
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
        Assert.Equal(AdministrationErrors.StaffChangeStatusInvalidInput, badStatus.Error.Code);

        var suspendNoReason = await statusHandler.HandleAsync(
            new ChangeAdminStaffStatusCommand(staffId, "SUSPENDED", "   ", expectedUpdatedAt, actorId, "تحديث الحالة"),
            ct);
        Assert.True(suspendNoReason.IsFailure);
        Assert.Equal(AdministrationErrors.StaffChangeStatusStatusReasonRequired, suspendNoReason.Error.Code);

        var weakReset = await resetHandler.HandleAsync(
            new ResetAdminStaffPasswordCommand(staffId, "short", expectedUpdatedAt, actorId, "إعادة تعيين كلمة المرور"),
            ct);
        Assert.True(weakReset.IsFailure);
        Assert.Equal(AdministrationErrors.StaffResetPasswordWeakPassword, weakReset.Error.Code);

        var unlockShortAudit = await unlockHandler.HandleAsync(
            new UnlockAdminStaffCommand(staffId, expectedUpdatedAt, actorId, "ok"),
            ct);
        Assert.True(unlockShortAudit.IsFailure);
        Assert.Equal(AdministrationErrors.StaffUnlockAuditReasonRequired, unlockShortAudit.Error.Code);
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

        public Task<IReadOnlyList<AdminDepartmentSummaryDto>> GetDepartmentsAsync(CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyList<AdminDepartmentSummaryDto>>([]);

        public Task<IReadOnlyList<AdminRoleCatalogDto>> GetRolesAsync(CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyList<AdminRoleCatalogDto>>([]);

        public Task<AdminPermissionsCatalogResponse> GetPermissionsCatalogAsync(CancellationToken cancellationToken)
            => Task.FromResult(new AdminPermissionsCatalogResponse([], []));

        public Task<IReadOnlyList<AdminStaffDirectoryItemDto>> GetStaffDirectoryAsync(
            string? departmentCode,
            string? employmentStatus,
            string? search,
            CancellationToken cancellationToken)
        {
            CapturedDepartmentCode = departmentCode;
            CapturedEmploymentStatus = employmentStatus;
            CapturedSearch = search;
            return Task.FromResult<IReadOnlyList<AdminStaffDirectoryItemDto>>([]);
        }

        public Task<AdminStaffDetailDto?> GetStaffDetailByIdAsync(Guid staffId, CancellationToken cancellationToken)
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
            => throw new InvalidOperationException("Repository should not be invoked for invalid input.");

        public Task<AdminStaffAuthContext?> GetStaffAuthContextReadOnlyAsync(Guid staffId, CancellationToken cancellationToken)
            => throw new NotSupportedException();
    }

    private sealed class UnusedAdminTokenIssuer : IAdminAccessTokenIssuer
    {
        public AdminAccessTokenResult IssueAccessToken(AdminStaff staff, IReadOnlyList<string> roles, int lifetimeMinutes)
            => throw new NotSupportedException();
    }
}
