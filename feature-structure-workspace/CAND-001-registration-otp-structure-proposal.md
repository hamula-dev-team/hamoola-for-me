# مقترح هيكلية توثيق الميزة المرشحة: تسجيل الحساب والتحقق من رقم الهاتف (`CAND-001`)

> **تنبيه الحوكمة:** هذا الملف مسودة دراسة واقتراح لهيكلية التوثيق داخل مساحة العمل المؤقتة `feature-structure-workspace/` فقط، وليس توثيقاً رسمياً للميزة ولا يمنح معرف `FEAT-*` ولا يحسم أي سؤال وظيفي مفتوح.

---

## 1. ملخص نتائج فحص المصادر والقرارات والكود

### أ) ما هو معتمد في القرارات
- **نموذج الحسابات الأساسي (`AD-047`, `AD-051`):** القيم الثلاث المعتمدة لـ `PrimaryIntent` هي `Shipper` (شاحن)، `Driver` (سائق)، `TransportPartner` (شريك نقل)، وتُحفظ في `UserProfile.AccountType` ولا تتغير لاحقاً.
- **قنوات التطبيقات (`AD-051`, `DEC-EVO-01.5`):** `Shipper -> Mobile + WebPlatform`، `Driver -> Mobile` فقط، `TransportPartner -> PartnerWeb` فقط. `MainWeb` بوابة توجيه ونقطة دخول وليست `PrimaryIntent` أو `ClientChannel`، و`AdminWeb` ليست قناة تسجيل عام.
- **ملكية الميزة وتوزيع المسؤوليات (`AD-053`):** `User Management` هو الموديول المالك لدورة التسجيل (`RegistrationProcess` وإنشاء `UserProfile` المجرد)، و`Identity` موديول مساند يملك `ApplicationUser` و`OTP` و`VerificationProof` وكلمة المرور عبر `IIdentityRegistrationOtp` و`IIdentityAccountProvisioning`.
- **التدفق الوظيفي الموحد (`AD-053`):** `PrimaryIntent` ← البيانات الأولية (الاسم، الهاتف، الشروط) ← إرسال `OTP` ← التحقق من `OTP` ← إعداد كلمة المرور وتأكيدها ← إتمام التسجيل.
- **عزل الإنشاء والاستئناف (`DEC-EVO-01.1`, `DEC-EVO-01.3`, `DEC-EVO-01.4`, `DEC-EVO-01.6`):** إزالة `ProfileType`، عدم إنشاء صفوف تخصصية تلقائياً عند التسجيل (`AddSpecializedProfile`)، استئناف إنشاء `UserProfile` عند `IdentityUserId != null` دون تكرار `AspNetUser`، ومنع الإنشاء التلقائي لـ `UserProfile` في خدمة التخزين.
- **تخزين `OTP` (`SMS-OTP-01`):** تخزين مشترك ذري عبر نسخ Backend في PostgreSQL.

### ب) ما هو موجود فعلياً في الكود (`As-Is`)
- **Backend (`RegistrationApiEndpoints.cs`, `RegistrationContracts.cs`, `StartRegistrationService.cs`, `CompleteRegistrationService.cs`, `PostgreSqlUserProfileCreationService.cs`):**
  - مسارات `/api/user-management/account-types` و`/api/user-management/registrations/*` (`phone/validate`, `POST /`, `/{id}/otp/verify`, `/{id}/otp/resend`, `/{id}/complete`, `GET /{id}`, `POST /recover`) موجودة وتعمل على **6 قيم قديمة** (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `Driver`, `TransportOffice`, `TransportCompany`) و`ProfileType` و`AddSpecializedProfile` و`CompanyWeb`/`OfficeWeb`.
  - `CompleteRegistrationService.CompleteAsync` ما زال يرفض الاستئناف عند `IdentityUserId != null` (`L47-50`).
