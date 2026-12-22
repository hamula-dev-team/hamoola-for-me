using System.Text.Json.Nodes;
using Microsoft.OpenApi;
using Swashbuckle.AspNetCore.SwaggerGen;

namespace Hamoola.API.Swagger;

/// <summary>
/// Appends the <c>Accept-Language</c> request header parameter (<c>en</c> default, <c>ar</c> supported) to all Swagger operations.
/// </summary>
internal sealed class AcceptLanguageOperationFilter : IOperationFilter
{
    public void Apply(OpenApiOperation operation, OperationFilterContext context)
    {
        operation.Parameters ??= [];

        if (operation.Parameters.Any(p =>
                string.Equals(p.Name, "Accept-Language", StringComparison.OrdinalIgnoreCase)))
        {
            return;
        }

        operation.Parameters.Add(new OpenApiParameter
        {
            Name = "Accept-Language",
            In = ParameterLocation.Header,
            Required = false,
            Description = "Preferred response localization language (`en` default, `ar` for Arabic).",
            Schema = new OpenApiSchema
            {
                Type = JsonSchemaType.String,
                Default = JsonValue.Create("en"),
                Enum = [JsonValue.Create("en"), JsonValue.Create("ar")]
            }
        });
    }
}
