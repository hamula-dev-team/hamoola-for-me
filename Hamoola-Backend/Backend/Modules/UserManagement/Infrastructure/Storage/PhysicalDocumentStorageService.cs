using System.Security.Claims;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.UserManagement.Application.Interfaces;
using Hamoola.UserManagement.Domain.Entities;
using Hamoola.UserManagement.Infrastructure.Drafts;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;

namespace Hamoola.UserManagement.Infrastructure.Storage;

public sealed class PhysicalDocumentStorageService : IPhysicalDocumentStorageService
{
    private readonly UserManagementDbContext _dbContext;
    private readonly IPhysicalStorageEngine _storageEngine;
    private readonly TimeProvider _timeProvider;
    private readonly ILogger<PhysicalDocumentStorageService> _logger;
    private readonly DocumentUploadCoordinator _uploadCoordinator;

    private static readonly string[] ExcludedLicenseDocumentTypes =
    [
        DriverLicenseDraftService.LicenseFrontDocumentType,
        DriverLicenseDraftService.LicenseBackDocumentType
    ];

    private static bool IsDriverLicenseDocumentType(string? documentType) =>
        !string.IsNullOrWhiteSpace(documentType) &&
        ExcludedLicenseDocumentTypes.Contains(documentType.Trim(), StringComparer.OrdinalIgnoreCase);

    public PhysicalDocumentStorageService(
        UserManagementDbContext dbContext,
        IPhysicalStorageEngine storageEngine,
        TimeProvider timeProvider,
        ILogger<PhysicalDocumentStorageService> logger,
        DocumentUploadCoordinator? uploadCoordinator = null)
    {
        _dbContext = dbContext;
        _storageEngine = storageEngine;
        _timeProvider = timeProvider;
        _logger = logger;
        _uploadCoordinator = uploadCoordinator ?? new DocumentUploadCoordinator(
            dbContext,
            storageEngine,
            new DocumentReferenceGuard(dbContext),
            timeProvider,
            NullLogger<DocumentUploadCoordinator>.Instance);
    }

    public async Task<DocumentUploadResult> UploadDocumentAsync(
        Guid userId,
        string documentType,
        string originalFileName,
        string declaredContentType,
        Stream contentStream,
        CancellationToken cancellationToken = default)
    {
        if (userId == Guid.Empty)
        {
            return DocumentUploadResult.Failed("INVALID_USER_ID", "User ID cannot be empty.");
        }

        if (string.IsNullOrWhiteSpace(documentType))
        {
            return DocumentUploadResult.Failed("INVALID_DOCUMENT_TYPE", "Document type is required.");
        }

        if (IsDriverLicenseDocumentType(documentType))
        {
            return DocumentUploadResult.Failed(
                "DRIVER_LICENSE_DOCUMENT_EXCLUDED",
                $"Document type '{documentType.Trim()}' belongs to the driver license workflow and cannot be uploaded via general document storage.");
        }

        // Locate or ensure user profile
        var profile = await _dbContext.UserProfiles
            .FirstOrDefaultAsync(p => p.UserId == userId, cancellationToken);

        if (profile is null)
        {
            // Auto-provision initial profile if during initial onboarding
            var nowUtc = _timeProvider.GetUtcNow();
            profile = new UserProfile
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                FullName = "User",
                AccountType = UserAccountType.Customer,
                ProfileType = UserProfileType.Customer,
                VerificationStatus = "Unverified",
                CreatedAtUtc = nowUtc,
                UpdatedAtUtc = nowUtc
            };
            _dbContext.UserProfiles.Add(profile);
            await _dbContext.SaveChangesAsync(cancellationToken);
        }

        if (await IsIdentityOrProfileApprovedAsync(profile, cancellationToken))
        {
            return DocumentUploadResult.Failed(
                "DRAFT_APPROVED",
                "Approved profile or identity draft cannot be modified.");
        }

