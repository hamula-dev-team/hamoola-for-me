import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/shipments/domain/shipment_models.dart';

/// Actions offered by [showDraftVersionConflictSheet].
enum DraftConflictResolutionAction {
  refreshFromServer,
  keepLocalEdits,
}

/// Actions offered by [showPendingLocalEditsSheet] (State 7).
enum PendingLocalEditsAction {
  continueEditing,
  systemCopy,
  discardEdits,
}

/// Shared delete confirmation bottom sheet with 20px top radius and loading state.
Future<bool> showDeleteDraftConfirmationSheet(
  BuildContext context, {
  required Future<bool> Function() onConfirmDelete,
}) async {
  final result = await showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    isDismissible: false,
    enableDrag: false,
    backgroundColor: ShipperColors.surface,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (sheetContext) {
      var isDeleting = false;
      return StatefulBuilder(
        builder: (sheetContext, setSheetState) {
          final l10n = sheetContext.l10n;
          return SafeArea(
            child: SingleChildScrollView(
              padding: const EdgeInsetsDirectional.fromSTEB(20, 20, 20, 24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Center(
                    child: Container(
                      width: 52,
                      height: 52,
                      decoration: const BoxDecoration(
                        color: Color(0xFFFEE2E2),
                        shape: BoxShape.circle,
                      ),
                      alignment: AlignmentDirectional.center,
                      child: const AppIcon(
                        AppIconName.trash,
                        size: AppIconSize.lg,
                        color: ShipperColors.error,
                      ),
                    ),
                  ),
                  const SizedBox(height: 14),
                  Text(
                    l10n.screenDraftDeleteSheetTitle,
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 17,
                      fontWeight: FontWeight.w700,
                      color: ShipperColors.textPrimary,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    l10n.screenDraftDeleteSheetBody,
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 13.5,
                      color: ShipperColors.textSecondary,
                      height: 1.5,
                    ),
                  ),
                  const SizedBox(height: 20),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton(
                          onPressed: isDeleting
                              ? null
                              : () => Navigator.of(sheetContext).pop(false),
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
                            l10n.screenDraftActionCancel,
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
                        child: ElevatedButton(
                          onPressed: isDeleting
                              ? null
                              : () async {
                                  setSheetState(() => isDeleting = true);
                                  final ok = await onConfirmDelete();
                                  if (!sheetContext.mounted) return;
                                  if (ok) {
                                    Navigator.of(sheetContext).pop(true);
                                  } else {
                                    setSheetState(() => isDeleting = false);
                                  }
                                },
                          style: ElevatedButton.styleFrom(
                            backgroundColor: ShipperColors.error,
                            foregroundColor: Colors.white,
                            minimumSize: const Size(0, 48),
                            elevation: 0,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(12),
                            ),
                          ),
                          child: isDeleting
                              ? const SizedBox(
                                  width: 20,
                                  height: 20,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                    color: Colors.white,
                                  ),
                                )
                              : Text(
                                  l10n.screenDraftActionDelete,
                                  style: const TextStyle(
                                    fontFamily: ShipperTheme.fontFamily,
                                    fontSize: 14,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          );
        },
      );
    },
  );
  return result == true;
}

/// Shared sync-conflict bottom sheet triggered on version 409 conflicts.
Future<DraftConflictResolutionAction?> showDraftVersionConflictSheet(
  BuildContext context,
) {
  return showModalBottomSheet<DraftConflictResolutionAction>(
    context: context,
    isScrollControlled: true,
    backgroundColor: ShipperColors.surface,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (sheetContext) {
      final l10n = sheetContext.l10n;
      return SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsetsDirectional.fromSTEB(20, 20, 20, 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(
                child: Container(
                  width: 52,
                  height: 52,
                  decoration: const BoxDecoration(
                    color: ShipperColors.amberBadgeBg,
                    shape: BoxShape.circle,
                  ),
                  alignment: AlignmentDirectional.center,
                  child: const AppIcon(
                    AppIconName.warningTriangle,
                    size: AppIconSize.lg,
                    color: ShipperColors.amberDark,
                  ),
                ),
              ),
              const SizedBox(height: 14),
              Text(
                l10n.screenDraftConflictSheetTitle,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 17,
                  fontWeight: FontWeight.w700,
                  color: ShipperColors.textPrimary,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                l10n.screenDraftConflictSheetBody,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 13.5,
                  color: ShipperColors.textSecondary,
                  height: 1.5,
                ),
              ),
              const SizedBox(height: 20),
              ElevatedButton(
                onPressed: () => Navigator.of(sheetContext).pop(
                  DraftConflictResolutionAction.keepLocalEdits,
                ),
                style: ElevatedButton.styleFrom(
                  backgroundColor: ShipperColors.primary,
                  foregroundColor: Colors.white,
                  minimumSize: const Size(double.infinity, 48),
                  elevation: 0,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                child: Text(
                  l10n.screenDraftConflictKeepMineBtn,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              const SizedBox(height: 10),
              OutlinedButton(
                onPressed: () => Navigator.of(sheetContext).pop(
                  DraftConflictResolutionAction.refreshFromServer,
                ),
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(double.infinity, 48),
                  side: const BorderSide(
                    color: ShipperColors.primary,
                    width: 1.2,
                  ),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                child: Text(
                  l10n.screenDraftConflictRefreshBtn,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: ShipperColors.primary,
                  ),
                ),
              ),
            ],
          ),
        ),
      );
    },
  );
}

