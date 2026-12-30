import 'dart:async';

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/l10n/locale_controller.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/core/utils/command.dart';
import 'package:shipper_app/core/validation/form_validators.dart';
import 'package:shipper_app/features/auth/data/auth_repository.dart';
import 'package:shipper_app/features/auth/domain/country_code_option.dart';
import 'package:shipper_app/features/auth/domain/otp_verification_args.dart';
import 'package:shipper_app/features/auth/presentation/widgets/auth_header_row.dart';
import 'package:shipper_app/features/auth/presentation/widgets/country_code_sheet.dart';
import 'package:shipper_app/features/auth/presentation/widgets/phone_country_row.dart';
import 'package:shipper_app/features/auth/presentation/widgets/support_section.dart';
import 'package:shipper_app/shared/widgets/system_message_dialog.dart';

/// Password reset (PASSWORD_RESET OTP) entry screen connected to Identity API.
class PasswordResetScreen extends StatefulWidget {
  const PasswordResetScreen({
    super.key,
    required this.localeController,
    required this.authRepository,
    this.sessionController,
    this.initialPhone,
  });

  final LocaleController localeController;
  final AuthRepository authRepository;
  final ShipperSessionController? sessionController;
  final String? initialPhone;

  @override
  State<PasswordResetScreen> createState() => _PasswordResetScreenState();
}

class _PasswordResetScreenState extends State<PasswordResetScreen> {
  final GlobalKey _phoneFieldKey = GlobalKey();
  final TextEditingController _phoneController = TextEditingController();
  final FocusNode _phoneFocusNode = FocusNode();

  CountryCodeOption _selectedCountry = CountryCodeOption.yemen;
  ValidationErrorKey? _phoneErrorKey;
  bool _isSubmitting = false;
  int _resetRequestCounter = 0;

  @override
  void initState() {
    super.initState();
    _phoneFocusNode.addListener(_onPhoneFocus);
    _prefillInitialPhone();
    unawaited(_hydrateRememberedIfEmpty());
    unawaited(
      widget.authRepository.syncCountries(
        languageCode: widget.localeController.locale.languageCode,
      ),
    );
  }

  void _prefillInitialPhone() {
    final raw = widget.initialPhone?.trim() ?? '';
    if (raw.isEmpty) return;

    for (final country in CountryCodeOption.supported) {
      if (raw.startsWith(country.dialCode)) {
        _selectedCountry = country;
        _phoneController.text =
            raw.substring(country.dialCode.length).replaceAll(RegExp(r'\s+'), '');
        return;
      }
    }
    _phoneController.text = raw.replaceAll(RegExp(r'\D'), '');
  }

  Future<void> _hydrateRememberedIfEmpty() async {
    if (_phoneController.text.trim().isNotEmpty) return;
    final remembered = await widget.sessionController?.loadRememberedPhone();
    if (!mounted || remembered == null) return;
    if (_phoneController.text.trim().isNotEmpty) return;

    setState(() {
      _selectedCountry = CountryCodeOption.fromDialCode(remembered.countryCode);
      _phoneController.text = remembered.phoneNumber ?? '';
    });
  }

  void _onPhoneFocus() {
    if (_phoneFocusNode.hasFocus && _phoneErrorKey != null) {
      setState(() => _phoneErrorKey = null);
    }
  }

  @override
  void dispose() {
    _phoneFocusNode.removeListener(_onPhoneFocus);
    _phoneFocusNode.dispose();
    _phoneController.dispose();
    super.dispose();
  }

  Future<void> _openCountrySelector() async {
    final selected = await showCountryCodeSheet(
      context: context,
      selectedCountry: _selectedCountry,
    );
    if (selected != null && mounted) {
      setState(() {
        _selectedCountry = selected;
        _phoneErrorKey = null;
      });
    }
  }

