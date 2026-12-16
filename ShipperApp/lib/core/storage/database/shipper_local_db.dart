import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:crypto/crypto.dart';
import 'package:path/path.dart' as p;
import 'package:sqflite/sqflite.dart';

/// Allowed load source values on `local_drafts`.
abstract final class DraftLoadSource {
  static const String shipperLoad = 'ShipperLoad';
  static const String outbound = 'Outbound';
}

/// Allowed weight policy values serialized inside `payload_json`.
abstract final class DraftWeightPolicy {
  static const String estimatedTotalWeightAllowed =
      'EstimatedTotalWeightAllowed';
  static const String itemizedWeightRequired = 'ItemizedWeightRequired';
}

/// Allowed `attachment_type` values on `local_draft_attachments`.
abstract final class DraftAttachmentType {
  static const String cargoPhoto = 'CargoPhoto';
  static const String supportingDocument = 'SupportingDocument';
}

/// Allowed `operation_type` values on `pending_official_operations`.
abstract final class OfficialOperationType {
  static const String createDraft = 'CREATE_DRAFT';
  static const String updateDraft = 'UPDATE_DRAFT';
  static const String deleteDraft = 'DELETE_DRAFT';
}

/// Allowed `operation_state` values on `pending_official_operations`.
abstract final class OfficialOperationState {
  static const String prepared = 'Prepared';
  static const String inFlight = 'In-Flight';
  static const String resultUnknown = 'Result Unknown';
  static const String confirmedSucceeded = 'Confirmed Succeeded';
  static const String confirmedRejected = 'Confirmed Rejected';
}

/// Allowed `local_finalization_state` values on `pending_official_operations`.
abstract final class LocalFinalizationState {
  static const String notFinalized = 'Not Finalized';
  static const String finalized = 'Finalized';
}

/// Allowed `snapshot_state` values on `pending_snapshots`.
abstract final class PendingSnapshotState {
  static const String captured = 'Captured';
  static const String applied = 'Applied';
  static const String retainedForRecovery = 'RetainedForRecovery';
  static const String resolvedWithoutApply = 'ResolvedWithoutApply';
}

/// SQLite persistence manager implementing the 5-table PH01 hybrid schema.
class ShipperLocalDb {
  ShipperLocalDb({
    this._databaseFactoryOverride,
    this._databasePathOverride,
    this._mediaRootPathOverride,
  });

  static const int schemaVersion = 1;
  static const String databaseFileName = 'shipper_local.db';

  static final ShipperLocalDb instance = ShipperLocalDb();

  static DatabaseFactory? _globalTestFactory;
  static String? _globalTestDbPath;
  static String? _globalTestMediaRoot;

  /// Configures a global test database factory & path for headless widget tests.
  static Future<void> configureForTests({
    required DatabaseFactory factory,
    required String databasePath,
    String? mediaRootPath,
  }) async {
    await instance.close();
    _globalTestFactory = factory;
    _globalTestDbPath = databasePath;
    _globalTestMediaRoot = mediaRootPath;
  }

  /// Resets test overrides cleanly after a test suite completes.
  static Future<void> resetTestConfiguration() async {
    await instance.close();
    _globalTestFactory = null;
    _globalTestDbPath = null;
    _globalTestMediaRoot = null;
  }

  final DatabaseFactory? _databaseFactoryOverride;
  final String? _databasePathOverride;
  final String? _mediaRootPathOverride;

  Database? _db;
  Future<Database>? _opening;

  static final Random _secureRandom = Random.secure();

  /// Generates an RFC-4122 compliant UUID v4 string without extra dependencies.
  static String generateUuidV4() {
    final bytes = List<int>.generate(16, (_) => _secureRandom.nextInt(256));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    final hex = bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
    return '${hex.substring(0, 8)}-'
        '${hex.substring(8, 12)}-'
        '${hex.substring(12, 16)}-'
        '${hex.substring(16, 20)}-'
        '${hex.substring(20, 32)}';
  }

  /// Computes canonical SHA-256 hex digest for operation/snapshot fingerprints.
  static String sha256Hex(String canonicalInput) {
    return sha256.convert(utf8.encode(canonicalInput)).toString();
  }

  /// Returns an ISO-8601 UTC timestamp string ending with `Z`.
  static String formatUtcIso([DateTime? dateTime]) {
    final utc = (dateTime ?? DateTime.now()).toUtc();
    return utc.toIso8601String();
  }