- **التطبيقات (`WebShared`, `MainWeb`, `ShipperWeb`, `PartnerWeb`, `Mobile`):**
  - `MainWeb`, `ShipperWeb`, `PartnerWeb` ترسل `clientChannel: 'WebPortal'` غير المعرّف في `ClientChannel.cs`، وتعمل افتراضياً بوضع `mock`.
  - `MainWeb` يعرض `'Shipper' | 'TransportPartner'`؛ `ShipperWeb` يثبّت `CompanyMerchant`؛ `PartnerWeb` يثبّت `TransportOffice`.
  - `Mobile` (`register_screen.dart`) يعرض `client | driver | merchant` ويجمع **كلمة المرور قبل `OTP`** خلافاً للتدفق الموحد (`AD-053`).

### ج) المسائل المفتوحة أو غير المحسومة
- **إجراء استئناف/استرداد التسجيل غير المكتمل (`POST /registrations/recover`) ومهلة `RegistrationAccessToken` / `IdempotencyRetention`:** موجود في الكود (`30 دقيقة` / `24 ساعة`) لكنه يحتاج تأكيداً وظيفياً هل هو معتمد بنفس المدد.
- **إصدار الشروط والأحكام (`TermsVersion`) وآلية إقرارها (`local-test-v1` في Mobile vs `'2026.1'` في MainWeb):** غير موحد وظيفياً.
- **تفاصيل مزود `SMS-OTP-01` التجاري للإنتاج** (مفتوح).
- **بعض رسائل وحالات الأخطاء التفصيلية عند `PhoneNumberAlreadyRegistered` في `phone/validate` مقابل `startRegistration`** (هل يُسمح بفحص التوفر قبل `OTP` أم يُعد كشفاً للأرقام؟ يحتاج حسماً وظيفياً).

---

## 2. طبيعة الميزة وحدودها الأولية

- **الوظيفة الأساسية:** التحقق من ملكية رقم الهاتف اليمني، تسجيل نية البداية (`PrimaryIntent`)، إنشاء حساب دخول بشري واحد (`AspNetUser`) بكلمة مرور، وإنشاء ملف بشري أساسي واحد (`UserProfile`) قابل للاستئناف دون تكرار أو إنشاء ملفات تخصصية.
- **نقطة البداية:** فتح شاشة التسجيل (أو اختيار البداية من `MainWeb` / `ShipperWeb` / `PartnerWeb` / `Mobile`).
- **نقطة النهاية:** إتمام التسجيل بنجاح (`RegistrationProcess.Status = Completed`) ووجود `AspNetUser` + `UserProfile` واحد؛ وتنتهي هنا قبل **تسجيل الدخول التلقائي أو اليدوي** (`CAND-002`) وقبل **توثيق الهوية الشخصية KYC** (`CAND-005`).
- **ما يبقى خارج الميزة كميزات مستقلة:** تسجيل الدخول والجلسات (`CAND-002`)، استعادة كلمة المرور (`CAND-003`)، استعادة الحساب المفقود (`CAND-004`)، مسودة الهوية الشخصية و`KYC` (`CAND-005`)، وتأسيس ملفات السائق أو التاجر أو شريك النقل.
- **التعقيدات الخاصة بهذه الميزة:**
  1. **تعاون موديولين (`User Management` مالك + `Identity` مساند)** عبر عقود `BuildingBlocks` دون تداخل جداول.
  2. **آلة حالات ومعالجة أعطال جزئية (`Idempotency`, `VerificationProof`, `Retry`, `IdentityUserId != null`)**.
  3. **تعدد قنوات وتطبيقات الإدخال (`Mobile`, `ShipperWeb`, `PartnerWeb`, `MainWeb`)** مع تفاوتها الحالي عن النموذج المستهدف.

---

## 3. المصادر والقرارات المرجعية

