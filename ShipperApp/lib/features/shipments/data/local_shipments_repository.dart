import 'dart:convert';

import 'package:path/path.dart' as p;
import 'package:sqflite/sqflite.dart';

import 'package:shipper_app/core/storage/database/draft_retention_cleanup_service.dart';
import 'package:shipper_app/core/storage/database/shipper_local_db.dart';
import 'package:shipper_app/features/shipments/domain/shipment_models.dart';
import 'package:shipper_app/features/shipments/domain/shipments_repository.dart';

/// SQLite-backed implementation of [ShipmentsRepository] following PH01 hybrid schema.
class LocalShipmentsRepository implements ShipmentsRepository {
  LocalShipmentsRepository({
    ShipperLocalDb? localDb,
    this.accountId = defaultAccountId,
    this.loadSource = DraftLoadSource.shipperLoad,
    DraftRetentionCleanupService? cleanupService,
    DateTime Function()? clock,
    this.seedDefaultsIfEmpty = true,
    Object? preferences, // Legacy ignored param retained for call-site safety.
    this.simulateOffline = false,
    this.simulateShipmentsError = false,
    this.simulateOfficialDraftsError = false,
    this.simulateVersionConflict = false,
    this.onBeforeCommitOfficialSave,
  })  : _localDb = localDb ?? ShipperLocalDb.instance,
        _clock = clock ?? DateTime.now,
        _cleanupService = cleanupService ??
            DraftRetentionCleanupService(
              localDb: localDb ?? ShipperLocalDb.instance,
              clock: clock ?? DateTime.now,
            );

  static const String defaultAccountId = 'shipper-default-account';

  /// Tracks per-database initial seed completion without adding extra SQLite tables.
  static final Expando<Set<String>> _seededAccountsByDb =
      Expando<Set<String>>('seeded_accounts');

  final ShipperLocalDb _localDb;
  final String accountId;
  final String loadSource;
  final DraftRetentionCleanupService _cleanupService;
  final DateTime Function() _clock;
  final bool seedDefaultsIfEmpty;

  bool simulateOffline;
  bool simulateShipmentsError;
  bool simulateOfficialDraftsError;
  bool simulateVersionConflict;

  /// Optional test hook invoked after capturing the snapshot and before final commit.
  Future<void> Function(String operationId)? onBeforeCommitOfficialSave;

  ShipperLocalDb get localDb => _localDb;

  @override
  Future<List<ShipmentSummary>> fetchShipments() async {
    if (simulateOffline || simulateShipmentsError) {
      throw StateError('Unable to fetch shipments');
    }
    return const <ShipmentSummary>[
      ShipmentSummary(
        id: 'sh-408',
        referenceNumber: '408',
        originCityAr: 'صنعاء',
        originCityEn: 'Sana\'a',
        destinationCityAr: 'عدن',
        destinationCityEn: 'Aden',
        distanceKm: 370,
        cargoCategoryAr: 'مواد غذائية ومشروبات',
        cargoCategoryEn: 'Food & Beverages',
        weightTons: 18.5,
        truckTypeAr: 'تريلا مسطحة',
        truckTypeEn: 'Flatbed Trailer',
        state: ShipmentOperationalState.inMarket,
        offerCount: 4,
      ),
      ShipmentSummary(
        id: 'sh-402',
        referenceNumber: '402',
        originCityAr: 'الحديدة',
        originCityEn: 'Al Hudaydah',
        destinationCityAr: 'تعز',
        destinationCityEn: 'Taiz',
        distanceKm: 260,
        cargoCategoryAr: 'مواد بناء وإنشاءات',
        cargoCategoryEn: 'Construction Materials',
        weightTons: 22.0,
        truckTypeAr: 'شاحنة ثقيلة',
        truckTypeEn: 'Heavy Truck',
        state: ShipmentOperationalState.awaitingEscrow,
        escrowRemainingHours: '01:45',
      ),
      ShipmentSummary(
        id: 'sh-406',
        referenceNumber: '406',
        originCityAr: 'صنعاء',
        originCityEn: 'Sana\'a',
        destinationCityAr: 'الحديدة',
        destinationCityEn: 'Al Hudaydah',
        distanceKm: 226,
        cargoCategoryAr: 'مواد غذائية ومشروبات',
        cargoCategoryEn: 'Food & Beverages',
        weightTons: 15.0,
        truckTypeAr: 'شاحنة متوسطة (لوري)',
        truckTypeEn: 'Medium Lorry',
        state: ShipmentOperationalState.preparing,
      ),
      ShipmentSummary(
        id: 'sh-399',
        referenceNumber: '399',
        originCityAr: 'عدن',
        originCityEn: 'Aden',
        destinationCityAr: 'المكلا',
        destinationCityEn: 'Al Mukalla',
        distanceKm: 610,
        cargoCategoryAr: 'بضائع تجارية عامة',
        cargoCategoryEn: 'General Commercial Goods',
        weightTons: 12.0,
        truckTypeAr: 'مبرد',
        truckTypeEn: 'Refrigerated Truck',
        state: ShipmentOperationalState.inTransit,
        transitRemainingKm: 120,
      ),
      ShipmentSummary(
        id: 'sh-395',
        referenceNumber: '395',
        originCityAr: 'صنعاء',
        originCityEn: 'Sana\'a',
        destinationCityAr: 'إب',
        destinationCityEn: 'Ibb',
        distanceKm: 195,
        cargoCategoryAr: 'أجهزة ومعدات',
        cargoCategoryEn: 'Equipment & Machinery',
        weightTons: 7.5,
        truckTypeAr: 'دينا صندوق مغلق',
        truckTypeEn: 'Box Light Truck',
        state: ShipmentOperationalState.completed,
      ),
    ];
  }

  Future<Database> _prepareDatabase() async {
    final db = await _localDb.database;
    await _ensureSeeded(db);
    await _cleanupService.runCleanup(accountId: accountId);
    return db;
  }

  Future<void> _ensureSeeded(Database db) async {
    if (!seedDefaultsIfEmpty || accountId != defaultAccountId) return;
    final seededSet = _seededAccountsByDb[db] ?? <String>{};
    if (seededSet.contains(accountId)) return;

    final existingDrafts = await db.query(
      'local_drafts',
      columns: const <String>['local_draft_id'],
      where: 'account_id = ?',
      whereArgs: <Object?>[accountId],
      limit: 1,
    );
    final existingOps = await db.query(
      'pending_official_operations',
      columns: const <String>['operation_id'],
      where: 'account_id = ?',
      whereArgs: <Object?>[accountId],
      limit: 1,
    );

    seededSet.add(accountId);
    _seededAccountsByDb[db] = seededSet;

    if (existingDrafts.isNotEmpty || existingOps.isNotEmpty) {
      return;
    }

    await _seedInitialDrafts(db);
  }

  @override
  Future<List<ShipmentDraft>> fetchDrafts() async {
    final db = await _prepareDatabase();
    return _queryDrafts(db);
  }

  @override
  Future<List<ShipmentDraft>> fetchLocalDrafts() async {
    final db = await _prepareDatabase();
    return _queryDrafts(db, linkedFilterSql: 'linked_load_id IS NULL');
  }

  @override
  Future<List<ShipmentDraft>> fetchOfficialDrafts() async {
    if (simulateOffline) {
      throw const DraftsOfflineException();
    }
    if (simulateOfficialDraftsError) {
      throw StateError('Unable to reach server');
    }
    final db = await _prepareDatabase();
    return _queryDrafts(db, linkedFilterSql: 'linked_load_id IS NOT NULL');
  }

