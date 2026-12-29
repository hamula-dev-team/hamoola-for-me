import 'dart:async';

import 'package:flutter/gestures.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/icons/app_icon.dart';
import 'package:driver_app/core/icons/app_icon_name.dart';
import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/core/validation/form_validators.dart';
import 'package:driver_app/features/auth/data/driver_auth_repository.dart';
import 'package:driver_app/features/auth/domain/otp_verification_args.dart';
import 'package:driver_app/features/auth/presentation/controllers/register_controller.dart';
import 'package:driver_app/features/auth/presentation/widgets/auth_header_row.dart';
import 'package:driver_app/features/auth/presentation/widgets/country_code_sheet.dart';
import 'package:driver_app/features/auth/presentation/widgets/phone_country_row.dart';
import 'package:driver_app/features/auth/presentation/widgets/support_section.dart';
import 'package:driver_app/features/auth/presentation/widgets/terms_conditions_modal.dart';
import 'package:driver_app/shared/widgets/system_message_dialog.dart';

/// Driver Registration screen following DriverApp Design System and Rule 09 validation.
class RegisterScreen extends StatefulWidget {
  const RegisterScreen({
    super.key,
    required this.localeController,
    this.sessionController,
    this.authRepository,
  });

  final LocaleController localeController;
  final DriverSessionController? sessionController;
  final DriverAuthRepository? authRepository;

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen>
    with SingleTickerProviderStateMixin {
  final Map<RegisterField, GlobalKey> _fieldKeys = {
    for (final field in RegisterField.values) field: GlobalKey(),
  };

  late final RegisterController _controller;
  late final DriverAuthRepository _authRepository =
      widget.authRepository ?? DriverAuthRepository();
  late final AnimationController _shakeController;
  late final Animation<double> _shakeAnimation;
  late final TapGestureRecognizer _termsLinkRecognizer;
  late final TapGestureRecognizer _loginLinkRecognizer;
  int _lastHandledShakeTick = 0;
  int _otpRequestCounter = 0;
  bool _isSubmitting = false;

  @override
  void initState() {
    super.initState();
    _controller = RegisterController();
    _shakeController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 360),
    );
    _shakeAnimation = TweenSequence<double>([
      TweenSequenceItem(tween: Tween(begin: 0, end: -8), weight: 1),
      TweenSequenceItem(tween: Tween(begin: -8, end: 8), weight: 2),
      TweenSequenceItem(tween: Tween(begin: 8, end: -6), weight: 2),
      TweenSequenceItem(tween: Tween(begin: -6, end: 4), weight: 2),
      TweenSequenceItem(tween: Tween(begin: 4, end: 0), weight: 1),
    ]).animate(
      CurvedAnimation(parent: _shakeController, curve: Curves.easeOut),
    );
    _termsLinkRecognizer = TapGestureRecognizer()..onTap = _openTermsModal;
    _loginLinkRecognizer = TapGestureRecognizer()..onTap = _navigateToLogin;
    unawaited(
      _authRepository.syncCountries(
        languageCode: widget.localeController.locale.languageCode,
      ),
    );
  }

  @override
  void dispose() {
    _termsLinkRecognizer.dispose();
    _loginLinkRecognizer.dispose();
    _shakeController.dispose();
    _controller.dispose();
    super.dispose();
  }

  void _openTermsModal() {
    showTermsConditionsModal(
      context: context,
      onAccept: _controller.acceptTermsFromModal,
    );
  }

  void _navigateToLogin() {
    if (context.canPop()) {
      context.pop();
    } else {
      context.go('/login');
    }
  }

  Future<void> _openCountrySelector() async {
    FocusManager.instance.primaryFocus?.unfocus();
    _controller.setCountrySelectorActive(true);
    try {
      final selected = await showCountryCodeSheet(
        context: context,
        selectedCountry: _controller.selectedCountry,
      );
      if (selected != null) {
        _controller.selectCountry(selected);
      }
    } finally {
      _controller.setCountrySelectorActive(false);
    }
  }

  void _scrollToActiveErrorField(RegisterField field) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final fieldContext = _fieldKeys[field]?.currentContext;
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

    final isValid = _controller.submit();
    if (_controller.termsShakeTick != _lastHandledShakeTick) {
      _lastHandledShakeTick = _controller.termsShakeTick;
      _shakeController.forward(from: 0);
    }

    final errorField = _controller.activeErrorField;
    if (!isValid && errorField != null) {
      _scrollToActiveErrorField(errorField);
      return;
    }

    if (!isValid || !mounted) return;
    setState(() => _isSubmitting = true);

    try {
      final lang = widget.localeController.locale.languageCode;
      final termsResult = await _authRepository.fetchActiveTermsId(
        targetRole: 'DRIVER',
        languageCode: lang,
      );
      if (!mounted) return;

      if (termsResult is DriverAuthFailure<String>) {
        if (termsResult.isNetworkError) {
          await showDriverOfflineDialog(context);
        } else {
          await showDriverSystemErrorDialog(
            context,
            message: termsResult.message,
            );
        }
        return;
      }

      final termsVersionId = (termsResult as DriverAuthOk<String>).value;
      final rawPhone =
          _controller.phoneController.text.replaceAll(RegExp(r'\s+'), '');
      final regResult = await _authRepository.startRegistration(
        firstName: _controller.firstNameController.text,
        secondName: _controller.secondNameController.text,
        thirdName: _controller.thirdNameController.text,
        lastName: _controller.lastNameController.text,
        countryCode: _controller.selectedCountry.dialCode,
        phoneNumber: rawPhone,
        termsVersionId: termsVersionId,
        languageCode: lang,
        deviceId: widget.sessionController?.deviceId,
      );
      if (!mounted) return;

      if (regResult is DriverAuthFailure<DriverOtpChallenge>) {
        if (regResult.isNetworkError) {
          await showDriverOfflineDialog(context);
        } else {
          await showDriverSystemErrorDialog(
            context,
            message: regResult.message,
            );
        }
        return;
      }

      final challenge = (regResult as DriverAuthOk<DriverOtpChallenge>).value;
      final formattedPhone = formatDisplayPhoneNumber(
        dialCode: _controller.selectedCountry.dialCode,
        rawDigits: rawPhone,
      );
      final driverName = [
        _controller.firstNameController.text.trim(),
        _controller.lastNameController.text.trim(),
      ].where((part) => part.isNotEmpty).join(' ');
      final requestId = challenge.challengeId.isNotEmpty
          ? challenge.challengeId
          : '${DateTime.now().microsecondsSinceEpoch}-${++_otpRequestCounter}';

      context.push(
        '/otp',
        extra: OtpVerificationArgs(
          purpose: OtpPurpose.registration,
          formattedPhone: formattedPhone,
          requestId: requestId,
          driverName: driverName,
          countryCode: _controller.selectedCountry.dialCode,
          rawPhoneNumber: rawPhone,
          challengeId: challenge.challengeId,
          resendCooldownSeconds: challenge.resendCooldownSeconds,
          devPreviewCode: challenge.devPreviewCode,
        ),
      );
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final textScale = MediaQuery.textScalerOf(context).scale(1.0);

    return Scaffold(
      backgroundColor: DriverColors.background,
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final horizontalPadding = constraints.maxWidth < 360 ? 16.0 : 20.0;
            final availableContentWidth =
                (constraints.maxWidth - horizontalPadding * 2)
                    .clamp(0.0, DriverSizes.maxContentWidth);
            final useSingleColumnNames =
                availableContentWidth < 270 || textScale > 1.6;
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
                    maxWidth: DriverSizes.maxContentWidth,
                  ),
                  child: ListenableBuilder(
                    listenable: _controller,
                    builder: (context, _) {
                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          DriverAuthHeaderRow(
                            brandName: l10n.appBrandName,
                            onToggleLocale:
                                widget.localeController.toggleLocale,
                          ),
                          const SizedBox(height: 28),
                          Text(
                            l10n.screenRegisterHeroTitle,
                            textAlign: TextAlign.center,
                            style: Theme.of(context).textTheme.headlineSmall,
                          ),
                          const SizedBox(height: 6),
                          Text(
                            l10n.screenRegisterHeroSubtitle,
                            textAlign: TextAlign.center,
                            style: Theme.of(context).textTheme.bodyMedium,
                          ),
                          const SizedBox(height: 28),
                          Row(
                            children: [
                              const AppIcon(
                                AppIconName.idCard,
                                size: AppIconSize.md,
                                color: DriverColors.primary,
                              ),
                              const SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  l10n.screenRegisterIdentitySectionTitle,
                                  style: Theme.of(context).textTheme.bodySmall,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 12),
                          _IdentityNameGrid(
                            controller: _controller,
                            fieldKeys: _fieldKeys,
                            singleColumn: useSingleColumnNames,
                          ),
                          const SizedBox(height: 12),
                          DriverPhoneCountryRow(
                            phoneFieldKey: _fieldKeys[RegisterField.phone]!,
                            phoneController: _controller.phoneController,
                            phoneFocusNode: _controller.phoneFocusNode,
                            selectedCountry: _controller.selectedCountry,
                            isSelectorActive:
                                _controller.isCountrySelectorActive,
                            stackVertically: stackPhoneRow,
                            textInputAction: TextInputAction.done,
                            errorText: FormValidators.resolveValidationError(
                              l10n,
                              _controller.errorKeyFor(RegisterField.phone),
                            ),
                            onTapPhoneField: () => _controller
                                .clearErrorIfField(RegisterField.phone),
                            onTapCountrySelector: _openCountrySelector,
                          ),
                          const SizedBox(height: 16),
                          AnimatedBuilder(
                            animation: _shakeAnimation,
                            builder: (context, child) {
                              return Transform.translate(
                                offset: Offset(_shakeAnimation.value, 0),
                                child: child,
                              );
                            },
                            child: _TermsAgreementRow(
                              key: _fieldKeys[RegisterField.terms],
                              accepted: _controller.acceptedTerms,
                              errorText: FormValidators.resolveValidationError(
                                l10n,
                                _controller.errorKeyFor(RegisterField.terms),
                              ),
                              onToggle: _controller.toggleTerms,
                              termsLinkRecognizer: _termsLinkRecognizer,
                            ),
                          ),
                          const SizedBox(height: 22),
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
                                : Text(l10n.screenRegisterSubmitBtn),
                          ),
                          const SizedBox(height: 16),
                          Center(
                            child: Text.rich(
                              TextSpan(
                                text: l10n.screenRegisterLoginPrompt,
                                style: const TextStyle(
                                  fontFamily: DriverTheme.fontFamily,
                                  fontSize: 13.5,
                                  color: DriverColors.textSecondary,
                                ),
                                children: [
                                  TextSpan(
                                    text: l10n.screenRegisterLoginLink,
                                    recognizer: _loginLinkRecognizer,
                                    style: const TextStyle(
                                      fontFamily: DriverTheme.fontFamily,
                                      fontWeight: FontWeight.w700,
                                      color: DriverColors.primary,
                                    ),
                                  ),
                                ],
                              ),
                              textAlign: TextAlign.center,
                            ),
                          ),
                          const SizedBox(height: 26),
                          const SupportSection(),
                        ],
                      );
                    },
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

