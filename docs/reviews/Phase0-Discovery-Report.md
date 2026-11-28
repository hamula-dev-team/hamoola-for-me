# تقرير المرحلة 0: الاستكشاف والتخطيط المعماري الشامل لمنصة حمولة
## Discovery, Design System Unification & Full-Stack Integration Architecture

**التاريخ:** 22 نوفمبر 2026  
**الدور:** Lead Engineer & Engineering Partner  
**الحالة المعمارية:** معتمد للتخطيط — بانتظار توجيهات متطلبات الأعمال المحددة  
**المشاريع المستهدفة:**
- `Hamoola-Backend` (.NET 10 / ASP.NET Core)
- `Mobile/hamoola-mobile` (Flutter 3.x / Dart)
- `AdminWeb/hamoola-admin-web` (React 19 / TypeScript 7 / Vite 8)
- `OfficeWeb/hamoola-office-web` (React 19 / TypeScript 7 / Vite 8)

---

## 1. الملخص التنفيذي (Executive Summary)

تم إنجاز **المرحلة 0 (Phase 0: Discovery & Planning)** بهدف بناء رؤية هندسية موحدة ودقيقة تربط نواة الباك إند (`Hamoola-Backend`) بواجهات وتطبيقات منصة حمولة الثلاثة (`Mobile`, `OfficeWeb`, `AdminWeb`).

### أبرز النتائج الميدانية:
1. **الباك إند (`Hamoola-Backend`):**
   - المعمارية الحالية تتبع Layer-Based على مستوى الموديول + Feature-Based داخل الطبقات.
   - جميع الاختبارات الآلية ناجحة بنسبة 100% (**158 من أصل 158 اختباراً**).
   - تم رصد **4 ثغرات/أخطاء برمجية حرجة** تخص حساب **مكتب النقل (`TransportOffice`)** تعطل إكمال الملف الشخصي وتقديم طلب التوثيق (راجع وثيقة `TransportOffice-Account-Profile-Audit.md`).
   - تدفق المصادقة الحالية يعتمد على OTP والتسجيل وTokens، ولكن يحتاج إلى عقود واضحة وموحدة لجلسات الويب (Web Sessions) واستعادة الحسابات.
2. **تطبيق الموبايل (`Mobile/hamoola-mobile`):**
   - يمثل **المصدر المرجعي المعتمد لنظام التصميم (Design System)**.
   - يحتوي على نموذج تفاعلي متقدم يضم قرابة 70 شاشة تغطي رحلات التاجر (Merchant) والسائق (Driver) ومصادقة المستخدمين (Auth).
   - يعمل حالياً بالكامل على محاكاة البيانات (`Simulation Stores`) ويفتقر لطبقة الربط الشبكي الحقيقية (`HTTP Client / Repositories`).
3. **تطبيقات الويب (`AdminWeb` & `OfficeWeb`):**
   - تم إنشاء الهيكل الأساسي (Scaffolded) باستخدام React 19 وVite 8 وTypeScript.
   - **نواقص حاسمة:** لم يتم تثبيت مكتبة `Tailwind CSS` بعد، وملف `App.tsx` فارغ تماماً (`<></>`)، والمجلدات عبارة عن هياكل فارغة (`.gitkeep`).
   - يتوفر نموذج مكتبي أولي لـ AdminWeb (`Hamoula_Admin_Prototype`) كمرجع بصري لتدفقات لوحة التحكم.

---

## 2. مصفوفة تدقيق الوضع الحالي للمشاريع الأربعة

| المشروع | البيئة والتقنية | الحالة الحالية | الجاهزية للإنتاج | الفجوة المعمارية والتقنية الرئيسية |
| :--- | :--- | :--- | :--- | :--- |
| **Hamoola-Backend** | .NET 10, C# 13, Minimal APIs, Modular Monolith | جاهز ومختبر (158 Tests) | 85% | اكتمال دورة مكتب النقل (`TransportOffice`) وتأمين نقاط دخول تسجيل دخول المشرفين والويب |
| **Mobile App** | Flutter 3.x, Dart, Bloc, GoRouter | نموذج واجهات شبه مكتمل (~70 شاشة) | 40% | استبدال `Simulation Stores` بطبقة شبكة حقيقية وربط شاشات Auth وProfile وVerification |
| **AdminWeb** | React 19, Vite 8, TypeScript 7 | هيكل مجلدات فارغ (`App.tsx` فارغ) | 10% | تثبيت Tailwind CSS، بناء لغة التصميم المشتركة، وتنفيذ شاشات الدخول وإدارة التوثيق والمستخدمين |
| **OfficeWeb** | React 19, Vite 8, TypeScript 7 | هيكل مجلدات فارغ (`App.tsx` فارغ) | 10% | تثبيت Tailwind CSS، بناء شاشات تسجيل ودخول مكتب النقل وإدارة الملف التجاري والمستندات |

