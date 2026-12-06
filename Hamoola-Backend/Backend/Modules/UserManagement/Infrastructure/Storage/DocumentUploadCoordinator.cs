using Hamoola.BuildingBlocks.Storage;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace Hamoola.UserManagement.Infrastructure.Storage;

public sealed class DocumentUploadCoordinator : IDocumentUploadRecoveryService
{
    private static readonly string[] IdentityImageAllowedExtensions = [".jpg", ".jpeg", ".png"];
    private static readonly TimeSpan ActiveLeaseDuration = TimeSpan.FromMinutes(2);
    private static readonly TimeSpan[] RetryBackoffSchedule =
    [
        TimeSpan.FromSeconds(5),
        TimeSpan.FromSeconds(30),
        TimeSpan.FromMinutes(2),
        TimeSpan.FromMinutes(5),
        TimeSpan.FromMinutes(15)
    ];

    private readonly UserManagementDbContext _dbContext;
    private readonly IPhysicalStorageEngine _storageEngine;
    private readonly IDocumentReferenceGuard _referenceGuard;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<DocumentUploadCoordinator> _logger;
    private readonly IServiceScopeFactory? _scopeFactory;

    public DocumentUploadCoordinator(
        UserManagementDbContext dbContext,
        IPhysicalStorageEngine storageEngine,
        IDocumentReferenceGuard referenceGuard,
        TimeProvider timeProvider,
        ILogger<DocumentUploadCoordinator> logger,
        IServiceScopeFactory? scopeFactory = null)
    {
        _dbContext = dbContext;
        _storageEngine = storageEngine;
        _referenceGuard = referenceGuard;
        _timeProvider = timeProvider;
        _logger = logger;
        _scopeFactory = scopeFactory;
    }

