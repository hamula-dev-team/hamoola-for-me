import 'dart:async';

import 'package:driver_app/core/icons/app_icon.dart';
import 'package:driver_app/core/icons/app_icon_name.dart';
import 'package:driver_app/core/l10n/l10n_extension.dart';
import 'package:driver_app/core/l10n/locale_controller.dart';
import 'package:driver_app/core/session/driver_session_controller.dart';
import 'package:driver_app/core/theme/driver_theme.dart';
import 'package:driver_app/core/validation/form_validators.dart';
import 'package:driver_app/features/verification/data/driver_photo_capture_service.dart';
import 'package:driver_app/features/verification/data/driver_verification_repository.dart';
import 'package:driver_app/features/verification/domain/driver_verification_models.dart';
import 'package:driver_app/features/verification/presentation/controllers/verify_driver_controller.dart';
import 'package:driver_app/shared/widgets/system_message_dialog.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

export 'package:driver_app/features/verification/domain/driver_verification_models.dart'
    show DriverProfileDocumentSection;

/// Driver parallel KYC 3-step wizard (`Driver Type` -> `Personal ID` -> `License & Guarantee`).
class VerifyDriverScreen extends StatefulWidget {
  const VerifyDriverScreen({
    super.key,
    required this.localeController,
    required this.sessionController,
    required this.verificationRepository,
    this.photoCaptureService,
    this.loadRemoteOnInit = true,
    this.profileDocumentSection,
  });

  final LocaleController localeController;
  final DriverSessionController sessionController;
  final DriverVerificationRepository verificationRepository;
  final DriverPhotoCaptureService? photoCaptureService;
  final bool loadRemoteOnInit;
  final DriverProfileDocumentSection? profileDocumentSection;

  @override
  State<VerifyDriverScreen> createState() => _VerifyDriverScreenState();
}

class _VerifyDriverScreenState extends State<VerifyDriverScreen> {
  late final VerifyDriverController _controller;
  final ScrollController _scrollController = ScrollController();
  final Map<VerifyDriverField, GlobalKey> _fieldKeys = {
    for (final field in VerifyDriverField.values) field: GlobalKey(),
  };

  int _currentStep = 0;
  DriverPhotoSlot? _processingPhotoSlot;
  late bool _isInitializing = widget.loadRemoteOnInit;

  @override
  void initState() {
    super.initState();
    widget.sessionController.setActiveWork(true);
    _controller = VerifyDriverController(
      repository: widget.verificationRepository,
      photoCaptureService:
          widget.photoCaptureService ?? DeviceDriverPhotoCaptureService(),
      profileSection: widget.profileDocumentSection,
    );
    if (widget.loadRemoteOnInit) {
      WidgetsBinding.instance.addPostFrameCallback((_) async {
        if (!mounted) return;
        int? recoveredStep;
        try {
          await _controller.loadInitial();
          recoveredStep = await _controller.recoverPendingPhotoIfNeeded();
          if (!mounted) return;
          final remote = _controller.remoteState;
          if (remote != null) {
            _syncSession(remote);
          }
          if (mounted) {
            setState(() {
              if (recoveredStep != null &&
                  recoveredStep >= 0 &&
                  recoveredStep <= 2) {
                _currentStep = recoveredStep;
              }
              _isInitializing = false;
            });
          }
          final loadFailure = _controller.loadFailure;
          if (loadFailure != null && mounted) {
            if (loadFailure.code == 'errors.network.offline') {
              await showDriverDataFetchErrorDialog(context);
            } else {
              await showDriverSystemErrorDialog(
                context,
                message: context.l10n.errorUnknown,
              );
            }
          }
        } finally {
          if (mounted) {
            setState(() {
              if (recoveredStep != null &&
                  recoveredStep >= 0 &&
                  recoveredStep <= 2) {
                _currentStep = recoveredStep;
              }
              _isInitializing = false;
            });
          }
        }
      });
    }
  }

  void _syncSession(DriverVerificationState state) {
    widget.sessionController.setDriverType(_controller.driverType);
    if (state.isApproved) {
      widget.sessionController.setAccountStatus(DriverAccountStatus.active);
      widget.sessionController.setRejectionReason(null);
    } else if (state.isUnderReview || state.isLockedForReview) {
      widget.sessionController.setAccountStatus(DriverAccountStatus.underReview);
      widget.sessionController.setRejectionReason(null);
    } else if (state.isRejected) {
      widget.sessionController.setAccountStatus(DriverAccountStatus.rejected);
      widget.sessionController.setRejectionReason(state.rejectionReason);
    }
  }

  @override
  void dispose() {
    widget.sessionController.setActiveWork(false);
    _scrollController.dispose();
    _controller.dispose();
    super.dispose();
  }

