import 'dart:async';

import 'package:intl/intl.dart';
import 'package:material_ui/material_ui.dart';

import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/network/auth_http_client.dart';
import 'package:driver_app/core/realtime/portal_realtime_service.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/features/auth/data/driver_auth_repository.dart';
import 'package:driver_app/l10n/generated/app_localizations.dart';
import 'package:driver_app/shared/widgets/system_message_dialog.dart';

/// Displays the user's trusted devices («إدارة الأجهزة») and supports promoting,
/// removing secondary devices, and signing out of other devices.
class ManageDevicesScreen extends StatefulWidget {
  const ManageDevicesScreen({
    super.key,
    required this.localeController,
    required this.sessionController,
    this.httpClient,
    this.realtimeService,
    this.authRepository,
  });

  final LocaleController localeController;
  final DriverSessionController sessionController;
  final AuthHttpClient? httpClient;
  final PortalRealtimeService? realtimeService;
  final DriverAuthRepository? authRepository;

  @override
  State<ManageDevicesScreen> createState() => _ManageDevicesScreenState();
}

class _ManageDevicesScreenState extends State<ManageDevicesScreen> {
  AuthHttpClient? _ownedHttpClient;
  late final DriverAuthRepository _repo = widget.authRepository ??
      DriverAuthRepository(
        client: widget.httpClient ??
            (_ownedHttpClient = AuthHttpClient(
              tokenDelegate: widget.sessionController,
              languageCodeProvider: () =>
                  widget.localeController.locale.languageCode,
            )),
      );

  AppLifecycleListener? _lifecycleListener;
  StreamSubscription<PortalSystemEvent>? _realtimeSub;
  List<DriverTrustedDevice> _devices = const [];
  bool _loading = true;
  bool _busyAction = false;

  @override
  void initState() {
    super.initState();
    _lifecycleListener = AppLifecycleListener(
      onResume: () => unawaited(_loadDevices(silent: true)),
    );
    _realtimeSub = widget.realtimeService?.events.listen((event) {
      final type = event.normalizedType;
      if (type == 'PRIMARYDEVICECHANGED' ||
          type == 'PRIMARY_DEVICE_CHANGED' ||
          type == 'DEVICEUNTRUSTED' ||
          type == 'DEVICE_UNTRUSTED') {
        unawaited(_loadDevices(silent: true));
      }
    });
    unawaited(_loadDevices());
  }

  @override
  void dispose() {
    _lifecycleListener?.dispose();
    unawaited(_realtimeSub?.cancel() ?? Future<void>.value());
    _ownedHttpClient?.close();
    super.dispose();
  }

