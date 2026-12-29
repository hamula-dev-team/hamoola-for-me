import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/icons/app_icon.dart';
import 'package:driver_app/core/icons/app_icon_name.dart';
import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/theme/driver_theme.dart';

/// Notifications center screen displaying verification rejection notices exclusively here.
class NotificationsScreen extends StatelessWidget {
  const NotificationsScreen({
    super.key,
    required this.sessionController,
  });

  final DriverSessionController sessionController;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return ListenableBuilder(
      listenable: sessionController,
      builder: (context, _) {
        final isRejected =
            sessionController.accountStatus == DriverAccountStatus.rejected;
        final isActive = sessionController.isActive;
        final firstName = sessionController.firstNameForGreeting.isNotEmpty
            ? sessionController.firstNameForGreeting
            : l10n.screenHomeDefaultDriverName;
        final reason = sessionController.rejectionReason?.trim();
        final reasonText = (reason != null && reason.isNotEmpty)
            ? reason
            : l10n.screenHomeRejectedBodyFallback;

        return Scaffold(
          backgroundColor: DriverColors.background,
          appBar: AppBar(
            title: Text(l10n.screenHomeNotificationsSemantics),
          ),
          body: SafeArea(
            child: ListView(
              padding: const EdgeInsetsDirectional.all(20),
              children: [
                if (isActive) ...[
                  Container(
                    padding: const EdgeInsetsDirectional.all(16),
                    decoration: BoxDecoration(
                      color: DriverColors.surface,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(
                        color: DriverColors.successPillBorder,
                        width: 1.4,
                      ),
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 40,
                          height: 40,
                          decoration: BoxDecoration(
                            color: const Color(0xFFE6F9EF),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          alignment: AlignmentDirectional.center,
                          child: const AppIcon(
                            AppIconName.shieldCheck,
                            size: AppIconSize.md,
                            color: DriverColors.success,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Text(
                            l10n.screenHomeApprovedGreeting(firstName),
                            style: const TextStyle(
                              fontFamily: DriverTheme.fontFamily,
                              fontSize: 14.5,
                              fontWeight: FontWeight.w700,
                              color: DriverColors.textPrimary,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  if (sessionController.rejectedVerificationSections.isNotEmpty)
                    const SizedBox(height: 12),
                ],
                if (sessionController.rejectedVerificationSections.isNotEmpty ||
                    (!isActive && isRejected)) ...[
                  if (sessionController.rejectedVerificationSections.isNotEmpty)
                    ...sessionController.rejectedVerificationSections.map((sec) {
                      final secTitle = switch (sec.sectionType) {
                        'PERSONAL_ID' => l10n.screenAccountNationalId,
                        'DRIVER_LICENSE' => l10n.screenAccountDrivingLicense,
                        'COMMERCIAL_GUARANTEE' =>
                          l10n.screenAccountCommercialGuarantee,
                        _ => l10n.screenHomeRejectedTitle,
                      };
                      final secRoute = switch (sec.sectionType) {
                        'PERSONAL_ID' => '/profile/national-id',
                        'DRIVER_LICENSE' => '/profile/driving-license',
                        'COMMERCIAL_GUARANTEE' =>
                          '/profile/commercial-guarantee',
                        _ => '/verify-driver',
                      };
                      final secReason = sec.rejectionReason?.trim();
                      final secReasonText =
                          (secReason != null && secReason.isNotEmpty)
                              ? secReason
                              : reasonText;
                      return Padding(
                        padding: const EdgeInsetsDirectional.only(bottom: 12),
                        child: Material(
                          color: DriverColors.surface,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(16),
                            side: const BorderSide(
                              color: DriverColors.borderSubtle,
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
                                      color: const Color(0xFFFFF5F5),
                                      borderRadius: BorderRadius.circular(10),
                                    ),
                                    alignment: AlignmentDirectional.center,
                                    child: const AppIcon(
                                      AppIconName.shieldAlert,
                                      size: AppIconSize.md,
                                      color: DriverColors.error,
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
                                          style: const TextStyle(
                                            fontFamily: DriverTheme.fontFamily,
                                            fontSize: 15,
                                            fontWeight: FontWeight.w700,
                                            color: DriverColors.error,
                                          ),
                                        ),
                                        const SizedBox(height: 4),
                                        Text(
                                          secReasonText,
                                          style: const TextStyle(
                                            fontFamily: DriverTheme.fontFamily,
                                            fontSize: 13.5,
                                            color: DriverColors.textPrimary,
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
                      color: DriverColors.surface,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                        side: const BorderSide(
                          color: DriverColors.borderSubtle,
                          width: 1.2,
                        ),
                      ),
                      clipBehavior: Clip.antiAlias,
                      child: InkWell(
                        onTap: () => context.push('/verify-driver'),
                        child: Padding(
                          padding: const EdgeInsetsDirectional.all(16),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Container(
                                width: 40,
                                height: 40,
                                decoration: BoxDecoration(
                                  color: const Color(0xFFFFF5F5),
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                alignment: AlignmentDirectional.center,
                                child: const AppIcon(
                                  AppIconName.shieldAlert,
                                  size: AppIconSize.md,
                                  color: DriverColors.error,
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      l10n.screenHomeRejectedTitle,
                                      style: const TextStyle(
                                        fontFamily: DriverTheme.fontFamily,
                                        fontSize: 15,
                                        fontWeight: FontWeight.w700,
                                        color: DriverColors.error,
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      reasonText,
                                      style: const TextStyle(
                                        fontFamily: DriverTheme.fontFamily,
                                        fontSize: 13.5,
                                        color: DriverColors.textPrimary,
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
                      color: DriverColors.surface,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(
                        color: DriverColors.borderSubtle,
                        width: 1.2,
                      ),
                    ),
                    child: Column(
                      children: [
                        const AppIcon(
                          AppIconName.bell,
                          size: AppIconSize.xxl,
                          color: DriverColors.placeholder,
                        ),
                        const SizedBox(height: 12),
                        Text(
                          l10n.screenHomeNotificationsEmpty,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontFamily: DriverTheme.fontFamily,
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                            color: DriverColors.textSecondary,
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