  @override
  Future<ShipmentDraft?> findDraftById(String draftId) async {
    final db = await _prepareDatabase();
    final list = await _queryDrafts(
      db,
      extraWhereSql: 'local_draft_id = ?',
      extraWhereArgs: <Object?>[draftId],
    );
    return list.isEmpty ? null : list.first;
  }

  @override
  Future<ShipmentDraft?> fetchLatestOfficialDraft(String draftId) async {
    if (simulateOffline) {
      throw StateError('Offline');
    }
    return findDraftById(draftId);
  }

  @override
  Future<ShipmentDraft?> adoptServerVersion(String draftId) async {
    return discardLocalEdits(draftId);
  }

  @override
  Future<ShipmentDraft?> discardLocalEdits(String draftId) async {
    final db = await _prepareDatabase();
    final nowUtc = ShipperLocalDb.formatUtcIso(_clock());

    await db.transaction((txn) async {
      final draftRows = await txn.query(
        'local_drafts',
        where: 'local_draft_id = ? AND account_id = ?',
        whereArgs: <Object?>[draftId, accountId],
        limit: 1,
      );
      if (draftRows.isEmpty) return;

      final draftRow = draftRows.first;
      final currentRevision = (draftRow['local_revision'] as num).toInt();

      // Look for the latest clean snapshot (RetainedForRecovery or Applied).
      final snapshotRows = await txn.rawQuery(
        '''
        SELECT s.snapshot_id, s.snapshot_payload_json, s.snapshot_state, s.operation_id
        FROM pending_snapshots s
        INNER JOIN pending_official_operations o
          ON o.operation_id = s.operation_id
        WHERE o.local_draft_id = ?
          AND o.account_id = ?
          AND s.snapshot_state IN ('RetainedForRecovery', 'Applied')
        ORDER BY o.created_at_utc DESC
        LIMIT 1
        ''',
        <Object?>[draftId, accountId],
      );

      if (snapshotRows.isNotEmpty) {
        final snap = snapshotRows.first;
        final snapJson =
            jsonDecode(snap['snapshot_payload_json'] as String) as Map<String, dynamic>;
        final headerPayload =
            snapJson['header'] as Map<String, dynamic>? ?? snapJson;

        if (snap['snapshot_state'] == PendingSnapshotState.retainedForRecovery) {
          await txn.update(
            'pending_snapshots',
            <String, Object?>{
              'snapshot_state': PendingSnapshotState.resolvedWithoutApply,
            },
            where: 'snapshot_id = ?',
            whereArgs: <Object?>[snap['snapshot_id']],
          );
        }

        // Reconcile local_revision cleanly via a Finalized/Applied marker so derived sync is clean.
        final opId = ShipperLocalDb.generateUuidV4();
        final snapId = ShipperLocalDb.generateUuidV4();
        final canonical = jsonEncode(headerPayload);
        final fp = ShipperLocalDb.sha256Hex(canonical);

        await txn.update(
          'local_drafts',
          <String, Object?>{
            'payload_json': canonical,
            'last_updated_at_utc': nowUtc,
          },
          where: 'local_draft_id = ? AND account_id = ?',
          whereArgs: <Object?>[draftId, accountId],
        );

        await txn.insert(
          'pending_official_operations',
          <String, Object?>{
            'operation_id': opId,
            'local_draft_id': draftId,
            'account_id': accountId,
            'operation_type': OfficialOperationType.updateDraft,
            'idempotency_key': ShipperLocalDb.generateUuidV4(),
            'request_fingerprint': fp,
            'operation_state': OfficialOperationState.confirmedSucceeded,
            'local_finalization_state': LocalFinalizationState.finalized,
            'created_at_utc': nowUtc,
            'last_attempt_at_utc': nowUtc,
          },
        );
        await txn.insert(
          'pending_snapshots',
          <String, Object?>{
            'snapshot_id': snapId,
            'operation_id': opId,
            'snapshot_revision': currentRevision,
            'base_draft_version': draftRow['base_draft_version'],
            'payload_fingerprint': fp,
            'snapshot_payload_json': jsonEncode(<String, dynamic>{
              'header': headerPayload,
            }),
            'snapshot_state': PendingSnapshotState.applied,
          },
        );
      }
    });

    return findDraftById(draftId);
  }

  /// Atomic local Auto-Save updating `local_drafts`, `local_draft_items`, and `local_draft_attachments`.
  @override
  Future<ShipmentDraft> saveLocalDraft(ShipmentDraft draft) async {
    final db = await _prepareDatabase();
    final now = _clock();
    final nowUtc = ShipperLocalDb.formatUtcIso(now);
    final payloadMap = _buildPayloadMap(draft);
    ShipperLocalDb.validatePayloadForLoadSource(loadSource, payloadMap);
    final payloadJson = jsonEncode(payloadMap);
    final mediaRoot = await _localDb.mediaRootPath();

    await db.transaction((txn) async {
      final existingRows = await txn.query(
        'local_drafts',
        where: 'local_draft_id = ? AND account_id = ?',
        whereArgs: <Object?>[draft.id, accountId],
        limit: 1,
      );

      if (existingRows.isEmpty) {
        await txn.insert(
          'local_drafts',
          <String, Object?>{
            'local_draft_id': draft.id,
            'account_id': accountId,
            'load_source': loadSource,
            'linked_load_id': draft.linkedLoadId,
            'local_revision': draft.localRevision < 1 ? 1 : draft.localRevision,
            'last_updated_at_utc': nowUtc,
            'base_draft_version':
                draft.linkedLoadId != null ? draft.revisionNumber : null,
            'payload_json': payloadJson,
          },
        );
      } else {
        final existingRevision =
            (existingRows.first['local_revision'] as num).toInt();
        await txn.update(
          'local_drafts',
          <String, Object?>{
            'local_revision': existingRevision + 1,
            'last_updated_at_utc': nowUtc,
            'payload_json': payloadJson,
          },
          where: 'local_draft_id = ? AND account_id = ?',
          whereArgs: <Object?>[draft.id, accountId],
        );
      }

      await _syncItemsInTransaction(txn, draft);
      await _syncAttachmentsInTransaction(txn, draft, mediaRoot);
    });

    final saved = await findDraftById(draft.id);
    if (saved != null) return saved;
    return draft.copyWith(updatedAtEpochMs: now.millisecondsSinceEpoch);
  }

