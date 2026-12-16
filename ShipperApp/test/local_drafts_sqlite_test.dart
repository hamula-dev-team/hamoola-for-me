import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:path/path.dart' as p;
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/storage/database/draft_retention_cleanup_service.dart';
import 'package:shipper_app/core/storage/database/shipper_local_db.dart';
import 'package:shipper_app/features/shipments/data/local_shipments_repository.dart';
import 'package:shipper_app/features/shipments/domain/shipment_models.dart';
import 'package:shipper_app/features/shipments/domain/shipments_repository.dart';
import 'package:shipper_app/features/shipments/presentation/controllers/create_shipment_controller.dart';

void main() {
  late Directory tempDir;
  late ShipperLocalDb localDb;

  setUpAll(() {
    sqfliteFfiInit();
  });

  setUp(() async {
    tempDir = await Directory.systemTemp.createTemp('shipper_sqlite_unit_');
    localDb = ShipperLocalDb(
      databaseFactoryOverride: databaseFactoryFfiNoIsolate,
      databasePathOverride: p.join(tempDir.path, 'shipper_unit.db'),
      mediaRootPathOverride: p.join(tempDir.path, 'app_drafts_media'),
    );
  });

  tearDown(() async {
    await localDb.close();
    if (await tempDir.exists()) {
      await tempDir.delete(recursive: true);
    }
  });

  test(
      'Schema enforces 5 tables without sync_state/created_at_utc, rejects Outbound fields on ShipperLoad, enforces item_order >= 1 and 1:1 operation-snapshot',
      () async {
    final db = await localDb.database;

    // 1. Verify exact columns on local_drafts (no sync_state or created_at_utc)
    final cols = await db.rawQuery('PRAGMA table_info(local_drafts);');
    final colNames = cols.map((row) => row['name'] as String).toSet();
    expect(
      colNames,
      equals(<String>{
        'local_draft_id',
        'account_id',
        'load_source',
        'linked_load_id',
        'local_revision',
        'last_updated_at_utc',
        'base_draft_version',
        'payload_json',
      }),
    );
    expect(colNames.contains('sync_state'), isFalse);
    expect(colNames.contains('created_at_utc'), isFalse);

    // 2. Reject Outbound fields on ShipperLoad (domain validator + SQLite CHECK)
    expect(
      () => ShipperLocalDb.validatePayloadForLoadSource(
        DraftLoadSource.shipperLoad,
        <String, dynamic>{'outboundManifestId': 'out-1'},
      ),
      throwsArgumentError,
    );
    await expectLater(
      db.insert('local_drafts', <String, Object?>{
        'local_draft_id': 'bad-outbound',
        'account_id': 'acc-1',
        'load_source': DraftLoadSource.shipperLoad,
        'local_revision': 1,
        'last_updated_at_utc': ShipperLocalDb.formatUtcIso(),
        'payload_json': jsonEncode(<String, dynamic>{'partnerFleetId': 'pf-9'}),
      }),
      throwsA(isA<DatabaseException>()),
    );

    // 3. Enforce item_order >= 1 CHECK constraint
    await db.insert('local_drafts', <String, Object?>{
      'local_draft_id': 'draft-ok',
      'account_id': 'acc-1',
      'load_source': DraftLoadSource.shipperLoad,
      'local_revision': 1,
      'last_updated_at_utc': ShipperLocalDb.formatUtcIso(),
      'payload_json': jsonEncode(<String, dynamic>{}),
    });
    await expectLater(
      db.insert('local_draft_items', <String, Object?>{
        'local_item_id': 'item-bad',
        'local_draft_id': 'draft-ok',
        'item_order': 0,
      }),
      throwsA(isA<DatabaseException>()),
    );

    // 4. Enforce 1:1 pending_official_operations <-> pending_snapshots
    final opId = ShipperLocalDb.generateUuidV4();
    await db.insert('pending_official_operations', <String, Object?>{
      'operation_id': opId,
      'local_draft_id': 'draft-ok',
      'account_id': 'acc-1',
      'operation_type': OfficialOperationType.createDraft,
      'idempotency_key': ShipperLocalDb.generateUuidV4(),
      'request_fingerprint': ShipperLocalDb.sha256Hex('req'),
      'operation_state': OfficialOperationState.prepared,
      'local_finalization_state': LocalFinalizationState.notFinalized,
      'created_at_utc': ShipperLocalDb.formatUtcIso(),
    });
    await db.insert('pending_snapshots', <String, Object?>{
      'snapshot_id': ShipperLocalDb.generateUuidV4(),
      'operation_id': opId,
      'snapshot_revision': 1,
      'payload_fingerprint': ShipperLocalDb.sha256Hex('snap'),
      'snapshot_payload_json': '{}',
      'snapshot_state': PendingSnapshotState.captured,
    });
    // Second snapshot for the same operation_id violates UNIQUE 1:1
    await expectLater(
      db.insert('pending_snapshots', <String, Object?>{
        'snapshot_id': ShipperLocalDb.generateUuidV4(),
        'operation_id': opId,
        'snapshot_revision': 1,
        'payload_fingerprint': ShipperLocalDb.sha256Hex('snap2'),
        'snapshot_payload_json': '{}',
        'snapshot_state': PendingSnapshotState.captured,
      }),
      throwsA(isA<DatabaseException>()),
    );
    // Deleting operation while snapshot exists is blocked by ON DELETE RESTRICT
    await expectLater(
      db.delete(
        'pending_official_operations',
        where: 'operation_id = ?',
        whereArgs: <Object?>[opId],
      ),
      throwsA(isA<DatabaseException>()),
    );
  });

  test(
      'Empty draft creation, atomic Auto-Save, view immutability, decimal precision, and non-renumbered item_order',
      () async {
    var now = DateTime.utc(2026, 12, 13, 10, 0, 0);
    final repo = LocalShipmentsRepository(
      localDb: localDb,
      accountId: 'acc-alpha',
      seedDefaultsIfEmpty: false,
      clock: () => now,
    );

    final draftId = ShipperLocalDb.generateUuidV4();
    final emptyDraft = ShipmentDraft(
      id: draftId,
      isOfficial: false,
      revisionNumber: 1,
      localRevision: 1,
      updatedAtEpochMs: now.millisecondsSinceEpoch,
    );

    final created = await repo.saveLocalDraft(emptyDraft);
    expect(created.localRevision, 1);
    expect(created.linkedLoadId, isNull);
    expect(created.isOfficial, isFalse);
    expect(created.isEmptyDraft, isTrue);

    final db = await localDb.database;
    final rowBeforeRead = (await db.query(
      'local_drafts',
      where: 'local_draft_id = ?',
      whereArgs: <Object?>[draftId],
    ))
        .first;
    final initialUtc = rowBeforeRead['last_updated_at_utc'] as String;
    expect(initialUtc.endsWith('Z'), isTrue);

    // Viewing/finding draft must NEVER mutate last_updated_at_utc or local_revision
    now = now.add(const Duration(minutes: 15));
    await repo.findDraftById(draftId);
    final rowAfterRead = (await db.query(
      'local_drafts',
      where: 'local_draft_id = ?',
      whereArgs: <Object?>[draftId],
    ))
        .first;
    expect(rowAfterRead['last_updated_at_utc'], initialUtc);
    expect(rowAfterRead['local_revision'], 1);

    // Atomic edit adding 2 items + photo + doc + KG precision normalization
    final updated = await repo.saveLocalDraft(
      created.copyWith(
        cargoDescription: 'شحنة أدوية',
        weightInput: '1500.259',
        weightUnit: WeightUnit.kg,
        items: const <CargoItemDraft>[
          CargoItemDraft(
            id: 'item-1',
            name: 'صندوق 1',
            quantity: 10,
            unit: CargoItemUnit.carton,
            weightValue: '50.129',
            weightUnit: 'KG',
          ),
          CargoItemDraft(
            id: 'item-2',
            name: 'صندوق 2',
            quantity: 20,
            unit: CargoItemUnit.pallet,
            weightValue: '1.2345',
            weightUnit: 'Ton',
          ),
        ],
        photos: const <DraftPhotoAttachment>[
          DraftPhotoAttachment(
            id: 'photo-1',
            label: 'photo_1.jpg',
            sizeLabel: '1.5 MB',
          ),
        ],
        documents: const <DraftDocumentAttachment>[
          DraftDocumentAttachment(
            id: 'doc-1',
            fileName: 'manifest.pdf',
            sizeLabel: '2.1 MB',
          ),
        ],
      ),
    );
    expect(updated.localRevision, 2);
    expect(updated.weightInput, '1500.25'); // Max 2 decimals for KG (no float drift)
    expect(updated.items.length, 2);
    expect(updated.items[0].weightValue, '50.12');
    expect(updated.items[1].weightValue, '1.234'); // Max 3 decimals for Ton (no float drift)
    expect(updated.photos.first.localFilePath, contains('app_drafts_media'));

    // Delete item-1 and add item-3 -> item-2 keeps order 2; item-3 gets order 3
    now = now.add(const Duration(minutes: 5));
    final afterDeleteAndAdd = await repo.saveLocalDraft(
      updated.copyWith(
        items: <CargoItemDraft>[
          updated.items[1],
          const CargoItemDraft(
            id: 'item-3',
            name: 'صندوق 3',
            quantity: 5,
            unit: CargoItemUnit.bag,
          ),
        ],
      ),
    );
    expect(afterDeleteAndAdd.localRevision, 3);
    expect(afterDeleteAndAdd.items[0].id, 'item-2');
    expect(afterDeleteAndAdd.items[0].itemOrder, 2);
    expect(afterDeleteAndAdd.items[1].id, 'item-3');
    expect(afterDeleteAndAdd.items[1].itemOrder, 3);
  });

  test('Multi-account isolation and logout retention (DB-PH01-012)', () async {
    final repoA = LocalShipmentsRepository(
      localDb: localDb,
      accountId: 'account-A',
      seedDefaultsIfEmpty: false,
    );
    final repoB = LocalShipmentsRepository(
      localDb: localDb,
      accountId: 'account-B',
      seedDefaultsIfEmpty: false,
    );

    final draftA = ShipmentDraft(
      id: ShipperLocalDb.generateUuidV4(),
      isOfficial: false,
      revisionNumber: 1,
      updatedAtEpochMs: DateTime.now().millisecondsSinceEpoch,
      cargoDescription: 'مسودة حساب أ',
    );
    await repoA.saveLocalDraft(draftA);

    expect((await repoA.fetchDrafts()).length, 1);
    expect(await repoB.fetchDrafts(), isEmpty);
    expect(await repoB.findDraftById(draftA.id), isNull);

    // Logging out does not delete local drafts for Account A
    final session = ShipperSessionController()
      ..setAccountId('account-A')
      ..setAccountStatus(ShipperAccountStatus.active);
    session.resetSession();
    expect((await repoA.fetchDrafts()).length, 1);
  });

  test(
      'Single-flight guard blocks parallel save and preserves newer local edits after confirmation (local_revision > snapshot_revision)',
      () async {
    var now = DateTime.utc(2026, 12, 13, 12, 0, 0);
    late LocalShipmentsRepository repo;
    final draftId = ShipperLocalDb.generateUuidV4();

    repo = LocalShipmentsRepository(
      localDb: localDb,
      accountId: 'acc-flight',
      seedDefaultsIfEmpty: false,
      clock: () => now,
      onBeforeCommitOfficialSave: (opId) async {
        // 1. Concurrent saveOfficialDraft while first is Not Finalized -> single-flight error!
        await expectLater(
          repo.saveOfficialDraft(
            ShipmentDraft(
              id: draftId,
              isOfficial: false,
              revisionNumber: 1,
              updatedAtEpochMs: now.millisecondsSinceEpoch,
              cargoDescription: 'حفظ متزامن ممنوع',
            ),
          ),
          throwsA(isA<OfficialOperationInFlightException>()),
        );

        // 2. Local edit while first official save is in flight -> bumps local_revision to 2!
        now = now.add(const Duration(seconds: 10));
        final currentDraft = await repo.findDraftById(draftId);
        await repo.saveLocalDraft(
          currentDraft!.copyWith(
            cargoDescription: 'تعديل محلي أحدث أثناء الإرسال',
          ),
        );
      },
    );

    final savedInitial = await repo.saveLocalDraft(
      ShipmentDraft(
        id: draftId,
        isOfficial: false,
        revisionNumber: 1,
        updatedAtEpochMs: now.millisecondsSinceEpoch,
        cargoDescription: 'النسخة المرسلة للخادم',
      ),
    );
    expect(savedInitial.localRevision, 1);

    final reconciled = await repo.saveOfficialDraft(savedInitial);
    // Official link and server version reconciled, AND newer local edit preserved!
    expect(reconciled.isOfficial, isTrue);
    expect(reconciled.linkedLoadId, isNotNull);
    expect(reconciled.revisionNumber, 1);
    expect(reconciled.localRevision, 2);
    expect(reconciled.cargoDescription, 'تعديل محلي أحدث أثناء الإرسال');
    expect(reconciled.hasUnsentLocalChanges, isTrue);

    // Verify 409 conflict marks operation Confirmed Rejected + Finalized and snapshot RetainedForRecovery
    repo.onBeforeCommitOfficialSave = null;
    repo.simulateVersionConflict = true;
    await expectLater(
      repo.saveOfficialDraft(reconciled),
      throwsA(isA<DraftVersionConflictException>()),
    );

    final db = await localDb.database;
    final rejectedOps = await db.query(
      'pending_official_operations',
      where: 'local_draft_id = ? AND operation_state = ?',
      whereArgs: <Object?>[draftId, OfficialOperationState.confirmedRejected],
    );
    expect(rejectedOps.length, 1);
    expect(
      rejectedOps.first['local_finalization_state'],
      LocalFinalizationState.finalized,
    );

    final retainedSnaps = await db.query(
      'pending_snapshots',
      where: 'operation_id = ?',
      whereArgs: <Object?>[rejectedOps.first['operation_id']],
    );
    expect(
      retainedSnaps.first['snapshot_state'],
      PendingSnapshotState.retainedForRecovery,
    );
  });

  test(
      '14-day retention cleanup removes expired drafts & sandbox media while protecting unresolved operations/snapshots and preserving op history',
      () async {
    final now = DateTime.utc(2026, 12, 20, 12, 0, 0);
    final expiredUtc =
        now.subtract(const Duration(days: 15)).toIso8601String();
    final freshUtc = now.subtract(const Duration(days: 2)).toIso8601String();
    final db = await localDb.database;

    // 1. Expired draft with only Finalized/Applied history + sandbox media file -> ELIGIBLE for delete
    const eligibleId = 'draft-expired-eligible';
    await db.insert('local_drafts', <String, Object?>{
      'local_draft_id': eligibleId,
      'account_id': 'acc-ttl',
      'load_source': DraftLoadSource.shipperLoad,
      'linked_load_id': 'load-old',
      'local_revision': 1,
      'last_updated_at_utc': expiredUtc,
      'base_draft_version': 1,
      'payload_json': '{}',
    });
    final appliedOpId = ShipperLocalDb.generateUuidV4();
    await db.insert('pending_official_operations', <String, Object?>{
      'operation_id': appliedOpId,
      'local_draft_id': eligibleId,
      'account_id': 'acc-ttl',
      'operation_type': OfficialOperationType.createDraft,
      'idempotency_key': ShipperLocalDb.generateUuidV4(),
      'request_fingerprint': ShipperLocalDb.sha256Hex('old'),
      'operation_state': OfficialOperationState.confirmedSucceeded,
      'local_finalization_state': LocalFinalizationState.finalized,
      'created_at_utc': expiredUtc,
    });
    await db.insert('pending_snapshots', <String, Object?>{
      'snapshot_id': ShipperLocalDb.generateUuidV4(),
      'operation_id': appliedOpId,
      'snapshot_revision': 1,
      'payload_fingerprint': ShipperLocalDb.sha256Hex('old'),
      'snapshot_payload_json': '{}',
      'snapshot_state': PendingSnapshotState.applied,
    });
    final mediaDir = await localDb.draftMediaDirectory(eligibleId);
    await mediaDir.create(recursive: true);
    final mediaFile = File(p.join(mediaDir.path, 'photo.jpg'));
    await mediaFile.writeAsString('bytes');

    // 2. Expired draft with Result Unknown / Not Finalized op -> PROTECTED
    const protectedUnknownId = 'draft-expired-unknown';
    await db.insert('local_drafts', <String, Object?>{
      'local_draft_id': protectedUnknownId,
      'account_id': 'acc-ttl',
      'load_source': DraftLoadSource.shipperLoad,
      'local_revision': 1,
      'last_updated_at_utc': expiredUtc,
      'payload_json': '{}',
    });
    await db.insert('pending_official_operations', <String, Object?>{
      'operation_id': ShipperLocalDb.generateUuidV4(),
      'local_draft_id': protectedUnknownId,
      'account_id': 'acc-ttl',
      'operation_type': OfficialOperationType.updateDraft,
      'idempotency_key': ShipperLocalDb.generateUuidV4(),
      'request_fingerprint': ShipperLocalDb.sha256Hex('unk'),
      'operation_state': OfficialOperationState.resultUnknown,
      'local_finalization_state': LocalFinalizationState.notFinalized,
      'created_at_utc': expiredUtc,
    });

    // 3. Expired draft with RetainedForRecovery snapshot -> PROTECTED
    const protectedRecoveryId = 'draft-expired-recovery';
    await db.insert('local_drafts', <String, Object?>{
      'local_draft_id': protectedRecoveryId,
      'account_id': 'acc-ttl',
      'load_source': DraftLoadSource.shipperLoad,
      'local_revision': 1,
      'last_updated_at_utc': expiredUtc,
      'payload_json': '{}',
    });
    final recOpId = ShipperLocalDb.generateUuidV4();
    await db.insert('pending_official_operations', <String, Object?>{
      'operation_id': recOpId,
      'local_draft_id': protectedRecoveryId,
      'account_id': 'acc-ttl',
      'operation_type': OfficialOperationType.updateDraft,
      'idempotency_key': ShipperLocalDb.generateUuidV4(),
      'request_fingerprint': ShipperLocalDb.sha256Hex('rec'),
      'operation_state': OfficialOperationState.confirmedRejected,
      'local_finalization_state': LocalFinalizationState.finalized,
      'created_at_utc': expiredUtc,
    });
    await db.insert('pending_snapshots', <String, Object?>{
      'snapshot_id': ShipperLocalDb.generateUuidV4(),
      'operation_id': recOpId,
      'snapshot_revision': 1,
      'payload_fingerprint': ShipperLocalDb.sha256Hex('rec'),
      'snapshot_payload_json': '{}',
      'snapshot_state': PendingSnapshotState.retainedForRecovery,
    });

    // 4. Fresh 2-day-old draft -> UNTOUCHED
    const freshId = 'draft-fresh';
    await db.insert('local_drafts', <String, Object?>{
      'local_draft_id': freshId,
      'account_id': 'acc-ttl',
      'load_source': DraftLoadSource.shipperLoad,
      'local_revision': 1,
      'last_updated_at_utc': freshUtc,
      'payload_json': '{}',
    });

    final cleanup = DraftRetentionCleanupService(
      localDb: localDb,
      clock: () => now,
    );
    final report = await cleanup.runCleanup(accountId: 'acc-ttl');

    expect(report.deletedDraftIds, equals(<String>[eligibleId]));
    expect(
      report.skippedProtectedDraftIds,
      containsAll(<String>[protectedUnknownId, protectedRecoveryId]),
    );
    expect(await mediaDir.exists(), isFalse);

    // Eligible draft row deleted, but its finalized operation & snapshot remain intact!
    final remainingDrafts = await db.query(
      'local_drafts',
      columns: const <String>['local_draft_id'],
      where: 'account_id = ?',
      whereArgs: <Object?>['acc-ttl'],
    );
    expect(
      remainingDrafts.map((r) => r['local_draft_id']).toSet(),
      equals(<String>{protectedUnknownId, protectedRecoveryId, freshId}),
    );

    final preservedOps = await db.query(
      'pending_official_operations',
      where: 'operation_id = ?',
      whereArgs: <Object?>[appliedOpId],
    );
    expect(preservedOps.length, 1);
    final preservedSnaps = await db.query(
      'pending_snapshots',
      where: 'operation_id = ?',
      whereArgs: <Object?>[appliedOpId],
    );
    expect(preservedSnaps.length, 1);
  });

  test('CreateShipmentController never marks Auto-Save success if SQLite save fails',
      () async {
    final failingRepo = _FailingLocalSaveRepository(
      LocalShipmentsRepository(
        localDb: localDb,
        seedDefaultsIfEmpty: false,
      ),
    );
    final controller = CreateShipmentController(repository: failingRepo);
    await controller.initialize();

    controller.descriptionController.text = 'تعديل فاشل';
    await controller.saveLocallyNow();
    expect(controller.savedLocallyBanner, isFalse);

    controller.dispose();
  });
}

