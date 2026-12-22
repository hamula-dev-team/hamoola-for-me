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
  String get screenHomeDefaultShipperName => 'شريك الشحن';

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
  String get screenHomeShellNavHome => 'الرئيسية';

  @override
  String get screenHomeShellNavShipments => 'شحناتي';

  @override
  String get screenHomeShellNavWallet => 'المحفظة';

  @override
  String get screenHomeShellNavAccount => 'حسابي';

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
  String get screenAccountRoleShipper => 'شاحن';

  @override
  String get screenAccountPhoneLabel => 'رقم الهاتف';

  @override
  String get screenAccountPhoneCopied => 'تم نسخ رقم الهاتف';

  @override
  String get screenAccountSectionInfo => 'بيانات الحساب';

  @override
  String get screenAccountShipperProfile => 'ملف الشاحن';

  @override
  String get screenAccountAddressLocation => 'العنوان والموقع';

  @override
  String get screenAccountSectionOps => 'عمليات حمولة';

  @override
  String get screenAccountMyLoads => 'حمولاتي';

  @override
  String get screenAccountMyWallet => 'محفظتي';

  @override
  String get screenAccountPrivacyTitle => 'الخصوصية والأمان';

  @override
  String get screenAccountChangePassword => 'تغيير كلمة المرور';

  @override
  String get screenAccountBiometricLogin => 'استخدام البصمة لتسجيل الدخول';

  @override
  String get screenAccountBiometricPayment => 'استخدام البصمة لتأكيد الدفع';

  @override
  String get screenAccountTerms => 'الشروط والأحكام';

  @override
  String get screenAccountPrivacyPolicy => 'سياسة الخصوصية';

  @override
  String get screenAccountSupportTitle => 'الدعم والمساعدة';

  @override
  String get screenAccountCustomerService => 'خدمة العملاء';

  @override
  String get screenAccountSocialMedia => 'مواقع التواصل';

  @override
  String get screenAccountTollFree => 'الرقم المجاني';

  @override
  String get screenAccountServicePoints => 'نقاط الخدمة';

  @override
  String get screenAccountCustomization => 'تخصيص التطبيق';

  @override
  String get screenAccountShareApp => 'مشاركة تطبيق حمولة';

  @override
  String get screenAccountFeatureSoon => 'سيتم تفعيل هذه الميزة قريباً.';

  @override
  String get screenAccountPrivacyPolicyBody =>
      'تحافظ منصة حمولة على سرية بياناتك الشخصية وصور وثائق الهوية ولا تشاركها مع أي طرف خارجي. تُستخدم المرفقات للتحقق والمراجعة فقط وتُعزل عن التصفح العام.';

  @override
  String get screenVerifyAccountTitle => 'توثيق الحساب';

  @override
  String get screenVerifySectionHeading => 'بيانات الهوية الشخصية';

  @override
  String get screenVerifyFullNameCardTitle => 'الاسم الرباعي';

  @override
  String get screenVerifyIdCardSectionTitle => 'بيانات البطاقة الشخصية';

  @override
  String get screenVerifyDocTypeLabel => 'نوع الوثيقة';

  @override
  String get screenVerifyDocTypeValue => 'الهوية الوطنية';

  @override
  String get screenVerifyNationalityLabel => 'الجنسية';

  @override
  String get screenVerifyNationalityPlaceholder => 'اختر الجنسية';

  @override
  String get screenVerifyIdNumberHint => 'رقم الهوية الوطنية';

  @override
  String get screenVerifyIssuingAuthorityHint => 'جهة الإصدار';

  @override
  String get screenVerifyIssueDateLabel => 'تاريخ الإصدار';

  @override
  String get screenVerifyExpiryDateLabel => 'تاريخ الانتهاء';

  @override
  String get screenVerifyPlaceOfBirthHint => 'مكان الميلاد';

  @override
  String get screenVerifyBirthDateLabel => 'تاريخ الميلاد';

  @override
  String get screenVerifyPhotosSectionTitle => 'صور البطاقة الشخصية';

  @override
  String get screenVerifyPhotoFrontTitle => 'صورة البطاقة الامامية';

  @override
  String get screenVerifyPhotoFrontHint => 'قم بالتقاط صورة امامية لبطاقتك';

  @override
  String get screenVerifyPhotoBackTitle => 'صورة البطاقة الخلفية';

  @override
  String get screenVerifyPhotoBackHint => 'قم بالتقاط صورة خلفية لبطاقتك';

  @override
  String get screenVerifyPhotoSelfieTitle => 'صورة شخصية مع البطاقة';

  @override
  String get screenVerifyPhotoSelfieHint =>
      'قم بالتقاط صورة واضحة لوجهك وأنت تحمل البطاقة';

  @override
  String get screenVerifyPhotoAttachedLabel =>
      'تم إرفاق الصورة — اضغط للاستبدال';

  @override
  String get screenVerifyPhotoSourceTitle => 'اختر مصدر الصورة';

  @override
  String get screenVerifyPhotoSourceCamera => 'التقاط بالكاميرا';

  @override
  String get screenVerifyPhotoSourceGallery => 'اختيار من المعرض';

  @override
  String get screenVerifyPhotoPickError =>
      'تعذر معالجة الصورة المختارة. يرجى اختيار صورة صالحة والمحاولة مرة أخرى.';

  @override
  String get screenVerifyPhotoProcessingLabel => 'جاري ضغط الصورة وتجهيزها...';

  @override
  String get screenVerifyLockedUnderReviewBanner =>
      'طلب التوثيق قيد المراجعة حالياً ولا يمكن تعديل البيانات حتى انتهاء التدقيق.';

  @override
  String get screenVerifyApprovedBanner =>
      'تم اعتماد هويتك الشخصية بنجاح، وحسابك موثق بالكامل.';

  @override
  String get screenVerifyRejectedBannerTitle => 'تمت إعادة الطلب للتعديل';

  @override
  String get screenVerifySubmitBtn => 'إرسال';

  @override
  String get screenVerifySubmittedToast =>
      'تم إرسال طلب التوثيق للمراجعة بنجاح.';

  @override
  String get screenVerifyPhotoRequiredError =>
      'يرجى إرفاق هذه الصورة للمتابعة.';

  @override
  String get screenVerifyNationalityYemen => 'اليمن';

  @override
  String get screenVerifyNationalitySaudi => 'السعودية';

  @override
  String get screenVerifyNationalityUae => 'الإمارات';

  @override
  String get screenVerifyNationalityOman => 'عُمان';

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

  @override
  String get screenConnectivityBannerOfflineTitle => 'لا يوجد اتصال بالإنترنت';

  @override
  String get screenConnectivityBannerOfflineSubtitle =>
      'بياناتك محفوظة، وسيُستأنف التحديث فور عودة الشبكة.';

  @override
  String get screenConnectivityBannerRestoredMessage =>
      'تمت استعادة الاتصال بالإنترنت.';

  @override
  String get screenReauthSheetTitle => 'انتهت صلاحية الجلسة';

  @override
  String get screenReauthSheetSubtitle =>
      'أدخل كلمة المرور لإعادة التحقق ومتابعة عملك دون فقدان أي بيانات.';

  @override
  String get screenReauthSheetPhoneLabel => 'رقم الموبايل المسجل';

  @override
  String get screenReauthSheetPasswordLabel => 'كلمة المرور';

  @override
  String get screenReauthSheetPasswordHint => 'أدخل كلمة المرور';

  @override
  String get screenReauthSheetVerifyBtn => 'تأكيد ومتابعة';

  @override
  String get screenReauthSheetSignOutBtn => 'تسجيل الخروج';

  @override
  String get screenReauthSheetSuccessMessage => 'تم تجديد الجلسة بنجاح.';

  @override
  String get screenLoginSessionExpiredNotice =>
      'انتهت صلاحية جلستك. يرجى تسجيل الدخول مجدداً للمتابعة.';

  @override
  String get screenPasswordResetSendOtpBtn => 'إرسال رمز التحقق';

  @override
  String screenOtpDevPreviewHint(String code) {
    return 'رمز المعاينة التطويري: $code';
  }

  @override
  String screenOtpSubtitleDynamic(int count) {
    return 'أدخل رمز التحقق المكوّن من $count أرقام المرسل إلى رقم جوالك';
  }

  @override
  String screenOtpIncompleteErrorDynamic(int count) {
    return 'يرجى إدخال رمز التحقق المكوّن من $count أرقام كاملاً';
  }

  @override
  String get screenAccountCustomerCodeLabel => 'رقم العميل';

  @override
  String get screenAccountCustomerCodeCopied => 'تم نسخ رقم العميل';

  @override
  String get screenRegisterTermsLoadingError =>
      'تعذر جلب وثيقة الشروط والأحكام حالياً؛ تأكد من الاتصال وحاول مجدداً.';

  @override
  String errorValidationPasswordMinLengthDynamic(int min) {
    return 'يجب أن لا تقل كلمة المرور عن $min أحرف وتحتوي على حرف كبير وصغير ورقم.';
  }

  @override
  String get screenOtpDeviceTitle => 'التحقق من الجهاز الجديد';

  @override
  String get screenOtpDeviceSubtitle =>
      'تم رصد دخول من جهاز جديد. أدخل رمز التحقق المرسل إلى رقمك للمتابعة.';

  @override
  String get screenAccountSessionsMenu => 'الجلسات والأجهزة النشطة';

  @override
  String get screenAccountDeleteMenu => 'حذف الحساب';

  @override
  String get screenSecurityBlockBackToLogin => 'العودة لتسجيل الدخول';

  @override
  String get screenSecurityBlockForgotPassword => 'نسيت كلمة المرور؟';

  @override
  String get screenSecurityBlockCreateAccount => 'إنشاء حساب جديد';

  @override
  String get screenSecurityBlockLockedTitle => 'تم تعليق الدخول مؤقتاً';

  @override
  String get screenSecurityBlockLockedSubtitle =>
      'تم إيقاف محاولات الدخول مؤقتاً لأسباب أمنية. يرجى المحاولة لاحقاً أو استعادة كلمة المرور.';

  @override
  String screenSecurityBlockLockedCountdown(int minutes) {
    return 'الوقت المتبقي للمحاولة: $minutes دقيقة';
  }

  @override
  String get screenSecurityBlockBannedTitle => 'الحساب محظور';

  @override
  String get screenSecurityBlockBannedSubtitle =>
      'تم إيقاف الوصول إلى هذا الحساب. يرجى التواصل مع الدعم الفني.';

  @override
  String get screenSecurityBlockSuspendedTitle => 'الوصول للبوابة معلّق';

  @override
  String get screenSecurityBlockSuspendedSubtitle =>
      'تم تعليق صلاحية الدخول لهذه البوابة مؤقتاً. يرجى التواصل مع الدعم الفني.';

  @override
  String get screenSecurityBlockRevokedTitle => 'تم سحب صلاحية البوابة';

  @override
  String get screenSecurityBlockRevokedSubtitle =>
      'لم يعد هذا الحساب مخولاً للدخول إلى هذه البوابة.';

  @override
  String get screenSecurityBlockDeletedTitle => 'الحساب غير نشط';

  @override
  String get screenSecurityBlockDeletedSubtitle =>
      'لم يعد هذا الحساب متاحاً لتسجيل الدخول. يمكنك إنشاء حساب جديد في أي وقت.';

  @override
  String get screenPendingDeletionBadge => 'بانتظار الحذف';

  @override
  String get screenPendingDeletionTitle => 'طلب حذف الحساب قيد المراجعة';

  @override
  String get screenPendingDeletionSubtitle =>
      'تم استلام طلب حذف حسابك وهو قيد المراجعة الإدارية حالياً. يمكنك التراجع وإلغاء الطلب لاستعادة حسابك فوراً.';

  @override
  String get screenPendingDeletionCancelBtn => 'التراجع وإلغاء طلب الحذف';

  @override
  String get screenPendingDeletionSignOutBtn => 'تسجيل الخروج';

  @override
  String get screenChangePasswordTitle => 'تغيير كلمة المرور';

  @override
  String get screenChangePasswordSubtitle =>
      'احرص على استخدام كلمة مرور قوية لحماية حسابك.';

  @override
  String get screenChangePasswordCurrentLabel => 'كلمة المرور الحالية';

  @override
  String get screenChangePasswordNewLabel => 'كلمة المرور الجديدة';

  @override
  String get screenChangePasswordConfirmLabel => 'تأكيد كلمة المرور الجديدة';

  @override
  String get screenChangePasswordSubmitBtn => 'حفظ كلمة المرور الجديدة';

  @override
  String get screenChangePasswordSuccess => 'تم تحديث كلمة المرور بنجاح.';

  @override
  String get screenSessionsTitle => 'الجلسات والأجهزة النشطة';

  @override
  String get screenSessionsSubtitle =>
      'الجهاز الرئيسي محمي ولا يمكن حذفه مباشرة؛ يمكنك ترقية هذا الجهاز ليصبح الجهاز الرئيسي.';

  @override
  String get screenSessionsEmpty => 'لا توجد جلسات نشطة حالياً.';

  @override
  String get screenSessionsPrimaryBadge => 'الجهاز الرئيسي';

  @override
  String get screenSessionsSecondaryBadge => 'جهاز ثانوي';

  @override
  String get screenSessionsCurrentBadge => 'الجلسة الحالية';

  @override
  String get screenSessionsRevokeBtn => 'إنهاء الجلسة';

  @override
  String get screenSessionsRevokeOthersBtn => 'إنهاء جميع الجلسات الثانوية';

  @override
  String get screenSessionsPromoteBtn => 'تعيين هذا الجهاز كجهاز رئيسي';

  @override
  String get screenSessionsPromoteTitle => 'تعيين الجهاز الرئيسي';

  @override
  String get screenSessionsPromoteSubtitle =>
      'أدخل كلمة المرور الحالية لتأكيد تعيين هذا الهاتف كجهازك الرئيسي.';

  @override
  String get screenSessionsCancelBtn => 'إلغاء';

  @override
  String get screenSessionsConfirmBtn => 'تأكيد';

  @override
  String get screenAccountDeletionTitle => 'طلب حذف الحساب';

  @override
  String get screenAccountDeletionWarning =>
      'سيتم إيقاف عملياتك مؤقتاً فور إرسال الطلب لحين مراجعة الإدارة، ولن تتمكن من التعديل حتى التراجع أو الاعتماد النهائي.';

  @override
  String get screenAccountDeletionReasonLabel => 'سبب طلب الحذف (اختياري)';

  @override
  String get screenAccountDeletionReasonHint => 'اذكر السبب إن رغبت...';

  @override
  String get screenAccountDeletionPasswordLabel => 'تأكيد كلمة المرور الحالية';

  @override
  String get screenAccountDeletionSubmitBtn => 'إرسال طلب حذف الحساب';

  @override
  String get screenAccountDeletionSuccess => 'تم إرسال طلب حذف الحساب بنجاح.';

  @override
  String get errorValidationActionSuccessFallback => 'تم تنفيذ العملية بنجاح.';
}
