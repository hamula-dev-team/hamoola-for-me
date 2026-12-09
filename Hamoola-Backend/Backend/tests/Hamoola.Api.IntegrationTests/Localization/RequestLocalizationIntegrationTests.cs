using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Localization;
using Xunit;

namespace Hamoola.Api.IntegrationTests.Localization;

public sealed class RequestLocalizationIntegrationTests : IClassFixture<HamoolaWebApplicationFactory>
{
    private readonly HamoolaWebApplicationFactory _factory;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true
    };

    public RequestLocalizationIntegrationTests(HamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private sealed record ErrorPayload(string Code, string Message);

    private async Task<string> GetInvalidChannelMessageAsync(HttpClient client, string? acceptLanguage)
    {
        using var request = new HttpRequestMessage(
            HttpMethod.Get,
            "/api/user-management/account-types?channel=InvalidChannelForLocalizationTest");

        if (acceptLanguage is not null)
        {
            request.Headers.TryAddWithoutValidation("Accept-Language", acceptLanguage);
        }

        var response = await client.SendAsync(request);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);

        var payload = await response.Content.ReadFromJsonAsync<ErrorPayload>(JsonOptions);
        Assert.NotNull(payload);
        Assert.Equal("InvalidChannel", payload!.Code);
        return payload.Message;
    }

    [Fact]
    public async Task RequestLocalization_ResolvesExpectedCulture_ForMissingArabicEnglishUnsupportedAndInvalidHeaders()
    {
        using var client = _factory.CreateClient();
        using var scope = _factory.Services.CreateScope();
        var localizer = scope.ServiceProvider.GetRequiredService<IStringLocalizer<SharedResource>>();

        string expectedAr;
        string expectedEn;
        var prevCulture = CultureInfo.CurrentCulture;
        var prevUiCulture = CultureInfo.CurrentUICulture;
        try
        {
            CultureInfo.CurrentCulture = new CultureInfo("ar");
            CultureInfo.CurrentUICulture = new CultureInfo("ar");
            expectedAr = localizer["Registration_InvalidChannel"].Value;

            CultureInfo.CurrentCulture = new CultureInfo("en");
            CultureInfo.CurrentUICulture = new CultureInfo("en");
            expectedEn = localizer["Registration_InvalidChannel"].Value;
        }
        finally
        {
            CultureInfo.CurrentCulture = prevCulture;
            CultureInfo.CurrentUICulture = prevUiCulture;
        }

        Assert.NotEqual(expectedAr, expectedEn);

        var missingHeaderMsg = await GetInvalidChannelMessageAsync(client, null);
        var arHeaderMsg = await GetInvalidChannelMessageAsync(client, "ar");
        var enHeaderMsg = await GetInvalidChannelMessageAsync(client, "en");
        var frHeaderMsg = await GetInvalidChannelMessageAsync(client, "fr");
        var invalidHeaderMsg = await GetInvalidChannelMessageAsync(client, "invalid-locale-$$$");

        Assert.Equal(expectedAr, missingHeaderMsg);
        Assert.Equal(expectedAr, arHeaderMsg);
        Assert.Equal(expectedEn, enHeaderMsg);
        Assert.Equal(expectedAr, frHeaderMsg);
        Assert.Equal(expectedAr, invalidHeaderMsg);
    }

    [Fact]
    public async Task RequestLocalization_IsolatesCultureAcrossConcurrentAndSequentialRequests()
    {
        using var client = _factory.CreateClient();

        var arRef = await GetInvalidChannelMessageAsync(client, "ar");
        var enRef = await GetInvalidChannelMessageAsync(client, "en");
        Assert.NotEqual(arRef, enRef);

        // Order independence: en -> missing -> ar -> en -> fr
        Assert.Equal(enRef, await GetInvalidChannelMessageAsync(client, "en"));
        Assert.Equal(arRef, await GetInvalidChannelMessageAsync(client, null));
        Assert.Equal(arRef, await GetInvalidChannelMessageAsync(client, "ar"));
        Assert.Equal(enRef, await GetInvalidChannelMessageAsync(client, "en"));
        Assert.Equal(arRef, await GetInvalidChannelMessageAsync(client, "fr"));

        // Concurrent requests alternating en, ar, fr, and missing header
        var tasks = Enumerable.Range(0, 20).Select(async i =>
        {
            var header = (i % 4) switch
            {
                0 => "en",
                1 => "ar",
                2 => "fr",
                _ => null
            };
            var expected = header == "en" ? enRef : arRef;
            var actual = await GetInvalidChannelMessageAsync(client, header);
            Assert.Equal(expected, actual);
        });

        await Task.WhenAll(tasks);
    }
}