  String? _fieldError(VerifyDriverField field) {
    if (_controller.activeErrorField != field ||
        _controller.activeErrorKey == null) {
      return null;
    }
    final l10n = context.l10n;
    return switch (_controller.activeErrorKey!) {
      VerifyDriverErrorKey.requiredField =>
        l10n.errorValidationDriverRequiredField,
      VerifyDriverErrorKey.invalidNameLength =>
        l10n.errorValidationDriverInvalidName,
      VerifyDriverErrorKey.invalidIdNumber =>
        l10n.errorValidationDriverInvalidIdNumber,
      VerifyDriverErrorKey.underAge => l10n.errorValidationDriverUnderAge,
      VerifyDriverErrorKey.issueDateBeforeBirth =>
        l10n.errorValidationDriverIssueBeforeBirth,
      VerifyDriverErrorKey.expiryBeforeIssue =>
        l10n.errorValidationDriverExpiryBeforeIssue,
      VerifyDriverErrorKey.expiredDate =>
        l10n.errorValidationDriverExpiredDate,
      VerifyDriverErrorKey.licenseTooLong =>
        l10n.errorValidationDriverLicenseTooLong,
      VerifyDriverErrorKey.attachmentRequired =>
        l10n.errorValidationDriverAttachmentRequired,
      VerifyDriverErrorKey.noChanges => l10n.errorValidationDriverNoChanges,
    };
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

  void _goNextStep() {
    FocusManager.instance.primaryFocus?.unfocus();
    if (_currentStep == 0) {
      setState(() {
        _currentStep = _controller.isAlreadyVerified ? 2 : 1;
      });
      _scrollToTop();
      return;
    }
    if (_currentStep == 1) {
      if (!_controller.validateIdentityStep()) {
        _scrollToActiveError();
        return;
      }
      setState(() => _currentStep = 2);
      _scrollToTop();
    }
  }

  void _goPrevStep() {
    FocusManager.instance.primaryFocus?.unfocus();
    if (_currentStep == 2) {
      setState(() {
        _currentStep = _controller.isAlreadyVerified ? 0 : 1;
      });
      _scrollToTop();
    } else if (_currentStep == 1) {
      setState(() => _currentStep = 0);
      _scrollToTop();
    }
  }

  void _scrollToTop() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scrollController.hasClients) {
        _scrollController.jumpTo(0);
      }
    });
  }

  Future<void> _pickDate(VerifyDriverField field, DateTime? current) async {
    if (_controller.isLocked) return;
    final now = DateTime.now();
    late final int minYear;
    late final int maxYear;
    late final DateTime initial;

    switch (field) {
      case VerifyDriverField.birthDate:
        minYear = 1940;
        maxYear = now.year - 18;
        initial = current ?? DateTime(now.year - 25, 1, 1);
      case VerifyDriverField.issueDate:
        minYear = (_controller.birthDate?.year ?? 1960).clamp(1940, now.year);
        maxYear = now.year;
        initial = current ?? now;
      case VerifyDriverField.expiryDate:
      case VerifyDriverField.licenseExpiryDate:
        minYear = now.year;
        maxYear = now.year + 25;
        initial = current ?? DateTime(now.year + 1, now.month, now.day);
      default:
        minYear = 1950;
        maxYear = 2055;
        initial = current ?? now;
    }

    final picked = await _showNumericWheelDatePicker(
      context: context,
      initialDate: initial,
      minYear: minYear,
      maxYear: maxYear,
    );
    if (picked != null) {
      _controller.setDate(field, picked);
    }
  }

  Future<void> _pickDoc(DriverPhotoSlot slot) async {
    if (_controller.isLocked || _processingPhotoSlot != null) return;
    final l10n = context.l10n;
    final source = await showModalBottomSheet<DriverPhotoCaptureSource>(
      context: context,
      backgroundColor: DriverColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(16, 16, 16, 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                l10n.screenVerifyDriverPhotoSourceTitle,
                style: const TextStyle(
                  fontFamily: DriverTheme.fontFamily,
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                  color: DriverColors.textPrimary,
                ),
              ),
              const SizedBox(height: 12),
              ListTile(
                leading: const AppIcon(
                  AppIconName.camera,
                  size: AppIconSize.md,
                  color: DriverColors.primary,
                ),
                title: Text(l10n.screenVerifyDriverPhotoSourceCamera),
                onTap: () => Navigator.pop(ctx, DriverPhotoCaptureSource.camera),
              ),
              ListTile(
                leading: const AppIcon(
                  AppIconName.idCard,
                  size: AppIconSize.md,
                  color: DriverColors.primary,
                ),
                title: Text(l10n.screenVerifyDriverPhotoSourceGallery),
                onTap: () => Navigator.pop(ctx, DriverPhotoCaptureSource.gallery),
              ),
            ],
          ),
        ),
      ),
    );
    if (source == null || !mounted) return;
    setState(() => _processingPhotoSlot = slot);
    try {
      await _controller.savePendingCameraContext(slot, _currentStep);
      await _controller.attachDocument(slot: slot, source: source);
    } on DriverPhotoCaptureException {
      if (!mounted) return;
      await showDriverSystemErrorDialog(
        context,
        message: l10n.errorUnknown,
      );
    } finally {
      if (mounted) {
        setState(() => _processingPhotoSlot = null);
      }
    }
  }

  Future<void> _submit() async {
    FocusManager.instance.primaryFocus?.unfocus();
    final section = widget.profileDocumentSection;
    final isUpdate = section != null ||
        (_controller.remoteState != null &&
            _controller.remoteState!.status.toUpperCase() != 'NOT_SUBMITTED');
    final res = await _controller.submit(
      includeIdentity:
          section == null || section == DriverProfileDocumentSection.nationalId,
      includeLicense:
          section == null || section == DriverProfileDocumentSection.drivingLicense,
      includeCommercialGuarantee: section == null ||
          section == DriverProfileDocumentSection.commercialGuarantee,
    );
    if (!mounted) return;
    if (res == null) {
      _scrollToActiveError();
      return;
    }
    final l10n = context.l10n;
    switch (res) {
      case DriverApiOk<DriverVerificationState>(:final value):
        await _controller.clearPendingRecovery();
        if (!mounted) return;
        _syncSession(value);
        unawaited(widget.sessionController.syncCurrentUserProfile());
        if (isUpdate) {
          await showDriverSuccessDialog(
            context,
            message: l10n.dialogDataUpdatedSuccess,
            buttonLabel: l10n.dialogAcknowledgeBtn,
          );
        } else {
          await showDriverSuccessDialog(
            context,
            message: l10n.screenVerifyDriverSubmitSuccess,
            buttonLabel: l10n.dialogBackToHomeBtn,
            onPressed: () {
              if (mounted) context.go('/home');
            },
          );
        }
      case DriverApiFailure<DriverVerificationState>(:final message, :final code):
        if (code == 'errors.network.offline') {
          await showDriverOfflineDialog(context);
        } else if (code == 'Verification.PersonalId.Submit.LockedForReview' ||
            (code ?? '').contains('LockedForReview')) {
          await showDriverSystemErrorDialog(
            context,
            message: l10n.dialogRequestUnderReview,
          );
        } else if (message.trim().isNotEmpty &&
            !(code ?? '').startsWith('http.5')) {
          await showDriverSystemErrorDialog(
            context,
            message: message.trim(),
          );
        } else {
          await showDriverSystemErrorDialog(
            context,
            message: l10n.errorUnknown,
          );
        }
    }
  }

  String? _fmt(DateTime? d) => d == null
      ? null
      : '${d.day.toString().padLeft(2, '0')} / ${d.month.toString().padLeft(2, '0')} / ${d.year}';

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _controller,
      builder: (context, _) {
        final l10n = context.l10n;
        final section = widget.profileDocumentSection;
        final totalSteps = _controller.isAlreadyVerified ? 2 : 3;
        final currentStepNumber = _controller.isAlreadyVerified
            ? (_currentStep == 0 ? 1 : 2)
            : (_currentStep + 1);
        final appBarTitle = switch (section) {
          DriverProfileDocumentSection.nationalId =>
            l10n.screenAccountNationalId,
          DriverProfileDocumentSection.drivingLicense =>
            l10n.screenAccountDrivingLicense,
          DriverProfileDocumentSection.commercialGuarantee =>
            l10n.screenAccountCommercialGuarantee,
          null => l10n.screenVerifyDriverAccountTitle,
        };

        return Scaffold(
          backgroundColor: DriverColors.background,
          appBar: AppBar(
            backgroundColor: DriverColors.surface,
            elevation: 0,
            scrolledUnderElevation: 0,
            centerTitle: true,
            title: Text(
              appBarTitle,
              style: const TextStyle(
                fontFamily: DriverTheme.fontFamily,
                fontSize: 17,
                fontWeight: FontWeight.w700,
                color: DriverColors.textPrimary,
              ),
            ),
            leading: BackButton(
              color: DriverColors.textPrimary,
              onPressed: () {
                if (section == null && _currentStep > 0) {
                  _goPrevStep();
                } else {
                  context.pop();
                }
              },
            ),
          ),
          body: (_isInitializing || _controller.isLoading)
              ? const Center(child: CircularProgressIndicator())
              : SafeArea(
                  child: Column(
                    children: [
                      if (section == null)
                        _StepProgressHeader(
                          currentStepNumber: currentStepNumber,
                          totalSteps: totalSteps,
                        ),
                      Expanded(
                        child: SingleChildScrollView(
                          controller: _scrollController,
                          keyboardDismissBehavior:
                              ScrollViewKeyboardDismissBehavior.onDrag,
                          padding: const EdgeInsetsDirectional.fromSTEB(
                            16,
                            14,
                            16,
                            24,
                          ),
                          child: Center(
                            child: ConstrainedBox(
                              constraints: const BoxConstraints(
                                maxWidth: DriverSizes.maxContentWidth,
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  if (section ==
                                      DriverProfileDocumentSection.nationalId)
                                    _buildIdentityStep(context)
                                  else if (section ==
                                      DriverProfileDocumentSection
                                          .drivingLicense)
                                    _buildLicenseStep(
                                      context,
                                      includeCommercialGuarantee: false,
                                    )
                                  else if (section ==
                                      DriverProfileDocumentSection
                                          .commercialGuarantee)
                                    _buildCommercialGuaranteeOnly(context)
                                  else if (_currentStep == 0)
                                    _buildDriverTypeStep(context)
                                  else if (_currentStep == 1)
                                    _buildIdentityStep(context)
                                  else
                                    _buildLicenseStep(context),
                                  if (!_controller.isLocked) ...[
                                    const SizedBox(height: 18),
                                    _buildPrimaryCtaButton(context),
                                  ],
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
        );
      },
    );
  }

  Widget _buildPrimaryCtaButton(BuildContext context) {
    final l10n = context.l10n;
    final isSingleSection = widget.profileDocumentSection != null;
    final isUpdate = isSingleSection ||
        (_controller.remoteState != null &&
            _controller.remoteState!.status.toUpperCase() != 'NOT_SUBMITTED');
    final isLastStep = isSingleSection || _currentStep == 2;
    final label = isLastStep
        ? (isUpdate
            ? l10n.screenVerifyUpdateDataBtn
            : l10n.screenVerifyDriverSubmitShortBtn)
        : l10n.screenVerifyDriverContinueBtn;

    return SizedBox(
      height: 48,
      child: ElevatedButton(
        style: ElevatedButton.styleFrom(
          backgroundColor: DriverColors.primary,
          foregroundColor: Colors.white,
          elevation: 0,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
          textStyle: const TextStyle(
            fontFamily: DriverTheme.fontFamily,
            fontSize: 15.5,
            fontWeight: FontWeight.w700,
          ),
        ),
        onPressed: isLastStep
            ? ((_controller.isLocked || _controller.isSubmitting) ? null : _submit)
            : _goNextStep,
        child: _controller.isSubmitting
            ? const SizedBox(
                width: 22,
                height: 22,
                child: CircularProgressIndicator(
                  strokeWidth: 2.2,
                  color: Colors.white,
                ),
              )
            : Text(label),
      ),
    );
  }

  Widget _buildDriverTypeStep(BuildContext context) {
    final l10n = context.l10n;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          l10n.screenVerifyDriverTypeChoiceTitle,
          style: const TextStyle(
            fontFamily: DriverTheme.fontFamily,
            fontSize: 20,
            fontWeight: FontWeight.w800,
            color: DriverColors.textPrimary,
          ),
        ),
        const SizedBox(height: 16),
        _DriverTypeCard(
          icon: AppIconName.truckNav,
          title: l10n.screenVerifyDriverTypeIndependent,
          description: l10n.screenVerifyDriverTypeIndependentCardDesc,
          selected: _controller.driverType == 'INDEPENDENT',
          enabled: !_controller.isLocked,
          onTap: () => _controller.setDriverType('INDEPENDENT'),
        ),
        const SizedBox(height: 12),
        _DriverTypeCard(
          icon: AppIconName.idCard,
          title: l10n.screenVerifyDriverTypeFleetCardTitle,
          description: l10n.screenVerifyDriverTypeFleetCardDesc,
          selected: _controller.driverType == 'FLEET',
          enabled: !_controller.isLocked,
          onTap: () => _controller.setDriverType('FLEET'),
        ),
      ],
    );
  }

  Widget _buildIdentityStep(BuildContext context) {
    final l10n = context.l10n;
    final isEn = Localizations.localeOf(context).languageCode == 'en';
    final nats = _controller.nationalities.isNotEmpty
        ? _controller.nationalities
        : [
            DriverNationalityItem(
              code: 'YE',
              nameAr: l10n.commonCountryYemen,
              nameEn: l10n.commonCountryYemen,
            ),
          ];
    final selectedNat = nats.any((n) => n.code == _controller.nationalityCode)
        ? _controller.nationalityCode
        : nats.first.code;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          l10n.screenVerifyDriverIdentitySectionHeading,
          style: const TextStyle(
            fontFamily: DriverTheme.fontFamily,
            fontSize: 20,
            fontWeight: FontWeight.w800,
            color: DriverColors.textPrimary,
          ),
        ),
        const SizedBox(height: 14),
        _SectionCard(
          title: l10n.screenVerifyDriverFullNameSection,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: _DriverInputBox(
                    fieldKey: _fieldKeys[VerifyDriverField.firstName],
                    controller: _controller.firstNameController,
                    focusNode: _controller.firstNameFocusNode,
                    hint: l10n.screenVerifyDriverFirstNameLabel,
                    enabled: !_controller.isLocked,
                    errorText: _fieldError(VerifyDriverField.firstName),
                    onTap: () => _controller
                        .clearErrorIfField(VerifyDriverField.firstName),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: _DriverInputBox(
                    fieldKey: _fieldKeys[VerifyDriverField.secondName],
                    controller: _controller.secondNameController,
                    focusNode: _controller.secondNameFocusNode,
                    hint: l10n.screenVerifyDriverSecondNameLabel,
                    enabled: !_controller.isLocked,
                    errorText: _fieldError(VerifyDriverField.secondName),
                    onTap: () => _controller
                        .clearErrorIfField(VerifyDriverField.secondName),
                  ),
                ),
              ],
            ),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: _DriverInputBox(
                    fieldKey: _fieldKeys[VerifyDriverField.thirdName],
                    controller: _controller.thirdNameController,
                    focusNode: _controller.thirdNameFocusNode,
                    hint: l10n.screenVerifyDriverThirdNameLabel,
                    enabled: !_controller.isLocked,
                    errorText: _fieldError(VerifyDriverField.thirdName),
                    onTap: () => _controller
                        .clearErrorIfField(VerifyDriverField.thirdName),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: _DriverInputBox(
                    fieldKey: _fieldKeys[VerifyDriverField.lastName],
                    controller: _controller.lastNameController,
                    focusNode: _controller.lastNameFocusNode,
                    hint: l10n.screenVerifyDriverLastNameLabel,
                    enabled: !_controller.isLocked,
                    errorText: _fieldError(VerifyDriverField.lastName),
                    onTap: () => _controller
                        .clearErrorIfField(VerifyDriverField.lastName),
                  ),
                ),
              ],
            ),
          ],
        ),
        const SizedBox(height: 14),
        _SectionCard(
          title: l10n.screenVerifyDriverIdDetailsSection,
          children: [
            _ReadOnlyValueBox(
              label: l10n.screenVerifyDriverDocTypeLabel,
              value: l10n.screenVerifyDriverDocTypeNationalId,
            ),
            const SizedBox(height: 10),
            _LabeledDropdownBox<String>(
              fieldKey: _fieldKeys[VerifyDriverField.nationalityCode],
              label: l10n.screenVerifyDriverNationalityLabel,
              value: selectedNat,
              errorText: _fieldError(VerifyDriverField.nationalityCode),
              items: [
                for (final nat in nats)
                  DropdownMenuItem(
                    value: nat.code,
                    child: Text(isEn ? nat.nameEn : nat.nameAr),
                  ),
              ],
              onChanged: _controller.isLocked
                  ? null
                  : (v) {
                      if (v != null) _controller.setNationalityCode(v);
                    },
            ),
            const SizedBox(height: 10),
            _DriverInputBox(
              fieldKey: _fieldKeys[VerifyDriverField.idNumber],
              controller: _controller.idNumberController,
              focusNode: _controller.idNumberFocusNode,
              hint: l10n.screenVerifyDriverIdNumberLabel,
              enabled: !_controller.isLocked,
              keyboardType: TextInputType.number,
              inputFormatters: [AsciiDigitsInputFormatter()],
              errorText: _fieldError(VerifyDriverField.idNumber),
              onTap: () =>
                  _controller.clearErrorIfField(VerifyDriverField.idNumber),
            ),
            _DriverInputBox(
              fieldKey: _fieldKeys[VerifyDriverField.issuingAuthority],
              controller: _controller.issuingAuthorityController,
              focusNode: _controller.issuingAuthorityFocusNode,
              hint: l10n.screenVerifyDriverIssuingAuthLabel,
              enabled: !_controller.isLocked,
              errorText: _fieldError(VerifyDriverField.issuingAuthority),
              onTap: () => _controller
                  .clearErrorIfField(VerifyDriverField.issuingAuthority),
            ),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: _LabeledDateBox(
                    fieldKey: _fieldKeys[VerifyDriverField.issueDate],
                    label: l10n.screenVerifyDriverIssueDateLabel,
                    value: _fmt(_controller.issueDate),
                    errorText: _fieldError(VerifyDriverField.issueDate),
                    onTap: () => _pickDate(
                      VerifyDriverField.issueDate,
                      _controller.issueDate,
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: _LabeledDateBox(
                    fieldKey: _fieldKeys[VerifyDriverField.expiryDate],
                    label: l10n.screenVerifyDriverExpiryDateLabel,
                    value: _fmt(_controller.expiryDate),
                    errorText: _fieldError(VerifyDriverField.expiryDate),
                    onTap: () => _pickDate(
                      VerifyDriverField.expiryDate,
                      _controller.expiryDate,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            _DriverInputBox(
              fieldKey: _fieldKeys[VerifyDriverField.placeOfBirth],
              controller: _controller.placeOfBirthController,
              focusNode: _controller.placeOfBirthFocusNode,
              hint: l10n.screenVerifyDriverBirthPlaceLabel,
              enabled: !_controller.isLocked,
              errorText: _fieldError(VerifyDriverField.placeOfBirth),
              onTap: () =>
                  _controller.clearErrorIfField(VerifyDriverField.placeOfBirth),
            ),
            _LabeledDateBox(
              fieldKey: _fieldKeys[VerifyDriverField.birthDate],
              label: l10n.screenVerifyDriverBirthDateLabel,
              value: _fmt(_controller.birthDate),
              errorText: _fieldError(VerifyDriverField.birthDate),
              onTap: () => _pickDate(
                VerifyDriverField.birthDate,
                _controller.birthDate,
              ),
            ),
          ],
        ),
        if (_controller.showPhotoSection) ...[
          const SizedBox(height: 14),
          _SectionCard(
            title: l10n.screenVerifyDriverIdPhotosSection,
            children: [
              _PhotoCaptureRow(
                fieldKey: _fieldKeys[VerifyDriverField.idFront],
                icon: AppIconName.camera,
                title: l10n.screenVerifyDriverIdFrontLabel,
                subtitle: l10n.screenVerifyDriverIdFrontSubtitle,
                attached: _controller.hasDoc(DriverPhotoSlot.idFront),
                photo: _controller.photoFor(DriverPhotoSlot.idFront),
                remoteBytes:
                    _controller.remotePhotoFor(DriverPhotoSlot.idFront),
                isLoadingRemote:
                    _controller.isRemotePhotoLoading(DriverPhotoSlot.idFront),
                hasRemoteError:
                    _controller.hasRemotePhotoError(DriverPhotoSlot.idFront),
                errorText: _fieldError(VerifyDriverField.idFront),
                onTap: _controller.isLocked
                    ? null
                    : () => _pickDoc(DriverPhotoSlot.idFront),
                onRemove: _controller.isLocked
                    ? null
                    : () => _controller.removeDocument(DriverPhotoSlot.idFront),
              ),
              const SizedBox(height: 10),
              _PhotoCaptureRow(
                fieldKey: _fieldKeys[VerifyDriverField.idBack],
                icon: AppIconName.camera,
                title: l10n.screenVerifyDriverIdBackLabel,
                subtitle: l10n.screenVerifyDriverIdBackSubtitle,
                attached: _controller.hasDoc(DriverPhotoSlot.idBack),
                photo: _controller.photoFor(DriverPhotoSlot.idBack),
                remoteBytes: _controller.remotePhotoFor(DriverPhotoSlot.idBack),
                isLoadingRemote:
                    _controller.isRemotePhotoLoading(DriverPhotoSlot.idBack),
                hasRemoteError:
                    _controller.hasRemotePhotoError(DriverPhotoSlot.idBack),
                errorText: _fieldError(VerifyDriverField.idBack),
                onTap: _controller.isLocked
                    ? null
                    : () => _pickDoc(DriverPhotoSlot.idBack),
                onRemove: _controller.isLocked
                    ? null
                    : () => _controller.removeDocument(DriverPhotoSlot.idBack),
              ),
              const SizedBox(height: 10),
              _PhotoCaptureRow(
                fieldKey: _fieldKeys[VerifyDriverField.selfieWithId],
                icon: AppIconName.camera,
                title: l10n.screenVerifyDriverSelfieLabel,
                subtitle: l10n.screenVerifyDriverSelfieSubtitle,
                attached: _controller.hasDoc(DriverPhotoSlot.selfieWithId),
                photo: _controller.photoFor(DriverPhotoSlot.selfieWithId),
                remoteBytes:
                    _controller.remotePhotoFor(DriverPhotoSlot.selfieWithId),
                isLoadingRemote: _controller
                    .isRemotePhotoLoading(DriverPhotoSlot.selfieWithId),
                hasRemoteError: _controller
                    .hasRemotePhotoError(DriverPhotoSlot.selfieWithId),
                errorText: _fieldError(VerifyDriverField.selfieWithId),
                onTap: _controller.isLocked
                    ? null
                    : () => _pickDoc(DriverPhotoSlot.selfieWithId),
                onRemove: _controller.isLocked
                    ? null
                    : () => _controller
                        .removeDocument(DriverPhotoSlot.selfieWithId),
              ),
            ],
          ),
        ],
      ],
    );
  }

  Widget _buildLicenseStep(
    BuildContext context, {
    bool includeCommercialGuarantee = true,
  }) {
    final l10n = context.l10n;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          l10n.screenVerifyDriverLicenseSectionHeading,
          style: const TextStyle(
            fontFamily: DriverTheme.fontFamily,
            fontSize: 20,
            fontWeight: FontWeight.w800,
            color: DriverColors.textPrimary,
          ),
        ),
        const SizedBox(height: 14),
        _SectionCard(
          children: [
            _DriverInputBox(
              fieldKey: _fieldKeys[VerifyDriverField.licenseNumber],
              controller: _controller.licenseNumberController,
              focusNode: _controller.licenseNumberFocusNode,
              hint: l10n.screenVerifyDriverLicenseNumberLabel,
              enabled: !_controller.isLocked,
              errorText: _fieldError(VerifyDriverField.licenseNumber),
              onTap: () => _controller
                  .clearErrorIfField(VerifyDriverField.licenseNumber),
            ),
            _LabeledDropdownBox<String>(
              fieldKey: _fieldKeys[VerifyDriverField.licenseCategory],
              label: l10n.screenVerifyDriverLicenseCategoryLabel,
              value: const {
                'HEAVY_TRANSPORT',
                'MEDIUM_TRANSPORT',
                'PUBLIC_WORKS',
              }.contains(_controller.licenseCategory)
                  ? _controller.licenseCategory
                  : 'HEAVY_TRANSPORT',
              errorText: _fieldError(VerifyDriverField.licenseCategory),
              items: [
                DropdownMenuItem(
                  value: 'HEAVY_TRANSPORT',
                  child: Text(l10n.screenVerifyDriverLicenseCatHeavy),
                ),
                DropdownMenuItem(
                  value: 'MEDIUM_TRANSPORT',
                  child: Text(l10n.screenVerifyDriverLicenseCatMedium),
                ),
                DropdownMenuItem(
                  value: 'PUBLIC_WORKS',
                  child: Text(l10n.screenVerifyDriverLicenseCatPublicWorks),
                ),
              ],
              onChanged: _controller.isLocked
                  ? null
                  : (v) {
                      if (v != null) _controller.setLicenseCategory(v);
                    },
            ),
            const SizedBox(height: 10),
            _LabeledDateBox(
              fieldKey: _fieldKeys[VerifyDriverField.licenseExpiryDate],
              label: l10n.screenVerifyDriverLicenseExpiryLabel,
              value: _fmt(_controller.licenseExpiryDate),
              errorText: _fieldError(VerifyDriverField.licenseExpiryDate),
              onTap: () => _pickDate(
                VerifyDriverField.licenseExpiryDate,
                _controller.licenseExpiryDate,
              ),
            ),
          ],
        ),
        if (_controller.showPhotoSection) ...[
          const SizedBox(height: 14),
          _SectionCard(
            children: [
              _PhotoCaptureRow(
                fieldKey: _fieldKeys[VerifyDriverField.licenseFront],
                icon: AppIconName.camera,
                title: l10n.screenVerifyDriverLicenseFrontLabel,
                subtitle: l10n.screenVerifyDriverLicenseFrontSubtitle,
                attached: _controller.hasDoc(DriverPhotoSlot.licenseFront),
                photo: _controller.photoFor(DriverPhotoSlot.licenseFront),
                remoteBytes:
                    _controller.remotePhotoFor(DriverPhotoSlot.licenseFront),
                isLoadingRemote: _controller
                    .isRemotePhotoLoading(DriverPhotoSlot.licenseFront),
                hasRemoteError: _controller
                    .hasRemotePhotoError(DriverPhotoSlot.licenseFront),
                errorText: _fieldError(VerifyDriverField.licenseFront),
                onTap: _controller.isLocked
                    ? null
                    : () => _pickDoc(DriverPhotoSlot.licenseFront),
                onRemove: _controller.isLocked
                    ? null
                    : () => _controller
                        .removeDocument(DriverPhotoSlot.licenseFront),
              ),
              const SizedBox(height: 10),
              _PhotoCaptureRow(
                fieldKey: _fieldKeys[VerifyDriverField.licenseBack],
                icon: AppIconName.camera,
                title: l10n.screenVerifyDriverLicenseBackLabel,
                subtitle: l10n.screenVerifyDriverLicenseBackSubtitle,
                attached: _controller.hasDoc(DriverPhotoSlot.licenseBack),
                photo: _controller.photoFor(DriverPhotoSlot.licenseBack),
                remoteBytes:
                    _controller.remotePhotoFor(DriverPhotoSlot.licenseBack),
                isLoadingRemote: _controller
                    .isRemotePhotoLoading(DriverPhotoSlot.licenseBack),
                hasRemoteError: _controller
                    .hasRemotePhotoError(DriverPhotoSlot.licenseBack),
                errorText: _fieldError(VerifyDriverField.licenseBack),
                onTap: _controller.isLocked
                    ? null
                    : () => _pickDoc(DriverPhotoSlot.licenseBack),
                onRemove: _controller.isLocked
                    ? null
                    : () => _controller
                        .removeDocument(DriverPhotoSlot.licenseBack),
              ),
              if (includeCommercialGuarantee && _controller.isIndependent) ...[
                const SizedBox(height: 10),
                _PhotoCaptureRow(
                  fieldKey: _fieldKeys[VerifyDriverField.commercialGuarantee],
                  icon: AppIconName.documentUpload,
                  title: l10n.screenVerifyDriverGuaranteeTitle,
                  subtitle: l10n.screenVerifyDriverGuaranteeSubtitle,
                  attached:
                      _controller.hasDoc(DriverPhotoSlot.commercialGuarantee),
                  photo:
                      _controller.photoFor(DriverPhotoSlot.commercialGuarantee),
                  remoteBytes: _controller
                      .remotePhotoFor(DriverPhotoSlot.commercialGuarantee),
                  isLoadingRemote: _controller.isRemotePhotoLoading(
                    DriverPhotoSlot.commercialGuarantee,
                  ),
                  hasRemoteError: _controller.hasRemotePhotoError(
                    DriverPhotoSlot.commercialGuarantee,
                  ),
                  errorText:
                      _fieldError(VerifyDriverField.commercialGuarantee),
                  onTap: _controller.isLocked
                      ? null
                      : () => _pickDoc(DriverPhotoSlot.commercialGuarantee),
                  onRemove: _controller.isLocked
                      ? null
                      : () => _controller.removeDocument(
                            DriverPhotoSlot.commercialGuarantee,
                          ),
                ),
              ],
            ],
          ),
        ],
      ],
    );
  }

  Widget _buildCommercialGuaranteeOnly(BuildContext context) {
    final l10n = context.l10n;
    if (_controller.isFleetGuaranteeBlocked) {
      return const SizedBox.shrink();
    }
    if (!_controller.showPhotoSection) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _SectionCard(
            children: [
              _ReadOnlyValueBox(
                label: l10n.screenAccountCommercialGuarantee,
                value: l10n.screenAccountBadgeApproved,
              ),
            ],
          ),
        ],
      );
    }
    final locked = _controller.isLocked;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _SectionCard(
          children: [
            _PhotoCaptureRow(
              fieldKey: _fieldKeys[VerifyDriverField.commercialGuarantee],
              icon: AppIconName.documentUpload,
              title: l10n.screenVerifyDriverGuaranteeTitle,
              subtitle: l10n.screenVerifyDriverGuaranteeSubtitle,
              attached: _controller.hasDoc(DriverPhotoSlot.commercialGuarantee),
              photo: _controller.photoFor(DriverPhotoSlot.commercialGuarantee),
              remoteBytes: _controller
                  .remotePhotoFor(DriverPhotoSlot.commercialGuarantee),
              isLoadingRemote: _controller
                  .isRemotePhotoLoading(DriverPhotoSlot.commercialGuarantee),
              hasRemoteError: _controller
                  .hasRemotePhotoError(DriverPhotoSlot.commercialGuarantee),
              errorText: _fieldError(VerifyDriverField.commercialGuarantee),
              onTap: locked
                  ? null
                  : () => _pickDoc(DriverPhotoSlot.commercialGuarantee),
              onRemove: locked
                  ? null
                  : () => _controller
                      .removeDocument(DriverPhotoSlot.commercialGuarantee),
            ),
          ],
        ),
      ],
    );
  }
}

