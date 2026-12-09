using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Hamoola.Administration.Domain.Enums;
using Hamoola.Administration.Infrastructure;
using Hamoola.Administration.Infrastructure.Services;
using Hamoola.Api.IntegrationTests.Infrastructure;
using Hamoola.BuildingBlocks.Contracts.Verification;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Identity.Application;
using Hamoola.Identity.Application.DTOs;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Hamoola.UserManagement.Infrastructure.Workers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Xunit;
using CompleteRegistrationRequest = Hamoola.UserManagement.Application.CompleteRegistrationRequest;

namespace Hamoola.Api.IntegrationTests.Phase7;

[Collection("DatabaseCollection")]
public sealed class Phase71CriticalRecoveryGapsTests : IDisposable
{
    private const string AccessTokenHeader = "X-Registration-Access-Token";
    private const string Password = "Phase71StrongPass#2026";
    private readonly string _isolatedStorageRoot = Path.Combine(
        Path.GetTempPath(),
        "HamoolaPhase71Storage_" + Guid.NewGuid().ToString("N"));

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNameCaseInsensitive = true,
        Converters = { new JsonStringEnumConverter() }
    };

    public void Dispose()
    {
        try
        {
            if (Directory.Exists(_isolatedStorageRoot))
            {
                Directory.Delete(_isolatedStorageRoot, recursive: true);
            }
        }
        catch
        {
            // Ignore transient cleanup file lock after test completion
        }
    }

    private sealed class AdjustableClock(DateTimeOffset initialUtc) : TimeProvider
    {
        private DateTimeOffset _utcNow = initialUtc;
        public override DateTimeOffset GetUtcNow() => _utcNow;
        public void Advance(TimeSpan delta) => _utcNow = _utcNow.Add(delta);
    }

    private sealed class StorageFaultState
    {
        public int FailPromoteRemaining { get; set; }
        public int SimulatePromoteDelayMs { get; set; }
        public int PromoteCalls { get; set; }
    }

    private sealed class FaultInjectingPhysicalStorageEngine(
        IPhysicalStorageEngine inner,
        StorageFaultState state) : IPhysicalStorageEngine
    {
        public Task<TempFileResult> SaveTempFileAsync(
            Stream contentStream,
            string originalFileName,
            string declaredContentType,
            CancellationToken cancellationToken = default) =>
            inner.SaveTempFileAsync(contentStream, originalFileName, declaredContentType, cancellationToken);

        public Task<TempFileResult> SaveTempFileAsync(
            Stream contentStream,
            string originalFileName,
            string declaredContentType,
            IReadOnlyCollection<string>? allowedExtensions,
            CancellationToken cancellationToken = default) =>
            inner.SaveTempFileAsync(contentStream, originalFileName, declaredContentType, allowedExtensions, cancellationToken);

        public async Task<string> PromoteTempFileAsync(
            string tempRelativePath,
            string accountType,
            string extension,
            CancellationToken cancellationToken = default)
        {
            return await PromoteTempFileToPathAsync(
                tempRelativePath,
                $"{accountType}/{DateTimeOffset.UtcNow:yyyy}/{DateTimeOffset.UtcNow:MM}/{Guid.NewGuid():N}{extension}",
                cancellationToken);
        }

        public async Task<string> PromoteTempFileToPathAsync(
            string tempRelativePath,
            string destinationRelativePath,
            CancellationToken cancellationToken = default)
        {
            if (state.SimulatePromoteDelayMs > 0)
            {
                await Task.Delay(state.SimulatePromoteDelayMs, cancellationToken);
            }

            state.PromoteCalls++;
            if (state.FailPromoteRemaining > 0)
            {
                state.FailPromoteRemaining--;
                throw new IOException("Injected transient physical storage move error during PromoteTempFileToPathAsync.");
            }

            return await inner.PromoteTempFileToPathAsync(tempRelativePath, destinationRelativePath, cancellationToken);
        }

        public Task<Stream> OpenReadStreamAsync(string relativePath, CancellationToken cancellationToken = default) =>
            inner.OpenReadStreamAsync(relativePath, cancellationToken);

        public Task<bool> DeleteFileAsync(string relativePath, CancellationToken cancellationToken = default) =>
            inner.DeleteFileAsync(relativePath, cancellationToken);

        public Task<bool> FileExistsAsync(string relativePath, CancellationToken cancellationToken = default) =>
            inner.FileExistsAsync(relativePath, cancellationToken);

        public Task<string> ComputeFileSha256Async(string relativePath, CancellationToken cancellationToken = default) =>
            inner.ComputeFileSha256Async(relativePath, cancellationToken);

        public Task<IReadOnlyList<PhysicalStorageFileInfo>> ListExpiredTempFilesAsync(TimeSpan olderThan, CancellationToken cancellationToken = default) =>
            inner.ListExpiredTempFilesAsync(olderThan, cancellationToken);

        public Task<IReadOnlyList<PhysicalStorageFileInfo>> ListPermanentFilesAsync(TimeSpan olderThan, CancellationToken cancellationToken = default) =>
            inner.ListPermanentFilesAsync(olderThan, cancellationToken);

        public string ResolveAndValidatePath(string relativePath) =>
            inner.ResolveAndValidatePath(relativePath);
    }

    private sealed class IngestionFaultState
    {
        public int FailRemaining { get; set; }
        public bool AlwaysFail { get; set; }
        public bool DeliverToAdminThenThrowTimeout { get; set; }
        public int Calls { get; set; }
    }

    private sealed class FaultInjectingCaseIngestionService(
        IVerificationCaseIngestionService inner,
        IngestionFaultState state) : IVerificationCaseIngestionService
    {
        public async Task<VerificationCaseIngestionResult> IngestCaseAsync(
            VerificationCaseIngestionRequest request,
            CancellationToken cancellationToken = default)
        {
            state.Calls++;

            if (state.DeliverToAdminThenThrowTimeout)
            {
                state.DeliverToAdminThenThrowTimeout = false;
                var created = await inner.IngestCaseAsync(request, cancellationToken);
                Assert.True(created.Succeeded);
                throw new TimeoutException("Simulated timeout after Administration committed VerificationCase before UserManagement updated IngestionStatus.");
            }

            if (state.AlwaysFail || state.FailRemaining > 0)
            {
                if (state.FailRemaining > 0)
                {
                    state.FailRemaining--;
                }

                throw new InvalidOperationException("Simulated transient CaseIngestion channel failure under AD-030.");
            }

            return await inner.IngestCaseAsync(request, cancellationToken);
        }
    }

    private PostgreSqlHamoolaWebApplicationFactory CreateIsolatedFactory(
        AdjustableClock? clock = null,
        StorageFaultState? storageFaultState = null,
        IngestionFaultState? ingestionFaultState = null,
        IReadOnlyDictionary<string, string?>? extraKeys = null)
    {
        var config = new Dictionary<string, string?>
        {
            ["Storage:RootPath"] = _isolatedStorageRoot
        };

        if (extraKeys is not null)
        {
            foreach (var kv in extraKeys)
            {
                config[kv.Key] = kv.Value;
            }
        }

        return new PostgreSqlHamoolaWebApplicationFactory(config, services =>
        {
            if (clock is not null)
            {
                services.RemoveAll<TimeProvider>();
                services.AddSingleton<TimeProvider>(clock);
            }

            if (storageFaultState is not null)
            {
                services.RemoveAll<IPhysicalStorageEngine>();
                services.AddSingleton<IPhysicalStorageEngine>(sp =>
                    new FaultInjectingPhysicalStorageEngine(
                        ActivatorUtilities.CreateInstance<PhysicalStorageEngine>(sp),
                        storageFaultState));
            }

            if (ingestionFaultState is not null)
            {
                services.RemoveAll<IVerificationCaseIngestionService>();
                services.AddScoped<IVerificationCaseIngestionService>(sp =>
                    new FaultInjectingCaseIngestionService(
                        ActivatorUtilities.CreateInstance<VerificationCaseIngestionService>(sp),
                        ingestionFaultState));
            }
        });
    }

    private static byte[] CreateValidPngBytes(int size = 1024, byte salt = 0x11)
    {
        var bytes = new byte[Math.Max(size, 16)];
        byte[] header = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
        Array.Copy(header, bytes, header.Length);
        bytes[^1] = salt;
        return bytes;
    }

    private static byte[] CreateValidPdfBytes(int size = 1024)
    {
        var content = "%PDF-1.7\n1 0 obj<</Type/Catalog>>endobj\ntrailer<<>>\n%%EOF\n";
        var raw = Encoding.UTF8.GetBytes(content);
        if (raw.Length >= size) return raw;
        var padded = new byte[size];
        Array.Copy(raw, padded, raw.Length);
        return padded;
    }

    private static async Task<(HttpClient Client, Guid UserId, string Phone)> RegisterAndLoginAsync(
        PostgreSqlHamoolaWebApplicationFactory factory,
        string accountType,
        string fullName)
    {
        var anon = factory.CreateClient();
        var phone = $"+96777{Random.Shared.Next(1000000, 9999999)}";
        var channel = accountType switch { "CompanyMerchant" => "WebPlatform", "TransportOffice" or "TransportCompany" => "PartnerWeb", _ => "Mobile" };
        using var startReq = new HttpRequestMessage(HttpMethod.Post, "/api/user-management/registrations");
        startReq.Headers.Add("X-Hamoola-Client-Channel", channel);
        startReq.Content = JsonContent.Create(new StartRegistrationRequest(
            Guid.NewGuid(), accountType, fullName, phone, true, "local-test-v1"));
        var startResp = await anon.SendAsync(startReq);
        Assert.Equal(HttpStatusCode.OK, startResp.StatusCode);
        var started = (await startResp.Content.ReadFromJsonAsync<StartRegistrationResponse>(JsonOptions))!;

        var otp = factory.LogSink.ExtractLatestDevOtp(phone)!;
        var verifyReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{started.RegistrationBindingId}/otp/verify")
        {
            Content = JsonContent.Create(new VerifyRegistrationOtpRequest(otp))
        };
        verifyReq.Headers.Add(AccessTokenHeader, started.RegistrationAccessToken);
        Assert.Equal(HttpStatusCode.OK, (await anon.SendAsync(verifyReq)).StatusCode);

        var completeReq = new HttpRequestMessage(
            HttpMethod.Post, $"/api/user-management/registrations/{started.RegistrationBindingId}/complete")
        {
            Content = JsonContent.Create(new CompleteRegistrationRequest(Password))
        };
        completeReq.Headers.Add(AccessTokenHeader, started.RegistrationAccessToken);
        var compResp = await anon.SendAsync(completeReq);
        Assert.Equal(HttpStatusCode.OK, compResp.StatusCode);
        var compData = (await compResp.Content.ReadFromJsonAsync<CompleteRegistrationResponse>(JsonOptions))!;

        var loginResp = await anon.PostAsJsonAsync("/api/identity/auth/login", new LoginRequest(phone, Password));
        Assert.Equal(HttpStatusCode.OK, loginResp.StatusCode);
        var tokens = (await loginResp.Content.ReadFromJsonAsync<ApiResponse<TokenPairResponse>>(JsonOptions))!.Data!;

        var client = factory.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens.AccessToken);
        return (client, compData.IdentityUserId!.Value, phone);
    }

    private static async Task<int> FillDraftForAccountTypeAsync(
        HttpClient client,
        string accountType,
        string fullName)
    {
        var identityResp = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = 1,
            firstName = fullName,
            fatherName = "Ali",
            grandfatherName = "Saleh",
            familyName = "Gap",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = $"NAT-{Random.Shared.Next(10000000, 99999999)}",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1990-05-15"
        });
        Assert.Equal(HttpStatusCode.OK, identityResp.StatusCode);
        var version = (await identityResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!.EditVersion;

        Dictionary<string, object?>? specializedData = accountType switch
        {
            "IndividualMerchant" => new Dictionary<string, object?>
            {
                ["companyName"] = fullName,
                ["commercialRegisterNumber"] = "CR-998877",
                ["taxNumber"] = "TAX-112233"
            },
            "Driver" => new Dictionary<string, object?>
            {
                ["licenseNumber"] = "DL-77889900",
                ["licenseCategory"] = "HeavyTransport"
            },
            "TransportOffice" => new Dictionary<string, object?>
            {
                ["officeName"] = fullName,
                ["permitNumber"] = "PERMIT-990011"
            },
            "TransportCompany" => new Dictionary<string, object?>
            {
                ["companyName"] = fullName,
                ["commercialRegisterNumber"] = "CR-445566",
                ["fleetCapacity"] = 35
            },
            _ => null
        };

        if (specializedData is not null)
        {
            var specResp = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/specialized", new
            {
                expectedEditVersion = version,
                specializedData
            });
            Assert.Equal(HttpStatusCode.OK, specResp.StatusCode);
            version = (await specResp.Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!.EditVersion;
        }

        var requiredDocs = accountType switch
        {
            "IndividualMerchant" => new[] { ("PersonalPhoto", false), ("IdentityFront", false), ("IdentityBack", false), ("IdentitySelfie", false), ("CommercialRegistryPdf", true) },
            "TransportOffice" or "TransportCompany" => new[] { ("PersonalPhoto", false), ("IdentityFront", false), ("IdentityBack", false), ("IdentitySelfie", false), ("CommercialRegistryPdf", true), ("TransportAuthorityLicensePdf", true) },
            _ => new[] { ("PersonalPhoto", false), ("IdentityFront", false), ("IdentityBack", false), ("IdentitySelfie", false) }
        };

        foreach (var (docType, isPdf) in requiredDocs)
        {
            using var form = new MultipartFormDataContent();
            var bytes = isPdf ? CreateValidPdfBytes(1200) : CreateValidPngBytes(1024);
            using var file = new ByteArrayContent(bytes);
            file.Headers.ContentType = new MediaTypeHeaderValue(isPdf ? "application/pdf" : "image/png");
            form.Add(file, "file", $"{docType}.{(isPdf ? "pdf" : "png")}");
            form.Add(new StringContent(docType), "documentType");
            form.Add(new StringContent(version.ToString()), "expectedEditVersion");

            var upResp = await client.PostAsync("/api/user-management/profiles/me/draft/documents", form);
            Assert.Equal(HttpStatusCode.Created, upResp.StatusCode);
            version++;
        }

        return version;
    }

    // ==================== TRACK A: AD-020 DURABLE UPLOAD LIFECYCLE ====================

    [Fact]
    public async Task TrackA_01_HappyPath_TransitionsThroughCompleted_AndStreamsVerifiedFile()
    {
        await using var factory = CreateIsolatedFactory();
        var (client, userId, _) = await RegisterAndLoginAsync(factory, "Customer", "TrackA Happy User");

        var png = CreateValidPngBytes(2048, 0x42);
        var expectedSha = Convert.ToHexString(SHA256.HashData(png)).ToLowerInvariant();

        using var form = new MultipartFormDataContent();
        using var file = new ByteArrayContent(png);
        file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        form.Add(file, "file", "front.png");
        form.Add(new StringContent("IdentityFront"), "documentType");
        form.Add(new StringContent("1"), "expectedEditVersion");

        var upResp = await client.PostAsync("/api/user-management/profiles/me/draft/documents", form);
        Assert.Equal(HttpStatusCode.Created, upResp.StatusCode);
        var docDto = (await upResp.Content.ReadFromJsonAsync<ApiResponse<DraftDocumentViewDto>>(JsonOptions))!.Data!;

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var storage = scope.ServiceProvider.GetRequiredService<IPhysicalStorageEngine>();

        var op = await db.DocumentUploadOperations.AsNoTracking()
            .FirstAsync(o => o.UserId == userId && o.TargetDocumentId == docDto.DocumentId);
        Assert.Equal(DocumentUploadStatus.Completed, op.Status);
        Assert.NotNull(op.CompletedAtUtc);
        Assert.Equal(expectedSha, op.Sha256Hash);
        Assert.False(string.IsNullOrWhiteSpace(op.TempRelativePath));
        Assert.False(await storage.FileExistsAsync(op.TempRelativePath!));
        Assert.True(await storage.FileExistsAsync(op.PermanentRelativePath!));

        var savedDoc = await db.ProfileDocuments.AsNoTracking().FirstAsync(d => d.Id == docDto.DocumentId);
        Assert.Equal("Uploaded", savedDoc.DocumentStatus);

        var streamResp = await client.GetAsync($"/api/user-management/profiles/me/draft/documents/{docDto.DocumentId}/stream");
        Assert.Equal(HttpStatusCode.OK, streamResp.StatusCode);
        var streamedBytes = await streamResp.Content.ReadAsByteArrayAsync();
        Assert.Equal(expectedSha, Convert.ToHexString(SHA256.HashData(streamedBytes)).ToLowerInvariant());
    }

    [Fact]
    public async Task TrackA_02_StagingValidationFailure_TransitionsToCompensated_WithZeroResidualFiles()
    {
        await using var factory = CreateIsolatedFactory();
        var (client, userId, _) = await RegisterAndLoginAsync(factory, "Customer", "TrackA ValidationFail User");

        // Spoofed Windows PE executable bytes pretending to be image/png
        byte[] maliciousExe = [0x4D, 0x5A, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00];
        using var form = new MultipartFormDataContent();
        using var file = new ByteArrayContent(maliciousExe);
        file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
        form.Add(file, "file", "fake.png");
        form.Add(new StringContent("IdentityFront"), "documentType");
        form.Add(new StringContent("1"), "expectedEditVersion");

        var upResp = await client.PostAsync("/api/user-management/profiles/me/draft/documents", form);
        Assert.Equal(HttpStatusCode.BadRequest, upResp.StatusCode);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var storage = scope.ServiceProvider.GetRequiredService<IPhysicalStorageEngine>();

        var op = await db.DocumentUploadOperations.AsNoTracking().SingleAsync(o => o.UserId == userId);
        Assert.Equal(DocumentUploadStatus.Compensated, op.Status);
        Assert.True(op.IsPermanentFailure);
        Assert.Equal("STAGING_VALIDATION_FAILED", op.FailureReason);
        Assert.NotNull(op.CompensatedAtUtc);
        Assert.Empty(await db.ProfileDocuments.AsNoTracking().Where(d => d.UserProfileId == op.UserProfileId).ToListAsync());
        Assert.Empty(await storage.ListPermanentFilesAsync(TimeSpan.Zero));
    }

    [Fact]
    public async Task TrackA_03_DatabaseCommitConcurrencyConflict_CompensatesFilesStagedAndCleansTemp()
    {
        await using var factory = CreateIsolatedFactory();
        var (_, userId, _) = await RegisterAndLoginAsync(factory, "Customer", "TrackA Concurrency User");

        // Scope 1 loads draft at EditVersion = 1 before Scope 2 advances it in PostgreSQL -> triggers CommitDatabaseMetadataAsync conflict after FilesStaged!
        using (var scope1 = factory.Services.CreateScope())
        using (var scope2 = factory.Services.CreateScope())
        {
            var db1 = scope1.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var svc1 = scope1.ServiceProvider.GetRequiredService<IUserProfileDraftService>();
            var svc2 = scope2.ServiceProvider.GetRequiredService<IUserProfileDraftService>();

            var initDraft = await svc1.GetMyDraftAsync(userId);
            Assert.True(initDraft.Succeeded);
            Assert.Equal(1, initDraft.Value!.EditVersion);

            var bump = await svc2.UpdatePersonalIdentityAsync(userId, new UpdatePersonalIdentityRequest(
                1, FirstName: "TrackA", FatherName: "Concurrency", FamilyName: "Updated", NationalId: "1010101010", DateOfBirth: new DateOnly(1991, 1, 1)));
            Assert.True(bump.Succeeded);
            Assert.Equal(2, bump.Value!.EditVersion);

            // svc1's tracked UserProfileDraft still has EditVersion = 1 -> passes pre-check and stages temp, then hits EF Core DbUpdateConcurrencyException during DB commit!
            await using var stream = new MemoryStream(CreateValidPngBytes());
            var conflictRes = await svc1.UploadDraftDocumentAsync(userId, "IdentityFront", "front.png", "image/png", stream, 1);
            Assert.False(conflictRes.Succeeded);
            Assert.Equal(409, conflictRes.StatusCode);
            Assert.Equal("CONCURRENCY_CONFLICT", conflictRes.ErrorCode);
        }

        using var verifyScope = factory.Services.CreateScope();
        var db = verifyScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var storage = verifyScope.ServiceProvider.GetRequiredService<IPhysicalStorageEngine>();

        var op = await db.DocumentUploadOperations.AsNoTracking().SingleAsync(o => o.UserId == userId);
        Assert.Equal(DocumentUploadStatus.Compensated, op.Status);
        Assert.Equal("CONCURRENCY_CONFLICT", op.FailureReason);
        Assert.False(string.IsNullOrWhiteSpace(op.TempRelativePath));
        Assert.False(await storage.FileExistsAsync(op.TempRelativePath!));
        Assert.Empty(await storage.ListPermanentFilesAsync(TimeSpan.Zero));
        Assert.Empty(await db.ProfileDocuments.AsNoTracking().Where(d => d.UserProfileId == op.UserProfileId).ToListAsync());
    }

    [Fact]
    public async Task TrackA_04_TransientPromoteFailure_ExcludesPendingDocFromDraftAndReadiness_ThenWorkerRecovers()
    {
        var clock = new AdjustableClock(DateTimeOffset.UtcNow);
        var faultState = new StorageFaultState { FailPromoteRemaining = 0 };

        await using var factory = CreateIsolatedFactory(clock: clock, storageFaultState: faultState);
        var (client, userId, _) = await RegisterAndLoginAsync(factory, "Customer", "TrackA Recovery User");

        // Update identity + PersonalPhoto + IdentityBack + IdentitySelfie cleanly first
        var editResp = await client.PutAsJsonAsync("/api/user-management/profiles/me/draft/identity", new
        {
            expectedEditVersion = 1,
            firstName = "TrackA",
            fatherName = "Recovery",
            grandfatherName = "Ali",
            familyName = "User",
            identityType = "NationalIdCard",
            nationality = "Yemeni",
            nationalId = "9090909090",
            issuingAuthority = "Civil Registry",
            issueDate = "2020-01-01",
            expiryDate = "2030-01-01",
            placeOfBirth = "Sanaa",
            dateOfBirth = "1993-03-03"
        });
        Assert.Equal(HttpStatusCode.OK, editResp.StatusCode);

        var ver = 2;
        foreach (var docType in new[] { "PersonalPhoto", "IdentityBack", "IdentitySelfie" })
        {
            using var photoForm = new MultipartFormDataContent();
            using var photoFile = new ByteArrayContent(CreateValidPngBytes(1024, 0x22));
            photoFile.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            photoForm.Add(photoFile, "file", $"{docType}.png");
            photoForm.Add(new StringContent(docType), "documentType");
            photoForm.Add(new StringContent(ver.ToString()), "expectedEditVersion");
            Assert.Equal(HttpStatusCode.Created, (await client.PostAsync("/api/user-management/profiles/me/draft/documents", photoForm)).StatusCode);
            ver++;
        }

        // Now arm transient fault before uploading IdentityFront -> HTTP 500
        faultState.FailPromoteRemaining = 1;
        using (var idForm = new MultipartFormDataContent())
        {
            using var idFile = new ByteArrayContent(CreateValidPngBytes(1500, 0x33));
            idFile.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            idForm.Add(idFile, "file", "identity.png");
            idForm.Add(new StringContent("IdentityFront"), "documentType");
            idForm.Add(new StringContent(ver.ToString()), "expectedEditVersion");

            var failResp = await client.PostAsync("/api/user-management/profiles/me/draft/documents", idForm);
            Assert.Equal(HttpStatusCode.InternalServerError, failResp.StatusCode);
        }

        // PendingPromotion doc MUST NOT be exposed as active in DraftView, Readiness, or Stream
        var draftView = (await (await client.GetAsync("/api/user-management/profiles/me/draft"))
            .Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;
        Assert.Equal(3, draftView.Documents.Count); // PersonalPhoto, IdentityBack, IdentitySelfie
        Assert.DoesNotContain(draftView.Documents, d => d.DocumentType == "IdentityFront");

        var readiness = (await (await client.GetAsync("/api/user-management/profiles/me/draft/readiness"))
            .Content.ReadFromJsonAsync<ApiResponse<DraftReadinessDto>>(JsonOptions))!.Data!;
        Assert.False(readiness.IsReady);
        Assert.Contains("IdentityFront", readiness.MissingDocuments);
        Assert.NotEmpty(readiness.ValidationErrors);

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var pendingOp = await db.DocumentUploadOperations.AsNoTracking()
            .FirstAsync(o => o.UserId == userId && o.DocumentType == "IdentityFront");
        Assert.Equal(DocumentUploadStatus.DatabaseCommitted, pendingOp.Status);
        Assert.Equal(1, pendingOp.RetryCount);

        var streamUnpromoted = await client.GetAsync($"/api/user-management/profiles/me/draft/documents/{pendingOp.TargetDocumentId}/stream");
        Assert.Equal(HttpStatusCode.NotFound, streamUnpromoted.StatusCode);

        // Advance clock beyond 5s backoff and invoke DocumentUploadRecoveryWorker service
        clock.Advance(TimeSpan.FromSeconds(10));
        var recoveryService = scope.ServiceProvider.GetRequiredService<IDocumentUploadRecoveryService>();
        var processed = await recoveryService.ProcessPendingOperationsAsync();
        Assert.True(processed >= 1);

        var recoveredOp = await db.DocumentUploadOperations.AsNoTracking().FirstAsync(o => o.Id == pendingOp.Id);
        Assert.Equal(DocumentUploadStatus.Completed, recoveredOp.Status);

        var recoveredView = (await (await client.GetAsync("/api/user-management/profiles/me/draft"))
            .Content.ReadFromJsonAsync<ApiResponse<UserProfileDraftViewDto>>(JsonOptions))!.Data!;
        Assert.Equal(4, recoveredView.Documents.Count);
        Assert.Contains(recoveredView.Documents, d => d.DocumentType == "IdentityFront" && d.DocumentStatus == "Uploaded");

        var readyAfter = (await (await client.GetAsync("/api/user-management/profiles/me/draft/readiness"))
            .Content.ReadFromJsonAsync<ApiResponse<DraftReadinessDto>>(JsonOptions))!.Data!;
        Assert.True(readyAfter.IsReady);
    }

    [Fact]
    public async Task TrackA_05_CrashAfterFilesPromotedBeforeCompleted_Host2VerifiesChecksumAndCompletes()
    {
        var clock = new AdjustableClock(DateTimeOffset.UtcNow);
        Guid targetDocId;
        Guid opId;
        string permPath;

        // Host 1: Simulate crash right after physical File.Move into permanent storage and op.Status = FilesPromoted
        await using (var host1 = CreateIsolatedFactory(clock: clock))
        {
            var (_, userId, _) = await RegisterAndLoginAsync(host1, "Customer", "TrackA FilesPromoted Crash User");
            using var scope1 = host1.Services.CreateScope();
            var db1 = scope1.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var storage1 = scope1.ServiceProvider.GetRequiredService<IPhysicalStorageEngine>();
            var profile1 = await db1.UserProfiles.FirstAsync(p => p.UserId == userId);

            using var s = new MemoryStream(CreateValidPngBytes(1400, 0x55));
            var temp = await storage1.SaveTempFileAsync(s, "crashed_after_move.png", "image/png");
            permPath = $"individual/2026/07/{Guid.NewGuid():N}.png";
            await storage1.PromoteTempFileToPathAsync(temp.TempRelativePath, permPath);

            targetDocId = Guid.NewGuid();
            db1.ProfileDocuments.Add(new ProfileDocument
            {
                Id = targetDocId,
                UserProfileId = profile1.Id,
                DocumentType = "IdentityFront",
                FileName = "crashed_after_move.png",
                MimeType = temp.VerifiedMimeType,
                FileSizeBytes = temp.FileSizeBytes,
                StoragePath = permPath,
                Sha256Hash = temp.Sha256Hash,
                DocumentStatus = "PendingPromotion",
                CreatedAtUtc = clock.GetUtcNow(),
                UpdatedAtUtc = clock.GetUtcNow()
            });

            opId = Guid.NewGuid();
            db1.DocumentUploadOperations.Add(new DocumentUploadOperation
            {
                Id = opId,
                UserId = userId,
                UserProfileId = profile1.Id,
                OperationKind = "DraftUpload",
                DocumentType = "IdentityFront",
                AccountType = "individual",
                TargetDocumentId = targetDocId,
                OriginalFileName = "crashed_after_move.png",
                DeclaredContentType = "image/png",
                VerifiedMimeType = temp.VerifiedMimeType,
                VerifiedExtension = temp.VerifiedExtension,
                FileSizeBytes = temp.FileSizeBytes,
                Sha256Hash = temp.Sha256Hash,
                TempRelativePath = temp.TempRelativePath,
                PermanentRelativePath = permPath,
                Status = DocumentUploadStatus.FilesPromoted,
                LeaseOwner = "crashed-host1",
                LeaseExpiresAtUtc = clock.GetUtcNow().AddMinutes(-5), // Expired before Host 2 boots
                ConcurrencyVersion = 4,
                CreatedAtUtc = clock.GetUtcNow(),
                UpdatedAtUtc = clock.GetUtcNow()
            });
            await db1.SaveChangesAsync();
        }

        // Host 2: Fresh process recovers FilesPromoted -> Completed after SHA-256 verification (via hosted worker or explicit pass)
        await using (var host2 = CreateIsolatedFactory(clock: clock))
        {
            using var scope2 = host2.Services.CreateScope();
            var recovery = scope2.ServiceProvider.GetRequiredService<IDocumentUploadRecoveryService>();
            await recovery.ProcessPendingOperationsAsync();

            var db2 = scope2.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            DocumentUploadOperation? op2 = null;
            for (var i = 0; i < 20; i++)
            {
                op2 = await db2.DocumentUploadOperations.AsNoTracking().FirstAsync(o => o.Id == opId);
                if (op2.Status == DocumentUploadStatus.Completed) break;
                await Task.Delay(100);
            }

            var doc2 = await db2.ProfileDocuments.AsNoTracking().FirstAsync(d => d.Id == targetDocId);
            Assert.Equal(DocumentUploadStatus.Completed, op2!.Status);
            Assert.Equal("Uploaded", doc2.DocumentStatus);
        }
    }

    [Fact]
    public async Task TrackA_06_MissingTempAfterDatabaseCommitted_CompensatesSafelyAndRestoresPriorAndSnapshotDoc()
    {
        var clock = new AdjustableClock(DateTimeOffset.UtcNow);
        await using var factory = CreateIsolatedFactory(clock: clock);
        var (client, userId, _) = await RegisterAndLoginAsync(factory, "Customer", "TrackA Restore Prior User");
        var submitVer = await FillDraftForAccountTypeAsync(client, "Customer", "TrackA Restore Prior User");

        // Submit once so IdentityFront v1 is permanently referenced in VerificationSnapshotDocuments
        var subResp = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = submitVer });
        Assert.Equal(HttpStatusCode.OK, subResp.StatusCode);
        var subData = (await subResp.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var storage = scope.ServiceProvider.GetRequiredService<IPhysicalStorageEngine>();
        var profile = await db.UserProfiles.FirstAsync(p => p.UserId == userId);
        var priorDoc = await db.ProfileDocuments.FirstAsync(d => d.UserProfileId == profile.Id && d.DocumentType == "IdentityFront");

        // Reopen draft cleanly to simulate DraftReplace interrupting mid-DatabaseCommitted with missing temp file
        priorDoc.DocumentStatus = "Superseded";
        priorDoc.UpdatedAtUtc = clock.GetUtcNow();

        var newTargetDocId = Guid.NewGuid();
        db.ProfileDocuments.Add(new ProfileDocument
        {
            Id = newTargetDocId,
            UserProfileId = profile.Id,
            DocumentType = "IdentityFront",
            FileName = "lost_temp_replacement.png",
            MimeType = "image/png",
            FileSizeBytes = 1024,
            StoragePath = $"individual/2026/07/{newTargetDocId:N}.png",
            Sha256Hash = "deadbeef",
            DocumentStatus = "PendingPromotion",
            CreatedAtUtc = clock.GetUtcNow(),
            UpdatedAtUtc = clock.GetUtcNow()
        });

        var brokenOpId = Guid.NewGuid();
        db.DocumentUploadOperations.Add(new DocumentUploadOperation
        {
            Id = brokenOpId,
            UserId = userId,
            UserProfileId = profile.Id,
            OperationKind = "DraftReplace",
            DocumentType = "IdentityFront",
            AccountType = "individual",
            TargetDocumentId = newTargetDocId,
            ReplacedDocumentId = priorDoc.Id,
            ReplacedStoragePath = priorDoc.StoragePath,
            OriginalFileName = "lost_temp_replacement.png",
            DeclaredContentType = "image/png",
            VerifiedMimeType = "image/png",
            VerifiedExtension = ".png",
            FileSizeBytes = 1024,
            Sha256Hash = "deadbeef",
            TempRelativePath = "temp/nonexistent_missing_temp.tmp",
            PermanentRelativePath = $"individual/2026/07/{newTargetDocId:N}.png",
            Status = DocumentUploadStatus.DatabaseCommitted,
            LeaseOwner = null,
            LeaseExpiresAtUtc = null,
            ConcurrencyVersion = 3,
            CreatedAtUtc = clock.GetUtcNow(),
            UpdatedAtUtc = clock.GetUtcNow()
        });
        await db.SaveChangesAsync();

        // Run recovery -> detects TEMP_FILE_MISSING -> Compensated, cleans incomplete newDoc, restores priorDoc to Uploaded, keeps Snapshot intact!
        var recovery = scope.ServiceProvider.GetRequiredService<IDocumentUploadRecoveryService>();
        await recovery.ProcessPendingOperationsAsync();

        var finalOp = await db.DocumentUploadOperations.AsNoTracking().FirstAsync(o => o.Id == brokenOpId);
        Assert.Equal(DocumentUploadStatus.Compensated, finalOp.Status);
        Assert.Equal("TEMP_FILE_MISSING", finalOp.FailureReason);
        Assert.Null(await db.ProfileDocuments.AsNoTracking().FirstOrDefaultAsync(d => d.Id == newTargetDocId));

        var restoredPrior = await db.ProfileDocuments.AsNoTracking().FirstAsync(d => d.Id == priorDoc.Id);
        Assert.Equal("Uploaded", restoredPrior.DocumentStatus);
        Assert.True(await storage.FileExistsAsync(restoredPrior.StoragePath));

        var snapDocExists = await db.VerificationSnapshotDocuments.AsNoTracking()
            .AnyAsync(s => s.SnapshotId == subData.SnapshotId && s.DocumentId == priorDoc.Id);
        Assert.True(snapDocExists);
    }

    [Fact]
    public async Task TrackA_07_ConcurrentWorkersAndExpiredLeaseTakeover_AcquireExclusiveLeaseWithoutDoubleExecution()
    {
        var clock = new AdjustableClock(DateTimeOffset.UtcNow);
        var faultState = new StorageFaultState { FailPromoteRemaining = 0, SimulatePromoteDelayMs = 150 };

        Guid opId;
        await using (var host1 = CreateIsolatedFactory(clock: clock, storageFaultState: faultState))
        {
            var (client, userId, _) = await RegisterAndLoginAsync(host1, "Customer", "TrackA ConcurrentLease User");
            faultState.FailPromoteRemaining = 1;

            using var form = new MultipartFormDataContent();
            using var file = new ByteArrayContent(CreateValidPngBytes(1200, 0x66));
            file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(file, "file", "concurrent.png");
            form.Add(new StringContent("IdentityFront"), "documentType");
            form.Add(new StringContent("1"), "expectedEditVersion");

            var failResp = await client.PostAsync("/api/user-management/profiles/me/draft/documents", form);
            Assert.Equal(HttpStatusCode.InternalServerError, failResp.StatusCode);

            using var scope1 = host1.Services.CreateScope();
            var db1 = scope1.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var op1 = await db1.DocumentUploadOperations.FirstAsync(o => o.UserId == userId);
            opId = op1.Id;

            // Simulate dead worker holding an expired lease on Host 1 before shutdown
            op1.LeaseOwner = "crashed-worker-host1";
            op1.LeaseExpiresAtUtc = clock.GetUtcNow().AddMinutes(-3);
            op1.NextRetryAtUtc = clock.GetUtcNow().AddSeconds(-10);
            await db1.SaveChangesAsync();
        }

        // Boot Host 2 with same storage + DB and race two concurrent recovery workers against the expired lease!
        var host2FaultState = new StorageFaultState { FailPromoteRemaining = 0, SimulatePromoteDelayMs = 200 };
        await using (var host2 = CreateIsolatedFactory(clock: clock, storageFaultState: host2FaultState))
        {
            var workerTasks = Enumerable.Range(0, 2).Select(async _ =>
            {
                using var s = host2.Services.CreateScope();
                var svc = s.ServiceProvider.GetRequiredService<IDocumentUploadRecoveryService>();
                return await svc.ProcessPendingOperationsAsync();
            });

            await Task.WhenAll(workerTasks);

            using var verifyScope = host2.Services.CreateScope();
            var db2 = verifyScope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            DocumentUploadOperation? op2 = null;
            for (var i = 0; i < 20; i++)
            {
                op2 = await db2.DocumentUploadOperations.AsNoTracking().FirstAsync(o => o.Id == opId);
                if (op2.Status == DocumentUploadStatus.Completed) break;
                await Task.Delay(100);
            }

            Assert.Equal(1, host2FaultState.PromoteCalls); // Strictly 1 exclusive lease winner promoted!
            Assert.Equal(DocumentUploadStatus.Completed, op2!.Status);
        }
    }

    [Fact]
    public async Task TrackA_08_CleanupWorker_ProtectsRecoveryTempAndSnapshotFiles_RemovesProvenOrphansOnly()
    {
        var clock = new AdjustableClock(DateTimeOffset.UtcNow);
        await using var factory = CreateIsolatedFactory(clock: clock);
        var (client, userId, _) = await RegisterAndLoginAsync(factory, "Customer", "TrackA Cleanup Audit User");
        var ver = await FillDraftForAccountTypeAsync(client, "Customer", "TrackA Cleanup Audit User");

        var submitResp = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = ver });
        Assert.Equal(HttpStatusCode.OK, submitResp.StatusCode);
        var submitData = (await submitResp.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;

        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var storage = scope.ServiceProvider.GetRequiredService<IPhysicalStorageEngine>();
        var scopeFactory = scope.ServiceProvider.GetRequiredService<IServiceScopeFactory>();
        var storageOptions = scope.ServiceProvider.GetRequiredService<IOptions<PhysicalStorageOptions>>();

        // 1. Old historical snapshot document from this isolated submission -> MUST NOT BE DELETED
        var snapshotDoc = await db.VerificationSnapshotDocuments.AsNoTracking().FirstAsync(s => s.SnapshotId == submitData.SnapshotId);
        File.SetLastWriteTimeUtc(storage.ResolveAndValidatePath(snapshotDoc.StoragePath), DateTime.UtcNow.AddDays(-60));

        // 2. Old unreferenced orphan file in permanent storage -> MUST BE DELETED
        string provenOrphanRelative;
        await using (var s = new MemoryStream(CreateValidPngBytes(512, 0x77)))
        {
            var t = await storage.SaveTempFileAsync(s, "orphan_perm.png", "image/png");
            provenOrphanRelative = $"individual/2025/01/{Guid.NewGuid():N}.png";
            await storage.PromoteTempFileToPathAsync(t.TempRelativePath, provenOrphanRelative);
            File.SetLastWriteTimeUtc(storage.ResolveAndValidatePath(provenOrphanRelative), DateTime.UtcNow.AddDays(-45));
        }

        // 3. Old temp file referenced by active DatabaseCommitted upload operation -> MUST BE PRESERVED
        string activeRecoveryTempRelative;
        await using (var s = new MemoryStream(CreateValidPngBytes(512, 0x88)))
        {
            var t = await storage.SaveTempFileAsync(s, "active_recovery.png", "image/png");
            activeRecoveryTempRelative = t.TempRelativePath;
            File.SetLastWriteTimeUtc(storage.ResolveAndValidatePath(activeRecoveryTempRelative), DateTime.UtcNow.AddDays(-10));
        }

        var profile = await db.UserProfiles.FirstAsync(p => p.UserId == userId);
        var syntheticOpId = Guid.NewGuid();
        var syntheticTargetDocId = Guid.NewGuid();
        db.DocumentUploadOperations.Add(new DocumentUploadOperation
        {
            Id = syntheticOpId,
            UserId = userId,
            UserProfileId = profile.Id,
            OperationKind = "DraftUpload",
            DocumentType = "ExtraDoc",
            AccountType = "individual",
            TargetDocumentId = syntheticTargetDocId,
            OriginalFileName = "active_recovery.png",
            DeclaredContentType = "image/png",
            Sha256Hash = "1234",
            TempRelativePath = activeRecoveryTempRelative,
            PermanentRelativePath = $"individual/2026/01/{syntheticTargetDocId:N}.png",
            Status = DocumentUploadStatus.DatabaseCommitted,
            LeaseOwner = "active-cleanup-test",
            LeaseExpiresAtUtc = clock.GetUtcNow().AddMinutes(2),
            ConcurrencyVersion = 2,
            CreatedAtUtc = clock.GetUtcNow().AddDays(-10),
            UpdatedAtUtc = clock.GetUtcNow().AddDays(-10)
        });
        await db.SaveChangesAsync();

        // 4. Old orphan temp file not referenced anywhere -> MUST BE DELETED
        string abandonedTempRelative;
        await using (var s = new MemoryStream(CreateValidPngBytes(512, 0x99)))
        {
            var t = await storage.SaveTempFileAsync(s, "abandoned.png", "image/png");
            abandonedTempRelative = t.TempRelativePath;
            File.SetLastWriteTimeUtc(storage.ResolveAndValidatePath(abandonedTempRelative), DateTime.UtcNow.AddDays(-10));
        }

        var cleanupWorker = new DocumentCleanupWorker(
            storage,
            storageOptions,
            Microsoft.Extensions.Logging.Abstractions.NullLogger<DocumentCleanupWorker>.Instance,
            scopeFactory);

        var cleanedCount = await cleanupWorker.PerformCleanupAsync();
        Assert.True(cleanedCount >= 2);
        Assert.False(await storage.FileExistsAsync(abandonedTempRelative));
        Assert.False(await storage.FileExistsAsync(provenOrphanRelative));
        Assert.True(await storage.FileExistsAsync(activeRecoveryTempRelative));
        Assert.True(await storage.FileExistsAsync(snapshotDoc.StoragePath));

        // Cleanly conclude the synthetic recovery op so it does not linger in hamoola_dev for subsequent runs
        var syntheticOp = await db.DocumentUploadOperations.FirstAsync(o => o.Id == syntheticOpId);
        syntheticOp.Status = DocumentUploadStatus.Compensated;
        syntheticOp.IsPermanentFailure = true;
        syntheticOp.FailureReason = "TEST_CLEANUP_CONCLUDED";
        syntheticOp.LeaseOwner = null;
        syntheticOp.LeaseExpiresAtUtc = null;
        syntheticOp.CompensatedAtUtc = clock.GetUtcNow();
        await db.SaveChangesAsync();
    }

    // ==================== TRACK B: DURABLE CASE INGESTION RECOVERY (AD-030) ====================

    [Fact]
    public async Task TrackB_01_InitialIngestionFailure_PersistsRetryPending_ThenWorkerDeliversCaseToAdministration()
    {
        var clock = new AdjustableClock(DateTimeOffset.UtcNow);
        var faultState = new IngestionFaultState { FailRemaining = 1 };

        await using var factory = CreateIsolatedFactory(clock: clock, ingestionFaultState: faultState);
        var (client, userId, phone) = await RegisterAndLoginAsync(factory, "Customer", "TrackB Retry User");
        var submitVer = await FillDraftForAccountTypeAsync(client, "Customer", "TrackB Retry User");

        var subResp = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = submitVer });
        Assert.Equal(HttpStatusCode.OK, subResp.StatusCode);
        var subData = (await subResp.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;
        Assert.Equal("Submitted", subData.Status);
        Assert.Equal("RetryPending", subData.IngestionStatus);
        Assert.Null(subData.CaseId);

        using var scope = factory.Services.CreateScope();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();

        var vReq = await userDb.VerificationRequests.AsNoTracking().FirstAsync(r => r.Id == subData.RequestId);
        Assert.Equal(CaseIngestionStatus.RetryPending, vReq.IngestionStatus);
        Assert.Equal(1, vReq.IngestionAttemptCount);
        Assert.NotNull(vReq.NextIngestionRetryAtUtc);
        Assert.False(await adminDb.VerificationCases.AsNoTracking().AnyAsync(c => c.VerificationRequestId == subData.RequestId));

        // Advance past 30s backoff and run recovery worker -> delivers cleanly
        clock.Advance(TimeSpan.FromSeconds(35));
        var retrySvc = scope.ServiceProvider.GetRequiredService<IVerificationCaseIngestionRetryService>();
        var processed = await retrySvc.ProcessPendingIngestionsAsync();
        Assert.True(processed >= 1);

        var deliveredReq = await userDb.VerificationRequests.AsNoTracking().FirstAsync(r => r.Id == subData.RequestId);
        Assert.Equal(CaseIngestionStatus.Delivered, deliveredReq.IngestionStatus);
        Assert.NotNull(deliveredReq.IngestionCaseId);
        Assert.NotNull(deliveredReq.IngestionDeliveredAtUtc);
        Assert.Null(deliveredReq.LastIngestionError);

        var createdCase = await adminDb.VerificationCases.AsNoTracking().SingleAsync(c => c.VerificationRequestId == subData.RequestId);
        Assert.Equal(deliveredReq.IngestionCaseId, createdCase.Id);
        Assert.Equal(VerificationCaseStatus.Open, createdCase.Status);
        Assert.Equal(phone, createdCase.PhoneNumber);
        Assert.Equal(userId, createdCase.UserId);
    }

    [Fact]
    public async Task TrackB_02_ExhaustsBackoffRetries_ReachesFailed_ThenManualRecoverySucceeds()
    {
        var clock = new AdjustableClock(DateTimeOffset.UtcNow);
        var faultState = new IngestionFaultState { AlwaysFail = true };

        await using var factory = CreateIsolatedFactory(clock: clock, ingestionFaultState: faultState);
        var (client, _, _) = await RegisterAndLoginAsync(factory, "Customer", "TrackB Exhaustion User");
        var ver = await FillDraftForAccountTypeAsync(client, "Customer", "TrackB Exhaustion User");

        var subResp = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = ver });
        var requestId = (await subResp.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!.RequestId;

        using var scope = factory.Services.CreateScope();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var retrySvc = scope.ServiceProvider.GetRequiredService<IVerificationCaseIngestionRetryService>();

        // Schedule: [30s, 2m, 5m, 15m, 30m] after initial fail (#1) -> attempts 2, 3, 4, 5, 6 (Failed)
        TimeSpan[] expectedWait =
        [
            TimeSpan.FromSeconds(35),
            TimeSpan.FromMinutes(3),
            TimeSpan.FromMinutes(6),
            TimeSpan.FromMinutes(16),
            TimeSpan.FromMinutes(31)
        ];

        foreach (var delta in expectedWait)
        {
            clock.Advance(delta);
            var drainPasses = 0;
            while (drainPasses < 25 && await retrySvc.ProcessPendingIngestionsAsync() > 0)
            {
                drainPasses++;
            }
        }

        var failedReq = await userDb.VerificationRequests.AsNoTracking().FirstAsync(r => r.Id == requestId);
        Assert.Equal(CaseIngestionStatus.Failed, failedReq.IngestionStatus);
        Assert.Equal(6, failedReq.IngestionAttemptCount);
        Assert.Null(failedReq.NextIngestionRetryAtUtc);

        // Further automatic worker ticks must NOT hammer exhausted request
        var callsBeforeIdle = faultState.Calls;
        clock.Advance(TimeSpan.FromHours(1));
        await retrySvc.ProcessPendingIngestionsAsync();
        Assert.Equal(callsBeforeIdle, faultState.Calls);

        // Fault cleared -> explicit admin/manual retry transitions Failed -> Delivered cleanly
        faultState.AlwaysFail = false;
        var manualStatus = await retrySvc.RetryRequestIngestionAsync(requestId);
        Assert.Equal(CaseIngestionStatus.Delivered, manualStatus);

        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        Assert.Equal(1, await adminDb.VerificationCases.AsNoTracking().CountAsync(c => c.VerificationRequestId == requestId));
    }

    [Fact]
    public async Task TrackB_03_CrashAfterSubmissionBeforeIngestionUpdate_ExpiredLeaseRecoveredByHost2()
    {
        var clock = new AdjustableClock(DateTimeOffset.UtcNow);
        Guid requestId;

        // Host 1: Simulate crash during InProgress delivery (lease expires without Administration case created)
        await using (var host1 = CreateIsolatedFactory(clock: clock, ingestionFaultState: new IngestionFaultState { AlwaysFail = true }))
        {
            var (client, _, _) = await RegisterAndLoginAsync(host1, "Customer", "TrackB HostCrash User");
            var ver = await FillDraftForAccountTypeAsync(client, "Customer", "TrackB HostCrash User");
            var subResp = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = ver });
            requestId = (await subResp.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!.RequestId;

            using var scope1 = host1.Services.CreateScope();
            var db1 = scope1.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var req = await db1.VerificationRequests.FirstAsync(r => r.Id == requestId);
            req.IngestionStatus = CaseIngestionStatus.InProgress;
            req.IngestionLeaseOwner = "crashed-host1-submit";
            req.IngestionLeaseExpiresAtUtc = clock.GetUtcNow().AddSeconds(-10);
            req.NextIngestionRetryAtUtc = null;
            await db1.SaveChangesAsync();
        }

        // Host 2: Fresh process takes over expired InProgress lease and delivers cleanly
        await using (var host2 = CreateIsolatedFactory(clock: clock))
        {
            using var scope2 = host2.Services.CreateScope();
            var retrySvc = scope2.ServiceProvider.GetRequiredService<IVerificationCaseIngestionRetryService>();
            await retrySvc.ProcessPendingIngestionsAsync();

            var userDb2 = scope2.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            var adminDb2 = scope2.ServiceProvider.GetRequiredService<AdministrationDbContext>();

            VerificationRequest? delivered = null;
            for (var i = 0; i < 20; i++)
            {
                delivered = await userDb2.VerificationRequests.AsNoTracking().FirstAsync(r => r.Id == requestId);
                if (delivered.IngestionStatus == CaseIngestionStatus.Delivered) break;
                await Task.Delay(100);
            }

            Assert.Equal(CaseIngestionStatus.Delivered, delivered!.IngestionStatus);
            Assert.Equal(1, await adminDb2.VerificationCases.AsNoTracking().CountAsync(c => c.VerificationRequestId == requestId));
        }
    }

    [Fact]
    public async Task TrackB_04_TimeoutAfterAdminCreatedCaseBeforeUserMgmtUpdate_IdempotentReplayAvoidsDuplicates()
    {
        var clock = new AdjustableClock(DateTimeOffset.UtcNow);
        var faultState = new IngestionFaultState { DeliverToAdminThenThrowTimeout = true };

        await using var factory = CreateIsolatedFactory(clock: clock, ingestionFaultState: faultState);
        var (client, _, _) = await RegisterAndLoginAsync(factory, "Customer", "TrackB Replay User");
        var ver = await FillDraftForAccountTypeAsync(client, "Customer", "TrackB Replay User");

        var subResp = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = ver });
        Assert.Equal(HttpStatusCode.OK, subResp.StatusCode);
        var subData = (await subResp.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;
        Assert.Equal("RetryPending", subData.IngestionStatus);

        using var scope = factory.Services.CreateScope();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        // Administration already committed the VerificationCase before the timeout occurred!
        var existingCase = await adminDb.VerificationCases.AsNoTracking().SingleAsync(c => c.VerificationRequestId == subData.RequestId);

        // Worker replays idempotently after 30s -> ZERO duplicate cases + Delivered matches existing CaseId!
        clock.Advance(TimeSpan.FromSeconds(35));
        var retrySvc = scope.ServiceProvider.GetRequiredService<IVerificationCaseIngestionRetryService>();
        await retrySvc.ProcessPendingIngestionsAsync();

        Assert.Equal(1, await adminDb.VerificationCases.AsNoTracking().CountAsync(c => c.VerificationRequestId == subData.RequestId));
        var reqAfter = await userDb.VerificationRequests.AsNoTracking().FirstAsync(r => r.Id == subData.RequestId);
        Assert.Equal(CaseIngestionStatus.Delivered, reqAfter.IngestionStatus);
        Assert.Equal(existingCase.Id, reqAfter.IngestionCaseId);
    }

    [Fact]
    public async Task TrackB_05_ConcurrentIngestionRetryWorkers_ExclusiveLease_CreateSingleCase()
    {
        var clock = new AdjustableClock(DateTimeOffset.UtcNow);
        var faultState = new IngestionFaultState { FailRemaining = 1 };

        await using var factory = CreateIsolatedFactory(clock: clock, ingestionFaultState: faultState);
        var (client, _, _) = await RegisterAndLoginAsync(factory, "Customer", "TrackB ConcurrentWorker User");
        var ver = await FillDraftForAccountTypeAsync(client, "Customer", "TrackB ConcurrentWorker User");

        var subResp = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = ver });
        var requestId = (await subResp.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!.RequestId;

        clock.Advance(TimeSpan.FromSeconds(35));

        var parallelRuns = await Task.WhenAll(Enumerable.Range(0, 4).Select(async _ =>
        {
            using var s = factory.Services.CreateScope();
            var worker = s.ServiceProvider.GetRequiredService<IVerificationCaseIngestionRetryService>();
            return await worker.ProcessPendingIngestionsAsync();
        }));

        Assert.True(parallelRuns.Sum() >= 1);

        using var scope = factory.Services.CreateScope();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        Assert.Equal(1, await adminDb.VerificationCases.AsNoTracking().CountAsync(c => c.VerificationRequestId == requestId));
        var finalReq = await userDb.VerificationRequests.AsNoTracking().FirstAsync(r => r.Id == requestId);
        Assert.Equal(CaseIngestionStatus.Delivered, finalReq.IngestionStatus);
    }

    [Theory]
    [InlineData("Customer")]
    [InlineData("IndividualMerchant")]
    [InlineData("Driver")]
    [InlineData("TransportOffice")]
    [InlineData("TransportCompany")]
    public async Task TrackB_06_AllFiveAccountTypes_SubmitAndRecoverIntoAdministrationOpenWithoutSnapshotMutation(string accountType)
    {
        var clock = new AdjustableClock(DateTimeOffset.UtcNow);
        var faultState = new IngestionFaultState { FailRemaining = 1 };

        await using var factory = CreateIsolatedFactory(clock: clock, ingestionFaultState: faultState);
        var (client, userId, phone) = await RegisterAndLoginAsync(factory, accountType, $"Recovery {accountType} Entity");
        var ver = await FillDraftForAccountTypeAsync(client, accountType, $"Recovery {accountType} Entity");

        var subResp = await client.PostAsJsonAsync("/api/user-management/profiles/me/draft/submit", new { expectedEditVersion = ver });
        Assert.Equal(HttpStatusCode.OK, subResp.StatusCode);
        var subData = (await subResp.Content.ReadFromJsonAsync<ApiResponse<SubmitDraftResponse>>(JsonOptions))!.Data!;
        Assert.Equal("RetryPending", subData.IngestionStatus);

        clock.Advance(TimeSpan.FromSeconds(35));

        using var scope = factory.Services.CreateScope();
        var retrySvc = scope.ServiceProvider.GetRequiredService<IVerificationCaseIngestionRetryService>();
        await retrySvc.ProcessPendingIngestionsAsync();

        var userDb = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var adminDb = scope.ServiceProvider.GetRequiredService<AdministrationDbContext>();
        var storage = scope.ServiceProvider.GetRequiredService<IPhysicalStorageEngine>();

        var vReq = await userDb.VerificationRequests.AsNoTracking().FirstAsync(r => r.Id == subData.RequestId);
        var vCase = await adminDb.VerificationCases.AsNoTracking().SingleAsync(c => c.VerificationRequestId == subData.RequestId);
        var snap = await userDb.VerificationSnapshots.AsNoTracking().FirstAsync(s => s.Id == subData.SnapshotId);
        var snapDocs = await userDb.VerificationSnapshotDocuments.AsNoTracking().Where(d => d.SnapshotId == snap.Id).ToListAsync();

        Assert.Equal(CaseIngestionStatus.Delivered, vReq.IngestionStatus);
        Assert.Equal(vCase.Id, vReq.IngestionCaseId);
        Assert.Equal(VerificationCaseStatus.Open, vCase.Status);
        Assert.Equal(accountType, vCase.AccountType);
        Assert.Equal(phone, vCase.PhoneNumber);
        Assert.Equal(userId, vCase.UserId);
        Assert.Equal(snap.Id, vCase.SnapshotId);
        Assert.NotEmpty(snapDocs);
        foreach (var doc in snapDocs)
        {
            Assert.True(await storage.FileExistsAsync(doc.StoragePath));
        }
    }
}
