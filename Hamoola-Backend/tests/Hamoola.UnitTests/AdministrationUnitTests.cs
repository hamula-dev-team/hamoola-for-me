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
