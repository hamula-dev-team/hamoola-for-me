import 'dart:async';

import 'package:flutter/services.dart';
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
import 'package:shipper_app/features/verification/data/identity_photo_capture_service.dart';
import 'package:shipper_app/features/verification/data/verification_repository.dart';
import 'package:shipper_app/features/verification/domain/verification_models.dart';
import 'package:shipper_app/features/verification/presentation/controllers/verify_identity_controller.dart';
import 'package:shipper_app/features/verification/presentation/widgets/verify_identity_widgets.dart';
import 'package:shipper_app/shared/widgets/numeric_wheel_date_picker.dart';
import 'package:shipper_app/shared/widgets/system_message_dialog.dart';

/// Account Identity Verification screen matching the approved Hamoola design and Rule 09 validation.
class VerifyIdentityScreen extends StatefulWidget {
  const VerifyIdentityScreen({
    super.key,
    required this.localeController,
    required this.sessionController,
    this.verificationRepository,
    this.photoCaptureService,
    this.loadRemoteOnInit = true,
  });

  final LocaleController localeController;
  final ShipperSessionController sessionController;
  final VerificationRepository? verificationRepository;
  final IdentityPhotoCaptureService? photoCaptureService;
  final bool loadRemoteOnInit;

  @override
  State<VerifyIdentityScreen> createState() => _VerifyIdentityScreenState();
}

class _VerifyIdentityScreenState extends State<VerifyIdentityScreen> {
  final Map<VerifyIdentityField, GlobalKey> _fieldKeys = {
    for (final field in VerifyIdentityField.values) field: GlobalKey(),
  };

  late final VerifyIdentityController _controller;
  late final IdentityPhotoCaptureService _photoCaptureService;
  List<NationalityCatalogItem> _nationalities = const <NationalityCatalogItem>[];
  VerifyIdentityField? _processingPhotoField;
  bool _isSubmitting = false;
  late bool _isInitializing = widget.verificationRepository != null &&
      (widget.loadRemoteOnInit ||
          widget.sessionController.currentTokens != null);

  @override
  void initState() {
    super.initState();
    widget.sessionController.setActiveWork(true);
    _photoCaptureService =
        widget.photoCaptureService ?? DeviceIdentityPhotoCaptureService();
    _controller = VerifyIdentityController(
      initialFirstName: widget.sessionController.firstName,
      initialSecondName: widget.sessionController.secondName,
      initialThirdName: widget.sessionController.thirdName,
      initialLastName: widget.sessionController.lastName,
    );
    if (_isInitializing) {
      unawaited(_loadVerificationCatalogAndDraft());
    } else {
      WidgetsBinding.instance.addPostFrameCallback((_) async {
        if (!mounted) return;
        await _controller.recoverPendingPhotoIfNeeded(_photoCaptureService);
      });
    }
  }

  Future<void> _loadVerificationCatalogAndDraft() async {
    final repo = widget.verificationRepository;
    if (repo == null) return;
    try {
      final lang = widget.localeController.locale.languageCode;
      final natFuture = repo.fetchNationalities(languageCode: lang);
      final meFuture =
          (widget.loadRemoteOnInit ||
                  widget.sessionController.currentTokens != null)
              ? repo.fetchMyPersonalIdVerification(languageCode: lang)
              : Future<ApiResult<PersonalIdVerificationState>?>.value(null);

      final natResult = await natFuture;
      final meResult = await meFuture;
      if (!mounted) return;

      if (natResult case Ok<List<NationalityCatalogItem>>(value: final items)) {
        if (items.isNotEmpty) {
          setState(() {
            _nationalities = items.where((item) => item.isActive).toList();
          });
        }
      }

      if (mounted) {
        setState(() => _isInitializing = false);
      }

      if (meResult case Ok<PersonalIdVerificationState>(value: final state)) {
        _controller.hydrateFromVerificationState(state);
        _syncSessionStatusFromRemote(state);
      } else if (meResult case final Failure failure) {
        if (failure.isNetworkError) {
          await showShipperDataFetchErrorDialog(context);
        } else {
          await showShipperSystemErrorDialog(
            context,
            message: resolveAuthFailureMessage(context.l10n, failure),
          );
        }
      } else if (natResult case final Failure failure) {
        if (failure.isNetworkError) {
          await showShipperDataFetchErrorDialog(context);
        } else {
          await showShipperSystemErrorDialog(
            context,
            message: resolveAuthFailureMessage(context.l10n, failure),
          );
        }
      }

      if (mounted) {
        await _controller.recoverPendingPhotoIfNeeded(_photoCaptureService);
      }
    } finally {
      if (mounted) {
        setState(() => _isInitializing = false);
      }
    }
  }

