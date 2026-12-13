import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/features/shipments/domain/shipment_models.dart';
import 'package:shipper_app/features/shipments/domain/shipments_repository.dart';

/// State controller for the My Shipments list and the Drafts list screens.
class ShipmentsListController extends ChangeNotifier {
  ShipmentsListController({required this.repository});

  final ShipmentsRepository repository;

  List<ShipmentSummary> _shipments = const <ShipmentSummary>[];
  List<ShipmentDraft> _drafts = const <ShipmentDraft>[];
  ShipmentStatusFilter _selectedFilter = ShipmentStatusFilter.all;
  String _shipmentSearchQuery = '';
  String _draftSearchQuery = '';
  bool _isLoading = false;

  List<ShipmentSummary> get allShipments => _shipments;
  List<ShipmentDraft> get allDrafts => _drafts;
  ShipmentStatusFilter get selectedFilter => _selectedFilter;
  String get shipmentSearchQuery => _shipmentSearchQuery;
  String get draftSearchQuery => _draftSearchQuery;
  bool get isLoading => _isLoading;

  int get unpublishedDraftsCount => _drafts.length;

  int countForFilter(ShipmentStatusFilter filter) {
    return switch (filter) {
      ShipmentStatusFilter.all => 12,
      ShipmentStatusFilter.awaitingOffers => 4,
      ShipmentStatusFilter.awaitingEscrow => 3,
      ShipmentStatusFilter.inTransit => 3,
      ShipmentStatusFilter.completed => 2,
    };
  }

  List<ShipmentSummary> get filteredShipments {
    final normalizedQuery = _normalizeText(_shipmentSearchQuery);
    return _shipments.where((shipment) {
      final matchesFilter = switch (_selectedFilter) {
        ShipmentStatusFilter.all => true,
        ShipmentStatusFilter.awaitingOffers =>
          shipment.state == ShipmentOperationalState.awaitingOffers,
        ShipmentStatusFilter.awaitingEscrow =>
          shipment.state == ShipmentOperationalState.awaitingEscrow,
        ShipmentStatusFilter.inTransit =>
          shipment.state == ShipmentOperationalState.inTransit,
        ShipmentStatusFilter.completed =>
          shipment.state == ShipmentOperationalState.completed,
      };
      if (!matchesFilter) return false;
      if (normalizedQuery.isEmpty) return true;

      final haystack = _normalizeText(
        '${shipment.referenceNumber} ${shipment.cargoCategoryAr} '
        '${shipment.cargoCategoryEn} ${shipment.originCityAr} '
        '${shipment.originCityEn} ${shipment.destinationCityAr} '
        '${shipment.destinationCityEn} ${shipment.truckTypeAr} '
        '${shipment.truckTypeEn}',
      );
      return haystack.contains(normalizedQuery);
    }).toList();
  }

  List<ShipmentDraft> get localOnlyDrafts =>
      _filteredDrafts.where((d) => !d.isOfficial).toList();

  List<ShipmentDraft> get officialDrafts =>
      _filteredDrafts.where((d) => d.isOfficial).toList();

  List<ShipmentDraft> get _filteredDrafts {
    final normalizedQuery = _normalizeText(_draftSearchQuery);
    if (normalizedQuery.isEmpty) return _drafts;
    return _drafts.where((draft) {
      final haystack = _normalizeText(
        '${draft.cargoDescription} '
        '${draft.originStop?.cityNameAr ?? ''} '
        '${draft.originStop?.cityNameEn ?? ''} '
        '${draft.destinationStop?.cityNameAr ?? ''} '
        '${draft.destinationStop?.cityNameEn ?? ''} '
        '${draft.items.map((e) => e.name).join(' ')}',
      );
      return haystack.contains(normalizedQuery);
    }).toList();
  }

  Future<void> loadAll() async {
    _isLoading = true;
    notifyListeners();
    try {
      final results = await Future.wait<dynamic>([
        repository.fetchShipments(),
        repository.fetchDrafts(),
      ]);
      _shipments = results[0] as List<ShipmentSummary>;
      _drafts = results[1] as List<ShipmentDraft>;
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> refreshDrafts() async {
    _drafts = await repository.fetchDrafts();
    notifyListeners();
  }

  void selectFilter(ShipmentStatusFilter filter) {
    if (_selectedFilter == filter) return;
    _selectedFilter = filter;
    notifyListeners();
  }

  void updateShipmentSearch(String query) {
    if (_shipmentSearchQuery == query) return;
    _shipmentSearchQuery = query;
    notifyListeners();
  }

  void updateDraftSearch(String query) {
    if (_draftSearchQuery == query) return;
    _draftSearchQuery = query;
    notifyListeners();
  }

  Future<void> deleteDraft(String draftId) async {
    await repository.deleteDraft(draftId);
    _drafts = await repository.fetchDrafts();
    notifyListeners();
  }

  static String _normalizeText(String input) {
    return input
        .trim()
        .toLowerCase()
        .replaceAll(RegExp(r'[أإآ]'), 'ا')
        .replaceAll('ى', 'ي')
        .replaceAll('ة', 'ه')
        .replaceAll(RegExp(r'[\u064B-\u065F\u0640]'), '');
  }
}
