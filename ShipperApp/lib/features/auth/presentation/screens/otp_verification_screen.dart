import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/l10n/locale_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/auth/domain/otp_verification_args.dart';
import 'package:shipper_app/features/auth/domain/set_password_args.dart';
import 'package:shipper_app/features/auth/presentation/controllers/otp_controller.dart';
import 'package:shipper_app/features/auth/presentation/widgets/auth_header_row.dart';
import 'package:shipper_app/features/auth/presentation/widgets/support_section.dart';

/// OTP Verification Screen supporting registration and password reset flows.
class OtpVerificationScreen extends StatefulWidget {
  const OtpVerificationScreen({
    super.key,
    required this.localeController,
    required this.args,
  });

  final LocaleController localeController;
  final OtpVerificationArgs args;

  @override
  State<OtpVerificationScreen> createState() => _OtpVerificationScreenState();
}

class _OtpVerificationScreenState extends State<OtpVerificationScreen> {
  final GlobalKey _otpRowKey = GlobalKey();
  late OtpController _controller;

  @override
  void initState() {
    super.initState();
    _controller = OtpController();
  }

  @override
  void didUpdateWidget(covariant OtpVerificationScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.args.requestId != widget.args.requestId ||
        oldWidget.args.purpose != widget.args.purpose) {
      _controller.dispose();
      _controller = OtpController();
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _scrollOtpIntoView() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final ctx = _otpRowKey.currentContext;
      if (ctx == null || !mounted) return;
      Scrollable.ensureVisible(
        ctx,
        duration: const Duration(milliseconds: 260),
        curve: Curves.easeOut,
        alignment: 0.25,
      );
    });
  }

  void _handleSubmit() {
    FocusManager.instance.primaryFocus?.unfocus();

    final isValid = _controller.submit();
    if (!isValid) {
      _scrollOtpIntoView();
      return;
    }

    if (mounted) {
      final passwordArgs = widget.args.purpose == OtpPurpose.registration
          ? SetPasswordArgs(
              purpose: PasswordPurpose.createAccount,
              shipperName: widget.args.shipperName,
            )
          : const SetPasswordArgs(
              purpose: PasswordPurpose.resetPassword,
            );
      context.push('/set-password', extra: passwordArgs);
    }
  }

  void _handleResend() {
    if (!_controller.canResend) return;
    _controller.resendCode();
    if (mounted) {
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            backgroundColor: ShipperColors.primary,
            content: Text(context.l10n.screenOtpResendSuccess),
          ),
        );
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final isRegistration = widget.args.purpose == OtpPurpose.registration;
    final headingText = isRegistration
        ? l10n.screenOtpRegistrationHeading
        : l10n.screenOtpPasswordResetHeading;
    final ctaText = isRegistration
        ? l10n.screenOtpRegistrationCta
        : l10n.screenOtpPasswordResetCta;

    return Scaffold(
      backgroundColor: ShipperColors.background,
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            final horizontalPadding = constraints.maxWidth < 360 ? 16.0 : 20.0;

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
                          Center(
                            child: Container(
                              width: 64,
                              height: 64,
                              decoration: const BoxDecoration(
                                color: ShipperColors.softBlueBadgeBg,
                                shape: BoxShape.circle,
                              ),
                              alignment: AlignmentDirectional.center,
                              child: const AppIcon(
                                AppIconName.shieldCheck,
                                size: AppIconSize.xl,
                                color: ShipperColors.primary,
                              ),
                            ),
                          ),
                          const SizedBox(height: 20),
                          Text(
                            headingText,
                            textAlign: TextAlign.center,
                            style: Theme.of(context).textTheme.headlineSmall,
                          ),
                          const SizedBox(height: 6),
                          Text(
                            l10n.screenOtpSubtitle,
                            textAlign: TextAlign.center,
                            style: Theme.of(context).textTheme.bodyMedium,
                          ),
                          const SizedBox(height: 14),
                          Center(
                            child: Container(
                              padding: const EdgeInsetsDirectional.symmetric(
                                horizontal: 16,
                                vertical: 8,
                              ),
                              decoration: BoxDecoration(
                                color: ShipperColors.readOnlyPillBg,
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: Directionality(
                                textDirection: TextDirection.ltr,
                                child: Text(
                                  widget.args.formattedPhone,
                                  textAlign: TextAlign.center,
                                  style: const TextStyle(
                                    fontFamily: ShipperTheme.fontFamily,
                                    fontSize: 14,
                                    fontWeight: FontWeight.w700,
                                    color: ShipperColors.textPrimary,
                                  ),
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(height: 28),
                          KeyedSubtree(
                            key: _otpRowKey,
                            child: _OtpDigitsRow(controller: _controller),
                          ),
                          if (_controller.hasError) ...[
                            const SizedBox(height: 10),
                            Text(
                              l10n.screenOtpIncompleteError,
                              textAlign: TextAlign.center,
                              style: const TextStyle(
                                fontFamily: ShipperTheme.fontFamily,
                                fontSize: 12.5,
                                fontWeight: FontWeight.w500,
                                color: ShipperColors.error,
                              ),
                            ),
                          ],
                          const SizedBox(height: 20),
                          Center(
                            child: _controller.canResend
                                ? TextButton(
                                    onPressed: _handleResend,
                                    style: TextButton.styleFrom(
                                      padding:
                                          const EdgeInsetsDirectional.symmetric(
                                        horizontal: 12,
                                        vertical: 8,
                                      ),
                                      minimumSize: const Size(0, 40),
                                    ),
                                    child: Text(
                                      l10n.screenOtpResendBtn,
                                      style: const TextStyle(
                                        fontFamily: ShipperTheme.fontFamily,
                                        fontSize: 14,
                                        fontWeight: FontWeight.w600,
                                        color: ShipperColors.primary,
                                      ),
                                    ),
                                  )
                                : Text(
                                    l10n.screenOtpResendCountdown(
                                      '\u2066${_controller.formattedRemainingTime}\u2069',
                                    ),
                                    textAlign: TextAlign.center,
                                    style: const TextStyle(
                                      fontFamily: ShipperTheme.fontFamily,
                                      fontSize: 13.5,
                                      fontWeight: FontWeight.w500,
                                      color: ShipperColors.textSecondary,
                                    ),
                                  ),
                          ),
                          const SizedBox(height: 24),
                          ElevatedButton(
                            onPressed: _handleSubmit,
                            child: Text(ctaText),
                          ),
                          const SizedBox(height: 28),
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

class _OtpDigitsRow extends StatelessWidget {
  const _OtpDigitsRow({
    required this.controller,
  });

  final OtpController controller;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    return Directionality(
      textDirection: TextDirection.ltr,
      child: LayoutBuilder(
        builder: (context, constraints) {
          final gap = constraints.maxWidth < 330 ? 6.0 : 10.0;
          final boxWidth =
              ((constraints.maxWidth - gap * (OtpController.otpLength - 1)) /
                      OtpController.otpLength)
                  .clamp(36.0, 48.0);

          return Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: List.generate(OtpController.otpLength, (index) {
              final isErrorBox = controller.firstEmptyErrorIndex == index;
              final focusNode = controller.focusNodes[index];
              final isFocused = focusNode.hasFocus;

              final borderColor = isErrorBox
                  ? ShipperColors.error
                  : isFocused
                      ? ShipperColors.borderFocused
                      : ShipperColors.borderDefault;
              final borderWidth = (isErrorBox || isFocused) ? 1.8 : 1.2;

              return Padding(
                padding: EdgeInsetsDirectional.only(
                  end: index < OtpController.otpLength - 1 ? gap : 0,
                ),
                child: SizedBox(
                  width: boxWidth,
                  height: 54,
                  child: Semantics(
                    textField: true,
                    label: l10n.screenOtpDigitSemantics(index + 1),
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        color: ShipperColors.surface,
                        borderRadius: BorderRadius.circular(ShipperRadii.input),
                        border: Border.all(
                          color: borderColor,
                          width: borderWidth,
                        ),
                      ),
                      child: Center(
                        child: TextField(
                          controller: controller.digitControllers[index],
                          focusNode: focusNode,
                          onTap: controller.clearError,
                          onChanged: (value) =>
                              controller.handleDigitChanged(index, value),
                          keyboardType: TextInputType.number,
                          textAlign: TextAlign.center,
                          textDirection: TextDirection.ltr,
                          textInputAction: index < OtpController.otpLength - 1
                              ? TextInputAction.next
                              : TextInputAction.done,
                          inputFormatters: [
                            FilteringTextInputFormatter.digitsOnly,
                          ],
                          style: const TextStyle(
                            fontFamily: ShipperTheme.fontFamily,
                            fontSize: 20,
                            fontWeight: FontWeight.w700,
                            color: ShipperColors.textPrimary,
                          ),
                          decoration: const InputDecoration(
                            border: InputBorder.none,
                            enabledBorder: InputBorder.none,
                            focusedBorder: InputBorder.none,
                            errorBorder: InputBorder.none,
                            focusedErrorBorder: InputBorder.none,
                            filled: false,
                            contentPadding: EdgeInsets.zero,
                            constraints: BoxConstraints(),
                            counterText: '',
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              );
            }),
          );
        },
      ),
    );
  }
}
