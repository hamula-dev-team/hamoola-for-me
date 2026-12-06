import 'package:material_ui/material_ui.dart';
import 'package:flutter_application/core/theme/app_typography.dart';

import '../../../../core/theme/app_colors.dart';

/// Trip tracking remains unavailable until the Trips/GPS API is connected.
class DriverTripTrackingScreen extends StatelessWidget {
  final VoidCallback? onBack;
  final String? tripId;

  const DriverTripTrackingScreen({super.key, this.onBack, this.tripId});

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
          backgroundColor: isDark ? AppColors.navyMedium : Colors.white,
          elevation: 0,
          leading: IconButton(
            icon: Icon(
              Icons.arrow_forward_ios_rounded,
              color: isDark ? Colors.white : AppColors.navyDark,
              size: 20,
            ),
            onPressed: onBack ?? () => Navigator.of(context).maybePop(),
          ),
          title: Text(
            'متابعة الرحلة',
            style: AppTypography.cairo(
              fontSize: 18,
              fontWeight: FontWeight.w900,
              color: isDark ? Colors.white : AppColors.navyDark,
            ),
          ),
          centerTitle: true,
        ),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Text(
              'تتبع الرحلة غير متاح حالياً.',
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
