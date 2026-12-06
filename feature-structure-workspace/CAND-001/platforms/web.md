# ملحق منصة الويب — `SHARED / CAND-001` (`platforms/web.md`)

| الحقل | القيمة |
|---|---|
| **الحالة** | `Draft` *(مجمّع من وثائق `WEB/*` مع الحفاظ على كامل المحتوى والقرارات المفتوحة)* |
| **المرجع الوظيفي والتقني** | [الميزة.md](../الميزة.md) (`Q1.1`–`Q8.3`) · [TECHNICAL-DESIGN.md](../TECHNICAL-DESIGN.md) |

---

## 1. البوابات المشمولة والمستبعدة
- **المشمولة:** `WebShared` (`@hamoola/tokens`, `@hamoola/web-ui`, `@hamoola/web-core`)، `MainWeb` (`/` — **توجيه فقط**)، `ShipperWeb` (`/shipper/` — `ClientChannel = WebPlatform`, `PrimaryIntent = Shipper`)، `PartnerWeb` (`/partner/` — `ClientChannel = PartnerWeb`, `PrimaryIntent = TransportPartner`).
- **المستبعدة:** `AdminWeb` (`Not Applicable` — التسجيل الإداري داخلي ضمن `ADMINISTRATION`، انظر [FEATURE-PLATFORM-MATRIX.md](../../../features/FEATURE-PLATFORM-MATRIX.md)).

## 2. الهوية البصرية المشتركة (`WebShared`)
- **الألوان الأساسية:** `#D92D20`، `Obsidian #0B1120`، `#0F172A`، `#1E293B`، `#334155`؛ الخلفيات `#F8FAFC`/`#FFFFFF`، الحدود `#E2E8F0`/`#CBD5E1`؛ الحالات: نجاح `#10B981`, تحذير `#F59E0B`, خطأ `#EF4444`, معلومات `#1D4ED8`.
- **الخط والاتجاه:** خط `Cairo` (`400..900`)، `lang="ar" dir="rtl"` مع `dir="ltr"` و`font-mono` للهاتف و`OTP` وكلمة المرور.
- **المكونات:** `HamoolaLogo`, `HamoolaBrandMark`, `EntityLogo3D`, `Button` (`HamoolaButton`), `Input` (`HamoolaInput`), `Card`, `PostRegisterWelcomeCard`, `AuthSplitShell`, `StateFeedback` (**مع منع ظهور `MockDataBadge` في الإنتاج**).

## 3. الوضع الحالي (`As-Is`) مقابل المستهدف (`To-Be`) حسب البوابة
- **`WebShared` (`createUnifiedAuthService.ts`):** `As-Is`: يفترض `mock`، يرسل `idempotencyKey` في الـ Body لا Header، يتضمن `/recover`، ويفتقد `/terms/current`. `To-Be`: فرض `Live` في الإنتاج، إرسال `Idempotency-Key`، إزالة `/recover`، ومواءمة مسميات `PostRegisterWelcomeCard` إلى `Shipper` و`TransportPartner`.
- **`MainWeb` (`/`):** `As-Is`: تنفذ نموذج تسجيل محلي بـ `WebPortal`. `To-Be`: اختيار المسار والتوجيه فقط (`Shipper` $\leftarrow$ `ShipperWeb`, `TransportPartner` $\leftarrow$ `PartnerWeb`, `Driver` $\leftarrow$ إرشاد للموبايل).
- **`ShipperWeb` (`/shipper/`):** السمة الزمردية `#047857`. `As-Is`: ملف `RegisterPage.tsx` ميت يثبت `CompanyMerchant` و`local-test-v1`، و`portalRouting.ts:190` يستثني `Shipper` من `/onboarding/welcome`. `To-Be`: تفعيل تسجيل `Shipper` (`OTP` قبل كلمة المرور) وصولاً إلى `/onboarding/welcome`.
- **`PartnerWeb` (`/partner/`):** سمة `TransportPartner` (`#1D4ED8`, `AuthSplitShell`). `As-Is`: ملف `RegisterPage.tsx` ميت يثبت `TransportOffice` و`local-test-v1`. `To-Be`: تفعيل تسجيل `TransportPartner` وصولاً إلى `/onboarding/welcome`.
- **بيانات المتصفح المؤقتة (`ShipperWeb` / `PartnerWeb`):** تبقى `RegistrationBindingId` و`X-Registration-Access-Token` و`VerificationProof` في ذاكرة حالة التطبيق (`React State`) فقط دون حفظها في `localStorage` أو `IndexedDB`.

## 4. نقاط تحتاج قرار مالك المنتج (للمرحلة التفصيلية لـ `UI/UX`)
1. **قالب صفحة التسجيل في `ShipperWeb`:** الإبقاء على البطاقة المركزية (`max-w-md rounded-3xl`) بالسمة الزمردية أم التوحيد مع `AuthSplitShell` ثنائي الأعمدة؟
2. **صيغة إرشاد السائق إلى `Mobile` في `MainWeb`:** بطاقة إرشادية واضحة مقابل روابط متاجر عند توفرها.
3. **حسم `portalRouting.ts:190`:** تأكيد عرض `/onboarding/welcome` لجميع فئات `Shipper` وفق `Q4.3`.
