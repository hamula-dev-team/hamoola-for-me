using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Hamoola.Administration.Infrastructure;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace Hamoola.Api.IntegrationTests.TransportCompanies;

[Collection("DatabaseCollection")]
public sealed class TransportCompanyOutboxIntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;

    public TransportCompanyOutboxIntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task Scenario38_GovernanceAndDecisions_RecordStructuredAuditLogs()
    {
        using var scope = _factory.Services.CreateScope();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();

        var adminClient = _factory.CreateClient();
        var adminLoginResp = await adminClient.PostAsJsonAsync("/api/identity/auth/admin/login", new
        {
            phoneNumber = "+967770000002",
            password = "SuperAdminDevPass123!"
        });
        Assert.Equal(HttpStatusCode.OK, adminLoginResp.StatusCode);
        var adminJwt = JsonDocument.Parse(await adminLoginResp.Content.ReadAsStringAsync()).RootElement.GetProperty("data").GetProperty("accessToken").GetString()!;
        adminClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", adminJwt);

        // Perform administrative governance action
        var profileId = Guid.NewGuid();
        using (var seedScope = _factory.Services.CreateScope())
        {
            var userDb = seedScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var userProfile = new UserProfile
            {
                Id = profileId,
                UserId = profileId,
                FullName = "Outbox Audit Test Co",
                AccountType = UserAccountType.TransportCompany,
                ProfileType = UserProfileType.TransportCompany,
                VerificationStatus = "Verified",
                IsIdentityApproved = true,
                CreatedAtUtc = DateTimeOffset.UtcNow,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            };
            userDb.UserProfiles.Add(userProfile);

            var tcProfile = new TransportCompanyProfile
            {
                UserProfileId = profileId,
                CompanyNameAr = "شركة تدقيق السجلات",
                IsFoundationApproved = true,
                AccountVerificationStatus = TransportCompanyAccountVerificationStatus.FoundationVerified,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            };
            userDb.TransportCompanyProfiles.Add(tcProfile);

            var lic = new TransportCompanyLicense
            {
                Id = Guid.NewGuid(),
                TransportCompanyProfileId = profileId,
                ActivityKind = TransportCompanyActivityKind.GeneralCargo,
                AuthorizationStatus = TransportCompanyAuthorizationStatus.Approved,
                CreatedAtUtc = DateTimeOffset.UtcNow,
                UpdatedAtUtc = DateTimeOffset.UtcNow
            };
            userDb.TransportCompanyLicenses.Add(lic);
            await userDb.SaveChangesAsync();
        }

        var govResp = await adminClient.PostAsJsonAsync(
            $"/api/administration/transport-companies/{profileId}/activities/GeneralCargo/suspend",
            new { reason = "Audit trail verification test" });

        Assert.Equal(HttpStatusCode.OK, govResp.StatusCode);

        // Verify structured audit log recorded
        var audit = await adminDb.AdminAuditLogs
            .OrderByDescending(a => a.TimestampUtc)
            .FirstOrDefaultAsync(a => a.TargetId == profileId.ToString() && a.Action == "TransportCompanyActivitySuspended");

        Assert.NotNull(audit);
        Assert.Equal("TransportCompanyActivityLicense", audit.TargetType);
        Assert.Contains("Audit trail verification test", audit.Details);
    }
}

