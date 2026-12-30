import 'dart:async';

import 'package:driver_app/core/icons/app_icon.dart';
import 'package:driver_app/core/icons/app_icon_name.dart';
import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/features/verification/domain/driver_verification_models.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Displays the one-time right-sliding approval toast on first Home entry after approval,
/// and brief one-time general toasts for rejections, expiry alerts, or post-approval updates.
class DriverApprovalToastTrigger extends StatefulWidget {
  const DriverApprovalToastTrigger({
    super.key,
    required this.isActive,
    required this.accountKey,
    required this.message,
    this.accountStatus,
    this.expiryStatus = 'VALID',
    this.sections = const <DriverVerificationSectionStatus>[],
    this.sectionLabelBuilder,
  });

  final bool isActive;
  final String accountKey;
  final String message;
  final DriverAccountStatus? accountStatus;
  final String expiryStatus;
  final List<DriverVerificationSectionStatus> sections;
  final String Function(String sectionType)? sectionLabelBuilder;

  @override
  State<DriverApprovalToastTrigger> createState() =>
      _DriverApprovalToastTriggerState();
}

class _DriverApprovalToastTriggerState extends State<DriverApprovalToastTrigger>
    with SingleTickerProviderStateMixin {
  static const String _prefPrefix = 'hamoola_driver_approval_toast_shown_';
  static const String _rejectionPrefPrefix =
      'hamoola_driver_rejection_toast_shown_';
  static const String _eventsPrefix = 'hamoola_driver_section_events_';

  OverlayEntry? _entry;
  AnimationController? _animCtrl;
  Timer? _autoHideTimer;
  bool _checkedThisMount = false;

  String get _normalizedKey {
    final normalized = widget.accountKey.trim().replaceAll(' ', '');
    return normalized.isEmpty ? 'default' : normalized;
  }

  String get _prefKey => '$_prefPrefix$_normalizedKey';
  String get _rejectionPrefKey => '$_rejectionPrefPrefix$_normalizedKey';
  String get _eventsPrefKey => '$_eventsPrefix$_normalizedKey';

  String _sectionSignature(DriverVerificationSectionStatus sec) =>
      '${sec.sectionType}:${sec.status.toUpperCase()}:${sec.reviewedAt?.toUtc().toIso8601String() ?? ''}';

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _evaluateAndTrigger();
  }

  @override
  void didUpdateWidget(covariant DriverApprovalToastTrigger oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.isActive != widget.isActive ||
        oldWidget.accountStatus != widget.accountStatus ||
        oldWidget.expiryStatus != widget.expiryStatus ||
        oldWidget.accountKey != widget.accountKey ||
        oldWidget.sections != widget.sections) {
      _checkedThisMount = false;
      _evaluateAndTrigger();
    }
  }

  Future<void> _evaluateAndTrigger() async {
    if (_checkedThisMount || !mounted) return;
    _checkedThisMount = true;

    final l10n = context.l10n;
    String? toastMessage;
    bool toastIsError = false;

    try {
      final prefs = await SharedPreferences.getInstance();
      final isRejectedStatus =
          widget.accountStatus == DriverAccountStatus.rejected;
      final expirySections = widget.sections
          .where((s) => s.isExpired || s.isExpiringSoon)
          .toList();

      if (!widget.isActive) {
        if (prefs.containsKey(_prefKey)) {
          await prefs.remove(_prefKey);
        }

        if (isRejectedStatus) {
          final rejectedSigs = widget.sections
              .where((s) => s.isRejected)
              .map(_sectionSignature)
              .join('|');
          final rejectionSig =
              rejectedSigs.isNotEmpty ? rejectedSigs : 'REJECTED';
          if (prefs.getString(_rejectionPrefKey) != rejectionSig) {
            await prefs.setString(_rejectionPrefKey, rejectionSig);
            toastIsError = true;
            toastMessage = l10n.toastVerificationRejectedGeneral;
          } else {
            return;
          }
        } else if (expirySections.isNotEmpty) {
          final seen = (prefs.getStringList(_eventsPrefKey) ?? const <String>[])
              .toSet();
          final unseen = expirySections
              .where((s) => !seen.contains(_sectionSignature(s)))
              .toList();
          if (unseen.isEmpty) return;

          final first = unseen.first;
          await prefs.setStringList(
            _eventsPrefKey,
            <String>{...seen, _sectionSignature(first)}.toList(growable: false),
          );
          toastIsError = first.isExpired;
          toastMessage = first.isExpired
              ? l10n.toastDocumentExpiredGeneral
              : l10n.toastDocumentExpiringSoonGeneral;
        } else {
          if (prefs.containsKey(_rejectionPrefKey)) {
            await prefs.remove(_rejectionPrefKey);
          }
          return;
        }
      } else {
        if (prefs.containsKey(_rejectionPrefKey)) {
          await prefs.remove(_rejectionPrefKey);
        }

        final reviewedSections = widget.sections
            .where(
              (s) =>
                  (s.isApproved ||
                      s.isRejected ||
                      s.isExpired ||
                      s.isExpiringSoon) &&
                  (s.reviewedAt != null || s.isExpired || s.isExpiringSoon),
            )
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
          final seen = (prefs.getStringList(_eventsPrefKey) ?? const <String>[])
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

          final label = widget.sectionLabelBuilder?.call(first.sectionType) ??
              first.sectionType;
          if (first.isExpired) {
            toastIsError = true;
            toastMessage = l10n.toastDocumentExpiredGeneral;
          } else if (first.isExpiringSoon) {
            toastIsError = false;
            toastMessage = l10n.toastDocumentExpiringSoonGeneral;
          } else if (first.isRejected) {
            toastIsError = true;
            toastMessage = l10n.toastSectionUpdateRejected(label);
          } else {
            toastMessage = l10n.toastSectionUpdateApproved(label);
          }
        } else {
          final normalizedExpiry = widget.expiryStatus.trim().toUpperCase();
          if (normalizedExpiry == 'EXPIRED' ||
              normalizedExpiry == 'EXPIRING_SOON') {
            final seen =
                (prefs.getStringList(_eventsPrefKey) ?? const <String>[])
                    .toSet();
            final sig = 'DOSSIER:$normalizedExpiry';
            if (seen.contains(sig)) return;
            await prefs.setStringList(
              _eventsPrefKey,
              <String>{...seen, sig}.toList(growable: false),
            );
            toastIsError = normalizedExpiry == 'EXPIRED';
            toastMessage = toastIsError
                ? l10n.toastDocumentExpiredGeneral
                : l10n.toastDocumentExpiringSoonGeneral;
          } else {
            return;
          }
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
        final semantic = Theme.of(ctx).extension<HamoulaDriverSemanticTheme>() ??
            HamoulaDriverSemanticTheme.light;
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
                          color: isError
                              ? semantic.danger.withValues(alpha: 0.35)
                              : semantic.success.withValues(alpha: 0.35),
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
                              color: isError ? semantic.danger : semantic.success,
                            ),
                          ),
                          const SizedBox(width: 10),
                          Flexible(
                            child: Text(
                              message,
                              style: TextStyle(
                                fontFamily: DriverTheme.fontFamily,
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
