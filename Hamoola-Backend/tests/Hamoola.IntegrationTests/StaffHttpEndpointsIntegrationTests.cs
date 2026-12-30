using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Hamoola.BuildingBlocks;
using Hamoola.BuildingBlocks.Options;
using Hamoola.BuildingBlocks.Security;
using Hamoola.Modules.Staff.APIs;
using Hamoola.Modules.Staff.Application.Abstractions;
using Hamoola.Modules.Staff.Domain;
using Hamoola.Modules.Staff.Domain.Entities;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.Extensions.Configuration;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Xunit;

namespace Hamoola.IntegrationTests;

public sealed class StaffHttpEndpointsIntegrationTests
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
        builder.Configuration.AddUserSecrets<StaffHttpEndpointsIntegrationTests>();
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

        builder.Services.AddStaffModule();

        var app = builder.Build();
        app.UseRequestLocalization();
        app.UseAuthentication();
        app.UseAuthorization();
        app.MapStaffModuleEndpoints();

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
            var unauthResp = await client.GetAsync("/api/v1/staff/members", ct);
            Assert.Equal(HttpStatusCode.Unauthorized, unauthResp.StatusCode);

            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);

            // 2. Catalog & Directory endpoints return 200 with localized Arabic message
            client.DefaultRequestHeaders.AcceptLanguage.Clear();
            client.DefaultRequestHeaders.AcceptLanguage.Add(new StringWithQualityHeaderValue("ar"));

            var deptsResp = await client.GetAsync("/api/v1/staff/departments", ct);
            Assert.Equal(HttpStatusCode.OK, deptsResp.StatusCode);
            using (var doc = JsonDocument.Parse(await deptsResp.Content.ReadAsStringAsync(ct)))
            {
                Assert.True(doc.RootElement.GetProperty("success").GetBoolean());
                Assert.Equal(StaffErrors.DepartmentsListSuccess, doc.RootElement.GetProperty("code").GetString());
                Assert.Equal(6, doc.RootElement.GetProperty("data").GetArrayLength());
            }

            var rolesResp = await client.GetAsync("/api/v1/staff/roles", ct);
            Assert.Equal(HttpStatusCode.OK, rolesResp.StatusCode);

            var permsResp = await client.GetAsync("/api/v1/staff/permissions", ct);
            Assert.Equal(HttpStatusCode.OK, permsResp.StatusCode);

            var staffListResp = await client.GetAsync("/api/v1/staff/members?search=HML-EMP-001", ct);
            Assert.Equal(HttpStatusCode.OK, staffListResp.StatusCode);
            using (var doc = JsonDocument.Parse(await staffListResp.Content.ReadAsStringAsync(ct)))
            {
                var data = doc.RootElement.GetProperty("data");
                Assert.Equal(1, data.GetProperty("items").GetArrayLength());
                var statusCounts = data.GetProperty("statusCounts");
                Assert.Equal(1, statusCounts.GetProperty("all").GetInt32());
                Assert.Equal(1, statusCounts.GetProperty("active").GetInt32());
                Assert.Equal(0, statusCounts.GetProperty("onLeave").GetInt32());
                Assert.Equal(0, statusCounts.GetProperty("suspended").GetInt32());
                Assert.Equal(0, statusCounts.GetProperty("terminated").GetInt32());
                var deptCounts = data.GetProperty("departmentCounts");
                Assert.Equal(1, deptCounts.GetProperty("EXECUTIVE").GetInt32());
            }

            // Verify both status and legacy employmentStatus query params filter items while preserving statusCounts
            var suspendedFilterResp = await client.GetAsync("/api/v1/staff/members?search=HML-EMP-001&status=SUSPENDED", ct);
            Assert.Equal(HttpStatusCode.OK, suspendedFilterResp.StatusCode);
            using (var doc = JsonDocument.Parse(await suspendedFilterResp.Content.ReadAsStringAsync(ct)))
            {
                var data = doc.RootElement.GetProperty("data");
                Assert.Equal(0, data.GetProperty("items").GetArrayLength());
                Assert.Equal(0, data.GetProperty("pagination").GetProperty("totalCount").GetInt32());
                var statusCounts = data.GetProperty("statusCounts");
                Assert.Equal(1, statusCounts.GetProperty("all").GetInt32());
                Assert.Equal(1, statusCounts.GetProperty("active").GetInt32());
            }

            var legacyParamResp = await client.GetAsync("/api/v1/staff/members?search=HML-EMP-001&employmentStatus=ACTIVE", ct);
            Assert.Equal(HttpStatusCode.OK, legacyParamResp.StatusCode);
            using (var doc = JsonDocument.Parse(await legacyParamResp.Content.ReadAsStringAsync(ct)))
            {
                var data = doc.RootElement.GetProperty("data");
                Assert.Equal(1, data.GetProperty("items").GetArrayLength());
            }

            // 3. Detail endpoint for SuperAdmin returns 200 and updatedAt stamp; unknown ID returns 404 in English
            var rootResp = await client.GetAsync($"/api/v1/staff/members/{SuperAdminStaffId}", ct);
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

            var missingResp = await client.GetAsync($"/api/v1/staff/members/{Guid.NewGuid()}", ct);
            Assert.Equal(HttpStatusCode.NotFound, missingResp.StatusCode);
            using (var doc = JsonDocument.Parse(await missingResp.Content.ReadAsStringAsync(ct)))
            {
                Assert.False(doc.RootElement.GetProperty("success").GetBoolean());
                Assert.Equal(StaffErrors.StaffGetByIdNotFound, doc.RootElement.GetProperty("code").GetString());
                Assert.Contains("not found", doc.RootElement.GetProperty("message").GetString()!, StringComparison.OrdinalIgnoreCase);
            }

            // 4. Protected root access & status guards return 403 Forbidden cleanly over HTTP
            var moveRootResp = await client.PutAsJsonAsync(
                $"/api/v1/staff/members/{SuperAdminStaffId}/access",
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
                Assert.Equal(StaffErrors.StaffUpdateAccessProtectedSuperAdminRequired, doc.RootElement.GetProperty("code").GetString());
            }

            // 5. Stale expectedUpdatedAt returns 409 Conflict over HTTP
            var staleResp = await client.PutAsJsonAsync(
                $"/api/v1/staff/members/{SuperAdminStaffId}/access",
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
                Assert.Equal(StaffErrors.StaffUpdateAccessConcurrencyConflict, doc.RootElement.GetProperty("code").GetString());
            }

            // 6. Protected status guard (PATCH /status -> 403) and non-locked unlock guard (POST /unlock -> 409)
            var patchReq = new HttpRequestMessage(HttpMethod.Patch, $"/api/v1/staff/members/{SuperAdminStaffId}/status")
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
                $"/api/v1/staff/members/{SuperAdminStaffId}/unlock",
                new
                {
                    expectedUpdatedAt = DateTimeOffset.Parse(rootUpdatedAt),
                    auditReason = "HTTP unlock guard test"
                },
                ct);
            Assert.Equal(HttpStatusCode.Conflict, unlockGuardResp.StatusCode);

            // 7. Create invalid payload returns 400 BadRequest without touching DB sequence
            var invalidCreateResp = await client.PostAsJsonAsync(
                "/api/v1/staff/members",
                new
                {
                    fullNameAr = "",
                    fullNameEn = "",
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

    [Fact]
    public async Task StaffAuth_HybridRefreshRotation_ReuseDetection_And_MobileBodyFlow_WorkEndToEnd()
    {
        var ct = TestContext.Current.CancellationToken;
        var (app, _, _) = await StartTestServerAsync(ct);

        var handler = new HttpClientHandler { UseCookies = false };
        var client = new HttpClient(handler)
        {
            BaseAddress = app.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()?.Addresses.Select(a => new Uri(a)).First()
        };

        Guid? createdWebFamilyStaffId = null;
        string? rawWebToken1 = null;
        string? rawMobileToken1 = null;

        try
        {
            using (var scope = app.Services.CreateScope())
            {
                var rtRepo = scope.ServiceProvider.GetRequiredService<IStaffRefreshTokenRepository>();
                var now = DateTimeOffset.UtcNow;
                var webIssued = await rtRepo.CreateAsync(
                    SuperAdminStaffId,
                    new StaffRefreshMetadata("WEB", null, "127.0.0.1", "IntegrationTest"),
                    now.AddHours(2),
                    now,
                    ct);
                rawWebToken1 = webIssued.RawToken;

                var mobileIssued = await rtRepo.CreateAsync(
                    SuperAdminStaffId,
                    new StaffRefreshMetadata("MOBILE_ANDROID", "integration-test-device-1", "127.0.0.1", "FlutterTest"),
                    now.AddHours(2),
                    now,
                    ct);
                rawMobileToken1 = mobileIssued.RawToken;
                createdWebFamilyStaffId = SuperAdminStaffId;
            }

            // 1. Web refresh via HttpOnly Cookie + empty body sets rotated HttpOnly cookie and omits refreshToken from JSON
            using var refreshReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/staff/auth/refresh");
            refreshReq.Headers.Add("Cookie", $"{RefreshTokenCrypto.StaffCookieName}={rawWebToken1}");
            using var refreshResp = await client.SendAsync(refreshReq, ct);
            Assert.Equal(HttpStatusCode.OK, refreshResp.StatusCode);

            var rotatedCookies = refreshResp.Headers.TryGetValues("Set-Cookie", out var rotValues)
                ? rotValues.ToList()
                : [];
            var secondCookie = rotatedCookies.FirstOrDefault(c => c.StartsWith($"{RefreshTokenCrypto.StaffCookieName}=", StringComparison.Ordinal));
            Assert.NotNull(secondCookie);
            Assert.Contains("httponly", secondCookie!, StringComparison.OrdinalIgnoreCase);
            var secondCookiePair = secondCookie!.Split(';')[0];
            Assert.NotEqual($"{RefreshTokenCrypto.StaffCookieName}={rawWebToken1}", secondCookiePair);

            using (var doc = JsonDocument.Parse(await refreshResp.Content.ReadAsStringAsync(ct)))
            {
                var data = doc.RootElement.GetProperty("data");
                Assert.True(data.TryGetProperty("accessToken", out var at) && !string.IsNullOrWhiteSpace(at.GetString()));
                Assert.True(!data.TryGetProperty("refreshToken", out var rt) || rt.ValueKind == JsonValueKind.Null);
            }

            // 2. Replaying the already-rotated first cookie triggers REUSE_DETECTED (401) and kills family
            using var replayReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/staff/auth/refresh");
            replayReq.Headers.Add("Cookie", $"{RefreshTokenCrypto.StaffCookieName}={rawWebToken1}");
            using var replayResp = await client.SendAsync(replayReq, ct);
            Assert.Equal(HttpStatusCode.Unauthorized, replayResp.StatusCode);

            // 3. Subsequent refresh with the second cookie also fails because entire family was revoked
            using var compromisedFamilyReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/staff/auth/refresh");
            compromisedFamilyReq.Headers.Add("Cookie", secondCookiePair);
            using var compromisedFamilyResp = await client.SendAsync(compromisedFamilyReq, ct);
            Assert.Equal(HttpStatusCode.Unauthorized, compromisedFamilyResp.StatusCode);

            // 4. Mobile flow with X-Client-Platform: MOBILE_ANDROID returns rotated refreshToken in JSON body
            using var mobileRefreshReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/staff/auth/refresh")
            {
                Content = JsonContent.Create(new { refreshToken = rawMobileToken1 })
            };
            mobileRefreshReq.Headers.Add(RefreshTokenCrypto.ClientPlatformHeader, "MOBILE_ANDROID");
            using var mobileRefreshResp = await client.SendAsync(mobileRefreshReq, ct);
            Assert.Equal(HttpStatusCode.OK, mobileRefreshResp.StatusCode);

            string rotatedMobileRt;
            using (var rotMobileDoc = JsonDocument.Parse(await mobileRefreshResp.Content.ReadAsStringAsync(ct)))
            {
                rotatedMobileRt = rotMobileDoc.RootElement.GetProperty("data").GetProperty("refreshToken").GetString()!;
                Assert.False(string.IsNullOrWhiteSpace(rotatedMobileRt));
                Assert.NotEqual(rawMobileToken1, rotatedMobileRt);
            }

            // 5. Logout revokes mobile token family cleanly
            using var mobileLogoutReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/staff/auth/logout")
            {
                Content = JsonContent.Create(new { refreshToken = rotatedMobileRt })
            };
            mobileLogoutReq.Headers.Add(RefreshTokenCrypto.ClientPlatformHeader, "MOBILE_ANDROID");
            using var mobileLogoutResp = await client.SendAsync(mobileLogoutReq, ct);
            Assert.Equal(HttpStatusCode.OK, mobileLogoutResp.StatusCode);

            using var afterLogoutReq = new HttpRequestMessage(HttpMethod.Post, "/api/v1/staff/auth/refresh")
            {
                Content = JsonContent.Create(new { refreshToken = rotatedMobileRt })
            };
            afterLogoutReq.Headers.Add(RefreshTokenCrypto.ClientPlatformHeader, "MOBILE_ANDROID");
            using var afterLogoutResp = await client.SendAsync(afterLogoutReq, ct);
            Assert.Equal(HttpStatusCode.Unauthorized, afterLogoutResp.StatusCode);
        }
        finally
        {
            if (createdWebFamilyStaffId.HasValue)
            {
                using var cleanupScope = app.Services.CreateScope();
                var db = cleanupScope.ServiceProvider.GetRequiredService<Hamoola.Modules.Staff.Infrastructure.Persistence.StaffDbContext>();
                var hashes = new List<string>();
                if (!string.IsNullOrWhiteSpace(rawWebToken1)) hashes.Add(RefreshTokenCrypto.HashToken(rawWebToken1));
                if (!string.IsNullOrWhiteSpace(rawMobileToken1)) hashes.Add(RefreshTokenCrypto.HashToken(rawMobileToken1));
                if (hashes.Count > 0)
                {
                    await db.Database.ExecuteSqlInterpolatedAsync(
                        $"DELETE FROM staff.refresh_tokens WHERE client_ip = '127.0.0.1' AND user_agent IN ('IntegrationTest', 'FlutterTest')",
                        CancellationToken.None);
                }
            }
            client.Dispose();
            await app.StopAsync(CancellationToken.None);
            await app.DisposeAsync();
        }
    }

    [Fact]
    public async Task StaffDirectorySearch_WildcardCharacters_AreEscapedLiterally()
    {
        var ct = TestContext.Current.CancellationToken;
        var (app, client, adminJwt) = await StartTestServerAsync(ct);

        try
        {
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);

            var allResp = await client.GetAsync("/api/v1/staff/members", ct);
            Assert.Equal(HttpStatusCode.OK, allResp.StatusCode);
            int unfilteredCount;
            using (var allDoc = JsonDocument.Parse(await allResp.Content.ReadAsStringAsync(ct)))
            {
                unfilteredCount = allDoc.RootElement.GetProperty("data").GetProperty("pagination").GetProperty("totalCount").GetInt32();
                Assert.True(unfilteredCount >= 1);
            }

            foreach (var query in new[] { "%25", "_" })
            {
                var searchResp = await client.GetAsync($"/api/v1/staff/members?search={query}", ct);
                Assert.Equal(HttpStatusCode.OK, searchResp.StatusCode);

                using var doc = JsonDocument.Parse(await searchResp.Content.ReadAsStringAsync(ct));
                var data = doc.RootElement.GetProperty("data");
                var items = data.GetProperty("items");
                var totalCount = data.GetProperty("pagination").GetProperty("totalCount").GetInt32();

                Assert.True(totalCount < unfilteredCount);
                Assert.Equal(0, items.GetArrayLength());
                Assert.Equal(0, totalCount);
                Assert.Equal(0, data.GetProperty("statusCounts").GetProperty("all").GetInt32());
            }
        }
        finally
        {
            client.Dispose();
            await app.StopAsync(CancellationToken.None);
            await app.DisposeAsync();
        }
    }

    [Fact]
    public async Task UpdatePermission_EnforcesRowVersion_And_RevokesAffectedNonSuperAdminRefreshTokens()
    {
        var ct = TestContext.Current.CancellationToken;
        var (app, client, adminJwt) = await StartTestServerAsync(ct);

        Guid? createdStaffId = null;
        string? affectedTokenHash = null;
        string? superAdminTokenHash = null;
        string? originalNameAr = null;
        string? originalNameEn = null;
        string? originalDept = null;
        bool originalIsActive = true;
        string? latestRowVersion = null;

        try
        {
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);

            // 1. Read permissions catalog and capture rowVersion
            var catalogResp = await client.GetAsync("/api/v1/staff/permissions", ct);
            Assert.Equal(HttpStatusCode.OK, catalogResp.StatusCode);

            using (var catalogDoc = JsonDocument.Parse(await catalogResp.Content.ReadAsStringAsync(ct)))
            {
                var perm = catalogDoc.RootElement
                    .GetProperty("data")
                    .GetProperty("permissions")
                    .EnumerateArray()
                    .First(p => p.GetProperty("code").GetString() == "verification.view");

                originalNameAr = perm.GetProperty("nameAr").GetString()!;
                originalNameEn = perm.GetProperty("nameEn").GetString()!;
                originalDept = perm.GetProperty("departmentCode").GetString()!;
                originalIsActive = perm.GetProperty("isActive").GetBoolean();
                latestRowVersion = perm.GetProperty("rowVersion").GetString();
                Assert.False(string.IsNullOrWhiteSpace(latestRowVersion));
            }

            // 2. Find default role for VERIFICATION and create a non-SUPER_ADMIN staff member holding verification.view
            var deptsResp = await client.GetAsync("/api/v1/staff/departments", ct);
            Assert.Equal(HttpStatusCode.OK, deptsResp.StatusCode);
            string verificationDefaultRole;
            using (var deptsDoc = JsonDocument.Parse(await deptsResp.Content.ReadAsStringAsync(ct)))
            {
                verificationDefaultRole = deptsDoc.RootElement
                    .GetProperty("data")
                    .EnumerateArray()
                    .First(d => d.GetProperty("code").GetString() == "VERIFICATION")
                    .GetProperty("defaultRoleCode")
                    .GetString()!;
            }

            var createResp = await client.PostAsJsonAsync(
                "/api/v1/staff/members",
                new
                {
                    fullNameAr = "موظف اختبار إلغاء الجلسة",
                    fullNameEn = "Permission Revoke Test Staff",
                    email = $"perm.revoke.{Guid.NewGuid():N}@hamoola.com",
                    departmentCode = "VERIFICATION",
                    initialPassword = "StrongPass#2026",
                    roleCodes = new[] { verificationDefaultRole },
                    directPermissionCodes = new[] { "verification.view" },
                    auditReason = "Permission revocation integration test"
                },
                ct);
            Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);

            using (var createDoc = JsonDocument.Parse(await createResp.Content.ReadAsStringAsync(ct)))
            {
                createdStaffId = createDoc.RootElement.GetProperty("data").GetProperty("id").GetGuid();
            }

            // 3. Issue active refresh tokens for both the affected staff member and SUPER_ADMIN
            using (var scope = app.Services.CreateScope())
            {
                var rtRepo = scope.ServiceProvider.GetRequiredService<IStaffRefreshTokenRepository>();
                var now = DateTimeOffset.UtcNow;

                var affectedIssued = await rtRepo.CreateAsync(
                    createdStaffId.Value,
                    new StaffRefreshMetadata("WEB", null, "127.0.0.1", "PermRevokeTest"),
                    now.AddHours(2),
                    now,
                    ct);
                affectedTokenHash = RefreshTokenCrypto.HashToken(affectedIssued.RawToken);

                var superAdminIssued = await rtRepo.CreateAsync(
                    SuperAdminStaffId,
                    new StaffRefreshMetadata("WEB", null, "127.0.0.1", "PermRevokeTest"),
                    now.AddHours(2),
                    now,
                    ct);
                superAdminTokenHash = RefreshTokenCrypto.HashToken(superAdminIssued.RawToken);
            }

            // 4. Missing rowVersion returns 409 Conflict (Common.Concurrency.InvalidToken)
            using (var missingRvReq = new HttpRequestMessage(HttpMethod.Patch, "/api/v1/staff/permissions/verification.view")
            {
                Content = JsonContent.Create(new
                {
                    nameAr = originalNameAr,
                    nameEn = originalNameEn,
                    departmentCode = originalDept,
                    isActive = false
                })
            })
            {
                using var missingRvResp = await client.SendAsync(missingRvReq, ct);
                Assert.Equal(HttpStatusCode.Conflict, missingRvResp.StatusCode);
                using var doc = JsonDocument.Parse(await missingRvResp.Content.ReadAsStringAsync(ct));
                Assert.Equal("Common.Concurrency.InvalidToken", doc.RootElement.GetProperty("code").GetString());
            }

            // 5. Stale rowVersion returns 409 Conflict (Common.Concurrency.Conflict)
            var staleRowVersion = (uint.Parse(latestRowVersion!) + 1).ToString();
            using (var staleRvReq = new HttpRequestMessage(HttpMethod.Patch, "/api/v1/staff/permissions/verification.view")
            {
                Content = JsonContent.Create(new
                {
                    nameAr = originalNameAr,
                    nameEn = originalNameEn,
                    departmentCode = originalDept,
                    isActive = false,
                    rowVersion = staleRowVersion
                })
            })
            {
                using var staleRvResp = await client.SendAsync(staleRvReq, ct);
                Assert.Equal(HttpStatusCode.Conflict, staleRvResp.StatusCode);
                using var doc = JsonDocument.Parse(await staleRvResp.Content.ReadAsStringAsync(ct));
                Assert.Equal("Common.Concurrency.Conflict", doc.RootElement.GetProperty("code").GetString());
            }

            // 6. Fresh rowVersion succeeds, returns new rowVersion, and revokes affected non-SUPER_ADMIN refresh tokens
            using (var validReq = new HttpRequestMessage(HttpMethod.Patch, "/api/v1/staff/permissions/verification.view")
            {
                Content = JsonContent.Create(new
                {
                    nameAr = originalNameAr,
                    nameEn = originalNameEn,
                    departmentCode = originalDept,
                    isActive = false,
                    rowVersion = latestRowVersion
                })
            })
            {
                using var validResp = await client.SendAsync(validReq, ct);
                Assert.Equal(HttpStatusCode.OK, validResp.StatusCode);

                using var doc = JsonDocument.Parse(await validResp.Content.ReadAsStringAsync(ct));
                var data = doc.RootElement.GetProperty("data");
                Assert.False(data.GetProperty("isActive").GetBoolean());
                var newRowVersion = data.GetProperty("rowVersion").GetString();
                Assert.False(string.IsNullOrWhiteSpace(newRowVersion));
                Assert.NotEqual(latestRowVersion, newRowVersion);
                latestRowVersion = newRowVersion;
            }

            // 7. Verify DB state: affected non-SUPER_ADMIN token revoked with PERMISSION_UPDATED; SUPER_ADMIN token untouched
            using (var verifyScope = app.Services.CreateScope())
            {
                var db = verifyScope.ServiceProvider.GetRequiredService<Hamoola.Modules.Staff.Infrastructure.Persistence.StaffDbContext>();
                var conn = db.Database.GetDbConnection();
                await conn.OpenAsync(ct);

                await using (var cmd = conn.CreateCommand())
                {
                    cmd.CommandText = "SELECT revoked_at IS NOT NULL, revoke_reason FROM staff.refresh_tokens WHERE token_hash = @h";
                    var p = cmd.CreateParameter();
                    p.ParameterName = "@h";
                    p.Value = affectedTokenHash!;
                    cmd.Parameters.Add(p);

                    await using var reader = await cmd.ExecuteReaderAsync(ct);
                    Assert.True(await reader.ReadAsync(ct));
                    Assert.True(reader.GetBoolean(0));
                    Assert.Equal("PERMISSION_UPDATED", reader.GetString(1));
                }

                await using (var cmd = conn.CreateCommand())
                {
                    cmd.CommandText = "SELECT revoked_at IS NULL FROM staff.refresh_tokens WHERE token_hash = @h";
                    var p = cmd.CreateParameter();
                    p.ParameterName = "@h";
                    p.Value = superAdminTokenHash!;
                    cmd.Parameters.Add(p);

                    var isActive = (bool)(await cmd.ExecuteScalarAsync(ct))!;
                    Assert.True(isActive);
                }
            }
        }
        finally
        {
            if (latestRowVersion is not null && originalNameAr is not null && originalNameEn is not null && originalDept is not null)
            {
                using var restoreReq = new HttpRequestMessage(HttpMethod.Patch, "/api/v1/staff/permissions/verification.view")
                {
                    Content = JsonContent.Create(new
                    {
                        nameAr = originalNameAr,
                        nameEn = originalNameEn,
                        departmentCode = originalDept,
                        isActive = originalIsActive,
                        rowVersion = latestRowVersion
                    })
                };
                await client.SendAsync(restoreReq, CancellationToken.None);
            }

            using (var cleanupScope = app.Services.CreateScope())
            {
                var db = cleanupScope.ServiceProvider.GetRequiredService<Hamoola.Modules.Staff.Infrastructure.Persistence.StaffDbContext>();
                if (!string.IsNullOrWhiteSpace(affectedTokenHash))
                {
                    await db.Database.ExecuteSqlInterpolatedAsync(
                        $"DELETE FROM staff.refresh_tokens WHERE token_hash = {affectedTokenHash}",
                        CancellationToken.None);
                }
                if (!string.IsNullOrWhiteSpace(superAdminTokenHash))
                {
                    await db.Database.ExecuteSqlInterpolatedAsync(
                        $"DELETE FROM staff.refresh_tokens WHERE token_hash = {superAdminTokenHash}",
                        CancellationToken.None);
                }
                if (createdStaffId.HasValue)
                {
                    await db.Database.ExecuteSqlInterpolatedAsync(
                        $"DELETE FROM staff.employee_permissions WHERE staff_id = {createdStaffId.Value}",
                        CancellationToken.None);
                    await db.Database.ExecuteSqlInterpolatedAsync(
                        $"DELETE FROM staff.employee_roles WHERE staff_id = {createdStaffId.Value}",
                        CancellationToken.None);
                    await db.Database.ExecuteSqlInterpolatedAsync(
                        $"DELETE FROM staff.employees WHERE id = {createdStaffId.Value}",
                        CancellationToken.None);
                    await db.Database.ExecuteSqlRawAsync(
                        """
                        SELECT setval(
                            'staff.seq_employee_code',
                            GREATEST(2, COALESCE((SELECT MAX(substring(employee_code from 9)::bigint) + 1 FROM staff.employees WHERE employee_code ~ '^HML-EMP-[0-9]+$'), 2)),
                            false);
                        """,
                        CancellationToken.None);
                }
            }

            client.Dispose();
            await app.StopAsync(CancellationToken.None);
            await app.DisposeAsync();
        }
    }
}
