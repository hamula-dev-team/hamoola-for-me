# خارطة طريق فصل تطبيق الشاحن عن تطبيق السائق (`SHIPPER-DRIVER-APP-SEPARATION-ROADMAP.md`)

| الحقل | القيمة |
|---|---|
| **الإصدار** | `3.0.0` *(محدّث بمواءمة الهيكلية الفعلية `ShipperApp / DriverApp / FlutterShared` والقرارات المعتمدة)* |
| **الحالة** | `Approved Architecture Alignment — Implementation Pending` |
| **تاريخ الإعداد** | `2026-12-07` |
| **المرجع المعماري التفصيلي** | [MOBILE-APP-SEPARATION-ARCHITECTURE.md](./MOBILE-APP-SEPARATION-ARCHITECTURE.md) |
| **النطاق** | خارطة طريق التنفيذ المستقبلي لفصل التطبيقين وفق الهيكلية الفعلية `ShipperApp/`, `DriverApp/`, `FlutterShared/` |
| **ضابط المرحلة** | وثيقة تخطيط ومعمارية فقط — **لا يُعد تعديل هذه الوثيقة إنجازاً تنفيذياً لأي خطوة برمجية أو بناء أو نشر** |

---

## 1. الهيكلية الفعلية المعتمدة والتوافق المعماري

تعمل التطبيقات مباشرة تحت جذر المشروع `HamoolaProject/`:
- **`ShipperApp/`:** تطبيق Flutter مستقل للشاحن (`PrimaryIntent = Shipper`, `ClientChannel = Mobile`, `ShipperApp Session Scope` مستقل وفق `AD-052`).
- **`DriverApp/`:** تطبيق Flutter مستقل للسائق (`PrimaryIntent = Driver`, `ClientChannel = Mobile`, `DriverApp Session Scope` مستقل وفق `AD-052`)، يخدم نوعي السائقين (`Independent Driver` و`Company Driver`) وفق `AD-041`.
- **`FlutterShared/`:** الجذر الوحيد المشترك للمكونات والخدمات والحزم العامة (`hamoola_auth/`, `hamoola_core/`, `hamoola_design_system/`).
- **`Hamoola-Backend` و`Identity` و`PostgreSQL`:** مشتركة بالكامل دون فصل قواعد البيانات أو عقود `API`.
- **المحفظة (`hamoola_wallet_shared`):** مؤجلة خارج البنية المشتركة المعتمدة لحين دراسة متطلباتها في التطبيقين.

---

## 2. حدود الفصل الوظيفي والواجهة (`To-Be`)

- **في `FlutterShared/`:** خدمات الشبكة و`API Client` والأخطاء والاستجابات، مكونات التصميم العامة ودعم `RTL` والخطوط، التسجيل والمصادقة و`OTP` والتحقق المشترك من المدخلات، وأدوات التخزين المشتركة وظيفياً — دون فرض رحلة تشغيلية واحدة على التطبيقين.
- **في `ShipperApp/` و`DriverApp/` (مستقلة كلياً):** نقاط الدخول، `Router`، `Shell` و`Navigation`، الهوية البصرية والنصوص، التخزين المحلي المعزول، الشاشات التشغيلية، إعدادات البناء والتوقيع والـ CI/CD، تسجيلات Firebase (`Android`/`iOS`)، المعرفات المستهدفة (`com.hamoola.shipper` / `com.hamoola.driver`)، وDeep Links (`hamoola-shipper://` / `hamoola-driver://`).
- **ما بعد `CAND-001` (`Q4.4`):** انتقال مباشر بعد الدخول التلقائي (أو اليدوي عند تعذره) إلى الصفحة الرئيسية لكل تطبيق (`ShipperApp → Shipper Home` و`DriverApp → Driver Home`) دون شاشة توثيق إلزامية تسبق الرئيسية.

---

## 3. مراحل التنفيذ المستقبلي (غير منفذة بعد)

1. **المرحلة 0 — استكمال توثيق المتطلبات وتصميم `G5`/`G6`:** حسم التبعيات التقنية المفتوحة (حسم تفاصيل تنفيذ نطاقي الجلسات المعتمدين في `AD-052` داخل `Identity`، آلية `Backend` لـ `App Kill`، والتحقق من توفر App IDs وتوزيع حزم `FlutterShared`).
2. **المرحلة 1 — تأسيس الاعتماديات المشتركة في `FlutterShared/`:** تثبيت خدمات الشبكة والتصميم والمصادقة المشتركة وربطها بالبنية المستقلة دون إنشاء مسارات `Mobile/apps/` أو `Mobile/packages/`.
3. **المرحلة 2 — بناء رحلة `CAND-001` المستقلة في `DriverApp/` و`ShipperApp/`:** تنفيذ `Focused Multi-Screen Flow`، و`PrimaryIntent` التلقائي، وعزل التخزين المحلي، ومنع الاعتماد المتبادل.
4. **المرحلة 3 — تهيئة البناء والتوقيع والإشعارات والروابط العميقة:** إعداد Keystores، Provisioning Profiles، Firebase (`Android`/`iOS`)، Deep Links، وCI/CD منفصلة لكل تطبيق.
5. **المرحلة 4 — الاختبار المستقل والنشر:** اختبارات معزولة لكل تطبيق وإصدار `AAB`/`IPA` منفصلة دون اقتران في جدول الإطلاق.
