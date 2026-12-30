import 'dart:async';

import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart' show DateFormat;
import 'package:material_ui/material_ui.dart';

import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/l10n/locale_controller.dart';
import 'package:shipper_app/core/realtime/portal_realtime_service.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/core/utils/command.dart';
import 'package:shipper_app/core/validation/form_validators.dart';
import 'package:shipper_app/features/auth/data/auth_repository.dart';
import 'package:shipper_app/l10n/generated/app_localizations.dart';
import 'package:shipper_app/shared/widgets/system_message_dialog.dart';

/// Trusted device management screen («إدارة الأجهزة») for ShipperApp.
class ManageDevicesScreen extends StatefulWidget {
  const ManageDevicesScreen({
    super.key,
    required this.localeController,
    required this.sessionController,
    required this.authRepository,
    this.realtimeService,
  });

  final LocaleController localeController;
  final ShipperSessionController sessionController;
  final AuthRepository authRepository;
  final PortalRealtimeService? realtimeService;

  @override
  State<ManageDevicesScreen> createState() => _ManageDevicesScreenState();
}

class _ManageDevicesScreenState extends State<ManageDevicesScreen> {
  List<UserTrustedDevice> _devices = const [];
  bool _loading = true;
  bool _mutating = false;
  late final AppLifecycleListener _lifecycleListener;
  StreamSubscription<SystemEventEnvelope>? _realtimeSub;

  @override
  void initState() {
    super.initState();
    _lifecycleListener = AppLifecycleListener(
      onResume: () => unawaited(_loadDevices(silent: true)),
    );
    _realtimeSub = widget.realtimeService?.events.listen((event) {
      if (event.eventType == 'PrimaryDeviceChanged' ||
          event.eventType == 'DeviceUntrusted' ||
          event.eventType == 'DeviceRemoved' ||
          event.eventType == 'DeviceRevoked') {
        unawaited(_loadDevices(silent: true));
      }
    });
    _loadDevices();
  }

  @override
  void dispose() {
    _realtimeSub?.cancel();
    _lifecycleListener.dispose();
    super.dispose();
  }

  List<UserTrustedDevice> _sortDevices(List<UserTrustedDevice> items) {
    int rank(UserTrustedDevice d) {
      if (d.isPrimary && d.isCurrentDevice) return 0;
      if (d.isPrimary) return 1;
      if (d.isCurrentDevice) return 2;
      return 3;
    }

    final sorted = List<UserTrustedDevice>.of(items);
    sorted.sort((a, b) {
      final rankCmp = rank(a).compareTo(rank(b));
      if (rankCmp != 0) return rankCmp;
      final aTime = a.lastLoginAt ?? a.firstTrustedAt;
      final bTime = b.lastLoginAt ?? b.firstTrustedAt;
      return bTime.compareTo(aTime);
    });
    return sorted;
  }

