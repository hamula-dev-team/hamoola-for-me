import 'dart:async';

import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/core/validation/form_validators.dart';

/// Displays an in-context re-authentication modal over the active screen without wiping form inputs.
Future<void> showSessionExpiredReauthSheet({
  required BuildContext context,
  required ShipperSessionController sessionController,
  required VoidCallback onSignedOutNavigate,
}) {
  return showModalBottomSheet<void>(
    context: context,
    backgroundColor: ShipperColors.surface,
    isScrollControlled: true,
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

/// Non-blocking re-auth sheet compliant with Rule 09 sequential single-error validation.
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

  bool _obscurePassword = true;
  bool _isSubmitting = false;
  ValidationErrorKey? _validationErrorKey;
  String? _serverErrorMessage;
  bool _serverNetworkOffline = false;

  @override
  void initState() {
    super.initState();
    _passwordFocusNode.addListener(_onPasswordFocus);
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

  Future<void> _handleVerify() async {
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
      final l10n = context.l10n;
      Navigator.of(context).pop();
      ScaffoldMessenger.maybeOf(context)
        ?..hideCurrentSnackBar()
        ..showSnackBar(
          SnackBar(
            backgroundColor: ShipperColors.success,
            content: Text(l10n.screenReauthSheetSuccessMessage),
          ),
        );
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

  void _handleSignOut() {
    FocusManager.instance.primaryFocus?.unfocus();
    Navigator.of(context).pop();
    unawaited(widget.sessionController.signOut());
    widget.onSignedOutNavigate();
  }

  @override
  void dispose() {
    _passwordFocusNode.removeListener(_onPasswordFocus);
    _passwordFocusNode.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final phoneDisplay = widget.sessionController.formattedRegisteredPhone;
    final resolvedValidation = FormValidators.resolveValidationError(
      l10n,
      _validationErrorKey,
    );
    final activeError = resolvedValidation ??
        (_serverNetworkOffline ? l10n.errorNetworkOffline : _serverErrorMessage);

    return PopScope(
      canPop: true,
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
                      l10n.screenReauthSheetTitle,
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Text(
                l10n.screenReauthSheetSubtitle,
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
                        l10n.screenReauthSheetPhoneLabel,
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
              const SizedBox(height: 14),
              TextField(
                controller: _passwordController,
                focusNode: _passwordFocusNode,
                obscureText: _obscurePassword,
                textInputAction: TextInputAction.done,
                onSubmitted: (_) => _isSubmitting ? null : _handleVerify(),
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
                onPressed: _isSubmitting ? null : _handleVerify,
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
          ),
        ),
      ),
    );
  }
}
