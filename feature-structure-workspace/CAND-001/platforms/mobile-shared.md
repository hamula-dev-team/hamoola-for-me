# ملحق الموبايل المشترك (`Flutter`) — `SHARED / CAND-001` (`platforms/mobile-shared.md`)

| الحقل | القيمة |
|---|---|
| **الحالة** | `Draft` *(مجمّع من `MOBILE/SHARED/*`)* |
| **المرجع الوظيفي والمعماري** | [الميزة.md](../الميزة.md) (`Q1.1`–`Q8.3`) · [MOBILE-APP-SEPARATION-ARCHITECTURE.md](../../../docs/architecture/MOBILE-APP-SEPARATION-ARCHITECTURE.md) |

---

## 1. نطاق الاشتراك و`As-Is` مقابل `To-Be`
- **القناة والنطاق:** `X-Hamoola-Client-Channel: Mobile`, ونطاق الهاتف `+967` حصراً (`Q3.1`).
- **`As-Is`:** `RegisterScreen` تجمع 3 أدوار (`عميل`, `تاجر`, `سائق`) وتقبل `+966` وتجمع كلمة المرور قبل `OTP`، و`RegistrationRepository` يرسل `accountType` القديم (`Customer`, `IndividualMerchant`, `Driver`) مع `local-test-v1`.
- **`To-Be`:** استخدام `PrimaryIntent` (`Shipper` أو `Driver`), تقييد `+967` فقط، جلب `GET /terms/current`، وفصل كلمة المرور إلى ما بعد `OTP` عبر مكونات مشتركة (`ApiClient`, `AppTheme`, `Hamula*`, `OtpVerifyScreen`, `SetPasswordScreen`).

## 2. الهوية البصرية المشتركة (`lib/core/theme/`)
- `brandOrange #FF6B00` (`primaryGold`), `navyDark #0F172A`, `navyMedium #1E293B`, دعم `Light/Dark Themes`, خط `Cairo`, نقاط التوقف (`compactMax: 600`, `mediumMax: 1024`), والمكونات (`HamulaButton`, `HamulaTextField`, `HamulaCard`, `HamulaAppBar`, `StatusBadge`, `CenteredErrorOverlay` + `ErrorLocalizer`), مع `RTL` عربي و`LTR` للأرقام و`OTP` وكلمة المرور.

## 3. التصورات المطروحة لتسلسل الشاشات (قرار مفتوح لـ `UI/UX`)
1. **التصور الأول (`Focused Multi-Screen Flow`):** البيانات والشروط $\leftarrow$ `OtpVerifyScreen` $\leftarrow$ `SetPasswordScreen` $\leftarrow$ شاشة الترحيب الخاصة بالتطبيق.
2. **التصور الثاني (`Unified Stepper Shell`):** حاوية موحدة بشريط تقدم 3 خطوات مع ضبط `PopScope` لمنع الرجوع بعد `OTP`.

## 4. البيانات المحلية المؤقتة على الجهاز (`Mobile Local Data`)
- **عابرة في الذاكرة فقط (`In-Memory Only`):** `RegistrationBindingId`, `X-Registration-Access-Token`, `VerificationProof`, رمز `OTP`, وكلمة المرور — **يُمنع حفظها في `SQLite` أو `SharedPreferences` أو `SecureTokenStorage`** وتُمسح فور الإكمال أو الإلغاء (لا استعادة لجلسة التسجيل المنتهية في `V1`، ولا دعم `Offline`).
- **بعد الدخول التلقائي فقط:** تُحفظ رموز الجلسة في `SecureTokenStorage` ومعرف الجهاز في `AppPreferences` دون جعل البيانات المحلية مصدراً مستقلاً للحقيقة عن `PostgreSQL`.
