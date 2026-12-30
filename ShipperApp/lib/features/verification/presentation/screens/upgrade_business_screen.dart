import 'dart:async';
import 'dart:typed_data';

import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import 'package:shipper_app/core/icons/app_icon.dart';
import 'package:shipper_app/core/icons/app_icon_name.dart';
import 'package:shipper_app/core/l10n/l10n_extension.dart';
import 'package:shipper_app/core/l10n/locale_controller.dart';
import 'package:shipper_app/core/network/auth_http_client.dart';
import 'package:shipper_app/core/session/shipper_session_controller.dart';
import 'package:shipper_app/core/theme/shipper_theme.dart';
import 'package:shipper_app/core/utils/command.dart';
import 'package:shipper_app/features/auth/data/auth_repository.dart';
import 'package:shipper_app/features/verification/data/identity_photo_capture_service.dart';
import 'package:shipper_app/features/verification/data/verification_repository.dart';
import 'package:shipper_app/features/verification/domain/verification_models.dart';
import 'package:shipper_app/features/verification/presentation/controllers/upgrade_business_controller.dart';
import 'package:shipper_app/features/verification/presentation/widgets/verify_identity_widgets.dart';
import 'package:shipper_app/shared/widgets/numeric_wheel_date_picker.dart';
import 'package:shipper_app/shared/widgets/system_message_dialog.dart';

/// Sequential business shipper upgrade screen (`COMPANY` CR front/back + Tax card).
class UpgradeBusinessScreen extends StatefulWidget {
  const UpgradeBusinessScreen({
    super.key,
    required this.localeController,
    required this.sessionController,
    this.verificationRepository,
    this.photoCaptureService,
    this.loadRemoteOnInit = false,
  });

  final LocaleController localeController;
  final ShipperSessionController sessionController;
  final VerificationRepository? verificationRepository;
  final IdentityPhotoCaptureService? photoCaptureService;
  final bool loadRemoteOnInit;

  @override
  State<UpgradeBusinessScreen> createState() => _UpgradeBusinessScreenState();
}

class _UpgradeBusinessScreenState extends State<UpgradeBusinessScreen> {
  late final UpgradeBusinessController _controller;
  late final VerificationRepository _repository;
  final Map<UpgradeBusinessField, GlobalKey> _fieldKeys = {
    for (final field in UpgradeBusinessField.values) field: GlobalKey(),
  };
  bool _isPickingPhoto = false;

