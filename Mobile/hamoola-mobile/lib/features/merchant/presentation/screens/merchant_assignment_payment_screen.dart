import 'package:material_ui/material_ui.dart';
import 'package:flutter_application/core/theme/app_typography.dart';

import '../../../../core/theme/app_colors.dart';
import '../../domain/models/driver_offer.dart';

/// Payment and assignment remain unavailable until their backend APIs exist.
class MerchantAssignmentPaymentScreen extends StatelessWidget {
  final DriverOffer? offer;
  final String orderId;
  final VoidCallback? onBack;
  final VoidCallback? onAddBalance;
  final ValueChanged<String>? onPaymentSuccess;

  const MerchantAssignmentPaymentScreen({
    super.key,
    this.offer,
    required this.orderId,
    this.onBack,
    this.onAddBalance,
    this.onPaymentSuccess,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        backgroundColor: isDark
            ? AppColors.navyDark
            : AppColors.backgroundLight,
        appBar: AppBar(
          title: Text('مراجعة الإسناد', style: AppTypography.cairo()),
          leading: IconButton(
            icon: const Icon(Icons.arrow_back_rounded),
            onPressed: onBack ?? () => Navigator.of(context).maybePop(),
          ),
        ),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: isDark ? AppColors.navyMedium : AppColors.infoBg,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: isDark
                      ? AppColors.infoDarkBorder
                      : AppColors.infoBorder,
                ),
              ),
              child: Row(
                children: [
                  const Icon(Icons.info_outline_rounded, color: AppColors.info),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      'الدفع والإسناد غير متاحين حالياً؛ لم يُخصم أي مبلغ.',
                      style: AppTypography.cairo(
                        fontSize: 13,
                        color: isDark
                            ? AppColors.textWhite
                            : AppColors.navyDark,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
