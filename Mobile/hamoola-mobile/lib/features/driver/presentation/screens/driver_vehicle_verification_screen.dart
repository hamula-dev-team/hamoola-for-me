import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_application/core/theme/app_typography.dart';
import 'package:image_picker/image_picker.dart';

import '../../../../core/network/api_exceptions.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../auth/data/models/profile_dtos.dart';
import '../../../auth/data/repositories/auth_repository.dart';
import '../../../auth/data/repositories/profile_repository.dart';

/// Driver transport unit registration, backed by the encrypted profile draft
/// and UserManagement APIs.
class DriverVehicleVerificationScreen extends StatefulWidget {
  final VoidCallback? onBack;
  final VoidCallback? onSkip;
  final ValueChanged<bool>? onVerificationComplete;

  const DriverVehicleVerificationScreen({
    super.key,
    this.onBack,
    this.onSkip,
    this.onVerificationComplete,
  });

  @override
  State<DriverVehicleVerificationScreen> createState() =>
      _DriverVehicleVerificationScreenState();
}

class _DriverVehicleVerificationScreenState
    extends State<DriverVehicleVerificationScreen> {
  static const Map<String, String> _vehicleLabels = {
    'Tractor': 'قاطرة',
    'TractorWithTrailer': 'قاطرة مع مقطورة',
    'HeavyTruck': 'شاحنة نقل ثقيل',
    'DumpTruck': 'شاحنة قلاب',
    'RefrigeratedTruck': 'شاحنة مبردة (براد)',
    'Dyna': 'دينا',
    'TankerTruck': 'شاحنة صهريجية (تانكر)',
    'HeavyEquipmentTransportTruck': 'شاحنة نقل معدات ثقيلة',
  };

  static const List<String> _bodyTypes = [
    'صندوق مغلق',
    'صندوق مفتوح (جوانب)',
    'سطحة مكشوفة',
    'براد (تبريد وتجميد)',
    'صهريج سوائل',
    'ناقلة معدات وآليات ثقيلة',
    'ناقلة حاويات',
    'قلاب',
    'هيكل مخصص آخر',
  ];

  static const Map<String, String> _fieldLabels = {
    'maximumCapacityKg': 'الحمولة القصوى (كجم)',
    'volumeM3': 'السعة الحجمية (م³) — اختياري',
    'unit.manufacturer': 'الماركة',
    'unit.model': 'الموديل',
    'unit.year': 'سنة الصنع',
    'unit.plateNumber': 'رقم اللوحة',
    'unit.chassisNumber': 'رقم الهيكل (الشاصي)',
    'unit.color': 'اللون',
    'unit.bodyType': 'نوع الهيكل',
    'unit.registrationCardNumber': 'رقم كرت التسجيل',
    'unit.registrationIssueDate': 'تاريخ إصدار كرت التسجيل',
    'unit.registrationExpiryDate': 'تاريخ انتهاء كرت التسجيل — إن وجد',
    'unit.registrationIssuingAuthority': 'جهة إصدار كرت التسجيل',
    'trailer.trailerType': 'نوع المقطورة',
    'trailer.manufacturer': 'ماركة المقطورة — اختياري',
    'trailer.model': 'موديل المقطورة — اختياري',
    'trailer.year': 'سنة صنع المقطورة',
    'trailer.plateNumber': 'رقم لوحة المقطورة',
    'trailer.chassisNumber': 'رقم هيكل المقطورة',
    'trailer.color': 'لون المقطورة — اختياري',
    'trailer.bodyType': 'نوع هيكل المقطورة',
    'trailer.registrationCardNumber': 'رقم كرت تسجيل المقطورة',
    'trailer.registrationIssueDate': 'تاريخ إصدار كرت المقطورة',
    'trailer.registrationExpiryDate': 'تاريخ انتهاء كرت المقطورة — إن وجد',
    'trailer.registrationIssuingAuthority': 'جهة إصدار كرت المقطورة',
  };

  static const List<String> _unitFields = [
    'unit.manufacturer',
    'unit.model',
    'unit.year',
    'unit.plateNumber',
    'unit.chassisNumber',
    'unit.color',
    'unit.bodyType',
    'unit.registrationCardNumber',
    'unit.registrationIssueDate',
    'unit.registrationExpiryDate',
    'unit.registrationIssuingAuthority',
  ];
  static const List<String> _trailerFields = [
    'trailer.trailerType',
    'trailer.manufacturer',
    'trailer.model',
    'trailer.year',
    'trailer.plateNumber',
    'trailer.chassisNumber',
    'trailer.color',
    'trailer.bodyType',
    'trailer.registrationCardNumber',
    'trailer.registrationIssueDate',
    'trailer.registrationExpiryDate',
    'trailer.registrationIssuingAuthority',
  ];
  static const List<String> _documentSuffixes = [
    'Front',
    'Back',
    'Side',
    'Plate',
    'RegistrationFront',
    'RegistrationBack',
    'Ownership',
  ];

  final _formKey = GlobalKey<FormState>();
  final Map<String, TextEditingController> _controllers = {
    for (final key in [
      'maximumCapacityKg',
      'volumeM3',
      ..._unitFields,
      ..._trailerFields,
    ])
      key: TextEditingController(),
  };
  final Map<String, String?> _documentIds = {};
  ProfileDraftDto? _draft;
  ProfileVerificationStatusDto? _verification;
  String? _vehicleType;
  String? _error;
  bool _loading = true;
  bool _saving = false;

  bool get _hasTrailer => _vehicleType == 'TractorWithTrailer';
  bool get _isClarification => _verification?.isClarificationRequested == true;
  bool get _canEdit => _verification?.canEdit ?? true;
  List<String> get _targetFields => _verification?.targetedFields ?? const [];
  List<String> get _targetDocuments =>
      _verification?.targetedDocuments ?? const [];

  @override
  void initState() {
    super.initState();
    _loadDraft();
  }

  @override
  void dispose() {
    for (final controller in _controllers.values) {
      controller.dispose();
    }
    super.dispose();
  }

  Future<void> _loadDraft() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final repository = ProfileRepository.instance;
      final draft = await repository.getMyDraft(forceRefresh: true);
      ProfileVerificationStatusDto? status;
      try {
        status = await repository.getVerificationStatus();
      } catch (_) {
        // The draft is still editable when no verification exists yet.
      }
      if (!mounted) return;
      final vehicle = draft.vehicleData;
      setState(() {
        _draft = draft;
        _verification = status;
        _vehicleType = vehicle?.vehicleType;
        _controllers['maximumCapacityKg']!.text =
            vehicle?.maximumCapacityKg?.toString() ?? '';
        _controllers['volumeM3']!.text = vehicle?.volumeM3?.toString() ?? '';
        _applyUnit('unit', vehicle?.unit);
        _applyUnit('trailer', vehicle?.trailer);
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = 'تعذر تحميل بيانات المركبة. تحقق من الاتصال وأعد المحاولة.';
      });
    }
  }

  void _applyUnit(String prefix, DriverTransportUnitDataDto? unit) {
    if (unit == null) return;
    final values = <String, Object?>{
      'trailerType': unit.trailerType,
      'manufacturer': unit.manufacturer,
      'model': unit.model,
      'year': unit.year,
      'plateNumber': unit.plateNumber,
      'chassisNumber': unit.chassisNumber,
      'color': unit.color,
      'bodyType': unit.bodyType,
      'registrationCardNumber': unit.registrationCardNumber,
      'registrationIssueDate': unit.registrationIssueDate,
      'registrationExpiryDate': unit.registrationExpiryDate,
      'registrationIssuingAuthority': unit.registrationIssuingAuthority,
    };
    for (final entry in values.entries) {
      final key = '$prefix.${entry.key}';
      if (_controllers[key] != null) {
        _controllers[key]!.text = entry.value?.toString() ?? '';
      }
    }
    final documentValues = <String, String?>{
      'Front': unit.frontDocumentId,
      'Back': unit.backDocumentId,
      'Side': unit.sideDocumentId,
      'Plate': unit.plateDocumentId,
      'RegistrationFront': unit.registrationFrontDocumentId,
      'RegistrationBack': unit.registrationBackDocumentId,
      'Ownership': unit.ownershipDocumentId,
    };
    for (final entry in documentValues.entries) {
      _documentIds['$prefix.${entry.key}'] = entry.value;
    }
  }

  bool _isTarget(String path) {
    if (!_isClarification) return true;
    final normalized = path.toLowerCase().replaceAll('_', '').replaceAll('.', '');
    return _targetFields.any((field) =>
        field.toLowerCase().replaceAll('_', '').replaceAll('.', '').endsWith(normalized));
  }

  bool _isDocumentTarget(String documentType, String fieldPath) {
    if (!_isClarification) return true;
    return _targetDocuments.any((item) =>
            item.toLowerCase() == documentType.toLowerCase()) ||
        _isTarget(fieldPath);
  }

  bool _showComponent(String component) {
    if (!_isClarification) return true;
    final targets = [
      ..._targetFields,
      ..._targetDocuments,
    ].map((value) => value.toLowerCase()).toList();
    final hasTrailerTarget = targets.any((value) => value.contains('trailer'));
    final hasUnitTarget = targets.any((value) =>
        value.contains('unit') || value.contains('tractor') || value.contains('vehicle'));
    if (component == 'trailer') return hasTrailerTarget;
    return hasUnitTarget && !hasTrailerTarget;
  }

  Future<bool> _saveDraft() async {
    final current = _draft ?? await ProfileRepository.instance.getMyDraft();
    final outcome = await ProfileRepository.instance.saveDraft(
      current.copyWith(
        vehicleData: _buildVehicleData(),
      ),
    );
    if (outcome.state == ProfileDraftSaveState.synced) {
      _draft = outcome.draft;
      return true;
    }
    if (outcome.state == ProfileDraftSaveState.savedLocally) {
      setState(() => _error = 'حُفظت المسودة على هذا الجهاز، وتعذرت مزامنتها. أعد المحاولة عند توفر الاتصال.');
      return false;
    }
    if (!mounted) return false;
    final keepLocal = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (dialogContext) => AlertDialog(
        title: Text('تعارض في المسودة', style: AppTypography.cairo(fontWeight: FontWeight.w800)),
        content: Text('توجد نسخة أحدث على الخادم. اختر النسخة التي تريد متابعتها.', style: AppTypography.cairo()),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: Text('تحميل الأحدث', style: AppTypography.cairo()),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            child: Text('الاحتفاظ بتعديلاتي', style: AppTypography.cairo()),
          ),
        ],
      ),
    );
    if (keepLocal == null) return false;
    if (!keepLocal) {
      _draft = await ProfileRepository.instance.reloadLatestDraft();
      await _loadDraft();
      return false;
    }
    final rebased = await ProfileRepository.instance.keepLocalDraft();
    final retry = await ProfileRepository.instance.saveDraft(
      rebased.copyWith(vehicleData: _buildVehicleData()),
    );
    if (retry.state == ProfileDraftSaveState.synced) {
      _draft = retry.draft;
      return true;
    }
    setState(() => _error = 'تعذرت مزامنة تعديلاتك. أعد المحاولة.');
    return false;
  }

  DriverVehicleDataDto _buildVehicleData() {
    final trailer = _hasTrailer ? _buildUnit('trailer') : null;
    return DriverVehicleDataDto(
      vehicleType: _vehicleType,
      maximumCapacityKg: double.tryParse(_controllers['maximumCapacityKg']!.text.trim()),
      volumeM3: double.tryParse(_controllers['volumeM3']!.text.trim()),
      unit: _buildUnit('unit'),
      trailer: trailer,
    );
  }

  DriverTransportUnitDataDto _buildUnit(String prefix) {
    String? text(String name) {
      final value = _controllers['$prefix.$name']!.text.trim();
      return value.isEmpty ? null : value;
    }

    String? document(String suffix) => _documentIds['$prefix.$suffix'];

    final bodyType = text('bodyType');
    return DriverTransportUnitDataDto(
      trailerType: prefix == 'trailer' ? text('trailerType') : null,
      manufacturer: text('manufacturer'),
      model: text('model'),
      year: int.tryParse(text('year') ?? ''),
      plateNumber: text('plateNumber'),
      chassisNumber: text('chassisNumber'),
      color: text('color'),
      bodyType: bodyType,
      registrationCardNumber: text('registrationCardNumber'),
      registrationIssueDate: text('registrationIssueDate'),
      registrationExpiryDate: text('registrationExpiryDate'),
      registrationIssuingAuthority: text('registrationIssuingAuthority'),
      frontDocumentId: document('Front'),
      backDocumentId: document('Back'),
      sideDocumentId: document('Side'),
      plateDocumentId: document('Plate'),
      registrationFrontDocumentId: document('RegistrationFront'),
      registrationBackDocumentId: document('RegistrationBack'),
      ownershipDocumentId: document('Ownership'),
    );
  }

  String _unitPrefix() => _vehicleType == 'Tractor' || _hasTrailer ? 'Tractor' : 'Vehicle';

  Future<void> _pickUnitDate(String path) async {
    if (!_canEdit) return;
    final controller = _controllers[path]!;
    final now = DateTime.now();
    final parsed = DateTime.tryParse(controller.text.trim());
    final initialDate = (parsed != null &&
            !parsed.isBefore(DateTime(1990)) &&
            !parsed.isAfter(DateTime(2060)))
        ? parsed
        : now;
    final picked = await showDatePicker(
      context: context,
      initialDate: initialDate,
      firstDate: DateTime(1990),
      lastDate: DateTime(2060),
    );
    if (picked != null && mounted) {
      setState(() {
        final m = picked.month.toString().padLeft(2, '0');
        final d = picked.day.toString().padLeft(2, '0');
        controller.text = '${picked.year}-$m-$d';
      });
    }
  }

  Future<void> _uploadDocument(String component, String suffix) async {
    if (!_canEdit) return;
    final source = await showModalBottomSheet<ImageSource>(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20.0)),
      ),
      builder: (ctx) => SafeArea(
        child: Directionality(
          textDirection: TextDirection.rtl,
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 20.0, horizontal: 24.0),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  'اختيار مصدر الصورة',
                  style: AppTypography.cairo(
                    fontSize: 16.0,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 16.0),
                ListTile(
                  leading: const Icon(
                    Icons.camera_alt_rounded,
                    color: AppColors.primaryGold,
                  ),
                  title: Text(
                    'التقاط بالكاميرا الآن',
                    style: AppTypography.cairo(fontWeight: FontWeight.w600),
                  ),
                  onTap: () => Navigator.pop(ctx, ImageSource.camera),
                ),
                ListTile(
                  leading: const Icon(
                    Icons.photo_library_rounded,
                    color: AppColors.navyLight,
                  ),
                  title: Text(
                    'اختيار من ألبوم الصور',
                    style: AppTypography.cairo(fontWeight: FontWeight.w600),
                  ),
                  onTap: () => Navigator.pop(ctx, ImageSource.gallery),
                ),
              ],
            ),
          ),
        ),
      ),
    );
    if (source == null || !mounted) return;

    final picker = ImagePicker();
    try {
      final file = await picker.pickImage(
        source: source,
        maxWidth: 1600,
        maxHeight: 1600,
        imageQuality: 85,
      );
      if (file == null) return;
      final prefix = component == 'trailer' ? 'Trailer' : _unitPrefix();
      final documentType = '$prefix$suffix';
      final fileName = file.name.trim().isEmpty
          ? '${documentType.toLowerCase()}.jpg'
          : file.name;
      final document = await ProfileRepository.instance.uploadDocument(
        documentType: documentType,
        fileBytes: await file.readAsBytes(),
        fileName: fileName,
      );
      if (!mounted) return;
      setState(() {
        _documentIds['$component.$suffix'] = document.id;
        _draft = ProfileRepository.instance.cachedDraft ?? _draft;
        _error = null;
      });
    } on PlatformException {
      if (!mounted) return;
      setState(
        () => _error =
            'تعذر فتح الكاميرا أو معرض الصور. يرجى منح الإذن من إعدادات الجهاز.',
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _error = e.message);
    } catch (_) {
      if (!mounted) return;
      setState(() => _error = 'تعذر رفع المستند. تحقق من الاتصال ثم أعد المحاولة.');
    }
  }

  bool _validate() {
    if (_vehicleType == null) {
      setState(() => _error = 'اختر نوع المركبة.');
      return false;
    }
    if (!_formKey.currentState!.validate()) return false;
    final components = <String>[
      if (!_isClarification || _showComponent('unit')) 'unit',
      if (_hasTrailer && (!_isClarification || _showComponent('trailer'))) 'trailer',
    ];
    for (final component in components) {
      final suffixes = ['Front', 'Back', 'Side', 'Plate', 'RegistrationFront', 'RegistrationBack'];
      for (final suffix in suffixes) {
        if (_documentIds['$component.$suffix'] == null) {
          setState(() => _error = 'أرفق صور المركبة وكرت التسجيل المطلوبة لكل جزء.');
          return false;
        }
      }
    }
    return true;
  }

  Future<void> _submitVerification() async {
    if (_saving || !_validate()) return;
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      if (!await _saveDraft()) {
        if (mounted) setState(() => _saving = false);
        return;
      }
      final status = await ProfileRepository.instance.submitVerification();
      final profile = await ProfileRepository.instance.getMyProfile(
        forceRefresh: true,
      );
      if (profile != null) {
        AuthRepository.instance.syncStoreFromProfile(profile);
      }
      if (!mounted) return;
      setState(() {
        _saving = false;
        _verification = status;
      });
      await showDialog<void>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          title: Text(status.isSubmitted ? 'تم إرسال الطلب' : 'تم استلام الطلب', style: AppTypography.cairo(fontWeight: FontWeight.w800)),
          content: Text(status.publicNotes?.trim().isNotEmpty == true
              ? status.publicNotes!
              : 'حُفظت حالة طلبك لدى فريق المراجعة.', style: AppTypography.cairo()),
          actions: [
            FilledButton(
              onPressed: () => Navigator.pop(dialogContext),
              child: Text('متابعة', style: AppTypography.cairo()),
            ),
          ],
        ),
      );
      widget.onVerificationComplete?.call(status.isSubmitted || status.isApproved);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = e.message;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = 'تعذر إرسال الطلب. تحقق من البيانات والاتصال ثم أعد المحاولة.';
      });
    }
  }

  Future<void> _skip() async {
    try {
      await _saveDraft();
      final profile = await ProfileRepository.instance.getMyProfile(
        forceRefresh: true,
      );
      if (profile != null) {
        AuthRepository.instance.syncStoreFromProfile(profile);
      }
    } catch (_) {}
    if (!mounted) return;
    widget.onSkip?.call();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        backgroundColor: isDark ? AppColors.navyDark : const Color(0xFFF7F8FA),
        appBar: AppBar(
          title: Text('بيانات المركبة', style: AppTypography.cairo(fontWeight: FontWeight.w800)),
          centerTitle: true,
          leading: IconButton(
            onPressed: widget.onBack ?? () => Navigator.maybePop(context),
            icon: const Icon(Icons.arrow_forward_rounded),
          ),
        ),
        body: _loading
            ? const Center(child: CircularProgressIndicator())
            : _error != null && _draft == null
                ? _loadError()
                : _buildForm(isDark),
      ),
    );
  }

  Widget _loadError() => Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(_error ?? '', textAlign: TextAlign.center, style: AppTypography.cairo()),
              const SizedBox(height: 12),
              OutlinedButton.icon(
                onPressed: _loadDraft,
                icon: const Icon(Icons.refresh_rounded),
                label: Text('إعادة المحاولة', style: AppTypography.cairo()),
              ),
            ],
          ),
        ),
      );

  Widget _buildForm(bool isDark) {
    final isCombo = _hasTrailer;
    final showUnit = _showComponent('unit');
    final showTrailer = isCombo && _showComponent('trailer');
    return SafeArea(
      child: Form(
        key: _formKey,
        child: Column(
          children: [
            Expanded(
              child: ListView(
                padding: const EdgeInsets.fromLTRB(18, 14, 18, 22),
                children: [
                  if (_isClarification) _statusBanner(),
                  if (_error != null) _errorBanner(),
                  if (!_canEdit) _statusBanner(readOnly: true),
                  if (!_isClarification || _isTarget('vehicleType')) ...[
                    _sectionTitle('نوع مجموعة النقل'),
                    const SizedBox(height: 10),
                    DropdownButtonFormField<String>(
                      initialValue: _vehicleLabels.containsKey(_vehicleType) ? _vehicleType : null,
                      decoration: const InputDecoration(
                        border: OutlineInputBorder(),
                        labelText: 'نوع المركبة',
                      ),
                      items: _vehicleLabels.entries.map((entry) => DropdownMenuItem(
                        value: entry.key,
                        child: Text(entry.value, style: AppTypography.cairo()),
                      )).toList(),
                      onChanged: _canEdit ? (value) => setState(() => _vehicleType = value) : null,
                    ),
                    const SizedBox(height: 18),
                  ],
                  if (!_isClarification || _isTarget('maximumCapacityKg')) ...[
                    _sectionTitle('سعة مجموعة النقل'),
                    const SizedBox(height: 10),
                    _textField('maximumCapacityKg', isDark, keyboardType: const TextInputType.numberWithOptions(decimal: true)),
                    const SizedBox(height: 12),
                    if (!_isClarification || _isTarget('volumeM3'))
                      _textField('volumeM3', isDark, requiredField: false, keyboardType: const TextInputType.numberWithOptions(decimal: true)),
                    const SizedBox(height: 18),
                  ],
                  if (showUnit) ...[
                    _sectionTitle(isCombo ? 'بيانات القاطرة' : 'بيانات المركبة'),
                    if (_draft?.vehicleData?.unit?.verificationStatus != null)
                      _componentStatus(_draft!.vehicleData!.unit!.verificationStatus!),
                    const SizedBox(height: 12),
                    ..._unitFields.where((path) => !_isClarification || _isTarget(path)).map(
                      (path) => Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: _fieldFor(path, isDark),
                      ),
                    ),
                    if (!_isClarification || _showTargetedComponentDocuments('unit'))
                      _documentSection('unit', isCombo ? 'Tractor' : _unitPrefix(), isDark),
                    const SizedBox(height: 18),
                  ],
                  if (showTrailer) ...[
                    _sectionTitle('بيانات المقطورة'),
                    if (_draft?.vehicleData?.trailer?.verificationStatus != null)
                      _componentStatus(_draft!.vehicleData!.trailer!.verificationStatus!),
                    const SizedBox(height: 12),
                    ..._trailerFields.where((path) => !_isClarification || _isTarget(path)).map(
                      (path) => Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: _fieldFor(path, isDark),
                      ),
                    ),
                    if (_showTargetedComponentDocuments('trailer'))
                      _documentSection('trailer', 'Trailer', isDark),
                  ],
                  if (_isClarification && !showUnit && !showTrailer)
                    _errorBanner(text: 'لا تتوفر تفاصيل الحقول المطلوبة. أعد المحاولة لتحميل طلب الاستكمال.'),
                ],
              ),
            ),
            _bottomActions(isDark),
          ],
        ),
      ),
    );
  }

  Widget _sectionTitle(String title) => Padding(
        padding: const EdgeInsets.only(top: 5),
        child: Text(title, style: AppTypography.cairo(fontSize: 16, fontWeight: FontWeight.w800)),
      );

  Widget _fieldFor(String path, bool isDark) {
    if (path.endsWith('bodyType')) {
      final controller = _controllers[path]!;
      final bodyRequired = !(_vehicleType == 'Tractor' && path == 'unit.bodyType');
      return DropdownButtonFormField<String>(
        initialValue: _bodyTypes.contains(controller.text) ? controller.text : null,
        decoration: InputDecoration(
          labelText: bodyRequired
              ? _fieldLabels[path]
              : '${_fieldLabels[path]} — اختياري للقاطرة',
          border: const OutlineInputBorder(),
        ),
        items: _bodyTypes
            .map((value) => DropdownMenuItem(value: value, child: Text(value, style: AppTypography.cairo())))
            .toList(),
        onChanged: _canEdit ? (value) => controller.text = value ?? '' : null,
        validator: bodyRequired
            ? (value) => value == null || value.isEmpty ? 'هذا الحقل مطلوب' : null
            : null,
      );
    }
    if (path.endsWith('registrationIssueDate') ||
        path.endsWith('registrationExpiryDate')) {
      final isOptional = path.endsWith('registrationExpiryDate');
      return TextFormField(
        controller: _controllers[path],
        readOnly: true,
        onTap: _canEdit ? () => _pickUnitDate(path) : null,
        style: AppTypography.cairo(),
        decoration: InputDecoration(
          labelText: _fieldLabels[path] ?? path,
          hintText: 'YYYY-MM-DD',
          suffixIcon: const Icon(Icons.calendar_today_outlined, size: 18),
          border: const OutlineInputBorder(),
          filled: true,
          fillColor: isDark ? AppColors.navyMedium : Colors.white,
        ),
        validator: (value) => !isOptional && (value == null || value.trim().isEmpty)
            ? 'هذا الحقل مطلوب'
            : null,
      );
    }
    final isOptional = path.endsWith('registrationExpiryDate') ||
        path == 'trailer.manufacturer' ||
        path == 'trailer.model' ||
        path == 'trailer.color';
    return _textField(
      path,
      isDark,
      requiredField: !isOptional,
      keyboardType: path.endsWith('.year') ? TextInputType.number : TextInputType.text,
    );
  }

  Widget _textField(
    String path,
    bool isDark, {
    bool requiredField = true,
    TextInputType keyboardType = TextInputType.text,
  }) => TextFormField(
        controller: _controllers[path],
        readOnly: !_canEdit,
        keyboardType: keyboardType,
        style: AppTypography.cairo(),
        decoration: InputDecoration(
          labelText: _fieldLabels[path] ?? path,
          border: const OutlineInputBorder(),
          filled: true,
          fillColor: isDark ? AppColors.navyMedium : Colors.white,
        ),
        validator: (value) => requiredField && (value == null || value.trim().isEmpty)
            ? 'هذا الحقل مطلوب'
            : null,
      );

  bool _showTargetedComponentDocuments(String component) {
    if (!_isClarification) return true;
    final prefix = component == 'trailer' ? 'Trailer' : (_hasTrailer || _vehicleType == 'Tractor' ? 'Tractor' : 'Vehicle');
    return _documentSuffixes.any((suffix) => _isDocumentTarget(
        '$prefix$suffix', '$component.${suffix[0].toLowerCase()}${suffix.substring(1)}DocumentId'));
  }

  Widget _documentSection(String component, String documentPrefix, bool isDark) {
    final items = <(String, String)>[
      ('Front', 'صورة أمامية'),
      ('Back', 'صورة خلفية'),
      ('Side', 'صورة جانبية'),
      ('Plate', 'صورة اللوحة'),
      ('RegistrationFront', 'كرت التسجيل — الوجه الأمامي'),
      ('RegistrationBack', 'كرت التسجيل — الوجه الخلفي'),
      ('Ownership', 'إثبات الملكية — اختياري'),
    ];
    final visible = items.where((item) => _isDocumentTarget(
        '$documentPrefix${item.$1}', '$component.${item.$1[0].toLowerCase()}${item.$1.substring(1)}DocumentId')).toList();
    if (visible.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _sectionTitle('الصور والوثائق'),
        const SizedBox(height: 8),
        for (final item in visible)
          Card(
            color: isDark ? AppColors.navyMedium : Colors.white,
            child: ListTile(
              leading: Icon(
                _documentIds['$component.${item.$1}'] != null ? Icons.check_circle_outline : Icons.upload_file_outlined,
                color: _documentIds['$component.${item.$1}'] != null ? AppColors.success : AppColors.primaryGold,
              ),
              title: Text(item.$2, style: AppTypography.cairo(fontSize: 13, fontWeight: FontWeight.w700)),
              subtitle: Text(
                _documentIds['$component.${item.$1}'] != null ? 'تم رفع الملف' : 'لم يرفع ملف',
                style: AppTypography.cairo(fontSize: 11),
              ),
              trailing: _canEdit ? const Icon(Icons.add_a_photo_outlined) : null,
              onTap: _canEdit ? () => _uploadDocument(component, item.$1) : null,
            ),
          ),
      ],
    );
  }

  Widget _statusBanner({bool readOnly = false}) => Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: readOnly ? AppColors.infoBg : AppColors.goldLighter,
          borderRadius: BorderRadius.circular(14),
        ),
        child: Text(
          readOnly
              ? 'تم إرسال الطلب ولا يمكن تعديله حالياً.'
              : (_verification?.publicNotes?.trim().isNotEmpty == true
                  ? _verification!.publicNotes!
                  : 'يرجى تعديل الجزء المطلوب ثم إعادة الإرسال.'),
          style: AppTypography.cairo(fontSize: 13, fontWeight: FontWeight.w700),
        ),
      );

  Widget _componentStatus(String status) => Padding(
        padding: const EdgeInsets.only(top: 7),
        child: Text('حالة الجزء: ${_statusLabel(status)}', style: AppTypography.cairo(fontSize: 12, color: AppColors.info)),
      );

  String _statusLabel(String status) => switch (status) {
        'Approved' => 'معتمد',
        'Submitted' || 'UnderReview' => 'قيد المراجعة',
        'Rejected' => 'مرفوض',
        'ClarificationRequested' => 'يحتاج إلى استكمال',
        _ => status,
      };

  Widget _errorBanner({String? text}) => Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(color: AppColors.errorBg, borderRadius: BorderRadius.circular(12)),
        child: Text(text ?? _error ?? '', style: AppTypography.cairo(color: AppColors.errorText)),
      );

  Widget _bottomActions(bool isDark) => Container(
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 14),
        decoration: BoxDecoration(
          color: isDark ? AppColors.navyDark : Colors.white,
          border: Border(top: BorderSide(color: isDark ? Colors.white12 : AppColors.borderLight)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (_error != null && _draft != null) _errorBanner(),
            SizedBox(
              width: double.infinity,
              child: FilledButton(
                onPressed: _saving || !_canEdit ? null : _submitVerification,
                child: _saving
                    ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                    : Text(_isClarification ? 'إعادة إرسال الجزء المطلوب' : 'إرسال طلب التوثيق', style: AppTypography.cairo(fontWeight: FontWeight.w800)),
              ),
            ),
            TextButton(onPressed: _skip, child: Text('لاحقاً', style: AppTypography.cairo())),
          ],
        ),
      );
}
