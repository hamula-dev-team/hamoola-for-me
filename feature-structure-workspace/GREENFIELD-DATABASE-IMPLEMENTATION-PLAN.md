# GREENFIELD-DATABASE-IMPLEMENTATION-PLAN — الخطة الشاملة لمراجعة وتصحيح تصميم قاعدة البيانات الجديدة (`Greenfield`)

| الحقل | القيمة |
|---|---|
| **المستودع والفرع** | `hamula-dev-team/hamoola-for-me` · `planning/feature-cycle-cand001-cand002-adm001-20261210` |
| **المرجع الأساسي للجرد الفعلي** | [`HAMOOLA-DEV-ACTUAL-INVENTORY.md`](DATABASE-REVIEW/HAMOOLA-DEV-ACTUAL-INVENTORY.md) (`2026-12-11T12:53:28Z`, `77` جدولاً، `969` عموداً، `819` قيداً، `234` فهرساً) |
| **النطاق الوظيفي للدورة الحالية** | `CAND-001` · `CAND-002` · `FEAT-ADM-001` (ضمن بنية المشاريع الخمسة المعتمدة في `BACKEND-REBUILD-03`) |
| **الحالة الحالية** | **`Plan Created + GDB-00 Executed (Awaiting Owner Review before GDB-01)`** |
| **التاريخ** | `2026-12-11` |

---

## 1. الهدف والنطاق وقواعد `Greenfield`

### 1.1 الهدف
تنظيم مراجعة معمارية وبيانية صارمة، مخططاً بعد مخطط (`Schema by Schema`)، لبناء تصميم قاعدة البيانات المستهدفة **`Greenfield`** لنظام حمولة بصورة خالية من الديون التقنية والتعارضات والازدواجية التي رُصدت في الجرد الفعلي لقاعدة `hamoola_dev` ([`HAMOOLA-DEV-ACTUAL-INVENTORY.md`](DATABASE-REVIEW/HAMOOLA-DEV-ACTUAL-INVENTORY.md)).

### 1.2 النطاق
- **داخل النطاق المباشر:** جميع المتطلبات البيانية والقيود وحواجز التزامن والعقود العابرة للمخططات اللازمة لإغلاق الفيتشرات الثلاث المعتمدة: `CAND-001`، و`CAND-002`، و`FEAT-ADM-001` ضمن الموديولات الثلاثة المعمارية (`UserManagement`, `Identity`, `Administration`) عبر مخططاتها المستهدفة.
- **موضع المخططات والعناصر التاريخية:** مراجعة المخططات الخمسة القائمة في `hamoola_dev` (`identity`, `user_management`, `administration`, `transport_resources`, `public`) لتحديد ما يُعتمد بنسخته المصححة في `Greenfield`، وما يُعاد تشكيل حدوده (مثل `CommercialShipper` الموحد)، وما يُؤجّل لما بعد `V1` أو يُسقط من نطاق `Greenfield` الحالي (كمخلفات الموديولات المحذوفة من حل Backend في `BACKEND-REBUILD-02/03`).

### 1.3 القواعد الإلزامية (`Greenfield Guardrails`)
1. **منع وراثة التصميم القديم تلقائياً:** لا يُعتمد أي جدول أو عمود أو قيد أو فهرس من `hamoola_dev` لمجرد وجوده؛ كل عنصر في `Greenfield` يجب أن يثبت ضرورته بمتطلب وظيفي أو أمني أو معماري معتمد.
2. **حماية القاعدة القائمة والتشغيلية:** يُمنع منعاً باتاً تعديل `hamoola_dev`، أو تنفيذ `DDL`/`DML` أو `Migrations` عليها، أو حذف حاويتها أو حجمها (`hamoola-backend_hamoola_pgdata`)، أو تشغيل `docker compose down -v` / `prune`.
3. **حماية الكود والبيئة خلال التخطيط:** لا تُنشأ أي `Entities` أو `DbContexts` أو `Configurations` أو `Migrations` أو ملفات `SQL` أثناء مراحل التصميم `GDB-00..GDB-12` قبل اعتماد التصميم النهائي وإذن التنفيذ.
4. **عزل المخططات ومنع المفاتيح العابرة (`ADR-DB-06`):** يملك كل Business Module مخططه وجداوله المستقلة ولا يُسمح بأي `FOREIGN KEY` عابر للمخططات أو بمشاركة `DbContext`.
5. **ثبات القرارات المحسومة:** لا تُعاد مناقشة القرارات المعتمدة (`AD-*`, `IDENTITY-TAXONOMY-01`, `DESIGN-CLOSURE-01`, `G2-*`, `ADM-001-DEC-*`) إلا عند كشف تعارض فعلي مثبت يتطلب توضيح مالك المنتج.
6. **حفظ الحالة المحلية في Git:** الحفاظ على التغييرات المحلية و`stash@{0}` دون `reset` أو `clean` أو `checkout` أو `rebase`.

