using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Hamoola.BuildingBlocks.Geography;
using Hamoola.BuildingBlocks.Governance;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.BuildingBlocks.Results;
using Hamoola.Modules.TransportRequests.Application.Abstractions;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Attachments;
using Hamoola.Modules.TransportRequests.Application.Features.Loads.Shared;
using Hamoola.Modules.TransportRequests.Domain.Loads;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.TransportRequests.Application.Features.Loads.Drafts;

/// <summary>
/// Implements PH01 Bulk Load Creation (<c>DEC-PROD-004</c> / <c>DEC-PROD-005</c>):
/// creates 1..N independent <c>Draft</c> loads atomically (<c>All-or-Nothing</c>), linked by
/// lightweight <c>CreationBatchId</c> + <c>BatchSequenceNumber</c>, guarded by
/// <c>IdempotencyKey</c> + SHA-256 <c>PayloadHash</c> (<c>409</c> on mismatch), with
/// independent physical attachment copies and orphan cleanup on failure.
/// </summary>
internal sealed class BulkLoadCreationService(
    ITransportRequestsDbContext db,
    ICurrentActorContext actor,
    IGeographyReferenceReader geoReader,
    IGovernancePolicyReader governanceReader,
    LoadLocationResolver locationResolver,
    LoadItemsProcessor itemsProcessor,
    ILoadAttachmentStorage attachmentStorage,
    TimeProvider timeProvider)
{
    private const long MaxTotalCopiedAttachmentBytes = 150L * 1024 * 1024;
    private static readonly JsonSerializerOptions CanonicalJson = new(JsonSerializerDefaults.Web);

    public async Task<Result<BulkCreateDraftsResultDto>> BulkCreateDraftsAsync(
        BulkCreateDraftsRequest request,
        string? headerIdempotencyKey,
        CancellationToken ct)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<BulkCreateDraftsResultDto>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var idempotencyKey = !string.IsNullOrWhiteSpace(headerIdempotencyKey)
            ? headerIdempotencyKey.Trim()
            : request.IdempotencyKey?.Trim();

        if (string.IsNullOrWhiteSpace(idempotencyKey) || idempotencyKey.Length > 128)
        {
            return Result<BulkCreateDraftsResultDto>.Failure(
                new DomainError("TransportRequests.Loads.BulkIdempotencyRequired", ErrorKind.Validation));
        }

        if (request.Trips is null || request.Trips.Count == 0)
        {
            return Result<BulkCreateDraftsResultDto>.Failure(
                new DomainError("TransportRequests.Loads.BulkTripsRequired", ErrorKind.Validation));
        }

        var gov = await governanceReader.GetPublishingContextAsync(ct);
        var maxPerBatch = Math.Max(1, gov.SystemSettings.MaxBulkLoadsPerBatch);
        if (request.Trips.Count > maxPerBatch)
        {
            return Result<BulkCreateDraftsResultDto>.Failure(
                new DomainError("TransportRequests.Loads.BulkBatchLimitExceeded", ErrorKind.Unprocessable));
        }

        var ownerAccountId = actor.AccountId ?? actor.ActorUserId.Value;
        var payloadHash = ComputePayloadHash(request);

        var existingBatch = await db.LoadCreationBatches
            .AsNoTracking()
            .FirstOrDefaultAsync(
                b => b.OwnerAccountId == ownerAccountId && b.IdempotencyKey == idempotencyKey,
                ct);

        if (existingBatch is not null)
        {
            if (!string.Equals(existingBatch.PayloadHashSha256, payloadHash, StringComparison.OrdinalIgnoreCase))
            {
                return Result<BulkCreateDraftsResultDto>.Failure(
                    new DomainError("TransportRequests.Loads.BulkIdempotencyPayloadMismatch", ErrorKind.Conflict));
            }

            return Result<BulkCreateDraftsResultDto>.Success(await BuildBatchResultAsync(existingBatch, ct));
        }

        // Validate attachment copy budget before starting DB transaction or writing files
        List<LoadAttachment> sourceAttachments = [];
        if (request.SourceLoadIdForAttachments.HasValue)
        {
            var srcLoad = await db.Loads
                .AsNoTracking()
                .FirstOrDefaultAsync(x => x.LoadId == request.SourceLoadIdForAttachments.Value && !x.IsDeleted, ct);
            if (srcLoad is null || srcLoad.OwnerAccountId != ownerAccountId)
            {
                return Result<BulkCreateDraftsResultDto>.Failure(
                    new DomainError("TransportRequests.Loads.NotFound", ErrorKind.NotFound));
            }

            sourceAttachments = await db.LoadAttachments
                .AsNoTracking()
                .Where(a => a.LoadId == srcLoad.LoadId && !a.IsDeleted && a.UploadStatus == "Uploaded" && a.ScanStatus == "Clean")
                .OrderBy(a => a.AttachmentCategory)
                .ThenBy(a => a.DisplayOrder)
                .ToListAsync(ct);

            var projectedBytes = sourceAttachments.Sum(a => a.FileSizeBytes) * request.Trips.Count;
            if (projectedBytes > MaxTotalCopiedAttachmentBytes)
            {
                return Result<BulkCreateDraftsResultDto>.Failure(
                    new DomainError("TransportRequests.Loads.BulkAttachmentsTotalSizeExceeded", ErrorKind.Unprocessable));
            }
        }

        var isCommercial = actor.IsInAnyRole(
            HamoolaActorRoles.Admin,
            HamoolaActorRoles.SuperAdmin,
            HamoolaActorRoles.FinanceAdmin)
            || (string.Equals(actor.AccountType, "SHIPPER_BUSINESS", StringComparison.OrdinalIgnoreCase)
                && string.Equals(actor.VerificationStatus, "VERIFIED", StringComparison.OrdinalIgnoreCase))
            || string.Equals(actor.AccountType, "TRANSPORT_PARTNER", StringComparison.OrdinalIgnoreCase);

        var loadSource = string.IsNullOrWhiteSpace(request.LoadSource) ? "ShipperLoad" : request.LoadSource.Trim();
        var bookingModel = string.IsNullOrWhiteSpace(request.BookingModel) ? "Spot" : request.BookingModel.Trim();
        var nowUtc = timeProvider.GetUtcNow();

        var totalPlannedWeightKg = request.Trips.Sum(t => t.EstimatedTotalWeightKg ?? 0m);
        var batch = LoadCreationBatch.Create(
            ownerAccountId: ownerAccountId,
            createdByActorUserId: actor.ActorUserId.Value,
            idempotencyKey: idempotencyKey,
            payloadHashSha256: payloadHash,
            requestedCount: request.Trips.Count,
            totalPlannedWeightKg: totalPlannedWeightKg > 0m ? totalPlannedWeightKg : null,
            batchLabel: request.BatchLabel,
            nowUtc: nowUtc);

        var copiedStorageObjects = new List<(string Bucket, string Key)>();
        var createdLoads = new List<Load>(request.Trips.Count);
        DomainError? domainFailure = null;

        try
        {
            await db.ExecuteInTransactionAsync(async token =>
            {
                db.LoadCreationBatches.Add(batch);

                var pendingItems = new List<LoadItem>();
                var pendingHandlings = new List<LoadHandlingRequirement>();
                var pendingAttachments = new List<LoadAttachment>();

                for (var idx = 0; idx < request.Trips.Count; idx++)
                {
                    var trip = request.Trips[idx];
                    var seq = idx + 1;

                    if (trip.EstimatedTotalWeightKg is null or <= 0m)
                    {
                        domainFailure = new DomainError("TransportRequests.Loads.InvalidBulkTripWeight", ErrorKind.Validation);
                        throw new BulkValidationAbortException();
                    }

                    var load = Load.CreateDraft(
                        ownerAccountId,
                        loadSource,
                        bookingModel,
                        idempotencyKey: null,
                        nowUtc);
                    load.AssignCreationBatch(batch.CreationBatchId, seq);

                    List<LoadLocation> tripStops = [];
                    if (request.Locations is { Count: > 0 })
                    {
                        var locRes = await locationResolver.ResolveStopsAsync(load.LoadId, request.Locations, token, isPublish: false);
                        if (!locRes.IsSuccess)
                        {
                            domainFailure = locRes.Error!;
                            throw new BulkValidationAbortException();
                        }

                        tripStops = locRes.Value!.Select(b => b.Entity).ToList();
                        db.LoadLocations.AddRange(tripStops);
                    }

                    var distanceKm = LoadLocationResolver.ComputeApproximateDistanceKm(tripStops);

                    load.UpdateDraftDetails(
                        shipperReferenceNumber: trip.ShipperReferenceNumber ?? request.ShipperReferenceNumber,
                        externalClientName: request.ExternalClientName,
                        externalClientReference: request.ExternalClientReference,
                        primaryCargoCategoryId: request.PrimaryCargoCategoryId,
                        customCargoCategoryName: request.CustomCargoCategoryName,
                        weightInputMode: string.IsNullOrWhiteSpace(request.WeightInputMode) ? "TotalWeight" : request.WeightInputMode,
                        enteredWeightValue: trip.EnteredWeightValue ?? trip.EstimatedTotalWeightKg,
                        preferredWeightUnitId: request.PreferredWeightUnitId,
                        estimatedTotalWeightKg: trip.EstimatedTotalWeightKg,
                        estimatedTotalVolumeCbm: trip.EstimatedTotalVolumeCbm ?? request.EstimatedTotalVolumeCbm,
                        pickupWindowStartUtc: trip.PickupWindowStartUtc ?? request.PickupWindowStartUtc,
                        pickupWindowEndUtc: trip.PickupWindowEndUtc ?? request.PickupWindowEndUtc,
                        deliveryDeadlineUtc: trip.DeliveryDeadlineUtc ?? request.DeliveryDeadlineUtc,
                        estimatedDistanceKm: distanceKm,
                        truckTypeSelectionMode: request.TruckTypeSelectionMode ?? "Standard",
                        selectedPresetId: request.SelectedPresetId,
                        truckTypeId: request.TruckTypeId,
                        customTruckSpecification: request.CustomTruckSpecification,
                        bodyTypeId: request.BodyTypeId,
                        trailerTypeId: request.TrailerTypeId,
                        requiredTempMinC: request.RequiredTempMinC,
                        requiredTempMaxC: request.RequiredTempMaxC,
                        tempControlMode: request.TempControlMode,
                        requiresSpecialPermit: request.RequiresSpecialPermit,
                        handlingInstructions: trip.HandlingInstructions ?? request.HandlingInstructions,
                        declaredCargoValue: request.DeclaredCargoValue,
                        declaredCargoCurrencyCode: request.DeclaredCargoCurrencyCode,
                        isNegotiable: request.IsNegotiable,
                        freightPriceAmount: trip.FreightPriceAmount ?? request.FreightPriceAmount,
                        loadCurrency: request.LoadCurrency,
                        nowUtc: nowUtc,
                        isInitialCreate: true);

                    if (request.Items is { Count: > 0 })
                    {
                        var itemsRes = await itemsProcessor.BuildValidatedItemsAsync(
                            load.LoadId,
                            request.Items,
                            tripStops,
                            gov.SystemSettings.MaxItemsPerLoad,
                            token,
                            request.PrimaryCargoCategoryId,
                            isCommercial);
                        if (!itemsRes.IsSuccess)
                        {
                            domainFailure = itemsRes.Error!;
                            throw new BulkValidationAbortException();
                        }

                        pendingItems.AddRange(itemsRes.Value!);
                    }

                    if (request.HandlingRequirements is { Count: > 0 })
                    {
                        var handlingRes = await LoadDraftsService.BuildValidatedHandlingRequirementsAsync(
                            load.LoadId,
                            request.HandlingRequirements,
                            load.BodyTypeId,
                            load.TrailerTypeId,
                            geoReader,
                            isPublish: false,
                            nowUtc,
                            token);
                        if (!handlingRes.IsSuccess)
                        {
                            domainFailure = handlingRes.Error!;
                            throw new BulkValidationAbortException();
                        }

                        pendingHandlings.AddRange(handlingRes.Value!.Entities);
                    }

                    foreach (var srcAtt in sourceAttachments)
                    {
                        await using var stream = await attachmentStorage.OpenReadAsync(srcAtt.StorageBucket, srcAtt.StorageObjectKey, token);
                        if (stream is null) continue;
                        using var ms = new MemoryStream();
                        await stream.CopyToAsync(ms, token);
                        var newAttId = Guid.CreateVersion7();
                        var stored = await attachmentStorage.SaveAsync(load.LoadId, newAttId, srcAtt.FileExtension, ms.ToArray(), token);
                        copiedStorageObjects.Add((stored.Bucket, stored.ObjectKey));

                        pendingAttachments.Add(LoadAttachment.CreateUploadedClean(
                            attachmentId: newAttId,
                            loadId: load.LoadId,
                            uploadedByAccountId: ownerAccountId,
                            attachmentCategory: srcAtt.AttachmentCategory,
                            documentTypeId: srcAtt.DocumentTypeId,
                            customDocumentTypeName: srcAtt.CustomDocumentTypeName,
                            displayOrder: srcAtt.DisplayOrder,
                            originalFileName: srcAtt.OriginalFileName,
                            mimeType: srcAtt.MimeType,
                            fileExtension: srcAtt.FileExtension,
                            fileSizeBytes: stored.SizeBytes,
                            fileHashSha256: stored.Sha256Hex,
                            storageBucket: stored.Bucket,
                            storageObjectKey: stored.ObjectKey,
                            nowUtc: nowUtc));
                    }

                    db.Loads.Add(load);
                    createdLoads.Add(load);
                }

                // Persist parent batch + loads + locations first so FK constraints on items/attachments succeed
                await db.SaveChangesAsync(token);

                if (pendingItems.Count > 0) db.LoadItems.AddRange(pendingItems);
                if (pendingHandlings.Count > 0) db.LoadHandlingRequirements.AddRange(pendingHandlings);
                if (pendingAttachments.Count > 0) db.LoadAttachments.AddRange(pendingAttachments);
                if (pendingItems.Count > 0 || pendingHandlings.Count > 0 || pendingAttachments.Count > 0)
                {
                    await db.SaveChangesAsync(token);
                }
            }, ct);
        }
        catch (BulkValidationAbortException)
        {
            await CleanupOrphanFilesAsync(copiedStorageObjects);
            return Result<BulkCreateDraftsResultDto>.Failure(
                domainFailure ?? new DomainError("TransportRequests.Loads.BulkCreationFailed", ErrorKind.Validation));
        }
        catch
        {
            await CleanupOrphanFilesAsync(copiedStorageObjects);
            throw;
        }

        return Result<BulkCreateDraftsResultDto>.Success(await BuildBatchResultAsync(batch, ct));
    }

    public async Task<Result<IReadOnlyList<BulkBatchSummaryDto>>> ListMyBatchesAsync(CancellationToken ct)
    {
        if (!actor.IsAuthenticated || actor.ActorUserId is null)
        {
            return Result<IReadOnlyList<BulkBatchSummaryDto>>.Failure(
                new DomainError("Common.Auth.Unauthorized", ErrorKind.Unauthorized));
        }

        var ownerAccountId = actor.AccountId ?? actor.ActorUserId.Value;
        var batches = await db.LoadCreationBatches
            .AsNoTracking()
            .Where(b => b.OwnerAccountId == ownerAccountId)
            .OrderByDescending(b => b.CreatedAtUtc)
            .Take(30)
            .ToListAsync(ct);

        if (batches.Count == 0)
        {
            return Result<IReadOnlyList<BulkBatchSummaryDto>>.Success([]);
        }

        var batchIds = batches.Select(b => b.CreationBatchId).ToList();
        var loads = await db.Loads
            .AsNoTracking()
            .Where(l => l.CreationBatchId.HasValue && batchIds.Contains(l.CreationBatchId.Value) && !l.IsDeleted)
            .Select(l => new { l.CreationBatchId, l.LoadStatus })
            .ToListAsync(ct);

        var byBatch = loads.GroupBy(x => x.CreationBatchId!.Value)
            .ToDictionary(g => g.Key, g => g.ToList());

        var result = batches.Select(b =>
        {
            var rows = byBatch.TryGetValue(b.CreationBatchId, out var list) ? list : [];
            return new BulkBatchSummaryDto(
                b.CreationBatchId,
                b.BatchLabel,
                b.RequestedCount,
                rows.Count,
                rows.Count(r => r.LoadStatus == "Draft"),
                rows.Count(r => r.LoadStatus == "Published"),
                rows.Count(r => r.LoadStatus is "EscrowFunded" or "InTransit"),
                rows.Count(r => r.LoadStatus == "Completed"),
                b.TotalPlannedWeightKg,
                b.CreatedAtUtc);
        }).ToList();

        return Result<IReadOnlyList<BulkBatchSummaryDto>>.Success(result);
    }

    private async Task<BulkCreateDraftsResultDto> BuildBatchResultAsync(LoadCreationBatch batch, CancellationToken ct)
    {
        var loads = await db.Loads
            .AsNoTracking()
            .Where(l => l.CreationBatchId == batch.CreationBatchId && !l.IsDeleted)
            .OrderBy(l => l.BatchSequenceNumber)
            .ToListAsync(ct);

        var items = loads.Select(l => new BulkCreatedLoadItemDto(
            l.LoadId,
            l.PublicLoadNumber ?? string.Empty,
            l.BatchSequenceNumber ?? 0,
            l.LoadStatus,
            l.EstimatedTotalWeightKg,
            l.FreightPriceAmount,
            l.LoadCurrency,
            l.PickupWindowStartUtc,
            l.RowVersion.ToString())).ToList();

        return new BulkCreateDraftsResultDto(
            batch.CreationBatchId,
            batch.BatchLabel,
            batch.RequestedCount,
            items.Count,
            batch.TotalPlannedWeightKg,
            batch.CreatedAtUtc,
            items);
    }

    private async Task CleanupOrphanFilesAsync(List<(string Bucket, string Key)> copiedStorageObjects)
    {
        foreach (var (bucket, key) in copiedStorageObjects)
        {
            try
            {
                await attachmentStorage.DeleteIfExistsAsync(bucket, key, CancellationToken.None);
            }
            catch
            {
                // Best-effort cleanup on rollback
            }
        }
    }

    private static string ComputePayloadHash(BulkCreateDraftsRequest request)
    {
        var normalized = request with { IdempotencyKey = null };
        var json = JsonSerializer.Serialize(normalized, CanonicalJson);
        return Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(json)));
    }

    private sealed class BulkValidationAbortException : Exception { }
}
