# استراتيجية منظومة التطبيقات والمنصات — منصة حمولة (`APPLICATION-ECOSYSTEM-STRATEGY.md`)

| الحقل | القيمة |
|---|---|
| **الإصدار** | `1.2.0` *(محدّث بتأكيد تطبيقين فقط لـ Flutter وأنواع السائقين داخل `Driver App` — المهمة 51863)* |
| **الحالة** | `Draft — Ready for Owner Review` |
| **تاريخ الإعداد** | `2026-12-06` |
| **الوثائق المرتبطة** | [FEATURE-DOCUMENTATION-STANDARD.md](../../features/FEATURE-DOCUMENTATION-STANDARD.md) · [FEATURE-PLATFORM-MATRIX.md](../../features/FEATURE-PLATFORM-MATRIX.md) · [MOBILE-APP-SEPARATION-ARCHITECTURE.md](./MOBILE-APP-SEPARATION-ARCHITECTURE.md) · [SHIPPER-DRIVER-APP-SEPARATION-ROADMAP.md](./SHIPPER-DRIVER-APP-SEPARATION-ROADMAP.md) · [DATABASE-LIFECYCLE-STRATEGY.md](./database/DATABASE-LIFECYCLE-STRATEGY.md) |

---

## 1. الرؤية المعمارية لمنظومة حمولة

تعتمد منصة **حمولة** مبدأ **"نواة خلفية وبيانات موحدة + واجهات وتطبيقات متخصصة لكل فئة مستخدم"**:
- **المشترك دائماً:** الخادم الخلفي (`Hamoola-Backend` — Modular Monolith)، ونظام الهوية (`Identity`)، وقاعدة البيانات المركزية (`PostgreSQL 18.7` — `hamoola_dev`)، وعقود التكامل (`BuildingBlocks/Contracts`).
- **المستقل حسب الرحلة والمنصة:** بوابات الويب وتطبيقات الموبايل ووثائق تحليلها وتصميمها واختبارها وإطلاقها.

```mermaid
flowchart TB
    subgraph Clients["طبقة الواجهات والتطبيقات المستقلة"]
        MW["MainWeb (/)<br/>بوابة التعريف والتوجيه والدخول الموحد"]
        SW["ShipperWeb (/shipper/)<br/>بوابة الشاحن"]
        PW["PartnerWeb (/partner/)<br/>بوابة شريك النقل"]
        AW["AdminWeb<br/>بوابة الإدارة والرقابة"]
        SA["Shipper App (Flutter)<br/>تطبيق الشاحن المستقل (مستهدف)"]
        DA["Driver App (Flutter)<br/>تطبيق السائق المستقل (مستهدف)"]
    end

    subgraph SharedFront["المكتبات المشتركة"]
        WS["WebShared<br/>(@hamoola/tokens, web-ui, web-core)"]
        FP["Shared Flutter Packages (مقترح)<br/>(hamoola_core, design_system, auth, wallet_shared)"]
    end

    subgraph Backend["النواة الخلفية المشتركة"]
        API["Hamoola-Backend (Modular Monolith)<br/>Identity · UserManagement · Shipper/Driver/Partner/Trips/Wallet"]
        PG[("PostgreSQL 18.7 (hamoola_dev)<br/>المرجع المركزي المشترك")]
    end

    MW & SW & PW --> WS
    SA & DA --> FP
    MW & SW & PW & AW & SA & DA --> API
    API --> PG
```

---

## 2. خريطة المنصات الحالية والمستهدفة (`As-Is` مقابل `To-Be`)

