import 'dart:async';

import 'package:flutter/gestures.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/l10n/locale_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/core/utils/command.dart';
import 'package:shipper_app/core/validation/form_validators.dart';
import 'package:shipper_app/features/auth/data/auth_repository.dart';
import 'package:shipper_app/features/auth/domain/otp_verification_args.dart';
import 'package:shipper_app/features/auth/presentation/controllers/register_controller.dart';
import 'package:shipper_app/features/auth/presentation/widgets/auth_header_row.dart';
import 'package:shipper_app/features/auth/presentation/widgets/country_code_sheet.dart';
import 'package:shipper_app/features/auth/presentation/widgets/phone_country_row.dart';
import 'package:shipper_app/features/auth/presentation/widgets/support_section.dart';
import 'package:shipper_app/features/auth/presentation/widgets/terms_conditions_modal.dart';
import 'package:shipper_app/shared/widgets/system_message_dialog.dart';

/// Shipper registration screen following the Hamoola Design System.
class RegisterScreen extends StatefulWidget {
  const RegisterScreen({
    super.key,
    required this.localeController,
    required this.authRepository,
  });

  final LocaleController localeController;
  final AuthRepository authRepository;

  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen>
    with SingleTickerProviderStateMixin {
  final Map<RegisterField, GlobalKey> _fieldKeys = {
    for (final field in RegisterField.values) field: GlobalKey(),
  };

  late final RegisterController _controller;
  late final AnimationController _shakeController;
  late final Animation<double> _shakeAnimation;
  late final TapGestureRecognizer _termsLinkRecognizer;
  late final TapGestureRecognizer _loginLinkRecognizer;
  int _lastHandledShakeTick = 0;
  int _otpRequestCounter = 0;
  ActiveTermsVersion? _activeTerms;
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
    unawaited(_prefetchActiveTerms());
    unawaited(
      widget.authRepository.syncCountries(
        languageCode: widget.localeController.locale.languageCode,
      ),
    );
  }

  Future<ApiResult<ActiveTermsVersion>> _prefetchActiveTerms() async {
    if (_activeTerms != null) return ApiResult.ok(_activeTerms!);
    final res = await widget.authRepository.fetchActiveTerms(
      targetRole: 'SHIPPER',
      languageCode: widget.localeController.locale.languageCode,
    );
    if (res is Ok<ActiveTermsVersion>) {
      _activeTerms = res.value;
    }
    return res;
  }

  @override
  void dispose() {
    _termsLinkRecognizer.dispose();
    _loginLinkRecognizer.dispose();
    _shakeController.dispose();
    _controller.dispose();
    super.dispose();
  }

  Future<void> _openTermsModal() async {
    final termsRes = await _prefetchActiveTerms();
    final terms = switch (termsRes) {
      Ok<ActiveTermsVersion>(:final value) => value,
      Failure<ActiveTermsVersion>() => null,
    };
    if (!mounted) return;
    final lang = widget.localeController.locale.languageCode;
    await showTermsConditionsModal(
      context: context,
      onAccept: _controller.acceptTermsFromModal,
      titleOverride: terms?.localizedTitle(lang),
      bodyOverride: terms?.localizedContent(lang),
      versionCode: terms?.versionCode,
    );
  }

  void _navigateToLogin() {
    context.go('/login');
  }

