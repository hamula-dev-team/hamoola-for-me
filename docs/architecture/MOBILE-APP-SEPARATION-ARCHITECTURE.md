# التصميم المعماري لفصل تطبيق الشاحن عن تطبيق السائق (`MOBILE-APP-SEPARATION-ARCHITECTURE.md`)

| الحقل | القيمة |
|---|---|
| **الإصدار** | `2.0.0` *(محدّث باعتماد الهيكلية الفعلية `ShipperApp / DriverApp / FlutterShared` وفصل نطاقي الجلسات `AD-052`)* |
| **الحالة** | `Approved — Architectural & Functional Baseline (Technical Details Open in G6)` |
| **تاريخ الإعداد** | `2026-12-07` |
| **النطاق** | المرجع المعماري الرئيسي لفصل تطبيقَي `Flutter` المستقلين `ShipperApp` و`DriverApp` مع الجذر المشترك `FlutterShared` مباشرةً تحت `HamoolaProject/` |
| **الوثائق المرتبطة** | [SHIPPER-DRIVER-APP-SEPARATION-ROADMAP.md](./SHIPPER-DRIVER-APP-SEPARATION-ROADMAP.md) · [APPLICATION-ECOSYSTEM-STRATEGY.md](./APPLICATION-ECOSYSTEM-STRATEGY.md) · [FEATURE-DOCUMENTATION-STANDARD.md](../../features/FEATURE-DOCUMENTATION-STANDARD.md) · [FEATURE-PLATFORM-MATRIX.md](../../features/FEATURE-PLATFORM-MATRIX.md) · [AD-041..054](./decisions/architecture-decision-records.md) |

---

## 0. الهيكلية الفعلية والمعمارية المعتمدة (`Two Independent Flutter Apps + Shared Flutter Root`)

تُعتمد الهيكلية الفعلية لمستودع المشروع تحت `HamoolaProject/` مباشرةً (دون مجلد رئيسي باسم `Mobile/` أو `apps/` أو `packages/`، ودون إعادة تسمية أو نقل أي مجلد قائم):

```text
HamoolaProject/
│
├── ShipperApp/       # جذر تطبيق Flutter المستقل الخاص بالشاحن
├── DriverApp/        # جذر تطبيق Flutter المستقل الخاص بالسائق
└── FlutterShared/    # جذر المكونات والحزم والخدمات المشتركة بين التطبيقين
```

- **الحزم الفعلية الموثقة حالياً داخل `FlutterShared/`:**
  - `FlutterShared/hamoola_auth/`
  - `FlutterShared/hamoola_core/`
  - `FlutterShared/hamoola_design_system/`
- **توضيح المسؤوليات المنطقية:**
  - تغطي `FlutterShared` خدمات الشبكة و`API Client` والأخطاء والاستجابات، ومكونات التصميم العامة ودعم `RTL` والخطوط، والتسجيل والمصادقة و`OTP` والتحقق المشترك من المدخلات، وأدوات التخزين الآمن والمحلي المشتركة وظيفياً (التي قد تُنظَّم منطقياً تحت مسؤوليات مثل `hamoola_core`, `hamoola_design_system`, `hamoola_auth`, وأدوات التخزين المشتركة، دون افتراض وجود مجلد منفصل باسم `hamoola_storage` ما لم يُقر لاحقاً).
  - **المحفظة (`hamoola_wallet_shared`):** لا تُدرج ضمن البنية المشتركة المعتمدة الآن؛ ويبقى تحديد مشاركة المحفظة أو تخصيصها لكل تطبيق مؤجلاً لحين مراجعة متطلباتها في التطبيقين.

---

## 1. التصنيف المعتمد للتطبيقات وأنواع السائقين (`Approved Classification`)

1. **تطبيقان اثنان فقط في `Flutter` (ولا يوجد تطبيق ثالث أو هيكلية `Flavors` بديلة):**
   - **`ShipperApp` (`PrimaryIntent = Shipper`):** يخدم الشاحن الموحد (`AD-051`, `AD-054`).
   - **`DriverApp` (`PrimaryIntent = Driver`):** يخدم جميع السائقين على الهاتف (`AD-041`).
   - **`TransportPartner`:** يبقى حصراً ضمن بوابة الويب `PartnerWeb` (`AD-051`).
2. **السائق المستقل وسائق الشركة (`AD-041`):**
   - يستخدم جميع السائقين `DriverApp` نفسه، بتسجيل أساسي موحد داخل `CAND-001` دون حقول مركبة أو شركة أو اختيار نمط العمل (`Independent Driver` مقابل `Company Driver`)؛ وتبقى قرارات الانتساب والتوثيق والمركبات (`AD-042`, `DEC-DRV-001`, `AD-043`) في ميزاتها الخاصة خارج `CAND-001`.

---

## 2. قواعد الاستقلال الكامل بين `ShipperApp` و`DriverApp`

