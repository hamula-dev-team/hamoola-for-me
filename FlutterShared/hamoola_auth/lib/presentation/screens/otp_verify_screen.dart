import 'dart:async';
import 'package:material_ui/material_ui.dart';
import 'package:hamoola_design_system/theme/app_typography.dart';
import 'package:flutter/services.dart';

import 'package:hamoola_core/constants/app_strings.dart';
import 'package:hamoola_design_system/responsive/breakpoints.dart';
import 'package:hamoola_design_system/theme/app_colors.dart';
import 'package:hamoola_design_system/theme/app_dimensions.dart';
import 'package:hamoola_core/network/api_exceptions.dart';
import 'package:hamoola_design_system/widgets/centered_error_overlay.dart';
import '../../data/repositories/auth_repository.dart';
import '../../data/repositories/registration_repository.dart';

/// Screen for phone number OTP verification.
/// Features:
/// - 6 separate digit input fields with auto-focus progression & backspace handling.
/// - 60s countdown timer with resend activation.
/// - Phone number pill display with privacy masking and edit option.
/// - Shows the server-bound registration challenge and masked phone number.
/// - Validates OTP and completes registration through the backend only.
/// - Direct callback upon verification without prematurely granting KYC approval.
class OtpVerifyScreen extends StatefulWidget {
  final String phoneNumber;
  final String? userRole;
  final String? userName;
  final String? userId;
  final String? password;
  final VoidCallback? onVerified;
  final VoidCallback? onBack;
  final VoidCallback? onEditPhone;
  final void Function(String challengeId, String phoneNumber, String role)?
      onRequireDeviceVerification;
  final VoidCallback? onAccountCreated;

  const OtpVerifyScreen({
    super.key,
    required this.phoneNumber,
    this.userRole,
    this.userName,
    this.userId,
    this.password,
    this.onVerified,
    this.onBack,
    this.onEditPhone,
    this.onRequireDeviceVerification,
    this.onAccountCreated,
  });

  @override
  State<OtpVerifyScreen> createState() => _OtpVerifyScreenState();
}

class _OtpVerifyScreenState extends State<OtpVerifyScreen> {
  static const int _otpLength = 6;
  static const int _initialCountdownSeconds = 59;

  final List<TextEditingController> _controllers = List.generate(
    _otpLength,
    (_) => TextEditingController(),
  );
  final List<FocusNode> _focusNodes = List.generate(
    _otpLength,
    (_) => FocusNode(),
  );

  int _countdown = _initialCountdownSeconds;
  Timer? _timer;
  bool _isLoading = false;
  bool _accountCreated = false;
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
    setState(() => _countdown = _initialCountdownSeconds);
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

  /// Masks phone number for privacy preservation (e.g. +967 77 *** 456)
  String _getMaskedPhoneNumber(String raw) {
    var p = raw.replaceAll(RegExp(r'[\s\-\+\(\)]'), '');
    String countryPrefix = '+967';
    if (p.startsWith('967')) {
      countryPrefix = '+967';
      p = p.substring(3);
    } else if (p.startsWith('966')) {
      countryPrefix = '+966';
      p = p.substring(3);
    }
    if (p.startsWith('0')) p = p.substring(1);

    if (p.length >= 7) {
      final start = p.substring(0, 2);
      final end = p.substring(p.length - 3);
      return '$countryPrefix $start *** $end';
    }
    return raw;
  }

