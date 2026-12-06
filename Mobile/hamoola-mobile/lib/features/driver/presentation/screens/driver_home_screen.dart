import 'package:material_ui/material_ui.dart';
import 'package:flutter_application/core/theme/app_typography.dart';

import '../../../../core/database/driver_draft_migrator.dart';
import '../../../../core/storage/secure_token_storage.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../auth/data/repositories/auth_repository.dart';
import '../../../auth/data/repositories/profile_repository.dart';
import '../../../auth/domain/models/auth_simulation_store.dart';
import '../../../auth/domain/models/auth_user.dart';
import '../../data/models/driver_operational_eligibility_dto.dart';
import '../../data/repositories/driver_license_repository.dart';
import '../../domain/models/cargo_bid_opportunity.dart';
import '../../domain/models/driver_simulation_store.dart';
import '../../../merchant/domain/models/merchant_simulation_store.dart';
import '../../../merchant/presentation/widgets/merchant_bottom_nav_bar.dart';
import '../widgets/driver_bid_modal_sheet.dart';
import 'driver_order_details_screen.dart';
import 'driver_orders_screen.dart';
import 'driver_trips_screen.dart';
import 'driver_trip_tracking_screen.dart';
import 'driver_cargo_map_screen.dart';
import 'driver_account_screen.dart';
import 'driver_available_orders_screen.dart';

/// Main Dashboard and Cargo Marketplace for Truck Drivers in Hamula Platform.
/// Faithfully implements the design reference:
/// 1. Top Header: Hamula Logo, Notification Bell with unread badge (3), Driver Avatar & Greeting.
/// 2. Availability Card: Toggle switch with 'متاح الآن' / 'غير متاح', instant status change.
/// 3. Conditional Active Trip Card: Rendered only when driver has an active ongoing trip.
/// 4. Hero Banner: Professional truck on open road with 'فرص نقل جديدة بانتظارك' & 'عرض الطلبات'.
/// 5. Statistics: 3 horizontal cards (الرحلات المكتملة 18, الطلبات النشطة 2, الطلبات المتاحة 12).
/// 6. Quick Services: 4 items (رحلاتي, خريطة الحمولات, محفظتي, أرباحي).
/// 7. Available Orders: Filterable (الكل, العامة, الخاصة), detailed cards with route, price & details.
/// 8. Quick Actions Modal: Dark Navy quadrant card opened via (+) converting to (x), 4 actions:
///    - Top Right: تحديث الحالة
///    - Top Left: الطلبات المتاحة
///    - Bottom Right: طلب مساعدة
///    - Bottom Left: الإبلاغ عن مشكلة
/// 9. Bottom Navigation Bar matching Hamula design (الرئيسية, الخريطة, (+), طلباتي, حسابي).
class DriverHomeScreen extends StatefulWidget {
  final VoidCallback? onNotifications;
  final VoidCallback? onSwitchToMerchant;
  final VoidCallback? onWallet;
  final VoidCallback? onSupport;
  final VoidCallback? onLogout;
  final ValueChanged<String>? onTripDetails;
  final VoidCallback? onVerifyIdentity;
  final VoidCallback? onVerifyLicense;
  final VoidCallback? onAccount;
  final VoidCallback? onOrders;
  final VoidCallback? onTrips;
  final VoidCallback? onMap;
  final VoidCallback? onAddVehicle;
  final bool autoScrollBanner;
  final bool showBottomNavBar;
  final DriverLicenseRepository? licenseRepository;
  final DriverDraftMigrator? draftMigrator;

  const DriverHomeScreen({
    super.key,
    this.onNotifications,
    this.onSwitchToMerchant,
    this.onWallet,
    this.onSupport,
    this.onLogout,
    this.onTripDetails,
    this.onVerifyIdentity,
    this.onVerifyLicense,
    this.onAccount,
    this.onOrders,
    this.onTrips,
    this.onMap,
    this.onAddVehicle,
    this.autoScrollBanner = false,
    this.showBottomNavBar = true,
    this.licenseRepository,
    this.draftMigrator,
  });

  @override
  State<DriverHomeScreen> createState() => _DriverHomeScreenState();
}

class _DriverHomeScreenState extends State<DriverHomeScreen> {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  final ScrollController _scrollController = ScrollController();
  final GlobalKey _availableOrdersKey = GlobalKey();

  late bool _isOnline;
  String _activeFilter = 'الكل';
  bool _isQuickActionsOpen = false;
  MerchantNavTab _currentTab = MerchantNavTab.home;
  AccountVerificationStatus? _overrideVerificationStatus;
  DriverOperationalEligibilityDto? _eligibility;

  int get _activeBidsCount => DriverSimulationStore.instance.bids
      .where((bid) => bid.status == 'pending')
      .length;
  DriverActiveTrip? get _effectiveActiveTrip {
    final storeTrip = DriverSimulationStore.instance.activeTrip;
    return storeTrip?.toActiveTrip();
  }

  List<CargoBidOpportunity> get _opportunities =>
      DriverSimulationStore.instance.opportunities;

  @override
  void initState() {
    super.initState();
    final user = _currentDriverUser;
    _isOnline = user.isDriverAvailable;

    AuthSimulationStore.instance.addListener(_onStoreChanged);
    MerchantSimulationStore.instance.addListener(_onStoreChanged);
    DriverSimulationStore.instance.addListener(_onStoreChanged);
    _loadLiveProfile();
  }

  Future<void> _loadLiveProfile() async {
    try {
      final hasSession = await SecureTokenStorage.instance.hasValidSession();
      if (!hasSession) return;
      final userId = await SecureTokenStorage.instance.getUserId();
      if (userId != null && userId.isNotEmpty) {
        try {
          if (widget.draftMigrator != null) {
            await widget.draftMigrator!.migrateLegacySections(userId);
          } else {
            await DriverDraftMigrator.migrateIfNeeded(userId);
          }
        } catch (_) {}
      }

      final licenseRepo =
          widget.licenseRepository ?? DriverLicenseRepository.instance;
      late DriverOperationalEligibilityDto eligibility;
      await Future.wait([
        ProfileRepository.instance.getMyProfile(forceRefresh: true).then((p) {
          if (p != null) {
            AuthRepository.instance.syncStoreFromProfile(p);
          }
        }),
        licenseRepo.getOperationalEligibility(forceRefresh: true).then((e) {
          eligibility = e;
        }),
      ]);
      if (!mounted) return;
      setState(() {
        _eligibility = eligibility;
        if (!eligibility.isEligible && _isOnline) {
          _isOnline = false;
        }
      });
    } catch (_) {}
  }

  @override
  void dispose() {
    _scrollController.dispose();
    AuthSimulationStore.instance.removeListener(_onStoreChanged);
    MerchantSimulationStore.instance.removeListener(_onStoreChanged);
    DriverSimulationStore.instance.removeListener(_onStoreChanged);
    super.dispose();
  }

  void _onStoreChanged() {
    if (mounted) {
      setState(() {
        _isOnline = _currentDriverUser.isDriverAvailable;
      });
    }
  }

  AuthUser get _currentDriverUser {
    final store = AuthSimulationStore.instance;
    final current = store.currentUser;
    if (current != null && current.role == AuthUserRole.driver) {
      return current;
    }
    for (final user in store.users) {
      if (user.role == AuthUserRole.driver) return user;
    }
    return AuthUser(
      id: '',
      name: '',
      phone: '',
      password: '',
      role: AuthUserRole.driver,
      verificationStatus: AccountVerificationStatus.unverified,
      isDriverAvailable: false,
      createdAt: DateTime.fromMillisecondsSinceEpoch(0),
    );
  }

  AccountVerificationStatus get _verificationStatus {
    return _overrideVerificationStatus ?? _currentDriverUser.verificationStatus;
  }

  List<CargoBidOpportunity> get _filteredOpportunities {
    if (!_isOnline) return [];

    switch (_activeFilter) {
      case 'العامة':
        return _opportunities.where((c) => !c.isPrivate).toList();
      case 'الخاصة':
        return _opportunities.where((c) => c.isPrivate).toList();
      case 'مطابق لشاحنتي':
        return _opportunities
            .where(
              (c) =>
                  c.requiredTruckType.contains('براد') ||
                  c.requiredTruckType.contains('ثقيل'),
            )
            .toList();
      case 'تحميل فوري':
        return _opportunities.where((c) => c.isUrgent).toList();
      default:
        return _opportunities;
    }
  }

