using Hamoola.API.Configuration;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Localization;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.Identity.APIs;
using Hamoola.Identity.Infrastructure;
using Microsoft.AspNetCore.Localization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Localization;
using System.Globalization;




var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration
    .GetConnectionString("HamoolaDatabase")
    ?? throw new InvalidOperationException(
        "HamoolaDatabase connection string is missing.");

builder.Services.AddIdentityModule(connectionString);

builder.Services
    .AddControllers()
    .AddModuleControllers(
        typeof(AuthController).Assembly
    )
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

var supportedCultures = new[]
{
    new CultureInfo("en"),
    new CultureInfo("ar")
};

builder.Services.Configure<RequestLocalizationOptions>(options =>
{
    options.DefaultRequestCulture = new RequestCulture("ar");

    options.SupportedCultures = supportedCultures;
    options.SupportedUICultures = supportedCultures;
});
// Add services to the container.
builder.Services.AddOpenApi();

builder.Services.AddSwaggerGen();

var app = builder.Build();

app.UseRequestLocalization();

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();

    app.UseSwagger();
    app.UseSwaggerUI();

}

app.UseHttpsRedirection();
app.MapControllers();

app.Run();