class _IdentityNameGrid extends StatelessWidget {
  const _IdentityNameGrid({
    required this.controller,
    required this.fieldKeys,
    required this.singleColumn,
  });

  final RegisterController controller;
  final Map<RegisterField, GlobalKey> fieldKeys;
  final bool singleColumn;

  Widget _buildNameField({
    required BuildContext context,
    required RegisterField field,
    required TextEditingController textController,
    required FocusNode focusNode,
    required String label,
    required String hint,
    TextInputAction textInputAction = TextInputAction.next,
  }) {
    final l10n = context.l10n;
    final errorText = FormValidators.resolveValidationError(
      l10n,
      controller.errorKeyFor(field),
    );
    return TextField(
      key: fieldKeys[field],
      controller: textController,
      focusNode: focusNode,
      onTap: () => controller.clearErrorIfField(field),
      textInputAction: textInputAction,
      textCapitalization: TextCapitalization.words,
      style: Theme.of(context).textTheme.bodyLarge,
      decoration: InputDecoration(
        labelText: label,
        hintText: hint,
        errorText: errorText,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final firstField = _buildNameField(
      context: context,
      field: RegisterField.firstName,
      textController: controller.firstNameController,
      focusNode: controller.firstNameFocusNode,
      label: l10n.screenRegisterFirstNameLabel,
      hint: l10n.screenRegisterFirstNameHint,
    );
    final secondField = _buildNameField(
      context: context,
      field: RegisterField.secondName,
      textController: controller.secondNameController,
      focusNode: controller.secondNameFocusNode,
      label: l10n.screenRegisterSecondNameLabel,
      hint: l10n.screenRegisterSecondNameHint,
    );
    final thirdField = _buildNameField(
      context: context,
      field: RegisterField.thirdName,
      textController: controller.thirdNameController,
      focusNode: controller.thirdNameFocusNode,
      label: l10n.screenRegisterThirdNameLabel,
      hint: l10n.screenRegisterThirdNameHint,
    );
    final lastField = _buildNameField(
      context: context,
      field: RegisterField.lastName,
      textController: controller.lastNameController,
      focusNode: controller.lastNameFocusNode,
      label: l10n.screenRegisterLastNameLabel,
      hint: l10n.screenRegisterLastNameHint,
    );

    if (singleColumn) {
      return Column(
        children: [
          firstField,
          const SizedBox(height: 12),
          secondField,
          const SizedBox(height: 12),
          thirdField,
          const SizedBox(height: 12),
          lastField,
        ],
      );
    }

    return Column(
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(child: firstField),
            const SizedBox(width: 10),
            Expanded(child: secondField),
          ],
        ),
        const SizedBox(height: 12),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(child: thirdField),
            const SizedBox(width: 10),
            Expanded(child: lastField),
          ],
        ),
      ],
    );
  }
}