1. **استقلال التطبيقات:** كل من `ShipperApp` و`DriverApp` تطبيق مستقل قابل للبناء والتوقيع والإصدار والنشر دون توقف إصدار أحدهما على الآخر.
2. **استقلال التنقل والواجهات:** لكل تطبيق نقطة دخول مستقلة، و`Router` مستقل، و`Shell` و`Navigation` مستقلان، وشاشات تشغيلية مستقلة (الشاحن: الحمولات والطلبات والعروض والتتبع؛ السائق: الرحلات والطلبات والتعيينات والمركبات والتتبع)، وهوية بصرية ونصوص خاصة به.
3. **منع الاعتماد المتبادل:** لا يعتمد أي تطبيق على المجلد الداخلي للتطبيق الآخر؛ ويكون الاعتماد المشترك على `FlutterShared` فقط دون أن تفرض `FlutterShared` رحلة تشغيلية واحدة على التطبيقين.
4. **استقلال الجلسات (`AD-052`):**
   - `ShipperApp Session Scope` مستقل عن `DriverApp Session Scope`، وكلاهما مستقل عن `Web Scope` و`Admin Scope`.
   - تسجيل الدخول أو الخروج في أحد التطبيقين لا ينهي جلسة التطبيق الآخر ولا يؤثر على `ShipperWeb` أو `PartnerWeb`.
   - تبقى قيمة `ClientChannel = Mobile` مشتركة بين التطبيقين دون تغييرها.
5. **استقلال التخزين المحلي:** لكل تطبيق قاعدة بيانات محلية منفصلة، وتفضيلات ومسودات مستقلة، ومساحة `Secure Storage` ورموز جلسة وإعدادات إشعارات معزولة (مع التمييز الصريح بين دورة التسجيل غير المكتملة وجلسة الدخول المكتملة؛ إذ إن `App Kill` أثناء التسجيل لا يحذف جلسة دخول مكتملة).

---

## 3. خطة الاستقلال التقني والبناء والنشر (`Target Configuration`)

| المحور | `ShipperApp` | `DriverApp` |
|---|---|---|
| **الاسم المعروض** | حمولة — الشاحن | حمولة — السائق |
| **Android `applicationId` *(مستهدف مبدئياً)*** | `com.hamoola.shipper` | `com.hamoola.driver` |
| **iOS `Bundle ID` *(مستهدف مبدئياً)*** | `com.hamoola.shipper` | `com.hamoola.driver` |
| **الانتقال والتنفيذ** | إعدادات بناء Android/iOS، وتوقيع Release، وCI/CD، وإصدارات (`AAB`/`IPA`)، وصفحة متجر، وسياسة خصوصية مستقلة | إعدادات بناء Android/iOS، وتوقيع Release، وCI/CD، وإصدارات (`AAB`/`IPA`)، وصفحة متجر، وسياسة خصوصية مستقلة |
| **Firebase والإشعارات** | تسجيل مستقل لـ `Shipper Android` و`Shipper iOS` مع توجيه مستقل للإشعارات (حتى عند اشتراك البيئة في Firebase Project واحد) | تسجيل مستقل لـ `Driver Android` و`Driver iOS` مع توجيه مستقل للإشعارات دون خلط مع الشاحن |
| **Deep Links *(مستهدفة)*** | `hamoola-shipper://` + App/Universal Links مستقلة عند اعتماد النطاقات | `hamoola-driver://` + App/Universal Links مستقلة عند اعتماد النطاقات |
| **الصلاحيات (مبدأ أقل صلاحية)** | الإنترنت، والكاميرا/الصور/الملفات عند الحاجة، والموقع لوظيفة شاحن معتمدة؛ **دون** صلاحية قراءة جميع SMS و**دون** تتبع موقع بالخلفية عند التسجيل | الإنترنت، والكاميرا/الصور/الملفات عند الحاجة، والموقع لوظائف السائق؛ **دون** صلاحية قراءة جميع SMS و**دون** تتبع موقع بالخلفية افتراضياً عند التسجيل |

---

## 4. العلاقة مع `Backend` و`Identity` و`PostgreSQL` والتبعيات المفتوحة

- **البنية الخلفية المشتركة:** `Hamoola-Backend` واحد، `Identity` واحدة، `PostgreSQL` واحدة (`UserProfile` من نوع `Shipper` أو `Driver`)، وقناة `ClientChannel = Mobile`، مع التزام `CAND-001` الكامل بقواعد `G2` و`G3` ومنع تعدد المحاولات النشطة (`1.13`).
- **تبعيات تقنية مفتوحة (تُحسم في المرحلة التقنية المناسبة دون تعديل `G2`/`G3`):**
  1. تفاصيل تنفيذ فصل نطاقي جلسات `ShipperApp` و`DriverApp` داخل `Identity`.
  2. آلية `Backend` الآمنة لإغلاق واستبدال محاولة `Mobile` السابقة بعد `App Kill`.
  3. التحقق الفعلي من توفر وملكية المعرفات `com.hamoola.shipper` و`com.hamoola.driver` قبل النشر.
  4. تفاصيل إعدادات Firebase وDeep Links والتوقيع وCI/CD.
  5. أي قرار هيكلي مستقبلي لتوزيع الحزم داخل `FlutterShared` وضمان توافق إصدارات الحزم مع استقلال إصدار التطبيقين.
