# سجل التغييرات والتوثيق الموحد (`DOCUMENTATION-CHANGELOG.md`)

**تاريخ الإصدار:** `2026-12-07`  
**الأرشيف:** `CAND-001-Mobile-Separation-Updated-Documentation-Review-04.zip`

---

## 1. الهيكلية الفعلية المعتمدة لمجلدات Flutter
```text
HamoolaProject/
├── ShipperApp/       # تطبيق Flutter مستقل للشاحن (PrimaryIntent = Shipper, ClientChannel = Mobile)
├── DriverApp/        # تطبيق Flutter مستقل للسائق (PrimaryIntent = Driver, ClientChannel = Mobile)
└── FlutterShared/    # الجذر المشترك الوحيد (hamoola_auth/, hamoola_core/, hamoola_design_system/)
```
*(لا يوجد مجلد `Mobile/` أو `apps/` أو `packages/` في الهيكلية الحالية؛ ولا تُدرج `hamoola_wallet_shared` الآن.)*

---

## 2. ملخص القرارات الموثقة في هذا التحديث
1. **الفصل المعماري الكامل:** تطبيقان مستقلان (`ShipperApp`, `DriverApp`) من حيث الهوية، والتصميم، والـ `Router` والـ `Shell` والـ `Navigation`، والتخزين المحلي، والبناء والتوقيع والإصدار والنشر، وFirebase وDeep Links، مع مشاركة الخدمات والمكونات العامة عبر `FlutterShared/` دون فرض رحلة تشغيلية واحدة.
2. **فصل `Mobile Scope` (`AD-052`):** نطاقا جلسات مستقلان (`ShipperApp Session Scope` و`DriverApp Session Scope`) عن بعضهما وعن `Web Scope` و`Admin Scope`، مع بقاء `ClientChannel = Mobile` للتطبيقين.
3. **توحيد `CAND-001` الوظيفي والأمني:** الحفاظ على `Q3.1`–`Q3.5`، و`Q5.1`–`Q5.4`، و`G2-01`–`G2-10`، و`G3-01`–`G3-06`، و`1.13` (منع تعدد المحاولات النشطة)، و`AD-041` (التسجيل الموحد للسائق المستقل وسائق الشركة دون حقول مركبة أو شركة).
4. **توحيد `Background` مقابل `App Kill` في التطبيقين:** بقاء الدورة حية في `Background`؛ وانتهاء إمكانية الاستكمال عند `App Kill` وبدء دورة جديدة عند `Fresh Launch` (مع استثناء `G2-05`/`Q5.4`/`DEC-EVO-01.4`)، وعدم تطبيق `Heartbeat` على `ShipperApp` أو `DriverApp`.
5. **تسوية `Q4.4` (وجهة ما بعد التسجيل):** انتقال مباشر إلى الصفحة الرئيسية بعد الدخول التلقائي أو اليدوي (`ShipperApp → Shipper Home` و`DriverApp → Driver Home`) دون شاشة توثيق إلزامية قبل الرئيسية.

---

## 3. الملفات والأقسام المعدلة وحالة كل وثيقة

