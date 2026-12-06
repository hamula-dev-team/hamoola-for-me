import 'dart:typed_data';

import 'package:image_picker/image_picker.dart';
import 'package:flutter_application/core/network/api_exceptions.dart';
import 'package:flutter_application/core/theme/app_colors.dart';
import 'package:flutter_application/core/theme/app_typography.dart';
import 'package:flutter_application/core/utils/safe_media_picker.dart';
import 'package:flutter_application/core/widgets/buttons/hamula_button.dart';
import 'package:flutter_application/core/widgets/inputs/hamula_text_field.dart';
import 'package:flutter_application/features/auth/data/models/profile_dtos.dart';
import 'package:flutter_application/features/driver/presentation/widgets/document_upload_card.dart';
import 'package:flutter_application/features/driver/presentation/widgets/protected_document_preview_sheet.dart';
import 'package:material_ui/material_ui.dart';

import '../../data/models/individual_merchant_draft_dtos.dart';
import '../../data/repositories/merchant_commercial_repository.dart';

typedef MerchantMediaPicker = Future<SafePickedMedia?> Function({
  required bool allowPdf,
});

class IndividualMerchantVerificationScreen extends StatefulWidget {
  final VoidCallback? onBack;
  final VoidCallback? onSubmitted;
  final MerchantCommercialRepository? repository;
  final MerchantMediaPicker? mediaPicker;

  const IndividualMerchantVerificationScreen({
    super.key,
    this.onBack,
    this.onSubmitted,
    this.repository,
    this.mediaPicker,
  });

  @override
  State<IndividualMerchantVerificationScreen> createState() =>
      _IndividualMerchantVerificationScreenState();
}

