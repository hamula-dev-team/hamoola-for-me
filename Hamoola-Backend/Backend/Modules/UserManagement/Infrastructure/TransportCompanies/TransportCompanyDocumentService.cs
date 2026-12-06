using System.Security.Cryptography;
using System.Text;
using Hamoola.BuildingBlocks.Contracts.Governance;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.UserManagement.Application.Features.Drafts.DTOs;
using Hamoola.TransportPartnerManagement.Application.Features.TransportCompanies;
using Hamoola.UserManagement.Domain.Entities;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.UserManagement.Infrastructure.TransportCompanies;

public sealed class TransportCompanyDocumentService : ITransportCompanyDocumentService
{
    private static readonly TimeSpan PresignedUrlLifetime = TimeSpan.FromMinutes(5);

    private static readonly HashSet<string> AllowedContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "application/pdf",
        "image/jpeg",
        "image/png"
    };

    private readonly UserManagementDbContext _dbContext;
    private readonly IPhysicalStorageEngine _storageEngine;
    private readonly TransportCompanyDocumentSecurityKeys _securityKeys;
    private readonly IAdminAuditWriter? _adminAuditWriter;

    public TransportCompanyDocumentService(
        UserManagementDbContext dbContext,
        IPhysicalStorageEngine storageEngine,
        TransportCompanyDocumentSecurityKeys securityKeys,
        IAdminAuditWriter? adminAuditWriter = null)
    {
        _dbContext = dbContext;
        _storageEngine = storageEngine;
        _securityKeys = securityKeys ?? throw new InvalidOperationException(
            "Missing required cryptographic configuration 'DocumentSecurity:PresignedUrlHmacKey'.");
        if (_securityKeys.HmacKey is null || _securityKeys.HmacKey.Length < 32)
        {
            throw new InvalidOperationException(
                "Configured cryptographic key 'DocumentSecurity:PresignedUrlHmacKey' must be at least 32 bytes.");
        }
        _adminAuditWriter = adminAuditWriter;
    }

    public async Task<DraftOperationResult<TransportCompanyUploadedDocumentDto>> UploadDocumentAsync(
        Guid ownerUserId,
        Stream fileStream,
        string fileName,
        string contentType,
        long fileSizeBytes,
        CancellationToken cancellationToken = default)
    {
        if (ownerUserId == Guid.Empty)
        {
            return DraftOperationResult<TransportCompanyUploadedDocumentDto>.BadRequest("Owner user ID cannot be empty.");
        }

        var userProfile = await _dbContext.UserProfiles
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserId == ownerUserId, cancellationToken);

        if (userProfile is null)
        {
            return DraftOperationResult<TransportCompanyUploadedDocumentDto>.NotFound("User profile not found.");
        }

        if (userProfile.AccountType != UserAccountType.TransportCompany)
        {
            return DraftOperationResult<TransportCompanyUploadedDocumentDto>.Forbidden(
                "Only TransportCompany accounts may upload transport company documents.",
                "GATE_1_ACCOUNT_TYPE_MISMATCH");
        }

        if (fileStream is null || fileSizeBytes <= 0)
        {
            return DraftOperationResult<TransportCompanyUploadedDocumentDto>.BadRequest("File cannot be empty.");
        }

        if (fileSizeBytes > 15 * 1024 * 1024)
        {
            return DraftOperationResult<TransportCompanyUploadedDocumentDto>.BadRequest("File size exceeds 15MB limit.");
        }

        if (!AllowedContentTypes.Contains(contentType))
        {
            return DraftOperationResult<TransportCompanyUploadedDocumentDto>.BadRequest($"Content type '{contentType}' is not permitted. Only PDF, JPEG, and PNG are allowed.");
        }

        // Save to temporary storage and calculate SHA-256 fingerprint
        var tempResult = await _storageEngine.SaveTempFileAsync(fileStream, fileName, contentType, cancellationToken);

        // Promote to permanent WORM storage for TransportCompany
        var permanentRelativePath = await _storageEngine.PromoteTempFileAsync(
            tempResult.TempRelativePath,
            "TransportCompany",
            tempResult.VerifiedExtension,
            cancellationToken);

        var document = new VerificationDocument
        {
            Id = Guid.NewGuid(),
            OwnerUserId = ownerUserId,
            StoragePath = permanentRelativePath,
            OriginalFileName = Path.GetFileName(fileName),
            ContentType = tempResult.VerifiedMimeType,
            FileSizeBytes = tempResult.FileSizeBytes,
            Sha256Checksum = tempResult.Sha256Hash,
            CreatedAtUtc = DateTimeOffset.UtcNow
        };

        _dbContext.VerificationDocuments.Add(document);
        await _dbContext.SaveChangesAsync(cancellationToken);

        return DraftOperationResult<TransportCompanyUploadedDocumentDto>.Success(new TransportCompanyUploadedDocumentDto(document.Id, document.OriginalFileName, document.ContentType, document.FileSizeBytes, document.Sha256Checksum, document.CreatedAtUtc, document.StoragePath));
    }

    public Task<DraftOperationResult<string>> GeneratePresignedDownloadUrlAsync(
        Guid documentId,
        Guid requestingUserId,
        CancellationToken cancellationToken = default) =>
        GeneratePresignedDownloadUrlAsync(
            documentId,
            requestingUserId,
            isAuthorizedAdmin: false,
            requestingRole: null,
            ipAddress: null,
            cancellationToken);

    public async Task<DraftOperationResult<string>> GeneratePresignedDownloadUrlAsync(
        Guid documentId,
        Guid requestingUserId,
        bool isAuthorizedAdmin,
        string? requestingRole,
        string? ipAddress,
        CancellationToken cancellationToken = default)
    {
        if (documentId == Guid.Empty)
        {
            return DraftOperationResult<string>.BadRequest("Document ID cannot be empty.");
        }

        if (requestingUserId == Guid.Empty)
        {
            return DraftOperationResult<string>.Forbidden("Authenticated user identity is required.", "IDOR_FORBIDDEN");
        }

        var document = await _dbContext.VerificationDocuments
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.Id == documentId, cancellationToken);

        if (document is null)
        {
            return DraftOperationResult<string>.NotFound("Document not found.");
        }

        // IDOR & Authorization check: must be document owner or authorized Admin / VerificationReviewer
        var isOwner = document.OwnerUserId == requestingUserId;
        if (!isOwner && !isAuthorizedAdmin)
        {
            return DraftOperationResult<string>.Forbidden("Access denied: You do not own this document.", "IDOR_FORBIDDEN");
        }

        var now = DateTimeOffset.UtcNow;
        var expiresUnix = now.Add(PresignedUrlLifetime).ToUnixTimeSeconds();
        var signature = ComputeSignature(document.Id, expiresUnix, requestingUserId);
        var downloadUrl =
            $"/api/user-management/transport-companies/documents/{documentId}/content?expires={expiresUnix}&uid={requestingUserId:D}&sig={signature}";

        if (_adminAuditWriter is not null)
        {
            var roleLabel = !string.IsNullOrWhiteSpace(requestingRole)
                ? requestingRole.Trim()
                : (isAuthorizedAdmin ? "Administrator" : "TransportCompany");

            await _adminAuditWriter.WriteAsync(
                new AdminAuditWriteRequest(
                    PerformedByUserId: requestingUserId,
                    PerformedByRole: roleLabel,
                    Action: "TransportCompanyDocumentDownloadAuthorized",
                    TargetType: "VerificationDocument",
                    TargetId: document.Id.ToString(),
                    Details: $"Generated time-limited presigned URL for document '{document.OriginalFileName}' (Owner={document.OwnerUserId}, IsAdmin={isAuthorizedAdmin}).",
                    MetadataJson: null,
                    IpAddress: string.IsNullOrWhiteSpace(ipAddress) ? "internal" : ipAddress.Trim(),
                    Severity: AdminAuditWriteSeverity.Info,
                    TimestampUtc: now),
                cancellationToken);
        }

        return DraftOperationResult<string>.Success(downloadUrl);
    }

    public async Task<DraftOperationResult<TransportCompanyDocumentDownloadStreamResult>> OpenPresignedDocumentStreamAsync(
        Guid documentId,
        long expiresUnixSeconds,
        Guid signedUserId,
        Guid authenticatedUserId,
        bool isAuthorizedAdmin,
        string? authenticatedRole,
        string? ipAddress,
        string signature,
        CancellationToken cancellationToken = default)
    {
        if (documentId == Guid.Empty || signedUserId == Guid.Empty || authenticatedUserId == Guid.Empty || string.IsNullOrWhiteSpace(signature))
        {
            return DraftOperationResult<TransportCompanyDocumentDownloadStreamResult>.Forbidden(
                "Invalid presigned document download parameters.",
                "INVALID_PRESIGNED_URL");
        }

        // Strict identity binding: authenticated JWT caller MUST match the uid signed into the URL
        if (authenticatedUserId != signedUserId)
        {
            return DraftOperationResult<TransportCompanyDocumentDownloadStreamResult>.Forbidden(
                "Presigned URL belongs to another user.",
                "IDOR_FORBIDDEN");
        }

        var now = DateTimeOffset.UtcNow;
        if (expiresUnixSeconds < now.ToUnixTimeSeconds())
        {
            return DraftOperationResult<TransportCompanyDocumentDownloadStreamResult>.Forbidden(
                "Presigned download URL has expired.",
                "PRESIGNED_URL_EXPIRED");
        }

        var expectedSigBytes = WebEncoders.Base64UrlDecode(ComputeSignature(documentId, expiresUnixSeconds, signedUserId));
        byte[] providedSigBytes;
        try
        {
            providedSigBytes = WebEncoders.Base64UrlDecode(signature.Trim());
        }
        catch (FormatException)
        {
            return DraftOperationResult<TransportCompanyDocumentDownloadStreamResult>.Forbidden(
                "Malformed presigned URL signature.",
                "INVALID_PRESIGNED_SIGNATURE");
        }

        if (providedSigBytes.Length != expectedSigBytes.Length ||
            !CryptographicOperations.FixedTimeEquals(providedSigBytes, expectedSigBytes))
        {
            return DraftOperationResult<TransportCompanyDocumentDownloadStreamResult>.Forbidden(
                "Presigned URL signature verification failed.",
                "INVALID_PRESIGNED_SIGNATURE");
        }

        var document = await _dbContext.VerificationDocuments
            .AsNoTracking()
            .FirstOrDefaultAsync(d => d.Id == documentId, cancellationToken);

        if (document is null)
        {
            return DraftOperationResult<TransportCompanyDocumentDownloadStreamResult>.NotFound("Document not found.");
        }

        // Re-verify authorization at consumption time in case role/ownership changed after link issuance
        if (document.OwnerUserId != authenticatedUserId && !isAuthorizedAdmin)
        {
            return DraftOperationResult<TransportCompanyDocumentDownloadStreamResult>.Forbidden(
                "Access denied: You do not have permission to download this document.",
                "IDOR_FORBIDDEN");
        }

        if (!await _storageEngine.FileExistsAsync(document.StoragePath, cancellationToken))
        {
            return DraftOperationResult<TransportCompanyDocumentDownloadStreamResult>.NotFound(
                "Physical document file was not found in WORM storage.",
                "PHYSICAL_FILE_MISSING");
        }

        var stream = await _storageEngine.OpenReadStreamAsync(document.StoragePath, cancellationToken);

        if (_adminAuditWriter is not null)
        {
            var roleLabel = !string.IsNullOrWhiteSpace(authenticatedRole)
                ? authenticatedRole.Trim()
                : (isAuthorizedAdmin ? "Administrator" : "TransportCompany");

            await _adminAuditWriter.WriteAsync(
                new AdminAuditWriteRequest(
                    PerformedByUserId: authenticatedUserId,
                    PerformedByRole: roleLabel,
                    Action: "TransportCompanyDocumentDownloaded",
                    TargetType: "VerificationDocument",
                    TargetId: document.Id.ToString(),
                    Details: $"Streamed physical document '{document.OriginalFileName}' (Owner={document.OwnerUserId}, IsAdmin={isAuthorizedAdmin}).",
                    MetadataJson: null,
                    IpAddress: string.IsNullOrWhiteSpace(ipAddress) ? "internal" : ipAddress.Trim(),
                    Severity: AdminAuditWriteSeverity.Info,
                    TimestampUtc: now),
                cancellationToken);
        }

        return DraftOperationResult<TransportCompanyDocumentDownloadStreamResult>.Success(
            new TransportCompanyDocumentDownloadStreamResult(stream, document.ContentType, document.OriginalFileName));
    }

    private string ComputeSignature(Guid documentId, long expiresUnixSeconds, Guid requesterId)
    {
        var purposeKey = HMACSHA256.HashData(
            _securityKeys.HmacKey,
            Encoding.UTF8.GetBytes("Hamoola.TransportCompany.DocumentPresignedUrl.v1"));

        var payload = $"{documentId:D}:{expiresUnixSeconds}:{requesterId:D}";
        var mac = HMACSHA256.HashData(purposeKey, Encoding.UTF8.GetBytes(payload));
        return WebEncoders.Base64UrlEncode(mac);
    }
}