class _StepProgressHeader extends StatelessWidget {
  const _StepProgressHeader({
    required this.currentStepNumber,
    required this.totalSteps,
  });

  final int currentStepNumber;
  final int totalSteps;

  @override
  Widget build(BuildContext context) {
    final stepText = context.l10n.screenVerifyDriverStepOf(
      currentStepNumber,
      totalSteps,
    );
    return Container(
      color: DriverColors.surface,
      padding: const EdgeInsetsDirectional.fromSTEB(16, 8, 16, 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            stepText,
            style: const TextStyle(
              fontFamily: DriverTheme.fontFamily,
              fontSize: 13,
              fontWeight: FontWeight.w700,
              color: DriverColors.primary,
            ),
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              for (var i = 1; i <= totalSteps; i++) ...[
                if (i > 1) const SizedBox(width: 6),
                Expanded(
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 200),
                    height: 4,
                    decoration: BoxDecoration(
                      color: i <= currentStepNumber
                          ? DriverColors.primary
                          : DriverColors.borderDefault,
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }
}

class _SectionCard extends StatelessWidget {
  const _SectionCard({this.title, required this.children});

  final String? title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsetsDirectional.all(14),
      decoration: BoxDecoration(
        color: DriverColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: DriverColors.borderDefault),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (title != null) ...[
            Text(
              title!,
              style: const TextStyle(
                fontFamily: DriverTheme.fontFamily,
                fontSize: 15,
                fontWeight: FontWeight.w700,
                color: DriverColors.textPrimary,
              ),
            ),
            const SizedBox(height: 12),
          ],
          ...children,
        ],
      ),
    );
  }
}

