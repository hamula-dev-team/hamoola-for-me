import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/shipments/data/local_shipments_repository.dart';
import 'package:shipper_app/features/shipments/domain/shipment_models.dart';
import 'package:shipper_app/features/shipments/domain/shipments_repository.dart';
import 'package:shipper_app/features/shipments/presentation/controllers/shipments_list_controller.dart';
import 'package:shipper_app/features/shipments/presentation/widgets/drafts_portal_card.dart';
import 'package:shipper_app/features/shipments/presentation/widgets/shipment_card.dart';

/// Screen 1: My Shipments hub rendered inside Tab 2 of HomeShellScreen.
class MyShipmentsScreen extends StatefulWidget {
  const MyShipmentsScreen({
    super.key,
    required this.sessionController,
    this.repository,
  });

  final ShipperSessionController sessionController;
  final ShipmentsRepository? repository;

  @override
  State<MyShipmentsScreen> createState() => _MyShipmentsScreenState();
}

class _MyShipmentsScreenState extends State<MyShipmentsScreen> {
  late final ShipmentsListController _controller;
  final TextEditingController _searchController = TextEditingController();
  final FocusNode _searchFocusNode = FocusNode();

  @override
  void initState() {
    super.initState();
    _controller = ShipmentsListController(
      repository: widget.repository ??
          LocalShipmentsRepository(
            accountId: widget.sessionController.accountId,
          ),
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

  Future<void> _openCreateShipment() async {
    await context.push('/shipments/create');
    if (mounted) {
      await _controller.refreshDrafts();
    }
  }

  Future<void> _openDraftsList() async {
    await context.push('/shipments/drafts');
    if (mounted) {
      await _controller.refreshDrafts();
    }
  }

  void _focusSearchInput() {
    _searchFocusNode.requestFocus();
  }

  void _resetFilters() {
    _searchController.clear();
    _controller.resetShipmentFilters();
  }

  void _handleShipmentAction(ShipmentSummary shipment) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          backgroundColor: ShipperColors.primary,
          content: Text(
            context.l10n.screenShipmentsActionPreviewMessage(
              shipment.referenceNumber,
            ),
          ),
        ),
      );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;

