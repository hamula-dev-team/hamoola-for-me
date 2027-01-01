using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Reflection;
using System.Text;
using Hamoola.BuildingBlocks.Contracts;
using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.APIs;
using Hamoola.Modules.Identity.Application.Abstractions;
using Hamoola.Modules.Identity.Application.Features.Admin;
using Hamoola.Modules.Identity.Application.Features.Auth;
using Hamoola.Modules.Identity.Application.Features.Nationalities;
using Hamoola.Modules.Identity.Application.Features.Portals;
using Hamoola.Modules.Identity.Application.Features.Terms;
using Hamoola.Modules.Identity.Domain;
using Hamoola.Modules.Identity.Domain.Entities;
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
        var opts = Options.Create(new JwtOptions
        {
            Issuer = "hamoola-api",
            Audience = "hamoola-clients",
            SigningKey = "unit-test-jwt-signing-key-at-least-32-bytes!"
        });
        var jwtIssuer = new Hamoola.BuildingBlocks.Security.HamoolaJwtIssuer(opts, TimeProvider.System);
        var issuer = new JwtSetupTokenIssuer(opts, jwtIssuer);

        var userId = Guid.CreateVersion7();
        var accountId = Guid.CreateVersion7();
        var otpId = Guid.CreateVersion7();
        var result = issuer.IssuePasswordSetupToken(
            userId,
            accountId,
            otpId,
            UserRole.Partner,
            "PARTNER_WEB",
            OtpPurpose.Registration,
            15);

        var jwt = new JwtSecurityTokenHandler().ReadJwtToken(result.Token);
        Assert.Equal(userId.ToString("D"), jwt.Subject);
        Assert.Equal(accountId.ToString("D"), jwt.Claims.First(c => c.Type == "account_id").Value);
        Assert.Equal(otpId.ToString("D"), jwt.Claims.First(c => c.Type == "otp_id").Value);
        Assert.Equal("PARTNER", jwt.Claims.First(c => c.Type == "role").Value);
        Assert.Equal("PARTNER_WEB", jwt.Claims.First(c => c.Type == "portal").Value);
        Assert.Equal("setup_password", jwt.Claims.First(c => c.Type == "token_purpose").Value);
        Assert.True(issuer.TryValidate(result.Token, out var parsed));
        Assert.Equal(otpId, parsed!.OtpId);
    }

    [Fact]
    public void JwtAccessTokenIssuer_IssuedToken_ContainsAccessClaimsAndIsRejectedBySetupValidator()
    {
        var opts = Options.Create(new JwtOptions
        {
            Issuer = "hamoola-api",
            Audience = "hamoola-clients",
            SigningKey = "unit-test-jwt-signing-key-at-least-32-bytes!"
        });
        var now = DateTimeOffset.UtcNow;
        var user = User.CreateUnverified("+967", "770123456", UserRole.Shipper, "أحمد", "محمد", "علي", "الحمادي", "ar", now);
        var account = UserPortalAccount.CreateInitial(user.Id, "SHIPPER_APP", PortalAccountType.ShipperIndividual, now);

        var jwtIssuer = new Hamoola.BuildingBlocks.Security.HamoolaJwtIssuer(opts, TimeProvider.System);
        var accessIssuer = new JwtAccessTokenIssuer(jwtIssuer);
        var setupValidator = new JwtSetupTokenIssuer(opts, jwtIssuer);

        var token = accessIssuer.IssueAccessToken(user, account, 60);
        var jwt = new JwtSecurityTokenHandler().ReadJwtToken(token.Token);

        Assert.Equal(user.Id.ToString("D"), jwt.Subject);
        Assert.Equal(account.Id.ToString("D"), jwt.Claims.First(c => c.Type == "account_id").Value);
        Assert.Equal("ShipperOwner", jwt.Claims.First(c => c.Type == "role").Value);
        Assert.Equal("SHIPPER_INDIVIDUAL", jwt.Claims.First(c => c.Type == "account_type").Value);
        Assert.Equal("UNVERIFIED", jwt.Claims.First(c => c.Type == "verification_status").Value);
        Assert.Equal("access", jwt.Claims.First(c => c.Type == "token_purpose").Value);
        Assert.False(setupValidator.TryValidate(token.Token, out _));
    }

    [Theory]
    [InlineData(UserRole.Shipper, "SHIPPER_APP", true)]
    [InlineData(UserRole.Shipper, "SHIPPER_WEB", true)]
    [InlineData(UserRole.Shipper, "PARTNER_WEB", false)]
    [InlineData(UserRole.Partner, "PARTNER_WEB", true)]
    [InlineData(UserRole.Partner, "SHIPPER_WEB", false)]
    [InlineData(UserRole.Driver, "DRIVER_APP", true)]
    [InlineData(UserRole.Driver, "PARTNER_WEB", false)]
    public void User_CanAccessPortal_EnforcesCrossChannelShipperAndStrictRoleIsolation(
        UserRole role,
        string portalCode,
        bool expected)
    {
        var user = User.CreateUnverified("+967", "770123456", role, "أحمد", "محمد", "علي", "الحمادي", "ar", DateTimeOffset.UtcNow);
        Assert.Equal(expected, user.CanAccessPortal(portalCode));
    }

    [Theory]
    [InlineData("Abc12345", 8, true)]
    [InlineData("abc12345", 8, true)]
    [InlineData("ABC12345", 8, true)]
    [InlineData("Abcdefgh", 8, true)]
    [InlineData("12345678", 8, true)]
    [InlineData("أبجد1234", 8, false)]
    [InlineData("Abc1234", 8, false)]
    [InlineData(" Abc12345", 8, false)]
    public void User_IsStrongPassword_EnforcesPolicyRules(string password, int minLength, bool expected)
    {
        Assert.Equal(expected, User.IsStrongPassword(password, minLength));
    }

    [Fact]
    public void User_RecordFailedLogin_LocksAtThresholdAndResetsOnSuccess()
    {
        var now = DateTimeOffset.UtcNow;
        var user = User.CreateUnverified("+967", "770123456", UserRole.Shipper, "أحمد", "محمد", "علي", "الحمادي", "ar", now);

        Assert.False(user.RecordFailedLogin(3, TimeSpan.FromMinutes(15), now));
        Assert.False(user.RecordFailedLogin(3, TimeSpan.FromMinutes(15), now.AddSeconds(5)));
        Assert.True(user.RecordFailedLogin(3, TimeSpan.FromMinutes(15), now.AddSeconds(10)));
        Assert.True(user.IsTemporarilyLocked(now.AddMinutes(5)));

        user.RecordSuccessfulLogin(now.AddMinutes(16));
        Assert.Equal((short)0, user.FailedLoginAttempts);
        Assert.False(user.IsTemporarilyLocked(now.AddMinutes(16)));
        Assert.NotNull(user.LastLoginAt);
    }

    [Fact]
    public async Task SetPasswordHandler_PasswordResetSetupToken_IsRejected()
    {
        var opts = Options.Create(new JwtOptions
        {
            Issuer = "hamoola-api",
            Audience = "hamoola-clients",
            SigningKey = "unit-test-jwt-signing-key-at-least-32-bytes!"
        });
        var jwtIssuer = new Hamoola.BuildingBlocks.Security.HamoolaJwtIssuer(opts, TimeProvider.System);
        var setupService = new JwtSetupTokenIssuer(opts, jwtIssuer);
        var resetToken = setupService.IssuePasswordSetupToken(
            Guid.NewGuid(),
            Guid.NewGuid(),
            Guid.NewGuid(),
            UserRole.Shipper,
            "SHIPPER_WEB",
            OtpPurpose.PasswordReset,
            15);

        var handler = new SetPasswordHandler(
            new FakeAuthRepository(),
            new FakeTrustedDeviceRepository(),
            new FakeIdentityRefreshTokenRepository(),
            new FakeAuthPolicyProvider(),
            setupService,
            new AspNetPasswordHashingService(),
            new JwtAccessTokenIssuer(jwtIssuer),
            new DeviceMetadataResolver(),
            TimeProvider.System);

        var result = await handler.HandleAsync(
            new SetPasswordCommand(resetToken.Token, "StrongPass1", "StrongPass1"),
            TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(IdentityErrors.AuthSetPasswordInvalidToken, result.Error.Code);
    }

    [Fact]
    public async Task ForgotPasswordResetHandler_RegistrationPurposeToken_IsRejected()
    {
        var opts = Options.Create(new JwtOptions
        {
            Issuer = "hamoola-api",
            Audience = "hamoola-clients",
            SigningKey = "unit-test-jwt-signing-key-at-least-32-bytes!"
        });
        var regJwtIssuer = new Hamoola.BuildingBlocks.Security.HamoolaJwtIssuer(opts, TimeProvider.System);
        var setupService = new JwtSetupTokenIssuer(opts, regJwtIssuer);
        var regToken = setupService.IssuePasswordSetupToken(
            Guid.NewGuid(),
            Guid.NewGuid(),
            Guid.NewGuid(),
            UserRole.Shipper,
            "SHIPPER_APP",
            OtpPurpose.Registration,
            15);

        var handler = new ForgotPasswordResetHandler(
            new FakeAuthRepository(),
            new FakeTrustedDeviceRepository(),
            new FakeIdentityRefreshTokenRepository(),
            new FakeAuthPolicyProvider(),
            setupService,
            new AspNetPasswordHashingService(),
            TimeProvider.System);

        var result = await handler.HandleAsync(
            new ForgotPasswordResetCommand(regToken.Token, "StrongPass1", "StrongPass1"),
            TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(IdentityErrors.PasswordResetResetInvalidToken, result.Error.Code);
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
        Assert.DoesNotContain("deviceId", handler.LastBody);
    }

    [Fact]
    public async Task CompositeOtpDeliverySender_CloudGatewayMode_UsesMessagesEndpointIncludesDeviceIdAndOverridesCredentials()
    {
        var handler = new RecordingHttpHandler();
        var clientFactory = new SimpleHttpClientFactory(handler);

        var sender = new CompositeOtpDeliverySender(
            clientFactory,
            Options.Create(new SmsGatewayOptions
            {
                BaseUrl = "http://fallback.invalid:8080",
                Username = "fallback-user",
                Password = "fallback-password",
                DeviceId = "fallback-device",
                TimeoutSeconds = 5
            }),
            new FakeHostEnvironment(Environments.Production),
            NullLogger<CompositeOtpDeliverySender>.Instance);

        var result = await sender.SendAsync(
            new OtpDeliveryMessage(
                "+967",
                "770123456",
                "991122",
                300,
                "en",
                OtpDeliveryProviderNames.AndroidSmsGateway,
                false,
                "Hamoola",
                "{brand} code: {code}",
                "https://api.sms-gate.app/3rdparty/v1",
                15,
                "cloud-user",
                "cloud-secret",
                "device-abc-123"),
            TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.Equal("https://api.sms-gate.app/3rdparty/v1/messages", handler.LastUri);
        var expectedAuth = "Basic " + Convert.ToBase64String(System.Text.Encoding.ASCII.GetBytes("cloud-user:cloud-secret"));
        Assert.Equal(expectedAuth, handler.LastAuthorizationHeader);
        Assert.Contains("\"deviceId\":\"device-abc-123\"", handler.LastBody);
        Assert.Contains("+967770123456", handler.LastBody);
    }

    [Fact]
    public async Task SystemSettingsOtpPolicyProvider_ReadsCloudGatewayFieldsAndFallsBackToOptions()
    {
        var reader = new StubGatewaySettingsReader(new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["identity.sms_gateway.base_url"] = "https://api.sms-gate.app/3rdparty/v1",
            ["identity.sms_gateway.username"] = "db-user",
            ["identity.sms_gateway.password"] = "db-pass",
            ["identity.sms_gateway.device_id"] = "   "
        });

        var provider = new SystemSettingsOtpPolicyProvider(
            reader,
            Options.Create(new SmsGatewayOptions
            {
                BaseUrl = "http://fallback.local:8080",
                Username = "opt-user",
                Password = "opt-pass",
                DeviceId = "opt-device"
            }));

        var policy = await provider.GetPolicyAsync(TestContext.Current.CancellationToken);

        Assert.Equal("https://api.sms-gate.app/3rdparty/v1", policy.GatewayBaseUrl);
        Assert.Equal("db-user", policy.GatewayUsername);
        Assert.Equal("db-pass", policy.GatewayPassword);
        Assert.Equal("opt-device", policy.GatewayDeviceId);
    }

    [Fact]
    public async Task SmsGatewayTestService_TestsCloudGatewayEvenWhenDeliveryProviderIsDevPreview()
    {
        var handler = new RecordingHttpHandler();
        var clientFactory = new SimpleHttpClientFactory(handler);
        var sender = new CompositeOtpDeliverySender(
            clientFactory,
            Options.Create(new SmsGatewayOptions()),
            new FakeHostEnvironment(Environments.Development),
            NullLogger<CompositeOtpDeliverySender>.Instance);

        var policy = new OtpPolicy(
            CodeLength: 6,
            ExpirySeconds: 300,
            MaxAttempts: 5,
            ResendCooldownSeconds: 60,
            MaxRequestsPerHour: 5,
            SetupTokenMinutes: 15,
            DeliveryProvider: OtpDeliveryProviderNames.DevPreview,
            DevPreviewEnabled: true,
            SmsBrandAr: "حمولة",
            SmsBrandEn: "Hamoola",
            SmsTemplateAr: "{code}",
            SmsTemplateEn: "{code}",
            GatewayBaseUrl: "https://api.sms-gate.app/3rdparty/v1",
            GatewayTimeoutSeconds: 10,
            GatewayUsername: "cloud-user",
            GatewayPassword: "cloud-password",
            GatewayDeviceId: "dev-01");

        var testService = new SmsGatewayTestService(new StubOtpPolicyProvider(policy), sender);
        var result = await testService.SendTestSmsAsync("+967770123456", "Ping!", TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.True(result.Value.Delivered);
        Assert.Equal(OtpDeliveryProviderNames.AndroidSmsGateway, result.Value.Provider);
        Assert.Equal("https://api.sms-gate.app/3rdparty/v1/messages", result.Value.Endpoint);
        Assert.Contains("Ping!", handler.LastBody);
        Assert.Contains("\"deviceId\":\"dev-01\"", handler.LastBody);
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

    [Fact]
    public async Task GetNationalitiesHandler_EmptyCode_ReturnsNotFoundError()
    {
        var handler = new GetNationalitiesHandler(new FakeIdentityQueries(null));

        var result = await handler.GetByCodeAsync("   ", TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(IdentityErrors.NationalityGetByCodeNotFound, result.Error.Code);
    }

    private sealed class FakeIdentityQueries(ActiveTermsDto? terms) : IIdentityQueries
    {
        public Task<IReadOnlyList<PortalDto>> GetPortalsAsync(bool includeInactive, CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyList<PortalDto>>([]);

        public Task<ActiveTermsDto?> GetActiveTermsByRoleAsync(UserRole targetRole, CancellationToken cancellationToken)
            => Task.FromResult(terms);

        public Task<IReadOnlyList<NationalityDto>> GetNationalitiesAsync(bool includeInactive, CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyList<NationalityDto>>([]);

        public Task<IReadOnlyList<CountryCatalogDto>> GetCountriesAsync(CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyList<CountryCatalogDto>>([]);

        public Task<NationalityDto?> GetNationalityByCodeAsync(string code, CancellationToken cancellationToken)
            => Task.FromResult<NationalityDto?>(null);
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

    private sealed class FakeAuthPolicyProvider : IAuthPolicyProvider
    {
        public Task<AuthPolicy> GetPolicyAsync(CancellationToken cancellationToken)
            => Task.FromResult(new AuthPolicy(60, 5, 15, 8));
    }

    private sealed class FakeAuthRepository : IAuthRepository
    {
        public Task<SetPasswordPersistenceResult> CompleteRegistrationPasswordAsync(
            Guid userId,
            Guid portalAccountId,
            Guid otpId,
            Func<User, string> hashPassword,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.FromResult(new SetPasswordPersistenceResult(SetPasswordPersistenceStatus.InvalidChallenge));

        public Task<SetPasswordPersistenceResult> CompletePasswordResetAsync(
            Guid userId,
            Guid portalAccountId,
            Guid otpId,
            Func<User, string> hashPassword,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.FromResult(new SetPasswordPersistenceResult(SetPasswordPersistenceStatus.InvalidChallenge));

        public Task<Result<T>> ExecuteLoginTransactionAsync<T>(
            string countryCode,
            string phoneNumber,
            Func<User?, UserPortalAccount?, LoginEvaluationOutcome<T>> evaluate,
            CancellationToken cancellationToken)
            => Task.FromResult(evaluate(null, null).Result);

        public Task<(User? User, UserPortalAccount? Account)> FindUserAndAccountReadOnlyAsync(
            Guid userId,
            CancellationToken cancellationToken)
            => Task.FromResult<(User?, UserPortalAccount?)>((null, null));

        public Task<Result> VerifyCurrentPasswordAsync(
            Guid userId,
            Func<User, bool> verifyCurrentPassword,
            string invalidPasswordErrorCode,
            CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());

        public Task<Result> ChangePasswordAsync(
            Guid userId,
            Func<User, bool> verifyCurrentPassword,
            Func<User, string> hashNewPassword,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());
    }

    private sealed class FakeTrustedDeviceRepository : ITrustedDeviceRepository
    {
        public TrustedDevice? ActivePrimary { get; init; }
        public Guid? LastRevokedDeviceId { get; private set; }
        public bool LastAllowRevokePrimary { get; private set; }
        public string? LastRevokeReason { get; private set; }

        public Task<TrustedDevice?> GetActiveByUserAndDeviceIdAsync(Guid userId, string deviceId, CancellationToken cancellationToken)
            => Task.FromResult<TrustedDevice?>(null);

        public Task<TrustedDevice?> GetActiveByIdAsync(Guid userId, Guid deviceRecordId, CancellationToken cancellationToken)
            => Task.FromResult<TrustedDevice?>(null);

        public Task<IReadOnlyList<TrustedDevice>> ListActiveByUserAsync(Guid userId, DateTimeOffset nowUtc, CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyList<TrustedDevice>>(Array.Empty<TrustedDevice>());

        public Task<int> CountActiveByUserAsync(Guid userId, DateTimeOffset nowUtc, CancellationToken cancellationToken)
            => Task.FromResult(0);

        public Task<TrustedDevice?> GetActivePrimaryByUserAsync(Guid userId, CancellationToken cancellationToken)
            => Task.FromResult(ActivePrimary);

        public Task<TrustedDevice> AddAsync(TrustedDevice device, CancellationToken cancellationToken)
            => Task.FromResult(device);

        public Task UpdateAsync(TrustedDevice device, CancellationToken cancellationToken)
            => Task.CompletedTask;

        public Task<Result> PromoteToPrimaryAsync(Guid userId, Guid deviceRecordId, DateTimeOffset? demotedSecondaryTrustExpiresAt, DateTimeOffset nowUtc, CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());

        public Task<Result> RevokeDeviceAsync(Guid userId, Guid deviceRecordId, bool allowRevokePrimary, string reason, DateTimeOffset nowUtc, CancellationToken cancellationToken)
        {
            LastRevokedDeviceId = deviceRecordId;
            LastAllowRevokePrimary = allowRevokePrimary;
            LastRevokeReason = reason;
            return Task.FromResult(Result.Success());
        }

        public Task RevokeSecondaryDevicesAsync(Guid userId, string reason, DateTimeOffset nowUtc, CancellationToken cancellationToken)
            => Task.CompletedTask;

        public Task<Result<int>> RevokeAllDevicesAsync(Guid userId, string reason, DateTimeOffset nowUtc, CancellationToken cancellationToken)
            => Task.FromResult(Result.Success(0));
    }

    private sealed class FakeIdentityRefreshTokenRepository : IIdentityRefreshTokenRepository
    {
        public Task<IssuedIdentityRefreshToken> CreateAsync(
            Guid userId,
            Guid portalAccountId,
            IdentityRefreshMetadata metadata,
            DateTimeOffset expiresAt,
            DateTimeOffset absoluteExpiresAt,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken,
            Guid? trustedDeviceId = null,
            string? deviceName = null)
            => Task.FromResult(new IssuedIdentityRefreshToken("unused", expiresAt));

        public Task<IdentityRefreshRotationResult> RotateAsync(
            string tokenHash,
            IdentityRefreshMetadata metadata,
            DateTimeOffset newExpiresAt,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.FromResult(new IdentityRefreshRotationResult(IdentityRefreshRotationStatus.InvalidOrExpired));

        public Task<Guid?> RevokeByTokenHashAsync(
            string tokenHash,
            string reason,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.FromResult<Guid?>(null);

        public Task<IReadOnlyList<Guid>> RevokeAllForUserAsync(
            Guid userId,
            string reason,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyList<Guid>>(Array.Empty<Guid>());

        public Task<IssuedIdentityRefreshToken> CreateWithCapAsync(
            Guid userId,
            Guid portalAccountId,
            IdentityRefreshMetadata metadata,
            DateTimeOffset expiresAt,
            DateTimeOffset absoluteExpiresAt,
            DateTimeOffset nowUtc,
            int maxActiveSessions,
            CancellationToken cancellationToken,
            Guid? trustedDeviceId = null,
            string? deviceName = null)
            => Task.FromResult(new IssuedIdentityRefreshToken("unused", expiresAt));

        public Task<IReadOnlyList<ActiveUserSessionSnapshot>> ListActiveSessionsAsync(
            Guid userId,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyList<ActiveUserSessionSnapshot>>(Array.Empty<ActiveUserSessionSnapshot>());

        public Task<Guid?> ResolveFamilyIdByTokenHashAsync(
            string tokenHash,
            CancellationToken cancellationToken)
            => Task.FromResult<Guid?>(null);

        public Task<RevokeSecondarySessionStatus> RevokeSecondarySessionByFamilyAsync(
            Guid userId,
            Guid tokenFamilyId,
            string reason,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.FromResult(RevokeSecondarySessionStatus.Succeeded);

        public Task<IReadOnlyList<Guid>> RevokeAllSecondarySessionsAsync(
            Guid userId,
            Guid? exceptFamilyId,
            string reason,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyList<Guid>>(Array.Empty<Guid>());

        public Task<IReadOnlyList<Guid>> RevokeByTrustedDeviceAsync(
            Guid trustedDeviceId,
            string reason,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyList<Guid>>(Array.Empty<Guid>());

        public Task<IReadOnlyList<Guid>> RevokeOtherDevicesSessionsAsync(
            Guid userId,
            Guid? currentTokenFamilyId,
            Guid? currentTrustedDeviceId,
            string? currentDeviceId,
            string reason,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyList<Guid>>(Array.Empty<Guid>());

        public Task<HashSet<Guid>> GetActiveTrustedDeviceIdsAsync(
            Guid userId,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.FromResult(new HashSet<Guid>());
    }

    [Fact]
    public async Task AdminUserManagementHandler_ListUsersAsync_ForwardsVerificationStatusAndReturnsSegmentCounts()
    {
        var repo = new FakeIdentityUserAdminRepository();
        var handler = new AdminUserManagementHandler(
            repo,
            new FakeIdentityRefreshTokenRepository(),
            new PhoneNumberValidator(),
            new FakeStaffAuditWriter(),
            TimeProvider.System);

        var result = await handler.ListUsersAsync(
            search: "خالد",
            role: "SHIPPER",
            globalStatus: null,
            page: 0,
            pageSize: 500,
            ct: TestContext.Current.CancellationToken,
            segment: "new",
            verificationStatus: "REJECTED");

        Assert.True(result.IsSuccess);
        Assert.Equal("خالد", repo.LastSearch);
        Assert.Equal("SHIPPER", repo.LastRole);
        Assert.Equal("new", repo.LastSegment);
        Assert.Equal("REJECTED", repo.LastVerificationStatus);
        Assert.Equal(1, repo.LastPage);
        Assert.Equal(100, repo.LastPageSize);
        Assert.Equal(new AdminIdentitySegmentCountsDto(2, 3, 1, 1, 4), result.Value.SegmentCounts);
    }

    [Fact]
    public async Task AdminUserManagementHandler_LockUserAsync_RejectsPastOrCurrentLockedUntil()
    {
        var repo = new FakeIdentityUserAdminRepository();
        var handler = new AdminUserManagementHandler(
            repo,
            new FakeIdentityRefreshTokenRepository(),
            new PhoneNumberValidator(),
            new FakeStaffAuditWriter(),
            TimeProvider.System);

        var pastUntil = DateTimeOffset.UtcNow.AddMinutes(-5);
        var result = await handler.LockUserAsync(
            Guid.NewGuid(),
            Guid.NewGuid(),
            "1",
            pastUntil,
            "Locking for policy violation",
            TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(ErrorKind.Validation, result.Error.Kind);
        Assert.Equal(IdentityErrors.AdminUsersLockInvalidUntil, result.Error.Code);
    }

    [Fact]
    public async Task AdminUserManagementHandler_ChangePhoneAsync_IncludesOldAndNewPhoneInAuditReason()
    {
        var repo = new FakeIdentityUserAdminRepository { OldPhoneToReturn = "+967770000001" };
        var auditWriter = new FakeStaffAuditWriter();
        var handler = new AdminUserManagementHandler(
            repo,
            new FakeIdentityRefreshTokenRepository(),
            new PhoneNumberValidator(),
            auditWriter,
            TimeProvider.System);

        var result = await handler.ChangePhoneAsync(
            Guid.NewGuid(),
            Guid.NewGuid(),
            "1",
            "+967",
            "770000002",
            "Verified user request",
            TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.NotNull(auditWriter.LastEntry);
        Assert.Contains("Verified user request", auditWriter.LastEntry!.Reason);
        Assert.Contains("+967770000001", auditWriter.LastEntry.Reason);
        Assert.Contains("+967770000002", auditWriter.LastEntry.Reason);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("abcd")]
    public async Task AdminSessionAndSupportHandler_RequiresMinLengthReason(string? reason)
    {
        var handler = new AdminSessionAndSupportHandler(
            new FakeIdentitySessionAdminRepository(),
            new FakeStaffAuditWriter(),
            TimeProvider.System);
        var ct = TestContext.Current.CancellationToken;
        var staffId = Guid.NewGuid();
        var userId = Guid.NewGuid();
        var familyId = Guid.NewGuid();

        var r1 = await handler.RevokeSessionAsync(staffId, userId, familyId, reason, ct);
        var r2 = await handler.RevokeAllSessionsAsync(staffId, userId, reason, ct);
        var r3 = await handler.ResetOtpRateLimitAsync(staffId, userId, reason, ct);

        Assert.All(new[] { r1, r2, r3 }, r =>
        {
            Assert.True(r.IsFailure);
            Assert.Equal(ErrorKind.Validation, r.Error.Kind);
            Assert.Equal(IdentityErrors.AdminUsersReasonRequired, r.Error.Code);
        });
    }

    [Fact]
    public async Task AdminSessionAndSupportHandler_ResetPrimaryDevice_RevokesPrimaryAndWritesAudit()
    {
        var now = DateTimeOffset.UtcNow;
        var userId = Guid.NewGuid();
        var primary = TrustedDevice.Create(
            userId,
            "device-primary",
            "Primary device",
            null,
            null,
            "WEB",
            true,
            "DEVICE_OTP",
            null,
            null,
            now);
        var devices = new FakeTrustedDeviceRepository { ActivePrimary = primary };
        var audit = new FakeStaffAuditWriter();
        var handler = new AdminSessionAndSupportHandler(
            new FakeIdentitySessionAdminRepository(),
            audit,
            TimeProvider.System,
            devices);

        var result = await handler.ResetPrimaryDeviceAsync(
            Guid.NewGuid(),
            userId,
            "Support reset requested",
            TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.Equal(primary.Id, devices.LastRevokedDeviceId);
        Assert.True(devices.LastAllowRevokePrimary);
        Assert.Equal("ADMIN_RESET", devices.LastRevokeReason);
        Assert.NotNull(audit.LastEntry);
        Assert.Contains("Support reset requested", audit.LastEntry!.Reason);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("abcd")]
    public async Task AdminDeletionAndCatalogHandler_RejectDeletionRequestAsync_RequiresMinLengthReason(string? reason)
    {
        var handler = new AdminDeletionAndCatalogHandler(
            new FakeAccountDeletionAdminRepository(),
            new FakeIdentityCatalogAdminRepository(),
            new FakeStaffAuditWriter(),
            TimeProvider.System);

        var result = await handler.RejectDeletionRequestAsync(
            Guid.NewGuid(),
            Guid.NewGuid(),
            "1",
            reason,
            TestContext.Current.CancellationToken);

        Assert.True(result.IsFailure);
        Assert.Equal(ErrorKind.Validation, result.Error.Kind);
        Assert.Equal(IdentityErrors.AdminUsersReasonRequired, result.Error.Code);
    }

    [Fact]
    public async Task AdminDeletionAndCatalogHandler_ListDeletionRequestsAsync_ForwardsSearchAndReturnsTabCounts()
    {
        var repo = new FakeAccountDeletionAdminRepository();
        var handler = new AdminDeletionAndCatalogHandler(
            repo,
            new FakeIdentityCatalogAdminRepository(),
            new FakeStaffAuditWriter(),
            TimeProvider.System);

        var result = await handler.ListDeletionRequestsAsync(
            "770123",
            "PENDING",
            2,
            15,
            TestContext.Current.CancellationToken);

        Assert.True(result.IsSuccess);
        Assert.Equal("770123", repo.LastSearch);
        Assert.Equal("PENDING", repo.LastStatus);
        Assert.Equal(2, result.Value.Page);
        Assert.Equal(15, result.Value.PageSize);
        Assert.Equal(3, result.Value.PendingCount);
        Assert.Equal(7, result.Value.HistoryCount);
    }

    [Fact]
    public void AdminUserSessionItemDto_SupportsOptionalUserAgentWithNullDefault()
    {
        var now = DateTimeOffset.UtcNow;
        var familyId = Guid.NewGuid();

        var withoutUserAgent = new AdminUserSessionItemDto(
            familyId,
            "WEB",
            "dev-1",
            "SHIPPER_WEB",
            "127.0.0.1",
            now,
            now.AddDays(7),
            null,
            null,
            true);

        var withUserAgent = new AdminUserSessionItemDto(
            familyId,
            "WEB",
            "dev-1",
            "SHIPPER_WEB",
            "127.0.0.1",
            now,
            now.AddDays(7),
            null,
            null,
            true,
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64)");

        Assert.Null(withoutUserAgent.UserAgent);
        Assert.Equal("Mozilla/5.0 (Windows NT 10.0; Win64; x64)", withUserAgent.UserAgent);
    }

    private sealed class FakeStaffAuditWriter : IStaffAuditWriter
    {
        public StaffAuditEntry? LastEntry { get; private set; }

        public Task WriteAsync(StaffAuditEntry entry, CancellationToken cancellationToken)
        {
            LastEntry = entry;
            return Task.CompletedTask;
        }
    }

    private sealed class FakeAccountDeletionAdminRepository : IAccountDeletionAdminRepository
    {
        public string? LastSearch { get; private set; }
        public string? LastStatus { get; private set; }

        public Task<AdminDeletionRequestsPageDto> ListDeletionRequestsAsync(
            string? search,
            string? status,
            int page,
            int pageSize,
            CancellationToken cancellationToken)
        {
            LastSearch = search;
            LastStatus = status;
            return Task.FromResult(new AdminDeletionRequestsPageDto(
                Array.Empty<AdminDeletionRequestItemDto>(),
                page,
                pageSize,
                0,
                3,
                7));
        }

        public Task<Result> RejectDeletionRequestAsync(
            Guid requestId,
            Guid staffId,
            uint expectedRowVersion,
            string reason,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());

        public Task<Result> ApproveDeletionRequestAsync(
            Guid requestId,
            Guid staffId,
            uint expectedRowVersion,
            string? note,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());
    }

    private sealed class FakeIdentityCatalogAdminRepository : IIdentityCatalogAdminRepository
    {
        public Task<IReadOnlyList<AdminPortalCatalogItemDto>> ListPortalsAsync(CancellationToken cancellationToken)
            => Task.FromResult<IReadOnlyList<AdminPortalCatalogItemDto>>(Array.Empty<AdminPortalCatalogItemDto>());

        public Task<Result> TogglePortalAsync(string portalCode, uint expectedRowVersion, CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());

        public Task<AdminPagedResult<AdminNationalityCatalogItemDto>> ListNationalitiesAsync(int page, int pageSize, CancellationToken cancellationToken)
            => Task.FromResult(new AdminPagedResult<AdminNationalityCatalogItemDto>(Array.Empty<AdminNationalityCatalogItemDto>(), page, pageSize, 0));

        public Task<Result<string>> CreateNationalityAsync(string code, string nameAr, string nameEn, CancellationToken cancellationToken)
            => Task.FromResult(Result<string>.Success(code));

        public Task<Result> UpdateNationalityAsync(string code, uint expectedRowVersion, string nameAr, string nameEn, CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());

        public Task<Result> ToggleNationalityAsync(string code, uint expectedRowVersion, CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());

        public Task<AdminPagedResult<AdminTermsVersionItemDto>> ListTermsAsync(string? targetRole, int page, int pageSize, CancellationToken cancellationToken)
            => Task.FromResult(new AdminPagedResult<AdminTermsVersionItemDto>(Array.Empty<AdminTermsVersionItemDto>(), page, pageSize, 0));

        public Task<Result<Guid>> PublishTermsAsync(string targetRole, string versionCode, string titleAr, string titleEn, string contentAr, string contentEn, Guid staffId, DateTimeOffset nowUtc, CancellationToken cancellationToken)
            => Task.FromResult(Result<Guid>.Success(Guid.NewGuid()));
    }

    private sealed class FakeIdentitySessionAdminRepository : IIdentitySessionAdminRepository
    {
        public Task<AdminPagedResult<AdminUserSessionItemDto>> ListUserSessionsAsync(Guid userId, string? filter, int page, int pageSize, DateTimeOffset nowUtc, CancellationToken cancellationToken)
            => Task.FromResult(new AdminPagedResult<AdminUserSessionItemDto>(Array.Empty<AdminUserSessionItemDto>(), page, pageSize, 0));

        public Task<Result> RevokeSessionAsync(Guid userId, Guid tokenFamilyId, DateTimeOffset nowUtc, CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());

        public Task<Result> RevokeAllSessionsAsync(Guid userId, DateTimeOffset nowUtc, CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());

        public Task<AdminPagedResult<AdminOtpLogItemDto>> ListOtpLogsAsync(Guid userId, string? purpose, int page, int pageSize, CancellationToken cancellationToken)
            => Task.FromResult(new AdminPagedResult<AdminOtpLogItemDto>(Array.Empty<AdminOtpLogItemDto>(), page, pageSize, 0));

        public Task<Result> ResetOtpRateLimitAsync(Guid userId, DateTimeOffset nowUtc, CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());

        public Task<AdminPagedResult<AdminUserTermsAcceptanceItemDto>> ListTermsAcceptancesAsync(Guid userId, int page, int pageSize, CancellationToken cancellationToken)
            => Task.FromResult(new AdminPagedResult<AdminUserTermsAcceptanceItemDto>(Array.Empty<AdminUserTermsAcceptanceItemDto>(), page, pageSize, 0));
    }

    private sealed class FakeIdentityUserAdminRepository : IIdentityUserAdminRepository
    {
        public string OldPhoneToReturn { get; init; } = "+967770000000";
        public string? LastSearch { get; private set; }
        public string? LastRole { get; private set; }
        public string? LastSegment { get; private set; }
        public string? LastVerificationStatus { get; private set; }
        public int LastPage { get; private set; }
        public int LastPageSize { get; private set; }

        public Task<AdminIdentityUsersPageDto> ListUsersAsync(
            string? search,
            string? role,
            string? globalStatus,
            int page,
            int pageSize,
            CancellationToken cancellationToken,
            string? segment = null,
            string? verificationStatus = null)
        {
            LastSearch = search;
            LastRole = role;
            LastSegment = segment;
            LastVerificationStatus = verificationStatus;
            LastPage = page;
            LastPageSize = pageSize;
            return Task.FromResult(new AdminIdentityUsersPageDto(
                Array.Empty<AdminIdentityUserListItemDto>(),
                page,
                pageSize,
                0,
                new AdminIdentitySegmentCountsDto(2, 3, 1, 1, 4)));
        }

        public Task<AdminIdentityUserDetailDto?> GetUserDetailAsync(Guid userId, CancellationToken cancellationToken)
            => Task.FromResult<AdminIdentityUserDetailDto?>(null);

        public Task<Result> LockUserAsync(Guid userId, uint expectedRowVersion, DateTimeOffset? lockedUntil, DateTimeOffset nowUtc, CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());

        public Task<Result> UnlockUserAsync(Guid userId, uint expectedRowVersion, CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());

        public Task<Result> ResetLoginLockoutAsync(Guid userId, uint expectedRowVersion, CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());

        public Task<Result> BanUserAsync(Guid userId, uint expectedRowVersion, DateTimeOffset nowUtc, CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());

        public Task<Result> UnbanUserAsync(Guid userId, uint expectedRowVersion, CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());

        public Task<Result<string>> ChangePhoneAsync(Guid userId, uint expectedRowVersion, string countryCode, string phoneNumber, DateTimeOffset nowUtc, CancellationToken cancellationToken)
            => Task.FromResult(Result.Success(OldPhoneToReturn));

        public Task<Result> SuspendPortalAccountAsync(Guid userId, Guid accountId, uint expectedRowVersion, DateTimeOffset nowUtc, CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());

        public Task<Result> UnsuspendPortalAccountAsync(Guid userId, Guid accountId, uint expectedRowVersion, CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());

        public Task<Result> RevokePortalAccountAsync(Guid userId, Guid accountId, uint expectedRowVersion, DateTimeOffset nowUtc, CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());

        public Task<Result> RestorePortalAccountAsync(Guid userId, Guid accountId, uint expectedRowVersion, CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());
    }

    [Fact]
    public async Task OtpChallengeDispatcher_WhenRateLimitReset_UnblocksHourlyCapAndCooldown()
    {
        var ct = TestContext.Current.CancellationToken;
        var baseNow = new DateTimeOffset(2026, 12, 28, 12, 0, 0, TimeSpan.Zero);
        var timeProvider = new MutableTestTimeProvider(baseNow);
        var repo = new InMemoryOtpRegistrationRepository();
        var policy = new OtpPolicy(
            CodeLength: 6,
            ExpirySeconds: 300,
            MaxAttempts: 5,
            ResendCooldownSeconds: 60,
            MaxRequestsPerHour: 3,
            SetupTokenMinutes: 15,
            DeliveryProvider: OtpDeliveryProviderNames.DevPreview,
            DevPreviewEnabled: true,
            SmsBrandAr: "حمولة",
            SmsBrandEn: "Hamoola",
            SmsTemplateAr: "رمزك {code}",
            SmsTemplateEn: "Code {code}",
            GatewayBaseUrl: null,
            GatewayTimeoutSeconds: 10);

        var dispatcher = new OtpChallengeDispatcher(
            repo,
            new StubOtpPolicyProvider(policy),
            new StubOtpCodeGenerator(),
            new StubOtpDeliverySender(),
            timeProvider);

        var userId = Guid.NewGuid();
        for (var i = 0; i < policy.MaxRequestsPerHour; i++)
        {
            var res = await dispatcher.IssueAndSendAsync(
                userId,
                "SHIPPER_WEB",
                "+967",
                "770000123",
                OtpPurpose.Registration,
                "ar",
                (otp, token) => repo.SaveOtpChallengeAsync(otp, token),
                ct);
            Assert.True(res.IsSuccess);
            timeProvider.Advance(TimeSpan.FromSeconds(policy.ResendCooldownSeconds + 1));
        }

        // Now hourly cap is reached even after cooldown
        var blockedByHourlyCap = await dispatcher.IssueAndSendAsync(
            userId,
            "SHIPPER_WEB",
            "+967",
            "770000123",
            OtpPurpose.Registration,
            "ar",
            (otp, token) => repo.SaveOtpChallengeAsync(otp, token),
            ct);
        Assert.True(blockedByHourlyCap.IsFailure);
        Assert.Equal(ErrorKind.TooManyRequests, blockedByHourlyCap.Error.Kind);
        Assert.Equal(IdentityErrors.OtpResendRateLimitExceeded, blockedByHourlyCap.Error.Code);

        // Reset rate limit at current time -> unblocks hourly cap immediately
        repo.ResetAt = timeProvider.GetUtcNow();
        var afterReset = await dispatcher.IssueAndSendAsync(
            userId,
            "SHIPPER_WEB",
            "+967",
            "770000123",
            OtpPurpose.Registration,
            "ar",
            (otp, token) => repo.SaveOtpChallengeAsync(otp, token),
            ct);
        Assert.True(afterReset.IsSuccess);

        // Immediately issuing another OTP (within 60s) hits cooldown
        var blockedByCooldown = await dispatcher.IssueAndSendAsync(
            userId,
            "SHIPPER_WEB",
            "+967",
            "770000123",
            OtpPurpose.Registration,
            "ar",
            (otp, token) => repo.SaveOtpChallengeAsync(otp, token),
            ct);
        Assert.True(blockedByCooldown.IsFailure);
        Assert.Equal(IdentityErrors.OtpResendCooldownActive, blockedByCooldown.Error.Code);

        // Reset rate limit 1 second later -> unblocks 60s cooldown too
        timeProvider.Advance(TimeSpan.FromSeconds(1));
        repo.ResetAt = timeProvider.GetUtcNow();
        var afterCooldownReset = await dispatcher.IssueAndSendAsync(
            userId,
            "SHIPPER_WEB",
            "+967",
            "770000123",
            OtpPurpose.Registration,
            "ar",
            (otp, token) => repo.SaveOtpChallengeAsync(otp, token),
            ct);
        Assert.True(afterCooldownReset.IsSuccess);
    }

    private sealed class MutableTestTimeProvider(DateTimeOffset utcNow) : TimeProvider
    {
        private DateTimeOffset _utcNow = utcNow;
        public override DateTimeOffset GetUtcNow() => _utcNow;
        public void Advance(TimeSpan delta) => _utcNow = _utcNow.Add(delta);
    }

    private sealed class StubOtpPolicyProvider(OtpPolicy policy) : IOtpPolicyProvider
    {
        public Task<OtpPolicy> GetPolicyAsync(CancellationToken cancellationToken) => Task.FromResult(policy);
    }

    private sealed class StubGatewaySettingsReader(IReadOnlyDictionary<string, string> smsGatewayValues) : ISystemSettingsReader
    {
        public Task<string?> GetRawValueAsync(string key, CancellationToken cancellationToken) => Task.FromResult<string?>(null);
        public Task<int> GetInt32Async(string key, int fallback, CancellationToken cancellationToken) => Task.FromResult(fallback);
        public Task<IReadOnlyDictionary<string, string>> GetCategoryValuesAsync(string category, CancellationToken cancellationToken)
            => Task.FromResult(category == "SMS_GATEWAY" ? smsGatewayValues : new Dictionary<string, string>());
    }

    private sealed class StubOtpCodeGenerator : IOtpCodeGenerator
    {
        public string GenerateNumericCode(int length) => new('1', length);
        public string ComputeHash(Guid otpId, string code) => $"hash:{otpId}:{code}";
        public bool VerifyHash(Guid otpId, string providedCode, string expectedHash) => expectedHash == ComputeHash(otpId, providedCode);
    }

    private sealed class StubOtpDeliverySender : IOtpDeliverySender
    {
        public Task<Result<OtpDeliveryResult>> SendAsync(OtpDeliveryMessage message, CancellationToken cancellationToken)
            => Task.FromResult(Result.Success(new OtpDeliveryResult(message.Code)));
    }

    private sealed class InMemoryOtpRegistrationRepository : IRegistrationRepository
    {
        private readonly List<OtpVerification> _otps = [];
        public DateTimeOffset? ResetAt { get; set; }

        public Task<Portal?> GetActiveTransactionalPortalAsync(string portalCode, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<TermsVersion?> GetActiveTermsByIdAsync(Guid termsVersionId, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<User?> FindUserByPhoneAsync(string countryCode, string phoneNumber, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<UserPortalAccount?> GetPortalAccountByUserIdAsync(Guid userId, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task<bool> HasTermsAcceptanceAsync(Guid userId, Guid termsVersionId, CancellationToken cancellationToken) => throw new NotImplementedException();

        public Task<OtpVerification?> GetLatestOpenOtpAsync(string countryCode, string phoneNumber, string portalCode, OtpPurpose purpose, CancellationToken cancellationToken)
        {
            var query = _otps.Where(x => x.CountryCode == countryCode && x.PhoneNumber == phoneNumber && x.PortalCode == portalCode && x.Purpose == purpose && x.VerifiedAt == null);
            if (ResetAt.HasValue)
            {
                query = query.Where(x => x.CreatedAt >= ResetAt.Value);
            }
            return Task.FromResult(query.OrderByDescending(x => x.CreatedAt).FirstOrDefault());
        }

        public Task<int> CountRecentOtpRequestsAsync(string countryCode, string phoneNumber, DateTimeOffset sinceUtc, CancellationToken cancellationToken)
        {
            var effectiveSince = ResetAt.HasValue && ResetAt.Value > sinceUtc ? ResetAt.Value : sinceUtc;
            return Task.FromResult(_otps.Count(x => x.CountryCode == countryCode && x.PhoneNumber == phoneNumber && x.CreatedAt >= effectiveSince));
        }

        public Task<bool> HasActiveUnverifiedOtpAsync(string countryCode, string phoneNumber, DateTimeOffset nowUtc, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task DeleteUnverifiedOrphanUserAsync(Guid userId, CancellationToken cancellationToken) => throw new NotImplementedException();
        public Task SaveRegistrationAndOtpAsync(User user, UserPortalAccount? newAccount, UserTermsAcceptance? newAcceptance, OtpVerification otp, bool isNewUser, CancellationToken cancellationToken) => throw new NotImplementedException();

        public Task SaveOtpChallengeAsync(OtpVerification otp, CancellationToken cancellationToken)
        {
            _otps.Add(otp);
            return Task.CompletedTask;
        }

        public Task DeleteOtpChallengeAsync(Guid otpId, CancellationToken cancellationToken)
        {
            _otps.RemoveAll(x => x.Id == otpId);
            return Task.CompletedTask;
        }

        public Task<OtpVerificationOutcome> VerifyLatestOtpAtomicAsync(string countryCode, string phoneNumber, string portalCode, OtpPurpose purpose, string providedCode, int maxAttempts, DateTimeOffset nowUtc, Func<Guid, string, string, bool> verifyHash, CancellationToken cancellationToken) => throw new NotImplementedException();
    }
}
