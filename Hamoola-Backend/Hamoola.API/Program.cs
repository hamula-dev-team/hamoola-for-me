using Hamoola.BuildingBlocks;
using Hamoola.Modules.Administration.APIs;
using Hamoola.Modules.Catalog.APIs;
using Hamoola.Modules.Identity.APIs;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddBuildingBlocks(builder.Configuration);
builder.Services.AddAdministrationModule();
builder.Services.AddCatalogModule();
builder.Services.AddIdentityModule(builder.Configuration);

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
app.UseRequestLocalization();
app.UseAuthentication();
app.UseAuthorization();

app.MapHealthChecks("/health");
app.MapAdministrationModuleEndpoints();
app.MapCatalogModuleEndpoints();
app.MapIdentityModuleEndpoints();
app.MapControllers();

app.Run();
