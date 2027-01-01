using System.Security.Cryptography;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Marketplace;
using Hamoola.BuildingBlocks.Results;
using Hamoola.BuildingBlocks.Storage;
using Hamoola.BuildingBlocks.TransportRequests;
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

    public async Task<Result<LoadDispatchDocumentsDto>> GetDispatchDocumentsAsync(Guid loadId, CancellationToken ct)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<LoadDispatchDocumentsDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var load = await db.Loads.AsNoTracking().FirstOrDefaultAsync(x => x.LoadId == loadId && !x.IsDeleted, ct);
        if (load is null)
        {
            return Result<LoadDispatchDocumentsDto>.Failure(
                new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
        }

        var isOwnerOrAdmin = IsOwnerOrAdmin(load);
        var isOwner = IsAuthorizedOwner(load);
        var actorAccount = actor.AccountId ?? actor.ActorUserId.Value;
        var isFundedWinner = !isOwnerOrAdmin
            && activeAwardAccess is not null
            && await activeAwardAccess.HasFundedAwardAccessAsync(loadId, actorAccount, ct);

        if (!isOwnerOrAdmin && !isFundedWinner)
        {
            return Result<LoadDispatchDocumentsDto>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var isCommercialOwner = IsCommercialShipperEligible(actor, load.LoadSource);
        var readiness = await DispatchDocumentsEvaluator.EvaluateAsync(
            db,
            geoReader,
            load,
            ct,
            isCommercialShipper: !isOwner || isCommercialOwner);
        var projected = DispatchDocumentsEvaluator.ApplyViewerProjection(readiness, includeOwnerInternalDetails: isOwnerOrAdmin);
        var canMutateStatus = isOwner && DispatchDocumentsEvaluator.CanOwnerMutateDispatchDocsInStatus(load.LoadStatus);

        var items = projected.Items.Select(item =>
        {
            var eligibleByVisibility = projected.EvaluationSource == DispatchDocumentsEvaluator.EvaluationSourceSnapshot
                || isCommercialOwner
                || item.VisibleToIndividualShipper;
            var canUploadThis = canMutateStatus
                && eligibleByVisibility
                && item.RequirementStage == "RequiredBeforeDispatch"
                && item.AttachmentId is null;
            var canReplaceThis = canMutateStatus
                && eligibleByVisibility
                && item.RequirementStage == "RequiredBeforeDispatch"
                && item.AttachmentId.HasValue
                && !item.LegalHoldActive;

            return new LoadDispatchDocumentItemDto(
                DocumentTypeId: item.DocumentTypeId,
                DocumentTypeCode: item.DocumentTypeCode,
                DocumentTypeNameAr: item.DocumentTypeNameAr,
                DocumentTypeNameEn: item.DocumentTypeNameEn,
                RequirementStage: item.RequirementStage,
                TriggerKind: item.TriggerKind,
                NotesAr: item.NotesAr,
                NotesEn: item.NotesEn,
                Status: item.Status,
                ResponsibleParty: item.ResponsibleParty,
                VisibleToIndividualShipper: item.VisibleToIndividualShipper,
                AttachmentId: item.AttachmentId,
                OriginalFileName: item.OriginalFileName,
                CustomDocumentTypeName: item.CustomDocumentTypeName,
                ScanStatus: item.ScanStatus,
                LegalHoldActive: item.LegalHoldActive,
                QuarantinedReason: item.QuarantinedReason,
                CanUpload: canUploadThis,
                CanReplace: canReplaceThis,
                RequiresCustomDescription: item.RequiresCustomDescription);
        }).ToList();

        return Result<LoadDispatchDocumentsDto>.Success(new LoadDispatchDocumentsDto(
            LoadId: load.LoadId,
            LoadStatus: load.LoadStatus,
            LoadRowVersion: load.RowVersion.ToString(),
            IsReadyForDispatch: projected.IsReadyForDispatch,
            EvaluationSource: projected.EvaluationSource,
            SnapshotCycleNumber: projected.SnapshotCycleNumber,
            CanUploadOrReplace: canMutateStatus,
            Items: items));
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

        var loadCheck = await db.Loads.AsNoTracking().FirstOrDefaultAsync(x => x.LoadId == loadId && !x.IsDeleted, ct);
        if (loadCheck is null)
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
        }

        var actorAccount = actor.AccountId ?? actor.ActorUserId.Value;
        if (loadCheck.OwnerAccountId != actorAccount)
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var isDraft = loadCheck.LoadStatus == "Draft";
        var isPostPublish = DispatchDocumentsEvaluator.CanOwnerMutateDispatchDocsInStatus(loadCheck.LoadStatus);
        if (!isDraft && !isPostPublish)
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

        string? postPublishEvalSource = null;
        DispatchDocumentRequirementItemDto? postPublishReq = null;
        if (!isDraft)
        {
            if (category != "SupportingDocument" || !command.DocumentTypeId.HasValue)
            {
                return Result<LoadAttachmentDto>.Failure(
                    new DomainError("TransportRequests.Loads.PostPublishAttachmentNotAllowed", ErrorKind.Unprocessable));
            }

            (postPublishEvalSource, postPublishReq) = await DispatchDocumentsEvaluator.FindPostPublishRequirementAsync(
                db, geoReader, loadCheck, command.DocumentTypeId.Value, ct);
            if (postPublishReq is null)
            {
                return Result<LoadAttachmentDto>.Failure(
                    new DomainError("TransportRequests.Loads.PostPublishAttachmentNotAllowed", ErrorKind.Unprocessable));
            }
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

            // For published loads governed by a frozen publish snapshot, honor the historical snapshot requirement
            // even if Admin later deactivated the DocumentType or changed its visibility flag (avoids dispatch deadlock).
            var useSnapshotContract = !isDraft
                && postPublishEvalSource == DispatchDocumentsEvaluator.EvaluationSourceSnapshot
                && postPublishReq is not null;

            var docType = useSnapshotContract
                ? await geoReader.GetDocumentTypeByIdAsync(command.DocumentTypeId.Value, ct)
                : await geoReader.GetActiveDocumentTypeAsync(command.DocumentTypeId.Value, ct);
            if (docType is null)
            {
                return Result<LoadAttachmentDto>.Failure(
                    new DomainError("TransportRequests.Loads.DocumentTypeNotActive", ErrorKind.Unprocessable));
            }

            var visibleToIndividual = useSnapshotContract
                ? postPublishReq!.VisibleToIndividualShipper
                : docType.VisibleToIndividualShipper;
            if (!visibleToIndividual && !IsCommercialShipperEligible(actor, loadCheck.LoadSource))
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
        var attachmentId = Guid.CreateVersion7();
        StoredAttachmentObject? stored = null;
        Result<LoadAttachmentDto> result = Result<LoadAttachmentDto>.Failure(
            new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));

        try
        {
            await db.ExecuteInTransactionAsync(async token =>
            {
                await db.LockLoadRowForUpdateAsync(loadId, token);
                var load = await db.Loads.FirstOrDefaultAsync(x => x.LoadId == loadId && !x.IsDeleted, token);
                if (load is null)
                {
                    result = Result<LoadAttachmentDto>.Failure(
                        new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
                    return;
                }

                var stillDraft = load.LoadStatus == "Draft";
                var stillPostPublish = DispatchDocumentsEvaluator.CanOwnerMutateDispatchDocsInStatus(load.LoadStatus);
                if (!stillDraft && !stillPostPublish)
                {
                    result = Result<LoadAttachmentDto>.Failure(
                        new DomainError("TransportRequests.Loads.DraftNotAvailable", ErrorKind.Conflict));
                    return;
                }

                var existingActive = await db.LoadAttachments
                    .AsNoTracking()
                    .Where(a => a.LoadId == loadId && !a.IsDeleted)
                    .ToListAsync(token);

                var sameCategory = existingActive.Where(a => a.AttachmentCategory == category).ToList();
                if (sameCategory.Count >= maxCount)
                {
                    result = Result<LoadAttachmentDto>.Failure(
                        new DomainError("TransportRequests.Loads.MaxAttachmentsExceeded", ErrorKind.Unprocessable));
                    return;
                }

                if (existingActive.Any(a => string.Equals(a.FileHashSha256, hashHex, StringComparison.OrdinalIgnoreCase)))
                {
                    result = Result<LoadAttachmentDto>.Failure(
                        new DomainError("TransportRequests.Loads.DuplicateAttachmentFile", ErrorKind.Conflict));
                    return;
                }

                var nextOrder = sameCategory.Count > 0 ? sameCategory.Max(a => a.DisplayOrder) + 1 : 1;
                stored = await storage.SaveAsync(loadId, attachmentId, format.FileExtension, payloadBytes, token);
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

                if (!stillDraft)
                {
                    db.LoadStatusHistory.Add(LoadStatusHistory.RecordTransition(
                        load.LoadId,
                        fromStatus: load.LoadStatus,
                        toStatus: load.LoadStatus,
                        changedByAccountId: actorAccount,
                        changedByActorUserId: actor.ActorUserId,
                        actorRole: actor.ActorRole ?? string.Empty,
                        reasonCode: "ATTACHMENT_UPLOADED_POST_PUBLISH",
                        reasonNotes: $"Uploaded {format.SafeFileName} ({entity.AttachmentId})",
                        occurredAtUtc: nowUtc));
                }

                await db.SaveChangesAsync(token);
                result = Result<LoadAttachmentDto>.Success(ToDto(entity, load));
            }, ct);
        }
        catch
        {
            if (stored is not null)
            {
                await storage.DeleteIfExistsAsync(stored.Bucket, stored.ObjectKey, CancellationToken.None);
            }
            throw;
        }

        if (!result.IsSuccess && stored is not null)
        {
            await storage.DeleteIfExistsAsync(stored.Bucket, stored.ObjectKey, CancellationToken.None);
        }

        return result;
    }

    /// <summary>
    /// Safely replaces an existing SupportingDocument atomically without ever losing the previous file on failure.
    /// Respects LegalHold, owner-only permissions, EXIF stripping (fail-closed), and row-level concurrency lock (1C.1).
    /// </summary>
    public async Task<Result<LoadAttachmentDto>> ReplaceAsync(
        Guid loadId,
        Guid attachmentId,
        UploadLoadAttachmentCommand command,
        string? expectedLoadRowVersion,
        CancellationToken ct)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var loadCheck = await db.Loads.AsNoTracking().FirstOrDefaultAsync(x => x.LoadId == loadId && !x.IsDeleted, ct);
        if (loadCheck is null)
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
        }

        var actorAccount = actor.AccountId ?? actor.ActorUserId.Value;
        if (loadCheck.OwnerAccountId != actorAccount)
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("Common.Auth.Forbidden", ErrorKind.Forbidden));
        }

        var isDraft = loadCheck.LoadStatus == "Draft";
        var isPostPublish = DispatchDocumentsEvaluator.CanOwnerMutateDispatchDocsInStatus(loadCheck.LoadStatus);
        if (!isDraft && !isPostPublish)
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.DraftNotAvailable", ErrorKind.Conflict));
        }

        var targetCheck = await db.LoadAttachments.AsNoTracking().FirstOrDefaultAsync(
            a => a.AttachmentId == attachmentId && a.LoadId == loadId && !a.IsDeleted,
            ct);
        if (targetCheck is null)
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.AttachmentNotFound", ErrorKind.NotFound));
        }

        if (targetCheck.LegalHoldActive)
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.AttachmentUnderLegalHold", ErrorKind.Conflict));
        }

        if (targetCheck.AttachmentCategory != "SupportingDocument" || !targetCheck.DocumentTypeId.HasValue)
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.ReplaceRequiresSupportingDoc", ErrorKind.Unprocessable));
        }

        string? postPublishEvalSource = null;
        DispatchDocumentRequirementItemDto? postPublishReq = null;
        if (!isDraft)
        {
            (postPublishEvalSource, postPublishReq) = await DispatchDocumentsEvaluator.FindPostPublishRequirementAsync(
                db, geoReader, loadCheck, targetCheck.DocumentTypeId.Value, ct);
            if (postPublishReq is null)
            {
                return Result<LoadAttachmentDto>.Failure(
                    new DomainError("TransportRequests.Loads.PostPublishAttachmentNotAllowed", ErrorKind.Unprocessable));
            }
        }

        var formatRes = FileSignatureValidator.Validate("SupportingDocument", command.OriginalFileName, command.Content);
        if (!formatRes.IsSuccess)
        {
            return Result<LoadAttachmentDto>.Failure(formatRes.Error!);
        }

        var gov = await governanceReader.GetPublishingContextAsync(ct);
        var configuredMaxBytes = Math.Min(HardMaxDocBytes, gov.SystemSettings.MaxSupportingDocSizeMb * 1_048_576L);
        if (command.Content.LongLength <= 0 || command.Content.LongLength > configuredMaxBytes)
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.AttachmentSizeExceeded", ErrorKind.Unprocessable));
        }

        var useSnapshotContract = !isDraft
            && postPublishEvalSource == DispatchDocumentsEvaluator.EvaluationSourceSnapshot
            && postPublishReq is not null;

        var docType = useSnapshotContract
            ? await geoReader.GetDocumentTypeByIdAsync(targetCheck.DocumentTypeId.Value, ct)
            : await geoReader.GetActiveDocumentTypeAsync(targetCheck.DocumentTypeId.Value, ct);
        if (docType is null)
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.DocumentTypeNotActive", ErrorKind.Unprocessable));
        }

        var visibleToIndividual = useSnapshotContract
            ? postPublishReq!.VisibleToIndividualShipper
            : docType.VisibleToIndividualShipper;
        if (!visibleToIndividual && !IsCommercialShipperEligible(actor, loadCheck.LoadSource))
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.DocumentTypeCommercialOnly", ErrorKind.Forbidden));
        }

        var customDocName = targetCheck.CustomDocumentTypeName;
        if (!string.IsNullOrWhiteSpace(command.CustomDocumentTypeName))
        {
            customDocName = command.CustomDocumentTypeName.Trim();
        }
        if (docType.RequiresCustomDescription && string.IsNullOrWhiteSpace(customDocName))
        {
            return Result<LoadAttachmentDto>.Failure(
                new DomainError("TransportRequests.Loads.CustomDocumentTypeNameRequired", ErrorKind.Validation));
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
        var newAttachmentId = Guid.CreateVersion7();
        StoredAttachmentObject? stored = null;
        string? oldDraftBucket = null;
        string? oldDraftKey = null;
        Result<LoadAttachmentDto> result = Result<LoadAttachmentDto>.Failure(
            new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));

        try
        {
            // Persist replacement bytes to disk BEFORE touching the database record.
            stored = await storage.SaveAsync(loadId, newAttachmentId, format.FileExtension, payloadBytes, ct);

            await db.ExecuteInTransactionAsync(async token =>
            {
                await db.LockLoadRowForUpdateAsync(loadId, token);
                var load = await db.Loads.FirstOrDefaultAsync(x => x.LoadId == loadId && !x.IsDeleted, token);
                if (load is null)
                {
                    result = Result<LoadAttachmentDto>.Failure(
                        new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
                    return;
                }

                if (!string.IsNullOrWhiteSpace(expectedLoadRowVersion)
                    && (!uint.TryParse(expectedLoadRowVersion.Trim(), out var expectedVer) || load.RowVersion != expectedVer))
                {
                    result = Result<LoadAttachmentDto>.Failure(
                        new DomainError("Common.Concurrency.Conflict", ErrorKind.Conflict));
                    return;
                }

                var stillDraft = load.LoadStatus == "Draft";
                var stillPostPublish = DispatchDocumentsEvaluator.CanOwnerMutateDispatchDocsInStatus(load.LoadStatus);
                if (!stillDraft && !stillPostPublish)
                {
                    result = Result<LoadAttachmentDto>.Failure(
                        new DomainError("TransportRequests.Loads.DraftNotAvailable", ErrorKind.Conflict));
                    return;
                }

                var oldAttachment = await db.LoadAttachments.FirstOrDefaultAsync(
                    a => a.AttachmentId == attachmentId && a.LoadId == loadId && !a.IsDeleted,
                    token);
                if (oldAttachment is null)
                {
                    result = Result<LoadAttachmentDto>.Failure(
                        new DomainError("TransportRequests.Loads.AttachmentNotFound", ErrorKind.NotFound));
                    return;
                }

                if (oldAttachment.LegalHoldActive)
                {
                    result = Result<LoadAttachmentDto>.Failure(
                        new DomainError("TransportRequests.Loads.AttachmentUnderLegalHold", ErrorKind.Conflict));
                    return;
                }

                var duplicateOther = await db.LoadAttachments
                    .AsNoTracking()
                    .AnyAsync(a => a.LoadId == loadId
                                && !a.IsDeleted
                                && a.AttachmentId != oldAttachment.AttachmentId
                                && a.FileHashSha256 == hashHex, token);
                if (duplicateOther)
                {
                    result = Result<LoadAttachmentDto>.Failure(
                        new DomainError("TransportRequests.Loads.DuplicateAttachmentFile", ErrorKind.Conflict));
                    return;
                }

                if (string.Equals(oldAttachment.FileHashSha256, hashHex, StringComparison.OrdinalIgnoreCase))
                {
                    result = Result<LoadAttachmentDto>.Failure(
                        new DomainError("TransportRequests.Loads.DuplicateAttachmentFile", ErrorKind.Conflict));
                    return;
                }

                var nowUtc = timeProvider.GetUtcNow();
                var preservedOrder = oldAttachment.DisplayOrder;
                var oldFileName = oldAttachment.OriginalFileName;
                var preserveOldDiskFile = !stillDraft || oldAttachment.ScanStatus == "Quarantined";
                if (!preserveOldDiskFile)
                {
                    oldDraftBucket = oldAttachment.StorageBucket;
                    oldDraftKey = oldAttachment.StorageObjectKey;
                }

                // 1) Soft-delete previous record first inside this transaction so unique active indexes stay satisfied
                //    without referencing newAttachmentId before it is inserted (fk_load_attachments_replaced_by).
                oldAttachment.MarkSoftDeleted(nowUtc);
                await db.SaveChangesAsync(token);

                var newEntity = LoadAttachment.CreateUploadedClean(
                    attachmentId: newAttachmentId,
                    loadId: loadId,
                    uploadedByAccountId: actorAccount,
                    attachmentCategory: "SupportingDocument",
                    documentTypeId: oldAttachment.DocumentTypeId,
                    customDocumentTypeName: docType.RequiresCustomDescription ? customDocName : null,
                    displayOrder: preservedOrder,
                    originalFileName: format.SafeFileName,
                    mimeType: format.MimeType,
                    fileExtension: format.FileExtension,
                    fileSizeBytes: stored.SizeBytes,
                    fileHashSha256: stored.Sha256Hex,
                    storageBucket: stored.Bucket,
                    storageObjectKey: stored.ObjectKey,
                    nowUtc: nowUtc);

                db.LoadAttachments.Add(newEntity);
                await db.SaveChangesAsync(token);

                // 2) Link audit trail reference now that newAttachmentId exists in load_attachments.
                oldAttachment.SetReplacedBy(newAttachmentId, nowUtc);
                load.BumpDraftUpdated(nowUtc);

                if (!stillDraft)
                {
                    db.LoadStatusHistory.Add(LoadStatusHistory.RecordTransition(
                        load.LoadId,
                        fromStatus: load.LoadStatus,
                        toStatus: load.LoadStatus,
                        changedByAccountId: actorAccount,
                        changedByActorUserId: actor.ActorUserId,
                        actorRole: actor.ActorRole ?? string.Empty,
                        reasonCode: "ATTACHMENT_REPLACED",
                        reasonNotes: $"Replaced {oldFileName} ({oldAttachment.AttachmentId}) -> {format.SafeFileName} ({newAttachmentId})",
                        occurredAtUtc: nowUtc));
                }

                await db.SaveChangesAsync(token);
                result = Result<LoadAttachmentDto>.Success(ToDto(newEntity, load));
            }, ct);
        }
        catch
        {
            if (stored is not null)
            {
                await storage.DeleteIfExistsAsync(stored.Bucket, stored.ObjectKey, CancellationToken.None);
            }
            throw;
        }

        if (!result.IsSuccess && stored is not null)
        {
            await storage.DeleteIfExistsAsync(stored.Bucket, stored.ObjectKey, CancellationToken.None);
            return result;
        }

        if (oldDraftBucket is not null && oldDraftKey is not null)
        {
            await storage.DeleteIfExistsAsync(oldDraftBucket, oldDraftKey, CancellationToken.None);
        }

        return result;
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
                new DomainError("TransportRequests.Loads.PostPublishUseReplaceInstead", ErrorKind.Conflict));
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

    private bool IsAuthorizedOwner(Load load)
    {
        var actorAccount = actor.AccountId ?? actor.ActorUserId!.Value;
        if (load.OwnerAccountId != actorAccount)
        {
            return false;
        }

        return load.LoadSource switch
        {
            "Outbound" => actor.IsInAnyRole(HamoolaActorRoles.PartnerDispatcher),
            "ShipperLoad" => actor.IsInAnyRole(HamoolaActorRoles.ShipperOwner),
            _ => false,
        };
    }

    private bool IsOwnerOrAdmin(Load load)
    {
        if (actor.IsInAnyRole(HamoolaActorRoles.SuperAdmin, HamoolaActorRoles.Admin))
        {
            return true;
        }
        return IsAuthorizedOwner(load);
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
