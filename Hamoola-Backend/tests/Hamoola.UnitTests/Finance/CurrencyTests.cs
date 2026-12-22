using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Administration.Application.Features.Finance.Contracts;
using Hamoola.Modules.Administration.Application.Features.Finance.Currencies;
using Hamoola.Modules.Administration.Application.Features.Finance.Shared;
using Hamoola.Modules.Administration.Domain.Finance;
using Xunit;

namespace Hamoola.UnitTests.Finance;

public sealed class CurrencyTests
{
    private static readonly DateTimeOffset FixedNowUtc =
        new(2026, 12, 17, 18, 0, 0, TimeSpan.Zero);

    [Fact]
    public void CurrencyCreate_ValidInput_NormalizesCodeAndRoundsMinimumAmounts()
    {
        var currency = Currency.Create(
            currencyCode: " sar ",
            nameAr: " ريال سعودي ",
            nameEn: " Saudi Riyal ",
            symbolAr: " ر.س ",
            symbolEn: " SAR ",
            decimalPlaces: 2,
            minFreightAmount: 50.125m,
            minTopupAmount: 10.456m,
            isAllowedForFreight: true,
            isAllowedForCargoValue: true,
            sortOrder: 2,
            isActive: true,
            nowUtc: FixedNowUtc);

        Assert.Equal("SAR", currency.CurrencyCode);
        Assert.Equal("ريال سعودي", currency.NameAr);
        Assert.Equal("Saudi Riyal", currency.NameEn);
        Assert.Equal("ر.س", currency.SymbolAr);
        Assert.Equal("SAR", currency.SymbolEn);
        Assert.Equal(2, currency.DecimalPlaces);
        Assert.Equal(50.13m, currency.MinFreightAmount);
        Assert.Equal(10.46m, currency.MinTopupAmount);
        Assert.True(currency.IsAllowedForFreight);
        Assert.True(currency.IsAllowedForCargoValue);
        Assert.True(currency.IsActive);
    }

    [Fact]
    public void CurrencyUpdate_ModifiedValues_PreservesCodeAndDecimalPlaces()
    {
        var currency = Currency.Create(
            "YER", "ريال يمني", "Yemeni Rial", "ر.ي", "YER",
            decimalPlaces: 0, 5000m, 1000m, true, true, 1, true, FixedNowUtc);

        var updatedAt = FixedNowUtc.AddMinutes(15);
        currency.Update(
            "ريال يمني محدّث",
            "Yemeni Rial Updated",
            "ر.ي",
            "YER",
            6000m,
            1500m,
            isAllowedForFreight: true,
            isAllowedForCargoValue: false,
            sortOrder: 1,
            isActive: true,
            updatedAt);

        Assert.Equal("YER", currency.CurrencyCode);
        Assert.Equal((short)0, currency.DecimalPlaces);
        Assert.Equal("ريال يمني محدّث", currency.NameAr);
        Assert.Equal(6000m, currency.MinFreightAmount);
        Assert.Equal(1500m, currency.MinTopupAmount);
        Assert.False(currency.IsAllowedForCargoValue);
        Assert.Equal(updatedAt, currency.UpdatedAtUtc);
    }

    [Fact]
    public void ToAuditTargetGuid_SameCodeProducesDeterministicUuidV5_DifferentCodesDiffer()
    {
        var yer1 = Currency.ToAuditTargetGuid("yer");
        var yer2 = Currency.ToAuditTargetGuid(" YER ");
        var sar = Currency.ToAuditTargetGuid("SAR");

        Assert.Equal(yer1, yer2);
        Assert.Equal(5, yer1.Version);
        Assert.NotEqual(yer1, sar);
    }

    [Fact]
    public void IsFinancialSensitiveChange_OnlyMetadataChanged_ReturnsFalse_LimitChanged_ReturnsTrue()
    {
        var current = Currency.Create(
            "SAR", "ريال سعودي", "Saudi Riyal", "ر.س", "SAR",
            2, 50.00m, 10.00m, true, true, 2, true, FixedNowUtc);

        var metadataOnly = new CurrencyUpsertRequest(
            "SAR", "ريال سعودي جديد", "Saudi Riyal New", "ر.س", "SAR",
            2, 50.00m, 10.00m, true, true, 3, true, null, null);

        var thresholdChanged = new CurrencyUpsertRequest(
            "SAR", "ريال سعودي", "Saudi Riyal", "ر.س", "SAR",
            2, 75.00m, 10.00m, true, true, 2, true, "Market adjustment", null);

        Assert.False(CurrenciesService.IsFinancialSensitiveChange(current, metadataOnly));
        Assert.True(CurrenciesService.IsFinancialSensitiveChange(current, thresholdChanged));
    }

    [Fact]
    public void FinanceAccessGuard_UnauthenticatedActor_ReturnsUnauthorized()
    {
        var guard = new FinanceAccessGuard(new FakeActorContext(false, null, string.Empty));

        var error = guard.EnsureAuthorized();

        Assert.NotNull(error);
        Assert.Equal("Common.Auth.Unauthorized", error!.Code);
        Assert.Equal(ErrorKind.Unauthorized, error.Kind);
    }

    [Theory]
    [InlineData(HamoolaActorRoles.Admin)]
    [InlineData(HamoolaActorRoles.ShipperOwner)]
    public void FinanceAccessGuard_NonFinanceRole_ReturnsForbidden(string role)
    {
        var guard = new FinanceAccessGuard(new FakeActorContext(true, Guid.CreateVersion7(), role));

        var error = guard.EnsureAuthorized();

        Assert.NotNull(error);
        Assert.Equal("Common.Auth.Forbidden", error!.Code);
        Assert.Equal(ErrorKind.Forbidden, error.Kind);
    }

    [Theory]
    [InlineData(HamoolaActorRoles.SuperAdmin)]
    [InlineData(HamoolaActorRoles.FinanceAdmin)]
    public void FinanceAccessGuard_FinanceAndSuperAdmin_AllowsAccess(string role)
    {
        var guard = new FinanceAccessGuard(new FakeActorContext(true, Guid.CreateVersion7(), role));

        var error = guard.EnsureAuthorized();

        Assert.Null(error);
    }

    private sealed class FakeActorContext(bool isAuthenticated, Guid? actorUserId, string actorRole)
        : ICurrentActorContext
    {
        public bool IsAuthenticated { get; } = isAuthenticated;
        public Guid? ActorUserId { get; } = actorUserId;
        public Guid? AccountId => null;
        public string ActorRole { get; } = actorRole;
        public bool IsInAnyRole(params string[] allowedRoles) =>
            allowedRoles.Contains(ActorRole, StringComparer.OrdinalIgnoreCase);
    }
}
