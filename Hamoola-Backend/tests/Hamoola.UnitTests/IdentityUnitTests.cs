using System.IdentityModel.Tokens.Jwt;
using System.Net;
using System.Reflection;
using System.Text;
using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.Identity.APIs;
using Hamoola.Modules.Identity.Application.Abstractions;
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
    [InlineData("abc12345", 8, false)]
    [InlineData("ABC12345", 8, false)]
    [InlineData("Abcdefgh", 8, false)]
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
            new FakeIdentityRefreshTokenRepository(),
            new FakeAuthPolicyProvider(),
            setupService,
            new AspNetPasswordHashingService(),
            new JwtAccessTokenIssuer(jwtIssuer),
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

        public Task SetPrimaryDeviceIfUnsetAsync(
            Guid userId,
            string deviceId,
            CancellationToken cancellationToken)
            => Task.CompletedTask;

        public Task<Result> ChangePasswordAsync(
            Guid userId,
            Func<User, bool> verifyCurrentPassword,
            Func<User, string> hashNewPassword,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());

        public Task<Result> AssignPrimaryDeviceAsync(
            Guid userId,
            string deviceId,
            Func<User, bool> verifyCurrentPassword,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.FromResult(Result.Success());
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
            CancellationToken cancellationToken)
            => Task.FromResult(new IssuedIdentityRefreshToken("unused", expiresAt));

        public Task<IdentityRefreshRotationResult> RotateAsync(
            string tokenHash,
            IdentityRefreshMetadata metadata,
            DateTimeOffset newExpiresAt,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.FromResult(new IdentityRefreshRotationResult(IdentityRefreshRotationStatus.InvalidOrExpired));

        public Task RevokeByTokenHashAsync(
            string tokenHash,
            string reason,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.CompletedTask;

        public Task RevokeAllForUserAsync(
            Guid userId,
            string reason,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.CompletedTask;

        public Task<IssuedIdentityRefreshToken> CreateWithCapAsync(
            Guid userId,
            Guid portalAccountId,
            IdentityRefreshMetadata metadata,
            DateTimeOffset expiresAt,
            DateTimeOffset absoluteExpiresAt,
            DateTimeOffset nowUtc,
            int maxActiveSessions,
            string? primaryDeviceId,
            CancellationToken cancellationToken)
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
            string? primaryDeviceId,
            string reason,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.FromResult(RevokeSecondarySessionStatus.Succeeded);

        public Task RevokeAllSecondarySessionsAsync(
            Guid userId,
            Guid? exceptFamilyId,
            string? primaryDeviceId,
            string reason,
            DateTimeOffset nowUtc,
            CancellationToken cancellationToken)
            => Task.CompletedTask;
    }
}
