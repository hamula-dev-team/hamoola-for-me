using System.Text.Json.Nodes;
using Microsoft.OpenApi;
using Swashbuckle.AspNetCore.SwaggerGen;

namespace Hamoola.API.Infrastructure;

/// <summary>
/// Exposes bilingual <c>Accept-Language</c> selection on all endpoints and Development-only
/// actor role switching (<c>X-Dev-Actor-Role</c>) inside Swagger UI for fast testing.
/// </summary>
internal sealed class SwaggerHeaderParametersOperationFilter(IHostEnvironment environment) : IOperationFilter
{
    public void Apply(OpenApiOperation operation, OperationFilterContext context)
    {
        operation.Parameters ??= [];

        operation.Parameters.Add(new OpenApiParameter
        {
            Name = "Accept-Language",
            In = ParameterLocation.Header,
            Required = false,
            Description = "Response localization language ('en' default, 'ar' for Arabic).",
            Schema = new OpenApiSchema
            {
                Type = JsonSchemaType.String,
                Default = JsonValue.Create("en"),
                Enum = [JsonValue.Create("en"), JsonValue.Create("ar")],
            },
        });

        if (!environment.IsDevelopment())
        {
            return;
        }

        operation.Parameters.Add(new OpenApiParameter
        {
            Name = "X-Dev-Actor-Role",
            In = ParameterLocation.Header,
            Required = false,
            Description = "Development-only role override until Identity JWT login is connected.",
            Schema = new OpenApiSchema
            {
                Type = JsonSchemaType.String,
                Default = JsonValue.Create("SuperAdmin"),
                Enum =
                [
                    JsonValue.Create("SuperAdmin"),
                    JsonValue.Create("Admin"),
                    JsonValue.Create("FinanceAdmin"),
                    JsonValue.Create("ShipperOwner"),
                    JsonValue.Create("PartnerDispatcher"),
                    JsonValue.Create("IndependentDriver"),
                    JsonValue.Create("FleetDriver"),
                ],
            },
        });
    }
}
