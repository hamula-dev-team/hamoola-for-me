import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';

/// Notifications center screen displaying verification rejection notices exclusively here.
class NotificationsScreen extends StatelessWidget {
  const NotificationsScreen({
    super.key,
    required this.sessionController,
  });

  final ShipperSessionController sessionController;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return ListenableBuilder(
      listenable: sessionController,
      builder: (context, _) {
        final isRejected =
            sessionController.accountStatus == ShipperAccountStatus.rejected ||
            sessionController.rejectedVerificationSections.isNotEmpty;
        final isActive = sessionController.isActive &&
            sessionController.rejectedVerificationSections.isEmpty;
        final firstName = sessionController.firstNameForGreeting.isNotEmpty
            ? sessionController.firstNameForGreeting
            : l10n.screenHomeDefaultShipperName;
        final reason = sessionController.rejectionReason?.trim();
        final reasonText = (reason != null && reason.isNotEmpty)
            ? reason
            : l10n.screenHomeRejectedBodyFallback;

        final sem =
            Theme.of(context).extension<HamoulaSemanticTheme>() ??
            HamoulaSemanticTheme.light;
        final errorColor = Theme.of(context).colorScheme.error;

        return Scaffold(
          backgroundColor: sem.canvas,
          appBar: AppBar(
            title: Text(l10n.screenHomeNotificationsSemantics),
          ),
          body: SafeArea(
            child: ListView(
              padding: const EdgeInsetsDirectional.all(20),
              children: [
                if (isActive)
                  Container(
                    padding: const EdgeInsetsDirectional.all(16),
                    decoration: BoxDecoration(
                      color: sem.surface,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(
                        color: sem.success.withValues(alpha: 0.35),
                        width: 1.4,
                      ),
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 40,
                          height: 40,
                          decoration: BoxDecoration(
                            color: sem.successBg,
                            borderRadius: BorderRadius.circular(10),
                          ),
                          alignment: AlignmentDirectional.center,
                          child: AppIcon(
                            AppIconName.shieldCheck,
                            size: AppIconSize.md,
                            color: sem.success,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Text(
                            l10n.screenHomeApprovedGreeting(firstName),
                            style: TextStyle(
                              fontFamily: ShipperTheme.fontFamily,
                              fontSize: 14.5,
                              fontWeight: FontWeight.w700,
                              color: sem.textPrimary,
                            ),
                          ),
                        ),
                      ],
                    ),
                  )
                else if (isRejected) ...[
                  if (sessionController.rejectedVerificationSections.isNotEmpty)
                    ...sessionController.rejectedVerificationSections.map((sec) {
                      final secTitle = switch (sec.sectionType) {
                        'PERSONAL_ID' => l10n.screenProfileDocsPersonalIdTitle,
                        'COMPANY_DOCS' => l10n.screenProfileDocsCompanyTitle,
                        _ => l10n.screenHomeRejectedTitle,
                      };
                      final secRoute = sec.sectionType == 'COMPANY_DOCS'
                          ? '/upgrade-business'
                          : '/verify-identity';
                      final secReason = sec.rejectionReason?.trim();
                      final secReasonText =
                          (secReason != null && secReason.isNotEmpty)
                              ? secReason
                              : reasonText;
                      return Padding(
                        padding: const EdgeInsetsDirectional.only(bottom: 12),
                        child: Material(
                          color: sem.surface,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(16),
                            side: BorderSide(
                              color: sem.borderSubtle,
                              width: 1.2,
                            ),
                          ),
                          clipBehavior: Clip.antiAlias,
                          child: InkWell(
                            onTap: () => context.push(secRoute),
                            child: Padding(
                              padding: const EdgeInsetsDirectional.all(16),
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Container(
                                    width: 40,
                                    height: 40,
                                    decoration: BoxDecoration(
                                      color: sem.dangerBg,
                                      borderRadius: BorderRadius.circular(10),
                                    ),
                                    alignment: AlignmentDirectional.center,
                                    child: AppIcon(
                                      AppIconName.shieldAlert,
                                      size: AppIconSize.md,
                                      color: errorColor,
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          secTitle,
                                          style: TextStyle(
                                            fontFamily: ShipperTheme.fontFamily,
                                            fontSize: 15,
                                            fontWeight: FontWeight.w700,
                                            color: sem.danger,
                                          ),
                                        ),
                                        const SizedBox(height: 4),
                                        Text(
                                          secReasonText,
                                          style: TextStyle(
                                            fontFamily: ShipperTheme.fontFamily,
                                            fontSize: 13.5,
                                            color: sem.textPrimary,
                                            height: 1.45,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ),
                      );
                    })
                  else
                    Material(
                      color: sem.surface,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                        side: BorderSide(
                          color: sem.borderSubtle,
                          width: 1.2,
                        ),
                      ),
                      clipBehavior: Clip.antiAlias,
                      child: InkWell(
                        onTap: () => context.push('/verify-identity'),
                        child: Padding(
                          padding: const EdgeInsetsDirectional.all(16),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Container(
                                width: 40,
                                height: 40,
                                decoration: BoxDecoration(
                                  color: sem.dangerBg,
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                alignment: AlignmentDirectional.center,
                                child: AppIcon(
                                  AppIconName.shieldAlert,
                                  size: AppIconSize.md,
                                  color: errorColor,
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      l10n.screenHomeRejectedTitle,
                                      style: TextStyle(
                                        fontFamily: ShipperTheme.fontFamily,
                                        fontSize: 15,
                                        fontWeight: FontWeight.w700,
                                        color: sem.danger,
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      reasonText,
                                      style: TextStyle(
                                        fontFamily: ShipperTheme.fontFamily,
                                        fontSize: 13.5,
                                        color: sem.textPrimary,
                                        height: 1.45,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                ]
                else
                  Container(
                    padding: const EdgeInsetsDirectional.symmetric(
                      horizontal: 20,
                      vertical: 32,
                    ),
                    decoration: BoxDecoration(
                      color: sem.surface,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(
                        color: sem.borderSubtle,
                        width: 1.2,
                      ),
                    ),
                    child: Column(
                      children: [
                        AppIcon(
                          AppIconName.bell,
                          size: AppIconSize.xxl,
                          color: sem.textMuted,
                        ),
                        const SizedBox(height: 12),
                        Text(
                          l10n.screenHomeNotificationsEmpty,
                          textAlign: TextAlign.center,
                          style: TextStyle(
                            fontFamily: ShipperTheme.fontFamily,
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                            color: sem.textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ),
              ],
            ),
          ),
        );
      },
    );
  }
}