| الملف | الأقسام المعدلة | حالة الوثيقة |
|---|---|---|
| `docs/architecture/decisions/architecture-decision-records.md` | إضافة `AD-048`–`AD-054` إلى الفهرس العلوي، وتحديث `AD-052` (فصل `Mobile Scope`)، وإضافة التوضيح التاريخي في `AD-053` لاعتماد ترتيب `Mobile` (`ShipperApp` و`DriverApp`) في `Q4.1`/`Q4.3` | `Approved` |
| `docs/architecture/decisions/INDEX.md` | مواءمة `AD-052` و`DEC-DEV-01` مع فصل `ShipperApp Session Scope` و`DriverApp Session Scope` | `Approved` |
| `docs/architecture/MOBILE-APP-SEPARATION-ARCHITECTURE.md` | إعادة المواءمة الكاملة مع `ShipperApp / DriverApp / FlutterShared` (`2.0.0`) | `Approved — Architectural & Functional Baseline (Technical Details Open in G6)` |
| `docs/architecture/SHIPPER-DRIVER-APP-SEPARATION-ROADMAP.md` | المواءمة مع الهيكلية الفعلية والقرارات المعتمدة (`3.0.0`) | `Approved Architecture Alignment — Implementation Pending` |
| `feature-structure-workspace/CAND-001/الميزة.md` | `Q4.1`, `Q4.3`, `Q4.4` (`AD-052`/`AD-054`), `Q7.4` (`خامساً` و`سابعاً`), `Q8.1` (مصفوفة الوجهة بعد الدخول وضوابط الموبايل) | `Draft` *(تتضمن قرارات `G2` و`Q4`–`Q8` المعتمدة)* |
| `feature-structure-workspace/CAND-001/REVIEW-ARCHIVE-MANIFEST.json` | إنشاء بيان مستقل لأرشيف المراجعة (`17` ملفاً تتضمن `decisions/INDEX.md` مع `15` مرجعاً خارجياً) دون المساس بـ `PACKAGE-MANIFEST.json` | `Draft — Review Manifest` |
| `feature-structure-workspace/CAND-001/platforms/mobile-shared.md` | الأقسام `1`–`4` (الهيكلية، قواعد التصميم، `Background/App Kill` الموحدة) | `Draft — G4 Mobile Separation & Shared Rules Documented` |
| `feature-structure-workspace/CAND-001/platforms/shipper-app.md` | الأقسام `1`–`5` (`ShipperApp/`, `AD-052`, `Shipper Home`) | `Draft — G4 ShipperApp Decisions Documented` |
| `feature-structure-workspace/CAND-001/platforms/driver-app.md` | الأقسام `1`–`5` (`DriverApp/`, `AD-041`, `Focused Multi-Screen Flow`, `Driver Home`, الاستقلالية) | `Draft — G4 DriverApp & Separation Decisions Documented` |
| `feature-structure-workspace/CAND-001/platforms/cross-platform.md` | القسم `4` (اكتمال توثيق `ShipperApp` و`DriverApp` وظيفياً وتحديث التبعيات التقنية لـ `G6`) | `Draft — Partial G4 Decisions Documented` |
| `feature-structure-workspace/CAND-001/DATABASE-DESIGN.md` | *(لم يُعدّل في هذه المهمة)* | `Draft — Ready for Final Owner Review` (`0.5.5`) |
| `feature-structure-workspace/CAND-001/platforms/web.md` | *(لم يُعدّل في هذه المهمة)* | `Draft` |

---