class _IndividualMerchantVerificationScreenState
    extends State<IndividualMerchantVerificationScreen> {
  final _businessNameCtrl = TextEditingController();
  final _regNumberCtrl = TextEditingController();
  final _issuingOfficeCtrl = TextEditingController();
  final _regDateCtrl = TextEditingController();
  final _expiryDateCtrl = TextEditingController();
  final _cityCtrl = TextEditingController();
  final _addressCtrl = TextEditingController();
  final _taxNumberCtrl = TextEditingController();

  CommercialMerchantDraftViewDto? _draft;
  bool _loading = true;
  bool _busy = false;
  bool _usePdfRegistry = true;
  String? _loadError;
  String? _bannerError;
  List<String> _missingFields = const [];
  List<String> _missingDocuments = const [];

  MerchantCommercialRepository get _repo =>
      widget.repository ?? MerchantCommercialRepository.instance;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _businessNameCtrl.dispose();
    _regNumberCtrl.dispose();
    _issuingOfficeCtrl.dispose();
    _regDateCtrl.dispose();
    _expiryDateCtrl.dispose();
    _cityCtrl.dispose();
    _addressCtrl.dispose();
    _taxNumberCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _loadError = null;
      _bannerError = null;
    });
    try {
      final draft = await _repo.getCommercialDraft();
      if (!mounted) return;
      _applyDraft(draft);
      setState(() => _loading = false);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _loadError = _friendlyError(e);
      });
    }
  }

  void _applyDraft(CommercialMerchantDraftViewDto draft) {
    _draft = draft;
    final data = draft.individualMerchant;
    _businessNameCtrl.text = data?.businessName ?? '';
    _regNumberCtrl.text = data?.commercialRegistrationNumber ?? '';
    _issuingOfficeCtrl.text = data?.issuingOffice ?? '';
    _regDateCtrl.text = data?.registrationDate ?? '';
    _expiryDateCtrl.text = data?.renewalOrExpiryDate ?? '';
    _cityCtrl.text = data?.city ?? '';
    _addressCtrl.text = data?.registeredAddress ?? '';
    _taxNumberCtrl.text = data?.taxNumber ?? '';

    final hasFrontOrBack = _findDoc(draft, 'CommercialRegistryFront') != null ||
        _findDoc(draft, 'CommercialRegistryBack') != null;
    final hasPdf = _findDoc(draft, 'CommercialRegistryPdf') != null;
    if (hasFrontOrBack && !hasPdf) {
      _usePdfRegistry = false;
    } else if (hasPdf) {
      _usePdfRegistry = true;
    }
  }

  CommercialDraftDocumentDto? _findDoc(
    CommercialMerchantDraftViewDto? draft,
    String docType,
  ) {
    if (draft == null) return null;
    for (final doc in draft.documents) {
      if (doc.documentType == docType && !doc.isSuperseded) {
        return doc;
      }
    }
    return null;
  }

  ProfileDocumentDto? _toProfileDoc(CommercialDraftDocumentDto? doc) {
    if (doc == null) return null;
    return ProfileDocumentDto(
      id: doc.documentId,
      type: doc.documentType,
      fileName: doc.fileName,
      contentType: doc.mimeType,
      length: doc.fileSizeBytes,
      documentStatus: doc.documentStatus,
      rejectionReason: doc.rejectionReason,
      uploadedAtUtc: doc.uploadedAtUtc,
    );
  }

  bool get _isReadOnly => !(_draft?.isEditable ?? true);

  String get _statusLabel {
    final draft = _draft;
    if (draft == null) return 'غير مكتمل';
    if (draft.isApproved) return 'معتمد';
    if (draft.isFrozen) return 'موقوف مؤقتاً';
    if (draft.isSubmitted) return 'قيد المراجعة';
    if (draft.isActionRequired) return 'مطلوب تعديل';
    return 'غير مكتمل';
  }

  Color get _statusColor {
    final draft = _draft;
    if (draft == null) return AppColors.textSubtle;
    if (draft.isApproved) return AppColors.success;
    if (draft.isSubmitted) return AppColors.primaryGold;
    if (draft.isActionRequired || draft.isFrozen) return AppColors.errorText;
    return AppColors.textSubtle;
  }

  Future<void> _pickDate(TextEditingController ctrl) async {
    if (_isReadOnly || _busy) return;
    final initial = DateTime.tryParse(ctrl.text) ?? DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(1970),
      lastDate: DateTime(2060),
    );
    if (picked != null && mounted) {
      final m = picked.month.toString().padLeft(2, '0');
      final d = picked.day.toString().padLeft(2, '0');
      setState(() {
        ctrl.text = '${picked.year}-$m-$d';
      });
    }
  }

  Future<bool> _save({bool showSuccessSnack = true}) async {
    final draft = _draft;
    if (draft == null || _isReadOnly || _busy) return false;
    setState(() {
      _busy = true;
      _bannerError = null;
    });
    try {
      final updated = await _repo.saveIndividualMerchantDraft(
        UpdateIndividualMerchantDraftRequestDto(
          expectedEditVersion: draft.editVersion,
          businessName: _businessNameCtrl.text.trim(),
          commercialRegistrationNumber: _regNumberCtrl.text.trim(),
          issuingOffice: _issuingOfficeCtrl.text.trim(),
          registrationDate: _regDateCtrl.text.trim().isEmpty
              ? null
              : _regDateCtrl.text.trim(),
          renewalOrExpiryDate: _expiryDateCtrl.text.trim().isEmpty
              ? null
              : _expiryDateCtrl.text.trim(),
          city: _cityCtrl.text.trim(),
          registeredAddress: _addressCtrl.text.trim(),
          taxNumber: _taxNumberCtrl.text.trim().isEmpty
              ? null
              : _taxNumberCtrl.text.trim(),
        ),
      );
      if (!mounted) return false;
      setState(() {
        _applyDraft(updated);
        _busy = false;
      });
      if (showSuccessSnack) {
        _showSnack('تم حفظ البيانات التجارية');
      }
      return true;
    } catch (e) {
      if (!mounted) return false;
      setState(() {
        _busy = false;
        _bannerError = _friendlyError(e);
      });
      return false;
    }
  }

  Future<void> _uploadOrReplaceDoc(String docType, {required bool allowPdf}) async {
    final draft = _draft;
    if (draft == null || _isReadOnly || _busy) return;
    try {
      final picked = widget.mediaPicker != null
          ? await widget.mediaPicker!(allowPdf: allowPdf)
          : (allowPdf
              ? await SafeMediaPicker.pickFile(
                  allowedExtensions: const ['pdf', 'jpg', 'jpeg', 'png'],
                )
              : await SafeMediaPicker.pickImage(ImageSource.gallery));
      if (picked == null || !mounted) return;

      setState(() {
        _busy = true;
        _bannerError = null;
      });

      final result = await _repo.uploadOrReplaceCommercialDocument(
        documentType: docType,
        fileBytes: picked.bytes,
        fileName: picked.fileName,
        contentType: picked.contentType,
        expectedEditVersion: draft.editVersion,
      );
      if (!mounted) return;
      setState(() {
        _applyDraft(result.latestDraft);
        _missingDocuments = _missingDocuments
            .where((d) => d != docType && d != 'CommercialRegistryDocument')
            .toList();
        _busy = false;
      });
      _showSnack('تم حفظ المستند');
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _bannerError = _friendlyError(e);
      });
    }
  }

  Future<void> _deleteDoc(CommercialDraftDocumentDto doc) async {
    final draft = _draft;
    if (draft == null || _isReadOnly || _busy) return;
    setState(() {
      _busy = true;
      _bannerError = null;
    });
    try {
      final updated = await _repo.deleteCommercialDocument(
        documentId: doc.documentId,
        expectedEditVersion: draft.editVersion,
      );
      if (!mounted) return;
      setState(() {
        _applyDraft(updated);
        _busy = false;
      });
      _showSnack('تم حذف المستند');
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _bannerError = _friendlyError(e);
      });
    }
  }

  Future<void> _previewDoc(String title, CommercialDraftDocumentDto doc) async {
    await ProtectedDocumentPreviewSheet.show(
      context,
      title: title,
      fileName: doc.fileName,
      mimeType: doc.mimeType,
      fetchBytes: () async {
        final response = await _repo.previewDocument(doc.documentId);
        return Uint8List.fromList(response.bodyBytes);
      },
    );
  }

  Future<void> _submit() async {
    if (_isReadOnly || _busy) return;
    final saved = await _save(showSuccessSnack: false);
    if (!saved || !mounted) return;

    final draft = _draft;
    if (draft == null) return;

    setState(() {
      _busy = true;
      _bannerError = null;
    });
    try {
      final readiness = await _repo.getReadiness();
      if (!mounted) return;
      if (!readiness.isReady) {
        setState(() {
          _missingFields = readiness.missingFields;
          _missingDocuments = readiness.missingDocuments;
          _bannerError = 'يرجى استكمال الحقول والمستندات المطلوبة قبل الإرسال.';
          _busy = false;
        });
        return;
      }

      await _repo.submitCommercialDraft(
        expectedEditVersion: readiness.editVersion,
      );
      final refreshed = await _repo.getCommercialDraft();
      if (!mounted) return;
      setState(() {
        _applyDraft(refreshed);
        _missingFields = const [];
        _missingDocuments = const [];
        _busy = false;
      });
      _showSnack('تم إرسال البيانات التجارية للمراجعة');
      widget.onSubmitted?.call();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _bannerError = _friendlyError(e);
      });
    }
  }

  String _friendlyError(Object error) {
    if (error is ApiException) {
      if (error.message.trim().isNotEmpty) return error.message;
    }
    if (error is SafeMediaPickException) return error.message;
    return 'تعذر إتمام العملية. يرجى المحاولة مجدداً.';
  }

  void _showSnack(String text) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(text, style: AppTypography.cairo())),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        backgroundColor:
            isDark ? AppColors.navyDark : AppColors.backgroundLight,
        appBar: AppBar(
          title: Text(
            'البيانات التجارية',
            style: AppTypography.cairo(fontWeight: FontWeight.w800),
          ),
          centerTitle: true,
          leading: IconButton(
            onPressed: widget.onBack ?? () => Navigator.of(context).maybePop(),
            icon: const Icon(Icons.arrow_forward_rounded),
          ),
        ),
        body: _loading
            ? const Center(child: CircularProgressIndicator())
            : _loadError != null && _draft == null
                ? _buildRetry()
                : RefreshIndicator(
                    onRefresh: _load,
                    child: ListView(
                      padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
                      children: [
                        _buildStatusHeader(),
                        if (_bannerError != null) ...[
                          const SizedBox(height: 12),
                          _buildErrorBox(_bannerError!),
                        ],
                        if (_missingFields.isNotEmpty ||
                            _missingDocuments.isNotEmpty) ...[
                          const SizedBox(height: 12),
                          _buildMissingBox(),
                        ],
                        const SizedBox(height: 16),
                        _buildFormSection(),
                        const SizedBox(height: 16),
                        _buildDocumentsSection(),
                        if (!_isReadOnly) ...[
                          const SizedBox(height: 20),
                          Row(
                            children: [
                              Expanded(
                                child: HamulaButton(
                                  label: 'حفظ',
                                  variant: HamulaButtonVariant.outlined,
                                  isLoading: _busy,
                                  onPressed: _busy ? null : () => _save(),
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                flex: 2,
                                child: HamulaButton(
                                  label: 'إرسال للمراجعة',
                                  isLoading: _busy,
                                  onPressed: _busy ? null : _submit,
                                ),
                              ),
                            ],
                          ),
                        ],
                      ],
                    ),
                  ),
      ),
    );
  }

  Widget _buildRetry() => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                _loadError ?? 'تعذر تحميل البيانات',
                textAlign: TextAlign.center,
                style: AppTypography.cairo(),
              ),
              const SizedBox(height: 12),
              OutlinedButton.icon(
                onPressed: _load,
                icon: const Icon(Icons.refresh_rounded),
                label: Text('إعادة المحاولة', style: AppTypography.cairo()),
              ),
            ],
          ),
        ),
      );

  Widget _buildStatusHeader() => Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: _statusColor.withValues(alpha: 0.1),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: _statusColor.withValues(alpha: 0.35)),
        ),
        child: Row(
          children: [
            Icon(
              _draft?.isApproved == true
                  ? Icons.verified_rounded
                  : Icons.info_outline_rounded,
              color: _statusColor,
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                'حالة التوثيق التجاري: $_statusLabel',
                style: AppTypography.cairo(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                  color: _statusColor,
                ),
              ),
            ),
          ],
        ),
      );

  Widget _buildErrorBox(String message) => Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: AppColors.errorBg,
          borderRadius: BorderRadius.circular(12),
        ),
        child: Text(
          message,
          style: AppTypography.cairo(
            fontSize: 13,
            color: AppColors.errorText,
            fontWeight: FontWeight.w600,
          ),
        ),
      );

  Widget _buildMissingBox() {
    final labels = <String>[
      ..._missingFields.map(_fieldLabel),
      ..._missingDocuments.map(_docLabel),
    ];
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.goldLighter,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'النواقص المطلوبة:',
            style: AppTypography.cairo(
              fontSize: 13,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            labels.join(' • '),
            style: AppTypography.cairo(fontSize: 12.5),
          ),
        ],
      ),
    );
  }

  String _fieldLabel(String key) => switch (key) {
        'BusinessName' || 'businessName' => 'الاسم التجاري',
        'CommercialRegistrationNumber' ||
        'commercialRegistrationNumber' =>
          'رقم السجل التجاري',
        'IssuingOffice' || 'issuingOffice' => 'جهة الإصدار',
        'RegistrationDate' || 'registrationDate' => 'تاريخ الإصدار',
        'RenewalOrExpiryDate' || 'renewalOrExpiryDate' => 'تاريخ الانتهاء',
        'City' || 'city' => 'المدينة',
        'RegisteredAddress' || 'registeredAddress' => 'العنوان المسجل',
        _ => key,
      };

  String _docLabel(String key) => switch (key) {
        'CommercialRegistryDocument' ||
        'CommercialRegistryPdf' =>
          'مستند السجل التجاري',
        'CommercialRegistryFront' => 'السجل التجاري (الأمام)',
        'CommercialRegistryBack' => 'السجل التجاري (الخلف)',
        'TaxCard' => 'البطاقة الضريبية',
        _ => key,
      };

  Widget _buildFormSection() => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          HamulaTextField(
            controller: _businessNameCtrl,
            label: 'الاسم التجاري *',
            enabled: !_isReadOnly,
          ),
          const SizedBox(height: 12),
          HamulaTextField(
            controller: _regNumberCtrl,
            label: 'رقم السجل التجاري *',
            enabled: !_isReadOnly,
          ),
          const SizedBox(height: 12),
          HamulaTextField(
            controller: _issuingOfficeCtrl,
            label: 'جهة الإصدار *',
            enabled: !_isReadOnly,
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: GestureDetector(
                  onTap: () => _pickDate(_regDateCtrl),
                  child: AbsorbPointer(
                    child: HamulaTextField(
                      controller: _regDateCtrl,
                      label: 'تاريخ الإصدار *',
                      enabled: !_isReadOnly,
                      suffixIcon:
                          const Icon(Icons.calendar_today_outlined, size: 18),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: GestureDetector(
                  onTap: () => _pickDate(_expiryDateCtrl),
                  child: AbsorbPointer(
                    child: HamulaTextField(
                      controller: _expiryDateCtrl,
                      label: 'تاريخ الانتهاء *',
                      enabled: !_isReadOnly,
                      suffixIcon:
                          const Icon(Icons.calendar_today_outlined, size: 18),
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          HamulaTextField(
            controller: _cityCtrl,
            label: 'المدينة *',
            enabled: !_isReadOnly,
          ),
          const SizedBox(height: 12),
          HamulaTextField(
            controller: _addressCtrl,
            label: 'العنوان المسجل *',
            enabled: !_isReadOnly,
          ),
          const SizedBox(height: 12),
          HamulaTextField(
            controller: _taxNumberCtrl,
            label: 'الرقم الضريبي (اختياري)',
            enabled: !_isReadOnly,
          ),
        ],
      );

  Widget _buildDocumentsSection() {
    final pdfDoc = _findDoc(_draft, 'CommercialRegistryPdf');
    final frontDoc = _findDoc(_draft, 'CommercialRegistryFront');
    final backDoc = _findDoc(_draft, 'CommercialRegistryBack');
    final taxDoc = _findDoc(_draft, 'TaxCard');

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'السجل التجاري',
          style: AppTypography.cairo(fontSize: 15, fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 8),
        SegmentedButton<bool>(
          segments: [
            ButtonSegment<bool>(
              value: true,
              label: Text('ملف PDF', style: AppTypography.cairo(fontSize: 12.5)),
            ),
            ButtonSegment<bool>(
              value: false,
              label: Text('صورة الوجهين', style: AppTypography.cairo(fontSize: 12.5)),
            ),
          ],
          selected: {_usePdfRegistry},
          onSelectionChanged: _isReadOnly
              ? null
              : (v) => setState(() => _usePdfRegistry = v.first),
        ),
        const SizedBox(height: 12),
        if (_usePdfRegistry)
          DocumentUploadCard(
            title: 'السجل التجاري (PDF)',
            allowedFormatsHint: 'PDF أو صورة واضحة',
            isRequired: true,
            document: _toProfileDoc(pdfDoc),
            isReadOnly: _isReadOnly,
            isBusy: _busy,
            hasError: _missingDocuments.contains('CommercialRegistryDocument'),
            onUploadOrReplace: () =>
                _uploadOrReplaceDoc('CommercialRegistryPdf', allowPdf: true),
            onDelete: pdfDoc == null ? null : () => _deleteDoc(pdfDoc),
            onPreview: pdfDoc == null
                ? null
                : () => _previewDoc('السجل التجاري', pdfDoc),
          )
        else ...[
          DocumentUploadCard(
            title: 'السجل التجاري — الوجه الأمامي',
            allowedFormatsHint: 'صورة واضحة (JPG / PNG)',
            isRequired: true,
            document: _toProfileDoc(frontDoc),
            isReadOnly: _isReadOnly,
            isBusy: _busy,
            hasError: _missingDocuments.contains('CommercialRegistryDocument'),
            onUploadOrReplace: () =>
                _uploadOrReplaceDoc('CommercialRegistryFront', allowPdf: false),
            onDelete: frontDoc == null ? null : () => _deleteDoc(frontDoc),
            onPreview: frontDoc == null
                ? null
                : () => _previewDoc('السجل التجاري (الأمام)', frontDoc),
          ),
          const SizedBox(height: 10),
          DocumentUploadCard(
            title: 'السجل التجاري — الوجه الخلفي',
            allowedFormatsHint: 'صورة واضحة (JPG / PNG)',
            isRequired: true,
            document: _toProfileDoc(backDoc),
            isReadOnly: _isReadOnly,
            isBusy: _busy,
            hasError: _missingDocuments.contains('CommercialRegistryDocument'),
            onUploadOrReplace: () =>
                _uploadOrReplaceDoc('CommercialRegistryBack', allowPdf: false),
            onDelete: backDoc == null ? null : () => _deleteDoc(backDoc),
            onPreview: backDoc == null
                ? null
                : () => _previewDoc('السجل التجاري (الخلف)', backDoc),
          ),
        ],
        const SizedBox(height: 12),
        DocumentUploadCard(
          title: 'البطاقة الضريبية (اختياري)',
          allowedFormatsHint: 'PDF أو صورة (JPG / PNG)',
          isRequired: false,
          document: _toProfileDoc(taxDoc),
          isReadOnly: _isReadOnly,
          isBusy: _busy,
          onUploadOrReplace: () =>
              _uploadOrReplaceDoc('TaxCard', allowPdf: true),
          onDelete: taxDoc == null ? null : () => _deleteDoc(taxDoc),
          onPreview: taxDoc == null
              ? null
              : () => _previewDoc('البطاقة الضريبية', taxDoc),
        ),
      ],
    );
  }
}