    public async Task<DraftOperationResult<(ProfileDocument Document, DocumentUploadOperation Operation)>> ExecuteUploadAsync(
        UserProfile profile,
        UserProfileDraft? draft,
        string operationKind,
        string documentType,
        string originalFileName,
        string declaredContentType,
        Stream contentStream,
        int? expectedEditVersion,
        ProfileDocument? replacedDoc,
        CancellationToken cancellationToken = default,
        DriverLicenseDraft? licenseDraft = null)
    {
        if (draft is not null && licenseDraft is not null)
        {
            throw new ArgumentException("Cannot specify both UserProfileDraft and DriverLicenseDraft for a single upload operation.", nameof(licenseDraft));
        }

        var now = _timeProvider.GetUtcNow();
        var accountTypeLower = profile.AccountType.ToString().ToLowerInvariant();
        var targetDocumentId = Guid.NewGuid();
        var leaseOwner = $"api-{Guid.NewGuid():N}";

        // 1. Initiated (Local PostgreSQL TX #1)
        var op = new DocumentUploadOperation
        {
            Id = Guid.NewGuid(),
            UserId = profile.UserId,
            UserProfileId = profile.Id,
            DraftId = draft?.Id ?? licenseDraft?.Id,
            OperationKind = operationKind,
            DocumentType = documentType.Trim(),
            AccountType = accountTypeLower,
            TargetDocumentId = targetDocumentId,
            ReplacedDocumentId = replacedDoc?.Id,
            ReplacedDocumentPreviousStatus = replacedDoc?.DocumentStatus,
            ReplacedStoragePath = replacedDoc?.StoragePath,
            OriginalFileName = originalFileName,
            DeclaredContentType = string.IsNullOrWhiteSpace(declaredContentType) ? "application/octet-stream" : declaredContentType,
            ExpectedEditVersion = expectedEditVersion,
            Status = DocumentUploadStatus.Initiated,
            LeaseOwner = leaseOwner,
            LeaseExpiresAtUtc = now + ActiveLeaseDuration,
            ConcurrencyVersion = 1,
            CreatedAtUtc = now,
            UpdatedAtUtc = now
        };

        _dbContext.DocumentUploadOperations.Add(op);
        await _dbContext.SaveChangesAsync(cancellationToken);

        // 2. Stage to temp storage & validate -> FilesStaged (FS + Local TX #2)
        TempFileResult tempResult;
        try
        {
            var allowedExtensions = GetAllowedExtensionsForDocumentType(op.DocumentType);
            tempResult = await _storageEngine.SaveTempFileAsync(
                contentStream, originalFileName, declaredContentType, allowedExtensions, cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            op.Status = DocumentUploadStatus.Failed;
            op.FailureReason = "STAGING_VALIDATION_FAILED";
            op.ErrorDetails = TruncateError(ex.Message);
            op.IsPermanentFailure = true;
            op.LeaseOwner = null;
            op.LeaseExpiresAtUtc = null;
            op.UpdatedAtUtc = _timeProvider.GetUtcNow();
            op.ConcurrencyVersion++;
            await _dbContext.SaveChangesAsync(CancellationToken.None);

            // Immediately transition permanent pre-commit validation failures to Compensated
            op.Status = DocumentUploadStatus.Compensated;
            op.CompensatedAtUtc = _timeProvider.GetUtcNow();
            op.UpdatedAtUtc = _timeProvider.GetUtcNow();
            op.ConcurrencyVersion++;
            await _dbContext.SaveChangesAsync(CancellationToken.None);

            return DraftOperationResult<(ProfileDocument, DocumentUploadOperation)>.BadRequest($"File validation failed: {ex.Message}");
        }

        now = _timeProvider.GetUtcNow();
        var permanentRelativePath = BuildPermanentRelativePath(accountTypeLower, now, targetDocumentId, tempResult.VerifiedExtension);

        op.TempRelativePath = tempResult.TempRelativePath;
        op.PermanentRelativePath = permanentRelativePath;
        op.VerifiedMimeType = tempResult.VerifiedMimeType;
        op.VerifiedExtension = tempResult.VerifiedExtension;
        op.FileSizeBytes = tempResult.FileSizeBytes;
        op.Sha256Hash = tempResult.Sha256Hash;
        op.Status = DocumentUploadStatus.FilesStaged;
        op.UpdatedAtUtc = now;
        op.ConcurrencyVersion++;
        await _dbContext.SaveChangesAsync(cancellationToken);

        // 3. DatabaseCommitted (Atomic Local PostgreSQL TX #3)
        var commitFailure = await CommitDatabaseMetadataAsync(
            op, profile, draft, licenseDraft, expectedEditVersion, replacedDoc, cancellationToken);
        if (commitFailure is not null)
        {
            return commitFailure;
        }

        // 4. FilesPromoted -> Completed
        var finalizeResult = await PromoteAndFinalizeAsync(_dbContext, _storageEngine, _referenceGuard, _timeProvider, _logger, op, cancellationToken);
        if (!finalizeResult.Succeeded)
        {
            return DraftOperationResult<(ProfileDocument, DocumentUploadOperation)>.InternalError(
                finalizeResult.ErrorMessage ?? "Storage promotion failed; recovery is scheduled.",
                finalizeResult.ErrorCode ?? "STORAGE_PROMOTION_FAILED");
        }

        return DraftOperationResult<(ProfileDocument, DocumentUploadOperation)>.Success(
            (finalizeResult.Document!, op),
            operationKind == "DraftUpload" ? 201 : 200);
    }

    private async Task<DraftOperationResult<(ProfileDocument Document, DocumentUploadOperation Operation)>?> CommitDatabaseMetadataAsync(
        DocumentUploadOperation op,
        UserProfile profile,
        UserProfileDraft? draft,
        DriverLicenseDraft? licenseDraft,
        int? expectedEditVersion,
        ProfileDocument? replacedDoc,
        CancellationToken cancellationToken)
    {
        var now = _timeProvider.GetUtcNow();
        IDbContextTransaction? transaction = _dbContext.Database.IsRelational()
            ? await _dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;

        try
        {
            if (draft is not null && expectedEditVersion.HasValue && draft.EditVersion != expectedEditVersion.Value)
            {
                if (transaction is not null) await transaction.RollbackAsync(CancellationToken.None);
                await CompensatePreCommitAsync(op, "CONCURRENCY_CONFLICT", "Draft version mismatch during database commit.");
                return DraftOperationResult<(ProfileDocument, DocumentUploadOperation)>.Conflict(
                    $"Concurrency conflict: Expected version {expectedEditVersion.Value} does not match {draft.EditVersion}.",
                    "CONCURRENCY_CONFLICT");
            }

            if (licenseDraft is not null && expectedEditVersion.HasValue && licenseDraft.EditVersion != expectedEditVersion.Value)
            {
                if (transaction is not null) await transaction.RollbackAsync(CancellationToken.None);
                await CompensatePreCommitAsync(op, "CONCURRENCY_CONFLICT", "Driver license draft version mismatch during database commit.");
                return DraftOperationResult<(ProfileDocument, DocumentUploadOperation)>.Conflict(
                    $"Concurrency conflict: Expected version {expectedEditVersion.Value} does not match {licenseDraft.EditVersion}.",
                    "CONCURRENCY_CONFLICT");
            }

            if (replacedDoc is not null)
            {
                op.ReplacedDocumentPreviousStatus = replacedDoc.DocumentStatus;
                replacedDoc.DocumentStatus = "Superseded";
                replacedDoc.UpdatedAtUtc = now;
            }

            var newDoc = new ProfileDocument
            {
                Id = op.TargetDocumentId,
                UserProfileId = profile.Id,
                DocumentType = op.DocumentType,
                FileName = Path.GetFileName(op.OriginalFileName),
                MimeType = op.VerifiedMimeType!,
                FileSizeBytes = op.FileSizeBytes,
                StoragePath = op.PermanentRelativePath!,
                Sha256Hash = op.Sha256Hash!,
                DocumentStatus = "PendingPromotion",
                CreatedAtUtc = now,
                UpdatedAtUtc = now
            };

            _dbContext.ProfileDocuments.Add(newDoc);

            if (draft is not null)
            {
                draft.EditVersion++;
                draft.LastActivityAtUtc = now;
                draft.UpdatedAtUtc = now;
            }
            else if (licenseDraft is not null)
            {
                licenseDraft.EditVersion++;
                licenseDraft.LastActivityAtUtc = now;
                licenseDraft.UpdatedAtUtc = now;
                licenseDraft.ConcurrencyVersion++;
            }
            else
            {
                profile.UpdatedAtUtc = now;
            }

            op.Status = DocumentUploadStatus.DatabaseCommitted;
            op.ExpectedEditVersion = draft?.EditVersion ?? licenseDraft?.EditVersion ?? expectedEditVersion;
            op.UpdatedAtUtc = now;
            op.ConcurrencyVersion++;

            await _dbContext.SaveChangesAsync(cancellationToken);
            if (transaction is not null)
            {
                await transaction.CommitAsync(cancellationToken);
            }

            return null;
        }
        catch (DbUpdateConcurrencyException)
        {
            if (transaction is not null) await transaction.RollbackAsync(CancellationToken.None);
            _dbContext.ChangeTracker.Clear();
            await CompensatePreCommitAsync(op, "CONCURRENCY_CONFLICT", "Concurrency conflict during database commit.");
            return DraftOperationResult<(ProfileDocument, DocumentUploadOperation)>.Conflict(
                "Concurrency conflict: Draft was modified concurrently during document upload.",
                "CONCURRENCY_CONFLICT");
        }
        catch (DbUpdateException ex)
        {
            if (transaction is not null) await transaction.RollbackAsync(CancellationToken.None);
            _dbContext.ChangeTracker.Clear();
            await CompensatePreCommitAsync(op, "DOCUMENT_ALREADY_EXISTS", TruncateError(ex.Message));
            return DraftOperationResult<(ProfileDocument, DocumentUploadOperation)>.Conflict(
                $"An active document of type '{op.DocumentType}' already exists or conflicts with current state.",
                "DOCUMENT_ALREADY_EXISTS");
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            if (transaction is not null) await transaction.RollbackAsync(CancellationToken.None);
            _dbContext.ChangeTracker.Clear();
            await CompensatePreCommitAsync(op, "DATABASE_COMMIT_ERROR", TruncateError(ex.Message));
            return DraftOperationResult<(ProfileDocument, DocumentUploadOperation)>.InternalError("Failed to persist document metadata in database.");
        }
        finally
        {
            if (transaction is not null)
            {
                await transaction.DisposeAsync();
            }
        }
    }

    private async Task CompensatePreCommitAsync(DocumentUploadOperation op, string reason, string errorDetails)
    {
        if (!string.IsNullOrWhiteSpace(op.TempRelativePath))
        {
            try
            {
                await _storageEngine.DeleteFileAsync(op.TempRelativePath, CancellationToken.None);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to delete temp file {TempPath} during pre-commit compensation for op {OpId}",
                    op.TempRelativePath, op.Id);
            }
        }

        var tracked = await _dbContext.DocumentUploadOperations.FirstOrDefaultAsync(x => x.Id == op.Id, CancellationToken.None);
        if (tracked is null) return;

        var now = _timeProvider.GetUtcNow();
        tracked.Status = DocumentUploadStatus.Compensated;
        tracked.FailureReason = reason;
        tracked.ErrorDetails = errorDetails;
        tracked.IsPermanentFailure = true;
        tracked.LeaseOwner = null;
        tracked.LeaseExpiresAtUtc = null;
        tracked.CompensatedAtUtc = now;
        tracked.UpdatedAtUtc = now;
        tracked.ConcurrencyVersion++;
        await _dbContext.SaveChangesAsync(CancellationToken.None);
    }