---

## 2. مصادر الحقيقة وترتيب الأولوية

عند أي تباين بين الوثائق أو الواقع، يُحكم بأولوية المصادر التالية من الأعلى إلى الأدنى:

| الأولوية | الفئة | المرجعيات الممثلة لها على الفرع | دورها في المراجعة |
|---:|---|---|---|
| **1** | **قرارات مالك المنتج الحاكمة والملحقة الحديثة** | `DESIGN-CLOSURE-01-APPROVED.md`، توضيح `IDENTITY-TAXONOMY-01 (2026-12-11)` و`AD-046/047/051..055` في `decisions/`، و`BACKEND-MODULE-BOUNDARIES-AND-OWNERSHIP.md` (`BACKEND-REBUILD-03`) | المرجع الأعلى الملزم لحدود الملكية والتصنيف والقنوات والقواعد الحاسمة |
| **2** | **المواصفات الوظيفية المعتمدة للفيتشرات الثلاث** | `CAND-001/الميزة.md` (`Q1.1–Q8.3`, `G2-01..10`)، `CAND-002/WORKING-ANALYSIS-G0-G2.md` (`G0–G2`)، و`features/ADMINISTRATION/FEAT-ADM-001/الميزة.md` (`ADM-001-DEC-01..20`) | المصدر المباشر لحالات الأعمال، القيود الزمنية، الأقفال، الصلاحيات، وسلوك الواجهات والخدمات |
| **3** | **السجلات المعمارية والتخصصية المعتمدة** | `architecture-decision-records.md`, `INDEX.md`, `trusted-devices-and-sessions-design.md`, `merchant-lifecycle-decisions.md`, `driver-lifecycle-decisions.md`, `transport-partner-decisions.md`, `identity-profile-and-document-decisions.md`, `backend-architecture-standard.md`, `FEATURE-CYCLE-IMPLEMENTATION-AND-FINAL-TESTS.md` | مرجع تكميلي لثوابت التخصصات والدورة العامة والاختبارات النهائية دون تجاوز أحدثية الأولوية (1) |
| **4** | **أدلة وخطط التنفيذ التقنية السابقة (`As-Is / Reference Only`)** | `HAMOOLA-DEV-ACTUAL-INVENTORY.md`، `LOCAL-DATABASE-INVENTORY.md`، `DATABASE-READINESS-AND-CHANGE-PROPOSALS-01.md`، `CAND-002/G3-CENTRAL-DATABASE-REVIEW.md`، `FEAT-ADM-001/DATABASE-IMPLEMENTATION-PLAN.md`، `CAND-001/{DATABASE-DESIGN.md, DB-02, DB-03-A, DB-03-B}`، والوثائق المختلطة في `docs/architecture/database/` | مراجع استكشافية لكشف الإرث والفجوات وتفاصيل التشغيل — لا تُعد اعتماداً تلقائياً لبنية `Greenfield` |
| **5** | **مقترحات التصميم المؤقتة الملغاة (`Superseded`)** | ملفات `CAND-001-DATABASE-DESIGN-NEW.md` وما تبعها من مقترحات `BACKEND-REBUILD-05` ووثائق `BACKEND-REBUILD-06` قبل قرار `Greenfield` المنظم هنا | مرجع تاريخي فقط (`Not Approved for Implementation`) |

