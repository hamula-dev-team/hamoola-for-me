import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/core/utils/command.dart';
import 'package:shipper_app/features/auth/data/auth_repository.dart';

/// Shows a preview modal for live Terms & Conditions without discarding form state.
Future<void> showTermsConditionsModal({
  required BuildContext context,
  required VoidCallback onAccept,
  String? titleOverride,
  String? bodyOverride,
  String? versionCode,
  AuthRepository? authRepository,
}) {
  final hasOverride =
      (titleOverride ?? '').trim().isNotEmpty || (bodyOverride ?? '').trim().isNotEmpty;
  final lang = Localizations.localeOf(context).languageCode;
  final isArabic = lang.trim().toLowerCase() != 'en';

  Future<ApiResult<ActiveTermsVersion>>? termsFuture;
  if (!hasOverride) {
    final ownedRepo = authRepository == null ? HttpAuthRepository() : null;
    final repo = authRepository ?? ownedRepo!;
    termsFuture = repo
        .fetchActiveTerms(targetRole: 'SHIPPER', languageCode: lang)
        .whenComplete(() => ownedRepo?.close());
  }

  return showModalBottomSheet<void>(
    context: context,
    backgroundColor: ShipperColors.surface,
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
            child: FutureBuilder<ApiResult<ActiveTermsVersion>>(
              future: termsFuture,
              builder: (context, snapshot) {
                final liveTerms = switch (snapshot.data) {
                  Ok<ActiveTermsVersion>(:final value) => value,
                  _ => null,
                };
                final liveTitle = liveTerms == null
                    ? ''
                    : (isArabic ? liveTerms.titleAr : liveTerms.titleEn).trim();
                final liveBody = liveTerms == null
                    ? ''
                    : (isArabic ? liveTerms.contentAr : liveTerms.contentEn).trim();
                final resolvedTitle = (titleOverride ?? '').trim().isNotEmpty
                    ? titleOverride!.trim()
                    : (liveTitle.isNotEmpty
                        ? liveTitle
                        : l10n.screenRegisterTermsModalTitle);
                final resolvedBody = (bodyOverride ?? '').trim().isNotEmpty
                    ? bodyOverride!.trim()
                    : (liveBody.isNotEmpty
                        ? liveBody
                        : l10n.screenRegisterTermsModalBody);
                final resolvedVersion = (versionCode ?? '').trim().isNotEmpty
                    ? versionCode!.trim()
                    : (liveTerms?.versionCode ?? '').trim();

                return Column(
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
                        if (resolvedVersion.isNotEmpty) ...[
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsetsDirectional.symmetric(
                              horizontal: 8,
                              vertical: 3,
                            ),
                            decoration: BoxDecoration(
                              color: ShipperColors.softBlueBadgeBg,
                              borderRadius:
                                  BorderRadius.circular(ShipperRadii.pill),
                            ),
                            child: Text(
                              resolvedVersion,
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
                    if (!hasOverride &&
                        snapshot.connectionState == ConnectionState.waiting)
                      const Padding(
                        padding: EdgeInsetsDirectional.symmetric(vertical: 28),
                        child: Center(child: CircularProgressIndicator()),
                      )
                    else
                      Flexible(
                        child: SingleChildScrollView(
                          child: Text(
                            resolvedBody,
                            style: Theme.of(sheetContext)
                                .textTheme
                                .bodyMedium
                                ?.copyWith(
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
                );
              },
            ),
          ),
        ),
      );
    },
  );
}
