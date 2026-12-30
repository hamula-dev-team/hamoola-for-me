import 'dart:async';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/icons/app_icon.dart';
import 'package:driver_app/core/icons/app_icon_name.dart';
import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/core/validation/form_validators.dart';
import 'package:driver_app/features/auth/presentation/controllers/otp_controller.dart';

/// Displays a non-dismissible in-context re-authentication modal over the active screen
/// without wiping form inputs (Rule 19).
Future<void> showSessionExpiredReauthSheet({
  required BuildContext context,
  required DriverSessionController sessionController,
  required VoidCallback onSignedOutNavigate,
}) {
  return showModalBottomSheet<void>(
    context: context,
    backgroundColor: DriverColors.surface,
    isScrollControlled: true,
    isDismissible: false,
    enableDrag: false,
    useSafeArea: true,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (sheetContext) => SessionExpiredReauthSheet(
      sessionController: sessionController,
      onSignedOutNavigate: onSignedOutNavigate,
    ),
  );
}

/// Non-dismissible re-auth sheet compliant with Rule 09 sequential single-error validation
/// and automatic Device OTP transition on `DEVICE_UNTRUSTED` (Rule 19).
class SessionExpiredReauthSheet extends StatefulWidget {
  const SessionExpiredReauthSheet({
    super.key,
    required this.sessionController,
    required this.onSignedOutNavigate,
  });

  final DriverSessionController sessionController;
  final VoidCallback onSignedOutNavigate;

  @override
  State<SessionExpiredReauthSheet> createState() =>
      _SessionExpiredReauthSheetState();
}

class _SessionExpiredReauthSheetState extends State<SessionExpiredReauthSheet> {
  final TextEditingController _passwordController = TextEditingController();
  final FocusNode _passwordFocusNode = FocusNode();
  OtpController? _otpController;

  bool _obscurePassword = true;
  bool _isSubmitting = false;
  bool _isResendingOtp = false;
  bool _canDismiss = false;
  late bool _isDeviceOtpStep;
  ValidationErrorKey? _validationErrorKey;
  String? _serverErrorMessage;
  bool _serverNetworkOffline = false;
  bool _otpValidationError = false;
  String? _otpResendSuccess;

  @override
  void initState() {
    super.initState();
    _isDeviceOtpStep = widget.sessionController.reauthRequiresDeviceOtp;
    if (_isDeviceOtpStep) {
      _ensureOtpController();
    }
    _passwordFocusNode.addListener(_onPasswordFocus);
    widget.sessionController.addListener(_onSessionChanged);
  }

  OtpController _ensureOtpController() {
    return _otpController ??= OtpController()..addListener(_onOtpChanged);
  }

  void _onOtpChanged() {
    if (!mounted) return;
    if (_otpController?.hasError == false &&
        (_otpValidationError || _serverErrorMessage != null)) {
      _otpValidationError = false;
      _serverErrorMessage = null;
      _serverNetworkOffline = false;
    }
    setState(() {});
  }

  void _onSessionChanged() {
    if (!mounted) return;
    if (widget.sessionController.reauthRequiresDeviceOtp && !_isDeviceOtpStep) {
      _switchToDeviceOtpStep();
    }
  }

  void _switchToDeviceOtpStep() {
    _ensureOtpController();
    setState(() {
      _isDeviceOtpStep = true;
      _validationErrorKey = null;
      _serverErrorMessage = null;
      _serverNetworkOffline = false;
      _otpValidationError = false;
      _otpResendSuccess = null;
    });
  }

  void _onPasswordFocus() {
    if (_passwordFocusNode.hasFocus) {
      if (_validationErrorKey != null || _serverErrorMessage != null) {
        setState(() {
          _validationErrorKey = null;
          _serverErrorMessage = null;
          _serverNetworkOffline = false;
        });
      }
    }
  }