  /// Single-flight official save capturing a 1:1 `pending_snapshots` row and reconciling response.
  @override
  Future<ShipmentDraft> saveOfficialDraft(
    ShipmentDraft draft, {
    bool forceSave = false,
  }) async {
    final db = await _prepareDatabase();
    final now = _clock();
    final nowUtc = ShipperLocalDb.formatUtcIso(now);
    final payloadMap = _buildPayloadMap(draft);
    ShipperLocalDb.validatePayloadForLoadSource(loadSource, payloadMap);
    final payloadJson = jsonEncode(payloadMap);
    final mediaRoot = await _localDb.mediaRootPath();

    late String operationId;
    late String snapshotId;
    late int capturedRevision;
    int? capturedBaseVersion;
    String? existingLinkedLoadId;
    late List<String> capturedItemIds;
    late List<String> capturedAttachmentIds;

    // 1. Single-flight check + atomic snapshot capture (Prepared / Not Finalized).
    await db.transaction((txn) async {
      final inFlight = await txn.query(
        'pending_official_operations',
        columns: const <String>['operation_id'],
        where:
            'local_draft_id = ? AND account_id = ? AND local_finalization_state = ?',
        whereArgs: <Object?>[
          draft.id,
          accountId,
          LocalFinalizationState.notFinalized,
        ],
        limit: 1,
      );
      if (inFlight.isNotEmpty) {
        throw const OfficialOperationInFlightException();
      }

      final existingRows = await txn.query(
        'local_drafts',
        where: 'local_draft_id = ? AND account_id = ?',
        whereArgs: <Object?>[draft.id, accountId],
        limit: 1,
      );

      if (existingRows.isEmpty) {
        capturedRevision = draft.localRevision < 1 ? 1 : draft.localRevision;
        existingLinkedLoadId = draft.linkedLoadId;
        capturedBaseVersion =
            draft.linkedLoadId != null ? draft.revisionNumber : null;
        await txn.insert(
          'local_drafts',
          <String, Object?>{
            'local_draft_id': draft.id,
            'account_id': accountId,
            'load_source': loadSource,
            'linked_load_id': existingLinkedLoadId,
            'local_revision': capturedRevision,
            'last_updated_at_utc': nowUtc,
            'base_draft_version': capturedBaseVersion,
            'payload_json': payloadJson,
          },
        );
      } else {
        final row = existingRows.first;
        capturedRevision = (row['local_revision'] as num).toInt();
        existingLinkedLoadId = row['linked_load_id'] as String?;
        capturedBaseVersion = (row['base_draft_version'] as num?)?.toInt();
        await txn.update(
          'local_drafts',
          <String, Object?>{
            'payload_json': payloadJson,
            'last_updated_at_utc': nowUtc,
          },
          where: 'local_draft_id = ? AND account_id = ?',
          whereArgs: <Object?>[draft.id, accountId],
        );
      }

      await _syncItemsInTransaction(txn, draft);
      await _syncAttachmentsInTransaction(txn, draft, mediaRoot);

      final itemRows = await txn.query(
        'local_draft_items',
        where: 'local_draft_id = ? AND is_deleted_local = 0',
        whereArgs: <Object?>[draft.id],
        orderBy: 'item_order ASC',
      );
      final attachmentRows = await txn.query(
        'local_draft_attachments',
        where: 'local_draft_id = ? AND is_deleted_local = 0',
        whereArgs: <Object?>[draft.id],
        orderBy: 'display_order ASC',
      );

      capturedItemIds =
          itemRows.map((r) => r['local_item_id'] as String).toList();
      capturedAttachmentIds = attachmentRows
          .map((r) => r['local_attachment_id'] as String)
          .toList();

      final canonicalSnapshot = jsonEncode(<String, dynamic>{
        'header': payloadMap,
        'items': itemRows,
        'attachments': attachmentRows,
      });
      final fingerprint = ShipperLocalDb.sha256Hex(canonicalSnapshot);
      operationId = ShipperLocalDb.generateUuidV4();
      snapshotId = ShipperLocalDb.generateUuidV4();

      await txn.insert(
        'pending_official_operations',
        <String, Object?>{
          'operation_id': operationId,
          'local_draft_id': draft.id,
          'account_id': accountId,
          'operation_type': existingLinkedLoadId == null
              ? OfficialOperationType.createDraft
              : OfficialOperationType.updateDraft,
          'idempotency_key': ShipperLocalDb.generateUuidV4(),
          'request_fingerprint': fingerprint,
          'operation_state': OfficialOperationState.prepared,
          'local_finalization_state': LocalFinalizationState.notFinalized,
          'created_at_utc': nowUtc,
          'last_attempt_at_utc': null,
        },
      );

      await txn.insert(
        'pending_snapshots',
        <String, Object?>{
          'snapshot_id': snapshotId,
          'operation_id': operationId,
          'snapshot_revision': capturedRevision,
          'base_draft_version': capturedBaseVersion,
          'payload_fingerprint': fingerprint,
          'snapshot_payload_json': canonicalSnapshot,
          'snapshot_state': PendingSnapshotState.captured,
        },
      );
    });

    // 2. Transition operation to In-Flight.
    await db.update(
      'pending_official_operations',
      <String, Object?>{
        'operation_state': OfficialOperationState.inFlight,
        'last_attempt_at_utc': ShipperLocalDb.formatUtcIso(_clock()),
      },
      where: 'operation_id = ? AND account_id = ?',
      whereArgs: <Object?>[operationId, accountId],
    );

    if (onBeforeCommitOfficialSave != null) {
      await onBeforeCommitOfficialSave!(operationId);
    }

    // 3. Handle 409 DRAFT_VERSION_MISMATCH simulation.
    if (simulateVersionConflict && !forceSave) {
      final serverVersion = (capturedBaseVersion ?? draft.revisionNumber) + 1;
      await db.transaction((txn) async {
        await txn.update(
          'pending_official_operations',
          <String, Object?>{
            'operation_state': OfficialOperationState.confirmedRejected,
            'local_finalization_state': LocalFinalizationState.finalized,
            'last_attempt_at_utc': ShipperLocalDb.formatUtcIso(_clock()),
          },
          where: 'operation_id = ? AND account_id = ?',
          whereArgs: <Object?>[operationId, accountId],
        );
        await txn.update(
          'pending_snapshots',
          <String, Object?>{
            'snapshot_state': PendingSnapshotState.retainedForRecovery,
          },
          where: 'snapshot_id = ?',
          whereArgs: <Object?>[snapshotId],
        );
      });

      final serverCopy = draft.copyWith(
        isOfficial: true,
        revisionNumber: serverVersion,
        linkedLoadId: existingLinkedLoadId ?? 'load-${draft.id}',
        hasUnsentLocalChanges: false,
      );
      throw DraftVersionConflictException(latestServerDraft: serverCopy);
    }

    // 4. Confirmed Succeeded -> Reconcile server IDs while preserving newer local edits.
    await db.transaction((txn) async {
      final currentRows = await txn.query(
        'local_drafts',
        where: 'local_draft_id = ? AND account_id = ?',
        whereArgs: <Object?>[draft.id, accountId],
        limit: 1,
      );
      if (currentRows.isEmpty) return;

      final currentRow = currentRows.first;
      final currentRevision = (currentRow['local_revision'] as num).toInt();
      final currentLinkedLoadId = currentRow['linked_load_id'] as String?;
      final currentBaseVersion =
          (currentRow['base_draft_version'] as num?)?.toInt();

      final cleanRef = draft.referenceNumber?.replaceAll('#', '').trim();
      final reconciledRef = (cleanRef != null && cleanRef.isNotEmpty)
          ? cleanRef
          : '${(currentBaseVersion ?? 400) + 1}';
      final finalLinkedLoadId =
          currentLinkedLoadId ?? 'load-$reconciledRef-${draft.id.substring(0, 4)}';
      final nextBaseVersion = forceSave
          ? ((currentBaseVersion ?? capturedBaseVersion ?? 0) + 1)
          : ((capturedBaseVersion ?? 0) + 1);

      // Reconcile snapshot items & attachments with official server IDs.
      for (final localItemId in capturedItemIds) {
        final itemRows = await txn.query(
          'local_draft_items',
          columns: const <String>['server_load_item_id'],
          where: 'local_item_id = ?',
          whereArgs: <Object?>[localItemId],
          limit: 1,
        );
        if (itemRows.isNotEmpty &&
            itemRows.first['server_load_item_id'] == null) {
          await txn.update(
            'local_draft_items',
            <String, Object?>{
              'server_load_item_id': 'srv-item-$localItemId',
            },
            where: 'local_item_id = ?',
            whereArgs: <Object?>[localItemId],
          );
        }
      }
      await txn.delete(
        'local_draft_items',
        where: 'local_draft_id = ? AND is_deleted_local = 1',
        whereArgs: <Object?>[draft.id],
      );

      for (final localAttachmentId in capturedAttachmentIds) {
        final attRows = await txn.query(
          'local_draft_attachments',
          columns: const <String>['server_attachment_id'],
          where: 'local_attachment_id = ?',
          whereArgs: <Object?>[localAttachmentId],
          limit: 1,
        );
        if (attRows.isNotEmpty &&
            attRows.first['server_attachment_id'] == null) {
          await txn.update(
            'local_draft_attachments',
            <String, Object?>{
              'server_attachment_id': 'srv-att-$localAttachmentId',
            },
            where: 'local_attachment_id = ?',
            whereArgs: <Object?>[localAttachmentId],
          );
        }
      }
      await txn.delete(
        'local_draft_attachments',
        where: 'local_draft_id = ? AND is_deleted_local = 1',
        whereArgs: <Object?>[draft.id],
      );

      // Preserve newer local payload & local_revision if user edited while in flight (DB-PH01-008/030).
      final updateFields = <String, Object?>{
        'linked_load_id': finalLinkedLoadId,
        'base_draft_version': nextBaseVersion,
      };
      if (currentRevision == capturedRevision) {
        final updatedPayload = Map<String, dynamic>.from(payloadMap)
          ..['shipperReferenceNumber'] = reconciledRef;
        updateFields['payload_json'] = jsonEncode(updatedPayload);
      }

      await txn.update(
        'local_drafts',
        updateFields,
        where: 'local_draft_id = ? AND account_id = ?',
        whereArgs: <Object?>[draft.id, accountId],
      );

      await txn.update(
        'pending_official_operations',
        <String, Object?>{
          'operation_state': OfficialOperationState.confirmedSucceeded,
          'local_finalization_state': LocalFinalizationState.finalized,
          'last_attempt_at_utc': ShipperLocalDb.formatUtcIso(_clock()),
        },
        where: 'operation_id = ? AND account_id = ?',
        whereArgs: <Object?>[operationId, accountId],
      );

      await txn.update(
        'pending_snapshots',
        <String, Object?>{'snapshot_state': PendingSnapshotState.applied},
        where: 'snapshot_id = ?',
        whereArgs: <Object?>[snapshotId],
      );
    });

    final reconciled = await findDraftById(draft.id);
    if (reconciled != null) return reconciled;
    return draft.copyWith(
      isOfficial: true,
      revisionNumber: (capturedBaseVersion ?? 0) + 1,
      hasUnsentLocalChanges: false,
    );
  }