- [architecture-decision-records.md](../docs/architecture/decisions/architecture-decision-records.md) (`AD-022`, `AD-047`, `AD-051`, `AD-052`, `AD-053`, `AD-054`)
- [INDEX.md](../docs/architecture/decisions/INDEX.md) (`SMS-OTP-01`, `DEC-USER-001`)
- [database-evolution-decision-log.md](../docs/architecture/database/database-evolution-decision-log.md) (`DEC-EVO-01.1`..`DEC-EVO-01.6`)
- [01-identity-primary-intent.md](../docs/architecture/database/01-identity-primary-intent.md)
- [identity-module-reference.md](../docs/architecture/decisions/identity-module-reference.md)
- [RegistrationApiEndpoints.cs](../Hamoola-Backend/Backend/Modules/UserManagement/APIs/Endpoints/RegistrationApiEndpoints.cs) و[RegistrationContracts.cs](../Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Registration/RegistrationContracts.cs) و[StartRegistrationService.cs](../Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Registration/StartRegistrationService.cs) و[CompleteRegistrationService.cs](../Hamoola-Backend/Backend/Modules/UserManagement/Application/Features/Registration/CompleteRegistrationService.cs)

---

## 4. هيكلية التوثيق المقترحة ومبرراتها

### القرار المقترح: **ملف واحد متماسك (`الميزة.md`) مخصص لطبيعة `CAND-001`**
- **المبرر:** وفق `قواعد-توثيق-الميزات.md` (*كل Feature لها ملف رئيسي واحد*)، فإن توزيع `CAND-001` على عدة ملفات (مثل 01–08) سيشتت آلة حالات التسجيل (`RegistrationProcess`) ويفصل تدفق `OTP` عن خطوة `Complete` وعن مصفوفة القنوات، ما يرفع خطر التناقض. في المقابل، لأن `CAND-001` تحتوي فجوات كبيرة بين `As-Is` و`To-Be` في 4 تطبيقات، يمكن استخدام **ملف واحد منظم في 4 مراحل اعتماد متدرجة** (أو إخراج جدول الفجوات البرمجية الضخم فقط إلى ملحق اختياري لاحقاً إذا تجاوز حجم التقرير الحد المريح للقراءة).

### الأقسام المقترحة داخل `الميزة.md` (ومعالم الاعتماد المرحلي)

| الترتيب | القسم المقترح | الهدف منه ومحتواه | الأسئلة التي يجب أن يجيب عنها | بوابة الاعتماد |
| :-: | :--- | :--- | :--- | :---: |
| **1** | **بطاقة الهوية والحدود (`Identity & Boundaries`)** | الاسم، المعرف، الموديول المالك (`User Management`)، المساند (`Identity`)، الغرض، ما يدخل وما يخرج، الأطراف | ما نقطة البداية والنهاية الدقيقة؟ وما الميزات التي تبقى خارجها؟ | **المرحلة 1 (يجب اعتمادها أولاً)** |
| **2** | **مصفوفة القنوات والتوجيه (`Channels & PrimaryIntent`)** | ربط `Shipper`/`Driver`/`TransportPartner` بـ `Mobile`/`WebPlatform`/`PartnerWeb`، ودور `MainWeb` ومنع `AdminWeb` | كيف يُمرَّر `ClientChannel` من كل تطبيق؟ وما سلوك `MainWeb` عند التوجيه؟ | **المرحلة 1 (يجب اعتمادها أولاً)** |
| **3** | **التدفق الموحد وآلة الحالات (`Unified Flow & State Machine`)** | الخطوات الـ 6 المعتمدة (`AD-053`)، حالات `RegistrationProcess`، التحقق من `OTP`، وإعداد كلمة المرور | ماذا يحدث عند انتهاء `OTP` أو `VerificationProof` أو `RegistrationAccessToken`؟ وهل يُفحص الهاتف قبل `Start`؟ | **المرحلة 2 (تعتمد قبل العقود)** |
| **4** | **الاستثناءات، التزامن، والاسترداد (`Recovery & Idempotency`)** | `IdempotencyKey`، قفل التزامن، فشل إنشاء `UserProfile` بعد `AspNetUser` (`DEC-EVO-01.4`)، واستئناف التسجيل | ما هي مدة الاحتفاظ بـ `Idempotency`؟ وهل يُعتمد `/recover`؟ وما قواعد `RateLimit`؟ | **المرحلة 2 (تعتمد قبل العقود)** |
| **5** | **البيانات، الملكية، وعقود التكامل (`Data & Contracts`)** | ملكية `UserManagement` vs `Identity`، `IIdentityRegistrationOtp`، `IIdentityAccountProvisioning`، `DEC-EVO-01.3` | كيف تُمنع التعديلات المباشرة عبر المخططات؟ وما الحقول المحفوظة في كل جدول؟ | **المرحلة 3** |
| **6** | **عقود HTTP وسلوك الواجهات (`API & Client Flows`)** | مسارات `RegistrationApiEndpoints`، خريطة شاشات `Mobile`, `MainWeb`, `ShipperWeb`, `PartnerWeb` | كيف تتوحد الشاشات مع الإبقاء على مرونة التصميم بين Flutter وReact؟ وما هي خريطة أخطاء `RegistrationFailure`؟ | **المرحلة 3** |
| **7** | **معايير القبول وسيناريوهات الاختبار (`Acceptance & Tests`)** | معايير قابلة للقياس، اختبارات Unit وIntegration وE2E لكل قناة وحالة فشل | كيف نثبت تحقق `DEC-EVO-01.1..01.6` و`AD-051..054` فعلياً؟ | **المرحلة 4** |
| **8** | **خريطة التنفيذ والفجوات الحالية (`As-Is Gaps & Code Map`)** | ربط الملفات الحالية والفجوات الموثقة التي ستُعالج في التنفيذ، والمراجع | ما هي الملفات المتأثرة في Backend والتطبيقات الـ 4 دون كسر التوافق؟ | **المرحلة 4** |

