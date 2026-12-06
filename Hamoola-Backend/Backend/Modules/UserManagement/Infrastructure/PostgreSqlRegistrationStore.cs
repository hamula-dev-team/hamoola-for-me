using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Hamoola.UserManagement.Infrastructure;

public sealed class PostgreSqlRegistrationStore(IServiceScopeFactory scopeFactory) : IRegistrationStore
{
    private readonly SemaphoreSlim _mutex = new(1, 1);

    public async ValueTask<IAsyncDisposable> AcquireLockAsync(CancellationToken cancellationToken)
    {
        await _mutex.WaitAsync(cancellationToken);
        return new RegistrationStoreLease(_mutex);
    }

    public async Task<RegistrationOperation?> FindByIdempotencyKeyAsync(
        Guid key,
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var entity = await db.RegistrationOperations
            .AsNoTracking()
            .Include(o => o.Process)
            .FirstOrDefaultAsync(o => o.IdempotencyKey == key && o.IdempotencyExpiresAtUtc > nowUtc, cancellationToken);

        return entity is null ? null : DetachClone(entity);
    }

    public async Task<RegistrationOperation?> FindOperationByRegistrationBindingIdAsync(
        Guid registrationBindingId,
        CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var entity = await db.RegistrationOperations
            .AsNoTracking()
            .Include(o => o.Process)
            .Where(o => o.RegistrationBindingId == registrationBindingId)
            .OrderByDescending(o => o.IdempotencyExpiresAtUtc)
            .FirstOrDefaultAsync(cancellationToken);

        return entity is null ? null : DetachClone(entity);
    }

    public async Task<RegistrationProcess?> FindProcessAsync(
        Guid registrationBindingId,
        CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var entity = await db.RegistrationProcesses
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.RegistrationBindingId == registrationBindingId, cancellationToken);