  /// Deletes the local draft row while keeping pending_official_operations history intact.
  @override
  Future<void> deleteDraft(String draftId) async {
    final db = await _prepareDatabase();
    final nowUtc = ShipperLocalDb.formatUtcIso(_clock());

    await db.transaction((txn) async {
      final rows = await txn.query(
        'local_drafts',
        where: 'local_draft_id = ? AND account_id = ?',
        whereArgs: <Object?>[draftId, accountId],
        limit: 1,
      );
      if (rows.isEmpty) return;

      final row = rows.first;
      final linkedLoadId = row['linked_load_id'] as String?;
      if (linkedLoadId != null) {
        final opId = ShipperLocalDb.generateUuidV4();
        final snapId = ShipperLocalDb.generateUuidV4();
        final payloadJson = row['payload_json'] as String;
        final fp = ShipperLocalDb.sha256Hex(payloadJson);

        await txn.insert(
          'pending_official_operations',
          <String, Object?>{
            'operation_id': opId,
            'local_draft_id': draftId,
            'account_id': accountId,
            'operation_type': OfficialOperationType.deleteDraft,
            'idempotency_key': ShipperLocalDb.generateUuidV4(),
            'request_fingerprint': fp,
            'operation_state': OfficialOperationState.confirmedSucceeded,
            'local_finalization_state': LocalFinalizationState.finalized,
            'created_at_utc': nowUtc,
            'last_attempt_at_utc': nowUtc,
          },
        );
        await txn.insert(
          'pending_snapshots',
          <String, Object?>{
            'snapshot_id': snapId,
            'operation_id': opId,
            'snapshot_revision': (row['local_revision'] as num).toInt(),
            'base_draft_version': row['base_draft_version'],
            'payload_fingerprint': fp,
            'snapshot_payload_json': payloadJson,
            'snapshot_state': PendingSnapshotState.applied,
          },
        );
      }

      await txn.delete(
        'local_drafts',
        where: 'local_draft_id = ? AND account_id = ?',
        whereArgs: <Object?>[draftId, accountId],
      );
    });

    final mediaDir = await _localDb.draftMediaDirectory(draftId);
    if (mediaDir.existsSync()) {
      mediaDir.deleteSync(recursive: true);
    }
  }

  Future<void> _syncItemsInTransaction(
    Transaction txn,
    ShipmentDraft draft,
  ) async {
    final existingRows = await txn.query(
      'local_draft_items',
      where: 'local_draft_id = ?',
      whereArgs: <Object?>[draft.id],
      orderBy: 'item_order ASC',
    );

    var maxOrder = 0;
    final existingById = <String, Map<String, Object?>>{};
    for (final row in existingRows) {
      final order = (row['item_order'] as num).toInt();
      if (order > maxOrder) maxOrder = order;
      existingById[row['local_item_id'] as String] = row;
    }

    final incomingIds = draft.items.map((item) => item.id).toSet();

    // Mark server-backed deleted items with is_deleted_local = 1 without renumbering orders.
    for (final row in existingRows) {
      final id = row['local_item_id'] as String;
      if (!incomingIds.contains(id)) {
        if (row['server_load_item_id'] != null) {
          await txn.update(
            'local_draft_items',
            <String, Object?>{'is_deleted_local': 1},
            where: 'local_item_id = ?',
            whereArgs: <Object?>[id],
          );
        } else {
          await txn.delete(
            'local_draft_items',
            where: 'local_item_id = ?',
            whereArgs: <Object?>[id],
          );
        }
      }
    }

    for (final item in draft.items) {
      final existing = existingById[item.id];
      final normalizedWeight = ShipperLocalDb.normalizeWeightDecimalString(
        item.weightValue,
        unit: item.weightUnit,
      );
      if (existing != null) {
        await txn.update(
          'local_draft_items',
          <String, Object?>{
            'item_description': item.name,
            'quantity': '${item.quantity}',
            'quantity_unit_id': item.unit.name,
            'input_weight_value': normalizedWeight,
            'input_weight_unit': item.weightUnit,
            'notes': item.notes,
            'is_deleted_local': 0,
          },
          where: 'local_item_id = ?',
          whereArgs: <Object?>[item.id],
        );
      } else {
        final order = (item.itemOrder != null && item.itemOrder! >= 1)
            ? item.itemOrder!
            : ++maxOrder;
        if (order > maxOrder) maxOrder = order;
        await txn.insert(
          'local_draft_items',
          <String, Object?>{
            'local_item_id': item.id,
            'local_draft_id': draft.id,
            'server_load_item_id': item.serverLoadItemId,
            'item_order': order,
            'item_description': item.name,
            'quantity': '${item.quantity}',
            'quantity_unit_id': item.unit.name,
            'input_weight_value': normalizedWeight,
            'input_weight_unit': item.weightUnit,
            'notes': item.notes,
            'is_deleted_local': 0,
          },
        );
      }
    }
  }

