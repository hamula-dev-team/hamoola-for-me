import 'package:flutter_application/core/database/driver_draft_migrator.dart';
import 'package:flutter_application/core/storage/secure_token_storage.dart';
import 'package:flutter_application/core/theme/app_typography.dart';
import 'package:flutter_application/features/driver/data/models/driver_license_draft_dtos.dart';
import 'package:flutter_application/features/driver/data/models/driver_operational_eligibility_dto.dart';
import 'package:flutter_application/features/driver/data/models/vehicle_draft_dtos.dart';
import 'package:flutter_application/features/driver/data/repositories/driver_license_repository.dart';
import 'package:flutter_application/features/driver/data/repositories/driver_vehicle_repository.dart';
import 'package:material_ui/material_ui.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../auth/data/models/profile_dtos.dart';
import '../../../auth/data/repositories/auth_repository.dart';
import '../../../auth/data/repositories/profile_repository.dart';
import '../../../merchant/presentation/widgets/merchant_bottom_nav_bar.dart';

class DriverAccountScreen extends StatefulWidget {
  final VoidCallback? onBack;
  final VoidCallback? onHome;
  final VoidCallback? onOrders;
  final VoidCallback? onMap;
  final VoidCallback? onWallet;
  final VoidCallback? onSupport;
  final VoidCallback? onNotifications;
  final VoidCallback? onLogout;
  final VoidCallback? onVerifyIdentity;
  final VoidCallback? onVerifyLicense;
  final VoidCallback? onVerifyVehicle;
  final int? transportedCargos;
  final int? activeOrders;
  final int? completedTrips;
  final ProfileRepository? profileRepository;
  final DriverLicenseRepository? licenseRepository;
  final DriverVehicleRepository? vehicleRepository;
  final DriverDraftMigrator? draftMigrator;
  final bool showBottomNavBar;

  const DriverAccountScreen({
    super.key,
    this.onBack,
    this.onHome,
    this.onOrders,
    this.onMap,
    this.onWallet,
    this.onSupport,
    this.onNotifications,
    this.onLogout,
    this.onVerifyIdentity,
    this.onVerifyLicense,
    this.onVerifyVehicle,
    this.transportedCargos,
    this.activeOrders,
    this.completedTrips,
    this.profileRepository,
    this.licenseRepository,
    this.vehicleRepository,
    this.draftMigrator,
    this.showBottomNavBar = true,
  });

  @override
  State<DriverAccountScreen> createState() => _DriverAccountScreenState();
}

