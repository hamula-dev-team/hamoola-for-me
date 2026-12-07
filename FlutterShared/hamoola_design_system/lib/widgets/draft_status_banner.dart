import 'package:material_ui/material_ui.dart';
import '../theme/app_dimensions.dart';
import '../theme/app_typography.dart';
import '../theme/semantic_colors.dart';

/// Shared status banner for Identity, Driver License, and Vehicle drafts.
/// Backend status and action rules remain unchanged; only visual tokens follow ThemeData.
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
    final theme = Theme.of(context);
    final semantic =
        theme.extension<AppSemanticColors>() ?? AppSemanticColors.standard;

    switch (draftStatus) {
      case 'Submitted':
      case 'UnderReview':
        return _BannerContainer(
          color: semantic.infoContainer,
          borderColor: semantic.infoBorder,
          icon: Icons.hourglass_top_rounded,
          iconColor: semantic.info,
          title: draftStatus == 'UnderReview'
              ? 'الطلب قيد المراجعة الإدارية'
              : 'تم إرسال الطلب للمراجعة',
          message:
              'البيانات والوثائق مقفلة للقراءة والمعاينة فقط حتى صدور نتيجة المراجعة.',
        );

      case 'ActionRequired':
        final summary = rejectionReasonSummary?.trim();
        return _BannerContainer(
          color: semantic.errorContainer,
          borderColor: semantic.errorBorder,
          icon: Icons.warning_amber_rounded,
          iconColor: semantic.error,
          title: 'مطلوب تعديل واستكمال الملاحظات',
          message: (summary != null && summary.isNotEmpty)
              ? summary
              : 'يرجى مراجعة أسباب رفض الوثائق أدناه واستبدال الوثائق المرفوضة ثم إعادة الإرسال.',
        );

      case 'Frozen':
        return _BannerContainer(
          color: semantic.neutralContainer,
          borderColor: semantic.neutralBorder,
          icon: Icons.ac_unit_rounded,
          iconColor: semantic.onNeutralContainer,
          title: 'المسودة مجمّدة بسبب عدم النشاط',
          message: supportsResume
              ? 'يجب استئناف المسودة أولاً قبل تعديل البيانات أو رفع الوثائق أو الإرسال.'
              : 'هذه المسودة مجمّدة حالياً؛ يمكنك معاينة الوثائق فقط ولا يمكن تعديلها أو استئنافها من التطبيق.',
          action: (supportsResume && onResume != null)
              ? SizedBox(
                  height: AppDimensions.buttonHeightSm,
                  child: ElevatedButton.icon(
                    onPressed: isResuming ? null : onResume,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: theme.colorScheme.primary,
                      foregroundColor: theme.colorScheme.onPrimary,
                      shape: const RoundedRectangleBorder(
                        borderRadius: AppDimensions.borderSm,
                      ),
                    ),
                    icon: isResuming
                        ? SizedBox(
                            width: 14,
                            height: 14,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: theme.colorScheme.onPrimary,
                            ),
                          )
                        : const Icon(Icons.play_arrow_rounded, size: 18),
                    label: Text(
                      isResuming ? 'جاري الاستئناف...' : 'استئناف المسودة',
                      style: AppTypography.cairo(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w700,
                        color: theme.colorScheme.onPrimary,
                      ),
                    ),
                  ),
                )
              : null,
        );

      case 'Approved':
        return _BannerContainer(
          color: semantic.successContainer,
          borderColor: semantic.successBorder,
          icon: Icons.verified_rounded,
          iconColor: semantic.success,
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
    final scheme = Theme.of(context).colorScheme;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(AppDimensions.spaceMd),
      decoration: BoxDecoration(
        color: color,
        borderRadius: AppDimensions.borderMd,
        border: Border.all(color: borderColor),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: iconColor, size: 22),
          const SizedBox(width: AppDimensions.spaceSm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: AppTypography.cairo(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w800,
                    color: scheme.onSurface,
                  ),
                ),
                const SizedBox(height: AppDimensions.space2xs),
                Text(
                  message,
                  style: AppTypography.cairo(
                    fontSize: 12.5,
                    color: scheme.onSurface,
                    height: 1.45,
                  ),
                ),
                if (action != null) ...[
                  const SizedBox(height: AppDimensions.spaceSm),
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
