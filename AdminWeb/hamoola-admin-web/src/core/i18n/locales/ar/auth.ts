export const auth = {
  login: {
    title: 'منصة حمولة',
    subtitle: 'بوابة تسجيل دخول المشرفين',
    phoneLabel: 'رقم الهاتف الإداري',
    passwordLabel: 'كلمة المرور',
    submit: 'تسجيل الدخول للنظام',
    submitting: 'جاري تسجيل الدخول...',
    devFill: 'تعبئة بيانات حساب الإدارة (بيئة التطوير)',
    errors: {
      required: 'يرجى إدخال رقم الهاتف وكلمة المرور.',
      failed: 'فشل تسجيل الدخول.',
      sessionParse: 'تعذر قراءة بيانات الجلسة من التوكن.',
    },
  },
  roles: {
    superAdmin: 'المدير العام',
    admin: 'مسؤول النظام',
    reviewer: 'مراجع توثيق',
    finance: 'مسؤول مالي',
    support: 'دعم فني',
  },
} as const;
