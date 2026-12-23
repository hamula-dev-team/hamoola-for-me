import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';

/// Shows a preview modal for live Terms & Conditions without discarding form state.
Future<void> showTermsConditionsModal({
  required BuildContext context,
  required VoidCallback onAccept,
  String? titleOverride,
  String? bodyOverride,
  String? versionCode,
}) {
  return showModalBottomSheet<void>(
    context: context,
    backgroundColor: ShipperColors.surface,
    isScrollControlled: true,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (sheetContext) {
      final l10n = sheetContext.l10n;
      final resolvedTitle = (titleOverride ?? '').trim().isNotEmpty
          ? titleOverride!.trim()
          : l10n.screenRegisterTermsModalTitle;
      final resolvedBody = (bodyOverride ?? '').trim().isNotEmpty
          ? bodyOverride!.trim()
          : l10n.screenRegisterTermsModalBody;

      return SafeArea(
        child: ConstrainedBox(
          constraints: BoxConstraints(
            maxHeight: MediaQuery.sizeOf(sheetContext).height * 0.72,
          ),
          child: Padding(
            padding: const EdgeInsetsDirectional.fromSTEB(20, 12, 20, 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Center(
                  child: Container(
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(
                      color: ShipperColors.borderDefault,
                      borderRadius: BorderRadius.circular(ShipperRadii.pill),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        resolvedTitle,
                        style: Theme.of(sheetContext).textTheme.titleMedium,
                      ),
                    ),
                    if ((versionCode ?? '').trim().isNotEmpty) ...[
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsetsDirectional.symmetric(
                          horizontal: 8,
                          vertical: 3,
                        ),
                        decoration: BoxDecoration(
                          color: ShipperColors.softBlueBadgeBg,
                          borderRadius: BorderRadius.circular(ShipperRadii.pill),
                        ),
                        child: Text(
                          versionCode!.trim(),
                          style: const TextStyle(
                            fontFamily: ShipperTheme.fontFamily,
                            fontSize: 11.5,
                            fontWeight: FontWeight.w700,
                            color: ShipperColors.primary,
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
                const SizedBox(height: 12),
                Flexible(
                  child: SingleChildScrollView(
                    child: Text(
                      resolvedBody,
                      style: Theme.of(sheetContext).textTheme.bodyMedium?.copyWith(
                            color: ShipperColors.textPrimary,
                            height: 1.6,
                          ),
                    ),
                  ),
                ),
                const SizedBox(height: 20),
                ElevatedButton(
                  onPressed: () {
                    onAccept();
                    Navigator.of(sheetContext).pop();
                  },
                  child: Text(l10n.screenRegisterTermsModalAcceptBtn),
                ),
                const SizedBox(height: 8),
                TextButton(
                  onPressed: () => Navigator.of(sheetContext).pop(),
                  child: Text(
                    l10n.screenRegisterTermsModalCloseBtn,
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontWeight: FontWeight.w600,
                      color: ShipperColors.textSecondary,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      );
    },
  );
}
