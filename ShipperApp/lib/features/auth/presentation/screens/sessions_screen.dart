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
import 'package:shipper_app/shared/widgets/system_message_dialog.dart';

/// Active sessions and primary-device management screen for ShipperApp.
class SessionsScreen extends StatefulWidget {
  const SessionsScreen({
    super.key,
    required this.localeController,
    required this.sessionController,
    required this.authRepository,
  });

  final LocaleController localeController;
  final ShipperSessionController sessionController;
  final AuthRepository authRepository;

  @override
  State<SessionsScreen> createState() => _SessionsScreenState();
}

class _SessionsScreenState extends State<SessionsScreen> {
  List<UserSessionItem> _sessions = const [];
  bool _loading = true;
  bool _mutating = false;

  @override
  void initState() {
    super.initState();
    _loadSessions();
  }

  Future<void> _loadSessions() async {
    setState(() => _loading = true);
    final result = await widget.authRepository.listSessions(
      languageCode: widget.localeController.locale.languageCode,
    );
    if (!mounted) return;
    switch (result) {
      case Ok<List<UserSessionItem>>(value: final items):
        setState(() {
          _sessions = items;
          _loading = false;
        });
      case final Failure<List<UserSessionItem>> failure:
        setState(() => _loading = false);
        if (failure.isNetworkError) {
          await showShipperDataFetchErrorDialog(context);
        } else {
          await showShipperSystemErrorDialog(
            context,
            message: resolveAuthFailureMessage(context.l10n, failure),
          );
        }
    }
  }

  Future<void> _revokeSession(String tokenFamilyId) async {
    if (_mutating) return;
    setState(() => _mutating = true);
    final result = await widget.authRepository.revokeSession(
      tokenFamilyId: tokenFamilyId,
      languageCode: widget.localeController.locale.languageCode,
    );
    if (!mounted) return;
    setState(() => _mutating = false);
    switch (result) {
      case Ok<void>():
        await showShipperSuccessDialog(
          context,
          message: context.l10n.screenSessionsRevokedSuccess,
          buttonLabel: context.l10n.dialogAcknowledgeBtn,
        );
        if (!mounted) return;
        _loadSessions();
      case final Failure<void> failure:
        if (failure.isNetworkError) {
          await showShipperOfflineDialog(context);
        } else {
          await showShipperSystemErrorDialog(
            context,
            message: resolveAuthFailureMessage(context.l10n, failure),
          );
        }
    }
  }

  Future<void> _revokeOthers() async {
    if (_mutating) return;
    setState(() => _mutating = true);
    final result = await widget.authRepository.revokeAllOtherSessions(
      languageCode: widget.localeController.locale.languageCode,
    );
    if (!mounted) return;
    setState(() => _mutating = false);
    switch (result) {
      case Ok<void>():
        await showShipperSuccessDialog(
          context,
          message: context.l10n.screenSessionsRevokeOthersSuccess,
          buttonLabel: context.l10n.dialogAcknowledgeBtn,
        );
        if (!mounted) return;
        _loadSessions();
      case final Failure<void> failure:
        if (failure.isNetworkError) {
          await showShipperOfflineDialog(context);
        } else {
          await showShipperSystemErrorDialog(
            context,
            message: resolveAuthFailureMessage(context.l10n, failure),
          );
        }
    }
  }