class _TermsAgreementRow extends StatelessWidget {
  const _TermsAgreementRow({
    super.key,
    required this.accepted,
    required this.errorText,
    required this.onToggle,
    required this.termsLinkRecognizer,
  });

  final bool accepted;
  final String? errorText;
  final VoidCallback onToggle;
  final TapGestureRecognizer termsLinkRecognizer;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final hasError = errorText != null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            Semantics(
              button: true,
              checked: accepted,
              label: l10n.screenRegisterTermsToggleSemantics,
              child: InkResponse(
                onTap: onToggle,
                radius: 20,
                child: Padding(
                  padding: const EdgeInsetsDirectional.only(
                    end: 10,
                    top: 4,
                    bottom: 4,
                  ),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 160),
                    width: 22,
                    height: 22,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: accepted
                          ? DriverColors.primary
                          : DriverColors.surface,
                      border: Border.all(
                        color: hasError
                            ? DriverColors.error
                            : accepted
                                ? DriverColors.primary
                                : DriverColors.borderDefault,
                        width: 1.5,
                      ),
                    ),
                    alignment: AlignmentDirectional.center,
                    child: accepted
                        ? const AppIcon(
                            AppIconName.check,
                            size: AppIconSize.xs,
                            color: Colors.white,
                          )
                        : null,
                  ),
                ),
              ),
            ),
            Expanded(
              child: Text.rich(
                TextSpan(
                  text: l10n.screenRegisterTermsPrefix,
                  style: const TextStyle(
                    fontFamily: DriverTheme.fontFamily,
                    fontSize: 13.5,
                    color: DriverColors.textPrimary,
                  ),
                  children: [
                    TextSpan(
                      text: l10n.screenRegisterTermsLink,
                      recognizer: termsLinkRecognizer,
                      style: const TextStyle(
                        fontFamily: DriverTheme.fontFamily,
                        fontWeight: FontWeight.w700,
                        color: DriverColors.primary,
                        decoration: TextDecoration.underline,
                        decorationColor: DriverColors.primary,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
        if (hasError) ...[
          const SizedBox(height: 6),
          Padding(
            padding: const EdgeInsetsDirectional.only(start: 32),
            child: Text(
              errorText!,
              style: const TextStyle(
                fontFamily: DriverTheme.fontFamily,
                fontSize: 12,
                fontWeight: FontWeight.w500,
                color: DriverColors.error,
              ),
            ),
          ),
        ],
      ],
    );
  }
}
