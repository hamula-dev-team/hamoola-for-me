// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AppLocalizationsAr extends AppLocalizations {
  AppLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appTitle => 'حمولة للكباتن';

  @override
  String get appBrandName => 'حمولة';

  @override
  String get screenLoginLanguageSwitch => 'عربي / EN';

  @override
  String get screenLoginLanguageSwitchSemantics =>
      'تبديل اللغة بين العربية والإنجليزية';

  @override
  String get screenLoginHeroTitle => 'مرحباً بعودتك إلى حمولة';

  @override
  String get screenLoginHeroSubtitle =>
      'سجّل الدخول لبدء رحلاتك وإدارة طلبات النقل';

  @override
  String get screenLoginPhoneLabel => 'رقم الموبايل';

  @override
  String get screenLoginPhoneHint => '77X XXX XXX';

  @override
  String get screenLoginCountrySelectorSemantics => 'اختيار رمز الدولة';

  @override
  String get screenLoginCountrySheetTitle => 'اختر رمز الدولة';

  @override
  String get screenLoginCountryYemen => 'اليمن';

  @override
  String get screenLoginCountrySaudi => 'السعودية';

  @override
  String get screenLoginCountryUae => 'الإمارات';

  @override
  String get screenLoginCountryOman => 'عُمان';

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
  String get screenLoginValidationReadyMessage =>
      'تم التحقق من بيانات الدخول بنجاح وجاهز لإرسال طلب تسجيل الدخول.';

  @override
  String get screenLoginRegisterPrompt => 'ليس لديك حساب؟ ';

  @override
  String get screenLoginRegisterLink => 'إنشاء حساب جديد';

  @override
  String get screenLoginSupportDivider => 'أو تواصل مع الدعم';

  @override
  String get screenLoginSupportTollFree => 'الرقم المجاني';

  @override
  String get screenLoginSupportWhatsapp => 'واتساب';

  @override
  String get screenLoginSupportLaunchFailed =>
      'تعذّر فتح قناة الدعم على هذا الجهاز.';

  @override
  String get screenRegisterHeroTitle => 'مرحباً بك في حمولة';

  @override
  String get screenRegisterHeroSubtitle => 'قم بإنشاء حسابك كسائق الآن';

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
      'بإنشائك حساب كابتن في منصة حمولة، فإنك تقرّ بصحة بيانات الهوية وبيانات القيادة ورقم الموبايل المُدخل وتبعيتها لك. تخضع طلبات النقل وتنفيذ الرحلات والتسويات المالية لإجراءات التحقق ومعايير السلامة المرورية وسياسات منصة حمولة.';

  @override
  String get screenRegisterTermsModalAcceptBtn => 'موافق وإغلاق';

  @override
  String get screenRegisterTermsModalCloseBtn => 'إغلاق';

  @override
  String get screenRegisterSubmitBtn => 'إنشاء الحساب';

  @override
  String get screenRegisterValidationReadyMessage =>
      'تم التحقق من جميع البيانات بنجاح وجاهز لإرسال طلب إنشاء حساب السائق.';

  @override
  String get screenRegisterLoginPrompt => 'لديك حساب بالفعل؟ ';

  @override
  String get screenRegisterLoginLink => 'تسجيل الدخول';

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
  String get screenHomePlaceholderTitle => 'واجهة السائق الرئيسية';

  @override
  String get screenHomeGreetingPrefix => 'أهلاً، ';

  @override
  String get screenHomeDefaultDriverName => 'أحمد محمد';

  @override
  String get screenHomeNotificationsSemantics => 'الإشعارات';

  @override
  String get screenHomeNotificationsEmpty => 'لا توجد إشعارات جديدة حالياً.';

  @override
  String get screenHomeUnverifiedTitle => 'حسابك غير موثق بعد';

  @override
  String get screenHomeUnverifiedBody =>
      'أكمل بيانات الهوية ورخصة القيادة لتتمكن من استقبال طلبات النقل وبدء رحلاتك.';

  @override
  String get screenHomeUnverifiedBtn => 'قم بتوثيق حسابك الآن';

  @override
  String get screenHomeUnderReviewTitle => 'طلب التوثيق قيد المراجعة';

  @override
  String get screenHomeUnderReviewBody =>
      'تُراجع بيانات هويتك ورخصة القيادة حالياً، وسنُشعرك فور تفعيل حسابك.';

  @override
  String get screenHomeActionAvailableOrders => 'الطلبات المتاحة';

  @override
  String get screenHomeActionMyTrips => 'رحلاتي الجارية';

  @override
  String get screenHomeActivityTitle => 'ملخص النشاط';

  @override
  String get screenHomeEmptyTitle => 'لا توجد رحلات حالياً';

  @override
  String get screenHomeEmptySubtitle =>
      'ستظهر هنا آخر رحلاتك وحالتها أولاً بأول';

  @override
  String get screenHomeUnverifiedGuardTitle => 'توثيق الحساب مطلوب';

  @override
  String get screenHomeUnverifiedGuardBody =>
      'يجب إكمال توثيق الهوية ورخصة القيادة أولاً لتتمكن من استقبال طلبات النقل وبدء رحلاتك.';

  @override
  String get screenHomeUnverifiedGuardUnderReviewBody =>
      'طلب التوثيق الخاص بك قيد المراجعة حالياً. ستتمكن من استقبال طلبات النقل فور الموافقة.';

  @override
  String get screenHomeUnverifiedGuardVerifyBtn => 'توثيق الآن';

  @override
  String get screenHomeUnverifiedGuardLaterBtn => 'لاحقاً';

  @override
  String get screenHomeVerifiedOrdersReady => 'جاري فتح قائمة الطلبات المتاحة.';

  @override
  String get navTabHome => 'الرئيسية';

  @override
  String get navTabTrips => 'رحلاتي';

  @override
  String get navTabWallet => 'المحفظة';

  @override
  String get navTabAccount => 'حسابي';

  @override
  String get screenTripsEmptySubtitle =>
      'ستظهر هنا رحلاتك الجارية والمكتملة بمجرد بدئها.';

  @override
  String get screenWalletBalanceLabel => 'الرصيد المتاح';

  @override
  String get screenWalletBalanceZero => '0.00 ر.ي';

  @override
  String get screenWalletEmptySubtitle =>
      'ستظهر هنا أرباح رحلاتك ومعاملاتك المالية.';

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
  String get screenVerifyDriverTitle => 'توثيق حساب السائق';

  @override
  String get screenVerifyDriverSubtitle =>
      'اختر نوع السائق وأكمل رفع بيانات الهوية ورخصة القيادة لتفعيل استقبال طلبات النقل.';

  @override
  String get screenVerifyDriverBackBtn => 'العودة إلى الرئيسية';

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
  String get errorValidationPhoneRequired => 'يرجى إدخال رقم الموبايل.';

  @override
  String get errorValidationFieldRequired => 'هذا الحقل مطلوب.';

  @override
  String get errorValidationNameTooShort => 'يجب إدخال حرفين على الأقل.';

  @override
  String get errorValidationNameTooLong => 'يجب ألا يتجاوز الاسم 50 حرفاً.';

  @override
  String get errorValidationTermsRequired =>
      'يرجى الموافقة على الشروط والأحكام للمتابعة.';

  @override
  String get errorValidationYemenPhoneInvalid =>
      'أدخل رقم موبايل يمني صحيح مكوّن من 9 أرقام يبدأ بـ 70 أو 71 أو 73 أو 77 أو 78.';

  @override
  String get errorValidationPhoneInvalid =>
      'أدخل رقم موبايل صحيحاً (من 8 إلى 12 رقماً).';

  @override
  String get errorValidationPasswordRequired => 'يرجى إدخال كلمة المرور.';

  @override
  String get errorValidationPasswordTooShort =>
      'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.';

  @override
  String get errorValidationPasswordStrength =>
      'يجب أن تتكون كلمة المرور من 8 خانات على الأقل باستخدام حروف إنجليزية أو أرقام.';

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
  String get bannerConnectivityOfflineTitle => 'لا يوجد اتصال بالإنترنت';

  @override
  String get bannerConnectivityOfflineSubtitle =>
      'بياناتك محفوظة، وسيُستأنف التحديث فور عودة الشبكة.';

  @override
  String get bannerConnectivityRestoredMessage =>
      'تمت استعادة الاتصال بالإنترنت.';

  @override
  String get reauthSheetTitle => 'انتهت صلاحية الجلسة';

  @override
  String get reauthSheetSubtitle =>
      'أدخل كلمة المرور لإعادة التحقق ومتابعة عملك دون فقدان أي بيانات.';

  @override
  String get reauthSheetPhoneLabel => 'رقم الموبايل المسجل';

  @override
  String get reauthSheetPasswordLabel => 'كلمة المرور';

  @override
  String get reauthSheetPasswordHint => 'أدخل كلمة المرور';

  @override
  String get reauthSheetVerifyBtn => 'تأكيد ومتابعة';

  @override
  String get reauthSheetSignOutBtn => 'تسجيل الخروج';

  @override
  String get reauthSheetSuccessMessage => 'تم تجديد الجلسة بنجاح.';

  @override
  String get screenHomeRejectedTitle => 'تم رفض طلب توثيق السائق';

  @override
  String get screenHomeRejectedTapHint => 'اضغط هنا لعرض التفاصيل في الإشعارات';

  @override
  String screenHomeApprovedGreeting(String firstName) {
    return 'أهلاً $firstName، تم توثيق حسابك بنجاح';
  }

  @override
  String get screenHomeRejectedBodyFallback =>
      'يرجى مراجعة البيانات والمرفقات المطلوبة ثم إعادة التقديم.';

  @override
  String get screenHomeRejectedBtn => 'تعديل وإعادة التقديم';

  @override
  String get screenAccountStatusRejected => 'مرفوض';

  @override
  String get screenVerifyDriverFormTitle => 'توثيق حساب السائق';

  @override
  String get screenVerifyDriverStepIdentity => 'الخطوة 1: الهوية الشخصية';

  @override
  String get screenVerifyDriverStepLicense => 'الخطوة 2: رخصة القيادة والضمان';

  @override
  String get screenVerifyDriverTypeLabel => 'نوع السائق';

  @override
  String get screenVerifyDriverTypeIndependent => 'سائق مستقل';

  @override
  String get screenVerifyDriverTypeFleet => 'سائق أسطول';

  @override
  String get screenVerifyDriverFirstNameLabel => 'الاسم الأول';

  @override
  String get screenVerifyDriverSecondNameLabel => 'اسم الأب';

  @override
  String get screenVerifyDriverThirdNameLabel => 'اسم الجد';

  @override
  String get screenVerifyDriverLastNameLabel => 'الاسم الرابع / اللقب';

  @override
  String get screenVerifyDriverNationalityLabel => 'الجنسية';

  @override
  String get screenVerifyDriverIdNumberLabel => 'رقم الهوية الوطنية';

  @override
  String get screenVerifyDriverIssuingAuthLabel => 'جهة الإصدار';

  @override
  String get screenVerifyDriverIssueDateLabel => 'تاريخ الإصدار';

  @override
  String get screenVerifyDriverExpiryDateLabel => 'تاريخ انتهاء الهوية';

  @override
  String get screenVerifyDriverBirthPlaceLabel => 'مكان الميلاد';

  @override
  String get screenVerifyDriverBirthDateLabel => 'تاريخ الميلاد';

  @override
  String get screenVerifyDriverLicenseNumberLabel => 'رقم رخصة القيادة';

  @override
  String get screenVerifyDriverLicenseCategoryLabel => 'فئة الرخصة';

  @override
  String get screenVerifyDriverLicenseExpiryLabel => 'تاريخ انتهاء الرخصة';

  @override
  String get screenVerifyDriverIdFrontLabel => 'صورة الهوية (أمامي)';

  @override
  String get screenVerifyDriverIdBackLabel => 'صورة الهوية (خلفي)';

  @override
  String get screenVerifyDriverSelfieLabel => 'صورة سيلفي مع الهوية';

  @override
  String get screenVerifyDriverLicenseFrontLabel => 'رخصة القيادة (أمامي)';

  @override
  String get screenVerifyDriverLicenseBackLabel => 'رخصة القيادة (خلفي)';

  @override
  String get screenVerifyDriverGuaranteeLabel =>
      'الضمان التجاري (إلزامي للسائق المستقل)';

  @override
  String get screenVerifyDriverSubmitBtn => 'إرسال طلب التوثيق';

  @override
  String get screenVerifyDriverResubmitBtn => 'إعادة إرسال الطلب';

  @override
  String get screenVerifyDriverLockedNote =>
      'طلب توثيق السائق قيد المراجعة الإدارية حالياً.';

  @override
  String get screenVerifyDriverApprovedNote =>
      'حسابك موثق حالياً. يمكنك تقديم تحديث لأي وثيقة عند الحاجة.';

  @override
  String get screenVerifyDriverSubmitSuccess =>
      'تم إرسال طلب توثيق السائق للمراجعة بنجاح.';

  @override
  String get errorValidationDriverRequiredField =>
      'يرجى استكمال هذا الحقل المطلوب.';

  @override
  String get errorValidationDriverExpiredDate =>
      'التاريخ المدخل منتهي الصلاحية.';

  @override
  String get errorValidationDriverLicenseTooLong =>
      'رقم الرخصة يجب ألا يتجاوز 12 خانة.';

  @override
  String get errorValidationDriverAttachmentRequired =>
      'يرجى إرفاق هذه الوثيقة المطلوبة.';

  @override
  String get errorValidationDriverNoChanges =>
      'لم يتم إجراء أي تعديل على البيانات أو المرفقات.';

  @override
  String get dialogOfflineMessage => 'انت غير متصل بالانترنت';

  @override
  String get dialogAcknowledgeBtn => 'حسنا';

  @override
  String get dialogSignOutConfirmTitle => 'هل تريد تسجيل الخروج';

  @override
  String get dialogSignOutBackBtn => 'العودة';

  @override
  String get dialogSignOutConfirmBtn => 'تأكيد';

  @override
  String get dialogBackToHomeBtn => 'الرجوع للصفحة الرئيسية';

  @override
  String get dialogDataUpdatedSuccess => 'تم تحديث البيانات بنجاح';

  @override
  String get dialogRequestUnderReview => 'الطلب قيد المراجعة';

  @override
  String get screenVerifyUpdateDataBtn => 'تحديث البيانات';

  @override
  String get screenVerifyDriverStepType => 'نوع السائق';

  @override
  String get screenVerifyDriverStepTypeTitle => 'اختر مسار عملك كسائق';

  @override
  String get screenVerifyDriverTypeIndependentDesc =>
      'سائق يمتلك شاحنة أو يعمل لحسابه الخاص (يتطلب وثيقة الضمان التجاري).';

  @override
  String get screenVerifyDriverTypeFleetDesc =>
      'سائق تابع لشركة أو مكتب نقل معتمد (بدون ضمان تجاري).';

  @override
  String get screenVerifyDriverContinueBtn => 'متابعة';

  @override
  String get screenVerifyDriverPreviousBtn => 'السابق';

  @override
  String get screenVerifyDriverPhotoAttached => 'تم إرفاق الصورة';

  @override
  String get screenVerifyDriverPhotoTapToUpload =>
      'اضغط لاختيار الكاميرا أو المعرض';

  @override
  String get screenVerifyDriverPhotoSourceTitle => 'اختيار مصدر الصورة';

  @override
  String get screenVerifyDriverPhotoSourceCamera => 'التقاط بالكاميرا';

  @override
  String get screenVerifyDriverPhotoSourceGallery => 'اختيار من المعرض';

  @override
  String get screenVerifyDriverLicenseCatHeavy => 'نقل ثقيل';

  @override
  String get screenVerifyDriverLicenseCatMedium => 'نقل متوسط';

  @override
  String get screenVerifyDriverLicenseCatLight => 'نقل خفيف';

  @override
  String get screenVerifyDriverStepIdShort => 'الهوية';

  @override
  String get screenVerifyDriverStepLicenseShort => 'الرخصة';

  @override
  String get screenVerifyDriverDateHint => 'اختر التاريخ';

  @override
  String get screenVerifyDriverDateDay => 'اليوم';

  @override
  String get screenVerifyDriverDateMonth => 'الشهر';

  @override
  String get screenVerifyDriverDateYear => 'السنة';

  @override
  String get screenVerifyDriverDateConfirm => 'تأكيد';

  @override
  String get screenVerifyDriverDateCancel => 'إلغاء';

  @override
  String get screenVerifyDriverLicenseCatPublicWorks => 'أشغال عامة';

  @override
  String get errorValidationDriverInvalidName =>
      'يجب أن يكون الاسم بين حرفين و50 حرفاً.';

  @override
  String get errorValidationDriverInvalidIdNumber =>
      'رقم الهوية يجب أن يحتوي على حروف إنجليزية أو أرقام أو (-) فقط.';

  @override
  String get errorValidationDriverUnderAge => 'يجب أن لا يقل العمر عن 18 سنة.';

  @override
  String get errorValidationDriverIssueBeforeBirth =>
      'تاريخ الإصدار يجب أن يكون بعد تاريخ الميلاد ولا يتجاوز اليوم.';

  @override
  String get errorValidationDriverExpiryBeforeIssue =>
      'تاريخ الانتهاء يجب أن يكون بعد تاريخ الإصدار.';

  @override
  String get screenHomeDefaultDriverRoleName => 'سائق';

  @override
  String get screenAccountPhoneLabel => 'رقم الهاتف';

  @override
  String get screenAccountPhoneCopied => 'تم نسخ رقم الهاتف';

  @override
  String get screenAccountSectionInfo => 'بيانات الحساب';

  @override
  String get screenAccountDriverProfile => 'ملف السائق';

  @override
  String get screenAccountNationalId => 'البطاقة الشخصية';

  @override
  String get screenAccountDrivingLicense => 'رخصة القيادة';

  @override
  String get screenAccountCommercialGuarantee => 'الضمان التجاري';

  @override
  String get screenAccountPrivacyTitle => 'الخصوصية والأمان';

  @override
  String get screenAccountChangePassword => 'تغيير كلمة المرور';

  @override
  String get screenAccountSessionsMenu => 'إدارة الأجهزة';

  @override
  String get screenAccountBiometricLogin => 'استخدام البصمة لتسجيل الدخول';

  @override
  String get screenAccountTerms => 'الشروط والأحكام';

  @override
  String get screenAccountPrivacyPolicy => 'سياسة الخصوصية';

  @override
  String get screenAccountPrivacyPolicyBody =>
      'تحافظ منصة حمولة على سرية بياناتك الشخصية وصور وثائق الهوية ورخصة القيادة ولا تشاركها مع أي طرف خارجي. تُستخدم المرفقات للتحقق والمراجعة فقط وتُعزل عن التصفح العام.';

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
  String get screenAccountDeleteMenu => 'طلب حذف الحساب';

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
  String get screenChangePasswordTitle => 'تغيير كلمة المرور';

  @override
  String get screenChangePasswordCurrentLabel => 'كلمة المرور الحالية';

  @override
  String get screenChangePasswordNewLabel => 'كلمة المرور الجديدة';

  @override
  String get screenChangePasswordConfirmLabel => 'تأكيد كلمة المرور الجديدة';

  @override
  String get screenChangePasswordSubmitBtn => 'حفظ كلمة المرور';

  @override
  String get screenChangePasswordSuccess => 'تم تغيير كلمة المرور بنجاح.';

  @override
  String get screenSessionsTitle => 'إدارة الأجهزة';

  @override
  String get screenSessionsCurrentBadge => 'الجهاز الحالي';

  @override
  String get screenSessionsPrimaryBadge => 'الجهاز الرئيسي';

  @override
  String get screenSessionsActiveBadge => 'نشط';

  @override
  String get screenSessionsRevokeBtn => 'إزالة الجهاز';

  @override
  String get screenDevicesRemoveTitle => 'إزالة الجهاز';

  @override
  String get screenDevicesRemoveSubtitle =>
      'أدخل كلمة المرور الحالية لتأكيد إزالة هذا الجهاز وإنهاء جميع جلساته.';

  @override
  String get screenSessionsRevokeSuccess => 'تمت إزالة الجهاز بنجاح.';

  @override
  String get screenSessionsRevokeOthersBtn =>
      'تسجيل الخروج من جميع الأجهزة الأخرى';

  @override
  String get screenSessionsRevokeOthersSuccess =>
      'تم تسجيل الخروج من جميع الأجهزة الأخرى مع بقائها معتمدة.';

  @override
  String get screenSessionsSetPrimaryBtn => 'تعيين كجهاز رئيسي';

  @override
  String get screenSessionsSetPrimaryTitle => 'تعيين كجهاز رئيسي';

  @override
  String get screenSessionsSetPrimarySubtitle =>
      'أدخل كلمة المرور الحالية لتأكيد تعيين هذا الجهاز كجهاز رئيسي.';

  @override
  String get screenSessionsSetPrimarySuccess =>
      'تم تعيين هذا الجهاز كجهاز رئيسي بنجاح.';

  @override
  String screenDevicesLastLoginLabel(String date) {
    return 'آخر تسجيل دخول: $date';
  }

  @override
  String get screenDevicesPlatformAndroid => 'أندرويد';

  @override
  String get screenDevicesPlatformIos => 'آيفون';

  @override
  String get screenDevicesPlatformWeb => 'الويب';

  @override
  String get screenDevicesPlatformUnknown => 'جهاز آخر';

  @override
  String get screenSessionsEmpty => 'لا توجد أجهزة معتمدة.';

  @override
  String get screenProfileDocSubmitBtn => 'إرسال';

  @override
  String get screenProfileDocSaved => 'تم اعتماد البيانات في طلب التوثيق.';

  @override
  String get screenPendingDeletionTitle => 'طلب حذف الحساب قيد المراجعة';

  @override
  String get screenPendingDeletionHeading => 'حسابك في انتظار الحذف';

  @override
  String get screenPendingDeletionBody =>
      'تم استلام طلب حذف حسابك. يمكنك التراجع عن الطلب والعودة للعمل الآن قبل اعتماده نهائياً.';

  @override
  String get screenPendingDeletionCancelBtn => 'إلغاء طلب الحذف';

  @override
  String get screenPendingDeletionCancelSuccess =>
      'تم إلغاء طلب حذف الحساب واستعادة نشاط حسابك.';

  @override
  String get screenPendingDeletionSignOutBtn => 'تسجيل الخروج';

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
  String get dialogDataFetchErrorMessage => 'تعذر جلب البيانات';

  @override
  String get dialogRetryBtn => 'حاول مرة أخرى';

  @override
  String get toastVerificationRejectedGeneral =>
      'تم رفض طلب التوثيق — راجع الإشعارات';

  @override
  String toastSectionUpdateApproved(String section) {
    return 'تم اعتماد تحديث $section بنجاح';
  }

  @override
  String toastSectionUpdateRejected(String section) {
    return 'تم رفض تحديث $section — راجع الإشعارات';
  }

  @override
  String get toastDocumentExpiringSoonGeneral =>
      'تنتهي صلاحية إحدى وثائقك قريباً — راجع الإشعارات';

  @override
  String get toastDocumentExpiredGeneral =>
      'انتهت صلاحية إحدى وثائقك — راجع الإشعارات';

  @override
  String get screenAccountBadgeApproved => 'معتمد';

  @override
  String get screenAccountBadgeExpiringSoon => 'تنتهي قريباً';

  @override
  String get screenAccountBadgeExpired => 'منتهي';

  @override
  String get screenAccountUpdateDocumentBtn => 'تحديث الوثيقة';

  @override
  String get screenVerifyDriverAccountTitle => 'توثيق الحساب';

  @override
  String screenVerifyDriverStepOf(int current, int total) {
    return 'الخطوة $current من $total';
  }

  @override
  String get screenVerifyDriverSubmitShortBtn => 'إرسال';

  @override
  String get screenVerifyDriverTypeChoiceTitle => 'اختر طبيعة عملك كسائق';

  @override
  String get screenVerifyDriverTypeIndependentCardDesc =>
      'تعمل لحسابك الخاص وتقود مركبتك وتستقبل طلبات النقل مباشرة.';

  @override
  String get screenVerifyDriverTypeFleetCardTitle => 'سائق تابع لشركة نقل';

  @override
  String get screenVerifyDriverTypeFleetCardDesc =>
      'تعمل كسائق لدى شركة نقل وتقود مركبات الشركة.';

  @override
  String get screenVerifyDriverIdentitySectionHeading =>
      'بيانات الهوية الشخصية';

  @override
  String get screenVerifyDriverFullNameSection => 'الاسم الرباعي';

  @override
  String get screenVerifyDriverIdDetailsSection => 'بيانات البطاقة الشخصية';

  @override
  String get screenVerifyDriverDocTypeLabel => 'نوع الوثيقة';

  @override
  String get screenVerifyDriverDocTypeNationalId => 'الهوية الوطنية';

  @override
  String get screenVerifyDriverIdPhotosSection => 'صور البطاقة الشخصية';

  @override
  String get screenVerifyDriverIdFrontSubtitle =>
      'قم بالتقاط صورة أمامية لبطاقتك';

  @override
  String get screenVerifyDriverIdBackSubtitle =>
      'قم بالتقاط صورة خلفية لبطاقتك';

  @override
  String get screenVerifyDriverSelfieSubtitle =>
      'قم بالتقاط صورة واضحة لوجهك وأنت تحمل البطاقة';

  @override
  String get screenVerifyDriverLicenseSectionHeading => 'بيانات رخصة القيادة';

  @override
  String get screenVerifyDriverLicenseFrontSubtitle =>
      'اضغط لإرفاق صورة وجه الرخصة';

  @override
  String get screenVerifyDriverLicenseBackSubtitle =>
      'اضغط لإرفاق صورة ظهر الرخصة';

  @override
  String get screenVerifyDriverGuaranteeTitle => 'وثيقة الضمان التجاري';

  @override
  String get screenVerifyDriverGuaranteeSubtitle =>
      'اضغط لإرفاق وثيقة الضمان التجاري';

  @override
  String get screenVerifyDriverPhotoReplaceBtn => 'استبدال';

  @override
  String get screenVerifyDriverPhotoDeleteBtn => 'حذف';

  @override
  String get screenVerifyDriverPhotoLoadError => 'تعذر تحميل الصورة';

  @override
  String get commonCountryYemen => 'اليمن';

  @override
  String get screenOtpDeviceVerificationHeading => 'التحقق من الجهاز';

  @override
  String get screenOtpDeviceVerificationCta => 'تحقق وسجّل الدخول';

  @override
  String errorRateLimitWithSeconds(int seconds) {
    return 'محاولات كثيرة جداً. يرجى الانتظار $seconds ثانية والمحاولة مجدداً.';
  }

  @override
  String get errorRateLimitGeneric =>
      'محاولات كثيرة جداً. يرجى الانتظار قليلاً والمحاولة مجدداً.';
}