  Future<void> _loadDevices({bool silent = false}) async {
    if (!silent) {
      setState(() => _loading = true);
    }
    final result = await widget.authRepository.listDevices(
      languageCode: widget.localeController.locale.languageCode,
    );
    if (!mounted) return;
    switch (result) {
      case Ok<List<UserTrustedDevice>>(value: final items):
        setState(() {
          _devices = _sortDevices(items);
          _loading = false;
        });
      case final Failure<List<UserTrustedDevice>> failure:
        if (!silent) {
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
  }

  Future<void> _logoutOtherDevices() async {
    if (_mutating) return;
    setState(() => _mutating = true);
    final result = await widget.authRepository.logoutOtherDevices(
      languageCode: widget.localeController.locale.languageCode,
    );
    if (!mounted) return;
    setState(() => _mutating = false);
    switch (result) {
      case Ok<void>():
        await showShipperSuccessDialog(
          context,
          message: context.l10n.screenSessionsLogoutOthersSuccess,
          buttonLabel: context.l10n.dialogAcknowledgeBtn,
        );
        if (!mounted) return;
        _loadDevices();
      case final Failure<void> failure:
        await _handleMutationFailure(failure);
    }
  }

  Future<void> _promotePrimaryDevice(UserTrustedDevice device) async {
    final l10n = context.l10n;
    final password = await _promptCurrentPasswordDialog(
      title: l10n.screenSessionsPromoteTitle,
      subtitle: l10n.screenSessionsPromoteSubtitle,
    );
    if (password == null || !mounted) return;

    setState(() => _mutating = true);
    final result = await widget.authRepository.promotePrimaryDevice(
      deviceRecordId: device.deviceRecordId,
      currentPassword: password,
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
        _loadDevices();
      case final Failure<void> failure:
        await _handleMutationFailure(failure);
    }
  }

  Future<void> _removeDevice(UserTrustedDevice device) async {
    final l10n = context.l10n;
    final password = await _promptCurrentPasswordDialog(
      title: l10n.screenSessionsRemoveTitle,
      subtitle: l10n.screenSessionsRemoveSubtitle,
    );
    if (password == null || !mounted) return;

    setState(() => _mutating = true);
    final result = await widget.authRepository.removeDevice(
      deviceRecordId: device.deviceRecordId,
      currentPassword: password,
      languageCode: widget.localeController.locale.languageCode,
    );
    if (!mounted) return;
    setState(() => _mutating = false);
    switch (result) {
      case Ok<void>():
        await showShipperSuccessDialog(
          context,
          message: context.l10n.screenSessionsRemovedSuccess,
          buttonLabel: context.l10n.dialogAcknowledgeBtn,
        );
        if (!mounted) return;
        _loadDevices();
      case final Failure<void> failure:
        await _handleMutationFailure(failure);
    }
  }

  Future<void> _handleMutationFailure(Failure<void> failure) async {
    if (failure.isNetworkError) {
      await showShipperOfflineDialog(context);
    } else {
      await showShipperSystemErrorDialog(
        context,
        message: resolveAuthFailureMessage(context.l10n, failure),
      );
    }
  }

  Future<String?> _promptCurrentPasswordDialog({
    required String title,
    required String subtitle,
  }) async {
    if (_mutating) return null;
    FocusManager.instance.primaryFocus?.unfocus();
    widget.sessionController.setActiveWork(true);
    try {
      return await showDialog<String>(
        context: context,
        builder: (_) => _PasswordConfirmDialog(
          title: title,
          subtitle: subtitle,
        ),
      );
    } finally {
      widget.sessionController.setActiveWork(false);
    }
  }

  String _localizedPlatform(AppLocalizations l10n, String clientPlatform) {
    final normalized = clientPlatform.trim().toUpperCase();
    if (normalized.contains('ANDROID')) {
      return l10n.screenSessionsPlatformAndroid;
    }
    if (normalized.contains('IOS')) {
      return l10n.screenSessionsPlatformIos;
    }
    if (normalized.contains('WEB')) {
      return l10n.screenSessionsPlatformWeb;
    }
    return l10n.screenSessionsPlatformOther;
  }

  String _displayDeviceTitle(
    AppLocalizations l10n,
    UserTrustedDevice device,
  ) {
    final name = device.deviceName.trim();
    if (name.isNotEmpty) return name;
    final model = (device.deviceModel ?? '').trim();
    if (model.isNotEmpty) return model;
    return _localizedPlatform(l10n, device.clientPlatform);
  }

  String _formatLastLogin(UserTrustedDevice device) {
    final dt = device.lastLoginAt?.toLocal();
    if (dt == null) return '—';
    return DateFormat('dd/MM/yyyy (HH:mm)').format(dt);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    final errorColor = Theme.of(context).colorScheme.error;
    final onPrimary = Theme.of(context).colorScheme.onPrimary;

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
                  onRefresh: _loadDevices,
                  child: ListView(
                    padding: const EdgeInsetsDirectional.all(20),
                    children: [
                      if (_devices.length > 1) ...[
                        ElevatedButton(
                          onPressed: _mutating ? null : _logoutOtherDevices,
                          style: ElevatedButton.styleFrom(
                            backgroundColor: errorColor,
                            foregroundColor: onPrimary,
                          ),
                          child: Text(l10n.screenSessionsLogoutOthersBtn),
                        ),
                        const SizedBox(height: 14),
                      ],
                      if (_devices.isEmpty)
                        Center(
                          child: Padding(
                            padding: const EdgeInsetsDirectional.only(top: 40),
                            child: Text(l10n.screenSessionsEmpty),
                          ),
                        )
                      else
                        ..._devices.map((device) {
                          final platformLabel = _localizedPlatform(
                            l10n,
                            device.clientPlatform,
                          );
                          final showPromote =
                              device.isCurrentDevice && !device.isPrimary;
                          final showRemove = !device.isPrimary;

                          return Container(
                            margin: const EdgeInsetsDirectional.only(bottom: 12),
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
                                    showPromote ||
                                    showRemove) ...[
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
                                                    .screenSessionsCurrentDeviceBadge,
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
                                          enabled: !_mutating,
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
                                              _promotePrimaryDevice(device);
                                            } else if (value == 'remove') {
                                              _removeDevice(device);
                                            }
                                          },
                                          itemBuilder: (context) => [
                                            if (showPromote)
                                              PopupMenuItem<String>(
                                                value: 'promote',
                                                child: Text(
                                                  l10n.screenSessionsPromoteBtn,
                                                ),
                                              ),
                                            if (showRemove)
                                              PopupMenuItem<String>(
                                                value: 'remove',
                                                child: Text(
                                                  l10n.screenSessionsRemoveBtn,
                                                  style: TextStyle(
                                                    color: errorColor,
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
                                        _displayDeviceTitle(l10n, device),
                                        style: TextStyle(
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
                                    fontSize: 13,
                                    color: sem.textSecondary,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  '${l10n.screenSessionsLastLoginLabel} ${_formatLastLogin(device)}',
                                  style: TextStyle(
                                    fontSize: 12.5,
                                    color: sem.textMuted,
                                  ),
                                ),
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
        horizontal: 10,
        vertical: 4,
      ),
      decoration: BoxDecoration(
        color: backgroundColor,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        label,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w700,
          color: textColor,
        ),
      ),
    );
  }
}

class _PasswordConfirmDialog extends StatefulWidget {
  const _PasswordConfirmDialog({
    required this.title,
    required this.subtitle,
  });

  final String title;
  final String subtitle;

  @override
  State<_PasswordConfirmDialog> createState() => _PasswordConfirmDialogState();
}

class _PasswordConfirmDialogState extends State<_PasswordConfirmDialog> {
  final TextEditingController _passwordCtrl = TextEditingController();
  final FocusNode _passwordFocus = FocusNode();
  ValidationErrorKey? _errorKey;
  bool _obscurePassword = true;

  @override
  void initState() {
    super.initState();
    _passwordFocus.addListener(_onFocusChanged);
  }

  void _onFocusChanged() {
    if (_passwordFocus.hasFocus && _errorKey != null) {
      setState(() => _errorKey = null);
    }
  }

  @override
  void dispose() {
    _passwordFocus
      ..removeListener(_onFocusChanged)
      ..dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    final errText = FormValidators.resolveValidationError(l10n, _errorKey);
    return PopScope(
      canPop: true,
      child: AlertDialog(
        backgroundColor: sem.surface,
        title: Text(widget.title),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(widget.subtitle),
            const SizedBox(height: 12),
            TextField(
              controller: _passwordCtrl,
              focusNode: _passwordFocus,
              obscureText: _obscurePassword,
              textDirection: TextDirection.ltr,
              textAlign: Directionality.of(context) == TextDirection.rtl
                  ? TextAlign.right
                  : TextAlign.left,
              decoration: InputDecoration(
                labelText: l10n.screenChangePasswordCurrentLabel,
                errorText: errText,
                suffixIcon: IconButton(
                  onPressed: () =>
                      setState(() => _obscurePassword = !_obscurePassword),
                  icon: AppIcon(
                    _obscurePassword ? AppIconName.eye : AppIconName.eyeOff,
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
            onPressed: () => Navigator.of(context).pop(null),
            child: Text(l10n.screenSessionsCancelBtn),
          ),
          ElevatedButton(
            onPressed: () {
              final key = FormValidators.validatePassword(_passwordCtrl.text);
              if (key != null) {
                setState(() => _errorKey = key);
                return;
              }
              Navigator.of(context).pop(_passwordCtrl.text);
            },
            child: Text(l10n.screenSessionsConfirmBtn),
          ),
        ],
      ),
    );
  }
}
