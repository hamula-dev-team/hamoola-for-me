import 'package:flutter/material.dart';
import 'package:flutter_application/core/theme/app_typography.dart';

import '../../../../core/constants/app_strings.dart';
import '../../../../core/responsive/breakpoints.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../auth/domain/models/auth_simulation_store.dart';
import '../../../auth/domain/models/auth_user.dart';
import '../../domain/models/merchant_simulation_store.dart';
import '../../domain/models/wallet_models.dart';
import '../widgets/merchant_bottom_nav_bar.dart';

/// Redesigned Digital Wallet screen supporting Driver and Merchant
/// roles based on Hamoola design system.
class MerchantWalletScreen extends StatefulWidget {
  final VoidCallback? onBack;
  final VoidCallback? onAddBalance;
  final VoidCallback? onWithdraw;
  final ValueChanged<MerchantTransaction>? onTransactionTap;
  final MerchantWalletData walletData;
  final AuthUserRole? userRole;

  const MerchantWalletScreen({
    super.key,
    this.onBack,
    this.onAddBalance,
    this.onWithdraw,
    this.onTransactionTap,
    this.walletData = MerchantWalletData.demoWallet,
    this.userRole,
  });

  @override
  State<MerchantWalletScreen> createState() => _MerchantWalletScreenState();
}

class _MerchantWalletScreenState extends State<MerchantWalletScreen> {
  String _activeFilter = 'all';
  bool _isBalanceHidden = false;
  MerchantNavTab _currentNavTab = MerchantNavTab.home;
  bool _isQuickActionsOpen = false;

  AuthUserRole get _effectiveRole =>
      widget.userRole ??
      AuthSimulationStore.instance.currentUser?.role ??
      AuthUserRole.merchant;

  MerchantWalletData get _effectiveData {
    if (widget.walletData != MerchantWalletData.demoWallet) {
      return widget.walletData;
    }
    final store = MerchantSimulationStore.instance;
    return MerchantWalletData(
      balance: store.getBalanceForRole(_effectiveRole),
      pendingBalance: store.getPendingBalanceForRole(_effectiveRole),
      totalWithdrawn: store.getTotalWithdrawnForRole(_effectiveRole),
      totalPaid: store.getTotalPaidForRole(_effectiveRole),
      transactions: store.getTransactionsForRole(_effectiveRole),
    );
  }

