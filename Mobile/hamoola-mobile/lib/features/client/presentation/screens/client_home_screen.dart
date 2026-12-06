import 'dart:typed_data';

import 'package:material_ui/material_ui.dart';
import 'package:flutter_application/core/theme/app_typography.dart';

import '../../../../core/constants/app_strings.dart';
import '../../../../core/responsive/breakpoints.dart';
import '../../../../core/storage/secure_token_storage.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../auth/data/models/profile_dtos.dart';
import '../../../auth/data/repositories/auth_repository.dart';
import '../../../auth/data/repositories/profile_repository.dart';
import '../../../auth/domain/models/auth_simulation_store.dart';
import '../../../auth/domain/models/auth_user.dart';
import '../../../auth/presentation/widgets/clarification_banner_widget.dart';
import '../../../merchant/domain/models/merchant_order.dart';
import '../../../merchant/domain/models/merchant_simulation_store.dart';
import '../../../merchant/presentation/widgets/merchant_bottom_nav_bar.dart';
import '../../../merchant/presentation/widgets/merchant_stat_card.dart';

/// Home screen for the client transport workflow.
class ClientHomeScreen extends StatefulWidget {
  final bool autoScrollBanner;
  final VoidCallback? onCreateOrder;
  final VoidCallback? onMyCargos;
  final VoidCallback? onMyOffers;
  final VoidCallback? onTrackCargo;
  final VoidCallback? onHistory;
  final VoidCallback? onNotifications;
  final VoidCallback? onVerifyNow;
  final VoidCallback? onAccount;
  final VoidCallback? onLogout;
  final VoidCallback? onMap;
  final VoidCallback? onWallet;
  final VoidCallback? onSupport;
  final VoidCallback? onAddCargo;
  final VoidCallback? onOrders;
  final ValueChanged<String>? onOrderDetails;
  final ValueChanged<String>? onReviewOffers;

  final bool isVerified;
  final AccountVerificationStatus? verificationStatus;

  const ClientHomeScreen({
    super.key,
    this.autoScrollBanner = true,
    this.onCreateOrder,
    this.onMyCargos,
    this.onMyOffers,
    this.onTrackCargo,
    this.onHistory,
    this.onNotifications,
    this.onVerifyNow,
    this.onAccount,
    this.onLogout,
    this.onMap,
    this.onWallet,
    this.onSupport,
    this.onAddCargo,
    this.onOrders,
    this.onOrderDetails,
    this.onReviewOffers,
    this.isVerified = false,
    this.verificationStatus,
  });

  @override
  State<ClientHomeScreen> createState() => _ClientHomeScreenState();
}

class _ClientHomeScreenState extends State<ClientHomeScreen> {
  MerchantNavTab _currentTab = MerchantNavTab.home;
  bool _isQuickActionsOpen = false;
  UserProfileViewDto? _profile;
  Uint8List? _avatarBytes;

  AuthUser get _currentUser {
    final current = AuthSimulationStore.instance.currentUser;
    if (current != null && current.role == AuthUserRole.client) {
      return current;
    }
    return AuthUser(
      id: _profile?.userId ?? '',
      name: _profile?.fullName ?? '',
      phone: '',
      password: '',
      role: AuthUserRole.client,
      verificationStatus: _statusFromProfile(_profile) ??
          AccountVerificationStatus.unverified,
      isDriverAvailable: false,
      createdAt: _profile?.createdAtUtc ?? DateTime.fromMillisecondsSinceEpoch(0),
    );
  }

  AccountVerificationStatus? _statusFromProfile(UserProfileViewDto? profile) {
    final v = profile?.verification;
    if (v == null) return null;
    if (v.isApproved) return AccountVerificationStatus.verified;
    if (v.isSubmitted) return AccountVerificationStatus.pendingReview;
    return AccountVerificationStatus.unverified;
  }

  AccountVerificationStatus get _effectiveStatus {
    if (widget.verificationStatus != null) {
      return widget.verificationStatus!;
    }
    if (widget.isVerified) return AccountVerificationStatus.verified;
    final profileStatus = _statusFromProfile(_profile);
    final storeStatus = _currentUser.verificationStatus;
    if (profileStatus == AccountVerificationStatus.verified ||
        storeStatus == AccountVerificationStatus.verified) {
      return AccountVerificationStatus.verified;
    }
    if (profileStatus == AccountVerificationStatus.pendingReview ||
        storeStatus == AccountVerificationStatus.pendingReview) {
      return AccountVerificationStatus.pendingReview;
    }
    return profileStatus ?? storeStatus;
  }

  String get _greetingFirstName {
    final identityName = _profile?.identityData?.fullName?.trim();
    final profileName = _profile?.fullName.trim();
    final storeName = _currentUser.name.trim();
    final raw = (identityName != null && identityName.isNotEmpty)
        ? identityName
        : (profileName != null && profileName.isNotEmpty)
            ? profileName
            : storeName;
    if (raw.isEmpty) return '';
    return raw.split(RegExp(r'\s+')).first;
  }

  @override
  void initState() {
    super.initState();
    _profile = ProfileRepository.instance.cachedProfile;
    AuthSimulationStore.instance.addListener(_onStoreChanged);
    MerchantSimulationStore.instance.addListener(_onStoreChanged);
    _loadLiveProfile();
  }

