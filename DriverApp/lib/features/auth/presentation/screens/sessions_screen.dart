import 'dart:async';

import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/features/auth/data/driver_auth_repository.dart';
import 'package:driver_app/shared/widgets/system_message_dialog.dart';

/// Displays active authenticated sessions and allows revoking other devices.
class SessionsScreen extends StatefulWidget {
  const SessionsScreen({
    super.key,
    required this.localeController,
    required this.sessionController,
    this.authRepository,
  });

  final LocaleController localeController;
  final DriverSessionController sessionController;
  final DriverAuthRepository? authRepository;

  @override
  State<SessionsScreen> createState() => _SessionsScreenState();
}

class _SessionsScreenState extends State<SessionsScreen> {
  late final DriverAuthRepository _repo =
      widget.authRepository ?? DriverAuthRepository();

  List<DriverSessionItem> _sessions = const [];
  bool _loading = true;
  bool _busyAction = false;

  @override
  void initState() {
    super.initState();
    unawaited(_loadSessions());
  }

  Future<void> _loadSessions() async {
    final tokens = widget.sessionController.currentTokens;
    final token = tokens?.accessToken;
    if (token == null || token.isEmpty) {
      if (mounted) setState(() => _loading = false);
      return;
    }

    final res = await _repo.listSessions(
      accessToken: token,
      languageCode: widget.localeController.locale.languageCode,
      refreshToken: tokens?.refreshToken,
      deviceId: widget.sessionController.deviceId,
    );
    if (!mounted) return;
    setState(() => _loading = false);

    if (res is DriverAuthOk<List<DriverSessionItem>>) {
      setState(() => _sessions = res.value);
    } else if (res is DriverAuthFailure<List<DriverSessionItem>>) {
      if (res.isNetworkError) {
        await showDriverDataFetchErrorDialog(context);
      } else {
        await showDriverSystemErrorDialog(
          context,
          message: res.message,
          );
      }
    }
  }

  Future<void> _revoke(DriverSessionItem session) async {
    if (_busyAction) return;
    final token = widget.sessionController.currentTokens?.accessToken;
    if (token == null || token.isEmpty) return;

    setState(() => _busyAction = true);
    final res = await _repo.revokeSession(
      accessToken: token,
      tokenFamilyId: session.tokenFamilyId,
      languageCode: widget.localeController.locale.languageCode,
      deviceId: widget.sessionController.deviceId,
    );
    if (!mounted) return;
    setState(() => _busyAction = false);

    if (res is DriverAuthOk<void>) {
      setState(() {
        _sessions = _sessions
            .where((s) => s.tokenFamilyId != session.tokenFamilyId)
            .toList(growable: false);
      });
      await showDriverSuccessDialog(
        context,
        message: context.l10n.screenSessionsRevokeSuccess,
        buttonLabel: context.l10n.dialogAcknowledgeBtn,
      );
    } else if (res is DriverAuthFailure<void>) {
      if (res.isNetworkError) {
        await showDriverOfflineDialog(context);
      } else {
        await showDriverSystemErrorDialog(
          context,
          message: res.message,
          );
      }
    }
  }

  Future<void> _revokeOthers() async {
    final tokens = widget.sessionController.currentTokens;
    final token = tokens?.accessToken;
    if (token == null || token.isEmpty || _busyAction) return;

    setState(() => _busyAction = true);
    final res = await _repo.revokeOtherSessions(
      accessToken: token,
      languageCode: widget.localeController.locale.languageCode,
      refreshToken: tokens?.refreshToken,
      deviceId: widget.sessionController.deviceId,
    );
    if (!mounted) return;
    setState(() => _busyAction = false);

    if (res is DriverAuthOk<void>) {
      await showDriverSuccessDialog(
        context,
        message: context.l10n.screenSessionsRevokeOthersSuccess,
        buttonLabel: context.l10n.dialogAcknowledgeBtn,
      );
      if (!mounted) return;
      await _loadSessions();
    } else if (res is DriverAuthFailure<void>) {
      if (res.isNetworkError) {
        await showDriverOfflineDialog(context);
      } else {
        await showDriverSystemErrorDialog(context, message: res.message);
      }
    }
  }

