import 'package:material_ui/material_ui.dart';
import 'package:url_launcher/url_launcher.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';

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
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(l10n.screenRegisterSupportLaunchFailed)),
        );
      }
    } catch (_) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(l10n.screenRegisterSupportLaunchFailed)),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            const Expanded(
              child: Divider(
                color: ShipperColors.borderSubtle,
                thickness: 1,
              ),
            ),
            Padding(
              padding: const EdgeInsetsDirectional.symmetric(horizontal: 12),
              child: Text(
                l10n.screenRegisterSupportDivider,
                style: const TextStyle(
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 12.5,
                  fontWeight: FontWeight.w500,
                  color: ShipperColors.textSecondary,
                ),
              ),
            ),
            const Expanded(
              child: Divider(
                color: ShipperColors.borderSubtle,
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
                  iconColor: ShipperColors.primary,
                  badgeColor: ShipperColors.tollFreeBadgeBg,
                  label: l10n.screenRegisterSupportTollFree,
                  onTap: () => _launchSupportUri(context, _tollFreeUri),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _SupportCard(
                  iconName: AppIconName.whatsapp,
                  iconColor: ShipperColors.whatsappGreen,
                  badgeColor: ShipperColors.whatsappBadgeBg,
                  label: l10n.screenRegisterSupportWhatsapp,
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
                  borderRadius: BorderRadius.circular(ShipperRadii.badge),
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
                  fontFamily: ShipperTheme.fontFamily,
                  fontSize: 13.5,
                  fontWeight: FontWeight.w600,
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
