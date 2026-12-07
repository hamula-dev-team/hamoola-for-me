# ملحق تطبيق السائق (`DriverApp`) — `SHARED / CAND-001` (`platforms/driver-app.md`)

| الحقل | القيمة |
|---|---|
| **الحالة** | `Draft — G4 DriverApp & Separation Decisions Documented` *(توثيق قرارات `G4` المعتمدة لتطبيق `DriverApp` ضمن الهيكلية الفعلية `ShipperApp / DriverApp / FlutterShared`)* |
| **المرجع الوظيفي والمشترك** | [الميزة.md](../الميزة.md) (`Q1.1`–`Q8.3`, `G2-01`–`G2-10`) · [driver-app-design-system.md](../../DESIGN-SYSTEMS/MOBILE/driver-app-design-system.md) · [UI-UX-DESIGN.md](../UI-UX-DESIGN.md) · [mobile-shared.md](mobile-shared.md) · [cross-platform.md](cross-platform.md) · [DATABASE-DESIGN.md](../DATABASE-DESIGN.md) (`G3-01`–`G3-06`) · [AD-041, AD-052, AD-054](../../../docs/architecture/decisions/architecture-decision-records.md) |

---

## 1. هوية التطبيق وقناة التسجيل والتسجيل الموحد للسائقين

1. الجذر الفعلي للتطبيق هو **`DriverApp/`**، ويعتمد في المكونات المشتركة على **`FlutterShared/`** فقط دون أي اعتماد على `ShipperApp/`.
2. **`PrimaryIntent = Driver`** (محدد تلقائياً من هوية التطبيق) و**`ClientChannel = Mobile`**؛ والتسجيل للسائق عبر `DriverApp` حصراً (لا يوجد `DriverWeb` ولا تسجيل عبر أي بوابة ويب وفق `Q2.1` و`cross-platform.md` `1.2`, `1.17`).
3. لا تظهر شاشة اختيار نوع الحساب أو بطاقة الشاحن.
4. **التسجيل الموحد للسائقين (`AD-041`):** التسجيل الأساسي في `CAND-001` موحد وبسيط للسائق المستقل (`Independent Driver`) وسائق الشركة (`Company Driver`) معاً دون اختيار نمط العمل أو حقول مركبة أو شركة، ولا يُنشأ تطبيق ثالث لسائق الشركة؛ وتبقى قرارات الانتساب والتوثيق والمركبات (`AD-042`, `DEC-DRV-001`, `AD-043`) في ميزاتها الخاصة خارج `CAND-001`.
5. يملك التطبيق نطاق جلسة مستقلاً (**`DriverApp Session Scope`** وفق `AD-052`) عن `ShipperApp Session Scope` وعن `Web Scope`؛ مع بقاء منع تعدد المحاولات النشطة مرتبطاً برقم الهاتف `E.164` عبر جميع القنوات (`1.13`).

---

## 2. نقطة الدخول وبنية رحلة التسجيل (`Focused Multi-Screen Flow`)

1. **شاشة الدخول (`CAND-002`)** هي نقطة البداية في `DriverApp` وتحتوي على زر واضح **«إنشاء حساب»**، دون شاشة ترحيبية وسيطة ودون اختيار نوع الحساب أو الشاحن؛ وتُوثّق مواصفاتها البصرية وعناصرها الثمانية في قسم `DriverApp Login Screen — UI/UX Specification` ضمن [UI-UX-DESIGN.md](../UI-UX-DESIGN.md) *(بحالة `Concept / Pending Owner Approval`)*.
2. **ترتيب الشاشات المستقلة المتتابعة:** (1) شاشة الدخول $\leftarrow$ (2) شاشة إنشاء الحساب $\leftarrow$ (3) شاشة `OTP` $\leftarrow$ (4) شاشة إنشاء كلمة المرور (`SetPasswordScreen`) $\leftarrow$ (5) إتمام التسجيل والنتيجة النهائية، وفق قواعد التخطيط في [mobile-shared.md](mobile-shared.md) (`2`) مع تخصيص النصوص والهوية بما يناسب السائق.
3. **شاشة البداية وحركة الشعار (`Splash`):** تشمل شاشة البداية: (1) `Android Native Splash` بصورة ثابتة مناسبة، (2) بدء واجهة `Flutter`، (3) عرض حركة الشعار المستقبلية في `Rive` فور اعتمادها بالهوية الذهبية والفولاذية الجديدة (`Metallic Gold & Steel`)، (4) عرض الخلفية والتكوين البصري المعتمد، (5) الانتقال إلى `Auth Gate`، (6) التوجيه إلى تسجيل الدخول أو `Driver Home` حسب حالة الجلسة. المرجع الرسمي للهوية هو [driver-app-design-system.md](../../DESIGN-SYSTEMS/MOBILE/driver-app-design-system.md)، ومرجع تفاصيل شاشات `CAND-001` هو [UI-UX-DESIGN.md](../UI-UX-DESIGN.md).

