import 'package:hamoola_core/hamoola_core.dart';
import 'package:material_ui/material_ui.dart';

import '../../l10n/generated/hamoola_auth_localizations.dart';
import 'registration_models.dart';

/// Shared first-step account registration UI for DriverApp and ShipperApp.
/// Preserves exact element order, local validation (Q3.1 & Q3.2), and
/// app-specific Design System isolation via [RegistrationThemeConfig].
class FirstRegistrationScreen extends StatefulWidget {
  const FirstRegistrationScreen({
    super.key,
    required this.primaryIntent,
    required this.theme,
    required this.onOpenTerms,
    required this.onNavigateToLogin,
    this.onSubmit,
    this.headerTrailing,
    this.termsVersion = 'v1',
  });

  final PrimaryIntent primaryIntent;
  final RegistrationThemeConfig theme;
  final Future<bool> Function() onOpenTerms;
  final VoidCallback onNavigateToLogin;
  final FirstRegistrationSubmitCallback? onSubmit;
  final Widget? headerTrailing;
  final String termsVersion;

  @override
  State<FirstRegistrationScreen> createState() =>
      _FirstRegistrationScreenState();
}

class _FirstRegistrationScreenState extends State<FirstRegistrationScreen> {
  final TextEditingController _fullNameController = TextEditingController();
  final TextEditingController _phoneController = TextEditingController();

  bool _termsAccepted = false;
  bool _nameTouched = false;
  bool _phoneTouched = false;
  bool _isSubmitting = false;
  String? _submissionError;

  @override
  void dispose() {
    _fullNameController.dispose();
    _phoneController.dispose();
    super.dispose();
  }

  FullNameValidationError? get _nameError =>
      validateFullName(_fullNameController.text);

  YemeniPhoneValidationError? get _phoneError =>
      validateYemeniPhone(_phoneController.text);

  bool get _canSubmit =>
      !_isSubmitting &&
      _nameError == null &&
      _phoneError == null &&
      _termsAccepted;

  String? _resolveNameErrorText(HamoolaAuthLocalizations l10n) {
    if (!_nameTouched) return null;
    switch (_nameError) {
      case FullNameValidationError.required:
        return l10n.regValidationNameRequired;
      case FullNameValidationError.tooShort:
        return l10n.regValidationNameTooShort;
      case FullNameValidationError.tooLong:
        return l10n.regValidationNameTooLong;
      case FullNameValidationError.invalidCharacters:
        return l10n.regValidationNameInvalidChars;
      case null:
        return null;
    }
  }

  String? _resolvePhoneErrorText(HamoolaAuthLocalizations l10n) {
    if (!_phoneTouched) return null;
    switch (_phoneError) {
      case YemeniPhoneValidationError.required:
        return l10n.regValidationPhoneRequired;
      case YemeniPhoneValidationError.invalidFormat:
        return l10n.regValidationPhoneInvalid;
      case null:
        return null;
    }
  }

  Future<void> _handleOpenTerms() async {
    final approved = await widget.onOpenTerms();
    if (!mounted) return;
    if (approved) {
      setState(() {
        _termsAccepted = true;
        _submissionError = null;
      });
    }
  }

