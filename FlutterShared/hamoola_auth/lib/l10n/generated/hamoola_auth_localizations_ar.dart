// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'hamoola_auth_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class HamoolaAuthLocalizationsAr extends HamoolaAuthLocalizations {
  HamoolaAuthLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get authLoginTitle => 'تسجيل الدخول';

  @override
  String get authRegisterTitle => 'إنشاء حساب';

  @override
  String get authOtpLabel => 'رمز التحقق';

  @override
  String get regWelcomeTitle => 'مرحبا بك في حمولة';

  @override
  String get regScreenTitle => 'قم بإنشاء حسابك';

  @override
  String get regFullNamePlaceholder => 'الاسم الكامل';

  @override
  String get regPhonePlaceholder => 'رقم الهاتف';

  @override
  String get regCountryYemen => 'اليمن';

  @override
  String get regTermsAgree => 'أوافق على الشروط والأحكام';

  @override
  String get regTermsScreenTitle => 'الشروط والأحكام';

  @override
  String get regTermsAgreedBadge => 'تمت الموافقة';

  @override
  String get regTermsNotAgreedHint =>
      'اضغط لقراءة الشروط والأحكام والموافقة عليها';

  @override
  String get regSubmitButton => 'إنشاء الحساب';

  @override
  String get regAlreadyHaveAccount => 'لديك حساب بالفعل؟';

  @override
  String get regLoginLink => 'تسجيل الدخول';

  @override
  String get regTollFree => 'الرقم المجاني';

  @override
  String get regCustomerService => 'خدمة العملاء';

  @override
  String get regSupportNotConfigured => 'معلومات التواصل غير مفعلة حالياً';

  @override
  String get regValidationNameRequired => 'يرجى إدخال الاسم الكامل.';

  @override
  String get regValidationNameTooShort =>
      'يجب أن لا يقل الاسم الكامل عن 3 أحرف.';

  @override
  String get regValidationNameTooLong =>
      'يجب أن لا يتجاوز الاسم الكامل 200 حرف.';

  @override
  String get regValidationNameInvalidChars =>
      'الاسم الكامل يجب أن يحتوي على حروف صالحة فقط.';

  @override
  String get regValidationPhoneRequired => 'يرجى إدخال رقم الهاتف.';

  @override
  String get regValidationPhoneInvalid =>
      'يرجى إدخال رقم هاتف يمني صالح (+967).';

  @override
  String get regValidationTermsRequired =>
      'يجب الموافقة على الشروط والأحكام للمتابعة.';

  @override
  String get regSubmissionUnavailable =>
      'خدمة إرسال التسجيل غير مربوطة بالخادم في هذه المرحلة.';
}