  Future<void> _promptSetPrimary() async {
    if (_busyAction) return;
    widget.sessionController.setActiveWork(true);
    final l10n = context.l10n;
    final passwordCtrl = TextEditingController();
    final passwordFocus = FocusNode();
    String? inlineError;
    StateSetter? dialogSetState;
    passwordFocus.addListener(() {
      if (passwordFocus.hasFocus && inlineError != null) {
        dialogSetState?.call(() => inlineError = null);
      }
    });
    String? confirmedPassword;
    try {
      confirmedPassword = await showDialog<String>(
        context: context,
        builder: (dialogContext) {
          return StatefulBuilder(
            builder: (context, setDialogState) {
              dialogSetState = setDialogState;
              return AlertDialog(
                title: Text(l10n.screenSessionsSetPrimaryTitle),
                content: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      l10n.screenSessionsSetPrimarySubtitle,
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: passwordCtrl,
                      focusNode: passwordFocus,
                      obscureText: true,
                      onTap: () => setDialogState(() => inlineError = null),
                      decoration: InputDecoration(
                        labelText: l10n.screenChangePasswordCurrentLabel,
                        errorText: inlineError,
                      ),
                    ),
                  ],
                ),
                actions: [
                  TextButton(
                    onPressed: () => Navigator.of(dialogContext).pop(),
                    child: Text(l10n.screenVerifyDriverDateCancel),
                  ),
                  ElevatedButton(
                    onPressed: () {
                      final pwd = passwordCtrl.text;
                      if (pwd.trim().isEmpty) {
                        setDialogState(
                          () => inlineError = l10n.errorValidationPasswordRequired,
                        );
                        return;
                      }
                      Navigator.of(dialogContext).pop(pwd);
                    },
                    child: Text(l10n.screenVerifyDriverDateConfirm),
                  ),
                ],
              );
            },
          );
        },
      );
    } finally {
      widget.sessionController.setActiveWork(false);
      passwordFocus.dispose();
      passwordCtrl.dispose();
    }
    if (confirmedPassword == null || !mounted) return;

    final token = widget.sessionController.currentTokens?.accessToken;
    if (token == null || token.isEmpty) return;

    setState(() => _busyAction = true);
    final res = await _repo.setPrimaryDevice(
      accessToken: token,
      currentPassword: confirmedPassword,
      languageCode: widget.localeController.locale.languageCode,
      deviceId: widget.sessionController.deviceId,
    );
    if (!mounted) return;
    setState(() => _busyAction = false);

    if (res is DriverAuthOk<void>) {
      await showDriverSuccessDialog(
        context,
        message: l10n.screenSessionsSetPrimarySuccess,
        buttonLabel: l10n.dialogAcknowledgeBtn,
      );
      if (!mounted) return;
      await _loadSessions();
    } else if (res is DriverAuthFailure<void>) {
      if (res.isNetworkError) {
        await showDriverOfflineDialog(context);
      } else {
        await showDriverSystemErrorDialog(context, message: res.message);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final sem = Theme.of(context).extension<HamoulaDriverSemanticTheme>() ??
        HamoulaDriverSemanticTheme.light;
    return Scaffold(
      backgroundColor: sem.canvas,
      appBar: AppBar(title: Text(l10n.screenSessionsTitle)),
      body: SafeArea(
        child: _loading
            ? const Center(child: CircularProgressIndicator())
            : RefreshIndicator(
                color: sem.primary,
                onRefresh: _loadSessions,
                child: _sessions.isEmpty
                    ? ListView(
                        physics: const AlwaysScrollableScrollPhysics(),
                        padding: const EdgeInsetsDirectional.all(20),
                        children: [
                          const SizedBox(height: 120),
                          Center(
                            child: Text(
                              l10n.screenSessionsEmpty,
                              style: const TextStyle(
                                fontFamily: DriverTheme.fontFamily,
                                color: DriverColors.textSecondary,
                              ),
                            ),
                          ),
                        ],
                      )
                    : ListView.separated(
                        physics: const AlwaysScrollableScrollPhysics(),
                        padding: const EdgeInsetsDirectional.all(20),
                        itemCount: _sessions.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 12),
                        itemBuilder: (context, index) {
                      final item = _sessions[index];
                      return Container(
                        padding: const EdgeInsetsDirectional.all(14),
                        decoration: BoxDecoration(
                          color: DriverColors.surface,
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(
                            color: DriverColors.borderSubtle,
                            width: 1.2,
                          ),
                        ),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    item.deviceName.isNotEmpty
                                        ? item.deviceName
                                        : item.platform,
                                    style: const TextStyle(
                                      fontFamily: DriverTheme.fontFamily,
                                      fontSize: 14.5,
                                      fontWeight: FontWeight.w700,
                                      color: DriverColors.textPrimary,
                                    ),
                                  ),
                                  if (item.platform.isNotEmpty) ...[
                                    const SizedBox(height: 2),
                                    Text(
                                      item.platform,
                                      style: const TextStyle(
                                        fontFamily: DriverTheme.fontFamily,
                                        fontSize: 12,
                                        color: DriverColors.textSecondary,
                                      ),
                                    ),
                                  ],
                                ],
                              ),
                            ),
                            Flexible(
                              child: Wrap(
                                alignment: WrapAlignment.end,
                                spacing: 6,
                                runSpacing: 4,
                                crossAxisAlignment: WrapCrossAlignment.center,
                                children: [
                                if (item.isPrimaryDevice)
                                  Container(
                                    padding: const EdgeInsetsDirectional.symmetric(
                                      horizontal: 8,
                                      vertical: 4,
                                    ),
                                    decoration: BoxDecoration(
                                      color: DriverColors.orangeBadgeBg,
                                      borderRadius: BorderRadius.circular(8),
                                    ),
                                    child: Text(
                                      l10n.screenSessionsPrimaryBadge,
                                      style: const TextStyle(
                                        fontFamily: DriverTheme.fontFamily,
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w700,
                                        color: DriverColors.primary,
                                      ),
                                    ),
                                  ),
                                if (item.isCurrent)
                                  Text(
                                    l10n.screenSessionsCurrentBadge,
                                    style: const TextStyle(
                                      fontFamily: DriverTheme.fontFamily,
                                      fontSize: 12.5,
                                      fontWeight: FontWeight.w700,
                                      color: DriverColors.success,
                                    ),
                                  ),
                                if (item.isCurrent && !item.isPrimaryDevice)
                                  TextButton(
                                    onPressed: _busyAction ? null : _promptSetPrimary,
                                    child: Text(
                                      l10n.screenSessionsSetPrimaryBtn,
                                      style: const TextStyle(
                                        color: DriverColors.primary,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                  ),
                                if (!item.isCurrent && !item.isPrimaryDevice)
                                  TextButton(
                                    onPressed: _busyAction ? null : () => _revoke(item),
                                    child: Text(
                                      l10n.screenSessionsRevokeBtn,
                                      style: const TextStyle(
                                        color: DriverColors.error,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                  ),
                              ],
                              ),
                            ),
                          ],
                        ),
                      );
                    },
                  ),
              ),
      ),
      bottomNavigationBar: !_loading &&
              _sessions.any((s) => !s.isCurrent && !s.isPrimaryDevice)
          ? SafeArea(
              child: Padding(
                padding: const EdgeInsetsDirectional.fromSTEB(20, 8, 20, 16),
                child: OutlinedButton(
                  onPressed: _busyAction ? null : _revokeOthers,
                  style: OutlinedButton.styleFrom(
                    foregroundColor: DriverColors.error,
                    side: const BorderSide(color: DriverColors.error),
                    minimumSize: const Size(double.infinity, DriverSizes.ctaHeight),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(DriverRadii.button),
                    ),
                  ),
                  child: Text(l10n.screenSessionsRevokeOthersBtn),
                ),
              ),
            )
          : null,
    );
  }
}
