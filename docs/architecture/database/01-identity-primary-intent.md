# البند الأول: الهوية البشرية الموحدة و`PrimaryIntent` وفق `AD-047`

**الحالة:** تحليل توثيقي؛ قرارات البند 1 معتمدة في سجل Evolution، والتنفيذ/المهاجرات معلّقة حسب Roadmap  
**المرجع الأساسي للقرار:** [AD-047](../decisions/architecture-decision-records.md) · [AD-051](../decisions/architecture-decision-records.md#ad-051-shipper-and-channels) · [AD-031](../decisions/architecture-decision-records.md) · [ADR-DB-06](./database-schema-inventory-as-is.md)  
**المرجع الفعلي للقاعدة (`As-Is`):** [database-schema-inventory-as-is.md](./database-schema-inventory-as-is.md)  
**تاريخ الإعداد:** 2026-12-03 *(محدّث بموجب `AD-051` بتاريخ 2026-12-06)*

> [!IMPORTANT]
> **تعديل معتمد (`AD-051` — 2026-12-06):** استُبدلت قيمة `Customer` السابقة بالقيمة المعتمدة **`Shipper`** (شاحن)، واستُبدلت القناة المستهدفة `OfficeWeb` بالقيمة المعتمدة **`PartnerWeb`** (لبوابة `PartnerWeb`). أي ورود لـ `Customer` أو `OfficeWeb` في السياق التاريخي أدناه يُقرأ كقيمة سابقة مقابل المعتمد الحالي (`Shipper` / `PartnerWeb`).

> [!NOTE]
> **الفصل المنهجي المعتمد في هذا المستند:** يفصل التحليل صراحةً بين **(1) القرار الوظيفي المعتمد (`AD-047`)**، **(2) الوضع الفعلي (`As-Is`)**، **(3) التصميم المستهدف المقترح (`To-Be`)**، **(4) التوصية الهندسية**، و**(5) القرارات المنتظرة من مالك المشروع** في [database-evolution-decision-log.md](./database-evolution-decision-log.md). لا يتضمن هذا المستند أي تعديل على الكود أو قاعدة البيانات أو تصميم جداول البنود 2–9.

---

## 1. ملخص الوضع الحالي (`As-Is`)
- **الهوية والدخول (`Identity`):** جدول `identity."AspNetUsers"` يحتوي `25` صفاً في `hamoola_dev`، وهو محايد تماماً ولا يحمل `AccountType` أو `ProfileType` لا في الجدول ولا في JWT Claims (`IdentityAccessTokenIssuer.cs:11-57`). توجد `2` حسابات إدارية مزروعة (`DevelopmentIdentityDataSeeder.cs:34-106`) دون `UserProfile`.
- **الملف الشخصي (`UserManagement`):** جدول `user_management.user_profiles` يحتوي `23` صفاً، ويحفظ عمودين متطابقين إلزامياً (`account_type` و`profile_type`) بقيد `CHECK (profile_type = account_type)` وقيد القيم الست القديمة (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `Driver`, `TransportOffice`, `TransportCompany`) وTrigger يمنع تعديل `account_type`.
- **الإشكالية الجوهرية:** رغم وجود ربط `0..1` (`ix_user_profiles_user_id`) وفصل `Identity` عن `UserManagement`، فإن `AccountType` و`ProfileType` يُستخدمان في جميع الخدمات والمنسقين كـ **نوع حساب حصري** لا كـ **`PrimaryIntent`**.

---

## 2. سيناريو الهوية المستهدف (`To-Be` وفق `AD-047` و`AD-051`)
1. يسجل الشخص الطبيعي بهاتف فريد + OTP + كلمة مرور مع اختيار **`PrimaryIntent`** (`Shipper` أو `Driver` أو `TransportPartner`) وفق القناة الافتراضية (`Mobile`, `WebPlatform`, `PartnerWeb`).
2. يُنشأ حساب دخول بشري واحد في `identity."AspNetUsers"` + ملف هوية بشرية واحد في `user_management.user_profiles` (`AccountType = PrimaryIntent` ثابت طوال عمر الحساب).
3. **إنسان واحد = `AspNetUser` واحد = `UserProfile` واحد:** لا يُنشأ `AspNetUser` جديد ولا يتغير `AccountType` عند اكتساب صفات فردية (`IndividualCommercialProfile`, `DriverProfile`) أو تمثيل منشآت (`OrganizationProfile`) في البنود اللاحقة.
4. الحسابات الإدارية (`SuperAdmin`, `VerificationReviewer`, `Admin`, `Support`, `FinanceAdmin`) تبقى في `AspNetUsers` دون إلزامها بوجود `UserProfile`.

---

## 3. الوضع الحالي لكل جدول ذي صلة (من الجرد الحي `hamoola_dev`)

| الجدول الفعلي | الصفوف الحية | التوزيع الفعلي لـ `account_type` | القيود والفهارس والـ Triggers الحالية |
|---|---:|---|---|
| `identity."AspNetUsers"` | `25` | لا يوجد عمود `account_type` (`23` مرتبطة بـ `user_profiles` + `2` حسابات إدارية) | `PK_AspNetUsers`, `UserNameIndex`, `chk_aspnetusers_account_status_is_enabled_sync` |
| `user_management.user_profiles` | `23` | `Customer` (`10`), `Driver` (`6`), `IndividualMerchant` (`5`), `TransportOffice` (`2`), `CompanyMerchant` (`0`), `TransportCompany` (`0`) | `ix_user_profiles_user_id` (`UNIQUE`), `ck_user_profiles_valid_account_type` (6 قيم), `ck_user_profiles_profile_type_matches_account` (`profile_type = account_type`), `trg_user_profiles_immutable_account_type` |
| `user_management.registration_processes` | `26` | `Customer` (`12`), `Driver` (`7`), `IndividualMerchant` (`5`), `TransportOffice` (`2`) | `ix_registration_processes_identity_user_id` (غير فريد), `ck_registration_processes_valid_account_type` (6 قيم), `trg_registration_processes_immutable_account_type` |
| `administration.verification_cases` | `17` | `Customer` (`6`), `Driver` (`6`), `IndividualMerchant` (`5`) | `ix_verification_cases_account_type`, `ck_verification_cases_valid_account_type` (6 قيم) |
| الجداول الفرعية الحالية (`individual_profiles`, `individual_merchant_profiles`, `company_merchant_profiles`, `driver_profiles`, `transport_office_profiles`, `transport_company_profiles`) | `10 + 5 + 0 + 6 + 2 + 0 = 23` | مرتبطة `1:1` بـ `user_profiles.id` (`PK/FK` على `user_profile_id`) | تمنع `PostgreSqlUserProfileCreationService.GetExistingSubtype` وجود أكثر من صفة واحدة للشخص |

---

## 4. التحليل التفصيلي لمحاور البند الأول (`أ` – `و`)

### أ. `AspNetUser` و`UserProfile`
- **دورة الإنشاء:** `RegistrationApiEndpoints` ← `StartRegistrationService` (`registration_processes` + OTP) ← `RegistrationPhoneVerificationService` (Proof) ← `CompleteRegistrationService.CompleteAsync`:
  1. ينشئ `ApplicationUser` عبر `IdentityAccountProvisioningService.ProvisionAsync` (`ProvisioningContracts.cs:54-158`) مع تعويض محلي (`userManager.DeleteAsync` في السطرين `138`, `153`) إذا فشل استهلاك الـ Proof أو حفظ `ProvisioningRequest`.
  2. ينشئ `UserProfile` + ملفاً فرعياً واحداً عبر `PostgreSqlUserProfileCreationService.CreateUserProfileAsync` (`:18-104`).
- **ضمان التفرد والربط (`ADR-DB-06`):** `ix_user_profiles_user_id` (`UNIQUE`) يمنع وجود أكثر من `UserProfile` لنفس `user_id`، دون `Cross-Schema FK` بين `user_management` و`identity`.
- **فشل الإنشاء والحسابات اليتيمة:** بعد نجاح `ProvisionAsync` لا يُحذف `AspNetUser` أبداً؛ إذا فشل `CreateUserProfileAsync` يعيد `RegistrationProfileRetryService` المحاولة كل 30 ثانية حتى 5 مرات (`[1m, 5m, 15m, 30m, 60m]` في `CompleteRegistrationService.cs:14-21`). بعد 5 إخفاقات تتحول العملية إلى `Failed` ويظل `AspNetUser` يتيماً، كما أن إعادة استدعاء `CompleteAsync` يدوياً عندما `IdentityUserId != null` تعيد `202 Accepted` دون تنفيذ إنشاء الملف (`CompleteRegistrationService.cs:47-50`).
- **التعطيل والإيقاف والحذف:** عبر `UserAccountGovernanceCoordinator` (`Active`/`Suspended`/`Disabled` في `AspNetUsers`) دون المساس بـ `user_profiles`، ولا توجد ميزة حذف حساب.

### ب. `PrimaryIntent` و`AccountType`
- يُخزن في `user_profiles.account_type` (`varchar(50)`) و`registration_processes.account_type` و`verification_cases.account_type`.
- محمي بـ `prevent_account_type_mutation()` (`trg_user_profiles_immutable_account_type`, `trg_registration_processes_immutable_account_type`) — الثبات مطبق ممتازاً، لكن المشكلة في:
  1. القيم الست القديمة في `UserAccountType` و`CHECK` constraints و`ChannelAccountTypePolicy` و`Mobile`/`AdminWeb`.
  2. التعامل مع `AccountType` كشرط حصري (`== Driver`, `== CompanyMerchant`, إلخ) في خدمات المسودات والمنسقين (`DEP-01`).

### ج. `ProfileType`
- **الاستخدام الفعلي المثبت:** مكرر 1:1 لـ `AccountType` عبر `ProfileTypeResolver` و`CHECK (profile_type = account_type)`، لكنه **مستخدم فعلياً** في: `PostgreSqlUserProfileCreationService` (`AddSpecializedProfile`, `GetExistingSubtype`), `UserProfileApplicationService` (`PUT/GET /profiles/me`), `ProfileVerificationApplicationService`, وعقود `UserProfileView`, `ProfileRequirementsResponse`, `VerificationReviewQueueItem` (بينما `PostgreSqlProfileVerificationStatusReader.cs:34` يجلب `p.ProfileType` ولا يقرأه).
- **أثر الإبقاء:** استمرار الازدواجية وتشتيت المطورين بين `AccountType` و`ProfileType`.
- **أثر الإزالة والانتقال الآمن:** إزالته تتطلب فك التفرع البرمجي في الخدمتين المذكورتين وتحديث `UserProfileView` واختبارات `ProfileVerificationTests` / `UserProfileCreationTests` أولاً، ثم إسقاط العمود وقيد `ck_user_profiles_profile_type_matches_account`.

### د. إنشاء الصفات والملفات التخصصية
- حالياً ينشئ `PostgreSqlUserProfileCreationService.AddSpecializedProfile` (`L106-159`) صفاً تخصصياً واحداً لحظة التسجيل حسب `AccountType`، وتمنع `GetExistingSubtype` (`L161-191`) تعدد الصفات.
- **ما يُحسم الآن في البند 1 (`DEC-EVO-01.3`):** هل نتوقف عن إنشاء صف تخصصي فارغ لحظة التسجيل (`AspNetUser` + `UserProfile` فقط)، أم نؤجل ذلك للبنود 3–8؟
- **ما يُؤجل للبنود 3–8 (خارج نطاق البند 1):** تصميم جداول `DriverProfile`, `IndividualCommercialProfile`, `OrganizationProfile`, `OrganizationRepresentative`, `TransportPartnerProfile`.

### هـ. قيم الحسابات القديمة والبيانات الفعلية
- **القيم الفعلية في `hamoola_dev`:** توجد بيانات اختبارية تستخدم `IndividualMerchant` (`5` ملفات، `5` قضايا) و`TransportOffice` (`2` ملفات)، و`0` لـ `CompanyMerchant` و`TransportCompany`.
- **تأثير التحويل إلى القيم الثلاث (`Customer`, `Driver`, `TransportPartner`):** يتأثر كل من `UserAccountType`، `UserProfileConfiguration`/`Migration`، `RegistrationProcess`، `VerificationCaseConfiguration`، `RegistrationApiEndpoints` (`/account-types`), `ChannelAccountTypePolicy`, `Mobile`, `AdminWeb`, و`76` ملف اختبار (`62` Backend + `14` Mobile).

### و. القيود الموجودة (`Keep / Modify / Remove` — للتحليل فقط)
- **تُبقى كما هي:** `ix_user_profiles_user_id` (`UNIQUE`), `prevent_account_type_mutation()` + الـ 2 Triggers، `chk_aspnetusers_account_status_is_enabled_sync`.
- **تُعدّل (بعد قرار البند):** `ck_user_profiles_valid_account_type`، `ck_registration_processes_valid_account_type`، `ck_verification_cases_valid_account_type` (إلى القيم الثلاث)، وعكسها في `EF Configurations`.
- **تُزال (بعد فك الاعتماد البرمجي في `DEC-EVO-01.1`):** `ck_user_profiles_profile_type_matches_account` وعمود `profile_type`.

---

## 5. الفروقات بين `As-Is` و`To-Be` والكيانات المستهدفة

- **الكيانات المنطقية في نطاق البند 1:** `ApplicationUser` (`identity."AspNetUsers"`) مرتبط منطقياً `1:0..1` بـ `UserProfile` (`user_management.user_profiles`) عبر `user_id` (`UNIQUE` بدون `Cross-Schema FK`)، و`UserProfile.AccountType` يحمل `PrimaryIntent` (`Customer` | `Driver` | `TransportPartner`).
- **الجدول المقارن:**
  - `AspNetUsers`: **يبقى كما هو** دون إضافة `AccountType`.
  - `user_profiles`: `account_type` يتحدث إلى القيم الثلاث؛ `profile_type` مرشح للإزالة (`DEC-EVO-01.1`).
  - `registration_processes`: `account_type` يتحدث إلى القيم الثلاث؛ `registration_channel` يتواءم مع `DEC-EVO-01.5`.
  - `verification_cases`: `account_type` يتحدث إلى القيم الثلاث (`VerificationCaseConfiguration.cs:14-15`).
  - الجداول الفرعية الستة الحالية: **تبقى دون حذف في البند 1** حتى لا تنكسر البنود 3–8 (`DEP-06`).

---

## 6. المخاطر والتبعيات وبدائل التصميم

- **مخاطر:** كسر اختبارات `PhaseC1`/`C2`/`D1`/`E` و`AdminWeb`/`Mobile`؛ بقاء `AspNetUser` يتيم في حالة `CompleteAsync` اليدوية؛ خلط `UserProfile` مع المنشآت إذا حُذفت الجداول القديمة قبل البندين 7 و8.
- **الاعتماديات المتبادلة:** موثقة في [database-evolution-dependency-register.md](./database-evolution-dependency-register.md) (`DEP-01` إلى `DEP-07`).

---

## 7. القرارات المطلوبة من مالك المشروع (تصنيف كامل)

### أ. قرارات مطلوبة الآن لإغلاق البند 1 (`DEC-EVO-01.1` – `DEC-EVO-01.6`)

#### 1. `DEC-EVO-01.1` — مصير `profile_type` وقيده و`ProfileTypeResolver` *(الحالة: **`Approved`** — 2026-12-03)*
- **القرار المعتمد من مالك المشروع:**
  1. إزالة `ProfileType` و`UserProfileType` و`ProfileTypeResolver` نهائياً.
  2. فك جميع الاعتماديات البرمجية عليها أولاً، بما يشمل `Entities` و`Services` و`DTOs` و`APIs` والواجهات (`Mobile` / `AdminWeb`) والاختبارات.
  3. بعد اكتمال فك الاعتماديات، يُسقط عمود `profile_type` والقيد `ck_user_profiles_profile_type_matches_account` ضمن Migration البند الأول.
  4. الإبقاء على الجداول التخصصية الحالية دون حذف؛ ويُعالج مصيرها في البنود اللاحقة (`DEP-06`).

#### 2. `DEC-EVO-01.2` — معالجة البيانات التجريبية الحالية في `hamoola_dev` *(الحالة: **`Approved`** — 2026-12-03)*
- **القرار المعتمد من مالك المشروع (الخيار أ — `Clean-Slate`):**
  1. اعتماد إعادة تهيئة قاعدة التطوير `hamoola_dev` عند مرحلة تنفيذ مواءمة البند الأول (لا تُنفذ أي عملية حذف أو Reset الآن).
  2. عدم ترحيل السجلات التجريبية القديمة عبر `UPDATE`.
  3. إعادة بذْر بيانات اختبار نظيفة ومتوافقة مع قيم `PrimaryIntent` الثلاث (`Customer`, `Driver`, `TransportPartner`).
  4. الحفاظ على حسابات الإدارة والـ Seed Data المطلوبة وفق إعدادات التطوير (`DevelopmentIdentityDataSeeder` والكتالوجات).

#### 3. `DEC-EVO-01.3` — إنشاء الصفات التخصصية لحظة التسجيل (`AddSpecializedProfile`) *(الحالة: **`Approved`** — الخيار أ، 2026-12-03)*
- **القرار المعتمد من مالك المشروع:** إنشاء `AspNetUser` و`UserProfile` فقط عند إتمام التسجيل، وتأجيل إنشاء الصفات والملفات التخصصية إلى حين بدء المستخدم مسارها الفعلي.
- **السيناريو المعتمد تفصيلاً:**
  1. عند إتمام التسجيل، ينشأ `AspNetUser` واحد و`UserProfile` واحد فقط.
  2. يُحفظ `AccountType` باعتباره `PrimaryIntent` المختار، ولا يتغير بسبب اكتساب صفات لاحقة.
  3. لا ينشأ عند التسجيل أي صف تلقائي في الجداول التخصصية الحالية (`individual_profiles`, `driver_profiles`, `individual_merchant_profiles`, `company_merchant_profiles`, `transport_office_profiles`, `transport_company_profiles`).
  4. لا ينشأ `OrganizationProfile` تلقائياً عند التسجيل.
  5. يبدأ إنشاء الملفات والصفات عند دخول المستخدم مسارها الفعلي، وفق السيناريو والقرار المستقل الخاص بكل مسار.
  6. يُسمح ببدء إنشاء `OrganizationProfile` بحالة `Draft` قبل اعتماد الهوية، مع منع رفع وثائق المنشأة أو تقديمها للمراجعة قبل اعتماد هوية الممثل.
  7. غياب الملف التخصصي لا يعني نقص `UserProfile` أو عدم اكتمال تسجيل الشخص.
  8. يجب ألا تفرض قاعدة عامة منع امتلاك الشخص أكثر من صفة فردية، مع تأجيل تفاصيل العلاقات وتصميم الملفات إلى بنودها المختصة.
  9. الإبقاء على الجداول التخصصية القديمة حالياً، دون حذف أو إعادة تصميم في هذا القرار.
  10. تسجيل الخدمات التي تفترض وجود ملفات تخصصية لحظة التسجيل كتبعيات يجب معالجتها في البنود المختصة (`DEP-01`, `DEP-02`).

#### 4. `DEC-EVO-01.4` — معالجة `AspNetUser` اليتيم عند فشل إنشاء `UserProfile` *(الحالة: **`Approved`** — الخيار أ، 2026-12-03)*
- **القرار المعتمد من مالك المشروع:** تمكين `CompleteRegistrationService.CompleteAsync` من استئناف إنشاء `UserProfile` عند وجود `IdentityUserId` وعدم اكتمال التسجيل، مع الإبقاء على `RegistrationProfileRetryService` وآلية المحاولات الخلفية الحالية.
- **الضوابط الثمانية المعتمدة:**
  1. عند وجود `IdentityUserId`، لا يعيد النظام إنشاء `AspNetUser`، وإنما يستأنف مرحلة إنشاء `UserProfile` فقط.
  2. قبل الإنشاء، يُتحقق مما إذا كان `UserProfile` المرتبط بـ `IdentityUserId` موجوداً بالفعل؛ وإذا كان موجوداً تُستكمل حالة التسجيل بصورة آمنة بدلاً من إنشاء سجل آخر.
  3. يُنفذ الاستئناف اليدوي تحت القفل نفسه المستخدم من `RegistrationProfileRetryService` لمنع التزامن بين المحاولة اليدوية ومحاولة الـ Worker.
  4. يكون الاستئناف Idempotent، ولا ينتج عنه تكرار `UserProfile` أو تكرار إنشاء حساب Identity.
  5. التمييز بين الأخطاء العابرة (تظل قابلة لإعادة المحاولة وفق آلية Retry المعتمدة) والأخطاء الدائمة (لا يجوز إعادة محاولتها بلا حدود وتتطلب تصحيحاً أو تدخلاً إدارياً).
  6. إذا كانت هناك محاولة جارية تحت القفل، فلا تبدأ محاولة متزامنة أخرى، وتظل استجابة الواجهة متوافقة مع عقد الاستجابة الحالي.
  7. يبقى قيد `ix_user_profiles_user_id` الفريد خط حماية إضافياً ضد التكرار، ولا يُعد بديلاً عن معالجة التزامن.
  8. لا يتطلب هذا القرار أي تغيير في Schema أو إضافة جداول أو أعمدة أو مفاتيح.

#### 5. `DEC-EVO-01.5` — مواءمة `ClientChannel` وتسمية `WebPlatform` وتحديث `ChannelAccountTypePolicy` *(الحالة: **`Approved`** — الخيار أ، 2026-12-03)*
- **القرار المعتمد من مالك المشروع:**
  1. استبدال `CompanyWeb` مباشرة بالقناة المعتمدة `WebPlatform` في `ClientChannel`، وعدم الإبقاء على `CompanyWeb` كاسم بديل أو مرادف انتقالي.
  2. تعديل مفهوم `ChannelAccountTypePolicy` بحيث يدعم تعدد القنوات المسموحة لكل `PrimaryIntent`، بدلاً من افتراض قناة واحدة لكل نوع حساب.
- **السيناريو الوظيفي المعتمد للتسجيل العام في `V1`:**

| `PrimaryIntent` | قنوات التسجيل المسموحة *(محدّث بـ `AD-051`)* |
|---|---|
| `Shipper` *(سابقاً: `Customer`)* | `Mobile` و`WebPlatform` |
| `Driver` | `Mobile` فقط |
| `TransportPartner` | `PartnerWeb` فقط *(سابقاً: `OfficeWeb`)* |

- **القواعد الوظيفية المعتمدة (10 قواعد):**
  1. العميل `Customer` يستطيع بدء التسجيل من تطبيق `Mobile` أو منصة `WebPlatform`.
  2. التسجيل من أي من القناتين ينشئ هوية بشرية واحدة وحساب دخول واحداً، ولا يؤدي اختلاف قناة التسجيل إلى إنشاء حسابين.
  3. العميل يظل `Customer` حتى إذا فعّل لاحقاً `IndividualCommercialProfile` أو أنشأ `OrganizationProfile` بصفة `CommercialShipper`.
  4. لا يعود `IndividualMerchant` أو `CompanyMerchant` نوع حساب دخول أو خياراً مستقلاً في قائمة `PrimaryIntent`.
  5. السائق `Driver` يسجل من `Mobile` فقط، ولا يختار عند التسجيل نمط العمل المستقل أو سائق الشركة.
  6. شريك النقل `TransportPartner` يسجل من `OfficeWeb` باستخدام حساب الممثل البشري، وليس بحساب مؤسسي مستقل.
  7. لا يعود `TransportOffice` أو `TransportCompany` نوع حساب دخول مستقلاً؛ بل يندرجان تحت `TransportPartner`.
  8. `AdminWeb` ليست قناة تسجيل عام، ولا تمنح أهلية تسجيل لأي `PrimaryIntent`.
  9. القناة تحدد مصدر واجهة التسجيل وتستخدم للتحقق من توافقها مع `PrimaryIntent`، ولا تمنح صلاحيات أو تحدد وحدها الصفة التجارية أو نوع المنشأة.
  10. لا يتضمن هذا القرار تصميم توجيه المستخدم أو المنشأة بعد تسجيل الدخول؛ فهذا يظل ضمن البنود اللاحقة في خارطة التطور.
- **التغييرات التقنية المطلوبة مستقبلاً (غير منفذة حالياً):**
  1. استبدال `CompanyWeb` بـ `WebPlatform` في `ClientChannel`.
  2. تعديل `ChannelAccountTypePolicy` لدعم قائمة قنوات مسموحة لكل `PrimaryIntent` بدلاً من `GetRequiredChannel` ذات القناة الواحدة.
  3. مواءمة `RegistrationEligibilityService` مع مصفوفة القنوات المعتمدة.
  4. تحديث `RegistrationApiEndpoints` بحيث لا يعرض الأنواع الستة التاريخية، بل يعكس قيم `PrimaryIntent` الثلاث.
  5. توثيق سلوك `GET /api/user-management/account-types` عند إرسال القناة وعند عدم إرسالها وفق المصفوفة المعتمدة.
  6. توحيد القيمة المرسلة في `X-Hamoola-Client-Channel` أو `channel` لتكون `WebPlatform` بدلاً من `CompanyWeb`.
  7. تحديث الاختبارات المعتمدة على القيم القديمة، والتحقق من عدم وجود مستهلكين آخرين لـ `CompanyWeb` في Backend أو Flutter أو AdminWeb أو بقية المستودع.
- **أثر القرار على قاعدة البيانات:** لا يتطلب تغيير Schema أو إضافة Migration لأن `registration_processes.registration_channel` مخزن كنص (`HasConversion<string>()`, `varchar(40)`) بلا `CHECK`؛ مع وجوب التفريق بين عدم الحاجة لتغيير البنية وبين ضرورة تنفيذ `Clean-Slate` (`DEC-EVO-01.2`) قبل التحول البرمجي كي لا يتعرض النظام لسجلات نصية قديمة تحوي `CompanyWeb`.

##### `DEC-EVO-01.5 — Acceptance Criteria & Verification Checklist`
*(ملاحظة: توضح القائمة معايير التحقق المستقبلية بعد التنفيذ الفعلي، بالاستناد إلى العقود القائمة ومجموعات الاختبار الموجودة مثل `PhaseC1AccountTypesIntegrationTests`, `PhaseC1AccountTypesAndCommercialTests`, و`RegistrationOrchestrationTests` دون اختراع أسماء اختبارات غير موجودة):*

**أ. التحقق من تعريف القنوات**
- [ ] وجود `Mobile` في `ClientChannel` — *التحقق:* فحص `ClientChannel.cs`؛ *النتيجة:* `Mobile = 1`؛ *الدليل:* قراءة الكود + اختبارات `PhaseC1AccountTypesAndCommercialTests`.
- [ ] وجود `WebPlatform` بدلاً من `CompanyWeb` — *التحقق:* فحص `ClientChannel.cs` والبحث النصي في المستودع؛ *النتيجة:* `WebPlatform` موجودة وعدم بقاء `CompanyWeb`؛ *الدليل:* فحص الكود + بناء الحل `0 Errors`.
- [ ] وجود `OfficeWeb` — *التحقق:* فحص `ClientChannel.cs`؛ *النتيجة:* `OfficeWeb = 3`؛ *الدليل:* قراءة الكود.
- [ ] عدم استخدام `CompanyWeb` في مسارات التسجيل الجديدة — *التحقق:* بحث نصي شامل عبر `Backend`, `Mobile`, `AdminWeb`, `OfficeWeb`؛ *النتيجة:* `0` استخدامات في مسارات التسجيل؛ *الدليل:* مخرجات البحث النصي.
- [ ] بقاء `TransportCompanyWeb` التاريخي بوسم `[Obsolete]` دون حذفه أو تغيير معناه ما لم يصدر قرار منفصل — *التحقق:* فحص `ClientChannel.cs`؛ *النتيجة:* القيمة التاريخية موثقة كـ `[Obsolete]` فقط؛ *الدليل:* قراءة الكود.

**ب. التحقق من مصفوفة القنوات**
- [ ] `Customer + Mobile` مقبول — *التحقق:* اختبار `ChannelAccountTypePolicy` و`POST /registrations`؛ *النتيجة:* `IsAllowed = true` / نجاح البدء.
- [ ] `Customer + WebPlatform` مقبول — *التحقق:* اختبار `ChannelAccountTypePolicy` و`POST /registrations`؛ *النتيجة:* `IsAllowed = true` / نجاح البدء.
- [ ] `Driver + Mobile` مقبول — *التحقق:* اختبار `ChannelAccountTypePolicy` و`POST /registrations`؛ *النتيجة:* `IsAllowed = true`.
- [ ] `TransportPartner + OfficeWeb` مقبول — *التحقق:* اختبار `ChannelAccountTypePolicy` و`POST /registrations`؛ *النتيجة:* `IsAllowed = true`.
- [ ] `Customer + OfficeWeb` مرفوض — *التحقق:* اختبار `RegistrationEligibilityService` / `PhaseC1AccountTypesIntegrationTests`؛ *النتيجة:* `AccountTypeNotAllowedForChannel` (`403`).
- [ ] `Driver + WebPlatform` مرفوض — *التحقق:* نفس الآلية؛ *النتيجة:* `AccountTypeNotAllowedForChannel` (`403`).
- [ ] `Driver + OfficeWeb` مرفوض — *التحقق:* نفس الآلية؛ *النتيجة:* `AccountTypeNotAllowedForChannel` (`403`).
- [ ] `TransportPartner + Mobile` مرفوض — *التحقق:* نفس الآلية؛ *النتيجة:* `AccountTypeNotAllowedForChannel` (`403`).
- [ ] `TransportPartner + WebPlatform` مرفوض — *التحقق:* نفس الآلية؛ *النتيجة:* `AccountTypeNotAllowedForChannel` (`403`).
- [ ] `AdminWeb` لا يسمح بالتسجيل العام من خلالها — *التحقق:* استدعاء `GetAllowedAccountTypes(AdminWeb)` و`POST /registrations` بهيدر `AdminWeb`؛ *النتيجة:* قائمة فارغة `[]` ورفض التسجيل `403`.

**ج. التحقق من واجهة الأنواع (`GET /api/user-management/account-types`)**
- [ ] عند طلب أنواع الحسابات دون تحديد قناة، تعكس النتيجة التوجهات الأساسية الثلاثة فقط (`Customer`, `Driver`, `TransportPartner`) — *الدليل:* اختبار تكامل في `PhaseC1AccountTypesIntegrationTests`.
- [ ] عند تحديد `Mobile`، تكون الخيارات `Customer` و`Driver` فقط — *الدليل:* استجابة `200 OK` بقيمتين فقط.
- [ ] عند تحديد `WebPlatform`، يكون الخيار `Customer` فقط — *الدليل:* استجابة `200 OK` بقيمة واحدة فقط.
- [ ] عند تحديد `OfficeWeb`، يكون الخيار `TransportPartner` فقط — *الدليل:* استجابة `200 OK` بقيمة واحدة فقط.
- [ ] عدم ظهور الأنواع التاريخية الستة (`IndividualMerchant`, `CompanyMerchant`, `TransportOffice`, `TransportCompany`) في قائمة التسجيل العام — *الدليل:* تأكيد غيابها من JSON الاستجابة في اختبارات التكامل.

**د. التحقق من عقود الطلبات**
- [ ] قبول `WebPlatform` في هيدر `X-Hamoola-Client-Channel` — *التحقق:* طلب HTTP بهيدر `X-Hamoola-Client-Channel: WebPlatform`؛ *النتيجة:* تحليل ناجح دون `422 InvalidChannel`.
- [ ] قبول `WebPlatform` في معامل الاستعلام `channel` — *التحقق:* `GET .../account-types?channel=WebPlatform`؛ *النتيجة:* `200 OK`.
- [ ] عدم استمرار اعتماد `CompanyWeb` كقيمة للقناة الجديدة — *التحقق:* إرسال `CompanyWeb`؛ *النتيجة:* رفضه كـ `422 InvalidChannel` بعد الإزالة.
- [ ] رفض أي توافق غير صحيح بين القناة و`PrimaryIntent` من خلال `RegistrationEligibilityService` / `ChannelAccountTypePolicy` — *النتيجة:* `403 AccountTypeNotAllowedForChannel`.
- [ ] حساسية الأحرف والقيم غير المعروفة وفق العقد الفعلي (`RegistrationApiEndpoints.cs:32-36`): التحليل يتم عبر `Enum.TryParse<ClientChannel>(rawChannel.Trim(), ignoreCase: false, ...)` — *النتيجة:* القيم بحالة أحرف خاطئة (مثل `webplatform`) أو غير المعروفة تُرجع `422` برمز `InvalidChannel`.

**هـ. التحقق من الهوية**
- [ ] التسجيل كـ `Customer` من `Mobile` ينشئ `AspNetUser` واحداً و`UserProfile` واحداً — *الدليل:* فحص الجداول / اختبارات التسجيل `RegistrationAndAuthLiveVerificationIntegrationTests`.
- [ ] التسجيل كـ `Customer` من `WebPlatform` ينشئ `AspNetUser` واحداً و`UserProfile` واحداً — *الدليل:* اختبار تكامل للتسجيل عبر `WebPlatform`.
- [ ] لا يؤدي اختيار الصفة التجارية الفردية أو إنشاء منشأة لاحقاً إلى تغيير `PrimaryIntent` (`AccountType`) أو إنشاء هوية دخول جديدة — *الدليل:* بقاء Trigger `prevent_account_type_mutation()` و`ix_user_profiles_user_id`.
- [ ] بقية قواعد إنشاء الهوية الموحدة تبقى خاضعة للقرارات المعتمدة الأخرى (`DEC-EVO-01.3`, `DEC-EVO-01.4`, `AD-047`) ولا يعيد هذا القرار تعريفها.

**و. التحقق من البيانات القديمة**
- [ ] توثيق أن `registration_channel` مخزن كنص باستخدام `HasConversion<string>()` (`RegistrationProcessConfiguration.cs:18`).
- [ ] توثيق أن تغيير اسم Enum من `CompanyWeb` إلى `WebPlatform` لا يضمن توافق السجلات النصية القديمة لمجرد الحفاظ على القيمة الرقمية الداخلية (لأن القيمة المخزنة في PostgreSQL نصية وليست رقمية).
- [ ] ربط إزالة الاسم القديم بتنفيذ `Clean-Slate` المعتمد في `DEC-EVO-01.2`.
- [ ] التأكد من ترتيب التنفيذ المستقبلي بحيث لا يتعرض النظام لسجلات قديمة تحتوي `CompanyWeb` بعد إزالة الاسم من الكود (تنفيذ `Clean-Slate` قبل/أثناء تطبيق التحديث البرمجي).
- [ ] عدم تنفيذ تنظيف أو حذف أو إعادة تهيئة بيانات الآن.

#### 6. `DEC-EVO-01.6` — منع الإنشاء التلقائي لـ `UserProfile` داخل `PhysicalDocumentStorageService.UploadDocumentAsync` *(الحالة: **`Approved`** — الخيار ب، 2026-12-03)*
- **القرار المعتمد:** يُمنع منعاً باتاً إنشاء `UserProfile` تلقائياً من داخل `PhysicalDocumentStorageService.UploadDocumentAsync` (بما في ذلك تعيين `AccountType = Customer` أو الاسم `"User"` أو إنشاء `UserProfileDraft`)، وتُحصر مسؤولية إنشاء `UserProfile` في مسار التسجيل المعتمد (`AD-047`, `DEC-EVO-01.3`, `DEC-EVO-01.4`).
- **الفصل المعماري المعتمد:**
  - **`PhysicalDocumentStorageService`:** تتحقق من وجود `UserProfile` ومن صلاحية الرفع، وتنفذ الرفع عند وجود ملف صالح، وتعيد نتيجة فشل منظمة عند غيابه (قبل استدعاء `DocumentUploadCoordinator` وقبل كتابة أي ملف أو سجل رفع). ويُحظر عليها إنشاء `UserProfile` أو `AspNetUser` أو استدعاء `CompleteRegistrationService` أو تنفيذ منطق استكمال التسجيل.
  - **طبقة API / التنسيق المناسبة:** تتولى تصنيف حالة غياب الملف الشخصي بناءً على وجود عملية تسجيل قابلة للاستئناف، دون أن تنتقل إليها مسؤولية إنشاء الهوية.
- **السيناريوهات الستة المستهدفة المعتمدة:**
  1. **مستخدم لديه `UserProfile` موجود:** يستمر الرفع الطبيعي عبر `PhysicalDocumentStorageService` وفق قواعد نوع الوثيقة والتحقق الحالية، دون إنشاء `UserProfile` إضافي ودون اشتراط اعتماد الهوية الشخصية مسبقاً.
  2. **وجود `AspNetUser` دون `UserProfile` مع تسجيل غير مكتمل (`IdentityUserId != null`):** لا تنشئ خدمة التخزين `UserProfile` ولا تستدعي `CompleteAsync`؛ وتُرفض العملية بـ **`409 Conflict` (`REGISTRATION_INCOMPLETE`)** لتوجيه المستخدم إلى `POST .../complete` (`DEC-EVO-01.4`) ثم إعادة محاولة الرفع بعد النجاح.
  3. **عدم وجود `UserProfile` وعدم وجود تسجيل قابل للاستئناف:** تُرفض العملية بـ **`404 Not Found` (`PROFILE_NOT_FOUND`)** دون أي رفع فيزيائي أو سجل رفع أو إنشاء هوية.
  4. **وجود `RegistrationProcess` بحالة `Completed` مع غياب `UserProfile` (حالة استثنائية لعدم الاتساق):** لا يُنشأ `UserProfile` تلقائياً، ولا يُسمح برفع الوثيقة، وتُسجل الحالة بوضوح للمراقبة والتشخيص مع إرجاع خطأ منظم متفق مع عقود المشروع *(يُحسم رمز الخطأ/حالة HTTP النهائية لهذه الحالة الاستثنائية أثناء التصميم التنفيذي)*.
  5. **الحسابات الإدارية التي لا تمتلك `UserProfile`:** لا تتحول تلقائياً إلى `Customer` ولا تُنشأ لها ملفات هوية؛ يُطبق الرفض المنظم.
  6. **مستخدم لديه `UserProfile` وهويته غير معتمدة (`Unverified` / `ActionRequired` إلخ):** يستمر في رفع وثائق التوثيق الشخصي وإعادة رفعها وفق مساراتها الصحيحة دون عائق.
- **الحفاظ على سيناريوهات التسجيل والتوثيق الأخرى:** لا يغيّر القرار سيناريوهات `Customer` (هوية بشرية واحدة و`UserProfile` واحد)، ولا `Individual Commercial Shipper` (`UserProfile` نفسه + `IndividualCommercialDraft` بعد اعتماد الهوية)، ولا الشاحن عبر منشأة (`OrganizationProfile` بحالة `Draft` قبل اعتماد هوية الممثل؛ منع الرفع والتقديم قبل اعتمادها)، ولا `TransportPartner` (هوية الممثل مستقلة؛ لا `TransportPartnerProfile` قبل اعتماد المنشأة)، ولا `Driver` (`PrimaryIntent = Driver`؛ `DriverLicenseDraftService` ومجال السائق دون تغيير).
- **المسارات المشمولة بالتحقق المستقبلي:** `POST /api/user-management/documents/upload` و`POST /api/user-management/profiles/me/documents/{documentType}` (مع بقاء مسارات المسودات المستقلة `UserProfileDraftService`, `DriverLicenseDraftService`, `CommercialMerchantDraftService`, ومسودات المركبات/المنشآت/شركاء النقل دون تغيير).
- **أثر القرار على قاعدة البيانات:** لا حاجة لتغيير `Schema` أو إضافة جدول/عمود/مفتاح أو `Migration` أو حذف/تحديث بيانات أو `Clean-Slate` ضمن هذا القرار؛ ويجب ألا ينتج عن التغيير البرمجي المستقبلي أي `UserProfile` إضافي بسبب رفع الوثائق.

##### `DEC-EVO-01.6 — Acceptance Criteria & Verification Checklist`
*(متطلبات تحقق مستقبلية بعد التنفيذ؛ بالاستناد للمسارات والاختبارات القائمة مثل `PhysicalDocumentStorageTests`, `Phase6DriverAlignmentContractsTests`, `PhaseBDriverLicenseDraftTests` دون اختراع أسماء اختبارات جديدة):*

**أ. منع الإنشاء التلقائي**
- [ ] `PhysicalDocumentStorageService.UploadDocumentAsync` لا تنشئ أي `UserProfile` — *التحقق:* مراجعة الكود + اختبار وحدة مستقبلي؛ *النتيجة:* عدم استدعاء `UserProfiles.Add`.
- [ ] عدم إنشاء `UserProfile` بقيمة `AccountType = Customer` — *النتيجة:* بقاء عدد `UserProfiles = 0` عند غياب الملف.
- [ ] عدم استخدام الاسم الوهمي `"User"` — *التحقق:* بحث نصي في `PhysicalDocumentStorageService.cs`؛ *النتيجة:* غياب السلسلة `"User"`.
- [ ] عدم إنشاء `UserProfileDraft` — *النتيجة:* بقاء `UserProfileDrafts` دون إدراج.
- [ ] عدم استدعاء `CompleteRegistrationService` من خدمة التخزين — *التحقق:* فحص اعتماديات الـ Constructor في `PhysicalDocumentStorageService`؛ *النتيجة:* صفر اعتماد على خدمات التسجيل.
- [ ] عدم حفظ أي ملف هوية جديد عند غيابه — *النتيجة:* فحص DB بعد المحاولة المرفوضة.

**ب. المستخدم الذي لديه `UserProfile`**
- [ ] نجاح رفع الوثائق للمستخدم ذي `UserProfile` صالح — *النتيجة:* `201 Created` / `200 OK` و`ProfileDocumentDto`.
- [ ] عدم إنشاء سجل شخصي ثانٍ — *النتيجة:* بقاء صف واحد في `user_profiles`.
- [ ] عدم تغير `PrimaryIntent` أو `AccountType` نتيجة الرفع — *النتيجة:* ثبات `account_type`.
- [ ] استمرار الرفع وإعادة الرفع وفق قواعد التوثيق الحالية — *النتيجة:* نجاح الرفع عند `Unverified`/`ActionRequired`.
- [ ] اختبار المسارات مع قيم `Customer` و`Driver` و`TransportPartner` — *الدليل:* اختبارات تكامل مستقبلية للثلاث قيم.

**ج. التسجيل غير المكتمل**
- [ ] عند غياب `UserProfile` ووجود `RegistrationProcess` غير مكتمل بـ `IdentityUserId`، تعاد `409 REGISTRATION_INCOMPLETE` على المسارين (`documents/upload` و`profiles/me/documents/{type}`).
- [ ] عدم تنفيذ الرفع الفيزيائي قبل استكمال التسجيل — *النتيجة:* صفر ملفات على القرص.
- [ ] عدم إنشاء `UserProfile` من خدمة التخزين.
- [ ] استكمال التسجيل عبر `POST .../complete` (`DEC-EVO-01.4`) ينشئ `UserProfile`.
- [ ] نجاح إعادة محاولة رفع الوثيقة بعد الاستكمال.
- [ ] عدم تكرار الهويات أو الوثائق عند إعادة المحاولة.

**د. عدم وجود تسجيل قابل للاستئناف**
- [ ] إعادة `404 PROFILE_NOT_FOUND` على المسارين.
- [ ] عدم إنشاء `UserProfile`.
- [ ] عدم إنشاء ملف فيزيائي على القرص.
- [ ] عدم إنشاء `ProfileDocument`.
- [ ] عدم إنشاء `DocumentUploadOperation` أو أي سجل رفع غير مكتمل.

**هـ. عدم اتساق حالة التسجيل (`RegistrationProcess.Completed` بلا `UserProfile`)**
- [ ] اكتشاف الحالة عند الفحص.
- [ ] عدم إنشاء هوية تلقائية لمعالجتها.
- [ ] عدم رفع الوثيقة.
- [ ] تسجيل خلل اتساق البيانات في `ILogger` بصورة قابلة للتشخيص.
- [ ] إرجاع استجابة API منظمة ومتوافقة مع العقد التنفيذي الذي سيُعتمد لاحقاً.

**و. الحفاظ على أنواع الحسابات**
- [ ] حساب `Customer` بلا `UserProfile` لا يتحول تلقائياً لعميل جديد.
- [ ] حساب `Driver` بلا `UserProfile` لا يتحول إلى `Customer`.
- [ ] حساب `TransportPartner` بلا `UserProfile` لا يتحول إلى `Customer`.
- [ ] الحسابات الإدارية التي لا تتطلب `UserProfile` لا تُنشأ لها ملفات شخصية تلقائياً.

**ز. الحفاظ على مسارات رفع الوثائق الأخرى**
- [ ] استمرار رفع وثائق الهوية من `UserProfileDraftService`.
- [ ] استمرار رفع رخصة القيادة من `DriverLicenseDraftService`.
- [ ] استمرار رفع وثائق التاجر الفردي من `CommercialMerchantDraftService`.
- [ ] استمرار مسارات وثائق المنشأة وشريك النقل والمركبات دون تغيير غير مطلوب.
- [ ] بقاء استثناء `DriverLicenseFront` و`DriverLicenseBack` (`DRIVER_LICENSE_DOCUMENT_EXCLUDED`) فعالاً (`PhaseBDriverLicenseDraftTests`).
- [ ] بقاء ضوابط منع تعديل الوثائق بعد الاعتماد (`DRAFT_APPROVED`) فعالة.

**ح. سلامة عملية الرفع**
- [ ] جميع عمليات الرفض بسبب غياب الملف الشخصي تحدث قبل تخزين الوثيقة (`_uploadCoordinator.ExecuteUploadAsync`).
- [ ] لا تبقى ملفات فيزيائية يتيمة نتيجة `PROFILE_NOT_FOUND`.
- [ ] لا تبقى سجلات عمليات رفع غير مكتملة لنفس الحالة.
- [ ] عدم تكرار الرفع بسبب إعادة الطلب بعد استكمال التسجيل.
- [ ] عدم تغير صلاحية الملفات المرفوعة مسبقاً أو طريقة معاينتها (`GetDocumentStreamAsync` في `PhysicalDocumentStorageTests`).

### ب. تصنيف بقية المسائل
- **قرارات تؤجّل إلى بنود لاحقة:** تصميم `IndividualCommercialProfile` (البند 6)، تصميم `OrganizationProfile` و`OrganizationRepresentative` (البند 7)، توحيد `TransportPartnerProfile` (البند 8)، تحديث `AdminWeb` وشاشات التبديل بين السياقات (البند 9).
- **مسائل محسومة بقرار معماري سابق:** عدم وجود `Cross-Schema FK` (`ADR-DB-06`)، بقاء `AccountType` ثابتاً في `UserProfile` بالقيم الثلاث (`AD-047`)، عدم إلزام حسابات الإدارة بـ `UserProfile`.
- **مسائل تحتاج فحصاً إضافياً لاحقاً:** استعراض كل استدعاءات `PhysicalDocumentStorageService` في الاختبارات للتأكد من عدم اعتمادها على الإنشاء التلقائي لـ `UserProfile`.

---

## 8. متطلبات الاختبار (عند التنفيذ مستقبلاً)
- تحديث اختبارات التسجيل والقنوات (`PhaseC1AccountTypesIntegrationTests`, `PhaseC1AccountTypesAndCommercialTests`, `RegistrationOrchestrationTests`) لتغطي القيم الثلاث (`Customer`, `Driver`, `TransportPartner`) وقناة `WebPlatform`.
- إضافة اختبار تكامل يثبت فشل `CompleteAsync` ثم تعافيه دون ترك `AspNetUser` يتيماً، واختبار يثبت ثبات `AccountType` عبر `prevent_account_type_mutation()`، واختبار يثبت استمرار عمل `SuperAdmin` و`VerificationReviewer` بدون `UserProfile`.

---

## 9. قائمة ما تم حسمه وما لم يتم حسمه
- **محسوم بـ `AD-047`:** نموذج الهوية الواحدة (`AspNetUser` = `UserProfile`)، قيم `PrimaryIntent` الثلاث، ثبات `AccountType`، فصل `Identity` عن `UserManagement`، وعدم إلزام حسابات الإدارة بـ `UserProfile`.
- **محسوم في البند 1:**
  - **`DEC-EVO-01.1`** (`Approved` في 2026-12-03 — إزالة `ProfileType`, `UserProfileType`, `ProfileTypeResolver` وإسقاط `profile_type` وقيده بعد فك الاعتماديات، مع بقاء الجداول التخصصية دون حذف).
  - **`DEC-EVO-01.2`** (`Approved` في 2026-12-03 — اعتماد `Clean-Slate` لقاعدة `hamoola_dev` عند مرحلة تنفيذ البند 1، دون ترحيل البيانات التجريبية القديمة، مع إعادة البذْر والحفاظ على حسابات الإدارة وإعدادات التطوير).
  - **`DEC-EVO-01.3`** (`Approved` في 2026-12-03 — الخيار أ: إنشاء `AspNetUser` و`UserProfile` فقط عند التسجيل وتأجيل الصفات التخصصية لمساراتها، مع بقاء الجداول القديمة دون حذف وتسجيل تبعيات الخدمات المفترضة لوجودها).
  - **`DEC-EVO-01.4`** (`Approved` في 2026-12-03 — الخيار أ: استئناف إنشاء `UserProfile` في `CompleteAsync` عند وجود `IdentityUserId` تحت القفل نفسه مع الإبقاء على الـ Worker ودون تغيير Schema).
  - **`DEC-EVO-01.5`** (`Approved` في 2026-12-03 — الخيار أ: استبدال `CompanyWeb` بـ `WebPlatform` في `ClientChannel`، وتعدد القنوات في `ChannelAccountTypePolicy` وفق المصفوفة المعتمدة والقواعد العشر ومعايير القبول `أ`–`و`، دون تغيير Schema مع ربط توافق السجلات النصية بـ `Clean-Slate`).
  - **`DEC-EVO-01.6`** (`Approved` في 2026-12-03 — الخيار ب: منع الإنشاء التلقائي لـ `UserProfile` داخل `PhysicalDocumentStorageService.UploadDocumentAsync` مع الفصل المعماري، وتصنيف الغياب إلى `409 REGISTRATION_INCOMPLETE` أو `404 PROFILE_NOT_FOUND` أو حالة عدم الاتساق الاستثنائية، دون تغيير Schema).
- **جميع قرارات البند الأول الستة (`DEC-EVO-01.1`–`DEC-EVO-01.6`) أصبحت `Approved`؛** ويبقى تحديد رمز HTTP/الخطأ التنفيذي للحالة الاستثنائية (السيناريو 4 في `DEC-EVO-01.6`) عند مرحلة التصميم التنفيذي.

---

## 10. قرارات البند الثاني المعتمدة المرتبطة بالهوية الشخصية

### `DEC-EVO-02.1`: فصل مسار توثيق الهوية الشخصية عن البيانات التخصصية داخل `UserProfileDraft` *(الحالة: **`Approved`** — الخيار أ، 2026-12-03)*

#### أولاً: القرار المعماري المعتمد (الخيار أ)
1. فك الاعتماد البرمجي لمسار الهوية الشخصية عن `SpecializedPayload` داخل `UserProfileDraftService`.
2. إيقاف إدراج `SpecializedPayload` ضمن Snapshot الهوية الشخصية.
3. عدم اشتراط `SpecializedPayload` في التحقق من جاهزية الهوية الشخصية.
4. عدم السماح لبيانات التخصص بأن تؤثر في استكمال أو تقديم الهوية الشخصية.
5. الاحتفاظ بالأعمدة الفيزيائية الحالية في قاعدة البيانات مؤقتاً، وعدم حذف أي خصائص EF Core أو إعدادات أعمدة أو Migration في هذا القرار، مع تأجيل حذف الأعمدة وإعادة تنظيمها إلى البنود المختصة بها لاحقاً.

#### ثانياً: مصير الأعمدة الحالية في `user_management.user_profile_drafts`
| العنصر / العمود | القرار المعتمد |
|---|---|
| `common_identity_payload` | يستمر ضمن مسودة الهوية الشخصية |
| `specialized_payload` | يتوقف مسار الهوية عن استخدامه، ويبقى العمود في قاعدة البيانات مؤقتاً |
| `commercial_payload`, `commercial_draft_status`, `commercial_edit_version`, `commercial_last_activity_at_utc`, `commercial_updated_at_utc` | تبقى مؤقتاً حتى تحليل وفصل مسار التاجر الفردي في البند السادس |
| `office_foundation_payload`, `office_foundation_draft_status`, `office_foundation_edit_version`, `office_foundation_submission_cycle_id`, `office_foundation_last_activity_at_utc`, `office_foundation_updated_at_utc` | تبقى لأن خدمة تأسيس المكتب (`TransportOfficeFoundationDraftService`) تعتمد عليها |

#### ثالثاً: السيناريوهات الوظيفية الخمسة المستهدفة
1. **تسجيل العميل (`Customer`):** يسجل بتوجه `PrimaryIntent = Customer` ← `AspNetUser` و`UserProfile` ← يستكمل البيانات الشخصية في `common_identity_payload` والوثائق الشخصية ← تكتمل جاهزية الهوية ويُقدَّم للمراجعة دون اشتراط `SpecializedPayload` ودون إنشاء ملف تجاري فردي أو أي ملف تخصصي تلقائياً.
2. **تسجيل التاجر الفردي لاحقاً:** يبدأ من حسابه البشري نفسه بصفة `Customer` ← يوثق هويته الشخصية عبر المسار الموحد ← بعد اعتماد الهوية يبدأ `IndividualCommercialDraft` المستقل؛ ولا تعتمد جاهزية الهوية على `CommercialPayload` ولا يتضمن Snapshot الهوية بيانات التاجر الفردي، ولا يؤدي تقديم الهوية إلى تقديم التجاري أو اعتماده *(فصل `commercial_*` مؤجل للبند 6)*.
3. **تسجيل السائق (`Driver`):** يسجل بتوجه `PrimaryIntent = Driver` ← `AspNetUser` و`UserProfile` فقط ← يوثق هويته الشخصية دون اشتراط `SpecializedPayload`؛ وتبقى رخصة القيادة في `DriverLicenseDraftService`، ولا ينشأ `DriverProfile` تلقائياً، ولا تتأثر قواعد اختيار نمط العمل *(ملف السائق والرخصة في البند 3)*.
4. **ممثل المنشأة الشاحنة:** يسجل بتوجه `PrimaryIntent = Customer` ← `UserProfile` واحد ← يوثق هويته الشخصية مستقلة، ويمكنه إنشاء `OrganizationProfile` بحالة `Draft` قبل اعتماد هويته (دون رفع وثائق المنشأة أو تقديمها قبل اعتماد الهوية)، ولا تتضمن مسودة الهوية بيانات تأسيس المنشأة *(تفاصيل `OrganizationProfile` في البند 7)*.
5. **ممثل `TransportPartner`:** يسجل بتوجه `PrimaryIntent = TransportPartner` ← حساب بشري واحد و`UserProfile` واحد ← يوثق هويته الشخصية دون اشتراط `SpecializedPayload` أو بيانات تأسيس المكتب؛ وتبقى بيانات تأسيس شريك النقل في مسارها المخصص ولا ينشأ `TransportPartnerProfile` تلقائياً *(نقل وفصل بيانات التأسيس في البنود 7–8)*.

#### رابعاً: متطلبات سلوك `UserProfileDraftService` ومستهلكو `SpecializedPayload`
- **مستهلكو `SpecializedPayload` الفعليون في الكود:** `DraftApiEndpoints.cs` (`PUT .../draft/specialized`)، `IUserProfileDraftService.cs`، `UserProfileDraft.cs`، `UserProfileDraftConfiguration.cs`، `UserProfileDraftService.cs` (`UpdateSpecializedDataAsync`, `ValidateReadinessAsync`, `SubmitDraftAsync`, `BuildDraftViewDtoAsync`)، و`DraftInactivityWorker.cs` (`L63-98` كشرط تجميد بعد 90 يوماً). **لا تستخدمه أي من خدمات التجاري أو الرخصة أو المكتب أو الشركة.**
- **السلوك المستقبلي المطلوب:** اعتماد جاهزية الهوية وتحديثها على `CommonIdentityPayload` والوثائق الشخصية الأربع فقط؛ عدم استخدام `SpecializedPayload` شرطاً أو تضمينه في Snapshot الهوية؛ إبقاء `commercial_*` و`office_foundation_*` سليمة؛ وعزل `UpdateSpecializedDataAsync` (`PUT /api/user-management/profiles/me/draft/specialized`) كمسألة تنفيذية مفتوحة (إيقاف تدريجي/توافقي) دون افتراض حذف API ضمن هذا القرار.
- **حدود القرار:** لا يُعدَّل `VerificationPromotionCoordinator` أو `ApplySpecializedProfileData` ضمن `DEC-EVO-02.1` (مؤجلان للنقاش المستقل في `DEC-EVO-02.4`).

#### خامساً: التبعيات المؤجلة وأثر قاعدة البيانات
- **مؤجل:** فصل `commercial_*` نهائياً (البند 6)؛ فصل `office_foundation_*` (البندان 7–8)؛ ملفات السائق (البند 3 وما بعده)؛ إزالة الجداول الفرعية؛ وتعديل `VerificationPromotionCoordinator`/`ApplySpecializedProfileData` (`DEC-EVO-02.4`).
- **أثر قاعدة البيانات:** لا تغيير `Schema`، لا إضافة/حذف أعمدة أو جداول، لا `Migration`، لا تغيير بيانات ولا `Clean-Slate` ضمن هذا القرار.

#### سادساً: `DEC-EVO-02.1 — Acceptance Criteria & Verification Checklist`
*(متطلبات تحقق مستقبلية بعد التنفيذ بالاستناد إلى الاختبارات القائمة مثل `Phase3PersonalIdentityDraftTests`, `UserProfileDraftServiceTests`, `DraftApiIntegrationTests` دون اختراع أسماء اختبارات جديدة):*

**أ. استقلال مسودة الهوية**
- [ ] يستطيع `Customer` إنشاء مسودة هوية وتقديمها دون وجود `SpecializedPayload` — *الدليل:* اختبار خدمة/تكامل بـ `CommonIdentityPayload` + 4 صور فقط ← نجاح `ValidateReadinessAsync` و`SubmitDraftAsync`.
- [ ] يستطيع `Driver` إنشاء مسودة هوية وتقديمها دون وجود `SpecializedPayload` — *الدليل:* نفس الاختبار بقيمة `Driver`.
- [ ] يستطيع `TransportPartner` إنشاء مسودة هوية وتقديمها دون وجود `SpecializedPayload` — *الدليل:* نفس الاختبار بقيمة `TransportPartner` (دون خطأ `SpecializedData`).
- [ ] لا تحتاج جاهزية الهوية الشخصية إلى بيانات تخصصية — *الدليل:* `missingFields` في `DraftReadinessDto` يخلو من `SpecializedData`.
- [ ] لا يؤدي غياب `SpecializedPayload` إلى منع تقديم الهوية.
- [ ] لا يتغير مسار الهوية عند اكتساب صفة تجارية أو إنشاء منشأة مستقلة.

**ب. Snapshot الهوية الشخصية**
- [ ] لا يتضمن Snapshot الهوية الشخصية `SpecializedPayload` — *الدليل:* فحص `VerificationSnapshot.SnapshotDataPayload` بعد `SubmitDraftAsync` (`UserProfileDraftServiceTests`).
- [ ] لا تُدمج بيانات التاجر الفردي في Snapshot الهوية.
- [ ] لا تُدمج بيانات تأسيس المكتب في Snapshot الهوية.
- [ ] يحتوي Snapshot على بيانات الهوية الشخصية المطلوبة فقط.
- [ ] تستمر عملية إنشاء واسترجاع Snapshot الهوية بصورة صحيحة.

**ج. استقلال دورات المسارات الأخرى**
- [ ] يستمر عمل حقول `commercial_*` اللازمة للمسارات التجارية الحالية.
- [ ] يستمر عمل حقول `office_foundation_*` اللازمة لخدمة تأسيس المكتب (`TransportOfficeVerificationTests`, `TransportOfficeE2EIntegrationTests`).
- [ ] لا تتأثر `TransportOfficeFoundationDraftService`.
- [ ] لا تتأثر مسودات التاجر الفردي (`CommercialMerchantDraftService`).
- [ ] لا تتأثر خدمات رخصة القيادة (`DriverLicenseDraftService`) أو مسارات السائق.
- [ ] لا يؤدي تحديث بيانات أحد المسارات إلى تغيير بيانات مسار الهوية الشخصية.

**د. اختلاف `PrimaryIntent`**
- [ ] تعمل مسودة الهوية بالطريقة نفسها من حيث متطلبات الهوية الأساسية مع `Customer` و`Driver` و`TransportPartner`.
- [ ] لا تتطلب الهوية الشخصية إنشاء أي ملف تخصصي.
- [ ] لا تعتمد جاهزية الهوية على النوع القديم للحساب أو على وجود ملف تخصصي.

**هـ. الحفاظ على بنية قاعدة البيانات**
- [ ] تبقى الأعمدة الحالية (`specialized_payload`, `commercial_*`, `office_foundation_*`) موجودة خلال هذا القرار.
- [ ] لا تُحذف أي خصائص EF Core في `UserProfileDraft` أو `UserProfileDraftConfiguration` بما يخل بالتوافق مع الخدمات الأخرى.
- [ ] لا توجد Migration ضمن هذا القرار، ويظل تطابق EF Core مع البنية الفعلية للقاعدة محفوظاً.

**و. اختبارات عدم التداخل**
- [ ] تقديم الهوية لا يضيف بيانات تخصصية إلى Snapshot.
- [ ] تقديم الهوية لا يغير بيانات التاجر الفردي ولا بيانات تأسيس المكتب.
- [ ] وجود بيانات تجارية أو بيانات تأسيس مكتب لا يمنع تقديم الهوية.
- [ ] لا تؤدي إعادة إرسال الهوية إلى تكرار أو خلط بيانات المسارات الأخرى.

---

### `DEC-EVO-02.2`: تمثيل شرط اعتماد الهوية الشخصية اللازم لأهلية الشحن الشخصي وفق `AD-047` *(الحالة: **`Approved`** — الخيار أ، 2026-12-03)*

#### أولاً: القرار المعماري المعتمد (الخيار أ)
1. اعتماد **`UserProfile.IsIdentityApproved == true`** مصدراً وحيداً للحقيقة لاجتياز شرط اعتماد الهوية الشخصية اللازم لأهلية الشحن الشخصي وفق `AD-047`.
2. تسري هذه القاعدة بالتساوي على التوجهات الأساسية الثلاثة: `Customer` و`Driver` و`TransportPartner`، بغض النظر عن `PrimaryIntent`.
3. **عدم إضافة** عمود جديد باسم `is_personal_shipping_eligible`، وعدم إنشاء أي حالة مستقلة مكررة في قاعدة البيانات؛ لأن اعتماد الهوية الشخصية ممثَّل بالفعل في `UserProfile.IsIdentityApproved` (`is_identity_approved`).

#### ثانياً: السيناريوهات الوظيفية الخمسة المستهدفة
1. **السيناريو 1 — العميل (`Customer`):**
   - يسجل الشخص بتوجه `PrimaryIntent = Customer` ← ينشأ له `AspNetUser` و`UserProfile` ← يستكمل توثيق هويته الشخصية وتُقدَّم للمراجعة ← عند اعتماد الإدارة للهوية تصبح `IsIdentityApproved = true` ← يستوفي الشخص شرط اعتماد الهوية اللازم لأهلية الشحن الشخصي وفق `AD-047`، دون اشتراط وجود `IndividualCommercialProfile` أو `OrganizationProfile`.
2. **السيناريو 2 — السائق (`Driver`):**
   - يسجل الشخص بتوجه `PrimaryIntent = Driver` ← ينشأ له حساب بشري واحد و`UserProfile` واحد ← يستكمل توثيق هويته الشخصية ورخصة القيادة في مسارين مستقلين ← عند اعتماد الهوية الشخصية تصبح `IsIdentityApproved = true` ← يستوفي الشخص شرط اعتماد الهوية اللازم لأهلية الشحن الشخصي وفق القاعدة المعتمدة؛ **ولا يعني ذلك** اعتماد رخصة القيادة أو تأهيله للعمل كسائق مستقل أو سائق شركة، وتبقى أهلية السائق المهنية خاضعة لسيناريو السائق وقراراته المستقلة.
3. **السيناريو 3 — ممثل شريك النقل (`TransportPartner`):**
   - يسجل الشخص بتوجه `PrimaryIntent = TransportPartner` ← ينشأ له حساب بشري واحد و`UserProfile` واحد ← يستكمل توثيق هويته الشخصية ← عند اعتماد هويته تصبح `IsIdentityApproved = true` ← يستوفي الشخص شرط اعتماد الهوية اللازم لأهلية الشحن الشخصي وفق القاعدة المعتمدة؛ **ولا يعني ذلك** اعتماد منشأة النقل التي يمثلها، ولا إنشاء أو اعتماد `TransportPartnerProfile`، وتبقى أهلية المنشأة ومسار اعتمادها منفصلين تماماً.
4. **السيناريو 4 — هوية غير معتمدة (`IsIdentityApproved = false`):**
   - عندما تكون `IsIdentityApproved = false`، لم يجتز المستخدم شرط اعتماد الهوية اللازمة لأهلية الشحن الشخصي بعد؛ ويظل بإمكانه استكمال مسار توثيق الهوية وفق الحالات والإجراءات المسموحة له، دون اعتبار ذلك حصولاً على الأهلية.
5. **السيناريو 5 — طلب تصحيح الهوية (`ActionRequired`):**
   - إذا طلبت الإدارة تصحيح الهوية، لا تُعتبر الهوية معتمدة ولا يتحقق شرط أهلية الشحن الشخصي من اعتماد الهوية؛ ويستطيع المستخدم استكمال التصحيح وإعادة التقديم، وعند اعتماد الهوية مجدداً تصبح `IsIdentityApproved = true` وفق عملية الترقية المعتمدة ودورة مراجعة الهوية الحالية دون اختراع حالات جديدة.

#### ثالثاً: الحدود المعمارية للقرار
1. `IsIdentityApproved` يمثل اعتماد الهوية الشخصية.
2. اجتياز شرط الهوية لأهلية الشحن الشخصي نتيجة مترتبة على اعتماد الهوية وفق `AD-047`.
3. اعتماد الهوية لا يساوي اعتماد الصفة التجارية الفردية (`IndividualCommercialProfile`).
4. اعتماد الهوية لا يساوي اعتماد المنشأة (`OrganizationProfile` / `TransportPartnerProfile`).
5. اعتماد الهوية لا يساوي اعتماد رخصة السائق.
6. اعتماد الهوية لا يساوي الأهلية المهنية أو التشغيلية لأي نشاط تخصصي.
7. لا يجوز ربط شرط أهلية الشحن الشخصي بقيمة `PrimaryIntent`.
8. لا يجوز اشتراط وجود ملف تخصصي حتى يستوفي الشخص شرط الهوية اللازمة لأهلية الشحن الشخصي.
- **ملكية الحقل:** يظل `IsIdentityApproved` مملوكاً لمسار اعتماد الهوية الشخصية فقط، ولا يجوز لمسارات التاجر أو السائق أو المنشأة تغييره نيابةً عن مراجعة الهوية.

#### رابعاً: حدود النطاق — خارج `DEC-EVO-02.2` تماماً
لا يتناول هذا القرار ولا يحسم أياً من الموضوعات التالية، وتبقى خارج نطاقه دون إضافة قواعد أو قيم أو قيود لها:
- الحد الأعلى لقيمة الشحنات الشخصية.
- عدد الشحنات المسموح بها.
- أنواع الشحن التي يمكن تنفيذها شخصياً.
- وسائل الدفع المتاحة.
- الحدود التشغيلية الفاصلة بين الشحن الشخصي والتجاري.
- صلاحيات إنشاء طلبات الشحن أو تنفيذها.
- تفاصيل التسعير أو الدفع أو المحفظة أو التسوية.

#### خامساً: التغييرات التقنية المطلوبة مستقبلاً وأثر قاعدة البيانات
- **متطلبات التنفيذ اللاحق (دون افتراض تنفيذ أي تغيير برمجي حالياً):**
  1. استخدام `UserProfile.IsIdentityApproved` كمصدر الحقيقة.
  2. ضمان عدم تقييد القاعدة بـ `Customer` فقط، وتطبيقها بالتساوي على `Customer` و`Driver` و`TransportPartner`.
  3. عدم إضافة عمود مستقل مكرر لأهلية الشحن الشخصي.
  4. إبقاء مسارات اعتماد التاجر الفردي والمنشأة ورخصة السائق مستقلة.
  5. عدم تغيير قيمة `IsIdentityApproved` إلا من خلال مسار اعتماد الهوية الشخصية المعتمد (`VerificationPromotionCoordinator` / مسار ترقية الهوية).
  6. التحقق من مستهلكي الحقل الحاليين في وحدة `UserManagement` (مثل `UserProfileApplicationService`, `ProfileVerificationApplicationService`, `PostgreSqlProfileVerificationStatusReader`, `UserProfileDraftService`, `DriverOperationalEligibilityService`, `FinalDriverVerificationCoordinator`, `CommercialVerificationCoordinator`, `CompanyRepresentativeGovernanceCoordinator`, `TransportOffice*`, `TransportCompany*`, `PhysicalDocumentStorageService`, `DailyTransitionSweeper`) والتأكد من عدم وجود تعارض مع أي استخدام آخر له.
- **أثر قاعدة البيانات:** لا تغيير `Schema`، لا `Migration`، لا إضافة جدول أو عمود، لا تعديل بيانات، ولا `Clean-Slate`؛ ومصدر الحقيقة هو عمود `is_identity_approved` القائم حالياً في `user_management.user_profiles`.

#### سادساً: `DEC-EVO-02.2 — Acceptance Criteria & Verification Checklist`
*(متطلبات تحقق مستقبلية بعد التنفيذ بالاستناد إلى الاختبارات القائمة مثل `Phase1PersonalIdentityModelTests`, `Phase3PersonalIdentityDraftTests`, `Phase4PromotionVersionsAndDriverGuardTests`, `Phase6DriverAlignmentContractsTests`, `PhaseC2CompanyMerchantPhase2Tests`, `TransportOfficeVerificationTests`, `TransportOfficeE2EIntegrationTests`, `TransportCompanyPhase7ComprehensiveScenariosTests`, `Phase4VerificationDecisionLifecycleIntegrationTests`, `GateValidationTests` دون اختراع أسماء اختبارات غير موجودة):*

**أ. مصدر الحقيقة**
- [ ] يعتمد شرط أهلية الهوية للشحن الشخصي على `UserProfile.IsIdentityApproved` — *طريقة التحقق:* مراجعة الكود واختبار وحدة/تكامل — *النتيجة المتوقعة والدليل:* قراءة `IsIdentityApproved` مباشرة في خدمات التحقق من الأهلية دون وسيط مكرر.
- [ ] لا يوجد عمود جديد باسم `is_personal_shipping_eligible` — *طريقة التحقق:* فحص `UserProfile` و`UserProfileConfiguration` و`UserManagementDbContextModelSnapshot` — *النتيجة المتوقعة والدليل:* خلو الكيان والنموذج من أي خاصية/عمود بهذا الاسم (`Phase1PersonalIdentityModelTests`).
- [ ] لا يوجد مصدر حقيقة مكرر أو متعارض مع `IsIdentityApproved` — *طريقة التحقق:* تتبع استهلاك `IsIdentityApproved` — *النتيجة المتوقعة والدليل:* تطابق النتيجة مع `UserProfile.IsIdentityApproved` في جميع نقاط القراءة.
- [ ] لا يتأثر تحقق الشرط باختلاف `PrimaryIntent` — *طريقة التحقق:* اختبار معاملي للقيم `Customer`, `Driver`, `TransportPartner` — *النتيجة المتوقعة والدليل:* استيفاء الشرط متى كانت `IsIdentityApproved == true` لكل القيم الثلاث.

**ب. `Customer`**
- [ ] عند اعتماد هوية `Customer` تصبح `IsIdentityApproved = true` — *طريقة التحقق:* اختبار ترقية الهوية (`Phase4PromotionVersionsAndDriverGuardTests` / تكامل) — *النتيجة المتوقعة والدليل:* `Assert.True(profile.IsIdentityApproved)`.
- [ ] يستوفي شرط الهوية اللازم لأهلية الشحن الشخصي — *طريقة التحقق:* فحص نتيجة تحقق أهلية الهوية للشحن الشخصي — *النتيجة المتوقعة والدليل:* تحقق الشرط فور اعتماد الهوية.
- [ ] لا يشترط وجود ملف تجاري فردي — *طريقة التحقق:* تنفيذ السيناريو دون وجود سجل في `individual_commercial_profiles` / `individual_merchant_profiles` — *النتيجة المتوقعة والدليل:* نجاح تحقق الشرط دون ملف تجاري.
- [ ] لا يشترط وجود منشأة تجارية — *طريقة التحقق:* تنفيذ السيناريو دون وجود `OrganizationProfile` — *النتيجة المتوقعة والدليل:* نجاح تحقق الشرط دون منشأة.

**ج. `Driver`**
- [ ] عند اعتماد هوية `Driver` تصبح `IsIdentityApproved = true` — *طريقة التحقق:* اختبار اعتماد هوية حساب `PrimaryIntent = Driver` (`Phase4PromotionVersionsAndDriverGuardTests`) — *النتيجة المتوقعة والدليل:* `Assert.True(profile.IsIdentityApproved)`.
- [ ] يستوفي شرط الهوية اللازم لأهلية الشحن الشخصي — *طريقة التحقق:* فحص تحقق الشرط عند `IsIdentityApproved = true` — *النتيجة المتوقعة والدليل:* استيفاء الشرط رغم `PrimaryIntent = Driver`.
- [ ] لا يتطلب ذلك اعتماد رخصة القيادة — *طريقة التحقق:* تنفيذ السيناريو برخصة غير معتمدة أو غائبة — *النتيجة المتوقعة والدليل:* عدم حجب شرط الهوية الشخصية بسبب الرخصة.
- [ ] لا يتحول إلى سائق مهني مؤهل تلقائياً — *طريقة التحقق:* فحص `DriverOperationalEligibilityService` / `FinalDriverVerificationCoordinator` (`Phase6DriverAlignmentContractsTests`) — *النتيجة المتوقعة والدليل:* بقاء الأهلية المهنية غير مستوفاة عند غياب الرخصة/المركبة المعتمدة.
- [ ] لا تتغير أهلية السائق المهنية نتيجة هذا القرار وحده — *طريقة التحقق:* مقارنة حالة الأهلية التشغيلية للسائق قبل وبعد القرار — *النتيجة المتوقعة والدليل:* بقاء اشتراطات الرخصة والمركبة كما هي.

**د. `TransportPartner`**
- [ ] عند اعتماد هوية ممثل `TransportPartner` تصبح `IsIdentityApproved = true` — *طريقة التحقق:* اختبار اعتماد هوية حساب `PrimaryIntent = TransportPartner` (`TransportOfficeVerificationTests`, `TransportOfficeE2EIntegrationTests`) — *النتيجة المتوقعة والدليل:* `Assert.True(profile.IsIdentityApproved)`.
- [ ] يستوفي الشخص شرط الهوية اللازم لأهلية الشحن الشخصي — *طريقة التحقق:* فحص تحقق الشرط للحساب عند `IsIdentityApproved = true` — *النتيجة المتوقعة والدليل:* استيفاء الشرط الشخصي دون اشتراط اعتماد المنشأة.
- [ ] لا يعني ذلك اعتماد المنشأة — *طريقة التحقق:* فحص حالة المنشأة (`IsFoundationApproved` / `IsCommercialApproved`) — *النتيجة المتوقعة والدليل:* بقاء المنشأة غير معتمدة ما لم تستكمل مسارها.
- [ ] لا يعني ذلك إنشاء `TransportPartnerProfile` — *طريقة التحقق:* فحص جداول المنشأة بعد اعتماد الهوية — *النتيجة المتوقعة والدليل:* عدم إنشاء أي سجل منشأة تلقائياً.
- [ ] لا تختلط أهلية الشخص الشخصية بحالة المنشأة — *طريقة التحقق:* اختبار مستخدم بهوية معتمدة ومنشأة غير معتمدة أو مرفوضة (`TransportOfficeVerificationTests`) — *النتيجة المتوقعة والدليل:* بقاء شرط الهوية الشخصية متحققاً واستقلال حالة المنشأة عنه.

**هـ. حالات الهوية غير المعتمدة**
- [ ] لا يستوفي المستخدم شرط اعتماد الهوية للشحن الشخصي إذا كانت `IsIdentityApproved = false` — *طريقة التحقق:* اختبار حالة البداية (`Phase3PersonalIdentityDraftTests`) — *النتيجة المتوقعة والدليل:* `IsIdentityApproved == false` وعدم اجتياز الشرط.
- [ ] حالات `Submitted` و`ActionRequired` لا تُعامل باعتبارها اعتماداً نهائياً — *طريقة التحقق:* فحص `UserProfile.IsIdentityApproved` أثناء `Submitted` و`ActionRequired` — *النتيجة المتوقعة والدليل:* بقاء `IsIdentityApproved == false`.
- [ ] يستطيع المستخدم متابعة إجراءات التصحيح وإعادة التقديم وفق المسار الحالي — *طريقة التحقق:* اختبار دورة `ActionRequired` ← إعادة تقديم مسودة الهوية — *النتيجة المتوقعة والدليل:* قبول إعادة التقديم عبر المسار الحالي دون حالات جديدة.
- [ ] عند اعتماد الهوية تتغير نتيجة تحقق الشرط بصورة صحيحة — *طريقة التحقق:* اعتماد المراجعة بعد إعادة التقديم — *النتيجة المتوقعة والدليل:* تحول `IsIdentityApproved` إلى `true` واجتياز الشرط.

**و. حماية الاستقلال بين المسارات**
- [ ] لا يؤدي اعتماد الهوية إلى اعتماد `IndividualCommercialProfile` — *طريقة التحقق:* فحص الجداول التجارية بعد اعتماد الهوية — *النتيجة المتوقعة والدليل:* عدم تغيير حالة الاعتماد التجاري.
- [ ] لا يؤدي اعتماد الهوية إلى اعتماد `OrganizationProfile` — *طريقة التحقق:* فحص حالة المنشأة بعد اعتماد الهوية (`PhaseC2CompanyMerchantPhase2Tests`) — *النتيجة المتوقعة والدليل:* بقاء المنشأة غير معتمدة.
- [ ] لا يؤدي اعتماد الهوية إلى اعتماد رخصة القيادة — *طريقة التحقق:* فحص حالة الرخصة بعد اعتماد الهوية — *النتيجة المتوقعة والدليل:* بقاء حالة الرخصة مستقلة.
- [ ] لا يؤدي اعتماد الهوية إلى إنشاء ملفات تخصصية تلقائية — *طريقة التحقق:* فحص الجداول التخصصية بعد ترقية الهوية — *النتيجة المتوقعة والدليل:* عدم إدراج صفوف تخصصية تلقائياً.
- [ ] لا يتغير `PrimaryIntent` نتيجة تحقق أهلية الشحن الشخصي — *طريقة التحقق:* فحص `UserProfile.AccountType` قبل وبعد الاعتماد — *النتيجة المتوقعة والدليل:* ثبات `AccountType`.
- [ ] لا تتغير الملكية القانونية أو المالية لأي ملف نتيجة القرار — *طريقة التحقق:* مراجعة عقود وبيانات الملفات — *النتيجة المتوقعة والدليل:* عدم تعديل أي ملكية قانونية أو مالية.

**ز. قاعدة البيانات**
- [ ] لا تتم إضافة عمود `is_personal_shipping_eligible` — *طريقة التحقق:* فحص `UserProfileConfiguration` و`UserManagementDbContextModelSnapshot` — *النتيجة المتوقعة والدليل:* عدم وجود العمود.
- [ ] لا تتم إضافة جدول جديد — *طريقة التحقق:* فحص `UserManagementDbContextModelSnapshot` — *النتيجة المتوقعة والدليل:* ثبات قائمة الجداول.
- [ ] لا تتم إضافة `Migration` — *طريقة التحقق:* فحص مجلد `Migrations` — *النتيجة المتوقعة والدليل:* عدم وجود أي ملف Migration خاص بـ `DEC-EVO-02.2`.
- [ ] يستمر استخدام `is_identity_approved` الحالي — *طريقة التحقق:* فحص `UserProfileConfiguration.cs` — *النتيجة المتوقعة والدليل:* بقاء الربط `HasColumnName("is_identity_approved")`.
- [ ] لا توجد حقول مكررة لأهلية الهوية — *طريقة التحقق:* مراجعة أعمدة `user_management.user_profiles` — *النتيجة المتوقعة والدليل:* وجود `is_identity_approved` وحده ممثلاً لاعتماد الهوية.

---

### `DEC-EVO-02.3`: توحيد سلوك تعديل مسودة الهوية الشخصية بعد الاعتماد *(الحالة: **`Approved`** — الخيار أ، 2026-12-03)*

#### أولاً: المشكلة الحالية (`As-Is` المثبت في الكود)
| الحالة الحالية | السلوك الحالي المثبت |
|---|---|
| `Driver` | منع تعديل مسودة الهوية المعتمدة وإرجاع `409 DRAFT_APPROVED` عبر `ValidateDraftNotApproved<T>` (`UserProfileDraftService.cs:1334-1348`) |
| أنواع الحسابات القديمة الأخرى (`AccountType != UserAccountType.Driver`) | السماح بإعادة فتح المسودة المعتمدة وتحويل `DraftStatus` من `"Approved"` إلى `"Draft"` عند التعديل عبر `ReopenApprovedDraftIfAllowed` (`UserProfileDraftService.cs:1357-1364`، استناداً إلى تعليق `AD-013`) |
| مسار التخزين القديم (`PhysicalDocumentStorageService.UploadDocumentAsync`) | يمنع الرفع أصلاً لجميع أنواع الحسابات (بما فيها `Customer`) عند اعتماد الهوية أو المسودة (`IsIdentityOrProfileApprovedAsync`, `L277-303`) ويرجع `DRAFT_APPROVED` (`409` في `ProfileApiEndpoints` و`DocumentStorageApiEndpoints`) |

هذا التفاوت في `UserProfileDraftService` ناتج عن منطق قديم يعتمد على نوع الحساب (`UserAccountType.Driver` مقابل غيره)، ولم يعد متوافقاً مع `PrimaryIntent` بالقيم الثلاث المعتمدة.

#### ثانياً: القرار المعماري النهائي (الخيار أ)
1. عندما تُعتمد الهوية الشخصية للمستخدم، **يُمنع فتح مسودة الهوية الشخصية المعتمدة مرة أخرى للتعديل المباشر**، ويُطبق المنع بالتساوي على جميع قيم `PrimaryIntent` المعتمدة:
   - `Customer`
   - `Driver`
   - `TransportPartner`
2. لا يجوز أن يختلف سلوك السماح بالتعديل أو منعه باختلاف `PrimaryIntent` أو أي نوع حساب قديم.
3. عند محاولة تعديل مسودة هوية شخصية سبق اعتمادها، يرفض النظام العملية باستخدام:
   - **HTTP Status:** `409 Conflict`
   - **Error Code:** `DRAFT_APPROVED`
4. يُحفظ هذا المنع لحماية النسخة المعتمدة من الهوية والبيانات الرسمية الناتجة عنها، ومنع تغيير مسودة سبق استخدامها في اعتماد رسمي.
5. تُعالج التعديلات اللاحقة التي تطرأ بعد اعتماد الهوية مستقبلاً من خلال مسار مستقل لطلبات تعديل الهوية وفق **`AD-038`**، بعد تصميمه واعتماده في نطاق مستقل (ولا يتضمن هذا القرار تصميمه أو تنفيذه الآن).

#### ثالثاً: مصدر تحديد حالة الاعتماد
- يعتمد القرار على **`UserProfile.IsIdentityApproved == true`** (بالارتباط مع `DEC-EVO-02.2`) بوصفه المؤشر المعتمد لاجتياز اعتماد الهوية الشخصية، مع التحقق من حالة المسودة (`draft.DraftStatus == "Approved"`) في حاجز `ValidateDraftNotApproved`.
- لا يعتمد المنع على `PrimaryIntent` ولا يقتصر على `Driver`، ولا يُضاف حقل جديد لتكرار حالة اعتماد الهوية.
- يظل التمييز قائماً بين: (1) حالة اعتماد الهوية الشخصية (`IsIdentityApproved`)، (2) حالة مسودة الهوية (`UserProfileDraft.DraftStatus`)، (3) حالة ملفات المستخدم التخصصية المستقلة، (4) طلبات التعديل المستقبلية وفق `AD-038`.

#### رابعاً: حدود القرار وما لا يشمله
- **يشمل القرار:** مسودة الهوية الشخصية فقط؛ جميع المستخدمين بالقيم الثلاث المعتمدة؛ جميع مسارات التعديل المباشر (API أو خدمة داخلية) التي تغير بيانات مسودة الهوية؛ حماية المسودة والنسخة الرسمية المعتمدة؛ وتوحيد استجابة الرفض إلى `409 DRAFT_APPROVED`.
- **لا يشمل القرار:** إنشاء أو تنفيذ مسار `AD-038`؛ تعديل مسار رخصة القيادة أو ملف السائق المهني؛ تعديل بيانات المركبات أو تخصيصها؛ تعديل ملف التاجر الفردي أو بياناته التجارية؛ تعديل بيانات المنشآت أو مستنداتها أو مسار `TransportPartner`؛ تغيير دورة حياة المسودة قبل اعتماد الهوية؛ تغيير قواعد إعادة التقديم أو التصحيح أو الرفض أو انتهاء الصلاحية؛ تعديل `IsIdentityApproved` أو ملكيته؛ أو أي تعديل في قاعدة البيانات (`Schema` / أعمدة / جداول / `Migration`).
- **ملاحظة:** نطاق القرار هو منع التعديل المباشر لمسودة الهوية الشخصية بعد الاعتماد، وليس تجميد جميع ملفات المستخدم أو بياناته التخصصية.

#### خامساً: السيناريوهات الوظيفية التسعة المعتمدة
1. **السيناريو 1 — العميل (`Customer`) بعد اعتماد الهوية:** يسجل بتوجه `Customer` ← ينشئ مسودة الهوية ويستكملها ويرسلها ← تُعتمد الهوية وتصبح `UserProfile.IsIdentityApproved = true` ← يحاول تعديل مسودة الهوية المعتمدة مباشرة ← يرفض النظام العملية بـ `409 Conflict` (`DRAFT_APPROVED`) وتبقى البيانات الرسمية والنسخة المعتمدة دون تعديل.
2. **السيناريو 2 — السائق (`Driver`) بعد اعتماد الهوية:** يسجل بتوجه `Driver` ← ينشئ مسودة الهوية ويقدمها ← تُعتمد الهوية وتصبح `IsIdentityApproved = true` ← يحاول تعديل المسودة المعتمدة مباشرة ← يرفض النظام ويرجع `409 DRAFT_APPROVED` دون تغيير النسخة الرسمية *(مع التأكيد أن اعتماد الهوية لا يعني اعتماد رخصة القيادة أو الأهلية المهنية ولا يغيّر مسارهما)*.
3. **السيناريو 3 — ممثل شريك النقل (`TransportPartner`) بعد اعتماد هويته الشخصية:** يسجل بتوجه `TransportPartner` ← ينشئ مسودة الهوية بصفته شخصاً طبيعياً ويقدمها ← تُعتمد هويته وتصبح `IsIdentityApproved = true` ← يحاول تعديل مسودته المعتمدة مباشرة ← يرفض النظام ويرجع `409 DRAFT_APPROVED` دون تغيير البيانات الرسمية *(مع التأكيد أن اعتماد هوية الممثل لا يعني اعتماد المنشأة أو إنشاء/اعتماد `TransportPartnerProfile`)*.
4. **السيناريو 4 — محاولة التعديل من واجهة مختلفة:** عند اعتماد الهوية، يحاول المستخدم التعديل من واجهة التطبيق ثم عبر استدعاء API مباشر أو مسار خدمة داخلي ← يرفض النظام التعديل في طبقة الخدمة/API المسؤولة عن قبول التعديل في جميع المسارات، ولا يعتمد المنع على إخفاء زر في الواجهة.
5. **السيناريو 5 — تكرار محاولة تعديل المسودة المعتمدة:** عند تكرار محاولة التعديل بعد استلام `409 DRAFT_APPROVED` ← يعيد النظام النتيجة نفسها دون فتح المسودة أو تغيير حالة الاعتماد أو إنشاء نسخة معدلة.
6. **السيناريو 6 — مستخدم لم تعتمد هويته بعد (`IsIdentityApproved = false`):** عند محاولة تعديل مسودة هويته قبل الاعتماد، لا يُطبق منع `DEC-EVO-02.3`، ويستمر سلوك التعديل وفق دورة حياة المسودة المعمول بها دون تغيير قواعد `Submitted` أو `ActionRequired` أو `Rejected`.
7. **السيناريو 7 — حماية البيانات الرسمية المعتمدة:** بعد حفظ البيانات الرسمية والنسخة المعتمدة وفق مسار الترقية الحالي، تبقى البيانات الرسمية والنسخة المعتمدة وإصداراتها ثابتة كما هي عند رفض محاولة التعديل المباشر.
8. **السيناريو 8 — عدم التأثير على الملفات التخصصية:** عند اعتماد الهوية الشخصية، لا يؤدي منع تعديل مسودة الهوية الشخصية إلى منع تعديل المسارات التخصصية المستقلة (مثل رخصة القيادة أو البيانات التجارية أو المنشآت).
9. **السيناريو 9 — مسار تعديل الهوية المستقبلي وفق `AD-038`:** تُعالج تعديلات ما بعد الاعتماد مستقبلاً عبر طلب تعديل مستقل وفق `AD-038` دون إعادة فتح مسودة الهوية المعتمدة مباشرة؛ ولا ينشئ هذا القرار API أو خدمة أو جدولاً أو دورة حياة لـ `AD-038` الآن، ويؤجل تصميمه لنطاق مستقل.

#### سادساً: الأثر التقني المتوقع عند التنفيذ وتصنيف نطاق حواجز التعديل (فحص Read-Only للكود الحالي)
> **القاعدة المعمارية لنطاق الحواجز:** منع التعديل المعتمد في `DEC-EVO-02.3` يخص حصراً **التعديل المباشر لمسودة الهوية الشخصية بعد اعتماد الهوية**، ولا يعني منع جميع العمليات على كيان `UserProfileDraft` أو كل البيانات المرتبطة به. يجب أن يرتبط تطبيق الحاجز بنوع البيانات أو العملية أو نوع المستند المستهدف، وليس بمجرد أن `UserProfile.IsIdentityApproved == true`.

##### 1. جدول تصنيف عمليات `UserProfileDraftService` السبع
| العملية (`UserProfileDraftService`) | نقطة النهاية المقابلة (`DraftApiEndpoints`) | البيانات / الجزء المعدَّل فعلياً | النطاق (هوية / تخصص / مشترك) | هل تخضع لمنع `DEC-EVO-02.3`؟ | الدليل الفعلي من الكود |
|---|---|---|---|---|---|
| **`UpdatePersonalIdentityAsync`** | `PUT /api/user-management/profiles/me/draft/identity` | `draft.CommonIdentityPayload` (حقوق الهوية الـ 12) | **هوية شخصية فقط** | **نعم** (`409 DRAFT_APPROVED` لجميع التوجهات) | `UserProfileDraftService.cs:82-199`؛ يستدعي `ValidateDraftNotApproved` (`L116`) و`ReopenApprovedDraftIfAllowed` (`L121`) |
| **`UpdateSpecializedDataAsync`** | `PUT /api/user-management/profiles/me/draft/specialized` | `draft.SpecializedPayload` | **بيانات تخصصية** (مفصولة عن الهوية في `DEC-EVO-02.1`) | **لا** (لا تخضع تلقائياً لمنع الهوية الشخصية وحده؛ ومصيرها التنفيذي مفتوح) | `UserProfileDraftService.cs:201-310`؛ يستدعي `ValidateDraftNotApproved` (`L221`) و`ReopenApprovedDraftIfAllowed` (`L226`) على السجل المشترك |
| **`ResumeDraftAsync`** | `POST /api/user-management/profiles/me/draft/resume` | `draft.DraftStatus` (`Frozen` ← `Draft`)، `ResumedAtUtc` | **دورة حياة مسودة الهوية الشخصية** (لا يمس `commercial_draft_status` ولا `office_foundation_draft_status`) | **نعم** (لمنع إعادة فتح/استئناف مسودة الهوية المعتمدة) | `UserProfileDraftService.cs:312-373`؛ يستدعي `ValidateDraftNotApproved` (`L332`) |
| **`SubmitDraftAsync`** | `POST /api/user-management/profiles/me/draft/submit` | `draft.DraftStatus` (`Submitted`) وإنشاء `VerificationSnapshot` و`VerificationRequest` (`PersonalIdentity`) | **هوية شخصية** (بعد فصل `SpecializedPayload` في `DEC-EVO-02.1`) | **نعم** (يُمنع إعادة إرسال مسودة الهوية المعتمدة مباشرة) | `UserProfileDraftService.cs:540-824`؛ يستدعي `ValidateDraftNotApproved` (`L560`) |
| **`UploadDraftDocumentAsync`** | `POST /api/user-management/profiles/me/draft/documents` | إنشاء `ProfileDocument` + `DocumentUploadOperation` (`DraftUpload`) وتحديث `draft.EditVersion` | **مشترك حسب `documentType`** (يستثني رخصة القيادة فقط، ولا يقصر المدخلات على مستندات الهوية الأربع) | **نعم لمستندات الهوية الشخصية فقط**؛ أما الأنواع التخصصية/الأخرى فـ**نقطة مفتوحة** تحتاج فصلاً حسب نوع المستند | `UserProfileDraftService.cs:825-924`؛ يستثني `ExcludedLicenseDocumentTypes` (`L839`) ويستدعي `ValidateDraftNotApproved` (`L856`) و`ReopenApprovedDraftIfAllowed` (`L861`) |
| **`ReplaceDraftDocumentAsync`** | `PUT /api/user-management/profiles/me/draft/documents/{documentId:guid}` | استبدال `ProfileDocument` نشط وتحديث `draft.EditVersion` | **مشترك حسب `existingDoc.DocumentType`** (يستثني رخصة القيادة فقط) | **نعم لمستندات الهوية الشخصية فقط**؛ وبقية الأنواع **نقطة مفتوحة** تحتاج فصلاً حسب نوع المستند | `UserProfileDraftService.cs:925-1029`؛ يفحص `IsDriverLicenseDocumentType` (`L976`) ويستدعي `ValidateDraftNotApproved` (`L949`) و`ReopenApprovedDraftIfAllowed` (`L954`) |
| **`DeleteDraftDocumentAsync`** | `DELETE /api/user-management/profiles/me/draft/documents/{documentId:guid}` | تحويل `ProfileDocument` إلى `Superseded` أو حذفه وتحديث `draft.EditVersion` | **مشترك حسب `existingDoc.DocumentType`** (يستثني رخصة القيادة فقط) | **نعم لمستندات الهوية الشخصية فقط**؛ وبقية الأنواع **نقطة مفتوحة** تحتاج فصلاً حسب نوع المستند | `UserProfileDraftService.cs:1031-1133`؛ يفحص `IsDriverLicenseDocumentType` (`L1079`) ويستدعي `ValidateDraftNotApproved` (`L1052`) و`ReopenApprovedDraftIfAllowed` (`L1057`) |

##### 2. تصنيف مسارات المستندات وأثر `PhysicalDocumentStorageService.IsIdentityOrProfileApprovedAsync`
| فئة المستند | الأنواع المثبتة في الكود | المسار / الخدمة الفعليّة | الخضوع لـ `DEC-EVO-02.3` والملاحظة التنفيذية |
|---|---|---|---|
| **1. مستندات الهوية الشخصية** | `PersonalPhoto`, `IdentityFront`, `IdentityBack`, `IdentitySelfie` (`UserProfileDraftService.cs:1380-1383`, `ProfileVerification.cs:12-15`) | `UserProfileDraftService`، و`PhysicalDocumentStorageService.UploadDocumentAsync` (`ProfileApiEndpoints.UploadMyProfileDocument` / `DocumentStorageApiEndpoints`) | **تخضع بالكامل لـ `DEC-EVO-02.3`** (`409 DRAFT_APPROVED` بعد اعتماد الهوية لجميع التوجهات). |
| **2. مستندات رخصة القيادة (التخصصية)** | `LicenseFrontImage`, `LicenseBackImage` (`DriverLicenseDraftService.cs:20-21`)؛ و`DriverLicenseFront`, `DriverLicenseBack` (`ProfileVerification.cs:21-22`) | `DriverLicenseDraftService` المستقل (مستثناة صراحةً من `UserProfileDraftService` و`PhysicalDocumentStorageService` عبر `ExcludedLicenseDocumentTypes` ← `DRIVER_LICENSE_DOCUMENT_EXCLUDED`) | **خارج نطاق `DEC-EVO-02.3`**؛ لا يمنع اعتماد الهوية الشخصية تعديل بيانات أو مستندات رخصة القيادة. |
| **3. مستندات الملفات التجارية والمنشآت** | `CommercialRegistryFront`, `CommercialRegistryBack`, `CommercialRegistryPdf`, `TaxCard`, `RepresentativeAuthorization` (`ProfileVerification.cs:16-20`) | مساراتها المخصصة (`CommercialMerchantDraftService`, `TransportOffice*`, `TransportCompany*`)؛ وقد تمر نظرياً عبر `PhysicalDocumentStorageService` أو `UserProfileDraftService` لعدم حصر `documentType` | **خارج نطاق `DEC-EVO-02.3`**؛ لا يجوز أن يمنعها اعتماد الهوية الشخصية وحده. |
| **4. مستندات المركبات أو الأنواع العامة الأخرى** | `VehicleFront`, `VehicleBack`, `VehicleSide`, `VehiclePlate` (`ProfileVerification.cs:23-26`) وأي `string documentType` عام | `VehicleDraftService` (`TransportResources`)؛ أو مسار التخزين العام | **خارج نطاق `DEC-EVO-02.3`**؛ وأي نوع عام يمر عبر خدمة مشتركة يبقى **نقطة مفتوحة** تُربط بنوع المستند ونطاقه. |

- **تعارض موثق في السلوك الحالي (للمعالجة التنفيذية لاحقاً دون تعديل الكود الآن):**
  - في `PhysicalDocumentStorageService.UploadDocumentAsync` (`L97-102`) و`IsIdentityOrProfileApprovedAsync` (`L277-303`)، يفحص الكود `profile.IsIdentityApproved` أو `VerificationStatus == "Verified"` أو وجود مسودة/طلب هوية معتمد **دون التمييز بين مستندات الهوية الشخصية وبين المستندات التجارية أو المنشآت أو العامة** (باستثناء رخصة القيادة المستبعدة في `L67-72`).
  - كما أن `UserProfileDraftService` يطبق `ValidateDraftNotApproved` (`L1334-1348`) و`ReopenApprovedDraftIfAllowed` (`L1357-1364`) على جميع العمليات السبع دون تمييز بين `CommonIdentityPayload` و`SpecializedPayload` أو نوع المستند.
  - **المطلوب عند التنفيذ المستقبلي:** فصل حواجز منع التعديل في `UserProfileDraftService` و`PhysicalDocumentStorageService` بحيث يقتصر حاجز `DEC-EVO-02.3` (`409 DRAFT_APPROVED`) على **بيانات ومستندات ودورة حياة مسودة الهوية الشخصية فقط**، مع إبقاء البيانات التخصصية (`UpdateSpecializedDataAsync`) ومستندات التخصص مستقلة عن هذا المنع ما لم توجد قاعدة مستقلة أخرى تمنعها.
- **أثر قاعدة البيانات:** لا تغيير `Schema`، لا إضافة عمود/جدول، لا `Migration`، ولا تعديل بيانات.

#### سابعاً: `DEC-EVO-02.3 — Acceptance Criteria & Verification Checklist`
*(معايير تحقق مستقبلية بعد انتهاء التطوير؛ تستند عند الربط إلى الاختبارات القائمة فعلياً في `Hamoola.UserManagement.Tests` و`Hamoola.Api.IntegrationTests` مثل `Phase6DriverAlignmentContractsTests`, `Phase3PersonalIdentityDraftTests`, `UserProfileDraftServiceTests`, `DraftApiIntegrationTests`, `Phase4PromotionVersionsAndDriverGuardTests`, `Phase1PersonalIdentityModelTests` دون افتراض تنفيذها الآن أو اختراع أسماء اختبارات غير موجودة):*

**أ. توحيد قاعدة المنع**
- [ ] **AC-02.3-01:** مستخدم `Customer` ذو هوية معتمدة لا يستطيع تعديل مسودة الهوية الشخصية مباشرة — *طريقة التحقق:* اختبار خدمة/تكامل لتعديل مسودة `Customer` بعد الاعتماد — *النتيجة المتوقعة والدليل:* رفض العملية بـ `409 DRAFT_APPROVED` (امتداد تغطية `UserProfileDraftServiceTests` / `Phase6DriverAlignmentContractsTests`).
- [ ] **AC-02.3-02:** مستخدم `Driver` ذو هوية معتمدة لا يستطيع تعديل مسودة الهوية الشخصية مباشرة — *طريقة التحقق:* اختبار خدمة/تكامل لتعديل مسودة `Driver` بعد الاعتماد — *النتيجة المتوقعة والدليل:* رفض العملية بـ `409 DRAFT_APPROVED` (`Phase6DriverAlignmentContractsTests.DriverLicenseAndIdentityDraft_ApprovedBlocksAllMutations_WhileReadsStayOpen`).
- [ ] **AC-02.3-03:** مستخدم `TransportPartner` ذو هوية معتمدة لا يستطيع تعديل مسودة الهوية الشخصية مباشرة — *طريقة التحقق:* اختبار خدمة/تكامل لتعديل مسودة `TransportPartner` بعد الاعتماد — *النتيجة المتوقعة والدليل:* رفض العملية بـ `409 DRAFT_APPROVED`.
- [ ] **AC-02.3-04:** لا يعتمد المنع على قيمة `PrimaryIntent`، ويُطبق على التوجهات الثلاثة بالتساوي — *طريقة التحقق:* مراجعة `ValidateDraftNotApproved` واختبار معاملي للقيم الثلاث — *النتيجة المتوقعة والدليل:* خلو الحاجز من تفرع `AccountType` وتطابق النتيجة عبر القيم الثلاث.
- [ ] **AC-02.3-05:** لا يعتمد المنع على قيم أنواع الحسابات القديمة أو تفرعاتها — *طريقة التحقق:* فحص الكود (`UserProfileDraftService`) وإزالة `ReopenApprovedDraftIfAllowed` — *النتيجة المتوقعة والدليل:* عدم وجود استثناء لغير `Driver`.

**ب. استجابة API والخدمة**
- [ ] **AC-02.3-06:** جميع مسارات التعديل المباشر لمسودة الهوية الشخصية المعتمدة ومستنداتها ترفض العملية (`UpdatePersonalIdentityAsync`, `ResumeDraftAsync`, `SubmitDraftAsync`، و`UploadDraftDocumentAsync` / `ReplaceDraftDocumentAsync` / `DeleteDraftDocumentAsync` / `PhysicalDocumentStorageService.UploadDocumentAsync` لمستندات الهوية الشخصية الأربع) — *طريقة التحقق:* اختبار كل مسار من مسارات الهوية الشخصية بعد الاعتماد — *النتيجة المتوقعة والدليل:* فشل كل مسار بعد الاعتماد دون تعديل مسودة الهوية.
- [ ] **AC-02.3-07:** استجابة الرفض هي HTTP `409 Conflict` — *طريقة التحقق:* اختبار تكامل عبر `DraftApiEndpoints` و`ProfileApiEndpoints` و`DocumentStorageApiEndpoints` (`DraftApiIntegrationTests`) — *النتيجة المتوقعة والدليل:* رمز حالة HTTP `409`.
- [ ] **AC-02.3-08:** رمز الخطأ هو `DRAFT_APPROVED` — *طريقة التحقق:* فحص جسم استجابة الخطأ في الخدمة وAPI — *النتيجة المتوقعة والدليل:* وجود `"DRAFT_APPROVED"` في `ErrorCode` و`errors`.
- [ ] **AC-02.3-09:** لا يمكن تجاوز المنع باستدعاء API مباشرة بدلاً من استخدام واجهة التطبيق — *طريقة التحقق:* استدعاء نقاط نهاية `PUT/POST/DELETE` في `DraftApiEndpoints` مباشرة — *النتيجة المتوقعة والدليل:* فرض المنع في طبقة الخدمة وAPI بغض النظر عن الواجهة.
- [ ] **AC-02.3-10:** لا يؤدي تكرار المحاولة إلى قبول التعديل أو إعادة فتح المسودة — *طريقة التحقق:* إرسال محاولتي تعديل متتاليتين بعد الاعتماد — *النتيجة المتوقعة والدليل:* عودة `409 DRAFT_APPROVED` في المرتين وبقاء `DraftStatus == "Approved"`.

**ج. حماية النسخة المعتمدة والبيانات الرسمية**
- [ ] **AC-02.3-11:** لا تتحول المسودة المعتمدة إلى `Draft` نتيجة محاولة تعديل مباشر مرفوضة — *طريقة التحقق:* فحص `UserProfileDraft.DraftStatus` في قاعدة البيانات بعد الرفض — *النتيجة المتوقعة والدليل:* بقاء `DraftStatus == "Approved"` وعدم استدعاء `ReopenApprovedDraftIfAllowed`.
- [ ] **AC-02.3-12:** لا تتغير بيانات الهوية الرسمية في `UserProfile` — *طريقة التحقق:* مقارنة حقول `UserProfile` قبل وبعد محاولة التعديل المرفوضة — *النتيجة المتوقعة والدليل:* تطابق تام للحقول الرسمية.
- [ ] **AC-02.3-13:** لا تتغير النسخة المعتمدة أو مرجعها نتيجة محاولة التعديل المرفوضة — *طريقة التحقق:* فحص `ApprovedIdentitySnapshotId` / مرجع النسخة المعتمدة — *النتيجة المتوقعة والدليل:* ثبات المعرف دون تغيير.
- [ ] **AC-02.3-14:** لا ينتج عن محاولة التعديل المرفوضة إصدار جديد معتمد أو Snapshot معدل — *طريقة التحقق:* عدّ سجلات `VerificationSnapshots` ومحتوى Snapshot المعتمد قبل وبعد المحاولة — *النتيجة المتوقعة والدليل:* عدم إنشاء أي Snapshot جديد وعدم تعديل القائم.
- [ ] **AC-02.3-15:** تظل `IsIdentityApproved` معبرة عن حالة الاعتماد الصحيحة ولا تُغيّرها محاولة التعديل المرفوضة — *طريقة التحقق:* فحص `UserProfile.IsIdentityApproved` بعد المحاولة — *النتيجة المتوقعة والدليل:* بقاء `IsIdentityApproved == true`.

**د. عدم الإضرار بمراحل ما قبل الاعتماد**
- [ ] **AC-02.3-16:** لا يغيّر القرار سلوك تعديل المسودة قبل اعتماد الهوية — *طريقة التحقق:* تشغيل اختبارات تعديل المسودة في حالة `Draft` (`Phase3PersonalIdentityDraftTests`, `UserProfileDraftServiceTests`) — *النتيجة المتوقعة والدليل:* نجاح التعديل قبل الاعتماد كما هو معتمد.
- [ ] **AC-02.3-17:** لا يضيف القرار منعاً جديداً لحالات `Submitted` أو `ActionRequired` أو `Rejected` دون قرار مستقل — *طريقة التحقق:* تشغيل اختبارات دورة المسودة لتلك الحالات — *النتيجة المتوقعة والدليل:* بقاء السلوك القائم دون تراجع.
- [ ] **AC-02.3-18:** لا يؤدي استخدام القاعدة الجديدة إلى إفساد مسار التصحيح وإعادة التقديم القائم — *طريقة التحقق:* اختبار دورة `ActionRequired` ← تعديل ← إعادة تقديم (`Phase3PersonalIdentityDraftTests` / `DraftApiIntegrationTests`) — *النتيجة المتوقعة والدليل:* نجاح التصحيح وإعادة التقديم عند `IsIdentityApproved == false`.

**هـ. عزل المسارات التخصصية**
- [ ] **AC-02.3-19:** لا يمنع القرار تعديل بيانات رخصة القيادة لمجرد اعتماد الهوية الشخصية — *طريقة التحقق:* اختبار `DriverLicenseDraftService` لحساب بهوية شخصية معتمدة (`PhaseBDriverLicenseDraftTests`) — *النتيجة المتوقعة والدليل:* استمرار عمل مسودة رخصة القيادة بشكل مستقل.
- [ ] **AC-02.3-20:** لا يغير القرار مسارات التاجر الفردي أو المنشآت أو شريك النقل — *طريقة التحقق:* تشغيل اختبارات `CommercialMerchantDraftService` و`TransportOfficeVerificationTests` و`TransportCompanyPhase7ComprehensiveScenariosTests` — *النتيجة المتوقعة والدليل:* عدم تأثر مسارات التخصص المستقلة.
- [ ] **AC-02.3-21:** لا يؤدي منع تعديل الهوية إلى تعديل أو حذف بيانات الملفات التخصصية — *طريقة التحقق:* فحص سجلات التخصص قبل وبعد محاولة تعديل مسودة الهوية المرفوضة — *النتيجة المتوقعة والدليل:* بقاء بيانات الملفات التخصصية دون مساس.

**و. مسار `AD-038`**
- [ ] **AC-02.3-22:** توثيق أن التعديلات اللاحقة لاعتماد الهوية ستُعالج عبر مسار مستقل وفق `AD-038` — *طريقة التحقق:* مراجعة الوثائق المرجعية (`01-identity-primary-intent.md`, `database-evolution-decision-log.md`) — *النتيجة المتوقعة والدليل:* وجود التوثيق الصريح.
- [ ] **AC-02.3-23:** عدم إنشاء أو تنفيذ مسار `AD-038` ضمن هذه المرحلة — *طريقة التحقق:* فحص نقاط نهاية API والخدمات والكيانات — *النتيجة المتوقعة والدليل:* عدم وجود نقاط نهاية أو جداول جديدة لـ `AD-038`.
- [ ] **AC-02.3-24:** عدم السماح بأن يصبح `AD-038` مبرراً لإعادة فتح مسودة الهوية المعتمدة وتعديلها مباشرة — *طريقة التحقق:* مراجعة حاجز المنع في `UserProfileDraftService` — *النتيجة المتوقعة والدليل:* استمرار منع إعادة فتح المسودة المعتمدة مباشرة.

**ز. قاعدة البيانات**
- [ ] **AC-02.3-25:** لا يتطلب هذا القرار إضافة عمود جديد — *طريقة التحقق:* فحص `UserProfile` و`UserProfileDraft` و`UserManagementDbContextModelSnapshot` — *النتيجة المتوقعة والدليل:* ثبات الأعمدة.
- [ ] **AC-02.3-26:** لا يتطلب هذا القرار إنشاء جدول جديد — *طريقة التحقق:* فحص `UserManagementDbContextModelSnapshot` — *النتيجة المتوقعة والدليل:* ثبات قائمة الجداول.
- [ ] **AC-02.3-27:** لا يتطلب هذا القرار `Migration` — *طريقة التحقق:* فحص مجلد `Migrations` — *النتيجة المتوقعة والدليل:* عدم وجود Migration جديدة لـ `DEC-EVO-02.3`.
- [ ] **AC-02.3-28:** لا يُكرر تخزين حالة اعتماد الهوية في حقل آخر — *طريقة التحقق:* مراجعة نموذج البيانات — *النتيجة المتوقعة والدليل:* الاعتماد على `is_identity_approved` القائم فقط.
- [ ] **AC-02.3-29:** يظل `UserProfile.IsIdentityApproved` مملوكاً لمسار اعتماد الهوية الشخصية — *طريقة التحقق:* مراجعة أماكن تعديل `IsIdentityApproved` — *النتيجة المتوقعة والدليل:* اقتصار الكتابة على مسار اعتماد الهوية المعتمد.

**ح. التغطية والاختبارات بعد التطوير**
- [ ] **AC-02.3-30:** تحديد اختبارات الوحدة والخدمات المناسبة للتحقق من منع التعديل بعد الاعتماد — *طريقة التحقق:* توثيق وتحديث `UserProfileDraftServiceTests` و`Phase6DriverAlignmentContractsTests` بعد التنفيذ — *النتيجة المتوقعة والدليل:* تغطية جميع التوجهات والمسارات السبعة.
- [ ] **AC-02.3-31:** تحديد اختبارات API المناسبة للتحقق من رمز HTTP ورمز الخطأ — *طريقة التحقق:* توثيق وتشغيل `DraftApiIntegrationTests` واختبارات `ProfileApiEndpoints` / `DocumentStorageApiEndpoints` — *النتيجة المتوقعة والدليل:* التحقق من `409 Conflict` و`DRAFT_APPROVED`.
- [ ] **AC-02.3-32:** تحديد اختبارات التكامل المناسبة للتحقق من ثبات البيانات الرسمية والنسخة المعتمدة — *طريقة التحقق:* تشغيل اختبارات التكامل وفحص `UserProfile` و`VerificationSnapshots` — *النتيجة المتوقعة والدليل:* عدم تغير البيانات الرسمية أو Snapshot.
- [ ] **AC-02.3-33:** اختبار التوجهات الأساسية الثلاثة بصورة منفصلة — *طريقة التحقق:* حالات اختبار منفصلة لـ `Customer` و`Driver` و`TransportPartner` — *النتيجة المتوقعة والدليل:* اجتياز الحالات الثلاث.
- [ ] **AC-02.3-34:** اختبار حالات ما قبل الاعتماد للتأكد من عدم حدوث تراجع وظيفي — *طريقة التحقق:* تشغيل اختبارات `Phase3PersonalIdentityDraftTests` و`Phase4PromotionVersionsAndDriverGuardTests` — *النتيجة المتوقعة والدليل:* نجاح جميع اختبارات ما قبل الاعتماد دون تراجع.
- [ ] **AC-02.3-35:** توثيق الأدلة الفعلية لكل معيار بعد التنفيذ — *طريقة التحقق:* إرفاق مخرجات البناء والاختبارات الفعلية عند إغلاق التنفيذ — *النتيجة المتوقعة والدليل:* اكتمال سجل الأدلة بعد التطوير.

**ط. نطاق الحواجز وعزل العمليات التخصصية والمستندات**
- [ ] **AC-02.3-36:** اعتماد الهوية الشخصية يمنع تعديل بيانات الهوية الشخصية المعتمدة مباشرة (`UpdatePersonalIdentityAsync`)، ولا يؤدي وحده إلى منع `UpdateSpecializedDataAsync` إذا كانت العملية مستقلة عن الهوية الشخصية — *طريقة التحقق:* اختبار `UpdatePersonalIdentityAsync` (يرجع `409 DRAFT_APPROVED`) مقابل اختبار عزل `UpdateSpecializedDataAsync` عند `IsIdentityApproved == true` — *النتيجة المتوقعة والدليل:* فصل حاجز الهوية عن `SpecializedPayload` دون منع تلقائي للبيانات التخصصية.
- [ ] **AC-02.3-37:** عمليات المستندات (`UploadDraftDocumentAsync`, `ReplaceDraftDocumentAsync`, `DeleteDraftDocumentAsync`, `PhysicalDocumentStorageService.UploadDocumentAsync`) تخضع لـ `DEC-EVO-02.3` بحسب نوع المستند ونطاقه (مستندات الهوية الشخصية الأربع)، وليس لمجرد اشتراكها في خدمة عامة — *طريقة التحقق:* اختبار رفع/استبدال/حذف مستندات الهوية (يُرفض بـ `409 DRAFT_APPROVED`) مقابل مستندات غير الهوية في مساراتها المستقلة — *النتيجة المتوقعة والدليل:* تقييد حاجز `IsIdentityOrProfileApprovedAsync` و`UserProfileDraftService` بنوع المستند ونطاقه.
- [ ] **AC-02.3-38:** المسارات أو أنواع المستندات العامة التي لا يمكن فصل نطاقها بالأدلة الحالية تظل مسجلة كحالات مفتوحة ولا تُعد ناجحة أو فاشلة افتراضياً — *طريقة التحقق:* مراجعة سجل الحالات المفتوحة في `DEP-11` وقسم التصنيف — *النتيجة المتوقعة والدليل:* توثيقها الصريح كحالات مفتوحة حتى حسمها التنفيذي.
- [ ] **AC-02.3-39:** لا يؤدي منع تعديل الهوية إلى إعادة فتح المسودة (`DraftStatus == "Approved"`) أو تغيير النسخة الرسمية المعتمدة في أي من المسارات — *طريقة التحقق:* فحص `UserProfileDraft.DraftStatus` و`ApprovedIdentitySnapshotId` بعد كل محاولة — *النتيجة المتوقعة والدليل:* بقاء المسودة المعتمدة والنسخة الرسمية دون أي تغيير.

---

### `DEC-EVO-02.4.A`: عزل ترقية الهوية الشخصية عن إنشاء وتحديث الملفات التخصصية *(الحالة: **`Approved`** — الخيار الأول في المسألة أ، 2026-12-03)*

#### أولاً: المشكلة الحالية (`As-Is` المثبت في الكود)
- يستدعي `VerificationPromotionCoordinator.PromoteVerifiedProfileAsync` الدالة `ApplySpecializedProfileData` (`VerificationPromotionCoordinator.cs:126`, `L210-300`)، والتي تتفرع على قيم `UserAccountType` الست القديمة وتنشئ أو تحدّث صفوفاً في الجداول التخصصية الستة (`individual_profiles`, `individual_merchant_profiles`, `company_merchant_profiles`, `driver_profiles`, `transport_office_profiles`, `transport_company_profiles`)، كما تحدّث `AuthorizedRepresentative.IsIdentityApproved` (`L261`) وتقرأ `"fullName"` من جذر الـ Snapshot (`L217-224`) مع ابتلاع الأخطاء في `catch` (`L298`).
- يتعارض هذا السلوك مباشرةً مع `AD-047` و`DEC-EVO-01.3` و`DEC-EVO-02.1`، كما يعتمد اختبار `Phase4PromotionVersionsAndDriverGuardTests.cs:231` على إنشاء `DriverProfile` تلقائياً أثناء ترقية الهوية.

#### ثانياً: نص القرار المعماري المعتمد (الخيار الأول — المسألة أ)
عندما يعتمد النظام الهوية الشخصية للمستخدم من خلال `VerificationPromotionCoordinator.PromoteVerifiedProfileAsync`، **يجب أن تقتصر الآثار الناتجة عن ترقية الهوية على اعتماد بيانات الهوية الشخصية الرسمية في `UserProfile` واعتماد مسودتها**، دون إنشاء أو تحديث أي ملفات تخصصية أو تجارية أو ملفات منشآت أو ممثلين تجاريين:
1. إزالة استدعاء `ApplySpecializedProfileData` من مسار `PromoteVerifiedProfileAsync`.
2. عدم إنشاء أي ملف تخصصي لمجرد اعتماد الهوية الشخصية.
3. عدم تحديث أي ملف تخصصي موجود لمجرد اعتماد الهوية الشخصية.
4. عدم تحديث `AuthorizedRepresentative.IsIdentityApproved` من مسار اعتماد الهوية الشخصية.
5. عدم استخدام `SpecializedPayload` مصدراً لإنشاء أو تحديث ملفات تخصصية أثناء ترقية الهوية.
6. الحفاظ على استقلال إنشاء وتحديث الملفات التخصصية ضمن التدفقات الوظيفية الخاصة بكل ملف.
7. الإبقاء على جميع الجداول والكيانات الحالية؛ هذا القرار لا يعني حذفها أو إلغاء استخدامها.

#### ثالثاً: ما الذي يستمر في مسار ترقية الهوية الشخصية ومصدر `FullName`
- **يستمر في `PromoteVerifiedProfileAsync`:** قراءة `VerificationRequest` المرتبط بموضوع الهوية الشخصية؛ التحقق من حالة الطلب والنسخة المعتمدة؛ تطبيق حماية التكرار `Idempotency`؛ استخراج بيانات الهوية من `CommonIdentityPayload`؛ إنشاء أو تحديث `UserProfile.OfficialIdentityPayload`؛ تحديث `UserProfile.OfficialIdentityVersion` عند اعتماد نسخة جديدة؛ ضبط `UserProfile.IsIdentityApproved = true`؛ تحديث `UserProfile.ApprovedIdentitySnapshotId`؛ تحديث `FullName`؛ تحديث حالة مسودة الهوية إلى `Approved`؛ والحفاظ على المعاملة والحفظ ومعالجة الأخطاء.
- **مصدر بيانات الاسم الكامل (`FullName`):** يجب اشتقاق `FullName` من بيانات الهوية الشخصية الموجودة في `CommonIdentityPayload` فقط، ولا يجوز استخدام `SpecializedPayload` مصدراً بديلاً للاسم الكامل في عملية ترقية الهوية الشخصية.
- **ملاحظة حول الحقول الأخرى (المسألة ج):** لا يحسم هذا القرار مصير منطق `UserProfile.VerificationStatus` أو `UserProfile.VerifiedVersion` أو `UserProfile.ApprovedAtUtc`؛ وتبقى مؤجلة للمسألة ج دون اعتبار الإبقاء المؤقت على سلوكها الحالي اعتماداً معمارياً نهائياً.

#### رابعاً: الملفات التخصصية التي يجب ألا تتأثر باعتماد الهوية وحدود `AccountType` القديمة
| الملف التخصصي | الجدول / الكيان | السلوك المطلوب عند اعتماد الهوية الشخصية |
|---|---|---|
| `IndividualProfile` | `user_management.individual_profiles` | عدم الإنشاء أو التحديث |
| `DriverProfile` | `user_management.driver_profiles` | عدم الإنشاء أو التحديث |
| `IndividualMerchantProfile` | `user_management.individual_merchant_profiles` | عدم الإنشاء أو التحديث |
| `CompanyMerchantProfile` | `user_management.company_merchant_profiles` | عدم الإنشاء أو التحديث |
| `TransportOfficeProfile` | `user_management.transport_office_profiles` | عدم الإنشاء أو التحديث |
| `TransportCompanyProfile` | `user_management.transport_company_profiles` | عدم الإنشاء أو التحديث |
| `AuthorizedRepresentative` | `user_management.authorized_representatives` | عدم تحديث حالة اعتماد الممثل من مسار الهوية الشخصية |

- **يشمل المنع حالتين:** (1) إذا كان الملف غير موجود ← يبقى غير موجود ما لم يُنشأ من مساره المستقل؛ (2) إذا كان الملف موجوداً مسبقاً ← يبقى كما هو دون تعديل بياناته أو حالته أو إصداره أو `UpdatedAtUtc`.
- **حدود القرار بالنسبة لأنواع الحساب القديمة:** فروع `ApplySpecializedProfileData` القديمة (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `Driver`, `TransportOffice`, `TransportCompany`) لم تعد مصدراً لإنشاء أو تحديث الملفات التخصصية عند ترقية الهوية، ولا يختلف تطبيق هذا القرار حسب قيمة `AccountType` القديمة؛ مع عدم إعادة تصميم فروع `VerificationStatus` أو تحويل كل القيم القديمة إلى `PrimaryIntent` ضمن هذا القرار.

#### خامساً: السيناريوهات الوظيفية الاثنا عشر المعتمدة
1. **السيناريو 1 — اعتماد هوية `Customer`:** يسجل بتوجه `Customer` ← يستكمل الهوية ويرسلها وتُعتمد ← يرحّل `PromoteVerifiedProfileAsync` بيانات `CommonIdentityPayload` إلى `OfficialIdentityPayload` ويضبط `IsIdentityApproved = true` و`ApprovedIdentitySnapshotId` ← لا ينشئ `IndividualProfile` ولا يحدثه إن كان موجوداً.
2. **السيناريو 2 — اعتماد هوية `Driver`:** يسجل بتوجه `Driver` ← تُعتمد هويته وتصبح `IsIdentityApproved = true` ← لا ينشئ `DriverProfile` ولا يعدّله إن وُجد، ولا يعتمد رخصة القيادة أو المركبة ولا يمنح الأهلية المهنية تلقائياً *(مع إبقاء مسؤوليات وشروط استدعاء `FinalDriverVerificationCoordinator` للمسألة د)*.
3. **السيناريو 3 — اعتماد هوية ممثل `TransportPartner`:** يسجل بتوجه `TransportPartner` ← تُعتمد هويته وتصبح `IsIdentityApproved = true` ← لا ينشئ `TransportOfficeProfile` أو `TransportCompanyProfile` أو `TransportPartnerProfile` أو `OrganizationProfile`، ولا يعدل بيانات المنشأة أو حالة اعتمادها *(مع عدم افتراض تطابق نهائي بين `TransportOffice`/`TransportCompany` القديمتين و`TransportPartner`)*.
4. **السيناريو 4 — اعتماد هوية `IndividualMerchant` وفق الأنواع القديمة:** تُعتمد الهوية الشخصية دون إنشاء `IndividualMerchantProfile` تلقائياً أو تحديثه إن وُجد، ودون اعتماد السجل التجاري أو الملف التجاري.
5. **السيناريو 5 — اعتماد هوية `CompanyMerchant` وفق الأنواع القديمة:** تُعتمد الهوية الشخصية دون إنشاء أو تحديث `CompanyMerchantProfile`، ودون إنشاء `AuthorizedRepresentative` أو تغيير `AuthorizedRepresentative.IsIdentityApproved`، ودون اعتماد المنشأة أو مستنداتها التجارية.
6. **السيناريو 6 — اعتماد هوية `TransportOffice` وفق الأنواع القديمة:** تُعتمد الهوية الشخصية دون إنشاء أو تحديث `TransportOfficeProfile`، ودون اعتماد المكتب أو تأسيسه.
7. **السيناريو 7 — اعتماد هوية `TransportCompany` وفق الأنواع القديمة:** تُعتمد الهوية الشخصية دون إنشاء أو تحديث `TransportCompanyProfile`، ودون اعتماد المنشأة أو ترخيص النقل.
8. **السيناريو 8 — الملف التخصصي موجود قبل اعتماد الهوية:** عند وجود ملف تخصصي أُنشئ من مساره المستقل، تبقى جميع حقوله وحالته وإصداره وتاريخ `UpdatedAtUtc` كما كانت دون أي تغيير بعد ترقية الهوية.
9. **السيناريو 9 — الملف التخصصي غير موجود قبل اعتماد الهوية:** عند غياب الملف التخصصي قبل الهوية، لا ينشئ النظام أي ملف تخصصي افتراضي، ويبقى غياب الملف حالة صحيحة لا تجعل اعتماد الهوية ناقصاً.
10. **السيناريو 10 — وجود `SpecializedPayload` في Snapshot قديم:** يقرأ النظام بيانات الهوية من `CommonIdentityPayload` فقط ولا يستخدم `SpecializedPayload` الموجود في Snapshot قديم لإنشاء أو تحديث ملفات تخصصية *(ومعالجة Snapshots الجديدة موضوع المسألة ب)*.
11. **السيناريو 11 — إعادة تنفيذ الاعتماد أو تكرار الترقية:** تعمل حماية `Idempotency` دون إنشاء ملفات تخصصية جديدة أو تعديل ملفات تخصصية موجودة.
12. **السيناريو 12 — فشل مسار تخصصي مستقل:** فشل عملية مستقلة لإنشاء/تحديث ملف تخصصي لا يعتمد على ترقية الهوية ولا يغيّر حالة اعتماد الهوية الشخصية المعتمدة.

#### سادساً: `DEC-EVO-02.4.A — Acceptance Criteria & Verification Checklist`
*(معايير تحقق مستقبلية بعد انتهاء التطوير، مربوطة عند التنفيذ بالاختبارات القائمة دون اختراع أسماء اختبارات غير موجودة):*

**أ. عزل عملية ترقية الهوية**
- [ ] **AC-02.4-A-01:** لا يستدعي `PromoteVerifiedProfileAsync` الدالة `ApplySpecializedProfileData` — *طريقة التحقق:* مراجعة `VerificationPromotionCoordinator.cs` واختبار وحدة — *النتيجة المتوقعة والدليل:* خلو مسار الترقية من استدعاء `ApplySpecializedProfileData`.
- [ ] **AC-02.4-A-02:** لا ينشئ مسار اعتماد الهوية أي ملف تخصصي نتيجة اعتماد الهوية وحدها — *طريقة التحقق:* اختبار وحدة/تكامل يفحص الجداول التخصصية الستة بعد `PromoteVerifiedProfileAsync` — *النتيجة المتوقعة والدليل:* عدد الصفوف المضافة في الجداول الستة = `0`.
- [ ] **AC-02.4-A-03:** لا يحدث مسار اعتماد الهوية أي ملف تخصصي موجود نتيجة اعتماد الهوية وحدها — *طريقة التحقق:* مقارنة قيم الصفوف التخصصية الموجودة قبل وبعد الترقية — *النتيجة المتوقعة والدليل:* تطابق تام للحقول والحالة و`UpdatedAtUtc`.
- [ ] **AC-02.4-A-04:** لا يعتمد سلوك عدم إنشاء الملفات التخصصية على قيمة `AccountType` القديمة — *طريقة التحقق:* اختبار معاملي عبر جميع قيم `AccountType` — *النتيجة المتوقعة والدليل:* عدم الإنشاء في جميع القيم.
- [ ] **AC-02.4-A-05:** لا يستخدم مسار الترقية `SpecializedPayload` لإنشاء أو تحديث أي ملف تخصصي — *طريقة التحقق:* اختبار ترقية Snapshot يحوي `specializedData` — *النتيجة المتوقعة والدليل:* تجاهل `specializedData` تماماً.

**ب. الملفات التخصصية غير الموجودة**
- [ ] **AC-02.4-A-06:** اعتماد هوية `Customer` لا ينشئ `IndividualProfile` — *طريقة التحقق:* فحص `individual_profiles` بعد الترقية (`Phase4PromotionVersionsAndDriverGuardTests`) — *النتيجة المتوقعة والدليل:* `null` / `0` صفوف.
- [ ] **AC-02.4-A-07:** اعتماد هوية `Driver` لا ينشئ `DriverProfile` — *طريقة التحقق:* فحص `driver_profiles` بعد الترقية — *النتيجة المتوقعة والدليل:* عدم وجود صف تلقائي.
- [ ] **AC-02.4-A-08:** اعتماد هوية `IndividualMerchant` القديمة لا ينشئ `IndividualMerchantProfile` — *طريقة التحقق:* فحص `individual_merchant_profiles` بعد الترقية — *النتيجة المتوقعة والدليل:* عدم وجود صف تلقائي.
- [ ] **AC-02.4-A-09:** اعتماد هوية `CompanyMerchant` القديمة لا ينشئ `CompanyMerchantProfile` — *طريقة التحقق:* فحص `company_merchant_profiles` بعد الترقية — *النتيجة المتوقعة والدليل:* عدم وجود صف تلقائي.
- [ ] **AC-02.4-A-10:** اعتماد هوية `TransportOffice` القديمة لا ينشئ `TransportOfficeProfile` — *طريقة التحقق:* فحص `transport_office_profiles` بعد الترقية (`TransportOfficeE2EIntegrationTests`) — *النتيجة المتوقعة والدليل:* عدم وجود صف تلقائي.
- [ ] **AC-02.4-A-11:** اعتماد هوية `TransportCompany` القديمة لا ينشئ `TransportCompanyProfile` — *طريقة التحقق:* فحص `transport_company_profiles` بعد الترقية — *النتيجة المتوقعة والدليل:* عدم وجود صف تلقائي.
- [ ] **AC-02.4-A-12:** لا ينشئ اعتماد الهوية `TransportPartnerProfile` أو `OrganizationProfile` تلقائياً — *طريقة التحقق:* فحص جداول المنشآت بعد ترقية هوية `TransportPartner` — *النتيجة المتوقعة والدليل:* عدم إنشاء أي سجل منشأة تلقائياً.

**ج. الملفات التخصصية الموجودة مسبقاً**
- [ ] **AC-02.4-A-13:** لا يحدث اعتماد الهوية بيانات `IndividualProfile` موجود — *طريقة التحقق:* بذر سجل ثم الترقية ومقارنة الحقول — *النتيجة المتوقعة والدليل:* ثبات السجل.
- [ ] **AC-02.4-A-14:** لا يحدث اعتماد الهوية بيانات `DriverProfile` موجود — *طريقة التحقق:* بذر سجل ثم الترقية ومقارنة الحقول — *النتيجة المتوقعة والدليل:* ثبات السجل.
- [ ] **AC-02.4-A-15:** لا يحدث اعتماد الهوية بيانات `IndividualMerchantProfile` موجود — *طريقة التحقق:* بذر سجل ثم الترقية ومقارنة الحقول — *النتيجة المتوقعة والدليل:* ثبات السجل.
- [ ] **AC-02.4-A-16:** لا يحدث اعتماد الهوية بيانات `CompanyMerchantProfile` موجود — *طريقة التحقق:* بذر سجل ثم الترقية ومقارنة الحقول — *النتيجة المتوقعة والدليل:* ثبات السجل.
- [ ] **AC-02.4-A-17:** لا يحدث اعتماد الهوية بيانات `TransportOfficeProfile` موجود — *طريقة التحقق:* بذر سجل ثم الترقية ومقارنة الحقول — *النتيجة المتوقعة والدليل:* ثبات السجل.
- [ ] **AC-02.4-A-18:** لا يحدث اعتماد الهوية بيانات `TransportCompanyProfile` موجود — *طريقة التحقق:* بذر سجل ثم الترقية ومقارنة الحقول — *النتيجة المتوقعة والدليل:* ثبات السجل.
- [ ] **AC-02.4-A-19:** تبقى حالات الملفات وإصداراتها وحقولها وتواريخ `UpdatedAtUtc` كما كانت قبل اعتماد الهوية — *طريقة التحقق:* مقارنة `UpdatedAtUtc` وجميع الأعمدة قبل وبعد الترقية — *النتيجة المتوقعة والدليل:* تطابق زمني وحقلي كامل.

**د. الممثل التجاري**
- [ ] **AC-02.4-A-20:** لا ينشئ مسار الهوية `AuthorizedRepresentative` — *طريقة التحقق:* فحص `authorized_representatives` بعد الترقية — *النتيجة المتوقعة والدليل:* عدم إنشاء صف.
- [ ] **AC-02.4-A-21:** لا يعدل مسار الهوية `AuthorizedRepresentative.IsIdentityApproved` — *طريقة التحقق:* بذر ممثل بـ `IsIdentityApproved = false` ثم ترقية هوية المستخدم — *النتيجة المتوقعة والدليل:* بقاء `AuthorizedRepresentative.IsIdentityApproved == false`.
- [ ] **AC-02.4-A-22:** يظل مسار اعتماد الممثل أو التحقق التجاري المستقل مسؤولاً عن تحديث حالة الممثل وفق قواعده المعتمدة — *طريقة التحقق:* مراجعة/اختبار `CommercialVerificationCoordinator` — *النتيجة المتوقعة والدليل:* استمرار عمل التحديث من المسار التجاري المستقل.

**هـ. سلامة الهوية الرسمية**
- [ ] **AC-02.4-A-23:** يستمر ترحيل حقول الهوية الشخصية الاثني عشر من `CommonIdentityPayload` إلى `OfficialIdentityPayload` — *طريقة التحقق:* `Phase4PromotionVersionsAndDriverGuardTests` — *النتيجة المتوقعة والدليل:* تطابق الحقول الـ 12 في `OfficialIdentityPayload`.
- [ ] **AC-02.4-A-24:** يستمر تحديث `OfficialIdentityVersion` وفق قواعد اعتماد Snapshot جديد — *طريقة التحقق:* ترقية نسختين مختلفتين — *النتيجة المتوقعة والدليل:* زيادة `OfficialIdentityVersion` إلى `1` ثم `2`.
- [ ] **AC-02.4-A-25:** تصبح `IsIdentityApproved = true` عند اعتماد الهوية الشخصية بنجاح — *طريقة التحقق:* فحص `UserProfile.IsIdentityApproved` بعد الترقية — *النتيجة المتوقعة والدليل:* `true`.
- [ ] **AC-02.4-A-26:** يستمر تحديث `ApprovedIdentitySnapshotId` إلى Snapshot المعتمد الصحيح — *طريقة التحقق:* مقارنة `ApprovedIdentitySnapshotId` بـ `vRequest.SnapshotId` — *النتيجة المتوقعة والدليل:* تطابق المعرفين.
- [ ] **AC-02.4-A-27:** يتم اشتقاق `FullName` من بيانات الهوية الشخصية وليس من `SpecializedPayload` — *طريقة التحقق:* فحص `UserProfile.FullName` عند وجود `CommonIdentityPayload` — *النتيجة المتوقعة والدليل:* اشتقاق الاسم من الأسماء الأربعة في `CommonIdentityPayload`.
- [ ] **AC-02.4-A-28:** تستمر حماية `Idempotency` للترقية، دون إنشاء آثار تخصصية عند تكرار العملية — *طريقة التحقق:* استدعاء `PromoteVerifiedProfileAsync` مرتين لنفس الطلب — *النتيجة المتوقعة والدليل:* نجاح متكرر دون تغير الإصدار أو الجداول التخصصية.
- [ ] **AC-02.4-A-29:** لا يؤدي إزالة التأثير التخصصي إلى تعطيل ترقية الهوية الرسمية أو حفظ حالة المسودة المعتمدة — *طريقة التحقق:* فحص `UserProfileDraft.DraftStatus` و`VerificationRequest.RequestStatus` — *النتيجة المتوقعة والدليل:* كلاهما `"Approved"`.

**و. عزل `Driver`**
- [ ] **AC-02.4-A-30:** اعتماد هوية السائق لا ينشئ `DriverProfile` — *طريقة التحقق:* فحص `driver_profiles` بعد ترقية هوية `Driver` — *النتيجة المتوقعة والدليل:* غياب السجل التلقائي.
- [ ] **AC-02.4-A-31:** اعتماد هوية السائق لا يعتمد رخصة القيادة — *طريقة التحقق:* فحص `IsDriverLicenseApproved` — *النتيجة المتوقعة والدليل:* `false` (`Phase4PromotionVersionsAndDriverGuardTests`).
- [ ] **AC-02.4-A-32:** اعتماد هوية السائق لا يعتمد المركبة — *طريقة التحقق:* فحص حالة المركبة في `TransportResources` — *النتيجة المتوقعة والدليل:* عدم تأثر المركبات.
- [ ] **AC-02.4-A-33:** اعتماد الهوية لا يمنح السائق الأهلية المهنية تلقائياً — *طريقة التحقق:* فحص نتيجة الأهلية للسائق بدون رخصة/مركبة — *النتيجة المتوقعة والدليل:* عدم حصول الأهلية المهنية.
- [ ] **AC-02.4-A-34:** عندما يتطلب اختبار السائق وجود `DriverProfile`، ينشئ الاختبار بياناته صراحةً كجزء من إعداد الحالة الاختبارية، ولا يعتمد على إنشائه أثناء ترقية الهوية — *طريقة التحقق:* مراجعة `Phase4PromotionVersionsAndDriverGuardTests.cs:231` بعد التنفيذ — *النتيجة المتوقعة والدليل:* بذر `DriverProfile` صراحةً في الاختبار.

**ز. عدم التأثير على المنشآت**
- [ ] **AC-02.4-A-35:** اعتماد هوية ممثل `TransportPartner` لا يعتمد المنشأة — *طريقة التحقق:* فحص حالة المنشأة بعد الترقية — *النتيجة المتوقعة والدليل:* عدم اعتماد المنشأة.
- [ ] **AC-02.4-A-36:** اعتماد هوية الممثل لا ينشئ `TransportPartnerProfile` — *طريقة التحقق:* فحص جداول المنشأة بعد الترقية — *النتيجة المتوقعة والدليل:* عدم إنشاء ملف شريك النقل.
- [ ] **AC-02.4-A-37:** اعتماد هوية الممثل لا يعدل مستندات المنشأة أو بياناتها أو حالتها — *طريقة التحقق:* مقارنة بيانات المنشأة ومستنداتها قبل وبعد الترقية — *النتيجة المتوقعة والدليل:* عدم حدوث أي تعديل.
- [ ] **AC-02.4-A-38:** لا يؤدي اعتماد هوية الممثل إلى إنشاء علاقة تمثيل أو تعديلها تلقائياً — *طريقة التحقق:* فحص سجلات التمثيل قبل وبعد الترقية — *النتيجة المتوقعة والدليل:* ثبات علاقات التمثيل.

**ح. فصل البيانات التخصصية**
- [ ] **AC-02.4-A-39:** لا يستخدم مسار الترقية `SpecializedPayload` حتى لو احتوى على بيانات صالحة — *طريقة التحقق:* ترقية Snapshot يحوي `SpecializedPayload` صالحاً — *النتيجة المتوقعة والدليل:* تجاهله في الترقية.
- [ ] **AC-02.4-A-40:** لا يؤدي وجود `SpecializedPayload` داخل Snapshot قديم إلى إنشاء ملف تخصصي — *طريقة التحقق:* ترقية Snapshot قديم يحوي `specializedData` — *النتيجة المتوقعة والدليل:* عدم إنشاء أي ملف تخصصي.
- [ ] **AC-02.4-A-41:** لا يؤدي غياب `SpecializedPayload` إلى فشل اعتماد الهوية — *طريقة التحقق:* ترقية Snapshot خالٍ من `specializedData` — *النتيجة المتوقعة والدليل:* نجاح الترقية.
- [ ] **AC-02.4-A-42:** لا يتم حذف عمود `specialized_payload` أو إعداداته من EF Core ضمن هذا القرار — *طريقة التحقق:* فحص `UserProfileDraft` و`UserProfileDraftConfiguration` — *النتيجة المتوقعة والدليل:* بقاء العمود والخاصية.

**ط. حماية النطاق وقاعدة البيانات**
- [ ] **AC-02.4-A-43:** لا يتم حذف أي جدول تخصصي — *طريقة التحقق:* فحص `UserManagementDbContextModelSnapshot` — *النتيجة المتوقعة والدليل:* بقاء الجداول الستة و`authorized_representatives`.
- [ ] **AC-02.4-A-44:** لا يتم حذف أي علاقة FK أو قيد فريد متعلق بالملفات التخصصية — *طريقة التحقق:* فحص `Configurations` والـ Snapshot — *النتيجة المتوقعة والدليل:* بقاء القيود والروابط.
- [ ] **AC-02.4-A-45:** لا تتم إضافة أعمدة جديدة بسبب هذا القرار — *طريقة التحقق:* فحص `UserManagementDbContextModelSnapshot` — *النتيجة المتوقعة والدليل:* عدم إضافة أعمدة.
- [ ] **AC-02.4-A-46:** لا يتطلب هذا القرار إنشاء جدول جديد — *طريقة التحقق:* فحص `UserManagementDbContextModelSnapshot` — *النتيجة المتوقعة والدليل:* عدم إضافة جداول.
- [ ] **AC-02.4-A-47:** لا يتطلب هذا القرار `Migration` — *طريقة التحقق:* فحص مجلد `Migrations` — *النتيجة المتوقعة والدليل:* عدم وجود Migration جديدة لـ `DEC-EVO-02.4.A`.
- [ ] **AC-02.4-A-48:** تظل تدفقات إنشاء وتحديث الملفات التخصصية المستقلة قابلة للعمل وفق قراراتها الخاصة — *طريقة التحقق:* تشغيل اختبارات التدفقات المستقلة (`DriverLicensePromotionCoordinator`, `CommercialVerificationCoordinator`, `TransportOfficeVerificationCoordinator`, `TransportCompany*`) — *النتيجة المتوقعة والدليل:* نجاح المسارات المستقلة.

**ي. الحفاظ على المسائل المؤجلة**
- [ ] **AC-02.4-A-49:** لا يعيد القرار تصميم `VerificationStatus` أو `VerifiedVersion`؛ فذلك مؤجل للمسألة ج — *طريقة التحقق:* مراجعة فرق الكود عند التنفيذ — *النتيجة المتوقعة والدليل:* عدم تعديل منطق `VerificationStatus`/`VerifiedVersion` ضمن هذا القرار.
- [ ] **AC-02.4-A-50:** لا يغير القرار استدعاء أو شروط `FinalDriverVerificationCoordinator`؛ فذلك مؤجل للمسألة د — *طريقة التحقق:* مراجعة `VerificationPromotionCoordinator.cs:179-186` — *النتيجة المتوقعة والدليل:* بقاء القرار منفصلاً للمسألة د.
- [ ] **AC-02.4-A-51:** لا يعالج القرار إدراج `SpecializedPayload` في Snapshot أو عزل الطلبات النشطة وأرقام الإرسال؛ فذلك مؤجل للمسألة ب — *طريقة التحقق:* مراجعة `SubmitDraftAsync` — *النتيجة المتوقعة والدليل:* بقاء معالجته في المسألة ب.
- [ ] **AC-02.4-A-52:** لا يغير القرار مسارات توثيق التاجر أو المنشأة أو المكتب أو المركبة أو الرخصة — *طريقة التحقق:* مراجعة المسارات المستقلة — *النتيجة المتوقعة والدليل:* عدم المساس بها.

#### سابعاً: الاختبارات المطلوبة بعد انتهاء التطوير وأثر قاعدة البيانات والمسائل المؤجلة
- **ربط الاختبارات القائمة مستقبلاً (دون تعديلها أو تشغيلها الآن):**
  - `Phase4PromotionVersionsAndDriverGuardTests`: مراجعة السطر `231` (`db.DriverProfiles.FirstAsync`) بحيث يبذر الاختبار `DriverProfile` صراحةً عند الحاجة لاختبار حارس السائق، مع الحفاظ على اختبار حارس السائق وإضافة تحقق من عدم إنشاء `DriverProfile` أثناء ترقية الهوية.
  - `Phase3PersonalIdentityDraftTests`: التأكد من عدم اعتماد اختبارات مسودة الهوية على إنشاء ملفات تخصصية عند الاعتماد.
  - `Phase6DriverAlignmentContractsTests`: الحفاظ على الفصل بين اعتماد الهوية ورخصة القيادة.
  - `PhaseC2CompanyMerchantPhase2Tests`: التأكد من استمرار عمل المسار التجاري المستقل دون الاعتماد على إنشاء تلقائي عند ترقية الهوية.
  - `TransportOfficeVerificationTests` و`TransportOfficeE2EIntegrationTests`: التأكد من عدم إنشاء/اعتماد ملف المكتب نتيجة اعتماد هوية ممثله فقط، مع استمرار عمل مسار المكتب المستقل.
- **أثر قاعدة البيانات وEF Core:** **صفر تغيير بنيوي** — لا حذف لأي جدول (`IndividualProfile`, `DriverProfile`, `IndividualMerchantProfile`, `CompanyMerchantProfile`, `TransportOfficeProfile`, `TransportCompanyProfile`, `AuthorizedRepresentative`) ولا لعمود `specialized_payload`، ولا إضافة جدول/عمود، ولا تعديل FK/Index، ولا `Migration`.
- **المسائل المؤجلة التي تبقى مفتوحة في `DEC-EVO-02.4`:**
  - **المسألة ب:** عزل `SubmitDraftAsync` (إزالة `SpecializedPayload` من `SnapshotDataPayload` وعزل `activeRequests` و`SubmissionNumber` بـ `DraftSubjectType.PersonalIdentity`).
  - **المسألة ج:** منطق `UserProfile.VerificationStatus` و`VerifiedVersion` و`ApprovedAtUtc` وإزالة التفرع القديم على `AccountType`.
  - **المسألة د:** مصير استدعاء `FinalDriverVerificationCoordinator` في نهاية `PromoteVerifiedProfileAsync`.

---

### `DEC-EVO-02.4.B`: عزل `SubmitDraftAsync` لمسار `PersonalIdentity` *(الحالة: **`Approved`** — الخيار الأول في المسألة ب، 2026-12-03)*

#### أولاً: المشكلة الحالية (`As-Is` المثبت في الكود)
1. **إدراج `SpecializedPayload` في Snapshot:** `UserProfileDraftService.SubmitDraftAsync` (`L647`) يدرج `"specializedData"` من `draft.SpecializedPayload` داخل `SnapshotDataPayload` (بالمخالفة لـ `DEC-EVO-02.1`).
2. **عدم عزل `activeRequests`:** `SubmitDraftAsync` (`L586-587`) يفحص `VerificationRequests` بـ `UserProfileId` وحالة الطلب فقط دون `DraftSubjectType == DraftSubjectType.PersonalIdentity`، مع وجود **7 خدمات مسودات** تشترك في جدولي `verification_requests` و`verification_snapshots` (`UserProfileDraftService`, `DriverLicenseDraftService`, `CommercialMerchantDraftService`, `TransportOfficeFoundationDraftService`, `TransportOfficeLicenseDraftService`, `TransportCompanyFoundationDraftService`, `TransportCompanyLicenseDraftService`).
3. **عدم عزل `SubmissionNumber`:** `SubmitDraftAsync` (`L623-624`) يعدّ `VerificationSnapshots` بـ `UserProfileId` فقط دون `DraftSubjectType == DraftSubjectType.PersonalIdentity`.
4. **عزل المستندات بالاستبعاد فقط:** `SubmitDraftAsync` (`L601`, `L631`) و`activeDocs` يعتمدان على استبعاد `ExcludedLicenseDocumentTypes` (`LicenseFrontImage`, `LicenseBackImage`) بدلاً من التحقق الإيجابي من مستندات الهوية الشخصية الأربع (`PersonalPhoto`, `IdentityFront`, `IdentityBack`, `IdentitySelfie`).

#### ثانياً: نص القرار المعماري المعتمد (الخيار الأول — المسألة ب)
يجب أن يكون إرسال مسودة الهوية الشخصية عبر `UserProfileDraftService.SubmitDraftAsync` مستقلاً تماماً عن جميع موضوعات التحقق الأخرى وفق **أربعة مبادئ**:
1. **المبدأ الأول — عزل بيانات Snapshot:** خلو `VerificationSnapshot` لموضوع `DraftSubjectType.PersonalIdentity` من `SpecializedPayload` والبيانات التجارية وبيانات تأسيس المكتب وأي بيانات تخصصية أخرى.
2. **المبدأ الثاني — عزل الطلبات النشطة (`Active Requests`):** قصر فحص الطلبات النشطة عند إرسال الهوية على `DraftSubjectType.PersonalIdentity` فقط، بحيث لا يمنع أي طلب تجاري أو تخصصي أو منشأة تقديم الهوية الشخصية، ولا يمنع طلب الهوية تقديم الطلبات التخصصية المستقلة.
3. **المبدأ الثالث — عزل أرقام الإرسال (`SubmissionNumber`):** حساب `SubmissionNumber` من نسخ `DraftSubjectType.PersonalIdentity` فقط، دون تأثر بعدّادات الموضوعات الأخرى (`Commercial`, `DriverLicense`, `Organization`, إلخ).
4. **المبدأ الرابع — عزل المستندات:** إدراج مستندات الهوية الشخصية الأربع المعتمدة فقط (`PersonalPhoto`, `IdentityFront`, `IdentityBack`, `IdentitySelfie`) عبر التصنيف الإيجابي لموضوع الهوية الشخصية، وعدم الاكتفاء باستبعاد رخصة القيادة.

#### ثالثاً: حدود محتوى `VerificationSnapshot` وتصنيف الحقول الوصفية القديمة
- **البيانات المسموح بها:** `CommonIdentityPayload`؛ الاسم الكامل المشتق من بيانات الهوية الشخصية (`DEC-EVO-02.4.A`)؛ الحقول الوصفية الضرورية للمراجعة؛ ومستندات الهوية الشخصية المسموح بها فقط.
- **البيانات المستبعدة:** `SpecializedPayload`، `CommercialPayload`، `OfficeFoundationPayload`، بيانات التاجر الفردي أو المنشآت أو المكتب أو شركة النقل، وبيانات رخصة القيادة أو المركبات.

| الحقل | الغرض الحالي | هل يحتاجه مسار مراجعة الهوية؟ | المعالجة المعمارية |
|---|---|---|---|
| `CommonIdentityPayload` | بيانات الهوية الشخصية الـ 12 (`L646`) | **نعم** | الاحتفاظ بوصفه مصدر بيانات الهوية |
| `SpecializedPayload` | بيانات تخصصية (`L647`) | **لا** | **الاستبعاد** (`DEC-EVO-02.1` / `DEC-EVO-02.4.B`) |
| `CommercialPayload` | بيانات تجارية (لا يُقرأ حالياً في `L641-659`) | **لا** | الاستبعاد |
| `OfficeFoundationPayload` | بيانات تأسيس المكتب (لا يُقرأ حالياً في `L641-659`) | **لا** | الاستبعاد |
| `FullName` | الاسم المعروض في Snapshot (`L645`) و`Ingestion` (`L743`) | يحتاج اتساق المصدر | يُشتق من `CommonIdentityPayload` لا من `SpecializedPayload` (`DEC-EVO-02.4.A`) |
| `AccountType` | في العمود `VerificationSnapshot.AccountType` (`L673`) وJSON (`L644`) و`Ingestion` (`L741`) | يستخدمه `VerificationCase` / طابور المراجعة | الاحتفاظ به مع مواءمته مستقبلاً مع قيم `PrimaryIntent` (`DEC-EVO-01.1`) |
| `phoneNumber` | يُقرأ من `RegistrationProcesses` (`L634-639`) ويُمرر لـ `CaseIngestionService` (`L744`) دون إدراجه في JSON الـ Snapshot | نعم لسياق المراجعة في `VerificationCase` | الاحتفاظ بتمريره في `Ingestion` ما دامت الحاجة قائمة |
| `activeDocs` | المستندات النشطة في `L627-632`, `L648-658`, `L681-698` | **نعم، بعد تصفيتها** | التصنيف الإيجابي لمستندات الهوية الأربع فقط |

#### رابعاً: تصنيف المستندات وعزلها
| فئة المستند | الأنواع المثبتة في الكود | المعالجة في Snapshot الهوية |
|---|---|---|
| **مستندات الهوية الشخصية (مسموحة)** | `PersonalPhoto`, `IdentityFront`, `IdentityBack`, `IdentitySelfie` (`UserProfileDraftService.cs:1380-1383`, `ProfileVerification.cs:12-15`) | **تُدرج** إذا كانت صالحة ونشطة |
| **رخصة القيادة (مستبعدة)** | `LicenseFrontImage`, `LicenseBackImage` (`DriverLicenseDraftService.cs:20-21`)، `DriverLicenseFront`, `DriverLicenseBack` (`ProfileVerification.cs:21-22`) | **تُستبعد** |
| **المستندات التجارية والمنشآت (مستبعدة)** | `CommercialRegistryFront`, `CommercialRegistryBack`, `CommercialRegistryPdf`, `TaxCard`, `RepresentativeAuthorization` (`ProfileVerification.cs:16-20`) | **تُستبعد** |
| **مستندات المركبات (مستبعدة)** | `VehicleFront`, `VehicleBack`, `VehicleSide`, `VehiclePlate` (`ProfileVerification.cs:23-26`) | **تُستبعد** |
| **أنواع عامة/غير مصنفة** | أي `documentType` آخر خارج القائمة الأربع | **لا تُدرج** عبر التصنيف الإيجابي، وتُسجل كنقطة مفتوحة دون حذفها |

#### خامساً: قاعدة التوافق التاريخي المعتمدة لسجلات `DraftSubjectType = null` (`Legacy Null Compatibility — Option 2`, `Approved` في `2026-12-03`)
- **نص القرار المعتمد:** تُعامل سجلات `VerificationRequest` و`VerificationSnapshot` القديمة ذات `DraftSubjectType = null` باعتبارها متوافقة تاريخياً مع مسار `PersonalIdentity` لأغراض: (1) فحص الطلبات النشطة (`Active Requests`) عند تقديم هوية شخصية جديدة، و(2) حساب `SubmissionNumber` الخاص بالهوية الشخصية، **وذلك حصراً للسجلات التي تثبت الأدلة أنها أُنشئت بواسطة مسار الإرسال الموحد القديم** الذي كان يجمع `CommonIdentityPayload` و`SpecializedPayload` ضمن عملية إرسال واحدة ويتضمن بيانات الهوية الشخصية.
- **تنبيه إلزامي:** *السجل التاريخي ذو `DraftSubjectType = null` قد يكون قد احتوى على بيانات `CommonIdentityPayload` و`SpecializedPayload` معاً؛ ولذلك فإن اعتباره متوافقاً تاريخياً مع مسار `PersonalIdentity` هو قاعدة توافق في فحص الطلبات النشطة وتسلسل أرقام الإرسال فقط، ولا يعني أن محتواه كان يطابق متطلبات Snapshot الهوية المعزول المعتمدة في `DEC-EVO-02.4.B`.* كما لا يسمح هذا الاستثناء بإعادة استخدام `SpecializedPayload` القديمة لإنشاء أو تحديث ملفات تخصصية عند ترقية الهوية وفق `DEC-EVO-02.4.A`، ولا بإدراج `SpecializedPayload` في Snapshots الهوية الجديدة.
- **التفريق المعماري بين الحالات الثلاث:**
  1. **الحالة الأولى — سجلات `null` التاريخية المثبتة:** السجلات الناتجة عن مسار الإرسال الموحد القديم؛ تدخل في فحص `Active Requests` وحساب `SubmissionNumber` للهوية، ولا يُعاد تصنيف قيمتها أو تعديلها في قاعدة البيانات، ولا يُعاد بناء محتوى Snapshot القديم أو حذف بياناته.
  2. **الحالة الثانية — سجلات `PersonalIdentity` الصريحة:** السجلات الجديدة ذات `DraftSubjectType = PersonalIdentity`؛ تدخل في فحص `Active Requests` وحساب `SubmissionNumber`، وتكون Snapshots الجديدة خالية من البيانات التخصصية ومقتصرة على بيانات ومستندات الهوية الشخصية المعتمدة.
  3. **الحالة الثالثة — سجلات `null` مجهولة المصدر أو الحديثة:** السجلات التي لا يوجد دليل كافٍ على صدورها من مسار الإرسال الموحد القديم؛ **لا تُصنف تلقائياً** كسجلات هوية شخصية ولا تُشمل تلقائياً في الاستثناء التاريخي، ولا يُفترض موضوعها من مجرد `UserProfileId`، وتبقى نقاطاً مفتوحة لحسمها بدليل واضح قبل التنفيذ.
- **نتيجة الفحص Read-Only لإمكانية التمييز ومصادر الإنشاء السبع:**
  - جميع مسارات الإنشاء السبع الحالية في `UserManagement` تعيّن `DraftSubjectType` صراحةً على `VerificationSnapshot` و`VerificationRequest`: `UserProfileDraftService` (`L674, L706` ← `PersonalIdentity`)، `DriverLicenseDraftService` (`L559, L586` ← `DriverLicense`)، `CommercialMerchantDraftService` (`L444, L470`)، `TransportOfficeFoundationDraftService` (`L515, L542`)، `TransportOfficeLicenseDraftService` (`L436, L463`)، `TransportCompanyFoundationDraftService` (`L187, L216`)، و`TransportCompanyLicenseDraftService` (`L236, L266`). ولا يوجد مسار إنتاجي حالي يترك الحقل `null`.
  - **قيد تنفيذي مفتوح:** أُضيف `draft_subject_type` في `20261125133355_Phase1PersonalIdentityDraftSchema.cs` (`L14-28, L68-78`) بصيغة `nullable: true`، وتبقيه إعدادات EF Core (`VerificationSnapshotConfiguration.cs:23`, `VerificationRequestConfiguration.cs:24`) `.IsRequired(false)` مع قيد `CHECK` يسمح بـ `NULL` دون وجود عمود مصدر مخصص (`SourceService` مثلاً). لذا **لا يكفي تاريخ Migration أو قيمة `NULL` وحدها** لتمييز السجل التاريخي الموحد عن أي سجل `null` حديث أو مجهول المصدر (مثل إدراج مباشر/تجريبي)، ما لم تتوفر بنية `SnapshotDataPayload` الموحدة في `VerificationSnapshot` المرتبط؛ وأي سجل `null` لا يمكن إثبات مصدره بصورة موثوقة يبقى قيداً مفتوحاً يحتاج حسماً تنفيذياً مستقلاً.
  - **تباين المستهلكين:** `VerificationDecisionExecutionDispatcher` (`L487, L577`) يقبل `null || PersonalIdentity`، بينما `VerificationCaseIngestionService` (`L43`) يرفض `!DraftSubjectType.HasValue`، و`PostgreSqlProfileVerificationStatusReader` (`L57`) يستبعد `null`.

#### سادساً: السيناريوهات الوظيفية السبعة عشر المعتمدة
1. **إرسال هوية `Customer`:** ينشئ Snapshot وRequest بـ `DraftSubjectType.PersonalIdentity` مع بيانات الهوية ومستنداتها فقط، ويُحسب `SubmissionNumber` من نسخ الهوية فقط، ويستكمل `Ingestion`.
2. **إرسال هوية `Driver`:** ينشئ Snapshot وRequest بـ `PersonalIdentity` دون إدراج مستندات رخصة القيادة أو بيانات السائق/المركبات، ودون تأثر برقم إرسال أو حالة طلب الرخصة.
3. **إرسال هوية ممثل `TransportPartner`:** ينشئ Snapshot وRequest بـ `PersonalIdentity` دون إدراج مستندات المنشأة/التمثيل/الترخيص أو `OfficeFoundationPayload`، ودون تأثر بطلبات المنشأة.
4. **استبعاد `SpecializedPayload`:** رغم وجود `SpecializedPayload` في `UserProfileDraft`، يخلو `SnapshotDataPayload` من مفتاح `specializedData` وتبقى البيانات التخصصية في مكانها دون تعديل.
5. **عدم إدراج `CommercialPayload` و`OfficeFoundationPayload`:** تبقى البيانات التجارية وتأسيس المكتب في حقولها المنفصلة ولا تدخل في Snapshot الهوية.
6. **مستندات الهوية الشخصية الأربعة:** تُدرج المستندات الصالحة والنشطة من الأنواع الأربعة (`PersonalPhoto`, `IdentityFront`, `IdentityBack`, `IdentitySelfie`) وتُربط بنسخة الهوية.
7. **وجود مستندات رخصة القيادة:** لا تُدرج مستندات الرخصة في Snapshot الهوية ولا تُحذف أو تُعدل.
8. **وجود مستندات تجارية أو منشأة:** لا تدخل في Snapshot الهوية وتبقى محفوظة لمساراتها المستقلة.
9. **وجود طلب تخصصي نشط قبل إرسال الهوية:** لا يمنع إرسال الهوية لأن البحث مقتصر على طلبات `PersonalIdentity` النشطة.
10. **وجود طلب هوية شخصية نشط:** يستمر منع إرسال نسخة هوية مكررة (`ACTIVE_REQUEST_EXISTS`).
11. **وجود طلب تخصصي وطلب هوية للشخص نفسه:** لكل منهما موضوعه المستقل دون تداخل منع التكرار.
12. **حساب `SubmissionNumber` عند وجود موضوعات مختلفة:** يُحسب من نسخ `PersonalIdentity` فقط دون تأثر بنسخ `Commercial` أو `DriverLicense` أو `Organization`.
13. **إعادة إرسال الهوية بعد التصحيح:** تستمر دورة `ActionRequired` ← التعديل ← إعادة التقديم، وينشأ Snapshot جديد برقم إرسال متسلسل لموضوع `PersonalIdentity` فقط.
14. **وجود بيانات تخصصية في Snapshot قديم:** لا تنتقل للنسخة الجديدة ولا تُحذف النسخة التاريخية.
15. **سجلات قديمة ذات `DraftSubjectType = null`:** لا يُفترض ضمنياً أنها تخص الهوية؛ وتُطبق قاعدة التوافق المعتمدة بعد حسم الخيار المعماري لها.
16. **استكمال `CaseIngestionService`:** تمرير `DraftSubjectType.PersonalIdentity` وحفظه عبر محاولات التسليم وإعادة المحاولة (`RetryPending`).
17. **وجود أنواع مستندات غير معروفة أو ملتبسة:** لا تُدرج لمجرد عدم كونها رخصة قيادة، ولا تُحذف، وتُسجل حالتها للتصنيف المعتمد.
18. **طلب هوية تاريخي نشط ذو `null` مثبت:** عند وجود طلب قديم بـ `DraftSubjectType = null` ثبت صدوره من المسار الموحد القديم وحالته مانعة لإعادة التقديم، يدخل ضمن فحص `Active Requests` ويمنع إرسال هوية مكررة.
19. **طلب تخصصي مستقل نشط:** عند وجود طلب تخصصي يحمل موضوعه الصريح دون طلب هوية نشط، لا يُعد طلب هوية ويُسمح بإرسال الهوية الشخصية.
20. **حساب `SubmissionNumber` مع سجل تاريخي `null` مثبت:** يحتسب السجل التاريخي المثبت مع نسخ `PersonalIdentity` الصريحة دون احتساب الموضوعات التخصصية المستقلة.
21. **سجل `null` حديث أو مجهول المصدر:** عند غياب دليل كافٍ على صدوره من المسار الموحد القديم، لا يُصنف تلقائياً كـ `PersonalIdentity` ولا يدخل في الاستثناء التاريخي، ويُوثق كسجل غير محسوم.
22. **سجل تاريخي يحتوي بيانات تخصصية:** يدخل في التوافق التاريخي لفحص الطلبات النشطة أو رقم الإرسال وفق موضوع العملية دون إعادة استخدام `SpecializedPayload` في Snapshots جديدة ودون تعديل السجل التاريخي.
23. **إنشاء طلب جديد بعد اعتماد القرار وتنفيذه مستقبلاً:** يحدد كل مسار حديث `DraftSubjectType` صراحةً ولا يتركه `null` اعتماداً على القيمة الافتراضية.

#### سابعاً: `DEC-EVO-02.4.B — Acceptance Criteria & Verification Checklist`
*(معايير تحقق مستقبلية بعد انتهاء التطوير، مربوطة عند التنفيذ بالاختبارات القائمة دون اختراع أسماء اختبارات غير موجودة):*

**أ. محتوى Snapshot**
- [ ] **AC-02.4-B-01:** يحتوي Snapshot الهوية الشخصية على `CommonIdentityPayload` — *طريقة التحقق:* فحص `VerificationSnapshot.SnapshotDataPayload` بعد `SubmitDraftAsync` (`Phase3PersonalIdentityDraftTests`) — *النتيجة المتوقعة والدليل:* وجود `"commonIdentity"` بكامل الحقول.
- [ ] **AC-02.4-B-02:** لا يحتوي Snapshot الهوية على `SpecializedPayload` — *طريقة التحقق:* فحص `SnapshotDataPayload` مع وجود `SpecializedPayload` في المسودة — *النتيجة المتوقعة والدليل:* عدم وجود `"specializedData"` في JSON.
- [ ] **AC-02.4-B-03:** لا يحتوي Snapshot الهوية على `CommercialPayload` — *طريقة التحقق:* فحص `SnapshotDataPayload` مع وجود `CommercialPayload` — *النتيجة المتوقعة والدليل:* عدم وجود أي بيانات تجارية في Snapshot.
- [ ] **AC-02.4-B-04:** لا يحتوي Snapshot الهوية على `OfficeFoundationPayload` — *طريقة التحقق:* فحص `SnapshotDataPayload` مع وجود `OfficeFoundationPayload` — *النتيجة المتوقعة والدليل:* عدم وجود بيانات تأسيس مكتب في Snapshot.
- [ ] **AC-02.4-B-05:** لا تنتقل بيانات أي ملف تخصصي إلى Snapshot الهوية — *طريقة التحقق:* مقارنة `SnapshotDataPayload` بمحتوى الجداول التخصصية — *النتيجة المتوقعة والدليل:* خلو Snapshot من أي بيانات تخصصية.
- [ ] **AC-02.4-B-06:** يتم تحديد الحقول الوصفية الإضافية بناءً على مستهلكي Snapshot الفعليين — *طريقة التحقق:* مراجعة مستهلكي `SnapshotDataPayload` و`CaseIngestionService` — *النتيجة المتوقعة والدليل:* توثيق وقصر الحقول الوصفية على ما يحتاجه المستهلكون.
- [ ] **AC-02.4-B-07:** لا يستخدم `SpecializedPayload` مصدراً لاسم المستخدم داخل Snapshot الهوية — *طريقة التحقق:* فحص حقل `"fullName"` في Snapshot — *النتيجة المتوقعة والدليل:* مصدره بيانات الهوية الشخصية فقط.
- [ ] **AC-02.4-B-08:** لا يؤدي استبعاد الحقول التخصصية إلى كسر البيانات اللازمة لمراجعة الهوية — *طريقة التحقق:* `SubmitDraftAsync` + `IngestCaseAsync` (`DraftApiIntegrationTests`) — *النتيجة المتوقعة والدليل:* نجاح الإرسال والـ Ingestion.

**ب. تصفية الطلبات النشطة**
- [ ] **AC-02.4-B-09:** يبحث النظام عن الطلبات النشطة الخاصة بموضوع `PersonalIdentity` عند إرسال الهوية — *طريقة التحقق:* مراجعة استعلام `hasActiveRequest` واختبار وحدة — *النتيجة المتوقعة والدليل:* وجود شرط `r.DraftSubjectType == DraftSubjectType.PersonalIdentity`.
- [ ] **AC-02.4-B-10:** لا يمنع طلب تجاري نشط تقديم الهوية الشخصية وحده — *طريقة التحقق:* بذر `VerificationRequest` نشط بموضوع تجاري ثم استدعاء `SubmitDraftAsync` — *النتيجة المتوقعة والدليل:* نجاح إرسال الهوية.
- [ ] **AC-02.4-B-11:** لا يمنع طلب رخصة القيادة المستقل تقديم الهوية الشخصية وحده — *طريقة التحقق:* بذر `VerificationRequest` نشط بموضوع `DriverLicense` ثم `SubmitDraftAsync` — *النتيجة المتوقعة والدليل:* نجاح إرسال الهوية.
- [ ] **AC-02.4-B-12:** لا يمنع طلب منشأة مستقل تقديم الهوية الشخصية وحده — *طريقة التحقق:* بذر `VerificationRequest` نشط بموضوع مكتب/شركة ثم `SubmitDraftAsync` — *النتيجة المتوقعة والدليل:* نجاح إرسال الهوية.
- [ ] **AC-02.4-B-13:** يمنع وجود طلب هوية شخصية نشط تقديم نسخة هوية مكررة وفق القاعدة الحالية — *طريقة التحقق:* وجود طلب `PersonalIdentity` بحالة `Submitted` ثم استدعاء `SubmitDraftAsync` — *النتيجة المتوقعة والدليل:* `409 Conflict` (`ACTIVE_REQUEST_EXISTS` / `ALREADY_SUBMITTED`).
- [ ] **AC-02.4-B-14:** لا تتداخل حالات الطلبات لمجرد تطابق `UserProfileId` — *طريقة التحقق:* وجود طلبين نشطين لموضوعين مختلفين لنفس `UserProfileId` — *النتيجة المتوقعة والدليل:* استقلال حالتي الطلبين.
- [ ] **AC-02.4-B-15:** يظل شرط منع الطلبات المكررة فعالاً بعد عزل موضوع التحقق — *طريقة التحقق:* إعادة تشغيل اختبار التكرار (`UserProfileDraftServiceTests`) — *النتيجة المتوقعة والدليل:* استمرار منع التكرار للهوية.

**ج. عزل `SubmissionNumber`**
- [ ] **AC-02.4-B-16:** يحسب النظام `SubmissionNumber` من نسخ `PersonalIdentity` فقط — *طريقة التحقق:* مراجعة استعلام `previousSubmissionsCount` واختبار وحدة — *النتيجة المتوقعة والدليل:* تصفية `s.DraftSubjectType == DraftSubjectType.PersonalIdentity`.
- [ ] **AC-02.4-B-17:** لا تؤثر Snapshots التجارية في رقم إرسال الهوية — *طريقة التحقق:* وجود Snapshot تجاري مسبقاً ثم إرسال الهوية — *النتيجة المتوقعة والدليل:* بدء `SubmissionNumber` للهوية من `1`.
- [ ] **AC-02.4-B-18:** لا تؤثر Snapshots رخص القيادة في رقم إرسال الهوية — *طريقة التحقق:* وجود Snapshot `DriverLicense` ثم إرسال الهوية — *النتيجة المتوقعة والدليل:* عدم زيادة عداد الهوية.
- [ ] **AC-02.4-B-19:** لا تؤثر Snapshots المنشآت أو الموضوعات التخصصية الأخرى في رقم إرسال الهوية — *طريقة التحقق:* وجود Snapshots لموضوعات أخرى ثم إرسال الهوية — *النتيجة المتوقعة والدليل:* استقلال رقم إرسال الهوية.
- [ ] **AC-02.4-B-20:** يستمر تسلسل أرقام إرسال الهوية بصورة صحيحة بعد إعادة التقديم — *طريقة التحقق:* إرسال 1 ← تصحيح ← إرسال 2 مع وجود موضوعات أخرى بينهما — *النتيجة المتوقعة والدليل:* `SubmissionNumber = 1` ثم `2`.
- [ ] **AC-02.4-B-21:** لا يتكرر رقم إرسال الهوية بسبب اختلاط عدادات موضوعات مختلفة — *طريقة التحقق:* فحص أرقام الإرسال المتتالية في `verification_snapshots` — *النتيجة المتوقعة والدليل:* تسلسل فريد ومستمر لكل موضوع.
- [ ] **AC-02.4-B-22:** تتوافق عملية العد مع آلية منع التكرار والتزامن المعتمدة — *طريقة التحقق:* اختبار التزامن في `Phase7DraftFreezeConcurrencyAndStorageFaultTests` — *النتيجة المتوقعة والدليل:* عدم تعارض أرقام الإرسال.

**د. عزل المستندات**
- [ ] **AC-02.4-B-23:** يمكن إدراج `PersonalPhoto` في Snapshot الهوية إذا كان صالحاً ونشطاً — *طريقة التحقق:* فحص `VerificationSnapshotDocuments` — *النتيجة المتوقعة والدليل:* وجود `PersonalPhoto`.
- [ ] **AC-02.4-B-24:** يمكن إدراج `IdentityFront` في Snapshot الهوية إذا كان صالحاً ونشطاً — *طريقة التحقق:* فحص `VerificationSnapshotDocuments` — *النتيجة المتوقعة والدليل:* وجود `IdentityFront`.
- [ ] **AC-02.4-B-25:** يمكن إدراج `IdentityBack` في Snapshot الهوية إذا كان صالحاً ونشطاً — *طريقة التحقق:* فحص `VerificationSnapshotDocuments` — *النتيجة المتوقعة والدليل:* وجود `IdentityBack`.
- [ ] **AC-02.4-B-26:** يمكن إدراج `IdentitySelfie` في Snapshot الهوية إذا كان صالحاً ونشطاً — *طريقة التحقق:* فحص `VerificationSnapshotDocuments` — *النتيجة المتوقعة والدليل:* وجود `IdentitySelfie`.
- [ ] **AC-02.4-B-27:** لا تدخل مستندات رخصة القيادة في Snapshot الهوية — *طريقة التحقق:* وجود `LicenseFrontImage`/`LicenseBackImage` ثم `SubmitDraftAsync` — *النتيجة المتوقعة والدليل:* خلو Snapshot منها.
- [ ] **AC-02.4-B-28:** لا تدخل المستندات التجارية في Snapshot الهوية — *طريقة التحقق:* وجود `CommercialRegistryPdf`/`TaxCard` ثم `SubmitDraftAsync` — *النتيجة المتوقعة والدليل:* خلو Snapshot منها.
- [ ] **AC-02.4-B-29:** لا تدخل مستندات المنشآت أو شريك النقل في Snapshot الهوية — *طريقة التحقق:* وجود `RepresentativeAuthorization` أو مستندات منشأة ثم `SubmitDraftAsync` — *النتيجة المتوقعة والدليل:* خلو Snapshot منها.
- [ ] **AC-02.4-B-30:** لا تدخل مستندات المركبات في Snapshot الهوية — *طريقة التحقق:* وجود `VehicleFront`..`VehiclePlate` ثم `SubmitDraftAsync` — *النتيجة المتوقعة والدليل:* خلو Snapshot منها.
- [ ] **AC-02.4-B-31:** لا يعتمد استبعاد المستندات على قائمة استثناءات رخص القيادة فقط — *طريقة التحقق:* مراجعة استعلام `activeDocs` في `SubmitDraftAsync` — *النتيجة المتوقعة والدليل:* استخدام قائمة إيجابية (`AllowedPersonalIdentityDocumentTypes`).
- [ ] **AC-02.4-B-32:** يقتصر الإدراج على أنواع مستندات الهوية الشخصية المسموح بها صراحةً — *طريقة التحقق:* اختبار مع مستند من نوع خامس — *النتيجة المتوقعة والدليل:* عدم إدراجه في Snapshot.
- [ ] **AC-02.4-B-33:** لا يحذف استبعاد المستندات غير الشخصية ملفات المستندات الأصلية — *طريقة التحقق:* فحص `ProfileDocuments` بعد `SubmitDraftAsync` — *النتيجة المتوقعة والدليل:* بقاء المستندات غير الشخصية سليمة.
- [ ] **AC-02.4-B-34:** يتم توثيق أي نوع مستند غير معروف أو ملتبس وعدم تصنيفه بالافتراض — *طريقة التحقق:* مراجعة جدول تصنيف المستندات في الوثيقة — *النتيجة المتوقعة والدليل:* تسجيله كنقطة مفتوحة.

**هـ. التوافق مع السجلات القديمة**
- [ ] **AC-02.4-B-35:** يتم جرد مصادر إنشاء `VerificationRequest` و`VerificationSnapshot` — *طريقة التحقق:* مراجعة الجرد السُباعي في الوثيقة — *النتيجة المتوقعة والدليل:* حصر جميع المصادر السبع.
- [ ] **AC-02.4-B-36:** يتم تحديد سبب وجود سجلات قديمة ذات `DraftSubjectType = null` — *طريقة التحقق:* مراجعة `20261125133355_Phase1PersonalIdentityDraftSchema` — *النتيجة المتوقعة والدليل:* توثيق أصل القيمة `null`.
- [ ] **AC-02.4-B-37:** يتم فحص جميع المستهلكين الذين يعالجون قيمة `null` — *طريقة التحقق:* مراجعة `VerificationDecisionExecutionDispatcher` و`PostgreSqlProfileVerificationStatusReader` — *النتيجة المتوقعة والدليل:* توثيق التباين القائم.
- [ ] **AC-02.4-B-38:** لا يتم افتراض أن جميع سجلات `null` تخص الهوية الشخصية دون دليل — *طريقة التحقق:* مراجعة القسم الخامس من `DEC-EVO-02.4.B` — *النتيجة المتوقعة والدليل:* عدم الجزم دون دليل.
- [ ] **AC-02.4-B-39:** توثق قاعدة التوافق المقترحة لسجلات `null` ومبرراتها — *طريقة التحقق:* مراجعة خياري التوافق الموثقين — *النتيجة المتوقعة والدليل:* وضوح الخيارات والأثر.
- [ ] **AC-02.4-B-40:** إذا تعذر تحديد معنى سجل قديم، يتم تسجيله كنقطة مفتوحة بدلاً من اختيار سلوك ضمني — *طريقة التحقق:* فحص `DEP-13` — *النتيجة المتوقعة والدليل:* بقاؤه مسألة مفتوحة للقرار.
- [ ] **AC-02.4-B-41:** لا يؤدي عزل الموضوعات إلى إسقاط طلبات هوية قديمة صحيحة — *طريقة التحقق:* اختبار التوافق وفق القاعدة المعتمدة — *النتيجة المتوقعة والدليل:* حفظ التاريخ الصحيح.
- [ ] **AC-02.4-B-42:** لا يؤدي عزل الموضوعات إلى احتساب موضوعات أخرى على أنها إرسال هوية — *طريقة التحقق:* اختبار عدم تلوث العداد أو المنع — *النتيجة المتوقعة والدليل:* دقة التصفية.

**و. دورة إعادة التقديم و`Ingestion`**
- [ ] **AC-02.4-B-43:** يستمر إنشاء `VerificationSnapshot` عند إرسال الهوية — *طريقة التحقق:* `Phase3PersonalIdentityDraftTests` — *النتيجة المتوقعة والدليل:* إنشاء سجل Snapshot.
- [ ] **AC-02.4-B-44:** يستمر إنشاء `VerificationRequest` بموضوع `PersonalIdentity` — *طريقة التحقق:* `Phase3PersonalIdentityDraftTests` — *النتيجة المتوقعة والدليل:* `DraftSubjectType == PersonalIdentity`.
- [ ] **AC-02.4-B-45:** يستمر تمرير موضوع الهوية إلى `CaseIngestionService` — *طريقة التحقق:* فحص `VerificationCaseIngestionRequest` في `SubmitDraftAsync:746` — *النتيجة المتوقعة والدليل:* تمرير `DraftSubjectType.PersonalIdentity`.
- [ ] **AC-02.4-B-46:** لا يتغير موضوع الطلب خلال `Ingestion` — *طريقة التحقق:* `Phase5AdministrationDraftSubjectTypeIntegrationTests` — *النتيجة المتوقعة والدليل:* ثبات `DraftSubjectType` في `VerificationCase`.
- [ ] **AC-02.4-B-47:** تستمر معالجة فشل `Ingestion` وإعادة المحاولة وفق السلوك الحالي — *طريقة التحقق:* اختبار تعطل `Ingestion` (`Phase7CoordinationAndRetryFaultTests`) — *النتيجة المتوقعة والدليل:* تحول الحالة إلى `RetryPending`.
- [ ] **AC-02.4-B-48:** تستمر دورة التصحيح وإعادة إرسال الهوية — *طريقة التحقق:* `Phase3PersonalIdentityDraftTests` — *النتيجة المتوقعة والدليل:* نجاح التعديل وإعادة الإرسال بعد `ActionRequired`.
- [ ] **AC-02.4-B-49:** ينشأ Snapshot جديد للهوية بعد إعادة التقديم وفق تسلسل الهوية المستقل — *طريقة التحقق:* مقارنة `Snapshot.Id` و`SubmissionNumber` بين الإرسالين — *النتيجة المتوقعة والدليل:* سجل جديد ورقم تسلسلي تالٍ.
- [ ] **AC-02.4-B-50:** لا تؤدي إعادة التقديم إلى تكرار مستندات أو Snapshots غير مرتبطة بالنسخة الجديدة — *طريقة التحقق:* عدّ `VerificationSnapshotDocuments` للنسخة الجديدة — *النتيجة المتوقعة والدليل:* ارتباط مستندات الهوية النشطة فقط.

**ز. حماية استقلال المسارات**
- [ ] **AC-02.4-B-51:** لا يؤثر القرار على مسار `DriverLicense` المستقل — *طريقة التحقق:* `PhaseBDriverLicenseDraftTests` — *النتيجة المتوقعة والدليل:* استمرار العمل دون تأثر.
- [ ] **AC-02.4-B-52:** لا يؤثر القرار على المسار التجاري الفردي — *طريقة التحقق:* `CommercialMerchantDraftService` — *النتيجة المتوقعة والدليل:* استمرار العمل دون تأثر.
- [ ] **AC-02.4-B-53:** لا يؤثر القرار على مسارات ملفات المنشآت — *طريقة التحقق:* `PhaseC2CompanyMerchantPhase2Tests`, `TransportOfficeVerificationTests` — *النتيجة المتوقعة والدليل:* استمرار العمل دون تأثر.
- [ ] **AC-02.4-B-54:** لا يؤثر القرار على مسارات `TransportPartner` — *طريقة التحقق:* `TransportCompanyFoundationDraftUnitTests`, `TransportCompanyLicenseDraftUnitTests` — *النتيجة المتوقعة والدليل:* استمرار العمل دون تأثر.
- [ ] **AC-02.4-B-55:** لا يؤثر القرار على دورة مستندات المركبات — *طريقة التحقق:* مسار `VehicleDraftService` — *النتيجة المتوقعة والدليل:* عدم تأثر المركبات.
- [ ] **AC-02.4-B-56:** لا يؤدي عزل Snapshot الهوية إلى حذف أو تعديل البيانات التخصصية الأصلية — *طريقة التحقق:* فحص `SpecializedPayload`, `CommercialPayload`, `OfficeFoundationPayload` بعد الإرسال — *النتيجة المتوقعة والدليل:* بقاء القيم الأصلية كما هي.
- [ ] **AC-02.4-B-57:** لا يعتمد القرار على وجود `Specialty Profile` حتى يتم إرسال الهوية الشخصية — *طريقة التحقق:* إرسال الهوية لحساب بلا ملفات تخصصية — *النتيجة المتوقعة والدليل:* نجاح الإرسال.

**ح. قاعدة البيانات والاختبارات**
- [ ] **AC-02.4-B-58:** لا يتطلب القرار إضافة جدول جديد — *طريقة التحقق:* فحص `UserManagementDbContextModelSnapshot` — *النتيجة المتوقعة والدليل:* عدم إضافة جدول.
- [ ] **AC-02.4-B-59:** لا يتطلب القرار إضافة عمود جديد — *طريقة التحقق:* فحص `UserManagementDbContextModelSnapshot` — *النتيجة المتوقعة والدليل:* عدم إضافة عمود.
- [ ] **AC-02.4-B-60:** لا يتطلب القرار `Migration` — *طريقة التحقق:* فحص مجلد `Migrations` — *النتيجة المتوقعة والدليل:* عدم وجود Migration جديدة.
- [ ] **AC-02.4-B-61:** لا يتطلب حذف `specialized_payload` — *طريقة التحقق:* فحص `UserProfileDraftConfiguration` — *النتيجة المتوقعة والدليل:* بقاء العمود.
- [ ] **AC-02.4-B-62:** يتم تحديد الاختبارات القائمة المرتبطة بمحتوى Snapshot والطلبات النشطة وأرقام الإرسال — *طريقة التحقق:* مراجعة جرد الاختبارات أدناه — *النتيجة المتوقعة والدليل:* ربط دقيق بالملفات القائمة.
- [ ] **AC-02.4-B-63:** يتم تحديد اختبارات تثبت استقلال موضوعات التحقق — *طريقة التحقق:* اختبارات `SubmitDraftAsync` مع طلبات/نسخ من موضوعات أخرى — *النتيجة المتوقعة والدليل:* اجتياز اختبارات العزل بعد التنفيذ.
- [ ] **AC-02.4-B-64:** يتم تحديد اختبارات تثبت تصفية مستندات Snapshot حسب الموضوع — *طريقة التحقق:* اختبارات إدراج الهوية واستبعاد غيرها — *النتيجة المتوقعة والدليل:* اجتياز الاختبارات بعد التنفيذ.
- [ ] **AC-02.4-B-65:** يتم تحديد اختبارات التوافق مع السجلات القديمة ذات `null` وفق القرار الذي سيعتمد بشأنها — *طريقة التحقق:* اختبارات السجلات ذات `null` بعد حسم الخيار — *النتيجة المتوقعة والدليل:* تغطية متوافقة مع القرار.
- [ ] **AC-02.4-B-66:** لا يتم اعتبار أي معيار متحققاً لمجرد توثيقه؛ يجب توفير دليل تنفيذي بعد التطوير — *طريقة التحقق:* إرفاق نتائج البناء والاختبارات الفعلية عند التنفيذ — *النتيجة المتوقعة والدليل:* اكتمال سجل الأدلة التنفيذية.

**ط. توافق السجلات التاريخية في الطلبات النشطة**
- [ ] **AC-02.4-B-67:** تدخل سجلات `PersonalIdentity` الصريحة في فحص الطلبات النشطة — *طريقة التحقق:* اختبار `SubmitDraftAsync` مع طلب `PersonalIdentity` نشط — *النتيجة المتوقعة والدليل:* منع التكرار (`ACTIVE_REQUEST_EXISTS`).
- [ ] **AC-02.4-B-68:** تدخل سجلات `null` التاريخية التي ثبت أنها ناتجة عن مسار الهوية الموحد القديم في فحص الطلبات النشطة — *طريقة التحقق:* اختبار طلب تاريخي `null` مثبت المصدر وحالته نشطة — *النتيجة المتوقعة والدليل:* احتسابه ومنع التكرار.
- [ ] **AC-02.4-B-69:** لا تدخل الطلبات التخصصية ذات الموضوع الصريح ضمن فحص الطلبات النشطة للهوية — *طريقة التحقق:* بذر طلب تخصصي صريح نشط ثم `SubmitDraftAsync` — *النتيجة المتوقعة والدليل:* نجاح إرسال الهوية.
- [ ] **AC-02.4-B-70:** لا تدخل سجلات `null` مجهولة المصدر في الاستثناء التاريخي تلقائياً — *طريقة التحقق:* مراجعة قاعدة التصنيف في التصميم والتنفيذ — *النتيجة المتوقعة والدليل:* عدم الشمول التلقائي دون دليل.
- [ ] **AC-02.4-B-71:** يؤدي وجود طلب هوية تاريخي نشط مثبت إلى منع تقديم هوية مكررة وفق السياسة الحالية — *طريقة التحقق:* اختبار منع الإرسال المكرر مع طلب تاريخي مثبت — *النتيجة المتوقعة والدليل:* رفض الإرسال المكرر.
- [ ] **AC-02.4-B-72:** لا يمنع طلب تخصصي مستقل تقديم الهوية الشخصية وحده — *طريقة التحقق:* وجود طلب تجاري/رخصة/منشأة نشط — *النتيجة المتوقعة والدليل:* قبول تقديم الهوية.

**ي. توافق أرقام الإرسال (`SubmissionNumber`)**
- [ ] **AC-02.4-B-73:** تحتسب Snapshots ذات `PersonalIdentity` الصريح في عداد الهوية الشخصية — *طريقة التحقق:* عدّ نسخ `PersonalIdentity` في `SubmitDraftAsync` — *النتيجة المتوقعة والدليل:* احتسابها بدقة.
- [ ] **AC-02.4-B-74:** تحتسب Snapshots التاريخية ذات `null` المثبتة ضمن مسار الهوية الموحد في عداد الهوية الشخصية — *طريقة التحقق:* اختبار وجود Snapshot تاريخي `null` مثبت ثم إرسال جديد — *النتيجة المتوقعة والدليل:* استمرار التسلسل الصحيح (`2` بعد `1`).
- [ ] **AC-02.4-B-75:** لا تحتسب Snapshots لموضوعات تخصصية مستقلة ضمن عداد الهوية — *طريقة التحقق:* وجود Snapshots لموضوعات أخرى ثم إرسال الهوية — *النتيجة المتوقعة والدليل:* عدم تأثر العداد بها.
- [ ] **AC-02.4-B-76:** لا تحتسب سجلات `null` مجهولة المصدر تلقائياً — *طريقة التحقق:* مراجعة منطق العدّ عند التنفيذ — *النتيجة المتوقعة والدليل:* عدم احتساب `null` غير المثبت تلقائياً.
- [ ] **AC-02.4-B-77:** يستمر تسلسل أرقام إرسال الهوية مع الحفاظ على النسخ التاريخية — *طريقة التحقق:* فحص أرقام الإرسال المتتالية — *النتيجة المتوقعة والدليل:* عدم فقدان التسلسل.
- [ ] **AC-02.4-B-78:** لا تعدل السجلات التاريخية أو أرقامها المخزنة بسبب تطبيق قاعدة التوافق — *طريقة التحقق:* مقارنة `SubmissionNumber` و`DraftSubjectType` للسجلات التاريخية قبل وبعد الإرسال — *النتيجة المتوقعة والدليل:* ثبات السجلات التاريخية.

**ك. مصدر السجلات القديمة والحديثة**
- [ ] **AC-02.4-B-79:** تم جرد جميع مصادر إنشاء `VerificationRequest` — *طريقة التحقق:* مراجعة الجرد السُباعي في القسم الخامس — *النتيجة المتوقعة والدليل:* حصر المصادر السبع.
- [ ] **AC-02.4-B-80:** تم جرد جميع مصادر إنشاء `VerificationSnapshot` — *طريقة التحقق:* مراجعة الجرد السُباعي في القسم الخامس — *النتيجة المتوقعة والدليل:* حصر المصادر السبع.
- [ ] **AC-02.4-B-81:** تم تحديد الخدمات التي تعين `DraftSubjectType` صراحةً — *طريقة التحقق:* فحص الإسنادات السبع في `UserManagement` — *النتيجة المتوقعة والدليل:* توثيق أرقام الأسطر لكل خدمة.
- [ ] **AC-02.4-B-82:** تم تحديد أي مسار حديث يمكن أن ينشئ سجلاً بقيمة `null` — *طريقة التحقق:* فحص المسارات السبع + إعدادات EF Core (`.IsRequired(false)`) — *النتيجة المتوقعة والدليل:* لا مسار إنتاجي حالي يتركه `null`، مع توثيق سماحية EF/DB.
- [ ] **AC-02.4-B-83:** استند تصنيف السجلات التاريخية إلى دليل فعلي وليس إلى افتراض تاريخي — *طريقة التحقق:* مراجعة ضوابط القسم الخامس — *النتيجة المتوقعة والدليل:* عدم الاعتماد على تاريخ Migration وحده.
- [ ] **AC-02.4-B-84:** إذا تعذر التمييز الموثوق بين السجلات القديمة والجديدة، تم تسجيل ذلك كقيد مفتوح ولم يتم إخفاؤه بافتراض — *طريقة التحقق:* مراجعة القيد الموثق في القسم الخامس و`DEP-13` — *النتيجة المتوقعة والدليل:* توثيق القيد بوضوح.
- [ ] **AC-02.4-B-85:** لا ينشئ أي مسار حديث سجلاً جديداً دون تحديد موضوع التحقق صراحةً بعد تنفيذ القرار — *طريقة التحقق:* مراجعة واختبار المسارات السبع عند التنفيذ — *النتيجة المتوقعة والدليل:* `DraftSubjectType != null` في كل إنشاء حديث.
- [ ] **AC-02.4-B-86:** تستمر آلية التوافق مع السجلات القديمة دون السماح بإنشاء سجلات `null` جديدة مجهولة الدلالة — *طريقة التحقق:* اختبارات الإنشاء والتوافق بعد التطوير — *النتيجة المتوقعة والدليل:* صفر سجلات `null` جديدة.

**ل. الحفاظ على البيانات التاريخية**
- [ ] **AC-02.4-B-87:** لا تحذف Snapshots التاريخية ذات `null` — *طريقة التحقق:* فحص جدول `verification_snapshots` بعد الإرسال — *النتيجة المتوقعة والدليل:* بقاء السجلات التاريخية.
- [ ] **AC-02.4-B-88:** لا تعدل قيمة `DraftSubjectType` المخزنة في السجلات التاريخية ضمن هذا القرار — *طريقة التحقق:* مقارنة قيمة العمود للسجلات التاريخية — *النتيجة المتوقعة والدليل:* بقاء `null` كما هي.
- [ ] **AC-02.4-B-89:** لا يحذف القرار `SpecializedPayload` الموجود داخل Snapshots التاريخية — *طريقة التحقق:* فحص `SnapshotDataPayload` التاريخي — *النتيجة المتوقعة والدليل:* بقاء المحتوى التاريخي كاملاً.
- [ ] **AC-02.4-B-90:** لا تستخدم بيانات التخصص القديمة في Snapshots الجديدة أو في عملية ترقية الهوية — *طريقة التحقق:* فحص Snapshot الجديد و`PromoteVerifiedProfileAsync` — *النتيجة المتوقعة والدليل:* خلوهما من `SpecializedPayload`.
- [ ] **AC-02.4-B-91:** يظل محتوى السجلات التاريخية محفوظاً كما هو — *طريقة التحقق:* فحص `SnapshotSha256` و`SnapshotDataPayload` التاريخي — *النتيجة المتوقعة والدليل:* عدم تغيرها.
- [ ] **AC-02.4-B-92:** يظل الفصل بين موضوعات التحقق الجديدة فعالاً رغم دعم التوافق التاريخي — *طريقة التحقق:* اختبارات العزل بين الموضوعات مع وجود سجل تاريخي — *النتيجة المتوقعة والدليل:* نجاح العزل الكامل.

#### ثامناً: جدول التبعيات والاختبارات المستقبلية وأثر قاعدة البيانات
| المكون / الخدمة | الملف الفعلي | العلاقة بالقرار | السلوك الحالي (`As-Is`) | التغيير المطلوب مستقبلاً | تعارض / نقطة مفتوحة |
|---|---|---|---|---|---|
| `UserProfileDraftService.SubmitDraftAsync` | `UserManagement/.../UserProfileDraftService.cs:540-823` | نقطة الإرسال الرئيسية | يدرج `SpecializedPayload` (`L647`)، ولا يصفّي `hasActiveRequest` (`L586`) أو `SubmissionNumber` (`L623`)، ويستبعد رخصة القيادة فقط (`L631`) | إزالة `specializedData`، تصفية الطلبات والعداد بـ `PersonalIdentity`، والتصنيف الإيجابي لمستندات الهوية الأربع | حسم قاعدة `DraftSubjectType = null` |
| `ValidateReadinessAsync` و`GetRequiredDocumentTypes` | `UserProfileDraftService.cs:375-538`, `1380-1383` | فحص الجاهزية قبل الإرسال | يحدد المستندات الأربع (`PersonalPhoto`, `IdentityFront`, `IdentityBack`, `IdentitySelfie`) و`CommonIdentityPayload` (مع بقاء `SpecializedPayload` في `DEC-EVO-02.1`) | ضمان اتساق المستندات الأربع مع `SubmitDraftAsync` | — |
| مصادر إنشاء `VerificationRequest`/`Snapshot` الأخرى | `DriverLicenseDraftService`, `CommercialMerchantDraftService`, `TransportOffice*`, `TransportCompany*` | تشارك جدولي `verification_requests` و`verification_snapshots` | تنشئ سجلات بموضوعاتها الخاصة في نفس الجدولين | عدم المساس بها؛ العزل يحميها من تداخل الهوية | — |
| `VerificationCaseIngestionService` | `Administration/.../VerificationCaseIngestionService.cs:43-48` | استيعاب طلبات المراجعة | يرفض `!DraftSubjectType.HasValue` ويحفظ الموضوع في `VerificationCase` | استمرار تمرير `PersonalIdentity` | — |
| `VerificationDecisionExecutionDispatcher` | `Administration/.../VerificationDecisionExecutionDispatcher.cs:487, 577` | تنفيذ قرار المراجع | يعامل `DraftSubjectType is null \|\| PersonalIdentity` كمسار هوية | مراجعة توافقه مع `null` بعد حسم قاعدة التوافق | تباين مع `PostgreSqlProfileVerificationStatusReader` |
| `PostgreSqlProfileVerificationStatusReader` | `UserManagement/.../PostgreSqlProfileVerificationStatusReader.cs:57` | قراءة حالة طلب الهوية | يصفّي `r.DraftSubjectType == PersonalIdentity` ويستبعد `null` | مرجع لاتساق التصفية الصارمة | — |

- **الاختبارات الموجودة فعلياً المرتبطة بالمستقبل (لا تغطي العزل الكامل لـ `SubmitDraftAsync` بعد):**
  - `Phase1PersonalIdentityModelTests` (نموذج `DraftSubjectType` والقيود)، `Phase3PersonalIdentityDraftTests` (حفظ وإنشاء Snapshot الهوية وإعادة التقديم)، `UserProfileDraftServiceTests`، `DraftApiIntegrationTests`، `DraftPhase5LiveVerificationIntegrationTests`، `Phase5DraftSubjectTypeRoutingTests`، `Phase5AdministrationDraftSubjectTypeIntegrationTests`، `Phase6DriverAlignmentContractsTests`، `Phase7DraftFreezeConcurrencyAndStorageFaultTests`.
  - **الفجوات المطلوب تغطيتها بعد التنفيذ:** اختبار إزالة `specializedData` من Snapshot الهوية؛ اختبار عدم منع طلبات `Commercial`/`DriverLicense`/المنشأة لإرسال الهوية؛ اختبار استقلال `SubmissionNumber`؛ اختبار التصنيف الإيجابي للمستندات الأربع واستبعاد غيرها؛ واختبار توافق `null` حسب الخيار المعتمد.
- **أثر قاعدة البيانات:** **لا تغيير بنيوي** (لا حذف `specialized_payload` أو `DraftSubjectType` أو الجداول، لا إضافة جدول/عمود، لا تعديل قيود، ولا `Migration`). وأي تغيير لدلالة `null` أو إلزامية `DraftSubjectType` يحتاج قراراً مستقلاً.
- **المسائل المؤجلة التي تبقى مفتوحة:** **المسألة ج** (`VerificationStatus` / `VerifiedVersion` / `ApprovedAtUtc`) و**المسألة د** (`FinalDriverVerificationCoordinator`).

---

### `DEC-EVO-02.4.C1`: فصل ملكية حالات التحقق وتصنيف `UserProfile.VerificationStatus` كـ `Legacy — Non-Authoritative` *(الحالة: **`Approved`** — الخيار الثالث، 2026-12-03)*

#### أولاً: المشكلة الحالية (`As-Is` المثبت في الكود)
يحمل الحقل النصي `UserProfile.VerificationStatus` (`"Unverified"` / `"Verified"`) حالياً معاني متضاربة حسب `UserAccountType` القديم والمسار الذي حدّثه:
| النوع القديم | معنى `Verified` الحالي في الكود |
|---|---|
| `Customer` | اعتماد الهوية الشخصية (`VerificationPromotionCoordinator.cs:154-162`) |
| `Driver` | اجتياز الهوية والرخصة والمركبة لأول مرة (`FinalDriverVerificationCoordinator.cs:180-186`)، ويبقى `"Verified"` رغم انتهاء صلاحية الرخصة أو المركبة |
| `IndividualMerchant` | الهوية + الاعتماد التجاري (`VerificationPromotionCoordinator.cs:135-153`, `CommercialVerificationCoordinator.cs:227-232`) |
| `CompanyMerchant` | الهوية + الاعتماد التجاري (`CommercialVerificationCoordinator.cs:227-232`) |
| `TransportOffice` | الهوية + التأسيس + وجود نشاط معتمد نشط، مع الارتداد إلى `"Unverified"` عند التعليق/الإلغاء (`TransportOfficeVerificationCoordinator.cs:306-311`, `TransportOfficeGovernanceCoordinator.cs:58-62, 171-175`) |
| `TransportCompany` | اعتماد الهوية في `UserProfile` (`VerificationPromotionCoordinator.cs:154`)، مع وجود حالة منشأة مستقلة في `TransportCompanyProfile.AccountVerificationStatus` |

*(كما أن `VerifiedVersion` و`ApprovedAtUtc` يستخدمان بمعانٍ متباينة، وهما موضوعا القرارين المستقلين `DEC-EVO-02.4.C2` و`DEC-EVO-02.4.C3`.)*

#### ثانياً: نص القرار المعماري المعتمد (الخيار الثالث)
تم اعتماد **فصل ملكية حالات التحقق** وفق المجال الوظيفي المسؤول عنها، وتصنيف `UserProfile.VerificationStatus` ابتداءً من هذا القرار على أنه:
> **`Legacy — Non-Authoritative`**

ويترتب على ذلك:
1. لا يمثل `UserProfile.VerificationStatus` مصدراً معتمداً لحالة الهوية الشخصية، أو الأهلية المهنية للسائق، أو اعتماد الملف التجاري الفردي، أو اعتماد المنشأة أو شريك النقل.
2. لا يجوز تصميم أي منطق جديد يجعل هذا الحقل مرجعاً عاماً لهذه الحالات.
3. تُنقل مسؤولية القرارات والقراءات والكتابات تدريجياً إلى المجالات والكيانات المختصة بها عبر البنود `2–9`.
4. **تنبيه تنفيذي:** يبقى الحقل موجوداً مؤقتاً لأغراض التوافق مع المسارات الحالية إلى أن تنتهي تبعياته ويصدر قرار مستقل بشأن مصيره النهائي؛ ولا يعني هذا القرار حذف الخاصية من `UserProfile` أو تنفيذ `Migration` لحذفها أو إيقاف جميع القراءات والكتابات الحالية فوراً قبل توفير البديل الصحيح لكل مستهلك.

#### ثالثاً: جدول ملكية كل حالة بعد القرار
| الحالة الوظيفية | مصدر الحقيقة / المالك المعماري | المسؤولية |
|---|---|---|
| اعتماد الهوية الشخصية | `UserProfile.IsIdentityApproved` | مسار توثيق الهوية الشخصية |
| بيانات الهوية الرسمية | `UserProfile.OfficialIdentityPayload` | مسار ترقية الهوية الشخصية |
| إصدار الهوية الرسمية | `UserProfile.OfficialIdentityVersion` | مسار الهوية الشخصية |
| نسخة الهوية المعتمدة | `UserProfile.ApprovedIdentitySnapshotId` | مسار الهوية الشخصية |
| التحقق من رخصة القيادة | مجال السائق ومسار اعتماد الرخصة | التحقق المهني للسائق |
| حالة السائق المهنية | مجال السائق وملف السائق المعتمد | متطلبات اعتماد السائق |
| الأهلية التشغيلية للسائق | `DriverOperationalEligibilityService` وفق المتطلبات المعتمدة | تقييم الأهلية التشغيلية الحالية |
| الصفة التجارية الفردية | `IndividualCommercialProfile` | مسار التحقق التجاري الفردي *(البند 6)* |
| اعتماد المنشأة | `OrganizationProfile` | مسار توثيق المنشأة *(البند 7)* |
| تخصص المنشأة كشريك نقل | `TransportPartnerProfile` | مسار توثيق شريك النقل *(البند 8)* |
| علاقة الشخص بالمنشأة | `OrganizationRepresentative` | مسار التمثيل القانوني *(البند 7)* |

- **ضوابط الملكية:** (1) `UserProfile.IsIdentityApproved` يبقى مصدر الحقيقة الوحيد لاعتماد الهوية الشخصية وفق `DEC-EVO-02.2` دون إنشاء حقل بديل مكرر؛ (2) اعتماد الهوية لا يعني اعتماد صفة تخصصية أو تجارية أو منشأة؛ (3) اكتمال التحقق المهني للسائق يختلف عن الأهلية التشغيلية اللحظية المتأثرة بانتهاء صلاحية الرخصة أو المركبة؛ (4) حالة المنشأة مملوكة للمنشأة وليس لممثلها البشري؛ (5) الكيانات المستقبلية (`IndividualCommercialProfile`, `OrganizationProfile`, `TransportPartnerProfile`, `OrganizationRepresentative`) تصمَّم وتنفَّذ في البنود `6–8`.

#### رابعاً: المعاني الستة المنفصلة التي كانت مختلطة في `VerificationStatus`
1. **اعتماد الهوية الشخصية:** هل اعتمدت هوية الشخص الطبيعي (`UserProfile.IsIdentityApproved`)؟
2. **اكتمال تحقق السائق المهني:** هل استوفى السائق متطلبات التحقق المهني الأولية (الهوية + الرخصة + المركبة)؟
3. **الأهلية التشغيلية للسائق:** هل السائق مؤهل لحظياً للتشغيل (يتأثر بانتهاء صلاحية الرخصة أو المركبة)؟
4. **اعتماد الصفة التجارية الفردية:** هل اعتُمدت المتطلبات التجارية للفرد؟
5. **اعتماد المنشأة:** الحالة القانونية والتجارية والتنظيمية للمنشأة وفق مسارها.
6. **تخصص المنشأة كشريك نقل:** حالة اعتماد المنشأة في نشاط النقل مستقلة عن ممثلها البشري.

#### خامساً: السيناريوهات الوظيفية الستة عشر المعتمدة
1. **`Customer` بعد اعتماد الهوية:** `IsIdentityApproved = true`، تحفظ الهوية في `OfficialIdentityPayload`، وتتحقق أهلية الشحن الشخصي وفق `DEC-EVO-02.2` دون ملف تخصصي ودون الاعتماد على `VerificationStatus`.
2. **`Driver` اعتمدت هويته ولم تعتمد رخصته:** `IsIdentityApproved = true` مع بقاء التحقق المهني غير مكتمل واستمرار مسار الرخصة مستقلاً، دون تفسير `VerificationStatus` القديمة على أنها عدم اعتماد للهوية.
3. **`Driver` اعتمدت هويته ورخصته ولم تعتمد مركبته:** الهوية معتمدة، والأهلية التشغيلية غير مكتملة، ولا يُستخدم `VerificationStatus` وحده لإثبات الأهلية المهنية/التشغيلية.
4. **`Driver` اجتاز الركائز المهنية الثلاث:** تسجل نتيجة التحقق المهني في مجال السائق، وتستمر خدمة الأهلية التشغيلية في فحص الصلاحية الحالية للرخصة والمركبة.
5. **انتهاء صلاحية رخصة السائق بعد الاعتماد:** تبقى `IsIdentityApproved = true`، بينما تصبح الأهلية التشغيلية غير متحققة، ولا يُعتمد على `VerificationStatus = Verified` وحدها للسماح بالتشغيل.
6. **انتهاء صلاحية المركبة أو فقدان أهليتها:** تبقى الهوية معتمدة، ويعيد `DriverOperationalEligibilityService` تقييم الأهلية التشغيلية دون المساس بحالة الهوية.
7. **ممثل `TransportPartner` اعتمدت هويته والمنشأة لم تعتمد:** `IsIdentityApproved = true` للممثل مع بقاء حالة المنشأة غير معتمدة ومستقلة.
8. **ممثل `TransportPartner` اعتمدت هويته واعتمدت المنشأة:** `IsIdentityApproved` للشخص وحالة المنشأة في كيانها ومسارها دون خلط.
9. **`IndividualMerchant` القديم اعتمدت هويته ولم يعتمد ملفه التجاري:** الهوية معتمدة والملف التجاري مستقل في مساره دون إخفاء الفرق عبر `VerificationStatus`.
10. **اعتماد الملف التجاري مع طلب تعديل هوية لاحقاً (`AD-038`):** لكل منهما دورة حياة وحالة مستقلة لا تُختزل في حالة عامة واحدة.
11. **`CompanyMerchant` وفق النظام القديم:** توثيق حالة الشخص وحالة المنشأة منفصلتين، ونقل ملكية المنشأة إلى `OrganizationProfile` في البند 7.
12. **`TransportOffice` وفق النموذج القديم:** تعليق أو إلغاء آخر نشاط للمكتب لا يلغي اعتماد هوية ممثله البشري، ولا يمثل `VerificationStatus` حالة المنشأة مستهدفاً.
13. **`TransportCompany` وفق النموذج القديم:** اعتماد الشخص في `UserProfile.IsIdentityApproved` وحالة الشركة في كيانها المستقل، مع عدم استخدام `VerifiedVersion`/`VerificationStatus` بديلاً عن المنشأة.
14. **استخدام قديم لـ `VerificationStatus` أثناء المرحلة الانتقالية:** يبقى مسجلاً في خطة الانتقال دون حذف الحقل قبل توفير البدائل لكل مستهلك.
15. **واجهة `Mobile` تعرض حالة التحقق *(تحقق مستقبلي دون تعديل Flutter/API الآن)*:** مصدر اعتماد الهوية هو `IsIdentityApproved` وطلب الهوية الشخصية في `PostgreSqlProfileVerificationStatusReader`، وتُفصل شارة الهوية عن الحالة المهنية/التجارية وحالة المنشأة.
16. **منع إجراء يعتمد حالياً على `VerificationStatus`:** يُحدد مصدر الحقيقة الصحيح في المجال المختص قبل إزالة الاعتماد القديم للحفاظ على الحماية والصلاحيات.

#### سادساً: `DEC-EVO-02.4.C1 — Acceptance Criteria & Verification Checklist`
*(معايير تحقق مستقبلية بعد انتهاء التطوير عبر البنود 2–9، دون اعتبار المواءمة منجزة قبل توفير الدليل التنفيذي):*

**أ. المعنى والملكية المعمارية**
- [ ] **AC-02.4-C1-01:** تصنيف `UserProfile.VerificationStatus` على أنه `Legacy — Non-Authoritative` — *طريقة التحقق:* مراجعة الوثائق المرجعية وتصميم الخدمات الجديدة — *النتيجة المتوقعة والدليل:* تثبيت التصنيف وعدم اعتماده مصدراً عاماً.
- [ ] **AC-02.4-C1-02:** توثيق أن `IsIdentityApproved` هو مصدر الحقيقة لاعتماد الهوية الشخصية — *طريقة التحقق:* مراجعة خدمات الهوية — *النتيجة المتوقعة والدليل:* قراءة `IsIdentityApproved` في مسار الهوية.
- [ ] **AC-02.4-C1-03:** عدم استخدام `VerificationStatus` لتكرار اعتماد الهوية الشخصية — *طريقة التحقق:* مراجعة المنطق الجديد بعد التنفيذ — *النتيجة المتوقعة والدليل:* عدم اشتراط `VerificationStatus` لإثبات الهوية.
- [ ] **AC-02.4-C1-04:** توثيق ملكية حالة السائق المهنية في مجال السائق — *طريقة التحقق:* مراجعة تنفيذ البند 3 — *النتيجة المتوقعة والدليل:* تمركز حالة السائق في مجاله.
- [ ] **AC-02.4-C1-05:** توثيق ملكية الأهلية التشغيلية الحالية في مسار تقييم الأهلية التشغيلية للسائق — *طريقة التحقق:* مراجعة `DriverOperationalEligibilityService` — *النتيجة المتوقعة والدليل:* تقييم الصلاحية التشغيلية عبره.
- [ ] **AC-02.4-C1-06:** توثيق ملكية اعتماد التاجر الفردي في `IndividualCommercialProfile` — *طريقة التحقق:* مراجعة تنفيذ البند 6 — *النتيجة المتوقعة والدليل:* استقلالية حالة التاجر الفردي.
- [ ] **AC-02.4-C1-07:** توثيق ملكية اعتماد المنشأة في `OrganizationProfile` — *طريقة التحقق:* مراجعة تنفيذ البند 7 — *النتيجة المتوقعة والدليل:* استقلالية حالة المنشأة.
- [ ] **AC-02.4-C1-08:** توثيق ملكية حالة شريك النقل في `TransportPartnerProfile` ومساره — *طريقة التحقق:* مراجعة تنفيذ البند 8 — *النتيجة المتوقعة والدليل:* استقلالية حالة شريك النقل.
- [ ] **AC-02.4-C1-09:** توثيق استقلال `OrganizationRepresentative` عن حالة هوية الشخص ومصدر اعتماد المنشأة — *طريقة التحقق:* مراجعة تنفيذ البند 7 — *النتيجة المتوقعة والدليل:* فصل علاقة التمثيل عن اعتماد المنشأة.

**ب. استقلال حالة الهوية الشخصية**
- [ ] **AC-02.4-C1-10:** اعتماد هوية `Customer` يثبت عبر `IsIdentityApproved` — *طريقة التحقق:* اختبار ترقية/قراءة `Customer` — *النتيجة المتوقعة والدليل:* `IsIdentityApproved == true`.
- [ ] **AC-02.4-C1-11:** اعتماد هوية `Driver` لا يتطلب اكتمال اعتماد الرخصة أو المركبة — *طريقة التحقق:* اختبار اعتماد هوية `Driver` فقط — *النتيجة المتوقعة والدليل:* `IsIdentityApproved == true` دون رخصة/مركبة.
- [ ] **AC-02.4-C1-12:** اعتماد هوية ممثل `TransportPartner` لا يتطلب اعتماد المنشأة — *طريقة التحقق:* اختبار اعتماد هوية الممثل فقط — *النتيجة المتوقعة والدليل:* `IsIdentityApproved == true` دون اعتماد المنشأة.
- [ ] **AC-02.4-C1-13:** لا يؤدي انتهاء صلاحية رخصة القيادة إلى تغيير حقيقة اعتماد الهوية — *طريقة التحقق:* انتهاء الرخصة وفحص `IsIdentityApproved` (`PhaseDAdministrationAndFinalDriverTests`) — *النتيجة المتوقعة والدليل:* بقاء `IsIdentityApproved == true`.
- [ ] **AC-02.4-C1-14:** لا يؤدي انتهاء صلاحية المركبة إلى تغيير حقيقة اعتماد الهوية — *طريقة التحقق:* انتهاء المركبة وفحص `IsIdentityApproved` (`PhaseEComprehensiveE2ETests`) — *النتيجة المتوقعة والدليل:* بقاء `IsIdentityApproved == true`.
- [ ] **AC-02.4-C1-15:** تظل هوية الشخص معتمدة وفق مصدر الحقيقة حتى تتم معالجتها من مسار الهوية نفسه وفق قراراته — *طريقة التحقق:* فحص تغييرات `IsIdentityApproved` — *النتيجة المتوقعة والدليل:* عدم تعديلها من خارج مسار الهوية.

**ج. استقلال التحقق المهني للسائق**
- [ ] **AC-02.4-C1-16:** لا تكفي `IsIdentityApproved` وحدها لإثبات أهلية السائق المهنية — *طريقة التحقق:* اختبار سائق بهوية معتمدة فقط — *النتيجة المتوقعة والدليل:* `IsEligible == false`.
- [ ] **AC-02.4-C1-17:** لا تكفي `VerificationStatus = Verified` وحدها لإثبات الأهلية التشغيلية الحالية — *طريقة التحقق:* اختبار سائق برخصة/مركبة منتهية — *النتيجة المتوقعة والدليل:* `IsEligible == false` رغم الحالة السابقة.
- [ ] **AC-02.4-C1-18:** يتم تقييم حالة الرخصة من مصدرها المختص — *طريقة التحقق:* فحص `IDriverLicenseVerificationStatusReader` — *النتيجة المتوقعة والدليل:* القراءة من مجال السائق.
- [ ] **AC-02.4-C1-19:** يتم تقييم حالة المركبة وصلاحيتها من مصدرها المختص — *طريقة التحقق:* فحص `IDriverVehicleVerificationStatusReader` — *النتيجة المتوقعة والدليل:* القراءة من `TransportResources`.
- [ ] **AC-02.4-C1-20:** تبقى الأهلية التشغيلية قابلة للتغير عند انتهاء صلاحية متطلب مهني — *طريقة التحقق:* اختبار انتهاء الصلاحية — *النتيجة المتوقعة والدليل:* تحول الأهلية التشغيلية إلى `false`.
- [ ] **AC-02.4-C1-21:** لا يؤدي تغير الأهلية التشغيلية إلى تغيير معنى اعتماد الهوية الشخصية — *طريقة التحقق:* فحص `IsIdentityApproved` بعد فقدان الأهلية — *النتيجة المتوقعة والدليل:* بقاء `IsIdentityApproved == true`.

**د. استقلال الحالات التجارية والمؤسسية**
- [ ] **AC-02.4-C1-22:** لا يعني اعتماد الهوية الشخصية اعتماد `IndividualCommercialProfile` — *طريقة التحقق:* اختبار البند 6 — *النتيجة المتوقعة والدليل:* استقلال الحالة التجارية.
- [ ] **AC-02.4-C1-23:** لا يعني اعتماد هوية الممثل اعتماد `OrganizationProfile` — *طريقة التحقق:* اختبار البند 7 — *النتيجة المتوقعة والدليل:* استقلال حالة المنشأة.
- [ ] **AC-02.4-C1-24:** لا يعني اعتماد هوية الممثل اعتماد `TransportPartnerProfile` — *طريقة التحقق:* اختبار البند 8 — *النتيجة المتوقعة والدليل:* استقلال حالة شريك النقل.
- [ ] **AC-02.4-C1-25:** لا يؤدي تعليق أو إلغاء نشاط منشأة إلى إلغاء اعتماد هوية ممثلها — *طريقة التحقق:* تعليق/إلغاء النشاط وفحص `IsIdentityApproved` — *النتيجة المتوقعة والدليل:* بقاء `IsIdentityApproved == true`.
- [ ] **AC-02.4-C1-26:** تبقى حالة المنشأة مستقلة عن حالة ممثلها — *طريقة التحقق:* اختبارات المنشأة والتمثيل — *النتيجة المتوقعة والدليل:* فصل الحالتين.
- [ ] **AC-02.4-C1-27:** تبقى حالة التاجر الفردي مستقلة عن اعتماد الهوية الشخصية — *طريقة التحقق:* اختبارات التاجر الفردي — *النتيجة المتوقعة والدليل:* فصل الحالتين.

**هـ. المستهلكون والانتقال التدريجي**
- [ ] **AC-02.4-C1-28:** جرد جميع قراءات `UserProfile.VerificationStatus` — *طريقة التحقق:* مراجعة جدول المستهلكين في القسم السابع — *النتيجة المتوقعة والدليل:* جرد كامل ومثبت.
- [ ] **AC-02.4-C1-29:** جرد جميع كتابات `UserProfile.VerificationStatus` — *طريقة التحقق:* مراجعة جرد الكتابات — *النتيجة المتوقعة والدليل:* جرد كامل ومثبت.
- [ ] **AC-02.4-C1-30:** تحديد مصدر الحقيقة الجديد لكل مستهلك قبل إزالة اعتماده القديم — *طريقة التحقق:* مراجعة عمود "مصدر الحقيقة الصحيح" في جدول المستهلكين — *النتيجة المتوقعة والدليل:* تعيين البديل لكل مستهلك.
- [ ] **AC-02.4-C1-31:** لا يعتمد أي منطق جديد على `VerificationStatus` بوصفه مصدراً عاماً للحقيقة — *طريقة التحقق:* مراجعة الكود الجديد في البنود 2–9 — *النتيجة المتوقعة والدليل:* صفر اعتمادات جديدة عليه.
- [ ] **AC-02.4-C1-32:** لا يزال الحقل متاحاً مؤقتاً للمستهلكين القديمين إلى أن تتم مواءمتهم وفق خطة الانتقال — *طريقة التحقق:* فحص `UserProfile.cs` — *النتيجة المتوقعة والدليل:* بقاء الخاصية دون كسر التوافق.
- [ ] **AC-02.4-C1-33:** لا يؤدي نقل مصدر الحقيقة إلى تعطيل أي بوابة وظيفية أو حماية صلاحيات — *طريقة التحقق:* اختبارات البوابات بعد كل بند — *النتيجة المتوقعة والدليل:* استمرار عمل الحماية.
- [ ] **AC-02.4-C1-34:** يتم تحديث `PostgreSqlProfileVerificationStatusReader` ضمن مرحلة التنفيذ المناسبة لقراءة حالة الهوية من مصدرها الصحيح — *طريقة التحقق:* اختبار `PostgreSqlProfileVerificationStatusReader` — *النتيجة المتوقعة والدليل:* قراءة `IsIdentityApproved` وطلب `PersonalIdentity` دون `VerificationStatus`.
- [ ] **AC-02.4-C1-35:** يتم فصل شارة اعتماد الهوية في `Mobile` عن معلومات التحقق المهني أو التجاري — *طريقة التحقق:* مراجعة/اختبار شاشات `Mobile` في البند 9 — *النتيجة المتوقعة والدليل:* عرض كل حالة من مصدرها.
- [ ] **AC-02.4-C1-36:** لا يتم إعلان نجاح الانتقال حتى تختبر كل المستهلكين المتأثرين — *طريقة التحقق:* نتائج اختبارات المستهلكين الـ 18 — *النتيجة المتوقعة والدليل:* تغطية كاملة بعد التطوير.

**و. حماية القيم القديمة والحقول الأخرى**
- [ ] **AC-02.4-C1-37:** لا يحذف `UserProfile.VerificationStatus` في هذا القرار — *طريقة التحقق:* فحص `UserProfile.cs` — *النتيجة المتوقعة والدليل:* بقاء الخاصية.
- [ ] **AC-02.4-C1-38:** لا يتم تنفيذ `Migration` لحذف الحقل أو تغيير نوعه — *طريقة التحقق:* فحص مجلد `Migrations` — *النتيجة المتوقعة والدليل:* عدم وجود Migration.
- [ ] **AC-02.4-C1-39:** لا يحدد هذا القرار المصير النهائي للحقل بعد اكتمال الانتقال — *طريقة التحقق:* مراجعة نطاق القرار — *النتيجة المتوقعة والدليل:* إبقاء قرار الحذف النهائي لما بعد البند 9.
- [ ] **AC-02.4-C1-40:** لا يتخذ هذا القرار قراراً بشأن `VerifiedVersion` — *طريقة التحقق:* مراجعة `DEC-EVO-02.4.C2` — *النتيجة المتوقعة والدليل:* بقاء `C2` مستقلاً.
- [ ] **AC-02.4-C1-41:** لا يتخذ هذا القرار قراراً بشأن `ApprovedAtUtc` — *طريقة التحقق:* مراجعة `DEC-EVO-02.4.C3` — *النتيجة المتوقعة والدليل:* بقاء `C3` مستقلاً.
- [ ] **AC-02.4-C1-42:** لا يؤثر القرار على `OfficialIdentityVersion` — *طريقة التحقق:* فحص مسار ترقية الهوية — *النتيجة المتوقعة والدليل:* استمرار عمله.
- [ ] **AC-02.4-C1-43:** لا يؤثر القرار على `ApprovedIdentitySnapshotId` — *طريقة التحقق:* فحص مسار ترقية الهوية — *النتيجة المتوقعة والدليل:* استمرار عمله.
- [ ] **AC-02.4-C1-44:** لا ينشئ حقلاً مكرراً لـ `IsIdentityApproved` — *طريقة التحقق:* فحص `UserManagementDbContextModelSnapshot` — *النتيجة المتوقعة والدليل:* عدم إضافة عمود مكرر.

**ز. التوافق والاختبارات**
- [ ] **AC-02.4-C1-45:** تحديد الاختبارات التي تثبت فصل اعتماد الهوية عن التحقق المهني — *طريقة التحقق:* ربط `Phase4PromotionVersionsAndDriverGuardTests`, `PhaseDAdministrationAndFinalDriverTests` — *النتيجة المتوقعة والدليل:* تغطية الفصل.
- [ ] **AC-02.4-C1-46:** تحديد الاختبارات التي تثبت فصل اعتماد هوية الممثل عن اعتماد المنشأة — *طريقة التحقق:* ربط `TransportOfficeVerificationTests`, `TransportOfficeE2EIntegrationTests`, `PhaseC2CompanyMerchantPhase2Tests` — *النتيجة المتوقعة والدليل:* تغطية الفصل.
- [ ] **AC-02.4-C1-47:** تحديد الاختبارات التي تثبت عدم تغير اعتماد الهوية عند انتهاء صلاحية الرخصة أو المركبة — *طريقة التحقق:* ربط `PhaseDAdministrationAndFinalDriverTests`, `PhaseEComprehensiveE2ETests` — *النتيجة المتوقعة والدليل:* ثبات `IsIdentityApproved`.
- [ ] **AC-02.4-C1-48:** تحديد الاختبارات التي تغطي `PostgreSqlProfileVerificationStatusReader` — *طريقة التحقق:* ربط `Phase6DriverAlignmentContractsTests` — *النتيجة المتوقعة والدليل:* تحديث وتغطية القارئ.
- [ ] **AC-02.4-C1-49:** تحديد الاختبارات المتأثرة التي تعتمد حالياً على `VerificationStatus` — *طريقة التحقق:* مراجعة جرد الاختبارات في القسم العاشر من تحليل `C` — *النتيجة المتوقعة والدليل:* حصر الاختبارات المتأثرة.
- [ ] **AC-02.4-C1-50:** توثيق متطلبات تحديث واجهات `Mobile` والـ API وفق مصدر الحقيقة الصحيح — *طريقة التحقق:* توثيق التبعيات في البند 9 و`DEP-14` — *النتيجة المتوقعة والدليل:* وضوح خطة البند 9.
- [ ] **AC-02.4-C1-51:** لا يعتبر أي معيار ناجحاً لمجرد توثيقه دون دليل تنفيذي بعد التطوير — *طريقة التحقق:* إرفاق نتائج البناء والاختبارات الفعلية عند التنفيذ — *النتيجة المتوقعة والدليل:* اكتمال الأدلة التنفيذية.
- [ ] **AC-02.4-C1-52:** الحفاظ على استقلال `VerifiedVersion` و`ApprovedAtUtc` إلى أن يصدر القراران `C2` و`C3` — *طريقة التحقق:* مراجعة `DEC-EVO-02.4.C1` — *النتيجة المتوقعة والدليل:* عدم حسمهما هنا.

#### سابعاً: جدول المستهلكين والتبعيات وخطة الانتقال التدريجي (البنود 2–9)
| المستهلك / الكاتب | القراءة أو الكتابة الحالية | سبب استخدامها | مصدر الحقيقة الصحيح | البند المسؤول | المواءمة الآن أم مؤجلة؟ |
|---|---|---|---|---|---|
| `PostgreSqlProfileVerificationStatusReader` | يقرأ `VerificationStatus`, `VerifiedVersion`, `ApprovedAtUtc` (`L35-39, 74-250`) | إسقاط `ProfileVerificationStatusView` للـ API و`Mobile` | `UserProfile.IsIdentityApproved` + طلب `PersonalIdentity` | **البند 2** (والتكامل في **9**) | مؤجلة لمرحلة تنفيذ البند 2/9 |
| `UserProfileApplicationService` | يقرأ `VerificationStatus` مع `IsIdentityApproved` (`L267-269`) | قفل تعديل الملف/المستندات بعد الاعتماد | `UserProfile.IsIdentityApproved` | **البند 2** | مؤجلة لمرحلة تنفيذ البند 2 |
| `ProfileVerificationApplicationService` | يقرأ `VerificationStatus` مع `IsIdentityApproved` (`L47-49`) | منع إعادة تقديم طلب الهوية بعد الاعتماد | `UserProfile.IsIdentityApproved` | **البند 2** | مؤجلة لمرحلة تنفيذ البند 2 |
| `PhysicalDocumentStorageService` | يقرأ `VerificationStatus` مع `IsIdentityApproved` (`L281-282`) | قفل رفع مستندات الهوية بعد الاعتماد | `UserProfile.IsIdentityApproved` (لمستندات الهوية فقط) | **البند 2** | مؤجلة لمرحلة تنفيذ البند 2 |
| `DriverOperationalEligibilityService` | يقرأ `VerificationStatus == "Verified"` (`L40`) مع `IsIdentityApproved` (`L43`) | تقييم الأهلية التشغيلية للسائق (`DRIVER_NOT_VERIFIED`) | مجال السائق + الرخصة السارية + المركبة السارية + `IsIdentityApproved` | **البند 3** (و**4**) | **مؤجلة للبند 3** |
| `FinalDriverVerificationCoordinator` | يقرأ ويكتب `VerificationStatus`, `VerifiedVersion`, `ApprovedAtUtc` (`L55-213`) | بوابة التحقق المهني الثلاثي للسائق | حالة التحقق المهنية في مجال السائق (`DriverProfile`) | **المسألة د** و**البند 3** | **مؤجلة للمسألة د والبند 3** |
| `CommercialVerificationCoordinator` | يقرأ ويكتب `VerificationStatus`, `VerifiedVersion`, `ApprovedAtUtc` (`L227-232`) | إظهار اكتمال التجاري+الهوية | `IndividualCommercialProfile` / `OrganizationProfile` | **البند 6** و**7** | **مؤجلة للبندين 6 و7** |
| `TransportOfficeVerificationCoordinator` | يقرأ ويكتب `VerificationStatus`, `VerifiedVersion`, `ApprovedAtUtc` (`L306-326`) | اكتمال شروط مكتب النقل | `OrganizationProfile` / `TransportPartnerProfile` | **البند 7** و**8** | **مؤجلة للبندين 7 و8** |
| `TransportOfficeGovernanceCoordinator` | يقرأ ويكتب/يقلب `VerificationStatus` (`L58-62, 171-175`) و`VerifiedVersion` | عكس تعليق/إلغاء/إعادة تفعيل نشاط المكتب | حالة ترخيص شريك النقل في `TransportPartnerProfile` | **البند 8** | **مؤجلة للبند 8** |
| `TransportOfficeOperationalEligibilityService` | يقرأ ويعرض `VerificationStatus` (`L53, 92`) | أهلية المكتب (`OFFICE_NOT_VERIFIED`) وعرضها في DTO | `OrganizationProfile` / `TransportPartnerProfile` + `IsIdentityApproved` | **البند 8** | **مؤجلة للبند 8** |
| `TransportCompanyVerificationCoordinator` | يقرأ ويزيد `VerifiedVersion` (`L158, 532`) | ترقية تأسيس/ترخيص الشركة | `TransportCompanyProfile` ← `TransportPartnerProfile` (و`C2` لـ `VerifiedVersion`) | **البند 8** (و`C2`) | **مؤجلة للبند 8 و`C2`** |
| `VerificationDecisionExecutionDispatcher` | يقرأ `NewVerifiedVersion` (`L265-266`) | نص سجل التدقيق الإداري (`AdminAuditLog`) | إصدار الموضوع المرقّى الفعلي (و`C2`) | **البند 9** (و`C2`) | **مؤجلة لـ `C2` والبند 9** |
| `ProfileVerificationStatusDto` | يعرض `status` المشتق من `PostgreSqlProfileVerificationStatusReader` | عقد API لحالة تحقق الهوية | `IsIdentityApproved` + حالة طلب `PersonalIdentity` | **البند 9** | **مؤجلة للبند 9** |
| `auth_repository.dart` (`Mobile`) | يحول `verification.isApproved` إلى `AccountVerificationStatus` (`L384-426`) | تخزين حالة التحقق محلياً | فصل `isIdentityApproved` عن الحالة المهنية/التجارية | **البند 9** | **مؤجلة للبند 9** |
| `client_home_screen.dart` (`Mobile`) | يقرأ `AccountVerificationStatus` (`L89-117, 647-651`) | شارات وبوابة الشحن الشخصي | `isIdentityApproved` (`DEC-EVO-02.2`) | **البند 9** | **مؤجلة للبند 9** |
| `driver_home_screen.dart` (`Mobile`) | يقرأ `_verificationStatus` مع `DriverOperationalEligibilityDto.isIdentityApproved` (`L2866-2916`) | شارات وبوابات السائق | `isIdentityApproved` للهوية + `DriverOperationalEligibility` للمهني | **البند 9** | **مؤجلة للبند 9** |
| `merchant_home_screen.dart` (`Mobile`) | يقرأ `verification.isApproved` مع `_commercialDraft?.isApproved` (`L108-136`) | شارات وبوابات التاجر | `isIdentityApproved` للهوية + حالة `IndividualCommercialProfile` للتجاري | **البند 9** | **مؤجلة للبند 9** |
| `merchant_offers_review_screen.dart` (`Mobile`) | يقرأ `verification.isApproved` / `AccountVerificationStatus.verified` (`L183-190`) | بوابة قبول عروض السائقين | `isIdentityApproved` / أهلية الشاحن حسب نوع الشحنة | **البند 9** | **مؤجلة للبند 9** |

- **البنود المسؤولة عن الانتقال:** البند `2` (الهوية الشخصية) ← البند `3` (التحقق المهني للسائق) ← البند `4` (المركبات) ← البند `5` (سائق الشركة) ← البند `6` (التاجر الفردي) ← البند `7` (المنشأة) ← البند `8` (`TransportPartner`) ← البند `9` (الواجهات والتكاملات وإزالة التبعيات القديمة).
- **ما لا يشمله القرار:** مصير `VerifiedVersion` (`DEC-EVO-02.4.C2`)؛ مصير `ApprovedAtUtc` (`DEC-EVO-02.4.C3`)؛ مصير استدعاء `FinalDriverVerificationCoordinator` (`DEC-EVO-02.4.D`)؛ تفاصيل البنود `3, 6, 7, 8, 9`؛ وحذف `VerificationStatus` من قاعدة البيانات مستقبلاً.

---

### `DEC-EVO-02.4.C2`: تصنيف `UserProfile.VerifiedVersion` كـ `Legacy — Non-Authoritative` *(الحالة: **`Approved`** — الخيار الثالث، 2026-12-03)*

#### أولاً: المشكلة الحالية (`As-Is` المثبت في الكود)
يُكتب ويُقرأ `UserProfile.VerifiedVersion` (`int`, افتراضي `0`) حالياً بمعانٍ غير متوافقة عبر المسارات:
| المسار (الملف والدالة) | الاستخدام القديم لـ `VerifiedVersion` |
|---|---|
| اعتماد هوية `Customer` (`VerificationPromotionCoordinator.cs:154-162`) | تثبيت القيمة عند `1` إذا كانت صفراً (`0 ? 1 : current`) |
| اعتماد هوية `TransportCompany` (`VerificationPromotionCoordinator.cs:154-162`) | تثبيت القيمة عند `1` إذا كانت صفراً |
| اعتماد التاجر الفردي/التجاري (`VerificationPromotionCoordinator.cs:150`, `CommercialVerificationCoordinator.cs:230`) | تثبيت القيمة عند `1` إذا كانت صفراً |
| اكتمال الركائز الثلاث للسائق (`FinalDriverVerificationCoordinator.cs:184, 209`) | كتابة القيمة `1` |
| اعتماد `TransportOffice` (`TransportOfficeVerificationCoordinator.cs:309`, `TransportOfficeGovernanceCoordinator.cs:61`) | تثبيت القيمة عند `1` إذا كانت صفراً |
| ترقية تأسيس `TransportCompany` (`TransportCompanyVerificationCoordinator.cs:158`) | زيادة القيمة بمقدار `1` (`0 ? 1 : +1`) |
| ترقية ترخيص `TransportCompany` (`TransportCompanyVerificationCoordinator.cs:532`) | زيادة القيمة بمقدار `1` (`0 ? 1 : +1`) |

#### ثانياً: نص القرار المعماري المعتمد (الخيار الثالث)
تم اعتماد تصنيف `UserProfile.VerifiedVersion` كحقل:
> **`Legacy — Non-Authoritative`**

ويترتب على ذلك:
1. لا يمثل `UserProfile.VerifiedVersion` إصدار الهوية الشخصية، ولا إصدار التحقق المهني للسائق، ولا إصدار التاجر الفردي، ولا إصدار المنشأة أو شريك النقل.
2. لا يجوز استخدامه مصدراً عاماً لتحديد إصدار أي عملية تحقق أو اعتماد، ولا بناء ميزة جديدة تعتمد عليه.
3. تنتقل مسؤولية كل إصدار إلى المجال المختص عندما تثبت الحاجة إلى إصدار مستقل له.
4. يبقى العمود في `UserProfile` مؤقتاً لحماية التوافق مع المستهلكين الحاليين دون حذفه أو تعديل قيمه التاريخية أو تنفيذ `Migration` لحذفه.

#### ثالثاً: مصدر الحقيقة لإصدار الهوية وملكية الإصدارات حسب المجال
| الحقل | المعنى المعتمد |
|---|---|
| `UserProfile.OfficialIdentityVersion` | **مصدر الحقيقة الوحيد** لإصدار بيانات الهوية الشخصية الرسمية (مع `IsIdentityApproved`, `OfficialIdentityPayload`, `ApprovedIdentitySnapshotId`) |
| `UserProfile.VerifiedVersion` | حقل قديم غير مرجعي (`Legacy — Non-Authoritative`)، لا يمثل إصدار الهوية أو أي إصدار تخصصي |

- **ممنوع:** نسخ `VerifiedVersion` إلى `OfficialIdentityVersion`، أو افتراض أن زيادة `VerifiedVersion` تعني نسخة هوية جديدة، أو استخدامه بديلاً عن `OfficialIdentityVersion`، أو إنشاء حقل مكرر.

| المجال | الكيان أو المسار المسؤول | قاعدة الملكية |
|---|---|---|
| الهوية الشخصية | `UserProfile.OfficialIdentityVersion` | إصدار بيانات الهوية الرسمية |
| رخصة القيادة | مسار رخصة القيادة | يحدد إصداراً مستقلاً فقط إذا ثبتت الحاجة إليه في تصميم البند 3 |
| التحقق المهني للسائق | مجال السائق | لا يعتمد على إصدار عام للشخص |
| الأهلية التشغيلية للسائق | `DriverOperationalEligibilityService` ومصادر الأهلية | تقييم صلاحية الحالة الحالية، وليس إصداراً عاماً للشخص |
| التاجر الفردي | `IndividualCommercialProfile` | يملك مسار البند 6 مسؤولية تحديد الحاجة إلى إصدارات تجارية |
| المنشأة | `OrganizationProfile` | يملك مسار البند 7 مسؤولية تحديد الحاجة إلى إصدارات للمنشأة |
| شريك النقل | `TransportPartnerProfile` | يملك مسار البند 8 مسؤولية تحديد الحاجة إلى إصدارات تخصصية |
| التمثيل القانوني | `OrganizationRepresentative` | يتبع دورة حياة علاقة التمثيل وقراراتها |

*(ضابط: لا تُنشأ حقول إصدارات جديدة الآن، ولا يُفترض أن كل مجال يحتاج رقماً مستقلاً ما لم يثبت ذلك في بند تصميمه.)*

#### رابعاً: المصير الانتقالي والمستهلكون ذوو العناية الخاصة
- **خطة الانتقال التدريجي (9 خطوات):** (1) جرد الكتابات؛ (2) جرد القراءات؛ (3) تحديد الغرض الوظيفي الفعلي؛ (4) ربط كل استخدام بمجاله؛ (5) تحديد البديل المطلوب؛ (6) تعيين البند المسؤول؛ (7) التحقق من عمل البديل قبل إزالة القديم؛ (8) معالجة سجل التدقيق دون فقد التاريخ؛ (9) عدم حذف العمود إلا بقرار مستقل بعد اكتمال التبعيات.
- **مستهلكون يحتاجون عناية خاصة:**
  1. **`FinalDriverVerificationCoordinator.EvaluateAndPromoteDriverAsync` (`L184, L209, L60-193`):** يكتب `VerifiedVersion = 1` عند اكتمال الركائز الثلاث ويعيده في `FinalDriverVerificationResult.VerifiedVersion`. حارس Idempotency يعتمد فعلياً على `VerificationStatus == "Verified"` (`L165`)، لكن `VerifiedVersion` يُقرأ في الاختبارات (`Phase4`, `PhaseD`, `PhaseE`) وسجل التدقيق. يحدد البند 3 أو المسألة د ما إذا كان يحتاج رقم/معرف تحقق مهني مستقل أم يُستغنى عنه دون المساس بحماية التكرار.
  2. **`VerificationDecisionExecutionDispatcher` (`L265-266`):** يقرأ `promoResult.NewVerifiedVersion` لتسجيل `NewVerifiedVersion` في `AdminAuditLog.Details`. يُمثل رقماً تاريخياً حسب نوع القرار الإداري؛ تُحفظ سجلات التدقيق القديمة دون حذف `NewVerifiedVersion` أو تغيير شكلها، ويحدد البند 9/المجالات المختصة البديل للقرارات الجديدة.
  3. **`TransportCompanyVerificationCoordinator` (`PromoteFoundationAsync:158`, `PromoteLicenseAsync:532`):** يزيد `UserProfile.VerifiedVersion` (`+1`) عند ترقية تأسيس أو ترخيص الشركة بينما تتبع حالة الشركة في `TransportCompanyProfile.AccountVerificationStatus`. تنتقل مسؤولية أي إصدار للمنشأة إلى كيانها المستقل في البندين 7–8 دون تعديل المسار الحالي الآن.
  4. **بقية المسارات:** `VerificationPromotionCoordinator` (`L150, L159`)، `CommercialVerificationCoordinator` (`L230`)، `TransportOfficeVerificationCoordinator` (`L309`)، `TransportOfficeGovernanceCoordinator` (`L61`)، و`PostgreSqlProfileVerificationStatusReader` (`L109` عند غياب طلب حالي) — تبقى مؤقتاً حتى مواءمة كل مجال في بندِه (2، 3، 6، 7، 8، 9).

#### خامساً: السيناريوهات الوظيفية الأربعة عشر المعتمدة
1. **اعتماد نسخة جديدة من الهوية الشخصية:** تحديث `OfficialIdentityPayload`, `OfficialIdentityVersion`, `ApprovedIdentitySnapshotId` دون الاعتماد على `VerifiedVersion` أو التأثر بقيمته القديمة.
2. **اختلاف بين `OfficialIdentityVersion` (`3`) و`VerifiedVersion` (`1`):** يزداد `OfficialIdentityVersion` وفق قواعد الهوية ولا تُنسخ إليه قيمة `VerifiedVersion` ولا يُعد الاختلاف خطأً.
3. **مستخدم `Customer`:** يتحدث `OfficialIdentityVersion` للهوية وحدها دون إنشاء إصدار تجاري/مهني أو استخدام `VerifiedVersion` بديلاً.
4. **سائق اجتاز الركائز الثلاث:** عدم تفسير `VerifiedVersion` بوصفه إصدار الهوية أو الإصدار المهني المعتمد مستقبلاً، وتتبع الإصدارات من مصادرها *(تأجيل الإصدار المهني للبند 3 والمسألة د)*.
5. **انتهاء صلاحية رخصة القيادة بعد التحقق:** إعادة تقييم الأهلية التشغيلية دون استخدام `VerifiedVersion` لإثبات الصلاحية ودون تغيير إصدار الهوية.
6. **اعتماد التاجر الفردي:** لا يُستخدم `VerifiedVersion` مصدراً لإصدار الاعتماد التجاري؛ وأي إصدار تجاري مستقبلي يملكه `IndividualCommercialProfile` (البند 6).
7. **اعتماد المنشأة:** عدم استخدام `VerifiedVersion` لتتبع إصدارات المنشأة واستقلال إصدارات الشخص عن المنشأة.
8. **تأسيس وترخيص `TransportCompany` وفق النموذج القديم:** عدم اعتبار زيادة `UserProfile.VerifiedVersion` إصداراً للهوية؛ وانتقال إصدار المنشأة للبندين 7–8 مع حفظ السجلات التاريخية.
9. **التحقق التجاري الفردي:** لا يكون اعتماد التجاري سبباً لزيادة إصدار هوية الشخص (`OfficialIdentityVersion`).
10. **تحديث نشاط `TransportOffice` وفق النموذج القديم:** عدم تفسير كتابة `VerifiedVersion = 1` عند إعادة التفعيل كإصدار جديد للهوية، وانتقال ملكية المكتب لكيانه ومساره.
11. **قراءة سجل التدقيق القديم `NewVerifiedVersion`:** بقاء القيمة محفوظة دون إعادة تفسيرها على أنها `OfficialIdentityVersion` دون إثبات ودون حذفها.
12. **سجل تدقيق جديد لعملية اعتماد تخصصية:** ربط التدقيق بعملية الاعتماد الفعلية وإصدار مجالها (إن وُجد) لا بنسخ `VerifiedVersion` القديم افتراضياً.
13. **انتقال مستهلك قديم يعتمد على `VerifiedVersion`:** بقاؤه مسجلاً كتبعية انتقالية وعدم حذف العمود قبل اكتمال البديل والتحقق منه.
14. **عدم وجود حاجة لإصدار مستقل في مجال تخصصي:** عدم إنشاء حقل إصدار جديد لمجرد وجود `VerifiedVersion` القديم، والاكتفاء بآلية الحالة والتاريخ والتدقيق المناسبة.

#### سادساً: `DEC-EVO-02.4.C2 — Acceptance Criteria & Verification Checklist`
*(معايير تحقق مستقبلية بعد انتهاء التطوير، دون اعتبار أي معيار متحققاً قبل الدليل التنفيذي):*

**أ. المعنى والملكية المعمارية**
- [ ] **AC-02.4-C2-01:** تصنيف `UserProfile.VerifiedVersion` على أنه `Legacy — Non-Authoritative` — *طريقة التحقق:* مراجعة الوثائق وتصميم الخدمات — *النتيجة المتوقعة والدليل:* تثبيت التصنيف.
- [ ] **AC-02.4-C2-02:** توثيق أن `OfficialIdentityVersion` هو مصدر إصدار الهوية الرسمية — *طريقة التحقق:* مراجعة مسار ترقية الهوية — *النتيجة المتوقعة والدليل:* الاعتماد على `OfficialIdentityVersion`.
- [ ] **AC-02.4-C2-03:** عدم استخدام `VerifiedVersion` لإصدار الهوية الشخصية — *طريقة التحقق:* مراجعة خدمات وواجهات الهوية — *النتيجة المتوقعة والدليل:* خلوها من قراءة `VerifiedVersion` لإصدار الهوية.
- [ ] **AC-02.4-C2-04:** عدم استخدام `VerifiedVersion` لإصدار التحقق المهني للسائق — *طريقة التحقق:* مراجعة البند 3 — *النتيجة المتوقعة والدليل:* عدم الاعتماد عليه في مجال السائق.
- [ ] **AC-02.4-C2-05:** عدم استخدام `VerifiedVersion` لإصدار اعتماد التاجر الفردي — *طريقة التحقق:* مراجعة البند 6 — *النتيجة المتوقعة والدليل:* استقلالية التاجر الفردي.
- [ ] **AC-02.4-C2-06:** عدم استخدام `VerifiedVersion` لإصدار المنشأة أو شريك النقل — *طريقة التحقق:* مراجعة البندين 7 و8 — *النتيجة المتوقعة والدليل:* استقلالية المنشأة وشريك النقل.
- [ ] **AC-02.4-C2-07:** لا ينشأ أي حقل إصدار جديد في هذا القرار — *طريقة التحقق:* فحص `UserManagementDbContextModelSnapshot` — *النتيجة المتوقعة والدليل:* عدم إضافة أعمدة.

**ب. استقلال إصدار الهوية الشخصية**
- [ ] **AC-02.4-C2-08:** تستمر `OfficialIdentityVersion` في تتبع إصدار الهوية الرسمية — *طريقة التحقق:* `Phase4PromotionVersionsAndDriverGuardTests` — *النتيجة المتوقعة والدليل:* زيادة `OfficialIdentityVersion` مع كل Snapshot هوية جديد.
- [ ] **AC-02.4-C2-09:** لا تعتمد `OfficialIdentityVersion` على قيمة `VerifiedVersion` — *طريقة التحقق:* اختبار ترقية الهوية مع قيم مختلفة لـ `VerifiedVersion` — *النتيجة المتوقعة والدليل:* استقلال تام.
- [ ] **AC-02.4-C2-10:** لا يؤدي تحديث `VerifiedVersion` في مسار قديم إلى تغيير إصدار الهوية — *طريقة التحقق:* زيادة `VerifiedVersion` وفحص `OfficialIdentityVersion` — *النتيجة المتوقعة والدليل:* ثبات `OfficialIdentityVersion`.
- [ ] **AC-02.4-C2-11:** لا يؤدي اختلاف قيم الحقلين إلى اعتبار بيانات الهوية غير متسقة تلقائياً — *طريقة التحقق:* اختبار `OfficialIdentityVersion = 3`, `VerifiedVersion = 1` — *النتيجة المتوقعة والدليل:* سلامة مسار الهوية.
- [ ] **AC-02.4-C2-12:** لا تستخدم أي واجهة أو خدمة `VerifiedVersion` لعرض رقم إصدار الهوية — *طريقة التحقق:* مراجعة `PostgreSqlProfileVerificationStatusReader` والـ DTOs في البند 9 — *النتيجة المتوقعة والدليل:* عرض `OfficialIdentityVersion` / `SubmissionNumber` الصحيح.

**ج. استقلال المجالات التخصصية**
- [ ] **AC-02.4-C2-13:** لا يستخدم مجال السائق `VerifiedVersion` لإثبات إصدار الرخصة أو المركبة — *طريقة التحقق:* مراجعة البند 3 و4 — *النتيجة المتوقعة والدليل:* القراءة من مصادر السائق/المركبة.
- [ ] **AC-02.4-C2-14:** لا يستخدم مجال التاجر `VerifiedVersion` لإثبات إصدار اعتماد الملف التجاري — *طريقة التحقق:* مراجعة البند 6 — *النتيجة المتوقعة والدليل:* استقلالية التجاري.
- [ ] **AC-02.4-C2-15:** لا يستخدم مجال المنشأة `VerifiedVersion` لإثبات إصدار تأسيس المنشأة — *طريقة التحقق:* مراجعة البند 7 — *النتيجة المتوقعة والدليل:* استقلالية المنشأة.
- [ ] **AC-02.4-C2-16:** لا يستخدم مجال `TransportPartner` `VerifiedVersion` لإثبات إصدار ترخيص النقل — *طريقة التحقق:* مراجعة البند 8 — *النتيجة المتوقعة والدليل:* استقلالية شريك النقل.
- [ ] **AC-02.4-C2-17:** لا تؤدي تحديثات المنشأة إلى تغيير إصدار الهوية الشخصية — *طريقة التحقق:* ترقية منشأة وفحص `OfficialIdentityVersion` — *النتيجة المتوقعة والدليل:* ثبات `OfficialIdentityVersion`.
- [ ] **AC-02.4-C2-18:** لا تؤدي تحديثات الهوية الشخصية إلى تغيير إصدارات المجالات التخصصية المستقلة — *طريقة التحقق:* ترقية هوية وفحص إصدارات الرخصة/التجاري/المنشأة — *النتيجة المتوقعة والدليل:* ثبات الإصدارات التخصصية.

**د. مستهلكو `VerifiedVersion`**
- [ ] **AC-02.4-C2-19:** جرد جميع الكتابات إلى `UserProfile.VerifiedVersion` — *طريقة التحقق:* مراجعة الجرد في القسم الأول — *النتيجة المتوقعة والدليل:* حصر جميع الكتابات.
- [ ] **AC-02.4-C2-20:** جرد جميع القراءات في Backend — *طريقة التحقق:* مراجعة الجرد — *النتيجة المتوقعة والدليل:* حصر القراءات.
- [ ] **AC-02.4-C2-21:** جرد جميع القراءات في API وDTO وContracts — *طريقة التحقق:* مراجعة `PromotionExecutionResult`, `ProfileVerificationStatusView` — *النتيجة المتوقعة والدليل:* حصر العقود.
- [ ] **AC-02.4-C2-22:** جرد جميع القراءات في سجلات التدقيق — *طريقة التحقق:* مراجعة `VerificationDecisionExecutionDispatcher:265-266` — *النتيجة المتوقعة والدليل:* توثيق `NewVerifiedVersion`.
- [ ] **AC-02.4-C2-23:** تحديد الغرض الوظيفي لكل قراءة وكتابة — *طريقة التحقق:* مراجعة `DEP-15` — *النتيجة المتوقعة والدليل:* توضيح الغرض لكل استخدام.
- [ ] **AC-02.4-C2-24:** تحديد المالك الصحيح لكل استخدام — *طريقة التحقق:* مراجعة جدول الملكية — *النتيجة المتوقعة والدليل:* إسناد كل استخدام لمجاله.
- [ ] **AC-02.4-C2-25:** تحديد البديل لكل مستهلك قبل وقف اعتماده على الحقل القديم — *طريقة التحقق:* مراجعة خطط البنود 3، 6، 7، 8، 9 — *النتيجة المتوقعة والدليل:* توفر البديل قبل الإزالة.
- [ ] **AC-02.4-C2-26:** لا يتم اعتبار مستهلك قديم متوافقاً قبل التحقق من عمل البديل — *طريقة التحقق:* نتائج اختبارات المستهلكين بعد التطوير — *النتيجة المتوقعة والدليل:* نجاح الاختبارات بالبديل.

**هـ. `FinalDriverVerificationCoordinator`**
- [ ] **AC-02.4-C2-27:** تحديد جميع استخدامات `VerifiedVersion` داخل منسق السائق — *طريقة التحقق:* مراجعة `FinalDriverVerificationCoordinator.cs` — *النتيجة المتوقعة والدليل:* حصر القراءات والكتابات.
- [ ] **AC-02.4-C2-28:** تحديد علاقة الحقل بحماية `Idempotency` — *طريقة التحقق:* فحص السطر `165` و`181` — *النتيجة المتوقعة والدليل:* توثيق اعتماد الحارس على `VerificationStatus == "Verified"`.
- [ ] **AC-02.4-C2-29:** تحديد علاقة القيمة المعادة بواجهة أو خدمة أخرى — *طريقة التحقق:* تتبع `FinalDriverVerificationResult.VerifiedVersion` — *النتيجة المتوقعة والدليل:* رصد تمريرها لـ `PromotionExecutionResult` والتدقيق.
- [ ] **AC-02.4-C2-30:** لا يفقد النظام حماية التكرار نتيجة الانتقال — *طريقة التحقق:* اختبارات التكرار في `PhaseEComprehensiveE2ETests` — *النتيجة المتوقعة والدليل:* استمرار Idempotency.
- [ ] **AC-02.4-C2-31:** لا يستخدم `VerifiedVersion` مستقبلاً كدليل على صلاحية أهلية السائق الحالية — *طريقة التحقق:* مراجعة `DriverOperationalEligibilityService` — *النتيجة المتوقعة والدليل:* عدم الاعتماد عليه للأهلية.
- [ ] **AC-02.4-C2-32:** يحدد البند 3 أو المسألة د البديل المطلوب قبل إزالة الاستخدام القديم — *طريقة التحقق:* مراجعة قراري البند 3 والمسألة د — *النتيجة المتوقعة والدليل:* حسم البديل قبل الإزالة.

**و. `TransportCompany`**
- [ ] **AC-02.4-C2-33:** توثيق الكتابة إلى `VerifiedVersion` في `PromoteFoundationAsync` — *طريقة التحقق:* `TransportCompanyVerificationCoordinator.cs:158` — *النتيجة المتوقعة والدليل:* موثق.
- [ ] **AC-02.4-C2-34:** توثيق الكتابة إلى `VerifiedVersion` في `PromoteLicenseAsync` — *طريقة التحقق:* `TransportCompanyVerificationCoordinator.cs:532` — *النتيجة المتوقعة والدليل:* موثق.
- [ ] **AC-02.4-C2-35:** عدم استخدام الرقم العام بوصفه إصداراً رسمياً للمنشأة مستقبلاً — *طريقة التحقق:* مراجعة البندين 7–8 — *النتيجة المتوقعة والدليل:* استقلال إصدار المنشأة.
- [ ] **AC-02.4-C2-36:** تحديد مسؤولية البندين 7–8 عن تصميم مصدر إصدار المنشأة إذا ثبتت الحاجة إليه — *طريقة التحقق:* مراجعة خطة البندين 7–8 — *النتيجة المتوقعة والدليل:* إسناد المسؤولية.
- [ ] **AC-02.4-C2-37:** الحفاظ على بيانات إصدار المنشأة التاريخية وسجلاتها — *طريقة التحقق:* فحص السجلات التاريخية — *النتيجة المتوقعة والدليل:* عدم حذف التاريخ.

**ز. سجلات التدقيق**
- [ ] **AC-02.4-C2-38:** الحفاظ على سجلات التدقيق التاريخية التي تحتوي `NewVerifiedVersion` — *طريقة التحقق:* فحص `AdminAuditLog` — *النتيجة المتوقعة والدليل:* بقاء السجلات القديمة.
- [ ] **AC-02.4-C2-39:** عدم إعادة تفسير أرقام التدقيق القديمة على أنها `OfficialIdentityVersion` — *طريقة التحقق:* مراجعة وثائق التدقيق — *النتيجة المتوقعة والدليل:* منع الخلط الدلالي.
- [ ] **AC-02.4-C2-40:** توثيق الاستخدام الحالي لـ `NewVerifiedVersion` في `VerificationDecisionExecutionDispatcher` — *طريقة التحقق:* `VerificationDecisionExecutionDispatcher.cs:265-266` — *النتيجة المتوقعة والدليل:* موثق.
- [ ] **AC-02.4-C2-41:** تحديد البديل الصحيح لتسجيل إصدار عملية الاعتماد الجديدة وفق مجالها — *طريقة التحقق:* تصميم التدقيق في البند 9 — *النتيجة المتوقعة والدليل:* ربط التدقيق بإصدار المجال المختص.
- [ ] **AC-02.4-C2-42:** عدم حذف تفاصيل التدقيق القديمة عند نقل مسؤولية الإصدارات — *طريقة التحقق:* فحص سجلات التدقيق بعد الانتقال — *النتيجة المتوقعة والدليل:* سلامة التفاصيل التاريخية.

**ح. الانتقال التدريجي وحماية التوافق**
- [ ] **AC-02.4-C2-43:** بقاء عمود `VerifiedVersion` مؤقتاً — *طريقة التحقق:* فحص `UserProfileConfiguration` — *النتيجة المتوقعة والدليل:* بقاء العمود.
- [ ] **AC-02.4-C2-44:** عدم حذف القيم التاريخية — *طريقة التحقق:* فحص قاعدة البيانات/الـ Migrations — *النتيجة المتوقعة والدليل:* عدم المساس بالقيم.
- [ ] **AC-02.4-C2-45:** عدم إيقاف جميع الكتابات الحالية دون معالجة مالك كل كتابة — *طريقة التحقق:* مراجعة المنسقات الحالية — *النتيجة المتوقعة والدليل:* عدم كسر التوافق.
- [ ] **AC-02.4-C2-46:** عدم إيقاف جميع القراءات الحالية دون توفير البديل — *طريقة التحقق:* مراجعة القراءات الحالية — *النتيجة المتوقعة والدليل:* عدم كسر القراءات.
- [ ] **AC-02.4-C2-47:** عدم اعتماد منطق جديد على `VerifiedVersion` — *طريقة التحقق:* مراجعة الكود الجديد — *النتيجة المتوقعة والدليل:* صفر اعتمادات جديدة.
- [ ] **AC-02.4-C2-48:** استمرار عمل المستهلكين الانتقاليين حتى استكمال مواءمتهم — *طريقة التحقق:* تشغيل اختبارات المسارات القائمة بعد التنفيذ — *النتيجة المتوقعة والدليل:* استمرار نجاحها.
- [ ] **AC-02.4-C2-49:** توثيق جميع التبعيات المفتوحة وربطها بالبند المسؤول — *طريقة التحقق:* مراجعة `DEP-15` — *النتيجة المتوقعة والدليل:* ربط كامل بالبنود 3، 6، 7، 8، 9.
- [ ] **AC-02.4-C2-50:** عدم الإعلان عن اكتمال الانتقال قبل معالجة كل مستهلك فعلي — *طريقة التحقق:* قائمة تحقق الانتقال — *النتيجة المتوقعة والدليل:* اكتمال كل المستهلكين.

**ط. حماية النطاق وقاعدة البيانات**
- [ ] **AC-02.4-C2-51:** لا يتم حذف عمود `verified_version` ضمن هذا القرار — *طريقة التحقق:* فحص `UserProfileConfiguration.cs:22` — *النتيجة المتوقعة والدليل:* بقاء العمود.
- [ ] **AC-02.4-C2-52:** لا يتم تنفيذ `Migration` لحذف العمود — *طريقة التحقق:* فحص مجلد `Migrations` — *النتيجة المتوقعة والدليل:* لا Migration.
- [ ] **AC-02.4-C2-53:** لا يتطلب القرار إضافة جدول جديد — *طريقة التحقق:* فحص النموذج — *النتيجة المتوقعة والدليل:* لا جدول جديد.
- [ ] **AC-02.4-C2-54:** لا يتطلب القرار إضافة عمود جديد — *طريقة التحقق:* فحص النموذج — *النتيجة المتوقعة والدليل:* لا عمود جديد.
- [ ] **AC-02.4-C2-55:** لا يتم تعديل القيم التاريخية أو ترحيلها إلى إصدارات أخرى — *طريقة التحقق:* عدم وجود SQL ترحيل — *النتيجة المتوقعة والدليل:* ثبات القيم.
- [ ] **AC-02.4-C2-56:** لا تتغير `OfficialIdentityVersion` أو قيمها بسبب هذا القرار — *طريقة التحقق:* فحص مسار الهوية — *النتيجة المتوقعة والدليل:* عدم تأثر `OfficialIdentityVersion`.
- [ ] **AC-02.4-C2-57:** لا يتخذ القرار أي حسم بشأن `ApprovedAtUtc` — *طريقة التحقق:* بقاؤه إلى `DEC-EVO-02.4.C3` — *النتيجة المتوقعة والدليل:* مؤجل لـ `C3`.
- [ ] **AC-02.4-C2-58:** لا يتخذ القرار أي حسم بشأن `FinalDriverVerificationCoordinator` خارج توثيق تبعيته — *طريقة التحقق:* بقاؤه إلى المسألة د — *النتيجة المتوقعة والدليل:* مؤجل لـ `D`.

#### سابعاً: الاختبارات المستقبلية وأثر قاعدة البيانات والمسائل المؤجلة
- **مجموعات الاختبارات القائمة المرتبطة بـ `VerifiedVersion` (للمراجعة المستقبلية دون تعديل أو تشغيل الآن):**
  - `Phase4PromotionVersionsAndDriverGuardTests` (يميز `VerifiedVersion = 1` عن `OfficialIdentityVersion = 2`، ويتأثر إذا توقف اعتماد `Customer`/`Driver` على `VerifiedVersion`).
  - اختبارات `FinalDriverVerificationCoordinator` (`Phase4DiAndDriverGuardIntegrationTests`, `DriverVerificationHttpIntegrationTests`, `PhaseDAdministrationAndFinalDriverTests`, `PhaseEComprehensiveE2ETests`) — تختبر ثبات `VerifiedVersion == 1` عند الاعتماد الثلاثي والتكرار.
  - اختبارات `TransportCompanyVerificationCoordinator` (`Phase4VerificationDecisionLifecycleIntegrationTests:576-602`) — تختبر عدم تكرار زيادة `UserProfile.VerifiedVersion` عند تكرار ترقية الشركة.
  - اختبارات `TransportOfficeVerificationTests` (`L112-157` تبذر `VerifiedVersion = 1`) واختبارات `PhaseC2` التجارية.
- **أثر قاعدة البيانات وEF Core:** **صفر تغيير بنيوي** — يبقى `verified_version` (`integer NOT NULL DEFAULT 0`) مؤقتاً دون حذف أو تغيير نوع أو `Migration` أو تعديل بيانات تاريخية.
- **المسائل المؤجلة:** `DEC-EVO-02.4.C3` (`ApprovedAtUtc`)؛ `DEC-EVO-02.4.D` (`FinalDriverVerificationCoordinator`)؛ تصميم إصدارات البنود `3, 6, 7, 8`؛ مواءمة التدقيق والواجهات في البند `9`؛ وحذف `VerifiedVersion` النهائي بقرار مستقل بعد الانتقال.

---

### `DEC-EVO-02.4.C3`: تصنيف `UserProfile.ApprovedAtUtc` كـ `Legacy — Non-Authoritative` *(الحالة: **`Approved`** — الخيار الثالث، 2026-12-03)*

#### أولاً: المشكلة الحالية (`As-Is` المثبت في الكود)
يُحدَّث حقل `UserProfile.ApprovedAtUtc` (`DateTimeOffset?`, افتراضي `null`) حالياً لتسجيل تواريخ اعتماد غير متجانسة وبأساليب كتابة متباينة:
| المسار القديم (الملف والدالة) | سبب تحديث `UserProfile.ApprovedAtUtc` وأسلوب الكتابة |
|---|---|
| `Customer` (`VerificationPromotionCoordinator.cs:154-162`) | اعتماد الهوية الشخصية (`= request.ApprovedAtUtc`) |
| `TransportCompany` (`VerificationPromotionCoordinator.cs:154-162`) | اعتماد الهوية الشخصية (`= request.ApprovedAtUtc`)؛ بينما `TransportCompanyVerificationCoordinator` لا يكتبه |
| `IndividualMerchant` / `CompanyMerchant` (`VerificationPromotionCoordinator.cs:151`, `CommercialVerificationCoordinator.cs:231`) | اكتمال الهوية والاعتماد التجاري (`= request.ApprovedAtUtc`) |
| `Driver` (`FinalDriverVerificationCoordinator.cs:185, 210`) | اكتمال الركائز الثلاث: الهوية + الرخصة + المركبة (`= request.EvaluatedAtUtc`) |
| `TransportOffice` (`TransportOfficeVerificationCoordinator.cs:310`) | اكتمال الهوية والتأسيس والنشاط المعتمد (`??= request.ApprovedAtUtc`)؛ بينما `TransportOfficeGovernanceCoordinator.ReactivateActivityAsync` لا يكتبه |

#### ثانياً: نص القرار المعماري المعتمد (الخيار الثالث)
تم اعتماد تصنيف `UserProfile.ApprovedAtUtc` حصراً كحقل:
> **`Legacy — Non-Authoritative`**

ويترتب على ذلك:
1. لا يمثل `UserProfile.ApprovedAtUtc` تاريخ اعتماد الهوية الشخصية، أو تاريخ اكتمال التحقق المهني للسائق، أو تاريخ اعتماد التاجر الفردي، أو المنشأة أو ترخيص النقل، أو علاقة التمثيل.
2. لا يجوز استخدامه مصدراً عاماً لتحديد وقت اعتماد أي مجال، وتنتقل مسؤولية تسجيل تاريخ كل اعتماد إلى المجال والكيان المختصين به.
3. يبقى العمود موجوداً مؤقتاً للمحافظة على التوافق مع المستهلكين الحاليين دون حذفه أو تعديل/نقل قيمه التاريخية أو إنشاء أعمدة تاريخ بديلة أو تنفيذ `Migration`.

#### ثالثاً: الفصل بين `UserProfile.ApprovedAtUtc` والحقول المتشابهة بالاسم، والعلاقة مع الهوية الشخصية
- **تنبيه إلزامي:** يخص هذا القرار `UserProfile.ApprovedAtUtc` (`user_management.user_profiles.approved_at_utc`) **فقط**؛ ولا ينطبق تصنيف `Legacy — Non-Authoritative` على الحقول المملوكة لكيانات تخصصية لمجرد تشابه الاسم:
  - `IndividualMerchantProfile.ApprovedAtUtc` (`user_management.individual_merchant_profiles`)
  - `CompanyMerchantProfile.ApprovedAtUtc` (`user_management.company_merchant_profiles`)
  - `TransportOfficeProfile.ApprovedAtUtc` (`user_management.transport_office_profiles`)
  - `TransportOfficeActivityLicenseVersion.ApprovedAtUtc` (`user_management.transport_office_activity_license_versions`)
- **العلاقة مع حقول الهوية الشخصية:** يبقى `UserProfile.IsIdentityApproved` مصدر الحقيقة لاعتماد الهوية و`UserProfile.OfficialIdentityVersion` لإصدارها (مع `OfficialIdentityPayload` و`ApprovedIdentitySnapshotId`)؛ ويُحدَّد لاحقاً ضمن تصميم البند 2 مكان حفظ وقت اعتماد الهوية (سواء عبر قرار الاعتماد أو Snapshot أو التدقيق) دون افتراض بقاء `UserProfile.ApprovedAtUtc` له ودون إنشاء حقل جديد الآن.

#### رابعاً: ملكية تواريخ الاعتماد حسب المجال والمصير الانتقالي
| المجال | الجهة المالكة معمارياً | المعنى المطلوب تسجيله | البند المسؤول عن المواءمة |
|---|---|---|---|
| الهوية الشخصية | مسار اعتماد الهوية الشخصية وكيان الهوية | وقت اعتماد نسخة الهوية الشخصية | البند `2` |
| رخصة القيادة | مسار اعتماد رخصة القيادة | وقت اعتماد نسخة الرخصة | البند `3` |
| التحقق المهني للسائق | مجال السائق | وقت اكتمال التحقق المهني (إذا تطلبت دورة حياته تسجيله) | البند `3` |
| الأهلية التشغيلية للسائق | `DriverOperationalEligibilityService` ومصادر الأهلية | وقت التقييم التشغيلي (إذا احتاج النظام تسجيله)، وليس تاريخ الهوية | البند `3` و`4` (و`5` لسائق الشركة) |
| التاجر الفردي | `IndividualCommercialProfile` ومسار التحقق التجاري | وقت اعتماد الملف التجاري الفردي | البند `6` |
| المنشأة | `OrganizationProfile` ومسار توثيق المنشأة | وقت اعتماد المنشأة | البند `7` |
| شريك النقل | `TransportPartnerProfile` ومسار ترخيص النقل | وقت اعتماد تخصص النقل أو ترخيصه وفق دورة حياته | البند `8` |
| علاقة التمثيل | `OrganizationRepresentative` ومسار اعتماد العلاقة | وقت اعتماد علاقة التمثيل (إذا تطلبت اعتماداً مستقلاً) | البند `7` |
| العرض والتدقيق والتكاملات | واجهات العرض وسجلات التدقيق | عرض/توثيق تواريخ كل مجال من مصدره الصحيح | البند `9` |

*(ضابط: لا يُفترض أن كل مجال يحتاج حقل تاريخ جديد؛ ولا يُنشأ حقل جديد دون فحص دورة حياة المجال وقرار مستقل عند تغيير بنية قاعدة البيانات.)*

- **المصير الانتقالي وخطة الانتقال (10 خطوات):** (1) جرد كل كتابة؛ (2) تحديد العملية المسببة؛ (3) تحديد معنى التاريخ في سياقها؛ (4) جرد كل قراءة؛ (5) تحديد ما يستنتجه المستهلك؛ (6) تحديد المصدر الصحيح؛ (7) توفير البديل في المجال المسؤول؛ (8) اختبار البديل قبل إزالة القديم؛ (9) الحفاظ على السجلات التاريخية؛ (10) عدم حذف العمود إلا بقرار مستقل بعد اكتمال الترحيل.

#### خامساً: السيناريوهات الوظيفية الخمسة عشر المعتمدة
1. **اعتماد نسخة جديدة من الهوية الشخصية:** تحديث الهوية الرسمية و`IsIdentityApproved = true` و`ApprovedIdentitySnapshotId` دون استخدام `UserProfile.ApprovedAtUtc` مرجعاً لتاريخ اعتماد الهوية مستقبلاً ودون نقل القيمة القديمة تلقائياً.
2. **اعتماد الهوية الشخصية ثم اعتماد رخصة القيادة لاحقاً:** لكل منهما توقيته الخاص؛ لا يستبدل تاريخ الرخصة تاريخ الهوية ولا يُستخدم `UserProfile.ApprovedAtUtc` لتحديدهما.
3. **السائق يجتاز الركائز المهنية الثلاث في وقت لاحق:** تسجيل اكتمال التحقق المهني في مجال السائق دون تغيير تاريخ اعتماد الهوية أو الاعتماد على `UserProfile.ApprovedAtUtc`.
4. **انتهاء صلاحية رخصة القيادة بعد الاعتماد:** إعادة تقييم الأهلية التشغيلية دون تغيير تاريخ اعتماد الهوية ودون إعادة تفسير `UserProfile.ApprovedAtUtc` كتاريخ تقييم الأهلية.
5. **اعتماد التاجر الفردي بعد اعتماد الهوية:** حفظ وقت الاعتماد التجاري ضمن ملف التاجر ومساره دون استبدال تاريخ اعتماد الهوية.
6. **اعتماد المنشأة بعد اعتماد هوية ممثلها:** تسجيل تاريخ اعتماد المنشأة في مجالها دون تغيير تاريخ اعتماد هوية الممثل.
7. **اعتماد ترخيص `TransportPartner` بعد اعتماد المنشأة:** تسجيل وقت اعتماد الترخيص ضمن مساره دون تغيير تاريخ اعتماد هوية الشخص أو المنشأة.
8. **اعتماد `TransportOffice` وفق النموذج القديم:** عدم اعتبار القيمة المكتوبة بـ `??=` دليلاً موثوقاً لتواريخ الهوية والتأسيس والنشاط، ونقل الملكية للمجالات المختصة مع حفظ السجلات التاريخية.
9. **تعليق أو إلغاء آخر نشاط للمكتب ثم إعادة تفعيله:** عدم خلط تاريخ اعتماد الهوية بتاريخ اعتماد النشاط أو إعادة تفعيله.
10. **ترقية تأسيس `TransportCompany` ثم ترقية الترخيص:** تسجيل تواريخ الشركة وترخيصها في مجالها لا في حقل تابع لـ `UserProfile`.
11. **وجود حقول `ApprovedAtUtc` في كيانات مختلفة:** تحديث تاريخ اعتماد كيان تخصصي لا ينتقل لكيان آخر؛ وتُحدد ملكية كل حقل وفق كيانه ودورته الوظيفية.
12. **قراءة مستهلك قديم لـ `UserProfile.ApprovedAtUtc`:** بقاؤه كتبعية انتقالية مع تحديد مصدر التاريخ الصحيح وعدم حذف الحقل قبل معالجته.
13. **تكرار عملية الاعتماد:** لا يؤدي التكرار إلى استبدال تاريخ اعتماد صحيح بلا مبرر، ولا يُستخدم `UserProfile.ApprovedAtUtc` حارساً عاماً للتكرار.
14. **تحديث بيانات بعد اعتماد سابق:** تحديث تاريخ الاعتماد يرتبط بدورة حياة المجال نفسه لا بتاريخ عام في `UserProfile`.
15. **الحفاظ على التاريخ القديم أثناء الانتقال:** بقاء القيمة التاريخية محفوظة دون حذف أو نقل تلقائي لحين قرار نهائي بشأن العمود.

#### سادساً: `DEC-EVO-02.4.C3 — Acceptance Criteria & Verification Checklist`
*(معايير تحقق مستقبلية بعد انتهاء التطوير، دون اعتبار أي معيار متحققاً قبل الدليل التنفيذي):*

**أ. المعنى والملكية المعمارية**
- [ ] **AC-02.4-C3-01:** تصنيف `UserProfile.ApprovedAtUtc` على أنه `Legacy — Non-Authoritative` — *طريقة التحقق:* مراجعة الوثائق وتصميم الخدمات — *النتيجة المتوقعة والدليل:* تثبيت التصنيف.
- [ ] **AC-02.4-C3-02:** توثيق أن الحقل لا يمثل تاريخ اعتماد الهوية الشخصية — *طريقة التحقق:* مراجعة خدمات الهوية — *النتيجة المتوقعة والدليل:* عدم الاعتماد عليه لتاريخ الهوية.
- [ ] **AC-02.4-C3-03:** توثيق أن الحقل لا يمثل تاريخ اكتمال التحقق المهني للسائق — *طريقة التحقق:* مراجعة البند 3 — *النتيجة المتوقعة والدليل:* عدم الاعتماد عليه في مجال السائق.
- [ ] **AC-02.4-C3-04:** توثيق أن الحقل لا يمثل تاريخ اعتماد التاجر الفردي — *طريقة التحقق:* مراجعة البند 6 — *النتيجة المتوقعة والدليل:* عدم الاعتماد عليه للتاجر.
- [ ] **AC-02.4-C3-05:** توثيق أن الحقل لا يمثل تاريخ اعتماد المنشأة أو ترخيص النقل — *طريقة التحقق:* مراجعة البندين 7 و8 — *النتيجة المتوقعة والدليل:* عدم الاعتماد عليه للمنشأة.
- [ ] **AC-02.4-C3-06:** توثيق أن الحقل لا يمثل تاريخ اعتماد علاقة التمثيل — *طريقة التحقق:* مراجعة البند 7 — *النتيجة المتوقعة والدليل:* عدم الاعتماد عليه للتمثيل.
- [ ] **AC-02.4-C3-07:** عدم استخدام الحقل كمصدر عام لتاريخ أي عملية اعتماد جديدة — *طريقة التحقق:* مراجعة الكود الجديد في البنود 2–9 — *النتيجة المتوقعة والدليل:* صفر اعتمادات جديدة.

**ب. استقلال تواريخ اعتماد الهوية**
- [ ] **AC-02.4-C3-08:** تحديد ملكية وقت اعتماد الهوية الشخصية ضمن مسار الهوية — *طريقة التحقق:* مراجعة تصميم البند 2 — *النتيجة المتوقعة والدليل:* توثيق المصدر المعتمد.
- [ ] **AC-02.4-C3-09:** عدم تغيير تاريخ اعتماد الهوية عند اعتماد رخصة القيادة لاحقاً — *طريقة التحقق:* اختبار اعتماد الرخصة بعد الهوية — *النتيجة المتوقعة والدليل:* ثبات وقت اعتماد الهوية.
- [ ] **AC-02.4-C3-10:** عدم تغيير تاريخ اعتماد الهوية عند اكتمال التحقق المهني للسائق — *طريقة التحقق:* اختبار الركيزة الثالثة للسائق — *النتيجة المتوقعة والدليل:* ثبات وقت اعتماد الهوية.
- [ ] **AC-02.4-C3-11:** عدم تغيير تاريخ اعتماد الهوية عند اعتماد الملف التجاري — *طريقة التحقق:* اختبار الاعتماد التجاري بعد الهوية — *النتيجة المتوقعة والدليل:* ثبات وقت اعتماد الهوية.
- [ ] **AC-02.4-C3-12:** عدم تغيير تاريخ اعتماد الهوية عند اعتماد المنشأة أو ترخيصها — *طريقة التحقق:* اختبار اعتماد المنشأة بعد الهوية — *النتيجة المتوقعة والدليل:* ثبات وقت اعتماد الهوية.
- [ ] **AC-02.4-C3-13:** عدم استخدام `UserProfile.ApprovedAtUtc` بديلاً عن `IsIdentityApproved` أو `OfficialIdentityVersion` — *طريقة التحقق:* مراجعة القراءات — *النتيجة المتوقعة والدليل:* عدم الاستبدال.

**ج. استقلال تواريخ المجالات التخصصية**
- [ ] **AC-02.4-C3-14:** تحديد ملكية وقت اعتماد رخصة القيادة — *طريقة التحقق:* مراجعة البند 3 — *النتيجة المتوقعة والدليل:* ملكية مجال السائق.
- [ ] **AC-02.4-C3-15:** تحديد ملكية وقت اكتمال التحقق المهني للسائق إذا كان المجال يحتاج إلى تسجيله — *طريقة التحقق:* مراجعة البند 3 — *النتيجة المتوقعة والدليل:* ملكية مجال السائق.
- [ ] **AC-02.4-C3-16:** تحديد ملكية وقت اعتماد التاجر الفردي — *طريقة التحقق:* مراجعة البند 6 — *النتيجة المتوقعة والدليل:* ملكية `IndividualCommercialProfile`.
- [ ] **AC-02.4-C3-17:** تحديد ملكية وقت اعتماد المنشأة — *طريقة التحقق:* مراجعة البند 7 — *النتيجة المتوقعة والدليل:* ملكية `OrganizationProfile`.
- [ ] **AC-02.4-C3-18:** تحديد ملكية وقت اعتماد ترخيص `TransportPartner` — *طريقة التحقق:* مراجعة البند 8 — *النتيجة المتوقعة والدليل:* ملكية `TransportPartnerProfile`.
- [ ] **AC-02.4-C3-19:** عدم انتقال تاريخ اعتماد من كيان إلى كيان آخر لمجرد ارتباطهما بالشخص نفسه — *طريقة التحقق:* اختبارات الاعتماد المتتابع — *النتيجة المتوقعة والدليل:* استقلال تواريخ الكيانات.
- [ ] **AC-02.4-C3-20:** عدم افتراض الحاجة إلى حقل تاريخ جديد في أي مجال دون دراسة دورة حياته — *طريقة التحقق:* مراجعة تصاميم البنود — *النتيجة المتوقعة والدليل:* قرار مبرر لكل حقل.

**د. استقلال الحقول المتشابهة في الاسم**
- [ ] **AC-02.4-C3-21:** تحديد جميع الخصائص المسماة `ApprovedAtUtc` مع الكيان والجدول المالك لكل خاصية — *طريقة التحقق:* مراجعة جدول المستهلكين أدناه — *النتيجة المتوقعة والدليل:* جرد كامل للكيانات الخمسة.
- [ ] **AC-02.4-C3-22:** عدم تصنيف حقول `ApprovedAtUtc` في الكيانات التخصصية على أنها `Legacy` لمجرد تشابه الاسم — *طريقة التحقق:* مراجعة القسم الثالث — *النتيجة المتوقعة والدليل:* بقاء تصنيفها مستقلاً.
- [ ] **AC-02.4-C3-23:** إثبات أن تحديث تاريخ اعتماد كيان تخصصي لا يغير تاريخ كيان آخر — *طريقة التحقق:* اختبارات الترقية التخصصية — *النتيجة المتوقعة والدليل:* عدم التداخل.
- [ ] **AC-02.4-C3-24:** توثيق اختلاف معنى كل تاريخ حسب دورة حياة الكيان — *طريقة التحقق:* مراجعة جدول المستهلكين — *النتيجة المتوقعة والدليل:* بيان المعنى لكل كيان.

**هـ. مستهلكو الحقل القديم**
- [ ] **AC-02.4-C3-25:** جرد جميع الكتابات إلى `UserProfile.ApprovedAtUtc` — *طريقة التحقق:* مراجعة جدول المستهلكين — *النتيجة المتوقعة والدليل:* حصر الكتابات الخمس.
- [ ] **AC-02.4-C3-26:** جرد جميع القراءات من `UserProfile.ApprovedAtUtc` — *طريقة التحقق:* مراجعة جدول المستهلكين — *النتيجة المتوقعة والدليل:* حصر القراءات (`PostgreSqlProfileVerificationStatusReader`, `TransportOfficeVerificationCoordinator`).
- [ ] **AC-02.4-C3-27:** تحديد سبب كل كتابة وتوقيت تنفيذها — *طريقة التحقق:* مراجعة القسم الأول — *النتيجة المتوقعة والدليل:* توثيق الأسباب.
- [ ] **AC-02.4-C3-28:** تحديد المعنى الذي يستنتجه كل مستهلك من القراءة — *طريقة التحقق:* مراجعة `PostgreSqlProfileVerificationStatusReader:92, 112, 216` — *النتيجة المتوقعة والدليل:* يستخدم كـ `ReviewedAtUtc` احتياطي.
- [ ] **AC-02.4-C3-29:** تحديد مصدر التاريخ البديل لكل مستهلك — *طريقة التحقق:* مراجعة `DEP-16` — *النتيجة المتوقعة والدليل:* تعيين البديل لكل مستهلك.
- [ ] **AC-02.4-C3-30:** عدم إزالة قراءة قديمة قبل توفير البديل الصحيح واختباره — *طريقة التحقق:* اختبارات الترحيل — *النتيجة المتوقعة والدليل:* عدم كسر أي قراءة.
- [ ] **AC-02.4-C3-31:** عدم إيقاف جميع الكتابات الحالية دون معالجة المجال المالك لكل عملية — *طريقة التحقق:* مراجعة خطة الانتقال — *النتيجة المتوقعة والدليل:* انتقال منضبط.
- [ ] **AC-02.4-C3-32:** عدم اعتماد منطق جديد على `UserProfile.ApprovedAtUtc` — *طريقة التحقق:* مراجعة الكود الجديد — *النتيجة المتوقعة والدليل:* صفر اعتمادات جديدة.

**و. `Idempotency` وسلامة التواريخ**
- [ ] **AC-02.4-C3-33:** لا يؤدي تكرار عملية الاعتماد إلى تغيير تاريخ اعتماد مجال دون سبب — *طريقة التحقق:* اختبارات التكرار — *النتيجة المتوقعة والدليل:* ثبات التاريخ.
- [ ] **AC-02.4-C3-34:** لكل مجال قواعد واضحة لوقت اعتماد نسخته — *طريقة التحقق:* مراجعة تصاميم المجالات — *النتيجة المتوقعة والدليل:* وضوح القواعد.
- [ ] **AC-02.4-C3-35:** لا يتم استخدام تاريخ عام تابع لـ `UserProfile` بوصفه حارساً عاماً للتكرار — *طريقة التحقق:* مراجعة حراس التكرار — *النتيجة المتوقعة والدليل:* عدم الاعتماد على `ApprovedAtUtc`.
- [ ] **AC-02.4-C3-36:** لا يؤدي انتهاء صلاحية الرخصة أو المركبة إلى تعديل تاريخ اعتماد الهوية — *طريقة التحقق:* اختبارات انتهاء الصلاحية — *النتيجة المتوقعة والدليل:* ثبات تاريخ الهوية.
- [ ] **AC-02.4-C3-37:** لا يؤدي تعليق نشاط مكتب أو إعادة تفعيله إلى تغيير تاريخ اعتماد هوية ممثله — *طريقة التحقق:* `TransportOfficeVerificationTests` — *النتيجة المتوقعة والدليل:* ثبات تاريخ هوية الممثل.

**ز. التوافق التاريخي والانتقال التدريجي**
- [ ] **AC-02.4-C3-38:** الحفاظ على القيم التاريخية في `UserProfile.ApprovedAtUtc` — *طريقة التحقق:* عدم تعديل البيانات — *النتيجة المتوقعة والدليل:* ثبات القيم.
- [ ] **AC-02.4-C3-39:** عدم نقل القيمة التاريخية تلقائياً إلى تاريخ اعتماد الهوية — *طريقة التحقق:* عدم وجود Migration نقل — *النتيجة المتوقعة والدليل:* عدم النقل التلقائي.
- [ ] **AC-02.4-C3-40:** عدم نقل القيمة التاريخية تلقائياً إلى حقول الملفات التخصصية — *طريقة التحقق:* عدم وجود SQL نقل — *النتيجة المتوقعة والدليل:* عدم النقل التلقائي.
- [ ] **AC-02.4-C3-41:** بقاء العمود موجوداً خلال المرحلة الانتقالية — *طريقة التحقق:* `UserProfileConfiguration.cs:27` — *النتيجة المتوقعة والدليل:* بقاء العمود.
- [ ] **AC-02.4-C3-42:** استمرار المستهلكين القدماء إلى أن تتوفر بدائلهم الصحيحة — *طريقة التحقق:* اختبارات المسارات الحالية — *النتيجة المتوقعة والدليل:* استمرار عملها.
- [ ] **AC-02.4-C3-43:** عدم إعلان اكتمال الانتقال قبل معالجة جميع القراءات والكتابات الفعلية — *طريقة التحقق:* قائمة تحقق الانتقال — *النتيجة المتوقعة والدليل:* تغطية جميع المستهلكين.
- [ ] **AC-02.4-C3-44:** الحفاظ على إمكانية قراءة سجلات التدقيق التاريخية وعدم إعادة تفسير تواريخها — *طريقة التحقق:* مراجعة التدقيق — *النتيجة المتوقعة والدليل:* سلامة السجلات.

**ح. قاعدة البيانات والاختبارات**
- [ ] **AC-02.4-C3-45:** لا يتم حذف عمود `approved_at_utc` من `user_profiles` ضمن هذا القرار — *طريقة التحقق:* `UserProfileConfiguration.cs:27` — *النتيجة المتوقعة والدليل:* بقاء العمود.
- [ ] **AC-02.4-C3-46:** لا يتم تنفيذ `Migration` لحذف العمود — *طريقة التحقق:* فحص مجلد `Migrations` — *النتيجة المتوقعة والدليل:* لا Migration.
- [ ] **AC-02.4-C3-47:** لا تتم إضافة أعمدة تاريخ بديلة ضمن هذا القرار — *طريقة التحقق:* فحص النموذج — *النتيجة المتوقعة والدليل:* لا أعمدة جديدة.
- [ ] **AC-02.4-C3-48:** لا يتم تعديل بيانات تاريخية أو نقلها — *طريقة التحقق:* عدم وجود SQL ترحيل — *النتيجة المتوقعة والدليل:* ثبات البيانات.
- [ ] **AC-02.4-C3-49:** جرد الاختبارات التي تتحقق من توقيت اعتماد الهوية — *طريقة التحقق:* مراجعة جرد الاختبارات أدناه — *النتيجة المتوقعة والدليل:* حصرها.
- [ ] **AC-02.4-C3-50:** جرد الاختبارات التي تتحقق من توقيت اعتماد السائق أو التاجر أو المنشأة — *طريقة التحقق:* مراجعة جرد الاختبارات أدناه — *النتيجة المتوقعة والدليل:* حصرها.
- [ ] **AC-02.4-C3-51:** تحديد الاختبارات المتأثرة بتصنيف الحقل `Legacy` — *طريقة التحقق:* مراجعة جرد الاختبارات — *النتيجة المتوقعة والدليل:* حصرها.
- [ ] **AC-02.4-C3-52:** لا يعتبر أي معيار متحققاً لمجرد توثيقه دون دليل تنفيذي بعد انتهاء التطوير — *طريقة التحقق:* إرفاق الأدلة التنفيذية لاحقاً — *النتيجة المتوقعة والدليل:* اكتمال الأدلة.

#### سابعاً: جدول المستهلكين والتبعيات وفصل الحقول المتشابهة بالاسم
| الحقل الكامل | الكيان (الجدول) | الملف والدالة | القراءة أو الكتابة | المعنى الحالي | المجال المالك | البند المسؤول |
|---|---|---|---|---|---|---|
| `UserProfile.ApprovedAtUtc` | `UserProfile` (`user_profiles`) | `VerificationPromotionCoordinator.PromoteVerifiedProfileAsync:151, 160` | كتابة (`= now`) | اعتماد الهوية (لـ `Customer`/`TransportCompany`) أو الهوية+التجاري (لـ `Merchant`) | `Legacy — Non-Authoritative` | البند `2` و`6` و`8` |
| `UserProfile.ApprovedAtUtc` | `UserProfile` (`user_profiles`) | `FinalDriverVerificationCoordinator.EvaluateAndPromoteDriverAsync:185, 210` | كتابة (`= EvaluatedAtUtc`) | اكتمال الركائز الثلاث للسائق | `Legacy — Non-Authoritative` | المسألة `د` و`3` |
| `UserProfile.ApprovedAtUtc` | `UserProfile` (`user_profiles`) | `CommercialVerificationCoordinator.PromoteCommercialAsync:231` | كتابة (`= now`) | اعتماد التجاري مع الهوية | `Legacy — Non-Authoritative` | البند `6` و`7` |
| `UserProfile.ApprovedAtUtc` | `UserProfile` (`user_profiles`) | `TransportOfficeVerificationCoordinator.PromoteTransportOfficeAsync:310` | قراءة/كتابة (`??= now`) | اكتمال الهوية+التأسيس+النشاط | `Legacy — Non-Authoritative` | البند `7` و`8` |
| `UserProfile.ApprovedAtUtc` | `UserProfile` (`user_profiles`) | `PostgreSqlProfileVerificationStatusReader.cs:39, 92, 112, 165, 216` | قراءة | احتياطي لـ `ReviewedAtUtc` في `ProfileVerificationStatusView` | الهوية الشخصية (`ReviewedAtUtc` من `VerificationRequest.DecidedAtUtc`) | البند `2` و`9` |
| `IndividualMerchantProfile.ApprovedAtUtc` | `IndividualMerchantProfile` (`individual_merchant_profiles`) | `CommercialVerificationCoordinator.cs:118` | كتابة | وقت اعتماد التاجر الفردي | المجال التجاري الفردي | البند `6` |
| `CompanyMerchantProfile.ApprovedAtUtc` | `CompanyMerchantProfile` (`company_merchant_profiles`) | `CommercialVerificationCoordinator.cs:222` | كتابة | وقت اعتماد الشركة التجارية | مجال المنشأة التجارية | البند `7` |
| `TransportOfficeProfile.ApprovedAtUtc` | `TransportOfficeProfile` (`transport_office_profiles`) | `TransportOfficeVerificationCoordinator.cs:153` | كتابة (`??=`) | وقت اعتماد تأسيس مكتب النقل | مجال شريك النقل/المنشأة | البند `7` و`8` |
| `TransportOfficeActivityLicenseVersion.ApprovedAtUtc` | `TransportOfficeActivityLicenseVersion` (`transport_office_activity_license_versions`) | `TransportOfficeVerificationCoordinator.cs:263` | كتابة | وقت اعتماد إصدار ترخيص النشاط | مجال ترخيص شريك النقل | البند `8` |

*(ملاحظة: `Mobile` و`AdminWeb` و`OfficeWeb` لا تقرأ `UserProfile.ApprovedAtUtc` مباشرة؛ بينما `ProfileVerificationStatusDto.reviewedAtUtc` يستقبل قيمة `ReviewedAtUtc` التي قد تأخذ `UserProfile.ApprovedAtUtc` احتياطياً من `PostgreSqlProfileVerificationStatusReader`.)*

- **الاختبارات القائمة المرتبطة بـ `ApprovedAtUtc` (للمراجعة المستقبلية دون تعديل أو تشغيل الآن):**
  - `PhaseC2CompanyMerchantPhase2Tests` (تبذر `CompanyMerchantProfile.ApprovedAtUtc` — يخص الكيان التجاري، لا `UserProfile`).
  - `AdministrationPhase6LiveVerificationIntegrationTests` و`AdministrationVerificationIntegrationTests` و`UserManagementEntityAndConfigurationTests` (تتحقق من التواريخ وإعدادات الكيانات).
  - `Phase4PromotionVersionsAndDriverGuardTests`, `TransportOfficeVerificationTests`, `PhaseDAdministrationAndFinalDriverTests` (تختبر مسارات الترقية التي تكتب `UserProfile.ApprovedAtUtc`؛ يجب التحقق مستقبلاً من عدم تغير تاريخ الهوية عند الاعتماد التخصصي اللاحق).
- **أثر قاعدة البيانات وEF Core:** **صفر تغيير بنيوي** — يبقى `approved_at_utc` (`timestamp with time zone`, `nullable: true`) في `user_profiles` دون حذف أو تعديل أو `Migration` أو نقل بيانات تاريخية.
- **ما لا يشمله القرار:** إنشاء حقل/آلية جديدة لتاريخ اعتماد الهوية (البند 2)؛ تواريخ البنود `3, 4, 6, 7, 8, 9`؛ حذف `UserProfile.ApprovedAtUtc` مستقبلاً؛ ومصير استدعاء `FinalDriverVerificationCoordinator` (**المسألة د** `DEC-EVO-02.4.D`).

---

### `DEC-EVO-02.4.D`: التقييم عند الطلب لأهلية السائق التشغيلية (`On-Demand Driver Operational Eligibility Evaluation`) *(الحالة: **`Approved`** — الخيار الرابع، 2026-12-03 — اعتماد معماري وتوثيقي فقط وليس إذناً بالتنفيذ)*

#### أولاً: القرار المعتمد (الخيار الرابع)
يُعتمد **التقييم عند الطلب (`On-Demand`) لأهلية السائق التشغيلية**، بحيث تُشتق نتيجة الأهلية مباشرةً من مصادر الحقيقة المملوكة للمجالات المسؤولة عن الهوية والرخصة والمركبة، بدلاً من الاعتماد على حالة مهنية مشتقة أو حقول عامة في `UserProfile`:
- **لا يتطلب هذا القرار:** إنشاء `Transactional Outbox`، أو إدخال `Domain Events` / `Integration Events` كآلية لازمة لتقييم الأهلية، أو إدخال `Message Broker` خارجي، أو توسيع نطاق `AD-040`، أو تخزين حالة أهلية السائق المشتقة في `UserProfile`.
- **نقطة التقييم الحالية:** تظل خدمة `DriverOperationalEligibilityService` نقطة التقييم الحالية التي ستُراجع وتُطوّر في مرحلة تنفيذ مجال السائق (البندان `3` و`5`)، مع مراعاة مصادر الحقيقة والسيناريوهات المعتمدة أدناه.

#### ثانياً: مصادر الحقيقة المعتمدة للتقييم
1. **الهوية الشخصية:**
   - `UserProfile.IsIdentityApproved` هو مصدر حقيقة اعتماد الهوية (`DEC-EVO-02.2`).
   - يُراعى وجود مرجع لقطة الهوية المعتمدة `ApprovedIdentitySnapshotId` عند الحاجة إلى التحقق من الاعتماد الرسمي.
   - لا يجوز اشتراط `UserProfile.VerificationStatus == "Verified"` أو الاعتماد على `VerifiedVersion` أو `ApprovedAtUtc` (`DEC-EVO-02.4.C1–C3`).
2. **رخصة القيادة:**
   - تعتمد الأهلية على حالة اعتماد رخصة القيادة في مجال السائق ومرجع لقطة الرخصة المعتمدة `ApprovedLicenseSnapshotId`، مع التحقق من الصلاحية الزمنية للرخصة (`LicenseExpiryDate`) عند كل تقييم؛ ولا يُستنتج اعتماد الرخصة من حالة عامة في `UserProfile`.
3. **المركبة:**
   - تعتمد الأهلية على حالة المركبة الفعلية في مجال المركبات (`TransportResources`)، مع مراعاة حالة الدمج والاعتماد والتفعيل والصلاحية وتاريخ انتهاء التسجيل عند انطباقه، واحترام سيناريو الملكية الشخصية أو التفويض الفردي المعتمد للسائق المستقل؛ ولا يجوز افتراض أن مركبة مملوكة لمنشأة أو مخصصة من أسطول شركة تُعامل تلقائياً كمركبة شخصية للسائق.
4. **سائق الشركة (`Company Driver`):**
   - لا يُعتبر اعتماد الهوية والرخصة وحدهما دليلاً على جاهزية سائق الشركة؛ فقبول علاقة الشركة والسائق وتخصيص مركبة من أسطول الشركة ينتميان إلى مجال السائق وعلاقة السائق بالشركة، وتُحسم تفاصيل تقييمه في البندين `3` و`5`.

#### ثالثاً: منع تخزين الحالة المهنية المشتقة في `UserProfile` وحدود التقييم
1. **منع التخزين في `UserProfile`:** لا يُضاف حقل مثل `IsDriverVerified` أو `IsDriverEligible` إلى `UserProfile`، ولا يُعاد استخدام `VerificationStatus` / `VerifiedVersion` / `ApprovedAtUtc`، ولا يُنشأ إصدار عام لأهلية السائق في `UserProfile`؛ مع عدم منع مجال السائق مستقبلاً من امتلاك حالات/سجلات مهنية خاصة به عند تصميمها واعتمادها في البند المختص، والتفريق بين نتيجة أهلية محسوبة عند الطلب وحالة مهنية محفوظة ذات دورة حياة.
2. **أهلية السائق المستقل (`Independent Driver`):** اعتماد الهوية الشخصية + اعتماد رخصة القيادة وصلاحيتها + وجود مركبة مستوفية للشروط مملوكة للسائق أو مفوضة إليه فردياً ومعتمدة ومفعلة وصالحة.
3. **جاهزية سائق الشركة (`Company Driver` — تحسم تفاصيلها في البندين 3 و5):** قبول متبادل لعلاقة الشركة والسائق + اعتماد الهوية والرخصة ← `Verified & Ready for Assignment` ← وبعد تخصيص مركبة معتمدة من أسطول الشركة ← `Trip Execution Ready`. ولا يُساوى بـ `Independent Driver` ولا يُشترط امتلاكه لمركبة شخصية.
4. **عدم حسم الحالة المحفوظة:** لا يحسم هذا القرار ما إذا كانت `Verified & Ready for Assignment` و`Trip Execution Ready` ستُمثَّل بحالات محفوظة أو تُشتق من العلاقات والموارد (يُترك للبند `3`).

#### رابعاً: الانتقال من الآلية الحالية وحماية التوافق والتوافق مع `AD-040`
- **ضوابط الانتقال التدريجي:** الاتجاه المستهدف هو عدم اعتماد تقييم أهلية السائق على `FinalDriverVerificationCoordinator` أو الحقول Legacy؛ **لكن لا يُحذف المنسق فوراً ولا تتوقف استدعاءاته أو كتاباته قبل حصر وتبديل جميع المستهلكين** (`DriverOperationalEligibilityService:40`، `VerificationPromotionCoordinator:180-186`، `DriverLicensePromotionCoordinator:134-149`، `VehiclePromotionCoordinator:235-250`، `VehicleCombinationCompatibilityCoordinator:104-109`، واختبارات `Phase4/PhaseD/PhaseE`) وتوفير البديل واختباره دون فترة انتقال معطلة ودون إعادة تفسير الحقول Legacy كمصادر حقيقة.
- **التوافق مع `AD-040` وبنية الأحداث:** يظل `AD-040` ضمن نطاقه المعتمد (`VerificationSubmissionBundle` وإشعارات `In-App`) دون توسيع، ودون `Outbox` جديد أو `Message Broker` أو `Domain/Integration Event` شرطاً لتحديث أهلية السائق، وباتساق كامل مع `AD-030` و`AD-047` و`DEC-EVO-02.4.A` و`C1/C2/C3`. وأي حاجة مستقبلية لتسليم أحداث موثوق أو حالة محفوظة تتطلب قراراً معمارياً مستقلاً.

#### خامساً: السيناريوهات الوظيفية الخمسة عشر المعتمدة
1. **اعتماد الهوية أخيراً:** الرخصة والمركبة مستوفيتان ← تُعتمد الهوية (`IsIdentityApproved = true`, `ApprovedIdentitySnapshotId`) ← يعكس التقييم عند الطلب الأهلية فوراً دون انتظار حدث أو `Outbox` أو استدعاء مباشر من مسار الهوية.
2. **اعتماد الرخصة أخيراً:** الهوية والمركبة مستوفيتان ← تُعتمد الرخصة (`IsDriverLicenseApproved = true`, `ApprovedLicenseSnapshotId`, صالحة زمنياً) ← يعكس التقييم عند الطلب النتيجة الجديدة فوراً.
3. **اعتماد المركبة أخيراً:** الهوية والرخصة مستوفيتان ← تُعتمد المركبة وتُفعَّل وتستوفي الشروط ← يعكس التقييم عند الطلب النتيجة الجديدة فوراً.
4. **عدم اكتمال اعتماد الهوية:** (`IsIdentityApproved == false` أو غياب المرجع الرسمي) ← لا يُعتبر السائق مؤهلاً.
5. **عدم اعتماد الرخصة:** (`IsDriverLicenseApproved == false`) ← لا يُعتبر السائق مؤهلاً للسياق الذي يتطلب رخصة معتمدة.
6. **انتهاء صلاحية الرخصة:** (`LicenseExpiryDate < todayUtc`) ← يعكس التقييم عند الطلب عدم الاستيفاء دون انتظار حدث منفصل لتحديث حالة محفوظة.
7. **انتهاء صلاحية تسجيل المركبة:** (`RegistrationExpiryDate < todayUtc`) ← يعكس التقييم عند الطلب عدم استيفاء شرط صلاحية المركبة.
8. **غياب المركبة المستوفية للشروط:** عدم وجود مركبة مدمجة أو مجموعة توافق معتمدة ومفعلة وصالحة ← لا تُمنح أهلية السائق المستقل.
9. **المركبة المفوضة فردياً:** تُراعى قواعد التفويض الفردي المعتمدة في مجالها، ولا تُعامل المركبة كمملوكة للسائق إذا لم تكن كذلك.
10. **مركبة أسطول الشركة:** لا تُعامل تلقائياً كمركبة شخصية للسائق المستقل.
11. **تكرار طلب التقييم:** القراءة المتكررة (`EvaluateEligibilityAsync`) عديمة الأثر الجانبي (`Read-Only`) ولا تنشئ حالة أو سجل اعتماد مكرر.
12. **تغير أحد المتطلبات بعد أهلية سابقة:** يعكس التقييم عند الطلب المصدر الحالي فوراً (انتهاء صلاحية، سحب اعتماد، إلخ).
13. **غياب `DriverProfile`:** لا يُعد غياب ملف السائق اعتماداً ناجحاً، وتُرجع نتيجة عدم استيفاء المتطلبات وفق قواعد المجال.
14. **`Customer` يكتسب قدرة السائق لاحقاً:** لا يُشترط `AccountType == UserAccountType.Driver`؛ لأن `AccountType` يعبر عن `PrimaryIntent` فقط وفق `AD-047`.
15. **`Company Driver`:** لا يُستنتج استيفاء متطلبات العمل لدى الشركة من أهلية السائق المستقل، وتُترك تفاصيله لشروط مجال السائق المعتمدة في البندين `3` و`5`.

#### سادساً: `DEC-EVO-02.4.D — Acceptance Criteria & Verification Checklist`
*(معايير تحقق مستقبلية بعد انتهاء التطوير في مجال السائق، دون اعتبار أي معيار منفذاً الآن):*

- [ ] **AC-02.4-D-01:** لا تعتمد أهلية الهوية على `UserProfile.VerificationStatus` — *طريقة التحقق:* مراجعة `DriverOperationalEligibilityService` واختبار وحدة/تكامل — *النتيجة المتوقعة والدليل:* إزالة شرط `profile.VerificationStatus == "Verified"` (`L40`).
- [ ] **AC-02.4-D-02:** تعتمد أهلية الهوية على `UserProfile.IsIdentityApproved` ومرجع الاعتماد الرسمي (`ApprovedIdentitySnapshotId`) عند الحاجة — *طريقة التحقق:* اختبار تقييم الأهلية لحالتي `true` و`false` — *النتيجة المتوقعة والدليل:* قراءة `IsIdentityApproved` و`ApprovedIdentitySnapshotId`.
- [ ] **AC-02.4-D-03:** لا يُستخدم `VerifiedVersion` أو `ApprovedAtUtc` كمصدر حقيقة للأهلية — *طريقة التحقق:* مراجعة الكود واختبارات الأهلية — *النتيجة المتوقعة والدليل:* عدم قراءة الحقلين في منطق الأهلية.
- [ ] **AC-02.4-D-04:** لا تُخزن الأهلية المهنية المشتقة في `UserProfile` — *طريقة التحقق:* فحص `UserProfile.cs` و`UserProfileConfiguration.cs` — *النتيجة المتوقعة والدليل:* عدم إضافة `IsDriverVerified` أو `IsDriverEligible`.
- [ ] **AC-02.4-D-05:** يمكن تقييم الأهلية بعد اعتماد الهوية أخيراً دون اعتماد على استدعاء منسق التقييم من مسار الهوية — *طريقة التحقق:* اختبار ترتيب (رخصة + مركبة ثم هوية) ثم استدعاء التقييم عند الطلب — *النتيجة المتوقعة والدليل:* `IsEligible == true` دون استدعاء `FinalDriverVerificationCoordinator` من مسار الهوية.
- [ ] **AC-02.4-D-06:** يمكن تقييم الأهلية بعد اعتماد الرخصة أخيراً — *طريقة التحقق:* اختبار ترتيب (هوية + مركبة ثم رخصة) — *النتيجة المتوقعة والدليل:* `IsEligible == true`.
- [ ] **AC-02.4-D-07:** يمكن تقييم الأهلية بعد اعتماد المركبة أخيراً — *طريقة التحقق:* اختبار ترتيب (هوية + رخصة ثم مركبة) — *النتيجة المتوقعة والدليل:* `IsEligible == true`.
- [ ] **AC-02.4-D-08:** تُؤخذ صلاحية الرخصة والمركبة الحالية في الحسبان عند كل تقييم — *طريقة التحقق:* اختبارات انتهاء `LicenseExpiryDate` و`RegistrationExpiryDate` (`PhaseD`, `PhaseE`) — *النتيجة المتوقعة والدليل:* تحول `IsEligible` إلى `false` فوراً دون انتظار حدث.
- [ ] **AC-02.4-D-09:** تُحترم قواعد ملكية المركبة والتفويض الفردي — *طريقة التحقق:* مراجعة واختبار `DriverVehicleVerificationStatusReader` في البند 3/4 — *النتيجة المتوقعة والدليل:* التحقق من الملكية أو التفويض الفردي المعتمد.
- [ ] **AC-02.4-D-10:** لا تُخلط مركبة الشركة بالمركبة الشخصية للسائق المستقل — *طريقة التحقق:* اختبار مركبة مملوكة لمنشأة في تقييم السائق المستقل — *النتيجة المتوقعة والدليل:* عدم احتسابها كمركبة شخصية للمستقل.
- [ ] **AC-02.4-D-11:** لا يُشترط `AccountType == Driver` لمنح أهلية اكتسبها المستخدم وفق قواعد مجال السائق — *طريقة التحقق:* اختبار `Customer` اكتسب رخصة ومركبة وفق `AD-047` — *النتيجة المتوقعة والدليل:* نجاح التقييم عند استيفاء المتطلبات.
- [ ] **AC-02.4-D-12:** لا تُعتبر نتيجة الأهلية عند الطلب بديلاً عن حالات جاهزية سائق الشركة التي لم تُصمم بعد — *طريقة التحقق:* مراجعة تصميم البندين 3 و5 — *النتيجة المتوقعة والدليل:* فصل مسار `Company Driver`.
- [ ] **AC-02.4-D-13:** لا يتطلب هذا القرار `Outbox` أو `Message Broker` أو توسيع `AD-040` — *طريقة التحقق:* مراجعة البنية والوثائق — *النتيجة المتوقعة والدليل:* عدم إنشاء Outbox/Broker أو تعديل `AD-040`.
- [ ] **AC-02.4-D-14:** لا تُوقف الكتابات أو الاستدعاءات القديمة قبل توفير البديل لجميع المستهلكين المعتمدين عليها — *طريقة التحقق:* مراجعة خطة الانتقال و`DEP-17` — *النتيجة المتوقعة والدليل:* إبقاء المنسق مؤقتاً حتى فك التبعيات.
- [ ] **AC-02.4-D-15:** لا يحدث تراجع في سلوك المستهلكين الحاليين خلال الانتقال — *طريقة التحقق:* تشغيل اختبارات `Phase4`, `PhaseB`, `PhaseC`, `PhaseD`, `PhaseE`, `DriverVerificationHttpIntegrationTests` بعد التنفيذ — *النتيجة المتوقعة والدليل:* نجاح جميع الاختبارات دون كسر.
- [ ] **AC-02.4-D-16:** تبقى تفاصيل الحالة المهنية المحفوظة ومراحل `Company Driver` ضمن بند تصميم مجال السائق — *طريقة التحقق:* مراجعة حدود البندين 3 و5 — *النتيجة المتوقعة والدليل:* عدم إضافتها افتراضياً إلى البند 2.

#### سابعاً: نقاط خارج النطاق والمؤجلة
- **خارج نطاق `DEC-EVO-02.4.D` (مؤجلة للبنود 3، 4، 5، 9):** تصميم جداول/كيانات مجال السائق؛ تصميم `DriverWorkMode` و`PartnerNetworkMembership` و`CompanyDriver` و`AssignedDriver`؛ تنفيذ `Verified & Ready for Assignment` و`Trip Execution Ready`؛ علاقات الشركات وتخصيص أسطولها؛ إضافة `Outbox`/`Events`/`Workers`؛ تعديل `DriverOperationalEligibilityService` أو `FinalDriverVerificationCoordinator` أو `DTOs/APIs/EF/Migrations/Tests`؛ وحذف حقول `Legacy`.

