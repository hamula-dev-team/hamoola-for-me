import 'dart:async';

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/icons/app_icon.dart';
import 'package:driver_app/core/icons/app_icon_name.dart';
import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/shared/widgets/language_switcher_pill.dart';

/// My Trips tab placeholder view.
class MyTripsTabView extends StatelessWidget {
  const MyTripsTabView({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return _TabScaffoldContainer(
      title: l10n.navTabTrips,
      child: _EmptySectionCard(
        iconName: AppIconName.truckNav,
        title: l10n.screenHomeEmptyTitle,
        subtitle: l10n.screenTripsEmptySubtitle,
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
              color: DriverColors.navy,
              borderRadius: BorderRadius.circular(DriverRadii.supportCard),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  l10n.screenWalletBalanceLabel,
                  style: const TextStyle(
                    fontFamily: DriverTheme.fontFamily,
                    fontSize: 13,
                    fontWeight: FontWeight.w500,
                    color: Colors.white70,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  l10n.screenWalletBalanceZero,
                  style: const TextStyle(
                    fontFamily: DriverTheme.fontFamily,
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

/// My Account tab view featuring driver status, live language toggle, and sign out.
class AccountTabView extends StatelessWidget {
  const AccountTabView({
    super.key,
    required this.localeController,
    required this.sessionController,
  });

  final LocaleController localeController;
  final DriverSessionController sessionController;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final driverName = sessionController.driverName?.trim().isNotEmpty == true
        ? sessionController.driverName!.trim()
        : l10n.screenHomeDefaultDriverName;

    final statusLabel = switch (sessionController.accountStatus) {
      DriverAccountStatus.unverified => l10n.screenAccountStatusUnverified,
      DriverAccountStatus.underReview => l10n.screenAccountStatusUnderReview,
      DriverAccountStatus.active => l10n.screenAccountStatusActive,
    };

    return _TabScaffoldContainer(
      title: l10n.navTabAccount,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsetsDirectional.all(16),
            decoration: BoxDecoration(
              color: DriverColors.surface,
              borderRadius: BorderRadius.circular(DriverRadii.supportCard),
              border: Border.all(
                color: DriverColors.borderSubtle,
                width: 1.2,
              ),
            ),
            child: Row(
              children: [
                Container(
                  width: 48,
                  height: 48,
                  decoration: const BoxDecoration(
                    color: DriverColors.orangeBadgeBg,
                    shape: BoxShape.circle,
                  ),
                  alignment: AlignmentDirectional.center,
                  child: const AppIcon(
                    AppIconName.accountNav,
                    size: AppIconSize.lg,
                    color: DriverColors.primary,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        driverName,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontFamily: DriverTheme.fontFamily,
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                          color: DriverColors.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '${l10n.screenAccountStatusLabel}: $statusLabel',
                        style: const TextStyle(
                          fontFamily: DriverTheme.fontFamily,
                          fontSize: 13,
                          fontWeight: FontWeight.w500,
                          color: DriverColors.textSecondary,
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
              color: DriverColors.surface,
              borderRadius: BorderRadius.circular(DriverRadii.supportCard),
              border: Border.all(
                color: DriverColors.borderSubtle,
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
                      fontFamily: DriverTheme.fontFamily,
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                      color: DriverColors.textPrimary,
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
              unawaited(sessionController.signOut());
              context.go('/login');
            },
            style: OutlinedButton.styleFrom(
              minimumSize: const Size(double.infinity, DriverSizes.ctaHeight),
              side: const BorderSide(
                color: DriverColors.error,
                width: 1.2,
              ),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(DriverRadii.button),
              ),
            ),
            child: Text(
              l10n.screenAccountSignOutBtn,
              style: const TextStyle(
                fontFamily: DriverTheme.fontFamily,
                fontSize: 15,
                fontWeight: FontWeight.w700,
                color: DriverColors.error,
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
                maxWidth: DriverSizes.maxContentWidth,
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
        color: DriverColors.surface,
        borderRadius: BorderRadius.circular(DriverRadii.supportCard),
        border: Border.all(
          color: DriverColors.borderSubtle,
          width: 1.2,
        ),
      ),
      child: Column(
        children: [
          AppIcon(
            iconName,
            size: AppIconSize.xxl,
            color: DriverColors.placeholder,
            matchTextDirection: matchTextDirection,
          ),
          const SizedBox(height: 14),
          Text(
            title,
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
            subtitle,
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
    );
  }
}
