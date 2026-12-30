import 'dart:async';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/network/auth_http_client.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/core/validation/form_validators.dart';

bool _isSessionReauthSheetActive = false;

/// Displays an in-context, non-dismissible re-authentication modal over the active
/// screen without wiping form inputs.
Future<void> showSessionExpiredReauthSheet({
  required BuildContext context,
  required ShipperSessionController sessionController,
  required VoidCallback onSignedOutNavigate,
}) async {
  if (_isSessionReauthSheetActive || !context.mounted) return;
  _isSessionReauthSheetActive = true;
  try {
    await showModalBottomSheet<void>(
      context: context,
      backgroundColor: ShipperColors.surface,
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
  } finally {
    _isSessionReauthSheetActive = false;
  }
}

enum _ReauthStep { password, deviceOtp }

/// Non-blocking re-auth sheet compliant with Rule 09 sequential single-error
/// validation and Rule 19 automatic Device OTP transition.
class SessionExpiredReauthSheet extends StatefulWidget {
  const SessionExpiredReauthSheet({
    super.key,
    required this.sessionController,
    required this.onSignedOutNavigate,
  });

  final ShipperSessionController sessionController;
  final VoidCallback onSignedOutNavigate;

  @override
  State<SessionExpiredReauthSheet> createState() =>
      _SessionExpiredReauthSheetState();
}

class _SessionExpiredReauthSheetState extends State<SessionExpiredReauthSheet> {
  final TextEditingController _passwordController = TextEditingController();
  final FocusNode _passwordFocusNode = FocusNode();

  final TextEditingController _otpController = TextEditingController();
  final FocusNode _otpFocusNode = FocusNode();

  late _ReauthStep _step;
  bool _obscurePassword = true;
  bool _isSubmitting = false;
  bool _isResending = false;
  bool _canDismiss = false;
  bool _hasPopped = false;
  ValidationErrorKey? _validationErrorKey;
  String? _otpValidationError;
  String? _serverErrorMessage;
  bool _serverNetworkOffline = false;
  bool _resendSuccessVisible = false;
  int _resendSecondsRemaining = 60;
  Timer? _resendTimer;

  @override
  void initState() {
    super.initState();
    _step = widget.sessionController.reauthRequiresDeviceOtp
        ? _ReauthStep.deviceOtp
        : _ReauthStep.password;
    if (_step == _ReauthStep.deviceOtp) {
      _startResendTimer(60);
    }
    _passwordFocusNode.addListener(_onPasswordFocus);
    _otpFocusNode.addListener(_onOtpFocus);
    widget.sessionController.addListener(_onSessionChanged);
  }

  void _onSessionChanged() {
    if (!mounted || _hasPopped) return;
    if (!_isSubmitting &&
        widget.sessionController.authStatus == SessionAuthStatus.authenticated) {
      _hasPopped = true;
      setState(() => _canDismiss = true);
      Navigator.of(context).pop();
      return;
    }
    if (widget.sessionController.reauthRequiresDeviceOtp &&
        _step != _ReauthStep.deviceOtp) {
      _switchToDeviceOtp();
    }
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

  void _onOtpFocus() {
    if (_otpFocusNode.hasFocus) {
      if (_otpValidationError != null || _serverErrorMessage != null) {
        setState(() {
          _otpValidationError = null;
          _serverErrorMessage = null;
          _serverNetworkOffline = false;
        });
      }
    }
  }

  void _switchToDeviceOtp({int cooldownSeconds = 60}) {
    setState(() {
      _step = _ReauthStep.deviceOtp;
      _validationErrorKey = null;
      _otpValidationError = null;
      _serverErrorMessage = null;
      _serverNetworkOffline = false;
      _resendSuccessVisible = false;
    });
    _startResendTimer(cooldownSeconds);
  }

  void _startResendTimer(int seconds) {
    _resendTimer?.cancel();
    _resendSecondsRemaining = seconds > 0 ? seconds : 0;
    if (_resendSecondsRemaining <= 0) return;
    _resendTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      if (_resendSecondsRemaining <= 1) {
        timer.cancel();
        setState(() => _resendSecondsRemaining = 0);
      } else {
        setState(() => _resendSecondsRemaining--);
      }
    });
  }

  String _formatCountdown(int seconds) {
    final mins = (seconds ~/ 60).toString().padLeft(2, '0');
    final secs = (seconds % 60).toString().padLeft(2, '0');
    return '$mins:$secs';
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
      _completeSuccess();
    } on AuthSubmissionException catch (error) {
      if (!mounted) return;
      if (error.errorCode == 'Identity.Auth.Login.DeviceOtpRequired' ||
          isDeviceUntrustedErrorCode(error.errorCode)) {
        widget.sessionController.markReauthRequiresDeviceOtp();
        _switchToDeviceOtp();
        return;
      }
      if (isSecurityBlockErrorCode(error.errorCode)) {
        await widget.sessionController.handleSecurityBlockFromCode(
          error.errorCode,
        );
        if (!mounted) return;
        setState(() => _canDismiss = true);
        Navigator.of(context).pop();
        return;
      }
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

  Future<void> _handleVerifyDeviceOtp() async {
    FocusManager.instance.primaryFocus?.unfocus();
    final l10n = context.l10n;
    final code = _otpController.text.trim();
    if (code.length < 6) {
      setState(() {
        _otpValidationError = l10n.screenOtpIncompleteError;
        _serverErrorMessage = null;
        _serverNetworkOffline = false;
      });
      return;
    }

    setState(() {
      _isSubmitting = true;
      _otpValidationError = null;
      _serverErrorMessage = null;
      _serverNetworkOffline = false;
    });

    try {
      await widget.sessionController.verifyDeviceOtp(code: code);
      if (!mounted) return;
      _completeSuccess();
    } on AuthSubmissionException catch (error) {
      if (!mounted) return;
      if (isSecurityBlockErrorCode(error.errorCode)) {
        await widget.sessionController.handleSecurityBlockFromCode(
          error.errorCode,
        );
        if (!mounted) return;
        setState(() => _canDismiss = true);
        Navigator.of(context).pop();
        return;
      }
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
    if (_resendSecondsRemaining > 0 || _isResending) return;
    setState(() {
      _isResending = true;
      _serverErrorMessage = null;
      _serverNetworkOffline = false;
      _resendSuccessVisible = false;
    });
    try {
      final cooldown = await widget.sessionController.resendDeviceOtp();
      if (!mounted) return;
      setState(() {
        _resendSuccessVisible = true;
      });
      _startResendTimer(cooldown);
    } on AuthSubmissionException catch (error) {
      if (!mounted) return;
      setState(() {
        _serverErrorMessage = error.message;
        _serverNetworkOffline = error.isNetworkError;
      });
    } finally {
      if (mounted) {
        setState(() => _isResending = false);
      }
    }
  }

  void _completeSuccess() {
    if (_hasPopped || !mounted) return;
    _hasPopped = true;
    final l10n = context.l10n;
    setState(() => _canDismiss = true);
    Navigator.of(context).pop();
    ScaffoldMessenger.maybeOf(context)
      ?..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          backgroundColor: ShipperColors.success,
          content: Text(l10n.screenReauthSheetSuccessMessage),
        ),
      );
  }

  void _handleSignOut() {
    if (_hasPopped) return;
    _hasPopped = true;
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() => _canDismiss = true);
    Navigator.of(context).pop();
    unawaited(widget.sessionController.signOut());
    widget.onSignedOutNavigate();
  }

  @override
  void dispose() {
    _resendTimer?.cancel();
    widget.sessionController.removeListener(_onSessionChanged);
    _passwordFocusNode.removeListener(_onPasswordFocus);
    _passwordFocusNode.dispose();
    _passwordController.dispose();
    _otpFocusNode.removeListener(_onOtpFocus);
    _otpFocusNode.dispose();
    _otpController.dispose();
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
          child: AnimatedSwitcher(
            duration: const Duration(milliseconds: 220),
            child: _step == _ReauthStep.password
                ? _buildPasswordStep(context, l10n, phoneDisplay)
                : _buildDeviceOtpStep(context, l10n, phoneDisplay),
          ),
        ),
      ),
    );
  }

  Widget _buildHeader(
    BuildContext context, {
    required String title,
    required String subtitle,
    required String phoneDisplay,
    required String phoneLabel,
  }) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Center(
          child: Container(
            width: 40,
            height: 4,
            decoration: BoxDecoration(
              color: ShipperColors.borderDefault,
              borderRadius: BorderRadius.circular(ShipperRadii.pill),
            ),
          ),
        ),
        const SizedBox(height: 16),
        Row(
          children: [
            Container(
              width: 42,
              height: 42,
              decoration: const BoxDecoration(
                color: ShipperColors.softBlueBadgeBg,
                shape: BoxShape.circle,
              ),
              alignment: AlignmentDirectional.center,
              child: const AppIcon(
                AppIconName.lockShield,
                size: AppIconSize.lg,
                color: ShipperColors.primary,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                title,
                style: Theme.of(context).textTheme.titleMedium,
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Text(
          subtitle,
          style: Theme.of(context).textTheme.bodyMedium,
        ),
        if (phoneDisplay.isNotEmpty) ...[
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsetsDirectional.symmetric(
              horizontal: 14,
              vertical: 10,
            ),
            decoration: BoxDecoration(
              color: ShipperColors.readOnlyPillBg,
              borderRadius: BorderRadius.circular(ShipperRadii.input),
              border: Border.all(
                color: ShipperColors.borderSubtle,
                width: 1.0,
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  phoneLabel,
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                    color: ShipperColors.textSecondary,
                  ),
                ),
                const SizedBox(height: 2),
                Directionality(
                  textDirection: TextDirection.ltr,
                  child: Text(
                    phoneDisplay,
                    style: const TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      color: ShipperColors.textPrimary,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ],
      ],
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
      key: const ValueKey<String>('reauth-password-step'),
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _buildHeader(
          context,
          title: l10n.screenReauthSheetTitle,
          subtitle: l10n.screenReauthSheetSubtitle,
          phoneDisplay: phoneDisplay,
          phoneLabel: l10n.screenReauthSheetPhoneLabel,
        ),
        const SizedBox(height: 14),
        TextField(
          controller: _passwordController,
          focusNode: _passwordFocusNode,
          obscureText: _obscurePassword,
          textInputAction: TextInputAction.done,
          onSubmitted: (_) => _isSubmitting ? null : _handleVerifyPassword(),
          decoration: InputDecoration(
            labelText: l10n.screenReauthSheetPasswordLabel,
            hintText: l10n.screenReauthSheetPasswordHint,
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
                color: ShipperColors.textSecondary,
              ),
            ),
          ),
        ),
        const SizedBox(height: 18),
        ElevatedButton(
          onPressed: _isSubmitting ? null : _handleVerifyPassword,
          style: ElevatedButton.styleFrom(
            minimumSize: const Size(double.infinity, ShipperSizes.ctaHeight),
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
              : Text(l10n.screenReauthSheetVerifyBtn),
        ),
        const SizedBox(height: 10),
        TextButton(
          onPressed: _handleSignOut,
          child: Text(
            l10n.screenReauthSheetSignOutBtn,
            style: const TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 14,
              fontWeight: FontWeight.w600,
              color: ShipperColors.error,
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildDeviceOtpStep(
    BuildContext context,
    dynamic l10n,
    String phoneDisplay,
  ) {
    final activeError = _otpValidationError ??
        (_serverNetworkOffline ? l10n.errorNetworkOffline : _serverErrorMessage);

    return Column(
      key: const ValueKey<String>('reauth-device-otp-step'),
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _buildHeader(
          context,
          title: l10n.screenReauthDeviceOtpTitle,
          subtitle: l10n.screenReauthDeviceOtpSubtitle,
          phoneDisplay: phoneDisplay,
          phoneLabel: l10n.screenReauthSheetPhoneLabel,
        ),
        const SizedBox(height: 14),
        Directionality(
          textDirection: TextDirection.ltr,
          child: TextField(
            controller: _otpController,
            focusNode: _otpFocusNode,
            keyboardType: TextInputType.number,
            maxLength: 6,
            textAlign: TextAlign.center,
            inputFormatters: [FilteringTextInputFormatter.digitsOnly],
            textInputAction: TextInputAction.done,
            onSubmitted: (_) => _isSubmitting ? null : _handleVerifyDeviceOtp(),
            decoration: InputDecoration(
              counterText: '',
              hintText: '••••••',
              errorText: activeError,
            ),
          ),
        ),
        const SizedBox(height: 10),
        Center(
          child: _resendSecondsRemaining > 0
              ? Text(
                  l10n.screenOtpResendCountdown(
                    _formatCountdown(_resendSecondsRemaining),
                  ),
                  style: const TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 13,
                    color: ShipperColors.textSecondary,
                  ),
                )
              : TextButton(
                  onPressed: _isResending ? null : _handleResendOtp,
                  child: Text(l10n.screenOtpResendBtn),
                ),
        ),
        if (_resendSuccessVisible) ...[
          const SizedBox(height: 4),
          Text(
            l10n.screenOtpResendSuccess,
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 12.5,
              color: ShipperColors.success,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
        const SizedBox(height: 14),
        ElevatedButton(
          onPressed: _isSubmitting ? null : _handleVerifyDeviceOtp,
          style: ElevatedButton.styleFrom(
            minimumSize: const Size(double.infinity, ShipperSizes.ctaHeight),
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
              : Text(l10n.screenOtpRegistrationCta),
        ),
        const SizedBox(height: 10),
        TextButton(
          onPressed: _handleSignOut,
          child: Text(
            l10n.screenReauthSheetSignOutBtn,
            style: const TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 14,
              fontWeight: FontWeight.w600,
              color: ShipperColors.error,
            ),
          ),
        ),
      ],
    );
  }
}
