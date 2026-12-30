using Hamoola.Modules.Finance.Domain.Providers;
using Xunit;

namespace Hamoola.UnitTests.Finance;

public sealed class FinancialProviderLogoUrlTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 23, 15, 0, 0, TimeSpan.Zero);
    private static readonly Guid ActorId = Guid.Parse("11111111-1111-1111-1111-111111111111");

    [Theory]
    [InlineData(null, null)]
    [InlineData("   ", null)]
    [InlineData("codava:jaib", "codava:jaib")]
    [InlineData("codava:al-kuraimi-islamic-microfinance-bank", "codava:al-kuraimi-islamic-microfinance-bank")]
    [InlineData("https://cdn.hamoola.com/logos/custom.webp", "https://cdn.hamoola.com/logos/custom.webp")]
    public void Create_AcceptsValidCodavaAndHttpsLogoUrls(string? input, string? expected)
    {
        var result = FinancialProvider.Create(
            "JAIB_TEST",
            "MobileEWallet",
            "YE",
            "محفظة جيب",
            "Jaib Wallet",
            ["YER"],
            true,
            false,
            true,
            false,
            false,
            1,
            true,
            ActorId,
            Now,
            input);

        Assert.True(result.IsSuccess);
        Assert.Equal(expected, result.Value!.LogoUrl);
    }

    [Theory]
    [InlineData("javascript:alert(1)")]
    [InlineData("codava:INVALID_UPPER")]
    [InlineData("ftp://example.com/logo.png")]
    [InlineData("not-a-url")]
    public void Create_And_Update_RejectInvalidLogoUrls(string invalidLogoUrl)
    {
        var createResult = FinancialProvider.Create(
            "BAD_LOGO",
            "Bank",
            "YE",
            "بنك اختبار",
            "Test Bank",
            ["YER"],
            true,
            false,
            true,
            false,
            false,
            1,
            true,
            ActorId,
            Now,
            invalidLogoUrl);

        Assert.False(createResult.IsSuccess);
        Assert.Equal("Finance.Providers.InvalidLogoUrl", createResult.Error!.Code);

        var valid = FinancialProvider.Create(
            "GOOD_LOGO",
            "Bank",
            "YE",
            "بنك اختبار",
            "Test Bank",
            ["YER"],
            true,
            false,
            true,
            false,
            false,
            1,
            true,
            ActorId,
            Now,
            "codava:cac-bank").Value!;

        var updateResult = valid.Update(
            "Bank",
            "YE",
            "بنك اختبار",
            "Test Bank",
            ["YER"],
            true,
            false,
            true,
            false,
            false,
            1,
            true,
            ActorId,
            Now.AddMinutes(1),
            invalidLogoUrl);

        Assert.False(updateResult.IsSuccess);
        Assert.Equal("Finance.Providers.InvalidLogoUrl", updateResult.Error!.Code);
        Assert.Equal("codava:cac-bank", valid.LogoUrl);
    }
}
