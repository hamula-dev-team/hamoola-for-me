import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/home/presentation/widgets/account_verification_banner.dart';
import 'package:shipper_app/features/home/presentation/widgets/unverified_shipment_dialog.dart';
import 'package:shipper_app/shared/widgets/approval_toast_overlay.dart';

/// Primary Home tab body displaying greeting, verification card, quick actions, and activity.
class HomeTabView extends StatelessWidget {
  const HomeTabView({
    super.key,
    required this.sessionController,
    required this.onOpenShipmentsTab,
  });

  final ShipperSessionController sessionController;
  final VoidCallback onOpenShipmentsTab;

  void _handleNewShipmentTap(BuildContext context) {
    final l10n = context.l10n;
    if (!sessionController.isActive) {
      showUnverifiedShipmentGuardDialog(
        context: context,
        status: sessionController.accountStatus,
      );
      return;
    }

    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          backgroundColor: ShipperColors.primary,
          content: Text(l10n.screenHomeVerifiedCreateReady),
        ),
      );
  }

  void _handleNotificationsTap(BuildContext context) {
    context.push('/notifications');
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;

    return ListenableBuilder(
      listenable: sessionController,
      builder: (context, _) {
        final resolvedDisplayName = sessionController.firstNameForGreeting;
        final shipperName = resolvedDisplayName.isNotEmpty
            ? resolvedDisplayName
            : l10n.screenHomeDefaultShipperName;

        return LayoutBuilder(
      builder: (context, constraints) {
        final horizontalPadding = constraints.maxWidth < 360 ? 16.0 : 20.0;

        return RefreshIndicator(
          color: ShipperColors.primary,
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
                maxWidth: ShipperSizes.maxContentWidth,
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      const AppIcon(
                        AppIconName.hamoulaLogo,
                        size: AppIconSize.xl,
                        color: ShipperColors.primary,
                        accentColor: ShipperColors.secondary,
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
                                fontFamily: ShipperTheme.fontFamily,
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: ShipperColors.primary,
                              ),
                            ),
                            Text(
                              '${l10n.screenHomeGreetingPrefix}$shipperName',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontFamily: ShipperTheme.fontFamily,
                                fontSize: 17.5,
                                fontWeight: FontWeight.w700,
                                color: ShipperColors.textPrimary,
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
                          color: ShipperColors.surface,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                            side: const BorderSide(
                              color: ShipperColors.borderSubtle,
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
                                      color: ShipperColors.textPrimary,
                                    ),
                                    if (sessionController.accountStatus ==
                                            ShipperAccountStatus.rejected ||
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
                                            color: ShipperColors.error,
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
                  if (sessionController.accountStatus ==
                          ShipperAccountStatus.unverified ||
                      (sessionController.accountStatus ==
                              ShipperAccountStatus.underReview &&
                          !sessionController.verificationSections
                              .any((s) => s.isApproved))) ...[
                    const SizedBox(height: 18),
                    AccountVerificationBanner(
                      status: sessionController.accountStatus,
                      rejectionReason: sessionController.rejectionReason,
                      sections: sessionController.verificationSections,
                      onVerifyTap: () => context.push('/verify-identity'),
                      onRejectedTap: () => context.push('/notifications'),
                      onSectionTap: (sectionType) {
                        final route = sectionType == 'COMPANY_DOCS'
                            ? '/upgrade-business'
                            : '/verify-identity';
                        context.push(route);
                      },
                    ),
                  ],
                  ShipperApprovalToastTrigger(
                    isActive: sessionController.isActive,
                    accountStatus: sessionController.accountStatus,
                    accountKey: sessionController.formattedRegisteredPhone,
                    sections: sessionController.verificationSections,
                    sectionLabelBuilder: (sectionType) => switch (sectionType) {
                      'PERSONAL_ID' => l10n.screenProfileDocsPersonalIdTitle,
                      'COMPANY_DOCS' => l10n.screenProfileDocsCompanyTitle,
                      _ => sectionType,
                    },
                    message: l10n.screenHomeApprovedGreeting(
                      sessionController.firstNameForGreeting.isNotEmpty
                          ? sessionController.firstNameForGreeting
                          : l10n.screenHomeDefaultShipperName,
                    ),
                  ),
                  const SizedBox(height: 20),
                  IntrinsicHeight(
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Expanded(
                          child: _QuickActionCard(
                            iconName: AppIconName.packagePlus,
                            iconColor: ShipperColors.primary,
                            badgeColor: ShipperColors.softBlueBadgeBg,
                            label: l10n.screenHomeActionNewShipment,
                            onTap: () => _handleNewShipmentTap(context),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: _QuickActionCard(
                            iconName: AppIconName.truckNav,
                            iconColor: ShipperColors.primary,
                            badgeColor: ShipperColors.tollFreeBadgeBg,
                            label: l10n.screenHomeActionMyShipments,
                            matchTextDirection: true,
                            onTap: onOpenShipmentsTab,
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
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 15.5,
                      fontWeight: FontWeight.w700,
                      color: ShipperColors.textPrimary,
                    ),
                  ),
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsetsDirectional.symmetric(
                      horizontal: 20,
                      vertical: 28,
                    ),
                    decoration: BoxDecoration(
                      color: ShipperColors.surface,
                      borderRadius:
                          BorderRadius.circular(ShipperRadii.supportCard),
                      border: Border.all(
                        color: ShipperColors.borderSubtle,
                        width: 1.2,
                      ),
                    ),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const AppIcon(
                          AppIconName.emptyBox,
                          size: AppIconSize.xxl,
                          color: ShipperColors.placeholder,
                        ),
                        const SizedBox(height: 14),
                        Text(
                          l10n.screenHomeEmptyTitle,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontFamily: ShipperTheme.fontFamily,
                            fontSize: 15,
                            fontWeight: FontWeight.w700,
                            color: ShipperColors.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          l10n.screenHomeEmptySubtitle,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontFamily: ShipperTheme.fontFamily,
                            fontSize: 13,
                            fontWeight: FontWeight.w400,
                            color: ShipperColors.textSecondary,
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
    final borderRadius = BorderRadius.circular(ShipperRadii.supportCard);
    return Material(
      color: ShipperColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: borderRadius,
        side: const BorderSide(
          color: ShipperColors.borderSubtle,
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
                  borderRadius: BorderRadius.circular(ShipperRadii.badge),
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
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                  color: ShipperColors.textPrimary,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
