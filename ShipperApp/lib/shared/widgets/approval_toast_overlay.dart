import 'dart:async';

import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/features/verification/domain/verification_models.dart';

/// Displays the one-time right-sliding approval toast (Option 4) on first Home entry after approval,
/// one-time general rejection toast on Home, and brief one-time toasts for post-approval section updates.
class ShipperApprovalToastTrigger extends StatefulWidget {
  const ShipperApprovalToastTrigger({
    super.key,
    required this.isActive,
    required this.accountKey,
    required this.message,
    this.accountStatus = ShipperAccountStatus.unverified,
    this.sections = const <VerificationSectionStatus>[],
    this.sectionLabelBuilder,
  });

  final bool isActive;
  final ShipperAccountStatus accountStatus;
  final String accountKey;
  final String message;
  final List<VerificationSectionStatus> sections;
  final String Function(String sectionType)? sectionLabelBuilder;

  @override
  State<ShipperApprovalToastTrigger> createState() =>
      _ShipperApprovalToastTriggerState();
}

class _ShipperApprovalToastTriggerState
    extends State<ShipperApprovalToastTrigger>
    with SingleTickerProviderStateMixin {
  static const String _prefPrefix = 'hamoola_shipper_approval_toast_shown_';
  static const String _rejectedPrefPrefix =
      'hamoola_shipper_rejected_toast_shown_';
  static const String _eventsPrefix = 'hamoola_shipper_section_events_';
  static const String _expiryPrefix = 'hamoola_shipper_expiry_toast_shown_';

  OverlayEntry? _entry;
  AnimationController? _animCtrl;
  Timer? _autoHideTimer;
  bool _checkedThisMount = false;

  String get _normalizedKey {
    final normalized = widget.accountKey.trim().replaceAll(' ', '');
    return normalized.isEmpty ? 'default' : normalized;
  }

  String get _prefKey => '$_prefPrefix$_normalizedKey';
  String get _rejectedPrefKey => '$_rejectedPrefPrefix$_normalizedKey';
  String get _eventsPrefKey => '$_eventsPrefix$_normalizedKey';
  String get _expiryPrefKey => '$_expiryPrefix$_normalizedKey';

  String _sectionSignature(VerificationSectionStatus sec) =>
      '${sec.sectionType}:${sec.status.toUpperCase()}:${sec.reviewedAt?.toUtc().toIso8601String() ?? ''}';

  @override
  void initState() {
    super.initState();
    _evaluateAndTrigger();
  }

  @override
  void didUpdateWidget(covariant ShipperApprovalToastTrigger oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.isActive != widget.isActive ||
        oldWidget.accountStatus != widget.accountStatus ||
        oldWidget.accountKey != widget.accountKey ||
        oldWidget.sections != widget.sections) {
      _checkedThisMount = false;
      _evaluateAndTrigger();
    }
  }

  Future<void> _evaluateAndTrigger() async {
    if (_checkedThisMount) return;
    _checkedThisMount = true;

    String? toastMessage;
    bool toastIsError = false;

    try {
      final prefs = await SharedPreferences.getInstance();
      final isRejectedState =
          widget.accountStatus == ShipperAccountStatus.rejected ||
          widget.sections.any((s) => s.isRejected);

      if (!widget.isActive) {
        if (prefs.containsKey(_prefKey)) {
          await prefs.remove(_prefKey);
        }
        if (!isRejectedState) {
          if (prefs.containsKey(_rejectedPrefKey)) {
            await prefs.remove(_rejectedPrefKey);
          }
          return;
        }
        if (prefs.getBool(_rejectedPrefKey) == true || !mounted) return;
        await prefs.setBool(_rejectedPrefKey, true);
        if (!mounted) return;
        toastIsError = true;
        toastMessage = context.l10n.toastVerificationRejectedGeneral;
      } else {
        if (prefs.containsKey(_rejectedPrefKey)) {
          await prefs.remove(_rejectedPrefKey);
        }

        final reviewedSections = widget.sections
            .where((s) => (s.isApproved || s.isRejected) && s.reviewedAt != null)
            .toList();
        final currentSignatures =
            reviewedSections.map(_sectionSignature).toList(growable: false);

        final initialAlreadyShown = prefs.getBool(_prefKey) == true;
        if (!initialAlreadyShown) {
          await prefs.setBool(_prefKey, true);
          if (currentSignatures.isNotEmpty) {
            await prefs.setStringList(_eventsPrefKey, currentSignatures);
          }
          toastMessage = widget.message;
        } else if (reviewedSections.isNotEmpty) {
          final seen =
              (prefs.getStringList(_eventsPrefKey) ?? const <String>[])
                  .toSet();
          final unseen = reviewedSections
              .where((s) => !seen.contains(_sectionSignature(s)))
              .toList();
          if (unseen.isEmpty) return;

          final first = unseen.first;
          final firstSig = _sectionSignature(first);
          await prefs.setStringList(
            _eventsPrefKey,
            <String>{...seen, firstSig}.toList(growable: false),
          );

          if (!mounted) return;
          final l10n = context.l10n;
          final label = widget.sectionLabelBuilder?.call(first.sectionType) ??
              first.sectionType;
          if (first.isRejected) {
            toastIsError = true;
            toastMessage = l10n.toastSectionUpdateRejected(label);
          } else {
            toastMessage = l10n.toastSectionUpdateApproved(label);
          }
        } else {
          final hasExpired = widget.sections.any((s) => s.isApproved && s.isExpired);
          final hasExpiringSoon =
              widget.sections.any((s) => s.isApproved && s.isExpiringSoon);
          final expiryKeyState =
              hasExpired ? 'EXPIRED' : (hasExpiringSoon ? 'EXPIRING_SOON' : '');
          if (expiryKeyState.isEmpty) {
            if (prefs.containsKey(_expiryPrefKey)) {
              await prefs.remove(_expiryPrefKey);
            }
            return;
          }
          if (prefs.getString(_expiryPrefKey) == expiryKeyState || !mounted) {
            return;
          }
          await prefs.setString(_expiryPrefKey, expiryKeyState);
          if (!mounted) return;
          toastIsError = hasExpired;
          toastMessage = hasExpired
              ? context.l10n.toastVerificationExpiredGeneral
              : context.l10n.toastVerificationExpiringSoonGeneral;
        }
      }
    } catch (_) {
      if (!widget.isActive) return;
      toastMessage = widget.message;
    }

    if (!mounted) return;
    final msg = toastMessage;
    final isErr = toastIsError;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _showOverlay(message: msg, isError: isErr);
    });
  }

  void _showOverlay({required String message, bool isError = false}) {
    _removeImmediate();
    final overlay = Overlay.maybeOf(context);
    if (overlay == null) return;

    final animCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 360),
      reverseDuration: const Duration(milliseconds: 240),
    );
    final slideAnim = Tween<Offset>(
      begin: const Offset(1.0, 0.0),
      end: Offset.zero,
    ).animate(CurvedAnimation(parent: animCtrl, curve: Curves.easeOutCubic));
    final fadeAnim = CurvedAnimation(parent: animCtrl, curve: Curves.easeOut);

    _animCtrl = animCtrl;
    _entry = OverlayEntry(
      builder: (ctx) {
        final semantic =
            Theme.of(ctx).extension<HamoulaSemanticTheme>() ??
            HamoulaSemanticTheme.light;
        return PositionedDirectional(
          top: MediaQuery.paddingOf(ctx).top + 16,
          end: 16,
          child: ConstrainedBox(
            constraints: BoxConstraints(
              maxWidth: MediaQuery.sizeOf(ctx).width - 32,
            ),
            child: Material(
              color: Colors.transparent,
              child: SlideTransition(
                position: slideAnim,
                child: FadeTransition(
                  opacity: fadeAnim,
                  child: Dismissible(
                    key: UniqueKey(),
                    direction: DismissDirection.startToEnd,
                    onDismissed: (_) => _removeImmediate(),
                    child: Container(
                      padding: const EdgeInsetsDirectional.symmetric(
                        horizontal: 12,
                        vertical: 10,
                      ),
                      decoration: BoxDecoration(
                        color: semantic.surface,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(
                          color: (isError ? semantic.danger : semantic.success)
                              .withValues(alpha: 0.35),
                          width: 1.4,
                        ),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withValues(alpha: 0.09),
                            blurRadius: 14,
                            offset: const Offset(0, 5),
                          ),
                        ],
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            width: 30,
                            height: 30,
                            decoration: BoxDecoration(
                              color: isError
                                  ? semantic.dangerBg
                                  : semantic.successBg,
                              borderRadius: BorderRadius.circular(9),
                            ),
                            alignment: AlignmentDirectional.center,
                            child: AppIcon(
                              isError
                                  ? AppIconName.shieldAlert
                                  : AppIconName.shieldCheck,
                              size: AppIconSize.sm,
                              color: isError
                                  ? semantic.danger
                                  : semantic.success,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Flexible(
                            child: Text(
                              message,
                              style: TextStyle(
                                fontFamily: ShipperTheme.fontFamily,
                                fontSize: 13.5,
                                fontWeight: FontWeight.w700,
                                color: semantic.textPrimary,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );

    overlay.insert(_entry!);
    animCtrl.forward();
    _autoHideTimer = Timer(const Duration(seconds: 4), () async {
      if (_animCtrl == animCtrl && mounted) {
        await animCtrl.reverse();
        _removeImmediate();
      }
    });
  }

  void _removeImmediate() {
    _autoHideTimer?.cancel();
    _autoHideTimer = null;
    _entry?.remove();
    _entry = null;
    _animCtrl?.dispose();
    _animCtrl = null;
  }

  @override
  void dispose() {
    _removeImmediate();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => const SizedBox.shrink();
}