class _DriverTypeCard extends StatelessWidget {
  const _DriverTypeCard({
    required this.icon,
    required this.title,
    required this.description,
    required this.selected,
    required this.enabled,
    required this.onTap,
  });

  final AppIconName icon;
  final String title;
  final String description;
  final bool selected;
  final bool enabled;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: enabled ? onTap : null,
      borderRadius: BorderRadius.circular(14),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 160),
        padding: const EdgeInsetsDirectional.all(16),
        decoration: BoxDecoration(
          color: DriverColors.surface,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: selected ? DriverColors.primary : DriverColors.borderDefault,
            width: selected ? 1.6 : 1.0,
          ),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            Container(
              width: 48,
              height: 48,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: selected
                    ? DriverColors.orangeBadgeBg
                    : DriverColors.readOnlyPillBg,
                borderRadius: BorderRadius.circular(12),
              ),
              child: AppIcon(
                icon,
                size: AppIconSize.md,
                color:
                    selected ? DriverColors.primary : DriverColors.textPrimary,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: const TextStyle(
                      fontFamily: DriverTheme.fontFamily,
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                      color: DriverColors.textPrimary,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    description,
                    style: const TextStyle(
                      fontFamily: DriverTheme.fontFamily,
                      fontSize: 12.5,
                      color: DriverColors.textSecondary,
                      height: 1.4,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 10),
            Container(
              width: 22,
              height: 22,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: selected ? DriverColors.primary : Colors.transparent,
                border: Border.all(
                  color: selected
                      ? DriverColors.primary
                      : DriverColors.borderDefault,
                  width: 1.6,
                ),
              ),
              child: selected
                  ? const Center(
                      child: AppIcon(
                        AppIconName.check,
                        size: AppIconSize.xs,
                        color: Colors.white,
                      ),
                    )
                  : null,
            ),
          ],
        ),
      ),
    );
  }
}