  /// Validates that `ShipperLoad` drafts do not carry `Outbound` partner fields.
  static void validatePayloadForLoadSource(
    String loadSource,
    Map<String, dynamic> payload,
  ) {
    if (loadSource != DraftLoadSource.shipperLoad) return;
    const forbiddenOutboundKeys = <String>{
      'transportPartnerId',
      'partnerFleetId',
      'fleetDriverId',
      'outboundManifestId',
      'outboundDispatchId',
      'assignedTruckId',
    };
    for (final key in payload.keys) {
      if (forbiddenOutboundKeys.contains(key) ||
          key.toLowerCase().startsWith('outbound')) {
        throw ArgumentError.value(
          key,
          'payload_json',
          'Outbound field "$key" is forbidden when load_source is ShipperLoad.',
        );
      }
    }
  }

  /// Formats or validates weight decimal strings without IEEE-754 float drift (max 2 decimals KG, 3 for Ton).
  static String? normalizeWeightDecimalString(
    String? raw, {
    required String? unit,
  }) {
    final trimmed = raw?.trim() ?? '';
    if (trimmed.isEmpty) return null;
    final parsed = double.tryParse(trimmed);
    if (parsed == null || parsed <= 0) return trimmed;
    final maxDecimals = unit == 'KG' ? 2 : 3;
    final parts = trimmed.split('.');
    if (parts.length == 2 && parts[1].length > maxDecimals) {
      final truncatedFraction = parts[1]
          .substring(0, maxDecimals)
          .replaceFirst(RegExp(r'0+$'), '');
      if (truncatedFraction.isEmpty) {
        return parts[0];
      }
      return '${parts[0]}.$truncatedFraction';
    }
    return trimmed;
  }

  /// Resolves the app sandbox media folder for a given draft (`app_drafts_media/{id}/`).
  Future<Directory> draftMediaDirectory(String localDraftId) async {
    final root = await mediaRootPath();
    return Directory(p.join(root, localDraftId));
  }

  /// Root sandbox directory holding `app_drafts_media`.
  Future<String> mediaRootPath() async {
    if (_mediaRootPathOverride != null) return _mediaRootPathOverride;
    if (_globalTestMediaRoot != null) return _globalTestMediaRoot!;
    final dbPath = await _resolveDbPath();
    if (dbPath == inMemoryDatabasePath) {
      return p.join(Directory.systemTemp.path, 'hamoula_app_drafts_media');
    }
    return p.join(p.dirname(dbPath), 'app_drafts_media');
  }

  DatabaseFactory get _effectiveFactory =>
      _databaseFactoryOverride ?? _globalTestFactory ?? databaseFactory;

  Future<String> _resolveDbPath() async {
    if (_databasePathOverride != null) return _databasePathOverride;
    if (_globalTestDbPath != null) return _globalTestDbPath!;
    final dir = await getDatabasesPath();
    return p.join(dir, databaseFileName);
  }

  Future<Database> get database async {
    final existing = _db;
    if (existing != null && existing.isOpen) {
      return existing;
    }
    final inProgress = _opening;
    if (inProgress != null) {
      return inProgress;
    }
    final future = _openDatabase();
    _opening = future;
    try {
      final db = await future;
      _db = db;
      return db;
    } finally {
      _opening = null;
    }
  }

  Future<Database> _openDatabase() async {
    final path = await _resolveDbPath();
    if (path != inMemoryDatabasePath) {
      Directory(p.dirname(path)).createSync(recursive: true);
    }
    return _effectiveFactory.openDatabase(
      path,
      options: OpenDatabaseOptions(
        version: schemaVersion,
        singleInstance: path != inMemoryDatabasePath,
        onConfigure: (db) async {
          await db.execute('PRAGMA foreign_keys = ON;');
        },
        onCreate: (db, version) async {
          await createSchema(db);
        },
      ),
    );
  }

  Future<void> close() async {
    final db = _db;
    _db = null;
    if (db != null && db.isOpen) {
      await db.close();
    }
  }

