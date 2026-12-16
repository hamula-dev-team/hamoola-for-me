import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/features/shipments/domain/shipment_models.dart';
import 'package:shipper_app/features/shipments/domain/shipments_repository.dart';

/// State controller for the My Shipments list and the Drafts list screens.
class ShipmentsListController extends ChangeNotifier {
  ShipmentsListController({
    required this.repository,
    this.officialDraftsPageSize = 5,
  });

  final ShipmentsRepository repository;
  final int officialDraftsPageSize;

  List<ShipmentSummary> _shipments = const <ShipmentSummary>[];
  List<ShipmentDraft> _drafts = const <ShipmentDraft>[];
  ShipmentStatusFilter _selectedFilter = ShipmentStatusFilter.all;
  DraftStatusFilter _selectedDraftFilter = DraftStatusFilter.all;
  String _shipmentSearchQuery = '';
  String _submittedDraftSearchQuery = '';
  bool _isLoading = false;
  bool _hasShipmentsError = false;
  bool _hasOfficialDraftsError = false;
  bool _isOffline = false;
  bool _isDeletingDraft = false;
  int _currentDraftPage = 1;

  List<ShipmentSummary> get allShipments => _shipments;
  List<ShipmentDraft> get allDrafts => _drafts;
  ShipmentStatusFilter get selectedFilter => _selectedFilter;
  DraftStatusFilter get selectedDraftFilter => _selectedDraftFilter;
  String get shipmentSearchQuery => _shipmentSearchQuery;
  String get draftSearchQuery => _submittedDraftSearchQuery;
  bool get isLoading => _isLoading;
  bool get hasShipmentsError => _hasShipmentsError;
  bool get hasOfficialDraftsError => _hasOfficialDraftsError;
  bool get isOffline => _isOffline;
  bool get isDeletingDraft => _isDeletingDraft;
  int get currentDraftPage => _currentDraftPage;

  int get unpublishedDraftsCount => _drafts.length;

  int countForFilter(ShipmentStatusFilter filter) {
    return switch (filter) {
      ShipmentStatusFilter.all => _shipments.length,
      ShipmentStatusFilter.inMarket => _shipments
          .where((s) => s.state == ShipmentOperationalState.inMarket)
          .length,
      ShipmentStatusFilter.awaitingEscrow => _shipments
          .where((s) => s.state == ShipmentOperationalState.awaitingEscrow)
          .length,
      ShipmentStatusFilter.preparing => _shipments
          .where((s) => s.state == ShipmentOperationalState.preparing)
          .length,
      ShipmentStatusFilter.inTransit => _shipments
          .where((s) => s.state == ShipmentOperationalState.inTransit)
          .length,
      ShipmentStatusFilter.completed => _shipments
          .where((s) => s.state == ShipmentOperationalState.completed)
          .length,
    };
  }