---

## 3. توحيد نظام التصميم (Unified Design System Blueprint)

بناءً على فحص كود `Mobile/hamoola-mobile/lib/core/theme/` ونماذج الـ CSS في `Hamoula_Admin_Prototype`، تم استخلاص الرموز التصميمية (Design Tokens) المعتمدة لتكون المعيار الملزم لتطبيقات الويب والموبايل:

### 3.1. الخط الأساسي والاتجاه (Typography & Direction)
- **الخط المعتمد:** `Cairo` (Google Fonts) بأوزان 400 (Regular)، 500 (Medium)، 600 (SemiBold)، 700 (Bold)، 900 (Black).
- **الاتجاه الافتراضي:** من اليمين إلى اليسار (`RTL`) لجميع الواجهات مع دعم كامل للغة العربية.

### 3.2. لوحة الألوان المعتمدة (Color Palette)
- **البرتقالي الهوياتي (Brand Orange):**
  - الأساسي: `#FF6B00` (`brandOrange`)
  - عند الضغط: `#E85D04` (`brandOrangePressed`)
  - الخلفيات الخفيفة: `#FFF7ED` (`brandOrangeLight`)
- **الأزرق الداكن/الكحلي المؤسسي (Navy Slate):**
  - الداكن جداً: `#0F172A` (`navyDark`) — العناوين والخلفيات الداكنة
  - المتوسط: `#1E293B` (`navyMedium`) — البطاقات في الوضع الداكن
  - الكحلي المؤسسي: `#1E3A8A` (`navyCorporate`) — الأزرار الثانوية والشارات الرسمية
- **الخلفيات والأسطح (Surfaces & Backgrounds):**
  - خلفية التطبيق الفاتحة: `#F8FAFC`
  - الأسطح والبطاقات: `#FFFFFF`
  - الخلفية الداكنة: `#020617`
  - أسطح الوضع الداكن: `#0F172A`
- **النصوص (Text Colors):**
  - النص الأساسي: `#0F172A`
  - النص المساعد/المحايد: `#64748B`
  - النص الثانوي الخافت: `#94A3B8`
  - الأبيض الصافي: `#FFFFFF`
- **الحدود والفواصل (Borders):**
  - الحدود الخفيفة: `#E2E8F0`
  - حدود حقول الإدخال: `#CBD5E1`
- **الحالات الوظيفية (Status Colors):**
  - النجاح: `#10B981` (Success Green)
  - التنبيه: `#D97706` (Warning Amber)
  - الخطأ: `#EF4444` (Error Red)
  - المعلومات: `#3B82F6` (Info Blue)

### 3.3. المسافات وأنصاف الأقطار (Dimensions & Radii)
- **المسافات:** `3px` (2xs), `6px` (xs), `9px` (sm), `12px` (md), `16px` (lg), `20px` (xl), `24px` (2xl), `32px` (3xl).
- **نصف قطر الانحناء (Radius):** `8px` (sm), `12px` (md), `14px` (lg), `20px` (xl), `28px` (2xl), `9999px` (Full).
- **ارتفاعات العناصر التفاعلية:** الأزرار `44px` (md) و `50px` (lg)، حقول الإدخال `48px`.

---

## 4. تدقيق فجوات الباك إند (Backend Identity & UserManagement)

### 4.1. حساب مكتب النقل (`TransportOffice`)
وفقاً للتدقيق التفصيلي، تم تأكيد 4 أخطاء برمجية تعيق عمل مكتب النقل:
1. **BUG-TO-01 (`AllowedDocumentTypes`):** لا يسمح برفع أي مستند لمكتب النقل (مجموعة فارغة).
2. **BUG-TO-02 (`IsVerificationSupported`):** يرفض تقديم التوثيق بحالة `422 Unprocessable Entity`.
3. **BUG-TO-03 (`BuildProfileView`):** لا يقرأ بيانات الملف التجاري من المتجر عند جلب الملف الشخصي.
4. **BUG-TO-04 (`UpdateMyProfile`):** لا يقبل حقول الملف التجاري لمكتب النقل.

