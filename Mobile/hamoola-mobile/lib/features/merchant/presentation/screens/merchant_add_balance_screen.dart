import 'package:material_ui/material_ui.dart';
import 'package:flutter_application/core/theme/app_typography.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../auth/domain/models/auth_user.dart';

/// Balance top-ups remain unavailable until a real financial API is connected.
class MerchantAddBalanceScreen extends StatelessWidget {
  final VoidCallback? onClose;
  final ValueChanged<Map<String, dynamic>>? onSubmitDeposit;
  final VoidCallback? onSuccessDone;
  final AuthUserRole? userRole;
  final String? initialAmount;

  const MerchantAddBalanceScreen({
    super.key,
    this.onClose,
    this.onSubmitDeposit,
    this.onSuccessDone,
    this.userRole,
    this.initialAmount,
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
          leading: IconButton(
            tooltip: 'رجوع',
            onPressed: onClose ?? () => Navigator.of(context).maybePop(),
            icon: const Icon(Icons.arrow_back_rounded),
          ),
          title: Text('إضافة رصيد', style: AppTypography.cairo()),
        ),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Text(
              'شحن الرصيد غير متاح حالياً. لا تحوّل أي مبلغ عبر التطبيق.',
              textAlign: TextAlign.center,
              style: AppTypography.cairo(
                fontSize: 15,
                fontWeight: FontWeight.w700,
                color: isDark ? Colors.white : AppColors.navyDark,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

typedef AddBalanceScreen = MerchantAddBalanceScreen;
