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
      repository: widget.repository ?? LocalShipmentsRepository(),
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

                      // 2. Standalone Drafts Portal Card
                      DraftsPortalCard(
                        unpublishedCount: _controller.unpublishedDraftsCount,
                        onTap: _openDraftsList,
                      ),
                      const SizedBox(height: 16),

                      // 3. Horizontal Status Filter Chips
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
                              label: l10n.screenShipmentsFilterAwaitingOffers(
                                _controller.countForFilter(
                                  ShipmentStatusFilter.awaitingOffers,
                                ),
                              ),
                              selected: _controller.selectedFilter ==
                                  ShipmentStatusFilter.awaitingOffers,
                              onTap: () => _controller.selectFilter(
                                ShipmentStatusFilter.awaitingOffers,
                              ),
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

                      // 5. Adaptive Shipment Cards
                      if (_controller.isLoading)
                        const Padding(
                          padding: EdgeInsetsDirectional.symmetric(vertical: 32),
                          child: Center(child: CircularProgressIndicator()),
                        )
                      else if (shipments.isEmpty)
                        Container(
                          padding: const EdgeInsetsDirectional.symmetric(
                            horizontal: 20,
                            vertical: 28,
                          ),
                          decoration: BoxDecoration(
                            color: ShipperColors.surface,
                            borderRadius:
                                BorderRadius.circular(ShipperRadii.supportCard),
                            border: Border.all(
                              color: ShipperColors.borderSubtle,
                              width: 1.2,
                            ),
                          ),
                          child: Column(
                            children: [
                              const AppIcon(
                                AppIconName.emptyBox,
                                size: AppIconSize.xxl,
                                color: ShipperColors.placeholder,
                              ),
                              const SizedBox(height: 12),
                              Text(
                                l10n.screenShipmentsEmptyFilteredTitle,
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
                                l10n.screenShipmentsEmptyFilteredSubtitle,
                                textAlign: TextAlign.center,
                                style: const TextStyle(
                                  fontFamily: ShipperTheme.fontFamily,
                                  fontSize: 13,
                                  color: ShipperColors.textSecondary,
                                ),
                              ),
                            ],
                          ),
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
