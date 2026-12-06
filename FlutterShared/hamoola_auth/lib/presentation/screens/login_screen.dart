import 'package:material_ui/material_ui.dart';
import 'package:hamoola_design_system/theme/app_typography.dart';
import 'package:flutter/services.dart';

import 'package:hamoola_design_system/responsive/breakpoints.dart';
import 'package:hamoola_design_system/theme/app_colors.dart';
import 'package:hamoola_design_system/theme/app_dimensions.dart';
import 'package:hamoola_core/utils/form_validation_controller.dart';
import 'package:hamoola_design_system/widgets/centered_error_overlay.dart';
import '../../data/repositories/auth_repository.dart';
import '../../domain/models/auth_user.dart';
import '../widgets/biometric_modal_sheet.dart';

/// Screen 09 in Prototype: "تسجيل الدخول" (Login Screen).
/// Directly matches the user screenshot:
/// - Brand Header with "حمولة HAMULA" and circular truck badge
/// - Title "مرحباً بعودتك" & subtitle "قم بتسجيل الدخول للمتابعة"
/// - 3 Role Selector Cards: عميل, تاجر, سائق
/// - Phone field with +967 YE country selector and phone icon
/// - Password field with lock icon and visibility toggle
/// - "نسيت كلمة المرور؟" prompt
/// - Biometric fingerprint login card
/// - Primary "تسجيل الدخول" button
/// - "دخول بدون نت" offline checkbox + "ليس لديك حساب؟ إنشاء حساب"
/// - Bottom quick shortcuts: الرقم المجاني, نقاط الخدمة, خدمة العملاء
class LoginScreen extends StatefulWidget {
  final VoidCallback? onRegister;
  final VoidCallback? onForgotPassword;
  final VoidCallback? onBiometricLogin;
  final void Function(
    String role,
    String phone,
    String password,
    bool isOffline,
  )?
  onSubmitLogin;
  final void Function(String challengeId, String phone, String role)?
  onRequireDeviceVerification;
  final VoidCallback? onTollFree;
  final VoidCallback? onServicePoints;
  final VoidCallback? onCustomerSupport;

  const LoginScreen({
    super.key,
    this.onRegister,
    this.onForgotPassword,
    this.onBiometricLogin,
    this.onSubmitLogin,
    this.onRequireDeviceVerification,
    this.onTollFree,
    this.onServicePoints,
    this.onCustomerSupport,
  });

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _validation = FormValidationController();
  GlobalKey<FormState> get _formKey => _validation.formKey;
  final _phoneController = TextEditingController();
  final _passwordController = TextEditingController();