  /// Creates the 5 normalized/hybrid SQLite tables and all required indexes.
  static Future<void> createSchema(Database db) async {
    await db.execute('''
      CREATE TABLE local_drafts (
        local_draft_id TEXT PRIMARY KEY,
        account_id TEXT NOT NULL,
        load_source TEXT NOT NULL CHECK (load_source IN ('ShipperLoad', 'Outbound')),
        linked_load_id TEXT NULL,
        local_revision INTEGER NOT NULL DEFAULT 1 CHECK (local_revision >= 1),
        last_updated_at_utc TEXT NOT NULL,
        base_draft_version INTEGER NULL,
        payload_json TEXT NOT NULL,
        CHECK (
          load_source != 'ShipperLoad' OR (
            payload_json NOT LIKE '%"outbound%'
            AND payload_json NOT LIKE '%"transportPartnerId"%'
            AND payload_json NOT LIKE '%"partnerFleetId"%'
            AND payload_json NOT LIKE '%"fleetDriverId"%'
            AND payload_json NOT LIKE '%"assignedTruckId"%'
          )
        )
      );
    ''');

    await db.execute('''
      CREATE INDEX idx_local_drafts_account_updated
      ON local_drafts (account_id, last_updated_at_utc DESC);
    ''');

    await db.execute('''
      CREATE UNIQUE INDEX ux_local_drafts_account_linked_load
      ON local_drafts (account_id, load_source, linked_load_id)
      WHERE linked_load_id IS NOT NULL;
    ''');

    await db.execute('''
      CREATE TABLE local_draft_items (
        local_item_id TEXT PRIMARY KEY,
        local_draft_id TEXT NOT NULL REFERENCES local_drafts(local_draft_id) ON DELETE CASCADE,
        server_load_item_id TEXT NULL,
        item_order INTEGER NOT NULL CHECK (item_order >= 1),
        item_description TEXT NULL,
        quantity TEXT NULL,
        quantity_unit_id TEXT NULL,
        input_weight_value TEXT NULL,
        input_weight_unit TEXT NULL CHECK (input_weight_unit IS NULL OR input_weight_unit IN ('KG', 'Ton')),
        notes TEXT NULL,
        is_deleted_local INTEGER NOT NULL DEFAULT 0 CHECK (is_deleted_local IN (0, 1))
      );
    ''');

    await db.execute('''
      CREATE INDEX idx_local_draft_items_draft_order
      ON local_draft_items (local_draft_id, item_order ASC);
    ''');

    await db.execute('''
      CREATE TABLE local_draft_attachments (
        local_attachment_id TEXT PRIMARY KEY,
        local_draft_id TEXT NOT NULL REFERENCES local_drafts(local_draft_id) ON DELETE CASCADE,
        server_attachment_id TEXT NULL,
        current_file_id TEXT NULL,
        attachment_type TEXT NOT NULL CHECK (attachment_type IN ('CargoPhoto', 'SupportingDocument')),
        document_description TEXT NULL,
        display_order INTEGER NOT NULL CHECK (display_order >= 1),
        local_file_path TEXT NULL,
        original_file_name TEXT NULL,
        content_type TEXT NULL,
        size_bytes INTEGER NULL,
        is_deleted_local INTEGER NOT NULL DEFAULT 0 CHECK (is_deleted_local IN (0, 1))
      );
    ''');

    await db.execute('''
      CREATE INDEX idx_local_draft_attachments_draft
      ON local_draft_attachments (local_draft_id, attachment_type, display_order ASC);
    ''');

    await db.execute('''
      CREATE TABLE pending_official_operations (
        operation_id TEXT PRIMARY KEY,
        local_draft_id TEXT NOT NULL,
        account_id TEXT NOT NULL,
        operation_type TEXT NOT NULL CHECK (operation_type IN ('CREATE_DRAFT', 'UPDATE_DRAFT', 'DELETE_DRAFT')),
        idempotency_key TEXT NOT NULL UNIQUE,
        request_fingerprint TEXT NOT NULL,
        operation_state TEXT NOT NULL CHECK (operation_state IN ('Prepared', 'In-Flight', 'Result Unknown', 'Confirmed Succeeded', 'Confirmed Rejected')),
        local_finalization_state TEXT NOT NULL CHECK (local_finalization_state IN ('Not Finalized', 'Finalized')),
        created_at_utc TEXT NOT NULL,
        last_attempt_at_utc TEXT NULL
      );
    ''');

    await db.execute('''
      CREATE INDEX idx_pending_ops_draft_state
      ON pending_official_operations (local_draft_id, local_finalization_state);
    ''');

    await db.execute('''
      CREATE TABLE pending_snapshots (
        snapshot_id TEXT PRIMARY KEY,
        operation_id TEXT NOT NULL UNIQUE REFERENCES pending_official_operations(operation_id) ON DELETE RESTRICT,
        snapshot_revision INTEGER NOT NULL,
        base_draft_version INTEGER NULL,
        payload_fingerprint TEXT NOT NULL,
        snapshot_payload_json TEXT NOT NULL,
        snapshot_state TEXT NOT NULL CHECK (snapshot_state IN ('Captured', 'Applied', 'RetainedForRecovery', 'ResolvedWithoutApply'))
      );
    ''');
  }
}
