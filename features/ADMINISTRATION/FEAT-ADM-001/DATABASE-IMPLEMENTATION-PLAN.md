# خطة تصميم قاعدة بيانات حسابات الإدارة — FEAT-ADM-001

**الحالة:** Approved Target Design — Implementation Pending  
**الموديول المالك لسجل الموظف:** `Administration`  
**الموديول المالك لحساب الدخول والجلسة:** `Identity`  
**قاعدة البيانات:** PostgreSQL واحدة، بمخططي `identity` و`administration`

> وثيقة تصميم فقط. لا تنشئ أو تطبق أي Migration ولا تعدل قاعدة البيانات الحالية.

## 1. المبادئ والحدود

- حسابات الإدارة مستقلة عن `AspNetUsers` وجداول جلسات المستخدمين العاديين.
- لا ينشأ ملف شخصي تفصيلي للموظف ولا جدول صلاحيات فردية ولا جدول مستقل لإسناد الأدوار.
- `Administration` مصدر الحقيقة للدور والتخصص وحالة الموظف؛ دور واحد لكل موظف وتخصص واحد فقط عند `VerificationReviewer`.
- خمسة جداول فقط هي كامل نطاق بيانات الميزة.
- أي غياب أو تعطيل أو عدم اتساق في الحساب أو الموظف أو الدور أو الجلسة أو التكامل يؤدي إلى الرفض (`Fail-Closed`).

## 2. الجداول الخمسة المعتمدة

| # | الجدول | المالك | الغرض |
|---:|---|---|---|
| 1 | `identity.admin_accounts` | Identity | حساب الدخول الإداري وبيانات الاعتماد والقفل |
| 2 | `identity.admin_bootstrap_state` | Identity | حالة Bootstrap أحادية الصف ومنع إعادة التهيئة |
| 3 | `identity.admin_sessions` | Identity | الجلسات الإدارية وHash سر Cookie وأوقات الانتهاء والإبطال |
| 4 | `identity.admin_refresh_tokens` | Identity | رموز التحديث أحادية الاستخدام وعائلاتها |
| 5 | `administration.admin_employees` | Administration | سجل الموظف الأدنى ودوره وتخصصه وحالة تفعيله |

**إلغاء التصميم السابق:** لا ينشأ `administration.admin_employee_role_assignments`؛ تحفظ حقول الدور والتخصص مباشرة في `admin_employees`. لا ينشأ جدول سادس أو `admin_role_permissions`.

## 3. الأعمدة والقيود

### 3.1 `identity.admin_accounts`

- `id uuid PRIMARY KEY`
- `email varchar(256) NOT NULL` و`normalized_email varchar(256) NOT NULL`
- `password_hash text NOT NULL` — ناتج Password Hasher فقط.
- `security_stamp varchar(64) NOT NULL` و`concurrency_stamp varchar(64) NOT NULL`
- `is_enabled boolean NOT NULL DEFAULT true`
- `failed_login_count integer NOT NULL DEFAULT 0`
- `lockout_end_utc timestamptz NULL`
- `password_updated_at_utc`, `created_at_utc`, `updated_at_utc` من نوع `timestamptz NOT NULL`.

قيود: `UNIQUE(normalized_email)`، بريد غير فارغ، `failed_login_count >= 0`. لا FK إلى `AspNetUsers`.

### 3.2 `identity.admin_bootstrap_state`

- `id smallint PRIMARY KEY CHECK (id = 1)`
- `is_completed boolean NOT NULL DEFAULT false`
- `bootstrap_admin_account_id uuid NULL` — FK داخلي إلى `admin_accounts(id)` مع `ON DELETE RESTRICT`.
- `completed_at_utc timestamptz NULL`.

قيد اتساق بين حالة الإكمال والحساب والتوقيت. لا يعاد فتح Bootstrap تلقائياً عند التعطيل أو الحذف.

### 3.3 `identity.admin_sessions`

- `id uuid PRIMARY KEY`, `admin_account_id uuid NOT NULL` FK إلى `admin_accounts`.
- `session_token_hash bytea NULL` — Hash السر فقط.
- `is_active boolean NOT NULL`.
- `created_at_utc`, `last_activity_at_utc`, `idle_expires_at_utc`, `absolute_expires_at_utc` من نوع `timestamptz NOT NULL`.
- `revoked_at_utc timestamptz NULL`, `revoke_reason_code varchar(64) NULL`.

قيود وفهارس:
- فهرس فريد جزئي على `admin_account_id WHERE is_active = TRUE` لجلسة نشطة واحدة.
- قيد يضمن وجود Hash للجلسة الفعالة وعدم احتفاظ الجلسة غير الفعالة به.
- فهارس مساعدة على الحساب ومواعيد الانتهاء.
- لا IP ولا User-Agent ولا Device Fingerprint.