  Future<void> _handleSubmit(HamoolaAuthLocalizations l10n) async {
    setState(() {
      _nameTouched = true;
      _phoneTouched = true;
      _submissionError = null;
    });

    if (_nameError != null || _phoneError != null || !_termsAccepted) {
      return;
    }

    if (widget.onSubmit == null) {
      setState(() {
        _submissionError = l10n.regSubmissionUnavailable;
      });
      return;
    }

    setState(() {
      _isSubmitting = true;
    });

    try {
      await widget.onSubmit!(
        FirstRegistrationSubmission(
          primaryIntent: widget.primaryIntent,
          fullName: normalizeFullName(_fullNameController.text),
          phoneNumber: normalizeYemeniPhone(_phoneController.text),
          termsAccepted: true,
          termsVersion: widget.termsVersion,
        ),
      );
    } catch (err) {
      if (!mounted) return;
      setState(() {
        _submissionError = err.toString();
      });
    } finally {
      if (mounted) {
        setState(() {
          _isSubmitting = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = HamoolaAuthLocalizations.of(context);
    final theme = widget.theme;
    final nameErrorText = _resolveNameErrorText(l10n);
    final phoneErrorText = _resolvePhoneErrorText(l10n);

    return Scaffold(
      backgroundColor: theme.backgroundColor,
      body: SafeArea(
        child: LayoutBuilder(
          builder: (BuildContext context, BoxConstraints constraints) {
            final horizontalPadding =
                constraints.maxWidth >= 600 ? 24.0 : 16.0;
            return SingleChildScrollView(
              padding: EdgeInsets.symmetric(
                horizontal: horizontalPadding,
                vertical: 20,
              ),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 480),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: <Widget>[
                      if (widget.headerTrailing != null)
                        Align(
                          alignment: AlignmentDirectional.centerEnd,
                          child: widget.headerTrailing,
                        ),
                      const SizedBox(height: 12),

                      // 1. Welcome title: «مرحبا بك في حمولة»
                      Text(
                        l10n.regWelcomeTitle,
                        style: TextStyle(
                          fontFamily: theme.fontFamily,
                          fontSize: 19,
                          fontWeight: FontWeight.w700,
                          color: theme.primaryColor,
                        ),
                      ),
                      const SizedBox(height: 6),

                      // 2. Screen title: «قم بإنشاء حسابك»
                      Text(
                        l10n.regScreenTitle,
                        style: TextStyle(
                          fontFamily: theme.fontFamily,
                          fontSize: 15.5,
                          fontWeight: FontWeight.w600,
                          color: theme.textPrimaryColor,
                        ),
                      ),
                      const SizedBox(height: 24),

                      // 3. Full Name field (placeholder inside field)
                      TextField(
                        key: const Key('reg_fullname_input'),
                        controller: _fullNameController,
                        textInputAction: TextInputAction.next,
                        style: TextStyle(
                          fontFamily: theme.fontFamily,
                          fontSize: 14,
                          color: theme.textPrimaryColor,
                        ),
                        onChanged: (_) => setState(() {
                          _nameTouched = true;
                          _submissionError = null;
                        }),
                        decoration: InputDecoration(
                          hintText: l10n.regFullNamePlaceholder,
                          hintStyle: TextStyle(
                            fontFamily: theme.fontFamily,
                            fontSize: 13,
                            color: theme.textSecondaryColor,
                          ),
                          filled: true,
                          fillColor: Colors.white,
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 14,
                          ),
                          constraints: BoxConstraints(
                            minHeight: theme.inputHeight,
                          ),
                          errorText: nameErrorText,
                          errorStyle: TextStyle(
                            fontFamily: theme.fontFamily,
                            fontSize: 12,
                            color: theme.errorColor,
                          ),
                          enabledBorder: OutlineInputBorder(
                            borderRadius:
                                BorderRadius.circular(theme.borderRadius),
                            borderSide: BorderSide(color: theme.borderColor),
                          ),
                          focusedBorder: OutlineInputBorder(
                            borderRadius:
                                BorderRadius.circular(theme.borderRadius),
                            borderSide: BorderSide(
                              color: theme.primaryColor,
                              width: 1.5,
                            ),
                          ),
                          errorBorder: OutlineInputBorder(
                            borderRadius:
                                BorderRadius.circular(theme.borderRadius),
                            borderSide: BorderSide(color: theme.errorColor),
                          ),
                          focusedErrorBorder: OutlineInputBorder(
                            borderRadius:
                                BorderRadius.circular(theme.borderRadius),
                            borderSide: BorderSide(
                              color: theme.errorColor,
                              width: 1.5,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 16),

                      // 4. Phone number field + Yemen (+967) selector (always LTR)
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: <Widget>[
                          Expanded(
                            child: Directionality(
                              textDirection: TextDirection.ltr,
                              child: TextField(
                                key: const Key('reg_phone_input'),
                                controller: _phoneController,
                                keyboardType: TextInputType.phone,
                                textInputAction: TextInputAction.done,
                                style: TextStyle(
                                  fontFamily: theme.fontFamily,
                                  fontSize: 14,
                                  color: theme.textPrimaryColor,
                                ),
                                onChanged: (_) => setState(() {
                                  _phoneTouched = true;
                                  _submissionError = null;
                                }),
                                decoration: InputDecoration(
                                  hintText: l10n.regPhonePlaceholder,
                                  hintStyle: TextStyle(
                                    fontFamily: theme.fontFamily,
                                    fontSize: 13,
                                    color: theme.textSecondaryColor,
                                  ),
                                  filled: true,
                                  fillColor: Colors.white,
                                  contentPadding: const EdgeInsets.symmetric(
                                    horizontal: 14,
                                    vertical: 14,
                                  ),
                                  constraints: BoxConstraints(
                                    minHeight: theme.inputHeight,
                                  ),
                                  errorText: phoneErrorText,
                                  errorStyle: TextStyle(
                                    fontFamily: theme.fontFamily,
                                    fontSize: 12,
                                    color: theme.errorColor,
                                  ),
                                  enabledBorder: OutlineInputBorder(
                                    borderRadius: BorderRadius.circular(
                                      theme.borderRadius,
                                    ),
                                    borderSide:
                                        BorderSide(color: theme.borderColor),
                                  ),
                                  focusedBorder: OutlineInputBorder(
                                    borderRadius: BorderRadius.circular(
                                      theme.borderRadius,
                                    ),
                                    borderSide: BorderSide(
                                      color: theme.primaryColor,
                                      width: 1.5,
                                    ),
                                  ),
                                  errorBorder: OutlineInputBorder(
                                    borderRadius: BorderRadius.circular(
                                      theme.borderRadius,
                                    ),
                                    borderSide:
                                        BorderSide(color: theme.errorColor),
                                  ),
                                  focusedErrorBorder: OutlineInputBorder(
                                    borderRadius: BorderRadius.circular(
                                      theme.borderRadius,
                                    ),
                                    borderSide: BorderSide(
                                      color: theme.errorColor,
                                      width: 1.5,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 10),
                          // Country badge: Yemen +967 only (LTR)
                          Semantics(
                            label: '${l10n.regCountryYemen} +967',
                            child: Container(
                              key: const Key('reg_country_selector'),
                              height: theme.inputHeight,
                              padding:
                                  const EdgeInsets.symmetric(horizontal: 12),
                              decoration: BoxDecoration(
                                color: Colors.white,
                                borderRadius:
                                    BorderRadius.circular(theme.borderRadius),
                                border: Border.all(color: theme.borderColor),
                              ),
                              child: Directionality(
                                textDirection: TextDirection.ltr,
                                child: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: <Widget>[
                                    const Text(
                                      '🇾🇪',
                                      style: TextStyle(fontSize: 16),
                                    ),
                                    const SizedBox(width: 6),
                                    Text(
                                      l10n.regCountryYemen,
                                      style: TextStyle(
                                        fontFamily: theme.fontFamily,
                                        fontSize: 12,
                                        fontWeight: FontWeight.w600,
                                        color: theme.textPrimaryColor,
                                      ),
                                    ),
                                    const SizedBox(width: 4),
                                    Text(
                                      '+967',
                                      style: TextStyle(
                                        fontFamily: theme.fontFamily,
                                        fontSize: 12.5,
                                        fontWeight: FontWeight.w700,
                                        color: theme.textPrimaryColor,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 16),

                      // 5. Terms & Conditions action
                      InkWell(
                        key: const Key('reg_terms_trigger'),
                        onTap: _handleOpenTerms,
                        borderRadius: BorderRadius.circular(theme.borderRadius),
                        child: Container(
                          constraints: const BoxConstraints(minHeight: 48),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 10,
                          ),
                          decoration: BoxDecoration(
                            color: _termsAccepted
                                ? theme.softSurfaceColor
                                : Colors.white,
                            borderRadius:
                                BorderRadius.circular(theme.borderRadius),
                            border: Border.all(
                              color: _termsAccepted
                                  ? theme.successColor
                                  : theme.borderColor,
                            ),
                          ),
                          child: Row(
                            children: <Widget>[
                              Icon(
                                _termsAccepted
                                    ? Icons.check_box
                                    : Icons.check_box_outline_blank,
                                color: _termsAccepted
                                    ? theme.successColor
                                    : theme.textSecondaryColor,
                                size: 22,
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: <Widget>[
                                    Text(
                                      l10n.regTermsAgree,
                                      style: TextStyle(
                                        fontFamily: theme.fontFamily,
                                        fontSize: 13,
                                        fontWeight: FontWeight.w600,
                                        color: theme.textPrimaryColor,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      _termsAccepted
                                          ? l10n.regTermsAgreedBadge
                                          : l10n.regTermsNotAgreedHint,
                                      style: TextStyle(
                                        fontFamily: theme.fontFamily,
                                        fontSize: 11,
                                        color: _termsAccepted
                                            ? theme.successColor
                                            : theme.textSecondaryColor,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              Icon(
                                Icons.chevron_right,
                                color: theme.textSecondaryColor,
                                size: 20,
                              ),
                            ],
                          ),
                        ),
                      ),

                      if (_submissionError != null) ...<Widget>[
                        const SizedBox(height: 12),
                        Container(
                          key: const Key('reg_submission_error'),
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: theme.errorColor.withValues(alpha: 0.08),
                            borderRadius:
                                BorderRadius.circular(theme.borderRadius),
                            border: Border.all(
                              color: theme.errorColor.withValues(alpha: 0.4),
                            ),
                          ),
                          child: Text(
                            _submissionError!,
                            style: TextStyle(
                              fontFamily: theme.fontFamily,
                              fontSize: 12.5,
                              color: theme.errorColor,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                        ),
                      ],
                      const SizedBox(height: 24),

                      // 6. Submit button: «إنشاء الحساب»
                      SizedBox(
                        height: theme.buttonHeight,
                        child: ElevatedButton(
                          key: const Key('reg_submit_button'),
                          onPressed: _canSubmit
                              ? () => _handleSubmit(l10n)
                              : null,
                          style: ElevatedButton.styleFrom(
                            backgroundColor: theme.primaryColor,
                            foregroundColor: Colors.white,
                            disabledBackgroundColor:
                                theme.primaryColor.withValues(alpha: 0.35),
                            disabledForegroundColor:
                                Colors.white.withValues(alpha: 0.8),
                            elevation: 0,
                            shape: RoundedRectangleBorder(
                              borderRadius:
                                  BorderRadius.circular(theme.borderRadius),
                            ),
                            textStyle: TextStyle(
                              fontFamily: theme.fontFamily,
                              fontSize: 14,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          child: _isSubmitting
                              ? const SizedBox(
                                  width: 20,
                                  height: 20,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2,
                                    color: Colors.white,
                                  ),
                                )
                              : Text(l10n.regSubmitButton),
                        ),
                      ),
                      const SizedBox(height: 16),

                      // 7. «لديك حساب بالفعل؟ تسجيل الدخول»
                      Wrap(
                        alignment: WrapAlignment.center,
                        crossAxisAlignment: WrapCrossAlignment.center,
                        spacing: 6,
                        children: <Widget>[
                          Text(
                            l10n.regAlreadyHaveAccount,
                            style: TextStyle(
                              fontFamily: theme.fontFamily,
                              fontSize: 12.5,
                              color: theme.textSecondaryColor,
                            ),
                          ),
                          TextButton(
                            key: const Key('reg_login_link'),
                            onPressed: widget.onNavigateToLogin,
                            style: TextButton.styleFrom(
                              minimumSize: const Size(44, 44),
                              foregroundColor: theme.primaryColor,
                              textStyle: TextStyle(
                                fontFamily: theme.fontFamily,
                                fontSize: 13,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            child: Text(l10n.regLoginLink),
                          ),
                        ],
                      ),
                      const SizedBox(height: 24),

                      // 8. Two separate support actions: Toll-Free & Customer Service
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                        children: <Widget>[
                          _SupportActionItem(
                            key: const Key('reg_toll_free_action'),
                            icon: Icons.phone_outlined,
                            label: l10n.regTollFree,
                            theme: theme,
                            onTap: () {
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text(l10n.regSupportNotConfigured),
                                ),
                              );
                            },
                          ),
                          _SupportActionItem(
                            key: const Key('reg_customer_service_action'),
                            icon: Icons.chat_outlined,
                            label: l10n.regCustomerService,
                            theme: theme,
                            onTap: () {
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(
                                  content: Text(l10n.regSupportNotConfigured),
                                ),
                              );
                            },
                          ),
                        ],
                      ),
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

class _SupportActionItem extends StatelessWidget {
  const _SupportActionItem({
    super.key,
    required this.icon,
    required this.label,
    required this.theme,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final RegistrationThemeConfig theme;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(theme.borderRadius),
      child: ConstrainedBox(
        constraints: const BoxConstraints(minWidth: 88, minHeight: 56),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              Icon(icon, size: 22, color: theme.textPrimaryColor),
              const SizedBox(height: 6),
              Text(
                label,
                style: TextStyle(
                  fontFamily: theme.fontFamily,
                  fontSize: 12,
                  fontWeight: FontWeight.w500,
                  color: theme.textSecondaryColor,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