  Future<void> _showPromoteDialog() async {
    if (_mutating) return;
    FocusManager.instance.primaryFocus?.unfocus();
    widget.sessionController.setActiveWork(true);
    final passwordCtrl = TextEditingController();
    final passwordFocus = FocusNode();
    ValidationErrorKey? errorKey;
    bool obscurePassword = true;
    StateSetter? dialogSetState;
    passwordFocus.addListener(() {
      if (passwordFocus.hasFocus && errorKey != null) {
        dialogSetState?.call(() => errorKey = null);
      }
    });

    try {
      final confirmed = await showDialog<bool>(
        context: context,
        builder: (dialogCtx) {
          return StatefulBuilder(
            builder: (ctx, setDialogState) {
              dialogSetState = setDialogState;
              final l10n = ctx.l10n;
              final sem =
                  Theme.of(ctx).extension<HamoulaSemanticTheme>() ??
                  HamoulaSemanticTheme.light;
              final errText = FormValidators.resolveValidationError(l10n, errorKey);
              return PopScope(
                canPop: true,
                child: AlertDialog(
                  backgroundColor: sem.surface,
                  title: Text(l10n.screenSessionsPromoteTitle),
                  content: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(l10n.screenSessionsPromoteSubtitle),
                      const SizedBox(height: 12),
                      TextField(
                        controller: passwordCtrl,
                        focusNode: passwordFocus,
                        obscureText: obscurePassword,
                        textDirection: TextDirection.ltr,
                        textAlign: Directionality.of(ctx) == TextDirection.rtl
                            ? TextAlign.right
                            : TextAlign.left,
                        decoration: InputDecoration(
                          labelText: l10n.screenChangePasswordCurrentLabel,
                          errorText: errText,
                          suffixIcon: IconButton(
                            onPressed: () => setDialogState(
                              () => obscurePassword = !obscurePassword,
                            ),
                            icon: AppIcon(
                              obscurePassword
                                  ? AppIconName.eye
                                  : AppIconName.eyeOff,
                              size: AppIconSize.sm,
                              color: sem.textSecondary,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                  actions: [
                    TextButton(
                      onPressed: () => Navigator.of(ctx).pop(false),
                      child: Text(l10n.screenSessionsCancelBtn),
                    ),
                    ElevatedButton(
                      onPressed: () {
                        final key =
                            FormValidators.validatePassword(passwordCtrl.text);
                        if (key != null) {
                          setDialogState(() => errorKey = key);
                          return;
                        }
                        Navigator.of(ctx).pop(true);
                      },
                      child: Text(l10n.screenSessionsConfirmBtn),
                    ),
                  ],
                ),
              );
            },
          );
        },
      );

      if (confirmed == true && mounted) {
        setState(() => _mutating = true);
        final result = await widget.authRepository.setPrimaryDevice(
          currentPassword: passwordCtrl.text,
          deviceId: widget.sessionController.deviceId,
          languageCode: widget.localeController.locale.languageCode,
        );
        if (!mounted) return;
        setState(() => _mutating = false);
        switch (result) {
          case Ok<void>():
            await showShipperSuccessDialog(
              context,
              message: context.l10n.screenSessionsPromotedSuccess,
              buttonLabel: context.l10n.dialogAcknowledgeBtn,
            );
            if (!mounted) return;
            _loadSessions();
          case final Failure<void> failure:
            if (failure.isNetworkError) {
              await showShipperOfflineDialog(context);
            } else {
              await showShipperSystemErrorDialog(
                context,
                message: resolveAuthFailureMessage(context.l10n, failure),
              );
            }
        }
      }
    } finally {
      widget.sessionController.setActiveWork(false);
      passwordFocus.dispose();
      passwordCtrl.dispose();
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    final errorColor = Theme.of(context).colorScheme.error;
    final onPrimary = Theme.of(context).colorScheme.onPrimary;
    final currentIsPrimary =
        _sessions.any((s) => s.isCurrentSession && s.isPrimaryDevice);
    final hasSecondary =
        _sessions.any((s) => !s.isPrimaryDevice && !s.isCurrentSession);

    return PopScope(
      canPop: true,
      child: Scaffold(
        backgroundColor: sem.canvas,
        appBar: AppBar(
          backgroundColor: sem.surface,
          elevation: 0,
          leading: IconButton(
            onPressed: () {
              if (context.canPop()) {
                context.pop();
              } else {
                context.go('/home');
              }
            },
            icon: AppIcon(
              AppIconName.arrowBack,
              size: AppIconSize.md,
              color: sem.textPrimary,
              matchTextDirection: true,
            ),
          ),
          title: Text(
            l10n.screenSessionsTitle,
            style: TextStyle(
              fontWeight: FontWeight.w800,
              color: sem.textPrimary,
            ),
          ),
        ),
        body: SafeArea(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : RefreshIndicator(
                  onRefresh: _loadSessions,
                  child: ListView(
                    padding: const EdgeInsetsDirectional.all(20),
                    children: [
                      Text(
                        l10n.screenSessionsSubtitle,
                        style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                              color: sem.textSecondary,
                            ),
                      ),
                      const SizedBox(height: 14),
                      if (!currentIsPrimary && _sessions.isNotEmpty) ...[
                        OutlinedButton(
                          onPressed: _mutating ? null : _showPromoteDialog,
                          style: OutlinedButton.styleFrom(
                            foregroundColor: sem.primary,
                            side: BorderSide(color: sem.primary),
                          ),
                          child: Text(l10n.screenSessionsPromoteBtn),
                        ),
                        const SizedBox(height: 8),
                      ],
                      if (hasSecondary) ...[
                        ElevatedButton(
                          onPressed: _mutating ? null : _revokeOthers,
                          style: ElevatedButton.styleFrom(
                            backgroundColor: errorColor,
                            foregroundColor: onPrimary,
                          ),
                          child: Text(l10n.screenSessionsRevokeOthersBtn),
                        ),
                        const SizedBox(height: 12),
                      ],
                      if (_sessions.isEmpty)
                        Center(
                          child: Padding(
                            padding: const EdgeInsetsDirectional.only(top: 40),
                            child: Text(l10n.screenSessionsEmpty),
                          ),
                        )
                      else
                        ..._sessions.map((s) {
                          return Container(
                            margin: const EdgeInsetsDirectional.only(bottom: 12),
                            padding: const EdgeInsetsDirectional.all(16),
                            decoration: BoxDecoration(
                              color: sem.surface,
                              borderRadius: BorderRadius.circular(14),
                              border: Border.all(
                                color: sem.borderSubtle,
                              ),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                Wrap(
                                  spacing: 8,
                                  runSpacing: 6,
                                  children: [
                                    Text(
                                      '${s.clientPlatform} • ${s.deviceId ?? '—'}',
                                      style: TextStyle(
                                        fontWeight: FontWeight.w700,
                                        color: sem.textPrimary,
                                      ),
                                    ),
                                    Container(
                                      padding: const EdgeInsetsDirectional.symmetric(
                                        horizontal: 10,
                                        vertical: 3,
                                      ),
                                      decoration: BoxDecoration(
                                        color: s.isPrimaryDevice
                                            ? sem.primary
                                            : sem.surfaceSubtle,
                                        borderRadius: BorderRadius.circular(999),
                                      ),
                                      child: Text(
                                        s.isPrimaryDevice
                                            ? l10n.screenSessionsPrimaryBadge
                                            : l10n.screenSessionsSecondaryBadge,
                                        style: TextStyle(
                                          fontSize: 11,
                                          fontWeight: FontWeight.w700,
                                          color: s.isPrimaryDevice
                                              ? onPrimary
                                              : sem.textPrimary,
                                        ),
                                      ),
                                    ),
                                    if (s.isCurrentSession)
                                      Container(
                                        padding:
                                            const EdgeInsetsDirectional.symmetric(
                                          horizontal: 10,
                                          vertical: 3,
                                        ),
                                        decoration: BoxDecoration(
                                          color: sem.successBg,
                                          borderRadius:
                                              BorderRadius.circular(999),
                                        ),
                                        child: Text(
                                          l10n.screenSessionsCurrentBadge,
                                          style: TextStyle(
                                            fontSize: 11,
                                            fontWeight: FontWeight.w700,
                                            color: sem.success,
                                          ),
                                        ),
                                      ),
                                  ],
                                ),
                                const SizedBox(height: 8),
                                Directionality(
                                  textDirection: TextDirection.ltr,
                                  child: Text(
                                    'IP: ${s.clientIp ?? '—'}',
                                    textAlign:
                                        Directionality.of(context) ==
                                                TextDirection.rtl
                                            ? TextAlign.right
                                            : TextAlign.left,
                                    style: TextStyle(
                                      fontSize: 12,
                                      color: sem.textSecondary,
                                    ),
                                  ),
                                ),
                                if (!s.isCurrentSession && !s.isPrimaryDevice) ...[
                                  const SizedBox(height: 10),
                                  Align(
                                    alignment: AlignmentDirectional.centerEnd,
                                    child: TextButton(
                                      onPressed: _mutating
                                          ? null
                                          : () => _revokeSession(s.tokenFamilyId),
                                      style: TextButton.styleFrom(
                                        foregroundColor: errorColor,
                                      ),
                                      child: Text(l10n.screenSessionsRevokeBtn),
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          );
                        }),
                    ],
                  ),
                ),
        ),
      ),
    );
  }
}
