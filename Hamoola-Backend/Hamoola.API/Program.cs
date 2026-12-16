using Hamoola.API.Security;
using Hamoola.BuildingBlocks;
using Hamoola.Modules.Administration.APIs;
using Hamoola.Modules.Catalog.APIs;
using Hamoola.Modules.Identity.APIs;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddBuildingBlocks(builder.Configuration);
builder.Services.AddHamoolaJwtAuthentication();
builder.Services.AddAdministrationModule();
builder.Services.AddCatalogModule();
builder.Services.AddIdentityModule(builder.Configuration);

var allowedCorsOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
    ?? [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:4173",
        "http://127.0.0.1:4173"
    ];

builder.Services.AddCors(options =>
{
    options.AddPolicy("HamoolaWebPortals", policy =>
        policy.WithOrigins(allowedCorsOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod());
});

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();
app.UseCors("HamoolaWebPortals");
app.UseRequestLocalization();
app.UseAuthentication();
app.UseAuthorization();

app.MapHealthChecks("/health");
app.MapAdministrationModuleEndpoints();
app.MapCatalogModuleEndpoints();
app.MapIdentityModuleEndpoints();
app.MapControllers();

app.Run();