    public async Task<DocumentUploadOperation?> GetOperationAsync(Guid operationId, CancellationToken cancellationToken = default)
    {
        if (_scopeFactory is not null)
        {
            using var scope = _scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<UserManagementDbContext>();
            return await db.DocumentUploadOperations.AsNoTracking().FirstOrDefaultAsync(x => x.Id == operationId, cancellationToken);
        }

        return await _dbContext.DocumentUploadOperations.AsNoTracking().FirstOrDefaultAsync(x => x.Id == operationId, cancellationToken);
    }

    public async Task<int> ProcessPendingOperationsAsync(CancellationToken cancellationToken = default)
    {
        var workerLeaseOwner = $"worker-{Guid.NewGuid():N}";
        var now = _timeProvider.GetUtcNow();

        using var listScope = _scopeFactory?.CreateScope();
        var listDb = listScope?.ServiceProvider.GetRequiredService<UserManagementDbContext>() ?? _dbContext;

        var candidateIds = await listDb.DocumentUploadOperations
            .AsNoTracking()
            .Where(o =>
                !o.IsPermanentFailure &&
                !o.IsExhausted &&
                (o.Status == DocumentUploadStatus.Initiated ||
                 o.Status == DocumentUploadStatus.FilesStaged ||
                 o.Status == DocumentUploadStatus.DatabaseCommitted ||
                 o.Status == DocumentUploadStatus.FilesPromoted ||
                 o.Status == DocumentUploadStatus.Failed) &&
                (o.NextRetryAtUtc == null || o.NextRetryAtUtc <= now) &&
                (o.LeaseExpiresAtUtc == null || o.LeaseExpiresAtUtc <= now))
            .OrderBy(o => o.UpdatedAtUtc)
            .Take(20)
            .Select(o => o.Id)
            .ToListAsync(cancellationToken);

        int processedCount = 0;

        foreach (var opId in candidateIds)
        {
            if (cancellationToken.IsCancellationRequested) break;

            using var scope = _scopeFactory?.CreateScope();
            var db = scope?.ServiceProvider.GetRequiredService<UserManagementDbContext>() ?? _dbContext;
            var storage = scope?.ServiceProvider.GetService<IPhysicalStorageEngine>() ?? _storageEngine;
            var guard = scope?.ServiceProvider.GetService<IDocumentReferenceGuard>() ?? _referenceGuard;

            var op = await db.DocumentUploadOperations.FirstOrDefaultAsync(x => x.Id == opId, cancellationToken);
            if (op is null || op.IsPermanentFailure || op.IsExhausted) continue;

            now = _timeProvider.GetUtcNow();
            if (op.LeaseExpiresAtUtc is not null && op.LeaseExpiresAtUtc > now) continue;
            if (op.NextRetryAtUtc is not null && op.NextRetryAtUtc > now) continue;
            if (op.Status is DocumentUploadStatus.Completed or DocumentUploadStatus.Compensated) continue;

            // Claim exclusive row lease atomically via ConcurrencyVersion
            op.LeaseOwner = workerLeaseOwner;
            op.LeaseExpiresAtUtc = now + ActiveLeaseDuration;
            op.UpdatedAtUtc = now;
            op.ConcurrencyVersion++;

            try
            {
                await db.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateConcurrencyException)
            {
                db.ChangeTracker.Clear();
                continue;
            }

            processedCount++;
            await RecoverSingleOperationAsync(db, storage, guard, _timeProvider, _logger, op, cancellationToken);
        }

        return processedCount;
    }