### ما يُوثَّق بالإشارة فقط (دون تكرار)
- نصوص `AD-047`, `AD-051..054`, `DEC-EVO-01.1..01.6`, `DEC-USER-001`, `SMS-OTP-01` (تُذكر معرفاتها وروابطها في `docs/architecture/` فقط).
- تفاصيل سياسة الجلسات والأجهزة الموثوقة بعد التسجيل (تتبع `CAND-002`).

### أقسام من القالب العام لا تحتاجها `CAND-001` (مع السبب)
- **الإشعارات الناتجة (`Communication`):** لا تصدر إشعارات `In-App` عبر `Hamoola.Communication` في مرحلة ما قبل وجود حساب دخول مكتمل؛ و`OTP` جزء من `Identity` وليس مركز الإشعارات (`AD-053`).
- **واجهات `AdminWeb`:** ليست قناة تسجيل عام (`DEC-EVO-01.5`, `AD-051`).
- **حوكمة الممثل المفوض والمنشآت والسائق والمركبات:** خارج نطاق التسجيل المجرد (`DEC-EVO-01.3`).

---

## 5. البدائل التي تستحق النقاش
- **البديل الوحيد المطروح:** فصل القسم (8) (**خريطة التنفيذ والفجوات الحالية**) في ملف ملحق واحد (`خريطة-التنفيذ-والفجوات.md`) بجانب `الميزة.md` إذا رغبتم في إبقاء `الميزة.md` نظيفةً كمرجع وظيفي دائم خالٍ من تتبع فجوات `As-Is` المرحلية التي ستُزال بعد التنفيذ.

---

## 6. النقاط التي تحتاج حسماً من صاحب المنتج قبل كتابة المواصفة الرسمية
1. **تأكيد اعتماد هيكلية الملف الواحد (`الميزة.md` بالأقسام الثمانية المخصصة أعلاه) أم تفضيل فصل ملحق فجوات التنفيذ.**
2. **نقطة فحص رقم الهاتف (`phone/validate`) واسترداد التسجيل (`/recover`):** هل يستمر فحص توفر الرقم قبل `OTP` أم يُقيد لمنع كشف الأرقام المسجلة؟ وهل تبقى مهلتا `30 دقيقة` للـ `RegistrationAccessToken` و`24 ساعة` للـ `IdempotencyRetention` معتمدتين؟
3. **سياسة `TermsVersion`:** ما هي الآلية المعتمدة لتحديد رقم نسخة الشروط والأحكام بين التطبيقات؟
4. **السلوك بعد إتمام التسجيل (`Post-Registration`):** هل ينشئ `complete` جلسة دخول تلقائية مباشرة أم يوجه المستخدم إلى تسجيل الدخول (`CAND-002`)؟ *(الكود الحالي في `CompleteRegistrationResponse` لا يصدر Tokens!)*.

