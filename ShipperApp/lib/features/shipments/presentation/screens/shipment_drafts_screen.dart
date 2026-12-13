import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/shipments/data/local_shipments_repository.dart';
import 'package:shipper_app/features/shipments/domain/shipment_models.dart';
import 'package:shipper_app/features/shipments/domain/shipments_repository.dart';
import 'package:shipper_app/features/shipments/presentation/controllers/shipments_list_controller.dart';
import 'package:shipper_app/features/shipments/presentation/widgets/shipment_l10n_mapper.dart';
import 'package:shipper_app/l10n/generated/app_localizations.dart';

/// Standalone Shipment Drafts screen accessed from the Drafts Portal card.
class ShipmentDraftsScreen extends StatefulWidget {
  const ShipmentDraftsScreen({
    super.key,
    this.repository,
    this.officialDraftsPageSize = 5,
  });

  final ShipmentsRepository? repository;
  final int officialDraftsPageSize;

  @override
  State<ShipmentDraftsScreen> createState() => _ShipmentDraftsScreenState();
}

class _ShipmentDraftsScreenState extends State<ShipmentDraftsScreen> {
  late final ShipmentsListController _controller;
  final TextEditingController _searchController = TextEditingController();
  final FocusNode _searchFocusNode = FocusNode();
  bool _isOpeningOfficial = false;

  @override
  void initState() {
    super.initState();
    _controller = ShipmentsListController(
      repository: widget.repository ?? LocalShipmentsRepository(),
      officialDraftsPageSize: widget.officialDraftsPageSize,
    );
    _controller.loadAll();
  }

  @override
  void dispose() {
    _searchFocusNode.dispose();
    _searchController.dispose();
    _controller.dispose();
    super.dispose();
  }

  void _submitSearch() {
    FocusManager.instance.primaryFocus?.unfocus();
    _controller.submitDraftSearch(_searchController.text);
  }

  void _resetFilters() {
    _searchController.clear();
    _controller.resetDraftFilters();
  }

  Future<void> _openCreateShipment({
    String? draftId,
    bool readOnly = false,
  }) async {
    final query = <String>[
      if (draftId != null) 'draftId=$draftId',
      if (readOnly) 'readOnly=true',
    ].join('&');
    final location =
        query.isEmpty ? '/shipments/create' : '/shipments/create?$query';
    await context.push(location);
    if (mounted) {
      await _controller.refreshDrafts();
    }
  }