  Future<void> _syncAttachmentsInTransaction(
    Transaction txn,
    ShipmentDraft draft,
    String mediaRoot,
  ) async {
    final existingRows = await txn.query(
      'local_draft_attachments',
      where: 'local_draft_id = ?',
      whereArgs: <Object?>[draft.id],
      orderBy: 'display_order ASC',
    );

    final existingById = <String, Map<String, Object?>>{
      for (final r in existingRows) r['local_attachment_id'] as String: r,
    };

    final incomingIds = <String>{
      ...draft.photos.map((e) => e.id),
      ...draft.documents.map((e) => e.id),
    };

    for (final row in existingRows) {
      final id = row['local_attachment_id'] as String;
      if (!incomingIds.contains(id)) {
        if (row['server_attachment_id'] != null) {
          await txn.update(
            'local_draft_attachments',
            <String, Object?>{'is_deleted_local': 1},
            where: 'local_attachment_id = ?',
            whereArgs: <Object?>[id],
          );
        } else {
          await txn.delete(
            'local_draft_attachments',
            where: 'local_attachment_id = ?',
            whereArgs: <Object?>[id],
          );
        }
      }
    }

    for (var i = 0; i < draft.photos.length; i++) {
      final photo = draft.photos[i];
      final existing = existingById[photo.id];
      final sandboxPath = photo.localFilePath ??
          p.join(mediaRoot, draft.id, '${photo.id}.jpg');
      final values = <String, Object?>{
        'local_draft_id': draft.id,
        'server_attachment_id': photo.serverAttachmentId,
        'current_file_id': photo.currentFileId,
        'attachment_type': DraftAttachmentType.cargoPhoto,
        'document_description': photo.sizeLabel,
        'display_order': i + 1,
        'local_file_path': sandboxPath,
        'original_file_name': photo.label,
        'content_type': photo.contentType ?? 'image/jpeg',
        'size_bytes': photo.sizeBytes,
        'is_deleted_local': 0,
      };
      if (existing != null) {
        await txn.update(
          'local_draft_attachments',
          values,
          where: 'local_attachment_id = ?',
          whereArgs: <Object?>[photo.id],
        );
      } else {
        await txn.insert(
          'local_draft_attachments',
          <String, Object?>{
            'local_attachment_id': photo.id,
            ...values,
          },
        );
      }
    }

    for (var i = 0; i < draft.documents.length; i++) {
      final doc = draft.documents[i];
      final existing = existingById[doc.id];
      final sandboxPath = doc.localFilePath ??
          p.join(mediaRoot, draft.id, doc.fileName);
      final values = <String, Object?>{
        'local_draft_id': draft.id,
        'server_attachment_id': doc.serverAttachmentId,
        'current_file_id': doc.currentFileId,
        'attachment_type': DraftAttachmentType.supportingDocument,
        'document_description': doc.sizeLabel,
        'display_order': i + 1,
        'local_file_path': sandboxPath,
        'original_file_name': doc.fileName,
        'content_type': doc.contentType ?? 'application/pdf',
        'size_bytes': doc.sizeBytes,
        'is_deleted_local': 0,
      };
      if (existing != null) {
        await txn.update(
          'local_draft_attachments',
          values,
          where: 'local_attachment_id = ?',
          whereArgs: <Object?>[doc.id],
        );
      } else {
        await txn.insert(
          'local_draft_attachments',
          <String, Object?>{
            'local_attachment_id': doc.id,
            ...values,
          },
        );
      }
    }
  }

  Future<List<ShipmentDraft>> _queryDrafts(
    Database db, {
    String? linkedFilterSql,
    String? extraWhereSql,
    List<Object?> extraWhereArgs = const <Object?>[],
  }) async {
    final whereClauses = <String>['account_id = ?'];
    final whereArgs = <Object?>[accountId];
    if (linkedFilterSql != null) {
      whereClauses.add(linkedFilterSql);
    }
    if (extraWhereSql != null) {
      whereClauses.add(extraWhereSql);
      whereArgs.addAll(extraWhereArgs);
    }

    final rows = await db.query(
      'local_drafts',
      where: whereClauses.join(' AND '),
      whereArgs: whereArgs,
      orderBy: 'last_updated_at_utc DESC',
    );

    final result = <ShipmentDraft>[];
    for (final row in rows) {
      final draftId = row['local_draft_id'] as String;
      final itemRows = await db.query(
        'local_draft_items',
        where: 'local_draft_id = ? AND is_deleted_local = 0',
        whereArgs: <Object?>[draftId],
        orderBy: 'item_order ASC',
      );
      final attachmentRows = await db.query(
        'local_draft_attachments',
        where: 'local_draft_id = ? AND is_deleted_local = 0',
        whereArgs: <Object?>[draftId],
        orderBy: 'display_order ASC',
      );

      final hasUnsentLocalChanges = await _deriveHasUnsentLocalChanges(
        db,
        draftId: draftId,
        linkedLoadId: row['linked_load_id'] as String?,
        localRevision: (row['local_revision'] as num).toInt(),
      );

      result.add(
        _hydrateDraft(
          row: row,
          itemRows: itemRows,
          attachmentRows: attachmentRows,
          hasUnsentLocalChanges: hasUnsentLocalChanges,
        ),
      );
    }
    return result;
  }

  /// Derives pending sync status strictly from `pending_official_operations` and `pending_snapshots`.
  Future<bool> _deriveHasUnsentLocalChanges(
    Database db, {
    required String draftId,
    required String? linkedLoadId,
    required int localRevision,
  }) async {
    final unfinalized = await db.query(
      'pending_official_operations',
      columns: const <String>['operation_id'],
      where:
          'local_draft_id = ? AND account_id = ? AND local_finalization_state = ?',
      whereArgs: <Object?>[
        draftId,
        accountId,
        LocalFinalizationState.notFinalized,
      ],
      limit: 1,
    );
    if (unfinalized.isNotEmpty) return true;

    final retainedRecovery = await db.rawQuery(
      '''
      SELECT 1
      FROM pending_snapshots s
      INNER JOIN pending_official_operations o
        ON o.operation_id = s.operation_id
      WHERE o.local_draft_id = ?
        AND o.account_id = ?
        AND s.snapshot_state = 'RetainedForRecovery'
      LIMIT 1
      ''',
      <Object?>[draftId, accountId],
    );
    if (retainedRecovery.isNotEmpty) return true;

    if (linkedLoadId == null) return false;

    final lastApplied = await db.rawQuery(
      '''
      SELECT s.snapshot_revision
      FROM pending_snapshots s
      INNER JOIN pending_official_operations o
        ON o.operation_id = s.operation_id
      WHERE o.local_draft_id = ?
        AND o.account_id = ?
        AND s.snapshot_state = 'Applied'
      ORDER BY s.snapshot_revision DESC
      LIMIT 1
      ''',
      <Object?>[draftId, accountId],
    );
    if (lastApplied.isEmpty) return true;
    final lastAppliedRevision =
        (lastApplied.first['snapshot_revision'] as num).toInt();
    return localRevision > lastAppliedRevision;
  }

