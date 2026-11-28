import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:flutter_application/core/theme/app_typography.dart';

import '../../../../core/network/api_exceptions.dart';
import '../../../../core/responsive/breakpoints.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../../auth/data/models/profile_dtos.dart';
import '../../../auth/data/repositories/profile_repository.dart';
import '../../../auth/presentation/widgets/clarification_banner_widget.dart';

/// Driver license profile step backed by the encrypted revisioned draft and API.
class DriverLicenseVerificationScreen extends StatefulWidget {
  final VoidCallback? onBack;
  final VoidCallback? onNext; // Proceed to vehicle verification

  const DriverLicenseVerificationScreen({
    super.key,
    this.onBack,
    this.onNext,
  });

  @override
  State<DriverLicenseVerificationScreen> createState() =>
      _DriverLicenseVerificationScreenState();
}

class _DriverLicenseVerificationScreenState
    extends State<DriverLicenseVerificationScreen> {
  final _formKey = GlobalKey<FormState>();

  final TextEditingController _licenseNumberController = TextEditingController();
  final TextEditingController _licenseIssuerController = TextEditingController();
  final TextEditingController _licenseIssueDateController = TextEditingController();
  final TextEditingController _licenseExpiryDateController = TextEditingController();

  String? _licenseType;
  String? _licenseStatus;
  final List<String> _licenseTypes = [
    'نقل ثقيل',
    'مركبات أشغال عامة',
  ];
  final List<String> _licenseStatuses = ['سارية', 'منتهية', 'موقوفة', 'مسحوبة'];

  String? _frontLicensePath;
  String? _backLicensePath;
  String? _frontDocumentId;
  String? _backDocumentId;
  ProfileDraftDto? _draft;
  ProfileVerificationStatusDto? _verification;
  bool _isLoading = true;
  bool _isSaving = false;
  bool _canEdit = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadDraft();
  }

  Future<void> _loadDraft() async {
    try {
      final draft = await ProfileRepository.instance.getMyDraft(forceRefresh: true);
      final verification = await ProfileRepository.instance.getVerificationStatus();
      if (!mounted) return;
      final license = draft.driverLicenseData;
      final clarifyTargets = <String>[...verification.targetedFields, ...verification.targetedDocuments]
          .map((value) => value.toLowerCase())
          .toList();
      final targetsLicense = clarifyTargets.any((value) =>
          value.contains('license') || value.contains('driverlicensedata') || value.contains('driver_license'));
      setState(() {
        _draft = draft;
        _verification = verification;
        _licenseNumberController.text = license?.licenseNumber ?? '';
        _licenseIssuerController.text = license?.issuingAuthority ?? '';
        _licenseIssueDateController.text = license?.issueDate ?? '';
        _licenseExpiryDateController.text = license?.expiryDate ?? '';
        _licenseType = license?.licenseType ?? license?.category;
        _licenseStatus = license?.licenseStatus;
        _frontDocumentId = license?.frontDocumentId;
        _backDocumentId = license?.backDocumentId;
        _frontLicensePath = _frontDocumentId == null ? null : 'document:$_frontDocumentId';
        _backLicensePath = _backDocumentId == null ? null : 'document:$_backDocumentId';
        _canEdit = verification.canEdit &&
            (verification.status != 'ClarificationRequested' || targetsLicense);
        _isLoading = false;
        _error = null;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
        _error = 'تعذر تحميل بيانات الرخصة. تحقق من تسجيل الدخول والاتصال ثم أعد المحاولة.';
      });
    }
  }

  @override
  void dispose() {
    _licenseNumberController.dispose();
    _licenseIssuerController.dispose();
    _licenseIssueDateController.dispose();
    _licenseExpiryDateController.dispose();
    super.dispose();
  }

  Future<void> _pickDate(TextEditingController controller) async {
    if (!_canEdit) return;
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: now,
      firstDate: DateTime(2000),
      lastDate: DateTime(2045),
      builder: (context, child) {
        return Theme(
          data: Theme.of(context).copyWith(
            colorScheme: const ColorScheme.light(
              primary: AppColors.primaryGold,
              onPrimary: Colors.white,
              onSurface: AppColors.navyDark,
            ),
          ),
          child: child!,
        );
      },
    );

    if (picked != null) {
      setState(() {
        controller.text =
            '${picked.year}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
      });
    }
  }

  void _handlePhotoUploadOrChange(String target) {
    if (!_canEdit || _isLoading || _isSaving) return;
    showModalBottomSheet(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20.0)),
      ),
      builder: (ctx) {
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.symmetric(
              vertical: 20.0,
              horizontal: 24.0,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  'اختيار صورة رخصة القيادة',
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
                  onTap: () {
                    Navigator.pop(ctx);
                    _pickAndUploadPhoto(target, ImageSource.camera);
                  },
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
                  onTap: () {
                    Navigator.pop(ctx);
                    _pickAndUploadPhoto(target, ImageSource.gallery);
                  },
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Future<void> _pickAndUploadPhoto(String target, ImageSource source) async {
    try {
      final file = await ImagePicker().pickImage(
        source: source,
        maxWidth: 1600,
        maxHeight: 1600,
        imageQuality: 85,
      );
      if (file == null) return;
      final fileName = file.name.trim().isEmpty
          ? 'license_$target.jpg'
          : file.name;
      final document = await ProfileRepository.instance.uploadDocument(
        documentType: target == 'front' ? 'DriverLicenseFront' : 'DriverLicenseBack',
        fileBytes: await file.readAsBytes(),
        fileName: fileName,
      );
      if (!mounted) return;
      if (target == 'front') {
        _frontDocumentId = document.id;
        _frontLicensePath = file.path;
      } else {
        _backDocumentId = document.id;
        _backLicensePath = file.path;
      }
      await _persistDraft(navigateToVehicle: false);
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
      setState(() => _error = 'تعذر رفع صورة الرخصة. أعد المحاولة.');
    }
  }

  DriverLicenseDataDto _licenseFromForm() => DriverLicenseDataDto(
        licenseNumber: _licenseNumberController.text.trim(),
        licenseType: _licenseType,
        licenseStatus: _licenseStatus,
        issuingAuthority: _licenseIssuerController.text.trim(),
        issueDate: _licenseIssueDateController.text.trim(),
        expiryDate: _licenseExpiryDateController.text.trim(),
        frontDocumentId: _frontDocumentId,
        backDocumentId: _backDocumentId,
      );

  Future<void> _handleContinue() async {
    if (!_canEdit) {
      widget.onNext?.call();
      return;
    }
    if (!_formKey.currentState!.validate()) return;
    if (!_licenseTypes.contains(_licenseType) ||
        !_licenseStatuses.contains(_licenseStatus)) {
      setState(() => _error = 'اختر نوع الرخصة وحالتها.');
      return;
    }
    final issueDate = DateTime.tryParse(_licenseIssueDateController.text.trim());
    final expiryDate = DateTime.tryParse(_licenseExpiryDateController.text.trim());
    if (issueDate == null || expiryDate == null) {
      setState(() => _error = 'أدخل تاريخي إصدار وانتهاء الرخصة بالتقويم الميلادي.');
      return;
    }
    if (expiryDate.isBefore(issueDate)) {
      setState(() => _error = 'تاريخ انتهاء الرخصة يجب أن يأتي بعد تاريخ إصدارها.');
      return;
    }
    if (_frontDocumentId == null || _backDocumentId == null) {
      setState(() => _error = 'أرفق وجهي رخصة القيادة قبل المتابعة.');
      return;
    }
    await _persistDraft(navigateToVehicle: true);
  }

  Future<void> _persistDraft({required bool navigateToVehicle}) async {
    final base = _draft;
    if (base == null || !_canEdit) return;
    setState(() {
      _isSaving = true;
      _error = null;
    });
    try {
      final updated = base.copyWith(driverLicenseData: _licenseFromForm());
      var outcome = await ProfileRepository.instance.saveDraft(updated);
      if (outcome.state == ProfileDraftSaveState.conflict) {
        final keepLocal = await _showConflictChoice();
        if (!mounted || keepLocal == null) return;
        if (!keepLocal) {
          final latest = outcome.latestServerDraft ??
              await ProfileRepository.instance.reloadLatestDraft();
          _applyDraft(latest);
          return;
        }
        final rebased = await ProfileRepository.instance.keepLocalDraft();
        outcome = await ProfileRepository.instance.saveDraft(
          updated.copyWith(revision: rebased.revision),
        );
      }
      if (outcome.state != ProfileDraftSaveState.synced) {
        setState(() => _error = 'حُفظت المسودة المشفرة على هذا الجهاز، لكن تعذرت مزامنتها. أعد المحاولة قبل المتابعة.');
        return;
      }
      if (!mounted) return;
      _applyDraft(outcome.draft);
      if (navigateToVehicle) widget.onNext?.call();
    } on ApiException catch (e) {
      if (mounted) setState(() => _error = e.message);
    } catch (_) {
      if (mounted) setState(() => _error = 'تعذر حفظ بيانات الرخصة على الخادم. أعد المحاولة.');
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  Future<bool?> _showConflictChoice() => showDialog<bool>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          title: const Text('تغيّرت المسودة على الخادم'),
          content: const Text('يمكنك تحميل آخر نسخة أو الاحتفاظ بتعديلاتك وإعادة حفظها فوق الإصدار الأحدث.'),
          actions: [
            TextButton(onPressed: () => Navigator.pop(dialogContext, false), child: const Text('تحميل الأحدث')),
            ElevatedButton(onPressed: () => Navigator.pop(dialogContext, true), child: const Text('الاحتفاظ بتعديلاتي')),
          ],
        ),
      );

  void _applyDraft(ProfileDraftDto draft) {
    final license = draft.driverLicenseData;
    setState(() {
      _draft = draft;
      _licenseNumberController.text = license?.licenseNumber ?? '';
      _licenseIssuerController.text = license?.issuingAuthority ?? '';
      _licenseIssueDateController.text = license?.issueDate ?? '';
      _licenseExpiryDateController.text = license?.expiryDate ?? '';
      _licenseType = license?.licenseType ?? license?.category;
      _licenseStatus = license?.licenseStatus;
      _frontDocumentId = license?.frontDocumentId;
      _backDocumentId = license?.backDocumentId;
      _frontLicensePath = _frontDocumentId == null ? null : 'document:$_frontDocumentId';
      _backLicensePath = _backDocumentId == null ? null : 'document:$_backDocumentId';
    });
  }

  Future<void> _removeLicenseDocument(String side) async {
    final documentId = side == 'front' ? _frontDocumentId : _backDocumentId;
    if (documentId == null || !_canEdit) return;
    final previous = side == 'front' ? _frontDocumentId : _backDocumentId;
    if (side == 'front') {
      _frontDocumentId = null;
    } else {
      _backDocumentId = null;
    }
    await _persistDraft(navigateToVehicle: false);
    if (_error != null) {
      if (side == 'front') {
        _frontDocumentId = previous;
      } else {
        _backDocumentId = previous;
      }
      return;
    }
    try {
      await ProfileRepository.instance.deleteDocument(documentId);
      if (!mounted) return;
      setState(() {
        if (side == 'front') {
          _frontLicensePath = null;
        } else {
          _backLicensePath = null;
        }
      });
    } catch (_) {
      if (mounted) setState(() => _error = 'تعذر حذف صورة الرخصة. أعد المحاولة.');
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        backgroundColor: isDark
            ? AppColors.navyDark
            : AppColors.backgroundLight,
        appBar: AppBar(
          backgroundColor: isDark ? AppColors.navyDark : Colors.white,
          elevation: 0.5,
          leading: Padding(
            padding: const EdgeInsets.all(8.0),
            child: InkWell(
              onTap: widget.onBack ?? () => Navigator.maybePop(context),
              borderRadius: BorderRadius.circular(10.0),
              child: Container(
                decoration: BoxDecoration(
                  color: isDark
                      ? AppColors.navyMedium
                      : AppColors.statusNeutralBg,
                  borderRadius: BorderRadius.circular(10.0),
                ),
                child: Icon(
                  Icons.arrow_forward_ios_rounded,
                  color: isDark ? AppColors.textWhite : AppColors.navyDark,
                  size: 16.0,
                ),
              ),
            ),
          ),
          title: Text(
            'بيانات السائق والرخصة',
            style: AppTypography.cairo(
              fontSize: 18.0,
              fontWeight: FontWeight.w800,
              color: isDark ? AppColors.textWhite : AppColors.navyDark,
            ),
          ),
          centerTitle: true,
        ),
        body: SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(
                maxWidth: AppBreakpoints.compactMax,
              ),
              child: _isLoading
                  ? const Center(child: CircularProgressIndicator())
                  : _draft == null
                      ? Center(
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(_error ?? 'تعذر تحميل المسودة.', textAlign: TextAlign.center),
                              const SizedBox(height: 12),
                              TextButton(onPressed: _loadDraft, child: const Text('إعادة المحاولة')),
                            ],
                          ),
                        )
                      : Column(
                children: [
                  Expanded(
                    child: SingleChildScrollView(
                      padding: const EdgeInsets.symmetric(
                        horizontal: AppDimensions.spaceLg,
                        vertical: AppDimensions.spaceMd,
                      ),
                      child: Form(
                        key: _formKey,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            if (_error != null)
                              Padding(
                                padding: const EdgeInsets.only(bottom: 12),
                                child: Text(
                                  _error!,
                                  style: AppTypography.cairo(color: AppColors.error),
                                ),
                              ),
                            const SizedBox(height: 8.0),

                            if (_verification?.publicNotes != null &&
                                _verification!.publicNotes!.trim().isNotEmpty)
                              ClarificationBannerWidget(
                                publicNotes: _verification!.publicNotes,
                              ),

                            // 1. Status Pill matching Image 3
                            _buildStatusPill(),
                            const SizedBox(height: 22.0),

                            // 2. Field: رقم رخصة القيادة
                            _buildFieldCard(
                              label: 'رقم رخصة القيادة',
                              controller: _licenseNumberController,
                              icon: Icons.badge_outlined,
                              isDark: isDark,
                            ),
                            const SizedBox(height: 16.0),

                            // 3. Dropdown: نوع / فئة الرخصة
                            _buildCategoryDropdown(isDark),
                            const SizedBox(height: 16.0),

                            _buildStatusDropdown(),
                            const SizedBox(height: 16.0),

                            // 4. Field: جهة إصدار الرخصة
                            _buildFieldCard(
                              label: 'جهة إصدار الرخصة',
                              controller: _licenseIssuerController,
                              icon: Icons.account_balance_outlined,
                              isDark: isDark,
                            ),
                            const SizedBox(height: 16.0),

                            // 5. Field: تاريخ إصدار الرخصة (DatePicker)
                            _buildDateFieldCard(
                              label: 'تاريخ إصدار الرخصة',
                              controller: _licenseIssueDateController,
                              icon: Icons.calendar_today_outlined,
                              isDark: isDark,
                            ),
                            const SizedBox(height: 16.0),

                            // 6. Field: تاريخ انتهاء الرخصة (DatePicker)
                            _buildDateFieldCard(
                              label: 'تاريخ انتهاء الرخصة',
                              controller: _licenseExpiryDateController,
                              icon: Icons.calendar_month_outlined,
                              isDark: isDark,
                            ),
                            const SizedBox(height: 24.0),

                            // 7. Documents Section matching Image 4
                            _buildLicenseDocumentsSection(isDark),
                            const SizedBox(height: 24.0),
                          ],
                        ),
                      ),
                    ),
                  ),

                  // Sticky Bottom Actions matching Screenshot
                  _buildBottomActions(isDark),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildStatusPill() {
    return Column(
      children: [
        Center(
          child: Container(
            padding: const EdgeInsets.symmetric(
              horizontal: 16.0,
              vertical: 8.0,
            ),
            decoration: BoxDecoration(
              color: AppColors.goldLighter,
              borderRadius: BorderRadius.circular(20.0),
              border: Border.all(color: AppColors.goldBorder),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(
                  Icons.badge_outlined,
                  color: AppColors.primaryGold,
                  size: 18.0,
                ),
                const SizedBox(width: 8.0),
                Flexible(
                  child: Text(
                    'بيانات رخصة القيادة',
                    style: AppTypography.cairo(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                      color: AppColors.brandOrangeText,
                    ),
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 8.0),
        Text(
          'أدخل بيانات رخصة القيادة للتحقق من أهليتك لتقديم خدمة النقل في حمولة.',
          style: AppTypography.cairo(
            fontSize: 12.5,
            fontWeight: FontWeight.w600,
            color: Theme.of(context).colorScheme.onSurfaceVariant,
          ),
          textAlign: TextAlign.center,
        ),
      ],
    );
  }

  Widget _buildFieldCard({
    required String label,
    required TextEditingController controller,
    required IconData icon,
    required bool isDark,
  }) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14.0, vertical: 6.0),
          decoration: BoxDecoration(
            color: isDark ? AppColors.navyMedium : Colors.white,
            borderRadius: BorderRadius.circular(14.0),
            border: Border.all(
              color: isDark
                  ? Colors.white.withValues(alpha: 0.15)
                  : AppColors.borderLightInput,
              width: 1.1,
            ),
          ),
          child: Row(
            children: [
              Expanded(
                child: TextFormField(
                  controller: controller,
                  enabled: _canEdit,
                  validator: (value) => value == null || value.trim().isEmpty
                      ? 'هذا الحقل مطلوب'
                      : null,
                  style: AppTypography.cairo(
                    fontSize: 14.0,
                    fontWeight: FontWeight.w700,
                    color: isDark ? AppColors.textWhite : AppColors.navyDark,
                  ),
                  decoration: const InputDecoration(
                    border: InputBorder.none,
                    isDense: true,
                    contentPadding: EdgeInsets.symmetric(vertical: 8.0),
                  ),
                ),
              ),
              const SizedBox(width: 10.0),
              Icon(icon, color: null, size: 20.0),
            ],
          ),
        ),
        Positioned(
          top: -8.0,
          right: 14.0,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 6.0),
            color: isDark ? AppColors.navyDark : AppColors.backgroundLight,
            child: Text(
              label,
              style: AppTypography.cairo(
                fontSize: 11.0,
                fontWeight: FontWeight.w700,
                color: isDark
                    ? Theme.of(context).colorScheme.onSurfaceVariant
                    : AppColors.navyDark,
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildDateFieldCard({
    required String label,
    required TextEditingController controller,
    required IconData icon,
    required bool isDark,
  }) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        InkWell(
          onTap: () => _pickDate(controller),
          borderRadius: BorderRadius.circular(14.0),
          child: Container(
            padding: const EdgeInsets.symmetric(
              horizontal: 14.0,
              vertical: 12.0,
            ),
            decoration: BoxDecoration(
              color: isDark ? AppColors.navyMedium : Colors.white,
              borderRadius: BorderRadius.circular(14.0),
              border: Border.all(
                color: isDark
                    ? Colors.white.withValues(alpha: 0.15)
                    : AppColors.borderLightInput,
                width: 1.1,
              ),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    controller.text,
                    style: AppTypography.cairo(
                      fontSize: 14.0,
                      fontWeight: FontWeight.w700,
                      color: isDark ? AppColors.textWhite : AppColors.navyDark,
                    ),
                  ),
                ),
                const SizedBox(width: 10.0),
                Icon(icon, color: AppColors.error, size: 20.0),
              ],
            ),
          ),
        ),
        Positioned(
          top: -8.0,
          right: 14.0,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 6.0),
            color: isDark ? AppColors.navyDark : AppColors.backgroundLight,
            child: Text(
              label,
              style: AppTypography.cairo(
                fontSize: 11.0,
                fontWeight: FontWeight.w700,
                color: isDark
                    ? Theme.of(context).colorScheme.onSurfaceVariant
                    : AppColors.navyDark,
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildCategoryDropdown(bool isDark) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14.0, vertical: 4.0),
          decoration: BoxDecoration(
            color: isDark ? AppColors.navyMedium : Colors.white,
            borderRadius: BorderRadius.circular(14.0),
            border: Border.all(
              color: isDark
                  ? Colors.white.withValues(alpha: 0.15)
                  : AppColors.borderLightInput,
              width: 1.1,
            ),
          ),
          child: DropdownButtonHideUnderline(
            child: DropdownButton<String>(
              value: _licenseTypes.contains(_licenseType) ? _licenseType : null,
              isExpanded: true,
              icon: const Icon(Icons.keyboard_arrow_down_rounded, color: null),
              style: AppTypography.cairo(
                fontSize: 14.0,
                fontWeight: FontWeight.w700,
                color: isDark ? AppColors.textWhite : AppColors.navyDark,
              ),
              items: _licenseTypes.map((type) {
                return DropdownMenuItem<String>(value: type, child: Text(type));
              }).toList(),
              hint: const Text('اختر نوع الرخصة'),
              onChanged: (val) {
                if (val != null && _canEdit) {
                  setState(() => _licenseType = val);
                }
              },
            ),
          ),
        ),
        Positioned(
          top: -8.0,
          right: 14.0,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 6.0),
            color: isDark ? AppColors.navyDark : AppColors.backgroundLight,
            child: Text(
              'نوع / فئة الرخصة',
              style: AppTypography.cairo(
                fontSize: 11.0,
                fontWeight: FontWeight.w700,
                color: isDark
                    ? Theme.of(context).colorScheme.onSurfaceVariant
                    : AppColors.navyDark,
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildStatusDropdown() {
    return DropdownButtonFormField<String>(
      initialValue: _licenseStatuses.contains(_licenseStatus) ? _licenseStatus : null,
      decoration: const InputDecoration(
        labelText: 'حالة الرخصة',
        border: OutlineInputBorder(),
      ),
      items: _licenseStatuses
          .map((status) => DropdownMenuItem(value: status, child: Text(status)))
          .toList(),
      onChanged: _canEdit ? (status) => setState(() => _licenseStatus = status) : null,
      validator: (status) => status == null || status.isEmpty ? 'اختر حالة الرخصة' : null,
    );
  }

  Widget _buildLicenseDocumentsSection(bool isDark) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Section Header matching Image 4
        Align(
          alignment: Alignment.centerRight,
          child: Text(
            'صور رخصة القيادة',
            style: AppTypography.cairo(
              fontSize: 14.5,
              fontWeight: FontWeight.w800,
              color: isDark ? AppColors.textWhite : AppColors.navyDark,
            ),
          ),
        ),
        const SizedBox(height: 14.0),

        // 2 Side-by-side Photo Cards matching Image 4
        Row(
          children: [
            Expanded(
              child: _buildDocCard(
                title: 'صورة الرخصة (الأمام)',
                photoPath: _frontLicensePath,
                onDelete: () => _removeLicenseDocument('front'),
                onChange: () => _handlePhotoUploadOrChange('front'),
                canEdit: _canEdit,
                isDark: isDark,
              ),
            ),
            const SizedBox(width: 12.0),
            Expanded(
              child: _buildDocCard(
                title: 'صورة الرخصة (الخلف)',
                photoPath: _backLicensePath,
                onDelete: () => _removeLicenseDocument('back'),
                onChange: () => _handlePhotoUploadOrChange('back'),
                canEdit: _canEdit,
                isDark: isDark,
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildDocCard({
    required String title,
    required String? photoPath,
    required VoidCallback onDelete,
    required VoidCallback onChange,
    required bool canEdit,
    required bool isDark,
  }) {
    return Container(
      padding: const EdgeInsets.all(10.0),
      decoration: BoxDecoration(
        color: isDark ? AppColors.navyMedium : Colors.white,
        borderRadius: BorderRadius.circular(16.0),
        border: Border.all(
          color: isDark
              ? Colors.white.withValues(alpha: 0.12)
              : AppColors.borderLight,
          width: 1.2,
        ),
        boxShadow: const [
          BoxShadow(
            color: Color(0x08000000),
            blurRadius: 8.0,
            offset: Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            title,
            style: AppTypography.cairo(
              fontSize: 11.5,
              fontWeight: FontWeight.w700,
              color: isDark ? AppColors.textWhite : AppColors.navyDark,
            ),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            textAlign: TextAlign.center,
          ),
          const SizedBox(height: 8.0),

          // Image preview box
          Stack(
            children: [
              Container(
                height: 82.0,
                width: double.infinity,
                decoration: BoxDecoration(
                  color: isDark
                      ? AppColors.navyDark
                      : AppColors.statusNeutralBg,
                  borderRadius: BorderRadius.circular(10.0),
                  border: Border.all(color: AppColors.borderLight),
                ),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(10.0),
                  child: photoPath != null && photoPath.startsWith('document:')
                      ? const Center(
                          child: Icon(Icons.description_outlined, color: AppColors.primaryGold),
                        )
                      : photoPath != null
                          ? Image.file(
                              File(photoPath),
                              fit: BoxFit.cover,
                              errorBuilder: (context, error, stackTrace) =>
                                  const Center(
                                    child: Icon(
                                      Icons.image_not_supported_outlined,
                                      color: AppColors.textSubtle,
                                    ),
                                  ),
                            )
                      : const Center(
                          child: Icon(
                            Icons.camera_alt_outlined,
                            color: null,
                            size: 24.0,
                          ),
                        ),
                ),
              ),
              if (photoPath != null && canEdit)
                Positioned(
                  top: 6.0,
                  left: 6.0,
                  child: InkWell(
                    onTap: onDelete,
                    borderRadius: BorderRadius.circular(12.0),
                    child: Container(
                      padding: const EdgeInsets.all(4.0),
                      decoration: const BoxDecoration(
                        color: Color(0xCC0F172A),
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.close_rounded,
                        color: Colors.white,
                        size: 13.0,
                      ),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 8.0),

          // Change photo action button (clean bordered container)
          InkWell(
            onTap: canEdit ? onChange : null,
            borderRadius: BorderRadius.circular(8.0),
            child: Container(
              height: 32.0,
              decoration: BoxDecoration(
                color: isDark ? AppColors.navyDark : AppColors.backgroundLight,
                borderRadius: BorderRadius.circular(8.0),
                border: Border.all(
                  color: isDark
                      ? Colors.white.withValues(alpha: 0.15)
                      : AppColors.borderLightInput,
                ),
              ),
              child: Center(
                child: Text(
                  'تغيير الصورة',
                  style: AppTypography.cairo(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    color: isDark ? AppColors.textWhite : AppColors.slateMedium,
                  ),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBottomActions(bool isDark) {
    return Container(
      padding: const EdgeInsets.fromLTRB(20.0, 12.0, 20.0, 16.0),
      decoration: BoxDecoration(
        color: isDark ? AppColors.navyDark : Colors.white,
        border: Border(
          top: BorderSide(
            color: isDark
                ? Colors.white.withValues(alpha: 0.1)
                : AppColors.borderLight,
          ),
        ),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          SizedBox(
            width: double.infinity,
            height: 48.0,
            child: ElevatedButton(
              onPressed: _isSaving ? null : _handleContinue,
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primaryGold,
                foregroundColor: AppColors.navyDark,
                elevation: 2.0,
                shadowColor: const Color(0x55E67E22),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12.0),
                ),
              ),
              child: _isSaving
                  ? const SizedBox(
                      height: 20,
                      width: 20,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : Text(
                      'متابعة إلى بيانات المركبة',
                      style: AppTypography.cairo(
                        fontSize: 15.0,
                        fontWeight: FontWeight.w800,
                        color: AppColors.navyDark,
                      ),
                    ),
            ),
          ),
        ],
      ),
    );
  }
}
