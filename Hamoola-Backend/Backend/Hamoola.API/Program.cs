using System.Globalization;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Hamoola.API.Configuration;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Localization;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Administration.APIs;
using Hamoola.Administration.Infrastructure;
using Hamoola.Communication;
using Hamoola.DriverManagement;
using Hamoola.Identity.APIs;
using Hamoola.MerchantManagement;
using Hamoola.Identity.Infrastructure;
using Hamoola.Support;
using Hamoola.TransportPartnerManagement;
using Hamoola.TransportResources;
using Hamoola.UserManagement.APIs;
using Hamoola.UserManagement.APIs.Endpoints;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.AspNetCore.Localization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Localization;
using Microsoft.OpenApi;

var builder = WebApplication.CreateBuilder(args);

var developmentMode = builder.Environment.IsDevelopment();
var registrationStartLimit = GetConfiguredLimit(
    builder.Configuration, "RateLimits:RegistrationStartPerIpPerHour", developmentMode, 10);
var registrationVerifyLimit = GetConfiguredLimit(
    builder.Configuration, "RateLimits:RegistrationVerificationPerIpPerHour", developmentMode, 20);
var loginLimit = GetConfiguredLimit(
    builder.Configuration, "RateLimits:IdentityLoginPerIpPerWindow", developmentMode, 20);

builder.Services.AddIdentityModule(builder.Configuration, builder.Environment);
builder.Services.AddUserManagementModule(builder.Configuration, builder.Environment);
builder.Services.RegisterDriverManagementModule(builder.Configuration, builder.Environment);
builder.Services.RegisterMerchantManagementModule(builder.Configuration, builder.Environment);
builder.Services.RegisterTransportPartnerManagementModule(builder.Configuration, builder.Environment);
builder.Services.AddAdministrationModule(builder.Configuration, builder.Environment);
builder.Services.RegisterTransportResourcesModule(builder.Configuration, builder.Environment);
builder.Services.RegisterCommunicationModule(builder.Configuration, builder.Environment);
builder.Services.RegisterSupportModule(builder.Configuration, builder.Environment);

builder.Services
    .AddControllers()
    .AddModuleControllers(
        typeof(AuthController).Assembly,
        typeof(AdministrationStatusController).Assembly)
    .AddJsonOptions(options =>
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()))
    .AddDataAnnotationsLocalization(options =>
    {
        options.DataAnnotationLocalizerProvider = (_, factory) =>
            factory.Create(typeof(SharedResource));
    })
    .ConfigureApiBehaviorOptions(options =>
    {
        options.InvalidModelStateResponseFactory = context =>
        {
            var localizer = context.HttpContext.RequestServices
                .GetRequiredService<IStringLocalizer<SharedResource>>();

            var errors = context.ModelState.Values
                .SelectMany(modelState => modelState.Errors)
                .Select(error => error.Exception is null
                    && !string.IsNullOrWhiteSpace(error.ErrorMessage)
                        ? error.ErrorMessage
                        : localizer["Validation_RequestInvalid"].Value)
                .Distinct()
                .ToArray();

            return new BadRequestObjectResult(
                ApiResponse<object>.Fail(
                    localizer["Validation_RequestInvalid"].Value,
                    errors));
        };
    });

builder.Services.AddHamoolaLocalization();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Enter a valid Identity access token."
    });
    options.OperationFilter<BearerAuthorizationOperationFilter>();
});
builder.Services.ConfigureHttpJsonOptions(options =>
    options.SerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.Configure<RequestLocalizationOptions>(options =>
{
    var supportedCultures = new[] { new CultureInfo("ar"), new CultureInfo("en") };
    options.DefaultRequestCulture = new RequestCulture("ar");
    options.SupportedCultures = supportedCultures;
    options.SupportedUICultures = supportedCultures;
});
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("registration-start-ip", context => CreateIpLimiter(context, registrationStartLimit, TimeSpan.FromHours(1)));
    options.AddPolicy("registration-verify-ip", context => CreateIpLimiter(context, registrationVerifyLimit, TimeSpan.FromHours(1)));
    options.AddPolicy("identity-login-ip", context => CreateIpLimiter(context, loginLimit, TimeSpan.FromMinutes(15)));
    options.OnRejected = async (context, cancellationToken) =>
    {
        context.HttpContext.Response.ContentType = "application/json; charset=utf-8";
        var localizer = context.HttpContext.RequestServices
            .GetRequiredService<IStringLocalizer<SharedResource>>();
        await context.HttpContext.Response.WriteAsJsonAsync(
            ApiResponse<object>.Fail(localizer["RateLimit_Exceeded"].Value),
            cancellationToken);
    };
});

var app = builder.Build();

app.UseRequestLocalization();
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();

    using var scope = app.Services.CreateScope();
    var seeder = scope.ServiceProvider.GetService<DevelopmentIdentityDataSeeder>();
    if (seeder is not null)
    {
        await seeder.SeedAsync();
    }

    var activitySeeder = scope.ServiceProvider.GetService<Hamoola.UserManagement.Infrastructure.Commercial.CommercialActivityCatalogSeeder>();
    if (activitySeeder is not null)
    {
        await activitySeeder.SeedAsync();
    }
}

app.UseHttpsRedirection();
app.UseRouting();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.UseIdentitySuspendedAccountEnforcement();
app.MapControllers();
app.MapUserManagementEndpoints();
app.MapProfileApiEndpoints();
app.MapDraftApiEndpoints();
app.MapDriverManagementModuleEndpoints();
app.MapMerchantManagementModuleEndpoints();
app.MapTransportPartnerManagementModuleEndpoints();
app.MapTransportResourcesModuleEndpoints();
app.MapCommunicationModuleEndpoints();
app.MapSupportModuleEndpoints();

app.Run();

static int GetConfiguredLimit(IConfiguration configuration, string key, bool isDevelopment, int developmentDefault)
{
    var value = configuration.GetValue<int?>(key);
    if (value is > 0)
    {
        return value.Value;
    }

    if (isDevelopment)
    {
        return developmentDefault;
    }

    throw new InvalidOperationException($"{key} must be explicitly configured outside Development.");
}

static RateLimitPartition<string> CreateIpLimiter(HttpContext context, int permitLimit, TimeSpan window)
{
    var remoteIp = context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
    return RateLimitPartition.GetFixedWindowLimiter(remoteIp, _ => new FixedWindowRateLimiterOptions
    {
        PermitLimit = permitLimit,
        Window = window,
        QueueLimit = 0,
        AutoReplenishment = true,
        QueueProcessingOrder = QueueProcessingOrder.OldestFirst
    });
}

public partial class Program { }