/// Pending local edits bottom sheet (State 7) with 4 concise single-line buttons.
Future<PendingLocalEditsAction?> showPendingLocalEditsSheet(
  BuildContext context, {
  required ShipmentDraft draft,
}) {
  return showModalBottomSheet<PendingLocalEditsAction>(
    context: context,
    isScrollControlled: true,
    backgroundColor: ShipperColors.surface,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (sheetContext) {
      final l10n = sheetContext.l10n;
      final cleanNumber = draft.referenceNumber?.replaceAll('#', '').trim();
      final subtitle = (cleanNumber != null && cleanNumber.isNotEmpty)
          ? l10n.screenDraftDetailsNumberTitle(cleanNumber)
          : l10n.screenDraftDetailsTitle;

      return SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsetsDirectional.fromSTEB(20, 20, 20, 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(
                child: Container(
                  width: 52,
                  height: 52,
                  decoration: const BoxDecoration(
                    color: ShipperColors.amberBadgeBg,
                    shape: BoxShape.circle,
                  ),
                  alignment: AlignmentDirectional.center,
                  child: const AppIcon(
                    AppIconName.warningTriangle,
                    size: AppIconSize.lg,
                    color: ShipperColors.amberDark,
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Text(
                l10n.screenDraftPendingSheetTitle,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 17,
                  fontWeight: FontWeight.w700,
                  color: ShipperColors.textPrimary,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                subtitle,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 13.5,
                  fontWeight: FontWeight.w600,
                  color: ShipperColors.textSecondary,
                ),
              ),
              const SizedBox(height: 18),
              _ConciseSheetActionRow(
                icon: AppIconName.edit,
                label: l10n.screenDraftPendingContinueEditBtn,
                textColor: ShipperColors.primary,
                iconColor: ShipperColors.primary,
                borderColor: ShipperColors.primary,
                backgroundColor: ShipperColors.surface,
                onTap: () => Navigator.of(sheetContext)
                    .pop(PendingLocalEditsAction.continueEditing),
              ),
              const SizedBox(height: 10),
              _ConciseSheetActionRow(
                icon: AppIconName.cloudSystem,
                label: l10n.screenDraftPendingSystemCopyBtn,
                textColor: ShipperColors.textPrimary,
                iconColor: ShipperColors.textSecondary,
                borderColor: ShipperColors.borderSubtle,
                backgroundColor: ShipperColors.surface,
                onTap: () => Navigator.of(sheetContext)
                    .pop(PendingLocalEditsAction.systemCopy),
              ),
              const SizedBox(height: 10),
              _ConciseSheetActionRow(
                icon: AppIconName.trash,
                label: l10n.screenDraftPendingDiscardBtn,
                textColor: ShipperColors.error,
                iconColor: ShipperColors.error,
                borderColor: const Color(0xFFFECACA),
                backgroundColor: const Color(0xFFFEF2F2),
                onTap: () => Navigator.of(sheetContext)
                    .pop(PendingLocalEditsAction.discardEdits),
              ),
              const SizedBox(height: 10),
              OutlinedButton(
                onPressed: () => Navigator.of(sheetContext).pop(),
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(double.infinity, 48),
                  side: const BorderSide(
                    color: ShipperColors.borderDefault,
                    width: 1,
                  ),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                child: Text(
                  l10n.screenDraftActionCancel,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: ShipperColors.textPrimary,
                  ),
                ),
              ),
            ],
          ),
        ),
      );
    },
  );
}

class _ConciseSheetActionRow extends StatelessWidget {
  const _ConciseSheetActionRow({
    required this.icon,
    required this.label,
    required this.textColor,
    required this.iconColor,
    required this.borderColor,
    required this.backgroundColor,
    required this.onTap,
  });

  final AppIconName icon;
  final String label;
  final Color textColor;
  final Color iconColor;
  final Color borderColor;
  final Color backgroundColor;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final borderRadius = BorderRadius.circular(12);
    return Material(
      color: backgroundColor,
      shape: RoundedRectangleBorder(
        borderRadius: borderRadius,
        side: BorderSide(color: borderColor, width: 1.1),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: borderRadius,
        child: Padding(
          padding: const EdgeInsetsDirectional.symmetric(
            horizontal: 14,
            vertical: 13,
          ),
          child: Row(
            children: [
              AppIcon(icon, size: AppIconSize.md, color: iconColor),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: textColor,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              AppIcon(
                AppIconName.chevronEnd,
                size: AppIconSize.sm,
                color: iconColor,
                matchTextDirection: true,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