class _DriverAccountScreenState extends State<DriverAccountScreen> {
  UserProfileViewDto? _profile;
  ProfileDraftDto? _draft;
  ProfileVerificationStatusDto? _verification;
  DriverLicenseDraftViewDto? _licenseDraft;
  DriverOperationalEligibilityDto? _eligibility;
  DriverVehiclesOverviewDto _vehiclesOverview =
      const DriverVehiclesOverviewDto();
  List<VehicleDraftViewDto> _vehicleDrafts = const [];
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
    try {
      final profileRepo = widget.profileRepository ?? ProfileRepository.instance;
      final licenseRepo =
          widget.licenseRepository ?? DriverLicenseRepository.instance;
      final vehicleRepo =
          widget.vehicleRepository ?? DriverVehicleRepository.instance;

      final profile = await profileRepo.getMyProfile(forceRefresh: true);
      if (profile == null) throw StateError('Profile not returned');

      String userId = profile.userId;
      if (userId.isEmpty) {
        try {
          userId = await SecureTokenStorage.instance.getUserId() ?? '';
        } catch (_) {}
      }
      if (userId.isNotEmpty) {
        try {
          if (widget.draftMigrator != null) {
            await widget.draftMigrator!.migrateLegacySections(userId);
          } else {
            await DriverDraftMigrator.migrateIfNeeded(userId);
          }
        } catch (_) {
          // Non-fatal: keep source intact and proceed with live server reads.
        }
      }

      ProfileDraftDto? draft;
      ProfileVerificationStatusDto? status = profile.verification;
      DriverLicenseDraftViewDto? licenseDraft;
      DriverOperationalEligibilityDto? eligibility;
      DriverVehiclesOverviewDto overview = const DriverVehiclesOverviewDto();
      List<VehicleDraftViewDto> vDrafts = const [];

      await Future.wait<void>([
        () async {
          try {
            draft = await profileRepo.getMyDraft(forceRefresh: true);
          } catch (_) {}
        }(),
        () async {
          try {
            status = await profileRepo.getVerificationStatus();
          } catch (_) {
            status = profile.verification;
          }
        }(),
        () async {
          try {
            licenseDraft = await licenseRepo.getDraft(forceRefresh: true);
          } catch (_) {}
        }(),
        () async {
          try {
            eligibility = await licenseRepo.getOperationalEligibility(
              forceRefresh: true,
            );
          } catch (_) {}
        }(),
        () async {
          try {
            overview = await vehicleRepo.getVehiclesOverview();
          } catch (_) {}
        }(),
        () async {
          try {
            vDrafts = await vehicleRepo.getDrafts();
          } catch (_) {}
        }(),
      ]);

      if (!mounted) return;
      setState(() {
        _profile = profile;
        _draft = draft;
        _verification = status;
        _licenseDraft = licenseDraft;
        _eligibility = eligibility;
        _vehiclesOverview = overview;
        _vehicleDrafts = vDrafts;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'تعذر تحميل بيانات الحساب. تحقق من الاتصال وأعد المحاولة.';
      });
    }
  }

  String get _statusText {
    if (_eligibility?.isEligible == true) return 'حسابك موثق وجاهز للعمل';
    return switch (_verification?.status) {
      'Approved' => 'الهوية معتمدة',
      'Submitted' || 'UnderReview' => 'بياناتك قيد المراجعة',
      'ActionRequired' ||
      'ClarificationRequested' =>
        'يرجى استكمال البيانات المطلوبة',
      'Rejected' => 'مرفوض — يمكنك التعديل وإعادة الإرسال',
      _ => 'الحساب غير موثق بعد',
    };
  }

  Color get _statusColor => (_eligibility?.isEligible == true ||
          _verification?.isApproved == true)
      ? AppColors.success
      : (_verification?.isSubmitted == true
          ? AppColors.primaryGold
          : AppColors.textSubtle);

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
        appBar: AppBar(
          title: Text(
            'حساب السائق',
            style: AppTypography.cairo(fontWeight: FontWeight.w800),
          ),
          centerTitle: true,
          leading: IconButton(
            onPressed: widget.onBack,
            icon: const Icon(Icons.arrow_forward_rounded),
          ),
          actions: [
            IconButton(
              onPressed: widget.onNotifications,
              icon: const Icon(Icons.notifications_none_rounded),
            ),
          ],
        ),
        body: _loading
            ? const Center(child: CircularProgressIndicator())
            : _error != null && _profile == null
                ? _retryState()
                : RefreshIndicator(onRefresh: _load, child: _accountBody()),
        bottomNavigationBar: widget.showBottomNavBar
            ? MerchantBottomNavBar(
                currentTab: MerchantNavTab.account,
                onTabSelected: (tab) {
                  if (tab == MerchantNavTab.home) widget.onHome?.call();
                  if (tab == MerchantNavTab.orders) widget.onOrders?.call();
                  if (tab == MerchantNavTab.map) widget.onMap?.call();
                },
                onFabPressed: () => widget.onHome?.call(),
              )
            : null,
      ),
    );
  }

  Widget _retryState() => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                _error ?? '',
                textAlign: TextAlign.center,
                style: AppTypography.cairo(),
              ),
              const SizedBox(height: 12),
              OutlinedButton.icon(
                onPressed: _load,
                icon: const Icon(Icons.refresh_rounded),
                label: Text('إعادة المحاولة', style: AppTypography.cairo()),
              ),
            ],
          ),
        ),
      );

  Widget _accountBody() {
    final license = _licenseDraft;
    final officialLic = license?.officialLicense;
    final useOfficialLic = license?.isApproved == true &&
        officialLic != null &&
        officialLic.isDriverLicenseApproved;

    final identityStatus = _resolveSectionStatus(
      isApproved: _draft?.isApproved == true || _verification?.isApproved == true,
      isSubmitted:
          _draft?.isSubmitted == true || _verification?.isSubmitted == true,
      isActionRequired:
          _draft?.isActionRequired == true ||
          _verification?.isActionRequired == true ||
          _verification?.isRejected == true,
    );
    final licenseStatus = _resolveSectionStatus(
      isApproved: license?.isApproved == true || useOfficialLic,
      isSubmitted: license?.isSubmitted == true,
      isActionRequired: license?.isActionRequired == true ||
          license?.draftStatus == 'Rejected',
    );
    final vehicleApprovedCount = _vehiclesOverview.vehicles.length;
    final vehicleSubmittedCount =
        _vehicleDrafts.where((v) => v.isSubmitted).length;
    final vehicleActionRequired = _vehicleDrafts
        .any((v) => v.isActionRequired || v.draftStatus == 'Rejected');
    final vehicleStatus = _resolveSectionStatus(
      isApproved: vehicleApprovedCount > 0,
      isSubmitted: vehicleSubmittedCount > 0,
      isActionRequired: vehicleActionRequired,
    );

    final idNumber = _draft?.identityData?.documentNumber?.trim();
    final licNumber = (useOfficialLic
            ? officialLic.driverLicenseNumber
            : license?.licenseNumber)
        ?.trim();
    final licType = (useOfficialLic
            ? officialLic.licenseType
            : license?.licenseType?.arabicLabel)
        ?.trim();
    final licSummary = [
      if (licNumber != null && licNumber.isNotEmpty) licNumber,
      if (licType != null && licType.isNotEmpty) licType,
    ].join(' — ');
    final totalVehiclesCount = vehicleApprovedCount + vehicleSubmittedCount;

    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 28),
      children: [
        if (_error != null) _errorBanner(),
        // Hamoola Signature Navy Profile Header Card
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            gradient: const LinearGradient(
              colors: [AppColors.navyDark, AppColors.navyLight],
              begin: Alignment.topRight,
              end: Alignment.bottomLeft,
            ),
            borderRadius: BorderRadius.circular(20),
            boxShadow: [
              BoxShadow(
                color: AppColors.navyDark.withValues(alpha: 0.16),
                blurRadius: 16,
                offset: const Offset(0, 6),
              ),
            ],
          ),
          child: Column(
            children: [
              Container(
                width: 68,
                height: 68,
                decoration: BoxDecoration(
                  color: AppColors.brandOrange.withValues(alpha: 0.18),
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: AppColors.brandOrange.withValues(alpha: 0.6),
                    width: 1.8,
                  ),
                ),
                child: const Icon(
                  Icons.local_shipping_rounded,
                  color: AppColors.brandOrange,
                  size: 32,
                ),
              ),
              const SizedBox(height: 12),
              Text(
                _draft?.fullName.isNotEmpty == true
                    ? _draft!.fullName
                    : (_profile?.fullName.isNotEmpty == true
                        ? _profile!.fullName
                        : 'السائق'),
                textAlign: TextAlign.center,
                style: AppTypography.cairo(
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                  color: Colors.white,
                ),
              ),
              const SizedBox(height: 10),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(24),
                  border: Border.all(
                    color: _statusColor.withValues(alpha: 0.65),
                  ),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      _eligibility?.isEligible == true ||
                              _verification?.isApproved == true
                          ? Icons.verified_rounded
                          : Icons.schedule_rounded,
                      color: _eligibility?.isEligible == true ||
                              _verification?.isApproved == true
                          ? AppColors.success
                          : AppColors.brandOrange,
                      size: 17,
                    ),
                    const SizedBox(width: 6),
                    Text(
                      _statusText,
                      style: AppTypography.cairo(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w700,
                        color: Colors.white,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        if (_verification?.publicNotes?.trim().isNotEmpty == true) ...[
          const SizedBox(height: 12),
          _note(_verification!.publicNotes!),
        ],
        const SizedBox(height: 16),
        _buildPolishedSectionCard(
          icon: Icons.badge_outlined,
          accentColor: AppColors.royalBlue,
          title: '1. الهوية الشخصية',
          statusLabel: identityStatus.label,
          statusColor: identityStatus.color,
          buttonLabel: identityStatus.actionLabel,
          isPrimaryAction: identityStatus.isPrimary,
          onPressed: widget.onVerifyIdentity,
          summaryText: identityStatus.hasData &&
                  idNumber != null &&
                  idNumber.isNotEmpty
              ? 'رقم الهوية: $idNumber'
              : null,
        ),
        const SizedBox(height: 12),
        _buildPolishedSectionCard(
          icon: Icons.credit_card_rounded,
          accentColor: AppColors.brandOrange,
          title: '2. رخصة القيادة',
          statusLabel: licenseStatus.label,
          statusColor: licenseStatus.color,
          buttonLabel: licenseStatus.actionLabel,
          isPrimaryAction: licenseStatus.isPrimary,
          onPressed: widget.onVerifyLicense,
          summaryText:
              licenseStatus.hasData && licSummary.isNotEmpty ? licSummary : null,
        ),
        const SizedBox(height: 12),
        _buildPolishedSectionCard(
          icon: Icons.local_shipping_rounded,
          accentColor: AppColors.success,
          title: '3. المركبات',
          statusLabel: vehicleStatus.label,
          statusColor: vehicleStatus.color,
          buttonLabel: vehicleStatus.hasData ? 'عرض المركبات' : 'قم بالتوثيق',
          isPrimaryAction: vehicleStatus.isPrimary,
          onPressed: widget.onVerifyVehicle,
          summaryText: vehicleStatus.hasData && totalVehiclesCount > 0
              ? '$totalVehiclesCount مركبة مسجلة'
              : null,
        ),
        const SizedBox(height: 12),
        Material(
          color: Colors.white,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
            side: const BorderSide(color: AppColors.borderLight),
          ),
          clipBehavior: Clip.antiAlias,
          child: ListTile(
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
            ),
            leading: Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                color: AppColors.infoBg,
                borderRadius: BorderRadius.circular(12),
              ),
              child: const Icon(
                Icons.support_agent_rounded,
                color: AppColors.royalBlue,
                size: 20,
              ),
            ),
            title: Text(
              'الدعم والمساعدة',
              style: AppTypography.cairo(
                fontSize: 13.5,
                fontWeight: FontWeight.w700,
                color: AppColors.navyDark,
              ),
            ),
            trailing: const Icon(
              Icons.chevron_left_rounded,
              color: AppColors.textMutedLight,
            ),
            onTap: widget.onSupport,
          ),
        ),
        const SizedBox(height: 14),
        SizedBox(
          height: 48,
          child: OutlinedButton.icon(
            onPressed: _logout,
            style: OutlinedButton.styleFrom(
              foregroundColor: AppColors.error,
              side: const BorderSide(color: AppColors.errorBorder),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(14),
              ),
            ),
            icon: const Icon(Icons.logout_rounded),
            label: Text(
              'تسجيل الخروج',
              style: AppTypography.cairo(
                color: AppColors.error,
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
        ),
      ],
    );
  }

  ({
    String label,
    Color color,
    String actionLabel,
    bool isPrimary,
    bool hasData,
  }) _resolveSectionStatus({
    required bool isApproved,
    required bool isSubmitted,
    required bool isActionRequired,
  }) {
    if (isApproved) {
      return (
        label: 'معتمدة',
        color: AppColors.success,
        actionLabel: 'عرض البيانات',
        isPrimary: false,
        hasData: true,
      );
    }
    if (isSubmitted) {
      return (
        label: 'قيد المراجعة',
        color: AppColors.primaryGold,
        actionLabel: 'عرض البيانات',
        isPrimary: false,
        hasData: true,
      );
    }
    if (isActionRequired) {
      return (
        label: 'مطلوب تعديل',
        color: AppColors.error,
        actionLabel: 'تعديل البيانات',
        isPrimary: true,
        hasData: true,
      );
    }
    return (
      label: 'لم تُرفع بعد',
      color: AppColors.textMutedLight,
      actionLabel: 'قم بالتوثيق',
      isPrimary: true,
      hasData: false,
    );
  }

  Widget _buildPolishedSectionCard({
    required IconData icon,
    required Color accentColor,
    required String title,
    required String statusLabel,
    required Color statusColor,
    required String buttonLabel,
    required bool isPrimaryAction,
    required VoidCallback? onPressed,
    String? summaryText,
  }) =>
      Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: statusColor == AppColors.success
                ? AppColors.success.withValues(alpha: 0.35)
                : AppColors.borderLight,
          ),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.03),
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
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(
                    color: accentColor.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(11),
                  ),
                  child: Icon(icon, color: accentColor, size: 20),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    title,
                    style: AppTypography.cairo(
                      fontSize: 14.5,
                      fontWeight: FontWeight.w800,
                      color: AppColors.navyDark,
                    ),
                  ),
                ),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: statusColor.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(
                    statusLabel,
                    style: AppTypography.cairo(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w700,
                      color: statusColor == AppColors.primaryGold
                          ? const Color(0xFFB45309)
                          : statusColor,
                    ),
                  ),
                ),
              ],
            ),
            if (summaryText != null && summaryText.isNotEmpty) ...[
              const SizedBox(height: 10),
              Text(
                summaryText,
                style: AppTypography.cairo(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                  color: AppColors.textMutedLight,
                ),
              ),
            ],
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              height: 40,
              child: isPrimaryAction
                  ? ElevatedButton(
                      onPressed: onPressed,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: statusColor == AppColors.error
                            ? AppColors.error
                            : AppColors.primaryGold,
                        foregroundColor: statusColor == AppColors.error
                            ? Colors.white
                            : AppColors.navyDark,
                        elevation: 0,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      child: Text(
                        buttonLabel,
                        style: AppTypography.cairo(
                          fontSize: 13,
                          fontWeight: FontWeight.w800,
                          color: statusColor == AppColors.error
                              ? Colors.white
                              : AppColors.navyDark,
                        ),
                      ),
                    )
                  : OutlinedButton(
                      onPressed: onPressed,
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AppColors.navyDark,
                        side: const BorderSide(color: AppColors.borderLight),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      child: Text(
                        buttonLabel,
                        style: AppTypography.cairo(
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                          color: AppColors.navyDark,
                        ),
                      ),
                    ),
            ),
          ],
        ),
      );

  Widget _note(String text) => Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: AppColors.goldLighter,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Text(
          text,
          style: AppTypography.cairo(
            fontSize: 13,
            fontWeight: FontWeight.w600,
          ),
        ),
      );

  Widget _errorBanner() => Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: AppColors.errorBg,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Text(
          _error!,
          style: AppTypography.cairo(color: AppColors.errorText),
        ),
      );
}
