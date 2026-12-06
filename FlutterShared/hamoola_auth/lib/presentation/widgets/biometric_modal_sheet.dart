import 'dart:async';
import 'package:material_ui/material_ui.dart';
import 'package:hamoola_design_system/theme/app_typography.dart';
import 'package:local_auth/local_auth.dart';

import 'package:hamoola_design_system/theme/app_colors.dart';
import 'package:hamoola_design_system/theme/app_dimensions.dart';

/// Interactive Biometric Authentication Modal Sheet.
/// Uses [local_auth] to trigger real fingerprint / Face ID authentication.
class BiometricModalSheet extends StatefulWidget {
  final VoidCallback onSuccess;

  const BiometricModalSheet({
    super.key,
    required this.onSuccess,
  });

  static Future<void> show(
    BuildContext context, {
    required VoidCallback onSuccess,
  }) {
    return showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => BiometricModalSheet(onSuccess: onSuccess),
    );
  }

  @override
  State<BiometricModalSheet> createState() => _BiometricModalSheetState();
}

class _BiometricModalSheetState extends State<BiometricModalSheet>
    with SingleTickerProviderStateMixin {
  final LocalAuthentication _auth = LocalAuthentication();

  late final AnimationController _pulseController;
  late final Animation<double> _pulseAnimation;

  bool _isVerified = false;
  bool _isAuthenticating = false;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1400),
    )..repeat(reverse: true);

    _pulseAnimation = Tween<double>(begin: 0.95, end: 1.08).animate(
      CurvedAnimation(parent: _pulseController, curve: Curves.easeInOut),
    );

    // Trigger biometric prompt automatically on open
    WidgetsBinding.instance.addPostFrameCallback((_) => _triggerBiometric());
  }

  Future<void> _triggerBiometric() async {
    if (_isAuthenticating || _isVerified || !mounted) return;
    setState(() {
      _isAuthenticating = true;
      _errorMessage = null;
    });

    try {
      final canCheck = await _auth.canCheckBiometrics;
      final isDeviceSupported = await _auth.isDeviceSupported();

      if (!mounted) return;

      if (!canCheck && !isDeviceSupported) {
        setState(() {
          _errorMessage = 'جهازك لا يدعم تسجيل الدخول بالبصمة.';
          _isAuthenticating = false;
        });
        return;
      }

      final authenticated = await _auth.authenticate(
        localizedReason: 'المس مستشعر البصمة لتسجيل الدخول إلى حمولة',
        biometricOnly: false,
        persistAcrossBackgrounding: true,
      );

      if (!mounted) return;

      if (authenticated) {
        setState(() => _isVerified = true);
        _pulseController.stop();
        await Future.delayed(const Duration(milliseconds: 400));
        if (!mounted) return;
        Navigator.of(context).pop();
        widget.onSuccess();
      } else {
        setState(() {
          _errorMessage = 'لم يتم التحقق من البصمة. يرجى المحاولة مجدداً.';
          _isAuthenticating = false;
        });
      }
    } on LocalAuthException catch (e) {
      if (!mounted) return;
      final message = switch (e.code) {
        LocalAuthExceptionCode.userCanceled ||
        LocalAuthExceptionCode.systemCanceled =>
          'تم إلغاء التحقق بالبصمة.',
        LocalAuthExceptionCode.noBiometricsEnrolled ||
        LocalAuthExceptionCode.noCredentialsSet =>
          'لم يتم إعداد بصمة أو رمز قفل في هذا الجهاز بعد.',
        LocalAuthExceptionCode.noBiometricHardware ||
        LocalAuthExceptionCode.biometricHardwareTemporarilyUnavailable =>
          'مستشعر البصمة غير متوفر حالياً على هذا الجهاز.',
        LocalAuthExceptionCode.temporaryLockout ||
        LocalAuthExceptionCode.biometricLockout =>
          'تم قفل التحقق بالبصمة مؤقتاً لكثرة المحاولات. يرجى فتح القفل بكلمة مرور الجهاز أولاً.',
        _ => 'تعذّر التحقق بالبصمة. يرجى المحاولة مجدداً أو الدخول بكلمة المرور.',
      };
      setState(() {
        _errorMessage = message;
        _isAuthenticating = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _errorMessage = 'تعذّر تسجيل الدخول بالبصمة. يرجى المحاولة مجدداً.';
        _isAuthenticating = false;
      });
    }
  }

  @override
  void dispose() {
    _auth.stopAuthentication();
    _pulseController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.space2xl,
        vertical: AppDimensions.spaceLg,
      ),
      decoration: BoxDecoration(
        color: isDark ? AppColors.surfaceDark : AppColors.surfaceLight,
        borderRadius: const BorderRadius.vertical(
          top: Radius.circular(AppDimensions.radiusXl),
        ),
        boxShadow: const [
          BoxShadow(
            color: Colors.black26,
            blurRadius: 20.0,
            offset: Offset(0, -4),
          ),
        ],
      ),
      child: SafeArea(
        top: false,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            // Handle pill
            Container(
              width: 44.0,
              height: 4.5,
              decoration: BoxDecoration(
                color: isDark ? AppColors.borderDark : AppColors.borderLightInput,
                borderRadius: BorderRadius.circular(AppDimensions.radiusFull),
              ),
            ),
            const SizedBox(height: AppDimensions.spaceLg),

            // Modal Header
            Text(
              _isVerified ? 'تم التحقق بنجاح!' : 'المصادقة بالبصمة',
              style: AppTypography.cairo(
                fontSize: 19.0,
                fontWeight: FontWeight.w700,
                color: _isVerified
                    ? AppColors.success
                    : (isDark ? AppColors.textWhite : Theme.of(context).colorScheme.onSurface),
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 6.0),
            Text(
              _isVerified
                  ? 'جاري تسجيل الدخول إلى حسابك...'
                  : 'المس مستشعر البصمة للمتابعة وتسجيل الدخول',
              style: AppTypography.cairo(
                fontSize: 13.0,
                fontWeight: FontWeight.w400,
                color: isDark
                    ? Theme.of(context).colorScheme.onSurfaceVariant
                    : Theme.of(context).colorScheme.onSurfaceVariant,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 28.0),

            // Animated Sensor Target (tap to retry)
            GestureDetector(
              onTap: _isAuthenticating ? null : _triggerBiometric,
              child: AnimatedBuilder(
                animation: _pulseAnimation,
                builder: (context, child) => Transform.scale(
                  scale: _isVerified ? 1.0 : _pulseAnimation.value,
                  child: child,
                ),
                child: Container(
                  width: 96.0,
                  height: 96.0,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: _isVerified
                        ? AppColors.successBg
                        : AppColors.goldLight,
                    border: Border.all(
                      color: _isVerified ? AppColors.success : AppColors.primaryGold,
                      width: 2.2,
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: (_isVerified ? AppColors.success : AppColors.primaryGold)
                            .withValues(alpha: 0.35),
                        blurRadius: 18.0,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: Center(
                    child: Icon(
                      _isVerified
                          ? Icons.check_circle_rounded
                          : Icons.fingerprint_rounded,
                      size: 52.0,
                      color: _isVerified ? AppColors.success : AppColors.primaryGold,
                    ),
                  ),
                ),
              ),
            ),

            // Error Message
            if (_errorMessage != null) ...[
              const SizedBox(height: 14.0),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 14.0, vertical: 8.0),
                decoration: BoxDecoration(
                  color: AppColors.errorBg,
                  borderRadius: BorderRadius.circular(10.0),
                  border: Border.all(color: AppColors.errorDarkText),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.error_outline_rounded, color: AppColors.errorDark, size: 16.0),
                    const SizedBox(width: 8.0),
                    Expanded(
                      child: Text(
                        _errorMessage!,
                        style: AppTypography.cairo(
                          fontSize: 12.0,
                          fontWeight: FontWeight.w700,
                          color: AppColors.errorText,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],

            const SizedBox(height: 20.0),

            // Retry button (shown on error)
            if (_errorMessage != null)
              SizedBox(
                width: double.infinity,
                height: AppDimensions.buttonHeightMd,
                child: ElevatedButton.icon(
                  onPressed: _triggerBiometric,
                  icon: const Icon(Icons.refresh_rounded, size: 18.0),
                  label: Text(
                    'المحاولة مجدداً',
                    style: AppTypography.cairo(
                      fontSize: 14.0,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primaryGold,
                    foregroundColor: AppColors.navyDark,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10.0),
                    ),
                  ),
                ),
              ),

            if (_errorMessage == null) const SizedBox(height: 12.0),

            // Cancel action button
            SizedBox(
              width: double.infinity,
              height: AppDimensions.buttonHeightMd,
              child: TextButton(
                onPressed: () {
                  _auth.stopAuthentication();
                  Navigator.of(context).pop();
                },
                style: TextButton.styleFrom(
                  foregroundColor: isDark
                      ? Theme.of(context).colorScheme.onSurfaceVariant
                      : Theme.of(context).colorScheme.onSurfaceVariant,
                  shape: const RoundedRectangleBorder(
                    borderRadius: AppDimensions.borderSm,
                  ),
                ),
                child: Text(
                  'إلغاء',
                  style: AppTypography.cairo(
                    fontSize: 14.0,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 8.0),
          ],
        ),
      ),
    );
  }
}
