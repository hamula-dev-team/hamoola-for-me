import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_application/core/theme/app_typography.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../auth/data/models/profile_dtos.dart';
import '../../../auth/data/repositories/auth_repository.dart';
import '../../../auth/data/repositories/profile_repository.dart';
import '../../../auth/domain/models/auth_user.dart';
import '../../data/models/individual_merchant_draft_dtos.dart';
import '../../data/repositories/merchant_commercial_repository.dart';

class MerchantAccountScreen extends StatefulWidget {
  final VoidCallback? onBack;
  final VoidCallback? onHome;
  final VoidCallback? onOrders;
  final VoidCallback? onCargos;
  final VoidCallback? onMap;
  final VoidCallback? onWallet;
  final FutureOr<void> Function()? onVerification;
  final FutureOr<void> Function()? onIdentityVerification;
  final FutureOr<void> Function()? onCommercialVerification;
  final VoidCallback? onSettings;
  final VoidCallback? onSupport;
  final VoidCallback? onTerms;
  final VoidCallback? onLogout;
  final VoidCallback? onFab;
  final String? userName;
  final String? organizationName;
  final String? phoneNumber;
  final int? completedTrips;
  final double? rating;
  final int? commitmentPercent;
  final double? walletBalance;
  final AccountVerificationStatus? verificationStatus;
  final ProfileRepository? profileRepository;
  final MerchantCommercialRepository? commercialRepository;

  const MerchantAccountScreen({
    super.key,
    this.onBack,
    this.onHome,
    this.onOrders,
    this.onCargos,
    this.onMap,
    this.onWallet,
    this.onVerification,
    this.onIdentityVerification,
    this.onCommercialVerification,
    this.onSettings,
    this.onSupport,
    this.onTerms,
    this.onLogout,
    this.onFab,
    this.userName,
    this.organizationName,
    this.phoneNumber,
    this.completedTrips,
    this.rating,
    this.commitmentPercent,
    this.walletBalance,
    this.verificationStatus,
    this.profileRepository,
    this.commercialRepository,
  });

  @override
  State<MerchantAccountScreen> createState() => _MerchantAccountScreenState();
}

class _MerchantAccountScreenState extends State<MerchantAccountScreen> {
  UserProfileViewDto? _profile;
  ProfileDraftDto? _draft;
  ProfileVerificationStatusDto? _verification;
  CommercialMerchantDraftViewDto? _commercialDraft;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    final repository = widget.profileRepository ?? ProfileRepository.instance;
    final commercialRepo =
        widget.commercialRepository ?? MerchantCommercialRepository.instance;

    UserProfileViewDto? profile = _profile ?? repository.cachedProfile;
    ProfileDraftDto? draft = _draft ?? repository.cachedDraft;
    ProfileVerificationStatusDto? status = _verification ?? profile?.verification;
    CommercialMerchantDraftViewDto? commercialDraft =
        _commercialDraft ?? commercialRepo.cachedDraft;
    var hadAnySuccess = false;

    await Future.wait<void>([
      () async {
        try {
          final loadedProfile = await repository.getMyProfile(forceRefresh: true);
          if (loadedProfile != null) {
            profile = loadedProfile;
            hadAnySuccess = true;
          }
        } catch (_) {
          profile ??= repository.cachedProfile;
        }
      }(),
      () async {
        try {
          draft = await repository.getMyDraft(forceRefresh: true);
          hadAnySuccess = true;
        } catch (_) {
          draft ??= repository.cachedDraft;
        }
      }(),
      () async {
        try {
          status = await repository.getVerificationStatus();
          hadAnySuccess = true;
        } catch (_) {
          status ??= profile?.verification;
        }
      }(),
      () async {
        try {
          commercialDraft = await commercialRepo.getCommercialDraft();
          hadAnySuccess = true;
        } catch (_) {
          commercialDraft ??= commercialRepo.cachedDraft;
        }
      }(),
    ]);