class _DriverInputBox extends StatelessWidget {
  const _DriverInputBox({
    this.fieldKey,
    required this.controller,
    this.focusNode,
    required this.hint,
    required this.enabled,
    required this.errorText,
    required this.onTap,
    this.keyboardType,
    this.inputFormatters,
  });

  final GlobalKey? fieldKey;
  final TextEditingController controller;
  final FocusNode? focusNode;
  final String hint;
  final bool enabled;
  final String? errorText;
  final VoidCallback onTap;
  final TextInputType? keyboardType;
  final List<TextInputFormatter>? inputFormatters;

  @override
  Widget build(BuildContext context) {
    return Padding(
      key: fieldKey,
      padding: const EdgeInsetsDirectional.only(bottom: 10),
      child: TextField(
        controller: controller,
        focusNode: focusNode,
        enabled: enabled,
        onTap: onTap,
        keyboardType: keyboardType,
        inputFormatters: inputFormatters,
        style: const TextStyle(
          fontFamily: DriverTheme.fontFamily,
          fontSize: 14,
          color: DriverColors.textPrimary,
        ),
        decoration: InputDecoration(
          hintText: hint,
          errorText: errorText,
          contentPadding: const EdgeInsetsDirectional.symmetric(
            horizontal: 14,
            vertical: 14,
          ),
        ),
      ),
    );
  }
}

