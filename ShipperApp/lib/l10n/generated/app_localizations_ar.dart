// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AppLocalizationsAr extends AppLocalizations {
  AppLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appTitle => 'حمولة للشاحنين';

  @override
  String get appBrandName => 'حمولة';

  @override
  String get screenRegisterLanguageSwitch => 'عربي / EN';

  @override
  String get screenRegisterLanguageSwitchSemantics =>
      'تبديل اللغة بين العربية والإنجليزية';

  @override
  String get screenRegisterHeroTitle => 'مرحباً بك في حمولة';

  @override
  String get screenRegisterHeroSubtitle => 'قم بإنشاء حسابك الآن';

  @override
  String get screenRegisterIdentitySectionTitle =>
      'قم بإدخال الاسم كما في الهوية';

  @override
  String get screenRegisterFirstNameLabel => 'الاسم الأول';

  @override
  String get screenRegisterFirstNameHint => 'الاسم الأول';

  @override
  String get screenRegisterSecondNameLabel => 'الاسم الثاني';

  @override
  String get screenRegisterSecondNameHint => 'الاسم الثاني';

  @override
  String get screenRegisterThirdNameLabel => 'الاسم الثالث';

  @override
  String get screenRegisterThirdNameHint => 'الاسم الثالث';

  @override
  String get screenRegisterLastNameLabel => 'اللقب';

  @override
  String get screenRegisterLastNameHint => 'اللقب / اسم العائلة';

  @override
  String get screenRegisterPhoneLabel => 'رقم الموبايل';

  @override
  String get screenRegisterPhoneHint => '77X XXX XXX';

  @override
  String get screenRegisterCountrySelectorSemantics => 'اختيار رمز الدولة';

  @override
  String get screenRegisterCountrySheetTitle => 'اختر رمز الدولة';

  @override
  String get screenRegisterCountryYemen => 'اليمن';

  @override
  String get screenRegisterCountrySaudi => 'السعودية';

  @override
  String get screenRegisterCountryUae => 'الإمارات';

  @override
  String get screenRegisterCountryOman => 'عُمان';

  @override
  String get screenRegisterTermsPrefix => 'أوافق على ';

  @override
  String get screenRegisterTermsLink => 'الشروط والأحكام';

  @override
  String get screenRegisterTermsToggleSemantics =>
      'الموافقة على الشروط والأحكام';

  @override
  String get screenRegisterTermsModalTitle => 'الشروط والأحكام';

  @override
  String get screenRegisterTermsModalBody =>
      'بإنشائك حساب شاحن في منصة حمولة، فإنك تقرّ بصحة بيانات الهوية ورقم الموبايل المُدخل وتبعيتها لك. تخضع الشحنات وحجوزات الناقلين وبوالص الشحن الإلكترونية لإجراءات التحقق ومعايير السلامة وأنظمة النقل المعتمدة في منصة حمولة.';

  @override
  String get screenRegisterTermsModalAcceptBtn => 'موافق وإغلاق';

  @override
  String get screenRegisterTermsModalCloseBtn => 'إغلاق';

  @override
  String get screenRegisterSubmitBtn => 'إنشاء الحساب';

  @override
  String get screenRegisterValidationReadyMessage =>
      'تم التحقق من جميع البيانات بنجاح وجاهز لإرسال طلب إنشاء الحساب.';

  @override
  String get screenRegisterLoginPrompt => 'لديك حساب بالفعل؟ ';

  @override
  String get screenRegisterLoginLink => 'تسجيل الدخول';

  @override
  String get screenRegisterSupportDivider => 'أو تواصل مع الدعم';

  @override
  String get screenRegisterSupportTollFree => 'الرقم المجاني';

  @override
  String get screenRegisterSupportWhatsapp => 'واتساب';

  @override
  String get screenRegisterSupportLaunchFailed =>
      'تعذّر فتح قناة الدعم على هذا الجهاز.';

  @override
  String get screenLoginHeroTitle => 'مرحباً بعودتك إلى حمولة';

  @override
  String get screenLoginHeroSubtitle => 'سجّل الدخول للمتابعة وإدارة شحناتك';

  @override
  String get screenLoginPasswordLabel => 'كلمة المرور';

  @override
  String get screenLoginPasswordHint => 'أدخل كلمة المرور';

  @override
  String get screenLoginPasswordShowSemantics => 'إظهار كلمة المرور';

  @override
  String get screenLoginPasswordHideSemantics => 'إخفاء كلمة المرور';

  @override
  String get screenLoginForgotPassword => 'نسيت كلمة المرور؟';

  @override
  String get screenLoginSubmitBtn => 'تسجيل الدخول';

  @override
  String get screenLoginRegisterPrompt => 'ليس لديك حساب؟ ';

  @override
  String get screenLoginRegisterLink => 'إنشاء حساب جديد';

  @override
  String get screenLoginValidationReadyMessage =>
      'تم التحقق من بيانات الدخول بنجاح وجاهز لإرسال طلب تسجيل الدخول.';

  @override
  String get screenPasswordResetTitle => 'استعادة كلمة المرور';

  @override
  String get screenPasswordResetSubtitle =>
      'سنرسل رمز تحقق (OTP) لإعادة تعيين كلمة المرور الخاصة بك.';

  @override
  String screenPasswordResetPhonePreview(String phone) {
    return 'رقم الموبايل المستهدف: $phone';
  }

  @override
  String get screenPasswordResetNoPhoneHint =>
      'أدخل رقم الموبايل المسجل لاستلام رمز التحقق.';

  @override
  String get screenPasswordResetBackToLoginBtn => 'العودة إلى تسجيل الدخول';

  @override
  String get screenOtpRegistrationHeading => 'تأكيد رقم الموبايل';

  @override
  String get screenOtpPasswordResetHeading => 'استعادة كلمة المرور';

  @override
  String get screenOtpSubtitle =>
      'أدخل رمز التحقق المكون من 6 أرقام المرسل إلى رقمك';

  @override
  String screenOtpResendCountdown(String time) {
    return 'إعادة إرسال الرمز خلال $time';
  }

  @override
  String get screenOtpResendBtn => 'إعادة إرسال الرمز';

  @override
  String get screenOtpResendSuccess => 'تم إرسال رمز تحقق جديد.';

  @override
  String get screenOtpRegistrationCta => 'تأكيد الرمز';

  @override
  String get screenOtpPasswordResetCta => 'تحقق ومتابعة';

  @override
  String get screenOtpIncompleteError =>
      'يرجى إدخال رمز التحقق المكون من 6 أرقام كاملاً';

  @override
  String get screenOtpVerifiedSuccess => 'تم التحقق من الرمز بنجاح.';

  @override
  String screenOtpDigitSemantics(int index) {
    return 'خانة رمز التحقق رقم $index';
  }

  @override
  String get screenSetPasswordCreateHeading => 'تعيين كلمة المرور';

  @override
  String get screenSetPasswordCreateSubtitle =>
      'أنشئ كلمة مرور قوية لحماية حسابك في حمولة';

  @override
  String get screenSetPasswordCreateCta => 'حفظ ومتابعة';

  @override
  String get screenSetPasswordResetHeading => 'تعيين كلمة مرور جديدة';

  @override
  String get screenSetPasswordResetSubtitle =>
      'أدخل كلمة المرور الجديدة لحسابك ثم أكّدها للمتابعة';

  @override
  String get screenSetPasswordResetCta => 'حفظ كلمة المرور الجديدة';

  @override
  String get screenSetPasswordLabel => 'كلمة المرور';

  @override
  String get screenSetPasswordHint => 'أدخل كلمة المرور';

  @override
  String get screenSetPasswordConfirmLabel => 'تأكيد كلمة المرور';

  @override
  String get screenSetPasswordConfirmHint => 'أعد إدخال كلمة المرور';

  @override
  String get screenSetPasswordHelper => '• 8 خانات على الأقل (حروف وأرقام)';

  @override
  String get screenSetPasswordResetSuccess =>
      'تم حفظ كلمة المرور الجديدة بنجاح. يمكنك تسجيل الدخول الآن.';

  @override
  String get screenHomeGreetingPrefix => 'أهلاً، ';

  @override
  String get screenHomeDefaultShipperName => 'أحمد محمد';

  @override
  String get screenHomeNotificationsSemantics => 'الإشعارات';

  @override
  String get screenHomeNotificationsEmpty => 'لا توجد إشعارات جديدة حالياً.';

  @override
  String get screenHomeUnverifiedTitle => 'حسابك غير موثق بعد';

  @override
  String get screenHomeUnverifiedBody =>
      'أكمل بيانات الهوية الشخصية لتتمكن من إنشاء طلبات الشحن واستقبال العروض.';

  @override
  String get screenHomeUnverifiedBtn => 'قم بتوثيق حسابك الآن';

  @override
  String get screenHomeUnderReviewTitle => 'طلب التوثيق قيد المراجعة';

  @override
  String get screenHomeUnderReviewBody =>
      'تُراجع بيانات هويتك حالياً، وسنُشعرك فور تفعيل حسابك.';

  @override
  String get screenHomeActionNewShipment => 'طلب شحنة جديدة';

  @override
  String get screenHomeActionMyShipments => 'شحناتي الجارية';

  @override
  String get screenHomeActivityTitle => 'ملخص النشاط';

  @override
  String get screenHomeEmptyTitle => 'لا توجد شحنات حالياً';

  @override
  String get screenHomeEmptySubtitle =>
      'ستظهر هنا آخر شحناتك وحالتها أولاً بأول';

  @override
  String get screenHomeUnverifiedGuardTitle => 'توثيق الحساب مطلوب';

  @override
  String get screenHomeUnverifiedGuardBody =>
      'يجب إكمال توثيق الهوية الشخصية أولاً لتتمكن من إنشاء طلبات الشحن واستقبال العروض.';

  @override
  String get screenHomeUnverifiedGuardUnderReviewBody =>
      'طلب التوثيق الخاص بك قيد المراجعة حالياً. ستتمكن من إنشاء طلبات الشحن فور الموافقة.';

  @override
  String get screenHomeUnverifiedGuardVerifyBtn => 'توثيق الآن';

  @override
  String get screenHomeUnverifiedGuardLaterBtn => 'لاحقاً';

  @override
  String get screenHomeVerifiedCreateReady => 'جاري فتح نموذج طلب شحنة جديدة.';

  @override
  String get navTabHome => 'الرئيسية';

  @override
  String get navTabShipments => 'شحناتي';

  @override
  String get navTabWallet => 'المحفظة';

  @override
  String get navTabAccount => 'حسابي';

  @override
  String get screenShipmentsEmptySubtitle =>
      'ستظهر هنا شحناتك الجارية والسابقة بمجرد إنشائها.';

  @override
  String get screenWalletBalanceLabel => 'الرصيد المتاح';

  @override
  String get screenWalletBalanceZero => '0.00 ر.ي';

  @override
  String get screenWalletEmptySubtitle =>
      'ستظهر هنا معاملاتك المالية وفواتير الشحن.';

  @override
  String get screenAccountLanguageLabel => 'لغة التطبيق';

  @override
  String get screenAccountStatusLabel => 'حالة الحساب';

  @override
  String get screenAccountStatusUnverified => 'غير موثق';

  @override
  String get screenAccountStatusUnderReview => 'قيد المراجعة';

  @override
  String get screenAccountStatusActive => 'موثق ونشط';

  @override
  String get screenAccountSignOutBtn => 'تسجيل الخروج';

  @override
  String get screenVerifyIdentityTitle => 'توثيق الهوية الشخصية';

  @override
  String get screenVerifyIdentitySubtitle =>
      'أكمل رفع بيانات ووثائق الهوية هنا لتفعيل إنشاء الشحنات.';

  @override
  String get screenVerifyIdentityBackBtn => 'العودة إلى الرئيسية';

  @override
  String get errorValidationFieldRequired => 'هذا الحقل مطلوب.';

  @override
  String get errorValidationNameTooShort => 'يجب إدخال حرفين على الأقل.';

  @override
  String get errorValidationPhoneRequired => 'يرجى إدخال رقم الموبايل.';

  @override
  String get errorValidationYemenPhoneInvalid =>
      'أدخل رقم موبايل يمني صحيح مكوّن من 9 أرقام يبدأ بـ 70 أو 71 أو 73 أو 77 أو 78.';

  @override
  String get errorValidationPhoneInvalid =>
      'أدخل رقم موبايل صحيحاً (من 8 إلى 12 رقماً).';

  @override
  String get errorValidationTermsRequired =>
      'يرجى الموافقة على الشروط والأحكام للمتابعة.';

  @override
  String get errorValidationPasswordRequired => 'يرجى إدخال كلمة المرور.';

  @override
  String get errorValidationPasswordTooShort =>
      'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.';

  @override
  String get errorValidationPasswordStrength =>
      'يجب أن تتكون كلمة المرور من 8 خانات على الأقل وتحتوي على حروف وأرقام.';

  @override
  String get errorValidationConfirmPasswordRequired =>
      'يرجى تأكيد كلمة المرور.';

  @override
  String get errorValidationPasswordsDoNotMatch =>
      'كلمتا المرور غير متطابقتين.';

  @override
  String get errorNetworkOffline =>
      'لا يوجد اتصال بالإنترنت. يرجى التحقق من الشبكة والمحاولة مرة أخرى.';

  @override
  String get errorNetworkTimeout =>
      'انتهت مهلة الاتصال. يرجى المحاولة مرة أخرى.';

  @override
  String get errorHttpUnauthorized =>
      'انتهت صلاحية الجلسة. يرجى تسجيل الدخول مرة أخرى.';

  @override
  String get errorHttpForbidden => 'ليس لديك صلاحية لتنفيذ هذا الإجراء.';

  @override
  String get errorHttpNotFound => 'المورد المطلوب غير موجود.';

  @override
  String get errorHttpConflict =>
      'حدث تعارض في البيانات. يرجى التحديث والمحاولة مرة أخرى.';

  @override
  String get errorHttpServerError =>
      'حدث خطأ في الخادم. يرجى المحاولة بعد قليل.';

  @override
  String get errorUnknown => 'حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.';
}