> **تحديث حالة مرحلة التحليل (`2026-12-06`):** اكتملت جميع قرارات التحليل والتوثيق الوظيفي (`Q1.1`–`Q8.3`) واعتُمدت بالكامل في [الميزة.md](./CAND-001/الميزة.md)، بما في ذلك حسم المسائل المفتوحة أعلاه واستبعاد استعادة جلسة التسجيل المنتهية ومساري `/registrations/recover` و`/access/refresh` نهائياً من `V1` (`Q5.3`, `Q5.4`, `Q7.2`, `Q7.4`)، وتنتقل الميزة بموجب القسم أدناه إلى **مرحلة التصميم (`Design Phase`)**.

---

## Design Phase — مرحلة تصميم الميزة

### 1. الهدف العام وهيكل ملفات التصميم

بعد إغلاق واعتماد جميع قرارات التحليل الوظيفي والمعماري في [الميزة.md](./CAND-001/الميزة.md) (`Q1.1` حتى `Q8.3`)، تبدأ مرحلة التصميم التدرجية لتحويل القرارات المعتمدة إلى تصميم بيانات وتصميم تقني وتصميم واجهات وتجربة مستخدم قابلة للمراجعة والاعتماد قبل كتابة أي كود أو خطة تنفيذ برمجية.

تُنظَّم وثائق التصميم داخل مجلد الميزة `feature-structure-workspace/CAND-001/` وفق الهيكل التالي:

```text
CAND-001/
├── الميزة.md
└── design/
    ├── DATABASE-DESIGN.md
    ├── TECHNICAL-DESIGN.md
    └── UI-UX-DESIGN.md
```

---

### 2. مراحل التصميم التفصيلية وخطة العمل

#### المرحلة الأولى: تصميم قاعدة البيانات (`Database Design`)
- **الوثيقة:** [DATABASE-DESIGN.md](./CAND-001/design/DATABASE-DESIGN.md)
- **الهدف:** تحويل القرارات الوظيفية المعتمدة إلى تصميم بيانات واضح ومتوافق مع قاعدة البيانات الحالية.
- **خطة العمل المطلوب تغطيتها:**
  1. فحص قاعدة البيانات الحالية ونسختها ومخططاتها (`identity`, `user_management`) وجداولها ذات العلاقة بالتسجيل.
  2. فحص ملكية البيانات بين `Identity` و`UserManagement`.
  3. تحديد الكيانات والجداول الحالية المرتبطة بالتسجيل.
  4. تحديد البيانات التي يحتاجها مسار التسجيل وحالات `RegistrationProcess` العشر المعتمدة في `Q5.1` (`PendingVerification`, `Verified`, `PendingIdentityCreation`, `IdentityCreated`, `PendingProfileCreation`, `RetryPending`, `Completed`, `Failed`, `Cancelled`, `Expired`) مع فصلها التام عن حالات تحدي `OTP` وحالة `ApplicationUser`.
  5. توضيح العلاقة بين `RegistrationProcess` و`RegistrationOperations` و`UserProfile` و`ApplicationUser` وبيانات `OTP` (`OtpChallenge`, `OtpSendLog`, `PhoneLockout`) والإثباتات (`VerificationProof`, `ProvisioningRequest`).
  6. تحديد الحقول المطلوبة وأنواعها وقيودها (`CHECK`, `NOT NULL`, الأطوال).
  7. تحديد المفاتيح الأساسية والقيود الفريدة والفهارس (`ix_user_profiles_user_id`, فهارس `Idempotency`, فهارس الهاتف والانتهاء).
  8. تحديد قواعد عدم التكرار والتزامن والاستئناف الداخلي لإنشاء `UserProfile` بعد إنشاء `ApplicationUser` (`Q5.2`, `Q5.4`, `Q7.1`، `DEC-EVO-01.4`) دون استعادة لجلسة تسجيل منتهية.
  9. تحديد دورة حياة البيانات وسياسات انتهاء الصلاحية والاحتفاظ والتنظيف (`Q5.2`, `Q5.3` — مع الالتزام بعدم وجود استعادة لجلسة التسجيل المنتهية أو تجديد للرمز في `V1`).
  10. تحديد أثر التصميم على الجداول والبيانات الحالية (`Clean-Slate` في `DEC-EVO-01.2`، إزالة `profile_type` في `DEC-EVO-01.1`).
  11. تحديد أي تعديلات محتملة على قاعدة البيانات ومبرراتها الوظيفية والتقنية.