  Future<void> _handleVerifyPassword() async {
    FocusManager.instance.primaryFocus?.unfocus();
    final validationKey =
        FormValidators.validatePassword(_passwordController.text);
    if (validationKey != null) {
      setState(() {
        _validationErrorKey = validationKey;
        _serverErrorMessage = null;
        _serverNetworkOffline = false;
      });
      return;
    }

    setState(() {
      _isSubmitting = true;
      _validationErrorKey = null;
      _serverErrorMessage = null;
      _serverNetworkOffline = false;
    });

    try {
      await widget.sessionController.reauthenticateWithPassword(
        password: _passwordController.text,
      );
      if (!mounted) return;
      setState(() => _canDismiss = true);
      Navigator.of(context).pop();
    } on DeviceOtpRequiredException {
      if (!mounted) return;
      _switchToDeviceOtpStep();
    } on AuthSubmissionException catch (error) {
      if (!mounted) return;
      setState(() {
        _serverErrorMessage = error.message;
        _serverNetworkOffline = error.isNetworkError;
      });
    } finally {
      if (mounted) {
        setState(() {
          _isSubmitting = false;
        });
      }
    }
  }

  Future<void> _handleVerifyOtp() async {
    FocusManager.instance.primaryFocus?.unfocus();
    final otp = _ensureOtpController();
    if (!otp.submit()) {
      setState(() {
        _otpValidationError = true;
        _serverErrorMessage = null;
        _serverNetworkOffline = false;
        _otpResendSuccess = null;
      });
      return;
    }

    setState(() {
      _isSubmitting = true;
      _otpValidationError = false;
      _serverErrorMessage = null;
      _serverNetworkOffline = false;
      _otpResendSuccess = null;
    });

    try {
      await widget.sessionController.verifyReauthDeviceOtp(
        otpCode: otp.code,
      );
      if (!mounted) return;
      setState(() => _canDismiss = true);
      Navigator.of(context).pop();
    } on AuthSubmissionException catch (error) {
      if (!mounted) return;
      setState(() {
        _serverErrorMessage = error.message;
        _serverNetworkOffline = error.isNetworkError;
      });
    } finally {
      if (mounted) {
        setState(() {
          _isSubmitting = false;
        });
      }
    }
  }

  Future<void> _handleResendOtp() async {
    final otp = _ensureOtpController();
    if (!otp.canResend || _isResendingOtp) return;

    setState(() {
      _isResendingOtp = true;
      _serverErrorMessage = null;
      _serverNetworkOffline = false;
      _otpResendSuccess = null;
    });

    try {
      await widget.sessionController.resendReauthDeviceOtp(
        password: _passwordController.text,
      );
      if (!mounted) return;
      otp.resendCode();
      setState(() {
        _otpResendSuccess = context.l10n.screenOtpResendSuccess;
      });
    } on AuthSubmissionException catch (error) {
      if (!mounted) return;
      setState(() {
        _serverErrorMessage = error.message;
        _serverNetworkOffline = error.isNetworkError;
      });
    } finally {
      if (mounted) {
        setState(() {
          _isResendingOtp = false;
        });
      }
    }
  }

