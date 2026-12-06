import 'package:material_ui/material_ui.dart';
import 'package:flutter_application/core/theme/app_typography.dart';

import '../../domain/models/tracking_models.dart';

/// Trip tracking remains unavailable until the Trips/GPS API is connected.
class MerchantTripTrackingScreen extends StatelessWidget {
  final VoidCallback? onBack;
  final ValueChanged<String>? onCallDriver;
  final VoidCallback? onEmergencyCall;
  final LiveTripTrackingData? tripData;
  final String? orderId;

  const MerchantTripTrackingScreen({
    super.key,
    this.onBack,
    this.onCallDriver,
    this.onEmergencyCall,
    this.tripData,
    this.orderId,
  });

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        appBar: AppBar(
          title: Text('تتبع الحمولة', style: AppTypography.cairo()),
          leading: IconButton(
            tooltip: 'رجوع',
            onPressed: onBack ?? () => Navigator.of(context).maybePop(),
            icon: const Icon(Icons.arrow_back_rounded),
          ),
        ),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Text(
              'بيانات التتبع غير متاحة حالياً.',
              textAlign: TextAlign.center,
              style: AppTypography.cairo(
                fontSize: 15,
                fontWeight: FontWeight.w700,
                color: Theme.of(context).colorScheme.onSurfaceVariant,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