        var coordinatorResult = await _uploadCoordinator.ExecuteUploadAsync(
            profile,
            draft: null,
            operationKind: "StandaloneUpload",
            documentType: documentType,
            originalFileName: originalFileName,
            declaredContentType: declaredContentType,
            contentStream: contentStream,
            expectedEditVersion: null,
            replacedDoc: null,
            cancellationToken: cancellationToken);

        if (!coordinatorResult.Succeeded)
        {
            return DocumentUploadResult.Failed(
                coordinatorResult.ErrorCode ?? "UPLOAD_FAILED",
                coordinatorResult.ErrorMessage ?? "Document upload failed.");
        }

        return DocumentUploadResult.Success(ToDto(coordinatorResult.Value.Document));
    }

    public async Task<DocumentDownloadResult> GetDocumentStreamAsync(
        Guid documentId,
        ClaimsPrincipal caller,
        CancellationToken cancellationToken = default)
    {
        if (documentId == Guid.Empty)
        {
            return DocumentDownloadResult.Failed("INVALID_ID", "Document ID cannot be empty.");
        }

        var document = await _dbContext.ProfileDocuments
            .Include(d => d.UserProfile)
            .FirstOrDefaultAsync(d => d.Id == documentId, cancellationToken);

        if (document is null || IsDriverLicenseDocumentType(document.DocumentType))
        {
            return DocumentDownloadResult.Failed("DOCUMENT_NOT_FOUND", "The requested document was not found.");
        }

        // Authorization check: Caller must be the document owner OR have Admin / Reviewer role
        var callerUserIdString = caller.FindFirst("sub")?.Value
            ?? caller.FindFirst(ClaimTypes.NameIdentifier)?.Value;

        var isOwner = Guid.TryParse(callerUserIdString, out var callerUserId)
            && document.UserProfile?.UserId == callerUserId;

        var isReviewerOrAdmin = caller.IsInRole("Admin")
            || caller.IsInRole("VerificationReviewer")
            || caller.HasClaim("role", "Admin")
            || caller.HasClaim("role", "VerificationReviewer");

        if (!isOwner && !isReviewerOrAdmin)
        {
            _logger.LogWarning("Access denied: User {Caller} attempted to access document {DocumentId} belonging to user {Owner}",
                callerUserIdString, documentId, document.UserProfile?.UserId);
            return DocumentDownloadResult.Failed("FORBIDDEN", "You do not have permission to view or download this document.");
        }

        // Verify physical file exists on disk
        if (!await _storageEngine.FileExistsAsync(document.StoragePath, cancellationToken))
        {
            _logger.LogError("Physical document file missing on disk at {Path} for document {DocumentId}",
                document.StoragePath, documentId);
            return DocumentDownloadResult.Failed("FILE_MISSING", "The physical document file could not be found in storage.");
        }

        try
        {
            var stream = await _storageEngine.OpenReadStreamAsync(document.StoragePath, cancellationToken);
            return DocumentDownloadResult.Success(
                stream,
                document.FileName,
                document.MimeType,
                document.FileSizeBytes,
                document.Sha256Hash);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to open read stream for document {DocumentId} at path {Path}",
                documentId, document.StoragePath);
            return DocumentDownloadResult.Failed("READ_ERROR", "Failed to read physical document file.");
        }
    }

    public async Task<bool> DeleteDocumentAsync(
        Guid documentId,
        ClaimsPrincipal caller,
        CancellationToken cancellationToken = default)
    {
        if (documentId == Guid.Empty)
        {
            return false;
        }

        var document = await _dbContext.ProfileDocuments
            .Include(d => d.UserProfile)
            .FirstOrDefaultAsync(d => d.Id == documentId, cancellationToken);

        if (document is null)
        {
            return false;
        }

        // Ownership authorization check
        var callerUserIdString = caller.FindFirst("sub")?.Value
            ?? caller.FindFirst(ClaimTypes.NameIdentifier)?.Value;

        if (!Guid.TryParse(callerUserIdString, out var callerUserId) || document.UserProfile?.UserId != callerUserId)
        {
            _logger.LogWarning("Delete forbidden: User {Caller} tried to delete document {DocumentId}", callerUserIdString, documentId);
            return false;
        }

        if (IsDriverLicenseDocumentType(document.DocumentType))
        {
            _logger.LogWarning("Rejected attempt to delete driver license document {DocumentId} via general document storage.", documentId);
            throw new InvalidOperationException("Driver license documents cannot be deleted via general document storage.");
        }

        if (document.UserProfile is not null && await IsIdentityOrProfileApprovedAsync(document.UserProfile, cancellationToken))
        {
            _logger.LogWarning("Rejected attempt to delete document {DocumentId} because identity/profile is approved.", documentId);
            throw new InvalidOperationException("DRAFT_APPROVED: Approved profile or identity draft documents cannot be deleted.");
        }

        // Immutability check: Cannot delete documents attached to frozen snapshots or submitted requests
        var isReferencedInSnapshot = await _dbContext.VerificationSnapshotDocuments
            .AnyAsync(s => s.DocumentId == documentId, cancellationToken);

        if (isReferencedInSnapshot)
        {
            _logger.LogWarning("Cannot delete document {DocumentId} as it is referenced in an immutable verification snapshot.", documentId);
            throw new InvalidOperationException("Cannot delete document referenced in a verification snapshot.");
        }

        // Delete physical file
        try
        {
            await _storageEngine.DeleteFileAsync(document.StoragePath, cancellationToken);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to delete physical file {Path} during document removal.", document.StoragePath);
        }

        _dbContext.ProfileDocuments.Remove(document);
        if (document.UserProfile is not null)
        {
            document.UserProfile.UpdatedAtUtc = _timeProvider.GetUtcNow();
        }

        await _dbContext.SaveChangesAsync(cancellationToken);
        _logger.LogInformation("Deleted document record {DocumentId} and physical file.", documentId);
        return true;
    }

    public async Task<IReadOnlyList<ProfileDocumentDto>> GetUserDocumentsAsync(
        Guid userId,
        CancellationToken cancellationToken = default)
    {
        var documents = await _dbContext.ProfileDocuments
            .AsNoTracking()
            .Include(d => d.UserProfile)
            .Where(d => d.UserProfile!.UserId == userId
                     && !ExcludedLicenseDocumentTypes.Contains(d.DocumentType))
            .OrderByDescending(d => d.CreatedAtUtc)
            .ToListAsync(cancellationToken);

        return documents.Select(ToDto).ToList();
    }

    private async Task<bool> IsIdentityOrProfileApprovedAsync(
        UserProfile profile,
        CancellationToken cancellationToken)
    {
        if (profile.IsIdentityApproved ||
            string.Equals(profile.VerificationStatus, "Verified", StringComparison.Ordinal))
        {
            return true;
        }

        var hasApprovedDraft = await _dbContext.UserProfileDrafts
            .AsNoTracking()
            .AnyAsync(d => d.UserProfileId == profile.Id && d.DraftStatus == "Approved", cancellationToken);

        if (hasApprovedDraft)
        {
            return true;
        }

        return await _dbContext.VerificationRequests
            .AsNoTracking()
            .AnyAsync(
                r => r.UserProfileId == profile.Id &&
                     r.DraftSubjectType == Hamoola.BuildingBlocks.Contracts.Verification.DraftSubjectType.PersonalIdentity &&
                     r.RequestStatus == "Approved",
                cancellationToken);
    }

    private static ProfileDocumentDto ToDto(ProfileDocument doc) =>
        new(
            doc.Id,
            doc.UserProfileId,
            doc.DocumentType,
            doc.FileName,
            doc.MimeType,
            doc.FileSizeBytes,
            doc.StoragePath,
            doc.Sha256Hash,
            doc.DocumentStatus,
            doc.CreatedAtUtc,
            doc.UpdatedAtUtc);
}

