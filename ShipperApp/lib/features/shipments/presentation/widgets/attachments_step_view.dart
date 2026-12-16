import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/shipments/presentation/controllers/create_shipment_controller.dart';
import 'package:shipper_app/features/shipments/presentation/widgets/shipment_l10n_mapper.dart';

/// Step 4 of the shipment creation wizard: Photos, documents, verification notice, and readiness.
class AttachmentsStepView extends StatelessWidget {
  const AttachmentsStepView({
    super.key,
    required this.controller,
    required this.sessionController,
    required this.fieldKeys,
  });

  final CreateShipmentController controller;
  final ShipperSessionController sessionController;
  final Map<CreateShipmentValidationField, GlobalKey> fieldKeys;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final draft = controller.draft;
    final photosError = ShipmentL10nMapper.validationErrorMessage(
      l10n,
      controller.errorFor(CreateShipmentValidationField.photos),
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // 1. Non-Blocking Verification Banner (shown only when !isActive)
        if (!sessionController.isActive) ...[
          Container(
            padding: const EdgeInsetsDirectional.all(14),
            decoration: BoxDecoration(
              color: ShipperColors.amberCardBg,
              borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
              border: Border.all(
                color: ShipperColors.secondary,
                width: 1.2,
              ),
            ),
            child: Row(
              children: [
                const AppIcon(
                  AppIconName.shieldAlert,
                  size: AppIconSize.lg,
                  color: ShipperColors.amberDark,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    l10n.screenCreateShipmentVerifyBannerText,
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: ShipperColors.textPrimary,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                ElevatedButton(
                  onPressed: () => context.push('/verify-identity'),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: ShipperColors.secondary,
                    foregroundColor: ShipperColors.textPrimary,
                    minimumSize: const Size(0, 38),
                    padding: const EdgeInsetsDirectional.symmetric(
                      horizontal: 12,
                      vertical: 8,
                    ),
                    elevation: 0,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                  child: Text(
                    l10n.screenCreateShipmentVerifyNowBtn,
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
        ],

        // 2. Cargo Photos Card (Required)
        Container(
          key: fieldKeys[CreateShipmentValidationField.photos],
          padding: const EdgeInsetsDirectional.all(16),
          decoration: BoxDecoration(
            color: ShipperColors.surface,
            borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
            border: Border.all(
              color: photosError != null
                  ? ShipperColors.error
                  : ShipperColors.borderSubtle,
              width: 1.2,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                l10n.screenCreateShipmentPhotosTitle,
                style: Theme.of(context).textTheme.titleMedium,
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 10,
                runSpacing: 10,
                children: [
                  for (final photo in draft.photos)
                    Container(
                      width: 96,
                      height: 96,
                      padding: const EdgeInsetsDirectional.all(8),
                      decoration: BoxDecoration(
                        color: ShipperColors.softBlueBadgeBg,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: ShipperColors.blueCardBorder),
                      ),
                      child: Stack(
                        children: [
                          Center(
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                const AppIcon(
                                  AppIconName.camera,
                                  size: AppIconSize.lg,
                                  color: ShipperColors.primary,
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  photo.label,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  textAlign: TextAlign.center,
                                  style: const TextStyle(
                                    fontFamily: ShipperTheme.fontFamily,
                                    fontSize: 10.5,
                                    fontWeight: FontWeight.w600,
                                    color: ShipperColors.textPrimary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          PositionedDirectional(
                            top: 0,
                            start: 0,
                            child: Container(
                              width: 18,
                              height: 18,
                              decoration: const BoxDecoration(
                                color: ShipperColors.success,
                                shape: BoxShape.circle,
                              ),
                              alignment: AlignmentDirectional.center,
                              child: const AppIcon(
                                AppIconName.check,
                                size: AppIconSize.xs,
                                customSize: 11,
                                color: Colors.white,
                              ),
                            ),
                          ),
                          PositionedDirectional(
                            top: 0,
                            end: 0,
                            child: GestureDetector(
                              onTap: () => controller.removePhoto(photo.id),
                              child: const AppIcon(
                                AppIconName.trash,
                                size: AppIconSize.xs,
                                color: ShipperColors.error,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  if (draft.photos.length < 4)
                    InkWell(
                      onTap: () => controller.addSimulatedPhoto(
                        l10n.screenCreateShipmentPhotoSampleName(
                          draft.photos.length + 1,
                        ),
                      ),
                      borderRadius: BorderRadius.circular(12),
                      child: Container(
                        width: 96,
                        height: 96,
                        decoration: BoxDecoration(
                          color: ShipperColors.background,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: ShipperColors.primary,
                            width: 1.2,
                          ),
                        ),
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const AppIcon(
                              AppIconName.plus,
                              size: AppIconSize.lg,
                              color: ShipperColors.primary,
                            ),
                            const SizedBox(height: 4),
                            Text(
                              l10n.screenCreateShipmentAddPhotoBtn,
                              textAlign: TextAlign.center,
                              style: const TextStyle(
                                fontFamily: ShipperTheme.fontFamily,
                                fontSize: 11.5,
                                fontWeight: FontWeight.w700,
                                color: ShipperColors.primary,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                l10n.screenCreateShipmentPhotosHint,
                style: const TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 12,
                  color: ShipperColors.textSecondary,
                ),
              ),
              if (photosError != null) ...[
                const SizedBox(height: 6),
                Text(
                  photosError,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 12.5,
                    fontWeight: FontWeight.w600,
                    color: ShipperColors.error,
                  ),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 3. Supporting Documents Card (Optional)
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
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                l10n.screenCreateShipmentDocsTitle,
                style: Theme.of(context).textTheme.titleMedium,
              ),
              const SizedBox(height: 12),
              InkWell(
                onTap: () => controller.addSimulatedDocument(
                  l10n.screenCreateShipmentDocSampleName(
                    draft.documents.length + 1,
                  ),
                ),
                borderRadius: BorderRadius.circular(12),
                child: Container(
                  padding: const EdgeInsetsDirectional.symmetric(
                    horizontal: 14,
                    vertical: 18,
                  ),
                  decoration: BoxDecoration(
                    color: ShipperColors.background,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: ShipperColors.borderDefault,
                      width: 1.2,
                    ),
                  ),
                  child: Column(
                    children: [
                      const AppIcon(
                        AppIconName.paperclip,
                        size: AppIconSize.lg,
                        color: ShipperColors.primary,
                      ),
                      const SizedBox(height: 8),
                      Text(
                        l10n.screenCreateShipmentDocsDropzoneTitle,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontFamily: ShipperTheme.fontFamily,
                          fontSize: 13.5,
                          fontWeight: FontWeight.w600,
                          color: ShipperColors.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        l10n.screenCreateShipmentDocsHint,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          fontFamily: ShipperTheme.fontFamily,
                          fontSize: 12,
                          color: ShipperColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              if (draft.documents.isNotEmpty) ...[
                const SizedBox(height: 10),
                for (final doc in draft.documents)
                  Padding(
                    padding: const EdgeInsetsDirectional.only(top: 6),
                    child: Container(
                      padding: const EdgeInsetsDirectional.symmetric(
                        horizontal: 12,
                        vertical: 8,
                      ),
                      decoration: BoxDecoration(
                        color: ShipperColors.softBlueBadgeBg,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Row(
                        children: [
                          const AppIcon(
                            AppIconName.paperclip,
                            size: AppIconSize.sm,
                            color: ShipperColors.primary,
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              '${doc.fileName} (${doc.sizeLabel})',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontFamily: ShipperTheme.fontFamily,
                                fontSize: 12.5,
                                fontWeight: FontWeight.w600,
                                color: ShipperColors.textPrimary,
                              ),
                            ),
                          ),
                          IconButton(
                            onPressed: () => controller.removeDocument(doc.id),
                            constraints: const BoxConstraints.tightFor(
                              width: 28,
                              height: 28,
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
                    ),
                  ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 14),

        // 4. Readiness Checklist Summary Card
        Container(
          padding: const EdgeInsetsDirectional.all(16),
          decoration: BoxDecoration(
            color: ShipperColors.background,
            borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
            border: Border.all(
              color: ShipperColors.borderSubtle,
              width: 1.2,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                l10n.screenCreateShipmentReadinessTitle,
                style: Theme.of(context).textTheme.titleMedium,
              ),
              const SizedBox(height: 10),
              _ReadinessRow(
                ok: draft.isCargoReady,
                okLabel: l10n.screenCreateShipmentReadinessCargoOk,
                pendingLabel: l10n.screenCreateShipmentReadinessCargoPending,
              ),
              const SizedBox(height: 8),
              _ReadinessRow(
                ok: draft.isLocationsReady,
                okLabel: l10n.screenCreateShipmentReadinessRouteOk,
                pendingLabel: l10n.screenCreateShipmentReadinessRoutePending,
              ),
              const SizedBox(height: 8),
              _ReadinessRow(
                ok: draft.isOperationsReady,
                okLabel: l10n.screenCreateShipmentReadinessTruckOk,
                pendingLabel: l10n.screenCreateShipmentReadinessTruckPending,
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _ReadinessRow extends StatelessWidget {
  const _ReadinessRow({
    required this.ok,
    required this.okLabel,
    required this.pendingLabel,
  });

  final bool ok;
  final String okLabel;
  final String pendingLabel;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        AppIcon(
          AppIconName.checkCircle,
          size: AppIconSize.sm,
          color: ok ? ShipperColors.success : ShipperColors.placeholder,
        ),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            ok ? okLabel : pendingLabel,
            style: TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: ok
                  ? ShipperColors.textPrimary
                  : ShipperColors.textSecondary,
            ),
          ),
        ),
      ],
    );
  }
}