  Future<void> _loadLiveProfile() async {
    try {
      final hasSession = await SecureTokenStorage.instance.hasValidSession();
      if (!hasSession) return;
      final profile = await ProfileRepository.instance.getMyProfile(
        forceRefresh: true,
      );
      if (profile == null) return;
      AuthRepository.instance.syncStoreFromProfile(profile);
      Uint8List? avatar;
      final photoId = profile.identityData?.personalPhotoDocumentId;
      if (photoId != null && photoId.isNotEmpty) {
        try {
          final resp = await ProfileRepository.instance.getDocumentContent(photoId);
          if (resp.statusCode >= 200 && resp.statusCode < 300) {
            avatar = resp.bodyBytes;
          }
        } catch (_) {}
      }
      if (!mounted) return;
      setState(() {
        _profile = profile;
        if (avatar != null) _avatarBytes = avatar;
      });
    } catch (_) {}
  }

  @override
  void dispose() {
    AuthSimulationStore.instance.removeListener(_onStoreChanged);
    MerchantSimulationStore.instance.removeListener(_onStoreChanged);
    super.dispose();
  }

  void _onStoreChanged() {
    if (!mounted) return;
    setState(() {
      final cached = ProfileRepository.instance.cachedProfile;
      if (cached != null) {
        _profile = cached;
      }
    });
  }

  void _handleCreateOrderTapped() {
    final status = _effectiveStatus;

    if (status == AccountVerificationStatus.unverified) {
      _showVerificationRequiredDialog(
        title: 'توثيق الحساب مطلوب',
        message:
            'عزيزي العميل، يتطلب إنشاء طلب نقل توثيق هويتك الشخصية لضمان سلامة وأمان الشحنة والتأمين عليها.',
        buttonLabel: 'توثيق الحساب الآن',
        onConfirm: () {
          Navigator.pop(context);
          widget.onVerifyNow?.call();
        },
      );
    } else if (status == AccountVerificationStatus.pendingReview) {
      _showVerificationRequiredDialog(
        title: 'طلب التوثيق قيد المراجعة',
        message:
            'طلب توثيق هويتك قيد التدقيق حالياً من قِبل إدارة حمولة. ستتمكن من إنشاء طلبات النقل فور اعتماد الطلب.',
        buttonLabel: 'عرض حالة التوثيق',
        onConfirm: () {
          Navigator.pop(context);
          _showVerificationDetailsModal();
        },
      );
    } else {
      widget.onCreateOrder?.call();
    }
  }

  void _handleTrackCargoTapped() {
    _showEmptyTrackingModal();
  }