        return entity is null ? null : DetachProcessClone(entity);
    }

    public async Task CreateAsync(RegistrationOperation operation, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var bindingId = operation.Process.RegistrationBindingId;

        if (await db.RegistrationProcesses.AnyAsync(p => p.RegistrationBindingId == bindingId, cancellationToken))
        {
            throw new InvalidOperationException("A registration binding already exists.");
        }

        if (await db.RegistrationOperations.AnyAsync(o => o.IdempotencyKey == operation.IdempotencyKey, cancellationToken))
        {
            throw new InvalidOperationException("The idempotency key already exists.");
        }

        var processEntity = DetachProcessClone(operation.Process);
        var opEntity = new RegistrationOperation
        {
            IdempotencyKey = operation.IdempotencyKey,
            RequestFingerprint = operation.RequestFingerprint,
            FingerprintKeyVersion = operation.FingerprintKeyVersion,
            RegistrationBindingId = bindingId,
            Process = processEntity,
            RegistrationAccessTokenHash = operation.RegistrationAccessTokenHash.ToArray(),
            EncryptedRegistrationAccessToken = operation.EncryptedRegistrationAccessToken?.ToArray(),
            TokenEncryptionKeyVersion = operation.TokenEncryptionKeyVersion,
            EncryptedVerificationProof = operation.EncryptedVerificationProof?.ToArray(),
            ProofEncryptionKeyVersion = operation.ProofEncryptionKeyVersion,
            VerificationProofExpiresAtUtc = operation.VerificationProofExpiresAtUtc,
            RegistrationAccessTokenExpiresAtUtc = operation.RegistrationAccessTokenExpiresAtUtc,
            IdempotencyExpiresAtUtc = operation.IdempotencyExpiresAtUtc,
            MaskedPhoneNumber = operation.MaskedPhoneNumber,
            OtpExpiresAtUtc = operation.OtpExpiresAtUtc,
            ResendAvailableAtUtc = operation.ResendAvailableAtUtc,
            OtpDispatchSucceeded = operation.OtpDispatchSucceeded
        };

        db.RegistrationProcesses.Add(processEntity);
        db.RegistrationOperations.Add(opEntity);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task SaveAsync(RegistrationOperation operation, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();

        var existingOp = await db.RegistrationOperations
            .Include(o => o.Process)
            .FirstOrDefaultAsync(o => o.IdempotencyKey == operation.IdempotencyKey, cancellationToken)
            ?? await db.RegistrationOperations
                .Include(o => o.Process)
                .FirstOrDefaultAsync(o => o.RegistrationBindingId == operation.Process.RegistrationBindingId, cancellationToken);

        if (existingOp is null)
        {
            await CreateAsync(operation, cancellationToken);
            return;
        }

        existingOp.RegistrationAccessTokenHash = operation.RegistrationAccessTokenHash.ToArray();
        existingOp.EncryptedRegistrationAccessToken = operation.EncryptedRegistrationAccessToken?.ToArray();
        existingOp.TokenEncryptionKeyVersion = operation.TokenEncryptionKeyVersion;
        existingOp.EncryptedVerificationProof = operation.EncryptedVerificationProof?.ToArray();
        existingOp.ProofEncryptionKeyVersion = operation.ProofEncryptionKeyVersion;
        existingOp.VerificationProofExpiresAtUtc = operation.VerificationProofExpiresAtUtc;
        existingOp.RegistrationAccessTokenExpiresAtUtc = operation.RegistrationAccessTokenExpiresAtUtc;
        existingOp.MaskedPhoneNumber = operation.MaskedPhoneNumber;
        existingOp.OtpExpiresAtUtc = operation.OtpExpiresAtUtc;
        existingOp.ResendAvailableAtUtc = operation.ResendAvailableAtUtc;
        existingOp.OtpDispatchSucceeded = operation.OtpDispatchSucceeded;

        existingOp.Process.IdentityUserId = operation.Process.IdentityUserId;
        existingOp.Process.PhoneNumberE164 = operation.Process.PhoneNumberE164;
        existingOp.Process.Status = operation.Process.Status;
        existingOp.Process.RetryCount = operation.Process.RetryCount;
        existingOp.Process.LastError = operation.Process.LastError;
        existingOp.Process.NextRetryAtUtc = operation.Process.NextRetryAtUtc;
        existingOp.Process.UpdatedAtUtc = operation.Process.UpdatedAtUtc;

        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task<int> CleanupExpiredAsync(DateTimeOffset nowUtc, CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var expired = await db.RegistrationOperations
            .Where(o => o.IdempotencyExpiresAtUtc <= nowUtc)
            .ToListAsync(cancellationToken);

        if (expired.Count == 0)
        {
            return 0;
        }

        db.RegistrationOperations.RemoveRange(expired);
        await db.SaveChangesAsync(cancellationToken);
        return expired.Count;
    }

    public async Task<IReadOnlyList<RegistrationOperation>> GetExpiredPendingRegistrationsAsync(
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var expired = await db.RegistrationOperations
            .AsNoTracking()
            .Include(o => o.Process)
            .Where(o => o.Process.Status == RegistrationProcessStatus.PendingVerification &&
                        o.IdempotencyExpiresAtUtc <= nowUtc)
            .ToListAsync(cancellationToken);

        return expired.Select(DetachClone).ToArray();
    }

    public async Task<IReadOnlyList<RegistrationOperation>> GetPendingRetryOperationsAsync(
        DateTimeOffset nowUtc,
        CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var pending = await db.RegistrationOperations
            .AsNoTracking()
            .Include(o => o.Process)
            .Where(o => o.Process.IdentityUserId != null &&
                        (o.Process.Status == RegistrationProcessStatus.IdentityCreated ||
                         o.Process.Status == RegistrationProcessStatus.PendingProfileCreation ||
                         o.Process.Status == RegistrationProcessStatus.RetryPending) &&
                        (o.Process.NextRetryAtUtc == null || o.Process.NextRetryAtUtc <= nowUtc))
            .ToListAsync(cancellationToken);

        return pending.Select(DetachClone).ToArray();
    }

    public async Task<IReadOnlyCollection<RegistrationOperation>> GetAllOperationsAsync(CancellationToken cancellationToken = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
        var all = await db.RegistrationOperations
            .AsNoTracking()
            .Include(o => o.Process)
            .ToListAsync(cancellationToken);

        return all.Select(DetachClone).ToArray();
    }

    public IReadOnlyCollection<RegistrationOperation> GetAllOperations() =>
        GetAllOperationsAsync(CancellationToken.None).GetAwaiter().GetResult();

    private static RegistrationOperation DetachClone(RegistrationOperation source)
    {
        var process = DetachProcessClone(source.Process);
        return new RegistrationOperation
        {
            IdempotencyKey = source.IdempotencyKey,
            RequestFingerprint = source.RequestFingerprint,
            FingerprintKeyVersion = source.FingerprintKeyVersion,
            RegistrationBindingId = source.RegistrationBindingId,
            Process = process,
            RegistrationAccessTokenHash = source.RegistrationAccessTokenHash.ToArray(),
            EncryptedRegistrationAccessToken = source.EncryptedRegistrationAccessToken?.ToArray(),
            TokenEncryptionKeyVersion = source.TokenEncryptionKeyVersion,
            EncryptedVerificationProof = source.EncryptedVerificationProof?.ToArray(),
            ProofEncryptionKeyVersion = source.ProofEncryptionKeyVersion,
            VerificationProofExpiresAtUtc = source.VerificationProofExpiresAtUtc,
            RegistrationAccessTokenExpiresAtUtc = source.RegistrationAccessTokenExpiresAtUtc,
            IdempotencyExpiresAtUtc = source.IdempotencyExpiresAtUtc,
            MaskedPhoneNumber = source.MaskedPhoneNumber,
            OtpExpiresAtUtc = source.OtpExpiresAtUtc,
            ResendAvailableAtUtc = source.ResendAvailableAtUtc,
            OtpDispatchSucceeded = source.OtpDispatchSucceeded
        };
    }

    private static RegistrationProcess DetachProcessClone(RegistrationProcess source) =>
        new()
        {
            RegistrationBindingId = source.RegistrationBindingId,
            ProvisioningRequestId = source.ProvisioningRequestId,
            IdentityUserId = source.IdentityUserId,
            AccountType = source.AccountType,
            RegistrationChannel = source.RegistrationChannel,
            FullName = source.FullName,
            PhoneNumberE164 = source.PhoneNumberE164,
            Status = source.Status,
            TermsAccepted = source.TermsAccepted,
            TermsVersion = source.TermsVersion,
            TermsAcceptedAtUtc = source.TermsAcceptedAtUtc,
            RetryCount = source.RetryCount,
            LastError = source.LastError,
            NextRetryAtUtc = source.NextRetryAtUtc,
            CreatedAtUtc = source.CreatedAtUtc,
            UpdatedAtUtc = source.UpdatedAtUtc
        };
}

