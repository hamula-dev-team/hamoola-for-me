using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Xunit;

namespace Hamoola.Api.IntegrationTests.TransportCompanies;

[Collection("DatabaseCollection")]
public sealed class TransportCompanyDocumentIdorIntegrationTests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;

    public TransportCompanyDocumentIdorIntegrationTests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private async Task<(HttpClient Client, Guid UserId)> RegisterCompanyClientAsync(string companyName)
    {
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        var client = _factory.CreateClient();

        // Register TransportCompany
        var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        startReq.Headers.Add("X-Hamoola-Client-Channel", "TransportCompanyWeb");
        startReq.Content = JsonContent.Create(new
        {
            idempotencyKey = Guid.NewGuid(),
            accountType = "TransportCompany",
            fullName = companyName,
            phoneNumber = phone,
            termsAccepted = true,
            termsVersion = "local-test-v1"
        });
        var startResp = await client.SendAsync(startReq);
        Assert.Equal(HttpStatusCode.OK, startResp.StatusCode);

        var startDoc = JsonDocument.Parse(await startResp.Content.ReadAsStringAsync()).RootElement;
        var bindingId = startDoc.GetProperty("registrationBindingId").GetGuid();
        var accessToken = startDoc.GetProperty("registrationAccessToken").GetString()!;

        var otp = _factory.LogSink.ExtractLatestDevOtp(phone) ?? "123456";
        var verifyReq = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{bindingId}/otp/verify");
        verifyReq.Headers.Add("X-Registration-Access-Token", accessToken);
        verifyReq.Content = JsonContent.Create(new { otp });
        var verifyResp = await client.SendAsync(verifyReq);
        Assert.Equal(HttpStatusCode.OK, verifyResp.StatusCode);

        var completeReq = new HttpRequestMessage(HttpMethod.Post, $"/api/user-management/registrations/{bindingId}/complete");
        completeReq.Headers.Add("X-Registration-Access-Token", accessToken);
        completeReq.Content = JsonContent.Create(new { password = "CompanyPass#2026!" });
        var completeResp = await client.SendAsync(completeReq);
        Assert.Equal(HttpStatusCode.OK, completeResp.StatusCode);

        var userId = JsonDocument.Parse(await completeResp.Content.ReadAsStringAsync())
            .RootElement.GetProperty("identityUserId").GetGuid();

        var loginResp = await client.PostAsJsonAsync("/api/identity/auth/login", new { phoneNumber = phone, password = "CompanyPass#2026!" });
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var loginData = JsonDocument.Parse(await loginResp.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        var jwt = loginData.GetProperty("accessToken").GetString()!;

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", jwt);
        return (client, userId);
    }

    [Fact]
    public async Task Scenario37_IDOR_Protection_UserCannotDownloadOtherCompanyDocument()
    {
        var (companyAClient, _) = await RegisterCompanyClientAsync("Company A IDOR Test");
        var (companyBClient, _) = await RegisterCompanyClientAsync("Company B IDOR Test");

        // 1. Company A uploads a document
        using var content = new MultipartFormDataContent();
        var fileContent = new ByteArrayContent([0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x37]); // %PDF-1.7
        fileContent.Headers.ContentType = new MediaTypeHeaderValue("application/pdf");
        content.Add(fileContent, "file", "cr_company_a.pdf");

        var uploadResp = await companyAClient.PostAsync("/api/user-management/transport-companies/documents/upload", content);
        Assert.True(uploadResp.StatusCode == HttpStatusCode.OK || uploadResp.StatusCode == HttpStatusCode.Created);

        var docJson = JsonDocument.Parse(await uploadResp.Content.ReadAsStringAsync()).RootElement.GetProperty("data");
        var documentId = docJson.GetProperty("id").GetGuid();

        // 2. Company A can download its own document
        var ownDownloadResp = await companyAClient.GetAsync($"/api/user-management/transport-companies/documents/{documentId}/download");
        Assert.Equal(HttpStatusCode.OK, ownDownloadResp.StatusCode);

        // 3. Company B attempts to download Company A's document -> MUST return 403 Forbidden or 404 Not Found (IDOR protected)
        var idorDownloadResp = await companyBClient.GetAsync($"/api/user-management/transport-companies/documents/{documentId}/download");
        Assert.True(idorDownloadResp.StatusCode == HttpStatusCode.Forbidden || idorDownloadResp.StatusCode == HttpStatusCode.NotFound);
    }
}
