using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Reflection;
using System.Text;
using Hamoola.BuildingBlocks.Localization;
using Hamoola.Modules.Identity.APIs;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Application.Features.Portals;
using Hamoola.Modules.Identity.Application.Features.Terms;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Enums;
using Hamoola.Modules.Identity.Infrastructure.Options;
using Hamoola.Modules.Identity.Infrastructure.Services;
using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;

namespace Hamoola.UnitTests;

public sealed class IdentityUnitTests
{
    [Theory]
    [InlineData("shipper", UserRole.Shipper, "SHIPPER")]
    [InlineData("DRIVER", UserRole.Driver, "DRIVER")]
    [InlineData(" partner ", UserRole.Partner, "PARTNER")]
    public void IdentityEnumCodec_UserRole_RoundTripsCleanly(string raw, UserRole expected, string canonical)
    {
        Assert.True(IdentityEnumCodec.TryParse<UserRole>(raw, out var actual));
        Assert.Equal(expected, actual);
        Assert.Equal(canonical, IdentityEnumCodec.ToDatabaseValue(actual));
    }

    [Theory]
    [InlineData("SHIPPER_INDIVIDUAL", PortalAccountType.ShipperIndividual)]
    [InlineData("DRIVER_INDEPENDENT", PortalAccountType.DriverIndependent)]
    [InlineData("TRANSPORT_PARTNER", PortalAccountType.TransportPartner)]
    public void IdentityEnumCodec_PortalAccountType_ParsesCanonicalCodes(string raw, PortalAccountType expected)
    {
        Assert.True(IdentityEnumCodec.TryParse<PortalAccountType>(raw, out var actual));
        Assert.Equal(expected, actual);
    }

