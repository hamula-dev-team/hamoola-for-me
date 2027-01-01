using System.Security.Cryptography;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.Modules.TransportRequests.Application.Abstractions;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Hamoola.Modules.TransportRequests.Domain.Loads;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.TransportRequests.Application.Features.Loads.Attachments;

internal sealed record UploadLoadAttachmentCommand(
    string AttachmentCategory,
    Guid? DocumentTypeId,
    string? CustomDocumentTypeName,
    string OriginalFileName,
    byte[] Content);

internal sealed record AttachmentContentStream(
    Stream Stream,
    string MimeType,
    string FileName,
    bool ForceAttachment = false);

/// <summary>
/// Manages Cargo Photos (<c>CargoPhoto</c>) and Supporting Documents (<c>SupportingDocument</c>)
/// with magic-byte validation, SHA-256 deduplication, governance limits, and privacy enforcement (PH01-F06).
/// </summary>
internal sealed class LoadAttachmentsService(
    ITransportRequestsDbContext db,
    ICurrentActorContext actor,
    IGeographyReferenceReader geoReader,
    IGovernancePolicyReader governanceReader,
    ILoadAttachmentStorage storage,
    TimeProvider timeProvider,
    IActiveAwardAccessReader? activeAwardAccess = null)
{
    private const long HardMaxPhotoBytes = 10_485_760;
    private const long HardMaxDocBytes = 26_214_400;

    internal static bool IsCommercialShipperEligible(ICurrentActorContext actor, string loadSource) =>
        actor.IsInAnyRole(HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.Admin, HamoolaActorRoles.FinanceAdmin)
        || string.Equals(loadSource, "Outbound", StringComparison.OrdinalIgnoreCase)
        || string.Equals(actor.AccountType, "TRANSPORT_PARTNER", StringComparison.OrdinalIgnoreCase)
        || (string.Equals(actor.AccountType, "SHIPPER_BUSINESS", StringComparison.OrdinalIgnoreCase)
            && string.Equals(actor.VerificationStatus, "VERIFIED", StringComparison.OrdinalIgnoreCase));

    public async Task<Result<IReadOnlyList<LoadAttachmentDto>>> ListAsync(Guid loadId, CancellationToken ct)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<IReadOnlyList<LoadAttachmentDto>>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var load = await db.Loads.AsNoTracking().FirstOrDefaultAsync(x => x.LoadId == loadId && !x.IsDeleted, ct);
        if (load is null)
        {
            return Result<IReadOnlyList<LoadAttachmentDto>>.Failure(
                new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
        }

        var isOwnerOrAdmin = IsOwnerOrAdmin(load);
        var actorAccount = actor.AccountId ?? actor.ActorUserId.Value;
        var isFundedWinner = !isOwnerOrAdmin
            && activeAwardAccess is not null
            && await activeAwardAccess.HasFundedAwardAccessAsync(loadId, actorAccount, ct);

        if (!isOwnerOrAdmin && !isFundedWinner && load.LoadStatus != "Published")
        {
            return Result<IReadOnlyList<LoadAttachmentDto>>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var query = db.LoadAttachments
            .AsNoTracking()
            .Where(a => a.LoadId == loadId && !a.IsDeleted && a.UploadStatus == "Uploaded");

        // Enforce strict pre-escrow SupportingDocument isolation (PH01-F06):
        // - Un-awarded marketplace viewers see Clean CargoPhoto only.
        // - Winning provider with an ActiveEscrowFunded award also sees Clean SupportingDocument files.
        if (isFundedWinner)
        {
            query = query.Where(a => a.ScanStatus == "Clean");
        }
        else if (!isOwnerOrAdmin)
        {
            query = query.Where(a => a.AttachmentCategory == "CargoPhoto" && a.ScanStatus == "Clean");
        }

        var rows = await query
            .OrderBy(a => a.AttachmentCategory)
            .ThenBy(a => a.DisplayOrder)
            .ThenBy(a => a.CreatedAtUtc)
            .ToListAsync(ct);

        return Result<IReadOnlyList<LoadAttachmentDto>>.Success(rows.Select(ToDto).ToList());
    }

    public async Task<Result<LoadAttachmentDto>> UploadAsync(
        Guid loadId,
        UploadLoadAttachmentCommand command,
        CancellationToken ct)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var load = await db.Loads.FirstOrDefaultAsync(x => x.LoadId == loadId && !x.IsDeleted, ct);
        if (load is null)
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
        }

        var actorAccount = actor.AccountId ?? actor.ActorUserId.Value;
        if (load.OwnerAccountId != actorAccount)
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        if (load.LoadStatus != "Draft")
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.DraftNotAvailable", ErrorKind.Conflict));
        }

        var category = command.AttachmentCategory.Trim();
        if (category is not ("CargoPhoto" or "SupportingDocument"))
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.InvalidAttachmentCategory", ErrorKind.Validation));
        }

        var formatRes = FileSignatureValidator.Validate(category, command.OriginalFileName, command.Content);
        if (!formatRes.IsSuccess)
        {
            return Result<LoadAttachmentDto>.Failure(formatRes.Error!);
        }

        var gov = await governanceReader.GetPublishingContextAsync(ct);
        var maxCount = category == "CargoPhoto"
            ? gov.SystemSettings.MaxCargoPhotosPerLoad
            : gov.SystemSettings.MaxSupportingDocsPerLoad;

        var existingActive = await db.LoadAttachments
            .AsNoTracking()
            .Where(a => a.LoadId == loadId && !a.IsDeleted)
            .ToListAsync(ct);

        var sameCategory = existingActive.Where(a => a.AttachmentCategory == category).ToList();
        if (sameCategory.Count >= maxCount)
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.MaxAttachmentsExceeded", ErrorKind.Unprocessable));
        }

        var configuredMaxBytes = category == "CargoPhoto"
            ? Math.Min(HardMaxPhotoBytes, gov.SystemSettings.MaxCargoPhotoSizeMb * 1_048_576L)
            : Math.Min(HardMaxDocBytes, gov.SystemSettings.MaxSupportingDocSizeMb * 1_048_576L);

        if (command.Content.LongLength <= 0 || command.Content.LongLength > configuredMaxBytes)
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.AttachmentSizeExceeded", ErrorKind.Unprocessable));
        }

        Guid? docTypeId = null;
        string? customDocName = null;
        if (category == "SupportingDocument")
        {
            if (!command.DocumentTypeId.HasValue)
            {
                return Result<LoadAttachmentDto>.Failure(
                    new DomainError("TransportRequests.Loads.DocumentTypeRequired", ErrorKind.Validation));
            }

            var docType = await geoReader.GetActiveDocumentTypeAsync(command.DocumentTypeId.Value, ct);
            if (docType is null)
            {
                return Result<LoadAttachmentDto>.Failure(
                    new DomainError("TransportRequests.Loads.DocumentTypeNotActive", ErrorKind.Unprocessable));
            }

            if (!docType.VisibleToIndividualShipper && !IsCommercialShipperEligible(actor, load.LoadSource))
            {
                return Result<LoadAttachmentDto>.Failure(
                    new DomainError("TransportRequests.Loads.DocumentTypeCommercialOnly", ErrorKind.Forbidden));
            }

            docTypeId = docType.DocumentTypeId;
            if (docType.RequiresCustomDescription)
            {
                if (string.IsNullOrWhiteSpace(command.CustomDocumentTypeName))
                {
                    return Result<LoadAttachmentDto>.Failure(
                        new DomainError("TransportRequests.Loads.CustomDocumentTypeNameRequired", ErrorKind.Validation));
                }
                customDocName = command.CustomDocumentTypeName.Trim();
            }
        }
        else if (command.DocumentTypeId.HasValue || !string.IsNullOrWhiteSpace(command.CustomDocumentTypeName))
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.DocumentTypeForbiddenForPhoto", ErrorKind.Validation));
        }

        var format = formatRes.Value!;
        byte[] payloadBytes;
        if (format.MimeType.StartsWith("image/", StringComparison.OrdinalIgnoreCase))
        {
            if (!ImageMetadataStripper.TryStripLossless(command.Content, format.MimeType, out var strippedImage))
            {
                return Result<LoadAttachmentDto>.Failure(
                    new DomainError("TransportRequests.Loads.CorruptedImagePayload", ErrorKind.Validation));
            }
            payloadBytes = strippedImage.ToArray();
        }
        else
        {
            payloadBytes = command.Content;
        }

        var hashHex = Convert.ToHexStringLower(SHA256.HashData(payloadBytes));
        if (existingActive.Any(a => string.Equals(a.FileHashSha256, hashHex, StringComparison.OrdinalIgnoreCase)))
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.DuplicateAttachmentFile", ErrorKind.Conflict));
        }

        var nextOrder = sameCategory.Count > 0 ? sameCategory.Max(a => a.DisplayOrder) + 1 : 1;
        var attachmentId = Guid.CreateVersion7();

        var stored = await storage.SaveAsync(loadId, attachmentId, format.FileExtension, payloadBytes, ct);
        var nowUtc = timeProvider.GetUtcNow();

        var entity = LoadAttachment.CreateUploadedClean(
            attachmentId: attachmentId,
            loadId: loadId,
            uploadedByAccountId: actorAccount,
            attachmentCategory: category,
            documentTypeId: docTypeId,
            customDocumentTypeName: customDocName,
            displayOrder: nextOrder,
            originalFileName: format.SafeFileName,
            mimeType: format.MimeType,
            fileExtension: format.FileExtension,
            fileSizeBytes: stored.SizeBytes,
            fileHashSha256: stored.Sha256Hex,
            storageBucket: stored.Bucket,
            storageObjectKey: stored.ObjectKey,
            nowUtc: nowUtc);

        db.LoadAttachments.Add(entity);
        load.BumpDraftUpdated(nowUtc);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch
        {
            await storage.DeleteIfExistsAsync(stored.Bucket, stored.ObjectKey, CancellationToken.None);
            throw;
        }

        return Result<LoadAttachmentDto>.Success(ToDto(entity, load));
    }

    public async Task<Result<LoadAttachmentDto>> UpdateMetadataAsync(
        Guid loadId,
        Guid attachmentId,
        UpdateLoadAttachmentRequest request,
        CancellationToken ct)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var load = await db.Loads.FirstOrDefaultAsync(x => x.LoadId == loadId && !x.IsDeleted, ct);
        if (load is null)
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
        }

        var actorAccount = actor.AccountId ?? actor.ActorUserId.Value;
        if (load.OwnerAccountId != actorAccount)
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        if (load.LoadStatus != "Draft")
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.DraftNotAvailable", ErrorKind.Conflict));
        }

        var attachment = await db.LoadAttachments.FirstOrDefaultAsync(
            a => a.AttachmentId == attachmentId && a.LoadId == loadId && !a.IsDeleted,
            ct);
        if (attachment is null)
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.AttachmentNotFound", ErrorKind.NotFound));
        }

        if (attachment.LegalHoldActive)
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.AttachmentUnderLegalHold", ErrorKind.Conflict));
        }
        if (attachment.ScanStatus == "Quarantined")
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.AttachmentAlreadyQuarantined", ErrorKind.Conflict));
        }

        if (attachment.AttachmentCategory == "SupportingDocument" && request.CustomDocumentTypeName is not null && attachment.DocumentTypeId.HasValue)
        {
            var docType = await geoReader.GetActiveDocumentTypeAsync(attachment.DocumentTypeId.Value, ct);
            if (docType?.RequiresCustomDescription == true && string.IsNullOrWhiteSpace(request.CustomDocumentTypeName))
            {
                return Result<LoadAttachmentDto>.Failure(
                    new DomainError("TransportRequests.Loads.CustomDocumentTypeNameRequired", ErrorKind.Validation));
            }
        }

        var nowUtc = timeProvider.GetUtcNow();
        attachment.UpdateMetadata(request.CustomDocumentTypeName, request.DisplayOrder, nowUtc);
        load.BumpDraftUpdated(nowUtc);

        await db.SaveChangesAsync(ct);
        return Result<LoadAttachmentDto>.Success(ToDto(attachment, load));
    }

    public async Task<Result<AttachmentDeletionResultDto>> DeleteAsync(Guid loadId, Guid attachmentId, CancellationToken ct)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<AttachmentDeletionResultDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var load = await db.Loads.FirstOrDefaultAsync(x => x.LoadId == loadId && !x.IsDeleted, ct);
        if (load is null)
        {
            return Result<AttachmentDeletionResultDto>.Failure(
                new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
        }

        var actorAccount = actor.AccountId ?? actor.ActorUserId.Value;
        if (load.OwnerAccountId != actorAccount)
        {
            return Result<AttachmentDeletionResultDto>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        if (load.LoadStatus != "Draft")
        {
            return Result<AttachmentDeletionResultDto>.Failure(
                new DomainError("TransportRequests.Loads.DraftNotAvailable", ErrorKind.Conflict));
        }

        var attachment = await db.LoadAttachments.FirstOrDefaultAsync(
            a => a.AttachmentId == attachmentId && a.LoadId == loadId && !a.IsDeleted,
            ct);
        if (attachment is null)
        {
            return Result<AttachmentDeletionResultDto>.Failure(
                new DomainError("TransportRequests.Loads.AttachmentNotFound", ErrorKind.NotFound));
        }

        if (attachment.LegalHoldActive)
        {
            return Result<AttachmentDeletionResultDto>.Failure(
                new DomainError("TransportRequests.Loads.AttachmentUnderLegalHold", ErrorKind.Conflict));
        }

        var nowUtc = timeProvider.GetUtcNow();
        attachment.MarkSoftDeleted(nowUtc);
        load.BumpDraftUpdated(nowUtc);

        await db.SaveChangesAsync(ct);
        await storage.DeleteIfExistsAsync(attachment.StorageBucket, attachment.StorageObjectKey, CancellationToken.None);

        return Result<AttachmentDeletionResultDto>.Success(
            new AttachmentDeletionResultDto(
                true,
                load.RowVersion.ToString(),
                load.DraftVersion));
    }

    public async Task<Result<AttachmentContentStream>> GetContentAsync(Guid loadId, Guid attachmentId, CancellationToken ct)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<AttachmentContentStream>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var load = await db.Loads.AsNoTracking().FirstOrDefaultAsync(x => x.LoadId == loadId && !x.IsDeleted, ct);
        if (load is null)
        {
            return Result<AttachmentContentStream>.Failure(
                new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
        }

        var attachment = await db.LoadAttachments.AsNoTracking().FirstOrDefaultAsync(
            a => a.AttachmentId == attachmentId && a.LoadId == loadId && !a.IsDeleted && a.UploadStatus == "Uploaded",
            ct);
        if (attachment is null)
        {
            return Result<AttachmentContentStream>.Failure(
                new DomainError("TransportRequests.Loads.AttachmentNotFound", ErrorKind.NotFound));
        }

        if (attachment.ScanStatus == "Quarantined" && !actor.IsInAnyRole(HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.Admin))
        {
            return Result<AttachmentContentStream>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        if (attachment.ScanStatus == "Pending" && !actor.IsInAnyRole(HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.Admin))
        {
            return Result<AttachmentContentStream>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var isOwnerOrAdmin = IsOwnerOrAdmin(load);
        var actorAccount = actor.AccountId ?? actor.ActorUserId.Value;
        var isFundedWinner = !isOwnerOrAdmin
            && activeAwardAccess is not null
            && await activeAwardAccess.HasFundedAwardAccessAsync(loadId, actorAccount, ct);

        if (attachment.AttachmentCategory == "SupportingDocument" && !isOwnerOrAdmin && !isFundedWinner)
        {
            return Result<AttachmentContentStream>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        if (isFundedWinner && attachment.ScanStatus != "Clean")
        {
            return Result<AttachmentContentStream>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        if (!isOwnerOrAdmin && !isFundedWinner && (load.LoadStatus != "Published" || attachment.ScanStatus != "Clean"))
        {
            return Result<AttachmentContentStream>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var stream = await storage.OpenReadAsync(attachment.StorageBucket, attachment.StorageObjectKey, ct);
        if (stream is null)
        {
            return Result<AttachmentContentStream>.Failure(
                new DomainError("TransportRequests.Loads.AttachmentNotFound", ErrorKind.NotFound));
        }

        return Result<AttachmentContentStream>.Success(
            new AttachmentContentStream(
                stream,
                attachment.MimeType,
                attachment.OriginalFileName,
                ForceAttachment: attachment.ScanStatus == "Quarantined"));
    }

    private bool IsOwnerOrAdmin(Load load)
    {
        if (actor.IsInAnyRole(HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.Admin))
        {
            return true;
        }
        var actorAccount = actor.AccountId ?? actor.ActorUserId!.Value;
        return load.OwnerAccountId == actorAccount;
    }

    internal static LoadAttachmentDto ToDto(LoadAttachment a) => ToDto(a, null);

    internal static LoadAttachmentDto ToDto(LoadAttachment a, Load? load) => new(
        a.AttachmentId,
        a.AttachmentCategory,
        a.DocumentTypeId,
        a.CustomDocumentTypeName,
        a.DisplayOrder,
        a.OriginalFileName,
        a.MimeType,
        a.FileExtension,
        a.FileSizeBytes,
        a.UploadStatus,
        a.ScanStatus,
        a.CreatedAtUtc,
        $"/api/v1/transport-requests/loads/{a.LoadId}/attachments/{a.AttachmentId}/content",
        load?.RowVersion.ToString(),
        load?.DraftVersion,
        a.LegalHoldActive,
        a.LegalHoldReason);
}
