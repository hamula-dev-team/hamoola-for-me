import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/l10n/locale_controller.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/shared/widgets/language_switcher_pill.dart';

/// My Shipments tab placeholder view.
class MyShipmentsTabView extends StatelessWidget {
  const MyShipmentsTabView({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return _TabScaffoldContainer(
      title: l10n.navTabShipments,
      child: _EmptySectionCard(
        iconName: AppIconName.truckNav,
        title: l10n.screenHomeEmptyTitle,
        subtitle: l10n.screenShipmentsEmptySubtitle,
        matchTextDirection: true,
      ),
    );
  }
}

/// Wallet tab placeholder view.
class WalletTabView extends StatelessWidget {
  const WalletTabView({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return _TabScaffoldContainer(
      title: l10n.navTabWallet,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsetsDirectional.all(18),
            decoration: BoxDecoration(
              color: ShipperColors.primary,
              borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  l10n.screenWalletBalanceLabel,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 13,
                    fontWeight: FontWeight.w500,
                    color: Colors.white70,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  l10n.screenWalletBalanceZero,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 22,
                    fontWeight: FontWeight.w700,
                    color: Colors.white,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          _EmptySectionCard(
            iconName: AppIconName.walletNav,
            title: l10n.navTabWallet,
            subtitle: l10n.screenWalletEmptySubtitle,
          ),
        ],
      ),
    );
  }
}

/// My Account tab view featuring account status, live language toggle, and sign out.
class AccountTabView extends StatelessWidget {
  const AccountTabView({
    super.key,
    required this.localeController,
    required this.sessionController,
  });

  final LocaleController localeController;
  final ShipperSessionController sessionController;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final shipperName = sessionController.shipperName?.trim().isNotEmpty == true
        ? sessionController.shipperName!.trim()
        : l10n.screenHomeDefaultShipperName;

    final statusLabel = switch (sessionController.accountStatus) {
      ShipperAccountStatus.unverified => l10n.screenAccountStatusUnverified,
      ShipperAccountStatus.underReview => l10n.screenAccountStatusUnderReview,
      ShipperAccountStatus.active => l10n.screenAccountStatusActive,
    };

    return _TabScaffoldContainer(
      title: l10n.navTabAccount,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsetsDirectional.all(16),
            decoration: BoxDecoration(
              color: ShipperColors.surface,
              borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
              border: Border.all(
                color: ShipperColors.borderSubtle,
                width: 1.2,
              ),
            ),
            child: Row(
              children: [
                Container(
                  width: 48,
                  height: 48,
                  decoration: const BoxDecoration(
                    color: ShipperColors.softBlueBadgeBg,
                    shape: BoxShape.circle,
                  ),
                  alignment: AlignmentDirectional.center,
                  child: const AppIcon(
                    AppIconName.accountNav,
                    size: AppIconSize.lg,
                    color: ShipperColors.primary,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        shipperName,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontFamily: ShipperTheme.fontFamily,
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                          color: ShipperColors.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '${l10n.screenAccountStatusLabel}: $statusLabel',
                        style: const TextStyle(
                          fontFamily: ShipperTheme.fontFamily,
                          fontSize: 13,
                          fontWeight: FontWeight.w500,
                          color: ShipperColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsetsDirectional.symmetric(
              horizontal: 16,
              vertical: 12,
            ),
            decoration: BoxDecoration(
              color: ShipperColors.surface,
              borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
              border: Border.all(
                color: ShipperColors.borderSubtle,
                width: 1.2,
              ),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Flexible(
                  child: Text(
                    l10n.screenAccountLanguageLabel,
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                      color: ShipperColors.textPrimary,
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                LanguageSwitcherPill(
                  onPressed: localeController.toggleLocale,
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),
          OutlinedButton(
            onPressed: () {
              sessionController.resetSession();
              context.go('/login');
            },
            style: OutlinedButton.styleFrom(
              minimumSize: const Size(double.infinity, ShipperSizes.ctaHeight),
              side: const BorderSide(
                color: ShipperColors.error,
                width: 1.2,
              ),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(ShipperRadii.button),
              ),
            ),
            child: Text(
              l10n.screenAccountSignOutBtn,
              style: const TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 15,
                fontWeight: FontWeight.w700,
                color: ShipperColors.error,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _TabScaffoldContainer extends StatelessWidget {
  const _TabScaffoldContainer({
    required this.title,
    required this.child,
  });

  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final horizontalPadding = constraints.maxWidth < 360 ? 16.0 : 20.0;
        return SingleChildScrollView(
          padding: EdgeInsetsDirectional.fromSTEB(
            horizontalPadding,
            18,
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
                  Text(
                    title,
                    style: Theme.of(context).textTheme.headlineSmall,
                  ),
                  const SizedBox(height: 18),
                  child,
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class _EmptySectionCard extends StatelessWidget {
  const _EmptySectionCard({
    required this.iconName,
    required this.title,
    required this.subtitle,
    this.matchTextDirection = false,
  });

  final AppIconName iconName;
  final String title;
  final String subtitle;
  final bool matchTextDirection;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: 20,
        vertical: 28,
      ),
      decoration: BoxDecoration(
        color: ShipperColors.surface,
        borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
        border: Border.all(
          color: ShipperColors.borderSubtle,
          width: 1.2,
        ),
      ),
      child: Column(
        children: [
          AppIcon(
            iconName,
            size: AppIconSize.xxl,
            color: ShipperColors.placeholder,
            matchTextDirection: matchTextDirection,
          ),
          const SizedBox(height: 14),
          Text(
            title,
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
            subtitle,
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
    );
  }
}
