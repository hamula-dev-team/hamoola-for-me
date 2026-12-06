import 'package:flutter_application/core/theme/app_colors.dart';
import 'package:flutter_application/core/theme/app_typography.dart';
import 'package:flutter_application/features/auth/data/models/profile_dtos.dart';
import 'package:material_ui/material_ui.dart';

/// Shared document upload / replace / delete / preview card for Driver workflows.
/// Supports:
/// - Active document state (`Uploaded`, `Rejected` with `rejectionReason`)
/// - `PendingDocumentUploadOperationDto`:
///   - `isPendingPromotion == true`: "جاري تأكيد حفظ الملف على الخادم..." + disabled write buttons + "تحديث الحالة"
///   - `Compensated` / terminal `Failed`: error banner with `failureReason` + immediate re-upload
/// - Preview (`/stream`) even in `Frozen` / `Submitted` / `Approved` read-only states.
class DocumentUploadCard extends StatelessWidget {
  final String title;
  final String allowedFormatsHint;
  final bool isRequired;
  final ProfileDocumentDto? document;
  final PendingDocumentUploadOperationDto? pendingOperation;
  final bool isReadOnly;
  final bool isBusy;
  final bool hasError;
  final String? localError;
  final VoidCallback? onUploadOrReplace;
  final VoidCallback? onDelete;
  final VoidCallback? onPreview;
  final VoidCallback? onRefreshStatus;

  const DocumentUploadCard({
    super.key,
    required this.title,
    required this.allowedFormatsHint,
    this.isRequired = true,
    this.document,
    this.pendingOperation,
    this.isReadOnly = false,
    this.isBusy = false,
    this.hasError = false,
    this.localError,
    this.onUploadOrReplace,
    this.onDelete,
    this.onPreview,
    this.onRefreshStatus,
  });

