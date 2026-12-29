import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/icons/app_icon.dart';
import 'package:driver_app/core/icons/app_icon_name.dart';
import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/features/home/presentation/widgets/account_verification_banner.dart';
import 'package:driver_app/features/home/presentation/widgets/unverified_orders_dialog.dart';
import 'package:driver_app/shared/widgets/approval_toast_overlay.dart';

/// Primary Driver Home tab body displaying greeting, verification card, quick actions, and activity.
class HomeTabView extends StatelessWidget {
  const HomeTabView({
    super.key,
    required this.sessionController,
    required this.onOpenTripsTab,
  });

  final DriverSessionController sessionController;
  final VoidCallback onOpenTripsTab;

  void _handleAvailableOrdersTap(BuildContext context) {
    final l10n = context.l10n;
    if (!sessionController.isActive) {
      showUnverifiedOrdersGuardDialog(
        context: context,
        status: sessionController.accountStatus,
      );
      return;
    }

    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          backgroundColor: DriverColors.primary,
          content: Text(l10n.screenHomeVerifiedOrdersReady),
        ),
      );
  }

  void _handleNotificationsTap(BuildContext context) {
    context.push('/notifications');
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final resolvedDisplayName = sessionController.firstNameForGreeting;
    final driverName = resolvedDisplayName.isNotEmpty
        ? resolvedDisplayName
        : l10n.screenHomeDefaultDriverName;

    return LayoutBuilder(
      builder: (context, constraints) {
        final horizontalPadding = constraints.maxWidth < 360 ? 16.0 : 20.0;

        return RefreshIndicator(
          color: DriverColors.primary,
          onRefresh: sessionController.syncCurrentUserProfile,
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            padding: EdgeInsetsDirectional.fromSTEB(
              horizontalPadding,
              16,
              horizontalPadding,
              24,
            ),
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(
                maxWidth: DriverSizes.maxContentWidth,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      const AppIcon(
                        AppIconName.hamoulaLogo,
                        size: AppIconSize.xl,
                        color: DriverColors.navy,
                        accentColor: DriverColors.primary,
                        matchTextDirection: true,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              l10n.appBrandName,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontFamily: DriverTheme.fontFamily,
                                fontSize: 12,
                                fontWeight: FontWeight.w800,
                                color: DriverColors.navy,
                              ),
                            ),
                            Text(
                              '${l10n.screenHomeGreetingPrefix}$driverName',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontFamily: DriverTheme.fontFamily,
                                fontSize: 17.5,
                                fontWeight: FontWeight.w700,
                                color: DriverColors.textPrimary,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 12),
                      Semantics(
                        button: true,
                        label: l10n.screenHomeNotificationsSemantics,
                        child: Material(
                          color: DriverColors.surface,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                            side: const BorderSide(
                              color: DriverColors.borderSubtle,
                              width: 1.2,
                            ),
                          ),
                          child: InkWell(
                            onTap: () => _handleNotificationsTap(context),
                            borderRadius: BorderRadius.circular(12),
                            child: SizedBox(
                              width: 42,
                              height: 42,
                              child: Center(
                                child: Stack(
                                  clipBehavior: Clip.none,
                                  children: [
                                    const AppIcon(
                                      AppIconName.bell,
                                      size: AppIconSize.md,
                                      color: DriverColors.textPrimary,
                                    ),
                                    if (sessionController.accountStatus ==
                                            DriverAccountStatus.rejected ||
                                        sessionController
                                            .rejectedVerificationSections
                                            .isNotEmpty)
                                      PositionedDirectional(
                                        top: -2,
                                        end: -2,
                                        child: Container(
                                          width: 8,
                                          height: 8,
                                          decoration: const BoxDecoration(
                                            color: DriverColors.error,
                                            shape: BoxShape.circle,
                                          ),
                                        ),
                                      ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                  if (!sessionController.isActive) ...[
                    const SizedBox(height: 18),
                    AccountVerificationBanner(
                      status: sessionController.accountStatus,
                      hasVerifiedBefore: sessionController.hasVerifiedBefore,
                      rejectionReason: sessionController.rejectionReason,
                      sections: sessionController.verificationSections,
                      onVerifyTap: () => context.push('/verify-driver'),
                      onRejectedTap: () => context.push('/notifications'),
                      onSectionTap: (sectionType) {
                        final route = switch (sectionType) {
                          'PERSONAL_ID' => '/profile/national-id',
                          'DRIVER_LICENSE' => '/profile/driving-license',
                          'COMMERCIAL_GUARANTEE' =>
                            '/profile/commercial-guarantee',
                          _ => '/verify-driver',
                        };
                        context.push(route);
                      },
                    ),
                  ],
                  DriverApprovalToastTrigger(
                    isActive: sessionController.isActive,
                    accountStatus: sessionController.accountStatus,
                    expiryStatus: sessionController.expiryStatus,
                    accountKey: sessionController.formattedRegisteredPhone,
                    sections: sessionController.verificationSections,
                    sectionLabelBuilder: (sectionType) => switch (sectionType) {
                      'PERSONAL_ID' => l10n.screenAccountNationalId,
                      'DRIVER_LICENSE' => l10n.screenAccountDrivingLicense,
                      'COMMERCIAL_GUARANTEE' =>
                        l10n.screenAccountCommercialGuarantee,
                      _ => sectionType,
                    },
                    message: l10n.screenHomeApprovedGreeting(
                      sessionController.firstNameForGreeting.isNotEmpty
                          ? sessionController.firstNameForGreeting
                          : l10n.screenHomeDefaultDriverName,
                    ),
                  ),
                  const SizedBox(height: 20),
                  IntrinsicHeight(
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Expanded(
                          child: _QuickActionCard(
                            iconName: AppIconName.packageSearch,
                            iconColor: DriverColors.primary,
                            badgeColor: DriverColors.orangeBadgeBg,
                            label: l10n.screenHomeActionAvailableOrders,
                            onTap: () => _handleAvailableOrdersTap(context),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: _QuickActionCard(
                            iconName: AppIconName.truckNav,
                            iconColor: DriverColors.navy,
                            badgeColor: DriverColors.tollFreeBadgeBg,
                            label: l10n.screenHomeActionMyTrips,
                            matchTextDirection: true,
                            onTap: onOpenTripsTab,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 24),
                  Text(
                    l10n.screenHomeActivityTitle,
                    textAlign: TextAlign.start,
                    style: const TextStyle(
                      fontFamily: DriverTheme.fontFamily,
                      fontSize: 15.5,
                      fontWeight: FontWeight.w700,
                      color: DriverColors.textPrimary,
                    ),
                  ),
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsetsDirectional.symmetric(
                      horizontal: 20,
                      vertical: 28,
                    ),
                    decoration: BoxDecoration(
                      color: DriverColors.surface,
                      borderRadius:
                          BorderRadius.circular(DriverRadii.supportCard),
                      border: Border.all(
                        color: DriverColors.borderSubtle,
                        width: 1.2,
                      ),
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const AppIcon(
                          AppIconName.emptyBox,
                          size: AppIconSize.xxl,
                          color: DriverColors.placeholder,
                        ),
                        const SizedBox(height: 14),
                        Text(
                          l10n.screenHomeEmptyTitle,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontFamily: DriverTheme.fontFamily,
                            fontSize: 15,
                            fontWeight: FontWeight.w700,
                            color: DriverColors.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          l10n.screenHomeEmptySubtitle,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontFamily: DriverTheme.fontFamily,
                            fontSize: 13,
                            fontWeight: FontWeight.w400,
                            color: DriverColors.textSecondary,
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
      },
    );
  }
}

class _QuickActionCard extends StatelessWidget {
  const _QuickActionCard({
    required this.iconName,
    required this.iconColor,
    required this.badgeColor,
    required this.label,
    required this.onTap,
    this.matchTextDirection = false,
  });

  final AppIconName iconName;
  final Color iconColor;
  final Color badgeColor;
  final String label;
  final VoidCallback onTap;
  final bool matchTextDirection;

  @override
  Widget build(BuildContext context) {
    final borderRadius = BorderRadius.circular(DriverRadii.supportCard);
    return Material(
      color: DriverColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: borderRadius,
        side: const BorderSide(
          color: DriverColors.borderSubtle,
          width: 1.2,
        ),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: borderRadius,
        child: Padding(
          padding: const EdgeInsetsDirectional.symmetric(
            horizontal: 12,
            vertical: 16,
          ),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: badgeColor,
                  borderRadius: BorderRadius.circular(DriverRadii.badge),
                ),
                alignment: AlignmentDirectional.center,
                child: AppIcon(
                  iconName,
                  size: AppIconSize.lg,
                  color: iconColor,
                  matchTextDirection: matchTextDirection,
                ),
              ),
              const SizedBox(height: 10),
              Text(
                label,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontFamily: DriverTheme.fontFamily,
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                  color: DriverColors.textPrimary,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