  void _syncSessionStatusFromRemote(PersonalIdVerificationState state) {
    if (state.isApproved) {
      widget.sessionController.setAccountStatus(ShipperAccountStatus.active);
      widget.sessionController.setRejectionReason(null);
    } else if (state.isUnderReview || state.isLockedForReview) {
      widget.sessionController.setAccountStatus(
        ShipperAccountStatus.underReview,
      );
      widget.sessionController.setRejectionReason(null);
    } else if (state.isRejected) {
      widget.sessionController.setAccountStatus(ShipperAccountStatus.rejected);
      widget.sessionController.setRejectionReason(null);
    } else {
      widget.sessionController.setAccountStatus(
        ShipperAccountStatus.unverified,
      );
      widget.sessionController.setRejectionReason(null);
    }
  }

  @override
  void dispose() {
    widget.sessionController.setActiveWork(false);
    _controller.dispose();
    super.dispose();
  }

  void _scrollToErrorField(VerifyIdentityField field) {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final ctx = _fieldKeys[field]?.currentContext;
      if (ctx == null || !mounted) return;
      Scrollable.ensureVisible(
        ctx,
        duration: const Duration(milliseconds: 260),
        curve: Curves.easeOut,
        alignment: 0.25,
      );
    });
  }

  Future<void> _openNationalityPicker() async {
    if (_controller.isLocked) return;
    _controller.clearErrorIfField(VerifyIdentityField.nationality);
    final l10n = context.l10n;
    final lang = widget.localeController.locale.languageCode;
    final options = _nationalities.isNotEmpty
        ? _nationalities
            .map((item) => (code: item.code, label: item.localizedName(lang)))
            .toList()
        : <({String code, String label})>[
            (code: 'YE', label: l10n.screenVerifyNationalityYemen),
            (code: 'SA', label: l10n.screenVerifyNationalitySaudi),
            (code: 'AE', label: l10n.screenVerifyNationalityUae),
            (code: 'OM', label: l10n.screenVerifyNationalityOman),
          ];

    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    final chosen = await showModalBottomSheet<String>(
      context: context,
      backgroundColor: sem.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (sheetContext) {
        final sheetSem =
            Theme.of(sheetContext).extension<HamoulaSemanticTheme>() ??
            HamoulaSemanticTheme.light;
        return SafeArea(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxHeight: 420),
            child: SingleChildScrollView(
              padding: const EdgeInsetsDirectional.fromSTEB(16, 16, 16, 12),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    l10n.screenVerifyNationalityPlaceholder,
                    style: TextStyle(
                      fontFamily: ShipperTheme.fontFamily,
                      fontSize: 16,
                      fontWeight: FontWeight.w700,
                      color: sheetSem.textPrimary,
                    ),
                  ),
                  const SizedBox(height: 12),
                  for (final item in options)
                    ListTile(
                      contentPadding:
                          const EdgeInsetsDirectional.symmetric(horizontal: 8),
                      title: Text(
                        item.label,
                        style: TextStyle(
                          fontFamily: ShipperTheme.fontFamily,
                          fontSize: 14.5,
                          fontWeight: FontWeight.w600,
                          color: sheetSem.textPrimary,
                        ),
                      ),
                      trailing: _controller.nationalityCode == item.code
                          ? AppIcon(
                              AppIconName.check,
                              size: AppIconSize.sm,
                              color: sheetSem.primary,
                            )
                          : null,
                      onTap: () => Navigator.of(sheetContext).pop(item.code),
                    ),
                ],
              ),
            ),
          ),
        );
      },
    );

    if (chosen != null && mounted) {
      _controller.selectNationality(chosen);
    }
  }

  Future<void> _pickIdentityPhoto(VerifyIdentityField field) async {
    if (_controller.isLocked || _processingPhotoField != null) return;
    final slot = VerifyIdentityController.slotForField(field);
    if (slot == null) return;

    _controller.clearErrorIfField(field);
    final source = await showIdentityPhotoSourceSheet(context: context);
    if (source == null || !mounted) return;

    setState(() => _processingPhotoField = field);
    try {
      if (source == PhotoCaptureSource.camera) {
        await _controller.savePendingCameraContext(slot);
      }
      final photo = await _photoCaptureService.capturePhoto(
        slot: slot,
        source: source,
      );
      if (!mounted || photo == null) return;
      _controller.setCapturedPhoto(field, photo);
    } on PhotoCaptureException {
      if (!mounted) return;
      await showShipperSystemErrorDialog(
        context,
        message: context.l10n.screenVerifyPhotoPickError,
      );
    } finally {
      await _controller.clearPendingCameraContext();
      if (mounted) {
        setState(() => _processingPhotoField = null);
      }
    }
  }

  Future<void> _pickDate({
    required VerifyIdentityField field,
    required DateTime? current,
    required ValueChanged<DateTime> onSelected,
    DateTime? firstDate,
    DateTime? lastDate,
  }) async {
    if (_controller.isLocked) return;
    FocusManager.instance.primaryFocus?.unfocus();
    _controller.clearErrorIfField(field);
    final now = DateTime.now();
    final defaultInitial = switch (field) {
      VerifyIdentityField.birthDate =>
        DateTime(now.year - 25, now.month, now.day),
      VerifyIdentityField.issueDate => now,
      VerifyIdentityField.expiryDate =>
        DateTime(now.year + 1, now.month, now.day),
      _ => now,
    };
    final initial = current ?? defaultInitial;
    final effectiveFirst = firstDate ??
        (field == VerifyIdentityField.expiryDate
            ? now
            : DateTime(1930));
    final effectiveLast = lastDate ??
        (field == VerifyIdentityField.birthDate
            ? DateTime(now.year - 18, now.month, now.day)
            : field == VerifyIdentityField.issueDate
                ? now
                : DateTime(now.year + 25));
    final clampedInitial = initial.isBefore(effectiveFirst)
        ? effectiveFirst
        : (initial.isAfter(effectiveLast) ? effectiveLast : initial);

    final minYear = effectiveFirst.year;
    final maxYear = effectiveLast.year < minYear ? minYear : effectiveLast.year;

    final picked = await showShipperNumericWheelDatePicker(
      context: context,
      initialDate: clampedInitial,
      minYear: minYear,
      maxYear: maxYear,
    );
    if (picked != null && mounted) {
      onSelected(picked);
    }
  }

  Future<void> _handleSubmit() async {
    if (_isSubmitting || _controller.isLocked) return;
    FocusManager.instance.primaryFocus?.unfocus();
    final valid = _controller.submit();
    final errorField = _controller.activeErrorField;
    if (!valid && errorField != null) {
      _scrollToErrorField(errorField);
      return;
    }

    final repo = widget.verificationRepository;
    if (!valid || !mounted || repo == null) return;

    final isUpdate = _controller.remoteState != null &&
        _controller.remoteState!.status.toUpperCase() != 'NOT_SUBMITTED';
    setState(() => _isSubmitting = true);
    try {
      final result = await repo.submitPersonalIdVerification(
        firstName: _controller.firstNameController.text.trim(),
        secondName: _controller.secondNameController.text.trim(),
        thirdName: _controller.thirdNameController.text.trim(),
        lastName: _controller.lastNameController.text.trim(),
        nationalityCode: (_controller.nationalityCode ?? '').trim(),
        idNumber: _controller.idNumberController.text.trim(),
        idIssuingAuthority: _controller.issuingAuthorityController.text.trim(),
        idIssueDate: _formatDate(_controller.issueDate!),
        idExpiryDate: _formatDate(_controller.expiryDate!),
        placeOfBirth: _controller.placeOfBirthController.text.trim(),
        dateOfBirth: _formatDate(_controller.birthDate!),
        photos: _controller.capturedPhotos,
        languageCode: widget.localeController.locale.languageCode,
      );
      if (!mounted) return;

      final l10n = context.l10n;
      switch (result) {
        case final Failure failure:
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
          return;
        case Ok<PersonalIdVerificationState>(value: final state):
          setState(() => _isSubmitting = false);
          _controller.markSubmitted(state);
          _syncSessionStatusFromRemote(state);
          unawaited(widget.sessionController.syncCurrentUserProfile());
          if (isUpdate) {
            await showShipperSuccessDialog(
              context,
              message: l10n.dialogDataUpdatedSuccess,
              buttonLabel: l10n.dialogAcknowledgeBtn,
            );
          } else {
            await showShipperSuccessDialog(
              context,
              message: l10n.screenVerifySubmittedToast,
              buttonLabel: l10n.dialogBackToHomeBtn,
              onPressed: () {
                if (mounted) context.go('/home');
              },
            );
          }
      }
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  String _formatDate(DateTime date) {
    final y = date.year.toString().padLeft(4, '0');
    final m = date.month.toString().padLeft(2, '0');
    final d = date.day.toString().padLeft(2, '0');
    return '$y-$m-$d';
  }

  String? _resolveNationalityLabel(String? code) {
    if (code == null || code.isEmpty) return null;
    final lang = widget.localeController.locale.languageCode;
    for (final item in _nationalities) {
      if (item.code == code) {
        return item.localizedName(lang);
      }
    }
    final l10n = context.l10n;
    return switch (code) {
      'YE' => l10n.screenVerifyNationalityYemen,
      'SA' => l10n.screenVerifyNationalitySaudi,
      'AE' => l10n.screenVerifyNationalityUae,
      'OM' => l10n.screenVerifyNationalityOman,
      _ => null,
    };
  }

  String? _resolveErrorMessage(VerifyIdentityField field) {
    if (!_controller.hasErrorFor(field)) return null;
    final l10n = context.l10n;
    if (_controller.isPhotoError) {
      return l10n.screenVerifyPhotoRequiredError;
    }
    return FormValidators.resolveValidationError(
      l10n,
      _controller.activeErrorKey,
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final textScale = MediaQuery.textScalerOf(context).scale(1.0);
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;

    return PopScope(
      canPop: true,
      child: Scaffold(
        backgroundColor: sem.canvas,
        appBar: AppBar(
          backgroundColor: sem.surface,
          surfaceTintColor: Colors.transparent,
          elevation: 0,
          centerTitle: true,
          bottom: PreferredSize(
            preferredSize: const Size.fromHeight(1.0),
            child: Divider(height: 1.0, color: sem.borderDefault),
          ),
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
            l10n.screenVerifyAccountTitle,
            style: TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 18,
              fontWeight: FontWeight.w700,
              color: sem.textPrimary,
            ),
          ),
        ),
        body: SafeArea(
          top: false,
          child: _isInitializing
              ? const Center(child: CircularProgressIndicator())
              : LayoutBuilder(
            builder: (context, constraints) {
              final horizontalPadding = constraints.maxWidth < 360 ? 14.0 : 16.0;
              final availableWidth =
                  (constraints.maxWidth - horizontalPadding * 2)
                      .clamp(0.0, ShipperSizes.maxContentWidth);
              final singleCol = availableWidth < 290 || textScale > 1.5;

              return SingleChildScrollView(
                keyboardDismissBehavior:
                    ScrollViewKeyboardDismissBehavior.onDrag,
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
                            Text(
                              l10n.screenVerifySectionHeading,
                              style: TextStyle(
                                fontFamily: ShipperTheme.fontFamily,
                                fontSize: 22,
                                fontWeight: FontWeight.w700,
                                color: sem.textPrimary,
                              ),
                            ),
                            const SizedBox(height: 14),

                            // Card 1: Full Name (4-part)
                            VerifySectionCard(
                              title: l10n.screenVerifyFullNameCardTitle,
                              child: _buildNameGrid(singleCol),
                            ),
                            const SizedBox(height: 16),

                            // Card 2: National ID Details
                            VerifySectionCard(
                              title: l10n.screenVerifyIdCardSectionTitle,
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  _buildReadOnlyDocType(),
                                  const SizedBox(height: 12),
                                  _buildNationalityField(),
                                  const SizedBox(height: 12),
                                  _buildOutlinedTextInput(
                                    field: VerifyIdentityField.idNumber,
                                    controller: _controller.idNumberController,
                                    focusNode: _controller.idNumberFocusNode,
                                    hint: l10n.screenVerifyIdNumberHint,
                                    keyboardType: TextInputType.number,
                                    inputFormatters: const [
                                      AsciiDigitsInputFormatter(),
                                    ],
                                    forceLtr: true,
                                  ),
                                  const SizedBox(height: 12),
                                  _buildOutlinedTextInput(
                                    field: VerifyIdentityField.issuingAuthority,
                                    controller:
                                        _controller.issuingAuthorityController,
                                    focusNode:
                                        _controller.issuingAuthorityFocusNode,
                                    hint: l10n.screenVerifyIssuingAuthorityHint,
                                  ),
                                  const SizedBox(height: 12),
                                  _buildDatesRow(singleCol),
                                  const SizedBox(height: 12),
                                  _buildOutlinedTextInput(
                                    field: VerifyIdentityField.placeOfBirth,
                                    controller:
                                        _controller.placeOfBirthController,
                                    focusNode:
                                        _controller.placeOfBirthFocusNode,
                                    hint: l10n.screenVerifyPlaceOfBirthHint,
                                    textInputAction: TextInputAction.done,
                                  ),
                                  const SizedBox(height: 12),
                                  _buildDatePickerField(
                                    field: VerifyIdentityField.birthDate,
                                    label: l10n.screenVerifyBirthDateLabel,
                                    selectedDate: _controller.birthDate,
                                    onTap: () => _pickDate(
                                      field: VerifyIdentityField.birthDate,
                                      current: _controller.birthDate,
                                      onSelected: _controller.setBirthDate,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(height: 16),

                            // Card 3: National ID Photos (hidden completely in VERIFIED + VALID)
                            if (_controller.showPhotosSection) ...[
                              VerifySectionCard(
                                title: l10n.screenVerifyPhotosSectionTitle,
                                child: Column(
                                  crossAxisAlignment:
                                      CrossAxisAlignment.stretch,
                                  children: [
                                    VerifyPhotoUploadTile(
                                      key: _fieldKeys[
                                          VerifyIdentityField.frontPhoto],
                                      title: l10n.screenVerifyPhotoFrontTitle,
                                      subtitle: _processingPhotoField ==
                                              VerifyIdentityField.frontPhoto
                                          ? l10n
                                              .screenVerifyPhotoProcessingLabel
                                          : (_controller.hasPhotoFor(
                                                  IdentityPhotoSlot.front)
                                              ? l10n
                                                  .screenVerifyPhotoAttachedLabel
                                              : l10n.screenVerifyPhotoFrontHint),
                                      attached: _controller.hasPhotoFor(
                                        IdentityPhotoSlot.front,
                                      ),
                                      localBytes: _controller
                                          .capturedPhotos[
                                              IdentityPhotoSlot.front]
                                          ?.bytes,
                                      serverDoc: _controller.serverDocFor(
                                        IdentityPhotoSlot.front,
                                      ),
                                      repository: widget.verificationRepository,
                                      isLoading: _processingPhotoField ==
                                          VerifyIdentityField.frontPhoto,
                                      errorText: _resolveErrorMessage(
                                        VerifyIdentityField.frontPhoto,
                                      ),
                                      onTap: _controller.isLocked
                                          ? null
                                          : () => _pickIdentityPhoto(
                                                VerifyIdentityField.frontPhoto,
                                              ),
                                    ),
                                    const SizedBox(height: 12),
                                    VerifyPhotoUploadTile(
                                      key: _fieldKeys[
                                          VerifyIdentityField.backPhoto],
                                      title: l10n.screenVerifyPhotoBackTitle,
                                      subtitle: _processingPhotoField ==
                                              VerifyIdentityField.backPhoto
                                          ? l10n
                                              .screenVerifyPhotoProcessingLabel
                                          : (_controller.hasPhotoFor(
                                                  IdentityPhotoSlot.back)
                                              ? l10n
                                                  .screenVerifyPhotoAttachedLabel
                                              : l10n.screenVerifyPhotoBackHint),
                                      attached: _controller.hasPhotoFor(
                                        IdentityPhotoSlot.back,
                                      ),
                                      localBytes: _controller
                                          .capturedPhotos[
                                              IdentityPhotoSlot.back]
                                          ?.bytes,
                                      serverDoc: _controller.serverDocFor(
                                        IdentityPhotoSlot.back,
                                      ),
                                      repository: widget.verificationRepository,
                                      isLoading: _processingPhotoField ==
                                          VerifyIdentityField.backPhoto,
                                      errorText: _resolveErrorMessage(
                                        VerifyIdentityField.backPhoto,
                                      ),
                                      onTap: _controller.isLocked
                                          ? null
                                          : () => _pickIdentityPhoto(
                                                VerifyIdentityField.backPhoto,
                                              ),
                                    ),
                                    const SizedBox(height: 12),
                                    VerifyPhotoUploadTile(
                                      key: _fieldKeys[
                                          VerifyIdentityField.selfiePhoto],
                                      title: l10n.screenVerifyPhotoSelfieTitle,
                                      subtitle: _processingPhotoField ==
                                              VerifyIdentityField.selfiePhoto
                                          ? l10n
                                              .screenVerifyPhotoProcessingLabel
                                          : (_controller.hasPhotoFor(
                                                  IdentityPhotoSlot.selfie)
                                              ? l10n
                                                  .screenVerifyPhotoAttachedLabel
                                              : l10n
                                                  .screenVerifyPhotoSelfieHint),
                                      attached: _controller.hasPhotoFor(
                                        IdentityPhotoSlot.selfie,
                                      ),
                                      localBytes: _controller
                                          .capturedPhotos[
                                              IdentityPhotoSlot.selfie]
                                          ?.bytes,
                                      serverDoc: _controller.serverDocFor(
                                        IdentityPhotoSlot.selfie,
                                      ),
                                      repository: widget.verificationRepository,
                                      isLoading: _processingPhotoField ==
                                          VerifyIdentityField.selfiePhoto,
                                      errorText: _resolveErrorMessage(
                                        VerifyIdentityField.selfiePhoto,
                                      ),
                                      onTap: _controller.isLocked
                                          ? null
                                          : () => _pickIdentityPhoto(
                                                VerifyIdentityField.selfiePhoto,
                                              ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                            if (_controller.showSubmitButton) ...[
                              const SizedBox(height: 20),
                              ElevatedButton(
                                onPressed: _isSubmitting ? null : _handleSubmit,
                                style: ElevatedButton.styleFrom(
                                  minimumSize: const Size(
                                    double.infinity,
                                    ShipperSizes.ctaHeight,
                                  ),
                                  backgroundColor: sem.primary,
                                  foregroundColor:
                                      Theme.of(context).colorScheme.onPrimary,
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  elevation: 0,
                                ),
                                child: _isSubmitting
                                    ? SizedBox(
                                        width: 22,
                                        height: 22,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2.2,
                                          color: Theme.of(context)
                                              .colorScheme
                                              .onPrimary,
                                        ),
                                      )
                                    : Text(
                                        (_controller.remoteState != null &&
                                                _controller.remoteState!.status
                                                        .toUpperCase() !=
                                                    'NOT_SUBMITTED')
                                            ? l10n.screenVerifyUpdateDataBtn
                                            : l10n.screenVerifySubmitBtn,
                                      ),
                              ),
                            ],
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
      ),
    );
  }

  Widget _buildNameGrid(bool singleCol) {
    final l10n = context.l10n;
    final f1 = _buildOutlinedTextInput(
      field: VerifyIdentityField.firstName,
      controller: _controller.firstNameController,
      focusNode: _controller.firstNameFocusNode,
      hint: l10n.screenRegisterFirstNameHint,
    );
    final f2 = _buildOutlinedTextInput(
      field: VerifyIdentityField.secondName,
      controller: _controller.secondNameController,
      focusNode: _controller.secondNameFocusNode,
      hint: l10n.screenRegisterSecondNameHint,
    );
    final f3 = _buildOutlinedTextInput(
      field: VerifyIdentityField.thirdName,
      controller: _controller.thirdNameController,
      focusNode: _controller.thirdNameFocusNode,
      hint: l10n.screenRegisterThirdNameHint,
    );
    final f4 = _buildOutlinedTextInput(
      field: VerifyIdentityField.lastName,
      controller: _controller.lastNameController,
      focusNode: _controller.lastNameFocusNode,
      hint: l10n.screenRegisterLastNameLabel,
    );

    if (singleCol) {
      return Column(
        children: [
          f1,
          const SizedBox(height: 10),
          f2,
          const SizedBox(height: 10),
          f3,
          const SizedBox(height: 10),
          f4,
        ],
      );
    }

    return Column(
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(child: f1),
            const SizedBox(width: 10),
            Expanded(child: f2),
          ],
        ),
        const SizedBox(height: 10),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(child: f3),
            const SizedBox(width: 10),
            Expanded(child: f4),
          ],
        ),
      ],
    );
  }

  Widget _buildDatesRow(bool singleCol) {
    final l10n = context.l10n;
    final issue = _buildDatePickerField(
      field: VerifyIdentityField.issueDate,
      label: l10n.screenVerifyIssueDateLabel,
      selectedDate: _controller.issueDate,
      onTap: () => _pickDate(
        field: VerifyIdentityField.issueDate,
        current: _controller.issueDate,
        lastDate: DateTime.now(),
        onSelected: _controller.setIssueDate,
      ),
    );
    final expiry = _buildDatePickerField(
      field: VerifyIdentityField.expiryDate,
      label: l10n.screenVerifyExpiryDateLabel,
      selectedDate: _controller.expiryDate,
      onTap: () => _pickDate(
        field: VerifyIdentityField.expiryDate,
        current: _controller.expiryDate,
        firstDate: DateTime.now(),
        onSelected: _controller.setExpiryDate,
      ),
    );

    if (singleCol) {
      return Column(
        children: [
          issue,
          const SizedBox(height: 10),
          expiry,
        ],
      );
    }

    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(child: issue),
        const SizedBox(width: 10),
        Expanded(child: expiry),
      ],
    );
  }

  Widget _buildOutlinedTextInput({
    required VerifyIdentityField field,
    required TextEditingController controller,
    required FocusNode focusNode,
    required String hint,
    TextInputType keyboardType = TextInputType.text,
    TextInputAction textInputAction = TextInputAction.next,
    List<TextInputFormatter>? inputFormatters,
    bool forceLtr = false,
  }) {
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    final errorColor = Theme.of(context).colorScheme.error;
    final errorText = _resolveErrorMessage(field);
    return TextField(
      key: _fieldKeys[field],
      controller: controller,
      focusNode: focusNode,
      enabled: !_controller.isLocked,
      onTap: () => _controller.clearErrorIfField(field),
      keyboardType: keyboardType,
      textInputAction: textInputAction,
      inputFormatters: inputFormatters,
      textDirection: forceLtr ? TextDirection.ltr : null,
      style: TextStyle(
        fontFamily: ShipperTheme.fontFamily,
        fontSize: 14,
        fontWeight: FontWeight.w600,
        color: sem.textPrimary,
      ),
      decoration: InputDecoration(
        hintText: hint,
        errorText: errorText,
        filled: true,
        fillColor: sem.surface,
        contentPadding: const EdgeInsetsDirectional.symmetric(
          horizontal: 14,
          vertical: 14,
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(
            color: sem.borderDefault,
            width: 1.2,
          ),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(
            color: sem.primary,
            width: 1.8,
          ),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(
            color: errorColor,
            width: 1.3,
          ),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(
            color: errorColor,
            width: 1.8,
          ),
        ),
      ),
    );
  }

  Widget _buildReadOnlyDocType() {
    final l10n = context.l10n;
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(
        horizontal: 14,
        vertical: 10,
      ),
      decoration: BoxDecoration(
        color: sem.surfaceSubtle,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: sem.borderDefault,
          width: 1.2,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            l10n.screenVerifyDocTypeLabel,
            style: TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 11.5,
              fontWeight: FontWeight.w500,
              color: sem.textSecondary,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            l10n.screenVerifyDocTypeValue,
            style: TextStyle(
              fontFamily: ShipperTheme.fontFamily,
              fontSize: 14.5,
              fontWeight: FontWeight.w700,
              color: sem.textPrimary,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildNationalityField() {
    final l10n = context.l10n;
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    final errorColor = Theme.of(context).colorScheme.error;
    final selectedLabel =
        _resolveNationalityLabel(_controller.nationalityCode);
    final errorText = _resolveErrorMessage(VerifyIdentityField.nationality);

    return Column(
      key: _fieldKeys[VerifyIdentityField.nationality],
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        InkWell(
          onTap: _openNationalityPicker,
          borderRadius: BorderRadius.circular(12),
          child: Container(
            constraints: const BoxConstraints(minHeight: 56),
            padding: const EdgeInsetsDirectional.symmetric(
              horizontal: 14,
              vertical: 8,
            ),
            decoration: BoxDecoration(
              color: sem.surface,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: errorText != null ? errorColor : sem.borderDefault,
                width: 1.2,
              ),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        l10n.screenVerifyNationalityLabel,
                        style: TextStyle(
                          fontFamily: ShipperTheme.fontFamily,
                          fontSize: 11.5,
                          fontWeight: FontWeight.w500,
                          color: sem.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        selectedLabel ?? l10n.screenVerifyNationalityPlaceholder,
                        style: TextStyle(
                          fontFamily: ShipperTheme.fontFamily,
                          fontSize: 13.5,
                          fontWeight: selectedLabel != null
                              ? FontWeight.w600
                              : FontWeight.w400,
                          color: selectedLabel != null
                              ? sem.textPrimary
                              : sem.textMuted,
                        ),
                      ),
                    ],
                  ),
                ),
                AppIcon(
                  AppIconName.chevronDown,
                  size: AppIconSize.sm,
                  color: sem.textSecondary,
                ),
              ],
            ),
          ),
        ),
        if (errorText != null) ...[
          const SizedBox(height: 6),
          Padding(
            padding: const EdgeInsetsDirectional.only(start: 12),
            child: Text(
              errorText,
              style: TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 12,
                fontWeight: FontWeight.w500,
                color: sem.danger,
              ),
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildDatePickerField({
    required VerifyIdentityField field,
    required String label,
    required DateTime? selectedDate,
    required VoidCallback onTap,
  }) {
    final sem =
        Theme.of(context).extension<HamoulaSemanticTheme>() ??
        HamoulaSemanticTheme.light;
    final errorColor = Theme.of(context).colorScheme.error;
    final errorText = _resolveErrorMessage(field);
    final formatted = selectedDate != null ? _formatDate(selectedDate) : null;

    return Column(
      key: _fieldKeys[field],
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(12),
          child: Container(
            constraints: const BoxConstraints(minHeight: 56),
            padding: const EdgeInsetsDirectional.symmetric(
              horizontal: 14,
              vertical: 8,
            ),
            decoration: BoxDecoration(
              color: sem.surface,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: errorText != null ? errorColor : sem.borderDefault,
                width: 1.2,
              ),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontFamily: ShipperTheme.fontFamily,
                          fontSize: 11.5,
                          fontWeight: FontWeight.w500,
                          color: sem.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Directionality(
                        textDirection: TextDirection.ltr,
                        child: Text(
                          formatted ?? label,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontFamily: ShipperTheme.fontFamily,
                            fontSize: 13.5,
                            fontWeight: formatted != null
                                ? FontWeight.w600
                                : FontWeight.w400,
                            color: formatted != null
                                ? sem.textPrimary
                                : sem.textMuted,
                            fontFeatures: const [FontFeature.tabularFigures()],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                AppIcon(
                  AppIconName.calendar,
                  size: AppIconSize.md,
                  color: sem.primary,
                ),
              ],
            ),
          ),
        ),
        if (errorText != null) ...[
          const SizedBox(height: 6),
          Padding(
            padding: const EdgeInsetsDirectional.only(start: 12),
            child: Text(
              errorText,
              style: TextStyle(
                fontFamily: ShipperTheme.fontFamily,
                fontSize: 12,
                fontWeight: FontWeight.w500,
                color: sem.danger,
              ),
            ),
          ),
        ],
      ],
    );
  }
}
