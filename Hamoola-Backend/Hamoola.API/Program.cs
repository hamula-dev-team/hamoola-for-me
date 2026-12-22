using Hamoola.API.Infrastructure;
using Hamoola.API.Security;
using Hamoola.API.Swagger;
using Hamoola.BuildingBlocks;
using Hamoola.Modules.Staff.APIs;
using Hamoola.Modules.Identity.APIs;
using Hamoola.Modules.Profiles.APIs;
using Hamoola.Modules.Verification.APIs;
using Microsoft.OpenApi;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddBuildingBlocks(builder.Configuration);
builder.Services.AddHamoolaJwtAuthentication();
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

builder.Services.AddStaffModule();
builder.Services.AddIdentityModule(builder.Configuration);
builder.Services.AddProfilesModule();
builder.Services.AddVerificationModule();

var configuredCorsOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>();
var allowedCorsOrigins = configuredCorsOrigins is { Length: > 0 }
    ? configuredCorsOrigins
    : builder.Environment.IsDevelopment()
        ? [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:5174",
            "http://127.0.0.1:5174",
            "http://localhost:4173",
            "http://127.0.0.1:4173"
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
        Description = "Hamoola Modular Monolith HTTP API (supports Accept-Language: en | ar)."
    });

    options.OperationFilter<AcceptLanguageOperationFilter>();

    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Enter JWT Bearer token."
    });

    options.AddSecurityRequirement(document => new OpenApiSecurityRequirement
    {
        [new OpenApiSecuritySchemeReference("Bearer", document)] = []
    });

    foreach (var xmlFile in Directory.EnumerateFiles(AppContext.BaseDirectory, "Hamoola*.xml"))
    {
        options.IncludeXmlComments(xmlFile, includeControllerXmlComments: true);
    }
});

var app = builder.Build();

app.UseExceptionHandler();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors("HamoolaWebPortals");
app.UseHttpsRedirection();
app.UseRequestLocalization();
app.UseAuthentication();
app.UseAuthorization();

app.MapHealthChecks("/health");
app.MapStaffModuleEndpoints();
app.MapIdentityModuleEndpoints();
app.MapProfilesModuleEndpoints();
app.MapVerificationModuleEndpoints();

app.Run();