### 4.2. نقاط دخول المصادقة والتحقق (Auth Endpoints & Contracts)
- تدفق OTP والتسجيل يعمل بكفاءة عبر Minimal APIs في `Hamoola.API`.
- متطلبات استكمال الواجهات:
  - تأكيد دعم مسار تسجيل الدخول المباشر بالهاتف وكلمة المرور (`/api/identity/login`) لجميع المنصات.
  - دعم تجديد الـ Tokens (`/api/identity/refresh-token`).
  - توفير نقطة فحص حالة الحساب والصلاحيات (`/api/identity/me` أو عبر `/api/users/profile`).

---

## 5. خريطة التكامل بين الواجهات والباك إند (Frontend-Backend Integration Map)

```mermaid
flowchart TD
    subgraph Clients["واجهات المنصة (Client Applications)"]
        Mobile["📱 تطبيق الموبايل (Flutter)\n[تجار + سائقون]"]
        OfficeWeb["🏢 بوابة مكاتب النقل (OfficeWeb React)\n[أصحاب المكاتب]"]
        AdminWeb["💻 لوحة الإدارة العامة (AdminWeb React)\n[فريق التشغيل والمشرفون]"]
    end

    subgraph Gateway["Hamoola.API (ASP.NET Core 10)"]
        APIRoute{"Reverse Proxy / Routing"}
    end

    subgraph Backend["الوحدات النمطية (Modular Monolith)"]
        Identity["🔐 Hamoola.Identity\n• OTP & Phone Verification\n• Password Auth & JWT\n• Session Management"]
        UserMgmt["👤 Hamoola.UserManagement\n• User Profiles (Merchant/Driver/Office)\n• Commercial Documents Upload\n• Profile Verification Workflow"]
        AdminModule["⚙️ Hamoola.Administration\n• Verification Review & Decision\n• User Auditing & Role Control\n• System Monitoring"]
    end

    Mobile -->|"/api/identity/* & /api/users/*"| APIRoute
    OfficeWeb -->|"/api/identity/* & /api/users/*"| APIRoute
    AdminWeb -->|"/api/identity/* & /api/admin/*"| APIRoute

    APIRoute --> Identity
    APIRoute --> UserMgmt
    APIRoute --> AdminModule

    UserMgmt -.->|Integration Event / Query| Identity
    AdminModule -.->|Verification Reviews| UserMgmt
```

### تفصيل الأدوار لكل تطبيق:
1. **تطبيق الموبايل (`Mobile`):**
   - **المستخدمون:** التاجر الفردي/الشركات (`Merchant`) والسائق المستقل (`Driver`).
   - **العمليات:** التسجيل بالهاتف + OTP، إدخال بيانات الملف (سجل تجاري للتاجر، رخصة ومركبة للسائق)، رفع المستندات، متابعة حالة التوثيق.
2. **بوابة مكاتب النقل (`OfficeWeb`):**
   - **المستخدمون:** مدراء وموظفو مكاتب ترحيل البضائع (`TransportOffice`).
   - **العمليات:** التسجيل التجاري، توثيق السجل ورخصة النقل، إدارة الشاحنات والسائقين التابعين للمكتب (في مراحل لاحقة).
3. **لوحة الإدارة العامة (`AdminWeb`):**
   - **المستخدمون:** المشرفون ومدققو التوثيق وإدارة العمليات (`Admin`, `SuperAdmin`, `Auditor`).
   - **العمليات:** مراجعة طلبات التوثيق المعلقة (Approved/Rejected/NeedsClarification)، تدقيق السجلات، فحص صحة النظام.

---

## 6. خطة العمل التنفيذية المرحلية (Phased Implementation Roadmap)

نظراً لحجم العمل وتشعب المشاريع، نوصي باتباع خطة هندسية رشيقة (Agile Sprints) على مراحل منفصلة ومتحكم بها:

```mermaid
flowchart LR
    P0["المرحلة 0: التخطيط والاستكشاف\n(مكتملة ✅)"] --> P1["المرحلة 1: استكمال الباك إند\n(TransportOffice + Auth APIs)"]
    P1 --> P2["المرحلة 2: أساسات الويب\n(Tailwind + Design Tokens)"]
    P2 --> P3["المرحلة 3: ربط الموبايل\n(Flutter Auth + Profile)"]
    P3 --> P4["المرحلة 4: بناء بوابة المكتب\n(OfficeWeb MVP)"]
    P4 --> P5["المرحلة 5: بناء لوحة المشرف\n(AdminWeb Verification)"]
```

