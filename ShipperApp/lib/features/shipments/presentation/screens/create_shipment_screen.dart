import 'package:shipper_app/features/shipments/presentation/widgets/hamoola_route_map.dart';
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
import 'package:shipper_app/features/shipments/presentation/controllers/create_shipment_controller.dart';
import 'package:shipper_app/features/shipments/presentation/widgets/attachments_step_view.dart';
import 'package:shipper_app/features/shipments/presentation/widgets/cargo_step_view.dart';
import 'package:shipper_app/features/shipments/presentation/widgets/locations_step_view.dart';
import 'package:shipper_app/features/shipments/presentation/widgets/operations_step_view.dart';

/// Unified 4-step flexible wizard for creating or resuming a shipment draft.
class CreateShipmentScreen extends StatefulWidget {
  const CreateShipmentScreen({
    super.key,
    required this.sessionController,
    this.draftId,
    this.initialReadOnly = false,
    this.repository,
    this.mapCanvasBuilder,
  });

  final ShipperSessionController sessionController;
  final String? draftId;
  final bool initialReadOnly;
  final ShipmentsRepository? repository;
  final RouteMapCanvasBuilder? mapCanvasBuilder;

  @override
  State<CreateShipmentScreen> createState() => _CreateShipmentScreenState();
}

class _CreateShipmentScreenState extends State<CreateShipmentScreen> {
  final Map<CreateShipmentValidationField, GlobalKey> _fieldKeys = {
    for (final field in CreateShipmentValidationField.values) field: GlobalKey(),
  };

  late final CreateShipmentController _controller;
  late bool _isReadOnly;

