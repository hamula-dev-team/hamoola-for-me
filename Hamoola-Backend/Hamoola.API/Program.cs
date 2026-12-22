using System.Globalization;
using Hamoola.API.Infrastructure;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.Modules.Administration;
using Hamoola.Modules.Finance;
using Hamoola.Modules.Marketplace;
using Hamoola.Modules.TransportRequests;
using Microsoft.AspNetCore.Localization;
using Microsoft.OpenApi;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ICurrentActorContext, HttpCurrentActorContext>();

// .resx bilingual localization: English default, Arabic via Accept-Language header
builder.Services.AddLocalization();
builder.Services.Configure<RequestLocalizationOptions>(options =>
{
    CultureInfo[] supportedCultures = [new("en"), new("ar")];
    options.DefaultRequestCulture = new RequestCulture("en");
    options.SupportedCultures = supportedCultures;
    options.SupportedUICultures = supportedCultures;
    options.RequestCultureProviders = [new AcceptLanguageHeaderRequestCultureProvider()];
});

builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "Hamoola Platform API",
        Version = "v1",
        Description = "Hamoola Modular Monolith API (Load Lifecycle, Administration Catalogs & Escrow Finance).",
    });

    foreach (var xmlPath in Directory.EnumerateFiles(AppContext.BaseDirectory, "Hamoola*.xml"))
    {
        options.IncludeXmlComments(xmlPath, includeControllerXmlComments: true);
    }

    options.OperationFilter<SwaggerHeaderParametersOperationFilter>();
});

builder.Services.AddAdministrationModule(builder.Configuration);
builder.Services.AddTransportRequestsModule(builder.Configuration);
builder.Services.AddMarketplaceModule(builder.Configuration);
builder.Services.AddFinanceModule(builder.Configuration);

var app = builder.Build();

app.UseRequestLocalization();
app.UseExceptionHandler();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/swagger/v1/swagger.json", "Hamoola Platform API v1");
        options.DisplayRequestDuration();
    });
}

app.UseHttpsRedirection();
app.UseAuthorization();

app.MapControllers();
app.MapAdministrationModuleEndpoints();
app.MapTransportRequestsModuleEndpoints();
app.MapMarketplaceModuleEndpoints();
app.MapFinanceModuleEndpoints();

app.Run();
