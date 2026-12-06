import 'package:material_ui/material_ui.dart';
import 'package:flutter_application/core/theme/app_typography.dart';

import '../../../../core/constants/app_strings.dart';
import '../../../../core/responsive/breakpoints.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../auth/domain/models/auth_user.dart';

class WalletWithdrawBalanceScreen extends StatelessWidget {
  final VoidCallback? onBack;
  final ValueChanged<Map<String, dynamic>>? onSubmitWithdrawal;
  final VoidCallback? onSuccessDone;
  final AuthUserRole? userRole;
  final String? initialAmount;

  const WalletWithdrawBalanceScreen({
    super.key,
    this.onBack,
    this.onSubmitWithdrawal,
    this.onSuccessDone,
    this.userRole,
    this.initialAmount,
  });

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final isDriver = userRole == null || userRole == AuthUserRole.driver;

    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        backgroundColor: isDark
            ? AppColors.navyDark
            : AppColors.backgroundLight,
        body: SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(
                maxWidth: AppBreakpoints.compactMax,
              ),
              child: Column(
                children: [
                  _buildHeader(context, isDark),
                  Expanded(
                    child: Center(
                      child: Padding(
                        padding: const EdgeInsets.all(AppDimensions.spaceMd),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.account_balance_wallet_outlined,
                              size: 44,
                              color: isDark
                                  ? AppColors.info
                                  : AppColors.navyLight,
                            ),
                            const SizedBox(height: AppDimensions.spaceMd),
                            Text(
                              isDriver
                                  ? 'السحب غير متاح حالياً.'
                                  : 'سحب الرصيد مخصص للسائقين فقط.',
                              textAlign: TextAlign.center,
                              style: AppTypography.cairo(
                                fontSize: 15,
                                fontWeight: FontWeight.w700,
                                color: isDark
                                    ? AppColors.textWhite
                                    : AppColors.navyDark,
                              ),
                            ),
                          ],
                        ),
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

  Widget _buildHeader(BuildContext context, bool isDark) {
    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.spaceSm,
        vertical: AppDimensions.spaceXs,
      ),
      decoration: BoxDecoration(
        color: isDark ? AppColors.navyDark : AppColors.backgroundLight,
        border: Border(
          bottom: BorderSide(
            color: isDark
                ? Colors.white.withValues(alpha: 0.08)
                : AppColors.borderLight,
          ),
        ),
      ),
      child: Row(
        children: [
          IconButton(
            onPressed: onBack ?? () => Navigator.maybePop(context),
            icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 20),
            color: isDark ? AppColors.textWhite : AppColors.navyDark,
            tooltip: 'رجوع',
          ),
          Expanded(
            child: Text(
              AppStrings.withdrawBalanceTitle,
              textAlign: TextAlign.center,
              style: AppTypography.cairo(
                fontSize: 18,
                fontWeight: FontWeight.w900,
                color: isDark ? AppColors.textWhite : AppColors.navyDark,
              ),
            ),
          ),
          const SizedBox(width: 48),
        ],
      ),
    );
  }
}

typedef WithdrawBalanceScreen = WalletWithdrawBalanceScreen;
