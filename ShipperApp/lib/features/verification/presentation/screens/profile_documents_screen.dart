import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/network/auth_http_client.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/verification/domain/verification_models.dart';
import 'package:shipper_app/l10n/generated/app_localizations.dart';
import 'package:shipper_app/shared/widgets/system_message_dialog.dart';

/// Displays verified/pending Shipper documents and routes to renewal or business upgrade.
class ProfileDocumentsScreen extends StatefulWidget {
  const ProfileDocumentsScreen({
    super.key,
    required this.sessionController,
  });

  final ShipperSessionController sessionController;

  @override
  State<ProfileDocumentsScreen> createState() => _ProfileDocumentsScreenState();
}

class _ProfileDocumentsScreenState extends State<ProfileDocumentsScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      if (!mounted) return;
      try {
        await widget.sessionController.syncCurrentUserProfile(
          rethrowNetworkError: true,
        );
      } on TransientNetworkException {
        if (!mounted) return;
        await showShipperDataFetchErrorDialog(context);
      }
    });
  }

  ({String label, Color fg, Color bg})? _resolveConciseBadge(
    AppLocalizations l10n,
    HamoulaSemanticTheme sem,
    VerificationSectionStatus? section, {
    ShipperAccountStatus? fallbackAccountStatus,
  }) {
    if (section != null) {
      if (section.isRejected) {
        return (
          label: l10n.screenProfileDocsStatusRejected,
          fg: sem.danger,
          bg: sem.dangerBg,
        );
      }
      if (section.isApproved) {
        if (section.isExpired) {
          return (
            label: l10n.screenProfileDocsStatusExpired,
            fg: sem.danger,
            bg: sem.dangerBg,
          );
        }
        if (section.isExpiringSoon) {
          return (
            label: l10n.screenProfileDocsStatusExpiringSoon,
            fg: sem.warning,
            bg: sem.warningBg,
          );
        }
        return (
          label: l10n.screenProfileDocsStatusVerified,
          fg: sem.success,
          bg: sem.successBg,
        );
      }
      return null;
    }

    if (fallbackAccountStatus == ShipperAccountStatus.active) {
      return (
        label: l10n.screenProfileDocsStatusVerified,
        fg: sem.success,
        bg: sem.successBg,
      );
    }
    if (fallbackAccountStatus == ShipperAccountStatus.rejected) {
      return (
        label: l10n.screenProfileDocsStatusRejected,
        fg: sem.danger,
        bg: sem.dangerBg,
      );
    }
    return null;
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    final sessionController = widget.sessionController;
    return ListenableBuilder(
      listenable: sessionController,
      builder: (context, _) {
        final status = sessionController.accountStatus;
        final isVerified = status == ShipperAccountStatus.active;
        final pidSec = sessionController.sectionStatusFor('PERSONAL_ID');
        final cmpSec = sessionController.sectionStatusFor('COMPANY_DOCS');

        final pidBadge = _resolveConciseBadge(
          l10n,
          sem,
          pidSec,
          fallbackAccountStatus: status,
        );
        final cmpBadge = _resolveConciseBadge(l10n, sem, cmpSec);

        final bool showPidUpdateBtn = pidSec != null
            ? pidSec.showUpdateButton
            : false;
        final String? pidActionLabel = (!isVerified &&
                (pidSec == null || pidSec.status == 'NOT_SUBMITTED'))
            ? l10n.screenHomeUnverifiedBtn
            : (showPidUpdateBtn ? l10n.screenProfileDocsUpdateBtn : null);

        final bool cmpNotSubmitted =
            cmpSec == null || cmpSec.status == 'NOT_SUBMITTED';
        final String? cmpActionLabel = (!sessionController.isBusinessShipper &&
                cmpNotSubmitted)
            ? l10n.screenAccountUpgradeBusinessTitle
            : (cmpSec != null && cmpSec.showUpdateButton
                ? l10n.screenProfileDocsUpdateBtn
                : null);

        return Scaffold(
          backgroundColor: sem.canvas,
          appBar: AppBar(title: Text(l10n.screenProfileDocsTitle)),
          body: ListView(
            padding: const EdgeInsetsDirectional.all(16),
            children: [
              _DocumentStatusCard(
                icon: AppIconName.idCard,
                title: l10n.screenProfileDocsPersonalIdTitle,
                badgeLabel: pidBadge?.label,
                badgeColor: pidBadge?.fg,
                badgeBgColor: pidBadge?.bg,
                actionLabel: pidActionLabel,
                onTap: () => context.push('/verify-identity'),
              ),
              const SizedBox(height: 12),
              if (isVerified)
                _DocumentStatusCard(
                  icon: AppIconName.shieldCheck,
                  title: l10n.screenProfileDocsCompanyTitle,
                  badgeLabel: cmpBadge?.label,
                  badgeColor: cmpBadge?.fg,
                  badgeBgColor: cmpBadge?.bg,
                  actionLabel: cmpActionLabel,
                  onTap: () => context.push('/upgrade-business'),
                )
              else
                Container(
                  padding: const EdgeInsetsDirectional.all(14),
                  decoration: BoxDecoration(
                    color: sem.surface,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: sem.borderSubtle),
                  ),
                  child: Text(
                    l10n.screenProfileDocsUpgradeHint,
                    style: TextStyle(color: sem.textSecondary),
                  ),
                ),
            ],
          ),
        );
      },
    );
  }
}

class _DocumentStatusCard extends StatelessWidget {
  const _DocumentStatusCard({
    required this.icon,
    required this.title,
    this.badgeLabel,
    this.badgeColor,
    this.badgeBgColor,
    this.actionLabel,
    required this.onTap,
  });

  final AppIconName icon;
  final String title;
  final String? badgeLabel;
  final Color? badgeColor;
  final Color? badgeBgColor;
  final String? actionLabel;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsetsDirectional.all(16),
        decoration: BoxDecoration(
          color: sem.surface,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: sem.borderSubtle),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                AppIcon(icon, size: AppIconSize.lg, color: sem.primary),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    title,
                    style: const TextStyle(
                      fontSize: 15.5,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                if (badgeLabel != null)
                  Container(
                    padding: const EdgeInsetsDirectional.symmetric(
                      horizontal: 10,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: badgeBgColor ?? sem.infoBg,
                      borderRadius: BorderRadius.circular(ShipperRadii.pill),
                    ),
                    child: Text(
                      badgeLabel!,
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                        color: badgeColor ?? sem.primary,
                      ),
                    ),
                  ),
              ],
            ),
            if (actionLabel != null) ...[
              const SizedBox(height: 12),
              OutlinedButton(onPressed: onTap, child: Text(actionLabel!)),
            ],
          ],
        ),
      ),
    );
  }
}
