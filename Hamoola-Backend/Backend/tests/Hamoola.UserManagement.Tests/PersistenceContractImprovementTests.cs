using System.Text;
using Hamoola.BuildingBlocks.Responses;
using Hamoola.UserManagement.Application;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure;
using Xunit;

namespace Hamoola.UserManagement.Tests;

public sealed class PersistenceContractImprovementTests
{
    [Fact]
    public async Task VerificationQueue_SupportsPagination_WithoutScanningFullTable()
    {
        var data = new InMemoryProfileData();
        var verificationStore = new InMemoryProfileVerificationStore(data);
        var userProfileStore = new InMemoryUserProfileStore(data);
        var clock = new ManualClock(DateTimeOffset.Parse("2026-11-20T12:00:00Z"));

        // Seed 5 submitted cases
        for (var i = 1; i <= 5; i++)
        {
            var userId = Guid.NewGuid();
            var profileId = Guid.NewGuid();
            var submittedAt = clock.GetUtcNow().AddMinutes(i);

            await userProfileStore.TryCreateAsync(new UserProfile
            {
                Id = profileId,
                UserId = userId,
                FullName = $"User {i}",
                AccountType = UserAccountType.Driver,
                ProfileType = UserProfileType.Driver,
                CreatedAtUtc = submittedAt,
                UpdatedAtUtc = submittedAt
            });

            var vCase = new ProfileVerificationCase
            {
                Id = Guid.NewGuid(),
                UserProfileId = profileId,
                UserId = userId,
                Status = VerificationStatus.Submitted,
                SubmissionNumber = 1,
                CreatedAtUtc = submittedAt,
                UpdatedAtUtc = submittedAt
            };
            vCase.Events.Add(new ProfileVerificationEvent(
                VerificationEventType.Submitted,
                1,
                userId,
                submittedAt,
                null,
                null));

            await verificationStore.TryCreateAsync(vCase);
        }

        // Page 1 with pageSize 2
        var page1 = await verificationStore.GetQueueAsync(VerificationStatus.Submitted, page: 1, pageSize: 2);
        Assert.Equal(5, page1.TotalCount);
        Assert.Equal(3, page1.TotalPages);
        Assert.Equal(2, page1.Items.Count);

        // Page 2 with pageSize 2
        var page2 = await verificationStore.GetQueueAsync(VerificationStatus.Submitted, page: 2, pageSize: 2);
        Assert.Equal(2, page2.Items.Count);
        Assert.NotEqual(page1.Items[0].Id, page2.Items[0].Id);

        // Page 3 with pageSize 2
        var page3 = await verificationStore.GetQueueAsync(VerificationStatus.Submitted, page: 3, pageSize: 2);
        Assert.Single(page3.Items);

        // Also test through ApplicationService GetReviewQueueAsync
        var appService = new ProfileVerificationApplicationService(
            userProfileStore,
            new InMemoryCommercialProfileStore(data),
            new InMemoryDriverProfileStore(data),
            new InMemoryProfileDocumentStore(data),
            verificationStore,
            clock);

        var queueResult = await appService.GetReviewQueueAsync(page: 1, pageSize: 2, CancellationToken.None);
        Assert.True(queueResult.Succeeded);
        Assert.Equal(5, queueResult.Value!.TotalCount);
        Assert.Equal(2, queueResult.Value.Items.Count);
        Assert.Equal("User 1", queueResult.Value.Items[0].FullName);
    }

    [Fact]
    public async Task ProfileDocumentStore_DecouplesMetadataFromBinaryContent()
    {
        var data = new InMemoryProfileData();
        var documentStore = new InMemoryProfileDocumentStore(data);
        var userId = Guid.NewGuid();
        var documentId = Guid.NewGuid();
        var binaryPayload = Encoding.UTF8.GetBytes("Pretend binary document content of significant size");

        var docRecord = new ProfileDocumentRecord
        {
            Id = documentId,
            UserId = userId,
            Type = ProfileDocumentType.PersonalPhoto,
            ContentType = "image/png",
            FileName = "photo.png",
            Content = binaryPayload,
            UploadedAtUtc = DateTimeOffset.UtcNow
        };

        var created = await documentStore.TryCreateAsync(docRecord);
        Assert.True(created);

        // FindMetadataAsync returns metadata only
        var metadata = await documentStore.FindMetadataAsync(documentId);
        Assert.NotNull(metadata);
        Assert.Equal(documentId, metadata!.Id);
        Assert.Equal(userId, metadata.UserId);
        Assert.Equal(ProfileDocumentType.PersonalPhoto, metadata.Type);
        Assert.Equal("image/png", metadata.ContentType);
        Assert.Equal("photo.png", metadata.FileName);
        Assert.Equal(binaryPayload.Length, metadata.Length);

        // FindByUserIdAsync returns collection of metadata without binary payloads
        var userDocs = await documentStore.FindByUserIdAsync(userId);
        Assert.Single(userDocs);
        Assert.Equal(metadata.Id, userDocs[0].Id);

        // GetContentAsync returns the actual binary payload
        var content = await documentStore.GetContentAsync(documentId);
        Assert.NotNull(content);
        Assert.Equal(binaryPayload, content);
    }

