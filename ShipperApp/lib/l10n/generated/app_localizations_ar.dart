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
  String get screenHomeDefaultShipperName => 'شاحن';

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
  String get errorValidationNameTooLong => 'يجب ألا يتجاوز الاسم 50 حرفاً.';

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
  String get errorRateLimited =>
      'تم تجاوز الحد المسموح من المحاولات. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.';

  @override
  String get errorHttpServerError =>
      'حدث خطأ في الخادم. يرجى المحاولة بعد قليل.';

  @override
  String get errorUnknown => 'حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.';

  @override
  String get screenShipmentsTitle => 'شحناتي';

  @override
  String get screenShipmentsSubtitle => 'إدارة ومتابعة جميع شحناتك';

  @override
  String get screenShipmentsRequestBtn => '+ طلب شحنة';

  @override
  String get screenShipmentsSearchSemantics => 'بحث في الشحنات';

  @override
  String get screenShipmentsDraftsPortalTitle => 'مسودات الشحنات';

  @override
  String screenShipmentsDraftsPortalCount(int count) {
    return '$count مسودات غير منشورة';
  }

  @override
  String screenShipmentsFilterAll(int count) {
    return 'الكل ($count)';
  }

  @override
  String screenShipmentsFilterInMarket(int count) {
    return 'في السوق ($count)';
  }

  @override
  String screenShipmentsFilterAwaitingEscrow(int count) {
    return 'بانتظار الضمان ($count)';
  }

  @override
  String screenShipmentsFilterPreparing(int count) {
    return 'قيد التجهيز ($count)';
  }

  @override
  String screenShipmentsFilterInTransit(int count) {
    return 'قيد النقل ($count)';
  }

  @override
  String screenShipmentsFilterCompleted(int count) {
    return 'مكتملة ($count)';
  }

  @override
  String get screenShipmentsSearchHint => 'ابحث باسم البضاعة أو رقم الشحنة...';

  @override
  String screenShipmentsCardTitle(String number) {
    return 'شحنة #$number';
  }

  @override
  String screenShipmentsDistanceLabel(int km) {
    return '$km كم';
  }

  @override
  String screenShipmentsWeightTonsLabel(String weight) {
    return '$weight طن';
  }

  @override
  String get screenShipmentsStatusInMarket => 'في السوق';

  @override
  String get screenShipmentsStatusAwaitingEscrow => 'بانتظار الضمان';

  @override
  String get screenShipmentsStatusPreparing => 'قيد التجهيز';

  @override
  String get screenShipmentsStatusInTransit => 'قيد النقل';

  @override
  String get screenShipmentsStatusCompleted => 'مكتملة';

  @override
  String screenShipmentsBannerNewOffers(int count) {
    return '● $count عروض أسعار جديدة';
  }

  @override
  String screenShipmentsBannerEscrowTimer(String time) {
    return '⏱ المتبقي لتأكيد الضمان: $time س';
  }

  @override
  String get screenShipmentsBannerPreparing =>
      'تم تخصيص السائق · في الطريق للتحميل';

  @override
  String screenShipmentsBannerTransitRemaining(int km) {
    return 'الشاحنة في الطريق - المتبقي: $km كم';
  }

  @override
  String get screenShipmentsActionReviewOffers => 'مراجعة العروض';

  @override
  String get screenShipmentsActionConfirmEscrow => 'تأكيد الضمان';

  @override
  String get screenShipmentsActionTrackTrip => 'تتبع الرحلة';

  @override
  String get screenShipmentsActionViewDetails => 'عرض التفاصيل';

  @override
  String screenShipmentsActionPreviewMessage(String number) {
    return 'تم فتح معاينة الشحنة #$number';
  }

  @override
  String get screenShipmentsEmptyFilteredTitle => 'لا توجد شحنات مطابقة';

  @override
  String get screenShipmentsEmptyFilteredSubtitle =>
      'جرّب تغيير حالة التصفية أو كلمات البحث';

  @override
  String get screenShipmentsResetFilterBtn => 'إعادة ضبط التصفية';

  @override
  String get screenShipmentsEmptyAllTitle => 'لا توجد شحنات بعد';

  @override
  String get screenShipmentsEmptyAllSubtitle =>
      'ابدأ بطلب شحنتك الأولى لتلقي عروض الناقلين';

  @override
  String get screenShipmentsErrorTitle => 'تعذر تحميل الشحنات';

  @override
  String get screenShipmentsErrorSubtitle =>
      'حدث خطأ أثناء الاتصال. يرجى المحاولة مرة أخرى.';

  @override
  String get screenShipmentsOfflineBanner =>
      'أنت غير متصل بالإنترنت · يمكنك متابعة العمل على المسودات المحلية';

  @override
  String get screenDraftsTitle => 'مسودات الشحنات';

  @override
  String get screenDraftsSubtitle => 'إدارة وتعديل المسودات غير المنشورة';

  @override
  String get screenDraftsSearchHint => 'ابحث باسم البضاعة أو رقم الشحنة...';

  @override
  String get screenDraftsFilterSemantics => 'تصفية المسودات';

  @override
  String get screenDraftsFilterAll => 'الكل';

  @override
  String get screenDraftsFilterSavedLocally => 'محفوظة محلياً';

  @override
  String get screenDraftsFilterOfficialDrafts => 'مسودات رسمية';

  @override
  String get screenDraftsFilterPendingEdits => 'تعديلات معلقة';

  @override
  String get screenDraftsResetFilterBtn => 'إعادة ضبط';

  @override
  String get screenDraftsNoMatchTitle => 'لا توجد مسودات مطابقة';

  @override
  String get screenDraftsNoMatchSubtitle => 'جرّب تغيير التصفية أو كلمات البحث';

  @override
  String get screenDraftsOfflineBanner => 'غير متصل · المسودات المحلية متاحة';

  @override
  String get screenDraftsServerErrorTitle => 'تعذر الاتصال بالخادم';

  @override
  String screenDraftsLocalSectionTitle(int count) {
    return 'محفوظة محلياً ($count)';
  }

  @override
  String get screenDraftsOfficialSectionTitle => 'مسودات رسمية';

  @override
  String get screenDraftsLocalBadge => 'محفوظة محلياً';

  @override
  String get screenDraftsOfficialBadge => 'مسودة رسمية';

  @override
  String get screenDraftsUnsentEditsBadge => 'تعديلات معلقة';

  @override
  String get screenDraftsCategoryDisabledBadge => 'تصنيف معطل';

  @override
  String get screenDraftsEmptyDraftTitle => 'مسودة فارغة';

  @override
  String get screenDraftsCityUnspecified => 'غير محدد';

  @override
  String screenDraftsRouteSummary(String origin, String destination) {
    return '$origin ← $destination';
  }

  @override
  String screenDraftsLastLocalEdit(String time) {
    return 'آخر تعديل: $time';
  }

  @override
  String screenDraftsLastOfficialSave(String time, int version) {
    return 'آخر حفظ: $time · نسخة $version';
  }

  @override
  String get screenDraftsTimeJustNow => 'الآن';

  @override
  String screenDraftsTimeMinutesAgo(int minutes) {
    return 'منذ $minutes دقائق';
  }

  @override
  String screenDraftsTimeHoursAgo(int hours) {
    return 'منذ $hours ساعات';
  }

  @override
  String get screenDraftsTimeYesterday => 'أمس';

  @override
  String screenDraftsVersionLabel(int version) {
    return 'نسخة $version';
  }

  @override
  String get screenDraftPendingSheetTitle => 'تعديلات محلية معلقة';

  @override
  String get screenDraftPendingContinueEditBtn => 'متابعة التعديل';

  @override
  String get screenDraftPendingSystemCopyBtn => 'نسخة النظام';

  @override
  String get screenDraftPendingDiscardBtn => 'تجاهل التعديلات';

  @override
  String get screenDraftsResumeBtn => 'فتح المسودة';

  @override
  String get screenDraftsOpenBtn => 'عرض المسودة';

  @override
  String get screenDraftsDeleteBtn => 'حذف';

  @override
  String get screenDraftsDeleteConfirmTitle => 'حذف المسودة؟';

  @override
  String get screenDraftsDeleteConfirmBody =>
      'سيتم حذف هذه المسودة بشكل نهائي ولن تتمكن من استعادتها.';

  @override
  String get screenDraftsDeleteOfficialConfirmBody =>
      'سيتم حذف هذه المسودة نهائياً من النظام ولن تتمكن من استعادتها.';

  @override
  String get screenDraftsDeleteSuccessToast => 'تم حذف المسودة بنجاح';

  @override
  String get screenDraftsDeleteConfirmBtn => 'حذف نهائياً';

  @override
  String get screenDraftsCancelBtn => 'إلغاء';

  @override
  String get screenDraftsLocalActionTitle => 'استكمال المسودة المحلية';

  @override
  String get screenDraftsLocalActionBody =>
      'هذه المسودة محفوظة على هاتفك فقط ولم تُرسل إلى النظام بعد.';

  @override
  String get screenDraftsRestoreBtn => 'استعادة المسودة';

  @override
  String get screenDraftsDiscardDeleteBtn => 'تجاهل وحذف';

  @override
  String get screenDraftsConflictTitle => 'توجد تعديلات محلية معلقة';

  @override
  String get screenDraftsConflictBody =>
      'تحتوي هذه المسودة الرسمية على تعديلات محفوظة على هاتفك لم تُرسل بعد. كيف تود المتابعة؟';

  @override
  String get screenDraftsRestoreLocalEditsBtn => 'استعادة التعديلات المحلية';

  @override
  String get screenDraftsAdoptServerBtn => 'اعتماد نسخة الخادم';

  @override
  String get screenDraftsDiscardLocalBtn => 'تجاهل المحلية';

  @override
  String get screenDraftsDiscardLocalToast =>
      'تم تجاهل التعديلات المحلية المعلقة';

  @override
  String get screenDraftsPrevPageBtn => 'السابق';

  @override
  String get screenDraftsNextPageBtn => 'التالي';

  @override
  String screenDraftsPageIndicator(int current, int total) {
    return 'الصفحة $current من $total';
  }

  @override
  String get screenDraftsEmptyTitle => 'لا توجد مسودات حالياً';

  @override
  String get screenDraftsEmptySubtitle =>
      'يمكنك حفظ أي طلب شحنة كمسودة لاستكماله ونشره لاحقاً';

  @override
  String get screenDraftsCreateNewBtn => '+ إنشاء مسودة جديدة';

  @override
  String get screenDraftsUntitledCargo => 'شحنة قيد الإعداد';

  @override
  String get screenDraftDetailsTitle => 'تفاصيل المسودة';

  @override
  String screenDraftDetailsNumberTitle(String number) {
    return 'مسودة #$number';
  }

  @override
  String get screenEditDraftTitle => 'تعديل المسودة';

  @override
  String get screenDraftActionSave => 'حفظ';

  @override
  String get screenDraftActionEdit => 'تعديل';

  @override
  String get screenDraftActionDelete => 'حذف';

  @override
  String get screenDraftActionPublish => 'نشر';

  @override
  String get screenDraftActionCancel => 'إلغاء';

  @override
  String get screenDraftActionNext => 'التالي';

  @override
  String get screenDraftActionPrevious => 'السابق';

  @override
  String screenDraftDetailsLocalStatus(int version) {
    return '● محفوظة محلياً · نسخة $version';
  }

  @override
  String screenDraftDetailsLocalSubtitle(String time) {
    return 'آخر حفظ: $time · لم يتم النشر في السوق بعد';
  }

  @override
  String screenDraftDetailsOfficialStatus(int version) {
    return 'مسودة رسمية · نسخة $version';
  }

  @override
  String screenDraftDetailsOfficialSubtitle(String time) {
    return 'آخر حفظ: $time';
  }

  @override
  String get screenDraftDetailsPendingBanner =>
      'توجد تعديلات محلية غير محفوظة على الخادم';

  @override
  String get screenDraftDetailsDisabledCategoryBanner =>
      'تم إيقاف هذا التصنيف من الإدارة؛ يرجى اختيار تصنيف بديل قبل النشر';

  @override
  String get screenEditDraftSavedLocallyStatus => '● محفوظ محلياً';

  @override
  String get screenEditDraftUnsavedChangesStatus => 'توجد تعديلات غير محفوظة';

  @override
  String get screenDraftDetailsCargoTitle => 'تفاصيل البضاعة';

  @override
  String get screenDraftDetailsCargoEmpty => 'لم يتم إدخال بيانات البضاعة بعد';

  @override
  String screenDraftDetailsCategoryLine(String category) {
    return 'التصنيف: $category';
  }

  @override
  String screenDraftDetailsItemsSummaryLine(String items) {
    return 'الكمية: $items';
  }

  @override
  String screenDraftDetailsTotalWeightLine(String weight) {
    return 'الوزن الإجمالي: $weight';
  }

  @override
  String screenDraftDetailsDeclaredValueLine(String value) {
    return 'القيمة المصرح بها: $value';
  }

  @override
  String get screenDraftDetailsRouteTitle => 'مسار الرحلة';

  @override
  String screenDraftDetailsOriginLabel(String location) {
    return 'موقع التحميل: $location';
  }

  @override
  String screenDraftDetailsDestLabel(String location) {
    return 'موقع التفريغ: $location';
  }

  @override
  String screenDraftDetailsApproxDistance(int km) {
    return 'مسافة تقديرية: $km كم';
  }

  @override
  String get screenDraftDetailsOpsTitle => 'التشغيل والتسعير';

  @override
  String screenDraftDetailsLoadingScheduleLine(String date) {
    return 'تاريخ التحميل: $date';
  }

  @override
  String screenDraftDetailsPricingSummaryLine(String mode, String currency) {
    return 'التسعير: $mode · $currency';
  }

  @override
  String screenDraftDetailsAttachmentsTitle(int count) {
    return 'المرفقات ($count)';
  }

  @override
  String get screenDraftDetailsAttachmentsEmpty => 'لا توجد مرفقات';

  @override
  String get screenDraftDetailsPublishReadyToast =>
      'المسودة جاهزة للنشر في السوق';

  @override
  String get screenDraftDetailsPublishIncompleteError =>
      'يرجى استكمال البيانات المطلوبة أولاً عبر زر تعديل قبل النشر';

  @override
  String get screenDraftDetailsNotFoundTitle => 'تعذر العثور على المسودة';

  @override
  String get screenDraftDeleteSheetTitle => 'حذف المسودة';

  @override
  String get screenDraftDeleteSheetBody =>
      'هل أنت متأكد من حذف هذه المسودة نهائياً؟ لا يمكن التراجع عن هذا الإجراء.';

  @override
  String get screenDraftConflictSheetTitle => 'تعارض في نسخة المسودة';

  @override
  String get screenDraftConflictSheetBody =>
      'تم تحديث هذه المسودة على الخادم من جلسة أخرى. اختر بين تحديث النسخة أو الاحتفاظ بتعديلاتك.';

  @override
  String get screenDraftConflictRefreshBtn => 'تحديث النسخة';

  @override
  String get screenDraftConflictKeepMineBtn => 'الاحتفاظ بتعديلاتي';

  @override
  String get screenDraftConflictUpdatedToast =>
      'تم تحديث المسودة بأحدث نسخة من الخادم';

  @override
  String get screenCreateShipmentTitle => 'طلب شحنة جديدة';

  @override
  String get screenCreateShipmentPreviewTitle => 'معاينة المسودة';

  @override
  String get screenCreateShipmentEditDraftBtn => 'تعديل المسودة';

  @override
  String get screenCreateShipmentReadOnlyBanner => 'وضع المعاينة للقراءة فقط';

  @override
  String get screenCreateShipmentSaveDraftBtn => 'حفظ كمسودة';

  @override
  String get screenCreateShipmentSavedLocally => 'محفوظ محلياً';

  @override
  String get screenCreateShipmentSavingLocally => 'جارٍ الحفظ محلياً...';

  @override
  String get screenCreateShipmentDraftSavedToast => 'تم حفظ المسودة بنجاح';

  @override
  String get screenCreateShipmentStepCargo => '1. البضاعة';

  @override
  String get screenCreateShipmentStepLocations => '2. المواقع';

  @override
  String get screenCreateShipmentStepOperations => '3. التشغيل';

  @override
  String get screenCreateShipmentStepAttachments => '4. المرفقات';

  @override
  String get screenCreateShipmentPrevBtn => 'السابق';

  @override
  String get screenCreateShipmentCancelBtn => 'إلغاء';

  @override
  String get screenCreateShipmentNextLocationsBtn => 'التالي: المواقع';

  @override
  String get screenCreateShipmentNextOperationsBtn => 'المتابعة للتشغيل';

  @override
  String get screenCreateShipmentNextAttachmentsBtn => 'التالي: المرفقات';

  @override
  String get screenCreateShipmentSaveReviewBtn => 'حفظ ومراجعة الشحنة';

  @override
  String get screenCreateShipmentReadySuccess =>
      'تم حفظ بيانات الشحنة بنجاح وهي جاهزة للمراجعة';

  @override
  String get screenCreateShipmentCargoCategoryTitle => 'فئة البضاعة';

  @override
  String get screenCreateShipmentCategoryFood => 'مواد غذائية ومشروبات';

  @override
  String get screenCreateShipmentCategoryConstruction => 'مواد بناء وإنشاءات';

  @override
  String get screenCreateShipmentCategoryCommercial => 'بضائع تجارية عامة';

  @override
  String get screenCreateShipmentCategoryEquipment => 'أجهزة ومعدات';

  @override
  String get screenCreateShipmentCategoryOther => 'أخرى';

  @override
  String get screenCreateShipmentCargoDetailsTitle => 'تفاصيل البضاعة والأصناف';

  @override
  String get screenCreateShipmentDescriptionLabel => 'الوصف';

  @override
  String get screenCreateShipmentDescriptionHint =>
      'مثال: شحنة مياه معبأة وعصائر مغلفة على طبليات';

  @override
  String get screenCreateShipmentAddItemBtn => '+ إضافة صنف آخر';

  @override
  String get screenCreateShipmentItemSheetTitle => 'إضافة صنف';

  @override
  String get screenCreateShipmentItemEditSheetTitle => 'تعديل الصنف';

  @override
  String get screenCreateShipmentItemNameLabel => 'اسم الصنف';

  @override
  String get screenCreateShipmentItemNameHint => 'مثال: مياه معبأة (صناديق)';

  @override
  String get screenCreateShipmentItemQtyLabel => 'الكمية';

  @override
  String get screenCreateShipmentItemUnitLabel => 'وحدة الكمية';

  @override
  String get screenCreateShipmentItemSaveBtn => 'حفظ الصنف';

  @override
  String get screenCreateShipmentUnitCarton => 'كرتون';

  @override
  String get screenCreateShipmentUnitPallet => 'طبلية';

  @override
  String get screenCreateShipmentUnitBag => 'كيس';

  @override
  String get screenCreateShipmentUnitBarrel => 'برميل';

  @override
  String get screenCreateShipmentUnitPiece => 'قطعة';

  @override
  String get screenCreateShipmentUnitOther => 'أخرى';

  @override
  String get screenCreateShipmentTotalWeightTitle =>
      'الوزن الإجمالي وسياسة الوزن';

  @override
  String get screenCreateShipmentWeightLabel => 'الوزن';

  @override
  String get screenCreateShipmentWeightHint => '18.5';

  @override
  String get screenCreateShipmentWeightUnitTon => 'طن (Ton)';

  @override
  String get screenCreateShipmentWeightUnitKg => 'كجم (Kg)';

  @override
  String get screenCreateShipmentWeightEstimated => 'وزن تقريبي (تقريبياً)';

  @override
  String get screenCreateShipmentWeightExact => 'وزن دقيق (ميزان)';

  @override
  String get screenCreateShipmentLocationSearchHint =>
      'البحث عن مدينة، محافظة أو منطقة...';

  @override
  String get screenCreateShipmentAssignOriginChip => 'تعيين كنقطة تحميل';

  @override
  String get screenCreateShipmentAssignDestChip => 'تعيين كنقطة تفريغ';

  @override
  String screenCreateShipmentMapDistance(int km) {
    return 'المسافة: ~$km كم';
  }

  @override
  String get screenCreateShipmentLocateMeBtn => 'تحديد موقعي الحالي';

  @override
  String get screenCreateShipmentLocateMeToast =>
      'تم تحديث نقطة التحميل حسب موقعك الحالي';

  @override
  String get screenCreateShipmentOriginTitle => 'موقع التحميل (البداية)';

  @override
  String get screenCreateShipmentDestTitle => 'موقع التفريغ (الوصول)';

  @override
  String get screenCreateShipmentAddressPlaceholder =>
      'اضغط لتحديد العنوان التفصيلي وجهة الاتصال';

  @override
  String screenCreateShipmentContactLabel(String name, String phone) {
    return 'جهة الاتصال: $name · $phone';
  }

  @override
  String get screenCreateShipmentAddStopBtn => '+ إضافة نقطة توقف إضافية';

  @override
  String screenCreateShipmentExtraStopTitle(int index) {
    return 'نقطة توقف إضافية #$index';
  }

  @override
  String get screenCreateShipmentEditLocationTitle => 'تعديل تفاصيل الموقع';

  @override
  String get screenCreateShipmentCityLabel => 'المدينة';

  @override
  String get screenCreateShipmentAddressLabel => 'العنوان التفصيلي وأقرب معلم';

  @override
  String get screenCreateShipmentContactNameLabel => 'اسم جهة الاتصال';

  @override
  String get screenCreateShipmentContactPhoneLabel => 'رقم الجوال';

  @override
  String get screenCreateShipmentSaveLocationBtn => 'حفظ الموقع';

  @override
  String get screenCreateShipmentTruckSpecsTitle => 'مواصفات الشاحنة المطلوبة';

  @override
  String get screenCreateShipmentTruckTypeLabel => 'نوع الشاحنة';

  @override
  String get screenCreateShipmentTruckPickup => 'بيك أب';

  @override
  String get screenCreateShipmentTruckDyna => 'دينا';

  @override
  String get screenCreateShipmentTruckMedium => 'شاحنة متوسطة (لوري)';

  @override
  String get screenCreateShipmentTruckHeavy => 'شاحنة ثقيلة (سقس)';

  @override
  String get screenCreateShipmentTruckTrailer => 'تريلا (رأس قاطر)';

  @override
  String get screenCreateShipmentTruckOther => 'أخرى';

  @override
  String get screenCreateShipmentTrailerTypeLabel => 'نوع المقطورة / الهيكل';

  @override
  String get screenCreateShipmentBodyTypeLabel => 'نوع الهيكل المناسب';

  @override
  String get screenCreateShipmentCustomVehicleLabel => 'وصف المركبة المطلوبة';

  @override
  String get screenCreateShipmentCustomVehicleHint =>
      'اكتب مواصفات المركبة أو الشاحنة المطلوبة...';

  @override
  String get screenCreateShipmentBodyFlatbed => 'سطحة 13.6 م مفتوحة';

  @override
  String get screenCreateShipmentBodyReefer => 'مبرد';

  @override
  String get screenCreateShipmentBodyCurtain => 'ستائر جانبية';

  @override
  String get screenCreateShipmentBodyTipper => 'قلاب';

  @override
  String get screenCreateShipmentBodyTanker => 'صهريج';

  @override
  String get screenCreateShipmentBodyLowbed => 'لوبد';

  @override
  String get screenCreateShipmentBodyClosedBox => 'صندوق مغلق';

  @override
  String get screenCreateShipmentBodyOpenBox => 'مفتوح';

  @override
  String get screenCreateShipmentBodyRefrigerated => 'مبرد';

  @override
  String get screenCreateShipmentAllowAltVehicle =>
      'السماح للناقلين باقتراح مركبة بديلة';

  @override
  String get screenCreateShipmentScheduleTitle => 'الجدولة ومواعيد التسليم';

  @override
  String get screenCreateShipmentLoadingDateLabel => 'تاريخ ووقت التحميل';

  @override
  String get screenCreateShipmentDeliveryDateLabel => 'آخر موعد للتسليم';

  @override
  String get screenCreateShipmentPricingTitle => 'نمط التسعير والعملة';

  @override
  String get screenCreateShipmentCurrencyLabel => 'العملة المعتمدة';

  @override
  String get screenCreateShipmentCurrencyYer => 'ريال يمني (YER)';

  @override
  String get screenCreateShipmentCurrencySar => 'ريال سعودي (SAR)';

  @override
  String get screenCreateShipmentCurrencyUsd => 'دولار أمريكي (USD)';

  @override
  String get screenCreateShipmentPricingModeLabel => 'نمط التسعير';

  @override
  String get screenCreateShipmentPricingOpenBidding =>
      'مزايدة مفتوحة - سوق العروض';

  @override
  String get screenCreateShipmentPricingFixedPrice => 'سعر محدد';

  @override
  String get screenCreateShipmentDeclaredValueLabel =>
      'القيمة التقديرية المصرحة للبضاعة (اختياري)';

  @override
  String get screenCreateShipmentDeclaredValueHint => 'أدخل القيمة التقديرية';

  @override
  String get screenCreateShipmentVerifyBannerText =>
      'النشر في السوق يتطلب إكمال توثيق الحساب';

  @override
  String get screenCreateShipmentVerifyNowBtn => 'توثيق الآن';

  @override
  String get screenCreateShipmentPhotosTitle => 'صور البضاعة - مطلوب';

  @override
  String get screenCreateShipmentPhotosHint =>
      'الحد الأقصى 4 صور · صيغ JPG, PNG حتى 5 ميجابايت';

  @override
  String get screenCreateShipmentAddPhotoBtn => 'إضافة صورة';

  @override
  String screenCreateShipmentPhotoSampleName(int index) {
    return 'صورة البضاعة #$index';
  }

  @override
  String get screenCreateShipmentDocsTitle => 'الوثائق الداعمة - اختياري';

  @override
  String get screenCreateShipmentDocsDropzoneTitle =>
      'إرفاق وثيقة (بيان الشحنة، فاتورة، إذن تحميل...)';

  @override
  String get screenCreateShipmentDocsHint => 'صيغ PDF, JPG حتى 10 ميجابايت';

  @override
  String screenCreateShipmentDocSampleName(int index) {
    return 'بيان الشحنة #$index.pdf';
  }

  @override
  String get screenCreateShipmentReadinessTitle => 'ملخص الجاهزية';

  @override
  String get screenCreateShipmentReadinessCargoOk =>
      'تم استيفاء بيانات البضاعة';

  @override
  String get screenCreateShipmentReadinessCargoPending =>
      'بيانات البضاعة غير مكتملة بعد';

  @override
  String get screenCreateShipmentReadinessRouteOk =>
      'تم تحديد مسار التحميل والتفريغ';

  @override
  String get screenCreateShipmentReadinessRoutePending =>
      'مسار التحميل والتفريغ غير مكتمل';

  @override
  String get screenCreateShipmentReadinessTruckOk => 'تم تحديد مواصفات الشاحنة';

  @override
  String get screenCreateShipmentReadinessTruckPending =>
      'مواصفات الشاحنة غير مكتملة';

  @override
  String get errorCreateShipmentSelectCategory => 'يرجى اختيار فئة البضاعة';

  @override
  String get errorCreateShipmentCargoDetails =>
      'يرجى إدخال وصف البضاعة أو إضافة صنف واحد على الأقل';

  @override
  String get errorCreateShipmentWeight =>
      'يرجى إدخال وزن إجمالي صحيح أكبر من صفر';

  @override
  String get errorCreateShipmentOriginStop =>
      'يرجى تحديد موقع التحميل (البداية)';

  @override
  String get errorCreateShipmentDestStop => 'يرجى تحديد موقع التفريغ (الوصول)';

  @override
  String get errorCreateShipmentTruckType => 'يرجى اختيار نوع الشاحنة المطلوبة';

  @override
  String get errorCreateShipmentTrailerOrBody =>
      'يرجى اختيار نوع المقطورة أو الهيكل المناسب';

  @override
  String get errorCreateShipmentCustomVehicle =>
      'يرجى كتابة وصف المركبة المطلوبة';

  @override
  String get errorCreateShipmentLoadingDate => 'يرجى تحديد تاريخ ووقت التحميل';

  @override
  String get errorCreateShipmentDeliveryDate => 'يرجى تحديد آخر موعد للتسليم';

  @override
  String get errorCreateShipmentPhotos =>
      'يرجى إرفاق صورة واحدة على الأقل للبضاعة';

  @override
  String get screenCreateShipmentRegionLabel => 'المحافظة / المنطقة';

  @override
  String get screenCreateShipmentDistrictLabel => 'المديرية / الحي (اختياري)';

  @override
  String get screenCreateShipmentNoDistrictOption => 'بدون تحديد مديرية';

  @override
  String get screenCreateShipmentCustomLocationLabel =>
      'اسم المدينة أو المديرية المخصص';

  @override
  String get screenCreateShipmentCustomLocationHint =>
      'أدخل اسم المنطقة أو الميناء أو الحي بدقة';

  @override
  String get screenCreateShipmentCountryLabel => 'الدولة';

  @override
  String get screenCreateShipmentLocationKindLabel => 'نطاق الموقع';

  @override
  String get screenCreateShipmentLocationKindCities => 'المدن والقرى';

  @override
  String get screenCreateShipmentLocationKindHubs => 'المرافق اللوجستية الكبرى';

  @override
  String get screenCreateShipmentLogisticsHubLabel =>
      'المرفق اللوجستي (ميناء / منفذ / منطقة صناعية)';

  @override
  String get screenCreateShipmentHubPortBadge => 'ميناء';

  @override
  String get screenCreateShipmentHubBorderBadge => 'منفذ حدودي';

  @override
  String get screenCreateShipmentHubIndustrialBadge => 'منطقة صناعية';

  @override
  String get screenCreateShipmentLocateFallbackToast =>
      'تم اختيار الموقع الافتراضي لعدم توفر صلاحية تحديد الموقع';

  @override
  String get screenHomeShellNavHome => 'الرئيسية';

  @override
  String get screenHomeShellNavShipments => 'شحناتي';

  @override
  String get screenHomeShellNavWallet => 'المحفظة';

  @override
  String get screenHomeShellNavAccount => 'حسابي';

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
  String get screenAccountSessionsMenu => 'إدارة الأجهزة';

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
  String get screenSessionsTitle => 'إدارة الأجهزة';

  @override
  String get screenSessionsSubtitle =>
      'الجهاز الرئيسي محمي ولا يمكن إزالته مباشرة؛ يمكنك تعيين هذا الجهاز كجهاز رئيسي أو إزالة الأجهزة الأخرى.';

  @override
  String get screenSessionsEmpty => 'لا توجد أجهزة موثوقة حالياً.';

  @override
  String get screenSessionsPrimaryBadge => 'الجهاز الرئيسي';

  @override
  String get screenSessionsCurrentDeviceBadge => 'الجهاز الحالي';

  @override
  String get screenSessionsActiveBadge => 'نشط';

  @override
  String get screenSessionsLastLoginLabel => 'آخر تسجيل دخول';

  @override
  String get screenSessionsPlatformAndroid => 'أندرويد';

  @override
  String get screenSessionsPlatformIos => 'آيفون';

  @override
  String get screenSessionsPlatformWeb => 'الويب';

  @override
  String get screenSessionsPlatformOther => 'جهاز';

  @override
  String get screenSessionsRemoveBtn => 'إزالة الجهاز';

  @override
  String get screenSessionsRemoveTitle => 'إزالة الجهاز';

  @override
  String get screenSessionsRemoveSubtitle =>
      'أدخل كلمة المرور الحالية لتأكيد إزالة هذا الجهاز من الأجهزة الموثوقة.';

  @override
  String get screenSessionsLogoutOthersBtn =>
      'تسجيل الخروج من جميع الأجهزة الأخرى';

  @override
  String get screenSessionsPromoteBtn => 'تعيين كجهاز رئيسي';

  @override
  String get screenSessionsPromoteTitle => 'تعيين الجهاز الرئيسي';

  @override
  String get screenSessionsPromoteSubtitle =>
      'أدخل كلمة المرور الحالية لتأكيد تعيين هذا الجهاز كجهازك الرئيسي.';

  @override
  String get screenSessionsCancelBtn => 'إلغاء';

  @override
  String get screenSessionsConfirmBtn => 'تأكيد';

  @override
  String get screenSessionsRemovedSuccess => 'تمت إزالة الجهاز بنجاح.';

  @override
  String get screenSessionsLogoutOthersSuccess =>
      'تم تسجيل الخروج من جميع الأجهزة الأخرى بنجاح.';

  @override
  String get screenSessionsPromotedSuccess =>
      'تم تعيين هذا الجهاز كجهاز رئيسي بنجاح.';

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

  @override
  String get screenHomeRejectedTitle => 'تم رفض طلب توثيق الحساب';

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
  String get screenAccountTypeIndividual => 'شاحن عادي';

  @override
  String get screenAccountTypeBusiness => 'شاحن تجاري';

  @override
  String get screenAccountUpgradeBusinessTitle => 'الترقية إلى شاحن تجاري';

  @override
  String get screenAccountUpgradeBusinessSubtitle =>
      'توثيق السجل التجاري والبطاقة الضريبية';

  @override
  String get screenAccountProfileDocumentsTitle => 'ملفي ووثائقي';

  @override
  String get screenAccountProfileDocumentsSubtitle =>
      'عرض الوثائق المعتمدة وتجديدها';

  @override
  String get screenUpgradeBusinessTitle => 'الترقية إلى شاحن تجاري';

  @override
  String get screenUpgradeBusinessEnterpriseLabel => 'اسم المنشأة / الشركة';

  @override
  String get screenUpgradeBusinessEnterpriseHint =>
      'أدخل اسم المنشأة كما في السجل التجاري';

  @override
  String get screenUpgradeBusinessCrNumberLabel => 'رقم السجل التجاري';

  @override
  String get screenUpgradeBusinessCrExpiryLabel => 'تاريخ انتهاء السجل التجاري';

  @override
  String get screenUpgradeBusinessDocsSectionTitle => 'وثائق المنشأة المطلوبة';

  @override
  String get screenUpgradeBusinessCrModeLabel => 'طريقة إرفاق السجل التجاري';

  @override
  String get screenUpgradeBusinessCrModeImages => 'صور (أمامي وخلفي)';

  @override
  String get screenUpgradeBusinessCrModePdf => 'ملف PDF';

  @override
  String get screenUpgradeBusinessCrFrontLabel => 'السجل التجاري (أمامي)';

  @override
  String get screenUpgradeBusinessCrBackLabel => 'السجل التجاري (خلفي)';

  @override
  String get screenUpgradeBusinessCrPdfLabel => 'السجل التجاري (PDF)';

  @override
  String get screenUpgradeBusinessTaxCardLabel => 'البطاقة الضريبية';

  @override
  String get screenUpgradeBusinessSubmitBtn => 'إرسال طلب الترقية';

  @override
  String get screenUpgradeBusinessResubmitBtn => 'إعادة إرسال طلب الترقية';

  @override
  String get screenUpgradeBusinessSubmitSuccess =>
      'تم إرسال طلب ترقية المنشأة للمراجعة بنجاح.';

  @override
  String get screenProfileDocsTitle => 'ملفي ووثائقي';

  @override
  String get screenProfileDocsPersonalIdTitle => 'الهوية الوطنية';

  @override
  String get screenProfileDocsCompanyTitle => 'وثائق المنشأة';

  @override
  String get screenProfileDocsStatusVerified => 'معتمد';

  @override
  String get screenProfileDocsStatusExpiringSoon => 'تنتهي قريباً';

  @override
  String get screenProfileDocsStatusExpired => 'منتهي';

  @override
  String get screenProfileDocsStatusRejected => 'مرفوض';

  @override
  String get screenProfileDocsUpdateBtn => 'تحديث الوثيقة';

  @override
  String get screenProfileDocsUpgradeHint =>
      'يمكنك الترقية إلى شاحن تجاري بعد اعتماد الهوية الوطنية.';

  @override
  String get errorValidationCompanyEnterpriseRequired =>
      'يرجى إدخال اسم المنشأة.';

  @override
  String get errorValidationCompanyCrNumberRequired =>
      'يرجى إدخال رقم السجل التجاري.';

  @override
  String get errorValidationCompanyCrExpiryRequired =>
      'يرجى تحديد تاريخ انتهاء السجل التجاري.';

  @override
  String get errorValidationCompanyCrExpired =>
      'تاريخ انتهاء السجل التجاري منتهٍ.';

  @override
  String get errorValidationCompanyCrFrontRequired =>
      'يرجى إرفاق صورة السجل التجاري (الأمامية).';

  @override
  String get errorValidationCompanyCrBackRequired =>
      'يرجى إرفاق صورة السجل التجاري (الخلفية).';

  @override
  String get errorValidationCompanyTaxCardRequired =>
      'يرجى إرفاق صورة البطاقة الضريبية.';

  @override
  String get errorValidationNoChangesToSubmit =>
      'لم يتم إجراء أي تعديل على البيانات أو المرفقات.';

  @override
  String get dialogOfflineMessage => 'انت غير متصل بالانترنت';

  @override
  String get dialogDataFetchErrorMessage => 'تعذر جلب البيانات';

  @override
  String get dialogRetryBtn => 'حاول مرة أخرى';

  @override
  String get dialogAcknowledgeBtn => 'حسنا';

  @override
  String get toastVerificationRejectedGeneral =>
      'تم رفض طلب التوثيق — راجع الإشعارات';

  @override
  String get toastVerificationExpiringSoonGeneral =>
      'تنتهي صلاحية إحدى وثائقك قريباً — يرجى التحديث';

  @override
  String get toastVerificationExpiredGeneral =>
      'انتهت صلاحية إحدى وثائقك — يرجى التحديث';

  @override
  String toastSectionUpdateRejected(String sectionLabel) {
    return 'تم رفض تحديث $sectionLabel — راجع الإشعارات';
  }

  @override
  String toastSectionUpdateApproved(String sectionLabel) {
    return 'تم اعتماد تحديث $sectionLabel بنجاح';
  }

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
  String get screenVerifyDateDay => 'اليوم';

  @override
  String get screenVerifyDateMonth => 'الشهر';

  @override
  String get screenVerifyDateYear => 'السنة';

  @override
  String get screenVerifyDateCancel => 'إلغاء';

  @override
  String get screenVerifyDateConfirm => 'تأكيد';

  @override
  String get errorValidationInvalidIdNumber =>
      'رقم الهوية يجب أن يحتوي على حروف إنجليزية أو أرقام أو (-) فقط.';

  @override
  String get errorValidationUnderAge => 'يجب أن لا يقل العمر عن 18 سنة.';

  @override
  String get errorValidationIssueBeforeBirth =>
      'تاريخ الإصدار يجب أن يكون بعد تاريخ الميلاد ولا يتجاوز اليوم.';

  @override
  String get errorValidationIssueInFuture =>
      'تاريخ الإصدار لا يمكن أن يكون في المستقبل.';

  @override
  String get errorValidationExpiryBeforeIssue =>
      'تاريخ الانتهاء يجب أن يكون بعد تاريخ الإصدار.';

  @override
  String get errorValidationDocumentExpired =>
      'تاريخ انتهاء الوثيقة منتهي الصلاحية.';

  @override
  String get screenAccountNationalId => 'البطاقة الشخصية';

  @override
  String get screenAccountBusinessDocs => 'وثائق النشاط التجاري';

  @override
  String get screenReauthDeviceOtpTitle => 'التحقق من الجهاز';

  @override
  String get screenReauthDeviceOtpSubtitle =>
      'تم إلغاء توثيق هذا الجهاز أو انتهت صلاحية الثقة به. أدخل رمز التحقق المرسل إلى رقم جوالك للمتابعة.';
}
