import { ApiClientError } from '../api/createApiClient'

const ERROR_CODE_MAP: Record<string, string> = {
  AUTH_INVALID_CREDENTIALS: 'رقم الهاتف أو كلمة المرور غير صحيحة.',
  Auth_InvalidCredentials: 'رقم الهاتف أو كلمة المرور غير صحيحة.',
  AUTH_SESSION_INVALID: 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.',
  Auth_SessionInvalid: 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً.',
  ACCOUNT_SUSPENDED: 'هذا الحساب معلّق حالياً، يرجى مراجعة صفحة حالة التعليق وتقديم طلب توضيح.',
  ACCOUNT_DISABLED: 'هذا الحساب معطّل من الإدارة.',
  CONCURRENCY_CONFLICT: 'تم تحديث البيانات في نافذة أخرى، جرى تحديث النسخة الحالية.',
  DRAFT_FROZEN: 'المسودة مقفلة مؤقتاً لأن الطلب قيد المراجعة الإدارية.',
  DRAFT_LOCKED: 'لا يمكن تعديل البيانات في الحالة الحالية للمسودة.',
  DRAFT_APPROVED: 'تم اعتماد هذه البيانات مسبقاً.',
  IDENTITY_APPROVAL_REQUIRED: 'يجب اعتماد الهوية الشخصية أولاً قبل متابعة توثيق المنشأة.',
  PERSONAL_IDENTITY_NOT_VERIFIED: 'يجب اعتماد الهوية الشخصية أولاً قبل هذه الخطوة.',
  ACCOUNT_TYPE_NOT_TRANSPORT_OFFICE: 'هذا المسار مخصص لحسابات مكاتب النقل فقط.',
  GATE_1_ACCOUNT_TYPE_MISMATCH: 'هذا المسار مخصص لحسابات شركات النقل فقط.',
  FORBIDDEN_ACCOUNT_TYPE: 'نوع الحساب غير مصرح له بهذا الإجراء.',
  AccountTypeNotAllowedForChannel: 'نوع الحساب غير مسموح عبر هذه البوابة.',
  InvalidChannel: 'معرّف قناة البوابة غير صالح.',
  PhoneNumberAlreadyRegistered: 'رقم الهاتف مسجل مسبقاً في المنصة.',
  InvalidPhoneNumber: 'صيغة رقم الهاتف غير صحيحة، يرجى استخدام الصيغة الدولية.',
  InvalidOtp: 'رمز التحقق غير صحيح.',
  OtpExpired: 'انتهت صلاحية رمز التحقق، يرجى طلب رمز جديد.',
  OtpLocked: 'تم قفل المحاولات مؤقتاً بسبب تكرار الإدخال الخاطئ.',
  ResendCooldown: 'يرجى الانتظار قليلاً قبل إعادة إرسال الرمز.',
  HourlyResendLimit: 'تم بلوغ الحد الأقصى لإعادة إرسال الرمز خلال الساعة.',
  RateLimit_Exceeded: 'عدد المحاولات مرتفع حالياً، يرجى المحاولة بعد قليل.',
  FILE_TOO_LARGE: 'حجم الملف يتجاوز الحد المسموح به (15 ميجابايت).',
  INVALID_FILE_TYPE: 'نوع الملف غير مدعوم، يُسمح بملفات PDF والصور فقط.',
  DOCUMENT_ALREADY_EXISTS: 'يوجد مستند مرفوع لهذا النوع، يرجى استبداله.',
  APPEAL_MESSAGE_REQUIRED: 'يرجى كتابة رسالة التوضيح قبل الإرسال.',
  ACCOUNT_NOT_SUSPENDED: 'الحساب غير معلّق حالياً.',
}

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF]/

/**
 * Resolves a Backend ApiClientError or unknown error into a concise user-facing Arabic string.
 */
export function localizeApiError(err: unknown, fallback: string = 'تعذر إتمام العملية.'): string {
  if (err instanceof ApiClientError) {
    if (err.code && ERROR_CODE_MAP[err.code]) {
      return ERROR_CODE_MAP[err.code]
    }
    if (err.errors?.length) {
      for (const code of err.errors) {
        if (ERROR_CODE_MAP[code]) return ERROR_CODE_MAP[code]
        if (ARABIC_CHAR_REGEX.test(code)) return code
      }
    }
    if (err.message && ARABIC_CHAR_REGEX.test(err.message)) {
      return err.message
    }
    if (err.status === 401) return ERROR_CODE_MAP.AUTH_INVALID_CREDENTIALS
    if (err.status === 403) return 'ليست لديك صلاحية لتنفيذ هذا الإجراء.'
    if (err.status === 409) return 'تعارض في حالة البيانات الحالية.'
    if (err.status === 429) return ERROR_CODE_MAP.RateLimit_Exceeded
    return fallback
  }

  if (err instanceof Error && ARABIC_CHAR_REGEX.test(err.message)) {
    return err.message
  }

  return fallback
}

const FIELD_LABEL_MAP: Record<string, string> = {
  FirstName: 'الاسم الأول',
  FatherName: 'اسم الأب',
  GrandfatherName: 'اسم الجد',
  FamilyName: 'اسم العائلة',
  IdentityType: 'نوع الهوية',
  Nationality: 'الجنسية',
  NationalId: 'رقم الهوية',
  IssuingAuthority: 'جهة الإصدار',
  IssueDate: 'تاريخ الإصدار',
  ExpiryDate: 'تاريخ الانتهاء',
  PlaceOfBirth: 'مكان الميلاد',
  DateOfBirth: 'تاريخ الميلاد',
  PersonalPhoto: 'الصورة الشخصية',
  IdentityFront: 'صورة الهوية (الأمام)',
  IdentityBack: 'صورة الهوية (الخلف)',
  CommercialRegistryPdf: 'السجل التجاري (PDF)',
  CommercialRegistryFront: 'السجل التجاري (الأمام)',
  CommercialRegistryBack: 'السجل التجاري (الخلف)',
  TaxCard: 'البطاقة الضريبية',
  TransportLicenseDocument: 'ترخيص مزاولة النشاط',
  LegalEntityName: 'الاسم القانوني للمنشأة',
  CompanyLegalName: 'الاسم القانوني للشركة',
  CommercialRegistrationNumber: 'رقم السجل التجاري',
}

export function translateBackendFieldKey(key: string): string {
  return FIELD_LABEL_MAP[key] || key
}
