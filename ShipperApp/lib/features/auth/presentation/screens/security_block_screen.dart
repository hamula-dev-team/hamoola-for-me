import 'dart:async';

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/l10n/locale_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/auth/presentation/widgets/auth_header_row.dart';

/// Unified security-block screen shown when login is blocked by lock, ban, suspension, revocation, or deletion.
class SecurityBlockScreen extends StatefulWidget {
  const SecurityBlockScreen({
    super.key,
    required this.localeController,
    required this.reason,
    this.minutes = 0,
  });

  final LocaleController localeController;
  final String reason;
  final int minutes;

  @override
  State<SecurityBlockScreen> createState() => _SecurityBlockScreenState();
}

class _SecurityBlockScreenState extends State<SecurityBlockScreen> {
  late DateTime? _unlockAt;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    if (widget.reason == 'locked' && widget.minutes > 0) {
      _unlockAt = DateTime.now().add(Duration(minutes: widget.minutes));
      _timer = Timer.periodic(const Duration(seconds: 1), (_) {
        if (!mounted) return;
        final remaining = _remainingSeconds();
        setState(() {});
        if (remaining <= 0) {
          _timer?.cancel();
        }
      });
    } else {
      _unlockAt = null;
    }
  }

  int _remainingSeconds() {
    final target = _unlockAt;
    if (target == null) return 0;
    final diff = target.difference(DateTime.now()).inSeconds;
    return diff > 0 ? diff : 0;
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    final onPrimary = Theme.of(context).colorScheme.onPrimary;
    final (title, subtitle) = switch (widget.reason) {
      'banned' => (
          l10n.screenSecurityBlockBannedTitle,
          l10n.screenSecurityBlockBannedSubtitle,
        ),
      'suspended' => (
          l10n.screenSecurityBlockSuspendedTitle,
          l10n.screenSecurityBlockSuspendedSubtitle,
        ),
      'revoked' => (
          l10n.screenSecurityBlockRevokedTitle,
          l10n.screenSecurityBlockRevokedSubtitle,
        ),
      'deleted' => (
          l10n.screenSecurityBlockDeletedTitle,
          l10n.screenSecurityBlockDeletedSubtitle,
        ),
      'pending_deletion' => (
          l10n.screenPendingDeletionTitle,
          l10n.screenPendingDeletionSubtitle,
        ),
      _ => (
          l10n.screenSecurityBlockLockedTitle,
          l10n.screenSecurityBlockLockedSubtitle,
        ),
    };

    final secs = _remainingSeconds();
    final remainingMinutes = secs > 0 ? (secs / 60).ceil() : 0;

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) {
          context.go('/login');
        }
      },
      child: Scaffold(
        backgroundColor: sem.canvas,
        body: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsetsDirectional.symmetric(
              horizontal: 20,
              vertical: 16,
            ),
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(
                  maxWidth: ShipperSizes.maxContentWidth,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    AuthHeaderRow(
                      brandName: l10n.appBrandName,
                      onToggleLocale: widget.localeController.toggleLocale,
                    ),
                    const SizedBox(height: 32),
                    Align(
                      alignment: AlignmentDirectional.centerStart,
                      child: Container(
                        width: 56,
                        height: 56,
                        decoration: BoxDecoration(
                          color: sem.warningBg,
                          borderRadius: BorderRadius.circular(16),
                        ),
                        child: Center(
                          child: AppIcon(
                            AppIconName.shieldAlert,
                            size: AppIconSize.lg,
                            color: sem.copper,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 20),
                    Text(
                      title,
                      style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                            fontWeight: FontWeight.w800,
                            color: sem.textPrimary,
                          ),
                    ),
                    const SizedBox(height: 10),
                    Text(
                      subtitle,
                      style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                            color: sem.textSecondary,
                            height: 1.5,
                          ),
                    ),
                    if (widget.reason == 'locked' && remainingMinutes > 0) ...[
                      const SizedBox(height: 16),
                      Container(
                        padding: const EdgeInsetsDirectional.all(14),
                        decoration: BoxDecoration(
                          color: sem.warningBg,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: sem.copper.withValues(alpha: 0.4),
                          ),
                        ),
                        child: Text(
                          l10n.screenSecurityBlockLockedCountdown(
                            remainingMinutes,
                          ),
                          style: TextStyle(
                            fontWeight: FontWeight.w700,
                            color: sem.warning,
                          ),
                        ),
                      ),
                    ],
                    const SizedBox(height: 28),
                    if (widget.reason == 'locked') ...[
                      SizedBox(
                        height: ShipperSizes.ctaHeight,
                        child: ElevatedButton(
                          onPressed: () => context.push('/password-reset'),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: sem.primary,
                            foregroundColor: onPrimary,
                            shape: RoundedRectangleBorder(
                              borderRadius:
                                  BorderRadius.circular(ShipperRadii.button),
                            ),
                          ),
                          child: Text(l10n.screenSecurityBlockForgotPassword),
                        ),
                      ),
                      const SizedBox(height: 12),
                    ],
                    if (widget.reason == 'deleted') ...[
                      SizedBox(
                        height: ShipperSizes.ctaHeight,
                        child: ElevatedButton(
                          onPressed: () => context.go('/register'),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: sem.primary,
                            foregroundColor: onPrimary,
                            shape: RoundedRectangleBorder(
                              borderRadius:
                                  BorderRadius.circular(ShipperRadii.button),
                            ),
                          ),
                          child: Text(l10n.screenSecurityBlockCreateAccount),
                        ),
                      ),
                      const SizedBox(height: 12),
                    ],
                    SizedBox(
                      height: ShipperSizes.ctaHeight,
                      child: OutlinedButton(
                        onPressed: () => context.go('/login'),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: sem.textPrimary,
                          side: BorderSide(
                            color: sem.borderDefault,
                          ),
                          shape: RoundedRectangleBorder(
                            borderRadius:
                                BorderRadius.circular(ShipperRadii.button),
                          ),
                        ),
                        child: Text(l10n.screenSecurityBlockBackToLogin),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