---

## 3. القرارات المعمارية الثابتة (مغلقة ولا يُعاد فتحها)

تُعتمد الثوابت التالية قيوداً غير قابلة للتفاوض طوال `GDB-00` إلى `GDB-12`:

1. **بنية المشاريع الخمسة وحدود الموديولات (`BACKEND-REBUILD-03`):**
   - الأعمال تُحصر في ثلاثة `Business Modules` فقط: `Hamoola.UserManagement` (مالك `CAND-001` و`UserProfile` و`CommercialShipper`)، و`Hamoola.Identity` (مالك `CAND-002` والمكون المساند لـ `CAND-001` والمصادقة الفنية لـ `FEAT-ADM-001`)، و`Hamoola.Administration` (مالك `FEAT-ADM-001` والرقابة والتحقق).
   - `Hamoola.BuildingBlocks` للبنية التقنية وعقود التكامل المشتركة فقط (بلا Entities أو DbContext)، و`Hamoola.API` للاستضافة و`Composition Root` فقط.
2. **`PrimaryIntent` و`ClientChannel` (`AD-047`, `AD-051`, `IDENTITY-TAXONOMY-01`):**
   - `PrimaryIntent` (`UserProfile.AccountType`) يقبل حصراً: `Shipper`، `Driver`، `TransportPartner`، ويبقى ثابتاً بعد الإنشاء؛ ويسقط `ProfileType` نهائياً (`DEC-EVO-01.1`).
   - قنوات التسجيل العامة: `Mobile` (`Shipper`, `Driver`)، `WebPlatform` (`Shipper`)، `PartnerWeb` (`TransportPartner`). وتُمنع `AdminWeb` للتسجيل العام وتُسقط القنوات الملغاة (`CompanyWeb`, `OfficeWeb`, `WebPortal`).
3. **`CommercialShipper` الموحد والملكية المالية (`IDENTITY-TAXONOMY-01`, `AD-046`):**
   - نموذج تجاري موحد واحد (`CommercialShipper`) مرتبط بحساب `Shipper` للنشاط الفردي والمسجل معاً، ولا يُنشأ `IndividualCommercialProfile` أو `OrganizationProfile` تجارياً مستقلاً، ولا يمثل `PrimaryIntent` رابعاً.
   - `UserProfile` هو **المالك المالي الدائم** في المنصة (بيانات المنشأة القانونية للتعريف والتحقق والتشغيل فقط).
   - حد التمثيل `1` ممثل في `V1`، ويتنافى `CommercialShipper` مع `TransportPartner` في `V1`.
   - لا تُنشأ أي صفوف تخصصية (`CommercialShipper`, `DriverProfile`, `TransportPartner`, `UserProfileDraft`) عند التسجيل (`DEC-EVO-01.3`).
4. **نموذج `Driver` و`TransportPartner`:**
   - `Driver` هو `PrimaryIntent` الوحيد للسائق، و`IndependentDriver` / `FleetDriver` نمطا عمل متنافيان داخل المسار المهني للسائق دون تعديل `PrimaryIntent`.
   - `TransportPartner` يوحد مفاهيم المكتب والشركة (`AD-044`) ضمن كيانه التنظيمي دون تقسيم نشط لـ `TransportOfficeProfile`/`TransportCompanyProfile`.
5. **استقلالية حسابات الإدارة والمستخدمين الخارجيين (`FEAT-ADM-001`, `AD-052`, `AD-055`):**
   - حسابات وجلسات `AdminWeb` (`Admin Scope` في `admin_accounts`, `admin_sessions`, `admin_refresh_tokens`, `admin_bootstrap_state`, `administration.admin_employees`) معزولة كلياً عن `AspNetUsers` و`user_sessions` و`trusted_devices` للمستخدمين الخارجيين.
   - تظل الأدوار الخمسة (`SuperAdmin`, `Admin`, `Support`, `FinanceAdmin`, `VerificationReviewer`) وتخصصات المراجع الأربع (`Shipper`, `CommercialShipper`, `TransportPartner`, `Driver`) وحيدة لكل موظف مع `Default Deny` (`AD-048`) و`Single Active SuperAdmin`.