- **ضوابط إلزامية للمرحلة الأولى:**
  - عدم افتراض أن الجداول تحتاج إلى إعادة إنشاء من الصفر.
  - عدم إضافة أي جدول أو حقل دون مبرر وظيفي وتقني صريح.
  - الحفاظ الصارم على فصل ملكية البيانات بين `identity` و`user_management`.
  - حظر إنشاء مفاتيح خارجية (`Foreign Keys`) عابرة لمخططات الوحدات خلافاً للقرارات المعتمدة.
  - عدم إنشاء أي صفوف تخصصية عند التسجيل (`DEC-EVO-01.3`).
  - منع إنشاء `UserProfile` تلقائياً من خدمة تخزين المستندات (`DEC-EVO-01.6`).
  - عدم تنفيذ أي `Migration` في مرحلة التصميم.

---

#### المرحلة الثانية: التصميم التقني (`Technical Design`)
- **الوثيقة:** [TECHNICAL-DESIGN.md](./CAND-001/design/TECHNICAL-DESIGN.md)
- **الهدف:** توضيح كيفية تنفيذ رحلة التسجيل تقنياً داخل النظام، وكيفية تكامل الوحدات والتطبيقات.
- **خطة العمل المطلوب تغطيتها:**
  1. مراجعة المعمارية الحالية والوحدات المسؤولة عن التسجيل.
  2. تحديد مسؤوليات `UserManagement` (المالك) و`Identity` (المساند) وبقية الوحدات ذات العلاقة (`Storage` عند التحقق من وجود `UserProfile`).
  3. تحديد الخدمات والمسؤوليات المطلوبة، مع الاستفادة من الخدمات الموجودة وعدم إنشاء خدمات مكررة.
  4. توثيق تدفق التسجيل من البداية حتى الإكمال (شاملاً تغيير الرقم في `PendingVerification` والرقم المسجل مسبقاً).
  5. توثيق تدفق `OTP` والتحقق وإثبات ملكية الهاتف (`VerificationProof` وحالات `Idempotency` في `VerifyOtpAsync`).
  6. توثيق إنشاء الحساب (`ProvisionAsync`) وإنشاء الملف الأساسي (`UserProfile`) واستئناف `UserProfile` داخلياً عند وجود `IdentityUserId` (`GetProvisioningStatusAsync`, `CompleteAsync`, `RegistrationProfileRetryService` وفق `Q5.4` و`Q7.1`) دون استعادة جلسة تسجيل منتهية.
  7. توثيق العقود الداخلية بين الوحدات عبر `BuildingBlocks/Contracts/Identity` وفق `Q7.1`.
  8. مراجعة واجهات HTTP API المطلوبة ومطابقتها للعقود المعتمدة في `Q7.2` (شاملاً `GET /terms/current`، والالتزام بعدم وجود استعادة لجلسة التسجيل المنتهية واستبعاد `/registrations/recover` و`/access/refresh` دون إنشاء مسار بديل).
  9. توضيح حدود المعاملات (`Transaction Boundaries`) وقواعد التزامن والأقفال ومنع التكرار.
  10. توضيح التعامل مع الأخطاء والفشل الجزئي وإعادة المحاولة (`Fail-Closed`, `503 DependencyUnavailable`, رموز `Q6.4` و`Q7.3`).
  11. توضيح التكامل مع مزود إرسال `OTP` المعتمد (`SMS-OTP-01`) خارج معاملات قاعدة البيانات.
  12. توثيق متطلبات الأمان والخصوصية وحماية بيانات المستخدم (`Strict Anti-Enumeration`, `X-Registration-Access-Token`, سياسة `Q3.5`).
  13. توضيح مسؤوليات التطبيقات الخمسة (`MainWeb`, `ShipperWeb`, `PartnerWeb`, `Mobile`, `WebShared`) عند استدعاء `Backend` وسياسة `Live`/`Mock` (`Q7.4`).
  14. توضيح التسجيل التشخيصي (`Logging`) والتشخيص والتعامل مع الحالات التشغيلية دون تسريب رموز `OTP` أو كلمات المرور أو تفاصيل داخلية.