    [Fact]
    public void LocalizationCatalog_AllIdentityErrorKeys_ExistInArabicAndEnglish()
    {
        var catalog = new JsonLocalizationCatalog([new LocalizationResourceSource(typeof(IdentityModuleExtensions).Assembly)]);
        var keys = typeof(IdentityErrors)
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

    [Theory]
    [InlineData("+967", "0770123456", "+967", "770123456")]
    [InlineData("+966", "0551234567", "+966", "551234567")]
    [InlineData("+971", "501234567", "+971", "501234567")]
    [InlineData("+968", "91234567", "+968", "91234567")]
    public void PhoneNumberValidator_ValidRegionalNumbers_NormalizesWithoutLeadingZero(
        string rawCountry,
        string rawPhone,
        string expectedCountry,
        string expectedPhone)
    {
        var validator = new PhoneNumberValidator();

        var ok = validator.TryNormalize(rawCountry, rawPhone, out var normalized);

        Assert.True(ok);
        Assert.Equal(expectedCountry, normalized.CountryCode);
        Assert.Equal(expectedPhone, normalized.PhoneNumber);
    }

    [Theory]
    [InlineData("+967", "720123456")]
    [InlineData("+967", "77012345")]
    [InlineData("+968", "912345678")]
    public void PhoneNumberValidator_InvalidRegionalFormat_ReturnsFalse(string rawCountry, string rawPhone)
    {
        var validator = new PhoneNumberValidator();

        Assert.False(validator.TryNormalize(rawCountry, rawPhone, out _));
    }

    [Fact]
    public void HmacOtpCodeService_GeneratedCode_VerifiesAndRejectsTamperedCode()
    {
        var service = new HmacOtpCodeService(Options.Create(new OtpSecurityOptions
        {
            HashSecret = "unit-test-hmac-secret-minimum-32-chars!!"
        }));

        var otpId = Guid.CreateVersion7();
        var code = service.GenerateNumericCode(6);
        var hash = service.ComputeHash(otpId, code);

        Assert.Equal(6, code.Length);
        Assert.True(code.All(char.IsAsciiDigit));
        Assert.True(service.VerifyHash(otpId, code, hash));
        Assert.False(service.VerifyHash(otpId, "000000" == code ? "111111" : "000000", hash));
        Assert.False(service.VerifyHash(Guid.CreateVersion7(), code, hash));
    }

    [Fact]
    public void JwtSetupTokenIssuer_IssuedToken_ContainsRequiredSetupClaims()
    {
        var issuer = new JwtSetupTokenIssuer(
            Options.Create(new JwtOptions
            {
                Issuer = "hamoola-api",
                Audience = "hamoola-clients",
                SigningKey = "unit-test-jwt-signing-key-at-least-32-bytes!"
            }),
            TimeProvider.System);

        var userId = Guid.CreateVersion7();
        var accountId = Guid.CreateVersion7();
        var result = issuer.IssuePasswordSetupToken(
            userId,
            accountId,
            UserRole.Partner,
            "PARTNER_WEB",
            OtpPurpose.Registration,
            15);

        var jwt = new JwtSecurityTokenHandler().ReadJwtToken(result.Token);
        Assert.Equal(userId.ToString("D"), jwt.Subject);
        Assert.Equal(accountId.ToString("D"), jwt.Claims.First(c => c.Type == "portal_account_id").Value);
        Assert.Equal("PARTNER", jwt.Claims.First(c => c.Type == "role").Value);
        Assert.Equal("PARTNER_WEB", jwt.Claims.First(c => c.Type == "portal").Value);
        Assert.Equal("setup_password", jwt.Claims.First(c => c.Type == "token_purpose").Value);
    }

    [Fact]
    public async Task CompositeOtpDeliverySender_AndroidGatewayMode_UsesDynamicTemplateAndGatewayUrl()
    {
        var handler = new RecordingHttpHandler();
        var clientFactory = new SimpleHttpClientFactory(handler);

        var sender = new CompositeOtpDeliverySender(
            clientFactory,
            Options.Create(new SmsGatewayOptions
            {
                BaseUrl = "http://fallback.invalid:8080",
                Username = "sms",
                Password = "unit-test-password",
                TimeoutSeconds = 5
            }),
            new FakeHostEnvironment(Environments.Development),
            NullLogger<CompositeOtpDeliverySender>.Instance);

        var result = await sender.SendAsync(
            new OtpDeliveryMessage(
                "+967",
                "770123456",
                "482910",
                300,
                "ar",
                OtpDeliveryProviderNames.AndroidSmsGateway,
                true,
                "حمولة",
                "كود {brand}: {code} ينتهي خلال {minutes} د",
                "http://192.168.8.2:8080",
                12),
            TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.Null(result.Value.DevPreviewCode);
        Assert.Equal("http://192.168.8.2:8080/message", handler.LastUri);
        Assert.StartsWith("Basic ", handler.LastAuthorizationHeader);
        Assert.Contains("كود حمولة: 482910 ينتهي خلال 5 د", handler.LastBody);
        Assert.Contains("+967770123456", handler.LastBody);
    }

    [Theory]
    [InlineData("Development", true, true)]
    [InlineData("Development", false, false)]
    [InlineData("Production", true, false)]
    public async Task CompositeOtpDeliverySender_DevPreviewMode_RespectsEnvironmentAndToggle(
        string envName,
        bool devPreviewEnabled,
        bool expectCodeExposed)
    {
        var sender = new CompositeOtpDeliverySender(
            new SimpleHttpClientFactory(new RecordingHttpHandler()),
            Options.Create(new SmsGatewayOptions()),
            new FakeHostEnvironment(envName),
            NullLogger<CompositeOtpDeliverySender>.Instance);

        var result = await sender.SendAsync(
            new OtpDeliveryMessage(
                "+967",
                "770123456",
                "123456",
                300,
                "en",
                OtpDeliveryProviderNames.DevPreview,
                devPreviewEnabled,
                "Hamoola",
                "{brand}: {code}",
                null,
                10),
            TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.Equal(expectCodeExposed ? "123456" : null, result.Value.DevPreviewCode);
    }

    [Fact]
    public async Task GetActiveTermsHandler_InvalidRole_ReturnsValidationError()
    {
        var handler = new GetActiveTermsHandler(new FakeIdentityQueries(null));
        var result = await handler.HandleAsync("ADMIN", TestContext.Current.CancellationToken);
        Assert.True(result.IsFailure);
        Assert.Equal(IdentityErrors.TermsGetActiveInvalidRole, result.Error.Code);
    }

    [Fact]
    public async Task GetActiveTermsHandler_MissingTerms_ReturnsNotFoundError()
    {
        var handler = new GetActiveTermsHandler(new FakeIdentityQueries(null));
        var result = await handler.HandleAsync("DRIVER", TestContext.Current.CancellationToken);
        Assert.True(result.IsFailure);
        Assert.Equal(IdentityErrors.TermsGetActiveNotFound, result.Error.Code);
    }

    [Fact]
    public async Task GetActiveTermsHandler_ValidRole_ReturnsActiveTerms()
    {
        var expected = new ActiveTermsDto(
            Guid.NewGuid(),
            "SHIPPER",
            "v1.0",
            "الشروط والأحكام",
            "Terms",
            "محتوى عربي",
            "English content",
            DateTimeOffset.UtcNow);

        var handler = new GetActiveTermsHandler(new FakeIdentityQueries(expected));
        var result = await handler.HandleAsync("shipper", TestContext.Current.CancellationToken);
        Assert.True(result.IsSuccess);
        Assert.Equal(expected.Id, result.Value.Id);
    }

    private sealed class FakeIdentityQueries(ActiveTermsDto? terms) : IIdentityQueries
    {
        public Task<IReadOnlyList<PortalDto>> GetPortalsAsync(bool includeInactive, CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyList<PortalDto>>([]);

        public Task<ActiveTermsDto?> GetActiveTermsByRoleAsync(UserRole targetRole, CancellationToken cancellationToken)
            => Task.FromResult(terms);
    }

    private sealed class RecordingHttpHandler : HttpMessageHandler
    {
        public string? LastUri { get; private set; }
        public string? LastAuthorizationHeader { get; private set; }
        public string LastBody { get; private set; } = string.Empty;

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            LastUri = request.RequestUri?.ToString();
            LastAuthorizationHeader = request.Headers.Authorization?.ToString();
            LastBody = request.Content is not null ? await request.Content.ReadAsStringAsync(cancellationToken) : string.Empty;

            return new HttpResponseMessage(HttpStatusCode.Created)
            {
                Content = new StringContent("{\"state\":\"Pending\"}", Encoding.UTF8, "application/json")
            };
        }
    }

    private sealed class SimpleHttpClientFactory(HttpMessageHandler handler) : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new(handler, disposeHandler: false);
    }

    private sealed class FakeHostEnvironment(string envName) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = envName;
        public string ApplicationName { get; set; } = "Hamoola.UnitTests";
        public string ContentRootPath { get; set; } = AppContext.BaseDirectory;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }
}
