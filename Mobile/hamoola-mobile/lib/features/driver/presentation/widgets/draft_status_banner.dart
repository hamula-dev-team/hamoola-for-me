import 'package:flutter_application/core/theme/app_colors.dart';
import 'package:flutter_application/core/theme/app_typography.dart';
import 'package:material_ui/material_ui.dart';

/// Shared status banner for Identity, Driver License, and Vehicle drafts.
/// Enforces the exact Backend contract:
/// - `Frozen`: shows Resume button ONLY when [supportsResume] is true (Identity).
///   Driver License and Vehicle drafts do NOT expose `/resume`.
/// - `ActionRequired`: displays [rejectionReasonSummary] (no TargetedFields).
/// - `Approved`: displays read-only verified state.
class DraftStatusBanner extends StatelessWidget {
  final String draftStatus;
  final String? rejectionReasonSummary;
  final bool supportsResume;
  final bool isResuming;
  final VoidCallback? onResume;

  const DraftStatusBanner({
    super.key,
    required this.draftStatus,
    this.rejectionReasonSummary,
    this.supportsResume = false,
    this.isResuming = false,
    this.onResume,
  });

  @override
  Widget build(BuildContext context) {
    switch (draftStatus) {
      case 'Submitted':
      case 'UnderReview':
        return _BannerContainer(
          color: const Color(0xFFEFF6FF),
          borderColor: const Color(0xFF93C5FD),
          icon: Icons.hourglass_top_rounded,
          iconColor: const Color(0xFF1D4ED8),
          title: draftStatus == 'UnderReview'
              ? 'الطلب قيد المراجعة الإدارية'
              : 'تم إرسال الطلب للمراجعة',
          message:
              'البيانات والوثائق مقفلة للقراءة والمعاينة فقط حتى صدور نتيجة المراجعة.',
        );

      case 'ActionRequired':
        final summary = rejectionReasonSummary?.trim();
        return _BannerContainer(
          color: const Color(0xFFFEF2F2),
          borderColor: const Color(0xFFFCA5A5),
          icon: Icons.warning_amber_rounded,
          iconColor: AppColors.error,
          title: 'مطلوب تعديل واستكمال الملاحظات',
          message: (summary != null && summary.isNotEmpty)
              ? summary
              : 'يرجى مراجعة أسباب رفض الوثائق أدناه واستبدال الوثائق المرفوضة ثم إعادة الإرسال.',
        );

      case 'Frozen':
        return _BannerContainer(
          color: const Color(0xFFF5F3FF),
          borderColor: const Color(0xFFC4B5FD),
          icon: Icons.ac_unit_rounded,
          iconColor: const Color(0xFF6D28D9),
          title: 'المسودة مجمّدة بسبب عدم النشاط',
          message: supportsResume
              ? 'يجب استئناف المسودة أولاً قبل تعديل البيانات أو رفع الوثائق أو الإرسال.'
              : 'هذه المسودة مجمّدة حالياً؛ يمكنك معاينة الوثائق فقط ولا يمكن تعديلها أو استئنافها من التطبيق.',
          action: (supportsResume && onResume != null)
              ? SizedBox(
                  height: 36,
                  child: ElevatedButton.icon(
                    onPressed: isResuming ? null : onResume,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF6D28D9),
                      foregroundColor: Colors.white,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                      ),
                    ),
                    icon: isResuming
                        ? const SizedBox(
                            width: 14,
                            height: 14,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                        : const Icon(Icons.play_arrow_rounded, size: 18),
                    label: Text(
                      isResuming ? 'جاري الاستئناف...' : 'استئناف المسودة',
                      style: AppTypography.cairo(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w700,
                        color: Colors.white,
                      ),
                    ),
                  ),
                )
              : null,
        );

      case 'Approved':
        return _BannerContainer(
          color: const Color(0xFFECFDF5),
          borderColor: const Color(0xFF6EE7B7),
          icon: Icons.verified_rounded,
          iconColor: AppColors.success,
          title: 'تم اعتماد هذا القسم رسمياً',
          message:
              'البيانات والوثائق المعتمدة محفوظة للقراءة والمعاينة فقط ولا يمكن تعديلها.',
        );

      default:
        return const SizedBox.shrink();
    }
  }
}

class _BannerContainer extends StatelessWidget {
  final Color color;
  final Color borderColor;
  final IconData icon;
  final Color iconColor;
  final String title;
  final String message;
  final Widget? action;

  const _BannerContainer({
    required this.color,
    required this.borderColor,
    required this.icon,
    required this.iconColor,
    required this.title,
    required this.message,
    this.action,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: borderColor),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: iconColor, size: 22),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: AppTypography.cairo(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w800,
                    color: AppColors.navyDark,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  message,
                  style: AppTypography.cairo(
                    fontSize: 12.5,
                    color: AppColors.textMainLight,
                    height: 1.45,
                  ),
                ),
                if (action != null) ...[
                  const SizedBox(height: 10),
                  action!,
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