  Map<String, dynamic> _buildPayloadMap(ShipmentDraft draft) {
    final weightUnitStr = draft.weightUnit == WeightUnit.kg ? 'KG' : 'Ton';
    final normalizedWeight = ShipperLocalDb.normalizeWeightDecimalString(
      draft.weightInput,
      unit: weightUnitStr,
    );

    final selectionMode = switch (draft.truckType) {
      TruckTypeOption.other => 'Custom',
      _ => draft.allowAlternativeVehicle ? 'AllowAlternative' : 'Standard',
    };

    return <String, dynamic>{
      'cargoCategoryId': draft.category?.name,
      'customCargoDescription': draft.cargoDescription,
      'isCategoryDisabled': draft.isCategoryDisabled,
      'weightPolicy': draft.weightPrecisionMode == WeightPrecisionMode.exact
          ? DraftWeightPolicy.itemizedWeightRequired
          : DraftWeightPolicy.estimatedTotalWeightAllowed,
      'estimatedInputWeightValue': normalizedWeight,
      'estimatedInputWeightUnit': weightUnitStr,
      'pickup': draft.originStop == null ? null : _stopToJson(draft.originStop!),
      'dropoff': draft.destinationStop == null
          ? null
          : _stopToJson(draft.destinationStop!),
      'extraStops': draft.extraStops.map(_stopToJson).toList(),
      'pickupWindowStartUtc': draft.loadingDateTimeIso,
      'pickupWindowEndUtc': draft.loadingDateTimeIso,
      'expectedDelivery': draft.deliveryDeadlineIso,
      'truckTypeSelectionMode': selectionMode,
      'truckTypeId': draft.truckType?.name,
      'bodyTypeId': draft.trailerOrBodyType?.name,
      'trailerTypeId':
          ShipmentDraft.showsTrailerDropdown(draft.truckType)
              ? draft.trailerOrBodyType?.name
              : null,
      'specialHandling': const <String>[],
      'otherDescription': draft.customVehicleDescription,
      'handlingNotes': '',
      'declaredCargoValue': draft.declaredCargoValue,
      'declaredCargoCurrencyCode': draft.currency.name.toUpperCase(),
      'shipperReferenceNumber': draft.referenceNumber,
      'pricingMode': draft.pricingMode.name,
      'fixedPrice': null,
      'indicativeBudget': null,
      'loadCurrency': draft.currency.name.toUpperCase(),
    };
  }

  Map<String, dynamic> _stopToJson(LocationStopDraft stop) {
    return <String, dynamic>{
      if (stop.countryId != null) 'countryId': stop.countryId,
      if (stop.regionId != null) 'regionId': stop.regionId,
      'cityId': stop.cityId,
      'cityNameCache': <String, String>{
        'ar': stop.cityNameAr,
        'en': stop.cityNameEn,
      },
      if (stop.districtId != null) 'districtId': stop.districtId,
      if (stop.districtNameAr != null) 'districtNameAr': stop.districtNameAr,
      if (stop.districtNameEn != null) 'districtNameEn': stop.districtNameEn,
      if (stop.logisticsHubId != null) 'logisticsHubId': stop.logisticsHubId,
      if (stop.hubKind != null) 'hubKind': stop.hubKind,
      if (stop.hubNameAr != null) 'hubNameAr': stop.hubNameAr,
      if (stop.hubNameEn != null) 'hubNameEn': stop.hubNameEn,
      if (stop.customCityName != null) 'customCityName': stop.customCityName,
      if (stop.customDistrictName != null)
        'customDistrictName': stop.customDistrictName,
      'latitude': stop.latitude,
      'longitude': stop.longitude,
      'addressLine': stop.address,
      'landmarkNotes': '',
      'contactName': stop.contactName,
      'contactPhone': stop.contactPhone,
    };
  }

  LocationStopDraft? _stopFromJson(dynamic raw) {
    if (raw is! Map<String, dynamic>) return null;
    final cache = raw['cityNameCache'] as Map<String, dynamic>?;
    return LocationStopDraft(
      countryId: raw['countryId'] as String?,
      regionId: raw['regionId'] as String?,
      cityId: raw['cityId'] as String? ?? '',
      cityNameAr: cache?['ar'] as String? ?? '',
      cityNameEn: cache?['en'] as String? ?? '',
      districtId: raw['districtId'] as String?,
      districtNameAr: raw['districtNameAr'] as String?,
      districtNameEn: raw['districtNameEn'] as String?,
      logisticsHubId: raw['logisticsHubId'] as String?,
      hubKind: raw['hubKind'] as String?,
      hubNameAr: raw['hubNameAr'] as String?,
      hubNameEn: raw['hubNameEn'] as String?,
      customCityName: raw['customCityName'] as String?,
      customDistrictName: raw['customDistrictName'] as String?,
      address: raw['addressLine'] as String? ?? '',
      contactName: raw['contactName'] as String? ?? '',
      contactPhone: raw['contactPhone'] as String? ?? '',
      latitude: (raw['latitude'] as num?)?.toDouble() ?? 15.369445,
      longitude: (raw['longitude'] as num?)?.toDouble() ?? 44.191006,
    );
  }