| المنصة / التطبيق | الوضع الحالي (`As-Is`) | الدور في المنظومة (`To-Be`) | قناة العميل (`ClientChannel`) | ملاحظات معمارية |
|---|---|---|---|---|
| **`Hamoola-Backend`** | Modular Monolith في `Hamoola-Backend/` متصل بـ `hamoola_dev` | النواة المشتركة الوحيدة لجميع التطبيقات | الكل | لا يُنشأ Backend منفصل لكل تطبيق |
| **`MainWeb`** | `MainWeb/hamoola-main-web` (`Vite`, منفذ `3004`, `/`) | البوابة التعريفية والتوجيهية وبوابة الدخول والتسجيل الموحد للويب | `WebPlatform` / `PartnerWeb` | توجيهية فقط ولا تستضيف لوحات تشغيلية (`Q7.4`) |
| **`ShipperWeb`** | `ShipperWeb/hamoola-shipper-web` (`Vite`, منفذ `3003`, `/shipper/`) | بوابة الشاحن التشغيلية (الحمولات، العروض، الطلبات، التتبع) | `WebPlatform` | تستخدم `WebShared`؛ تحتاج تنظيم `src/` بنمط `features/` مستقبلاً |
| **`PartnerWeb`** | `PartnerWeb/hamoola-partner-web` (`Vite`, منفذ `3001`, `/partner/`) | بوابة شريك النقل (`TransportCompany` و`TransportOffice`) — **ولا يوجد تطبيق Flutter ثالث لـ `TransportPartner`** | `PartnerWeb` | `OfficeWeb` غير موجود ككيان مستقل؛ مسارات المكتب مدمجة داخل `PartnerWeb` |
| **`AdminWeb`** | `AdminWeb/hamoola-admin-web` (`Vite`, منفذ `3000`) | بوابة الإدارة ومراجعة `KYC` والتدقيق والمستخدمين الإداريين | قناة إدارية داخلية | لا تستهلك `WebShared` حالياً؛ يُوصى بتوحيد التوكنات لاحقاً دون دمج الصلاحيات |
| **`WebShared`** | `WebShared/{tokens,ui,core}` | حزم الواجهة والتوكنات وعميل API المشترك لبوابات الويب | — | تمنع تكرار مكونات React ومنطق التحقق |
| **`Mobile` (`Flutter`)** | تطبيق موحد `Mobile/hamoola-mobile/` (`flutter_application`) | **يُفصل إلى تطبيقين فقط (`Shipper App` و`Driver App`)** فوق حزم Flutter مشتركة؛ ويخدم `Driver App` كلاً من السائق المستقل وسائق الشركة (`AD-024`, `AD-041..043`) | `Mobile` | لا يتغير `ClientChannel = Mobile` ولا `PrimaryIntent` (`Shipper`/`Driver`)، ولا يمثل `Client`/`Merchant` تطبيقين مستقلين |

---

## 3. حدود الاشتراك والاستقلال

| الجانب | مشترك أم مستقل؟ | السبب والضابط |
|---|---|---|
| **قاعدة البيانات (`PostgreSQL`)** | **مشترك** | مصدر الحقيقة المركزي؛ لا توجد قاعدة بيانات للويب وأخرى للموبايل |
| **`Identity` & `UserManagement`** | **مشترك** | حساب واحد وهوية موحدة وفق `AD-051..054` و`Q7.1` |
| **القرارات الوظيفية (`الميزة.md`)** | **مشترك** | مرجع واحد لكل ميزة؛ يُحال إليه ولا يُنسخ |
| **التخزين المحلي للموبايل (`SQLite` / `SecureStorage`)** | **مستقل عن الخادم ومضبوط لكل تطبيق** | ذاكرة مسودات وتفضيلات وجلسة الجهاز فقط |
| **التصميم والتنقل والاختبار والإطلاق** | **مستقل لكل منصة وتطبيق** | رحلة الشاحن لا تُفرض على السائق، وتجربة الويب لا تُفرض على الموبايل |

---

## 4. الحوكمة ومنع سقوط الميزات
- كل Feature تُسجَّل وتُتابَع عبر [FEATURE-PLATFORM-MATRIX.md](../../features/FEATURE-PLATFORM-MATRIX.md).
- أي منصة لا تدخل في ميزة معينة تُوثَّق كـ `Not Applicable` بمبرر صريح بدلاً من إغفالها أو إنشاء ملفات فارغة لها.