class _FailingLocalSaveRepository implements ShipmentsRepository {
  _FailingLocalSaveRepository(this._inner);

  final ShipmentsRepository _inner;

  @override
  Future<ShipmentDraft> saveLocalDraft(ShipmentDraft draft) async {
    throw StateError('Simulated SQLite transaction failure');
  }

  @override
  Future<ShipmentDraft?> adoptServerVersion(String draftId) =>
      _inner.adoptServerVersion(draftId);

  @override
  Future<void> deleteDraft(String draftId) => _inner.deleteDraft(draftId);

  @override
  Future<ShipmentDraft?> discardLocalEdits(String draftId) =>
      _inner.discardLocalEdits(draftId);

  @override
  Future<List<ShipmentDraft>> fetchDrafts() => _inner.fetchDrafts();

  @override
  Future<ShipmentDraft?> fetchLatestOfficialDraft(String draftId) =>
      _inner.fetchLatestOfficialDraft(draftId);

  @override
  Future<List<ShipmentDraft>> fetchLocalDrafts() => _inner.fetchLocalDrafts();

  @override
  Future<List<ShipmentDraft>> fetchOfficialDrafts() =>
      _inner.fetchOfficialDrafts();

  @override
  Future<List<ShipmentSummary>> fetchShipments() => _inner.fetchShipments();

  @override
  Future<ShipmentDraft?> findDraftById(String draftId) =>
      _inner.findDraftById(draftId);

  @override
  Future<ShipmentDraft> saveOfficialDraft(
    ShipmentDraft draft, {
    bool forceSave = false,
  }) =>
      _inner.saveOfficialDraft(draft, forceSave: forceSave);
}
