import 'dart:async';
import 'package:material_ui/material_ui.dart';
import 'package:flutter/services.dart';
import 'package:hamoola_design_system/responsive/breakpoints.dart';
import 'package:hamoola_design_system/theme/app_colors.dart';
import 'package:hamoola_design_system/theme/app_dimensions.dart';
import 'package:hamoola_design_system/theme/app_typography.dart';
import '../../data/repositories/auth_repository.dart';

/// Screen for verifying an untrusted or new device via OTP challenge.
/// Implements Vertical Slice 2.1 and approved Decision DEC-D1 (explicit prompt for primary device).
class DeviceVerificationOtpScreen extends StatefulWidget {
  final String challengeId;
  final String phoneNumber;
  final String? userRole;
  final VoidCallback? onVerified;
  final VoidCallback? onBack;

  const DeviceVerificationOtpScreen({
    super.key,
    required this.challengeId,
    required this.phoneNumber,
    this.userRole,
    this.onVerified,
    this.onBack,
  });

  @override
  State<DeviceVerificationOtpScreen> createState() =>
      _DeviceVerificationOtpScreenState();
}

class _DeviceVerificationOtpScreenState
    extends State<DeviceVerificationOtpScreen> {
  static const int _otpLength = 6;
  static const int _initialCountdown = 60;

  final List<TextEditingController> _controllers =
      List.generate(_otpLength, (_) => TextEditingController());
  final List<FocusNode> _focusNodes =
      List.generate(_otpLength, (_) => FocusNode());

  int _countdown = _initialCountdown;
  Timer? _timer;
  bool _isLoading = false;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    _startTimer();
  }

  @override
  void dispose() {
    _timer?.cancel();
    for (final c in _controllers) {
      c.dispose();
    }
    for (final f in _focusNodes) {
      f.dispose();
    }
    super.dispose();
  }

  void _startTimer() {
    _timer?.cancel();
    setState(() => _countdown = _initialCountdown);
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (_countdown > 0) {
        setState(() => _countdown--);
      } else {
        timer.cancel();
      }
    });
  }

  String get _currentOtp => _controllers.map((c) => c.text).join();

  bool get _isComplete => _currentOtp.length == _otpLength;

  String _maskPhone(String phone) {
    var cleaned = phone.replaceAll(RegExp(r'\s+'), '');
    if (!cleaned.startsWith('+') && cleaned.startsWith('967')) {
      cleaned = '+$cleaned';
    }
    if (cleaned.length >= 12 && cleaned.startsWith('+967')) {
      final code = cleaned.substring(0, 4);
      final part1 = cleaned.substring(4, 6);
      final suffix = cleaned.substring(cleaned.length - 3);
      return '$code $part1 *** $suffix';
    }
    if (cleaned.length < 8) return cleaned;
    final prefix = cleaned.substring(0, 4);
    final suffix = cleaned.substring(cleaned.length - 3);
    return '$prefix *** $suffix';
  }

  Future<void> _handleVerify() async {
    if (!_isComplete || _isLoading) return;
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    final result = await AuthRepository.instance.verifyDeviceChallenge(
      challengeId: widget.challengeId,
      otp: _currentOtp,
    );

    if (!mounted) return;
    setState(() => _isLoading = false);

    if (!result.isSuccess) {
      setState(() {
        _errorMessage = result.errorMessage ?? 'رمز التحقق غير صحيح';
      });
      return;
    }

    // Approved Decision DEC-D1:
    // If this is the user's first trusted device, show an explicit prompt to set it as primary.
    // Do NOT automatically set it without the user's explicit consent.
    if (result.isFirstDevice && result.deviceId != null) {
      await _showSetPrimaryDialog(result.deviceId!);
    } else {
      widget.onVerified?.call();
    }
  }

  Future<void> _showSetPrimaryDialog(String deviceId) async {
    return showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (dialogContext) {
        final isDark = Theme.of(dialogContext).brightness == Brightness.dark;
        return AlertDialog(
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
          ),
          backgroundColor: isDark ? AppColors.navyDark : AppColors.surfaceLight,
          title: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: AppColors.primaryGold.withValues(alpha: 0.12),
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.verified_user_rounded,
                  color: AppColors.primaryGold,
                  size: 26,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  'تعيين كجهاز رئيسي',
                  style: AppTypography.cairo(
                    fontSize: 18,
                    fontWeight: FontWeight.w700,
                    color: isDark ? AppColors.textWhite : AppColors.textMainLight,
                  ),
                ),
              ),
            ],
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'تم توثيق جهازك بنجاح! هذا هو الجهاز الأول المسجل لحسابك.',
                style: AppTypography.cairo(
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: isDark ? AppColors.textWhite : AppColors.textMainLight,
                ),
              ),
              const SizedBox(height: 10),
              Text(
                'هل ترغب في تعيين هذا الجهاز كجهازك الرئيسي؟ الجهاز الرئيسي يتمتع بصلاحية إدارة الأجهزة الموثوقة الأخرى.',
                style: AppTypography.cairo(
                  fontSize: 13,
                  color: AppColors.textSubtle,
                ),
              ),
            ],
          ),
          actionsPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          actions: [
            TextButton(
              onPressed: () {
                Navigator.of(dialogContext).pop();
                // Declined/postponed per DEC-D1: remains is_primary = false
                widget.onVerified?.call();
              },
              child: Text(
                'ليس الآن',
                style: AppTypography.cairo(
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
                  color: AppColors.textSubtle,
                ),
              ),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primaryGold,
                foregroundColor: Colors.white,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(8),
                ),
              ),
              onPressed: () async {
                Navigator.of(dialogContext).pop();
                await AuthRepository.instance.setPrimaryDevice(deviceId: deviceId);
                if (!mounted) return;
                // Save messenger ref before onVerified navigates away (destroys widget tree)
                final messenger = ScaffoldMessenger.of(context);
                widget.onVerified?.call();
                messenger.showSnackBar(
                  SnackBar(
                    content: Text(
                      'تم تعيين هذا الجهاز كجهاز رئيسي بنجاح.',
                      style: AppTypography.cairo(fontWeight: FontWeight.w700),
                    ),
                    backgroundColor: AppColors.success,
                    behavior: SnackBarBehavior.floating,
                  ),
                );
              },
              child: Text(
                'نعم، تعيين كجهاز رئيسي',
                style: AppTypography.cairo(
                  fontSize: 14,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        );
      },
    );
  }

  Future<void> _handleResend() async {
    if (_countdown > 0 || _isLoading) return;
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    final success = await AuthRepository.instance.resendDeviceChallenge(
      challengeId: widget.challengeId,
    );

    if (!mounted) return;
    setState(() => _isLoading = false);

    if (success) {
      _startTimer();
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'تم إعادة إرسال رمز التحقق بنجاح.',
            style: AppTypography.cairo(fontWeight: FontWeight.w600),
          ),
          backgroundColor: AppColors.success,
          behavior: SnackBarBehavior.floating,
        ),
      );
    } else {
      setState(() {
        _errorMessage = 'تعذر إعادة إرسال الرمز، يرجى الانتظار والمحاولة لاحقاً.';
      });
    }
  }

  void _onDigitChanged(int index, String value) {
    setState(() => _errorMessage = null);

    if (value.length > 1) {
      final digits = value.replaceAll(RegExp(r'\D'), '');
      for (int i = 0; i < _otpLength && i < digits.length; i++) {
        _controllers[i].text = digits[i];
      }
      final nextIndex = digits.length < _otpLength
          ? digits.length
          : _otpLength - 1;
      _focusNodes[nextIndex].requestFocus();
      if (digits.length >= _otpLength) {
        _handleVerify();
      }
      return;
    }

    if (value.isNotEmpty) {
      if (index < _otpLength - 1) {
        _focusNodes[index + 1].requestFocus();
      } else {
        _focusNodes[index].unfocus();
        if (_isComplete) {
          _handleVerify();
        }
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor = isDark ? AppColors.navyDark : AppColors.backgroundLight;

    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        backgroundColor: bgColor,
        appBar: AppBar(
          backgroundColor: Colors.transparent,
          elevation: 0,
          leading: IconButton(
            icon: Icon(
              Icons.arrow_forward_ios_rounded,
              color: isDark ? AppColors.textWhite : AppColors.textMainLight,
              size: 20,
            ),
            onPressed: widget.onBack ?? () => Navigator.of(context).maybePop(),
          ),
          title: Text(
            'توثيق جهاز جديد',
            style: AppTypography.cairo(
              fontSize: 17,
              fontWeight: FontWeight.w800,
              color: isDark ? AppColors.textWhite : AppColors.textMainLight,
            ),
          ),
          centerTitle: true,
        ),
        body: SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(
                maxWidth: AppBreakpoints.compactMax,
              ),
              child: SingleChildScrollView(
                physics: const BouncingScrollPhysics(),
                padding: const EdgeInsets.symmetric(
                  horizontal: AppDimensions.spaceLg,
                  vertical: AppDimensions.spaceMd,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    const SizedBox(height: 12),
                    // Shield Icon Header
                    Container(
                      width: 80,
                      height: 80,
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          colors: [
                            AppColors.primaryGold.withValues(alpha: 0.2),
                            AppColors.goldDark.withValues(alpha: 0.1),
                          ],
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                        ),
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: AppColors.primaryGold.withValues(alpha: 0.35),
                          width: 1.5,
                        ),
                      ),
                      child: const Center(
                        child: Icon(
                          Icons.phonelink_lock_rounded,
                          color: AppColors.primaryGold,
                          size: 38,
                        ),
                      ),
                    ),
                    const SizedBox(height: 20),
                    Text(
                      'توثيق الدخول من جهاز جديد',
                      textAlign: TextAlign.center,
                      style: AppTypography.cairo(
                        fontSize: 20,
                        fontWeight: FontWeight.w800,
                        color: isDark ? AppColors.textWhite : AppColors.textMainLight,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'لحماية أمان حسابك، تم اكتشاف تسجيل دخول من جهاز جديد أو غير موثوق. يرجى إدخال رمز التحقق المرسل إلى:',
                      textAlign: TextAlign.center,
                      style: AppTypography.cairo(
                        fontSize: 14,
                        color: AppColors.textSubtle,
                      ),
                    ),
                    const SizedBox(height: 12),
                    // Phone Pill
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        color: isDark
                            ? AppColors.navyMedium
                            : AppColors.surfaceLight,
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(
                          color: isDark
                              ? AppColors.borderDark
                              : AppColors.borderLight,
                        ),
                      ),
                      child: Text(
                        _maskPhone(widget.phoneNumber),
                        style: AppTypography.cairo(
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                          color: AppColors.primaryGold,
                        ),
                      ),
                    ),
                    const SizedBox(height: 32),

                    // 6 Digit OTP Input Row
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: List.generate(_otpLength, (index) {
                        return SizedBox(
                          width: 48,
                          height: 56,
                          child: TextField(
                            controller: _controllers[index],
                            focusNode: _focusNodes[index],
                            keyboardType: TextInputType.number,
                            textAlign: TextAlign.center,
                            maxLength: 1,
                            style: AppTypography.cairo(
                              fontSize: 22,
                              fontWeight: FontWeight.w800,
                              color: isDark
                                  ? AppColors.textWhite
                                  : AppColors.textMainLight,
                            ),
                            decoration: InputDecoration(
                              counterText: '',
                              filled: true,
                              fillColor: isDark
                                  ? AppColors.navyMedium
                                  : AppColors.surfaceLight,
                              contentPadding: EdgeInsets.zero,
                              border: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(10),
                                borderSide: BorderSide(
                                  color: isDark
                                      ? AppColors.borderDark
                                      : AppColors.borderLightInput,
                                ),
                              ),
                              focusedBorder: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(10),
                                borderSide: const BorderSide(
                                  color: AppColors.primaryGold,
                                  width: 2,
                                ),
                              ),
                            ),
                            inputFormatters: [
                              FilteringTextInputFormatter.digitsOnly,
                            ],
                            onChanged: (val) => _onDigitChanged(index, val),
                          ),
                        );
                      }),
                    ),

                    if (_errorMessage != null) ...[
                      const SizedBox(height: 16),
                      Text(
                        _errorMessage!,
                        style: AppTypography.cairo(
                          color: AppColors.error,
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],

                    const SizedBox(height: 32),

                    // Verify Button
                    SizedBox(
                      width: double.infinity,
                      height: 50,
                      child: ElevatedButton(
                        onPressed: _isComplete && !_isLoading ? _handleVerify : null,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primaryGold,
                          foregroundColor: Colors.white,
                          disabledBackgroundColor:
                              AppColors.primaryGold.withValues(alpha: 0.4),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                        child: _isLoading
                            ? const SizedBox(
                                width: 22,
                                height: 22,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2.5,
                                  color: Colors.white,
                                ),
                              )
                            : Text(
                                'تأكيد وتوثيق الجهاز',
                                style: AppTypography.cairo(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                      ),
                    ),

                    const SizedBox(height: 24),

                    // Resend Countdown
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Text(
                          'لم يصلك الرمز؟ ',
                          style: AppTypography.cairo(
                            fontSize: 13,
                            color: AppColors.textSubtle,
                          ),
                        ),
                        if (_countdown > 0)
                          Text(
                            'إعادة الإرسال بعد $_countdown ثانية',
                            style: AppTypography.cairo(
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                              color: AppColors.primaryGold,
                            ),
                          )
                        else
                          TextButton(
                            onPressed: _isLoading ? null : _handleResend,
                            child: Text(
                              'إعادة إرسال الرمز',
                              style: AppTypography.cairo(
                                fontSize: 13,
                                fontWeight: FontWeight.w700,
                                color: AppColors.primaryGold,
                              ),
                            ),
                          ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