## 4. التعارضات التي تمت تسويتها والتبعيات المفتوحة
- **التعارضات المسوّاة (نتائج مراجعة الاتساق النهائية):**
  1. **تصحيح `Q7.4` (`خامساً` و`سابعاً`):** إزالة اختيار `Shipper`/`Driver` في `Mobile`، وتثبيت تحديد `PrimaryIntent` تلقائياً (`ShipperApp` ← `Shipper`، `DriverApp` ← `Driver`) مع `ClientChannel = Mobile`، وتحديث الوجهة المباشرة إلى `Shipper Home` و`Driver Home` دون تغيير مسار الويب (`ShipperWeb` و`PartnerWeb`).
  2. **تصحيح `Q8.1` (`2. الرحلة الموحدة للتسجيل`):** استبدال العبارة العامة بمصفوفة القنوات الأربع (`ShipperWeb`/`PartnerWeb` ← شاشة الترحيب المعتمدة للويب؛ `ShipperApp` ← `Shipper Home` مباشرةً؛ `DriverApp` ← `Driver Home` مباشرةً)، مع النص الصريح على عدم وجود شاشة توثيق أو ترحيب إلزامية قبل الرئيسية في الموبايل واستمرار `DeviceChallenge` كمتطلب مصادقة أمني.
  3. **تصحيح الإحالات في `Q4.4` (`أولاً`):** إسناد فصل نطاقي الجلسات (`ShipperApp Session Scope` و`DriverApp Session Scope`) إلى `AD-052` حصراً، وإسناد توحيد حساب الشاحن بين `ShipperWeb` و`ShipperApp` إلى `AD-054` دون نسب فصل جلسات `DriverApp` إلى `AD-054`.
  4. **إضافة `REVIEW-ARCHIVE-MANIFEST.json`:** توفير بيان أرشيف مستقل للأرشيف الجديد دون تغيير `PACKAGE-MANIFEST.json` الأصلي.
  5. **نتائج المسح الشامل لبقية الوثائق:** تأكيد خلو `AD-052`، و`MOBILE-APP-SEPARATION-ARCHITECTURE.md`، و`SHIPPER-DRIVER-APP-SEPARATION-ROADMAP.md`، و`mobile-shared.md`، و`shipper-app.md`، و`driver-app.md`، و`cross-platform.md` من أي تعارض مع الهيكلية الفعلية (`ShipperApp / DriverApp / FlutterShared`) أو سياسة `Background`/`App Kill` أو غياب `Heartbeat` أو الانتقال المباشر إلى الصفحة الرئيسية.
  6. **مراجعة الفهرس والمراجع الخارجية (`Review-02`):** استكمال فهرس `AD-048`–`AD-054` في `architecture-decision-records.md`، ومواءمة `AD-052` في `decisions/INDEX.md`، وتوضيح اعتماد ترتيب `Mobile` في `AD-053`، واستكمال `externalReferencesNotIncluded` في `REVIEW-ARCHIVE-MANIFEST.json` بالمسارات الفعلية المتحقق منها.
  7. **التصحيح النهائي للاتساق (`Review-03`):** إزالة الإشارة المفتوحة القديمة في `Q1.1` والإحالة إلى `Q2.4` و`Q4.4` كمرجعين معتمدين، وتحديث نطاقات الجلسات في `Q1.3` (`Web Scope`, `ShipperApp Session Scope`, `DriverApp Session Scope`, `Admin Scope` وفق `AD-052`)، ومواءمة وجهة `Q2.4` (`ShipperApp → Shipper Home` و`DriverApp → Driver Home` وفق `Q4.4`)، وتحديث الصياغة التاريخية لترتيب `OTP` في `AD-053` دون تغيير أي قرار معتمد.
  8. **تجميع الأرشيف النهائي (`Review-04`):** ضم `docs/architecture/decisions/INDEX.md` إلى الأرشيف وإزالته من `externalReferencesNotIncluded` في `REVIEW-ARCHIVE-MANIFEST.json`، وتوضيح صياغة المرحلة `0` في `SHIPPER-DRIVER-APP-SEPARATION-ROADMAP.md` («حسم تفاصيل تنفيذ نطاقي الجلسات المعتمدين في `AD-052` داخل `Identity`»).
- **التبعيات والقرارات المفتوحة للمرحلة التقنية (`G6` وما بعدها):**
  1. آلية `Backend` الآمنة لإغلاق/استبدال محاولة `Mobile` السابقة بعد `App Kill` ضمن `G3-02` و`G3-04` و`1.13`.
  2. تفاصيل تنفيذ فصل `ShipperApp Session Scope` و`DriverApp Session Scope` داخل `Identity`.
  3. التحقق الفعلي من توفر وملكية معرفات التطبيقات (`com.hamoola.shipper` و`com.hamoola.driver`).
  4. تفاصيل إعدادات Firebase وDeep Links والتوقيع وCI/CD.
  5. أي قرار هيكلي لتوزيع حزم `FlutterShared` وضمان توافق إصداراتها، ومصير المحفظة (`hamoola_wallet_shared` مؤجلة).
  6. متطلبات الويب المحالة إلى `G6` (`Refresh`/`History`/`BFCache`/`sessionStorage`، `Heartbeat`، والتأكيد المتأخر لـ `SMS`).

---

## 5. تأكيد نطاق العمل
- **لم يتم تعديل أي كود** في `Flutter` أو `Backend` أو `Web`، ولم تُعدّل قاعدة البيانات أو `Migrations` أو عقود `API` أو قرارات `G2`/`G3`، ولم تُسجل تطبيقات Firebase أو تُنشأ حزم جديدة.


---