    internal static async Task RecoverSingleOperationAsync(
        UserManagementDbContext db,
        IPhysicalStorageEngine storage,
        IDocumentReferenceGuard guard,
        TimeProvider timeProvider,
        ILogger logger,
        DocumentUploadOperation op,
        CancellationToken cancellationToken)
    {
        switch (op.Status)
        {
            case DocumentUploadStatus.Initiated:
            case DocumentUploadStatus.FilesStaged:
                await CompensateAbandonedStagingAsync(db, storage, timeProvider, logger, op);
                break;

            case DocumentUploadStatus.DatabaseCommitted:
            case DocumentUploadStatus.FilesPromoted:
                await PromoteAndFinalizeAsync(db, storage, guard, timeProvider, logger, op, cancellationToken);
                break;

            case DocumentUploadStatus.Failed:
                var committedDocExists = await db.ProfileDocuments
                    .AnyAsync(d => d.Id == op.TargetDocumentId, cancellationToken);
                if (committedDocExists && !string.IsNullOrWhiteSpace(op.PermanentRelativePath))
                {
                    op.Status = DocumentUploadStatus.DatabaseCommitted;
                    op.UpdatedAtUtc = timeProvider.GetUtcNow();
                    op.ConcurrencyVersion++;
                    await db.SaveChangesAsync(cancellationToken);
                    await PromoteAndFinalizeAsync(db, storage, guard, timeProvider, logger, op, cancellationToken);
                }
                else
                {
                    await CompensateAbandonedStagingAsync(db, storage, timeProvider, logger, op);
                }
                break;
        }
    }

