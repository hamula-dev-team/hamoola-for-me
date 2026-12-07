// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AppLocalizationsAr extends AppLocalizations {
  AppLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appTitle => 'حمولة — النقل الثقيل';

  @override
  String get appName => 'حمولة';

  @override
  String get appTagline => 'منصتك الذكية لربط الشحنات والشاحنات';

  @override
  String get currencySymbolYer => 'ر.ي';

  @override
  String get currencyNameYer => 'ريال يمني';

  @override
  String get actionBack => 'رجوع';

  @override
  String get actionNext => 'التالي';

  @override
  String get actionSkip => 'تخطي';

  @override
  String get actionSkipNow => 'تخطي الآن';

  @override
  String get actionSave => 'حفظ';

  @override
  String get actionCancel => 'إلغاء';

  @override
  String get actionConfirm => 'تأكيد';

  @override
  String get actionRetry => 'إعادة المحاولة';

  @override
  String get actionClose => 'إغلاق';

  @override
  String get actionLogout => 'تسجيل الخروج';

  @override
  String get actionLogoutConfirmTitle => 'تأكيد تسجيل الخروج';

  @override
  String get actionLogoutConfirmMessage =>
      'هل أنت متأكد من رغبتك في تسجيل الخروج من هذا الجهاز؟';

  @override
  String get statusUnverified => 'غير موثق';

  @override
  String get statusPendingReview => 'قيد المراجعة';

  @override
  String get statusClarificationRequested => 'مطلوب استيضاح';

  @override
  String get statusRejected => 'مرفوض — يتطلب تعديل';

  @override
  String get statusVerified => 'موثق ومعتمد';

  @override
  String get clarificationBannerTitle => 'مطلوب استيضاح لطلب التوثيق';

  @override
  String get clarificationBannerSubtitle =>
      'يرجى مراجعة ملاحظات فريق التدقيق وتعديل المطلوب';

  @override
  String get rejectionBannerTitle => 'تم رفض طلب التوثيق';

  @override
  String get rejectionBannerSubtitle =>
      'يمكنك مراجعة السبب وتصحيح النواقص وإعادة تقديم الطلب';

  @override
  String get greetingHello => 'أهلاً';

  @override
  String greetingHelloWithName(String name) {
    return 'أهلاً، $name';
  }

  @override
  String get settingsTitle => 'الإعدادات';

  @override
  String get settingsAppearanceSection => 'المظهر والعرض';

  @override
  String get settingsThemeSystem => 'تلقائي حسب النظام';

  @override
  String get settingsThemeLight => 'الوضع الفاتح';

  @override
  String get settingsThemeDark => 'الوضع الداكن';

  @override
  String get settingsSecuritySection => 'الأمان والوصول';

  @override
  String get settingsBiometricTitle => 'تسجيل الدخول بالبصمة';

  @override
  String get settingsBiometricSubtitle =>
      'استخدام البصمة أو التعرف الحيوي لتسريع الدخول على هذا الجهاز';

  @override
  String get settingsLanguageSection => 'اللغة';

  @override
  String get settingsLanguageArabicOnly =>
      'العربية (اللغة الافتراضية المعتمدة)';

  @override
  String get featureRequiresBackendTitle => 'الخدمة غير متاحة حالياً';

  @override
  String get featureRequiresBackendBody =>
      'سيتم تفعيل هذه الخدمة فور استكمال ربط الواجهات البرمجية في الخادم.';
}
