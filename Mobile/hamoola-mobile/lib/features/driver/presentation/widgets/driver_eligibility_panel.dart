import 'package:flutter_application/core/theme/app_colors.dart';
import 'package:flutter_application/core/theme/app_typography.dart';
import 'package:flutter_application/features/driver/data/models/driver_operational_eligibility_dto.dart';
import 'package:material_ui/material_ui.dart';

/// Displays driver operational eligibility sourced exclusively from Backend
/// `GET /api/user-management/drivers/me/operational-eligibility`.
/// Never computes eligibility locally.
class DriverEligibilityPanel extends StatelessWidget {
  final DriverOperationalEligibilityDto? eligibility;
  final bool isLoading;
  final String? error;
  final VoidCallback? onRetry;
  final VoidCallback? onOpenIdentity;
  final VoidCallback? onOpenLicense;
  final VoidCallback? onOpenVehicles;

  const DriverEligibilityPanel({
    super.key,
    required this.eligibility,
    this.isLoading = false,
    this.error,
    this.onRetry,
    this.onOpenIdentity,
    this.onOpenLicense,
    this.onOpenVehicles,
  });

  @override
  Widget build(BuildContext context) {
    if (isLoading && eligibility == null) {
      return Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppColors.borderLight),
        ),
        child: const Row(
          children: [
            SizedBox(
              width: 18,
              height: 18,
              child: CircularProgressIndicator(strokeWidth: 2),
            ),
            SizedBox(width: 12),
            Text('جاري التحقق من أهلية التشغيل...'),
          ],
        ),
      );
    }

    if (error != null && eligibility == null) {
      return Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: AppColors.errorBg,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppColors.errorBorder),
        ),
        child: Row(
          children: [
            Icon(Icons.error_outline, color: AppColors.error),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                error!,
                style: AppTypography.cairo(
                  fontSize: 12.5,
                  color: AppColors.error,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ),
            if (onRetry != null)
              TextButton(
                onPressed: onRetry,
                child: const Text('إعادة'),
              ),
          ],
        ),
      );
    }

    final data = eligibility;
    if (data == null) return const SizedBox.shrink();

    final isEligible = data.isEligible;
    final bgColor = isEligible ? AppColors.successBg : const Color(0xFFFFFBEB);
    final borderColor =
        isEligible ? AppColors.successBorder : AppColors.goldBorder;
    final iconColor = isEligible ? AppColors.success : AppColors.warning;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: bgColor,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: borderColor, width: 1.2),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                isEligible
                    ? Icons.verified_user_rounded
                    : Icons.lock_outline_rounded,
                color: iconColor,
                size: 22,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  isEligible
                      ? 'أهلية التشغيل مفعلة — يمكنك استقبال العروض'
                      : 'التشغيل غير مفعل — استكمل المتطلبات التالية',
                  style: AppTypography.cairo(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w800,
                    color: AppColors.navyDark,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          _TrackStatusRow(
            label: 'الهوية الشخصية',
            isApproved: data.isIdentityApproved,
            actionLabel: data.isIdentityApproved ? 'عرض' : 'استكمال',
            onTap: onOpenIdentity,
          ),
          const SizedBox(height: 6),
          _TrackStatusRow(
            label: 'رخصة القيادة',
            isApproved: data.isDriverLicenseValid,
            actionLabel: data.isDriverLicenseValid ? 'عرض' : 'استكمال',
            onTap: onOpenLicense,
          ),
          const SizedBox(height: 6),
          _TrackStatusRow(
            label: 'المركبة التشغيلية',
            isApproved: data.hasAtLeastOneValidVehicle,
            actionLabel:
                data.hasAtLeastOneValidVehicle ? 'إدارة' : 'إضافة مركبة',
            onTap: onOpenVehicles,
          ),
          if (!isEligible && data.blockingReasons.isNotEmpty) ...[
            const Divider(height: 18),
            Text(
              'المتبقي لبدء استقبال الطلبات:',
              style: AppTypography.cairo(
                fontSize: 12,
                fontWeight: FontWeight.w800,
                color: AppColors.navyDark,
              ),
            ),
            const SizedBox(height: 6),
            for (final code in data.blockingReasons)
              Padding(
                padding: const EdgeInsets.only(bottom: 4),
                child: InkWell(
                  onTap: _actionForCode(code),
                  child: Row(
                    children: [
                      Icon(
                        Icons.circle,
                        size: 7,
                        color: AppColors.error,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          DriverOperationalEligibilityDto.localizedReason(code),
                          style: AppTypography.cairo(
                            fontSize: 12,
                            color: AppColors.textMainLight,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ),
                      if (_actionForCode(code) != null)
                        Icon(
                          Icons.chevron_left_rounded,
                          size: 18,
                          color: AppColors.navyDark,
                        ),
                    ],
                  ),
                ),
              ),
          ],
        ],
      ),
    );
  }

  VoidCallback? _actionForCode(String code) {
    switch (code) {
      case 'IDENTITY_NOT_APPROVED':
        return onOpenIdentity;
      case 'DRIVER_LICENSE_NOT_APPROVED':
      case 'DRIVER_LICENSE_EXPIRED':
        return onOpenLicense;
      case 'NO_APPROVED_VALID_VEHICLE':
      case 'VEHICLE_STATUS_UNAVAILABLE':
        return onOpenVehicles;
      default:
        return null;
    }
  }
}

class _TrackStatusRow extends StatelessWidget {
  final String label;
  final bool isApproved;
  final String actionLabel;
  final VoidCallback? onTap;

  const _TrackStatusRow({
    required this.label,
    required this.isApproved,
    required this.actionLabel,
    this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Icon(
          isApproved ? Icons.check_circle_rounded : Icons.pending_rounded,
          size: 17,
          color: isApproved ? AppColors.success : AppColors.warning,
        ),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            label,
            style: AppTypography.cairo(
              fontSize: 12.5,
              fontWeight: FontWeight.w700,
              color: AppColors.navyDark,
            ),
          ),
        ),
        if (onTap != null)
          InkWell(
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              child: Text(
                actionLabel,
                style: AppTypography.cairo(
                  fontSize: 12,
                  fontWeight: FontWeight.w800,
                  color: AppColors.royalBlue,
                ),
              ),
            ),
          ),
      ],
    );
  }
}