  List<MerchantTransaction> get _filteredTransactions {
    return _effectiveData.transactions.where((tx) {
      if (_activeFilter == 'all') return true;

      if (_effectiveRole == AuthUserRole.driver) {
        if (_activeFilter == 'dues') {
          return tx.type == TransactionType.payment ||
              tx.type == TransactionType.deposit ||
              tx.amount > 0;
        }
        if (_activeFilter == 'withdrawals') {
          return tx.type == TransactionType.withdrawal || tx.amount < 0;
        }
        return true;
      }

      // Merchant filters
      if (_activeFilter == 'deposit') {
        return tx.type == TransactionType.deposit;
      }
      if (_activeFilter == 'payment') {
        return tx.type == TransactionType.payment;
      }
      if (_activeFilter == 'refund') {
        return tx.type == TransactionType.refund;
      }
      return true;
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final store = MerchantSimulationStore.instance;

    return ListenableBuilder(
      listenable: store,
      builder: (context, _) {
        return Directionality(
          textDirection: TextDirection.rtl,
          child: Scaffold(
            backgroundColor: isDark
                ? AppColors.navyDark
                : AppColors.backgroundLight,
            bottomNavigationBar: MerchantBottomNavBar(
              currentTab: _currentNavTab,
              isQuickActionsOpen: _isQuickActionsOpen,
              onTabSelected: (tab) {
                if (_isQuickActionsOpen) {
                  setState(() => _isQuickActionsOpen = false);
                }
                setState(() => _currentNavTab = tab);
                if (tab == MerchantNavTab.home) {
                  widget.onBack?.call();
                }
              },
              onFabPressed: () {
                setState(() => _isQuickActionsOpen = !_isQuickActionsOpen);
              },
            ),
            body: SafeArea(
              bottom: false,
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(
                    maxWidth: AppBreakpoints.compactMax,
                  ),
                  child: Column(
                    children: [
                      // 1. Header
                      _buildHeader(isDark),

                      // 2. Scrollable Body
                      Expanded(
                        child: SingleChildScrollView(
                          physics: const BouncingScrollPhysics(),
                          padding: const EdgeInsets.symmetric(
                            horizontal: AppDimensions.spaceMd,
                            vertical: 12,
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              // A. Main Navy Gradient Balance Card
                              _buildPrimaryBalanceCard(isDark),
                              const SizedBox(height: 14),

                              // B. Action Card (Withdrawal for Driver / Add Balance for Merchant)
                              _buildActionCard(isDark),
                              const SizedBox(height: 20),

                              // C. Transactions Header & Filters
                              _buildTransactionsHeaderAndFilters(isDark),
                              const SizedBox(height: 14),

                              // D. Transaction Cards List
                              _buildTransactionsList(isDark),
                              const SizedBox(height: 20),
                            ],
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
      },
    );
  }

  Widget _buildHeader(bool isDark) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: isDark ? AppColors.navyDark : Colors.white,
        border: Border(
          bottom: BorderSide(
            color: isDark
                ? Colors.white.withValues(alpha: 0.08)
                : AppColors.borderLight,
          ),
        ),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          IconButton(
            icon: const Icon(Icons.arrow_forward_ios_rounded, size: 20),
            color: isDark ? AppColors.textWhite : AppColors.navyDark,
            onPressed: widget.onBack,
            tooltip: AppStrings.back,
          ),
          const SizedBox(width: 4),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  AppStrings.merchantWalletTitle,
                  style: AppTypography.cairo(
                    fontSize: 17.5,
                    fontWeight: FontWeight.w800,
                    color: isDark ? AppColors.textWhite : AppColors.navyDark,
                  ),
                ),
                Text(
                  AppStrings.merchantWalletSub,
                  style: AppTypography.cairo(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w500,
                    color: isDark
                        ? Theme.of(context).colorScheme.onSurfaceVariant
                        : Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
                ),
              ],
            ),
          ),
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(
              color: AppColors.successBg,
              borderRadius: BorderRadius.circular(12),
            ),
            child: const Icon(
              Icons.account_balance_wallet_rounded,
              size: 22,
              color: AppColors.success,
            ),
          ),
        ],
      ),
    );
  }

  // ===========================================================================
  // PRIMARY BALANCE CARD (البطاقة الزرقاء الداكنة بتدرج لوني مطابق للصورة)
  // ===========================================================================
  Widget _buildPrimaryBalanceCard(bool isDark) {
    final isDriver = _effectiveRole == AuthUserRole.driver;

    final balanceLabel = isDriver
        ? AppStrings.availableBalanceForWithdrawal
        : AppStrings.currentBalanceLabel;

    final balanceVal = _effectiveData.balance.toInt().toString();

    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(22),
        gradient: const LinearGradient(
          begin: Alignment.topRight,
          end: Alignment.bottomLeft,
          colors: [AppColors.infoText, AppColors.infoText, AppColors.navyDark],
        ),
        boxShadow: [
          BoxShadow(
            color: AppColors.infoText.withValues(alpha: 0.35),
            blurRadius: 18,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(22),
        child: Stack(
          children: [
            // Background subtle wallet watermark shape
            Positioned(
              left: -15,
              top: 15,
              child: Opacity(
                opacity: 0.08,
                child: Icon(
                  Icons.account_balance_wallet_rounded,
                  size: 130,
                  color: Colors.white,
                ),
              ),
            ),

            Padding(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Top Pill: Wallet Icon + Label
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(
                        color: Colors.white.withValues(alpha: 0.18),
                      ),
                    ),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(
                          Icons.account_balance_wallet_outlined,
                          size: 14,
                          color: Colors.white,
                        ),
                        const SizedBox(width: 6),
                        Text(
                          balanceLabel,
                          style: AppTypography.cairo(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w600,
                            color: Colors.white,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),

                  // Amount Line with Eye Toggle
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.center,
                    children: [
                      // Eye Toggle Button
                      Material(
                        color: Colors.transparent,
                        child: InkWell(
                          onTap: () {
                            setState(() {
                              _isBalanceHidden = !_isBalanceHidden;
                            });
                          },
                          borderRadius: BorderRadius.circular(20),
                          child: Padding(
                            padding: const EdgeInsets.all(4),
                            child: Icon(
                              _isBalanceHidden
                                  ? Icons.visibility_off_rounded
                                  : Icons.visibility_rounded,
                              size: 22,
                              color: Colors.white.withValues(alpha: 0.85),
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),

                      // Scaled Amount (20-25% smaller than the original 34px -> ~24px)
                      FittedBox(
                        fit: BoxFit.scaleDown,
                        alignment: AlignmentDirectional.centerStart,
                        child: Text(
                          _isBalanceHidden ? '••••••' : balanceVal,
                          style: AppTypography.cairo(
                            fontSize: 24,
                            fontWeight: FontWeight.w900,
                            color: Colors.white,
                            letterSpacing: _isBalanceHidden ? 2.0 : 0.5,
                          ),
                        ),
                      ),
                      const SizedBox(width: 6),
                      Text(
                        AppStrings.currencyYerShort,
                        style: AppTypography.cairo(
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                          color: Colors.white.withValues(alpha: 0.9),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),

                  // Subtle Divider
                  Container(
                    height: 1,
                    color: Colors.white.withValues(alpha: 0.12),
                  ),
                  const SizedBox(height: 14),

                  // Bottom Two-Column Split
                  _buildBottomMetricsRow(isDriver),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBottomMetricsRow(bool isDriver) {
    if (isDriver) {
      // Driver metrics: Pending Dues (المستحقات المعلّقة) & Total Withdrawn (إجمالي المسحوبات)
      final pendingVal = _isBalanceHidden
          ? '••••••'
          : '${_effectiveData.pendingBalance.toInt()} ${AppStrings.currencyYerShort}';
      final withdrawnVal = _isBalanceHidden
          ? '••••••'
          : '${_effectiveData.totalWithdrawn.toInt()} ${AppStrings.currencyYerShort}';

      return Row(
        children: [
          // 1. المستحقات المعلقة
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(
                      Icons.access_time_rounded,
                      size: 13,
                      color: Colors.white.withValues(alpha: 0.75),
                    ),
                    const SizedBox(width: 5),
                    Flexible(
                      child: Text(
                        AppStrings.pendingDuesLabel,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppTypography.cairo(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: Colors.white.withValues(alpha: 0.75),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: AlignmentDirectional.centerStart,
                  child: Text(
                    pendingVal,
                    style: AppTypography.cairo(
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                      color: Colors.white,
                    ),
                  ),
                ),
              ],
            ),
          ),
          Container(
            width: 1,
            height: 28,
            color: Colors.white.withValues(alpha: 0.12),
          ),
          const SizedBox(width: 14),

          // 2. إجمالي المسحوبات
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(
                      Icons.file_upload_outlined,
                      size: 13,
                      color: Colors.white.withValues(alpha: 0.75),
                    ),
                    const SizedBox(width: 5),
                    Flexible(
                      child: Text(
                        AppStrings.totalWithdrawnLabel,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppTypography.cairo(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: Colors.white.withValues(alpha: 0.75),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: AlignmentDirectional.centerStart,
                  child: Text(
                    withdrawnVal,
                    style: AppTypography.cairo(
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                      color: Colors.white,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      );
    }

    // Merchant metrics:
    // Pending Review (المبالغ المعلّقة) & Total Payments (إجمالي المدفوعات)
    final pendingVal = _isBalanceHidden
        ? '••••••'
        : '${_effectiveData.pendingBalance.toInt()} ${AppStrings.currencyYerShort}';
    final paymentsVal = _isBalanceHidden
        ? '••••••'
        : '${_effectiveData.totalPaid.toInt()} ${AppStrings.currencyYerShort}';
    const secondLabel = AppStrings.totalPaymentsLabel;

    return Row(
      children: [
        // 1. المبالغ المعلقة
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Icon(
                    Icons.access_time_rounded,
                    size: 13,
                    color: Colors.white.withValues(alpha: 0.75),
                  ),
                  const SizedBox(width: 5),
                  Flexible(
                    child: Text(
                      AppStrings.pendingReviewLabel,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.cairo(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: Colors.white.withValues(alpha: 0.75),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              FittedBox(
                fit: BoxFit.scaleDown,
                alignment: AlignmentDirectional.centerStart,
                child: Text(
                  pendingVal,
                  style: AppTypography.cairo(
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                    color: Colors.white,
                  ),
                ),
              ),
            ],
          ),
        ),
        Container(
          width: 1,
          height: 28,
          color: Colors.white.withValues(alpha: 0.12),
        ),
        const SizedBox(width: 14),

        // 2. إجمالي المدفوعات
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Icon(
                    Icons.payment_rounded,
                    size: 13,
                    color: Colors.white.withValues(alpha: 0.75),
                  ),
                  const SizedBox(width: 5),
                  Flexible(
                    child: Text(
                      secondLabel,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.cairo(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: Colors.white.withValues(alpha: 0.75),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              FittedBox(
                fit: BoxFit.scaleDown,
                alignment: AlignmentDirectional.centerStart,
                child: Text(
                  paymentsVal,
                  style: AppTypography.cairo(
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                    color: Colors.white,
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  // ===========================================================================
  // ACTION CARD (سحب الرصيد للسائق / إضافة رصيد للتاجر)
  // ===========================================================================
  Widget _buildActionCard(bool isDark) {
    if (_effectiveRole == AuthUserRole.driver) {
      // Driver: ONLY Withdrawal Card (Green, matches screenshot)
      return Container(
        decoration: BoxDecoration(
          color: isDark
              ? AppColors.successDarkBg.withValues(alpha: 0.25)
              : AppColors.successBg,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.successBorder, width: 1.2),
          boxShadow: [
            BoxShadow(
              color: AppColors.successDark.withValues(alpha: 0.06),
              blurRadius: 10,
              offset: const Offset(0, 3),
            ),
          ],
        ),
        child: Material(
          color: Colors.transparent,
          child: InkWell(
            onTap:
                widget.onWithdraw ?? () => _showDriverWithdrawalSheet(context),
            borderRadius: BorderRadius.circular(16),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              child: Row(
                children: [
                  // Green icon box
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      color: AppColors.successBg,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Icon(
                      Icons.payments_rounded,
                      color: AppColors.successDark,
                      size: 24,
                    ),
                  ),
                  const SizedBox(width: 12),

                  // Text details
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          AppStrings.withdrawBalanceBtn,
                          style: AppTypography.cairo(
                            fontSize: 15,
                            fontWeight: FontWeight.w800,
                            color: isDark
                                ? AppColors.textWhite
                                : AppColors.navyDark,
                          ),
                        ),
                        Text(
                          AppStrings.withdrawBalanceSub,
                          style: AppTypography.cairo(
                            fontSize: 11,
                            fontWeight: FontWeight.w500,
                            color: isDark
                                ? Theme.of(context).colorScheme.onSurfaceVariant
                                : Theme.of(
                                    context,
                                  ).colorScheme.onSurfaceVariant,
                          ),
                        ),
                      ],
                    ),
                  ),

                  // Left Chevron
                  const Icon(
                    Icons.chevron_left_rounded,
                    color: AppColors.successDark,
                    size: 24,
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    }

    // Merchant: "إضافة رصيد"
    final addBalanceCard = Container(
      decoration: BoxDecoration(
        color: isDark ? AppColors.navyMedium : AppColors.infoBg,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.infoBorder, width: 1.2),
        boxShadow: [
          BoxShadow(
            color: AppColors.infoText.withValues(alpha: 0.08),
            blurRadius: 10,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: widget.onAddBalance,
          borderRadius: BorderRadius.circular(16),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            child: Row(
              children: [
                // Blue icon box
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    color: AppColors.infoBg,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: const Icon(
                    Icons.add_circle_outline_rounded,
                    color: AppColors.infoText,
                    size: 24,
                  ),
                ),
                const SizedBox(width: 12),

                // Text details
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        AppStrings.addBalanceBtn,
                        style: AppTypography.cairo(
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                          color: isDark
                              ? AppColors.textWhite
                              : AppColors.navyDark,
                        ),
                      ),
                      Text(
                        AppStrings.addBalanceSub,
                        style: AppTypography.cairo(
                          fontSize: 11,
                          fontWeight: FontWeight.w500,
                          color: isDark
                              ? Theme.of(context).colorScheme.onSurfaceVariant
                              : Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                ),

                // Left Chevron
                const Icon(
                  Icons.chevron_left_rounded,
                  color: AppColors.infoText,
                  size: 24,
                ),
              ],
            ),
          ),
        ),
      ),
    );

    return addBalanceCard;
  }

  // ===========================================================================
  // TRANSACTIONS HEADER & FILTER CHIPS (الحركات المالية والفلاتر)
  // ===========================================================================
  Widget _buildTransactionsHeaderAndFilters(bool isDark) {
    final isDriver = _effectiveRole == AuthUserRole.driver;

    final chips = isDriver
        ? [
            {'key': 'all', 'label': AppStrings.txFilterAll},
            {'key': 'dues', 'label': AppStrings.txFilterDues},
            {'key': 'withdrawals', 'label': AppStrings.txFilterWithdrawals},
          ]
        : [
            {'key': 'all', 'label': AppStrings.txFilterAll},
            {'key': 'deposit', 'label': AppStrings.txFilterDeposits},
            {'key': 'payment', 'label': AppStrings.txFilterPayments},
            {'key': 'refund', 'label': AppStrings.txFilterRefunds},
          ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          AppStrings.financialTransactionsSection,
          style: AppTypography.cairo(
            fontSize: 16,
            fontWeight: FontWeight.w800,
            color: isDark ? AppColors.textWhite : AppColors.navyDark,
          ),
        ),
        const SizedBox(height: 10),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          physics: const BouncingScrollPhysics(),
          child: Row(
            children: chips.map((c) {
              final isSelected = _activeFilter == c['key'];
              return Padding(
                padding: const EdgeInsets.only(left: 8),
                child: InkWell(
                  onTap: () => setState(() => _activeFilter = c['key']!),
                  borderRadius: BorderRadius.circular(20),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 200),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 16,
                      vertical: 7,
                    ),
                    decoration: BoxDecoration(
                      color: isSelected
                          ? AppColors.infoText
                          : (isDark
                                ? AppColors.navyMedium
                                : AppColors.statusNeutralBg),
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(
                        color: isSelected
                            ? AppColors.infoText
                            : (isDark
                                  ? Colors.white.withValues(alpha: 0.08)
                                  : AppColors.borderLight),
                      ),
                    ),
                    child: Text(
                      c['label']!,
                      style: AppTypography.cairo(
                        fontSize: 12,
                        fontWeight: isSelected
                            ? FontWeight.w800
                            : FontWeight.w600,
                        color: isSelected
                            ? Colors.white
                            : (isDark
                                  ? AppColors.textWhite
                                  : AppColors.statusNeutralText),
                      ),
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
        ),
      ],
    );
  }

  // ===========================================================================
  // TRANSACTIONS LIST (بطاقات الحركات المستقلة المطابقة للصورة)
  // ===========================================================================
  Widget _buildTransactionsList(bool isDark) {
    final list = _filteredTransactions;

    if (list.isEmpty) {
      return Container(
        padding: const EdgeInsets.all(32),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: isDark ? AppColors.navyMedium : Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: isDark
                ? Colors.white.withValues(alpha: 0.08)
                : AppColors.borderLight,
          ),
        ),
        child: Text(
          AppStrings.noTransactionsFound,
          style: AppTypography.cairo(
            fontSize: 12.5,
            color: isDark
                ? Theme.of(context).colorScheme.onSurfaceVariant
                : Theme.of(context).colorScheme.onSurfaceVariant,
          ),
          textAlign: TextAlign.center,
        ),
      );
    }

    return Column(
      children: list.map((tx) => _buildTransactionCard(tx, isDark)).toList(),
    );
  }

  Widget _buildTransactionCard(MerchantTransaction tx, bool isDark) {
    final isPos = tx.amount > 0;
    final formattedAmount =
        '${isPos ? '+' : '-'} ${tx.amount.abs().toInt()} ${AppStrings.currencyYerShort}';

    Color iconBg;
    Color iconColor;
    IconData icon;

    final isWithdrawal = tx.type == TransactionType.withdrawal;

    if (isWithdrawal) {
      iconBg = AppColors.goldLight;
      iconColor = AppColors.goldDark;
      icon = Icons.account_balance_rounded;
    } else if (tx.type == TransactionType.deposit) {
      iconBg = AppColors.successBg;
      iconColor = AppColors.successDark;
      icon = Icons.south_west_rounded;
    } else if (tx.type == TransactionType.refund) {
      iconBg = AppColors.infoBg;
      iconColor = AppColors.info;
      icon = Icons.refresh_rounded;
    } else {
      // Trip due / payment
      iconBg = AppColors.successBg;
      iconColor = AppColors.successDark;
      icon = Icons.local_shipping_rounded;
    }

    Color statusBg;
    Color statusTextColor;
    if (tx.status == TransactionStatus.completed) {
      statusBg = AppColors.successBg;
      statusTextColor = AppColors.successDark;
    } else if (tx.status == TransactionStatus.pending) {
      statusBg = AppColors.goldLight;
      statusTextColor = AppColors.goldDark;
    } else {
      statusBg = AppColors.errorBg;
      statusTextColor = AppColors.errorDark;
    }

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      decoration: BoxDecoration(
        color: isDark ? AppColors.navyMedium : Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: isDark
              ? Colors.white.withValues(alpha: 0.08)
              : AppColors.borderLight,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: isDark ? 0.2 : 0.03),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          onTap: () {
            widget.onTransactionTap?.call(tx);
            if (widget.onTransactionTap == null) {
              _showTransactionDetailsSheet(context, tx);
            }
          },
          borderRadius: BorderRadius.circular(16),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            child: Row(
              children: [
                // Icon Box
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    color: iconBg,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Icon(icon, color: iconColor, size: 22),
                ),
                const SizedBox(width: 12),

                // Details (Title & Ref / Date)
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        tx.title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppTypography.cairo(
                          fontSize: 13.5,
                          fontWeight: FontWeight.w700,
                          color: isDark
                              ? AppColors.textWhite
                              : AppColors.navyDark,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        '${tx.ref} • ${tx.date}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppTypography.cairo(
                          fontSize: 11,
                          fontWeight: FontWeight.w500,
                          color: isDark
                              ? Theme.of(context).colorScheme.onSurfaceVariant
                              : Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 10),

                // Amount & Status Pill
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(
                      formattedAmount,
                      style: AppTypography.cairo(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w800,
                        color: isPos
                            ? AppColors.successDark
                            : (isDark
                                  ? AppColors.textWhite
                                  : AppColors.navyDark),
                      ),
                    ),
                    const SizedBox(height: 3),
                    Container(
                      constraints: const BoxConstraints(maxWidth: 100),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 7,
                        vertical: 2,
                      ),
                      decoration: BoxDecoration(
                        color: statusBg,
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: Text(
                        tx.statusLabel,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppTypography.cairo(
                          fontSize: 9.5,
                          fontWeight: FontWeight.w700,
                          color: statusTextColor,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(width: 6),

                // Left Arrow
                const Icon(Icons.chevron_left_rounded, size: 20, color: null),
              ],
            ),
          ),
        ),
      ),
    );
  }

  // ===========================================================================
  // INTERACTIVE WITHDRAWAL REQUEST SHEET FOR DRIVER (طلب سحب الرصيد)
  // ===========================================================================
  void _showDriverWithdrawalSheet(BuildContext context) {
    final available = _effectiveData.balance;
    final amountController = TextEditingController(
      text: available > 0
          ? (available >= 5000 ? '5000' : available.toInt().toString())
          : '0',
    );
    String selectedBank = 'بنك الكريمي للتمويل الأصغر الإسلامي';
    String selectedAccount = '300458112';

    final accounts = [
      {
        'bank': 'بنك الكريمي للتمويل الأصغر الإسلامي',
        'account': '300458112',
        'icon': Icons.credit_card_rounded,
      },
      {
        'bank': 'البنك الأهلي اليمني',
        'account': '10892344',
        'icon': Icons.account_balance_rounded,
      },
      {
        'bank': 'محفظة ون كاش',
        'account': '770123456',
        'icon': Icons.phone_android_rounded,
      },
    ];

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (context, setModalState) {
            final isDark = Theme.of(context).brightness == Brightness.dark;
            final sheetBg = isDark ? AppColors.navyMedium : Colors.white;

            return Directionality(
              textDirection: TextDirection.rtl,
              child: Container(
                padding: EdgeInsets.only(
                  bottom: MediaQuery.of(context).viewInsets.bottom + 20,
                  top: 20,
                  left: 20,
                  right: 20,
                ),
                decoration: BoxDecoration(
                  color: sheetBg,
                  borderRadius: const BorderRadius.vertical(
                    top: Radius.circular(24),
                  ),
                ),
                child: SingleChildScrollView(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      // Header
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: Text(
                              'طلب سحب المستحقات المالية',
                              style: AppTypography.cairo(
                                fontSize: 16.5,
                                fontWeight: FontWeight.w800,
                                color: isDark
                                    ? AppColors.textWhite
                                    : AppColors.navyDark,
                              ),
                            ),
                          ),
                          IconButton(
                            icon: const Icon(Icons.close_rounded),
                            onPressed: () => Navigator.pop(ctx),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),

                      // Balance banner
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 10,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.successBg,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: AppColors.successBorder),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Flexible(
                              child: Text(
                                'الرصيد المتاح للسحب:',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: AppTypography.cairo(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w600,
                                  color: AppColors.successText,
                                ),
                              ),
                            ),
                            const SizedBox(width: 8),
                            Text(
                              '${available.toInt()} ${AppStrings.currencyYerShort}',
                              style: AppTypography.cairo(
                                fontSize: 14,
                                fontWeight: FontWeight.w800,
                                color: AppColors.successDark,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 16),

                      // Bank selector label
                      Text(
                        'الحساب البنكي / المحفظة المعتمدة',
                        style: AppTypography.cairo(
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                          color: isDark
                              ? AppColors.textWhite
                              : AppColors.navyDark,
                        ),
                      ),
                      const SizedBox(height: 8),

                      // Bank accounts list
                      ...accounts.map((acc) {
                        final isSelected = selectedAccount == acc['account'];
                        return Container(
                          margin: const EdgeInsets.only(bottom: 8),
                          decoration: BoxDecoration(
                            color: isSelected
                                ? AppColors.successBg
                                : (isDark
                                      ? AppColors.navyDark
                                      : AppColors.backgroundLight),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(
                              color: isSelected
                                  ? AppColors.successDark
                                  : (isDark
                                        ? Colors.white12
                                        : AppColors.borderLight),
                              width: isSelected ? 1.5 : 1.0,
                            ),
                          ),
                          child: InkWell(
                            onTap: () {
                              setModalState(() {
                                selectedBank = acc['bank'] as String;
                                selectedAccount = acc['account'] as String;
                              });
                            },
                            borderRadius: BorderRadius.circular(12),
                            child: Padding(
                              padding: const EdgeInsets.all(10),
                              child: Row(
                                children: [
                                  Icon(
                                    acc['icon'] as IconData,
                                    color: isSelected
                                        ? AppColors.successDark
                                        : (isDark
                                              ? AppColors.textSubtle
                                              : AppColors.textMutedLight),
                                    size: 20,
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment:
                                          CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          acc['bank'] as String,
                                          style: AppTypography.cairo(
                                            fontSize: 12.5,
                                            fontWeight: FontWeight.w700,
                                            color: isDark
                                                ? AppColors.textWhite
                                                : AppColors.navyDark,
                                          ),
                                        ),
                                        Text(
                                          'رقم الحساب: ${acc['account']}',
                                          style: AppTypography.cairo(
                                            fontSize: 11,
                                            color: Theme.of(
                                              context,
                                            ).colorScheme.onSurfaceVariant,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  if (isSelected)
                                    const Icon(
                                      Icons.check_circle_rounded,
                                      color: AppColors.successDark,
                                      size: 20,
                                    ),
                                ],
                              ),
                            ),
                          ),
                        );
                      }),
                      const SizedBox(height: 12),

                      // Amount input
                      Text(
                        'المبلغ المطلوب سحبه',
                        style: AppTypography.cairo(
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                          color: isDark
                              ? AppColors.textWhite
                              : AppColors.navyDark,
                        ),
                      ),
                      const SizedBox(height: 6),
                      TextFormField(
                        controller: amountController,
                        keyboardType: TextInputType.number,
                        style: AppTypography.cairo(
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                        ),
                        decoration: InputDecoration(
                          suffixText: AppStrings.currencyYerShort,
                          suffixStyle: AppTypography.cairo(
                            fontWeight: FontWeight.w700,
                          ),
                          hintText: 'أدخل المبلغ',
                          filled: true,
                          fillColor: isDark
                              ? AppColors.navyDark
                              : AppColors.backgroundLight,
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 12,
                          ),
                          border: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: const BorderSide(
                              color: AppColors.borderLight,
                            ),
                          ),
                          enabledBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: const BorderSide(
                              color: AppColors.borderLight,
                            ),
                          ),
                          focusedBorder: OutlineInputBorder(
                            borderRadius: BorderRadius.circular(12),
                            borderSide: const BorderSide(
                              color: AppColors.successDark,
                              width: 1.5,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 8),

                      // Quick Amount Chips
                      SingleChildScrollView(
                        scrollDirection: Axis.horizontal,
                        physics: const BouncingScrollPhysics(),
                        child: Row(
                          children:
                              [5000, 10000, 20000].map((amt) {
                                return Padding(
                                  padding: const EdgeInsets.only(left: 6),
                                  child: ActionChip(
                                    label: Text(
                                      '${amt ~/ 1000}k',
                                      style: AppTypography.cairo(
                                        fontSize: 11,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                    onPressed: () {
                                      setModalState(() {
                                        amountController.text = amt.toString();
                                      });
                                    },
                                    backgroundColor: isDark
                                        ? AppColors.navyDark
                                        : AppColors.statusNeutralBg,
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(8),
                                    ),
                                  ),
                                );
                              }).toList()..add(
                                Padding(
                                  padding: const EdgeInsets.only(left: 6),
                                  child: ActionChip(
                                    label: Text(
                                      'كامل الرصيد',
                                      style: AppTypography.cairo(
                                        fontSize: 11,
                                        fontWeight: FontWeight.w700,
                                        color: AppColors.successDark,
                                      ),
                                    ),
                                    onPressed: () {
                                      setModalState(() {
                                        amountController.text = available
                                            .toInt()
                                            .toString();
                                      });
                                    },
                                    backgroundColor: AppColors.successBg,
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(8),
                                    ),
                                  ),
                                ),
                              ),
                        ),
                      ),
                      const SizedBox(height: 14),

                      // Notice
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: AppColors.goldLight.withValues(alpha: 0.5),
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Row(
                          children: [
                            const Icon(
                              Icons.info_outline_rounded,
                              size: 16,
                              color: AppColors.goldDark,
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                'يتم إيداع الحوالة المصرفية في حسابك المعتمد خلال 24 ساعة عمل بدون رسوم تحويل.',
                                style: AppTypography.cairo(
                                  fontSize: 10.5,
                                  color: AppColors.goldText,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 18),

                      // Confirm Submit Button
                      SizedBox(
                        height: 48,
                        child: ElevatedButton(
                          onPressed: () {
                            final parsed =
                                double.tryParse(amountController.text.trim()) ??
                                0.0;
                            if (parsed <= 0) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text(
                                    'يرجى إدخال مبلغ صحيح للسحب',
                                    style: AppTypography.cairo(),
                                  ),
                                  backgroundColor: AppColors.error,
                                ),
                              );
                              return;
                            }
                            if (parsed > available) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text(
                                    'المبلغ المطلوب يتجاوز الرصيد المتاح للسحب',
                                    style: AppTypography.cairo(),
                                  ),
                                  backgroundColor: AppColors.error,
                                ),
                              );
                              return;
                            }

                            Navigator.pop(ctx);
                            MerchantSimulationStore.instance
                                .requestDriverWithdrawal(
                                  amount: parsed,
                                  bankName: selectedBank,
                                  accountNumber: selectedAccount,
                                );

                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                content: Text(
                                  'تم تقديم طلب سحب ${parsed.toInt()} ر.ي بنجاح وهو قيد المعالجة',
                                  style: AppTypography.cairo(),
                                ),
                                backgroundColor: AppColors.successDark,
                              ),
                            );
                          },
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AppColors.primaryGold,
                            foregroundColor: AppColors.navyDark,
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(14),
                            ),
                            elevation: 0,
                          ),
                          child: Text(
                            'تأكيد إرسال طلب السحب',
                            style: AppTypography.cairo(
                              fontSize: 14.5,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            );
          },
        );
      },
    );
  }

  // ===========================================================================
  // TRANSACTION DETAILS BOTTOM SHEET (تفاصيل الحركة المالية عند الضغط عليها)
  // ===========================================================================
  void _showTransactionDetailsSheet(
    BuildContext context,
    MerchantTransaction tx,
  ) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final isPos = tx.amount > 0;

    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (ctx) {
        return Directionality(
          textDirection: TextDirection.rtl,
          child: Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: isDark ? AppColors.navyMedium : Colors.white,
              borderRadius: const BorderRadius.vertical(
                top: Radius.circular(24),
              ),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Center(
                  child: Container(
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(
                      color: Colors.grey.withValues(alpha: 0.3),
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                ),
                const SizedBox(height: 16),

                // Title & ID
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      tx.title,
                      style: AppTypography.cairo(
                        fontSize: 16,
                        fontWeight: FontWeight.w800,
                        color: isDark
                            ? AppColors.textWhite
                            : AppColors.navyDark,
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 3,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.statusNeutralBg,
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        tx.id,
                        style: AppTypography.cairo(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: AppColors.statusNeutralText,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),

                // Amount
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: isDark
                        ? AppColors.navyDark
                        : AppColors.backgroundLight,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                      color: isDark ? Colors.white12 : AppColors.borderLight,
                    ),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Text(
                        'مبلغ العملية:',
                        style: AppTypography.cairo(
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                          color: isDark
                              ? Theme.of(context).colorScheme.onSurfaceVariant
                              : Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                      ),
                      Text(
                        '${isPos ? '+' : '-'} ${tx.amount.abs().toInt()} ${AppStrings.currencyYerShort}',
                        style: AppTypography.cairo(
                          fontSize: 17,
                          fontWeight: FontWeight.w900,
                          color: isPos
                              ? AppColors.successDark
                              : AppColors.navyDark,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 14),

                // Meta table
                _buildReceiptRow('الحالة:', tx.statusLabel, isDark),
                _buildReceiptRow('المرجع / الرقم:', tx.ref, isDark),
                _buildReceiptRow('التاريخ والوقت:', tx.date, isDark),
                _buildReceiptRow('الوسيلة / الحساب:', tx.wallet, isDark),
                const SizedBox(height: 20),

                // Close Button
                SizedBox(
                  height: 46,
                  child: OutlinedButton(
                    onPressed: () => Navigator.pop(ctx),
                    style: OutlinedButton.styleFrom(
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    child: Text(
                      'إغلاق',
                      style: AppTypography.cairo(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildReceiptRow(String label, String value, bool isDark) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 5),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            label,
            style: AppTypography.cairo(
              fontSize: 12,
              color: isDark
                  ? Theme.of(context).colorScheme.onSurfaceVariant
                  : Theme.of(context).colorScheme.onSurfaceVariant,
            ),
          ),
          Text(
            value,
            style: AppTypography.cairo(
              fontSize: 12.5,
              fontWeight: FontWeight.w700,
              color: isDark ? AppColors.textWhite : AppColors.navyDark,
            ),
          ),
        ],
      ),
    );
  }
}