    private sealed record FinalizeResult(bool Succeeded, ProfileDocument? Document, string? ErrorCode, string? ErrorMessage);

    private static async Task<FinalizeResult> PromoteAndFinalizeAsync(
        UserManagementDbContext db,
        IPhysicalStorageEngine storage,
        IDocumentReferenceGuard guard,
        TimeProvider timeProvider,
        ILogger logger,
        DocumentUploadOperation op,
        CancellationToken cancellationToken)
    {
        if (op.Status == DocumentUploadStatus.DatabaseCommitted)
        {
            // First check if permanent file already exists (idempotent post-crash check before File.Move)
            var permAlreadyExists = !string.IsNullOrWhiteSpace(op.PermanentRelativePath)
                && await storage.FileExistsAsync(op.PermanentRelativePath, cancellationToken);

            if (!permAlreadyExists)
            {
                try
                {
                    await storage.PromoteTempFileToPathAsync(op.TempRelativePath!, op.PermanentRelativePath!, cancellationToken);
                }
                catch (FileNotFoundException ex)
                {
                    await CompensateCommittedDatabaseAsync(db, storage, timeProvider, logger, op, "TEMP_FILE_MISSING", TruncateError(ex.Message));
                    return new FinalizeResult(false, null, "TEMP_FILE_MISSING", ex.Message);
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    var now = timeProvider.GetUtcNow();
                    op.FailureReason = "PROMOTION_TRANSIENT_FAILURE";
                    op.ErrorDetails = TruncateError(ex.Message);
                    op.RetryCount++;
                    op.LeaseOwner = null;
                    op.LeaseExpiresAtUtc = null;
                    op.UpdatedAtUtc = now;

                    if (op.RetryCount > RetryBackoffSchedule.Length)
                    {
                        op.Status = DocumentUploadStatus.Failed;
                        op.IsExhausted = true;
                        op.NextRetryAtUtc = null;
                    }
                    else
                    {
                        op.Status = DocumentUploadStatus.DatabaseCommitted;
                        op.NextRetryAtUtc = now + RetryBackoffSchedule[op.RetryCount - 1];
                    }

                    op.ConcurrencyVersion++;
                    await db.SaveChangesAsync(CancellationToken.None);
                    return new FinalizeResult(false, null, op.FailureReason, ex.Message);
                }
            }

            var promoTime = timeProvider.GetUtcNow();
            op.Status = DocumentUploadStatus.FilesPromoted;
            op.ErrorDetails = null;
            op.UpdatedAtUtc = promoTime;
            op.ConcurrencyVersion++;
            await db.SaveChangesAsync(cancellationToken);
        }

        // Now op.Status == FilesPromoted: verify SHA-256 checksum before marking Document as Uploaded & Operation Completed
        string computedSha;
        try
        {
            if (string.IsNullOrWhiteSpace(op.PermanentRelativePath) || !await storage.FileExistsAsync(op.PermanentRelativePath, cancellationToken))
            {
                await CompensateCommittedDatabaseAsync(db, storage, timeProvider, logger, op, "PROMOTED_FILE_MISSING", "Promoted file missing before completion.");
                return new FinalizeResult(false, null, "PROMOTED_FILE_MISSING", "Promoted physical file is missing.");
            }

            computedSha = await storage.ComputeFileSha256Async(op.PermanentRelativePath, cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            var now = timeProvider.GetUtcNow();
            op.FailureReason = "FINALIZE_IO_ERROR";
            op.ErrorDetails = TruncateError(ex.Message);
            op.RetryCount++;
            op.LeaseOwner = null;
            op.LeaseExpiresAtUtc = null;
            op.UpdatedAtUtc = now;

            if (op.RetryCount > RetryBackoffSchedule.Length)
            {
                op.Status = DocumentUploadStatus.Failed;
                op.IsExhausted = true;
                op.NextRetryAtUtc = null;
            }
            else
            {
                op.NextRetryAtUtc = now + RetryBackoffSchedule[op.RetryCount - 1];
            }

            op.ConcurrencyVersion++;
            await db.SaveChangesAsync(CancellationToken.None);
            return new FinalizeResult(false, null, "FINALIZE_IO_ERROR", ex.Message);
        }

        if (!string.Equals(computedSha, op.Sha256Hash, StringComparison.OrdinalIgnoreCase))
        {
            try { await storage.DeleteFileAsync(op.PermanentRelativePath, CancellationToken.None); } catch { }
            await CompensateCommittedDatabaseAsync(db, storage, timeProvider, logger, op, "CHECKSUM_MISMATCH",
                $"SHA-256 mismatch after promotion. Expected {op.Sha256Hash}, computed {computedSha}.");
            return new FinalizeResult(false, null, "CHECKSUM_MISMATCH", "Uploaded file integrity check failed.");
        }

        // Local TX #5: Finalize ProfileDocument.Uploaded, cleanup unreferenced replaced row, mark Completed
        var nowDone = timeProvider.GetUtcNow();
        var doc = await db.ProfileDocuments.FirstOrDefaultAsync(d => d.Id == op.TargetDocumentId, cancellationToken);
        if (doc is null)
        {
            await CompensateCommittedDatabaseAsync(db, storage, timeProvider, logger, op, "TARGET_DOC_MISSING", "ProfileDocument row missing during completion.");
            return new FinalizeResult(false, null, "TARGET_DOC_MISSING", "Target document record was missing.");
        }

        bool shouldDeleteOldPhysical = false;
        if (op.ReplacedDocumentId.HasValue && !string.IsNullOrWhiteSpace(op.ReplacedStoragePath))
        {
            var referencedInSnapshot = await guard.HasHistoricalReferencesAsync(op.ReplacedStoragePath, cancellationToken);
            if (!referencedInSnapshot)
            {
                var oldDoc = await db.ProfileDocuments.FirstOrDefaultAsync(d => d.Id == op.ReplacedDocumentId.Value, cancellationToken);
                if (oldDoc is not null)
                {
                    db.ProfileDocuments.Remove(oldDoc);
                    shouldDeleteOldPhysical = true;
                }
            }
        }

        doc.DocumentStatus = "Uploaded";
        doc.UpdatedAtUtc = nowDone;

        op.Status = DocumentUploadStatus.Completed;
        op.CompletedAtUtc = nowDone;
        op.UpdatedAtUtc = nowDone;
        op.NextRetryAtUtc = null;
        op.LeaseOwner = null;
        op.LeaseExpiresAtUtc = null;
        op.ErrorDetails = null;
        op.FailureReason = null;
        op.ConcurrencyVersion++;

        await db.SaveChangesAsync(cancellationToken);

        if (shouldDeleteOldPhysical && !string.IsNullOrWhiteSpace(op.ReplacedStoragePath))
        {
            try
            {
                await storage.DeleteFileAsync(op.ReplacedStoragePath, CancellationToken.None);
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Failed to remove unreferenced replaced file {Path}", op.ReplacedStoragePath);
            }
        }

        return new FinalizeResult(true, doc, null, null);
    }

    private static async Task CompensateAbandonedStagingAsync(
        UserManagementDbContext db,
        IPhysicalStorageEngine storage,
        TimeProvider timeProvider,
        ILogger logger,
        DocumentUploadOperation op)
    {
        if (!string.IsNullOrWhiteSpace(op.TempRelativePath))
        {
            try
            {
                await storage.DeleteFileAsync(op.TempRelativePath, CancellationToken.None);
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Failed to cleanup temp file {Path} during staging compensation for op {OpId}",
                    op.TempRelativePath, op.Id);
            }
        }

        var now = timeProvider.GetUtcNow();
        op.Status = DocumentUploadStatus.Compensated;
        op.FailureReason ??= "STAGING_INCOMPLETE";
        op.ErrorDetails ??= "Upload operation did not reach database commit before lease expired.";
        op.IsPermanentFailure = true;
        op.LeaseOwner = null;
        op.LeaseExpiresAtUtc = null;
        op.NextRetryAtUtc = null;
        op.CompensatedAtUtc = now;
        op.UpdatedAtUtc = now;
        op.ConcurrencyVersion++;
        await db.SaveChangesAsync(CancellationToken.None);
    }