## 6. تحديثات التوثيق البصري لشاشات البداية (`G4` — `2026-12-07`)
- **اعتماد حركة شعار `ShipperApp`:** حفظ المرجع الأصلي `design-assets/brand/shipper/hamoola-shipper-splash-approved.gif` (`SHA-256: 27F3C96E5ABB4242CE8274176727A92DF8D1FD00F79D8046C39C48409B4B33F4`) وتوثيقه في `UI-UX-DESIGN.md` وربطه بـ `platforms/shipper-app.md`.
- **اعتماد حركة شعار `DriverApp`:** حفظ المرجع الأصلي `design-assets/brand/driver/hamoola-driver-splash-approved.gif` (`SHA-256: 22EE7E38456EE37255BEFA6A2F1D97F1C032A96877D60A68CE2AC6A07900AE17`) وتوثيقه في قسم `DriverApp Animated Splash Screen — Approved Design` ضمن `UI-UX-DESIGN.md` وربطه بـ `platforms/driver-app.md` دون أي تعديل على كود Flutter أو Backend.
- **اعتماد التصميم البصري لشاشة بداية `ShipperApp`:** حفظ الصورة المرجعية الأصلية `design-assets/brand/shipper/shipper-splash-approved-reference.png` (`1024×1536`، `SHA-256: 527C8435061555A25C35C25AFB9976DC4C4EBA372BB32C91D9D6299899A9229F`)، وتوثيق قسم `ShipperApp Splash Screen — Approved Visual Design` في `UI-UX-DESIGN.md`، وربطه في `platforms/shipper-app.md` مع الفصل بين الخلفية وحركة الشعار دون أي تعديل على كود Flutter.
- **اعتماد التصميم البصري لشاشة بداية `DriverApp`:** حفظ الصورة المرجعية الأصلية `design-assets/brand/driver/DriverApp-Splash-Concept.png` (`1086×1448`، `SHA-256: AF42B85861C6E2B96B87C36E1C1BB5B0426D1308D8E3D9A2C5A78F2C9C662E41`)، واعتماد الخلفية البيضاء والخضراء ومشهد الطريق والقاطرة الاحترافية، وتوثيق قسم `DriverApp Splash Screen — Approved Visual Design` في `UI-UX-DESIGN.md`، والربط مع مرجع حركة الشعار (`hamoola-driver-splash-approved.gif`) و`platforms/driver-app.md` دون أي تعديل على كود Flutter.
- **توثيق مواصفات شاشة تسجيل الدخول لـ `DriverApp` (`Concept`):** إضافة قسم `DriverApp Login Screen — UI/UX Specification` في `UI-UX-DESIGN.md` وربطه في `platforms/driver-app.md` وفق الهوية الخضراء (`#198754`, `#FFC107`, `#FFFFFF`) وترتيب العناصر الثمانية، كتوثيق تصميمي فقط دون إنشاء صورة شاشة أو تعديل كود `Flutter`.


---

## 7. تحديث واعتماد الهوية البصرية الذهبية والفولاذية لتطبيق `DriverApp` (`G4` — `2026-12-07`)
- **استبدال الهوية الخضراء السابقة:** أُلغيت الهوية الخضراء القديمة (`#198754`) من التوثيق التصميمي النشط لتطبيق `DriverApp`، واستُبدلت بالكامل بهوية **`Metallic Gold & Steel Identity`** (`#A87512` Royal Gold، `#E5B443` Bright Gold، `#344B5A` Steel Blue، `#41464D` Soft Charcoal، `#D9DEE3` Metallic Silver، `#FFFFFF` Pure White).
- **تحديث الوثائق:**
  - إضافة قسم `DriverApp — Metallic Gold & Steel Visual Identity` في `UI-UX-DESIGN.md`، وتحديث مواصفات شاشة البداية وحركة الشعار وشاشة تسجيل الدخول لـ `DriverApp` بالهوية الذهبية والفولاذية دون المساس بقواعد `CAND-001` أو `G2`/`G3` أو هوية `ShipperApp` الزرقاء (`#0B5ED7`).
  - تحديث `platforms/driver-app.md` لربطه بالهوية الذهبية والفولاذية الجديدة.
