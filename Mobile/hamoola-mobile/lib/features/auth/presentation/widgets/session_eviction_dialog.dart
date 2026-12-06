import 'package:material_ui/material_ui.dart';
import 'package:go_router/go_router.dart';
import '../../../../core/network/api_exceptions.dart';
import '../../../../core/router/app_router.dart';

/// Modal Security Alert Dialog presented when a session is terminated by another device, expired, or revoked by admin.
class SessionEvictionDialog extends StatelessWidget {
  final SessionEvictionException eviction;
  final VoidCallback? onDismiss;

  const SessionEvictionDialog({
    super.key,
    required this.eviction,
    this.onDismiss,
  });

  static Future<void> show(BuildContext context, SessionEvictionException eviction) async {
    return showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => SessionEvictionDialog(eviction: eviction),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isNewLogin = eviction.isTerminatedByNewLogin;
    final isRevokedAdmin = eviction.isRevokedByAdmin;

    final primaryColor = isNewLogin ? const Color(0xFFD32F2F) : (isRevokedAdmin ? Colors.orange.shade800 : const Color(0xFF1976D2));
    final iconData = isNewLogin ? Icons.phonelink_erase_rounded : (isRevokedAdmin ? Icons.admin_panel_settings_rounded : Icons.timer_off_rounded);

    final title = isNewLogin
        ? 'تسجيل دخول من جهاز آخر'
        : (isRevokedAdmin ? 'تم إنهاء الجلسة إدارياً' : 'انتهت صلاحية الجلسة');

    return PopScope(
      canPop: false,
      child: Dialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        elevation: 16,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 28),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              // Security Icon
              Container(
                width: 68,
                height: 68,
                decoration: BoxDecoration(
                  color: primaryColor.withValues(alpha: 0.12),
                  shape: BoxShape.circle,
                ),
                child: Icon(
                  iconData,
                  size: 36,
                  color: primaryColor,
                ),
              ),
              const SizedBox(height: 20),

              // Title
              Text(
                title,
                textAlign: TextAlign.center,
                style: theme.textTheme.titleLarge?.copyWith(
                  fontWeight: FontWeight.bold,
                  color: Colors.black87,
                ),
              ),
              const SizedBox(height: 12),

              // Description
              Text(
                isNewLogin
                    ? 'تم تسجيل الدخول إلى حسابك من جهاز آخر، وتم إنهاء جلستك على هذا الجهاز حفاظاً على أمانك.'
                    : (isRevokedAdmin
                        ? 'تم إنهاء جلستك بواسطة إدارة منصة حمولة. يرجى التواصل مع الدعم الفني لمزيد من التفاصيل.'
                        : 'انتهت صلاحية جلستك الحالية. يرجى تسجيل الدخول مجدداً لمتابعة استخدام المنصة.'),
                textAlign: TextAlign.center,
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: Colors.grey.shade700,
                  height: 1.5,
                ),
              ),

              // Device Details Card (When evicted by new login)
              if (isNewLogin && eviction.replacementDeviceName != null) ...[
                const SizedBox(height: 18),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: Colors.grey.shade50,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: Colors.grey.shade200),
                  ),
                  child: Column(
                    children: [
                      Row(
                        children: [
                          Icon(Icons.devices_rounded, size: 18, color: Colors.grey.shade600),
                          const SizedBox(width: 8),
                          Text(
                            'الجهاز البديل:',
                            style: theme.textTheme.bodySmall?.copyWith(color: Colors.grey.shade600),
                          ),
                          const Spacer(),
                          Text(
                            eviction.replacementDeviceName!,
                            style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.bold),
                          ),
                        ],
                      ),
                      if (eviction.replacedAtUtc != null) ...[
                        const Divider(height: 16),
                        Row(
                          children: [
                            Icon(Icons.access_time_rounded, size: 18, color: Colors.grey.shade600),
                            const SizedBox(width: 8),
                            Text(
                              'وقت تسجيل الدخول:',
                              style: theme.textTheme.bodySmall?.copyWith(color: Colors.grey.shade600),
                            ),
                            const Spacer(),
                            Text(
                              _formatTime(eviction.replacedAtUtc!),
                              style: theme.textTheme.bodySmall?.copyWith(
                                color: Colors.grey.shade800,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ],
                    ],
                  ),
                ),
              ],

              // Urgent Security Advice
              if (isNewLogin) ...[
                const SizedBox(height: 14),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFFF3E0),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: const Color(0xFFFFB74D).withValues(alpha: 0.5)),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.shield_outlined, color: Color(0xFFE65100), size: 20),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          'إذا لم تكن أنت، قم بتغيير كلمة المرور فوراً لحماية حسابك.',
                          style: theme.textTheme.bodySmall?.copyWith(
                            color: const Color(0xFFBF360C),
                            fontWeight: FontWeight.w500,
                            fontSize: 11.5,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],

              const SizedBox(height: 24),

              // Action Button
              SizedBox(
                width: double.infinity,
                height: 48,
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: primaryColor,
                    foregroundColor: Colors.white,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                    elevation: 0,
                  ),
                  onPressed: () {
                    Navigator.of(context).pop();
                    if (onDismiss != null) {
                      onDismiss!();
                    } else {
                      context.go(AppRoutes.login);
                    }
                  },
                  child: const Text(
                    'الانتقال لتسجيل الدخول',
                    style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  String _formatTime(DateTime dateTime) {
    final local = dateTime.toLocal();
    final hour = local.hour.toString().padLeft(2, '0');
    final minute = local.minute.toString().padLeft(2, '0');
    return '${local.year}/${local.month}/${local.day} $hour:$minute';
  }
}
