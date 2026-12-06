import 'package:material_ui/material_ui.dart';
import 'package:flutter_application/core/theme/app_typography.dart';

import '../../../../core/constants/app_strings.dart';
import '../../../../core/responsive/breakpoints.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/utils/communication_launcher.dart';
import '../../domain/models/merchant_order.dart';
import '../../domain/models/merchant_simulation_store.dart';
import '../../domain/models/transport_order_draft.dart';

/// Driver profile shown to merchants when a driver is available.
class DriverProfileScreen extends StatefulWidget {
  final DriverProfile? driver;
  final VoidCallback? onBack;
  final ValueChanged<DriverProfile>? onDirectOrder;
  final ValueChanged<DriverProfile>? onCreateNewOrderWithDriver;
  final ValueChanged<String>? onCall;
  final ValueChanged<String>? onMessage;

  const DriverProfileScreen({
    super.key,
    this.driver,
    this.onBack,
    this.onDirectOrder,
    this.onCreateNewOrderWithDriver,
    this.onCall,
    this.onMessage,
  });

  @override
  State<DriverProfileScreen> createState() => _DriverProfileScreenState();
}

class _DriverProfileScreenState extends State<DriverProfileScreen> {
  late String _selectedCargo;

  @override
  void initState() {
    super.initState();
    _selectedCargo = widget.driver?.selectedCargoType ?? '';
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final driver = widget.driver;
    if (driver == null ||
        driver.name.trim().isEmpty ||
        driver.vehicleModel.trim().isEmpty ||
        driver.plateNumber.trim().isEmpty ||
        driver.phone.trim().isEmpty) {
      return Directionality(
        textDirection: TextDirection.rtl,
        child: Scaffold(
          backgroundColor: isDark
              ? AppColors.navyDark
              : AppColors.backgroundLight,
          appBar: AppBar(
            title: Text('ملف السائق', style: AppTypography.cairo()),
            leading: IconButton(
              icon: const Icon(Icons.arrow_back_rounded),
              onPressed:
                  widget.onBack ?? () => Navigator.of(context).maybePop(),
            ),
          ),
          body: Center(
            child: Text(
              'لا تتوفر بيانات السائق حالياً',
              style: AppTypography.cairo(
                color: Theme.of(context).colorScheme.onSurfaceVariant,
              ),
            ),
          ),
        ),
      );
    }

    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        backgroundColor: isDark
            ? AppColors.navyDark
            : AppColors.backgroundLight,
        body: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(
              maxWidth: AppBreakpoints.compactMax,
            ),
            child: Stack(
              children: [
                // Scrollable Content
                SingleChildScrollView(
                  physics: const BouncingScrollPhysics(),
                  padding: const EdgeInsets.only(bottom: 100),
                  child: Column(
                    children: [
                      // 1. Hero Cover Image & Driver Header
                      _buildHeroSection(driver, isDark),

                      // 2. Driver Identity Card (Name, Verified badge, Profession, Rating)
                      _buildIdentitySection(driver, isDark),

                      const SizedBox(height: 14),

                      // 3. 4 Quick Stats Cards
                      _buildStatsRow(driver, isDark),

                      const SizedBox(height: 14),

                      // 4. Section: نبذة عني
                      _buildBioSection(driver, isDark),

                      const SizedBox(height: 14),

                      // 5. Section: معلومات المركبة
                      _buildVehicleSection(driver, isDark),

                      const SizedBox(height: 14),

                      // 6. Section: أنواع الحمولات المنقولة
                      _buildCargoTypesSection(driver, isDark),

                      const SizedBox(height: 14),

                      // 7. Section: مناطق الخدمة
                      _buildServiceAreasSection(driver, isDark),

                      const SizedBox(height: 14),

                      // 8. Section: تقييمات العملاء
                      _buildReviewsSection(driver, isDark),

                      const SizedBox(height: 20),
                    ],
                  ),
                ),

                // 9. Bottom Fixed Action Bar
                Positioned(
                  left: 0,
                  right: 0,
                  bottom: 0,
                  child: _buildBottomActionBar(driver, isDark),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildHeroSection(DriverProfile driver, bool isDark) {
    return SizedBox(
      height: 250,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          // Background Hero Truck Image
          Positioned.fill(
            child: Image.asset(
              driver.heroTruckAsset,
              fit: BoxFit.cover,
              errorBuilder: (context, error, stackTrace) => Container(
                color: AppColors.slateMedium,
                child: const Center(
                  child: Icon(
                    Icons.local_shipping_rounded,
                    size: 64,
                    color: Colors.white54,
                  ),
                ),
              ),
            ),
          ),

          // Gradient Overlay
          Positioned.fill(
            child: Container(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [
                    Colors.black.withValues(alpha: 0.65),
                    Colors.transparent,
                    Colors.black.withValues(alpha: 0.85),
                  ],
                ),
              ),
            ),
          ),

          // Top App Bar
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
              child: Row(
                children: [
                  _buildCircleBtn(
                    icon: Icons.arrow_forward_ios_rounded,
                    onTap: widget.onBack,
                    tooltip: AppStrings.back,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'الملف الشخصي للسائق',
                      textAlign: TextAlign.center,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.cairo(
                        fontSize: 16,
                        fontWeight: FontWeight.w800,
                        color: Colors.white,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  _buildCircleBtn(
                    icon: Icons.share_outlined,
                    onTap: () {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text('تم نسخ رابط ملف السائق'),
                          duration: Duration(seconds: 1),
                        ),
                      );
                    },
                    tooltip: 'مشاركة',
                  ),
                  const SizedBox(width: 8),
                  _buildCircleBtn(
                    icon: Icons.more_vert_rounded,
                    onTap: () {},
                    tooltip: 'خيارات',
                  ),
                ],
              ),
            ),
          ),

          // Status & Location Overlay (Bottom Left of Hero)
          Positioned(
            left: 14,
            bottom: 24,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Status Pill
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.successBg,
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(color: AppColors.successBorder),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.2),
                        blurRadius: 6,
                        offset: const Offset(0, 2),
                      ),
                    ],
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        width: 7,
                        height: 7,
                        decoration: const BoxDecoration(
                          color: AppColors.successDark,
                          shape: BoxShape.circle,
                        ),
                      ),
                      const SizedBox(width: 6),
                      Text(
                        'متاح الآن',
                        style: AppTypography.cairo(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: AppColors.successText,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 5),
                // Location Pin & Distance
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      Icons.location_on_rounded,
                      size: 14,
                      color: Colors.white,
                    ),
                    const SizedBox(width: 4),
                    Text(
                      '${driver.city} • ${driver.distance}',
                      style: AppTypography.cairo(
                        fontSize: 11.5,
                        fontWeight: FontWeight.w600,
                        color: Colors.white,
                        shadows: const [
                          Shadow(color: Colors.black87, blurRadius: 6),
                        ],
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),

          // Circular Avatar Overlapping Bottom Edge (Bottom Right)
          Positioned(
            right: 18,
            bottom: -38,
            child: Stack(
              children: [
                Container(
                  width: 86,
                  height: 86,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: isDark ? AppColors.navyDark : Colors.white,
                      width: 4,
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.25),
                        blurRadius: 12,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: ClipOval(
                    child: Image.asset(
                      driver.avatarAsset,
                      fit: BoxFit.cover,
                      errorBuilder: (context, error, stackTrace) => Container(
                        color: Theme.of(context).colorScheme.onSurface,
                        child: const Icon(
                          Icons.person_rounded,
                          color: AppColors.primaryGold,
                          size: 48,
                        ),
                      ),
                    ),
                  ),
                ),
                // Green Verified Check Badge on Avatar
                Positioned(
                  bottom: 2,
                  left: 2,
                  child: Container(
                    padding: const EdgeInsets.all(3.5),
                    decoration: const BoxDecoration(
                      color: AppColors.success,
                      shape: BoxShape.circle,
                      boxShadow: [
                        BoxShadow(color: Colors.black26, blurRadius: 4),
                      ],
                    ),
                    child: const Icon(
                      Icons.check_rounded,
                      size: 13,
                      color: Colors.white,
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

  Widget _buildCircleBtn({
    required IconData icon,
    VoidCallback? onTap,
    required String tooltip,
  }) {
    return Tooltip(
      message: tooltip,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(20),
        child: Container(
          width: 36,
          height: 36,
          decoration: BoxDecoration(
            color: Colors.black.withValues(alpha: 0.45),
            shape: BoxShape.circle,
          ),
          child: Icon(icon, color: Colors.white, size: 18),
        ),
      ),
    );
  }

  Widget _buildIdentitySection(DriverProfile driver, bool isDark) {
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.fromLTRB(16, 46, 16, 0),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Flexible(
                      child: Text(
                        driver.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppTypography.cairo(
                          fontSize: 18.5,
                          fontWeight: FontWeight.w900,
                          color: isDark
                              ? AppColors.textWhite
                              : Theme.of(context).colorScheme.onSurface,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    if (driver.isVerified)
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 7,
                          vertical: 2,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.successBg,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(color: AppColors.successBorder),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(
                              Icons.check_circle_rounded,
                              size: 12,
                              color: AppColors.successDark,
                            ),
                            const SizedBox(width: 3),
                            Text(
                              'موثق',
                              style: AppTypography.cairo(
                                fontSize: 10,
                                fontWeight: FontWeight.w700,
                                color: AppColors.successText,
                              ),
                            ),
                          ],
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 2),
                Text(
                  driver.profession,
                  style: AppTypography.cairo(
                    fontSize: 12.5,
                    color: isDark
                        ? Theme.of(context).colorScheme.onSurfaceVariant
                        : Theme.of(context).colorScheme.onSurfaceVariant,
                  ),
                ),
                const SizedBox(height: 4),
                if (driver.reviewsCount > 0 && driver.rating > 0)
                  Row(
                    children: [
                      const Icon(
                        Icons.star_rounded,
                        size: 17,
                        color: AppColors.primaryGold,
                      ),
                      const SizedBox(width: 4),
                      Text(
                        driver.rating.toStringAsFixed(1),
                        style: AppTypography.cairo(
                          fontSize: 13,
                          fontWeight: FontWeight.w800,
                          color: isDark
                              ? AppColors.textWhite
                              : Theme.of(context).colorScheme.onSurface,
                        ),
                      ),
                      const SizedBox(width: 3),
                      Text(
                        '(${driver.reviewsCount} تقييم)',
                        style: AppTypography.cairo(
                          fontSize: 11,
                          color: isDark
                              ? Theme.of(context).colorScheme.onSurfaceVariant
                              : Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStatsRow(DriverProfile driver, bool isDark) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Row(
        children: [
          // 1. رحلة مكتملة: +200
          Expanded(
            child: _buildStatCard(
              icon: Icons.description_outlined,
              value: '+${driver.completedTrips}',
              label: 'رحلة مكتملة',
              isDark: isDark,
            ),
          ),
          const SizedBox(width: 8),

          // 2. في المنصة: 3 سنوات
          Expanded(
            child: _buildStatCard(
              icon: Icons.shield_outlined,
              value: driver.yearsOnPlatform,
              label: 'في المنصة',
              isDark: isDark,
            ),
          ),
          const SizedBox(width: 8),

          // 3. الحمولة القصوى: 20 طن
          Expanded(
            child: _buildStatCard(
              icon: Icons.fitness_center_rounded,
              value: driver.capacity,
              label: 'الحمولة القصوى',
              isDark: isDark,
            ),
          ),
          const SizedBox(width: 8),

          // 4. نوع المركبة: شاحنة
          Expanded(
            child: _buildStatCard(
              icon: Icons.local_shipping_outlined,
              value: TransportOrderDraft.vehicleTypeLabelFor(
                driver.vehicleType,
              ),
              label: 'نوع المركبة',
              isDark: isDark,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStatCard({
    required IconData icon,
    required String value,
    required String label,
    required bool isDark,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 4),
      decoration: BoxDecoration(
        color: isDark ? AppColors.navyMedium : Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: isDark
              ? Colors.white.withValues(alpha: 0.08)
              : AppColors.borderLight,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.03),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        children: [
          Icon(icon, size: 20, color: AppColors.info),
          const SizedBox(height: 6),
          Text(
            value,
            textAlign: TextAlign.center,
            style: AppTypography.cairo(
              fontSize: 12.5,
              fontWeight: FontWeight.w800,
              color: isDark
                  ? AppColors.textWhite
                  : Theme.of(context).colorScheme.onSurface,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            textAlign: TextAlign.center,
            style: AppTypography.cairo(
              fontSize: 10,
              color: isDark
                  ? Theme.of(context).colorScheme.onSurfaceVariant
                  : Theme.of(context).colorScheme.onSurfaceVariant,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBioSection(DriverProfile driver, bool isDark) {
    return _buildSectionContainer(
      isDark: isDark,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSectionHeader(
            icon: Icons.person_rounded,
            title: 'نبذة عني',
            isDark: isDark,
          ),
          const SizedBox(height: 10),
          Text(
            driver.bio,
            style: AppTypography.cairo(
              fontSize: 12.5,
              height: 1.6,
              color: isDark
                  ? Theme.of(context).colorScheme.onSurfaceVariant
                  : AppColors.statusNeutralText,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildVehicleSection(DriverProfile driver, bool isDark) {
    return _buildSectionContainer(
      isDark: isDark,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSectionHeader(
            icon: Icons.local_shipping_rounded,
            title: 'معلومات المركبة',
            isDark: isDark,
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: isDark ? AppColors.navyDark : AppColors.backgroundLight,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: isDark
                    ? Colors.white.withValues(alpha: 0.06)
                    : AppColors.borderLight,
              ),
            ),
            child: Row(
              children: [
                // Vehicle Thumbnail Photo
                ClipRRect(
                  borderRadius: BorderRadius.circular(10),
                  child: Image.asset(
                    driver.heroTruckAsset,
                    width: 92,
                    height: 70,
                    fit: BoxFit.cover,
                    errorBuilder: (context, error, stackTrace) => Container(
                      width: 92,
                      height: 70,
                      color: AppColors.borderLightInput,
                      child: const Icon(
                        Icons.local_shipping_rounded,
                        color: Colors.white,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Wrap(
                        crossAxisAlignment: WrapCrossAlignment.center,
                        spacing: 6,
                        runSpacing: 4,
                        children: [
                          Text(
                            driver.vehicleModel,
                            style: AppTypography.cairo(
                              fontSize: 13.5,
                              fontWeight: FontWeight.w800,
                              color: isDark
                                  ? AppColors.textWhite
                                  : Theme.of(context).colorScheme.onSurface,
                            ),
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 6,
                              vertical: 1,
                            ),
                            decoration: BoxDecoration(
                              color: AppColors.infoBg,
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: Text(
                              TransportOrderDraft.vehicleTypeLabelFor(
                                driver.vehicleType,
                              ),
                              style: AppTypography.cairo(
                                fontSize: 9.5,
                                fontWeight: FontWeight.w700,
                                color: AppColors.infoText,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 3),
                      Text(
                        'موديل ${driver.vehicleYear} | لوحة رقم: ${driver.plateNumber}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppTypography.cairo(
                          fontSize: 10.5,
                          color: isDark
                              ? Theme.of(context).colorScheme.onSurfaceVariant
                              : Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                      ),
                      const SizedBox(height: 6),
                      // Mini Chips (جيدة جداً, مغلقة, 20 طن)
                      Wrap(
                        spacing: 6,
                        runSpacing: 4,
                        children: [
                          _buildVehicleMiniChip(
                            icon: Icons.build_rounded,
                            text: driver.vehicleCondition,
                            isDark: isDark,
                          ),
                          _buildVehicleMiniChip(
                            icon: Icons.inventory_2_outlined,
                            text: driver.vehicleBoxType,
                            isDark: isDark,
                          ),
                          _buildVehicleMiniChip(
                            icon: Icons.shopping_bag_outlined,
                            text: driver.capacity,
                            isDark: isDark,
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildVehicleMiniChip({
    required IconData icon,
    required String text,
    required bool isDark,
  }) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
      decoration: BoxDecoration(
        color: isDark ? AppColors.navyMedium : Colors.white,
        borderRadius: BorderRadius.circular(6),
        border: Border.all(
          color: isDark
              ? Colors.white.withValues(alpha: 0.1)
              : AppColors.borderLightInput,
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 10, color: null),
          const SizedBox(width: 3),
          Text(
            text,
            style: AppTypography.cairo(
              fontSize: 9.5,
              fontWeight: FontWeight.w600,
              color: isDark ? AppColors.textWhite : AppColors.slateMedium,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCargoTypesSection(DriverProfile driver, bool isDark) {
    return _buildSectionContainer(
      isDark: isDark,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSectionHeader(
            icon: Icons.all_inbox_rounded,
            title: 'أنواع الحمولات المنقولة',
            isDark: isDark,
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: driver.supportedCargoTypes.map((type) {
              final isSelected = _selectedCargo == type;

              return InkWell(
                onTap: () => setState(() => _selectedCargo = type),
                borderRadius: BorderRadius.circular(20),
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 6,
                  ),
                  decoration: BoxDecoration(
                    color: isSelected
                        ? AppColors.info
                        : (isDark
                              ? AppColors.navyDark
                              : AppColors.statusNeutralBg),
                    borderRadius: BorderRadius.circular(20),
                    border: Border.all(
                      color: isSelected
                          ? AppColors.info
                          : (isDark
                                ? Colors.white.withValues(alpha: 0.08)
                                : AppColors.borderLightInput),
                    ),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (isSelected) ...[
                        Container(
                          width: 6,
                          height: 6,
                          decoration: const BoxDecoration(
                            color: Colors.white,
                            shape: BoxShape.circle,
                          ),
                        ),
                        const SizedBox(width: 6),
                      ],
                      Text(
                        type,
                        style: AppTypography.cairo(
                          fontSize: 11.5,
                          fontWeight: isSelected
                              ? FontWeight.w800
                              : FontWeight.w600,
                          color: isSelected
                              ? Colors.white
                              : (isDark
                                    ? AppColors.textWhite
                                    : AppColors.slateMedium),
                        ),
                      ),
                    ],
                  ),
                ),
              );
            }).toList(),
          ),
        ],
      ),
    );
  }

  Widget _buildServiceAreasSection(DriverProfile driver, bool isDark) {
    return _buildSectionContainer(
      isDark: isDark,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSectionHeader(
            icon: Icons.alt_route_rounded,
            title: 'مناطق الخدمة',
            isDark: isDark,
          ),
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: AppColors.infoBg,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: AppColors.infoBorder),
            ),
            child: Row(
              children: [
                const Icon(
                  Icons.location_on_outlined,
                  size: 18,
                  color: AppColors.info,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    driver.serviceRoutes,
                    style: AppTypography.cairo(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: AppColors.infoText,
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

  Widget _buildReviewsSection(DriverProfile driver, bool isDark) {
    return _buildSectionContainer(
      isDark: isDark,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: _buildSectionHeader(
                  icon: Icons.star_rounded,
                  title: 'تقييمات العملاء',
                  isDark: isDark,
                ),
              ),
              const SizedBox(width: 8),
              InkWell(
                onTap: () {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text('عرض سجل تقييمات العملاء الكامل'),
                      duration: Duration(seconds: 1),
                    ),
                  );
                },
                child: Text(
                  'عرض الكل',
                  style: AppTypography.cairo(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    color: AppColors.info,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: isDark ? AppColors.navyDark : AppColors.backgroundLight,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: isDark
                    ? Colors.white.withValues(alpha: 0.06)
                    : AppColors.borderLight,
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    // Company Avatar
                    Container(
                      width: 36,
                      height: 36,
                      decoration: const BoxDecoration(
                        color: AppColors.infoBg,
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.business_rounded,
                        size: 18,
                        color: AppColors.info,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            driver.latestReviewer,
                            style: AppTypography.cairo(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w800,
                              color: isDark
                                  ? AppColors.textWhite
                                  : Theme.of(context).colorScheme.onSurface,
                            ),
                          ),
                          Text(
                            driver.latestReviewDate,
                            style: AppTypography.cairo(
                              fontSize: 10,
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
                    ),
                    // Stars
                    Row(
                      children: [
                        Text(
                          driver.latestReviewRating.toStringAsFixed(1),
                          style: AppTypography.cairo(
                            fontSize: 12,
                            fontWeight: FontWeight.w800,
                            color: AppColors.primaryGold,
                          ),
                        ),
                        const SizedBox(width: 4),
                        ...List.generate(
                          5,
                          (i) => const Icon(
                            Icons.star_rounded,
                            size: 14,
                            color: AppColors.primaryGold,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(
                  '“${driver.latestReviewText}”',
                  style: AppTypography.cairo(
                    fontSize: 11.5,
                    height: 1.5,
                    color: isDark
                        ? Theme.of(context).colorScheme.onSurfaceVariant
                        : AppColors.statusNeutralText,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSectionContainer({required Widget child, required bool isDark}) {
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.symmetric(horizontal: 16),
      padding: const EdgeInsets.all(14),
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
            color: Colors.black.withValues(alpha: 0.03),
            blurRadius: 10,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: child,
    );
  }

  Widget _buildSectionHeader({
    required IconData icon,
    required String title,
    required bool isDark,
  }) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 18, color: AppColors.info),
        const SizedBox(width: 6),
        Flexible(
          child: Text(
            title,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: AppTypography.cairo(
              fontSize: 13.5,
              fontWeight: FontWeight.w800,
              color: isDark
                  ? AppColors.textWhite
                  : Theme.of(context).colorScheme.onSurface,
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildBottomActionBar(DriverProfile driver, bool isDark) {
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
      decoration: BoxDecoration(
        color: isDark ? AppColors.navyDark : Colors.white,
        border: Border(
          top: BorderSide(
            color: isDark
                ? Colors.white.withValues(alpha: 0.08)
                : AppColors.borderLight,
          ),
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.08),
            blurRadius: 16,
            offset: const Offset(0, -4),
          ),
        ],
      ),
      child: Row(
        children: [
          // WhatsApp / Messaging Button (Left)
          Expanded(
            flex: 4,
            child: OutlinedButton.icon(
              onPressed: () {
                if (widget.onMessage != null) {
                  widget.onMessage!(driver.phone);
                } else {
                  CommunicationLauncher.openWhatsApp(
                    context,
                    phoneNumber: driver.phone,
                    message:
                        'مرحباً يا كابتن ${driver.name}، تواصلت معك عبر منصة حمولة بخصوص طلب نقل.',
                  );
                }
              },
              icon: const Icon(
                Icons.chat_bubble_rounded,
                size: 18,
                color: AppColors.successDark,
              ),
              label: Text(
                'مراسلة',
                style: AppTypography.cairo(
                  fontSize: 14,
                  fontWeight: FontWeight.w700,
                  color: AppColors.successDark,
                ),
              ),
              style: OutlinedButton.styleFrom(
                side: const BorderSide(
                  color: AppColors.successBorder,
                  width: 1.5,
                ),
                backgroundColor: isDark
                    ? AppColors.navyDark
                    : AppColors.successBg,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
                padding: const EdgeInsets.symmetric(vertical: 12),
              ),
            ),
          ),

          const SizedBox(width: 12),

          // Primary Blue "طلب نقل" CTA (Right)
          Expanded(
            flex: 6,
            child: ElevatedButton.icon(
              onPressed: () => _showOrderSelectionModal(context, driver),
              icon: const Icon(
                Icons.local_shipping_outlined,
                size: 20,
                color: AppColors.navyDark,
              ),
              label: Text(
                'طلب نقل',
                style: AppTypography.cairo(
                  fontSize: 14.5,
                  fontWeight: FontWeight.w800,
                  color: AppColors.navyDark,
                ),
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primaryGold,
                foregroundColor: AppColors.navyDark,
                elevation: 0,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
                padding: const EdgeInsets.symmetric(vertical: 12),
              ),
            ),
          ),
        ],
      ),
    );
  }

  void _showOrderSelectionModal(BuildContext context, DriverProfile driver) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final pendingOrders = MerchantSimulationStore.instance.orders
        .where((o) => o.status == MerchantOrderStatus.pendingDriver)
        .toList();

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: isDark ? AppColors.navyDark : Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (sheetContext) {
        return Directionality(
          textDirection: TextDirection.rtl,
          child: Padding(
            padding: EdgeInsets.fromLTRB(
              16,
              12,
              16,
              MediaQuery.of(sheetContext).padding.bottom + 16,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Drag handle
                Center(
                  child: Container(
                    width: 36,
                    height: 4,
                    margin: const EdgeInsets.only(bottom: 12),
                    decoration: BoxDecoration(
                      color: isDark
                          ? Colors.white24
                          : AppColors.borderLightInput,
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                ),

                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(8),
                          decoration: BoxDecoration(
                            color: AppColors.infoBg,
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: const Icon(
                            Icons.local_shipping_outlined,
                            size: 20,
                            color: AppColors.info,
                          ),
                        ),
                        const SizedBox(width: 10),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'طلب نقل من ${driver.name}',
                              style: AppTypography.cairo(
                                fontSize: 15,
                                fontWeight: FontWeight.w800,
                                color: isDark
                                    ? AppColors.textWhite
                                    : AppColors.navyDark,
                              ),
                            ),
                            Text(
                              'اختر طلباً موجوداً أو أنشئ طلباً جديداً',
                              style: AppTypography.cairo(
                                fontSize: 11,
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
                      ],
                    ),
                    IconButton(
                      icon: const Icon(Icons.close_rounded, size: 20),
                      onPressed: () => Navigator.pop(sheetContext),
                    ),
                  ],
                ),

                const SizedBox(height: 16),

                // Case A: Existing orders
                if (pendingOrders.isNotEmpty) ...[
                  Text(
                    'طلبات النقل الحالية (بانتظار سائق)',
                    style: AppTypography.cairo(
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                      color: AppColors.info,
                    ),
                  ),
                  const SizedBox(height: 8),
                  ConstrainedBox(
                    constraints: const BoxConstraints(maxHeight: 180),
                    child: ListView.separated(
                      shrinkWrap: true,
                      itemCount: pendingOrders.length,
                      separatorBuilder: (context, index) =>
                          const SizedBox(height: 8),
                      itemBuilder: (ctx, idx) {
                        final order = pendingOrders[idx];
                        return Container(
                          padding: const EdgeInsets.all(10),
                          decoration: BoxDecoration(
                            color: isDark
                                ? AppColors.navyMedium
                                : AppColors.backgroundLight,
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(
                              color: isDark
                                  ? Colors.white12
                                  : AppColors.borderLight,
                            ),
                          ),
                          child: Row(
                            children: [
                              const Icon(
                                Icons.inventory_2_outlined,
                                size: 18,
                                color: AppColors.goldDark,
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      '${order.id} — ${order.cargoName}',
                                      style: AppTypography.cairo(
                                        fontSize: 12.5,
                                        fontWeight: FontWeight.w700,
                                        color: isDark
                                            ? AppColors.textWhite
                                            : AppColors.navyDark,
                                      ),
                                    ),
                                    Text(
                                      '${order.originCity} ← ${order.destinationCity}',
                                      style: AppTypography.cairo(
                                        fontSize: 11,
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
                              ),
                              ElevatedButton(
                                onPressed: () {
                                  Navigator.pop(sheetContext);
                                  // Assign the driver to the selected local order.
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text(
                                        'تم إسناد الطلب ${order.id} إلى الكابتن ${driver.name} بنجاح',
                                      ),
                                      duration: const Duration(seconds: 2),
                                    ),
                                  );
                                  widget.onDirectOrder?.call(driver);
                                },
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: AppColors.success,
                                  foregroundColor: Colors.white,
                                  elevation: 0,
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 10,
                                    vertical: 6,
                                  ),
                                  minimumSize: Size.zero,
                                  tapTargetSize:
                                      MaterialTapTargetSize.shrinkWrap,
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(8),
                                  ),
                                ),
                                child: Text(
                                  'إسناد للسائق',
                                  style: AppTypography.cairo(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        );
                      },
                    ),
                  ),
                  const SizedBox(height: 14),
                ],

                // Case B: Create new order
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: isDark ? AppColors.navyMedium : AppColors.infoBg,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: AppColors.info.withValues(alpha: 0.3),
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          const Icon(
                            Icons.add_circle_outline_rounded,
                            size: 18,
                            color: AppColors.info,
                          ),
                          const SizedBox(width: 8),
                          Text(
                            'إنشاء طلب نقل جديد لهذا السائق',
                            style: AppTypography.cairo(
                              fontSize: 13,
                              fontWeight: FontWeight.w800,
                              color: isDark
                                  ? AppColors.textWhite
                                  : AppColors.infoText,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'سيتم تحديد الكابتن ${driver.name} تلقائياً كجهة مستهدفة',
                        style: AppTypography.cairo(
                          fontSize: 11,
                          color: isDark
                              ? Theme.of(context).colorScheme.onSurfaceVariant
                              : Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                      ),
                      const SizedBox(height: 10),
                      SizedBox(
                        width: double.infinity,
                        child: ElevatedButton(
                          onPressed: () {
                            Navigator.pop(sheetContext);
                            if (widget.onCreateNewOrderWithDriver != null) {
                              widget.onCreateNewOrderWithDriver!(driver);
                            } else {
                              widget.onDirectOrder?.call(driver);
                            }
                          },
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AppColors.primaryGold,
                            foregroundColor: AppColors.navyDark,
                            elevation: 0,
                            padding: const EdgeInsets.symmetric(vertical: 10),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(10),
                            ),
                          ),
                          child: Text(
                            'إنشاء طلب نقل جديد',
                            style: AppTypography.cairo(
                              fontSize: 13,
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
          ),
        );
      },
    );
  }
}