    return ListenableBuilder(
      listenable: _controller,
      builder: (context, _) {
        final shipments = _controller.filteredShipments;

        return LayoutBuilder(
          builder: (context, constraints) {
            final horizontalPadding = constraints.maxWidth < 360 ? 14.0 : 20.0;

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
                      // 1. Top Header
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  l10n.screenShipmentsTitle,
                                  style:
                                      Theme.of(context).textTheme.headlineSmall,
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  l10n.screenShipmentsSubtitle,
                                  style: Theme.of(context).textTheme.bodyMedium,
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          Semantics(
                            button: true,
                            label: l10n.screenShipmentsSearchSemantics,
                            child: Material(
                              color: ShipperColors.surface,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                                side: const BorderSide(
                                  color: ShipperColors.borderSubtle,
                                  width: 1.2,
                                ),
                              ),
                              child: InkWell(
                                onTap: _focusSearchInput,
                                borderRadius: BorderRadius.circular(12),
                                child: const SizedBox(
                                  width: 42,
                                  height: 42,
                                  child: Center(
                                    child: AppIcon(
                                      AppIconName.search,
                                      size: AppIconSize.md,
                                      color: ShipperColors.textPrimary,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          ElevatedButton(
                            onPressed: _openCreateShipment,
                            style: ElevatedButton.styleFrom(
                              backgroundColor: ShipperColors.primary,
                              foregroundColor: Colors.white,
                              minimumSize: const Size(0, 42),
                              padding: const EdgeInsetsDirectional.symmetric(
                                horizontal: 14,
                                vertical: 10,
                              ),
                              elevation: 0,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                            child: Text(
                              l10n.screenShipmentsRequestBtn,
                              style: const TextStyle(
                                fontFamily: ShipperTheme.fontFamily,
                                fontSize: 13.5,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),

                      // 1.5 Offline Banner (when connectivity is unavailable)
                      if (_controller.isOffline) ...[
                        _OfflineNoticeBanner(
                          message: l10n.screenShipmentsOfflineBanner,
                        ),
                        const SizedBox(height: 12),
                      ],

                      // 2. Standalone Drafts Portal Card
                      DraftsPortalCard(
                        unpublishedCount: _controller.unpublishedDraftsCount,
                        onTap: _openDraftsList,
                      ),
                      const SizedBox(height: 16),

                      // 3. Concise 6-Chip Shipment Status Filter Bar
                      SingleChildScrollView(
                        scrollDirection: Axis.horizontal,
                        child: Row(
                          children: [
                            _FilterChipPill(
                              label: l10n.screenShipmentsFilterAll(
                                _controller
                                    .countForFilter(ShipmentStatusFilter.all),
                              ),
                              selected: _controller.selectedFilter ==
                                  ShipmentStatusFilter.all,
                              onTap: () => _controller
                                  .selectFilter(ShipmentStatusFilter.all),
                            ),
                            const SizedBox(width: 8),
                            _FilterChipPill(
                              label: l10n.screenShipmentsFilterInMarket(
                                _controller.countForFilter(
                                  ShipmentStatusFilter.inMarket,
                                ),
                              ),
                              selected: _controller.selectedFilter ==
                                  ShipmentStatusFilter.inMarket,
                              onTap: () => _controller
                                  .selectFilter(ShipmentStatusFilter.inMarket),
                            ),
                            const SizedBox(width: 8),
                            _FilterChipPill(
                              label: l10n.screenShipmentsFilterAwaitingEscrow(
                                _controller.countForFilter(
                                  ShipmentStatusFilter.awaitingEscrow,
                                ),
                              ),
                              selected: _controller.selectedFilter ==
                                  ShipmentStatusFilter.awaitingEscrow,
                              onTap: () => _controller.selectFilter(
                                ShipmentStatusFilter.awaitingEscrow,
                              ),
                            ),
                            const SizedBox(width: 8),
                            _FilterChipPill(
                              label: l10n.screenShipmentsFilterPreparing(
                                _controller.countForFilter(
                                  ShipmentStatusFilter.preparing,
                                ),
                              ),
                              selected: _controller.selectedFilter ==
                                  ShipmentStatusFilter.preparing,
                              onTap: () => _controller.selectFilter(
                                ShipmentStatusFilter.preparing,
                              ),
                            ),
                            const SizedBox(width: 8),
                            _FilterChipPill(
                              label: l10n.screenShipmentsFilterInTransit(
                                _controller.countForFilter(
                                  ShipmentStatusFilter.inTransit,
                                ),
                              ),
                              selected: _controller.selectedFilter ==
                                  ShipmentStatusFilter.inTransit,
                              onTap: () => _controller.selectFilter(
                                ShipmentStatusFilter.inTransit,
                              ),
                            ),
                            const SizedBox(width: 8),
                            _FilterChipPill(
                              label: l10n.screenShipmentsFilterCompleted(
                                _controller.countForFilter(
                                  ShipmentStatusFilter.completed,
                                ),
                              ),
                              selected: _controller.selectedFilter ==
                                  ShipmentStatusFilter.completed,
                              onTap: () => _controller.selectFilter(
                                ShipmentStatusFilter.completed,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 12),

                      // 4. Compact Search Bar with Filter Sliders Icon
                      TextField(
                        controller: _searchController,
                        focusNode: _searchFocusNode,
                        onChanged: _controller.updateShipmentSearch,
                        style: const TextStyle(
                          fontFamily: ShipperTheme.fontFamily,
                          fontSize: 14,
                          fontWeight: FontWeight.w500,
                          color: ShipperColors.textPrimary,
                        ),
                        decoration: InputDecoration(
                          hintText: l10n.screenShipmentsSearchHint,
                          prefixIcon: const Padding(
                            padding: EdgeInsetsDirectional.all(14),
                            child: AppIcon(
                              AppIconName.search,
                              size: AppIconSize.md,
                              color: ShipperColors.textSecondary,
                            ),
                          ),
                          suffixIcon: const Padding(
                            padding: EdgeInsetsDirectional.all(14),
                            child: AppIcon(
                              AppIconName.sliders,
                              size: AppIconSize.md,
                              color: ShipperColors.primary,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),

                      // 5. Adaptive Shipment Cards & Screen States
                      if (_controller.isLoading)
                        const _ShipmentsLoadingSkeletonList()
                      else if (_controller.hasShipmentsError)
                        _ShipmentsStateCard(
                          icon: AppIconName.shieldAlert,
                          iconColor: ShipperColors.error,
                          title: l10n.screenShipmentsErrorTitle,
                          subtitle: l10n.screenShipmentsErrorSubtitle,
                        )
                      else if (_controller.allShipments.isEmpty)
                        _ShipmentsStateCard(
                          icon: AppIconName.emptyBox,
                          iconColor: ShipperColors.placeholder,
                          title: l10n.screenShipmentsEmptyAllTitle,
                          subtitle: l10n.screenShipmentsEmptyAllSubtitle,
                          actionLabel: l10n.screenShipmentsRequestBtn,
                          onAction: _openCreateShipment,
                        )
                      else if (shipments.isEmpty)
                        _ShipmentsStateCard(
                          icon: AppIconName.emptyBox,
                          iconColor: ShipperColors.placeholder,
                          title: l10n.screenShipmentsEmptyFilteredTitle,
                          subtitle: l10n.screenShipmentsEmptyFilteredSubtitle,
                          actionLabel: l10n.screenShipmentsResetFilterBtn,
                          onAction: _resetFilters,
                          isOutlinedAction: true,
                        )
                      else
                        Column(
                          children: [
                            for (int i = 0; i < shipments.length; i++) ...[
                              ShipmentCard(
                                shipment: shipments[i],
                                onActionTap: () =>
                                    _handleShipmentAction(shipments[i]),
                              ),
                              if (i < shipments.length - 1)
                                const SizedBox(height: 12),
                            ],
                          ],
                        ),
                    ],
                  ),
                ),
              ),
            );
          },
        );
      },
    );
  }
}

class _OfflineNoticeBanner extends StatelessWidget {
  const _OfflineNoticeBanner({required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: 12,
        vertical: 10,
      ),
      decoration: BoxDecoration(
        color: ShipperColors.amberBadgeBg,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(
          color: ShipperColors.secondary.withValues(alpha: 0.45),
        ),
      ),
      child: Row(
        children: [
          const AppIcon(
            AppIconName.wifiOff,
            size: AppIconSize.sm,
            color: ShipperColors.amberDark,
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              message,
              style: const TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 12.5,
                fontWeight: FontWeight.w700,
                color: ShipperColors.amberDark,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ShipmentsLoadingSkeletonList extends StatelessWidget {
  const _ShipmentsLoadingSkeletonList();

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        for (int i = 0; i < 3; i++) ...[
          Container(
            padding: const EdgeInsetsDirectional.all(16),
            decoration: BoxDecoration(
              color: ShipperColors.surface,
              borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
              border: Border.all(
                color: ShipperColors.borderSubtle,
                width: 1.2,
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    _SkeletonBar(width: 110, height: 16),
                    const Spacer(),
                    _SkeletonBar(width: 76, height: 22),
                  ],
                ),
                const SizedBox(height: 14),
                _SkeletonBar(width: double.infinity, height: 14),
                const SizedBox(height: 10),
                _SkeletonBar(width: 210, height: 12),
                const SizedBox(height: 14),
                _SkeletonBar(width: double.infinity, height: 40),
              ],
            ),
          ),
          if (i < 2) const SizedBox(height: 12),
        ],
      ],
    );
  }
}

class _SkeletonBar extends StatelessWidget {
  const _SkeletonBar({required this.width, required this.height});

  final double width;
  final double height;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: width,
      height: height,
      decoration: BoxDecoration(
        color: ShipperColors.tollFreeBadgeBg,
        borderRadius: BorderRadius.circular(8),
      ),
    );
  }
}

class _ShipmentsStateCard extends StatelessWidget {
  const _ShipmentsStateCard({
    required this.icon,
    required this.iconColor,
    required this.title,
    required this.subtitle,
    this.actionLabel,
    this.onAction,
    this.isOutlinedAction = false,
  });

  final AppIconName icon;
  final Color iconColor;
  final String title;
  final String subtitle;
  final String? actionLabel;
  final VoidCallback? onAction;
  final bool isOutlinedAction;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: 20,
        vertical: 28,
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
          AppIcon(
            icon,
            size: AppIconSize.xxl,
            color: iconColor,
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
            const SizedBox(height: 16),
            if (isOutlinedAction)
              OutlinedButton(
                onPressed: onAction,
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(160, 42),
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
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                    color: ShipperColors.primary,
                  ),
                ),
              )
            else
              ElevatedButton(
                onPressed: onAction,
                style: ElevatedButton.styleFrom(
                  backgroundColor: ShipperColors.primary,
                  foregroundColor: Colors.white,
                  minimumSize: const Size(160, 42),
                  elevation: 0,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(10),
                  ),
                ),
                child: Text(
                  actionLabel!,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 13.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
          ],
        ],
      ),
    );
  }
}

class _FilterChipPill extends StatelessWidget {
  const _FilterChipPill({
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