### تفاصيل المراحل:
- **المرحلة 1: استكمال الباك إند لمكتب النقل والمصادقة (Sprint 1)**
  - تنفيذ مهام `TO-01` حتى `TO-05` لإغلاق الثغرات الأربع لحساب مكتب النقل.
  - تدقيق واختبار نقاط تسجيل الدخول واستعادة الحسابات عبر HTTP Integration Tests.
  - الحفاظ على نسبة نجاح 100% للاختبارات (رفع العدد من 158 إلى ~165+).
- **المرحلة 2: إرساء البنية المشتركة لتطبيقات الويب (Sprint 2)**
  - تثبيت `Tailwind CSS` وإعداد ملفات التكوين لـ `AdminWeb` و `OfficeWeb`.
  - إنشاء حزمة/ملفات Tokens التصميمية المتطابقة بنسبة 100% مع ألوان ومقاييس Flutter.
  - إعداد العميل الشبكي الموحد (`Axios / Fetch Client`) مع معالجة الـ Tokens والتخزين الآمن.
- **المرحلة 3: ربط تطبيق الموبايل بالباك إند الفعلي (Sprint 3)**
  - إضافة مكتبة `http` أو `dio` إلى Flutter وتجريد `ApiClient`.
  - استبدال `Simulation Stores` في تدفقات المصادقة (Splash, Login, Register, OTP, Complete Profile) بـ `AuthBloc` حقيقي.
  - اختبار دورة تسجيل وتوثيق التاجر والسائق على سيرفر الاختبار.
- **المرحلة 4: بناء وتشغيل بوابة مكاتب النقل (`OfficeWeb`) (Sprint 4)**
  - بناء صفحات المصادقة (دخول / تسجيل مكتب نقل).
  - بناء صفحة إكمال البيانات التجارية ورفع السجل التجاري ورخصة النقل.
  - شاشة متابعة حالة التوثيق والتنبيهات.
- **المرحلة 5: بناء وتشغيل لوحة إدارة التوثيق (`AdminWeb`) (Sprint 5)**
  - بناء صفحة تسجيل دخول المشرف.
  - بناء جدول استعراض طلبات التوثيق لجميع أنواع الحسابات.
  - واجهة فحص مستندات PDF واتخاذ قرار التوثيق (قبول / رفض / طلب استيضاح).

---

## 7. القرارات المفتوحة التي تتطلب توجيهك (Open Product Decisions)

بصفتي شريكك الهندسي، قمت بحصر وتفكيك القرارات الجوهرية غير التقنية التي تحتاج إلى موافقتك الصريحة قبل الشروع في التعديل، مرتبة حسب الأولوية المعمارية:

1. **القرار الأول (الحرج): كيفية إنشاء الحساب الإداري الأول (Super Admin Provisioning)**
   - *السياق:* الباك إند يعتمد على نظام صلاحيات وفحص أدوار للمشرفين، لكن لا توجد حالياً نقطة لإنشاء أول مشرف في النظام الفارغ.
   - *الخيارات المتاحة:*
     - **(أ) التثبيت التلقائي عبر تهيئة البيانات (Seed Data):** يتم حقن حساب مشرف افتراضي عند تشغيل السيرفر لأول مرة ببيانات محددة في `appsettings.json` أو Environment Variables.
     - **(ب) أمر CLI مخصص (Management Command):** تشغيل أمر طرفي لإنشاء المشرف الأولي بأمان خارج HTTP APIs.
     - **(ج) نقطة نهاية للتهيئة الأولى (One-time Bootstrap Endpoint):** Endpoint يتم حمايته بمفتاح سري في الـ Headers (`X-Bootstrap-Key`) ويتعطل تلقائياً بمجرد إنشاء أول SuperAdmin.

2. **القرار الثاني: متطلبات التوثيق الشخصي لصاحب مكتب النقل**
   - هل يُشترط لمكتب النقل رفع مستند هوية شخصية للمالك/المفوض (`IdentityDocument`) بالإضافة إلى السجل ورخصة النقل، أم يُكتفى بالوثائق المؤسسية التجارية فقط؟

3. **القرار الثالث: بيانات رخصة النقل (`Transport License`)**
   - هل تقتصر رخصة النقل على رفع ملف المستند (PDF/Image)، أم يجب تسجيل حقول إلزامية إضافية مثل: رقم الترخيص، جهة الإصدار، وتاريخ انتهاء الصلاحية في الـ DTO؟