class _ReadOnlyValueBox extends StatelessWidget {
  const _ReadOnlyValueBox({
    required this.label,
    required this.value,
  });

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsetsDirectional.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: DriverColors.readOnlyPillBg,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: const TextStyle(
              fontFamily: DriverTheme.fontFamily,
              fontSize: 11.5,
              color: DriverColors.textSecondary,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            value,
            style: const TextStyle(
              fontFamily: DriverTheme.fontFamily,
              fontSize: 14,
              fontWeight: FontWeight.w700,
              color: DriverColors.textPrimary,
            ),
          ),
        ],
      ),
    );
  }
}

class _LabeledDropdownBox<T> extends StatelessWidget {
  const _LabeledDropdownBox({
    this.fieldKey,
    required this.label,
    required this.value,
    required this.items,
    required this.errorText,
    required this.onChanged,
  });

  final GlobalKey? fieldKey;
  final String label;
  final T? value;
  final List<DropdownMenuItem<T>> items;
  final String? errorText;
  final ValueChanged<T?>? onChanged;

  @override
  Widget build(BuildContext context) {
    return Column(
      key: fieldKey,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsetsDirectional.fromSTEB(14, 8, 12, 4),
          decoration: BoxDecoration(
            color: DriverColors.surface,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: errorText != null
                  ? DriverColors.error
                  : DriverColors.borderDefault,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: const TextStyle(
                  fontFamily: DriverTheme.fontFamily,
                  fontSize: 11.5,
                  color: DriverColors.textSecondary,
                ),
              ),
              DropdownButtonHideUnderline(
                child: DropdownButton<T>(
                  value: value,
                  isExpanded: true,
                  isDense: true,
                  icon: const AppIcon(
                    AppIconName.chevronDown,
                    size: AppIconSize.sm,
                    color: DriverColors.textSecondary,
                  ),
                  style: const TextStyle(
                    fontFamily: DriverTheme.fontFamily,
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                    color: DriverColors.textPrimary,
                  ),
                  items: items,
                  onChanged: onChanged,
                ),
              ),
            ],
          ),
        ),
        if (errorText != null)
          Padding(
            padding: const EdgeInsetsDirectional.only(start: 12, top: 4),
            child: Text(
              errorText!,
              style: const TextStyle(color: DriverColors.error, fontSize: 12),
            ),
          ),
      ],
    );
  }
}