  List<ShipmentSummary> get filteredShipments {
    final normalizedQuery = _normalizeText(_shipmentSearchQuery);
    return _shipments.where((shipment) {
      final matchesFilter = switch (_selectedFilter) {
        ShipmentStatusFilter.all => true,
        ShipmentStatusFilter.inMarket =>
          shipment.state == ShipmentOperationalState.inMarket,
        ShipmentStatusFilter.awaitingEscrow =>
          shipment.state == ShipmentOperationalState.awaitingEscrow,
        ShipmentStatusFilter.preparing =>
          shipment.state == ShipmentOperationalState.preparing,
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

  bool get hasActiveShipmentFilters =>
      _selectedFilter != ShipmentStatusFilter.all ||
      _shipmentSearchQuery.trim().isNotEmpty;

  bool get hasActiveDraftFilters =>
      _selectedDraftFilter != DraftStatusFilter.all ||
      _submittedDraftSearchQuery.trim().isNotEmpty;

  List<ShipmentDraft> get localOnlyDrafts {
    if (_selectedDraftFilter == DraftStatusFilter.officialDrafts ||
        _selectedDraftFilter == DraftStatusFilter.pendingEdits) {
      return const <ShipmentDraft>[];
    }
    return _filteredDrafts.where((d) => !d.isOfficial).toList();
  }

  List<ShipmentDraft> get officialDrafts {
    if (_selectedDraftFilter == DraftStatusFilter.savedLocally) {
      return const <ShipmentDraft>[];
    }
    final list = _filteredDrafts.where((d) => d.isOfficial);
    if (_selectedDraftFilter == DraftStatusFilter.pendingEdits) {
      return list.where((d) => d.hasUnsentLocalChanges).toList();
    }
    return list.toList();
  }

  int get totalDraftPages {
    final total = officialDrafts.length;
    if (total == 0) return 1;
    return ((total - 1) ~/ officialDraftsPageSize) + 1;
  }

  List<ShipmentDraft> get paginatedOfficialDrafts {
    final all = officialDrafts;
    if (all.isEmpty) return const <ShipmentDraft>[];
    final safePage = _currentDraftPage.clamp(1, totalDraftPages);
    final start = (safePage - 1) * officialDraftsPageSize;
    final end = (start + officialDraftsPageSize).clamp(0, all.length);
    return all.sublist(start, end);
  }

  List<ShipmentDraft> get _filteredDrafts {
    final normalizedQuery = _normalizeText(_submittedDraftSearchQuery);
    if (normalizedQuery.isEmpty) return _drafts;
    return _drafts.where((draft) {
      final haystack = _normalizeText(
        '${draft.referenceNumber ?? ''} '
        '${draft.id} '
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

  Future<void> loadAll({bool isOffline = false}) async {
    _isLoading = true;
    _hasShipmentsError = false;
    _hasOfficialDraftsError = false;
    _isOffline = isOffline;
    notifyListeners();

    try {
      await _loadDraftsInternal(forceOffline: isOffline);

      if (_isOffline) {
        _hasShipmentsError = false;
      } else {
        try {
          _shipments = await repository.fetchShipments();
          _hasShipmentsError = false;
        } catch (_) {
          _hasShipmentsError = true;
        }
      }
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> retryLoad() => loadAll(isOffline: false);

  void setOfflineMode(bool offline) {
    if (_isOffline == offline) return;
    _isOffline = offline;
    notifyListeners();
  }

  Future<void> refreshDrafts() async {
    await _loadDraftsInternal(forceOffline: false);
    notifyListeners();
  }

  Future<void> _loadDraftsInternal({required bool forceOffline}) async {
    final local = await repository.fetchLocalDrafts();
    if (forceOffline) {
      _isOffline = true;
      _hasOfficialDraftsError = true;
      _drafts = local;
      _clampDraftPage();
      return;
    }
    try {
      final official = await repository.fetchOfficialDrafts();
      _isOffline = false;
      _hasOfficialDraftsError = false;
      _drafts = <ShipmentDraft>[...local, ...official]
        ..sort((a, b) => b.updatedAtEpochMs.compareTo(a.updatedAtEpochMs));
    } on DraftsOfflineException {
      _isOffline = true;
      _hasOfficialDraftsError = true;
      _drafts = local;
    } catch (_) {
      _hasOfficialDraftsError = true;
      _drafts = local;
    }
    _clampDraftPage();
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

  void resetShipmentFilters() {
    _selectedFilter = ShipmentStatusFilter.all;
    _shipmentSearchQuery = '';
    notifyListeners();
  }

  void selectDraftFilter(DraftStatusFilter filter) {
    if (_selectedDraftFilter == filter) return;
    _selectedDraftFilter = filter;
    _currentDraftPage = 1;
    notifyListeners();
  }

  void submitDraftSearch(String query) {
    final trimmed = query.trim();
    if (_submittedDraftSearchQuery == trimmed) return;
    _submittedDraftSearchQuery = trimmed;
    _currentDraftPage = 1;
    notifyListeners();
  }

  void resetDraftFilters() {
    _selectedDraftFilter = DraftStatusFilter.all;
    _submittedDraftSearchQuery = '';
    _currentDraftPage = 1;
    notifyListeners();
  }

  void goToPreviousDraftPage() {
    if (_currentDraftPage <= 1) return;
    _currentDraftPage -= 1;
    notifyListeners();
  }

  void goToNextDraftPage() {
    if (_currentDraftPage >= totalDraftPages) return;
    _currentDraftPage += 1;
    notifyListeners();
  }

  Future<ShipmentDraft?> fetchLatestOfficialDraft(String draftId) async {
    try {
      final latest = await repository.fetchLatestOfficialDraft(draftId);
      await refreshDrafts();
      return latest;
    } catch (_) {
      return repository.findDraftById(draftId);
    }
  }

  Future<ShipmentDraft?> adoptServerVersion(String draftId) async {
    final clean = await repository.adoptServerVersion(draftId);
    await refreshDrafts();
    return clean;
  }

  Future<void> discardLocalEdits(String draftId) async {
    await repository.discardLocalEdits(draftId);
    await refreshDrafts();
  }

  Future<bool> deleteDraft(String draftId) async {
    _isDeletingDraft = true;
    notifyListeners();
    try {
      await repository.deleteDraft(draftId);
      _drafts = await repository.fetchDrafts();
      _clampDraftPage();
      return true;
    } catch (_) {
      return false;
    } finally {
      _isDeletingDraft = false;
      notifyListeners();
    }
  }

  void _clampDraftPage() {
    final maxPage = totalDraftPages;
    if (_currentDraftPage > maxPage) {
      _currentDraftPage = maxPage;
    } else if (_currentDraftPage < 1) {
      _currentDraftPage = 1;
    }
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