  void _handleSignOut() {
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() => _canDismiss = true);
    Navigator.of(context).pop();
    unawaited(widget.sessionController.signOut());
    widget.onSignedOutNavigate();
  }

  @override
  void dispose() {
    widget.sessionController.removeListener(_onSessionChanged);
    _passwordFocusNode.removeListener(_onPasswordFocus);
    _passwordFocusNode.dispose();
    _passwordController.dispose();
    _otpController?.removeListener(_onOtpChanged);
    _otpController?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final phoneDisplay = widget.sessionController.formattedRegisteredPhone;

    return PopScope(
      canPop: _canDismiss,
      child: Padding(
        padding: EdgeInsetsDirectional.fromSTEB(
          20,
          16,
          20,
          20 + MediaQuery.viewInsetsOf(context).bottom,
        ),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Center(
                child: Container(
                  width: 40,
                  height: 4,
                  decoration: BoxDecoration(
                    color: DriverColors.borderDefault,
                    borderRadius: BorderRadius.circular(DriverRadii.pill),
                  ),
                ),
              ),
              const SizedBox(height: 16),
              AnimatedSwitcher(
                duration: const Duration(milliseconds: 220),
                switchInCurve: Curves.easeOutCubic,
                switchOutCurve: Curves.easeInCubic,
                child: _isDeviceOtpStep
                    ? _buildDeviceOtpStep(context, l10n, phoneDisplay)
                    : _buildPasswordStep(context, l10n, phoneDisplay),
              ),
              const SizedBox(height: 10),
              TextButton(
                onPressed: _handleSignOut,
                child: Text(
                  l10n.reauthSheetSignOutBtn,
                  style: const TextStyle(
                    fontFamily: DriverTheme.fontFamily,
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                    color: DriverColors.error,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildPhonePill(
    dynamic l10n,
    String phoneDisplay,
  ) {
    if (phoneDisplay.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsetsDirectional.only(top: 12),
      child: Container(
        padding: const EdgeInsetsDirectional.symmetric(
          horizontal: 14,
          vertical: 10,
        ),
        decoration: BoxDecoration(
          color: DriverColors.readOnlyPillBg,
          borderRadius: BorderRadius.circular(DriverRadii.input),
          border: Border.all(
            color: DriverColors.borderSubtle,
            width: 1.0,
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              l10n.reauthSheetPhoneLabel,
              style: const TextStyle(
                fontFamily: DriverTheme.fontFamily,
                fontSize: 12,
                fontWeight: FontWeight.w500,
                color: DriverColors.textSecondary,
              ),
            ),
            const SizedBox(height: 2),
            Directionality(
              textDirection: TextDirection.ltr,
              child: Text(
                phoneDisplay,
                style: const TextStyle(
                  fontFamily: DriverTheme.fontFamily,
                  fontSize: 14,
                  fontWeight: FontWeight.w700,
                  color: DriverColors.textPrimary,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPasswordStep(
    BuildContext context,
    dynamic l10n,
    String phoneDisplay,
  ) {
    final resolvedValidation = FormValidators.resolveValidationError(
      l10n,
      _validationErrorKey,
    );
    final activeError = resolvedValidation ??
        (_serverNetworkOffline ? l10n.errorNetworkOffline : _serverErrorMessage);

    return Column(
      key: const ValueKey('reauth-password-step'),
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Container(
              width: 42,
              height: 42,
              decoration: const BoxDecoration(
                color: DriverColors.orangeBadgeBg,
                shape: BoxShape.circle,
              ),
              alignment: AlignmentDirectional.center,
              child: const AppIcon(
                AppIconName.lockShield,
                size: AppIconSize.lg,
                color: DriverColors.primary,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                l10n.reauthSheetTitle,
                style: Theme.of(context).textTheme.titleMedium,
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Text(
          l10n.reauthSheetSubtitle,
          style: Theme.of(context).textTheme.bodyMedium,
        ),
        _buildPhonePill(l10n, phoneDisplay),
        const SizedBox(height: 14),
        TextField(
          controller: _passwordController,
          focusNode: _passwordFocusNode,
          obscureText: _obscurePassword,
          textInputAction: TextInputAction.done,
          onSubmitted: (_) => _isSubmitting ? null : _handleVerifyPassword(),
          decoration: InputDecoration(
            labelText: l10n.reauthSheetPasswordLabel,
            hintText: l10n.reauthSheetPasswordHint,
            errorText: activeError,
            prefixIcon: const Padding(
              padding: EdgeInsetsDirectional.all(12),
              child: AppIcon(
                AppIconName.lock,
                size: AppIconSize.md,
              ),
            ),
            suffixIcon: IconButton(
              onPressed: () {
                setState(() {
                  _obscurePassword = !_obscurePassword;
                });
              },
              tooltip: _obscurePassword
                  ? l10n.screenLoginPasswordShowSemantics
                  : l10n.screenLoginPasswordHideSemantics,
              icon: AppIcon(
                _obscurePassword ? AppIconName.eye : AppIconName.eyeOff,
                size: AppIconSize.md,
                color: DriverColors.textSecondary,
              ),
            ),
          ),
        ),
        const SizedBox(height: 18),
        ElevatedButton(
          onPressed: _isSubmitting ? null : _handleVerifyPassword,
          style: ElevatedButton.styleFrom(
            minimumSize: const Size(double.infinity, DriverSizes.ctaHeight),
          ),
          child: _isSubmitting
              ? const SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(
                    strokeWidth: 2.2,
                    color: Colors.white,
                  ),
                )
              : Text(l10n.reauthSheetVerifyBtn),
        ),
      ],
    );
  }

  Widget _buildDeviceOtpStep(
    BuildContext context,
    dynamic l10n,
    String phoneDisplay,
  ) {
    final otp = _ensureOtpController();
    final activeError = _otpValidationError
        ? l10n.screenOtpIncompleteError
        : (_serverNetworkOffline ? l10n.errorNetworkOffline : _serverErrorMessage);

    return Column(
      key: const ValueKey('reauth-device-otp-step'),
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Container(
              width: 42,
              height: 42,
              decoration: const BoxDecoration(
                color: DriverColors.orangeBadgeBg,
                shape: BoxShape.circle,
              ),
              alignment: AlignmentDirectional.center,
              child: const AppIcon(
                AppIconName.lockShield,
                size: AppIconSize.lg,
                color: DriverColors.primary,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                l10n.screenOtpDeviceVerificationHeading,
                style: Theme.of(context).textTheme.titleMedium,
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Text(
          l10n.screenOtpSubtitle,
          style: Theme.of(context).textTheme.bodyMedium,
        ),
        _buildPhonePill(l10n, phoneDisplay),
        const SizedBox(height: 16),
        Directionality(
          textDirection: TextDirection.ltr,
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: List<Widget>.generate(OtpController.otpLength, (i) {
              final hasBoxError =
                  otp.hasError && otp.firstEmptyErrorIndex == i;
              return SizedBox(
                width: 44,
                height: 52,
                child: TextField(
                  key: ValueKey('reauth-otp-box-$i'),
                  controller: otp.digitControllers[i],
                  focusNode: otp.focusNodes[i],
                  keyboardType: TextInputType.number,
                  textAlign: TextAlign.center,
                  maxLength: 6,
                  inputFormatters: [
                    FilteringTextInputFormatter.digitsOnly,
                  ],
                  onChanged: (val) => otp.handleDigitChanged(i, val),
                  decoration: InputDecoration(
                    counterText: '',
                    contentPadding: EdgeInsets.zero,
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(DriverRadii.input),
                      borderSide: BorderSide(
                        color: hasBoxError
                            ? DriverColors.error
                            : DriverColors.borderDefault,
                        width: hasBoxError ? 1.5 : 1.0,
                      ),
                    ),
                    focusedBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(DriverRadii.input),
                      borderSide: const BorderSide(
                        color: DriverColors.primary,
                        width: 1.5,
                      ),
                    ),
                  ),
                ),
              );
            }),
          ),
        ),
        if (activeError != null) ...[
          const SizedBox(height: 10),
          Text(
            activeError,
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontFamily: DriverTheme.fontFamily,
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: DriverColors.error,
            ),
          ),
        ],
        if (_otpResendSuccess != null) ...[
          const SizedBox(height: 10),
          Text(
            _otpResendSuccess!,
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontFamily: DriverTheme.fontFamily,
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: DriverColors.success,
            ),
          ),
        ],
        const SizedBox(height: 12),
        Center(
          child: otp.canResend
              ? TextButton(
                  onPressed: _isResendingOtp ? null : _handleResendOtp,
                  child: Text(l10n.screenOtpResendBtn),
                )
              : Text(
                  l10n.screenOtpResendCountdown(otp.formattedRemainingTime),
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: DriverColors.textSecondary,
                      ),
                ),
        ),
        const SizedBox(height: 12),
        ElevatedButton(
          onPressed: _isSubmitting ? null : _handleVerifyOtp,
          style: ElevatedButton.styleFrom(
            minimumSize: const Size(double.infinity, DriverSizes.ctaHeight),
          ),
          child: _isSubmitting
              ? const SizedBox(
                  width: 20,
                  height: 20,
                  child: CircularProgressIndicator(
                    strokeWidth: 2.2,
                    color: Colors.white,
                  ),
                )
              : Text(l10n.screenOtpDeviceVerificationCta),
        ),
      ],
    );
  }
}
