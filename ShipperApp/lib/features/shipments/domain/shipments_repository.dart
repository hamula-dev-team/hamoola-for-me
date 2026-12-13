import 'package:shipper_app/features/shipments/domain/shipment_models.dart';

/// Repository contract for managing shipments and local/official drafts.
abstract class ShipmentsRepository {
  Future<List<ShipmentSummary>> fetchShipments();

  Future<List<ShipmentDraft>> fetchDrafts();

  Future<ShipmentDraft?> findDraftById(String draftId);

  /// Refreshes the latest official copy for a server-backed draft.
  Future<ShipmentDraft?> fetchLatestOfficialDraft(String draftId);

  Future<ShipmentDraft> saveLocalDraft(ShipmentDraft draft);

  Future<ShipmentDraft> saveOfficialDraft(ShipmentDraft draft);

  /// Replaces pending local changes with the clean official server copy.
  Future<ShipmentDraft?> adoptServerVersion(String draftId);

  /// Clears unsent local edit flags while keeping the official draft.
  Future<ShipmentDraft?> discardLocalEdits(String draftId);

  Future<void> deleteDraft(String draftId);
}
