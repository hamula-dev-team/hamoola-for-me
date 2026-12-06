/// Translates technical Backend codes, document keys, field names, and English
/// error messages into clear Arabic so no raw English/code leaks to the user.
abstract final class ErrorLocalizer {
  static const String missingRequiredFieldsMessage =
      'هناك بيانات لم تدخلها بعد !';

  static const Map<String, String> _technicalLabels = {
    // Identity documents & fields
    'PersonalPhoto': 'الصورة الشخصية',
    'IdentityFront': 'الوجه الأمامي للهوية',
    'IdentityBack': 'الوجه الخلفي للهوية',
    'IdentitySelfie': 'صورة السيلفي مع الهوية',
    'FirstName': 'الاسم الأول',
    'FatherName': 'اسم الأب',
    'GrandfatherName': 'اسم الجد',
    'FamilyName': 'اللقب / اسم العائلة',
    'NationalIdNumber': 'رقم الهوية',
    'DocumentNumber': 'رقم الوثيقة',
    'DocumentType': 'نوع الوثيقة',
    'DateOfBirth': 'تاريخ الميلاد',
    'BirthPlace': 'مكان الميلاد',
    // Driver license documents & fields
    'LicenseFrontImage': 'صورة رخصة القيادة الأمامية',
    'LicenseBackImage': 'صورة رخصة القيادة الخلفية',
    'LicenseNumber': 'رقم الرخصة',
    'LicenseCategory': 'فئة الرخصة',
    'IssuingAuthority': 'جهة الإصدار',
    'IssueDate': 'تاريخ الإصدار',
    'ExpiryDate': 'تاريخ الانتهاء',
    // Vehicle documents & fields
    'VehicleFrontImage': 'صورة المركبة من الأمام',
    'VehicleBackImage': 'صورة المركبة من الخلف',
    'VehicleSideImage': 'صورة المركبة الجانبية',
    'VehiclePlateImage': 'صورة لوحة المركبة',
    'RegistrationCardFront': 'استمارة / كرت التسجيل (الوجه الأمامي)',
    'RegistrationCardBack': 'استمارة / كرت التسجيل (الوجه الخلفي)',
    'OwnershipProofDocument': 'وثيقة إثبات الملكية',
    'VehicleRegistrationDocument': 'استمارة / رخصة المركبة',
    'VehicleInsuranceDocument': 'وثيقة التأمين',
    'VehicleInspectionDocument': 'شهادة الفحص الفني',
    'PlateNumber': 'رقم اللوحة',
    'ChassisNumber': 'رقم الهيكل',
    'VehicleType': 'نوع المركبة',
    'VehicleCategory': 'فئة المركبة',
    'Brand': 'الماركة',
    'Model': 'الموديل',
    'ManufactureYear': 'سنة الصنع',
    'Color': 'اللون',
    'MaxPayloadTons': 'الحمولة القصوى (طن)',
    'CargoVolumeCubicMeters': 'حجم الصندوق (م³)',
    'BodyType': 'نوع الصندوق',
    // Commercial documents & fields
    'CommercialRegistryPdf': 'ملف السجل التجاري (PDF)',
    'CommercialRegistrationNumber': 'رقم السجل التجاري',
    'CompanyName': 'اسم المنشأة',
  };

  static const Map<String, String> _codeMessages = {
    'DRAFT_APPROVED': 'تم اعتماد هذه البيانات مسبقاً ولا يمكن تعديلها.',
    'DRAFT_FROZEN': 'البيانات مجمدة مؤقتاً ولا يمكن تعديلها حالياً.',
    'ALREADY_SUBMITTED': 'تم إرسال الطلب مسبقاً وهو قيد المراجعة.',
    'ACTIVE_REQUEST_EXISTS': 'يوجد طلب مراجعة نشط حالياً.',
    'DRAFT_LOCKED': 'المسودة مقفلة حالياً أثناء المراجعة.',
    'DOCUMENT_ALREADY_EXISTS': 'تم رفع هذه الوثيقة مسبقاً، يمكنك استبدالها.',
    'INVALID_FILE_TYPE': 'صيغة الملف غير مدعومة.',
    'FILE_TOO_LARGE': 'حجم الملف يتجاوز الحد الأقصى المسموح.',
    'UNAUTHORIZED': 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.',
    'FORBIDDEN': 'لا تملك صلاحية تنفيذ هذا الإجراء.',
    'NOT_FOUND': 'البيانات المطلوبة غير موجودة.',
    'NETWORK_ERROR': 'تعذر الاتصال بالخادم. تحقق من الإنترنت وحاول مجدداً.',
    'TIMEOUT': 'انتهت مهلة الاتصال بالخادم، حاول مجدداً.',
  };

  static String labelFor(String key) {
    final trimmed = key.trim();
    return _technicalLabels[trimmed] ?? trimmed;
  }

  static String localize(String rawMessage, {String? code}) {
    if (code != null && code.trim().isNotEmpty) {
      final mappedCode = _codeMessages[code.trim().toUpperCase()];
      if (mappedCode != null && !_hasArabic(rawMessage)) {
        return mappedCode;
      }
    }

    var text = rawMessage.trim();
    if (text.isEmpty) {
      return 'حدث خطأ غير متوقع، يرجى المحاولة مرة أخرى.';
    }

    // Replace any known English technical keys inside the message.
    _technicalLabels.forEach((key, arabic) {
      if (text.contains(key)) {
        text = text.replaceAll(key, arabic);
      }
    });

    final lower = text.toLowerCase();
    if (lower.contains('socketexception') ||
        lower.contains('connection refused') ||
        lower.contains('failed host lookup') ||
        lower.contains('network is unreachable')) {
      return 'تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت وحاول مجدداً.';
    }
    if (lower.contains('timeout') || lower.contains('timed out')) {
      return 'انتهت مهلة الاتصال بالخادم. يرجى المحاولة مرة أخرى.';
    }
    if (lower.contains('unauthorized') || lower.contains('401')) {
      return 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.';
    }
    if (lower.contains('forbidden') || lower.contains('403')) {
      return 'لا تملك صلاحية تنفيذ هذا الإجراء.';
    }
    if (lower.contains('not found') || lower.contains('404')) {
      return 'البيانات المطلوبة غير موجودة.';
    }
    if (lower.contains('internal server error') || lower.contains('500')) {
      return 'حدث خطأ في الخادم. يرجى المحاولة بعد قليل.';
    }

    // If the message still has no Arabic characters at all, map to a clean Arabic fallback.
    if (!_hasArabic(text)) {
      if (code != null && _codeMessages.containsKey(code.trim().toUpperCase())) {
        return _codeMessages[code.trim().toUpperCase()]!;
      }
      return 'تعذر إتمام العملية. يرجى التحقق من البيانات والمحاولة مجدداً.';
    }

    return text;
  }

  static bool _hasArabic(String value) {
    return RegExp(r'[\u0600-\u06FF]').hasMatch(value);
  }
}
