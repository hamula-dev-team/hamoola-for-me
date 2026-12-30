import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import 'package:driver_app/core/icons/app_icon.dart';
import 'package:driver_app/core/icons/app_icon_name.dart';
import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/shared/widgets/system_message_dialog.dart';

/// Bottom customer support section with toll-free phone and WhatsApp cards.
class SupportSection extends StatelessWidget {
  const SupportSection({super.key});

  static final Uri _tollFreeUri = Uri(scheme: 'tel', path: '8000000');
  static final Uri _whatsappUri = Uri.parse('https://wa.me/967770000000');

  Future<void> _launchSupportUri(BuildContext context, Uri uri) async {
    final l10n = context.l10n;
    try {
      final launched = await launchUrl(
        uri,
        mode: LaunchMode.externalApplication,
      );
      if (!launched && context.mounted) {
        await showDriverSystemErrorDialog(
          context,
          message: l10n.screenLoginSupportLaunchFailed,
        );
      }
    } catch (_) {
      if (context.mounted) {
        await showDriverSystemErrorDialog(
          context,
          message: l10n.screenLoginSupportLaunchFailed,
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final sem = Theme.of(context).extension<HamoulaDriverSemanticTheme>() ??
        HamoulaDriverSemanticTheme.light;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Divider(
                color: sem.borderSubtle,
                thickness: 1,
              ),
            ),
            Padding(
              padding: const EdgeInsetsDirectional.symmetric(horizontal: 12),
              child: Text(
                l10n.screenLoginSupportDivider,
                style: TextStyle(
                  fontFamily: DriverTheme.fontFamily,
                  fontSize: 12.5,
                  fontWeight: FontWeight.w500,
                  color: sem.textSecondary,
                ),
              ),
            ),
            Expanded(
              child: Divider(
                color: sem.borderSubtle,
                thickness: 1,
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Expanded(
                child: _SupportCard(
                  iconName: AppIconName.phoneTollFree,
                  iconColor: DriverColors.navy,
                  badgeColor: DriverColors.tollFreeBadgeBg,
                  label: l10n.screenLoginSupportTollFree,
                  onTap: () => _launchSupportUri(context, _tollFreeUri),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _SupportCard(
                  iconName: AppIconName.whatsapp,
                  iconColor: DriverColors.whatsappGreen,
                  badgeColor: DriverColors.whatsappBadgeBg,
                  label: l10n.screenLoginSupportWhatsapp,
                  onTap: () => _launchSupportUri(context, _whatsappUri),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _SupportCard extends StatelessWidget {
  const _SupportCard({
    required this.iconName,
    required this.iconColor,
    required this.badgeColor,
    required this.label,
    required this.onTap,
  });

  final AppIconName iconName;
  final Color iconColor;
  final Color badgeColor;
  final String label;
  final VoidCallback onTap;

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
            vertical: 14,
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
                ),
              ),
              const SizedBox(height: 10),
              Text(
                label,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontFamily: DriverTheme.fontFamily,
                  fontSize: 13.5,
                  fontWeight: FontWeight.w600,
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