  void _toggleAvailability(bool value) {
    if (value && !(_eligibility?.isEligible ?? false)) {
      _showNoVehicleDialog(
        title: 'توثيق الحساب مطلوب',
        message: 'يرجى إكمال توثيق حسابك أولاً لتفعيل استقبال الطلبات.',
      );
      return;
    }
    setState(() => _isOnline = value);
    AuthSimulationStore.instance.setDriverAvailability(
      userId: _currentDriverUser.id,
      isAvailable: value,
    );
  }

  void _showNoVehicleDialog({String? title, String? message}) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    showDialog(
      context: context,
      builder: (ctx) => Directionality(
        textDirection: TextDirection.rtl,
        child: AlertDialog(
          backgroundColor: isDark ? AppColors.navyMedium : Colors.white,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
          ),
          title: Row(
            children: [
              const Icon(
                Icons.warning_amber_rounded,
                color: AppColors.brandOrange,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  title ?? 'إضافة مركبة مطلوبة لتفعيل وضع الاستعداد',
                  style: AppTypography.cairo(
                    fontSize: 15,
                    fontWeight: FontWeight.bold,
                    color: isDark ? Colors.white : AppColors.navyDark,
                  ),
                ),
              ),
            ],
          ),
          content: Text(
            message ??
                'يجب تسجيل بيانات ورخصة شاحنتك قبل التحول إلى وضع الاستعداد واستقبال طلبات النقل.',
            style: AppTypography.cairo(
              fontSize: 13,
              height: 1.5,
              color: isDark ? Colors.white70 : AppColors.textMutedLight,
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: Text(
                'إلغاء',
                style: AppTypography.cairo(
                  fontSize: 13,
                  color: isDark ? Colors.white60 : AppColors.textMutedLight,
                ),
              ),
            ),
            ElevatedButton(
              onPressed: () {
                Navigator.of(ctx).pop();
                if (widget.onAddVehicle != null) {
                  widget.onAddVehicle!();
                }
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.brandOrange,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(8),
                ),
              ),
              child: Text(
                'إضافة مركبة الآن',
                style: AppTypography.cairo(
                  fontSize: 13,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void submitFinalVerification() {
    final hasVehicle =
        _currentDriverUser.driverData?.vehicleData != null ||
        ProfileRepository.instance.cachedProfile?.driverVehicle != null;
    if (!hasVehicle) {
      _showNoVehicleDialog(
        title: 'إضافة مركبة مطلوبة لتقديم التوثيق النهائي',
        message:
            'لا يمكن تقديم طلب التوثيق النهائي أو تفعيل خدمات النقل قبل إضافة مركبة واحدة على الأقل ومستنداتها المطلوبة.',
      );
      return;
    }

    ProfileRepository.instance.submitVerification().catchError(
      (_) => null as dynamic,
    );
    AuthSimulationStore.instance.submitDriverVerification(
      userId: _currentDriverUser.id,
      driverData:
          _currentDriverUser.driverData ??
          DriverVerificationData(submittedAt: DateTime.now()),
    );
    setState(() {
      _overrideVerificationStatus = AccountVerificationStatus.pendingReview;
    });
  }

  void _scrollToAvailableOrders() {
    if (_availableOrdersKey.currentContext != null) {
      Scrollable.ensureVisible(
        _availableOrdersKey.currentContext!,
        duration: const Duration(milliseconds: 400),
        curve: Curves.easeInOut,
      );
    } else {
      _scrollController.animateTo(
        350,
        duration: const Duration(milliseconds: 400),
        curve: Curves.easeInOut,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final user = _currentDriverUser;
    final verification = _verificationStatus;

    return PopScope(
      canPop: !_isQuickActionsOpen,
      onPopInvokedWithResult: (didPop, result) {
        if (!didPop && _isQuickActionsOpen) {
          setState(() => _isQuickActionsOpen = false);
        }
      },
      child: Directionality(
        textDirection: TextDirection.rtl,
        child: Scaffold(
          key: _scaffoldKey,
          drawer: _buildDriverDrawer(),
          backgroundColor: isDark
              ? AppColors.navyDark
              : AppColors.backgroundLight,
          bottomNavigationBar: widget.showBottomNavBar
              ? MerchantBottomNavBar(
                  currentTab: _currentTab,
                  isQuickActionsOpen: _isQuickActionsOpen,
                  onTabSelected: (tab) {
                    if (_isQuickActionsOpen) {
                      setState(() => _isQuickActionsOpen = false);
                    }
                    if (tab == MerchantNavTab.home) {
                      setState(() => _currentTab = tab);
                    } else if (tab == MerchantNavTab.map) {
                      _openFreightMap();
                    } else if (tab == MerchantNavTab.orders) {
                      _openDriverOrdersModal();
                    } else if (tab == MerchantNavTab.account) {
                      if (widget.onAccount != null) {
                        widget.onAccount!();
                      } else {
                        _openDriverAccountModal();
                      }
                    }
                  },
                  onFabPressed: () {
                    setState(() => _isQuickActionsOpen = !_isQuickActionsOpen);
                  },
                )
              : null,
          body: Stack(
            children: [
              // 1. Main Scrollable Dashboard Content
              SafeArea(
                bottom: false,
                child: SingleChildScrollView(
                  controller: _scrollController,
                  physics: const BouncingScrollPhysics(),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16,
                    vertical: 12,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      // Header: Logo, Notifications (3), Driver Greeting & Avatar
                      _buildTopHeader(user, isDark),
                      const SizedBox(height: 14),

                      // Verification State Banner (if unverified or pending review)
                      _buildVerificationStateBanner(verification),

                      // Availability Status Card (shown only after operational eligibility is verified)
                      if (_eligibility?.isEligible == true) ...[
                        _buildAvailabilityCard(isDark),
                        const SizedBox(height: 14),
                      ],

                      // Conditional Active Trip Card (Only rendered when there's an ongoing trip)
                      if (_effectiveActiveTrip != null) ...[
                        _buildActiveTripCard(_effectiveActiveTrip!, isDark),
                        const SizedBox(height: 14),
                      ],

                      // 3 Statistics Cards
                      _buildStatisticsRow(isDark),
                      const SizedBox(height: 18),

                      // Quick Services
                      _buildQuickServicesSection(isDark),
                      const SizedBox(height: 20),

                      // Available Orders Section with Key for scrolling
                      Container(key: _availableOrdersKey),
                      _buildAvailableOrdersSection(isDark),

                      const SizedBox(height: 28),
                    ],
                  ),
                ),
              ),

              // 2. Dimmed Overlay when Quick Actions Modal is Open
              if (_isQuickActionsOpen) ...[
                Positioned.fill(
                  child: GestureDetector(
                    onTap: () => setState(() => _isQuickActionsOpen = false),
                    child: Container(
                      color: Colors.black.withValues(alpha: 0.58),
                    ),
                  ),
                ),

                // 3. Quick Actions Navy Quadrant Card with margins on left, right, and bottom
                Positioned(
                  left: 16,
                  right: 16,
                  bottom: 12,
                  child: _buildQuickActionsModal(isDark),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  // ===========================================================================
  // 1. TOP HEADER (رأس الشاشة)
  // ===========================================================================
  Widget _buildTopHeader(AuthUser user, bool isDark) {
    final driverName = user.displayName.trim();

    return Row(
      children: [
        // Driver Avatar & Greeting on the Left (in RTL)
        Expanded(
          child: Row(
            children: [
              Tooltip(
                message: 'القائمة الرئيسية',
                child: InkWell(
                  onTap: () => _scaffoldKey.currentState?.openDrawer(),
                  borderRadius: BorderRadius.circular(23),
                  child: Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(
                        color: AppColors.borderLight,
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
                    child: const ClipOval(
                      child: Icon(
                        Icons.person_rounded,
                        color: AppColors.info,
                        size: 26,
                      ),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Flexible(
                          child: Text(
                            driverName.isEmpty ? 'أهلاً' : 'أهلاً، $driverName',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: AppTypography.cairo(
                              fontSize: 15,
                              fontWeight: FontWeight.w900,
                              color: isDark
                                  ? AppColors.textWhite
                                  : AppColors.navyDark,
                            ),
                          ),
                        ),
                        const SizedBox(width: 4),
                        const Text('👋', style: TextStyle(fontSize: 14)),
                      ],
                    ),
                    Text(
                      'سائق في منصة حمولة',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.cairo(
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                        color: isDark
                            ? Theme.of(context).colorScheme.onSurfaceVariant
                            : Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(width: 8),

        // Notification Bell + Hamula Logo
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            InkWell(
              onTap: widget.onNotifications,
              borderRadius: BorderRadius.circular(20),
              child: Stack(
                clipBehavior: Clip.none,
                children: [
                  Container(
                    width: 36,
                    height: 36,
                    decoration: BoxDecoration(
                      color: isDark ? AppColors.navyMedium : Colors.white,
                      shape: BoxShape.circle,
                      border: Border.all(
                        color: isDark ? Colors.white12 : AppColors.borderLight,
                      ),
                    ),
                    child: Icon(
                      Icons.notifications_none_rounded,
                      color: isDark
                          ? AppColors.textWhite
                          : AppColors.navyMedium,
                      size: 20,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  'حمولة',
                  style: AppTypography.cairo(
                    fontSize: 20,
                    fontWeight: FontWeight.w900,
                    color: AppColors.infoText,
                    letterSpacing: -0.5,
                  ),
                ),
                const SizedBox(width: 4),
                const Icon(
                  Icons.local_shipping_rounded,
                  color: AppColors.info,
                  size: 22,
                ),
              ],
            ),
          ],
        ),
      ],
    );
  }

  // ===========================================================================
  // 2. AVAILABILITY CARD (حالة التوفر)
  // ===========================================================================
  Widget _buildAvailabilityCard(bool isDark) {
    final isOnline = _isOnline;
    final cardBg = isOnline
        ? (isDark
              ? AppColors.successDarkBg.withValues(alpha: 0.3)
              : AppColors.successBg)
        : (isDark ? AppColors.navyMedium : AppColors.backgroundLight);
    final borderColor = isOnline
        ? (isDark
              ? AppColors.successDark.withValues(alpha: 0.4)
              : AppColors.successBorder)
        : (isDark ? Colors.white12 : AppColors.borderLight);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: borderColor, width: 1.2),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: isDark ? 0.2 : 0.03),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Row(
        children: [
          // Switch on the right (in RTL)
          Transform.scale(
            scale: 0.85,
            child: Switch(
              value: isOnline,
              onChanged: _toggleAvailability,
              activeThumbColor: AppColors.success,
              activeTrackColor: AppColors.success.withValues(alpha: 0.4),
              inactiveThumbColor: Theme.of(
                context,
              ).colorScheme.onSurfaceVariant,
              inactiveTrackColor: isDark
                  ? Colors.white24
                  : AppColors.borderLightInput,
            ),
          ),
          const SizedBox(width: 8),

          // Label and Description
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  isOnline
                      ? 'متاح لاستقبال الطلبات'
                      : 'غير متاح لاستقبال الطلبات',
                  style: AppTypography.cairo(
                    fontSize: 13,
                    fontWeight: FontWeight.w800,
                    color: isOnline
                        ? AppColors.successDark
                        : (isDark
                              ? Theme.of(context).colorScheme.onSurfaceVariant
                              : Theme.of(context).colorScheme.onSurfaceVariant),
                  ),
                ),
                Text(
                  isOnline
                      ? 'يمكنك استقبال طلبات جديدة • متصل • متاح لاستقبال طلبات النقل والمزايدة'
                      : 'غير متصل • لن تتلقى تنبيهات بحمولات جديدة',
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppTypography.cairo(
                    fontSize: 10.5,
                    fontWeight: FontWeight.w500,
                    color: isOnline
                        ? AppColors.successDark.withValues(alpha: 0.85)
                        : (isDark
                              ? Theme.of(context).colorScheme.onSurfaceVariant
                              : Theme.of(context).colorScheme.onSurfaceVariant),
                  ),
                ),
              ],
            ),
          ),

          // Status indicator pill
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                isOnline ? 'متاح الآن' : 'غير متاح',
                style: AppTypography.cairo(
                  fontSize: 12,
                  fontWeight: FontWeight.w800,
                  color: isOnline
                      ? AppColors.successDark
                      : (isDark
                            ? Theme.of(context).colorScheme.onSurfaceVariant
                            : Theme.of(context).colorScheme.onSurfaceVariant),
                ),
              ),
              const SizedBox(width: 6),
              Container(
                width: 8,
                height: 8,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: isOnline
                      ? AppColors.successDark
                      : Theme.of(context).colorScheme.onSurfaceVariant,
                  boxShadow: isOnline
                      ? [
                          BoxShadow(
                            color: AppColors.successDark.withValues(alpha: 0.6),
                            blurRadius: 4,
                            spreadRadius: 1,
                          ),
                        ]
                      : null,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  // ===========================================================================
  // 3. CONDITIONAL ACTIVE TRIP CARD (بطاقة الرحلة النشطة)
  // ===========================================================================
  Widget _buildActiveTripCard(DriverActiveTrip trip, bool isDark) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: isDark ? AppColors.navyMedium : Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: isDark ? Colors.white12 : AppColors.borderLight,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: isDark ? 0.3 : 0.04),
            blurRadius: 10,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(6),
                decoration: BoxDecoration(
                  color: AppColors.infoBg,
                  borderRadius: BorderRadius.circular(8),
                ),
                child: const Icon(
                  Icons.navigation_rounded,
                  color: AppColors.info,
                  size: 18,
                ),
              ),
              const SizedBox(width: 8),
              Text(
                'رحلة جارية الآن',
                style: AppTypography.cairo(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w800,
                  color: AppColors.info,
                ),
              ),
              const SizedBox(width: 6),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                decoration: BoxDecoration(
                  color: isDark
                      ? AppColors.slateMedium
                      : AppColors.statusNeutralBg,
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Text(
                  trip.tripId,
                  style: AppTypography.cairo(
                    fontSize: 10.5,
                    fontWeight: FontWeight.w700,
                    color: isDark ? AppColors.textWhite : AppColors.navyDark,
                  ),
                ),
              ),
              const Spacer(),
              Flexible(
                child: Text(
                  trip.currentStatusText,
                  overflow: TextOverflow.ellipsis,
                  style: AppTypography.cairo(
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    color: AppColors.successDark,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            trip.cargoTitle,
            style: AppTypography.cairo(
              fontSize: 14,
              fontWeight: FontWeight.w800,
              color: isDark ? AppColors.textWhite : AppColors.navyDark,
            ),
          ),
          const SizedBox(height: 4),
          Row(
            children: [
              const Icon(Icons.location_on_outlined, size: 14, color: null),
              const SizedBox(width: 4),
              Expanded(
                child: Text(
                  '${trip.originCity} ← ${trip.destinationCity} • ${trip.currentCheckpoint}',
                  overflow: TextOverflow.ellipsis,
                  style: AppTypography.cairo(
                    fontSize: 11.5,
                    color: isDark
                        ? Theme.of(context).colorScheme.onSurfaceVariant
                        : Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          ElevatedButton.icon(
            onPressed: () {
              if (widget.onTripDetails != null) {
                widget.onTripDetails!(trip.tripId);
              } else {
                _openTripTracking(trip.tripId);
              }
            },
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.brandOrange,
              foregroundColor: AppColors.navyDark,
              padding: const EdgeInsets.symmetric(vertical: 8),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
            ),
            icon: const Icon(Icons.route_rounded, size: 16),
            label: Text(
              'متابعة الرحلة',
              style: AppTypography.cairo(
                fontSize: 12,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
  }

  // ===========================================================================
  // 4. HERO BANNER (بانر فرص النقل)
  // ===========================================================================
  Widget _buildStatisticsRow(bool isDark) {
    final store = DriverSimulationStore.instance;
    final completedCount = store.completedTripsCount;
    final activeOrders = store.activeOrdersCount;
    final availableCount = store.availableOpportunitiesCount;

    return Row(
      children: [
        // 1. الرحلات المكتملة (18)
        Expanded(
          child: _buildStatCard(
            title: 'الرحلات المكتملة',
            value: '$completedCount',
            icon: Icons.check_circle_rounded,
            iconColor: AppColors.successDark,
            iconBg: AppColors.successBg,
            valueColor: isDark ? AppColors.textWhite : AppColors.navyDark,
            isDark: isDark,
            onTap: () => _openDriverTripsScreen(initialCategory: 'المكتملة'),
          ),
        ),
        const SizedBox(width: 10),

        // 2. الطلبات النشطة (2)
        Expanded(
          child: _buildStatCard(
            title: 'الطلبات النشطة',
            value: '$activeOrders',
            icon: Icons.local_shipping_rounded,
            iconColor: AppColors.brandOrangePressed,
            iconBg: AppColors.brandOrangeLight,
            valueColor: AppColors.brandOrangePressed,
            isDark: isDark,
            onTap: () => _openDriverOrdersModal(initialCategory: 'النشطة'),
          ),
        ),
        const SizedBox(width: 10),

        // 3. الطلبات المتاحة (12 / 8)
        Expanded(
          child: _buildStatCard(
            title: 'الطلبات المتاحة',
            value: '$availableCount',
            icon: Icons.assignment_outlined,
            iconColor: AppColors.info,
            iconBg: AppColors.infoBg,
            valueColor: isDark ? AppColors.textWhite : AppColors.navyDark,
            isDark: isDark,
            onTap: _scrollToAvailableOrders,
          ),
        ),
      ],
    );
  }

  Widget _buildStatCard({
    required String title,
    required String value,
    required IconData icon,
    required Color iconColor,
    required Color iconBg,
    required Color valueColor,
    required bool isDark,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 12),
        decoration: BoxDecoration(
          color: isDark ? AppColors.navyMedium : Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: isDark ? Colors.white12 : AppColors.borderLight,
          ),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: isDark ? 0.2 : 0.03),
              blurRadius: 8,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            Container(
              width: 32,
              height: 32,
              decoration: BoxDecoration(color: iconBg, shape: BoxShape.circle),
              child: Icon(icon, color: iconColor, size: 18),
            ),
            const SizedBox(height: 8),
            Text(
              title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: AppTypography.cairo(
                fontSize: 10.5,
                fontWeight: FontWeight.w700,
                color: isDark
                    ? Theme.of(context).colorScheme.onSurfaceVariant
                    : Theme.of(context).colorScheme.onSurfaceVariant,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              value,
              style: AppTypography.cairo(
                fontSize: 20,
                fontWeight: FontWeight.w900,
                color: valueColor,
              ),
            ),
            const SizedBox(height: 4),
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text(
                  'عرض الكل',
                  style: AppTypography.cairo(
                    fontSize: 9.5,
                    fontWeight: FontWeight.w700,
                    color: isDark
                        ? Theme.of(context).colorScheme.onSurfaceVariant
                        : Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
                ),
                const SizedBox(width: 2),
                Icon(
                  Icons.arrow_forward_rounded,
                  size: 10,
                  color: isDark
                      ? Theme.of(context).colorScheme.onSurfaceVariant
                      : Theme.of(context).colorScheme.onSurfaceVariant,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  // ===========================================================================
  // 6. QUICK SERVICES (الخدمات السريعة)
  // ===========================================================================
  Widget _buildQuickServicesSection(bool isDark) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'الخدمات السريعة',
          style: AppTypography.cairo(
            fontSize: 15,
            fontWeight: FontWeight.w900,
            color: isDark ? AppColors.textWhite : AppColors.navyDark,
          ),
        ),
        const SizedBox(height: 12),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            // 1. رحلاتي
            _buildServiceItem(
              title: 'رحلاتي',
              icon: Icons.local_shipping_rounded,
              color: AppColors.brandOrangePressed,
              bg: AppColors.brandOrangeLight,
              isDark: isDark,
              onTap: () => _openDriverTripsScreen(),
            ),

            // 2. خريطة الحمولات
            _buildServiceItem(
              title: 'خريطة الحمولات',
              icon: Icons.map_rounded,
              color: AppColors.info,
              bg: AppColors.infoBg,
              isDark: isDark,
              onTap: _openFreightMap,
            ),

            // 3. محفظتي
            _buildServiceItem(
              title: 'محفظتي',
              icon: Icons.account_balance_wallet_rounded,
              color: AppColors.successDark,
              bg: AppColors.successBg,
              isDark: isDark,
              onTap: () {
                if (widget.onWallet != null) {
                  widget.onWallet!();
                } else {
                  _showWalletOverview();
                }
              },
            ),

            // 4. أرباحي
            _buildServiceItem(
              title: 'أرباحي',
              icon: Icons.monetization_on_rounded,
              color: AppColors.info,
              bg: AppColors.infoBg,
              isDark: isDark,
              onTap: _showEarningsOverview,
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildServiceItem({
    required String title,
    required IconData icon,
    required Color color,
    required Color bg,
    required bool isDark,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 58,
            height: 58,
            decoration: BoxDecoration(
              color: bg,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: color.withValues(alpha: 0.15)),
              boxShadow: [
                BoxShadow(
                  color: color.withValues(alpha: 0.12),
                  blurRadius: 8,
                  offset: const Offset(0, 3),
                ),
              ],
            ),
            child: Icon(icon, color: color, size: 28),
          ),
          const SizedBox(height: 6),
          Text(
            title,
            style: AppTypography.cairo(
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: isDark ? AppColors.textWhite : AppColors.navyMedium,
            ),
          ),
        ],
      ),
    );
  }

  // ===========================================================================
  // 7. AVAILABLE ORDERS SECTION (الطلبات المتاحة لك)
  // ===========================================================================
  Widget _buildAvailableOrdersSection(bool isDark) {
    final displayOrders = _filteredOpportunities.take(3).toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // Header
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'الطلبات المتاحة لك',
                  style: AppTypography.cairo(
                    fontSize: 15,
                    fontWeight: FontWeight.w900,
                    color: isDark ? AppColors.textWhite : AppColors.navyDark,
                  ),
                ),
                Text(
                  'سوق الحمولات المتاحة',
                  style: AppTypography.cairo(
                    fontSize: 11,
                    color: isDark
                        ? Theme.of(context).colorScheme.onSurfaceVariant
                        : Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
                ),
              ],
            ),
            InkWell(
              onTap: () => _openAllAvailableOrdersModal(),
              child: Row(
                children: [
                  Text(
                    'عرض الكل',
                    style: AppTypography.cairo(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: AppColors.info,
                    ),
                  ),
                  const SizedBox(width: 2),
                  const Icon(
                    Icons.arrow_forward_rounded,
                    size: 13,
                    color: AppColors.info,
                  ),
                ],
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),

        // Filter Chips: الكل, العامة, الخاصة, مطابق لشاحنتي, تحميل فوري
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          physics: const BouncingScrollPhysics(),
          child: Row(
            children: [
              _buildFilterChip('الكل', isDark),
              const SizedBox(width: 8),
              _buildFilterChip('العامة', isDark),
              const SizedBox(width: 8),
              _buildFilterChip('الخاصة', isDark),
              const SizedBox(width: 8),
              _buildFilterChip('مطابق لشاحنتي', isDark),
              const SizedBox(width: 8),
              _buildFilterChip('تحميل فوري', isDark),
            ],
          ),
        ),
        const SizedBox(height: 14),

        // If eligible & offline: inform driver that orders are hidden
        if (_eligibility?.isEligible == true && !_isOnline)
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: isDark ? AppColors.navyMedium : Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(
                color: isDark ? Colors.white12 : AppColors.borderLight,
              ),
            ),
            child: Column(
              children: [
                const Icon(
                  Icons.visibility_off_outlined,
                  size: 36,
                  color: null,
                ),
                const SizedBox(height: 8),
                Text(
                  'أنت غير متاح حالياً لاستقبال الطلبات',
                  style: AppTypography.cairo(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w800,
                    color: isDark ? AppColors.textWhite : AppColors.navyMedium,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  'قم بتفعيل حالة التوفر من الأعلى لتصفح الطلبات الجديدة وتقديم العروض.',
                  textAlign: TextAlign.center,
                  style: AppTypography.cairo(
                    fontSize: 11.5,
                    color: isDark
                        ? Theme.of(context).colorScheme.onSurfaceVariant
                        : Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
                ),
                const SizedBox(height: 12),
                ElevatedButton(
                  onPressed: () => _toggleAvailability(true),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primaryGold,
                    foregroundColor: AppColors.navyDark,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                  child: Text(
                    'تفعيل التوفر الآن',
                    style: AppTypography.cairo(fontWeight: FontWeight.w700),
                  ),
                ),
              ],
            ),
          )
        // If empty
        else if (displayOrders.isEmpty)
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: isDark ? AppColors.navyMedium : Colors.white,
              borderRadius: BorderRadius.circular(16),
            ),
            child: Column(
              children: [
                const Icon(Icons.inbox_outlined, size: 36, color: null),
                const SizedBox(height: 8),
                Text(
                  'لا توجد طلبات مناسبة حاليًا',
                  style: AppTypography.cairo(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w800,
                    color: isDark ? AppColors.textWhite : AppColors.navyMedium,
                  ),
                ),
                const SizedBox(height: 8),
                OutlinedButton.icon(
                  onPressed: () {
                    setState(() => _activeFilter = 'الكل');
                  },
                  icon: const Icon(Icons.refresh_rounded, size: 16),
                  label: Text('تحديث القائمة', style: AppTypography.cairo()),
                ),
              ],
            ),
          )
        // Render up to 3 orders
        else
          ...displayOrders.map((order) => _buildOrderCard(order, isDark)),
      ],
    );
  }

  Widget _buildFilterChip(String label, bool isDark) {
    final isSelected = _activeFilter == label;
    return ChoiceChip(
      label: Text(
        label,
        style: AppTypography.cairo(
          fontSize: 12,
          fontWeight: isSelected ? FontWeight.w800 : FontWeight.w600,
          color: isSelected
              ? Colors.white
              : (isDark
                    ? Theme.of(context).colorScheme.onSurfaceVariant
                    : Theme.of(context).colorScheme.onSurfaceVariant),
        ),
      ),
      selected: isSelected,
      selectedColor: AppColors.infoText,
      backgroundColor: isDark
          ? AppColors.navyMedium
          : AppColors.statusNeutralBg,
      side: BorderSide(
        color: isSelected
            ? AppColors.infoText
            : (isDark ? Colors.white12 : AppColors.borderLight),
      ),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      showCheckmark: false,
      onSelected: (val) {
        if (val) setState(() => _activeFilter = label);
      },
    );
  }

  Widget _buildOrderCard(CargoBidOpportunity order, bool isDark) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: isDark ? AppColors.navyMedium : Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(
          color: isDark ? Colors.white12 : AppColors.borderLight,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: isDark ? 0.25 : 0.04),
            blurRadius: 10,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: InkWell(
        onTap: () => _openOrderDetailsModal(order),
        child: Row(
          children: [
            // Chevron arrow on the rightmost (in RTL)
            const Icon(Icons.arrow_back_ios_new_rounded, size: 14, color: null),
            const SizedBox(width: 8),

            // Content details
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // Badges and Cargo Title
                  Row(
                    children: [
                      // Badge: عام or خاص
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 7,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: order.isPrivate
                              ? AppColors.successBg
                              : AppColors.infoBg,
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              order.isPrivate
                                  ? Icons.person_rounded
                                  : Icons.public_rounded,
                              size: 11,
                              color: order.isPrivate
                                  ? AppColors.successDark
                                  : AppColors.info,
                            ),
                            const SizedBox(width: 3),
                            Text(
                              order.isPrivate ? 'خاص' : 'عام',
                              style: AppTypography.cairo(
                                fontSize: 10,
                                fontWeight: FontWeight.w800,
                                color: order.isPrivate
                                    ? AppColors.successDark
                                    : AppColors.info,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          order.title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: AppTypography.cairo(
                            fontSize: 14.5,
                            fontWeight: FontWeight.w900,
                            color: isDark
                                ? AppColors.textWhite
                                : AppColors.navyDark,
                          ),
                        ),
                      ),
                      if (order.isUrgent) ...[
                        const SizedBox(width: 6),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 6,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: isDark
                                ? AppColors.warningDarkBg
                                : AppColors.warningBg,
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(
                            'تحميل فوري اليوم',
                            style: AppTypography.cairo(
                              fontSize: 9.5,
                              fontWeight: FontWeight.w700,
                              color: isDark
                                  ? AppColors.warningDarkText
                                  : AppColors.warningText,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                  const SizedBox(height: 8),

                  // Route: Origin <---> Destination
                  Row(
                    children: [
                      // Origin (Green Pin)
                      Flexible(
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(
                              Icons.location_on,
                              size: 14,
                              color: AppColors.successDark,
                            ),
                            const SizedBox(width: 2),
                            Flexible(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Text(
                                    order.originCity,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: AppTypography.cairo(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w800,
                                      color: isDark
                                          ? AppColors.textWhite
                                          : AppColors.navyMedium,
                                    ),
                                  ),
                                  Text(
                                    'نقطة التحميل',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: AppTypography.cairo(
                                      fontSize: 9.5,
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
                      ),

                      const Padding(
                        padding: EdgeInsets.symmetric(horizontal: 4),
                        child: Icon(
                          Icons.compare_arrows_rounded,
                          size: 16,
                          color: null,
                        ),
                      ),

                      // Destination (Red Pin)
                      Flexible(
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(
                              Icons.location_on,
                              size: 14,
                              color: AppColors.error,
                            ),
                            const SizedBox(width: 2),
                            Flexible(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Text(
                                    order.destinationCity,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: AppTypography.cairo(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w800,
                                      color: isDark
                                          ? AppColors.textWhite
                                          : AppColors.navyMedium,
                                    ),
                                  ),
                                  Text(
                                    'الوجهة',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: AppTypography.cairo(
                                      fontSize: 9.5,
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
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),

                  // Distance, Price & Action Button (Using Wrap to avoid overflow)
                  Wrap(
                    alignment: WrapAlignment.spaceBetween,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    spacing: 8,
                    runSpacing: 6,
                    children: [
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.attach_money_rounded,
                            size: 14,
                            color: AppColors.successDark,
                          ),
                          Text(
                            '${order.targetBudgetYmr.toString()} ريال',
                            style: AppTypography.cairo(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w800,
                              color: AppColors.successDark,
                            ),
                          ),
                        ],
                      ),
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.straighten_rounded,
                            size: 14,
                            color: null,
                          ),
                          const SizedBox(width: 2),
                          Text(
                            '${order.distanceKm} كم',
                            style: AppTypography.cairo(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w600,
                              color: isDark
                                  ? Theme.of(
                                      context,
                                    ).colorScheme.onSurfaceVariant
                                  : Theme.of(
                                      context,
                                    ).colorScheme.onSurfaceVariant,
                            ),
                          ),
                        ],
                      ),
                      if (order.requiredTruckType.isNotEmpty)
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 6,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: isDark
                                ? AppColors.slateMedium
                                : AppColors.statusNeutralBg,
                            borderRadius: BorderRadius.circular(4),
                          ),
                          child: Text(
                            order.requiredTruckType,
                            style: AppTypography.cairo(
                              fontSize: 10,
                              fontWeight: FontWeight.w600,
                              color: isDark
                                  ? Theme.of(
                                      context,
                                    ).colorScheme.onSurfaceVariant
                                  : Theme.of(
                                      context,
                                    ).colorScheme.onSurfaceVariant,
                            ),
                          ),
                        ),
                      ElevatedButton(
                        onPressed: () {
                          if (order.isPrivate) {
                            _openOrderDetailsModal(order);
                          } else {
                            _openBidModal(order);
                          }
                        },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primaryGold,
                          foregroundColor: AppColors.navyDark,
                          padding: const EdgeInsets.symmetric(
                            horizontal: 10,
                            vertical: 4,
                          ),
                          minimumSize: const Size(0, 28),
                          tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(6),
                          ),
                        ),
                        child: Text(
                          order.isPrivate ? 'عرض التفاصيل' : 'تقديم عرض سعر',
                          style: AppTypography.cairo(
                            fontSize: 10.5,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(width: 10),

            // Cargo Thumbnail on Left (in RTL)
            ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: Container(
                width: 74,
                height: 74,
                color: isDark
                    ? AppColors.slateMedium
                    : AppColors.statusNeutralBg,
                child: order.imageAsset?.isNotEmpty == true
                    ? Image.asset(
                        order.imageAsset!,
                        fit: BoxFit.cover,
                        errorBuilder: (context, error, stackTrace) =>
                            const Icon(
                              Icons.inventory_2_rounded,
                              size: 32,
                              color: null,
                            ),
                      )
                    : const Icon(
                        Icons.inventory_2_rounded,
                        size: 32,
                        color: null,
                      ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ===========================================================================
  // 8. QUICK ACTIONS MODAL (بطاقة الإجراءات السريعة عند الضغط على (+))
  // ===========================================================================
  Widget _buildQuickActionsModal(bool isDark) {
    return Container(
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.onSurface, // Dark Navy
        borderRadius: BorderRadius.circular(24),
        border: Border.all(
          color: Colors.white.withValues(alpha: 0.12),
          width: 1,
        ),
        boxShadow: const [
          BoxShadow(
            color: Colors.black54,
            blurRadius: 20,
            offset: Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const SizedBox(height: 10),
          // Small Top Drag Handle
          Center(
            child: Container(
              width: 44,
              height: 4.5,
              decoration: BoxDecoration(
                color: Colors.white.withValues(alpha: 0.3),
                borderRadius: BorderRadius.circular(2.5),
              ),
            ),
          ),
          const SizedBox(height: 14),

          // 4 Quadrants divided by thin white lines forming a (+)
          SizedBox(
            height: 180,
            child: Stack(
              children: [
                // Quadrant Grid: 2 rows x 2 columns
                Column(
                  children: [
                    // Top Row
                    Expanded(
                      child: Row(
                        children: [
                          // Top Right in RTL: تحديث الحالة (Green)
                          Expanded(
                            child: _buildQuadrantItem(
                              title: 'تحديث الحالة',
                              icon: Icons.power_settings_new_rounded,
                              iconBg: AppColors.successDark,
                              onTap: () {
                                setState(() => _isQuickActionsOpen = false);
                                _showAvailabilityToggleModal();
                              },
                            ),
                          ),

                          // Top Left in RTL: الطلبات المتاحة (Blue)
                          Expanded(
                            child: _buildQuadrantItem(
                              title: 'الطلبات المتاحة',
                              icon: Icons.local_shipping_rounded,
                              iconBg: AppColors.info,
                              onTap: () {
                                setState(() {
                                  _isQuickActionsOpen = false;
                                  _activeFilter = 'الكل';
                                });
                                _scrollToAvailableOrders();
                              },
                            ),
                          ),
                        ],
                      ),
                    ),

                    // Bottom Row
                    Expanded(
                      child: Row(
                        children: [
                          // Bottom Right in RTL: طلب مساعدة (Purple)
                          Expanded(
                            child: _buildQuadrantItem(
                              title: 'طلب مساعدة',
                              icon: Icons.headset_mic_rounded,
                              iconBg: AppColors.info,
                              onTap: () {
                                setState(() => _isQuickActionsOpen = false);
                                _showRequestHelpModal();
                              },
                            ),
                          ),

                          // Bottom Left in RTL: الإبلاغ عن مشكلة (Red)
                          Expanded(
                            child: _buildQuadrantItem(
                              title: 'الإبلاغ عن مشكلة',
                              icon: Icons.warning_rounded,
                              iconBg: AppColors.primaryGold,
                              onTap: () {
                                setState(() => _isQuickActionsOpen = false);
                                _showReportIssueModal();
                              },
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),

                // Thin Horizontal Center Divider
                Center(
                  child: Container(
                    height: 0.8,
                    color: Colors.white.withValues(alpha: 0.2),
                  ),
                ),

                // Thin Vertical Center Divider
                Center(
                  child: Container(
                    width: 0.8,
                    color: Colors.white.withValues(alpha: 0.2),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),
        ],
      ),
    );
  }

  Widget _buildQuadrantItem({
    required String title,
    required IconData icon,
    required Color iconBg,
    required VoidCallback onTap,
  }) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        onTap: onTap,
        child: Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: iconBg,
                  borderRadius: BorderRadius.circular(12),
                  boxShadow: [
                    BoxShadow(
                      color: iconBg.withValues(alpha: 0.4),
                      blurRadius: 8,
                      offset: const Offset(0, 3),
                    ),
                  ],
                ),
                child: Icon(icon, color: Colors.white, size: 24),
              ),
              const SizedBox(height: 8),
              Text(
                title,
                textAlign: TextAlign.center,
                style: AppTypography.cairo(
                  fontSize: 13,
                  fontWeight: FontWeight.w700,
                  color: Colors.white,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  // ===========================================================================
  // 9. MODALS & DIALOGS FOR QUICK ACTIONS
  // ===========================================================================

  /// Action 1: تحديث الحالة Modal
  void _showAvailabilityToggleModal() {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) {
          final isDark = Theme.of(ctx).brightness == Brightness.dark;
          bool tempOnline = _isOnline;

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
                  Row(
                    children: [
                      const Icon(
                        Icons.power_settings_new_rounded,
                        color: AppColors.success,
                        size: 24,
                      ),
                      const SizedBox(width: 8),
                      Text(
                        'تحديث حالة التوفر',
                        style: AppTypography.cairo(
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                          color: isDark
                              ? AppColors.textWhite
                              : AppColors.navyDark,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'حدد ما إذا كنت متاحاً الآن لتلقي طلبات جديدة أو ترغب في أخذ استراحة.',
                    style: AppTypography.cairo(
                      fontSize: 12,
                      color: isDark
                          ? Theme.of(context).colorScheme.onSurfaceVariant
                          : Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                  const SizedBox(height: 16),
                  InkWell(
                    onTap: () => setSheetState(() => tempOnline = true),
                    borderRadius: BorderRadius.circular(12),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 12,
                      ),
                      decoration: BoxDecoration(
                        color: tempOnline
                            ? AppColors.success.withValues(alpha: 0.1)
                            : Colors.transparent,
                        border: Border.all(
                          color: tempOnline
                              ? AppColors.success
                              : Colors.grey.withValues(alpha: 0.3),
                          width: tempOnline ? 1.5 : 1,
                        ),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Row(
                        children: [
                          Icon(
                            tempOnline
                                ? Icons.radio_button_checked
                                : Icons.radio_button_off,
                            color: tempOnline
                                ? AppColors.success
                                : (isDark
                                      ? AppColors.textSubtle
                                      : AppColors.textMutedLight),
                            size: 20,
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'متاح الآن لاستقبال الطلبات',
                                  style: AppTypography.cairo(
                                    fontWeight: FontWeight.w700,
                                    fontSize: 13,
                                  ),
                                ),
                                Text(
                                  'ستظهر لك جميع الطلبات المتوافقة مع ناقلتك',
                                  style: AppTypography.cairo(
                                    fontSize: 11,
                                    color: isDark
                                        ? AppColors.textSubtle
                                        : AppColors.textMutedLight,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  InkWell(
                    onTap: () => setSheetState(() => tempOnline = false),
                    borderRadius: BorderRadius.circular(12),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 12,
                      ),
                      decoration: BoxDecoration(
                        color: !tempOnline
                            ? Theme.of(context).colorScheme.onSurfaceVariant
                                  .withValues(alpha: 0.1)
                            : Colors.transparent,
                        border: Border.all(
                          color: !tempOnline
                              ? Theme.of(context).colorScheme.onSurfaceVariant
                              : Colors.grey.withValues(alpha: 0.3),
                          width: !tempOnline ? 1.5 : 1,
                        ),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Row(
                        children: [
                          Icon(
                            !tempOnline
                                ? Icons.radio_button_checked
                                : Icons.radio_button_off,
                            color: !tempOnline
                                ? Theme.of(context).colorScheme.onSurfaceVariant
                                : (isDark
                                      ? AppColors.textSubtle
                                      : AppColors.textMutedLight),
                            size: 20,
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'غير متاح حالياً (استراحة)',
                                  style: AppTypography.cairo(
                                    fontWeight: FontWeight.w700,
                                    fontSize: 13,
                                  ),
                                ),
                                Text(
                                  'لن تتلقى إشعارات بطلبات جديدة ولن تتأثر رحلاتك النشطة',
                                  style: AppTypography.cairo(
                                    fontSize: 11,
                                    color: isDark
                                        ? AppColors.textSubtle
                                        : AppColors.textMutedLight,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  ElevatedButton(
                    onPressed: () {
                      _toggleAvailability(tempOnline);
                      Navigator.pop(ctx);
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Text(
                            tempOnline
                                ? 'تم تحديث الحالة: أنت الآن متاح لاستقبال الطلبات'
                                : 'تم تحديث الحالة: أنت الآن غير متاح',
                            style: AppTypography.cairo(),
                          ),
                        ),
                      );
                    },
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primaryGold,
                      foregroundColor: AppColors.navyDark,
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(12),
                      ),
                    ),
                    child: Text(
                      'تأكيد وحفظ الحالة',
                      style: AppTypography.cairo(fontWeight: FontWeight.w800),
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  /// Action 2: الإبلاغ عن مشكلة Modal
  void _showReportIssueModal() {
    final typeCtrl = TextEditingController(
      text: 'مشكلة في مسار الرحلة أو التحميل',
    );
    final descCtrl = TextEditingController();

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => Directionality(
        textDirection: TextDirection.rtl,
        child: Padding(
          padding: EdgeInsets.only(
            bottom: MediaQuery.of(ctx).viewInsets.bottom,
          ),
          child: Container(
            padding: const EdgeInsets.all(20),
            decoration: const BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    const Icon(
                      Icons.warning_rounded,
                      color: AppColors.primaryGold,
                      size: 24,
                    ),
                    const SizedBox(width: 8),
                    Text(
                      'الإبلاغ عن مشكلة',
                      style: AppTypography.cairo(
                        fontSize: 16,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                DropdownButtonFormField<String>(
                  initialValue: typeCtrl.text,
                  isExpanded: true,
                  decoration: InputDecoration(
                    labelText: 'نوع المشكلة',
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                  items: const [
                    DropdownMenuItem(
                      value: 'مشكلة في مسار الرحلة أو التحميل',
                      child: Text(
                        'مشكلة في مسار الرحلة أو التحميل',
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    DropdownMenuItem(
                      value: 'عطل فني في الناقلة',
                      child: Text(
                        'عطل فني في الناقلة',
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    DropdownMenuItem(
                      value: 'صعوبة الوصول لنقطة التسليم',
                      child: Text(
                        'صعوبة الوصول لنقطة التسليم',
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    DropdownMenuItem(
                      value: 'مشكلة مالية أو في المستحقات',
                      child: Text(
                        'مشكلة مالية أو في المستحقات',
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    DropdownMenuItem(
                      value: 'أخرى',
                      child: Text('أخرى', overflow: TextOverflow.ellipsis),
                    ),
                  ],
                  onChanged: (val) {
                    if (val != null) typeCtrl.text = val;
                  },
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: descCtrl,
                  maxLines: 3,
                  decoration: InputDecoration(
                    labelText: 'وصف المشكلة بالتفصيل',
                    hintText:
                        'يرجى كتابة تفاصيل المشكلة ليتمكن فريق الدعم من مساعدتك...',
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                OutlinedButton.icon(
                  onPressed: () {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(
                        content: Text(
                          'إرفاق صورة',
                          style: AppTypography.cairo(),
                        ),
                      ),
                    );
                  },
                  icon: const Icon(Icons.attach_file_rounded),
                  label: Text(
                    'إرفاق صورة للمشكلة (اختياري)',
                    style: AppTypography.cairo(),
                  ),
                ),
                const SizedBox(height: 16),
                Row(
                  children: [
                    Expanded(
                      child: TextButton(
                        onPressed: () => Navigator.pop(ctx),
                        child: Text(
                          'إلغاء',
                          style: AppTypography.cairo(
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      flex: 2,
                      child: ElevatedButton(
                        onPressed: () {
                          if (descCtrl.text.trim().isEmpty) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                content: Text(
                                  'يرجى كتابة وصف للمشكلة أولاً',
                                  style: AppTypography.cairo(),
                                ),
                              ),
                            );
                            return;
                          }
                          Navigator.pop(ctx);
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text(
                                'تعذر إرسال البلاغ حالياً',
                                style: AppTypography.cairo(),
                              ),
                              backgroundColor: AppColors.successDark,
                            ),
                          );
                        },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primaryGold,
                          foregroundColor: AppColors.navyDark,
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                        child: Text(
                          'إرسال البلاغ',
                          style: AppTypography.cairo(
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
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

  /// Action 3: طلب مساعدة Modal
  void _showRequestHelpModal() {
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (ctx) => Directionality(
        textDirection: TextDirection.rtl,
        child: Container(
          padding: const EdgeInsets.all(20),
          decoration: const BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  const Icon(
                    Icons.headset_mic_rounded,
                    color: AppColors.info,
                    size: 24,
                  ),
                  const SizedBox(width: 8),
                  Text(
                    'مركز المساعدة والدعم',
                    style: AppTypography.cairo(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              ListTile(
                leading: const CircleAvatar(
                  backgroundColor: AppColors.infoBg,
                  child: Icon(
                    Icons.phone_in_talk_rounded,
                    color: AppColors.info,
                  ),
                ),
                title: Text(
                  'غرفة طوارئ النقل واللوجستيات',
                  style: AppTypography.cairo(fontWeight: FontWeight.w700),
                ),
                subtitle: Text(
                  'خدمة الدعم',
                  style: AppTypography.cairo(fontSize: 11),
                ),
                onTap: () {
                  Navigator.pop(ctx);
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text(
                        'خدمة الدعم غير متاحة حالياً',
                        style: AppTypography.cairo(),
                      ),
                    ),
                  );
                },
              ),
              ListTile(
                leading: const CircleAvatar(
                  backgroundColor: AppColors.infoBg,
                  child: Icon(
                    Icons.chat_bubble_outline_rounded,
                    color: AppColors.info,
                  ),
                ),
                title: Text(
                  'محادثة الدعم المباشر',
                  style: AppTypography.cairo(fontWeight: FontWeight.w700),
                ),
                subtitle: Text(
                  'تواصل فورياً مع فريق مساندة السائقين',
                  style: AppTypography.cairo(fontSize: 11),
                ),
                onTap: () {
                  Navigator.pop(ctx);
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text(
                        'جاري بدء المحادثة مع الدعم الفني...',
                        style: AppTypography.cairo(),
                      ),
                    ),
                  );
                },
              ),
              ListTile(
                leading: const CircleAvatar(
                  backgroundColor: AppColors.goldLight,
                  child: Icon(
                    Icons.help_outline_rounded,
                    color: AppColors.goldDark,
                  ),
                ),
                title: Text(
                  'الأسئلة الشائعة للسائقين',
                  style: AppTypography.cairo(fontWeight: FontWeight.w700),
                ),
                subtitle: Text(
                  'إرشادات الحمولات والأوزان والتحصيل',
                  style: AppTypography.cairo(fontSize: 11),
                ),
                onTap: () {
                  Navigator.pop(ctx);
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text(
                        'فتح صفحة الأسئلة الشائعة...',
                        style: AppTypography.cairo(),
                      ),
                    ),
                  );
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  /// Order Details: Opens full DriverOrderDetailsScreen
  void _openOrderDetailsModal(CargoBidOpportunity order) {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => DriverOrderDetailsScreen(
          cargo: order,
          onBack: () => Navigator.of(context).pop(),
        ),
      ),
    );
  }

  void _showPendingReviewDialog() {
    showDialog(
      context: context,
      builder: (ctx) => Directionality(
        textDirection: TextDirection.rtl,
        child: AlertDialog(
          title: Text(
            'الطلب قيد المراجعة',
            style: AppTypography.cairo(fontWeight: FontWeight.w800),
          ),
          content: Text(
            'طلبك قيد المراجعة حالياً. سيتم تفعيل تقديم عروض الأسعار فور اكتمال المراجعة.',
            style: AppTypography.cairo(),
          ),
          actions: [
            ElevatedButton(
              onPressed: () => Navigator.pop(ctx),
              child: Text('حسناً', style: AppTypography.cairo()),
            ),
          ],
        ),
      ),
    );
  }

  // ===========================================================================
  // 10. NAVIGATION HELPERS (الخريطة, طلباتي, حسابي)
  // ===========================================================================
  void _openFreightMap() {
    if (widget.onMap != null) {
      widget.onMap!();
    } else {
      Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) =>
              DriverCargoMapScreen(onBack: () => Navigator.of(context).pop()),
        ),
      );
    }
  }

  void _openDriverOrdersModal({String? initialCategory}) {
    if (widget.onOrders != null) {
      widget.onOrders!();
    } else {
      Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => DriverOrdersScreen(
            initialCategory: initialCategory,
            onBack: () => Navigator.of(context).pop(),
            onTripDetails: (tripId) => _openTripTracking(tripId),
          ),
        ),
      );
    }
  }

  void _openDriverTripsScreen({String? initialCategory}) {
    if (widget.onTrips != null) {
      widget.onTrips!();
    } else {
      Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => DriverTripsScreen(
            initialCategory: initialCategory,
            onBack: () => Navigator.of(context).pop(),
            onTripDetails: (tripId) => _openTripTracking(tripId),
          ),
        ),
      );
    }
  }

  void _openTripTracking([String? tripId]) {
    final activeTripId = tripId ?? _effectiveActiveTrip?.tripId;
    if (activeTripId == null || activeTripId.isEmpty) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('لا توجد رحلة نشطة')));
      return;
    }
    if (widget.onTripDetails != null) {
      widget.onTripDetails!(activeTripId);
    } else {
      Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) => DriverTripTrackingScreen(
            tripId: activeTripId,
            onBack: () => Navigator.of(context).pop(),
          ),
        ),
      );
    }
  }

  void _openDriverAccountModal() {
    if (widget.onAccount != null) {
      widget.onAccount!();
    } else {
      Navigator.of(context).push(
        MaterialPageRoute(
          builder: (_) =>
              DriverAccountScreen(onBack: () => Navigator.of(context).pop()),
        ),
      );
    }
  }

  void _openAllAvailableOrdersModal() {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => DriverAvailableOrdersScreen(
          initialFilter: _activeFilter,
          onBack: () => Navigator.of(context).pop(),
        ),
      ),
    );
  }

  void _showEarningsOverview() {
    final store = DriverSimulationStore.instance;
    showDialog(
      context: context,
      builder: (ctx) => Directionality(
        textDirection: TextDirection.rtl,
        child: AlertDialog(
          title: Row(
            children: [
              const Icon(Icons.monetization_on_rounded, color: AppColors.info),
              const SizedBox(width: 8),
              Text(
                'أرباحي والتحصيلات',
                style: AppTypography.cairo(fontWeight: FontWeight.w800),
              ),
            ],
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'عروضي النشطة: $_activeBidsCount معلقة',
                style: AppTypography.cairo(fontSize: 13),
              ),
              const SizedBox(height: 6),
              Text(
                'الرحلات المكتملة: ${store.completedTripsCount}',
                style: AppTypography.cairo(fontSize: 13),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: Text('إغلاق', style: AppTypography.cairo()),
            ),
          ],
        ),
      ),
    );
  }

  void _showWalletOverview() {
    final walletStore = MerchantSimulationStore.instance;
    final balance = walletStore.getBalanceForRole(AuthUserRole.driver);
    final pendingBalance = walletStore.getPendingBalanceForRole(
      AuthUserRole.driver,
    );
    showDialog(
      context: context,
      builder: (ctx) => Directionality(
        textDirection: TextDirection.rtl,
        child: AlertDialog(
          title: Row(
            children: [
              const Icon(
                Icons.account_balance_wallet_rounded,
                color: AppColors.successDark,
              ),
              const SizedBox(width: 8),
              Text(
                'محفظة السائق',
                style: AppTypography.cairo(fontWeight: FontWeight.w800),
              ),
            ],
          ),
          content: Text(
            'الرصيد المتاح: ${balance.toStringAsFixed(0)} ر.ي\nالرصيد المعلق: ${pendingBalance.toStringAsFixed(0)} ر.ي',
            style: AppTypography.cairo(height: 1.6),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: Text('إغلاق', style: AppTypography.cairo()),
            ),
          ],
        ),
      ),
    );
  }

  // Verification state banner for prompt 04 backward compatibility
  Widget _buildVerificationStateBanner(AccountVerificationStatus status) {
    if (status == AccountVerificationStatus.unverified) {
      return Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: AppColors.goldLight,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppColors.primaryGold, width: 1.2),
        ),
        child: Row(
          children: [
            const Icon(
              Icons.warning_amber_rounded,
              color: AppColors.goldDark,
              size: 20,
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                'حسابك غير موثق',
                style: AppTypography.cairo(
                  fontWeight: FontWeight.w800,
                  fontSize: 13,
                  color: AppColors.goldText,
                ),
              ),
            ),
            ElevatedButton(
              onPressed: _openNextVerificationStep,
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.goldDark,
                foregroundColor: Colors.white,
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 4,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(8),
                ),
              ),
              child: Text(
                'استكمال التوثيق',
                style: AppTypography.cairo(
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        ),
      );
    } else if (status == AccountVerificationStatus.pendingReview) {
      return Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: AppColors.infoBg,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppColors.info, width: 1.2),
        ),
        child: Row(
          children: [
            const Icon(
              Icons.access_time_rounded,
              color: AppColors.info,
              size: 20,
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                'طلب التوثيق قيد المراجعة',
                style: AppTypography.cairo(
                  fontWeight: FontWeight.w800,
                  fontSize: 13,
                  color: AppColors.infoDarkBorder,
                ),
              ),
            ),
            OutlinedButton(
              onPressed: _showPendingReviewDialog,
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.info,
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 4,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(8),
                ),
              ),
              child: Text(
                'عرض الطلب',
                style: AppTypography.cairo(
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        ),
      );
    } else if (status == AccountVerificationStatus.verified) {
      // Requirement 3: Removed 'معتمد حساب موثق ومؤهل لتقديم عروض الأسعار' banner from home screen
      return const SizedBox.shrink();
    }
    return const SizedBox.shrink();
  }

  Widget _buildDriverDrawer() {
    return Drawer(
      child: ListView(
        padding: EdgeInsets.zero,
        children: [
          DrawerHeader(
            decoration: const BoxDecoration(color: AppColors.infoText),
            padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                const CircleAvatar(
                  radius: 20,
                  child: Icon(Icons.person_outline_rounded),
                ),
                const SizedBox(height: 6),
                Text(
                  _currentDriverUser.name.trim().isEmpty
                      ? 'السائق'
                      : _currentDriverUser.name,
                  style: AppTypography.cairo(
                    fontSize: 15,
                    fontWeight: FontWeight.bold,
                    color: Colors.white,
                  ),
                ),
                Text(
                  _currentDriverUser.driverData?.vehicleData == null
                      ? 'لا توجد مركبة مسجلة'
                      : 'بيانات المركبة',
                  style: AppTypography.cairo(
                    fontSize: 11,
                    color: Colors.white70,
                  ),
                ),
              ],
            ),
          ),
          ListTile(
            leading: const Icon(Icons.account_balance_wallet_outlined),
            title: Text('محفظتي', style: AppTypography.cairo()),
            onTap: () {
              Navigator.pop(context);
              widget.onWallet?.call();
            },
          ),
          ListTile(
            leading: const Icon(Icons.headset_mic_outlined),
            title: Text('خدمة العملاء والدعم', style: AppTypography.cairo()),
            onTap: () {
              Navigator.pop(context);
              widget.onSupport?.call();
            },
          ),
          ListTile(
            leading: const Icon(
              Icons.logout,
              color: AppColors.statusNeutralText,
            ),
            title: Text(
              'تسجيل الخروج',
              style: AppTypography.cairo(color: AppColors.statusNeutralText),
            ),
            onTap: () {
              Navigator.pop(context);
              widget.onLogout?.call();
            },
          ),
        ],
      ),
    );
  }

  void _openNextVerificationStep() {
    final elig = _eligibility;
    if (elig == null || !elig.isIdentityApproved) {
      if (widget.onVerifyIdentity != null) {
        widget.onVerifyIdentity!();
        return;
      }
    }
    if (elig != null && !elig.isDriverLicenseValid) {
      if (widget.onVerifyLicense != null) {
        widget.onVerifyLicense!();
        return;
      }
    }
    if (widget.onAddVehicle != null) {
      widget.onAddVehicle!();
      return;
    }
    widget.onVerifyIdentity?.call();
  }

  void _openBidModal(CargoBidOpportunity cargo) {
    if (_verificationStatus == AccountVerificationStatus.unverified) {
      showDialog(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text(
            'توثيق الحساب مطلوب',
            style: AppTypography.cairo(fontWeight: FontWeight.bold),
          ),
          content: Text(
            'يلزم إكمال إدخال بيانات الهوية والرخصة والناقلة لتقديم عروض الأسعار.',
            style: AppTypography.cairo(),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: Text('إلغاء', style: AppTypography.cairo()),
            ),
            ElevatedButton(
              onPressed: () {
                Navigator.pop(ctx);
                _openNextVerificationStep();
              },
              child: Text('استكمال البيانات', style: AppTypography.cairo()),
            ),
          ],
        ),
      );
      return;
    }

    if (_verificationStatus == AccountVerificationStatus.pendingReview) {
      showDialog(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text(
            'الطلب قيد المراجعة',
            style: AppTypography.cairo(fontWeight: FontWeight.bold),
          ),
          content: Text(
            'طلب التوثيق قيد المراجعة حالياً. سيتم إتاحة تقديم عروض الأسعار فور اعتماد الحساب من إدارة حمولة.',
            style: AppTypography.cairo(),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: Text('حسناً', style: AppTypography.cairo()),
            ),
          ],
        ),
      );
      return;
    }

    DriverBidModalSheet.show(context, cargo: cargo);
  }
}