Cookie تحمل معرف الجلسة وسراً عشوائياً مستقلاً عالي الإنتروبيا بطول 256-bit. خصائصها `HttpOnly` و`Secure`. لا تحفظ البريد أو كلمة المرور.

### 3.4 `identity.admin_refresh_tokens`

- `id uuid PRIMARY KEY`, `session_id uuid NOT NULL` FK إلى `admin_sessions`.
- `token_hash bytea NOT NULL UNIQUE`, `token_family_id uuid NOT NULL`, `parent_token_id uuid NULL`.
- `created_at_utc`, `expires_at_utc`، و`used_at_utc`, `revoked_at_utc` من نوع `timestamptz` وفق قابلية NULL.

فهارس على `session_id`, `token_family_id`, `expires_at_utc`. الرمز أحادي الاستخدام مع تدوير؛ إعادة استخدام رمز مستبدل تبطل العائلة والجلسة المرتبطة.

### 3.5 `administration.admin_employees`

- `admin_account_id uuid PRIMARY KEY` — مرجع منطقي إلى حساب Identity دون FK عابر للمخطط.
- `is_active boolean NOT NULL DEFAULT true`
- `role_name varchar(40) NOT NULL`
- `reviewer_specialization varchar(60) NULL`
- حقول الإنشاء والتحديث: `created_at_utc`, `created_by_admin_account_id`, `updated_at_utc`, `updated_by_admin_account_id`.
- حقول التعطيل: `deactivated_at_utc`, `deactivated_by_admin_account_id`, `deactivation_reason`.

قيود: الدور محصور في `SuperAdmin`, `VerificationReviewer`, `Admin`, `Support`, `FinanceAdmin`. تخصص المراجع إلزامي من القيم الأربع المعتمدة عند دور `VerificationReviewer` وNULL لبقية الأدوار. قيد اتساق التفعيل والتعطيل. فهرس فريد جزئي يضمن وجود SuperAdmin فعال واحد على الأكثر. لا جدول إسنادات منفصل ولا صلاحيات فردية.

## 4. سياسة المصادقة والجلسات

- جلسة نشطة واحدة لكل حساب إداري.
- 30 دقيقة خمول و8 ساعات حداً أقصى مطلقاً من إنشاء الجلسة؛ ينتهي الأسبق.
- إغلاق المتصفح لا يلغي الجلسة؛ الاستئناف مسموح فقط ما دامت صالحة.
- لا يعاد إحياء جلسة منتهية أو ملغاة.
- النشاط المؤهل تفاعل فعلي من واجهة AdminWeb؛ لا تحتسب طلبات الخلفية أو فحص الجلسة. لا يمدد النشاط حد الثماني ساعات.
- الدخول من الجلسة الحالية الصالحة لا ينشئ جلسة أخرى؛ الدخول من متصفح/جهاز آخر يستبدل السابقة ذرياً بعد التحقق.
- خمس محاولات فاشلة تؤدي إلى قفل 15 دقيقة. يلزم Rate Limiting؛ القيم التشغيلية تضبط عند التنفيذ.
- رسائل دخول عامة لا تكشف وجود البريد أو حالة الحساب/الموظف.
- لا «تذكرني»، ولا حفظ تلقائي للبريد أو كلمة المرور.

## 5. PostgreSQL routines

تُنفذ الكتابة الحساسة عبر routines محددة لا عبر DML مباشر من الخدمات. جميع routines تستخدم `SECURITY DEFINER` مع `SET search_path = pg_catalog` وتأهيل أسماء المخططات والجداول، ومنع SQL الديناميكي. تسحب `EXECUTE` من `PUBLIC` وتمنح فقط للأدوار اللازمة.

العقود المطلوبة، وأسماؤها هنا وصفية وليست أسماء تنفيذية ملزمة:
1. **Bootstrap:** قفل حالة Bootstrap والتحقق من عدم إكمالها، ثم إنشاء الحساب وسجل الموظف وإغلاق الحالة في معاملة واحدة.
2. **Create employee:** إنشاء حساب Identity وسجل Administration والدور/التخصص في معاملة واحدة مع تحقق التفرد والقيم.
3. **Credential lookup:** إرجاع حقول التحقق اللازمة فقط: account id وpassword hash وsecurity/concurrency stamps وحالة التفعيل والقفل.
4. **Complete login / replace session:** إعادة التحقق من concurrency stamp بعد Password Hasher، ثم التحقق من حالة الحساب والموظف والدور وإنشاء/استبدال الجلسة ذرياً.
5. **Validate session:** التحقق من session id وHash السر وحالة الحساب والموظف والدور ومواعيد الخمول/الحد المطلق وsecurity stamp.
6. **Record qualified activity:** تحديث آخر نشاط وانتهاء الخمول فقط لإشارة نشاط مؤهلة وموثوقة، دون تجاوز absolute expiry.
7. **Rotate refresh token:** استهلاك أحادي وإصدار بديل؛ وعند إعادة الاستخدام إبطال عائلة الرموز والجلسة.
8. **Revoke sessions:** إبطال الجلسة ورموزها عند Logout أو تعطيل الموظف أو تغيير الدور أو كلمة المرور.
9. **Update employee / protect last SuperAdmin:** قفل حوكمة موحد وفحص العدد قبل/بعد التغيير، وحماية آخر SuperAdmin والتحقق من عدم وجود قضية/حجز نشط قبل تغيير تخصص المراجع.