  ShipmentDraft _hydrateDraft({
    required Map<String, Object?> row,
    required List<Map<String, Object?>> itemRows,
    required List<Map<String, Object?>> attachmentRows,
    required bool hasUnsentLocalChanges,
  }) {
    final payload =
        jsonDecode(row['payload_json'] as String) as Map<String, dynamic>;
    final linkedLoadId = row['linked_load_id'] as String?;
    final localRevision = (row['local_revision'] as num).toInt();
    final baseDraftVersion = (row['base_draft_version'] as num?)?.toInt();
    final updatedAt =
        DateTime.tryParse(row['last_updated_at_utc'] as String? ?? '');

    final categoryId = payload['cargoCategoryId'] as String?;
    final category = CargoCategory.values.cast<CargoCategory?>().firstWhere(
          (c) => c?.name == categoryId,
          orElse: () => null,
        );

    final weightUnitStr = payload['estimatedInputWeightUnit'] as String?;
    final weightUnit =
        weightUnitStr == 'KG' ? WeightUnit.kg : WeightUnit.ton;
    final weightPolicy = payload['weightPolicy'] as String?;
    final weightPrecisionMode =
        weightPolicy == DraftWeightPolicy.itemizedWeightRequired
            ? WeightPrecisionMode.exact
            : WeightPrecisionMode.estimated;

    final truckTypeId = payload['truckTypeId'] as String?;
    final truckType = TruckTypeOption.values
        .cast<TruckTypeOption?>()
        .firstWhere((t) => t?.name == truckTypeId, orElse: () => null);

    final bodyId =
        (payload['trailerTypeId'] as String?) ?? (payload['bodyTypeId'] as String?);
    final trailerOrBodyType = TrailerOrBodyOption.values
        .cast<TrailerOrBodyOption?>()
        .firstWhere((b) => b?.name == bodyId, orElse: () => null);

    final currencyCode =
        (payload['loadCurrency'] as String? ?? 'YER').toLowerCase();
    final currency = CurrencyOption.values.firstWhere(
      (c) => c.name == currencyCode,
      orElse: () => CurrencyOption.yer,
    );

    final pricingName = payload['pricingMode'] as String?;
    final pricingMode = PricingModeOption.values.firstWhere(
      (m) => m.name == pricingName,
      orElse: () => PricingModeOption.openBidding,
    );

    final items = itemRows.map((itemRow) {
      final qtyStr = itemRow['quantity'] as String? ?? '1';
      final parsedQty = double.tryParse(qtyStr)?.round() ?? 1;
      final unitStr = itemRow['quantity_unit_id'] as String?;
      final unit = CargoItemUnit.values.firstWhere(
        (u) => u.name == unitStr,
        orElse: () => CargoItemUnit.carton,
      );
      return CargoItemDraft(
        id: itemRow['local_item_id'] as String,
        name: itemRow['item_description'] as String? ?? '',
        quantity: parsedQty,
        unit: unit,
        serverLoadItemId: itemRow['server_load_item_id'] as String?,
        itemOrder: (itemRow['item_order'] as num?)?.toInt(),
        weightValue: itemRow['input_weight_value'] as String?,
        weightUnit: itemRow['input_weight_unit'] as String?,
        notes: itemRow['notes'] as String?,
      );
    }).toList();

    final photos = <DraftPhotoAttachment>[];
    final documents = <DraftDocumentAttachment>[];
    for (final attRow in attachmentRows) {
      final type = attRow['attachment_type'] as String?;
      if (type == DraftAttachmentType.cargoPhoto) {
        photos.add(
          DraftPhotoAttachment(
            id: attRow['local_attachment_id'] as String,
            label: attRow['original_file_name'] as String? ?? '',
            sizeLabel: attRow['document_description'] as String? ?? '',
            isUploaded: attRow['current_file_id'] != null ||
                attRow['server_attachment_id'] != null,
            serverAttachmentId: attRow['server_attachment_id'] as String?,
            currentFileId: attRow['current_file_id'] as String?,
            localFilePath: attRow['local_file_path'] as String?,
            contentType: attRow['content_type'] as String?,
            sizeBytes: (attRow['size_bytes'] as num?)?.toInt(),
          ),
        );
      } else if (type == DraftAttachmentType.supportingDocument) {
        documents.add(
          DraftDocumentAttachment(
            id: attRow['local_attachment_id'] as String,
            fileName: attRow['original_file_name'] as String? ?? '',
            sizeLabel: attRow['document_description'] as String? ?? '',
            serverAttachmentId: attRow['server_attachment_id'] as String?,
            currentFileId: attRow['current_file_id'] as String?,
            localFilePath: attRow['local_file_path'] as String?,
            contentType: attRow['content_type'] as String?,
            sizeBytes: (attRow['size_bytes'] as num?)?.toInt(),
          ),
        );
      }
    }

    return ShipmentDraft(
      id: row['local_draft_id'] as String,
      isOfficial: linkedLoadId != null,
      revisionNumber:
          linkedLoadId != null ? (baseDraftVersion ?? 1) : localRevision,
      localRevision: localRevision,
      linkedLoadId: linkedLoadId,
      updatedAtEpochMs: updatedAt?.millisecondsSinceEpoch ?? 0,
      referenceNumber: payload['shipperReferenceNumber'] as String?,
      isCategoryDisabled: payload['isCategoryDisabled'] as bool? ?? false,
      hasUnsentLocalChanges: hasUnsentLocalChanges,
      category: category,
      cargoDescription: payload['customCargoDescription'] as String? ?? '',
      items: items,
      weightInput: payload['estimatedInputWeightValue'] as String? ?? '',
      weightUnit: weightUnit,
      weightPrecisionMode: weightPrecisionMode,
      originStop: _stopFromJson(payload['pickup']),
      destinationStop: _stopFromJson(payload['dropoff']),
      extraStops: (payload['extraStops'] as List<dynamic>? ?? const [])
          .map(_stopFromJson)
          .whereType<LocationStopDraft>()
          .toList(),
      truckType: truckType,
      trailerOrBodyType: trailerOrBodyType,
      customVehicleDescription: payload['otherDescription'] as String? ?? '',
      allowAlternativeVehicle:
          (payload['truckTypeSelectionMode'] as String?) != 'Standard',
      loadingDateTimeIso: payload['pickupWindowStartUtc'] as String?,
      deliveryDeadlineIso: payload['expectedDelivery'] as String?,
      currency: currency,
      pricingMode: pricingMode,
      declaredCargoValue: payload['declaredCargoValue'] as String? ?? '',
      photos: photos,
      documents: documents,
    );
  }

