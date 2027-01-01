using Hamoola.API.Infrastructure;
using Hamoola.API.Integration;
using Hamoola.API.Realtime;
using Hamoola.API.Security;
using Hamoola.API.Swagger;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Realtime;
using Hamoola.Modules.Administration;
using Hamoola.Modules.Execution;
using Hamoola.Modules.Finance;
using Hamoola.Modules.Identity.APIs;
using Hamoola.Modules.Marketplace;
using Hamoola.Modules.Notifications;
using Hamoola.Modules.Profiles.APIs;
using Hamoola.Modules.Staff.APIs;
using Hamoola.Modules.TransportRequests;
using Hamoola.Modules.Verification.APIs;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.SignalR;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Options;
using Microsoft.OpenApi;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);

// Shared infrastructure: TimeProvider, .resx localization (en default / ar), validated options, ICurrentActorContext, JWT issuer, file storage.
builder.Services.AddBuildingBlocks(builder.Configuration);

var dataProtectionKeysDirectory = Path.Combine(builder.Environment.ContentRootPath, "App_Data", "dataprotection-keys");
Directory.CreateDirectory(dataProtectionKeysDirectory);
builder.Services.AddDataProtection()
    .SetApplicationName("Hamoola.API")
    .PersistKeysToFileSystem(new DirectoryInfo(dataProtectionKeysDirectory));

builder.Services.AddMemoryCache();
builder.Services.AddSignalR(options => options.AddFilter<RealtimeSessionHubFilter>());
builder.Services.AddSingleton<IRealtimeTokenSecurityCache, RealtimeTokenSecurityCache>();
builder.Services.AddScoped<RealtimeTokenSecurityValidator>();
builder.Services.AddSingleton<IRealtimeHubConnectionRegistry, RealtimeHubConnectionRegistry>();
builder.Services.AddSingleton<IOutboxWakeupChannel, OutboxWakeupChannel>();
builder.Services.AddSingleton<IRealtimeEventPublisher, SignalRRealtimeEventPublisher>();
builder.Services.AddHostedService<OutboxChannelListenerWorker>();

builder.Services.AddHamoolaJwtAuthentication();
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();
builder.Services.AddAuthorization();

builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    // Keep KnownProxies and KnownIPNetworks empty by default so untrusted X-Forwarded-For headers are ignored
    // unless explicitly configured for a trusted reverse proxy.
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});

builder.Services.AddHamoolaRateLimiting(builder.Configuration);

// Single shared PostGIS-aware NpgsqlDataSource (one pool) for Dapper/EF consumers in Staff/Identity/Profiles/Verification.
builder.Services.TryAddSingleton(sp =>
{
    var connectionString = sp.GetRequiredService<IOptions<DatabaseOptions>>().Value.ConnectionString;
    var dataSourceBuilder = new NpgsqlDataSourceBuilder(connectionString);
    dataSourceBuilder.UseNetTopologySuite();
    return dataSourceBuilder.Build();
});

// Dev-only header fallback (X-Dev-*) gated by an explicit flag; JWT claims always win.
if (builder.Environment.IsDevelopment() && builder.Configuration.GetValue<bool>("DevAuthFallback:Enabled"))
{
    builder.Services.Replace(ServiceDescriptor.Scoped<ICurrentActorContext, DevFallbackCurrentActorContext>());
}

// Shehab's track (Identity & access) first, then live cross-team gates, then Mustafa's track (Load Lifecycle).
builder.Services.AddStaffModule();
builder.Services.AddIdentityModule(builder.Configuration);
builder.Services.AddProfilesModule();
builder.Services.AddVerificationModule();
builder.Services.AddCrossTeamIdentityAdapters();
builder.Services.AddAdministrationModule(builder.Configuration);
builder.Services.AddTransportRequestsModule(builder.Configuration);
builder.Services.AddMarketplaceModule(builder.Configuration);
builder.Services.AddFinanceModule(builder.Configuration);
builder.Services.AddExecutionModule(builder.Configuration);
builder.Services.AddNotificationsModule(builder.Configuration);

var configuredCorsOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>();
var allowedCorsOrigins = configuredCorsOrigins is { Length: > 0 }
    ? configuredCorsOrigins
    : builder.Environment.IsDevelopment()
        ? [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:5174",
            "http://127.0.0.1:5174",
            "http://localhost:5175",
            "http://127.0.0.1:5175",
            "http://localhost:4173",
            "http://127.0.0.1:4173",
        ]
        : throw new InvalidOperationException("Cors:AllowedOrigins must be explicitly configured outside Development.");

builder.Services.AddCors(options =>
{
    options.AddPolicy("HamoolaWebPortals", policy =>
        policy.WithOrigins(allowedCorsOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials());
});

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "Hamoola Platform API",
        Version = "v1",
        Description = "Hamoola Modular Monolith HTTP API — Identity & Access, Load Lifecycle, Administration Catalogs & Escrow Finance (Accept-Language: en | ar).",
    });

    options.OperationFilter<AcceptLanguageOperationFilter>();

    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Enter JWT Bearer token.",
    });

    options.AddSecurityRequirement(document => new OpenApiSecurityRequirement
    {
        [new OpenApiSecuritySchemeReference("Bearer", document)] = [],
    });

    foreach (var xmlPath in Directory.EnumerateFiles(AppContext.BaseDirectory, "Hamoola*.xml"))
    {
        options.IncludeXmlComments(xmlPath, includeControllerXmlComments: true);
    }

    if (builder.Environment.IsDevelopment() && builder.Configuration.GetValue<bool>("DevAuthFallback:Enabled"))
    {
        options.OperationFilter<SwaggerHeaderParametersOperationFilter>();
    }
});

var app = builder.Build();

app.UseExceptionHandler();
app.UseForwardedHeaders();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/swagger/v1/swagger.json", "Hamoola Platform API v1");
        options.DisplayRequestDuration();
    });
}

app.UseCors("HamoolaWebPortals");
app.UseHttpsRedirection();
app.UseRateLimiter();
app.UseRequestLocalization();
app.UseAuthentication();
app.UseAuthorization();

app.MapHealthChecks("/health");
app.MapHub<AdminEventsHub>("/hubs/admin-events");
app.MapHub<PortalEventsHub>("/hubs/portal-events");
app.MapStaffModuleEndpoints();
app.MapIdentityModuleEndpoints();
app.MapProfilesModuleEndpoints();
app.MapVerificationModuleEndpoints();
app.MapAdministrationModuleEndpoints();
app.MapTransportRequestsModuleEndpoints();
app.MapMarketplaceModuleEndpoints();
app.MapFinanceModuleEndpoints();
app.MapExecutionModuleEndpoints();
app.MapNotificationsModuleEndpoints();

app.Run();