6. **الفصل الصارم للتسجيل عن الدخول (`G2-01`) والإنشاء الآمن لـ `UserProfile` (`DEC-EVO-01.4/6`):**
   - لا تصدر جلسة دخول أو `Tokens` من مسار إنهاء `CAND-001`؛ ينشأ `1` حساب دخول و`1` `UserProfile` فقط، ويُحظر إنشاء `UserProfile` تلقائياً في خدمات رفع الوثائق.

---

## 4. منهجية المراجعة الموحدة لكل `Schema`

تخضع كل مرحلة مراجعة مخطط (`GDB-01` إلى `GDB-05`) للخطوات القياسية الست التالية بالترتيب:

1. **مطابقة الجرد الفعلي (`Inventory Baseline Slice`):** قراءة جداول وأعمدة وقيود وفهارس ومحفزات ودوال المخطط كما وردت في [`HAMOOLA-DEV-ACTUAL-INVENTORY.md`](DATABASE-REVIEW/HAMOOLA-DEV-ACTUAL-INVENTORY.md).
2. **التتبع الوظيفي العكسي (`Feature & Decision Mapping`):** ربط كل جدول وعمود بقرار أو متطلب محدد (`CAND-001`, `CAND-002`, `FEAT-ADM-001`, أو خارج نطاق `V1`).
3. **تدقيق العيوب والتكرار والتعارضات (`Defect, Redundancy & Conflict Audit`):** رصد الأعمدة المفقودة (مثل `provider_message_id` في `otp_send_logs` أو `previous_registration_binding_id`)، القيود الناقصة (مثل تفرد الهاتف)، الأنواع المبهمة (`int` بدون `CHECK`)، الجداول الزائدة (`AspNetRoles`، تقسيمات التاجر والنقل القديمة)، وفجوات الـ `Nullability`.
4. **التصنيف النهائي لكل عنصر (`Greenfield Classification`):**
   - `Keep / Correct` — مطلوب في نطاق الفيتشرات الثلاث ويُصحح تصميمه في `Greenfield`.
   - `Refactor / Consolidate` — مطلوب مفاهيمياً بموجب قرار أحدث (مثل دمج المكتب والشركة أو التاجر تحت `CommercialShipper`).
   - `Defer Post-V1` — خارج نطاق `CAND-001/002/ADM-001` الحالي ويؤجل لميزته (مثل `KYC`, المركبات).
   - `Drop from Greenfield` — متروك بسبب حذف موديوله أو إلغاء مفهومه (`ProfileType`, أو جداول مكررة زائدة).
5. **تسجيل العيوب والمسائل (`Defect & Open Issue Logging`):** ترحيل كل تعارض إلى سجل العيوب الموحد (`DEF-*`) وسجل المسائل المفتوحة.
6. **بوابة اعتماد المخطط (`Stage Gate Sign-Off`):** عرض التقرير التفصيلي للمراجعة والاعتماد قبل الانتقال إلى المخطط التالي.

---

## 5. نطاق المراجعة المستقلة للمخططات والتكامل والبنود المتتبعة