  Future<void> _handleResend() async {
    if (_countdown > 0 || _isLoading || _accountCreated) return;
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });
    try {
      await RegistrationRepository.instance.resendOtp();
      if (!mounted) return;
      for (final c in _controllers) {
        c.clear();
      }
      _focusNodes.first.requestFocus();
      setState(() => _isLoading = false);
      _startTimer();
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'تم إرسال رمز تحقق جديد.',
            style: AppTypography.cairo(fontWeight: FontWeight.w700),
          ),
          backgroundColor: AppColors.navyDark,
          duration: const Duration(seconds: 3),
        ),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
        _errorMessage = e is ApiException
            ? e.message
            : 'تعذر إرسال رمز التحقق. أعد المحاولة.';
      });
    }
  }

  Future<void> _verifyOtp() async {
    if (_isLoading) return;
    if (!_isComplete) {
      CenteredErrorOverlay.showMissingFields(context);
      return;
    }

    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      // Verify the code before creating the Identity account.
      await RegistrationRepository.instance.verifyOtp(_currentOtp);
      final pass = widget.password;
      if (pass == null || pass.isEmpty) {
        throw const BadRequestException(
          code: 'RegistrationPasswordMissing',
          message: 'انتهت بيانات التسجيل. ابدأ إنشاء الحساب من جديد.',
        );
      }
      await RegistrationRepository.instance.completeRegistration(pass);

      final authResult = await AuthRepository.instance.login(
        phone: widget.phoneNumber,
        password: pass,
      );

      if (!mounted) return;
      setState(() => _isLoading = false);
      if (authResult.isDeviceChallengeRequired) {
        widget.onRequireDeviceVerification?.call(
          authResult.challengeId ?? '',
          widget.phoneNumber,
          widget.userRole ?? '',
        );
        return;
      }
      if (!authResult.isSuccess) {
        setState(() {
          _accountCreated = true;
          _errorMessage = authResult.errorMessage ??
              'تم إنشاء الحساب. سجّل الدخول للمتابعة.';
        });
        return;
      }
    } catch (e) {
      if (!mounted) return;
      final msg = e is ApiException
          ? e.message
          : 'تعذر إكمال التسجيل. أعد المحاولة.';
      setState(() {
        _isLoading = false;
        _errorMessage = msg;
      });
      CenteredErrorOverlay.show(
        context,
        msg,
        code: e is ApiException ? e.code : null,
      );
      return;
    }

    // Save a reference to ScaffoldMessenger BEFORE calling onVerified,
    // because onVerified calls context.go() which replaces the widget tree
    // and invalidates this context — using context after go() causes the
    // '_dependents.isEmpty is not true' assertion in framework.dart.
    final messenger = ScaffoldMessenger.of(context);
    widget.onVerified?.call();

    // Show the success snackbar on the saved messenger reference (safe after go).
    messenger.showSnackBar(
      SnackBar(
        content: Row(
          children: [
            const Icon(
              Icons.check_circle_rounded,
              color: Colors.white,
              size: 20,
            ),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                'تم التحقق من رقم الهاتف بنجاح ✓',
                style: AppTypography.cairo(fontWeight: FontWeight.w700),
              ),
            ),
          ],
        ),
        backgroundColor: AppColors.success,
        duration: const Duration(seconds: 2),
      ),
    );
  }

  void _onDigitChanged(int index, String value) {
    setState(() => _errorMessage = null);

    // Support pasting a multi-digit code into the focused field.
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
        _verifyOtp();
      }
      return;
    }

    if (value.isNotEmpty) {
      if (index < _otpLength - 1) {
        _focusNodes[index + 1].requestFocus();
      } else {
        _focusNodes[index].unfocus();
        if (_isComplete) {
          _verifyOtp();
        }
      }
    }
  }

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
          backgroundColor: Colors.transparent,
          elevation: 0,
          leading: IconButton(
            icon: Icon(
              Icons.arrow_forward_ios_rounded,
              color: isDark
                  ? AppColors.textWhite
                  : Theme.of(context).colorScheme.onSurface,
              size: 20,
            ),
            onPressed: widget.onBack ?? () => Navigator.maybePop(context),
          ),
          title: Text(
            AppStrings.otpTitle,
            style: AppTypography.cairo(
              fontSize: 17,
              fontWeight: FontWeight.w800,
              color: isDark
                  ? AppColors.textWhite
                  : Theme.of(context).colorScheme.onSurface,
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

                    // Verification Shield Icon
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
                          Icons.mark_email_read_outlined,
                          size: 38,
                          color: AppColors.primaryGold,
                        ),
                      ),
                    ),
                    const SizedBox(height: 20),

                    // Headline
                    Text(
                      AppStrings.otpSubtitle,
                      textAlign: TextAlign.center,
                      style: AppTypography.cairo(
                        fontSize: 14.5,
                        fontWeight: FontWeight.w600,
                        color: isDark
                            ? Theme.of(context).colorScheme.onSurfaceVariant
                            : Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
                    ),
                    const SizedBox(height: 12),

                    // Phone Pill Display with Privacy Masking & Edit Action
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 8,
                      ),
                      decoration: BoxDecoration(
                        color: isDark ? AppColors.navyMedium : AppColors.infoBg,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: isDark
                              ? Colors.white.withValues(alpha: 0.08)
                              : AppColors.infoBg,
                        ),
                      ),
                      child: Wrap(
                        alignment: WrapAlignment.center,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        spacing: 8,
                        children: [
                          Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Text(
                                '🇾🇪 ',
                                style: TextStyle(fontSize: 16),
                              ),
                              Directionality(
                                textDirection: TextDirection.ltr,
                                child: Text(
                                  _getMaskedPhoneNumber(widget.phoneNumber),
                                  style: AppTypography.cairo(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w800,
                                    color: isDark
                                        ? AppColors.textWhite
                                        : AppColors.navyDark,
                                  ),
                                ),
                              ),
                            ],
                          ),
                          InkWell(
                            onTap: widget.onEditPhone ?? widget.onBack,
                            borderRadius: BorderRadius.circular(6),
                            child: Padding(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 6,
                                vertical: 2,
                              ),
                              child: Text(
                                AppStrings.editPhoneBtn,
                                style: AppTypography.cairo(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.primaryGold,
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),


                    const SizedBox(height: 28),

                    // 6 OTP Digit Input Boxes
                    Directionality(
                      textDirection: TextDirection.ltr,
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: List.generate(_otpLength, (index) {
                          return Container(
                            width: 46,
                            height: 54,
                            margin: const EdgeInsets.symmetric(horizontal: 4),
                            child: KeyboardListener(
                              focusNode: FocusNode(),
                              onKeyEvent: (event) {
                                if (event is KeyDownEvent &&
                                    event.logicalKey ==
                                        LogicalKeyboardKey.backspace &&
                                    _controllers[index].text.isEmpty &&
                                    index > 0) {
                                  _focusNodes[index - 1].requestFocus();
                                  _controllers[index - 1].clear();
                                }
                              },
                              child: TextField(
                                controller: _controllers[index],
                                focusNode: _focusNodes[index],
                                keyboardType: TextInputType.number,
                                textAlign: TextAlign.center,
                                style: AppTypography.cairo(
                                  fontSize: 22,
                                  fontWeight: FontWeight.w900,
                                  color: isDark
                                      ? AppColors.textWhite
                                      : AppColors.navyDark,
                                ),
                                inputFormatters: [
                                  FilteringTextInputFormatter.digitsOnly,
                                  LengthLimitingTextInputFormatter(6),
                                ],
                                decoration: InputDecoration(
                                  counterText: '',
                                  contentPadding: EdgeInsets.zero,
                                  filled: true,
                                  fillColor: isDark
                                      ? AppColors.navyMedium
                                      : Colors.white,
                                  enabledBorder: OutlineInputBorder(
                                    borderRadius: BorderRadius.circular(12),
                                    borderSide: BorderSide(
                                      color: _errorMessage != null
                                          ? AppColors.error
                                          : (isDark
                                                ? Colors.white.withValues(
                                                    alpha: 0.12,
                                                  )
                                                : AppColors.borderLightInput),
                                      width: _errorMessage != null ? 1.5 : 1.2,
                                    ),
                                  ),
                                  focusedBorder: OutlineInputBorder(
                                    borderRadius: BorderRadius.circular(12),
                                    borderSide: BorderSide(
                                      color: _errorMessage != null
                                          ? AppColors.error
                                          : AppColors.primaryGold,
                                      width: 2.0,
                                    ),
                                  ),
                                ),
                                onChanged: (val) => _onDigitChanged(index, val),
                              ),
                            ),
                          );
                        }),
                      ),
                    ),

                    if (_errorMessage != null) ...[
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 8,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.errorBg,
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(color: AppColors.errorDarkText),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(
                              Icons.error_outline_rounded,
                              color: AppColors.errorDark,
                              size: 16,
                            ),
                            const SizedBox(width: 6),
                            Flexible(
                              child: Text(
                                _errorMessage!,
                                style: AppTypography.cairo(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.errorText,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],

                    const SizedBox(height: 20),

                    // Countdown & Resend Option
                    Wrap(
                      alignment: WrapAlignment.center,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      spacing: 6,
                      runSpacing: 4,
                      children: [
                        if (_countdown > 0) ...[
                          Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                Icons.timer_outlined,
                                size: 16,
                                color: isDark
                                    ? Theme.of(
                                        context,
                                      ).colorScheme.onSurfaceVariant
                                    : Theme.of(
                                        context,
                                      ).colorScheme.onSurfaceVariant,
                              ),
                              const SizedBox(width: 6),
                              Text(
                                '${AppStrings.resendCodeIn} 00:${_countdown.toString().padLeft(2, '0')}',
                                style: AppTypography.cairo(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w600,
                                  color: isDark
                                      ? Theme.of(
                                          context,
                                        ).colorScheme.onSurfaceVariant
                                      : Theme.of(
                                          context,
                                        ).colorScheme.onSurfaceVariant,
                                ),
                              ),
                            ],
                          ),
                        ] else ...[
                          Text(
                            AppStrings.didNotReceiveCode,
                            style: AppTypography.cairo(
                              fontSize: 12.5,
                              color: isDark
                                  ? Theme.of(
                                      context,
                                    ).colorScheme.onSurfaceVariant
                                  : Theme.of(
                                      context,
                                    ).colorScheme.onSurfaceVariant,
                            ),
                          ),
                          InkWell(
                            onTap: _handleResend,
                            child: Text(
                              AppStrings.resendCodeBtn,
                              style: AppTypography.cairo(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w900,
                                color: AppColors.primaryGold,
                                decoration: TextDecoration.underline,
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),

                    const SizedBox(height: 16),

                    const SizedBox(height: 30),

                    // Primary Verification Action Button
                    SizedBox(
                      width: double.infinity,
                      height: 50,
                      child: ElevatedButton(
                        onPressed: _isLoading
                            ? null
                            : (_accountCreated
                                ? widget.onAccountCreated
                                : _verifyOtp),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primaryGold,
                          foregroundColor: AppColors.navyDark,
                          disabledBackgroundColor: AppColors.primaryGold
                              .withValues(alpha: 0.4),
                          elevation: 0,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(14),
                          ),
                        ),
                        child: _isLoading
                            ? SizedBox(
                                width: 22,
                                height: 22,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2.5,
                                  color: Theme.of(
                                    context,
                                  ).colorScheme.onSurface,
                                ),
                              )
                            : Text(
                                _accountCreated
                                    ? 'الانتقال لتسجيل الدخول'
                                    : AppStrings.verifyButton,
                                style: AppTypography.cairo(
                                  fontSize: 15.5,
                                  fontWeight: FontWeight.w900,
                                ),
                              ),
                      ),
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