    [Fact]
    public async Task RegistrationStore_TargetedQueries_ReturnOnlyRelevantOperations()
    {
        var store = new InMemoryRegistrationStore();
        var now = DateTimeOffset.Parse("2026-11-20T12:00:00Z");

        // 1. Expired pending registration
        var expiredPendingBinding = Guid.NewGuid();
        var expiredPending = new RegistrationOperation
        {
            IdempotencyKey = Guid.NewGuid(),
            IdempotencyExpiresAtUtc = now.AddMinutes(-10),
            Process = new RegistrationProcess
            {
                RegistrationBindingId = expiredPendingBinding,
                ProvisioningRequestId = Guid.NewGuid(),
                Status = RegistrationProcessStatus.PendingVerification,
                FullName = "Expired Pending",
                CreatedAtUtc = now.AddMinutes(-30),
                UpdatedAtUtc = now.AddMinutes(-30)
            }
        };
        await store.CreateAsync(expiredPending);

        // 2. Active pending registration
        var activePendingBinding = Guid.NewGuid();
        var activePending = new RegistrationOperation
        {
            IdempotencyKey = Guid.NewGuid(),
            IdempotencyExpiresAtUtc = now.AddMinutes(20),
            Process = new RegistrationProcess
            {
                RegistrationBindingId = activePendingBinding,
                ProvisioningRequestId = Guid.NewGuid(),
                Status = RegistrationProcessStatus.PendingVerification,
                FullName = "Active Pending",
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            }
        };
        await store.CreateAsync(activePending);

        // 3. Due retry profile creation
        var dueRetryBinding = Guid.NewGuid();
        var dueRetry = new RegistrationOperation
        {
            IdempotencyKey = Guid.NewGuid(),
            IdempotencyExpiresAtUtc = now.AddHours(1),
            Process = new RegistrationProcess
            {
                RegistrationBindingId = dueRetryBinding,
                ProvisioningRequestId = Guid.NewGuid(),
                IdentityUserId = Guid.NewGuid(),
                Status = RegistrationProcessStatus.RetryPending,
                NextRetryAtUtc = now.AddMinutes(-1), // Due!
                FullName = "Due Retry",
                CreatedAtUtc = now.AddMinutes(-10),
                UpdatedAtUtc = now.AddMinutes(-1)
            }
        };
        await store.CreateAsync(dueRetry);

        // 4. Future retry profile creation (not yet due)
        var futureRetryBinding = Guid.NewGuid();
        var futureRetry = new RegistrationOperation
        {
            IdempotencyKey = Guid.NewGuid(),
            IdempotencyExpiresAtUtc = now.AddHours(1),
            Process = new RegistrationProcess
            {
                RegistrationBindingId = futureRetryBinding,
                ProvisioningRequestId = Guid.NewGuid(),
                IdentityUserId = Guid.NewGuid(),
                Status = RegistrationProcessStatus.RetryPending,
                NextRetryAtUtc = now.AddMinutes(5), // Future
                FullName = "Future Retry",
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            }
        };
        await store.CreateAsync(futureRetry);

        // Verify targeted expired query
        var expiredList = await store.GetExpiredPendingRegistrationsAsync(now);
        Assert.Single(expiredList);
        Assert.Equal(expiredPendingBinding, expiredList[0].Process.RegistrationBindingId);

        // Verify targeted due retries query
        var retriesList = await store.GetPendingRetryOperationsAsync(now);
        Assert.Single(retriesList);
        Assert.Equal(dueRetryBinding, retriesList[0].Process.RegistrationBindingId);

        // Verify cleanup removes expired idempotency key
        var cleanedCount = await store.CleanupExpiredAsync(now);
        Assert.Equal(1, cleanedCount);
        Assert.Null(await store.FindByIdempotencyKeyAsync(expiredPending.IdempotencyKey, now));
        Assert.NotNull(await store.FindByIdempotencyKeyAsync(activePending.IdempotencyKey, now));
    }

    private sealed class ManualClock(DateTimeOffset now) : TimeProvider
    {
        private DateTimeOffset _now = now;
        public override DateTimeOffset GetUtcNow() => _now;
        public void Advance(TimeSpan duration) => _now += duration;
    }
}

