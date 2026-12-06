using Hamoola.Identity.Application;
using Hamoola.Identity.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Hamoola.Identity.Infrastructure;

public sealed class PostgreSqlProvisioningRequestStore(IServiceScopeFactory scopeFactory) : IProvisioningRequestStore
{
    private readonly SemaphoreSlim _mutex = new(1, 1);

    public async ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken)
    {
        await _mutex.WaitAsync(cancellationToken);
        return new StoreLease(_mutex);
    }

    public async Task<ProvisioningRequestRecord?> FindAsync(Guid provisioningRequestId, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var entity = await db.ProvisioningRequests.AsNoTracking()
            .FirstOrDefaultAsync(p => p.ProvisioningRequestId == provisioningRequestId, cancellationToken);

        return entity is null ? null : MapToRecord(entity);
    }

    public async Task<bool> TryCreateAsync(ProvisioningRequestRecord record, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();
        var exists = await db.ProvisioningRequests.AnyAsync(
            p => p.ProvisioningRequestId == record.ProvisioningRequestId || p.RegistrationBindingId == record.RegistrationBindingId,
            cancellationToken);

        if (exists)
        {
            return false;
        }

        db.ProvisioningRequests.Add(new ProvisioningRequest
        {
            ProvisioningRequestId = record.ProvisioningRequestId,
            RegistrationBindingId = record.RegistrationBindingId,
            IdentityUserId = record.IdentityUserId,
            RequestFingerprint = record.RequestFingerprint,
            PhoneNumberE164 = record.PhoneNumberE164,
            CreatedAtUtc = record.CreatedAtUtc
        });

        await db.SaveChangesAsync(cancellationToken);
        return true;
    }

    private static ProvisioningRequestRecord MapToRecord(ProvisioningRequest p) =>
        new()
        {
            ProvisioningRequestId = p.ProvisioningRequestId,
            RegistrationBindingId = p.RegistrationBindingId,
            IdentityUserId = p.IdentityUserId,
            RequestFingerprint = p.RequestFingerprint,
            PhoneNumberE164 = p.PhoneNumberE164,
            CreatedAtUtc = p.CreatedAtUtc
        };

    private sealed class StoreLease(SemaphoreSlim mutex) : IAsyncDisposable
    {
        private SemaphoreSlim? _mutex = mutex;

        public ValueTask DisposeAsync()
        {
            Interlocked.Exchange(ref _mutex, null)?.Release();
            return ValueTask.CompletedTask;
        }
    }
}