---

## 3. تفاصيل الشاشات والرجوع ودورة الحياة

تطبق على `DriverApp` القواعد الموحدة الموثقة في [mobile-shared.md](mobile-shared.md) (`2`–`4`) و[cross-platform.md](cross-platform.md) (`1.5`–`1.13`):
- **شاشة إنشاء الحساب:** الاسم الكامل (`Q3.2`)، هاتف `+967` (`Q3.1`)، الشروط والأحكام (`G2-09`)، دون بريد إلكتروني أو كلمة مرور أو مستندات أو رخصة قيادة أو بيانات مركبة/شركة.
- **شاشة `OTP`:** قواعد `Q3.4` ورسائل `1.6` وإجراء **«تغيير رقم الهاتف»** في `PendingVerification` بتأكيد الإلغاء الحرفي.
- **شاشة كلمة المرور (`SetPasswordScreen`):** سياسة `Q3.5`، سلوك الإظهار/الإخفاء، التحقق الفوري وتطابق الحقلين، معالجة `PasswordRejected`، ومنع الرجوع بعد `OTP` (`Android`/`iOS`).
- **الخلفية مقابل `App Kill` و`Heartbeat`:** تطبق السياسة الموحدة في [mobile-shared.md](mobile-shared.md) (`4`) على `DriverApp` (بقاء الدورة في الخلفية، انتهاء إمكانية الاستكمال عند `App Kill` وبدء دورة جديدة عند الفتح التالي قبل بدء `ApplicationUser`، مع استثناء `G2-05`/`Q5.4`/`DEC-EVO-01.4` وعدم تطبيق `Heartbeat`)، والالتزام بـ `G2` و`G3` (`G3-02`, `G3-04`).
- **الرجوع والتنقل، الشبكة وإعادة المحاولة، التحميل والأخطاء:** تطبق القواعد الموحدة في [mobile-shared.md](mobile-shared.md) (`2`–`3`) و[cross-platform.md](cross-platform.md) (`1.10`, `1.15`).

---

## 4. اكتمال التسجيل والنتيجة النهائية (`Q4.4`)

1. إنشاء `ApplicationUser` (`Driver`) و`UserProfile` (`Driver`) ووصول المحاولة إلى `Completed` دون أي ملفات تخصصية أو مستندات أو رخصة أو مركبة ضمن `CAND-001`.
2. **عند نجاح الدخول التلقائي (`CAND-002`):** ينتقل المستخدم مباشرةً إلى **الصفحة الرئيسية لـ `DriverApp`** (`DriverApp → Driver Home`)؛ ولا توجد شاشة توثيق أو ترحيب إلزامية قبل دخول الرئيسية (لا توجيه تلقائي إجباري إلى استكمال التوثيق أو رخصة القيادة أو تسجيل المركبة).
3. **عند تعذر الدخول التلقائي:** تظهر الرسالة الحرفية **«تم إنشاء حسابك بنجاح. يرجى تسجيل الدخول للمتابعة»** مع زر **«تسجيل الدخول»**، وبعد نجاح الدخول اليدوي ينتقل مباشرةً إلى الصفحة الرئيسية لـ `DriverApp`.

---

## 5. الاستقلالية التشغيلية والبنائية لـ `DriverApp`

- **التصميم والتنقل:** `Router` و`Shell` (`DriverMainShell` المستقل دون `MerchantBottomNavBar`) و`Navigation` وشاشات تشغيلية خاصة بالسائق (الرحلات، الطلبات، التعيينات، المركبات، والتتبع)، باسم عرض **«حمولة — السائق»**، ومعرف مستهدف `com.hamoola.driver` (Android & iOS)، و`hamoola-driver://`، وإعدادات Firebase وتوقيع وCI/CD وتخزين محلي معزول مستقلة عن `ShipperApp` ([MOBILE-APP-SEPARATION-ARCHITECTURE.md](../../../docs/architecture/MOBILE-APP-SEPARATION-ARCHITECTURE.md)).
- **شاشة البداية والهوية البصرية:** يعتمد `DriverApp` الهوية الذهبية والفولاذية الجديدة (`Metallic Gold & Steel`: `#A87512`, `#E5B443`, `#344B5A`, `#41464D`, `#D9DEE3`, `#FFFFFF`) بشكل مستقل عن هوية `ShipperApp` الزرقاء (`#0B5ED7`) وفق [driver-app-design-system.md](../../DESIGN-SYSTEMS/MOBILE/driver-app-design-system.md)؛ بينما لا يوجد شعار نهائي معتمد حالياً، وتبقى ملفات `hamoola-driver-splash-approved.gif` و`DriverApp-Splash-Concept.png` مراجع قديمة باللون الأخضر السابق وتحتاج إلى إعادة إخراج.
