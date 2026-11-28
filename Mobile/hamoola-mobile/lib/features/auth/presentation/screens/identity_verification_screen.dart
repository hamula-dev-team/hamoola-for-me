import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_application/core/theme/app_typography.dart';

import 'package:image_picker/image_picker.dart';

import '../../../../core/network/api_exceptions.dart';
import '../../../../core/responsive/breakpoints.dart';
import '../../../../core/theme/app_colors.dart';
import '../../../../core/theme/app_dimensions.dart';
import '../../data/models/profile_dtos.dart';
import '../../data/repositories/auth_repository.dart';
import '../../data/repositories/profile_repository.dart';
import '../widgets/clarification_banner_widget.dart';

/// Screen in Prototype: "توثيق الهوية الشخصية" (Identity Verification Screen).
/// Implements verification specifications for Driver & Merchant:
/// - Title: "توثيق الهوية الشخصية"
/// - Subtitle: "أكمل بيانات هويتك لتفعيل خدمات حمولة التي تتطلب التوثيق."
/// - Pre-filled account personal data (Full name, phone)
/// - Document fields (Type, ID number with smart scanner, issue place/date, expiry, birth place/date)
/// - Visual photos upload cards (front, back, selfie with ID)
/// - Primary action saves the profile and submits verification when complete.
/// - Secondary action: "تخطي الآن" (retains account with unverified status)
class IdentityVerificationScreen extends StatefulWidget {
  final VoidCallback? onBack;
  final VoidCallback? onSkip;
  final VoidCallback?
  onNext; // Proceed to driving license verification for drivers
  final ValueChanged<bool>? onVerificationComplete;
  final String? userId;
  final String? userName;
  final String? userPhone;
  final String? userRole;
  final String? publicNotes;

  const IdentityVerificationScreen({
    super.key,
    this.onBack,
    this.onSkip,
    this.onNext,
    this.onVerificationComplete,
    this.userId,
    this.userName,
    this.userPhone,
    this.userRole,
    this.publicNotes,
  });

  @override
  State<IdentityVerificationScreen> createState() =>
      _IdentityVerificationScreenState();
}

