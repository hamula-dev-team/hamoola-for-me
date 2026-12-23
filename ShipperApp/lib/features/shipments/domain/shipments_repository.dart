import 'package:shipper_app/features/shipments/domain/shipment_models.dart';

/// Thrown when saving an official draft hits a revision conflict (409).
class DraftVersionConflictException implements Exception {
  const DraftVersionConflictException({this.latestServerDraft});

  final ShipmentDraft? latestServerDraft;
}

/// Thrown when an official save is attempted while another official op is in flight.
class OfficialOperationInFlightException implements Exception {
  const OfficialOperationInFlightException();
}

/// Thrown when network connectivity is unavailable while loading official drafts.
class DraftsOfflineException implements Exception {
  const DraftsOfflineException();
}

/// Repository contract for managing shipments and local/official drafts.
abstract class ShipmentsRepository {
  Future<List<ShipmentSummary>> fetchShipments();

  Future<List<ShipmentDraft>> fetchDrafts();

  Future<List<ShipmentDraft>> fetchLocalDrafts();

  Future<List<ShipmentDraft>> fetchOfficialDrafts();

  Future<ShipmentDraft?> findDraftById(String draftId);

  /// Refreshes the latest official copy for a server-backed draft.
  Future<ShipmentDraft?> fetchLatestOfficialDraft(String draftId);

  Future<ShipmentDraft> saveLocalDraft(ShipmentDraft draft);

  Future<ShipmentDraft> saveOfficialDraft(
    ShipmentDraft draft, {
    bool forceSave = false,
  });

  /// Replaces pending local changes with the clean official server copy.
  Future<ShipmentDraft?> adoptServerVersion(String draftId);

  /// Clears unsent local edit flags while keeping the official draft.
  Future<ShipmentDraft?> discardLocalEdits(String draftId);

  Future<void> deleteDraft(String draftId);
}