    private static async Task CompensateCommittedDatabaseAsync(
        UserManagementDbContext db,
        IPhysicalStorageEngine storage,
        TimeProvider timeProvider,
        ILogger logger,
        DocumentUploadOperation op,
        string reason,
        string errorDetails)
    {
        var now = timeProvider.GetUtcNow();
        IDbContextTransaction? tx = db.Database.IsRelational()
            ? await db.Database.BeginTransactionAsync(CancellationToken.None)
            : null;

        try
        {
            var newDoc = await db.ProfileDocuments.FirstOrDefaultAsync(d => d.Id == op.TargetDocumentId, CancellationToken.None);
            if (newDoc is not null)
            {
                var snapRefs = await db.VerificationSnapshotDocuments.AnyAsync(s => s.DocumentId == newDoc.Id, CancellationToken.None);
                if (!snapRefs)
                {
                    db.ProfileDocuments.Remove(newDoc);
                }
            }

            // Restore previously valid replaced document if we never reached Completed
            if (op.ReplacedDocumentId.HasValue)
            {
                var oldDoc = await db.ProfileDocuments.FirstOrDefaultAsync(d => d.Id == op.ReplacedDocumentId.Value, CancellationToken.None);
                if (oldDoc is not null && oldDoc.DocumentStatus == "Superseded")
                {
                    var hasNewerActiveDocument = await db.ProfileDocuments.AnyAsync(
                        d => d.UserProfileId == op.UserProfileId
                             && d.DocumentType == op.DocumentType
                             && d.Id != op.TargetDocumentId
                             && d.Id != oldDoc.Id
                             && d.DocumentStatus != "Superseded",
                        CancellationToken.None);

                    if (!hasNewerActiveDocument)
                    {
                        oldDoc.DocumentStatus = string.IsNullOrWhiteSpace(op.ReplacedDocumentPreviousStatus)
                            ? "Uploaded"
                            : op.ReplacedDocumentPreviousStatus;
                        oldDoc.UpdatedAtUtc = now;
                    }
                }
            }

            op.Status = DocumentUploadStatus.Compensated;
            op.FailureReason = reason;
            op.ErrorDetails = errorDetails;
            op.IsPermanentFailure = true;
            op.LeaseOwner = null;
            op.LeaseExpiresAtUtc = null;
            op.NextRetryAtUtc = null;
            op.CompensatedAtUtc = now;
            op.UpdatedAtUtc = now;
            op.ConcurrencyVersion++;

            await db.SaveChangesAsync(CancellationToken.None);
            if (tx is not null)
            {
                await tx.CommitAsync(CancellationToken.None);
            }
        }
        catch (Exception ex)
        {
            if (tx is not null) await tx.RollbackAsync(CancellationToken.None);
            logger.LogError(ex, "Compensating DB transaction failed for operation {OpId}", op.Id);
            throw;
        }
        finally
        {
            if (tx is not null) await tx.DisposeAsync();
        }

        if (!string.IsNullOrWhiteSpace(op.TempRelativePath))
        {
            try { await storage.DeleteFileAsync(op.TempRelativePath, CancellationToken.None); } catch { }
        }
    }