  @override
  void initState() {
    super.initState();
    widget.sessionController.setActiveWork(true);
    _repository = widget.verificationRepository ??
        HttpVerificationRepository(
          httpClient: AuthHttpClient(
            tokenDelegate: widget.sessionController,
            languageCodeProvider: () =>
                widget.localeController.locale.languageCode,
          ),
        );
    _controller = UpgradeBusinessController(
      repository: _repository,
      photoCaptureService:
          widget.photoCaptureService ?? DeviceIdentityPhotoCaptureService(),
    );
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      if (!mounted) return;
      unawaited(_controller.recoverPendingPhotoIfNeeded());
      if (widget.loadRemoteOnInit) {
        await _controller.loadInitial(
          languageCode: widget.localeController.locale.languageCode,
        );
        if (!mounted) return;
        final loadFailure = _controller.loadFailure;
        if (loadFailure != null) {
          if (loadFailure.isNetworkError) {
            await showShipperDataFetchErrorDialog(context);
          } else {
            await showShipperSystemErrorDialog(
              context,
              message: resolveAuthFailureMessage(context.l10n, loadFailure),
            );
          }
        }
      }
    });
  }

  @override
  void dispose() {
    widget.sessionController.setActiveWork(false);
    _controller.dispose();
    super.dispose();
  }

  void _scrollToActiveError() {
    final field = _controller.activeErrorField;
    if (field == null) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final ctx = _fieldKeys[field]?.currentContext;
      if (ctx == null || !mounted) return;
      Scrollable.ensureVisible(
        ctx,
        duration: const Duration(milliseconds: 240),
        curve: Curves.easeOut,
        alignment: 0.25,
      );
    });
  }

  String _resolveError(UpgradeBusinessErrorKey key) {
    final l10n = context.l10n;
    return switch (key) {
      UpgradeBusinessErrorKey.enterpriseRequired =>
        l10n.errorValidationCompanyEnterpriseRequired,
      UpgradeBusinessErrorKey.crNumberRequired =>
        l10n.errorValidationCompanyCrNumberRequired,
      UpgradeBusinessErrorKey.crExpiryRequired =>
        l10n.errorValidationCompanyCrExpiryRequired,
      UpgradeBusinessErrorKey.crExpired =>
        l10n.errorValidationCompanyCrExpired,
      UpgradeBusinessErrorKey.crFrontRequired =>
        l10n.errorValidationCompanyCrFrontRequired,
      UpgradeBusinessErrorKey.crBackRequired =>
        l10n.errorValidationCompanyCrBackRequired,
      UpgradeBusinessErrorKey.taxCardRequired =>
        l10n.errorValidationCompanyTaxCardRequired,
      UpgradeBusinessErrorKey.noChangesToSubmit =>
        l10n.errorValidationNoChangesToSubmit,
    };
  }

  String? _fieldError(UpgradeBusinessField field) {
    if (_controller.activeErrorField != field ||
        _controller.activeErrorKey == null) {
      return null;
    }
    return _resolveError(_controller.activeErrorKey!);
  }

  Future<void> _pickExpiryDate() async {
    if (_controller.isLocked) return;
    FocusManager.instance.primaryFocus?.unfocus();
    _controller.clearErrorIfField(UpgradeBusinessField.crExpiryDate);
    final now = DateTime.now();
    final picked = await showShipperNumericWheelDatePicker(
      context: context,
      initialDate:
          _controller.crExpiryDate ?? DateTime(now.year + 1, now.month, now.day),
      minYear: now.year,
      maxYear: now.year + 25,
    );
    if (picked != null) {
      _controller.setCrExpiryDate(picked);
    }
  }

  Future<void> _pickPhoto(CompanyPhotoSlot slot) async {
    if (_controller.isLocked || _isPickingPhoto) return;
    final source = await showIdentityPhotoSourceSheet(context: context);
    if (source == null || !mounted) return;
    _isPickingPhoto = true;
    try {
      await _controller.attachPhoto(slot: slot, source: source);
    } on PhotoCaptureException {
      if (!mounted) return;
      await showShipperSystemErrorDialog(
        context,
        message: context.l10n.screenVerifyPhotoPickError,
      );
    } finally {
      _isPickingPhoto = false;
    }
  }

  Future<void> _handleSubmit() async {
    FocusManager.instance.primaryFocus?.unfocus();
    final isUpdate = _controller.remoteState != null &&
        _controller.remoteState!.status.toUpperCase() != 'NOT_SUBMITTED';
    final result = await _controller.submit(
      languageCode: widget.localeController.locale.languageCode,
    );
    if (!mounted) return;
    if (result == null) {
      _scrollToActiveError();
      return;
    }
    final l10n = context.l10n;
    switch (result) {
      case Ok<CompanyVerificationState>():
        await widget.sessionController.syncCurrentUserProfile();
        if (!mounted) return;
        if (isUpdate) {
          await showShipperSuccessDialog(
            context,
            message: l10n.dialogDataUpdatedSuccess,
            buttonLabel: l10n.dialogAcknowledgeBtn,
          );
        } else {
          await showShipperSuccessDialog(
            context,
            message: l10n.screenUpgradeBusinessSubmitSuccess,
            buttonLabel: l10n.dialogBackToHomeBtn,
            onPressed: () {
              if (mounted) context.go('/home');
            },
          );
        }
      case final Failure<CompanyVerificationState> failure:
        if (failure.isNetworkError) {
          await showShipperOfflineDialog(context);
        } else if (failure.code == 'Verification.PersonalId.Submit.LockedForReview' ||
            (failure.code ?? '').contains('LockedForReview')) {
          await showShipperSystemErrorDialog(
            context,
            message: l10n.dialogRequestUnderReview,
          );
        } else {
          await showShipperSystemErrorDialog(
            context,
            message: resolveAuthFailureMessage(l10n, failure),
          );
        }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    final onPrimary = Theme.of(context).colorScheme.onPrimary;
    return ListenableBuilder(
      listenable: _controller,
      builder: (context, _) {
        final expiry = _controller.crExpiryDate;
        final expiryText = expiry == null
            ? '—'
            : '${expiry.year}-${expiry.month.toString().padLeft(2, '0')}-${expiry.day.toString().padLeft(2, '0')}';
        final personalIdVerified =
            widget.sessionController.isActive &&
            _controller.isPersonalIdVerified;

        return Scaffold(
          backgroundColor: sem.canvas,
          appBar: AppBar(title: Text(l10n.screenUpgradeBusinessTitle)),
          body: SafeArea(
            child: (_controller.isLoading && !_controller.hasRecoveredDraft)
                ? const Center(child: CircularProgressIndicator())
                : !personalIdVerified
                    ? Padding(
                        padding: const EdgeInsetsDirectional.all(20),
                        child: Center(
                          child: ConstrainedBox(
                            constraints: const BoxConstraints(
                              maxWidth: ShipperSizes.maxContentWidth,
                            ),
                            child: Column(
                              mainAxisSize: MainAxisSize.min,
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                Text(
                                  l10n.screenProfileDocsUpgradeHint,
                                  textAlign: TextAlign.center,
                                  style: TextStyle(
                                    fontFamily: ShipperTheme.fontFamily,
                                    fontSize: 14,
                                    fontWeight: FontWeight.w600,
                                    color: sem.textSecondary,
                                  ),
                                ),
                                const SizedBox(height: 16),
                                OutlinedButton(
                                  onPressed: () {
                                    if (context.canPop()) {
                                      context.pop();
                                    } else {
                                      context.go('/home');
                                    }
                                  },
                                  child: Text(l10n.dialogAcknowledgeBtn),
                                ),
                              ],
                            ),
                          ),
                        ),
                      )
                    : SingleChildScrollView(
                        keyboardDismissBehavior:
                            ScrollViewKeyboardDismissBehavior.onDrag,
                        padding: const EdgeInsetsDirectional.all(16),
                        child: Center(
                          child: ConstrainedBox(
                            constraints: const BoxConstraints(
                              maxWidth: ShipperSizes.maxContentWidth,
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                            TextField(
                              key: _fieldKeys[
                                  UpgradeBusinessField.enterpriseName],
                              controller: _controller.enterpriseController,
                              focusNode: _controller.enterpriseFocusNode,
                              enabled: !_controller.isLocked,
                              textInputAction: TextInputAction.next,
                              onTap: () => _controller.clearErrorIfField(
                                UpgradeBusinessField.enterpriseName,
                              ),
                              decoration: InputDecoration(
                                labelText:
                                    l10n.screenUpgradeBusinessEnterpriseLabel,
                                hintText:
                                    l10n.screenUpgradeBusinessEnterpriseHint,
                                errorText: _fieldError(
                                  UpgradeBusinessField.enterpriseName,
                                ),
                              ),
                            ),
                            const SizedBox(height: 12),
                            TextField(
                              key: _fieldKeys[UpgradeBusinessField.crNumber],
                              controller: _controller.crNumberController,
                              focusNode: _controller.crNumberFocusNode,
                              enabled: !_controller.isLocked,
                              textInputAction: TextInputAction.done,
                              onTap: () => _controller.clearErrorIfField(
                                UpgradeBusinessField.crNumber,
                              ),
                              decoration: InputDecoration(
                                labelText:
                                    l10n.screenUpgradeBusinessCrNumberLabel,
                                errorText: _fieldError(
                                  UpgradeBusinessField.crNumber,
                                ),
                              ),
                            ),
                            const SizedBox(height: 12),
                            InkWell(
                              key: _fieldKeys[
                                  UpgradeBusinessField.crExpiryDate],
                              onTap: _pickExpiryDate,
                              child: InputDecorator(
                                decoration: InputDecoration(
                                  labelText:
                                      l10n.screenUpgradeBusinessCrExpiryLabel,
                                  errorText: _fieldError(
                                    UpgradeBusinessField.crExpiryDate,
                                  ),
                                  suffixIcon: Padding(
                                    padding: const EdgeInsetsDirectional.only(
                                      end: 12,
                                    ),
                                    child: UnconstrainedBox(
                                      child: AppIcon(
                                        AppIconName.calendar,
                                        size: AppIconSize.md,
                                        color: sem.primary,
                                      ),
                                    ),
                                  ),
                                  suffixIconConstraints: const BoxConstraints(
                                    minWidth: 40,
                                    minHeight: 40,
                                  ),
                                ),
                                child: Text(expiryText),
                              ),
                            ),
                            if (_controller.showPhotosSection) ...[
                              const SizedBox(height: 16),
                              Text(
                                l10n.screenUpgradeBusinessDocsSectionTitle,
                                style:
                                    const TextStyle(fontWeight: FontWeight.w700),
                              ),
                              const SizedBox(height: 8),
                              for (final entry in <(
                                CompanyPhotoSlot,
                                String,
                                UpgradeBusinessField,
                              )>[
                                (
                                  CompanyPhotoSlot.crFront,
                                  l10n.screenUpgradeBusinessCrFrontLabel,
                                  UpgradeBusinessField.crFront,
                                ),
                                (
                                  CompanyPhotoSlot.crBack,
                                  l10n.screenUpgradeBusinessCrBackLabel,
                                  UpgradeBusinessField.crBack,
                                ),
                                (
                                  CompanyPhotoSlot.taxCard,
                                  l10n.screenUpgradeBusinessTaxCardLabel,
                                  UpgradeBusinessField.taxCard,
                                ),
                              ]) ...[
                                _DocRowTile(
                                  fieldKey: _fieldKeys[entry.$3],
                                  title: entry.$2,
                                  attached: _controller.hasPhotoFor(entry.$1),
                                  localBytes:
                                      _controller.photoFor(entry.$1)?.bytes,
                                  serverDoc: _controller.serverDocFor(entry.$1),
                                  repository: _repository,
                                  bytesCache: _controller.serverDocCache,
                                  errorText: _fieldError(entry.$3),
                                  onTap: _controller.isLocked
                                      ? null
                                      : () => _pickPhoto(entry.$1),
                                ),
                                const SizedBox(height: 8),
                              ],
                            ],
                            if (_controller.showSubmitButton) ...[
                              const SizedBox(height: 16),
                              SizedBox(
                                height: ShipperSizes.ctaHeight,
                                child: ElevatedButton(
                                  onPressed: _controller.isSubmitting
                                      ? null
                                      : _handleSubmit,
                                  style: ElevatedButton.styleFrom(
                                    backgroundColor: sem.primary,
                                    foregroundColor: onPrimary,
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(
                                        ShipperRadii.button,
                                      ),
                                    ),
                                  ),
                                  child: _controller.isSubmitting
                                      ? SizedBox(
                                          width: 22,
                                          height: 22,
                                          child: CircularProgressIndicator(
                                            strokeWidth: 2.2,
                                            color: onPrimary,
                                          ),
                                        )
                                      : Text(
                                          (_controller.remoteState != null &&
                                                  _controller
                                                          .remoteState!.status
                                                          .toUpperCase() !=
                                                      'NOT_SUBMITTED')
                                              ? l10n.screenVerifyUpdateDataBtn
                                              : l10n
                                                  .screenUpgradeBusinessSubmitBtn,
                                        ),
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),
                  ),
          ),
        );
      },
    );
  }
}

class _DocRowTile extends StatelessWidget {
  const _DocRowTile({
    this.fieldKey,
    required this.title,
    required this.attached,
    this.localBytes,
    this.serverDoc,
    this.repository,
    this.bytesCache,
    required this.errorText,
    required this.onTap,
  });

  final GlobalKey? fieldKey;
  final String title;
  final bool attached;
  final Uint8List? localBytes;
  final VerificationDocumentSummary? serverDoc;
  final VerificationRepository? repository;
  final Map<String, Uint8List>? bytesCache;
  final String? errorText;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    final errorColor = Theme.of(context).colorScheme.error;
    return Column(
      key: fieldKey,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ListTile(
          tileColor: sem.surface,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: BorderSide(
              color: errorText != null ? errorColor : sem.borderDefault,
            ),
          ),
          leading: ProtectedDocumentThumbnail(
            localBytes: localBytes,
            serverDoc: serverDoc,
            repository: repository,
            bytesCache: bytesCache,
            size: 40,
            fallbackIcon:
                attached ? AppIconName.checkCircle : AppIconName.camera,
            fallbackColor: attached ? sem.success : sem.primary,
          ),
          title: Text(title, style: const TextStyle(fontWeight: FontWeight.w600)),
          trailing: const AppIcon(AppIconName.paperclip),
          onTap: onTap,
        ),
        if (errorText != null)
          Padding(
            padding: const EdgeInsetsDirectional.only(start: 12, top: 4),
            child: Text(
              errorText!,
              style: TextStyle(color: sem.danger, fontSize: 12),
            ),
          ),
      ],
    );
  }
}