  Future<void> _loadDevices({bool silent = false}) async {
    if (widget.sessionController.currentTokens == null &&
        widget.authRepository == null) {
      if (mounted && !silent) setState(() => _loading = false);
      return;
    }

    final res = await _repo.listTrustedDevices(
      accessToken: widget.sessionController.currentTokens?.accessToken ?? '',
      languageCode: widget.localeController.locale.languageCode,
      deviceId: widget.sessionController.deviceId,
    );
    if (!mounted) return;
    if (!silent) {
      setState(() => _loading = false);
    }

    if (res is DriverAuthOk<List<DriverTrustedDevice>>) {
      final sorted = List<DriverTrustedDevice>.of(res.value)
        ..sort(_compareDevices);
      setState(() => _devices = sorted);
    } else if (!silent && res is DriverAuthFailure<List<DriverTrustedDevice>>) {
      if (res.code == 'reauth.required') return;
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

  static int _compareDevices(DriverTrustedDevice a, DriverTrustedDevice b) {
    int rank(DriverTrustedDevice d) {
      if (d.isPrimary && d.isCurrentDevice) return 0;
      if (d.isPrimary) return 1;
      if (d.isCurrentDevice) return 2;
      return 3;
    }

    final rankDiff = rank(a).compareTo(rank(b));
    if (rankDiff != 0) return rankDiff;

    final aTime = a.lastLoginAt ?? a.firstTrustedAt;
    final bTime = b.lastLoginAt ?? b.firstTrustedAt;
    if (aTime != null && bTime != null) return bTime.compareTo(aTime);
    if (aTime != null) return -1;
    if (bTime != null) return 1;
    return 0;
  }

  Future<void> _removeDevice(DriverTrustedDevice device) async {
    if (_busyAction || device.isPrimary) return;
    final l10n = context.l10n;
    final password = await _promptCurrentPassword(
      title: l10n.screenDevicesRemoveTitle,
      subtitle: l10n.screenDevicesRemoveSubtitle,
      confirmLabel: l10n.screenSessionsRevokeBtn,
      isDestructive: true,
    );
    if (password == null || !mounted) return;

    setState(() => _busyAction = true);
    final res = await _repo.removeTrustedDevice(
      accessToken: widget.sessionController.currentTokens?.accessToken ?? '',
      deviceRecordId: device.deviceRecordId,
      currentPassword: password,
      languageCode: widget.localeController.locale.languageCode,
      deviceId: widget.sessionController.deviceId,
    );
    if (!mounted) return;
    setState(() => _busyAction = false);

    if (res is DriverAuthOk<void>) {
      setState(() {
        _devices = _devices
            .where((d) => d.deviceRecordId != device.deviceRecordId)
            .toList(growable: false);
      });
      await showDriverSuccessDialog(
        context,
        message: l10n.screenSessionsRevokeSuccess,
        buttonLabel: l10n.dialogAcknowledgeBtn,
      );
    } else if (res is DriverAuthFailure<void>) {
      if (res.code == 'reauth.required') return;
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

  Future<void> _logoutOtherDevices() async {
    if (_busyAction) return;

    setState(() => _busyAction = true);
    final res = await _repo.logoutOtherDevices(
      accessToken: widget.sessionController.currentTokens?.accessToken ?? '',
      languageCode: widget.localeController.locale.languageCode,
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
      await _loadDevices();
    } else if (res is DriverAuthFailure<void>) {
      if (res.code == 'reauth.required') return;
      if (res.isNetworkError) {
        await showDriverOfflineDialog(context);
      } else {
        await showDriverSystemErrorDialog(context, message: res.message);
      }
    }
  }

  Future<void> _promotePrimary(DriverTrustedDevice device) async {
    if (_busyAction || device.isPrimary || !device.isCurrentDevice) return;
    final l10n = context.l10n;
    final password = await _promptCurrentPassword(
      title: l10n.screenSessionsSetPrimaryTitle,
      subtitle: l10n.screenSessionsSetPrimarySubtitle,
      confirmLabel: l10n.screenVerifyDriverDateConfirm,
      isDestructive: false,
    );
    if (password == null || !mounted) return;

    setState(() => _busyAction = true);
    final res = await _repo.promotePrimaryDevice(
      accessToken: widget.sessionController.currentTokens?.accessToken ?? '',
      deviceRecordId: device.deviceRecordId,
      currentPassword: password,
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
      await _loadDevices();
    } else if (res is DriverAuthFailure<void>) {
      if (res.code == 'reauth.required') return;
      if (res.isNetworkError) {
        await showDriverOfflineDialog(context);
      } else {
        await showDriverSystemErrorDialog(context, message: res.message);
      }
    }
  }

  Future<String?> _promptCurrentPassword({
    required String title,
    required String subtitle,
    required String confirmLabel,
    required bool isDestructive,
  }) async {
    widget.sessionController.setActiveWork(true);
    try {
      return await showDialog<String>(
        context: context,
        builder: (_) => _PasswordConfirmDialog(
          title: title,
          subtitle: subtitle,
          confirmLabel: confirmLabel,
          isDestructive: isDestructive,
        ),
      );
    } finally {
      widget.sessionController.setActiveWork(false);
    }
  }

  String _localizedPlatform(AppLocalizations l10n, String clientPlatform) {
    return switch (clientPlatform.trim().toUpperCase()) {
      'MOBILE_ANDROID' => l10n.screenDevicesPlatformAndroid,
      'MOBILE_IOS' => l10n.screenDevicesPlatformIos,
      'WEB' => l10n.screenDevicesPlatformWeb,
      _ => l10n.screenDevicesPlatformUnknown,
    };
  }

  String? _formatLastLogin(AppLocalizations l10n, DateTime? lastLoginAt) {
    if (lastLoginAt == null) return null;
    final formatted = DateFormat('dd/MM/yyyy (HH:mm)').format(lastLoginAt.toLocal());
    return l10n.screenDevicesLastLoginLabel(formatted);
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
            ? Center(
                child: CircularProgressIndicator(color: sem.primary),
              )
            : RefreshIndicator(
                color: sem.primary,
                onRefresh: _loadDevices,
                child: _devices.isEmpty
                    ? ListView(
                        physics: const AlwaysScrollableScrollPhysics(),
                        padding: const EdgeInsetsDirectional.all(20),
                        children: [
                          const SizedBox(height: 120),
                          Center(
                            child: Text(
                              l10n.screenSessionsEmpty,
                              style: TextStyle(
                                fontFamily: DriverTheme.fontFamily,
                                color: sem.textSecondary,
                              ),
                            ),
                          ),
                        ],
                      )
                    : ListView.separated(
                        physics: const AlwaysScrollableScrollPhysics(),
                        padding: const EdgeInsetsDirectional.all(20),
                        itemCount: _devices.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 12),
                        itemBuilder: (context, index) {
                          final device = _devices[index];
                          final platformLabel = _localizedPlatform(
                            l10n,
                            device.clientPlatform,
                          );
                          final displayName = device.deviceName.trim().isNotEmpty
                              ? device.deviceName.trim()
                              : platformLabel;
                          final lastLoginText = _formatLastLogin(
                            l10n,
                            device.lastLoginAt,
                          );

                          return Container(
                            padding: const EdgeInsetsDirectional.all(16),
                            decoration: BoxDecoration(
                              color: sem.surface,
                              borderRadius: BorderRadius.circular(14),
                              border: Border.all(color: sem.borderSubtle),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                if (device.isPrimary ||
                                    device.isCurrentDevice ||
                                    !device.isPrimary) ...[
                                  Row(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.center,
                                    children: [
                                      Expanded(
                                        child: Wrap(
                                          spacing: 8,
                                          runSpacing: 6,
                                          children: [
                                            if (device.isPrimary)
                                              _DeviceBadge(
                                                label: l10n
                                                    .screenSessionsPrimaryBadge,
                                                backgroundColor: sem.dangerBg,
                                                textColor: sem.danger,
                                              ),
                                            if (device.isCurrentDevice)
                                              _DeviceBadge(
                                                label: l10n
                                                    .screenSessionsCurrentBadge,
                                                backgroundColor: sem.dangerBg,
                                                textColor: sem.danger,
                                              ),
                                          ],
                                        ),
                                      ),
                                      if (!device.isPrimary)
                                        PopupMenuButton<String>(
                                          key: ValueKey(
                                            'device-menu-${device.deviceRecordId}',
                                          ),
                                          enabled: !_busyAction,
                                          padding: EdgeInsets.zero,
                                          constraints: const BoxConstraints(
                                            minWidth: 32,
                                            minHeight: 32,
                                          ),
                                          icon: Icon(
                                            Icons.more_vert,
                                            size: 20,
                                            color: sem.textSecondary,
                                          ),
                                          onSelected: (value) {
                                            if (value == 'promote') {
                                              _promotePrimary(device);
                                            } else if (value == 'remove') {
                                              _removeDevice(device);
                                            }
                                          },
                                          itemBuilder: (context) => [
                                            if (device.isCurrentDevice)
                                              PopupMenuItem<String>(
                                                value: 'promote',
                                                child: Text(
                                                  l10n.screenSessionsSetPrimaryBtn,
                                                  style: TextStyle(
                                                    fontFamily:
                                                        DriverTheme.fontFamily,
                                                  ),
                                                ),
                                              ),
                                            PopupMenuItem<String>(
                                              value: 'remove',
                                              child: Text(
                                                l10n.screenSessionsRevokeBtn,
                                                style: TextStyle(
                                                  fontFamily:
                                                      DriverTheme.fontFamily,
                                                  color: sem.danger,
                                                ),
                                              ),
                                            ),
                                          ],
                                        ),
                                    ],
                                  ),
                                  const SizedBox(height: 8),
                                ],
                                Row(
                                  crossAxisAlignment: CrossAxisAlignment.center,
                                  children: [
                                    Expanded(
                                      child: Text(
                                        displayName,
                                        style: TextStyle(
                                          fontFamily: DriverTheme.fontFamily,
                                          fontSize: 15.5,
                                          fontWeight: FontWeight.w800,
                                          color: sem.textPrimary,
                                        ),
                                      ),
                                    ),
                                    if (device.hasActiveSession) ...[
                                      const SizedBox(width: 8),
                                      Text(
                                        l10n.screenSessionsActiveBadge,
                                        style: TextStyle(
                                          fontFamily: DriverTheme.fontFamily,
                                          fontSize: 13.5,
                                          fontWeight: FontWeight.w700,
                                          color: sem.success,
                                        ),
                                      ),
                                    ],
                                  ],
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  platformLabel,
                                  style: TextStyle(
                                    fontFamily: DriverTheme.fontFamily,
                                    fontSize: 13,
                                    color: sem.textSecondary,
                                  ),
                                ),
                                if (lastLoginText != null) ...[
                                  const SizedBox(height: 4),
                                  Text(
                                    lastLoginText,
                                    style: TextStyle(
                                      fontFamily: DriverTheme.fontFamily,
                                      fontSize: 12.5,
                                      color: sem.textMuted,
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          );
                        },
                      ),
              ),
      ),
      bottomNavigationBar: !_loading && _devices.length > 1
          ? SafeArea(
              child: Padding(
                padding: const EdgeInsetsDirectional.fromSTEB(20, 8, 20, 16),
                child: OutlinedButton(
                  onPressed: _busyAction ? null : _logoutOtherDevices,
                  style: OutlinedButton.styleFrom(
                    foregroundColor: sem.danger,
                    side: BorderSide(color: sem.danger),
                    minimumSize:
                        const Size(double.infinity, DriverSizes.ctaHeight),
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

class _PasswordConfirmDialog extends StatefulWidget {
  const _PasswordConfirmDialog({
    required this.title,
    required this.subtitle,
    required this.confirmLabel,
    required this.isDestructive,
  });

  final String title;
  final String subtitle;
  final String confirmLabel;
  final bool isDestructive;

  @override
  State<_PasswordConfirmDialog> createState() => _PasswordConfirmDialogState();
}

class _PasswordConfirmDialogState extends State<_PasswordConfirmDialog> {
  final TextEditingController _passwordCtrl = TextEditingController();
  final FocusNode _passwordFocus = FocusNode();
  String? _inlineError;

  @override
  void initState() {
    super.initState();
    _passwordFocus.addListener(_onFocusChange);
  }

  void _onFocusChange() {
    if (_passwordFocus.hasFocus && _inlineError != null) {
      setState(() => _inlineError = null);
    }
  }

  @override
  void dispose() {
    _passwordFocus.removeListener(_onFocusChange);
    _passwordFocus.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final sem = Theme.of(context).extension<HamoulaDriverSemanticTheme>() ??
        HamoulaDriverSemanticTheme.light;
    return AlertDialog(
      backgroundColor: sem.surface,
      title: Text(
        widget.title,
        style: TextStyle(
          fontFamily: DriverTheme.fontFamily,
          color: sem.textPrimary,
          fontWeight: FontWeight.w700,
        ),
      ),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              widget.subtitle,
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    color: sem.textSecondary,
                  ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _passwordCtrl,
              focusNode: _passwordFocus,
              obscureText: true,
              onTap: () {
                if (_inlineError != null) {
                  setState(() => _inlineError = null);
                }
              },
              decoration: InputDecoration(
                labelText: l10n.screenChangePasswordCurrentLabel,
                errorText: _inlineError,
              ),
            ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: Text(l10n.screenVerifyDriverDateCancel),
        ),
        ElevatedButton(
          style: widget.isDestructive
              ? ElevatedButton.styleFrom(
                  backgroundColor: sem.danger,
                  foregroundColor: sem.surface,
                )
              : null,
          onPressed: () {
            final pwd = _passwordCtrl.text;
            if (pwd.trim().isEmpty) {
              setState(
                () => _inlineError = l10n.errorValidationPasswordRequired,
              );
              return;
            }
            Navigator.of(context).pop(pwd);
          },
          child: Text(widget.confirmLabel),
        ),
      ],
    );
  }
}

class _DeviceBadge extends StatelessWidget {
  const _DeviceBadge({
    required this.label,
    required this.backgroundColor,
    required this.textColor,
  });

  final String label;
  final Color backgroundColor;
  final Color textColor;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: 8,
        vertical: 4,
      ),
      decoration: BoxDecoration(
        color: backgroundColor,
        borderRadius: BorderRadius.circular(DriverRadii.badge),
      ),
      child: Text(
        label,
        style: TextStyle(
          fontFamily: DriverTheme.fontFamily,
          fontSize: 11.5,
          fontWeight: FontWeight.w700,
          color: textColor,
        ),
      ),
    );
  }
}
