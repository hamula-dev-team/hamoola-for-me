using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.TransportResources.Application.DTOs;
using Hamoola.TransportResources.Application.Interfaces;
using Hamoola.TransportResources.Domain.Enums;
using Hamoola.TransportResources.Infrastructure;
using Hamoola.TransportResources.Infrastructure.Storage;
using Hamoola.UserManagement.Application;
using Hamoola.DriverManagement.Application.DTOs;
using Hamoola.DriverManagement.Domain.Enums;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.Storage;
using Hamoola.UserManagement.Infrastructure.Workers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;
using CompleteRegistrationRequest = Hamoola.UserManagement.Application.CompleteRegistrationRequest;

namespace Hamoola.Api.IntegrationTests.Drivers;

[Collection("DatabaseCollection")]
public sealed class StorageProtectionPhase1Tests : IClassFixture<PostgreSqlHamoolaWebApplicationFactory>
{
    private readonly PostgreSqlHamoolaWebApplicationFactory _factory;
    private const string AccessTokenHeader = "X-Registration-Access-Token";

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public StorageProtectionPhase1Tests(PostgreSqlHamoolaWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private static byte[] CreateValidPngBytes()
    {
        var bytes = new byte[512];
        bytes[0] = 0x89;
        bytes[1] = 0x50;
        bytes[2] = 0x4E;
        bytes[3] = 0x47;
        return bytes;
    }

    private static byte[] CreateValidPdfBytes() =>
        Encoding.ASCII.GetBytes("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF");

    private static MultipartFormDataContent CreateUploadForm(
        string documentType,
        int expectedEditVersion,
        string fileName,
        string mediaType,
        byte[] bytes)
    {
        var form = new MultipartFormDataContent();
        var content = new ByteArrayContent(bytes);
        content.Headers.ContentType = new MediaTypeHeaderValue(mediaType);
        form.Add(content, "file", fileName);
        form.Add(new StringContent(documentType), "documentType");
        form.Add(new StringContent(expectedEditVersion.ToString()), "expectedEditVersion");
        return form;
    }

    private async Task<(HttpClient Client, Guid UserId, Guid ProfileId)> RegisterAndLoginUserAsync(
        string accountType,
        string fullName)
    {
        var anon = _factory.CreateClient();
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        const string password = "StrongPassword#2026";

        var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations")
        {
            Content = JsonContent.Create(new StartRegistrationRequest(
                Guid.NewGuid(), accountType, fullName, phone, true, "local-test-v1"))
        };
        startReq.Headers.Add("X-Hamoola-Client-Channel", "Mobile");
        var startResp = await anon.SendAsync(startReq);
        Assert.Equal(HttpStatusCode.OK, startResp.StatusCode);
        var startData = (await startResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions))!;

        var otp = _factory.LogSink.ExtractLatestDevOtp(phone);
        Assert.NotNull(otp);

        var verifyReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startData.RegistrationBindingId}/otp/verify")
        {
            Content = JsonContent.Create(new VerifyRegistrationOtpRequest(otp!))
        };
        verifyReq.Headers.Add(AccessTokenHeader, startData.RegistrationAccessToken);
        Assert.Equal(HttpStatusCode.OK, (await anon.SendAsync(verifyReq)).StatusCode);

        var completeReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{startData.RegistrationBindingId}/complete")
        {
            Content = JsonContent.Create(new CompleteRegistrationRequest(password))
        };
        completeReq.Headers.Add(AccessTokenHeader, startData.RegistrationAccessToken);
        Assert.Equal(HttpStatusCode.OK, (await anon.SendAsync(completeReq)).StatusCode);

