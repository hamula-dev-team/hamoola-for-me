import 'package:shipper_app/core/storage/database/shipper_local_db.dart';

/// Result summary emitted by [DraftRetentionCleanupService.runCleanup].
class DraftRetentionCleanupReport {
  const DraftRetentionCleanupReport({
    required this.deletedDraftIds,
    required this.skippedProtectedDraftIds,
  });

  final List<String> deletedDraftIds;
  final List<String> skippedProtectedDraftIds;
}

/// Safe 14-day TTL retention cleaner preserving active/recovery operations and snapshots.
class DraftRetentionCleanupService {
  DraftRetentionCleanupService({
    required this.localDb,
    this.retentionPeriod = const Duration(days: 14),
    DateTime Function()? clock,
  }) : _clock = clock ?? DateTime.now;

  final ShipperLocalDb localDb;
  final Duration retentionPeriod;
  final DateTime Function() _clock;

  /// Deletes expired `local_drafts` older than 14 days while protecting unresolved/recovery rows.
  Future<DraftRetentionCleanupReport> runCleanup({String? accountId}) async {
    final db = await localDb.database;
    final cutoffUtc =
        _clock().toUtc().subtract(retentionPeriod).toIso8601String();

    final deletedIds = <String>[];
    final skippedIds = <String>[];

    await db.transaction((txn) async {
      final expiredRows = accountId != null
          ? await txn.query(
              'local_drafts',
              columns: const <String>['local_draft_id', 'last_updated_at_utc'],
              where: 'account_id = ? AND last_updated_at_utc < ?',
              whereArgs: <Object?>[accountId, cutoffUtc],
            )
          : await txn.query(
              'local_drafts',
              columns: const <String>['local_draft_id', 'last_updated_at_utc'],
              where: 'last_updated_at_utc < ?',
              whereArgs: <Object?>[cutoffUtc],
            );

      for (final row in expiredRows) {
        final draftId = row['local_draft_id'] as String;

        final unresolvedOps = await txn.rawQuery(
          '''
          SELECT 1
          FROM pending_official_operations
          WHERE local_draft_id = ?
            AND (
              operation_state IN ('Prepared', 'In-Flight', 'Result Unknown')
              OR local_finalization_state = 'Not Finalized'
            )
          LIMIT 1
          ''',
          <Object?>[draftId],
        );

        final protectedSnapshots = await txn.rawQuery(
          '''
          SELECT 1
          FROM pending_snapshots s
          INNER JOIN pending_official_operations o
            ON o.operation_id = s.operation_id
          WHERE o.local_draft_id = ?
            AND s.snapshot_state IN ('Captured', 'RetainedForRecovery')
          LIMIT 1
          ''',
          <Object?>[draftId],
        );

        if (unresolvedOps.isNotEmpty || protectedSnapshots.isNotEmpty) {
          skippedIds.add(draftId);
          continue;
        }

        // Delete local_drafts only (cascades to local_draft_items & local_draft_attachments),
        // leaving pending_official_operations and pending_snapshots intact.
        await txn.delete(
          'local_drafts',
          where: 'local_draft_id = ?',
          whereArgs: <Object?>[draftId],
        );
        deletedIds.add(draftId);
      }
    });

    for (final draftId in deletedIds) {
      final mediaDir = await localDb.draftMediaDirectory(draftId);
      if (mediaDir.existsSync()) {
        mediaDir.deleteSync(recursive: true);
      }
    }

    return DraftRetentionCleanupReport(
      deletedDraftIds: deletedIds,
      skippedProtectedDraftIds: skippedIds,
    );
  }
}
