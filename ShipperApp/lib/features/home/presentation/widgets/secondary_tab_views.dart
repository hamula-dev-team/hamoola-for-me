import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';

export 'account_tab_view.dart';

/// My Shipments tab placeholder view.
class MyShipmentsTabView extends StatelessWidget {
  const MyShipmentsTabView({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return _TabScaffoldContainer(
      title: l10n.screenHomeShellNavShipments,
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
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    final onPrimary = Theme.of(context).colorScheme.onPrimary;
    return _TabScaffoldContainer(
      title: l10n.screenHomeShellNavWallet,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsetsDirectional.all(18),
            decoration: BoxDecoration(
              color: sem.primary,
              borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  l10n.screenWalletBalanceLabel,
                  style: TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 13,
                    fontWeight: FontWeight.w500,
                    color: onPrimary.withValues(alpha: 0.78),
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  l10n.screenWalletBalanceZero,
                  style: TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 22,
                    fontWeight: FontWeight.w700,
                    color: onPrimary,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          _EmptySectionCard(
            iconName: AppIconName.walletNav,
            title: l10n.screenHomeShellNavWallet,
            subtitle: l10n.screenWalletEmptySubtitle,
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
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: 20,
        vertical: 28,
      ),
      decoration: BoxDecoration(
        color: sem.surface,
        borderRadius: BorderRadius.circular(ShipperRadii.supportCard),
        border: Border.all(
          color: sem.borderSubtle,
          width: 1.2,
        ),
      ),
      child: Column(
        children: [
          AppIcon(
            iconName,
            size: AppIconSize.xxl,
            color: sem.textMuted,
            matchTextDirection: matchTextDirection,
          ),
          const SizedBox(height: 14),
          Text(
            title,
            textAlign: TextAlign.center,
            style: TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 15,
              fontWeight: FontWeight.w700,
              color: sem.textPrimary,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            subtitle,
            textAlign: TextAlign.center,
            style: TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 13,
              fontWeight: FontWeight.w400,
              color: sem.textSecondary,
              height: 1.45,
            ),
          ),
        ],
      ),
    );
  }
}