    private static IReadOnlyCollection<string>? GetAllowedExtensionsForDocumentType(string documentType)
    {
        if (string.Equals(documentType, nameof(ProfileDocumentType.PersonalPhoto), StringComparison.OrdinalIgnoreCase) ||
            string.Equals(documentType, nameof(ProfileDocumentType.IdentityFront), StringComparison.OrdinalIgnoreCase) ||
            string.Equals(documentType, nameof(ProfileDocumentType.IdentityBack), StringComparison.OrdinalIgnoreCase) ||
            string.Equals(documentType, nameof(ProfileDocumentType.IdentitySelfie), StringComparison.OrdinalIgnoreCase) ||
            string.Equals(documentType, "LicenseFrontImage", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(documentType, "LicenseBackImage", StringComparison.OrdinalIgnoreCase))
        {
            return IdentityImageAllowedExtensions;
        }

        return null;
    }

    private static string BuildPermanentRelativePath(string accountTypeLower, DateTimeOffset now, Guid documentId, string verifiedExtension)
    {
        var ext = verifiedExtension.StartsWith('.') ? verifiedExtension.ToLowerInvariant() : $".{verifiedExtension.ToLowerInvariant()}";
        return $"{accountTypeLower}/{now:yyyy}/{now:MM}/{documentId:N}{ext}";
    }

    private static string TruncateError(string message) =>
        message.Length <= 1900 ? message : message[..1900];
}