  @override
  void initState() {
    super.initState();
    _isReadOnly = widget.initialReadOnly;
    _controller = CreateShipmentController(
      repository: widget.repository ??
          LocalShipmentsRepository(
            accountId: widget.sessionController.accountId,
          ),
      initialDraftId: widget.draftId,
    );
    _controller.initialize();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _handleSaveAsDraft() async {
    FocusManager.instance.primaryFocus?.unfocus();
    await _controller.saveAsDraft();
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          backgroundColor: ShipperColors.success,
          content: Text(context.l10n.screenCreateShipmentDraftSavedToast),
        ),
      );
  }

  Future<void> _handleSaveAndReview() async {
    FocusManager.instance.primaryFocus?.unfocus();
    final ok = await _controller.validateAndSaveForReview();
    if (!ok) {
      final errorField = _controller.activeErrorField;
      if (errorField != null) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          final targetContext = _fieldKeys[errorField]?.currentContext;
          if (targetContext == null || !mounted) return;
          Scrollable.ensureVisible(
            targetContext,
            duration: const Duration(milliseconds: 260),
            curve: Curves.easeOut,
            alignment: 0.2,
          );
        });
      }
      return;
    }

    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          backgroundColor: ShipperColors.success,
          content: Text(context.l10n.screenCreateShipmentReadySuccess),
        ),
      );
    context.pop(true);
  }

  Future<void> _handleBackNavigation() async {
    if (!_isReadOnly) {
      await _controller.saveLocallyNow();
    }
    if (mounted) {
      context.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;

    return ListenableBuilder(
      listenable: _controller,
      builder: (context, _) {
        final step = _controller.currentStep;

        return Scaffold(
          backgroundColor: ShipperColors.background,
          appBar: AppBar(
            backgroundColor: ShipperColors.surface,
            elevation: 0,
            leading: IconButton(
              onPressed: _handleBackNavigation,
              icon: const AppIcon(
                AppIconName.arrowBack,
                size: AppIconSize.lg,
                color: ShipperColors.textPrimary,
                matchTextDirection: true,
              ),
            ),
            title: Text(
              _isReadOnly
                  ? l10n.screenCreateShipmentPreviewTitle
                  : l10n.screenCreateShipmentTitle,
              style: const TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 17,
                fontWeight: FontWeight.w700,
                color: ShipperColors.textPrimary,
              ),
            ),
            actions: [
              Padding(
                padding: const EdgeInsetsDirectional.only(end: 12),
                child: _isReadOnly
                    ? ElevatedButton(
                        onPressed: () => setState(() => _isReadOnly = false),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: ShipperColors.primary,
                          foregroundColor: Colors.white,
                          minimumSize: const Size(0, 36),
                          elevation: 0,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                        child: Text(
                          l10n.screenCreateShipmentEditDraftBtn,
                          style: const TextStyle(
                            fontFamily: ShipperTheme.fontFamily,
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      )
                    : TextButton(
                        onPressed: _controller.isSavingOfficial
                            ? null
                            : _handleSaveAsDraft,
                        child: Text(
                          l10n.screenCreateShipmentSaveDraftBtn,
                          style: const TextStyle(
                            fontFamily: ShipperTheme.fontFamily,
                            fontSize: 13.5,
                            fontWeight: FontWeight.w700,
                            color: ShipperColors.primary,
                          ),
                        ),
                      ),
              ),
            ],
          ),
          body: SafeArea(
            child: !_controller.isInitialized
                ? const Center(child: CircularProgressIndicator())
                : Column(
                    children: [
                      // Auto-save status strip directly below AppBar
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsetsDirectional.symmetric(
                          horizontal: 16,
                          vertical: 6,
                        ),
                        decoration: const BoxDecoration(
                          color: ShipperColors.surface,
                          border: Border(
                            bottom: BorderSide(
                              color: ShipperColors.borderSubtle,
                              width: 1,
                            ),
                          ),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const AppIcon(
                              AppIconName.checkCircle,
                              size: AppIconSize.xs,
                              color: ShipperColors.success,
                            ),
                            const SizedBox(width: 6),
                            Text(
                              _isReadOnly
                                  ? l10n.screenCreateShipmentReadOnlyBanner
                                  : (_controller.isSavingLocally
                                      ? l10n.screenCreateShipmentSavingLocally
                                      : l10n.screenCreateShipmentSavedLocally),
                              style: const TextStyle(
                                fontFamily: ShipperTheme.fontFamily,
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                                color: ShipperColors.textSecondary,
                              ),
                            ),
                          ],
                        ),
                      ),

                      // Flexible 4-Step Tab Bar
                      Container(
                        color: ShipperColors.surface,
                        padding: const EdgeInsetsDirectional.fromSTEB(
                          12,
                          10,
                          12,
                          10,
                        ),
                        child: SingleChildScrollView(
                          scrollDirection: Axis.horizontal,
                          child: Row(
                            children: [
                              _StepTabPill(
                                label: l10n.screenCreateShipmentStepCargo,
                                selected: step == CreateShipmentStep.cargo,
                                completed: _controller.draft.isCargoReady,
                                onTap: () => _controller
                                    .selectStep(CreateShipmentStep.cargo),
                              ),
                              const SizedBox(width: 8),
                              _StepTabPill(
                                label: l10n.screenCreateShipmentStepLocations,
                                selected: step == CreateShipmentStep.locations,
                                completed: _controller.draft.isLocationsReady,
                                onTap: () => _controller
                                    .selectStep(CreateShipmentStep.locations),
                              ),
                              const SizedBox(width: 8),
                              _StepTabPill(
                                label: l10n.screenCreateShipmentStepOperations,
                                selected: step == CreateShipmentStep.operations,
                                completed: _controller.draft.isOperationsReady,
                                onTap: () => _controller
                                    .selectStep(CreateShipmentStep.operations),
                              ),
                              const SizedBox(width: 8),
                              _StepTabPill(
                                label: l10n.screenCreateShipmentStepAttachments,
                                selected:
                                    step == CreateShipmentStep.attachments,
                                completed: _controller.draft.isAttachmentsReady,
                                onTap: () => _controller
                                    .selectStep(CreateShipmentStep.attachments),
                              ),
                            ],
                          ),
                        ),
                      ),

                      // Step Body
                      Expanded(
                        child: LayoutBuilder(
                          builder: (context, constraints) {
                            final horizontalPadding =
                                constraints.maxWidth < 360 ? 14.0 : 20.0;

                            return SingleChildScrollView(
                              padding: EdgeInsetsDirectional.fromSTEB(
                                horizontalPadding,
                                16,
                                horizontalPadding,
                                24 + MediaQuery.viewInsetsOf(context).bottom,
                              ),
                              child: Center(
                                child: ConstrainedBox(
                                  constraints: const BoxConstraints(
                                    maxWidth: ShipperSizes.maxContentWidth,
                                  ),
                                  child: IgnorePointer(
                                    ignoring: _isReadOnly,
                                    child: Opacity(
                                      opacity: _isReadOnly ? 0.92 : 1.0,
                                      child: switch (step) {
                                        CreateShipmentStep.cargo =>
                                          CargoStepView(
                                            controller: _controller,
                                            fieldKeys: _fieldKeys,
                                          ),
                                        CreateShipmentStep.locations =>
                                          LocationsStepView(
                                            controller: _controller,
                                            fieldKeys: _fieldKeys,
                                            mapCanvasBuilder:
                                                widget.mapCanvasBuilder,
                                          ),
                                        CreateShipmentStep.operations =>
                                          OperationsStepView(
                                            controller: _controller,
                                            fieldKeys: _fieldKeys,
                                          ),
                                        CreateShipmentStep.attachments =>
                                          AttachmentsStepView(
                                            controller: _controller,
                                            sessionController:
                                                widget.sessionController,
                                            fieldKeys: _fieldKeys,
                                          ),
                                      },
                                    ),
                                  ),
                                ),
                              ),
                            );
                          },
                        ),
                      ),
                    ],
                  ),
          ),
          bottomNavigationBar: !_controller.isInitialized
              ? null
              : DecoratedBox(
                  decoration: const BoxDecoration(
                    color: ShipperColors.surface,
                    border: Border(
                      top: BorderSide(
                        color: ShipperColors.borderSubtle,
                        width: 1,
                      ),
                    ),
                  ),
                  child: SafeArea(
                    top: false,
                    child: Padding(
                      padding: const EdgeInsetsDirectional.fromSTEB(
                        16,
                        12,
                        16,
                        12,
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: OutlinedButton(
                              onPressed: step == CreateShipmentStep.cargo
                                  ? _handleBackNavigation
                                  : _controller.goToPreviousStep,
                              style: OutlinedButton.styleFrom(
                                minimumSize: const Size(0, 48),
                                side: const BorderSide(
                                  color: ShipperColors.borderDefault,
                                  width: 1.2,
                                ),
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                              ),
                              child: Text(
                                step == CreateShipmentStep.cargo
                                    ? l10n.screenCreateShipmentCancelBtn
                                    : l10n.screenCreateShipmentPrevBtn,
                                style: const TextStyle(
                                  fontFamily: ShipperTheme.fontFamily,
                                  fontSize: 14,
                                  fontWeight: FontWeight.w700,
                                  color: ShipperColors.textPrimary,
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            flex: 2,
                            child: ElevatedButton(
                              onPressed: step == CreateShipmentStep.attachments
                                  ? (_isReadOnly
                                      ? () => setState(() => _isReadOnly = false)
                                      : _handleSaveAndReview)
                                  : _controller.goToNextStep,
                              style: ElevatedButton.styleFrom(
                                backgroundColor: ShipperColors.primary,
                                foregroundColor: Colors.white,
                                minimumSize: const Size(0, 48),
                                elevation: 0,
                                shape: RoundedRectangleBorder(
                                  borderRadius: BorderRadius.circular(12),
                                ),
                              ),
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  if (step ==
                                          CreateShipmentStep.attachments &&
                                      !_isReadOnly) ...[
                                    const AppIcon(
                                      AppIconName.check,
                                      size: AppIconSize.sm,
                                      color: Colors.white,
                                    ),
                                    const SizedBox(width: 6),
                                  ],
                                  Flexible(
                                    child: Text(
                                      switch (step) {
                                        CreateShipmentStep.cargo =>
                                          l10n.screenCreateShipmentNextLocationsBtn,
                                        CreateShipmentStep.locations =>
                                          l10n.screenCreateShipmentNextOperationsBtn,
                                        CreateShipmentStep.operations =>
                                          l10n.screenCreateShipmentNextAttachmentsBtn,
                                        CreateShipmentStep.attachments =>
                                          _isReadOnly
                                              ? l10n.screenCreateShipmentEditDraftBtn
                                              : l10n.screenCreateShipmentSaveReviewBtn,
                                      },
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontFamily: ShipperTheme.fontFamily,
                                        fontSize: 14,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                  ),
                                  if (step !=
                                      CreateShipmentStep.attachments) ...[
                                    const SizedBox(width: 6),
                                    const AppIcon(
                                      AppIconName.arrowForward,
                                      size: AppIconSize.sm,
                                      color: Colors.white,
                                      matchTextDirection: true,
                                    ),
                                  ],
                                ],
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
        );
      },
    );
  }
}

class _StepTabPill extends StatelessWidget {
  const _StepTabPill({
    required this.label,
    required this.selected,
    required this.completed,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final bool completed;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final borderRadius = BorderRadius.circular(ShipperRadii.pill);
    return Material(
      color: selected
          ? ShipperColors.primary
          : (completed
              ? ShipperColors.whatsappBadgeBg
              : ShipperColors.tollFreeBadgeBg),
      shape: RoundedRectangleBorder(borderRadius: borderRadius),
      child: InkWell(
        onTap: onTap,
        borderRadius: borderRadius,
        child: Padding(
          padding: const EdgeInsetsDirectional.symmetric(
            horizontal: 12,
            vertical: 8,
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (completed && !selected) ...[
                const AppIcon(
                  AppIconName.check,
                  size: AppIconSize.xs,
                  color: ShipperColors.success,
                ),
                const SizedBox(width: 4),
              ],
              Text(
                label,
                style: TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                  color: selected
                      ? Colors.white
                      : (completed
                          ? ShipperColors.success
                          : ShipperColors.textPrimary),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