- **ضابط الرسوم التوضيحية:** استخدام مخططات `Mermaid` لتسلسل العمليات (`Sequence Diagrams`) وتدفق البيانات وآلة الحالات بحيث تعكس القرارات المعتمدة حرفياً دون اختراع سلوك جديد.

---

#### المرحلة الثالثة: تصميم الواجهات وتجربة المستخدم (`UI/UX Design`)
- **الوثيقة:** [UI-UX-DESIGN.md](./CAND-001/design/UI-UX-DESIGN.md)
- **الهدف:** تصميم رحلة تسجيل واضحة وسهلة ومريحة للمستخدم ومنسجمة بالكامل مع الهوية البصرية الحالية لمنصة حمولة في الويب وتطبيق Flutter.
- **خطة العمل المطلوب تغطيتها:**
  - **أ. دراسة الهوية البصرية الحالية للويب (`MainWeb`, `ShipperWeb`, `PartnerWeb`, `WebShared`):**
    - توثيق الألوان الرئيسية والثانوية لكل بوابة (`@hamoola/tokens`)، الشعار (`HamoolaLogo`)، خط `Cairo` وأوزانه، مكونات `@hamoola/web-ui` (`Button`, `Input`, `Card`, `PostRegisterWelcomeCard`, `StateFeedback`)، القوالب (`AuthSplitShell` والبطاقات المركزية)، المسافات والحواف والظلال، أيقونات `lucide-react`، عرض الأخطاء والتنبيهات، التجاوب، ودعم العربية `RTL` مع `LTR` للأرقام والرموز.
    - **الالتزام:** الحفاظ الكامل على هوية الويب ومكوناته المشتركة دون إنشاء هوية بصرية جديدة.
  - **ب. دراسة الهوية البصرية الحالية لتطبيق Flutter (`Mobile`):**
    - توثيق نظام التصميم في `lib/core/theme/` (`AppColors`, `AppTypography`, `AppDimensions`, `AppTheme`) ومكونات `lib/core/widgets/` (`HamulaButton`, `HamulaTextField`, `HamulaCard`, `CenteredErrorOverlay`) والشاشات الحالية.
    - **الالتزام:** الحفاظ على هوية حمولة في الموبايل دون نسخ تصميم الويب حرفياً، وتقديم خيارات مدروسة لتنظيم رحلة التسجيل على الهاتف مع مقارنة مزايا وعيوب كل تصور وتقديم توصية للمناقشة والاعتماد.
  - **ج. رحلة المستخدم والشاشات حسب التطبيق:**
    - `MainWeb`: اختيار نوع المستخدم والتوجيه فقط.
    - `ShipperWeb`: تسجيل الشاحن (`Shipper`).
    - `PartnerWeb`: تسجيل شريك النقل (`TransportPartner`).
    - `Mobile`: تسجيل الشاحن (`Shipper`) والسائق (`Driver`).
    - توثيق العناصر العشرة لكل شاشة: (1) الغرض، (2) مدخلات المستخدم، (3) المكونات المعروضة، (4) الإجراءات المتاحة، (5) حالات الشاشة، (6) الانتقال منها وإليها، (7) رسائل النجاح والأخطاء، (8) التحميل والانتظار، (9) حالات الفشل أو غياب البيانات، (10) السلوك المتجاوب على مختلف الأحجام — دون إضافة حقول أو خطوات غير معتمدة.
  - **د. مراجعة سهولة الاستخدام (`Usability`):**
    - تقليل الخطوات ضمن الحدود المعتمدة، وضوح التعليمات دون حشو، منع ظهور أي شارات أو نصوص `Mock`/تجريبية في المسار الفعلي، رسائل خطأ عربية مرشدة (`Q7.3`)، وضوح حالة التنفيذ، عدم تكرار طلب البيانات، سلاسة `OTP` والعداد وإعادة الإرسال وتغيير الرقم (`Q7.2`)، ضبط `RTL`/`LTR`، مراعاة المستخدمين ذوي الخبرة التقنية المحدودة، وتناسق التجربة بين الويب والموبايل.