## 6. حماية آخر SuperAdmin

كل عملية تعطيل أو تغيير دور أو إجراء يؤثر على SuperAdmin تستخدم قفل حوكمة موحداً على مستوى PostgreSQL داخل المعاملة، ثم تتحقق من:
1. عدد SuperAdmin الفعالين قبل العملية وبعد أثرها المتوقع.
2. عدم إنشاء SuperAdmin ثانٍ خارج Bootstrap.
3. عدم تنفيذ تغيير يجعل عدد SuperAdmin الفعالين صفراً.

الفهرس الجزئي يضمن «واحداً على الأكثر»، والقفل والمعاملة يضمنان عدم فقد آخر مدير أعلى. لا تكفي فحوصات التطبيق المنفصلة.

## 7. هويات PostgreSQL والصلاحيات

| الدور | LOGIN | الصلاحية |
|---|---:|---|
| `adm001_schema_owner` | NOLOGIN | مالك المخططات والجداول والقيود والفهارس |
| `adm001_routine_owner` | NOLOGIN | مالك routines وأقل صلاحيات DML لازمة على الجداول الخمسة |
| `app_runtime` | LOGIN | قراءة محدودة فقط؛ بلا DML على جداول الميزة |
| `adm001_coordinator` | LOGIN | EXECUTE على routines المحددة فقط؛ بلا DML مباشر |
| هوية Migrations | منفصلة | تستخدم وقت النشر فقط ولا تستخدمها الخدمات |

ضوابط `SECURITY DEFINER`: `search_path=pg_catalog`، تأهيل كل أسماء الكائنات، منع SQL ديناميكي، `REVOKE EXECUTE FROM PUBLIC`، وضبط default privileges. يجب حصر اعتماد `adm001_coordinator` في مكوّن المنسق المخصص؛ لا تستطيع قاعدة البيانات إثبات أن كل استدعاء جاء من ذلك المكوّن إذا شاركت مكونات أخرى بيانات اعتماده.

## 8. حدود المعاملة وترتيب النشر

قاعدة البيانات PostgreSQL واحدة؛ لذلك ينفذ منسق ADM-001 العمليات التي تتطلب اتساق حساب Identity وسجل موظف Administration داخل معاملة واحدة. هذا استثناء محدد من `AD-014` و`AD-030` وموثق في `AD-055`. لا توجد Distributed Transaction ولا تعميم على بقية الموديولات، ولا يستبدل ذلك Outbox.

ترتيب النشر المستهدف:
1. إنشاء الأدوار وملكية المخططات والصلاحيات الأساسية.
2. إنشاء جداول Identity الأربعة وقيودها وفهارسها.
3. إنشاء جدول Administration الوحيد وقيوده وفهارسه.
4. إنشاء routines وامتيازاتها بعد وجود الجداول.
5. التحقق من grants وdefault privileges وSECURITY DEFINER وsearch_path.
6. نشر مكوّن المنسق وخدمات Identity/Administration بعد جاهزية routines.
7. تنفيذ Bootstrap التشغيلي الأول مرة واحدة بواسطة المسؤول التقني عبر إجراء نشر محمي.

لا تنشأ Migration الآن؛ تفاصيل ترتيب Migrations التنفيذية تثبت في حزمة التنفيذ بعد اعتمادها.

## 9. ما لم يعتمد ضمن هذه الخطة

لا جدول صلاحيات فردية، لا جدول إسنادات منفصل، لا MFA إضافي ضمن هذه الميزة، لا مدة احتفاظ رقمية للجلسات والرموز المنتهية، ولا مسار استرداد يعيد فتح Bootstrap تلقائياً. تضبط قيم Rate Limiting التشغيلية وآلية إشارة النشاط في التصميم التنفيذي مع الحفاظ على القرارات الوظيفية.

## 10. حالة التحقق

لم تنفذ هذه الحزمة كوداً أو Migrations أو عمليات قاعدة بيانات أو اختبارات. يظل التصميم `Approved Target Design — Implementation Pending`. الاختبارات الكاملة تنفذ بعد اكتمال تطوير الميزة.
