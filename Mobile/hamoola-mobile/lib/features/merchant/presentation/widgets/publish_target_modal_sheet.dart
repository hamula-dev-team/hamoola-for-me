import 'package:material_ui/material_ui.dart';
import 'package:flutter_application/core/theme/app_typography.dart';

import '../../../../core/constants/app_strings.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../domain/models/transport_order_draft.dart';

/// Modal sheet for selecting the publishing target audience (Image 3)
class PublishTargetModalSheet extends StatefulWidget {
  final PublishTarget initialTarget;
  final ValueChanged<PublishTarget> onConfirmTarget;

  const PublishTargetModalSheet({
    super.key,
    this.initialTarget = PublishTarget.allDrivers,
    required this.onConfirmTarget,
  });

  static Future<PublishTarget?> show(
    BuildContext context, {
    PublishTarget initialTarget = PublishTarget.allDrivers,
  }) {
    return showModalBottomSheet<PublishTarget>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => PublishTargetModalSheet(
        initialTarget: initialTarget,
        onConfirmTarget: (target) {
          Navigator.of(ctx).pop(target);
        },
      ),
    );
  }

  @override
  State<PublishTargetModalSheet> createState() =>
      _PublishTargetModalSheetState();
}

class _PublishTargetModalSheetState extends State<PublishTargetModalSheet> {
  late PublishTarget _selectedTarget;

  @override
  void initState() {
    super.initState();
    _selectedTarget = widget.initialTarget;
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Directionality(
      textDirection: TextDirection.rtl,
      child: Container(
        decoration: BoxDecoration(
          color: isDark ? AppColors.navyDark : Colors.white,
          borderRadius: const BorderRadius.vertical(
            top: Radius.circular(AppDimensions.radiusXl),
          ),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.3),
              blurRadius: 24,
              offset: const Offset(0, -6),
            ),
          ],
        ),
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Top Row: Close (X) button & Drag handle
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                IconButton(
                  icon: const Icon(Icons.close_rounded, size: 22.0),
                  color: isDark
                      ? AppColors.textWhite
                      : Theme.of(context).colorScheme.onSurfaceVariant,
                  onPressed: () => Navigator.of(context).pop(),
                  tooltip: AppStrings.cancelBtn,
                ),
                Container(
                  width: 44,
                  height: 4,
                  decoration: BoxDecoration(
                    color: isDark
                        ? Colors.white.withValues(alpha: 0.2)
                        : AppColors.borderLightInput,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
                const SizedBox(width: 44), // Balanced placeholder
              ],
            ),
            const SizedBox(height: 10),

            // Header Icon Badge (Orange Send Icon)
            Center(
              child: Container(
                width: 52,
                height: 52,
                decoration: BoxDecoration(
                  color: AppColors.brandOrangeLight,
                  shape: BoxShape.circle,
                  border: Border.all(color: AppColors.brandOrangeBorder),
                ),
                child: const Icon(
                  Icons.send_rounded,
                  color: AppColors.brandOrangePressed,
                  size: 26,
                ),
              ),
            ),
            const SizedBox(height: 12),

            // Title
            Text(
              AppStrings.publishTargetTitle,
              textAlign: TextAlign.center,
              style: AppTypography.cairo(
                fontSize: 18,
                fontWeight: FontWeight.w800,
                color: isDark ? AppColors.textWhite : AppColors.navyDark,
              ),
            ),
            const SizedBox(height: 4),

            // Subtitle
            Text(
              AppStrings.publishTargetSubtitle,
              textAlign: TextAlign.center,
              style: AppTypography.cairo(
                fontSize: 12,
                color: isDark
                    ? Theme.of(context).colorScheme.onSurfaceVariant
                    : Theme.of(context).colorScheme.onSurfaceVariant,
              ),
            ),
            const SizedBox(height: 20),

            // 2 Target Options (Cards with Radio Selection)
            _buildTargetOptionCard(
              target: PublishTarget.allDrivers,
              title: AppStrings.targetAllDrivers,
              subtitle: 'نشر الطلب على جميع السائقين المعتمدين في منطقتك.',
              icon: Icons.sports_motorsports_rounded,
              isDark: isDark,
            ),
            const SizedBox(height: 10),

            _buildTargetOptionCard(
              target: PublishTarget.specificDriver,
              title: AppStrings.targetSpecificDriver,
              subtitle: 'اختيار سائق معين من قائمة السائقين المعتمدين.',
              icon: Icons.person_search_rounded,
              isDark: isDark,
            ),
            const SizedBox(height: 24),

            // Continue Button (زر متابعة)
            ElevatedButton(
              onPressed: () => widget.onConfirmTarget(_selectedTarget),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primaryGold,
                foregroundColor: AppColors.navyDark,
                padding: const EdgeInsets.symmetric(vertical: 13.0),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12.0),
                ),
                elevation: 0,
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.arrow_back_rounded, size: 18),
                  const SizedBox(width: 8),
                  Text(
                    'متابعة',
                    style: AppTypography.cairo(
                      fontSize: 14.5,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTargetOptionCard({
    required PublishTarget target,
    required String title,
    required String subtitle,
    required IconData icon,
    required bool isDark,
  }) {
    final isSelected = _selectedTarget == target;

    return InkWell(
      onTap: () => setState(() => _selectedTarget = target),
      borderRadius: BorderRadius.circular(12.0),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14.0, vertical: 12.0),
        decoration: BoxDecoration(
          color: isSelected
              ? (isDark ? AppColors.navyMedium : AppColors.goldLighter)
              : (isDark ? AppColors.navyMedium : Colors.white),
          borderRadius: BorderRadius.circular(12.0),
          border: Border.all(
            color: isSelected
                ? AppColors.primaryGold
                : (isDark
                      ? Colors.white.withValues(alpha: 0.08)
                      : AppColors.borderLight),
            width: isSelected ? 1.5 : 1.0,
          ),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.02),
              blurRadius: 4.0,
              offset: const Offset(0, 1),
            ),
          ],
        ),
        child: Row(
          children: [
            // Radio Circle
            Container(
              width: 20.0,
              height: 20.0,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(
                  color: isSelected
                      ? AppColors.primaryGold
                      : Theme.of(context).colorScheme.onSurfaceVariant,
                  width: isSelected ? 5.5 : 1.5,
                ),
                color: Colors.white,
              ),
            ),
            const SizedBox(width: 12.0),

            // Content Column
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: AppTypography.cairo(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w800,
                      color: isDark ? AppColors.textWhite : AppColors.navyDark,
                    ),
                  ),
                  const SizedBox(height: 2.0),
                  Text(
                    subtitle,
                    style: AppTypography.cairo(
                      fontSize: 11.0,
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 10.0),

            // Icon Badge
            Container(
              width: 38.0,
              height: 38.0,
              decoration: BoxDecoration(
                color: isSelected
                    ? AppColors.goldLight
                    : (isDark ? AppColors.navyDark : AppColors.statusNeutralBg),
                shape: BoxShape.circle,
              ),
              child: Icon(
                icon,
                size: 20.0,
                color: isSelected
                    ? AppColors.brandOrangeText
                    : Theme.of(context).colorScheme.onSurfaceVariant,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