class _IdentityVerificationScreenState
    extends State<IdentityVerificationScreen> {
  final _formKey = GlobalKey<FormState>();

  /// Supported document types (strictly personal ID or passport per user request)
  static const List<String> idTypes = ['بطاقة شخصية', 'جواز سفر'];

  /// Comprehensive list of Arab nationalities
  static const List<String> arabNationalities = [
    'يمني',
    'سعودي',
    'إماراتي',
    'عماني',
    'قطري',
    'كويتي',
    'بحريني',
    'مصري',
    'أردني',
    'سوري',
    'عراقي',
    'لبناني',
    'فلسطيني',
    'سوداني',
    'ليبي',
    'تونسي',
    'جزائري',
    'مغربي',
    'موريتاني',
    'صومالي',
    'جيبوتي',
    'أخرى',
  ];

  final _fullNameController = TextEditingController();
  final _idNumberController = TextEditingController();
  final _issuePlaceController = TextEditingController();
  final _issueDateController = TextEditingController();
  final _expiryDateController = TextEditingController();
  final _birthPlaceController = TextEditingController();
  final _birthDateController = TextEditingController();

  String _idType = idTypes.first;
  String? _nationality;

  // Photo States matching Image 5
  String? _frontPhotoPath;
  String? _backPhotoPath;
  String? _selfiePhotoPath;
  Uint8List? _avatarBytes;
  Uint8List? _frontPhotoBytes;
  Uint8List? _backPhotoBytes;
  Uint8List? _selfiePhotoBytes;

  // Backend Document IDs
  String? _avatarDocId;
  String? _frontDocId;
  String? _backDocId;
  String? _selfieDocId;

  bool _isSubmitting = false;
  String? _validationError;
  ProfileDraftDto? _draft;
  ProfileVerificationStatusDto? _verificationStatus;
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _loadDraft();
  }

  Future<void> _loadDraft() async {
    try {
      final draft = await ProfileRepository.instance.getMyDraft();
      ProfileVerificationStatusDto? status;
      try {
        status = await ProfileRepository.instance.getVerificationStatus();
      } catch (_) {
        // Profile editing remains available when status lookup is unavailable.
      }
      final identity = draft.identityData;
      final photos = await Future.wait([
        _readPhoto(identity?.personalPhotoDocumentId),
        _readPhoto(identity?.identityFrontDocumentId),
        _readPhoto(identity?.identityBackDocumentId),
        _readPhoto(identity?.selfieDocumentId),
      ]);
      if (!mounted) return;
      setState(() {
        _draft = draft;
        _verificationStatus = status;
        _fullNameController.text = identity?.fullName ?? draft.fullName;
        _idNumberController.text = identity?.documentNumber ?? '';
        _issuePlaceController.text = identity?.issuingAuthority ?? '';
        _issueDateController.text = identity?.issueDate ?? '';
        _expiryDateController.text = identity?.expiryDate ?? '';
        _birthPlaceController.text = identity?.birthPlace ?? '';
        _birthDateController.text = identity?.birthDate ?? '';
        if (identity?.documentType == 'Passport') _idType = idTypes[1];
        if (identity?.nationality != null &&
            arabNationalities.contains(identity!.nationality)) {
          _nationality = identity.nationality;
        }
        _avatarDocId = identity?.personalPhotoDocumentId;
        _frontDocId = identity?.identityFrontDocumentId;
        _backDocId = identity?.identityBackDocumentId;
        _selfieDocId = identity?.selfieDocumentId;
        _avatarBytes = photos[0];
        _frontPhotoBytes = photos[1];
        _backPhotoBytes = photos[2];
        _selfiePhotoBytes = photos[3];
        _isLoading = false;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _isLoading = false;
        _validationError =
            'تعذر تحميل بيانات الهوية. تحقق من الاتصال وأعد المحاولة.';
      });
    }
  }

  Future<Uint8List?> _readPhoto(String? documentId) async {
    if (documentId == null || documentId.isEmpty) return null;
    try {
      final response = await ProfileRepository.instance.getDocumentContent(
        documentId,
      );
      return response.statusCode >= 200 && response.statusCode < 300
          ? response.bodyBytes
          : null;
    } catch (_) {
      return null;
    }
  }

  String? _nonEmpty(String value) {
    final trimmed = value.trim();
    return trimmed.isEmpty ? null : trimmed;
  }

  IdentityProfileDataDto _buildIdentityDto() => IdentityProfileDataDto(
    fullName: _nonEmpty(_fullNameController.text),
    documentType: _idType == 'جواز سفر' ? 'Passport' : 'NationalId',
    nationality: _nationality,
    documentNumber: _nonEmpty(_idNumberController.text),
    issuingAuthority: _nonEmpty(_issuePlaceController.text),
    issueDate: _nonEmpty(_issueDateController.text),
    expiryDate: _nonEmpty(_expiryDateController.text),
    birthPlace: _nonEmpty(_birthPlaceController.text),
    birthDate: _nonEmpty(_birthDateController.text),
    personalPhotoDocumentId: _avatarDocId,
    identityFrontDocumentId: _frontDocId,
    identityBackDocumentId: _backDocId,
    selfieDocumentId: _selfieDocId,
  );

  Future<bool> _saveCurrentDraft() async {
    try {
      final repository = ProfileRepository.instance;
      final current = _draft ?? await repository.getMyDraft();
      final outcome = await repository.saveDraft(
        current.copyWith(
          fullName: _fullNameController.text.trim(),
          identityData: _buildIdentityDto(),
        ),
      );
      if (outcome.state == ProfileDraftSaveState.conflict) {
        final keepLocal = await _askConflictResolution();
        if (keepLocal == null) return false;
        if (!keepLocal) {
          _draft = await repository.reloadLatestDraft();
          _applyDraft(_draft!);
          return false;
        }
        _draft = await repository.keepLocalDraft();
        final retry = await repository.saveDraft(
          _draft!.copyWith(
            fullName: _fullNameController.text.trim(),
            identityData: _buildIdentityDto(),
          ),
        );
        if (retry.state != ProfileDraftSaveState.synced) {
          setState(
            () => _validationError = 'تعذرت مزامنة المسودة. أعد المحاولة.',
          );
          return false;
        }
        _draft = retry.draft;
        return true;
      }
      if (outcome.state == ProfileDraftSaveState.savedLocally) {
        setState(
          () => _validationError =
              'حُفظت المسودة على الجهاز، وتعذرت مزامنتها. أعد المحاولة عند توفر الاتصال.',
        );
        return false;
      }
      _draft = outcome.draft;
      return true;
    } catch (error) {
      if (mounted) {
        setState(() => _validationError = error.toString());
      }
      return false;
    }
  }

  void _applyDraft(ProfileDraftDto draft) {
    final identity = draft.identityData;
    setState(() {
      _draft = draft;
      _fullNameController.text = identity?.fullName ?? draft.fullName;
      _idNumberController.text = identity?.documentNumber ?? '';
      _issuePlaceController.text = identity?.issuingAuthority ?? '';
      _issueDateController.text = identity?.issueDate ?? '';
      _expiryDateController.text = identity?.expiryDate ?? '';
      _birthPlaceController.text = identity?.birthPlace ?? '';
      _birthDateController.text = identity?.birthDate ?? '';
      _nationality = identity?.nationality;
      _idType = identity?.documentType == 'Passport'
          ? idTypes[1]
          : idTypes.first;
      _avatarDocId = identity?.personalPhotoDocumentId;
      _frontDocId = identity?.identityFrontDocumentId;
      _backDocId = identity?.identityBackDocumentId;
      _selfieDocId = identity?.selfieDocumentId;
    });
  }

  Future<bool?> _askConflictResolution() => showDialog<bool>(
    context: context,
    barrierDismissible: false,
    builder: (dialogContext) => AlertDialog(
      title: Text(
        'تعارض في المسودة',
        style: AppTypography.cairo(fontWeight: FontWeight.w800),
      ),
      content: Text(
        'حُفظت نسخة أحدث من ملفك على الخادم. اختر النسخة التي تريد متابعتها.',
        style: AppTypography.cairo(),
      ),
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

  @override
  void dispose() {
    _fullNameController.dispose();
    _idNumberController.dispose();
    _issuePlaceController.dispose();
    _issueDateController.dispose();
    _expiryDateController.dispose();
    _birthPlaceController.dispose();
    _birthDateController.dispose();
    super.dispose();
  }

  Future<void> _selectDate(TextEditingController controller) async {
    final now = DateTime.now();
    final parsed = DateTime.tryParse(controller.text.trim());
    final initialDate = (parsed != null &&
            !parsed.isBefore(DateTime(1950)) &&
            !parsed.isAfter(DateTime(2050)))
        ? parsed
        : now;
    final picked = await showDatePicker(
      context: context,
      initialDate: initialDate,
      firstDate: DateTime(1950),
      lastDate: DateTime(2050),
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
        final m = picked.month.toString().padLeft(2, '0');
        final d = picked.day.toString().padLeft(2, '0');
        controller.text = '${picked.year}-$m-$d';
      });
    }
  }

  void _handlePhotoUploadOrChange(String target) {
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
                  onTap: () async {
                    Navigator.pop(ctx);
                    await _pickAndUploadPhoto(target, ImageSource.camera);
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
                  onTap: () async {
                    Navigator.pop(ctx);
                    await _pickAndUploadPhoto(target, ImageSource.gallery);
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
    if (!mounted) return;
    setState(() => _validationError = null);

    try {
      final picker = ImagePicker();
      final picked = await picker.pickImage(
        source: source,
        maxWidth: 1600,
        maxHeight: 1600,
        imageQuality: 85,
      );
      if (picked != null) {
        final bytes = await picked.readAsBytes();
        String docType = 'PersonalPhoto';
        if (target == 'front') docType = 'IdentityFront';
        if (target == 'back') docType = 'IdentityBack';
        if (target == 'selfie') docType = 'IdentitySelfie';

        final rawName = picked.name.trim();
        final fileName = rawName.isEmpty ? '${docType.toLowerCase()}.jpg' : rawName;

        final doc = await ProfileRepository.instance.uploadDocument(
          documentType: docType,
          fileBytes: bytes,
          fileName: fileName,
        );

        if (!mounted) return;
        setState(() {
          if (target == 'avatar') {
            _avatarDocId = doc.id;
            _avatarBytes = bytes;
          } else if (target == 'front') {
            _frontPhotoPath = picked.path;
            _frontDocId = doc.id;
            _frontPhotoBytes = bytes;
          } else if (target == 'back') {
            _backPhotoPath = picked.path;
            _backDocId = doc.id;
            _backPhotoBytes = bytes;
          } else if (target == 'selfie') {
            _selfiePhotoPath = picked.path;
            _selfieDocId = doc.id;
            _selfiePhotoBytes = bytes;
          }
        });
      }
    } on PlatformException {
      if (!mounted) return;
      setState(
        () => _validationError =
            'تعذر فتح الكاميرا أو معرض الصور. يرجى منح الإذن من إعدادات الجهاز.',
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _validationError = e.message);
    } catch (_) {
      if (!mounted) return;
      setState(
        () => _validationError =
            'تعذر رفع الملف. تحقق من الاتصال ثم أعد المحاولة.',
      );
    }
  }

  Future<void> _removePhoto(String target) async {
    final documentId = switch (target) {
      'avatar' => _avatarDocId,
      'front' => _frontDocId,
      'back' => _backDocId,
      _ => _selfieDocId,
    };
    if (documentId == null) return;
    try {
      await ProfileRepository.instance.deleteDocument(documentId);
      if (!mounted) return;
      setState(() {
        switch (target) {
          case 'avatar':
            _avatarDocId = null;
            _avatarBytes = null;
            break;
          case 'front':
            _frontDocId = null;
            _frontPhotoPath = null;
            _frontPhotoBytes = null;
            break;
          case 'back':
            _backDocId = null;
            _backPhotoPath = null;
            _backPhotoBytes = null;
            break;
          default:
            _selfieDocId = null;
            _selfiePhotoPath = null;
            _selfiePhotoBytes = null;
        }
      });
    } catch (_) {
      if (mounted) {
        setState(() => _validationError = 'تعذر حذف الملف. أعد المحاولة.');
      }
    }
  }

  Future<void> _handleSkip() async {
    try {
      await _saveCurrentDraft();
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

  Future<void> _submitVerification() async {
    if (_isSubmitting) return;
    setState(() => _validationError = null);

    if (_avatarDocId == null || _avatarDocId!.isEmpty) {
      setState(() => _validationError = 'يرجى رفع الصورة الشخصية.');
      return;
    }
    if (_fullNameController.text.trim().isEmpty) {
      setState(() => _validationError = 'يرجى إدخال الاسم الكامل.');
      return;
    }
    if (_nationality == null || _nationality!.trim().isEmpty) {
      setState(() => _validationError = 'يرجى اختيار الجنسية.');
      return;
    }
    if (_idNumberController.text.trim().isEmpty) {
      setState(() => _validationError = 'يرجى إدخال رقم الهوية الشخصية.');
      return;
    }
    if (_issuePlaceController.text.trim().isEmpty) {
      setState(() => _validationError = 'يرجى إدخال جهة إصدار الهوية.');
      return;
    }
    if ((_frontDocId == null && _frontPhotoPath == null) ||
        (_idType == 'بطاقة شخصية' &&
            _backDocId == null &&
            _backPhotoPath == null)) {
      setState(
        () => _validationError =
            'يرجى رفع صور وثيقة الهوية (الوجه الأمامي والخلفي).',
      );
      return;
    }

    setState(() => _isSubmitting = true);
    final isContinuation = widget.onNext != null;
    try {
      final saved = await _saveCurrentDraft();
      if (!mounted) return;
      if (!saved) {
        setState(() => _isSubmitting = false);
        return;
      }
      if (isContinuation) {
        setState(() => _isSubmitting = false);
        widget.onNext?.call();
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
      setState(() => _isSubmitting = false);

      showDialog(
        context: context,
        barrierDismissible: false,
        builder: (ctx) => AlertDialog(
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(20.0),
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const SizedBox(height: 10.0),
              Container(
                width: 64.0,
                height: 64.0,
                decoration: const BoxDecoration(
                  color: AppColors.infoBg,
                  shape: BoxShape.circle,
                ),
                child: const Icon(
                  Icons.hourglass_top_rounded,
                  color: AppColors.info,
                  size: 38.0,
                ),
              ),
              const SizedBox(height: 18.0),
              Text(
                status.isSubmitted
                    ? 'تم إرسال طلب التوثيق'
                    : (status.isApproved
                          ? 'الحساب موثق ومعتمد'
                          : 'تم استلام طلبك'),
                style: AppTypography.cairo(
                  fontSize: 18.0,
                  fontWeight: FontWeight.w800,
                  color: Theme.of(context).colorScheme.onSurface,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8.0),
              Text(
                status.publicNotes?.trim().isNotEmpty == true
                    ? status.publicNotes!
                    : (status.isSubmitted
                          ? 'طلب التوثيق قيد المراجعة.'
                          : 'حُفظت حالة الطلب على الخادم.'),
                style: AppTypography.cairo(
                  fontSize: 13.0,
                  color: Theme.of(context).colorScheme.onSurfaceVariant,
                ),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 24.0),
              SizedBox(
                width: double.infinity,
                height: 46.0,
                child: ElevatedButton(
                  onPressed: () {
                    Navigator.pop(ctx);
                    widget.onVerificationComplete?.call(
                      status.isSubmitted || status.isApproved,
                    );
                  },
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primaryGold,
                    foregroundColor: AppColors.navyDark,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(12.0),
                    ),
                  ),
                  child: Text(
                    'متابعة إلى الرئيسية',
                    style: AppTypography.cairo(fontWeight: FontWeight.w700),
                  ),
                ),
              ),
            ],
          ),
        ),
      );
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _isSubmitting = false;
        _validationError = error is ApiException
            ? error.message
            : 'تعذر إرسال طلب التوثيق. تحقق من البيانات والاتصال ثم أعد المحاولة.';
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final bgColor = isDark ? AppColors.navyDark : AppColors.surfaceLight;

    return Scaffold(
      backgroundColor: bgColor,
      appBar: _buildAppBar(isDark),
      body: SafeArea(
        child: _isLoading
            ? const Center(child: CircularProgressIndicator())
            : Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(
                    maxWidth: AppBreakpoints.compactMax,
                  ),
                  child: Column(
                    children: [
                      // Scrollable Form Content (Without visible scrollbar indicator per user request)
                      Expanded(
                        child: ScrollConfiguration(
                          behavior: ScrollConfiguration.of(
                            context,
                          ).copyWith(scrollbars: false),
                          child: SingleChildScrollView(
                            primary: false,
                            physics: const BouncingScrollPhysics(),
                            padding: const EdgeInsets.symmetric(
                              horizontal: AppDimensions.spaceXl,
                              vertical: AppDimensions.spaceSm,
                            ),
                            child: Form(
                              key: _formKey,
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  // 1. Personal Avatar with Camera icon & "+" badge
                                  _buildAvatarSection(isDark),
                                  const SizedBox(height: 12.0),

                                  // Reviewer Clarification Banner (strictly PublicNotes only)
                                  if ((widget.publicNotes ??
                                              _verificationStatus
                                                  ?.publicNotes) !=
                                          null &&
                                      (widget.publicNotes ??
                                              _verificationStatus?.publicNotes)!
                                          .trim()
                                          .isNotEmpty) ...[
                                    ClarificationBannerWidget(
                                      publicNotes:
                                          widget.publicNotes ??
                                          _verificationStatus?.publicNotes,
                                    ),
                                    const SizedBox(height: 10.0),
                                  ],

                                  // Identity section title.
                                  _buildSectionTitle(),
                                  const SizedBox(height: 14.0),

                                  // 3.5 الاسم الكامل
                                  _buildTextFieldWithTopLabel(
                                    label: 'الاسم الكامل',
                                    controller: _fullNameController,
                                    icon: Icons.person_outline_rounded,
                                    isDark: isDark,
                                  ),
                                  const SizedBox(height: 12.0),

                                  // 4. Dropdowns: نوع الهوية & الجنسية
                                  _buildDropdownField(
                                    label: 'نوع الهوية',
                                    value: _idType,
                                    items: idTypes,
                                    onChanged: (val) =>
                                        setState(() => _idType = val!),
                                    isDark: isDark,
                                  ),
                                  const SizedBox(height: 12.0),

                                  _buildDropdownField(
                                    label: 'الجنسية',
                                    value: _nationality,
                                    items: arabNationalities,
                                    onChanged: (val) =>
                                        setState(() => _nationality = val!),
                                    isDark: isDark,
                                  ),
                                  const SizedBox(height: 12.0),

                                  // 5. رقم البطاقة الشخصية with Smart Scanner Button ("أو [الماسح]")
                                  _buildIdNumberField(isDark),
                                  const SizedBox(height: 12.0),

                                  // 6. جهة إصدار الهوية
                                  _buildTextFieldWithTopLabel(
                                    label: 'جهة إصدار الهوية',
                                    controller: _issuePlaceController,
                                    icon: Icons.business_outlined,
                                    isDark: isDark,
                                  ),
                                  const SizedBox(height: 12.0),

                                  // 7. تاريخ إصدار الهوية
                                  _buildDateFieldWithTopLabel(
                                    label: 'تاريخ إصدار الهوية',
                                    controller: _issueDateController,
                                    isDark: isDark,
                                  ),
                                  const SizedBox(height: 12.0),

                                  // 8. تاريخ إنتهاء الهوية
                                  _buildDateFieldWithTopLabel(
                                    label: 'تاريخ إنتهاء الهوية',
                                    controller: _expiryDateController,
                                    isDark: isDark,
                                  ),
                                  const SizedBox(height: 12.0),

                                  // 9. مكان الميلاد
                                  _buildTextFieldWithTopLabel(
                                    label: 'مكان الميلاد',
                                    controller: _birthPlaceController,
                                    icon: Icons.location_on_outlined,
                                    isDark: isDark,
                                  ),
                                  const SizedBox(height: 12.0),

                                  // 10. تاريخ الميلاد
                                  _buildDateFieldWithTopLabel(
                                    label: 'تاريخ الميلاد',
                                    controller: _birthDateController,
                                    isDark: isDark,
                                  ),
                                  const SizedBox(height: 16.0),

                                  // 11. Document Photos Upload Section
                                  _buildDocumentPhotosSection(isDark),
                                  const SizedBox(height: 18.0),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),

                      // Sticky Bottom Action Bar
                      _buildStickyBottomActions(isDark),
                    ],
                  ),
                ),
              ),
      ),
    );
  }

  PreferredSizeWidget _buildAppBar(bool isDark) {
    return AppBar(
      backgroundColor: isDark ? AppColors.navyDark : Colors.white,
      elevation: 0,
      centerTitle: true,
      automaticallyImplyLeading: false,
      title: Text(
        'بيانات الهوية',
        style: AppTypography.cairo(
          fontSize: 18.0,
          fontWeight: FontWeight.w800,
          color: isDark ? AppColors.textWhite : AppColors.navyDark,
        ),
      ),
      actions: [
        Padding(
          padding: const EdgeInsets.only(right: 12.0),
          child: InkWell(
            onTap: () async {
              if (await _saveCurrentDraft()) widget.onBack?.call();
            },
            borderRadius: BorderRadius.circular(12.0),
            child: Container(
              width: 38.0,
              height: 38.0,
              decoration: BoxDecoration(
                color: isDark
                    ? AppColors.navyMedium
                    : AppColors.backgroundLight,
                borderRadius: BorderRadius.circular(10.0),
                border: Border.all(
                  color: isDark
                      ? Colors.white.withValues(alpha: 0.1)
                      : AppColors.borderLight,
                ),
              ),
              child: const Icon(
                Icons.arrow_forward_ios_rounded,
                size: 16.0,
                color: null,
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildAvatarSection(bool isDark) {
    return Center(
      child: Column(
        children: [
          Stack(
            children: [
              InkWell(
                onTap: () => _handlePhotoUploadOrChange('avatar'),
                customBorder: const CircleBorder(),
                child: Container(
                  width: 90.0,
                  height: 90.0,
                  decoration: BoxDecoration(
                    color: isDark
                        ? AppColors.navyMedium
                        : AppColors.statusNeutralBg,
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: isDark
                          ? Colors.white.withValues(alpha: 0.15)
                          : AppColors.borderLight,
                      width: 2.0,
                    ),
                  ),
                  child: ClipOval(
                    child: _avatarBytes != null
                        ? Image.memory(
                            _avatarBytes!,
                            fit: BoxFit.cover,
                            errorBuilder: (context, error, stackTrace) =>
                                const Icon(
                                  Icons.camera_alt_outlined,
                                  size: 38.0,
                                  color: null,
                                ),
                          )
                        : const Icon(
                            Icons.camera_alt_outlined,
                            size: 38.0,
                            color: null,
                          ),
                  ),
                ),
              ),
              // Orange "+" Camera badge
              Positioned(
                top: 2.0,
                right: 2.0,
                child: Container(
                  width: 26.0,
                  height: 26.0,
                  decoration: BoxDecoration(
                    color: AppColors.primaryGold,
                    shape: BoxShape.circle,
                    border: Border.all(color: Colors.white, width: 2.0),
                  ),
                  child: const Icon(Icons.add, color: Colors.white, size: 16.0),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8.0),
          Text(
            'الصورة الشخصية',
            style: AppTypography.cairo(
              fontSize: 13.5,
              fontWeight: FontWeight.w700,
              color: isDark ? AppColors.textWhite : AppColors.navyDark,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildSectionTitle() {
    return Align(
      alignment: AlignmentDirectional.centerStart,
      child: Text(
        'بيانات الهوية',
        style: AppTypography.cairo(
          fontSize: 19.0,
          fontWeight: FontWeight.w800,
          color: Theme.of(context).colorScheme.onSurface,
        ),
        textAlign: TextAlign.start,
      ),
    );
  }

  Widget _buildDropdownField({
    required String label,
    required String? value,
    required List<String> items,
    required ValueChanged<String?> onChanged,
    required bool isDark,
  }) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14.0, vertical: 4.0),
          decoration: BoxDecoration(
            color: isDark ? AppColors.navyMedium : Colors.white,
            borderRadius: BorderRadius.circular(12.0),
            border: Border.all(
              color: isDark
                  ? Colors.white.withValues(alpha: 0.15)
                  : AppColors.borderLightInput,
            ),
          ),
          child: DropdownButtonHideUnderline(
            child: DropdownButton<String>(
              value: value,
              hint: Text(
                'اختر $label',
                style: AppTypography.cairo(fontSize: 13.0),
              ),
              isExpanded: true,
              icon: const Icon(Icons.keyboard_arrow_down_rounded, color: null),
              items: items.map((item) {
                return DropdownMenuItem<String>(
                  value: item,
                  child: Text(
                    item,
                    style: AppTypography.cairo(
                      fontSize: 14.0,
                      fontWeight: FontWeight.w700,
                      color: isDark ? AppColors.textWhite : AppColors.navyDark,
                    ),
                  ),
                );
              }).toList(),
              onChanged: onChanged,
            ),
          ),
        ),
        // Floating Top Label
        Positioned(
          top: -10.0,
          right: 14.0,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 6.0),
            color: isDark ? AppColors.navyDark : Colors.white,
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

  Widget _buildIdNumberField(bool isDark) {
    final idLabel = _idType == 'جواز سفر'
        ? 'رقم جواز السفر'
        : 'رقم البطاقة الشخصية';
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 10.0, vertical: 4.0),
          decoration: BoxDecoration(
            color: isDark ? AppColors.navyMedium : Colors.white,
            borderRadius: BorderRadius.circular(12.0),
            border: Border.all(
              color: isDark
                  ? Colors.white.withValues(alpha: 0.15)
                  : AppColors.borderLightInput,
            ),
          ),
          child: Row(
            children: [
              // ID number text input
              Expanded(
                child: TextFormField(
                  controller: _idNumberController,
                  keyboardType: TextInputType.text,
                  textAlign: TextAlign.start,
                  style: AppTypography.cairo(
                    fontSize: 14.5,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 0.8,
                    color: isDark ? AppColors.textWhite : AppColors.navyDark,
                  ),
                  decoration: const InputDecoration(
                    border: InputBorder.none,
                    isDense: true,
                    contentPadding: EdgeInsets.symmetric(vertical: 10.0),
                  ),
                ),
              ),

              // ID Icon
              const Icon(Icons.badge_outlined, color: null, size: 20.0),
            ],
          ),
        ),
        // Floating Top Label
        Positioned(
          top: -10.0,
          right: 14.0,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 6.0),
            color: isDark ? AppColors.navyDark : Colors.white,
            child: Text(
              idLabel,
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

  Widget _buildTextFieldWithTopLabel({
    required String label,
    required TextEditingController controller,
    required IconData icon,
    required bool isDark,
  }) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 12.0, vertical: 4.0),
          decoration: BoxDecoration(
            color: isDark ? AppColors.navyMedium : Colors.white,
            borderRadius: BorderRadius.circular(12.0),
            border: Border.all(
              color: isDark
                  ? Colors.white.withValues(alpha: 0.15)
                  : AppColors.borderLightInput,
            ),
          ),
          child: Row(
            children: [
              Expanded(
                child: TextFormField(
                  controller: controller,
                  style: AppTypography.cairo(
                    fontSize: 14.0,
                    fontWeight: FontWeight.w700,
                    color: isDark ? AppColors.textWhite : AppColors.navyDark,
                  ),
                  decoration: const InputDecoration(
                    border: InputBorder.none,
                    isDense: true,
                    contentPadding: EdgeInsets.symmetric(vertical: 10.0),
                  ),
                ),
              ),
              Icon(icon, color: null, size: 18.0),
            ],
          ),
        ),
        // Floating Top Label
        Positioned(
          top: -10.0,
          right: 14.0,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 6.0),
            color: isDark ? AppColors.navyDark : Colors.white,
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

  Widget _buildDateFieldWithTopLabel({
    required String label,
    required TextEditingController controller,
    required bool isDark,
  }) {
    return Stack(
      clipBehavior: Clip.none,
      children: [
        InkWell(
          onTap: () => _selectDate(controller),
          borderRadius: BorderRadius.circular(12.0),
          child: Container(
            padding: const EdgeInsets.symmetric(
              horizontal: 12.0,
              vertical: 10.0,
            ),
            decoration: BoxDecoration(
              color: isDark ? AppColors.navyMedium : Colors.white,
              borderRadius: BorderRadius.circular(12.0),
              border: Border.all(
                color: isDark
                    ? Colors.white.withValues(alpha: 0.15)
                    : AppColors.borderLightInput,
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
                const Icon(
                  Icons.calendar_month_outlined,
                  color: AppColors.error, // Red calendar icon from screenshot
                  size: 18.0,
                ),
              ],
            ),
          ),
        ),
        // Floating Top Label
        Positioned(
          top: -10.0,
          right: 14.0,
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 6.0),
            color: isDark ? AppColors.navyDark : Colors.white,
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

  Widget _buildDocumentPhotosSection(bool isDark) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'رفع صور وثيقة الهوية',
          style: AppTypography.cairo(
            fontSize: 14.0,
            fontWeight: FontWeight.w800,
            color: isDark ? AppColors.textWhite : AppColors.navyDark,
          ),
        ),
        const SizedBox(height: 12.0),
        Row(
          children: [
            // Card 1: صورة الهوية من الأمام
            Expanded(
              child: _buildPhotoUploadCard(
                title: 'صورة الهوية من الأمام',
                photoPath: _frontPhotoPath,
                imageBytes: _frontPhotoBytes,
                onDelete: () => _removePhoto('front'),
                onChange: () => _handlePhotoUploadOrChange('front'),
                isDark: isDark,
              ),
            ),
            const SizedBox(width: 8.0),

            // Card 2: صورة الهوية من الخلف
            Expanded(
              child: _buildPhotoUploadCard(
                title: 'صورة الهوية من الخلف',
                photoPath: _backPhotoPath,
                imageBytes: _backPhotoBytes,
                onDelete: () => _removePhoto('back'),
                onChange: () => _handlePhotoUploadOrChange('back'),
                isDark: isDark,
              ),
            ),
            const SizedBox(width: 8.0),

            // Card 3: صورة سيلفي مع الهوية
            Expanded(
              child: _buildPhotoUploadCard(
                title: 'صورة سيلفي مع الهوية',
                photoPath: _selfiePhotoPath,
                imageBytes: _selfiePhotoBytes,
                onDelete: () => _removePhoto('selfie'),
                onChange: () => _handlePhotoUploadOrChange('selfie'),
                isDark: isDark,
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildPhotoUploadCard({
    required String title,
    required String? photoPath,
    required Uint8List? imageBytes,
    required VoidCallback onDelete,
    required VoidCallback onChange,
    required bool isDark,
  }) {
    return Container(
      padding: const EdgeInsets.all(8.0),
      decoration: BoxDecoration(
        color: isDark ? AppColors.navyMedium : Colors.white,
        borderRadius: BorderRadius.circular(14.0),
        border: Border.all(
          color: isDark
              ? Colors.white.withValues(alpha: 0.12)
              : AppColors.borderLight,
        ),
      ),
      child: Column(
        children: [
          Text(
            title,
            style: AppTypography.cairo(
              fontSize: 10.5,
              fontWeight: FontWeight.w700,
              color: isDark ? AppColors.textWhite : AppColors.navyDark,
            ),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          const SizedBox(height: 6.0),

          // Photo Preview Box with Delete (X) button
          Stack(
            children: [
              Container(
                height: 70.0,
                width: double.infinity,
                decoration: BoxDecoration(
                  color: isDark
                      ? AppColors.navyDark
                      : AppColors.statusNeutralBg,
                  borderRadius: BorderRadius.circular(8.0),
                  border: Border.all(color: AppColors.borderLight),
                ),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(8.0),
                  child: imageBytes != null
                      ? Image.memory(
                          imageBytes,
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
              if (photoPath != null)
                Positioned(
                  top: 4.0,
                  right: 4.0,
                  child: InkWell(
                    onTap: onDelete,
                    child: Container(
                      padding: const EdgeInsets.all(2.0),
                      decoration: const BoxDecoration(
                        color: Color(0xCC0F172A),
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.close_rounded,
                        color: Colors.white,
                        size: 12.0,
                      ),
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(height: 6.0),

          // Change Photo Button
          InkWell(
            onTap: onChange,
            borderRadius: BorderRadius.circular(6.0),
            child: Container(
              padding: const EdgeInsets.symmetric(
                vertical: 4.0,
                horizontal: 4.0,
              ),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(6.0),
                border: Border.all(color: AppColors.borderLight),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(
                    Icons.camera_alt_outlined,
                    size: 12.0,
                    color: null,
                  ),
                  const SizedBox(width: 3.0),
                  Flexible(
                    child: Text(
                      'تغيير الصورة',
                      style: AppTypography.cairo(
                        fontSize: 9.5,
                        fontWeight: FontWeight.w700,
                        color: Theme.of(context).colorScheme.onSurfaceVariant,
                      ),
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStickyBottomActions(bool isDark) {
    return Container(
      padding: const EdgeInsets.fromLTRB(16.0, 10.0, 16.0, 14.0),
      decoration: BoxDecoration(
        color: isDark ? AppColors.navyDark : Colors.white,
        border: Border(
          top: BorderSide(
            color: isDark
                ? Colors.white.withValues(alpha: 0.08)
                : AppColors.statusNeutralBg,
          ),
        ),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          // Inline Validation Error (if any)
          if (_validationError != null) ...[
            Container(
              margin: const EdgeInsets.only(bottom: 10.0),
              padding: const EdgeInsets.symmetric(
                horizontal: 14.0,
                vertical: 8.0,
              ),
              decoration: BoxDecoration(
                color: AppColors.errorBg,
                borderRadius: BorderRadius.circular(10.0),
                border: Border.all(color: AppColors.errorDarkText),
              ),
              child: Row(
                children: [
                  const Icon(
                    Icons.error_outline_rounded,
                    color: AppColors.errorDark,
                    size: 18.0,
                  ),
                  const SizedBox(width: 8.0),
                  Expanded(
                    child: Text(
                      _validationError!,
                      style: AppTypography.cairo(
                        fontSize: 12.0,
                        fontWeight: FontWeight.w700,
                        color: AppColors.errorText,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],

          // Primary "إرسال طلب التوثيق" Button per Prompt 03
          SizedBox(
            width: double.infinity,
            height: 48.0,
            child: ElevatedButton(
              onPressed: _isSubmitting ? null : _submitVerification,
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primaryGold,
                foregroundColor: AppColors.navyDark,
                elevation: 2.0,
                shadowColor: const Color(0x55E67E22),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12.0),
                ),
              ),
              child: _isSubmitting
                  ? const SizedBox(
                      width: 20.0,
                      height: 20.0,
                      child: CircularProgressIndicator(
                        strokeWidth: 2.0,
                        valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                      ),
                    )
                  : Stack(
                      alignment: Alignment.center,
                      children: [
                        Text(
                          widget.userRole == 'سائق'
                              ? 'متابعة إلى رخصة القيادة'
                              : (widget.userRole == 'تاجر' ||
                                        widget.onNext != null
                                    ? 'متابعة إلى بيانات السجل التجاري'
                                    : 'توثيق الحساب'),
                          style: AppTypography.cairo(
                            fontSize: 15.5,
                            fontWeight: FontWeight.w800,
                            color: AppColors.navyDark,
                          ),
                        ),
                      ],
                    ),
            ),
          ),
          const SizedBox(height: 8.0),

          // Secondary "تخطي الآن" Button
          SizedBox(
            width: double.infinity,
            height: 42.0,
            child: OutlinedButton(
              onPressed: _handleSkip,
              style: OutlinedButton.styleFrom(
                foregroundColor: Theme.of(context).colorScheme.onSurfaceVariant,
                side: const BorderSide(color: AppColors.borderLight),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(12.0),
                ),
              ),
              child: Text(
                'تخطي الآن',
                style: AppTypography.cairo(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                  color: Theme.of(context).colorScheme.onSurfaceVariant,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