  @override
  Widget build(BuildContext context) {
    final op = pendingOperation;
    final isPendingPromotion = op != null && op.isPendingPromotion;
    final isTerminalOpFailure = op != null &&
        !op.isPendingPromotion &&
        (op.status == 'Compensated' || op.isTerminalFailure);
    final isRejected = document?.documentStatus == 'Rejected';
    final isApproved = document?.documentStatus == 'Approved';
    final canMutate = !isReadOnly && !isPendingPromotion && !isBusy;

    final showMissingHighlight =
        hasError && document == null && !isPendingPromotion;
    Color borderColor = AppColors.borderLight;
    Color cardBg = Colors.white;
    double borderWidth = 1.2;
    if (isPendingPromotion) {
      borderColor = const Color(0xFFF59E0B);
    } else if (isRejected || isTerminalOpFailure || showMissingHighlight) {
      borderColor = AppColors.error;
      cardBg = const Color(0xFFFFF5F5);
      borderWidth = 1.6;
    } else if (document != null) {
      borderColor = AppColors.success;
    }

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: cardBg,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: borderColor, width: borderWidth),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  isRequired ? '$title *' : title,
                  style: AppTypography.cairo(
                    fontSize: 13.5,
                    fontWeight: FontWeight.w800,
                    color: AppColors.navyDark,
                  ),
                ),
              ),
              if (isPendingPromotion || isRejected)
                _buildStatusChip(
                  isPendingPromotion: isPendingPromotion,
                  isRejected: isRejected,
                  isApproved: isApproved,
                  hasDocument: document != null,
                )
              else if (document != null)
                Icon(Icons.check_circle_rounded,
                    size: 18, color: AppColors.success),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            allowedFormatsHint,
            style: AppTypography.cairo(
              fontSize: 11.5,
              color: AppColors.textMutedLight,
            ),
          ),
          if (document != null) ...[
            const SizedBox(height: 8),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              decoration: BoxDecoration(
                color: AppColors.backgroundLight,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Row(
                children: [
                  Icon(
                    document!.mimeType.toLowerCase().contains('pdf')
                        ? Icons.picture_as_pdf_rounded
                        : Icons.image_rounded,
                    size: 18,
                    color: AppColors.navyDark,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      document!.fileName ?? document!.documentType,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.cairo(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: AppColors.navyDark,
                      ),
                    ),
                  ),
                  if (onPreview != null)
                    TextButton.icon(
                      onPressed: isBusy ? null : onPreview,
                      icon: const Icon(Icons.visibility_outlined, size: 16),
                      label: Text(
                        'معاينة',
                        style: AppTypography.cairo(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ],
          if (isRejected &&
              (document?.rejectionReason?.trim().isNotEmpty ?? false)) ...[
            const SizedBox(height: 8),
            _AlertBox(
              color: const Color(0xFFFEF2F2),
              textColor: AppColors.error,
              icon: Icons.error_outline_rounded,
              text: 'سبب الرفض: ${document!.rejectionReason!}',
            ),
          ],
          if (isPendingPromotion) ...[
            const SizedBox(height: 8),
            _AlertBox(
              color: const Color(0xFFFFFBEB),
              textColor: const Color(0xFFB45309),
              icon: Icons.sync_rounded,
              text: _buildPendingPromotionText(op),
            ),
            if (onRefreshStatus != null) ...[
              const SizedBox(height: 8),
              SizedBox(
                height: 36,
                child: OutlinedButton.icon(
                  onPressed: isBusy ? null : onRefreshStatus,
                  icon: const Icon(Icons.refresh_rounded, size: 16),
                  label: Text(
                    'تحديث الحالة',
                    style: AppTypography.cairo(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ),
            ],
          ] else if (isTerminalOpFailure) ...[
            const SizedBox(height: 8),
            _AlertBox(
              color: const Color(0xFFFEF2F2),
              textColor: AppColors.error,
              icon: Icons.cloud_off_rounded,
              text: _buildTerminalFailureText(op),
            ),
          ],
          if (localError != null && localError!.isNotEmpty) ...[
            const SizedBox(height: 8),
            _AlertBox(
              color: const Color(0xFFFEF2F2),
              textColor: AppColors.error,
              icon: Icons.warning_amber_rounded,
              text: localError!,
            ),
          ],
          if (!isReadOnly) ...[
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: SizedBox(
                    height: 38,
                    child: ElevatedButton.icon(
                      onPressed: canMutate ? onUploadOrReplace : null,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: document == null
                            ? AppColors.navyDark
                            : AppColors.backgroundLight,
                        foregroundColor: document == null
                            ? Colors.white
                            : AppColors.navyDark,
                        elevation: 0,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),
                      icon: isBusy
                          ? const SizedBox(
                              width: 14,
                              height: 14,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : Icon(
                              document == null
                                  ? Icons.upload_file_rounded
                                  : Icons.swap_horiz_rounded,
                              size: 17,
                            ),
                      label: Text(
                        isBusy
                            ? 'جاري التنفيذ...'
                            : (document == null
                                ? 'رفع الوثيقة'
                                : 'استبدال الوثيقة'),
                        style: AppTypography.cairo(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
                ),
                if (document != null && onDelete != null) ...[
                  const SizedBox(width: 8),
                  SizedBox(
                    height: 38,
                    child: OutlinedButton.icon(
                      onPressed: canMutate ? onDelete : null,
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AppColors.error,
                        side: const BorderSide(color: Color(0xFFFCA5A5)),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),
                      icon: const Icon(Icons.delete_outline_rounded, size: 17),
                      label: Text(
                        'حذف',
                        style: AppTypography.cairo(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ],
        ],
      ),
    );
  }

  String _buildPendingPromotionText(PendingDocumentUploadOperationDto op) {
    final buffer = StringBuffer('جاري تأكيد حفظ الملف على الخادم...');
    if (op.nextRetryAtUtc != null) {
      final local = op.nextRetryAtUtc!.toLocal();
      final hh = local.hour.toString().padLeft(2, '0');
      final mm = local.minute.toString().padLeft(2, '0');
      final ss = local.second.toString().padLeft(2, '0');
      buffer.write(' (المحاولة القادمة: $hh:$mm:$ss)');
    }
    return buffer.toString();
  }

  String _buildTerminalFailureText(PendingDocumentUploadOperationDto op) {
    final reason = op.failureReason?.trim();
    if (reason != null && reason.isNotEmpty) {
      return 'تعذر إتمام رفع الوثيقة ($reason). يرجى إعادة الرفع.';
    }
    return 'تعذر إتمام رفع الوثيقة على الخادم. يرجى إعادة الرفع.';
  }

  Widget _buildStatusChip({
    required bool isPendingPromotion,
    required bool isRejected,
    required bool isApproved,
    required bool hasDocument,
  }) {
    late final String label;
    late final Color bg;
    late final Color fg;

    if (isPendingPromotion) {
      label = 'قيد التأكيد';
      bg = const Color(0xFFFEF3C7);
      fg = const Color(0xFFB45309);
    } else if (isRejected) {
      label = 'مرفوضة';
      bg = const Color(0xFFFEE2E2);
      fg = AppColors.error;
    } else if (isApproved) {
      label = 'معتمدة';
      bg = const Color(0xFFD1FAE5);
      fg = AppColors.success;
    } else if (hasDocument) {
      label = 'مرفوعة';
      bg = const Color(0xFFD1FAE5);
      fg = AppColors.success;
    } else {
      label = 'غير مرفوعة';
      bg = AppColors.backgroundLight;
      fg = AppColors.textMutedLight;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(20),
      ),
      child: Text(
        label,
        style: AppTypography.cairo(
          fontSize: 11,
          fontWeight: FontWeight.w800,
          color: fg,
        ),
      ),
    );
  }
}

class _AlertBox extends StatelessWidget {
  final Color color;
  final Color textColor;
  final IconData icon;
  final String text;

  const _AlertBox({
    required this.color,
    required this.textColor,
    required this.icon,
    required this.text,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 17, color: textColor),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              text,
              style: AppTypography.cairo(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: textColor,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