  Future<void> _seedInitialDrafts(Database db) async {
    final now = _clock();
    const sanaa = CatalogCity.baselineSanaa;
    const aden = CatalogCity.baselineAden;
    const mukalla = CatalogCity.baselineMukalla;
    const taiz = CatalogCity.baselineTaiz;

    final seeds = <(ShipmentDraft draft, bool withAppliedSnapshot, int appliedRev)>[
      (
        ShipmentDraft(
          id: 'draft-local-1',
          isOfficial: false,
          revisionNumber: 1,
          localRevision: 1,
          updatedAtEpochMs:
              now.subtract(const Duration(minutes: 5)).millisecondsSinceEpoch,
          category: CargoCategory.equipmentAndMachinery,
          cargoDescription: 'مولدات كهربائية ومعدات صيانة صناعية',
          items: const [
            CargoItemDraft(
              id: 'item-local-1',
              name: 'مولد كهربائي متوسط',
              quantity: 3,
              unit: CargoItemUnit.piece,
              itemOrder: 1,
            ),
          ],
          weightInput: '9.5',
          weightUnit: WeightUnit.ton,
          weightPrecisionMode: WeightPrecisionMode.estimated,
          originStop: LocationStopDraft(
            regionId: sanaa.regionId,
            cityId: sanaa.cityId,
            cityNameAr: sanaa.nameAr,
            cityNameEn: sanaa.nameEn,
            address: sanaa.defaultAddress(true),
            contactName: 'خالد المنصور',
            contactPhone: '771234567',
            latitude: sanaa.centerLatitude,
            longitude: sanaa.centerLongitude,
          ),
          destinationStop: LocationStopDraft(
            regionId: aden.regionId,
            cityId: aden.cityId,
            cityNameAr: aden.nameAr,
            cityNameEn: aden.nameEn,
            address: aden.defaultAddress(true),
            contactName: 'سالم باوزير',
            contactPhone: '733456789',
            latitude: aden.centerLatitude,
            longitude: aden.centerLongitude,
          ),
          truckType: TruckTypeOption.tractorTrailer,
          trailerOrBodyType: TrailerOrBodyOption.flatbed136,
        ),
        false,
        0,
      ),
      (
        ShipmentDraft(
          id: 'draft-local-2',
          isOfficial: false,
          revisionNumber: 1,
          localRevision: 1,
          updatedAtEpochMs:
              now.subtract(const Duration(minutes: 42)).millisecondsSinceEpoch,
          category: CargoCategory.generalCommercial,
          cargoDescription: 'أثاث ومستلزمات مكتبية مغلفة',
          weightInput: '4.2',
          weightUnit: WeightUnit.ton,
          originStop: LocationStopDraft(
            regionId: aden.regionId,
            cityId: aden.cityId,
            cityNameAr: aden.nameAr,
            cityNameEn: aden.nameEn,
            address: aden.defaultAddress(true),
            contactName: 'طارق العولقي',
            contactPhone: '774561234',
            latitude: aden.centerLatitude,
            longitude: aden.centerLongitude,
          ),
          destinationStop: null,
        ),
        false,
        0,
      ),
      (
        ShipmentDraft(
          id: 'draft-official-1',
          referenceNumber: '405',
          linkedLoadId: 'load-405',
          isOfficial: true,
          revisionNumber: 3,
          localRevision: 4, // Edited locally after Applied snapshot rev 3 -> Pending Edits!
          updatedAtEpochMs:
              now.subtract(const Duration(hours: 2)).millisecondsSinceEpoch,
          category: CargoCategory.foodAndBeverage,
          cargoDescription: 'شحنة مياه معبأة وعصائر مغلفة على طبليات',
          items: const [
            CargoItemDraft(
              id: 'item-off-1',
              serverLoadItemId: 'srv-item-off-1',
              itemOrder: 1,
              name: 'مياه معبأة (صناديق)',
              quantity: 1200,
              unit: CargoItemUnit.carton,
            ),
            CargoItemDraft(
              id: 'item-off-2',
              serverLoadItemId: 'srv-item-off-2',
              itemOrder: 2,
              name: 'عصائر متنوعة (طبليات)',
              quantity: 12,
              unit: CargoItemUnit.pallet,
            ),
          ],
          weightInput: '18.5',
          weightUnit: WeightUnit.ton,
          weightPrecisionMode: WeightPrecisionMode.estimated,
          originStop: LocationStopDraft(
            regionId: mukalla.regionId,
            cityId: mukalla.cityId,
            cityNameAr: mukalla.nameAr,
            cityNameEn: mukalla.nameEn,
            address: mukalla.defaultAddress(true),
            contactName: 'علي الشرعبي',
            contactPhone: '770112233',
            latitude: mukalla.centerLatitude,
            longitude: mukalla.centerLongitude,
          ),
          destinationStop: LocationStopDraft(
            regionId: sanaa.regionId,
            cityId: sanaa.cityId,
            cityNameAr: sanaa.nameAr,
            cityNameEn: sanaa.nameEn,
            address: sanaa.defaultAddress(true),
            contactName: 'ياسر الحميري',
            contactPhone: '778899001',
            latitude: sanaa.centerLatitude,
            longitude: sanaa.centerLongitude,
          ),
          truckType: TruckTypeOption.tractorTrailer,
          trailerOrBodyType: TrailerOrBodyOption.flatbed136,
          loadingDateTimeIso:
              now.add(const Duration(hours: 6)).toIso8601String(),
          deliveryDeadlineIso:
              now.add(const Duration(hours: 24)).toIso8601String(),
          photos: const [
            DraftPhotoAttachment(
              id: 'photo-off-1',
              label: 'صورة البضاعة #1',
              sizeLabel: '1.8 MB',
              serverAttachmentId: 'srv-att-1',
              currentFileId: 'file-off-1',
            ),
          ],
        ),
        true,
        3,
      ),
      (
        ShipmentDraft(
          id: 'draft-official-2',
          referenceNumber: '404',
          linkedLoadId: 'load-404',
          isOfficial: true,
          revisionNumber: 2,
          localRevision: 2,
          updatedAtEpochMs:
              now.subtract(const Duration(hours: 18)).millisecondsSinceEpoch,
          category: CargoCategory.constructionMaterials,
          cargoDescription: 'مواد بناء وإسمنت معبأ',
          weightInput: '24.0',
          weightUnit: WeightUnit.ton,
          originStop: LocationStopDraft(
            regionId: taiz.regionId,
            cityId: taiz.cityId,
            cityNameAr: taiz.nameAr,
            cityNameEn: taiz.nameEn,
            address: taiz.defaultAddress(true),
            contactName: 'فهد الشميري',
            contactPhone: '734455667',
            latitude: taiz.centerLatitude,
            longitude: taiz.centerLongitude,
          ),
          destinationStop: LocationStopDraft(
            regionId: aden.regionId,
            cityId: aden.cityId,
            cityNameAr: aden.nameAr,
            cityNameEn: aden.nameEn,
            address: aden.defaultAddress(true),
            contactName: 'نبيل الصبيحي',
            contactPhone: '775566778',
            latitude: aden.centerLatitude,
            longitude: aden.centerLongitude,
          ),
        ),
        true,
        2,
      ),
      (
        ShipmentDraft(
          id: 'draft-official-3',
          referenceNumber: '403',
          linkedLoadId: 'load-403',
          isOfficial: true,
          revisionNumber: 1,
          localRevision: 1,
          isCategoryDisabled: true,
          updatedAtEpochMs:
              now.subtract(const Duration(days: 2)).millisecondsSinceEpoch,
          category: CargoCategory.generalCommercial,
          cargoDescription: 'مستلزمات تجارية وتغليف',
          weightInput: '8.0',
          weightUnit: WeightUnit.ton,
        ),
        true,
        1,
      ),
    ];

    final mediaRoot = await _localDb.mediaRootPath();
    await db.transaction((txn) async {
      for (final (draft, withAppliedSnapshot, appliedRev) in seeds) {
        final payload = _buildPayloadMap(draft);
        final payloadJson = jsonEncode(payload);
        final updatedUtc = ShipperLocalDb.formatUtcIso(
          DateTime.fromMillisecondsSinceEpoch(draft.updatedAtEpochMs),
        );

        await txn.insert(
          'local_drafts',
          <String, Object?>{
            'local_draft_id': draft.id,
            'account_id': accountId,
            'load_source': loadSource,
            'linked_load_id': draft.linkedLoadId,
            'local_revision': draft.localRevision,
            'last_updated_at_utc': updatedUtc,
            'base_draft_version':
                draft.linkedLoadId != null ? draft.revisionNumber : null,
            'payload_json': payloadJson,
          },
        );
        await _syncItemsInTransaction(txn, draft);
        await _syncAttachmentsInTransaction(txn, draft, mediaRoot);

        if (withAppliedSnapshot) {
          final opId = ShipperLocalDb.generateUuidV4();
          final snapId = ShipperLocalDb.generateUuidV4();
          final snapshotJson = jsonEncode(<String, dynamic>{
            'header': payload,
          });
          final fp = ShipperLocalDb.sha256Hex(snapshotJson);
          await txn.insert(
            'pending_official_operations',
            <String, Object?>{
              'operation_id': opId,
              'local_draft_id': draft.id,
              'account_id': accountId,
              'operation_type': OfficialOperationType.updateDraft,
              'idempotency_key': ShipperLocalDb.generateUuidV4(),
              'request_fingerprint': fp,
              'operation_state': OfficialOperationState.confirmedSucceeded,
              'local_finalization_state': LocalFinalizationState.finalized,
              'created_at_utc': updatedUtc,
              'last_attempt_at_utc': updatedUtc,
            },
          );
          await txn.insert(
            'pending_snapshots',
            <String, Object?>{
              'snapshot_id': snapId,
              'operation_id': opId,
              'snapshot_revision': appliedRev,
              'base_draft_version': draft.revisionNumber,
              'payload_fingerprint': fp,
              'snapshot_payload_json': snapshotJson,
              'snapshot_state': PendingSnapshotState.applied,
            },
          );
        }
      }
    });
  }
}
