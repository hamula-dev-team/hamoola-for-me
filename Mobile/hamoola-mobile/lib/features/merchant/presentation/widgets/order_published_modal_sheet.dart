import 'package:flutter/material.dart';
import 'package:flutter_application/core/theme/app_typography.dart';

import '../../../../core/constants/app_strings.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../../core/widgets/buttons/hamula_button.dart';

/// Modal sheet showing successful publication of transport order
class OrderPublishedModalSheet extends StatelessWidget {
  final String orderId;
  final String routeSummary;
  final String? targetDescription;
  final VoidCallback onReturnHome;
  final VoidCallback onViewOffers;

  const OrderPublishedModalSheet({
    super.key,
    required this.orderId,
    required this.routeSummary,
    this.targetDescription,
    required this.onReturnHome,
    required this.onViewOffers,
  });

  static Future<void> show(
    BuildContext context, {
    required String orderId,
    required String routeSummary,
    String? targetDescription,
    required VoidCallback onReturnHome,
    required VoidCallback onViewOffers,
  }) {
    return showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => OrderPublishedModalSheet(
        orderId: orderId,
        routeSummary: routeSummary,
        targetDescription: targetDescription,
        onReturnHome: () {
          Navigator.of(ctx).pop();
          onReturnHome();
        },
        onViewOffers: () {
          Navigator.of(ctx).pop();
          onViewOffers();
        },
      ),
    );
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
            // Drag Handle
            Center(
              child: Container(
                width: 44,
                height: 4,
                decoration: BoxDecoration(
                  color: isDark
                      ? Colors.white.withValues(alpha: 0.2)
                      : AppColors.borderLightInput,
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
            const SizedBox(height: 20),

            // Success Badge Icon
            Center(
              child: Container(
                width: 68,
                height: 68,
                decoration: BoxDecoration(
                  color: AppColors.success.withValues(alpha: 0.15),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.check_circle_rounded,
                  color: AppColors.success,
                  size: 42,
                ),
              ),
            ),
            const SizedBox(height: 16),

            // Title
            Text(
              AppStrings.orderPublishedSuccessTitle,
              textAlign: TextAlign.center,
              style: AppTypography.cairo(
                fontSize: 18,
                fontWeight: FontWeight.w800,
                color: isDark ? AppColors.textWhite : Theme.of(context).colorScheme.onSurface,
              ),
            ),
            const SizedBox(height: 8),

            // Order Code & Route Info
            Center(
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                decoration: BoxDecoration(
                  color: isDark
                      ? const Color(0x661E293B)
                      : AppColors.statusNeutralBg,
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      '${AppStrings.orderNumberTag} $orderId',
                      style: AppTypography.cairo(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w700,
                        color: AppColors.primaryGold,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      '•  $routeSummary',
                      style: AppTypography.cairo(
                        fontSize: 12,
                        color: isDark ? Theme.of(context).colorScheme.onSurfaceVariant : Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            if (targetDescription != null && targetDescription!.isNotEmpty) ...[
              const SizedBox(height: 10),
              Center(
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
                  decoration: BoxDecoration(
                    color: AppColors.infoBg,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AppColors.infoBorder),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(Icons.send_rounded, size: 13, color: AppColors.info),
                      const SizedBox(width: 6),
                      Text(
                        'نُشر إلى: $targetDescription',
                        style: AppTypography.cairo(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w700,
                          color: AppColors.infoText,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
            const SizedBox(height: 24),

            // Primary Action: عرض الطلب
            HamulaButton(
              label: 'عرض الطلب',
              onPressed: onViewOffers,
              variant: HamulaButtonVariant.primary,
              size: HamulaButtonSize.lg,
              icon: const Icon(Icons.assignment_outlined, size: 18),
            ),
            const SizedBox(height: 10),

            // Secondary Action: Return Home
            HamulaButton(
              label: AppStrings.returnHomeBtn,
              onPressed: onReturnHome,
              variant: HamulaButtonVariant.outlined,
              size: HamulaButtonSize.md,
            ),
          ],
        ),
      ),
    );
  }
}
