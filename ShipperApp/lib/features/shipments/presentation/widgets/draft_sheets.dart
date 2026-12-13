import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';

/// Actions offered by [showDraftVersionConflictSheet].
enum DraftConflictResolutionAction {
  refreshFromServer,
  keepLocalEdits,
}

/// Shared delete confirmation bottom sheet with 20px top radius and loading state.
Future<bool> showDeleteDraftConfirmationSheet(
  BuildContext context, {
  required Future<bool> Function() onConfirmDelete,
}) async {
  final result = await showModalBottomSheet<bool>(
    context: context,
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
            child: Padding(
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
    backgroundColor: ShipperColors.surface,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (sheetContext) {
      final l10n = sheetContext.l10n;
      return SafeArea(
        child: Padding(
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
