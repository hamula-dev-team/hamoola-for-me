import 'package:shipper_app/features/shipments/domain/shipment_models.dart';

/// Repository contract for managing shipments and local/official drafts.
abstract class ShipmentsRepository {
  Future<List<ShipmentSummary>> fetchShipments();

  Future<List<ShipmentDraft>> fetchDrafts();

  Future<ShipmentDraft?> findDraftById(String draftId);

  Future<ShipmentDraft> saveLocalDraft(ShipmentDraft draft);

  Future<ShipmentDraft> saveOfficialDraft(ShipmentDraft draft);

  Future<void> deleteDraft(String draftId);
}