### 5.1 المخططات الخمسة وموضوعات مراجعتها
- **`identity` (`GDB-01`):** أكبر مخطط حرج (`25` جدولاً في الجرد) لاشتراكه في `CAND-001` و`CAND-002` و`FEAT-ADM-001`: مراجعة فصل حساب المستخدم (`AspNetUsers` vs نموذج مستخدم نظيف) وتفرد رقم الهاتف؛ توحيد/تمييز `otp_challenges` و`otp_send_logs` (ونقص `provider_message_id` لـ `DCL-C1-02`) و`phone_lockouts` و`verification_proofs` و`provisioning_requests`؛ مراجعة حزمة `CAND-002` (`user_sessions`, `refresh_tokens`, `trusted_devices`, `device_verification_challenges`, `device_otp_send_logs`, `restricted_access_records`, `password_recoveries`, `password_recovery_send_logs`) وحقول الاسترداد ذات النافذة الزمنية (`2m`)؛ مراجعة حزمة `FEAT-ADM-001` (`admin_accounts`, `admin_bootstrap_state`, `admin_sessions`, `admin_refresh_tokens`) والـ `9` دوال `SECURITY DEFINER`؛ ومصير جداول `AspNetRoles/AspNetUserRoles/...` الست الفارغة.
- **`user_management` (`GDB-02`):** مراجعة جداول التسجيل (`registration_processes` وغياب `previous_registration_binding_id` و`last_activity_at_utc` و`CHECK` القناة، و`registration_operations` ومعضلة `NOT NULL` عند المسح النهائي ونوع `idempotency_key`)؛ مراجعة `user_profiles` (تطهيره من أي اقتران تخصصي في `V1` أم إبقاء نواة `KYC`)؛ تثبيت حدود `CommercialShipper` الموحد بدلاً من `individual_merchant_profiles`/`company_merchant_profiles`/`authorized_representatives`؛ وتصنيف جداول `KYC` والمستندات والكتالوجات ومخلفات `DriverManagement` و`TransportPartnerManagement` (الـ `28` جدولاً الإضافية).
- **`administration` (`GDB-03`):** مراجعة جدولي `FEAT-ADM-001` (`admin_employees` مع قيد `SuperAdmin` الوحيد والتخصصات الأربع، و`admin_audit_logs` بالزوج `(performed_by_user_id, performed_by_role)`)؛ كشف تعارض `verification_cases` (`ck_verification_cases_valid_account_type` ذي القيم الست القديمة) وغموض `system_settings`؛ وتحديد ما يُدرج في `V1` مقابل مراجعة التحقق والمركبات المؤجلة.
- **`transport_resources` (`GDB-04`):** مراجعة الجداول الثمانية (`vehicles`, `vehicle_combinations`, `vehicle_drafts`, `vehicle_documents`, `vehicle_verification_snapshots`, `vehicle_snapshot_documents`, `vehicle_verification_requests`, `__EFMigrationsHistory`) أمام قرار حذف مشروع `TransportResources` من الحل في `BACKEND-REBUILD-03` — تحديد بقائها خارج نطاق `Greenfield` الحالي أو تأجيلها.
- **`public` والمستوى العام (`GDB-05`):** مراجعة `btree_gist` (ومتى يلزم إن لم تكن جداول استبعاد زمنية نشطة في `V1`)، أدوار الخادم (`postgres`, `adm001_*`), الصلاحيات، وسياسات الـ `search_path` والأمان.
- **التكامل بين المخططات (`GDB-06`):** تدقيق جميع الارتباطات المنطقية (`UUID` عبر `BuildingBlocks/Contracts`)، التأكد من صفر `Cross-Schema FKs`، فحص تسلسل استهلاك `VerificationProof` + `ProvisionAsync` + `CompleteAsync`، آليات القفل المشترك `pg_advisory_xact_lock` على مستوى الهاتف والعملية و`Bootstrap`، وتكامل `Identity` و`Administration` لـ `FEAT-ADM-001`.

