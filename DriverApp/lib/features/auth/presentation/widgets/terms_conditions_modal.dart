import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/theme/driver_theme.dart';

/// Shows a preview modal for Driver Terms & Conditions without losing form state.
Future<void> showTermsConditionsModal({
  required BuildContext context,
  required VoidCallback onAccept,
}) {
  return showModalBottomSheet<void>(
    context: context,
    backgroundColor: DriverColors.surface,
    isScrollControlled: true,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (sheetContext) {
      final l10n = sheetContext.l10n;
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
                      color: DriverColors.borderDefault,
                      borderRadius: BorderRadius.circular(DriverRadii.pill),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                Text(
                  l10n.screenRegisterTermsModalTitle,
                  style: Theme.of(sheetContext).textTheme.titleMedium,
                ),
                const SizedBox(height: 12),
                Flexible(
                  child: SingleChildScrollView(
                    child: Text(
                      l10n.screenRegisterTermsModalBody,
                      style: Theme.of(sheetContext).textTheme.bodyMedium?.copyWith(
                            color: DriverColors.textPrimary,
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
                      fontFamily: DriverTheme.fontFamily,
                      fontWeight: FontWeight.w600,
                      color: DriverColors.textSecondary,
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
