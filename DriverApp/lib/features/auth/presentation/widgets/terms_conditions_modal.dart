import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/features/auth/data/driver_auth_repository.dart';

/// Shows a preview modal for Driver Terms & Conditions loaded from `/terms/active`.
Future<void> showTermsConditionsModal({
  required BuildContext context,
  required VoidCallback onAccept,
  DriverAuthRepository? authRepository,
}) {
  final repo = authRepository ?? DriverAuthRepository();
  final lang = Localizations.localeOf(context).languageCode;
  final termsFuture = repo.fetchActiveTerms(
    targetRole: 'DRIVER',
    languageCode: lang,
  );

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
            child: FutureBuilder<DriverAuthResult<DriverActiveTerms>>(
              future: termsFuture,
              builder: (context, snapshot) {
                final terms = snapshot.data is DriverAuthOk<DriverActiveTerms>
                    ? (snapshot.data as DriverAuthOk<DriverActiveTerms>).value
                    : null;
                final liveTitle = terms?.localizedTitle(lang) ?? '';
                final liveBody = terms?.localizedContent(lang) ?? '';
                final title = liveTitle.isNotEmpty
                    ? liveTitle
                    : l10n.screenRegisterTermsModalTitle;
                final body = liveBody.isNotEmpty
                    ? liveBody
                    : l10n.screenRegisterTermsModalBody;

                return Column(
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
                      title,
                      style: Theme.of(sheetContext).textTheme.titleMedium,
                    ),
                    const SizedBox(height: 12),
                    if (snapshot.connectionState == ConnectionState.waiting)
                      const Padding(
                        padding: EdgeInsetsDirectional.symmetric(vertical: 28),
                        child: Center(child: CircularProgressIndicator()),
                      )
                    else
                      Flexible(
                        child: SingleChildScrollView(
                          child: Text(
                            body,
                            style: Theme.of(sheetContext)
                                .textTheme
                                .bodyMedium
                                ?.copyWith(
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
                );
              },
            ),
          ),
        ),
      );
    },
  );
}