  Future<void> _openFilterQuickSheet() async {
    final l10n = context.l10n;
    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: ShipperColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(18)),
      ),
      builder: (sheetContext) {
        return SafeArea(
          child: Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(16, 16, 16, 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  l10n.screenDraftsFilterSemantics,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 16,
                    fontWeight: FontWeight.w700,
                    color: ShipperColors.textPrimary,
                  ),
                ),
                const SizedBox(height: 12),
                for (final filter in DraftStatusFilter.values)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(
                      _draftFilterLabel(l10n, filter),
                      style: TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 14,
                        fontWeight: _controller.selectedDraftFilter == filter
                            ? FontWeight.w700
                            : FontWeight.w500,
                        color: _controller.selectedDraftFilter == filter
                            ? ShipperColors.primary
                            : ShipperColors.textPrimary,
                      ),
                    ),
                    trailing: _controller.selectedDraftFilter == filter
                        ? const AppIcon(
                            AppIconName.check,
                            size: AppIconSize.sm,
                            color: ShipperColors.primary,
                          )
                        : null,
                    onTap: () {
                      _controller.selectDraftFilter(filter);
                      Navigator.of(sheetContext).pop();
                    },
                  ),
              ],
            ),
          ),
        );
      },
    );
  }

  Future<void> _handleLocalDraftTap(ShipmentDraft draft) async {
    final l10n = context.l10n;
    final choice = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: ShipperColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(18)),
      ),
      builder: (sheetContext) {
        return SafeArea(
          child: Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(20, 20, 20, 24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  l10n.screenDraftsLocalActionTitle,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 16.5,
                    fontWeight: FontWeight.w700,
                    color: ShipperColors.textPrimary,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  l10n.screenDraftsLocalActionBody,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 13.5,
                    color: ShipperColors.textSecondary,
                    height: 1.45,
                  ),
                ),
                const SizedBox(height: 18),
                ElevatedButton(
                  onPressed: () => Navigator.of(sheetContext).pop('restore'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: ShipperColors.primary,
                    foregroundColor: Colors.white,
                    minimumSize: const Size(double.infinity, 46),
                    elevation: 0,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  child: Text(
                    l10n.screenDraftsRestoreBtn,
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                OutlinedButton(
                  onPressed: () => Navigator.of(sheetContext).pop('discard'),
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(double.infinity, 46),
                    side: const BorderSide(
                      color: ShipperColors.error,
                      width: 1.2,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  child: Text(
                    l10n.screenDraftsDiscardDeleteBtn,
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      color: ShipperColors.error,
                    ),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );

    if (!mounted) return;
    if (choice == 'restore') {
      await _openCreateShipment(draftId: draft.id);
    } else if (choice == 'discard') {
      final deleted = await _controller.deleteDraft(draft.id);
      if (deleted && mounted) {
        ScaffoldMessenger.of(context)
          ..hideCurrentSnackBar()
          ..showSnackBar(
            SnackBar(
              backgroundColor: ShipperColors.textPrimary,
              content: Text(l10n.screenDraftsDeleteSuccessToast),
            ),
          );
      }
    }
  }

  Future<void> _handleOfficialDraftTap(ShipmentDraft draft) async {
    if (_isOpeningOfficial) return;
    setState(() => _isOpeningOfficial = true);
    ShipmentDraft? latest;
    try {
      latest = await _controller.fetchLatestOfficialDraft(draft.id);
    } finally {
      if (mounted) {
        setState(() => _isOpeningOfficial = false);
      }
    }
    if (!mounted) return;
    final target = latest ?? draft;

    if (!target.hasUnsentLocalChanges) {
      await _openCreateShipment(draftId: target.id, readOnly: true);
      return;
    }

    final l10n = context.l10n;
    final choice = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: ShipperColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(18)),
      ),
      builder: (sheetContext) {
        return SafeArea(
          child: Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(20, 20, 20, 24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  l10n.screenDraftsConflictTitle,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 16.5,
                    fontWeight: FontWeight.w700,
                    color: ShipperColors.textPrimary,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  l10n.screenDraftsConflictBody,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 13.5,
                    color: ShipperColors.textSecondary,
                    height: 1.45,
                  ),
                ),
                const SizedBox(height: 18),
                ElevatedButton(
                  onPressed: () => Navigator.of(sheetContext).pop('local'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: ShipperColors.primary,
                    foregroundColor: Colors.white,
                    minimumSize: const Size(double.infinity, 46),
                    elevation: 0,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  child: Text(
                    l10n.screenDraftsRestoreLocalEditsBtn,
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                OutlinedButton(
                  onPressed: () => Navigator.of(sheetContext).pop('server'),
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(double.infinity, 46),
                    side: const BorderSide(
                      color: ShipperColors.primary,
                      width: 1.2,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  child: Text(
                    l10n.screenDraftsAdoptServerBtn,
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      color: ShipperColors.primary,
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                OutlinedButton(
                  onPressed: () => Navigator.of(sheetContext).pop('discard'),
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(double.infinity, 46),
                    side: const BorderSide(
                      color: ShipperColors.error,
                      width: 1.2,
                    ),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  child: Text(
                    l10n.screenDraftsDiscardLocalBtn,
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      color: ShipperColors.error,
                    ),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );

    if (!mounted || choice == null) return;
    if (choice == 'local') {
      await _openCreateShipment(draftId: target.id);
    } else if (choice == 'server') {
      await _controller.adoptServerVersion(target.id);
      if (mounted) {
        await _openCreateShipment(draftId: target.id, readOnly: true);
      }
    } else if (choice == 'discard') {
      await _controller.discardLocalEdits(target.id);
      if (mounted) {
        ScaffoldMessenger.of(context)
          ..hideCurrentSnackBar()
          ..showSnackBar(
            SnackBar(
              backgroundColor: ShipperColors.textPrimary,
              content: Text(l10n.screenDraftsDiscardLocalToast),
            ),
          );
      }
    }
  }

  Future<void> _confirmDelete(ShipmentDraft draft) async {
    final l10n = context.l10n;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) {
        return AlertDialog(
          backgroundColor: ShipperColors.surface,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
          ),
          title: Text(l10n.screenDraftsDeleteConfirmTitle),
          content: Text(
            draft.isOfficial
                ? l10n.screenDraftsDeleteOfficialConfirmBody
                : l10n.screenDraftsDeleteConfirmBody,
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(false),
              child: Text(l10n.screenDraftsCancelBtn),
            ),
            ElevatedButton(
              onPressed: () => Navigator.of(dialogContext).pop(true),
              style: ElevatedButton.styleFrom(
                backgroundColor: ShipperColors.error,
                foregroundColor: Colors.white,
                minimumSize: const Size(0, 42),
              ),
              child: Text(l10n.screenDraftsDeleteConfirmBtn),
            ),
          ],
        );
      },
    );

    if (confirmed == true) {
      final deleted = await _controller.deleteDraft(draft.id);
      if (deleted && mounted) {
        ScaffoldMessenger.of(context)
          ..hideCurrentSnackBar()
          ..showSnackBar(
            SnackBar(
              backgroundColor: ShipperColors.textPrimary,
              content: Text(l10n.screenDraftsDeleteSuccessToast),
            ),
          );
      }
    }
  }

  static String _draftFilterLabel(
    AppLocalizations l10n,
    DraftStatusFilter filter,
  ) {
    return switch (filter) {
      DraftStatusFilter.all => l10n.screenDraftsFilterAll,
      DraftStatusFilter.savedLocally => l10n.screenDraftsFilterSavedLocally,
      DraftStatusFilter.officialDrafts => l10n.screenDraftsFilterOfficialDrafts,
      DraftStatusFilter.pendingEdits => l10n.screenDraftsFilterPendingEdits,
    };
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final isArabic = Localizations.localeOf(context).languageCode == 'ar';

    return Scaffold(
      backgroundColor: ShipperColors.background,
      appBar: AppBar(
        backgroundColor: ShipperColors.surface,
        elevation: 0,
        toolbarHeight: 68,
        titleSpacing: 0,
        leading: IconButton(
          onPressed: () => context.pop(),
          icon: const AppIcon(
            AppIconName.arrowBack,
            size: AppIconSize.lg,
            color: ShipperColors.textPrimary,
            matchTextDirection: true,
          ),
        ),
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              l10n.screenDraftsTitle,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 16.5,
                fontWeight: FontWeight.w700,
                color: ShipperColors.textPrimary,
              ),
            ),
            Text(
              l10n.screenDraftsSubtitle,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 11.5,
                fontWeight: FontWeight.w500,
                color: ShipperColors.textSecondary,
              ),
            ),
          ],
        ),
        actions: [
          _HeaderIconAction(
            semanticsLabel: l10n.screenShipmentsSearchSemantics,
            icon: AppIconName.search,
            onTap: () => _searchFocusNode.requestFocus(),
          ),
          const SizedBox(width: 6),
          _HeaderIconAction(
            semanticsLabel: l10n.screenDraftsFilterSemantics,
            icon: AppIconName.sliders,
            onTap: _openFilterQuickSheet,
          ),
          const SizedBox(width: 6),
          Padding(
            padding: const EdgeInsetsDirectional.only(end: 10),
            child: ElevatedButton(
              onPressed: () => _openCreateShipment(),
              style: ElevatedButton.styleFrom(
                backgroundColor: ShipperColors.primary,
                foregroundColor: Colors.white,
                minimumSize: const Size(0, 36),
                padding: const EdgeInsetsDirectional.symmetric(
                  horizontal: 10,
                  vertical: 6,
                ),
                elevation: 0,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
              child: Text(
                l10n.screenShipmentsRequestBtn,
                style: const TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ),
        ],
      ),
      body: SafeArea(
        child: ListenableBuilder(
          listenable: _controller,
          builder: (context, _) {
            final localDrafts = _controller.localOnlyDrafts;
            final officialDrafts = _controller.officialDrafts;
            final pageOfficialDrafts = _controller.paginatedOfficialDrafts;
            final hasAnyResults =
                localDrafts.isNotEmpty || officialDrafts.isNotEmpty;

            return LayoutBuilder(
              builder: (context, constraints) {
                final horizontalPadding =
                    constraints.maxWidth < 360 ? 14.0 : 20.0;

                return SingleChildScrollView(
                  padding: EdgeInsetsDirectional.fromSTEB(
                    horizontalPadding,
                    16,
                    horizontalPadding,
                    24,
                  ),
                  child: Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(
                        maxWidth: ShipperSizes.maxContentWidth,
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          if (_isOpeningOfficial || _controller.isDeletingDraft)
                            const Padding(
                              padding: EdgeInsetsDirectional.only(bottom: 10),
                              child: LinearProgressIndicator(
                                color: ShipperColors.primary,
                                backgroundColor: ShipperColors.softBlueBadgeBg,
                              ),
                            ),

                          // 1. Concise 4-Chip Draft Status Filter Bar
                          SingleChildScrollView(
                            scrollDirection: Axis.horizontal,
                            child: Row(
                              children: [
                                for (int i = 0;
                                    i < DraftStatusFilter.values.length;
                                    i++) ...[
                                  _DraftFilterChip(
                                    label: _draftFilterLabel(
                                      l10n,
                                      DraftStatusFilter.values[i],
                                    ),
                                    selected: _controller.selectedDraftFilter ==
                                        DraftStatusFilter.values[i],
                                    onTap: () => _controller.selectDraftFilter(
                                      DraftStatusFilter.values[i],
                                    ),
                                  ),
                                  if (i < DraftStatusFilter.values.length - 1)
                                    const SizedBox(width: 8),
                                ],
                              ],
                            ),
                          ),
                          const SizedBox(height: 12),

                          // 2. Explicit Search & Filter Bar
                          TextField(
                            controller: _searchController,
                            focusNode: _searchFocusNode,
                            textInputAction: TextInputAction.search,
                            onSubmitted: (_) => _submitSearch(),
                            style: const TextStyle(
                              fontFamily: ShipperTheme.fontFamily,
                              fontSize: 14,
                              color: ShipperColors.textPrimary,
                            ),
                            decoration: InputDecoration(
                              hintText: l10n.screenDraftsSearchHint,
                              prefixIcon: IconButton(
                                onPressed: _submitSearch,
                                icon: const AppIcon(
                                  AppIconName.search,
                                  size: AppIconSize.md,
                                  color: ShipperColors.textSecondary,
                                ),
                              ),
                              suffixIcon: IconButton(
                                onPressed: _openFilterQuickSheet,
                                icon: const AppIcon(
                                  AppIconName.sliders,
                                  size: AppIconSize.md,
                                  color: ShipperColors.primary,
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(height: 18),

                          if (_controller.isLoading)
                            const Padding(
                              padding:
                                  EdgeInsetsDirectional.symmetric(vertical: 32),
                              child: Center(child: CircularProgressIndicator()),
                            )
                          else if (!hasAnyResults)
                            _EmptyDraftsCard(
                              title: _controller.allDrafts.isEmpty
                                  ? l10n.screenDraftsEmptyTitle
                                  : l10n.screenDraftsNoMatchTitle,
                              subtitle: _controller.allDrafts.isEmpty
                                  ? l10n.screenDraftsEmptySubtitle
                                  : l10n.screenDraftsNoMatchSubtitle,
                              actionLabel: _controller.hasActiveDraftFilters
                                  ? l10n.screenDraftsResetFilterBtn
                                  : null,
                              onAction: _controller.hasActiveDraftFilters
                                  ? _resetFilters
                                  : null,
                            )
                          else ...[
                            // Section 1: Saved on Device (Unsent)
                            if (localDrafts.isNotEmpty) ...[
                              _DraftSectionHeader(
                                title: l10n.screenDraftsLocalSectionTitle,
                                count: localDrafts.length,
                                color: ShipperColors.amberDark,
                                badgeBg: ShipperColors.amberBadgeBg,
                              ),
                              const SizedBox(height: 10),
                              for (int i = 0; i < localDrafts.length; i++) ...[
                                _LocalDraftCard(
                                  draft: localDrafts[i],
                                  isArabic: isArabic,
                                  onOpen: () =>
                                      _handleLocalDraftTap(localDrafts[i]),
                                  onDelete: () =>
                                      _confirmDelete(localDrafts[i]),
                                ),
                                const SizedBox(height: 10),
                              ],
                              const SizedBox(height: 12),
                            ],

                            // Section 2: Official System Drafts
                            if (pageOfficialDrafts.isNotEmpty) ...[
                              _DraftSectionHeader(
                                title: l10n.screenDraftsOfficialSectionTitle,
                                count: officialDrafts.length,
                                color: ShipperColors.primary,
                                badgeBg: ShipperColors.softBlueBadgeBg,
                              ),
                              const SizedBox(height: 10),
                              for (int i = 0;
                                  i < pageOfficialDrafts.length;
                                  i++) ...[
                                _OfficialDraftCard(
                                  draft: pageOfficialDrafts[i],
                                  isArabic: isArabic,
                                  onOpen: () => _handleOfficialDraftTap(
                                    pageOfficialDrafts[i],
                                  ),
                                  onDelete: () =>
                                      _confirmDelete(pageOfficialDrafts[i]),
                                ),
                                if (i < pageOfficialDrafts.length - 1)
                                  const SizedBox(height: 10),
                              ],
                              const SizedBox(height: 14),
                              _PaginationBar(
                                currentPage: _controller.currentDraftPage,
                                totalPages: _controller.totalDraftPages,
                                onPrevious: _controller.currentDraftPage > 1
                                    ? _controller.goToPreviousDraftPage
                                    : null,
                                onNext: _controller.currentDraftPage <
                                        _controller.totalDraftPages
                                    ? _controller.goToNextDraftPage
                                    : null,
                              ),
                            ],
                          ],
                        ],
                      ),
                    ),
                  ),
                );
              },
            );
          },
        ),
      ),
    );
  }
}

class _HeaderIconAction extends StatelessWidget {
  const _HeaderIconAction({
    required this.semanticsLabel,
    required this.icon,
    required this.onTap,
  });

  final String semanticsLabel;
  final AppIconName icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: semanticsLabel,
      child: Material(
        color: ShipperColors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(10),
          side: const BorderSide(
            color: ShipperColors.borderSubtle,
            width: 1.2,
          ),
        ),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(10),
          child: SizedBox(
            width: 34,
            height: 34,
            child: Center(
              child: AppIcon(
                icon,
                size: AppIconSize.sm,
                color: ShipperColors.textPrimary,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _DraftFilterChip extends StatelessWidget {
  const _DraftFilterChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final borderRadius = BorderRadius.circular(ShipperRadii.pill);
    return Material(
      color: selected ? ShipperColors.primary : ShipperColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: borderRadius,
        side: BorderSide(
          color: selected ? ShipperColors.primary : ShipperColors.borderSubtle,
          width: 1.2,
        ),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: borderRadius,
        child: Padding(
          padding: const EdgeInsetsDirectional.symmetric(
            horizontal: 14,
            vertical: 8,
          ),
          child: Text(
            label,
            style: TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 13,
              fontWeight: FontWeight.w700,
              color: selected ? Colors.white : ShipperColors.textPrimary,
            ),
          ),
        ),
      ),
    );
  }
}

class _DraftSectionHeader extends StatelessWidget {
  const _DraftSectionHeader({
    required this.title,
    required this.count,
    required this.color,
    required this.badgeBg,
  });

  final String title;
  final int count;
  final Color color;
  final Color badgeBg;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Flexible(
          child: Text(
            title,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 15,
              fontWeight: FontWeight.w700,
              color: color,
            ),
          ),
        ),
        const SizedBox(width: 8),
        Container(
          padding: const EdgeInsetsDirectional.symmetric(
            horizontal: 8,
            vertical: 2,
          ),
          decoration: BoxDecoration(
            color: badgeBg,
            borderRadius: BorderRadius.circular(ShipperRadii.pill),
          ),
          child: Text(
            '$count',
            style: TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: color,
            ),
          ),
        ),
      ],
    );
  }
}