        var loginResp = await anon.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, password));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var tokens = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;

        var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);

        using var scope = _factory.Services.CreateScope();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var profile = await userDb.UserProfiles.AsNoTracking().FirstAsync(p => p.FullName == fullName);
        return (client, profile.UserId, profile.Id);
    }

    [Fact]
    public void DiAndModuleBoundaries_RegisterProvidersAndGuards_WithoutCrossModuleAssemblyReferences()
    {
        using var scope = _factory.Services.CreateScope();

        var providers = scope.ServiceProvider.GetServices<IProtectedStoragePathProvider>().ToList();
        Assert.Contains(providers, p => p.GetType() == typeof(UserManagementProtectedStoragePathProvider));
        Assert.Contains(providers, p => p.GetType() == typeof(TransportResourcesProtectedStoragePathProvider));

        var vehicleGuard = scope.ServiceProvider.GetRequiredService<IVehicleReferenceGuard>();
        var docGuard = scope.ServiceProvider.GetRequiredService<IDocumentReferenceGuard>();
        Assert.IsType<VehicleReferenceGuard>(vehicleGuard);
        Assert.IsType<DocumentReferenceGuard>(docGuard);

        var userManagementRefs = typeof(UserManagementProtectedStoragePathProvider).Assembly.GetReferencedAssemblies();
        var transportResourcesRefs = typeof(TransportResourcesProtectedStoragePathProvider).Assembly.GetReferencedAssemblies();

        Assert.DoesNotContain(userManagementRefs, a => a.Name == "Hamoola.TransportResources");
        Assert.DoesNotContain(transportResourcesRefs, a => a.Name == "Hamoola.UserManagement");
    }

    [Fact]
    public async Task CleanupWorker_ProtectsVehicles_TransportCompany_And_HistoricalSnapshots_WhileDeletingTrueOrphans()
    {
        var (driverClient, _, profileId) = await RegisterAndLoginUserAsync("Driver", $"CleanProt Driver {Guid.NewGuid():N}");
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        // 1. Upload & submit Driver License (historical VerificationSnapshotDocument)
        Assert.Equal(HttpStatusCode.OK, (await driverClient.PutAsJsonAsync("/api/user-management/drivers/me/draft/license", new
        {
            expectedEditVersion = 1,
            licenseNumber = $"DL-PROT-{Random.Shared.Next(1000, 9999)}",
            licenseType = "HeavyTransport",
            issueDate = today.AddYears(-1).ToString("yyyy-MM-dd"),
            expiryDate = today.AddYears(4).ToString("yyyy-MM-dd"),
            issuingAuthority = "Traffic"
        })).StatusCode);

        var licVer = 2;
        foreach (var docType in new[] { "LicenseFrontImage", "LicenseBackImage" })
        {
            using var form = CreateUploadForm(docType, licVer++, $"{docType}.png", "image/png", CreateValidPngBytes());
            Assert.Equal(HttpStatusCode.Created, (await driverClient.PostAsync("/api/user-management/drivers/me/draft/license/documents", form)).StatusCode);
        }
        Assert.Equal(HttpStatusCode.OK, (await driverClient.PostAsJsonAsync(
            "/api/user-management/drivers/me/draft/license/submit",
            new { expectedEditVersion = licVer })).StatusCode);

        // 2. Create two Vehicle drafts:
        //    - Draft A: uploaded, NOT submitted yet -> protects VehicleDocuments
        //    - Draft B: uploaded AND submitted -> protects VehicleSnapshotDocuments & VehicleReferenceGuard
        var createA = await driverClient.PostAsJsonAsync("/api/transport-resources/drivers/me/vehicle-drafts", new { draftSubjectType = "VehicleIntegrated" });
        Assert.Equal(HttpStatusCode.Created, createA.StatusCode);
        var draftA = (await createA.Content.ReadFromJsonAsync<ApiResponse<VehicleDraftViewDto>>(JsonOptions))!.Data!;

        using (var formA = CreateUploadForm("VehicleFrontImage", 1, "active.png", "image/png", CreateValidPngBytes()))
        {
            Assert.Equal(HttpStatusCode.Created, (await driverClient.PostAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{draftA.DraftId}/documents", formA)).StatusCode);
        }

        var createB = await driverClient.PostAsJsonAsync("/api/transport-resources/drivers/me/vehicle-drafts", new { draftSubjectType = "VehicleIntegrated" });
        Assert.Equal(HttpStatusCode.Created, createB.StatusCode);
        var draftB = (await createB.Content.ReadFromJsonAsync<ApiResponse<VehicleDraftViewDto>>(JsonOptions))!.Data!;

        var suffix = Random.Shared.Next(100000, 999999);
        Assert.Equal(HttpStatusCode.OK, (await driverClient.PutAsJsonAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{draftB.DraftId}", new
        {
            expectedEditVersion = 1,
            vehicleType = "HeavyTruck",
            make = "Volvo",
            model = "FH",
            manufactureYear = 2022,
            plateNumber = $"PROT-{suffix}",
            chassisNumber = $"CHS-PROT-{suffix}",
            color = "White",
            bodyType = "ClosedBox",
            maxPayload = 20m,
            payloadUnit = "Ton",
            volumeCapacityCubicMeters = 60m,
            registrationCardNumber = $"REG-{suffix}",
            registrationIssuingAuthority = "Traffic",
            registrationIssueDate = today.AddMonths(-1).ToString("yyyy-MM-dd"),
            registrationExpiryDate = today.AddYears(1).ToString("yyyy-MM-dd"),
            ownershipProofType = "OwnershipDeed"
        })).StatusCode);

        var verB = 2;
        foreach (var img in new[] { "VehicleFrontImage", "VehicleBackImage", "VehicleSideImage", "VehiclePlateImage" })
        {
            using var form = CreateUploadForm(img, verB++, $"{img}.png", "image/png", CreateValidPngBytes());
            Assert.Equal(HttpStatusCode.Created, (await driverClient.PostAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{draftB.DraftId}/documents", form)).StatusCode);
        }
        foreach (var pdfDoc in new[] { "RegistrationCardFront", "RegistrationCardBack", "OwnershipProofDocument" })
        {
            using var form = CreateUploadForm(pdfDoc, verB++, $"{pdfDoc}.pdf", "application/pdf", CreateValidPdfBytes());
            Assert.Equal(HttpStatusCode.Created, (await driverClient.PostAsync($"/api/transport-resources/drivers/me/vehicle-drafts/{draftB.DraftId}/documents", form)).StatusCode);
        }

        // Verify VehicleReferenceGuard returns false BEFORE submit for Draft A & Draft B documents
        string activeVehDocPath;
        Guid draftADocId;
        string submittedVehDocPath;
        Guid submittedVehDocId;
        using (var scope = _factory.Services.CreateScope())
        {
            var trDb = scope.ServiceProvider.GetRequiredService<TransportResourcesDbContext>();
            var guard = scope.ServiceProvider.GetRequiredService<IVehicleReferenceGuard>();

            var docA = await trDb.VehicleDocuments.AsNoTracking().FirstAsync(d => d.VehicleDraftId == draftA.DraftId);
            var docB = await trDb.VehicleDocuments.AsNoTracking().FirstAsync(d => d.VehicleDraftId == draftB.DraftId && d.DocumentType == "OwnershipProofDocument");

            draftADocId = docA.Id;
            activeVehDocPath = docA.StoragePath;
            submittedVehDocId = docB.Id;
            submittedVehDocPath = docB.StoragePath;

            Assert.False(await guard.HasHistoricalReferencesAsync(activeVehDocPath));
            Assert.False(await guard.HasHistoricalReferencesByDocumentIdAsync(draftADocId));
            Assert.False(await guard.HasHistoricalReferencesAsync(submittedVehDocPath));
            Assert.False(await guard.HasHistoricalReferencesByDocumentIdAsync(submittedVehDocId));
        }

        Assert.Equal(HttpStatusCode.OK, (await driverClient.PostAsJsonAsync(
            $"/api/transport-resources/drivers/me/vehicle-drafts/{draftB.DraftId}/submit",
            new { expectedEditVersion = verB })).StatusCode);

        // Verify VehicleReferenceGuard returns true AFTER submit for Draft B, and still false for unsubmitted Draft A
        using (var scope = _factory.Services.CreateScope())
        {
            var guard = scope.ServiceProvider.GetRequiredService<IVehicleReferenceGuard>();
            Assert.False(await guard.HasHistoricalReferencesAsync(activeVehDocPath));
            Assert.False(await guard.HasHistoricalReferencesByDocumentIdAsync(draftADocId));
            Assert.True(await guard.HasHistoricalReferencesAsync(submittedVehDocPath));
            Assert.True(await guard.HasHistoricalReferencesByDocumentIdAsync(submittedVehDocId));
        }

        // 3. Verify physical files already exist on disk at the exact paths persisted by VehicleDraftService.UploadDocumentAsync
        var storage = _factory.Services.GetRequiredService<IPhysicalStorageEngine>();
        var storageOptions = _factory.Services.GetRequiredService<IOptions<PhysicalStorageOptions>>();
        var scopeFactory = _factory.Services.GetRequiredService<IServiceScopeFactory>();

        Assert.True(await storage.FileExistsAsync(activeVehDocPath));
        Assert.True(await storage.FileExistsAsync(submittedVehDocPath));

        string tcDocPath;
        await using (var s = new MemoryStream(CreateValidPngBytes()))
        {
            var t = await storage.SaveTempFileAsync(s, "tc-license.png", "image/png");
            tcDocPath = await storage.PromoteTempFileAsync(t.TempRelativePath, "TransportCompany", ".png");
        }

        using (var scope = _factory.Services.CreateScope())
        {
            var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            userDb.VerificationDocuments.Add(new Hamoola.UserManagement.Domain.Entities.VerificationDocument
            {
                Id = Guid.NewGuid(),
                OwnerUserId = Guid.NewGuid(),
                StoragePath = tcDocPath,
                OriginalFileName = "tc-license.png",
                ContentType = "image/png",
                FileSizeBytes = 512,
                Sha256Checksum = "tc-test-sha",
                CreatedAtUtc = DateTimeOffset.UtcNow
            });
            await userDb.SaveChangesAsync();
        }

        string orphanPath;
        await using (var s = new MemoryStream(CreateValidPngBytes()))
        {
            var t = await storage.SaveTempFileAsync(s, "true-orphan.png", "image/png");
            orphanPath = await storage.PromoteTempFileAsync(t.TempRelativePath, "driver", ".png");
        }

        // Age all relevant permanent files beyond 24h retention
        string licenseSnapshotPath;
        using (var scope = _factory.Services.CreateScope())
        {
            var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            licenseSnapshotPath = await userDb.VerificationSnapshotDocuments
                .AsNoTracking()
                .Where(d => d.StoragePath != string.Empty)
                .Join(userDb.VerificationSnapshots.Where(s => s.UserProfileId == profileId), d => d.SnapshotId, s => s.Id, (d, _) => d.StoragePath)
                .FirstAsync();
        }

        foreach (var path in new[] { activeVehDocPath, submittedVehDocPath, tcDocPath, licenseSnapshotPath, orphanPath })
        {
            File.SetLastWriteTimeUtc(storage.ResolveAndValidatePath(path), DateTime.UtcNow.AddDays(-5));
        }

        var cleanupWorker = new DocumentCleanupWorker(
            storage,
            storageOptions,
            NullLogger<DocumentCleanupWorker>.Instance,
            scopeFactory);

        var cleanedCount = await cleanupWorker.PerformCleanupAsync();

        Assert.True(cleanedCount >= 1);
        Assert.False(await storage.FileExistsAsync(orphanPath));
        Assert.True(await storage.FileExistsAsync(activeVehDocPath));
        Assert.True(await storage.FileExistsAsync(submittedVehDocPath));
        Assert.True(await storage.FileExistsAsync(tcDocPath));
        Assert.True(await storage.FileExistsAsync(licenseSnapshotPath));
    }

    private sealed class FailingProvider : IProtectedStoragePathProvider
    {
        public Task<IReadOnlyCollection<string>> GetProtectedPathsAsync(CancellationToken cancellationToken = default)
            => throw new InvalidOperationException("Simulated provider failure.");
    }

    [Fact]
    public async Task CleanupWorker_FailClosed_PreservesAllPermanentFiles_WhenAnyRegisteredProviderFails()
    {
        var storage = _factory.Services.GetRequiredService<IPhysicalStorageEngine>();
        var storageOptions = _factory.Services.GetRequiredService<IOptions<PhysicalStorageOptions>>();

        string orphanPath;
        await using (var s = new MemoryStream(CreateValidPngBytes()))
        {
            var t = await storage.SaveTempFileAsync(s, "failclosed-orphan.png", "image/png");
            orphanPath = await storage.PromoteTempFileAsync(t.TempRelativePath, "driver/vehicles", ".png");
            File.SetLastWriteTimeUtc(storage.ResolveAndValidatePath(orphanPath), DateTime.UtcNow.AddDays(-5));
        }

        using var realScope = _factory.Services.CreateScope();
        var realProvider = realScope.ServiceProvider.GetServices<IProtectedStoragePathProvider>().First();

        var services = new ServiceCollection();
        services.AddSingleton<IProtectedStoragePathProvider>(realProvider);
        services.AddScoped<IProtectedStoragePathProvider, FailingProvider>();
        await using var sp = services.BuildServiceProvider();

        var worker = new DocumentCleanupWorker(
            storage,
            storageOptions,
            NullLogger<DocumentCleanupWorker>.Instance,
            sp.GetRequiredService<IServiceScopeFactory>());

        var cleaned = await worker.PerformCleanupAsync();

        Assert.Equal(0, cleaned);
        Assert.True(await storage.FileExistsAsync(orphanPath));

        await storage.DeleteFileAsync(orphanPath);
    }

    [Fact]
    public async Task DiRegistration_ContainsBothStorageProviders_WithoutConflicts()
    {
        using var scope = _factory.Services.CreateScope();
        var providers = scope.ServiceProvider.GetServices<IProtectedStoragePathProvider>().ToList();

        Assert.Contains(providers, p => p is UserManagementProtectedStoragePathProvider);
        Assert.Contains(providers, p => p is TransportResourcesProtectedStoragePathProvider);
        Assert.Equal(providers.Select(p => p.GetType()).Distinct().Count(), providers.Count);

        foreach (var provider in providers)
        {
            var paths = await provider.GetProtectedPathsAsync();
            Assert.NotNull(paths);
        }
    }
}