- **الأصول القديمة:** بقي ملفا `hamoola-driver-splash-approved.gif` و`DriverApp-Splash-Concept.png` محفوظَين في مساراتهما كمراجع بصرية قديمة للحركة والتكوين، مع توثيق حاجتهما لإعادة الإخراج بالألوان الذهبية والفولاذية الجديدة.


---

## 8. إنشاء نظام التصميم العام لتطبيق `ShipperApp` (`G4` — `2026-12-07`)
- **إنشاء الوثيقة المرجعية:** `feature-structure-workspace/CAND-001/shipper-app-design-system.md` الخاصة بـ `ShipperApp` فقط (`Hamoola ShipperApp — Blue & Gold Visual Identity`: `#0B5ED7`, `#FFC107`, `#E7F1FF`, `#FFFFFF`).
- **الخطوط والمكونات والشاشات:** توثيق `Cairo` المعتمد حالياً في `AppTypography` ومقاييس `AppDimensions` مع تصنيف `Tajawal`/`Inter` والألوان المحايدة كمقترحات بانتظار الاعتماد، وتوثيق شاشة تسجيل الدخول كأول تطبيق عملي للنظام مع القرار الملزم بعرض رابط `نسيت كلمة المرور؟` نصياً فقط **دون أيقونة مفتاح أو أي أيقونة أخرى**.
- **الربط:** تحديث `UI-UX-DESIGN.md` و`platforms/shipper-app.md` للإحالة إلى `shipper-app-design-system.md` دون تكرار النظام أو تعديل كود `Flutter` أو هوية `DriverApp`.


---

## 9. إنشاء نظام التصميم العام لبوابة `PartnerWeb` (`G4` — `2026-12-07`)
- **إنشاء الوثيقة المرجعية:** `feature-structure-workspace/CAND-001/partner-web-design-system.md` (`Hamoola PartnerWeb — Blue & Gold Design System`: `#1D4ED8`, `#FFC107`, `#E7F1FF`, `#FFFFFF`) مع تعريف البوابة نصياً («بوابة شريك النقل») دون إنشاء شعار مستقل، وتوثيق التخطيط والمكونات الـ 6 وحالاتها الـ 11 ونظام الطباعة (`Cairo`) والعلاقة مع `ShipperWeb` و`WebShared` و`AuthSplitShell`.
- **الربط والتعارضات:** ربط الوثيقة في `UI-UX-DESIGN.md` و`platforms/web.md` (مع توثيق عدم وجود ملف `platforms/partner-web.md`، وعدم إرفاق صورة `PartnerWeb-Home-Dashboard-Concept.png` بعد، وتداخل `#1D4ED8`/`#D92D20` في `WebShared`) دون أي تعديل على كود React/TypeScript أو الأصول أو الصلاحيات.


---

## 10. توحيد هوية ونظام تصميم `ShipperWeb` مع `ShipperApp` (`G4` — `2026-12-07`)
- **إنشاء الوثيقة المرجعية:** `feature-structure-workspace/CAND-001/shipper-web-design-system.md` التي توحّد `ShipperWeb` مع `shipper-app-design-system.md` (`#0B5ED7`, `#FFC107`, `#E7F1FF`, `#FFFFFF`) مع تكييفها لبيئة `React Web` و`AuthSplitShell` وفصل نطاق الـ `Design Tokens` عن `PartnerWeb` (`#1D4ED8`).
- **إزالة السمة الخضراء السابقة `#047857`:** استبدال `#047857` في `platforms/web.md` و`platforms/cross-platform.md` (`§1.16`) دون المساس بالتدفقات الوظيفية أو قواعد `OTP` أو `Backend` أو `PartnerWeb` أو كود `React`.


---

## 11. إنشاء نظام التصميم البصري الشامل لبوابة `AdminWeb` (`2026-12-07`)
- **إنشاء الوثيقة المرجعية:** `feature-structure-workspace/ADMINISTRATION/admin-web-design-system.md` (`Hamoola AdminWeb — Institutional Design System`: `#19324B`, `#34495E`, `#FFC107`, `#F1F5F9`, `#FFFFFF`, `#252B33`) دون إنشاء شعار فرعي جديد.
- **النطاق:** توثيق القواعد البصرية (`Design Tokens`, `Typography`, `Spacing & Layout`, `UI Components` الـ `14`, `Icons`, `Component States` الـ `10`, `Responsive`, `Accessibility`) حصراً دون إدراج أي صفحات أو وظائف أو صلاحيات إدارية أو قرارات `Backend`/`Database`، وربطه بمرجع التصميم العام في `UI-UX-DESIGN.md` مع توضيح أنه خارج نطاق `CAND-001`.