class _LabeledDateBox extends StatelessWidget {
  const _LabeledDateBox({
    this.fieldKey,
    required this.label,
    required this.value,
    required this.errorText,
    required this.onTap,
  });

  final GlobalKey? fieldKey;
  final String label;
  final String? value;
  final String? errorText;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final hasValue = value != null && value!.isNotEmpty;
    return Column(
      key: fieldKey,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(12),
          child: Container(
            constraints: const BoxConstraints(minHeight: 54),
            padding: const EdgeInsetsDirectional.symmetric(
              horizontal: 14,
              vertical: 10,
            ),
            decoration: BoxDecoration(
              color: DriverColors.surface,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: errorText != null
                    ? DriverColors.error
                    : DriverColors.borderDefault,
              ),
            ),
            child: Row(
              children: [
                Expanded(
                  child: hasValue
                      ? Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Text(
                              label,
                              style: const TextStyle(
                                fontFamily: DriverTheme.fontFamily,
                                fontSize: 11.5,
                                color: DriverColors.textSecondary,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              value!,
                              textDirection: TextDirection.ltr,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontFamily: DriverTheme.fontFamily,
                                fontSize: 13.5,
                                fontWeight: FontWeight.w600,
                                color: DriverColors.textPrimary,
                              ),
                            ),
                          ],
                        )
                      : Text(
                          label,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontFamily: DriverTheme.fontFamily,
                            fontSize: 13.5,
                            fontWeight: FontWeight.w400,
                            color: DriverColors.textSecondary,
                          ),
                        ),
                ),
                const SizedBox(width: 8),
                const AppIcon(
                  AppIconName.calendar,
                  size: AppIconSize.sm,
                  color: DriverColors.textSecondary,
                ),
              ],
            ),
          ),
        ),
        if (errorText != null)
          Padding(
            padding: const EdgeInsetsDirectional.only(start: 12, top: 4),
            child: Text(
              errorText!,
              style: const TextStyle(color: DriverColors.error, fontSize: 12),
            ),
          ),
      ],
    );
  }
}

class _PhotoCaptureRow extends StatelessWidget {
  const _PhotoCaptureRow({
    this.fieldKey,
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.attached,
    required this.photo,
    this.remoteBytes,
    this.isLoadingRemote = false,
    this.hasRemoteError = false,
    required this.errorText,
    required this.onTap,
    this.onRemove,
  });

  final GlobalKey? fieldKey;
  final AppIconName icon;
  final String title;
  final String subtitle;
  final bool attached;
  final CapturedDriverDocument? photo;
  final Uint8List? remoteBytes;
  final bool isLoadingRemote;
  final bool hasRemoteError;
  final String? errorText;
  final VoidCallback? onTap;
  final VoidCallback? onRemove;

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final previewBytes = photo?.bytes ?? remoteBytes;
    final hasAnyPreview = previewBytes != null;
    final borderColor = errorText != null
        ? DriverColors.error
        : attached
            ? DriverColors.success
            : DriverColors.borderDefault;