  Future<void> _openCountrySelector() async {
    final selected = await showCountryCodeSheet(
      context: context,
      selectedCountry: _controller.selectedCountry,
    );
    if (selected != null) {
      _controller.selectCountry(selected);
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
    // Clear active input focus so tapping back into an alerted field fires focus dismissal.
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
      final termsRes = await _prefetchActiveTerms();
      if (!mounted) return;
      final terms = switch (termsRes) {
        Ok<ActiveTermsVersion>(:final value) => value,
        Failure<ActiveTermsVersion>() => null,
      };
      if (termsRes is Failure<ActiveTermsVersion>) {
        if (termsRes.isNetworkError) {
          await showShipperOfflineDialog(context);
        } else {
          await showShipperSystemErrorDialog(
            context,
            message: context.l10n.screenRegisterTermsLoadingError,
          );
        }
        return;
      }
      if (terms == null) return;

      final firstName = _controller.firstNameController.text.trim();
      final secondName = _controller.secondNameController.text.trim();
      final thirdName = _controller.thirdNameController.text.trim();
      final lastName = _controller.lastNameController.text.trim();
      final rawDigits = _controller.phoneController.text.replaceAll(RegExp(r'\s+'), '');

      final result = await widget.authRepository.startRegistration(
        firstName: firstName,
        secondName: secondName,
        thirdName: thirdName,
        lastName: lastName,
        countryCode: _controller.selectedCountry.dialCode,
        phoneNumber: rawDigits,
        termsVersionId: terms.id,
        languageCode: lang,
      );
      if (!mounted) return;

      switch (result) {
        case Failure<OtpChallengeResult>():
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
          final shipperName = [
            firstName,
            lastName,
          ].where((part) => part.isNotEmpty).join(' ');
          final requestId =
              '${DateTime.now().microsecondsSinceEpoch}-${++_otpRequestCounter}';
          await context.push(
            '/otp',
            extra: OtpVerificationArgs(
              purpose: OtpPurpose.registration,
              formattedPhone: formattedPhone,
              requestId: requestId,
              countryCode: challenge.countryCode,
              rawPhoneNumber: challenge.phoneNumber,
              otpLength: challenge.otpLength,
              resendCooldownSeconds: challenge.resendCooldownSeconds,
              otpExpiresInSeconds: challenge.otpExpiresInSeconds,
              deliveryProvider: challenge.deliveryProvider,
              devPreviewCode: challenge.devPreviewCode,
              shipperName: shipperName,
              firstName: firstName,
              secondName: secondName,
              thirdName: thirdName,
              lastName: lastName,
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
    final textScale = MediaQuery.textScalerOf(context).scale(1.0);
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
                    maxWidth: ShipperSizes.maxContentWidth,
                  ),
                  child: ListenableBuilder(
                    listenable: _controller,
                    builder: (context, _) {
                      return Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          AuthHeaderRow(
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
                              AppIcon(
                                AppIconName.idCard,
                                size: AppIconSize.md,
                                color: sem.primary,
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
                          PhoneCountryRow(
                            phoneFieldKey: _fieldKeys[RegisterField.phone]!,
                            phoneController: _controller.phoneController,
                            phoneFocusNode: _controller.phoneFocusNode,
                            selectedCountry: _controller.selectedCountry,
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
                                style: TextStyle(
                                  fontFamily: ShipperTheme.fontFamily,
                                  fontSize: 13.5,
                                  color: sem.textSecondary,
                                ),
                                children: [
                                  TextSpan(
                                    text: l10n.screenRegisterLoginLink,
                                    recognizer: _loginLinkRecognizer,
                                    style: TextStyle(
                                      fontFamily: ShipperTheme.fontFamily,
                                      fontWeight: FontWeight.w700,
                                      color: sem.primary,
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
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    final errorColor = Theme.of(context).colorScheme.error;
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
                    width: ShipperSizes.termsCircle,
                    height: ShipperSizes.termsCircle,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: accepted ? sem.primary : sem.surface,
                      border: Border.all(
                        color: hasError
                            ? errorColor
                            : accepted
                                ? sem.primary
                                : sem.borderDefault,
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
                  style: TextStyle(
                    fontFamily: ShipperTheme.fontFamily,
                    fontSize: 13.5,
                    color: sem.textPrimary,
                  ),
                  children: [
                    TextSpan(
                      text: l10n.screenRegisterTermsLink,
                      recognizer: termsLinkRecognizer,
                      style: TextStyle(
                        fontFamily: ShipperTheme.fontFamily,
                        fontWeight: FontWeight.w700,
                        color: sem.primary,
                        decoration: TextDecoration.underline,
                        decorationColor: sem.primary,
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
              style: TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 12,
                fontWeight: FontWeight.w500,
                color: sem.danger,
              ),
            ),
          ),
        ],
      ],
    );
  }
}