---

### 3. القواعد المرجعية الملزمة لجميع وثائق التصميم

تلتزم الوثائق الثلاث التزاماً صارماً لا يقبل الاجتهاد الفردي بـ:
- جميع القرارات المعتمدة في [الميزة.md](./CAND-001/الميزة.md) (`Q1.1` حتى `Q8.3`).
- القرارات المعمارية `AD-047` و`AD-051` و`AD-052` و`AD-053` و`AD-054`.
- قرارات تطور قاعدة البيانات `DEC-EVO-01.1` حتى `DEC-EVO-01.6`.
- الثوابت غير القابلة للتغيير:
  - الأنواع: `Shipper` و`Driver` و`TransportPartner`.
  - القنوات: `Mobile` و`WebPlatform` و`PartnerWeb`، و`MainWeb` بوابة توجيه فقط.
  - حساب دخول واحد (`AspNetUser`) وملف بشري أساسي واحد (`UserProfile`) دون أي ملفات تخصصية أثناء التسجيل.
  - التحقق من `OTP` قبل إدخال كلمة المرور (`8–64` ASCII دون مسافات)، ونطاق الهاتف اليمني `+967`.
  - عدم كشف وجود الحساب قبل إثبات ملكية الهاتف (`Strict Anti-Enumeration`).
  - الالتزام بقواعد `Idempotency` والتزامن والاستئناف الداخلي لـ `UserProfile` بعد إنشاء `ApplicationUser`، مع عدم وجود استعادة لجلسة التسجيل المنتهية في `V1` واستبعاد `/registrations/recover` و`/access/refresh` دون إنشاء مسار بديل.

---

### 4. تسلسل مراحل التصميم وبوابات الاعتماد (`Approval Gates`)

لا يُنتقل إلى تصميم أي مرحلة تالية إلا بعد مراجعة واعتماد مخرجات المرحلة السابقة من مالك المنتج، ولا تُعد خطة التنفيذ التفصيلية إلا بعد اعتماد التصميم الكامل:

| المرحلة | المخرج | بوابة الاعتماد | الحالة الحالية |
|---|---|---|---|
| إعداد الهيكل الأولي | ملفات التصميم وخطة العمل | مراجعة الهيكل | `Approved (Ready)` |
| تجهيز بيئة Docker | `compose.yaml` + `compose.web.yaml` + `DOCKER-ENVIRONMENT.md` | التحقق من التشغيل المحلي وقابلية الجهاز الجديد | `Verified (Local Ready; New-Machine Build Documented)` |
| استراتيجية قاعدة البيانات | `DATABASE-LIFECYCLE-STRATEGY.md` | مراجعة واعتماد الاستراتيجية | `Ready for Review & Approval` |
| استيراد `Baseline` قاعدة البيانات | `hamoola_dev_schema.sql` + `database-schema-inventory-as-is.md` + `Current Database Baseline` | مطابقة الحالة الحية (`PostgreSQL 18.7` / `68` جدولاً) | `Completed (Verified)` |
| تصميم قاعدة البيانات | `DATABASE-DESIGN.md` (`v0.4.0`) | اعتماد تصميم البيانات | `Approved (2026-12-06)` |
| التصميم التقني | `TECHNICAL-DESIGN.md` | اعتماد التصميم التقني | `In Progress (Draft)` |
| تصميم UI/UX | `UI-UX-DESIGN.md` | اعتماد تجربة المستخدم | `Pending (Not Started)` |
| مراجعة الاتساق | مراجعة الوثائق الثلاث مجتمعة | اعتماد التصميم الكامل | `Pending (Not Started)` |
| خطة التنفيذ | خطة التنفيذ ومراحلها | اعتماد خطة التنفيذ | `Pending (Not Started)` |