  String _countryCode = '+967';
  bool _isPasswordObscured = true;
  bool _rememberForBiometric = true;
  bool _isLoading = false;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
  }

  @override
  void dispose() {
    _phoneController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _handleLogin() async {
    if (_isLoading) return;
    setState(() => _errorMessage = null);

    if (!_validation.validateOnSubmit()) {
      final hasEmpty =
          _phoneController.text.trim().isEmpty ||
          _passwordController.text.isEmpty;
      if (hasEmpty) {
        CenteredErrorOverlay.showMissingFields(context);
      } else {
        CenteredErrorOverlay.show(
          context,
          'يرجى إدخال رقم هاتف يمني صحيح (9 أرقام)',
        );
      }
      return;
    }

    setState(() => _isLoading = true);

    final enteredPhone = _phoneController.text.trim().replaceAll(RegExp(r'\D'), '');
    final phone = '$_countryCode$enteredPhone';
    final authResult = await AuthRepository.instance.login(
      phone: phone,
      password: _passwordController.text,
      enableBiometrics: _rememberForBiometric,
    );

    if (!mounted) return;
    setState(() => _isLoading = false);

    if (authResult.isDeviceChallengeRequired) {
      widget.onRequireDeviceVerification?.call(
        authResult.challengeId ?? '',
        phone,
        '',
      );
      return;
    }

    if (!authResult.isSuccess) {
      final msg = authResult.errorMessage ?? 'فشل تسجيل الدخول.';
      setState(() => _errorMessage = msg);
      CenteredErrorOverlay.show(context, msg);
      return;
    }

    final resolvedRole = authResult.user?.role.label ?? '';
    widget.onSubmitLogin?.call(
      resolvedRole,
      phone,
      _passwordController.text,
      false,
    );
  }

  Future<void> _handleBiometricPressed() async {
    if (_isLoading) return;
    setState(() => _errorMessage = null);

    if (widget.onBiometricLogin != null) {
      widget.onBiometricLogin!.call();
      return;
    }

    final hasCredentials =
        await AuthRepository.instance.hasBiometricCredentials();
    if (!mounted) return;

    if (!hasCredentials) {
      setState(() {
        _rememberForBiometric = true;
        _errorMessage =
            'لم يتم ربط البصمة بحساب بعد. سجّل الدخول برقم الهاتف وكلمة المرور أولاً مع تفعيل خيار البصمة.';
      });
      return;
    }

    await BiometricModalSheet.show(
      context,
      onSuccess: () async {
        if (!mounted) return;
        setState(() {
          _isLoading = true;
          _errorMessage = null;
        });

        final authResult = await AuthRepository.instance.loginWithBiometrics();
        if (!mounted) return;
        setState(() => _isLoading = false);

        if (authResult.isDeviceChallengeRequired) {
          widget.onRequireDeviceVerification?.call(
            authResult.challengeId ?? '',
            '',
            '',
          );
          return;
        }

        if (!authResult.isSuccess) {
          setState(() => _errorMessage = authResult.errorMessage);
          return;
        }

        final resolvedRole = authResult.user?.role.label ?? '';
        widget.onSubmitLogin?.call(
          resolvedRole,
          authResult.user?.phone ?? '',
          '',
          false,
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor = isDark ? AppColors.navyDark : AppColors.surfaceLight;
    final titleColor = isDark ? AppColors.textWhite : AppColors.navyDark;
    final descColor = isDark
        ? Theme.of(context).colorScheme.onSurfaceVariant
        : Theme.of(context).colorScheme.onSurfaceVariant;

    return Scaffold(
      backgroundColor: bgColor,
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(
              maxWidth: AppBreakpoints.compactMax,
            ),
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(
                horizontal: 20.0,
                vertical: AppDimensions.spaceMd,
              ),
              child: Form(
                key: _formKey,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const SizedBox(height: 12.0),

                    // 1. Logo & Greeting Header
                    _buildLogoHeader(titleColor, descColor),
                    const SizedBox(height: 12.0),

                    // Login is resolved to the account role by the backend.
                    _buildPhoneField(isDark),
                    const SizedBox(height: 16.0),

                    // 4. Password Input Field
                    _buildPasswordField(isDark),
                    const SizedBox(height: 10.0),

                    // 5. "نسيت كلمة المرور؟"
                    _buildForgotPasswordRow(),
                    const SizedBox(height: 16.0),

                    // Inline Error Message Banner
                    if (_errorMessage != null) ...[
                      _buildInlineErrorMessage(),
                      const SizedBox(height: 12.0),
                    ],

                    // 7. Primary Login Button
                    _buildSubmitButton(),
                    const SizedBox(height: 12.0),

                    // 8. Biometric Fingerprint Login Button
                    _buildBiometricButton(isDark),
                    const SizedBox(height: 16.0),

                    // Registration link
                    _buildSubActionsRow(isDark),
                    const SizedBox(height: 28.0),

                    // 9. Bottom Quick Service Buttons
                    _buildBottomShortcuts(isDark),
                    const SizedBox(height: 12.0),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildLogoHeader(Color titleColor, Color descColor) {
    return Column(
      children: [
        // App Brand Logo matching screenshot
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  'حمولة',
                  style: AppTypography.cairo(
                    fontSize: 22.0,
                    fontWeight: FontWeight.w900,
                    color: Theme.of(context).colorScheme.onSurface,
                    height: 1.1,
                  ),
                ),
                Text(
                  'HAMULA',
                  style: AppTypography.cairo(
                    fontSize: 10.0,
                    fontWeight: FontWeight.w800,
                    color: AppColors.primaryGold,
                    letterSpacing: 2.0,
                    height: 1.1,
                  ),
                ),
              ],
            ),
            const SizedBox(width: 10.0),
            Container(
              width: 48.0,
              height: 48.0,
              decoration: const BoxDecoration(
                shape: BoxShape.circle,
                gradient: LinearGradient(
                  colors: [AppColors.primaryGold, AppColors.goldDark],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
              ),
              child: const Icon(
                Icons.local_shipping_rounded,
                color: Colors.white,
                size: 26.0,
              ),
            ),
          ],
        ),
        const SizedBox(height: 18.0),
        Text(
          'مرحباً بعودتك',
          style: AppTypography.cairo(
            fontSize: 22.0,
            fontWeight: FontWeight.w800,
            color: titleColor,
          ),
          textAlign: TextAlign.center,
        ),
        const SizedBox(height: 4.0),
        Text(
          'قم بتسجيل الدخول للمتابعة',
          style: AppTypography.cairo(
            fontSize: 13.5,
            fontWeight: FontWeight.w500,
            color: descColor,
          ),
          textAlign: TextAlign.center,
        ),
      ],
    );
  }

  Widget _buildInlineErrorMessage() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14.0, vertical: 10.0),
      decoration: BoxDecoration(
        color: AppColors.errorBg,
        borderRadius: BorderRadius.circular(10.0),
        border: Border.all(color: AppColors.errorDarkText),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Padding(
            padding: EdgeInsets.only(top: 2.0),
            child: Icon(
              Icons.error_outline_rounded,
              color: AppColors.errorDark,
              size: 18.0,
            ),
          ),
          const SizedBox(width: 8.0),
          Expanded(
            child: Text(
              _errorMessage!,
              style: AppTypography.cairo(
                fontSize: 12.5,
                fontWeight: FontWeight.w700,
                color: AppColors.errorText,
                height: 1.3,
              ),
            ),
          ),
        ],
      ),
    );
  }

  void _showCountryPicker() {
    showModalBottomSheet<void>(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => Directionality(
        textDirection: TextDirection.rtl,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 20.0, vertical: 16.0),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                'اختر الدولة',
                style: AppTypography.cairo(
                  fontSize: 16.0,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 12.0),
              ListTile(
                leading: const Text('🇾🇪', style: TextStyle(fontSize: 22.0)),
                title: Text(
                  'اليمن (+967)',
                  style: AppTypography.cairo(fontWeight: FontWeight.w700),
                ),
                trailing: _countryCode == '+967'
                    ? const Icon(Icons.check, color: AppColors.primaryGold)
                    : null,
                onTap: () {
                  setState(() => _countryCode = '+967');
                  Navigator.pop(ctx);
                },
              ),
              ListTile(
                leading: const Text('🇸🇦', style: TextStyle(fontSize: 22.0)),
                title: Text(
                  'السعودية (+966)',
                  style: AppTypography.cairo(fontWeight: FontWeight.w700),
                ),
                trailing: _countryCode == '+966'
                    ? const Icon(Icons.check, color: AppColors.primaryGold)
                    : null,
                onTap: () {
                  setState(() => _countryCode = '+966');
                  Navigator.pop(ctx);
                },
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildPhoneField(bool isDark) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'رقم الهاتف',
          style: AppTypography.cairo(
            fontSize: 13.5,
            fontWeight: FontWeight.w700,
            color: isDark ? AppColors.textWhite : AppColors.navyDark,
          ),
        ),
        const SizedBox(height: 6.0),
        Container(
          decoration: BoxDecoration(
            color: isDark ? AppColors.navyMedium : Colors.white,
            borderRadius: BorderRadius.circular(12.0),
            border: Border.all(
              color: isDark
                  ? Colors.white.withValues(alpha: 0.15)
                  : AppColors.borderLight,
            ),
          ),
          child: Row(
            children: [
              // +967 YE Country code dropdown indicator
              InkWell(
                onTap: _showCountryPicker,
                borderRadius: const BorderRadius.horizontal(
                  right: Radius.circular(12.0),
                ),
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12.0,
                    vertical: 12.0,
                  ),
                  decoration: BoxDecoration(
                    border: Border(
                      left: BorderSide(
                        color: isDark
                            ? Colors.white.withValues(alpha: 0.1)
                            : AppColors.borderLight,
                      ),
                    ),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Icon(
                        Icons.keyboard_arrow_down_rounded,
                        color: null,
                        size: 18.0,
                      ),
                      const SizedBox(width: 4.0),
                      Text(
                        _countryCode,
                        style: AppTypography.cairo(
                          fontSize: 14.0,
                          fontWeight: FontWeight.w700,
                          color: AppColors.primaryGold,
                        ),
                      ),
                      const SizedBox(width: 4.0),
                      Text(
                        _countryCode == '+967' ? 'YE' : 'SA',
                        style: AppTypography.cairo(
                          fontSize: 11.0,
                          fontWeight: FontWeight.w600,
                          color: Theme.of(context).colorScheme.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                ),
              ),

              // Phone text input
              Expanded(
                child: TextFormField(
                  key: _validation.fieldKey<String>('phone'),
                  controller: _phoneController,
                  onTap: () => _validation.clearErrorOnTap('phone'),
                  keyboardType: TextInputType.phone,
                  inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                  style: AppTypography.cairo(
                    fontSize: 14.0,
                    fontWeight: FontWeight.w700,
                    color: isDark ? AppColors.textWhite : AppColors.navyDark,
                  ),
                  decoration: InputDecoration(
                    hintText: 'أدخل رقم الهاتف',
                    hintStyle: AppTypography.cairo(
                      fontSize: 13.5,
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                    prefixIcon: const Icon(
                      Icons.phone_outlined,
                      color: null,
                      size: 20.0,
                    ),
                    border: InputBorder.none,
                    contentPadding: const EdgeInsets.symmetric(
                      horizontal: 12.0,
                      vertical: 14.0,
                    ),
                  ),
                  validator: _validation.wrap<String>('phone', (val) {
                    if (val == null || val.trim().isEmpty) {
                      return 'يرجى إدخال رقم الهاتف';
                    }
                    if (val.trim().length != 9) {
                      return 'يرجى إدخال رقم هاتف يمني صحيح (9 أرقام)';
                    }
                    return null;
                  }),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildPasswordField(bool isDark) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'كلمة المرور',
          style: AppTypography.cairo(
            fontSize: 13.5,
            fontWeight: FontWeight.w700,
            color: isDark ? AppColors.textWhite : AppColors.navyDark,
          ),
        ),
        const SizedBox(height: 6.0),
        Container(
          decoration: BoxDecoration(
            color: isDark ? AppColors.navyMedium : Colors.white,
            borderRadius: BorderRadius.circular(12.0),
            border: Border.all(
              color: isDark
                  ? Colors.white.withValues(alpha: 0.15)
                  : AppColors.borderLight,
            ),
          ),
          child: TextFormField(
            key: _validation.fieldKey<String>('password'),
            controller: _passwordController,
            onTap: () => _validation.clearErrorOnTap('password'),
            obscureText: _isPasswordObscured,
            style: AppTypography.cairo(
              fontSize: 14.0,
              fontWeight: FontWeight.w600,
              color: isDark ? AppColors.textWhite : AppColors.navyDark,
            ),
            decoration: InputDecoration(
              hintText: 'أدخل كلمة المرور',
              hintStyle: AppTypography.cairo(
                fontSize: 13.5,
                color: Theme.of(context).colorScheme.onSurfaceVariant,
              ),
              suffixIcon: const Icon(
                Icons.lock_outline_rounded,
                color: null,
                size: 20.0,
              ),
              prefixIcon: IconButton(
                icon: Icon(
                  _isPasswordObscured
                      ? Icons.visibility_off_outlined
                      : Icons.visibility_outlined,
                  color: null,
                  size: 20.0,
                ),
                onPressed: () =>
                    setState(() => _isPasswordObscured = !_isPasswordObscured),
              ),
              border: InputBorder.none,
              contentPadding: const EdgeInsets.symmetric(
                horizontal: 14.0,
                vertical: 14.0,
              ),
            ),
            validator: _validation.wrap<String>('password', (val) {
              if (val == null || val.isEmpty) {
                return 'يرجى إدخال كلمة المرور';
              }
              return null;
            }),
          ),
        ),
      ],
    );
  }

  Widget _buildForgotPasswordRow() {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Flexible(
          child: InkWell(
            onTap: () => setState(
              () => _rememberForBiometric = !_rememberForBiometric,
            ),
            borderRadius: BorderRadius.circular(8.0),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                SizedBox(
                  width: 22.0,
                  height: 22.0,
                  child: Checkbox(
                    value: _rememberForBiometric,
                    activeColor: AppColors.primaryGold,
                    materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    onChanged: (val) =>
                        setState(() => _rememberForBiometric = val ?? false),
                  ),
                ),
                const SizedBox(width: 6.0),
                Flexible(
                  child: Text(
                    'تفعيل الدخول بالبصمة',
                    style: AppTypography.cairo(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                      color: Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        InkWell(
          onTap: widget.onForgotPassword,
          child: Text(
            'نسيت كلمة المرور؟',
            style: AppTypography.cairo(
              fontSize: 13.0,
              fontWeight: FontWeight.w700,
              color: AppColors.primaryGold,
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildBiometricButton(bool isDark) {
    return OutlinedButton.icon(
      onPressed: _isLoading ? null : _handleBiometricPressed,
      style: OutlinedButton.styleFrom(
        minimumSize: const Size.fromHeight(48.0),
        side: BorderSide(
          color: isDark
              ? AppColors.primaryGold.withValues(alpha: 0.45)
              : AppColors.borderLight,
        ),
        backgroundColor: isDark ? AppColors.navyMedium : Colors.white,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(12.0),
        ),
      ),
      icon: const Icon(
        Icons.fingerprint_rounded,
        color: AppColors.primaryGold,
        size: 22.0,
      ),
      label: Text(
        'تسجيل الدخول بالبصمة',
        style: AppTypography.cairo(
          fontSize: 14.0,
          fontWeight: FontWeight.w700,
          color: isDark ? AppColors.textWhite : AppColors.navyDark,
        ),
      ),
    );
  }

  Widget _buildSubmitButton() {
    return SizedBox(
      height: 50.0,
      child: ElevatedButton(
        onPressed: _isLoading ? null : _handleLogin,
        style: ElevatedButton.styleFrom(
          backgroundColor: AppColors.primaryGold,
          foregroundColor: AppColors.navyDark,
          elevation: 2.0,
          shadowColor: const Color(0x55E67E22),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12.0),
          ),
        ),
        child: _isLoading
            ? const SizedBox(
                width: 20.0,
                height: 20.0,
                child: CircularProgressIndicator(
                  strokeWidth: 2.0,
                  valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                ),
              )
            : Text(
                'تسجيل الدخول',
                style: AppTypography.cairo(
                  fontSize: 16.0,
                  fontWeight: FontWeight.w800,
                  color: AppColors.navyDark,
                ),
              ),
      ),
    );
  }

  Widget _buildSubActionsRow(bool isDark) {
    return Align(
      alignment: AlignmentDirectional.center,
      child:
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              'ليس لديك حساب؟ ',
              style: AppTypography.cairo(
                fontSize: 12.5,
                fontWeight: FontWeight.w500,
                color: isDark
                    ? Theme.of(context).colorScheme.onSurfaceVariant
                    : Theme.of(context).colorScheme.onSurfaceVariant,
              ),
            ),
            InkWell(
              onTap: widget.onRegister,
              child: Text(
                'إنشاء حساب',
                style: AppTypography.cairo(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w800,
                  color: AppColors.primaryGold,
                ),
              ),
            ),
          ],
      ),
    );
  }

  Widget _buildBottomShortcuts(bool isDark) {
    return Row(
      children: [
        Expanded(
          child: _buildShortcutItem(
            icon: Icons.chat_bubble_outline_rounded,
            label: 'خدمة العملاء',
            onTap: widget.onCustomerSupport,
            isDark: isDark,
          ),
        ),
        Expanded(
          child: _buildShortcutItem(
            icon: Icons.location_on_outlined,
            label: 'نقاط الخدمة',
            onTap: widget.onServicePoints,
            isDark: isDark,
          ),
        ),
        Expanded(
          child: _buildShortcutItem(
            icon: Icons.phone_outlined,
            label: 'الرقم المجاني',
            onTap: widget.onTollFree,
            isDark: isDark,
          ),
        ),
      ],
    );
  }

  Widget _buildShortcutItem({
    required IconData icon,
    required String label,
    required VoidCallback? onTap,
    required bool isDark,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12.0),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8.0, vertical: 4.0),
        child: Column(
          children: [
            Container(
              width: 42.0,
              height: 42.0,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: isDark
                    ? AppColors.navyMedium
                    : AppColors.statusNeutralBg,
                border: Border.all(
                  color: isDark
                      ? Colors.white.withValues(alpha: 0.1)
                      : AppColors.borderLight,
                ),
              ),
              child: Icon(icon, color: null, size: 20.0),
            ),
            const SizedBox(height: 6.0),
            Text(
              label,
              style: AppTypography.cairo(
                fontSize: 11.5,
                fontWeight: FontWeight.w600,
                color: isDark
                    ? Theme.of(context).colorScheme.onSurfaceVariant
                    : Theme.of(context).colorScheme.onSurfaceVariant,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