### 5.2 أبرز البنود المكتشفة في الجرد والملزمة بالتتبع (`From HAMOOLA-DEV-ACTUAL-INVENTORY.md §10–§12`)
جميعها مرصودة ومفهرسة بالمعرفات `DEF-001` إلى `DEF-018` في [`GDB-00-INITIAL-DEFECT-REGISTER.md`](DATABASE-REVIEW/GREENFIELD/GDB-00-INITIAL-DEFECT-REGISTER.md)، وتشمل تحديداً:
- غياب فهرس/قيد `UNIQUE` على `identity."AspNetUsers"."PhoneNumber"`.
- نقص `previous_registration_binding_id` و`last_activity_at_utc` و`CHECK` القناة في `registration_processes`.
- قيد `NOT NULL` على حقول التشفير/الصلاحية/الرمز في `registration_operations` مقابل متطلب مسح البيانات النهائي، وحصرية `uuid` في `idempotency_key`.
- غياب `provider_message_id` و`registration_binding_id` في `identity.otp_send_logs` مقابل متطلب الاستعلام في `DCL-C1-02` (مقارنة بـ `device_otp_send_logs`).
- رقمية `identity.otp_challenges.state` و`"AspNetUsers".account_status` بدون `CHECK` صريح لتوضيح القيم، وغياب الفهرس الفريد الجزئي للتحدي النشط.
- حسم دور `identity.phone_lockouts` مقابل قفل التحدي بعد 5 محاولات (`Q3.4`).
- تكامل `device_id` و`encrypted_initial_device_secret` بين `CAND-001` و`CAND-002` (`2026-12-10` vs `G2-01`).
- قابلية `NULL` في `identity.user_sessions` (`max_session_expires_at_utc`, `trusted_device_id`) مقابل `DCL-C2-03`.
- حسم بقاء أو إسقاط جداول `AspNetRoles/AspNetUserRoles/AspNetUserClaims/...` و`identity.users` نظيف vs `AspNetUsers`.
- تعارض قيد `administration.verification_cases` الستي مع `AD-051`، وغياب وصف `administration.system_settings`.
- بقاء تقسيم `individual_merchant_profiles`/`company_merchant_profiles` و`transport_office_*`/`transport_company_*` مقابل توحيد `CommercialShipper` و`TransportPartner`، وبقاء جداول موديولات محذوفة (`transport_resources`, `driver_*`, `transport_*`).
- تقسيم ملكية الجداول بين `postgres` و`adm001_schema_owner` وأدوار التشغيل في `FEAT-ADM-001`.
- تغطية متطلب إخفاء/أو مسار حفظ الشروط `TermsVersion = "2026.1"` (`DCL-C1-01`).

---

## 6. مراحل العمل (`GDB-00` إلى `GDB-12`) والمخرجات المستهدفة

> **قاعدة إنشاء الملفات:** لا تُنشأ ملفات فارغة استباقاً؛ يُنشأ كل ملف تقرير تحت `feature-structure-workspace/DATABASE-REVIEW/GREENFIELD/` عند بدء مرحلته الفعلية فقط.

| المرحلة | الاسم والنطاق | المخرجات المطلوبة عند تنفيذها | بوابة الانتقال / الحالة |
|---|---|---|---|
| **`GDB-00`** | تثبيت مصادر الحقيقة، إنشاء سجل المراجعة الرئيسي ومصفوفة التتبع وسجل الأخطاء الأولي | `GDB-00-MASTER-REVIEW-REGISTER.md`<br>`GDB-00-SOURCE-TRACEABILITY-MATRIX.md`<br>`GDB-00-INITIAL-DEFECT-REGISTER.md` | **منفذة حالياً — تتوقف قبل `GDB-01` لحين المراجعة** |
| **`GDB-01`** | المراجعة التفصيلية لمخطط `identity` | `GDB-01-IDENTITY-SCHEMA-REVIEW.md` (+ تحديث سجل العيوب) | بانتظار اعتماد `GDB-00` |
| **`GDB-02`** | المراجعة التفصيلية لمخطط `user_management` وحدود `CommercialShipper` | `GDB-02-USER-MANAGEMENT-SCHEMA-REVIEW.md` (+ تحديث سجل العيوب) | بعد اعتماد `GDB-01` |
| **`GDB-03`** | المراجعة التفصيلية لمخطط `administration` | `GDB-03-ADMINISTRATION-SCHEMA-REVIEW.md` (+ تحديث سجل العيوب) | بعد اعتماد `GDB-02` |
| **`GDB-04`** | المراجعة التفصيلية لمخطط `transport_resources` ومصيره في `V1` | `GDB-04-TRANSPORT-RESOURCES-REVIEW.md` | بعد اعتماد `GDB-03` |
| **`GDB-05`** | مراجعة مخطط `public` والامتدادات والصلاحيات والأدوار على مستوى الخادم | `GDB-05-PUBLIC-AND-SECURITY-REVIEW.md` | بعد اعتماد `GDB-04` |
| **`GDB-06`** | مراجعة التكامل والعقود العابرة للمخططات والأقفال والمعاملات | `GDB-06-CROSS-SCHEMA-INTEGRATION-REVIEW.md` | بعد اعتماد `GDB-05` |
| **`GDB-07`** | إغلاق سجل الأخطاء والتعارضات وحسم جميع القرارات المفتوحة مع مالك المنتج | `GDB-07-OPEN-DECISIONS-AND-DEFECT-CLOSURE.md` | بعد اعتماد `GDB-06` |
| **`GDB-08`** | التصميم المنطقي الشامل لقاعدة `Greenfield` (`Logical Model & ERD`) | `GDB-08-GREENFIELD-LOGICAL-DESIGN.md` | بعد إغلاق قرارات `GDB-07` |
| **`GDB-09`** | التصميم الفيزيائي الكامل لقاعدة `Greenfield` (`PostgreSQL DDL Spec` كوثيقة، القيود، الفهارس، الدوال، الصلاحيات) | `GDB-09-GREENFIELD-PHYSICAL-DESIGN.md` | بعد اعتماد `GDB-08` |
| **`GDB-10`** | مواءمة `Entities`, `DbContexts`, استراتيجية `Migrations`, وبيانات `Seed` المستهدفة | `GDB-10-ENTITY-DBCONTEXT-AND-SEED-PLAN.md` | بعد اعتماد `GDB-09` |
| **`GDB-11`** | خطة الاختبارات المعتمدة لقاعدة `Greenfield` (تكامل PostgreSQL، القيود، التزامن، الأمن) | `GDB-11-GREENFIELD-DB-TEST-PLAN.md` | بعد اعتماد `GDB-10` |
| **`GDB-12`** | المراجعة النهائية الشاملة وجاهزية الاعتماد قبل بدء كتابة الكود | `GDB-12-FINAL-GREENFIELD-READINESS-SIGNOFF.md` | بوابة الإذن بالتنفيذ الفعلي |