  void _showEmptyTrackingModal() {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    showModalBottomSheet(
      context: context,
      backgroundColor: isDark ? AppColors.navyMedium : Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) {
        return Directionality(
          textDirection: TextDirection.rtl,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 20, 20, 32),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 40,
                  height: 4,
                  margin: const EdgeInsets.only(bottom: 16),
                  decoration: BoxDecoration(
                    color: isDark ? Colors.white24 : Colors.black12,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
                Container(
                  width: 56,
                  height: 56,
                  decoration: const BoxDecoration(
                    color: Color(0x2E3B82F6),
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(
                    Icons.center_focus_strong_rounded,
                    color: AppColors.info,
                    size: 28,
                  ),
                ),
                const SizedBox(height: 14),
                Text(
                  'لا توجد رحلة نشطة حالياً',
                  style: AppTypography.cairo(
                    fontSize: 16.5,
                    fontWeight: FontWeight.w800,
                    color: isDark ? AppColors.textWhite : AppColors.navyDark,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  'ليس لديك أي شحنة قيد النقل المباشر في الوقت الحالي. يمكنك استعراض طلباتك ومتابعة العروض المقدمة من السائقين.',
                  textAlign: TextAlign.center,
                  style: AppTypography.cairo(
                    fontSize: 12.5,
                    height: 1.5,
                    color: isDark
                        ? Theme.of(context).colorScheme.onSurfaceVariant
                        : Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
                ),
                const SizedBox(height: 20),
                SizedBox(
                  width: double.infinity,
                  height: 46,
                  child: ElevatedButton.icon(
                    onPressed: () {
                      Navigator.pop(ctx);
                      if (widget.onOrders != null) {
                        widget.onOrders!();
                      } else {
                        widget.onMyCargos?.call();
                      }
                    },
                    icon: const Icon(Icons.assignment_outlined, size: 18),
                    label: Text(
                      'الانتقال إلى طلباتي',
                      style: AppTypography.cairo(
                        fontSize: 14,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primaryGold,
                      foregroundColor: AppColors.navyDark,
                      minimumSize: Size.zero,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 8),
                TextButton(
                  onPressed: () => Navigator.pop(ctx),
                  child: Text(
                    'إغلاق',
                    style: AppTypography.cairo(
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                      color: isDark
                          ? Theme.of(context).colorScheme.onSurfaceVariant
                          : Theme.of(context).colorScheme.onSurfaceVariant,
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

  void _showVerificationRequiredDialog({
    required String title,
    required String message,
    required String buttonLabel,
    required VoidCallback onConfirm,
  }) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20.0),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(height: 10.0),
            Container(
              width: 60.0,
              height: 60.0,
              decoration: const BoxDecoration(
                color: AppColors.goldLight,
                shape: BoxShape.circle,
              ),
              child: const Icon(
                Icons.lock_person_outlined,
                color: AppColors.goldDark,
                size: 32.0,
              ),
            ),
            const SizedBox(height: 16.0),
            Text(
              title,
              style: AppTypography.cairo(
                fontSize: 18.0,
                fontWeight: FontWeight.w800,
                color: Theme.of(context).colorScheme.onSurface,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 8.0),
            Text(
              message,
              style: AppTypography.cairo(
                fontSize: 13.0,
                color: Theme.of(context).colorScheme.onSurfaceVariant,
                height: 1.5,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 20.0),
            SizedBox(
              width: double.infinity,
              height: 44.0,
              child: ElevatedButton(
                onPressed: onConfirm,
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.primaryGold,
                  foregroundColor: AppColors.navyDark,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12.0),
                  ),
                ),
                child: Text(
                  buttonLabel,
                  style: AppTypography.cairo(
                    fontWeight: FontWeight.w700,
                    fontSize: 14.0,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 8.0),
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: Text(
                'إلغاء',
                style: AppTypography.cairo(
                  color: Theme.of(context).colorScheme.onSurfaceVariant,
                  fontSize: 13.0,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showVerificationDetailsModal() {
    final identity = _currentUser.identityData;
    final isDark = Theme.of(context).brightness == Brightness.dark;

    showModalBottomSheet(
      context: context,
      backgroundColor: isDark ? AppColors.navyMedium : Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24.0)),
      ),
      builder: (ctx) {
        return Directionality(
          textDirection: TextDirection.rtl,
          child: Padding(
            padding: const EdgeInsets.all(20.0),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Center(
                  child: Container(
                    width: 40.0,
                    height: 4.0,
                    margin: const EdgeInsets.only(bottom: 16.0),
                    decoration: BoxDecoration(
                      color: isDark ? Colors.white24 : Colors.black12,
                      borderRadius: BorderRadius.circular(2.0),
                    ),
                  ),
                ),
                Row(
                  children: [
                    const Icon(
                      Icons.info_outline_rounded,
                      color: AppColors.info,
                    ),
                    const SizedBox(width: 8.0),
                    Expanded(
                      child: Text(
                        'بيانات توثيق الهوية المرسلة',
                        style: AppTypography.cairo(
                          fontSize: 16.0,
                          fontWeight: FontWeight.w800,
                          color: isDark
                              ? AppColors.textWhite
                              : AppColors.navyDark,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    const SizedBox(width: 8.0),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10.0,
                        vertical: 3.0,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.infoBg,
                        borderRadius: BorderRadius.circular(8.0),
                        border: Border.all(color: AppColors.infoBorder),
                      ),
                      child: Text(
                        'قيد المراجعة',
                        style: AppTypography.cairo(
                          fontSize: 11.0,
                          fontWeight: FontWeight.w700,
                          color: AppColors.info,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16.0),
                _buildInfoRow(
                  'الاسم المسجل:',
                  identity?.fullName ?? _currentUser.name,
                  isDark,
                ),
                _buildInfoRow(
                  'رقم الهوية:',
                  identity?.idNumber ?? 'قيد التدقيق',
                  isDark,
                ),
                _buildInfoRow(
                  'جهة الإصدار:',
                  identity?.issuePlace ?? 'اليمن',
                  isDark,
                ),
                _buildInfoRow(
                  'تاريخ الإرسال:',
                  identity != null
                      ? '${identity.submittedAt.day}/${identity.submittedAt.month}/${identity.submittedAt.year}'
                      : 'اليوم',
                  isDark,
                ),
                const SizedBox(height: 20.0),
                ElevatedButton(
                  onPressed: () => Navigator.pop(ctx),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primaryGold,
                    foregroundColor: AppColors.navyDark,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12.0),
                    ),
                  ),
                  child: Text(
                    'حسناً، فهمت',
                    style: AppTypography.cairo(fontWeight: FontWeight.w700),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildInfoRow(String label, String value, bool isDark) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4.0),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Flexible(
            child: Text(
              label,
              style: AppTypography.cairo(
                fontSize: 13.0,
                color: isDark
                    ? Theme.of(context).colorScheme.onSurfaceVariant
                    : Theme.of(context).colorScheme.onSurfaceVariant,
              ),
            ),
          ),
          const SizedBox(width: 8.0),
          Flexible(
            child: Text(
              value,
              style: AppTypography.cairo(
                fontSize: 13.0,
                fontWeight: FontWeight.w700,
                color: isDark ? AppColors.textWhite : AppColors.navyDark,
              ),
              textAlign: TextAlign.end,
            ),
          ),
        ],
      ),
    );
  }

  void _handleTabSelected(MerchantNavTab tab) {
    setState(() {
      _currentTab = tab;
      _isQuickActionsOpen = false;
    });

    switch (tab) {
      case MerchantNavTab.home:
        break;
      case MerchantNavTab.map:
        widget.onMap?.call();
        break;
      case MerchantNavTab.orders:
        if (widget.onOrders != null) {
          widget.onOrders!();
        } else {
          widget.onMyCargos?.call();
        }
        break;
      case MerchantNavTab.wallet:
        widget.onWallet?.call();
        break;
      case MerchantNavTab.account:
        widget.onAccount?.call();
        break;
    }
  }

  void _toggleQuickActions() {
    setState(() {
      _isQuickActionsOpen = !_isQuickActionsOpen;
    });
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        backgroundColor: isDark
            ? AppColors.navyDark
            : AppColors.backgroundLight,
        body: SafeArea(
          bottom: false,
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(
                maxWidth: AppBreakpoints.compactMax,
              ),
              child: Stack(
                children: [
                  // Main Body Layout
                  Column(
                    children: [
                      // 1. Top Header Matching Image 3
                      _buildHeader(isDark),

                      // 2. Scrollable Body Content
                      Expanded(
                        child: SingleChildScrollView(
                          physics: const BouncingScrollPhysics(),
                          padding: const EdgeInsets.symmetric(
                            horizontal: AppDimensions.spaceMd,
                            vertical: AppDimensions.spaceSm,
                          ),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              // A. Verification Notice (if unverified or pendingReview)
                              if (_effectiveStatus ==
                                  AccountVerificationStatus.unverified) ...[
                                _buildVerificationNoticeBanner(isDark),
                                const SizedBox(height: 10.0),
                              ] else if (_effectiveStatus ==
                                  AccountVerificationStatus.pendingReview) ...[
                                _buildPendingReviewBanner(isDark),
                                const SizedBox(height: 10.0),
                              ],

                              // Main services
                              _buildMainServicesSection(isDark),
                              const SizedBox(height: 22.0),

                              // Activity summary
                              _buildActivitySummarySection(isDark),
                              const SizedBox(height: 24.0),
                            ],
                          ),
                        ),
                      ),

                      // 3. Reused Bottom Nav Bar with (+)/(X) FAB toggle
                      MerchantBottomNavBar(
                        currentTab: _currentTab,
                        onTabSelected: _handleTabSelected,
                        onFabPressed: _toggleQuickActions,
                        showMapTab: true,
                        isQuickActionsOpen: _isQuickActionsOpen,
                      ),
                    ],
                  ),

                  // Backdrop Dim Barrier when Quick Actions Card is Open
                  if (_isQuickActionsOpen)
                    Positioned.fill(
                      bottom: 62.0,
                      child: GestureDetector(
                        onTap: () =>
                            setState(() => _isQuickActionsOpen = false),
                        child: Container(
                          color: Colors.black.withValues(alpha: 0.35),
                        ),
                      ),
                    ),

                  // Floating In-Screen Quick Actions Dark Card (Image 3)
                  if (_isQuickActionsOpen)
                    Positioned(
                      left: 16.0,
                      right: 16.0,
                      bottom: 70.0,
                      child: _buildQuickActionsFloatingCard(isDark),
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  void _showAiAssistantSheet() {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    String selectedTopic = 'create_order';

    String answerFor(String topic) => switch (topic) {
          'verify' =>
            'لتوثيق حسابك كعميل:\n1. اضغط على "إكمال التوثيق الآن" أو افتح حسابي.\n2. أدخل الاسم الرباعي، الجنسية، نوع الهوية ورقمها وجهة الإصدار.\n3. ارفع صورتك الشخصية وصور الهوية من الكاميرا أو المعرض ثم اضغط "توثيق الحساب".\nسيصل طلبك مباشرة لإدارة حمولة للمراجعة والاعتماد.',
          'track' =>
            'لمتابعة حمولاتك وعروض السائقين:\n• من "طلباتي" تستطيع مراجعة كل حمولة منشورة وعروض الأسعار المقدمة عليها.\n• بعد التأكيد النهائي للاتفاق وتعيين السائق، يمكنك متابعة مراحل الرحلة فور توفر التتبع.',
          'wallet' =>
            'بخصوص الدفع والمحفظة:\n• يتم التعامل بالريال اليمني (ر.ي) في الإصدار الحالي.\n• تستطيع متابعة الرصيد والمعاملات المالية من قسم "محفظتي".',
          _ =>
            'مرحباً بك في مساعد حمولة!\nلإنشاء طلب نقل جديد:\n1. اضغط على "إنشاء طلب نقل" أو زر (+) بالأسفل.\n2. أدخل بيانات الحمولة ومسار التحميل والتفريغ في النموذج الموحد.\n3. لتأكيد قبول العرض وسداد الضمان المالي، يلزم إكمال توثيق الهوية أولاً.',
        };

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: isDark ? AppColors.navyMedium : Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24.0)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) {
          Widget chip(String key, String label, IconData icon) {
            final selected = selectedTopic == key;
            return ActionChip(
              avatar: Icon(
                icon,
                size: 16.0,
                color: selected ? Colors.white : AppColors.primaryGold,
              ),
              label: Text(
                label,
                style: AppTypography.cairo(
                  fontSize: 12.0,
                  fontWeight: FontWeight.w700,
                  color: selected
                      ? Colors.white
                      : (isDark ? AppColors.textWhite : AppColors.navyDark),
                ),
              ),
              backgroundColor: selected
                  ? AppColors.primaryGold
                  : (isDark ? AppColors.navyDark : AppColors.backgroundLight),
              onPressed: () => setSheetState(() => selectedTopic = key),
            );
          }

          return Directionality(
            textDirection: TextDirection.rtl,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 16, 20, 28),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Center(
                    child: Container(
                      width: 40,
                      height: 4,
                      margin: const EdgeInsets.only(bottom: 14),
                      decoration: BoxDecoration(
                        color: isDark ? Colors.white24 : Colors.black12,
                        borderRadius: BorderRadius.circular(2),
                      ),
                    ),
                  ),
                  Row(
                    children: [
                      Container(
                        width: 42,
                        height: 42,
                        decoration: BoxDecoration(
                          color: AppColors.primaryGold.withValues(alpha: 0.16),
                          shape: BoxShape.circle,
                        ),
                        child: const Icon(
                          Icons.smart_toy_rounded,
                          color: AppColors.primaryGold,
                          size: 24,
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'مساعد حمولة الذكي',
                              style: AppTypography.cairo(
                                fontSize: 16.0,
                                fontWeight: FontWeight.w800,
                                color: isDark
                                    ? AppColors.textWhite
                                    : AppColors.navyDark,
                              ),
                            ),
                            Text(
                              'دليلك الفوري لاستخدام تطبيق حمولة',
                              style: AppTypography.cairo(
                                fontSize: 11.5,
                                color: Theme.of(
                                  context,
                                ).colorScheme.onSurfaceVariant,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    children: [
                      chip(
                        'create_order',
                        'إنشاء طلب نقل',
                        Icons.add_box_outlined,
                      ),
                      chip(
                        'verify',
                        'توثيق الحساب',
                        Icons.verified_user_outlined,
                      ),
                      chip(
                        'track',
                        'العروض والتتبع',
                        Icons.local_shipping_outlined,
                      ),
                      chip(
                        'wallet',
                        'الدفع والمحفظة',
                        Icons.account_balance_wallet_outlined,
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: isDark
                          ? AppColors.navyDark
                          : AppColors.backgroundLight,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(
                        color: isDark ? Colors.white12 : AppColors.borderLight,
                      ),
                    ),
                    child: Text(
                      answerFor(selectedTopic),
                      style: AppTypography.cairo(
                        fontSize: 13.0,
                        height: 1.65,
                        fontWeight: FontWeight.w600,
                        color: isDark ? AppColors.textWhite : AppColors.navyDark,
                      ),
                    ),
                  ),
                  const SizedBox(height: 14),
                  Row(
                    children: [
                      if (_effectiveStatus ==
                          AccountVerificationStatus.unverified)
                        Expanded(
                          child: ElevatedButton(
                            onPressed: () {
                              Navigator.pop(ctx);
                              widget.onVerifyNow?.call();
                            },
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppColors.primaryGold,
                              foregroundColor: AppColors.navyDark,
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                            child: Text(
                              'توثيق الحساب الآن',
                              style: AppTypography.cairo(
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                          ),
                        ),
                      if (_effectiveStatus ==
                              AccountVerificationStatus.unverified &&
                          widget.onSupport != null)
                        const SizedBox(width: 10),
                      if (widget.onSupport != null)
                        Expanded(
                          child: OutlinedButton.icon(
                            onPressed: () {
                              Navigator.pop(ctx);
                              widget.onSupport?.call();
                            },
                            icon: const Icon(Icons.support_agent_rounded, size: 18),
                            label: Text(
                              'خدمة العملاء',
                              style: AppTypography.cairo(
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            style: OutlinedButton.styleFrom(
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(12),
                              ),
                            ),
                          ),
                        ),
                    ],
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  /// Client greeting, avatar, and top actions.
  Widget _buildHeader(bool isDark) {
    final firstName = _greetingFirstName;

    return Container(
      padding: const EdgeInsets.fromLTRB(16.0, 10.0, 16.0, 12.0),
      decoration: BoxDecoration(
        color: isDark ? AppColors.navyDark : Colors.white,
        border: Border(
          bottom: BorderSide(
            color: isDark
                ? Colors.white.withValues(alpha: 0.06)
                : AppColors.borderLight,
          ),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          // Top Row: Avatar + Dynamic Greeting + AI Assistant & Notifications
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              // Trailing in RTL (Right): Personal Avatar & Greeting
              Expanded(
                child: InkWell(
                  onTap: widget.onAccount,
                  borderRadius: BorderRadius.circular(16.0),
                  child: Row(
                    children: [
                      // Personal Avatar Photo
                      Container(
                        width: 44.0,
                        height: 44.0,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          border: Border.all(
                            color: isDark
                                ? AppColors.slateMedium
                                : AppColors.borderLight,
                            width: 1.5,
                          ),
                          boxShadow: [
                            BoxShadow(
                              color: Colors.black.withValues(alpha: 0.06),
                              blurRadius: 6,
                              offset: const Offset(0, 2),
                            ),
                          ],
                        ),
                        child: ClipOval(
                          child: _avatarBytes != null
                              ? Image.memory(
                                  _avatarBytes!,
                                  fit: BoxFit.cover,
                                  cacheWidth: 200,
                                  errorBuilder: (context, error, stackTrace) =>
                                      Icon(
                                        Icons.person_rounded,
                                        color: isDark
                                            ? AppColors.textWhite
                                            : AppColors.navyMedium,
                                      ),
                                )
                              : Container(
                                  color: isDark
                                      ? AppColors.navyMedium
                                      : AppColors.statusNeutralBg,
                                  child: Icon(
                                    Icons.person_rounded,
                                    color: isDark
                                        ? AppColors.textWhite
                                        : AppColors.navyMedium,
                                  ),
                                ),
                        ),
                      ),
                      const SizedBox(width: 10.0),

                      // Clean Dynamic Greeting based on signed-in account name
                      Expanded(
                        child: Text(
                          firstName.isEmpty
                              ? 'أهلاً بك 👋'
                              : 'أهلاً، $firstName 👋',
                          style: AppTypography.cairo(
                            fontSize: 16.5,
                            fontWeight: FontWeight.w900,
                            color: isDark
                                ? AppColors.textWhite
                                : AppColors.navyDark,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ],
                  ),
                ),
              ),

              // Leading in RTL (Left Actions): AI App Guide Assistant & Notification Bell
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Tooltip(
                    message: 'المساعد الذكي',
                    child: InkWell(
                      onTap: _showAiAssistantSheet,
                      borderRadius: BorderRadius.circular(12),
                      child: Container(
                        width: 40.0,
                        height: 40.0,
                        decoration: BoxDecoration(
                          color: isDark ? AppColors.navyMedium : Colors.white,
                          borderRadius: BorderRadius.circular(12.0),
                          border: Border.all(
                            color: isDark
                                ? Colors.white.withValues(alpha: 0.1)
                                : AppColors.borderLight,
                          ),
                        ),
                        child: Center(
                          child: Icon(
                            Icons.smart_toy_rounded,
                            size: 21.0,
                            color: AppColors.primaryGold,
                          ),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8.0),

                  // Notification Bell Card
                  InkWell(
                    onTap: widget.onNotifications,
                    borderRadius: BorderRadius.circular(12),
                    child: Container(
                      width: 40.0,
                      height: 40.0,
                      decoration: BoxDecoration(
                        color: isDark ? AppColors.navyMedium : Colors.white,
                        borderRadius: BorderRadius.circular(12.0),
                        border: Border.all(
                          color: isDark
                              ? Colors.white.withValues(alpha: 0.1)
                              : AppColors.borderLight,
                        ),
                      ),
                      child: Stack(
                        alignment: Alignment.center,
                        children: [
                          Icon(
                            Icons.notifications_none_rounded,
                            size: 21.0,
                            color: isDark
                                ? AppColors.textWhite
                                : AppColors.navyMedium,
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ],
      ),
    );
  }

  /// Verification Notice Banner (Unverified status)
  Widget _buildVerificationNoticeBanner(bool isDark) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14.0, vertical: 12.0),
      decoration: BoxDecoration(
        color: isDark
            ? AppColors.brandOrangeSoftFill
            : AppColors.brandOrangeLight,
        borderRadius: BorderRadius.circular(16.0),
        border: Border.all(
          color: AppColors.primaryGold.withValues(alpha: 0.4),
          width: 1.2,
        ),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Container(
            padding: const EdgeInsets.all(8.0),
            decoration: BoxDecoration(
              color: AppColors.primaryGold.withValues(alpha: 0.15),
              shape: BoxShape.circle,
            ),
            child: const Icon(
              Icons.warning_amber_rounded,
              color: AppColors.goldDark,
              size: 22.0,
            ),
          ),
          const SizedBox(width: 12.0),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'حسابك غير موثق حالياً',
                  style: AppTypography.cairo(
                    fontSize: 13.0,
                    fontWeight: FontWeight.w800,
                    color: AppColors.brandOrangeText,
                  ),
                ),
                Text(
                  'وثّق هويتك الشخصية لتتمكن من إنشاء طلبات النقل والاستفادة من التأمين والحماية.',
                  style: AppTypography.cairo(
                    fontSize: 11.0,
                    color: isDark
                        ? Theme.of(context).colorScheme.onSurfaceVariant
                        : AppColors.statusNeutralText,
                    height: 1.4,
                  ),
                ),
                const SizedBox(height: 8.0),
                SizedBox(
                  height: 36.0,
                  child: ElevatedButton(
                    onPressed: widget.onVerifyNow,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primaryGold,
                      foregroundColor: AppColors.navyDark,
                      padding: const EdgeInsets.symmetric(horizontal: 16.0),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10.0),
                      ),
                      elevation: 0,
                    ),
                    child: Text(
                      'توثيق الحساب الآن',
                      style: AppTypography.cairo(
                        fontSize: 12.0,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  /// Pending Review Banner
  Widget _buildPendingReviewBanner(bool isDark) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14.0, vertical: 12.0),
      decoration: BoxDecoration(
        color: isDark ? const Color(0x2E3B82F6) : AppColors.infoBg,
        borderRadius: BorderRadius.circular(16.0),
        border: Border.all(
          color: AppColors.info.withValues(alpha: 0.4),
          width: 1.2,
        ),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Container(
            padding: const EdgeInsets.all(8.0),
            decoration: const BoxDecoration(
              color: AppColors.info,
              shape: BoxShape.circle,
            ),
            child: const Icon(
              Icons.hourglass_top_rounded,
              color: Colors.white,
              size: 20.0,
            ),
          ),
          const SizedBox(width: 12.0),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'طلب التوثيق قيد المراجعة',
                  style: AppTypography.cairo(
                    fontSize: 13.0,
                    fontWeight: FontWeight.w800,
                    color: AppColors.infoDarkBorder,
                  ),
                ),
                Text(
                  'طلب توثيق هويتك الشخصية قيد التدقيق حالياً من قِبل إدارة منصة حمولة.',
                  style: AppTypography.cairo(
                    fontSize: 11.0,
                    color: AppColors.info,
                    height: 1.4,
                  ),
                ),
                const SizedBox(height: 8.0),
                SizedBox(
                  height: 34.0,
                  child: OutlinedButton(
                    onPressed: _showVerificationDetailsModal,
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AppColors.infoDarkBorder,
                      side: const BorderSide(color: AppColors.info),
                      padding: const EdgeInsets.symmetric(horizontal: 12.0),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(8.0),
                      ),
                    ),
                    child: Text(
                      'عرض حالة التوثيق',
                      style: AppTypography.cairo(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  /// Dynamic Hero Carousel Banner with Photographic Backgrounds (Matching Image 3)
  Widget _buildMainServicesSection(bool isDark) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Section Header
        Text(
          'الخدمات الرئيسية',
          style: AppTypography.cairo(
            fontSize: 16.0,
            fontWeight: FontWeight.w900,
            color: isDark ? AppColors.textWhite : AppColors.navyDark,
          ),
        ),
        const SizedBox(height: 12.0),

        // 6 Main Services in Horizontal Scrolling Row (Matching Merchant Image 3)
        SizedBox(
          height: 124.0,
          child: SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            physics: const BouncingScrollPhysics(),
            child: Row(
              children: [
                // 1. حمولاتي
                _buildMainServiceCard(
                  title: 'حمولاتي',
                  subtitle: 'إدارة الحمولات',
                  icon: Icons.inventory_2_rounded,
                  bgColor: isDark
                      ? AppColors.brandOrangeDarkBg
                      : AppColors.brandOrangeLight,
                  borderColor: isDark
                      ? AppColors.brandOrangeText
                      : AppColors.brandOrangeBorder,
                  iconColor: AppColors.primaryGold,
                  onTap: () {
                    if (widget.onMyCargos != null) {
                      widget.onMyCargos!();
                    } else {
                      widget.onOrders?.call();
                    }
                  },
                  isDark: isDark,
                ),
                const SizedBox(width: 10.0),

                // 2. محفظتي
                _buildMainServiceCard(
                  title: 'محفظتي',
                  subtitle: 'الرصيد والمدفوعات',
                  icon: Icons.account_balance_wallet_rounded,
                  bgColor: isDark
                      ? AppColors.successDarkSurface
                      : AppColors.successBg,
                  borderColor: isDark
                      ? AppColors.successText
                      : AppColors.successDarkText,
                  iconColor: AppColors.success,
                  onTap: widget.onWallet,
                  isDark: isDark,
                ),
                const SizedBox(width: 10.0),

                // 3. عرض السائقين
                _buildMainServiceCard(
                  title: 'عرض السائقين',
                  subtitle: 'على الخريطة',
                  icon: Icons.people_alt_rounded,
                  bgColor: isDark
                      ? AppColors.infoDarkSurface
                      : AppColors.infoBg,
                  borderColor: isDark
                      ? AppColors.infoDarkBorder
                      : AppColors.infoBorder,
                  iconColor: AppColors.info,
                  onTap: widget.onMap,
                  isDark: isDark,
                ),
                const SizedBox(width: 10.0),

                // 4. إنشاء طلب نقل (إضافة طلب)
                _buildMainServiceCard(
                  title: 'إنشاء طلب نقل',
                  subtitle: 'إضافة طلب',
                  icon: Icons.local_shipping_rounded,
                  bgColor: isDark
                      ? AppColors.brandOrangeHalo
                      : AppColors.brandOrangeLight,
                  borderColor: isDark
                      ? AppColors.brandOrangeText
                      : AppColors.brandOrangeBorder,
                  iconColor: AppColors.primaryGold,
                  onTap: _handleCreateOrderTapped,
                  isDark: isDark,
                ),
                const SizedBox(width: 10.0),

                // 5. إضافة حمولة
                _buildMainServiceCard(
                  title: 'إضافة حمولة',
                  subtitle: 'تسجيل حمولة',
                  icon: Icons.post_add_rounded,
                  bgColor: isDark ? AppColors.infoDarkBg : AppColors.infoBg,
                  borderColor: isDark
                      ? AppColors.infoDarkBorder
                      : AppColors.infoBorder,
                  iconColor: AppColors.info,
                  onTap: widget.onAddCargo,
                  isDark: isDark,
                ),
                const SizedBox(width: 10.0),

                // 6. تتبع الحمولة
                _buildMainServiceCard(
                  title: 'تتبع الحمولة',
                  subtitle: 'متابعة الشحنة',
                  icon: Icons.center_focus_strong_rounded,
                  bgColor: isDark ? AppColors.infoDarkBg : AppColors.infoBg,
                  borderColor: isDark
                      ? AppColors.infoDarkBorder
                      : AppColors.infoBorder,
                  iconColor: AppColors.info,
                  onTap: _handleTrackCargoTapped,
                  isDark: isDark,
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildMainServiceCard({
    required String title,
    required String subtitle,
    required IconData icon,
    required Color bgColor,
    required Color borderColor,
    required Color iconColor,
    required VoidCallback? onTap,
    required bool isDark,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(18.0),
      child: Container(
        width: 114.0,
        padding: const EdgeInsets.symmetric(horizontal: 8.0, vertical: 12.0),
        decoration: BoxDecoration(
          color: bgColor,
          borderRadius: BorderRadius.circular(18.0),
          border: Border.all(color: borderColor, width: 1.2),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: isDark ? 0.2 : 0.04),
              blurRadius: 8.0,
              offset: const Offset(0, 3),
            ),
          ],
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            // Centered icon container
            Container(
              width: 44.0,
              height: 44.0,
              decoration: BoxDecoration(
                color: isDark ? Colors.black26 : Colors.white,
                borderRadius: BorderRadius.circular(12.0),
                boxShadow: [
                  BoxShadow(
                    color: Colors.black.withValues(alpha: 0.04),
                    blurRadius: 4,
                  ),
                ],
              ),
              child: Icon(icon, color: iconColor, size: 24.0),
            ),
            const SizedBox(height: 8.0),

            // Title
            Text(
              title,
              textAlign: TextAlign.center,
              style: AppTypography.cairo(
                fontSize: 12.0,
                fontWeight: FontWeight.w800,
                color: isDark ? AppColors.textWhite : AppColors.navyDark,
              ),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
            const SizedBox(height: 2.0),

            // Subtitle
            Text(
              subtitle,
              textAlign: TextAlign.center,
              style: AppTypography.cairo(
                fontSize: 10.0,
                fontWeight: FontWeight.w500,
                color: isDark
                    ? Theme.of(context).colorScheme.onSurfaceVariant
                    : Theme.of(context).colorScheme.onSurfaceVariant,
              ),
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
            ),
          ],
        ),
      ),
    );
  }

  /// "ملخص نشاطك" Section with dynamic metrics from Client Data
  Widget _buildActivitySummarySection(bool isDark) {
    final store = MerchantSimulationStore.instance;
    final orders = store.orders;
    final activeOrdersCount = orders
        .where((order) => order.status != MerchantOrderStatus.completed)
        .length;
    final receivedOffersCount = orders.fold<int>(
      0,
      (count, order) => count + store.getOffersForOrder(order.id).length,
    );
    final registeredCargosCount = store.cargos.length;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Section Header
        Text(
          AppStrings.activitySummarySection,
          style: AppTypography.cairo(
            fontSize: 16.0,
            fontWeight: FontWeight.w900,
            color: isDark ? AppColors.textWhite : AppColors.navyDark,
          ),
        ),
        const SizedBox(height: 12.0),

        // 3 Compact Activity Stats Cards matching Image 3
        Row(
          children: [
            MerchantStatCard(
              title: AppStrings.activeOrders,
              count: '$activeOrdersCount',
              icon: Icons.local_shipping_outlined,
              variant: MerchantStatVariant.blue,
              onTap: widget.onOrders,
            ),
            const SizedBox(width: 8.0),
            MerchantStatCard(
              title: 'عروضي',
              count: '$receivedOffersCount',
              badgeText: AppStrings.newBadge,
              icon: Icons.local_offer_outlined,
              variant: MerchantStatVariant.gold,
              onTap: widget.onMyOffers,
            ),
            const SizedBox(width: 8.0),
            MerchantStatCard(
              title: 'حمولات مسجلة',
              count: '$registeredCargosCount',
              icon: Icons.inventory_2_outlined,
              variant: MerchantStatVariant.warning,
              onTap: widget.onMyCargos,
            ),
          ],
        ),
        const SizedBox(height: 14.0),

        // Clarification Requested Banner (Strictly PublicNotes only)
        if (ProfileRepository
                .instance
                .cachedProfile
                ?.verification
                .isClarificationRequested ==
            true) ...[
          ClarificationBannerWidget(
            publicNotes: ProfileRepository
                .instance
                .cachedProfile
                ?.verification
                .publicNotes,
            onResolveClarification: () => widget.onVerifyNow?.call(),
          ),
          const SizedBox(height: 14.0),
        ],

        if (activeOrdersCount == 0 &&
            receivedOffersCount == 0 &&
            registeredCargosCount == 0)
          Text(
            'لا يوجد نشاط حتى الآن',
            style: AppTypography.cairo(
              fontSize: 12,
              color: Theme.of(context).colorScheme.onSurfaceVariant,
            ),
          ),
      ],
    );
  }

  /// Floating In-Screen Quick Actions Dark Card matching Image 3
  Widget _buildQuickActionsFloatingCard(bool isDark) {
    return Container(
      padding: const EdgeInsets.fromLTRB(12.0, 10.0, 12.0, 14.0),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.onSurface,
        borderRadius: BorderRadius.circular(22.0),
        border: Border.all(color: AppColors.slateMedium, width: 1.2),
        boxShadow: const [
          BoxShadow(
            color: Color(0x66000000),
            blurRadius: 24.0,
            offset: Offset(0, 8),
          ),
        ],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          // Subtle drag handle (Image 3)
          Container(
            width: 40.0,
            height: 4.0,
            decoration: BoxDecoration(
              color: Theme.of(context).colorScheme.onSurfaceVariant,
              borderRadius: BorderRadius.circular(2.0),
            ),
          ),
          const SizedBox(height: 12.0),

          // 2x2 Grid of Quick Actions
          Row(
            children: [
              // 1. طلب نقل (Orange Truck)
              Expanded(
                child: _buildDarkQuickActionItem(
                  title: 'طلب نقل',
                  subtitle: 'إنشاء طلب سريع',
                  icon: Icons.local_shipping_rounded,
                  iconColor: AppColors.primaryGold,
                  iconBg: AppColors.brandOrangeSoftFill,
                  onTap: () {
                    setState(() => _isQuickActionsOpen = false);
                    _handleCreateOrderTapped();
                  },
                ),
              ),
              const SizedBox(width: 8.0),

              // 2. تتبع الحمولة (Blue Tracker)
              Expanded(
                child: _buildDarkQuickActionItem(
                  title: 'تتبع الحمولة',
                  subtitle: 'متابعة حالة النقل',
                  icon: Icons.center_focus_strong_rounded,
                  iconColor: AppColors.info,
                  iconBg: AppColors.info.withValues(alpha: 0.18),
                  onTap: () {
                    setState(() => _isQuickActionsOpen = false);
                    _handleTrackCargoTapped();
                  },
                ),
              ),
            ],
          ),
          const SizedBox(height: 8.0),
          Row(
            children: [
              // 3. إضافة حمولة (Red/Pink Cargo Box)
              Expanded(
                child: _buildDarkQuickActionItem(
                  title: 'إضافة حمولة',
                  subtitle: 'تسجيل حمولة جديدة',
                  icon: Icons.inventory_2_rounded,
                  iconColor: AppColors.primaryGold,
                  iconBg: AppColors.brandOrangeSoftFill,
                  onTap: () {
                    setState(() => _isQuickActionsOpen = false);
                    widget.onAddCargo?.call();
                  },
                ),
              ),
              const SizedBox(width: 8.0),

              // 4. إضافة رصيد (Green Wallet)
              Expanded(
                child: _buildDarkQuickActionItem(
                  title: 'إضافة رصيد',
                  subtitle: 'شحن رصيد محفظتك',
                  icon: Icons.account_balance_wallet_rounded,
                  iconColor: AppColors.success,
                  iconBg: const Color(0x2E10B981),
                  onTap: () {
                    setState(() => _isQuickActionsOpen = false);
                    widget.onWallet?.call();
                  },
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildDarkQuickActionItem({
    required String title,
    required String subtitle,
    required IconData icon,
    required Color iconColor,
    required Color iconBg,
    required VoidCallback onTap,
  }) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14.0),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 8.0, vertical: 10.0),
          decoration: BoxDecoration(
            color: Theme.of(context).colorScheme.onSurface,
            borderRadius: BorderRadius.circular(14.0),
            border: Border.all(color: AppColors.slateMedium, width: 1.0),
          ),
          child: Row(
            children: [
              Container(
                width: 36.0,
                height: 36.0,
                decoration: BoxDecoration(
                  color: iconBg,
                  borderRadius: BorderRadius.circular(10.0),
                ),
                child: Center(child: Icon(icon, color: iconColor, size: 20.0)),
              ),
              const SizedBox(width: 8.0),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      title,
                      style: AppTypography.cairo(
                        fontSize: 12.0,
                        fontWeight: FontWeight.w800,
                        color: Colors.white,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    Text(
                      subtitle,
                      style: AppTypography.cairo(
                        fontSize: 9.5,
                        fontWeight: FontWeight.w500,
                        color: Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 4.0),
              const Icon(Icons.chevron_left_rounded, size: 18.0, color: null),
            ],
          ),
        ),
      ),
    );
  }
}