  void _scrollToPhoneField() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final fieldContext = _phoneFieldKey.currentContext;
      if (fieldContext == null || !mounted) return;
      Scrollable.ensureVisible(
        fieldContext,
        duration: const Duration(milliseconds: 260),
        curve: Curves.easeOut,
        alignment: 0.25,
      );
    });
  }

  Future<void> _handleSubmit() async {
    if (_isSubmitting) return;
    FocusManager.instance.primaryFocus?.unfocus();

    final errorKey = FormValidators.validatePhoneNumber(
      value: _phoneController.text,
      dialCode: _selectedCountry.dialCode,
    );
    if (errorKey != null) {
      setState(() => _phoneErrorKey = errorKey);
      _scrollToPhoneField();
      return;
    }

    if (!mounted) return;
    setState(() => _isSubmitting = true);
    try {
      final rawDigits = _phoneController.text.replaceAll(RegExp(r'\s+'), '');
      final result = await widget.authRepository.startForgotPassword(
        countryCode: _selectedCountry.dialCode,
        phoneNumber: rawDigits,
        languageCode: widget.localeController.locale.languageCode,
      );
      if (!mounted) return;

      switch (result) {
        case Failure<OtpChallengeResult>():
          final code = result.code ?? '';
          final blockReason = switch (code) {
            _ when code.contains('AccountLocked') => 'locked',
            _ when code.contains('AccountBanned') => 'banned',
            _ when code.contains('AccountSuspended') => 'suspended',
            _ when code.contains('Revoked') => 'revoked',
            _ when code.contains('AccountDeleted') => 'deleted',
            _ when code.contains('AccountPendingDeletion') => 'pending_deletion',
            _ => null,
          };
          if (blockReason != null) {
            final match = RegExp(r'(\d+)').firstMatch(result.message);
            final minutes =
                match != null ? int.tryParse(match.group(1) ?? '') ?? 0 : 0;
            final uri = Uri(
              path: '/security-block',
              queryParameters: <String, String>{
                'reason': blockReason,
                if (blockReason == 'locked' && minutes > 0)
                  'minutes': '$minutes',
              },
            );
            context.go(uri.toString());
            return;
          }
          if (result.isNetworkError) {
            await showShipperOfflineDialog(context);
          } else {
            await showShipperSystemErrorDialog(
              context,
              message: resolveAuthFailureMessage(context.l10n, result),
            );
          }
          return;
        case Ok<OtpChallengeResult>(value: final challenge):
          final formattedPhone = formatDisplayPhoneNumber(
            dialCode: challenge.countryCode,
            rawDigits: challenge.phoneNumber,
          );
          final requestId =
              'reset-${DateTime.now().microsecondsSinceEpoch}-${++_resetRequestCounter}';
          await context.push(
            '/otp',
            extra: OtpVerificationArgs(
              purpose: OtpPurpose.passwordReset,
              formattedPhone: formattedPhone,
              requestId: requestId,
              countryCode: challenge.countryCode,
              rawPhoneNumber: challenge.phoneNumber,
              otpLength: challenge.otpLength,
              resendCooldownSeconds: challenge.resendCooldownSeconds,
              otpExpiresInSeconds: challenge.otpExpiresInSeconds,
              deliveryProvider: challenge.deliveryProvider,
              devPreviewCode: challenge.devPreviewCode,
            ),
          );
      }
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final hasPhone = _phoneController.text.trim().isNotEmpty;
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;

    return Scaffold(
      backgroundColor: sem.canvas,
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final horizontalPadding = constraints.maxWidth < 360 ? 16.0 : 20.0;
            final availableContentWidth =
                (constraints.maxWidth - horizontalPadding * 2)
                    .clamp(0.0, ShipperSizes.maxContentWidth);
            final stackPhoneRow = availableContentWidth < 260;

            return SingleChildScrollView(
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              padding: EdgeInsetsDirectional.fromSTEB(
                horizontalPadding,
                16,
                horizontalPadding,
                24 + MediaQuery.viewInsetsOf(context).bottom,
              ),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(
                    maxWidth: ShipperSizes.maxContentWidth,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      AuthHeaderRow(
                        brandName: l10n.appBrandName,
                        onToggleLocale: widget.localeController.toggleLocale,
                      ),
                      const SizedBox(height: 28),
                      Center(
                        child: Container(
                          width: 64,
                          height: 64,
                          decoration: BoxDecoration(
                            color: sem.infoBg,
                            shape: BoxShape.circle,
                          ),
                          alignment: AlignmentDirectional.center,
                          child: AppIcon(
                            AppIconName.lock,
                            size: AppIconSize.xl,
                            color: sem.primary,
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),
                      Text(
                        l10n.screenPasswordResetTitle,
                        textAlign: TextAlign.center,
                        style: Theme.of(context).textTheme.headlineSmall,
                      ),
                      const SizedBox(height: 8),
                      Text(
                        l10n.screenPasswordResetSubtitle,
                        textAlign: TextAlign.center,
                        style: Theme.of(context).textTheme.bodyMedium,
                      ),
                      if (hasPhone) ...[
                        const SizedBox(height: 16),
                        Container(
                          padding: const EdgeInsetsDirectional.all(12),
                          decoration: BoxDecoration(
                            color: sem.surface,
                            borderRadius: BorderRadius.circular(
                              ShipperRadii.input,
                            ),
                            border: Border.all(
                              color: sem.borderSubtle,
                              width: 1.2,
                            ),
                          ),
                          child: Text(
                            l10n.screenPasswordResetPhonePreview(
                              '\u2066${_selectedCountry.dialCode}${_phoneController.text.trim()}\u2069',
                            ),
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontFamily: ShipperTheme.fontFamily,
                              fontSize: 13.5,
                              fontWeight: FontWeight.w600,
                              color: sem.textPrimary,
                            ),
                          ),
                        ),
                      ],
                      const SizedBox(height: 22),
                      PhoneCountryRow(
                        phoneFieldKey: _phoneFieldKey,
                        phoneController: _phoneController,
                        phoneFocusNode: _phoneFocusNode,
                        selectedCountry: _selectedCountry,
                        stackVertically: stackPhoneRow,
                        textInputAction: TextInputAction.done,
                        errorText: FormValidators.resolveValidationError(
                          l10n,
                          _phoneErrorKey,
                        ),
                        onTapPhoneField: () {
                          if (_phoneErrorKey != null) {
                            setState(() => _phoneErrorKey = null);
                          }
                        },
                        onTapCountrySelector: _openCountrySelector,
                      ),
                      const SizedBox(height: 24),
                      ElevatedButton(
                        onPressed: _isSubmitting ? null : _handleSubmit,
                        child: _isSubmitting
                            ? const SizedBox(
                                width: 22,
                                height: 22,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2.2,
                                  color: Colors.white,
                                ),
                              )
                            : Text(l10n.screenPasswordResetSendOtpBtn),
                      ),
                      const SizedBox(height: 12),
                      Center(
                        child: TextButton(
                          onPressed: () {
                            if (context.canPop()) {
                              context.pop();
                            } else {
                              context.go('/login');
                            }
                          },
                          child: Text(
                            l10n.screenPasswordResetBackToLoginBtn,
                            style: TextStyle(
                              fontFamily: ShipperTheme.fontFamily,
                              fontSize: 13.5,
                              fontWeight: FontWeight.w600,
                              color: sem.primary,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 20),
                      const SupportSection(),
                    ],
                  ),
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}