class _LocalDraftCard extends StatelessWidget {
  const _LocalDraftCard({
    required this.draft,
    required this.isArabic,
    required this.onOpen,
    required this.onDelete,
  });

  final ShipmentDraft draft;
  final bool isArabic;
  final VoidCallback onOpen;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final cargoTitle = _buildCargoTitle(l10n, draft);
    final routeText = _buildRouteText(l10n, draft, isArabic);
    final distanceKm = draft.approximateDistanceKm();
    final timeLabel = _formatRelativeTime(l10n, draft.updatedAtEpochMs);

    return Material(
      color: ShipperColors.amberCardBg,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
        side: BorderSide(
          color: ShipperColors.secondary.withValues(alpha: 0.6),
          width: 1.2,
        ),
      ),
      child: InkWell(
        onTap: onOpen,
        borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
        child: Padding(
          padding: const EdgeInsetsDirectional.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsetsDirectional.symmetric(
                      horizontal: 10,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: ShipperColors.amberBadgeBg,
                      borderRadius: BorderRadius.circular(ShipperRadii.pill),
                    ),
                    child: Text(
                      l10n.screenDraftsLocalBadge,
                      style: const TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 11.5,
                        fontWeight: FontWeight.w700,
                        color: ShipperColors.amberDark,
                      ),
                    ),
                  ),
                  const Spacer(),
                  IconButton(
                    onPressed: onDelete,
                    tooltip: l10n.screenDraftsDeleteBtn,
                    constraints: const BoxConstraints.tightFor(
                      width: 34,
                      height: 34,
                    ),
                    padding: EdgeInsets.zero,
                    icon: const AppIcon(
                      AppIconName.trash,
                      size: AppIconSize.sm,
                      color: ShipperColors.error,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                cargoTitle,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 15,
                  fontWeight: FontWeight.w700,
                  color: ShipperColors.textPrimary,
                ),
              ),
              if (routeText != null) ...[
                const SizedBox(height: 6),
                Wrap(
                  spacing: 8,
                  runSpacing: 4,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Text(
                      routeText,
                      style: const TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 13,
                        fontWeight: FontWeight.w600,
                        color: ShipperColors.textSecondary,
                      ),
                    ),
                    if (distanceKm > 0)
                      Container(
                        padding: const EdgeInsetsDirectional.symmetric(
                          horizontal: 8,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: ShipperColors.amberBadgeBg,
                          borderRadius: BorderRadius.circular(ShipperRadii.pill),
                        ),
                        child: Text(
                          l10n.screenShipmentsDistanceLabel(distanceKm),
                          style: const TextStyle(
                            fontFamily: ShipperTheme.fontFamily,
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: ShipperColors.amberDark,
                          ),
                        ),
                      ),
                  ],
                ),
              ],
              const SizedBox(height: 12),
              const Divider(height: 1, color: ShipperColors.borderSubtle),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: Text(
                      l10n.screenDraftsLastLocalEdit(timeLabel),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 12,
                        color: ShipperColors.textSecondary,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  ElevatedButton(
                    onPressed: onOpen,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: ShipperColors.primary,
                      foregroundColor: Colors.white,
                      minimumSize: const Size(0, 38),
                      padding: const EdgeInsetsDirectional.symmetric(
                        horizontal: 14,
                        vertical: 8,
                      ),
                      elevation: 0,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                    ),
                    child: Text(
                      l10n.screenDraftsResumeBtn,
                      style: const TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _OfficialDraftCard extends StatelessWidget {
  const _OfficialDraftCard({
    required this.draft,
    required this.isArabic,
    required this.onOpen,
    required this.onDelete,
  });

  final ShipmentDraft draft;
  final bool isArabic;
  final VoidCallback onOpen;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final refNumber = draft.referenceNumber ?? '${draft.revisionNumber}';
    final cargoTitle = _buildCargoTitle(l10n, draft);
    final routeText = _buildRouteText(l10n, draft, isArabic);
    final distanceKm = draft.approximateDistanceKm();
    final timeLabel = _formatRelativeTime(l10n, draft.updatedAtEpochMs);

    return Material(
      color: ShipperColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
        side: const BorderSide(
          color: ShipperColors.borderSubtle,
          width: 1.2,
        ),
      ),
      child: InkWell(
        onTap: onOpen,
        borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
        child: Padding(
          padding: const EdgeInsetsDirectional.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        Text(
                          l10n.screenShipmentsCardTitle(refNumber),
                          style: const TextStyle(
                            fontFamily: ShipperTheme.fontFamily,
                            fontSize: 15,
                            fontWeight: FontWeight.w700,
                            color: ShipperColors.textPrimary,
                          ),
                        ),
                        Container(
                          padding: const EdgeInsetsDirectional.symmetric(
                            horizontal: 9,
                            vertical: 3,
                          ),
                          decoration: BoxDecoration(
                            color: ShipperColors.softBlueBadgeBg,
                            borderRadius:
                                BorderRadius.circular(ShipperRadii.pill),
                          ),
                          child: Text(
                            l10n.screenDraftsOfficialBadge,
                            style: const TextStyle(
                              fontFamily: ShipperTheme.fontFamily,
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              color: ShipperColors.primary,
                            ),
                          ),
                        ),
                        if (draft.hasUnsentLocalChanges)
                          Container(
                            padding: const EdgeInsetsDirectional.symmetric(
                              horizontal: 9,
                              vertical: 3,
                            ),
                            decoration: BoxDecoration(
                              color: ShipperColors.amberBadgeBg,
                              borderRadius:
                                  BorderRadius.circular(ShipperRadii.pill),
                            ),
                            child: Text(
                              l10n.screenDraftsUnsentEditsBadge,
                              style: const TextStyle(
                                fontFamily: ShipperTheme.fontFamily,
                                fontSize: 11.5,
                                fontWeight: FontWeight.w700,
                                color: ShipperColors.amberDark,
                              ),
                            ),
                          ),
                        if (draft.isCategoryDisabled)
                          Container(
                            padding: const EdgeInsetsDirectional.symmetric(
                              horizontal: 9,
                              vertical: 3,
                            ),
                            decoration: BoxDecoration(
                              color: const Color(0xFFFEE2E2),
                              borderRadius:
                                  BorderRadius.circular(ShipperRadii.pill),
                            ),
                            child: Text(
                              l10n.screenDraftsCategoryDisabledBadge,
                              style: const TextStyle(
                                fontFamily: ShipperTheme.fontFamily,
                                fontSize: 11.5,
                                fontWeight: FontWeight.w700,
                                color: ShipperColors.error,
                              ),
                            ),
                          ),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: onDelete,
                    tooltip: l10n.screenDraftsDeleteBtn,
                    constraints: const BoxConstraints.tightFor(
                      width: 34,
                      height: 34,
                    ),
                    padding: EdgeInsets.zero,
                    icon: const AppIcon(
                      AppIconName.trash,
                      size: AppIconSize.sm,
                      color: ShipperColors.error,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                cargoTitle,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: ShipperColors.textPrimary,
                ),
              ),
              if (routeText != null) ...[
                const SizedBox(height: 6),
                Wrap(
                  spacing: 8,
                  runSpacing: 4,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Text(
                      routeText,
                      style: const TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 12.5,
                        color: ShipperColors.textSecondary,
                      ),
                    ),
                    if (distanceKm > 0)
                      Container(
                        padding: const EdgeInsetsDirectional.symmetric(
                          horizontal: 8,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: ShipperColors.tollFreeBadgeBg,
                          borderRadius: BorderRadius.circular(ShipperRadii.pill),
                        ),
                        child: Text(
                          l10n.screenShipmentsDistanceLabel(distanceKm),
                          style: const TextStyle(
                            fontFamily: ShipperTheme.fontFamily,
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: ShipperColors.textSecondary,
                          ),
                        ),
                      ),
                  ],
                ),
              ],
              const SizedBox(height: 12),
              const Divider(height: 1, color: ShipperColors.borderSubtle),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: Text(
                      l10n.screenDraftsLastOfficialSave(
                        timeLabel,
                        draft.revisionNumber,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 12,
                        color: ShipperColors.textSecondary,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  OutlinedButton(
                    onPressed: onOpen,
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size(0, 36),
                      padding: const EdgeInsetsDirectional.symmetric(
                        horizontal: 12,
                        vertical: 6,
                      ),
                      side: const BorderSide(
                        color: ShipperColors.primary,
                        width: 1.2,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                    ),
                    child: Text(
                      l10n.screenDraftsOpenBtn,
                      style: const TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontSize: 12.5,
                        fontWeight: FontWeight.w700,
                        color: ShipperColors.primary,
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _PaginationBar extends StatelessWidget {
  const _PaginationBar({
    required this.currentPage,
    required this.totalPages,
    required this.onPrevious,
    required this.onNext,
  });

  final int currentPage;
  final int totalPages;
  final VoidCallback? onPrevious;
  final VoidCallback? onNext;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: 12,
        vertical: 10,
      ),
      decoration: BoxDecoration(
        color: ShipperColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: ShipperColors.borderSubtle),
      ),
      child: Row(
        children: [
          OutlinedButton(
            onPressed: onPrevious,
            style: OutlinedButton.styleFrom(
              minimumSize: const Size(0, 36),
              padding: const EdgeInsetsDirectional.symmetric(horizontal: 10),
              side: BorderSide(
                color: onPrevious != null
                    ? ShipperColors.primary
                    : ShipperColors.borderSubtle,
              ),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
            ),
            child: Text(
              l10n.screenDraftsPrevPageBtn,
              style: TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 12.5,
                fontWeight: FontWeight.w700,
                color: onPrevious != null
                    ? ShipperColors.primary
                    : ShipperColors.placeholder,
              ),
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              l10n.screenDraftsPageIndicator(currentPage, totalPages),
              textAlign: TextAlign.center,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 12.5,
                fontWeight: FontWeight.w700,
                color: ShipperColors.textPrimary,
              ),
            ),
          ),
          const SizedBox(width: 8),
          OutlinedButton(
            onPressed: onNext,
            style: OutlinedButton.styleFrom(
              minimumSize: const Size(0, 36),
              padding: const EdgeInsetsDirectional.symmetric(horizontal: 10),
              side: BorderSide(
                color: onNext != null
                    ? ShipperColors.primary
                    : ShipperColors.borderSubtle,
              ),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
            ),
            child: Text(
              l10n.screenDraftsNextPageBtn,
              style: TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 12.5,
                fontWeight: FontWeight.w700,
                color: onNext != null
                    ? ShipperColors.primary
                    : ShipperColors.placeholder,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _EmptyDraftsCard extends StatelessWidget {
  const _EmptyDraftsCard({
    required this.title,
    required this.subtitle,
    this.actionLabel,
    this.onAction,
  });

  final String title;
  final String subtitle;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: 20,
        vertical: 32,
      ),
      decoration: BoxDecoration(
        color: ShipperColors.surface,
        borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
        border: Border.all(
          color: ShipperColors.borderSubtle,
          width: 1.2,
        ),
      ),
      child: Column(
        children: [
          const AppIcon(
            AppIconName.folderDraft,
            size: AppIconSize.xxl,
            color: ShipperColors.placeholder,
          ),
          const SizedBox(height: 12),
          Text(
            title,
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 15,
              fontWeight: FontWeight.w700,
              color: ShipperColors.textPrimary,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            subtitle,
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 13,
              color: ShipperColors.textSecondary,
            ),
          ),
          if (actionLabel != null && onAction != null) ...[
            const SizedBox(height: 14),
            OutlinedButton(
              onPressed: onAction,
              style: OutlinedButton.styleFrom(
                minimumSize: const Size(140, 40),
                side: const BorderSide(
                  color: ShipperColors.primary,
                  width: 1.2,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
              child: Text(
                actionLabel!,
                style: const TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 13,
                  fontWeight: FontWeight.w700,
                  color: ShipperColors.primary,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

String _buildCargoTitle(AppLocalizations l10n, ShipmentDraft draft) {
  if (draft.isEmptyDraft) {
    return l10n.screenDraftsEmptyDraftTitle;
  }
  final baseText = draft.cargoDescription.trim().isNotEmpty
      ? draft.cargoDescription.trim()
      : (draft.category != null
          ? ShipmentL10nMapper.cargoCategoryLabel(l10n, draft.category!)
          : l10n.screenDraftsUntitledCargo);
  final weight = draft.weightInput.trim();
  if (weight.isEmpty) return baseText;
  final unitLabel = draft.weightUnit == WeightUnit.ton
      ? l10n.screenCreateShipmentWeightUnitTon.split(' ').first
      : l10n.screenCreateShipmentWeightUnitKg.split(' ').first;
  return '$baseText · $weight $unitLabel';
}

String? _buildRouteText(
  AppLocalizations l10n,
  ShipmentDraft draft,
  bool isArabic,
) {
  final origin = draft.originStop?.cityName(isArabic);
  final dest = draft.destinationStop?.cityName(isArabic);
  if (origin == null && dest == null) return null;
  return l10n.screenDraftsRouteSummary(
    origin ?? l10n.screenDraftsCityUnspecified,
    dest ?? l10n.screenDraftsCityUnspecified,
  );
}

String _formatRelativeTime(AppLocalizations l10n, int updatedAtEpochMs) {
  if (updatedAtEpochMs <= 0) return l10n.screenDraftsTimeJustNow;
  final diffMs = DateTime.now().millisecondsSinceEpoch - updatedAtEpochMs;
  if (diffMs < const Duration(minutes: 1).inMilliseconds) {
    return l10n.screenDraftsTimeJustNow;
  }
  if (diffMs < const Duration(hours: 1).inMilliseconds) {
    final minutes = (diffMs / const Duration(minutes: 1).inMilliseconds).round();
    return l10n.screenDraftsTimeMinutesAgo(minutes < 1 ? 1 : minutes);
  }
  if (diffMs < const Duration(days: 1).inMilliseconds) {
    final hours = (diffMs / const Duration(hours: 1).inMilliseconds).round();
    return l10n.screenDraftsTimeHoursAgo(hours < 1 ? 1 : hours);
  }
  return l10n.screenDraftsTimeYesterday;
}
