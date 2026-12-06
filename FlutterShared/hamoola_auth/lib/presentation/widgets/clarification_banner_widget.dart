import 'package:material_ui/material_ui.dart';
import 'package:hamoola_design_system/theme/app_colors.dart';
import 'package:hamoola_design_system/theme/app_typography.dart';

/// Reusable banner displayed when account verification requires user clarification.
/// Strictly displays ONLY publicNotes from the reviewer. Never exposes internal notes.
class ClarificationBannerWidget extends StatelessWidget {
  final String? publicNotes;
  final VoidCallback? onResolveClarification;

  const ClarificationBannerWidget({
    super.key,
    required this.publicNotes,
    this.onResolveClarification,
  });

  @override
  Widget build(BuildContext context) {
    if (publicNotes == null || publicNotes!.trim().isEmpty) {
      return const SizedBox.shrink();
    }

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 8.0),
      padding: const EdgeInsets.all(16.0),
      decoration: BoxDecoration(
        color: AppColors.primaryGold.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(16.0),
        border: Border.all(
          color: AppColors.primaryGold,
          width: 1.5,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8.0),
                decoration: BoxDecoration(
                  color: AppColors.primaryGold.withValues(alpha: 0.2),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.edit_note_rounded,
                  color: AppColors.primaryGold,
                  size: 24.0,
                ),
              ),
              const SizedBox(width: 12.0),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'مطلوب استيضاح لطلب التوثيق',
                      style: AppTypography.cairo(
                        fontSize: 15.0,
                        fontWeight: FontWeight.bold,
                        color: AppColors.navyDark,
                      ),
                    ),
                    Text(
                      'يرجى مراجعة ملاحظات فريق التدقيق وتعديل المطلوب',
                      style: AppTypography.cairo(
                        fontSize: 12.0,
                        fontWeight: FontWeight.w500,
                        color: AppColors.textSubtle,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 12.0),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 14.0, vertical: 10.0),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(10.0),
              border: Border.all(color: AppColors.borderLight),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Icon(
                  Icons.format_quote_rounded,
                  color: AppColors.primaryGold,
                  size: 18.0,
                ),
                const SizedBox(width: 8.0),
                Expanded(
                  child: Text(
                    publicNotes!,
                    style: AppTypography.cairo(
                      fontSize: 13.0,
                      fontWeight: FontWeight.w600,
                      color: AppColors.navyDark,
                      height: 1.4,
                    ),
                  ),
                ),
              ],
            ),
          ),
          if (onResolveClarification != null) ...[
            const SizedBox(height: 12.0),
            Align(
              alignment: Alignment.centerLeft,
              child: ElevatedButton.icon(
                onPressed: onResolveClarification,
                icon: const Icon(Icons.arrow_back_rounded, size: 16.0),
                label: Text(
                  'تعديل البيانات وإعادة التقديم',
                  style: AppTypography.cairo(
                    fontWeight: FontWeight.bold,
                    fontSize: 13.0,
                  ),
                ),
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.primaryGold,
                  foregroundColor: Colors.white,
                  elevation: 0,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(10.0),
                  ),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 16.0,
                    vertical: 10.0,
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}