    if (!mounted) return;
    final hasAnyData =
        profile != null || draft != null || commercialDraft != null;
    setState(() {
      _profile = profile;
      _draft = draft;
      _verification = status ?? profile?.verification;
      _commercialDraft = commercialDraft;
      _loading = false;
      _error = hadAnySuccess
          ? null
          : (hasAnyData
              ? 'تعذر تحديث البيانات من الخادم. يتم عرض آخر نسخة محفوظة محلياً.'
              : 'تعذر تحميل بيانات الحساب. تحقق من الاتصال وأعد المحاولة.');
    });
  }

  Future<void> _openAndReload(FutureOr<void> Function()? action) async {
    if (action == null) return;
    await action();
    if (mounted) {
      await _load();
    }
  }

  String get _identityStatusText {
    if (_profile?.verification.isApproved == true ||
        _verification?.isApproved == true) {
      return 'معتمد';
    }
    return switch (_verification?.status ?? _draft?.draftStatus) {
      'Approved' => 'معتمد',
      'Submitted' || 'UnderReview' => 'قيد المراجعة',
      'ClarificationRequested' || 'ActionRequired' || 'Rejected' => 'مطلوب تعديل',
      _ => 'غير مكتمل',
    };
  }

  Color get _identityStatusColor {
    if (_profile?.verification.isApproved == true ||
        _verification?.isApproved == true) {
      return AppColors.success;
    }
    return switch (_verification?.status ?? _draft?.draftStatus) {
      'Approved' => AppColors.success,
      'Submitted' || 'UnderReview' => AppColors.primaryGold,
      'ClarificationRequested' || 'ActionRequired' || 'Rejected' => AppColors.errorText,
      _ => AppColors.textSubtle,
    };
  }

  String get _commercialStatusText {
    final c = _commercialDraft;
    if (c == null) return 'غير مكتمل';
    if (c.isApproved) return 'معتمد';
    if (c.isFrozen) return 'موقوف مؤقتاً';
    if (c.isSubmitted) return 'قيد المراجعة';
    if (c.isActionRequired) return 'مطلوب تعديل';
    return 'غير مكتمل';
  }

  Color get _commercialStatusColor {
    final c = _commercialDraft;
    if (c == null) return AppColors.textSubtle;
    if (c.isApproved) return AppColors.success;
    if (c.isSubmitted) return AppColors.primaryGold;
    if (c.isActionRequired || c.isFrozen) return AppColors.errorText;
    return AppColors.textSubtle;
  }

  bool get _isFullyVerified =>
      (_profile?.verification.isApproved == true || _verification?.isApproved == true) &&
      (_commercialDraft?.isApproved == true);

  String get _statusText {
    if (_isFullyVerified) return 'معتمد';
    if (_identityStatusText == 'مطلوب تعديل' ||
        _commercialStatusText == 'مطلوب تعديل') {
      return 'مطلوب تعديل';
    }
    if (_identityStatusText == 'قيد المراجعة' ||
        _commercialStatusText == 'قيد المراجعة') {
      return 'قيد المراجعة';
    }
    return 'غير مكتمل';
  }

  Color get _statusColor => _isFullyVerified
      ? AppColors.success
      : (_statusText == 'قيد المراجعة'
          ? AppColors.primaryGold
          : (_statusText == 'مطلوب تعديل'
              ? AppColors.errorText
              : AppColors.textSubtle));

  Future<void> _logout() async {
    if (widget.onLogout != null) {
      widget.onLogout!.call();
    } else {
      await AuthRepository.instance.logout();
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        backgroundColor: isDark ? AppColors.navyDark : const Color(0xFFF7F8FA),
        appBar: AppBar(title: Text('حساب المنشأة', style: AppTypography.cairo(fontWeight: FontWeight.w800)), centerTitle: true, leading: IconButton(onPressed: widget.onBack, icon: const Icon(Icons.arrow_forward_rounded))),
        body: _loading
            ? const Center(child: CircularProgressIndicator())
            : _error != null &&
                    _profile == null &&
                    _draft == null &&
                    _commercialDraft == null
                ? _retryState()
                : RefreshIndicator(onRefresh: _load, child: _accountBody(isDark)),
        floatingActionButton: widget.onFab == null ? null : FloatingActionButton(onPressed: widget.onFab, child: const Icon(Icons.add_rounded)),
        bottomNavigationBar: NavigationBar(
          selectedIndex: 4,
          onDestinationSelected: (index) {
            if (index == 0) widget.onHome?.call();
            if (index == 1) widget.onOrders?.call();
            if (index == 2) widget.onCargos?.call();
            if (index == 3) widget.onWallet?.call();
          },
          destinations: const [
            NavigationDestination(icon: Icon(Icons.home_outlined), label: 'الرئيسية'),
            NavigationDestination(icon: Icon(Icons.receipt_long_outlined), label: 'طلباتي'),
            NavigationDestination(icon: Icon(Icons.inventory_2_outlined), label: 'حمولاتي'),
            NavigationDestination(icon: Icon(Icons.account_balance_wallet_outlined), label: 'المحفظة'),
            NavigationDestination(icon: Icon(Icons.storefront_outlined), label: 'حسابي'),
          ],
        ),
      ),
    );
  }

  Widget _retryState() => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Text(_error ?? '', textAlign: TextAlign.center, style: AppTypography.cairo()),
            const SizedBox(height: 12),
            OutlinedButton.icon(onPressed: _load, icon: const Icon(Icons.refresh_rounded), label: Text('إعادة المحاولة', style: AppTypography.cairo())),
          ]),
        ),
      );

  Widget _accountBody(bool isDark) => ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(18, 18, 18, 28),
        children: [
          if (_error != null) _errorBanner(),
          Card(
            elevation: 0,
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                CircleAvatar(radius: 38, backgroundColor: AppColors.infoBg, child: const Icon(Icons.storefront_outlined, color: AppColors.info, size: 34)),
                const SizedBox(height: 12),
                Text(
                  _commercialDraft?.individualMerchant?.businessName?.isNotEmpty == true
                      ? _commercialDraft!.individualMerchant!.businessName!
                      : (_draft?.commercialRegistryData?.businessName?.isNotEmpty == true
                          ? _draft!.commercialRegistryData!.businessName!
                          : (widget.organizationName?.isNotEmpty == true
                              ? widget.organizationName!
                              : 'حساب التاجر')),
                  textAlign: TextAlign.center,
                  style: AppTypography.cairo(fontSize: 18, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 5),
                Text(
                  _draft?.fullName.isNotEmpty == true
                      ? _draft!.fullName
                      : (_profile?.fullName.isNotEmpty == true
                          ? _profile!.fullName
                          : (widget.userName ?? '')),
                  textAlign: TextAlign.center,
                  style: AppTypography.cairo(fontSize: 13, color: Theme.of(context).colorScheme.onSurfaceVariant),
                ),
                const SizedBox(height: 8),
                Center(
                  child: Chip(
                    avatar: Icon(
                      _isFullyVerified ? Icons.verified_rounded : Icons.info_outline,
                      color: _statusColor,
                      size: 18,
                    ),
                    label: Text(_statusText, style: AppTypography.cairo(fontWeight: FontWeight.w700)),
                    side: BorderSide(color: _statusColor.withValues(alpha: .35)),
                  ),
                ),
              ]),
            ),
          ),
          if (_verification?.publicNotes?.trim().isNotEmpty == true) ...[
            const SizedBox(height: 12),
            _note(_verification!.publicNotes!),
          ],
          const SizedBox(height: 16),
          _verificationCard(
            title: 'توثيق الهوية',
            icon: Icons.person_outline_rounded,
            statusLabel: _identityStatusText,
            statusColor: _identityStatusColor,
            subtitle: _profile?.fullName.isNotEmpty == true
                ? _profile!.fullName
                : (_draft?.fullName.isNotEmpty == true ? _draft!.fullName : 'الهوية الشخصية'),
            actionLabel: _identityStatusText == 'معتمد' ? 'عرض التفاصيل' : 'استكمال الهوية',
            onTap: () => _openAndReload(
              widget.onIdentityVerification ?? widget.onVerification,
            ),
          ),
          const SizedBox(height: 12),
          _verificationCard(
            title: 'البيانات التجارية',
            icon: Icons.storefront_outlined,
            statusLabel: _commercialStatusText,
            statusColor: _commercialStatusColor,
            subtitle: _commercialDraft?.individualMerchant?.businessName?.isNotEmpty == true
                ? '${_commercialDraft!.individualMerchant!.businessName!} • ${_commercialDraft!.individualMerchant!.commercialRegistrationNumber ?? ''}'
                : 'السجل التجاري والبيانات التجارية',
            actionLabel: _commercialStatusText == 'معتمد' ? 'عرض التفاصيل' : 'استكمال البيانات التجارية',
            onTap: () => _openAndReload(
              widget.onCommercialVerification ?? widget.onVerification,
            ),
          ),
          const SizedBox(height: 12),
          _section('الحساب', [
            _action(Icons.receipt_long_outlined, 'طلباتي', widget.onOrders),
            _action(Icons.inventory_2_outlined, 'حمولاتي', widget.onCargos),
            _action(Icons.map_outlined, 'الخريطة', widget.onMap),
            _action(Icons.account_balance_wallet_outlined, 'المحفظة', widget.onWallet),
            _action(Icons.settings_outlined, 'الإعدادات', widget.onSettings),
            _action(Icons.support_agent_outlined, 'الدعم والمساعدة', widget.onSupport),
            _action(Icons.description_outlined, 'الشروط والأحكام', widget.onTerms),
          ]),
          const SizedBox(height: 12),
          OutlinedButton.icon(onPressed: _logout, icon: const Icon(Icons.logout_rounded, color: AppColors.errorText), label: Text('تسجيل الخروج', style: AppTypography.cairo(color: AppColors.errorText, fontWeight: FontWeight.w700))),
        ],
      );

  Widget _verificationCard({
    required String title,
    required IconData icon,
    required String statusLabel,
    required Color statusColor,
    required String subtitle,
    required String actionLabel,
    VoidCallback? onTap,
  }) =>
      Card(
        elevation: 0,
        child: InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Icon(icon, color: AppColors.info),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Text(
                        title,
                        style: AppTypography.cairo(
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: statusColor.withValues(alpha: 0.12),
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: Text(
                        statusLabel,
                        style: AppTypography.cairo(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: statusColor,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  subtitle,
                  style: AppTypography.cairo(
                    fontSize: 13,
                    color: Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
                ),
                const SizedBox(height: 8),
                Align(
                  alignment: Alignment.centerLeft,
                  child: TextButton.icon(
                    onPressed: onTap,
                    icon: const Icon(Icons.chevron_left_rounded, size: 18),
                    label: Text(actionLabel, style: AppTypography.cairo()),
                  ),
                ),
              ],
            ),
          ),
        ),
      );

  Widget _section(String title, List<Widget> children) => Card(
        elevation: 0,
        child: Padding(padding: const EdgeInsets.all(16), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [Text(title, style: AppTypography.cairo(fontSize: 15, fontWeight: FontWeight.w800)), const Divider(height: 20), ...children])),
      );

  Widget _action(IconData icon, String title, VoidCallback? onTap) => ListTile(contentPadding: EdgeInsets.zero, leading: Icon(icon, color: AppColors.info), title: Text(title, style: AppTypography.cairo(fontSize: 13, fontWeight: FontWeight.w700)), trailing: const Icon(Icons.chevron_left_rounded), onTap: onTap);

  Widget _note(String text) => Container(padding: const EdgeInsets.all(14), decoration: BoxDecoration(color: AppColors.goldLighter, borderRadius: BorderRadius.circular(12)), child: Text(text, style: AppTypography.cairo(fontSize: 13, fontWeight: FontWeight.w600)));

  Widget _errorBanner() => Container(margin: const EdgeInsets.only(bottom: 12), padding: const EdgeInsets.all(12), decoration: BoxDecoration(color: AppColors.errorBg, borderRadius: BorderRadius.circular(12)), child: Text(_error!, style: AppTypography.cairo(color: AppColors.errorText)));
}
