using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Administration.APIs;
using Hamoola.Modules.Administration.Application.Abstractions;
using Hamoola.Modules.Administration.Domain;
using Hamoola.Modules.Administration.Domain.Entities;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Xunit;

namespace Hamoola.IntegrationTests;

public sealed class AdministrationHttpEndpointsIntegrationTests
{
    private static readonly Guid SuperAdminStaffId = Guid.Parse("d7afeed3-116c-4b27-81fb-ab887b6cf645");
    private const string TestSigningKey = "integration-test-jwt-signing-key-at-least-32-bytes!";

    private static async Task<(WebApplication App, HttpClient Client, string AdminJwt)> StartTestServerAsync(CancellationToken ct)
    {
        var builder = WebApplication.CreateBuilder();
        builder.WebHost.UseUrls("http://127.0.0.1:0");

        builder.Configuration.AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["Jwt:Issuer"] = "hamoola-api",
            ["Jwt:Audience"] = "hamoola-clients",
            ["Jwt:SigningKey"] = TestSigningKey
        });
        builder.Configuration.AddUserSecrets<AdministrationHttpEndpointsIntegrationTests>();
        builder.Configuration.AddEnvironmentVariables();

        builder.Services.AddBuildingBlocks(builder.Configuration);
        builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer();
        builder.Services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<IOptions<JwtOptions>>((jwtBearerOptions, jwtOptions) =>
            {
                var opts = jwtOptions.Value;
                jwtBearerOptions.MapInboundClaims = false;
                jwtBearerOptions.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidIssuer = opts.Issuer,
                    ValidateAudience = true,
                    ValidAudience = opts.Audience,
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(opts.SigningKey)),
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.FromSeconds(15),
                    NameClaimType = HamoolaAuthConstants.SubjectClaim,
                    RoleClaimType = "role"
                };
            });

        builder.Services.AddAdministrationModule();

        var app = builder.Build();
        app.UseRequestLocalization();
        app.UseAuthentication();
        app.UseAuthorization();
        app.MapAdministrationModuleEndpoints();

        await app.StartAsync(ct);

        var server = app.Services.GetRequiredService<IServer>();
        var address = server.Features.Get<IServerAddressesFeature>()!.Addresses.Single();
        var client = new HttpClient { BaseAddress = new Uri(address) };

        var tokenIssuer = app.Services.GetRequiredService<IAdminAccessTokenIssuer>();
        var rootStaff = (AdminStaff)Activator.CreateInstance(typeof(AdminStaff), nonPublic: true)!;
        typeof(AdminStaff).GetProperty(nameof(AdminStaff.Id))!.SetValue(rootStaff, SuperAdminStaffId);
        typeof(AdminStaff).GetProperty(nameof(AdminStaff.EmployeeCode))!.SetValue(rootStaff, "HML-EMP-001");
        typeof(AdminStaff).GetProperty(nameof(AdminStaff.DepartmentCode))!.SetValue(rootStaff, "EXECUTIVE");
        typeof(AdminStaff).GetProperty(nameof(AdminStaff.IsSystemProtected))!.SetValue(rootStaff, true);

        var adminJwt = tokenIssuer.IssueAccessToken(rootStaff, ["SUPER_ADMIN"], 15).Token;
        return (app, client, adminJwt);
    }

    [Fact]
    public async Task AdministrationStaffHttpPipeline_LiveDatabaseReadAndGuards_EnforcesAuthLocalizationAndStatusCodes()
    {
        var ct = TestContext.Current.CancellationToken;
        var (app, client, adminJwt) = await StartTestServerAsync(ct);

        try
        {
            // 1. Unauthenticated requests return 401
            var unauthResp = await client.GetAsync("/api/v1/administration/staff", ct);
            Assert.Equal(HttpStatusCode.Unauthorized, unauthResp.StatusCode);

            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);

            // 2. Catalog & Directory endpoints return 200 with localized Arabic message
            client.DefaultRequestHeaders.AcceptLanguage.Clear();
            client.DefaultRequestHeaders.AcceptLanguage.Add(new StringWithQualityHeaderValue("ar"));

            var deptsResp = await client.GetAsync("/api/v1/administration/departments", ct);
            Assert.Equal(HttpStatusCode.OK, deptsResp.StatusCode);
            using (var doc = JsonDocument.Parse(await deptsResp.Content.ReadAsStringAsync(ct)))
            {
                Assert.True(doc.RootElement.GetProperty("success").GetBoolean());
                Assert.Equal(AdministrationErrors.DepartmentsListSuccess, doc.RootElement.GetProperty("code").GetString());
                Assert.Equal(6, doc.RootElement.GetProperty("data").GetArrayLength());
            }

            var rolesResp = await client.GetAsync("/api/v1/administration/roles", ct);
            Assert.Equal(HttpStatusCode.OK, rolesResp.StatusCode);

            var permsResp = await client.GetAsync("/api/v1/administration/permissions", ct);
            Assert.Equal(HttpStatusCode.OK, permsResp.StatusCode);

            var staffListResp = await client.GetAsync("/api/v1/administration/staff?search=HML-EMP-001", ct);
            Assert.Equal(HttpStatusCode.OK, staffListResp.StatusCode);

            // 3. Detail endpoint for SuperAdmin returns 200 and updatedAt stamp; unknown ID returns 404 in English
            var rootResp = await client.GetAsync($"/api/v1/administration/staff/{SuperAdminStaffId}", ct);
            Assert.Equal(HttpStatusCode.OK, rootResp.StatusCode);
            string rootUpdatedAt;
            using (var doc = JsonDocument.Parse(await rootResp.Content.ReadAsStringAsync(ct)))
            {
                var data = doc.RootElement.GetProperty("data");
                Assert.Equal("HML-EMP-001", data.GetProperty("employeeCode").GetString());
                rootUpdatedAt = data.GetProperty("updatedAt").GetString()!;
            }

            client.DefaultRequestHeaders.AcceptLanguage.Clear();
            client.DefaultRequestHeaders.AcceptLanguage.Add(new StringWithQualityHeaderValue("en"));

            var missingResp = await client.GetAsync($"/api/v1/administration/staff/{Guid.NewGuid()}", ct);
            Assert.Equal(HttpStatusCode.NotFound, missingResp.StatusCode);
            using (var doc = JsonDocument.Parse(await missingResp.Content.ReadAsStringAsync(ct)))
            {
                Assert.False(doc.RootElement.GetProperty("success").GetBoolean());
                Assert.Equal(AdministrationErrors.StaffGetByIdNotFound, doc.RootElement.GetProperty("code").GetString());
                Assert.Contains("not found", doc.RootElement.GetProperty("message").GetString()!, StringComparison.OrdinalIgnoreCase);
            }

            // 4. Protected root access & status guards return 403 Forbidden cleanly over HTTP
            var moveRootResp = await client.PutAsJsonAsync(
                $"/api/v1/administration/staff/{SuperAdminStaffId}/access",
                new
                {
                    departmentCode = "COMPLIANCE",
                    roleCodes = new[] { "SUPER_ADMIN" },
                    directPermissionCodes = Array.Empty<string>(),
                    expectedUpdatedAt = DateTimeOffset.Parse(rootUpdatedAt),
                    auditReason = "HTTP integration protected guard test"
                },
                ct);
            Assert.Equal(HttpStatusCode.Forbidden, moveRootResp.StatusCode);
            using (var doc = JsonDocument.Parse(await moveRootResp.Content.ReadAsStringAsync(ct)))
            {
                Assert.Equal(AdministrationErrors.StaffUpdateAccessProtectedDepartmentLocked, doc.RootElement.GetProperty("code").GetString());
            }

            // 5. Stale expectedUpdatedAt returns 409 Conflict over HTTP
            var staleResp = await client.PutAsJsonAsync(
                $"/api/v1/administration/staff/{SuperAdminStaffId}/access",
                new
                {
                    departmentCode = "EXECUTIVE",
                    roleCodes = new[] { "SUPER_ADMIN" },
                    directPermissionCodes = Array.Empty<string>(),
                    expectedUpdatedAt = DateTimeOffset.Parse(rootUpdatedAt).AddMinutes(-5),
                    auditReason = "HTTP stale concurrency conflict test"
                },
                ct);
            Assert.Equal(HttpStatusCode.Conflict, staleResp.StatusCode);
            using (var doc = JsonDocument.Parse(await staleResp.Content.ReadAsStringAsync(ct)))
            {
                Assert.Equal(AdministrationErrors.StaffUpdateAccessConcurrencyConflict, doc.RootElement.GetProperty("code").GetString());
            }

            // 6. Protected status guard (PATCH /status -> 403) and non-locked unlock guard (POST /unlock -> 409)
            var patchReq = new HttpRequestMessage(HttpMethod.Patch, $"/api/v1/administration/staff/{SuperAdminStaffId}/status")
            {
                Content = JsonContent.Create(new
                {
                    employmentStatus = "SUSPENDED",
                    statusReason = "Test",
                    expectedUpdatedAt = DateTimeOffset.Parse(rootUpdatedAt),
                    auditReason = "HTTP protected status guard test"
                })
            };
            var statusGuardResp = await client.SendAsync(patchReq, ct);
            Assert.Equal(HttpStatusCode.Forbidden, statusGuardResp.StatusCode);

            var unlockGuardResp = await client.PostAsJsonAsync(
                $"/api/v1/administration/staff/{SuperAdminStaffId}/unlock",
                new
                {
                    expectedUpdatedAt = DateTimeOffset.Parse(rootUpdatedAt),
                    auditReason = "HTTP unlock guard test"
                },
                ct);
            Assert.Equal(HttpStatusCode.Conflict, unlockGuardResp.StatusCode);

            // 7. Create invalid payload returns 400 BadRequest without touching DB sequence
            var invalidCreateResp = await client.PostAsJsonAsync(
                "/api/v1/administration/staff",
                new
                {
                    fullNameAr = "",
                    fullNameEn = "",
                    jobTitleAr = "",
                    jobTitleEn = "",
                    email = "bad",
                    departmentCode = "VERIFICATION",
                    initialPassword = "short",
                    roleCodes = new[] { "OPERATIONS_DISPATCHER" },
                    directPermissionCodes = Array.Empty<string>(),
                    auditReason = "test"
                },
                ct);
            Assert.Equal(HttpStatusCode.BadRequest, invalidCreateResp.StatusCode);
        }
        finally
        {
            client.Dispose();
            await app.StopAsync(CancellationToken.None);
            await app.DisposeAsync();
        }
    }
}