---

## 12. إعادة تنظيم ونقل وتوحيد وثائق `Design Systems` (`2026-12-07`)
- **إنشاء المجلد المركزي والفهرس:** `feature-structure-workspace/DESIGN-SYSTEMS/README.md` وتحته `MOBILE/` (`shipper-app-design-system.md`, `driver-app-design-system.md`) و`WEB/` (`shipper-web-design-system.md`, `partner-web-design-system.md`, `admin-web-design-system.md`).
- **نقل وتوحيد الوثائق:** نقل الوثائق الأربع السابقة وحذف نسخها القديمة من `CAND-001/` و`ADMINISTRATION/` منعاً للتكرار، وإنشاء `driver-app-design-system.md` مستقلاً بالهوية الذهبية والفولاذية (`#A87512`, `#E5B443`, `#344B5A`, `#41464D`, `#D9DEE3`, `#FFFFFF`)، وتوحيد جميع الوثائق الخمس على الهيكل القياسي ذي الـ `13` قسماً.
- **إزالة قرارات الشعارات النهائية:** إزالة أي اعتماد نهائي لشعار أو رمز فرعي أو حركة شعار من وثائق أنظمة التصميم الخمس، مع الإبقاء على أصول `design-assets/` محفوظةً دون حذف كمراجع استكشافية أو قديمة غير معتمدة.
- **تحديث الروابط:** تحديث الإحالات في `UI-UX-DESIGN.md`, `platforms/shipper-app.md`, `platforms/driver-app.md`, `platforms/web.md`, `platforms/cross-platform.md`, و`CAND-001/README.md` دون المساس بالقرارات الوظيفية أو المعمارية أو الكود.

## 13. مواءمة تصميم CAND-001 مع قرار مفاتيح الأقفال G3-02 (2026-12-08)

- توحيد `TECHNICAL-DESIGN.md` مع المرجع الحاكم `DATABASE-DESIGN.md` (`v0.5.5`) باستخدام `SHA-256` لأول 8 بايتات `Big-Endian` لإنتاج مفتاح `bigint` واحد متوافق مع `pg_advisory_xact_lock(bigint)`.
- استبدال معرفات الأقفال الرقمية القديمة `101/102/201/202` بالنطاقات المعتمدة `UM:IDEMPOTENCY` و`UM:BINDING` و`IDN:OTP_PHONE` و`IDN:BINDING`، وتوحيد ترتيب اكتسابها.
- تحديث `IMPLEMENTATION-AND-TESTS.md` و`README.md` لتصحيح مرجع إصدار قاعدة البيانات وحالتها، وإزالة الإشارة القديمة إلى `SHA-256 -> int32`.
- لم يتغير السلوك الوظيفي أو قرار `G3-02`؛ التعديل مواءمة توثيقية للتصميم وخطة التنفيذ مع القرار المعتمد.

---

## 14. مواءمة سلوك الدخول التلقائي مع CAND-002 / S01 (2026-12-08)

- توضيح `Q2.4` بأن ظهور `DeviceChallenge` أو طلب `OTP` أثناء الدخول التلقائي لا يعد فشلاً للمحاولة؛ بل يستكمل المستخدم التحدي ضمن محاولة الدخول نفسها دون إعادة إدخال بيانات الاعتماد.
- حصر الانتقال إلى الدخول اليدوي في حالة فشل التحدي أو انتهائه أو قفله أو تعذر إرساله/التحقق منه أو ثبوت تعذر استكمال المحاولة، مع الحفاظ على الحساب الذي وصل إلى `Completed`.
- هذا التحديث يزيل التباساً تحريرياً بين `Q2.4` والقرار المعتمد في CAND-002 / `S01`، ولا يغير فصل التسجيل عن المصادقة أو ملكية Identity للجلسات والرموز.