    return Column(
      key: fieldKey,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(12),
          child: Container(
            padding: const EdgeInsetsDirectional.all(12),
            decoration: BoxDecoration(
              color: DriverColors.surface,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: borderColor,
                width: errorText != null || attached ? 1.5 : 1.0,
              ),
            ),
            child: Row(
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(10),
                  child: Container(
                    width: 44,
                    height: 44,
                    color: attached
                        ? DriverColors.success.withValues(alpha: 0.12)
                        : DriverColors.orangeBadgeBg,
                    alignment: Alignment.center,
                    child: hasAnyPreview
                        ? _ProtectedPhotoThumbnail(bytes: previewBytes)
                        : isLoadingRemote
                            ? const SizedBox(
                                width: 20,
                                height: 20,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                ),
                              )
                            : hasRemoteError
                                ? const AppIcon(
                                    AppIconName.shieldAlert,
                                    size: AppIconSize.md,
                                    color: DriverColors.error,
                                  )
                                : AppIcon(
                                    attached ? AppIconName.check : icon,
                                    size: AppIconSize.md,
                                    color: attached
                                        ? DriverColors.success
                                        : DriverColors.primary,
                                  ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title,
                        style: const TextStyle(
                          fontFamily: DriverTheme.fontFamily,
                          fontSize: 13.5,
                          fontWeight: FontWeight.w700,
                          color: DriverColors.textPrimary,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        hasRemoteError && !hasAnyPreview
                            ? l10n.screenVerifyDriverPhotoLoadError
                            : subtitle,
                        style: TextStyle(
                          fontFamily: DriverTheme.fontFamily,
                          fontSize: 12,
                          color: hasRemoteError && !hasAnyPreview
                              ? DriverColors.error
                              : attached
                                  ? DriverColors.success
                                  : DriverColors.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
                if (hasAnyPreview && onTap != null) ...[
                  const SizedBox(width: 6),
                  TextButton(
                    style: TextButton.styleFrom(
                      minimumSize: const Size(0, 32),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 4,
                      ),
                      foregroundColor: DriverColors.primary,
                    ),
                    onPressed: onTap,
                    child: Text(
                      l10n.screenVerifyDriverPhotoReplaceBtn,
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
                if (photo != null && onRemove != null)
                  TextButton(
                    style: TextButton.styleFrom(
                      minimumSize: const Size(0, 32),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 4,
                      ),
                      foregroundColor: DriverColors.error,
                    ),
                    onPressed: onRemove,
                    child: Text(
                      l10n.screenVerifyDriverPhotoDeleteBtn,
                      style: const TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
        if (errorText != null)
          Padding(
            padding: const EdgeInsetsDirectional.only(start: 12, top: 4),
            child: Text(
              errorText!,
              style: const TextStyle(color: DriverColors.error, fontSize: 12),
            ),
          ),
      ],
    );
  }
}

class _ProtectedPhotoThumbnail extends StatefulWidget {
  const _ProtectedPhotoThumbnail({required this.bytes});

  final Uint8List bytes;

  @override
  State<_ProtectedPhotoThumbnail> createState() =>
      _ProtectedPhotoThumbnailState();
}

class _ProtectedPhotoThumbnailState extends State<_ProtectedPhotoThumbnail> {
  late MemoryImage _provider;

  @override
  void initState() {
    super.initState();
    _provider = MemoryImage(widget.bytes);
  }

  @override
  void didUpdateWidget(covariant _ProtectedPhotoThumbnail oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!identical(oldWidget.bytes, widget.bytes)) {
      _provider.evict();
      _provider = MemoryImage(widget.bytes);
    }
  }

  @override
  void dispose() {
    _provider.evict();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Image(
      image: ResizeImage(_provider, width: 128),
      width: 44,
      height: 44,
      fit: BoxFit.cover,
      errorBuilder: (context, error, stackTrace) => const AppIcon(
        AppIconName.shieldAlert,
        size: AppIconSize.md,
        color: DriverColors.error,
      ),
    );
  }
}

/// Numeric 3-wheel date picker (`Day` on Right, `Month` in Middle, `Year` on Left).
Future<DateTime?> _showNumericWheelDatePicker({
  required BuildContext context,
  required DateTime initialDate,
  required int minYear,
  required int maxYear,
}) {
  return showModalBottomSheet<DateTime>(
    context: context,
    backgroundColor: DriverColors.surface,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (sheetCtx) => _NumericWheelDateSheet(
      initialDate: initialDate,
      minYear: minYear,
      maxYear: maxYear,
    ),
  );
}

class _NumericWheelDateSheet extends StatefulWidget {
  const _NumericWheelDateSheet({
    required this.initialDate,
    required this.minYear,
    required this.maxYear,
  });

  final DateTime initialDate;
  final int minYear;
  final int maxYear;

  @override
  State<_NumericWheelDateSheet> createState() => _NumericWheelDateSheetState();
}

class _NumericWheelDateSheetState extends State<_NumericWheelDateSheet> {
  late int _year;
  late int _month;
  late int _day;

  late final FixedExtentScrollController _dayCtrl;
  late final FixedExtentScrollController _monthCtrl;
  late final FixedExtentScrollController _yearCtrl;

  @override
  void initState() {
    super.initState();
    _year = widget.initialDate.year.clamp(widget.minYear, widget.maxYear);
    _month = widget.initialDate.month.clamp(1, 12);
    _day = widget.initialDate.day.clamp(1, _daysInMonth(_year, _month));
    _dayCtrl = FixedExtentScrollController(initialItem: _day - 1);
    _monthCtrl = FixedExtentScrollController(initialItem: _month - 1);
    _yearCtrl = FixedExtentScrollController(initialItem: _year - widget.minYear);
  }

  @override
  void dispose() {
    _dayCtrl.dispose();
    _monthCtrl.dispose();
    _yearCtrl.dispose();
    super.dispose();
  }

  int _daysInMonth(int year, int month) => DateUtils.getDaysInMonth(year, month);

  void _clampDayIfNeeded() {
    final maxDays = _daysInMonth(_year, _month);
    if (_day > maxDays) {
      _day = maxDays;
      _dayCtrl.jumpToItem(_day - 1);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.l10n;
    final maxDays = _daysInMonth(_year, _month);
    final yearCount = widget.maxYear - widget.minYear + 1;

    return SafeArea(
      child: Padding(
        padding: const EdgeInsetsDirectional.fromSTEB(16, 14, 16, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 36,
              height: 4,
              margin: const EdgeInsetsDirectional.only(bottom: 14),
              decoration: BoxDecoration(
                color: DriverColors.borderDefault,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
            Directionality(
              textDirection: TextDirection.rtl,
              child: Column(
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          l10n.screenVerifyDriverDateDay,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            color: DriverColors.textSecondary,
                          ),
                        ),
                      ),
                      Expanded(
                        child: Text(
                          l10n.screenVerifyDriverDateMonth,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            color: DriverColors.textSecondary,
                          ),
                        ),
                      ),
                      Expanded(
                        child: Text(
                          l10n.screenVerifyDriverDateYear,
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            fontSize: 12.5,
                            fontWeight: FontWeight.w700,
                            color: DriverColors.textSecondary,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 6),
                  SizedBox(
                    height: 176,
                    child: Stack(
                      alignment: Alignment.center,
                      children: [
                        IgnorePointer(
                          child: Container(
                            height: 40,
                            decoration: BoxDecoration(
                              color: DriverColors.orangeBadgeBg,
                              borderRadius: BorderRadius.circular(10),
                              border: Border.all(
                                color:
                                    DriverColors.primary.withValues(alpha: 0.4),
                              ),
                            ),
                          ),
                        ),
                        Row(
                          children: [
                            // Day on the Right (first in RTL Row)
                            Expanded(
                              child: _NumericWheelColumn(
                                controller: _dayCtrl,
                                count: maxDays,
                                labelForIndex: (idx) =>
                                    (idx + 1).toString().padLeft(2, '0'),
                                selectedIndex: _day - 1,
                                onChanged: (idx) {
                                  setState(() => _day = idx + 1);
                                },
                              ),
                            ),
                            // Month in the Middle
                            Expanded(
                              child: _NumericWheelColumn(
                                controller: _monthCtrl,
                                count: 12,
                                labelForIndex: (idx) =>
                                    (idx + 1).toString().padLeft(2, '0'),
                                selectedIndex: _month - 1,
                                onChanged: (idx) {
                                  setState(() {
                                    _month = idx + 1;
                                    _clampDayIfNeeded();
                                  });
                                },
                              ),
                            ),
                            // Year on the Left (last in RTL Row)
                            Expanded(
                              child: _NumericWheelColumn(
                                controller: _yearCtrl,
                                count: yearCount,
                                labelForIndex: (idx) =>
                                    '${widget.minYear + idx}',
                                selectedIndex: _year - widget.minYear,
                                onChanged: (idx) {
                                  setState(() {
                                    _year = widget.minYear + idx;
                                    _clampDayIfNeeded();
                                  });
                                },
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: SizedBox(
                    height: 44,
                    child: OutlinedButton(
                      style: OutlinedButton.styleFrom(
                        minimumSize: const Size(0, 44),
                      ),
                      onPressed: () => Navigator.of(context).pop(),
                      child: Text(l10n.screenVerifyDriverDateCancel),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  flex: 2,
                  child: SizedBox(
                    height: 44,
                    child: ElevatedButton(
                      style: ElevatedButton.styleFrom(
                        minimumSize: const Size(0, 44),
                      ),
                      onPressed: () => Navigator.of(context)
                          .pop(DateTime(_year, _month, _day)),
                      child: Text(l10n.screenVerifyDriverDateConfirm),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _NumericWheelColumn extends StatelessWidget {
  const _NumericWheelColumn({
    required this.controller,
    required this.count,
    required this.labelForIndex,
    required this.selectedIndex,
    required this.onChanged,
  });

  final FixedExtentScrollController controller;
  final int count;
  final String Function(int index) labelForIndex;
  final int selectedIndex;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    return ListWheelScrollView.useDelegate(
      controller: controller,
      itemExtent: 40,
      physics: const FixedExtentScrollPhysics(),
      perspective: 0.003,
      diameterRatio: 1.5,
      onSelectedItemChanged: onChanged,
      childDelegate: ListWheelChildBuilderDelegate(
        childCount: count,
        builder: (context, idx) {
          final isSelected = idx == selectedIndex;
          return Center(
            child: Text(
              labelForIndex(idx),
              style: TextStyle(
                fontFamily: DriverTheme.fontFamily,
                fontSize: isSelected ? 19 : 15,
                fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                color: isSelected
                    ? DriverColors.primary
                    : DriverColors.textSecondary,
              ),
            ),
          );
        },
      ),
    );
  }
}
