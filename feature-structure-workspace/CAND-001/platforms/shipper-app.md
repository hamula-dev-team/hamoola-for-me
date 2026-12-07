# ملحق تطبيق الشاحن (`ShipperApp`) — `SHARED / CAND-001` (`platforms/shipper-app.md`)

| الحقل | القيمة |
|---|---|
| **الحالة** | `Draft — G4 ShipperApp Decisions Documented` *(توثيق قرارات `G4` المعتمدة لتطبيق `ShipperApp` ضمن الهيكلية الفعلية `ShipperApp / DriverApp / FlutterShared`)* |
| **المرجع الوظيفي والمشترك** | [الميزة.md](../الميزة.md) (`Q1.1`–`Q8.3`, `G2-01`–`G2-10`) · [shipper-app-design-system.md](../../DESIGN-SYSTEMS/MOBILE/shipper-app-design-system.md) · [UI-UX-DESIGN.md](../UI-UX-DESIGN.md) · [mobile-shared.md](mobile-shared.md) · [cross-platform.md](cross-platform.md) · [DATABASE-DESIGN.md](../DATABASE-DESIGN.md) (`G3-01`–`G3-06`) · [AD-052 & AD-054](../../../docs/architecture/decisions/architecture-decision-records.md) |

---

## 1. هوية التطبيق وقناة التسجيل ونطاق الجلسة

1. الجذر الفعلي للتطبيق هو **`ShipperApp/`**، ويعتمد في المكونات المشتركة على **`FlutterShared/`** فقط دون أي اعتماد على `DriverApp/`.
2. **`PrimaryIntent = Shipper`** (محدد تلقائياً من هوية التطبيق) و**`ClientChannel = Mobile`**؛ ولا تظهر شاشة اختيار نوع الحساب أو بطاقة السائق.
3. يكون حساب الشاحن واحداً موحداً بين `ShipperWeb` و`ShipperApp` (`AD-054`)، ولا يُنشأ حساب ثانٍ عند الانتقال بينهما.
4. يملك التطبيق نطاق جلسة مستقلاً (**`ShipperApp Session Scope`** وفق `AD-052`) عن `DriverApp Session Scope` وعن `Web Scope`؛ مع بقاء منع تعدد المحاولات النشطة مرتبطاً برقم الهاتف `E.164` عبر جميع القنوات (`1.13`).

---

## 2. نقطة الدخول وبنية رحلة التسجيل (`Focused Multi-Screen Flow`)

1. **شاشة الدخول (`CAND-002`)** هي نقطة البداية في `ShipperApp` وتحتوي على زر واضح **«إنشاء حساب»**، دون شاشة ترحيبية وسيطة ودون اختيار نوع الحساب أو السائق.
2. **ترتيب الشاشات المستقلة المتتابعة:** (1) شاشة الدخول $\leftarrow$ (2) شاشة إنشاء الحساب $\leftarrow$ (3) شاشة `OTP` $\leftarrow$ (4) شاشة إنشاء كلمة المرور (`SetPasswordScreen`) $\leftarrow$ (5) إتمام التسجيل والنتيجة النهائية، وفق قواعد التخطيط في [mobile-shared.md](mobile-shared.md) (`2`).
3. **شاشة البداية وحركة الشعار (`Splash`):** يُعرض `Android Native Splash` الثابت أولاً، ثم تبدأ حركة شعار `Rive` بعد إقلاع `Flutter` **مرة واحدة فقط** عند بدء التطبيق الجديد بالتوازي مع فحص الجلسة، ثم الانتقال إلى `Auth Gate` فالوجهة المناسبة (تسجيل الدخول أو الرئيسية). المرجع البصري الوحيد للتفاصيل هو [UI-UX-DESIGN.md](../UI-UX-DESIGN.md) في قسمَي `Approved ShipperApp Animated Logo` *(لحركة الشعار)* و`ShipperApp Splash Screen — Approved Visual Design` *(لتصميم خلفية شاشة البداية وتكوينها المفصول عن الحركة عند التنفيذ)*.

---

## 3. تفاصيل الشاشات والرجوع ودورة الحياة

تطبق على `ShipperApp` جميع القواعد المشتركة الموثقة في [mobile-shared.md](mobile-shared.md) (`2`–`4`) و[cross-platform.md](cross-platform.md) (`1.5`–`1.13`):
- **شاشة إنشاء الحساب:** الاسم الكامل (`Q3.2`)، هاتف `+967` (`Q3.1`)، الشروط والأحكام (`G2-09`)، دون بريد إلكتروني أو كلمة مرور أو مستندات.
- **شاشة `OTP`:** قواعد `Q3.4` ورسائل `1.6` وإجراء **«تغيير رقم الهاتف»** في `PendingVerification` بتأكيد الإلغاء الحرفي.
- **شاشة كلمة المرور (`SetPasswordScreen`):** سياسة `Q3.5`، سلوك الإظهار/الإخفاء، التحقق الفوري وتطابق الحقلين، معالجة `PasswordRejected`، ومنع الرجوع بعد `OTP` (`Android`/`iOS`).
- **الخلفية مقابل `App Kill` و`Heartbeat`:** سياسة [mobile-shared.md](mobile-shared.md) (`4`) مع استثناء `G2-05`/`Q5.4`/`DEC-EVO-01.4` وعدم تطبيق `Heartbeat`.
- **الرجوع والتنقل، الشبكة وإعادة المحاولة، التحميل والأخطاء:** تطبق جداول وقواعد [mobile-shared.md](mobile-shared.md) (`2`–`3`) و[cross-platform.md](cross-platform.md) (`1.10`, `1.15`).

---

## 4. اكتمال التسجيل والنتيجة النهائية (`Q4.4`)

1. إنشاء `ApplicationUser` (`Shipper`) و`UserProfile` (`Shipper`) ووصول المحاولة إلى `Completed` دون أي ملفات تخصصية أو مستندات ضمن `CAND-001`.
2. **عند نجاح الدخول التلقائي (`CAND-002`):** ينتقل المستخدم مباشرةً إلى **الصفحة الرئيسية لـ `ShipperApp`** (`ShipperApp → Shipper Home`)؛ ولا توجد شاشة إلزامية لاستكمال التوثيق (`CAND-005` وغيرها) قبل دخول الرئيسية.
3. **عند تعذر الدخول التلقائي:** تظهر الرسالة الحرفية **«تم إنشاء حسابك بنجاح. يرجى تسجيل الدخول للمتابعة»** مع زر **«تسجيل الدخول»**، وبعد نجاح الدخول اليدوي ينتقل مباشرةً إلى الصفحة الرئيسية لـ `ShipperApp`.

---

## 5. الاستقلالية التشغيلية والبنائية لـ `ShipperApp`

- **التصميم والتنقل:** `Router` و`Shell` و`Navigation` وشاشات تشغيلية خاصة بالشاحن (الحمولات والطلبات والعروض والتتبع) وفق نظام التصميم الموحد في [shipper-app-design-system.md](../../DESIGN-SYSTEMS/MOBILE/shipper-app-design-system.md) (`Hamoola ShipperApp — Blue & Gold Design System`)، باسم عرض **«حمولة — الشاحن»**، ومعرف مستهدف `com.hamoola.shipper` (Android & iOS)، و`hamoola-shipper://`، وإعدادات Firebase وتوقيع وCI/CD وتخزين محلي معزول مستقلة عن `DriverApp` (`MOBILE-APP-SEPARATION-ARCHITECTURE.md`).