---

## 7. معايير قبول التصميم النهائي لقاعدة `Greenfield`

لا يُعتمد التصميم النهائي في `GDB-12` إلا بتحقق جميع المعايير التالية:
1. تتبع كل جدول وعمود وقيد وفهرس ودالة إلى متطلب أو قرار معتمد في أولوية (1)–(3) دون عناصر يتيمة أو تخمينية.
2. خلو المخطط النهائي من أي تعارض لم يُغلق مع سجل `DEF-*` ومصفوفة المصادر.
3. تحقق عزل المخططات الصارم: `0` `Cross-Schema FKs`، ووضوح ملكية كل جدول ضمن `Identity` أو `UserManagement` أو `Administration`.
4. توافق كامل مع ثوابت `PrimaryIntent`، `CommercialShipper` الموحد، استقلالية حسابات الإدارة، وفصل التسجيل عن الدخول.
5. توثيق كل قيود التفرد والأقفال (`pg_advisory_xact_lock`) ومعاملات التزامن بصورة قابلة للاختبار على PostgreSQL الحقيقي وفق `FEATURE-CYCLE-IMPLEMENTATION-AND-FINAL-TESTS.md`.
6. عدم احتواء التصميم على `AspNet*` زائدة أو أعمدة إرثية مهجورة (`profile_type`, إلخ) غير مبررة في `V1`.

---

## 8. تعليمات التنفيذ والتسليم

1. **العمل التدريجي المقيد بالبوابات:** لا تبدأ أي مرحلة `GDB-(k+1)` قبل استعراض مخرجات `GDB-k` واعتمادها من مالك المنتج.
2. **حفظ نقاء التسليمات:** عند رفع وثائق أي مرحلة إلى `planning/feature-cycle-cand001-cand002-adm001-20261210`، يُرفع فقط ما يخص المرحلة ضمن Commit منفصل ودون دمج إلى `main`، مع إبقاء التغييرات المحلية الأخرى والـ `stash` و`hamoola_dev` دون مساس.
3. **التزامن الصادق:** كل وثيقة تميز بوضوح بين `Approved` و`Needs Decision` و`Gap/Defect` ولا تنسب أي اقتراح هندسي إلى اعتماد رسمي قبل الموافقة الصريحة.
