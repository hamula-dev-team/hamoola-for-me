import 'package:material_ui/material_ui.dart';
import 'package:flutter_application/core/theme/app_typography.dart';

import '../../../../core/theme/app_colors.dart';

enum MerchantStatVariant { blue, gold, warning }

class MerchantStatCard extends StatelessWidget {
  final String title;
  final String count;
  final IconData icon;
  final MerchantStatVariant variant;
  final String? badgeText;
  final bool showDot;
  final VoidCallback? onTap;

  const MerchantStatCard({
    super.key,
    required this.title,
    required this.count,
    required this.icon,
    this.variant = MerchantStatVariant.gold,
    this.badgeText,
    this.showDot = false,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    Color iconBgColor;
    Color iconColor;
    Color numberColor = isDark
        ? AppColors.textWhite
        : Theme.of(context).colorScheme.onSurface;

    switch (variant) {
      case MerchantStatVariant.blue:
        iconBgColor = AppColors.info.withValues(alpha: 0.18);
        iconColor = AppColors.info;
        break;
      case MerchantStatVariant.gold:
        iconBgColor = AppColors.brandOrangeSoftFill;
        iconColor = AppColors.primaryGold;
        numberColor = AppColors.primaryGold;
        break;
      case MerchantStatVariant.warning:
        iconBgColor = const Color(0x33D97706);
        iconColor = AppColors.goldDark;
        numberColor = AppColors.goldDark;
        break;
    }

    final cardBg = isDark ? const Color(0xB21E293B) : Colors.white;

    final borderColor = isDark
        ? Colors.white.withValues(alpha: 0.08)
        : AppColors.borderLight;

    return Expanded(
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(13.0),
          child: Container(
            padding: const EdgeInsets.symmetric(
              horizontal: 8.0,
              vertical: 10.0,
            ),
            decoration: BoxDecoration(
              color: cardBg,
              borderRadius: BorderRadius.circular(13.0),
              border: Border.all(color: borderColor),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: isDark ? 0.2 : 0.04),
                  blurRadius: 10,
                  offset: const Offset(0, 3),
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    Container(
                      width: 26.0,
                      height: 26.0,
                      decoration: BoxDecoration(
                        color: iconBgColor,
                        borderRadius: BorderRadius.circular(7.0),
                      ),
                      child: Icon(icon, size: 15.0, color: iconColor),
                    ),
                    if (badgeText != null)
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 4.0,
                          vertical: 1.0,
                        ),
                        decoration: BoxDecoration(
                          color: variant == MerchantStatVariant.blue
                              ? AppColors.successBg
                              : AppColors.brandOrangeSoftShadow,
                          borderRadius: BorderRadius.circular(4.0),
                          border: variant == MerchantStatVariant.gold
                              ? Border.all(
                                  color: AppColors.primaryGold.withValues(
                                    alpha: 0.35,
                                  ),
                                )
                              : null,
                        ),
                        child: Text(
                          badgeText!,
                          style: AppTypography.cairo(
                            fontSize: 8.5,
                            fontWeight: FontWeight.w800,
                            color: variant == MerchantStatVariant.blue
                                ? AppColors.success
                                : AppColors.primaryGold,
                          ),
                        ),
                      )
                    else if (showDot)
                      Container(
                        width: 7.0,
                        height: 7.0,
                        decoration: const BoxDecoration(
                          color: AppColors.primaryGold,
                          shape: BoxShape.circle,
                          boxShadow: [
                            BoxShadow(
                              color: AppColors.primaryGold,
                              blurRadius: 5.0,
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 8.0),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      count,
                      style: AppTypography.cairo(
                        fontSize: 18.0,
                        fontWeight: FontWeight.w900,
                        color: numberColor,
                        height: 1.1,
                      ),
                    ),
                    const SizedBox(height: 2.0),
                    Text(
                      title,
                      style: AppTypography.cairo(
                        fontSize: 10.0,
                        fontWeight: FontWeight.w700,
                        color: isDark
                            ? Theme.of(context).colorScheme.onSurfaceVariant
                            : Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
