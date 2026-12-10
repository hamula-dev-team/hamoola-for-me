# خطة تصميم قاعدة بيانات حسابات الإدارة — FEAT-ADM-001

**الحالة:** التصميم معتمد؛ ترحيلا SQL-first مطبقان على `hamoola_dev` محلياً؛ routines وخدمات الميزة والاختبارات Pending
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
- `session_token_hash bytea NULL` — Hash SHA-256 لسر الجلسة فقط؛ طوله 32 بايت. لا يخزن السر الأصلي.
- `is_active boolean NOT NULL`.
- `created_at_utc`, `last_activity_at_utc`, `idle_expires_at_utc`, `absolute_expires_at_utc` من نوع `timestamptz NOT NULL`.
- `ended_at_utc timestamptz NULL`, `end_reason_code varchar(40) NULL`.

قيود وفهارس:
- فهرس فريد جزئي على `admin_account_id WHERE is_active = TRUE` لجلسة نشطة واحدة.
- قيد يفرض أن `session_token_hash` إما NULL أو بطول 32 بايت، مع فهرس فريد جزئي عليه عندما لا يكون NULL.
- الجلسة الفعالة يجب أن تملك Hash بطول 32 بايت، وأن يكون `ended_at_utc` و`end_reason_code` فيها NULL.
- الجلسة غير الفعالة يجب ألا تملك Hash، ويجب أن يكون `ended_at_utc` و`end_reason_code` موجودين؛ ويكون السبب إحدى القيم الخمس المحددة أدناه.
- `last_activity_at_utc >= created_at_utc`، و`absolute_expires_at_utc = created_at_utc + INTERVAL '8 hours'`، و`idle_expires_at_utc = LEAST(last_activity_at_utc + INTERVAL '30 minutes', absolute_expires_at_utc)`، و`ended_at_utc >= created_at_utc` عند وجوده.
- فهارس مساعدة على الحساب ومواعيد الانتهاء.
- لا IP ولا User-Agent ولا Device Fingerprint.

وفق `ADM-001-DEC-24`، القيم المسموحة لـ `end_reason_code` هي `IdleTimeout`, `AbsoluteMaxCapReached`, `ReplacedByNewLogin`, `UserLogout`, و`AdminRevoked` فقط. يحمل `AdminRevoked` معنى الإنهاء القسري من النظام أو الإدارة، وليس بالضرورة إجراءً يدويًا؛ ويستخدم عند تعطيل الموظف أو تغيير دوره أو كلمة مروره أو اكتشاف إعادة استخدام Refresh Token. لا تضاف رموز أخرى.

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
| `adm001_schema_owner` | NOLOGIN | يملك جداول ADM-001 الجديدة وفهارسها وقيودها فقط. لا يملك مخططي `identity` أو `administration` ولا جداول EF migration history القائمة، ولا تستخدمه خدمة. |
| `adm001_routine_owner` | NOLOGIN | يملك routines ذات `SECURITY DEFINER`، وله أقل `SELECT/INSERT/UPDATE` لازمة على جداول الميزة؛ لا يملك الجداول ولا عضوية في `adm001_schema_owner`. لا يمنح `DELETE` أو `TRUNCATE` إلا إذا أثبت عقد إجراء معتمد الحاجة إليه. |
| `app_runtime` | LOGIN | هوية التشغيل العادية؛ لا تمنح أي صلاحية مباشرة على الجداول الخمسة ولا عضوية في أدوار المالك/المنسق. تستمر صلاحياته المحدودة على بيانات بقية التطبيق وفق إعدادها القائم. |
| `adm001_coordinator` | LOGIN | هوية اتصال منفصلة لمنسق ADM-001؛ `USAGE` على المخططين و`EXECUTE` على تواقيع الإجراءات المصرح بها فقط، بلا `SELECT` أو DML أو عضوية أدوار. لا تستخدمها بقية الخدمات. |
| `adm001_migrator` | LOGIN | هوية نشر منفصلة ومؤقتة الاستخدام، `NOSUPERUSER/NOCREATEDB/NOCREATEROLE/NOINHERIT`، ويسمح لها `SET ROLE` إلى `adm001_schema_owner` لأوامر النشر فقط. لا تستخدمها الخدمات أو المنسق. |

إنشاء الأدوار وعضوية `adm001_migrator` صلاحية تجهيز بنية تحتية/DBA خارج التطبيق؛ لا تحتوي ملفات النشر على كلمات مرور ثابتة. لا تكون `app_runtime` أو `adm001_coordinator` أو `adm001_routine_owner` أعضاءً في `adm001_schema_owner` أو `adm001_migrator`. يجب أن يستخدم التطبيق اعتمادين/مجموعتي connection pool منفصلتين: `app_runtime` للتشغيل المعتاد و`adm001_coordinator` لاستدعاءات ADM-001؛ إعادة استخدام `DefaultConnection` ذي صلاحيات كتابة عامة لا تحقق هذا النموذج.

### حماية routines والصلاحيات الافتراضية

- تنشأ routines من مالكها `adm001_routine_owner`، وتكون `SECURITY DEFINER`، مع `SET search_path = pg_catalog` ثابت لكل routine. تؤهل كل إشارة إلى كائن خارج `pg_catalog` بالكامل، مثل `identity.admin_accounts`، ولا تقبل أسماء مخططات/جداول/أعمدة أو أجزاء SQL من المدخلات ولا تستخدم SQL ديناميكياً.
- لا تمنح `CREATE` على المخططين إلى `PUBLIC` أو أدوار التطبيق. لا تمنح `USAGE` إلا للأدوار التي تحتاجه، ولا تمنح `EXECUTE` افتراضياً. تسحب `EXECUTE` من `PUBLIC` لكل توقيع صريح، ثم تمنح التواقيع المطلوبة فقط إلى `adm001_coordinator`.
- لا تتغير ملكية المخططين المشتركين. يمنح مالكهما الحالي `USAGE` و`CREATE` إلى `adm001_schema_owner` بقدر الحاجة إلى إنشاء كائنات الميزة، ولا ينفذ `ALTER SCHEMA ... OWNER`. يضبط كل مالك كائن امتيازاته الافتراضية للكائنات التي ينشئها: `adm001_schema_owner` لجداول الميزة، و`adm001_routine_owner` للإجراءات. لا يحصل `PUBLIC` على امتيازات الجداول أو التسلسلات أو `EXECUTE` على الدوال المنشأة مستقبلاً. تطبق الامتيازات الصريحة بعد كل نشر كذلك؛ ولا تفترض default privileges منح routine owner حق الوصول إلى الجداول.
- تعاد ملكية كل routine إلى `adm001_routine_owner` ويعاد تطبيق `REVOKE ... FROM PUBLIC` و`GRANT EXECUTE` على التوقيع الكامل في كل نشر. لا يقبل أي إجراء قيمة يفسرها كـ SQL أو اسم كائن. يمنع فصل أدوار `NOLOGIN` وغياب عضوية التطبيق فيها انتحال مالك الإجراء من التطبيق.
- القاعدة تمنع DML المباشر بهويات التشغيل نفسها. حصر استخدام بيانات اعتماد `adm001_coordinator` بمكوّن المنسق حد تشغيلي/تطبيقي؛ إذا سرّبت بياناته يستطيع حاملها استدعاء الإجراءات الممنوحة، وإن قاعدة البيانات لا تثبت هوية المكوّن البرمجي الذي أجرى الاتصال.

### ترتيب إنشاء الأدوار والتحقق منها

1. ينشئ مسؤول قاعدة البيانات الأدوار `NOLOGIN` و`adm001_migrator` و`app_runtime` و`adm001_coordinator` عبر قناة إدارة أسرار معتمدة، ويمنح `adm001_schema_owner` `USAGE` و`CREATE` اللازمين على المخططين القائمين دون تغيير مالكيهما. يضبط عضوية `SET ROLE` دون منح `SUPERUSER` أو `CREATEROLE` لهوية النشر.
2. يضبط مالك كل دور امتيازاته الافتراضية على الكائنات التي ينشئها، ويمنع `CREATE` على المخططين عن `PUBLIC` وأدوار التشغيل. لا يملك `adm001_schema_owner` سجلات EF history؛ يظل إنشاء سجل التاريخ وتحديثه بهوية Migrations الأصلية بعد `RESET ROLE`.
3. تمنح صلاحية DML الدنيا من مالك الجداول إلى `adm001_routine_owner` بعد إنشاء الجداول. لا تمنح أي DML على الجداول الخمسة إلى `app_runtime` أو `adm001_coordinator` أو `PUBLIC`.
4. تتحقق حزمة النشر بعد التطبيق، باستعلامات قراءة فقط على `pg_roles`, `pg_namespace`, `pg_class`, `pg_proc` و`information_schema`: `rolcanlogin`/`rolsuper`/`rolcreaterole`، ملاك المخططات والجداول والدوال، `prosecdef`، إعداد `proconfig` الذي يحوي `search_path=pg_catalog`، وACL للدوال والجداول. كما تتحقق بـ `has_table_privilege` أن صلاحيات DML المباشرة لـ `app_runtime` و`adm001_coordinator` و`PUBLIC` غير موجودة، وبـ `has_function_privilege` أن المنسق يملك EXECUTE على المطلوب فقط وأن `PUBLIC` لا يملكه. توثق نتائج الفحص في سجل النشر ولا تتضمن أسراراً.

## 8. حدود المعاملة وترتيب النشر

قاعدة البيانات PostgreSQL واحدة؛ لذلك ينفذ منسق ADM-001 العمليات التي تتطلب اتساق حساب Identity وسجل موظف Administration داخل معاملة واحدة. هذا استثناء محدد من `AD-014` و`AD-030` وموثق في `AD-055`. لا توجد Distributed Transaction ولا تعميم على بقية الموديولات، ولا يستبدل ذلك Outbox.

### Bootstrap State الأولي

- ينشئ ترحيل Identity الجدول ثم يدرج الصف الوحيد `(id=1, is_completed=false, bootstrap_admin_account_id=NULL, completed_at_utc=NULL)` ضمن معاملة الترحيل نفسها. يكون الإدراج `INSERT ... ON CONFLICT (id) DO NOTHING` كي تكون إعادة محاولة النشر غير مدمرة؛ لا يستخدم `DO UPDATE` ولا يعيد `is_completed` إلى false أو يمسح هوية/وقت Bootstrap المكتمل.
- `PRIMARY KEY(id)` مع `CHECK(id=1)` يمنعان أكثر من صف. هذان القيدان لا يضمنان وجود صف، لذلك لا يسمح إجراء Bootstrap بالتهيئة أو الإصلاح: عليه قفل الصف `SELECT ... FOR UPDATE` والتحقق من وجوده، وإذا غاب أو كان غير مكتمل الاتساق يفشل مغلقاً. الصف ينشأ عبر الترحيل فقط.
- روتين Bootstrap يتحقق من أن الصف موجود وغير مكتمل، ثم ينشئ حساب Identity وسجل الموظف الأول في Administration ويحدث صف Bootstrap إلى المكتمل مع الحساب والتوقيت، ضمن استدعاء واحد داخل معاملة PostgreSQL واحدة. لا ينفذ الروتين `COMMIT` داخلياً؛ أي فشل يؤدي إلى تراجع كامل للحساب والموظف وحالة Bootstrap.
- لا يملك `adm001_routine_owner` أو أدوار التشغيل حق حذف صف Bootstrap أو إدراج صف بديل. تحديث الإكمال وحده مسموح للإجراء المحدد. إعادة تشغيل النشر لا تعيد تشغيل Bootstrap؛ سجل EF migration يمنع تكرار الترحيل، و`ON CONFLICT DO NOTHING` لا يغير حالة موجودة، والروتين لا يفتح الحالة مجدداً.

### تسلسل النشر

1. يجهز DBA الأدوار وملكية المخططات وdefault privileges والهوية المنفصلة للترحيل، دون منح DML لخدمات التطبيق.
2. تشغل هوية `adm001_migrator` ترحيلات Identity؛ تنفذ أوامر DDL داخل الترحيل بعد `SET LOCAL ROLE adm001_schema_owner`، ثم `RESET ROLE` قبل أن يسجل EF تاريخ الترحيل بهوية Migrations الأصلية. ينشئ الترحيل جداول Identity الأربعة وصف Bootstrap الأولي.
3. تشغل الهوية نفسها ترحيلات Administration بالطريقة ذاتها لإنشاء جدولها الوحيد. لا يعلن النشر جاهزاً ولا يبدأ التطبيق إذا نجح سياق واحد وفشل الآخر.
4. بعد وجود الجداول الخمسة، تنشر ملفات SQL للإجراءات المملوكة لـ `adm001_routine_owner` وتمنح الصلاحيات. تكون الملفات قابلة لإعادة التشغيل: `CREATE OR REPLACE` للتواقيع الثابتة، ثم إعادة تطبيق المالك و`REVOKE` و`GRANT`؛ ولا تغير حالة Bootstrap. تغييرات التوقيع/الحذف تحتاج إصدار نشر مضبوطاً وتعالج الامتيازات القديمة صراحة.
5. تتحقق الأتمتة من الأدوار والملكية وACL و`SECURITY DEFINER` و`search_path` وعدم امتلاك التشغيل DML، قبل نشر الخدمات.
6. تضبط الخدمات اعتمادي `app_runtime` و`adm001_coordinator` منفصلين، ولا توصل حركة ADM-001 قبل نجاح تحقق الصلاحيات والإجراءات.
7. ينفذ Bootstrap الأول مرة واحدة عبر الإجراء المحمي. لا يعاد تلقائياً عند إعادة تشغيل النشر أو عند تعطل/تعطيل الحساب.

كل ترحيل EF يخص سياقه ويملك سجل تاريخ منفصلاً في مخططه؛ لا توجد معاملة EF واحدة تمتد بين السياقين. شرط الاتساق هو عدم إتاحة التطبيق حتى اكتمال كلا الترحيلين ونشر routines. معاملات أعمال ADM-001 التي تعبر المخططين تنفذ لاحقاً باستدعاء الإجراء/المعاملة المشتركة كما يحدده `AD-055`.

تحتوي أوامر DDL في كل Migration على `SET LOCAL ROLE adm001_schema_owner` و`RESET ROLE`، وتعمل ضمن معاملة EF الافتراضية دون `suppressTransaction`. لذلك تنفذ أداة EF بهوية `adm001_migrator` التي تملك عضوية `SET` المصرح بها؛ يظل EF على هوية Migrations عند إنشاء/تحديث سجل التاريخ بعد `RESET ROLE`. لا تمنح هوية الترحيل DDL أوسع من هذه العضوية، ولا يمر اتصالها إلى التطبيق. يجب التحقق من هذا التسلسل في SQL الناتج قبل أي تطبيق.

أُنشئت لاحقاً ترحيلات SQL-first بالمعرفين `20261210113000_Feat_Adm001_AdminAccountsAndSessions` و`20261210113100_Feat_Adm001_AdminEmployees`، وطُبقت على قاعدة التطوير المحلية `hamoola_dev` بعد مراجعة SQL وموافقة التطبيق. يسجل تاريخ EF ست ترحيلات سابقة في Identity وثماني ترحيلات سابقة في Administration، وأضيف سجل ADM-001 واحد لكل سياق. هذا سجل تنفيذ محلي ولا يغير التصميم أو يسمح بإعادة تطبيق الترحيلات السابقة.

## 9. ما لم يعتمد ضمن هذه الخطة

لا جدول صلاحيات فردية، لا جدول إسنادات منفصل، لا MFA إضافي ضمن هذه الميزة، لا مدة احتفاظ رقمية للجلسات والرموز المنتهية، ولا مسار استرداد يعيد فتح Bootstrap تلقائياً. تضبط قيم Rate Limiting التشغيلية وآلية إشارة النشاط في التصميم التنفيذي مع الحفاظ على القرارات الوظيفية.

## 10. حالة التحقق

تحققت ملفات الترحيل واكتشاف EF وبناء مشروعي Identity وAdministration وAPI. طُبق الترحيلان على `hamoola_dev`، وأصبحت سجلات التاريخ 7 في Identity و9 في Administration مع بقاء جميع السجلات السابقة. الجداول الأربعة في Identity والجدول في Administration موجودة ومملوكة لـ `adm001_schema_owner`؛ بقي مالكا المخططين وسجلا EF كما كانا. لم تعدل DbContexts أو Model Snapshots أو الترحيلات التاريخية. لم تنفذ اختبارات الميزة، وما زال تنفيذ routines والخدمات والواجهات والتحقق الكامل Pending.

## 11. إعداد Design-Time وترحيلات SQL-first

مصنعا `ApplicationIdentityDbContext` و`AdministrationDbContext` يقرآن `ConnectionStrings:DefaultConnection` من مخزن User Secrets المشترك مع `Hamoola.API` (تعلن المشاريع الثلاثة UserSecretsId نفسه) ثم من متغير البيئة `ConnectionStrings__DefaultConnection` ذي الأولوية الأعلى. لا يوجد fallback لاتصال أو كلمة مرور ثابتة؛ إذا لم يوجد الإعداد يفشل المصنع برسالة توضح اسم المفتاح دون كشف قيمته. لا يلزم تعديل `.env` أو Compose. يظل `IDesignTimeDbContextFactory` داخل كل مشروع سياق، لذا يستخدم المشروع نفسه لـ `--project` و`--startup-project`.

إعداد التطوير المحلي يكون مرة واحدة في مخزن User Secrets غير المتعقب وفق إرشادات `Hamoola-Backend/CONTRIBUTING.md`؛ لا تحفظ قيمة الاتصال في Git أو ملفات المشروع. يمكن لموفر أسرار محلي ضبط متغير البيئة المذكور للجلسة الحالية بدلاً من User Secrets.

لا تستخدم `dotnet ef migrations add` لهذه الميزة، لأن النموذج وModel Snapshots سيبقيان دون كيانات ADM-001. تنشأ يدويًا Migration class وDesigner لكل سياق، بمعرف بالشكل `yyyyMMddHHmmss_Feat_Adm001_AdminAccountsAndSessions` و`yyyyMMddHHmmss_Feat_Adm001_AdminEmployees`، مع `[DbContext]` و`[Migration]` و`Up`/`Down` صريحين. ينفذ `Up` و`Down` أوامر SQL المقررة عبر `migrationBuilder.Sql(...)`؛ ويطابق `BuildTargetModel` في Designer نموذج Snapshot الحالي، دون تعديل Snapshot أو تمثيل الجداول الجديدة ككيانات EF.

يدخل كل `Up` في معاملة EF الافتراضية، ينفذ `SET LOCAL ROLE adm001_schema_owner` قبل DDL ثم `RESET ROLE` بعده وقبل كتابة EF لسجل التاريخ. يلزم أن تكون هوية Migrations عضواً مسموحاً لها بـ `SET ROLE` وأن تملك صلاحياتها على سجل التاريخ. يكون `Down` معكوسًا وبترتيب إسقاط يحترم المفاتيح الأجنبية.

تم إنشاء ملفات Migration وDesigner يدوياً، والتحقق من SQL واكتشاف EF والبناء، ثم التطبيق على قاعدة التطوير المحلية بالترتيب: Identity ثم Administration. تستخدم الترحيلات `SET LOCAL ROLE adm001_schema_owner` قبل DDL و`RESET ROLE` قبل تسجيل EF history؛ وأثبتت ملكية الجداول الدور المحدد. استخدم الاتصال المحلي هوية EF الفعلية `postgres`، وهي superuser، لذا لم تمنحها عضوية إضافية ولم ينشأ دور `adm001_migrator` محلياً. يظل `adm001_migrator` هو نموذج هوية النشر المستهدفة للبيئات الأخرى. تبقى Snapshots دون تعديل بموجب قرار SQL-first، ولا يعني التطبيق المحلي نشر routines أو تشغيل الميزة.
 
---

## ملحق DCL-ADM-12..17 — متطلبات التصميم التقني المعتمدة (2026-12-10)

1. **إشارة النشاط:** يضاف عقد نشاط إداري مرتبط بمعرف الجلسة، ولا يحدث `last_activity_at_utc` بسبب polling أو طلبات الخلفية. تُحمى نقطة النشاط من التكرار والإغراق، ولا تغير `max_session_expires_at_utc`.
2. **المسودات:** مخطط allowlist لكل نموذج في AdminWeb، وتخزين `sessionStorage` للحقول غير الحساسة فقط مع ربط الحساب والنموذج؛ لا تخزين أسرار أو إرسال تلقائي. الاستعادة UI-only وتحتاج مراجعة صريحة.
3. **Rate Limiting:** قيد حساب 5 محاولات/15 دقيقة بالإضافة إلى 30 محاولة/IP/15 دقيقة. يعتمد عنوان IP من اتصال مباشر أو Proxy موثوق فقط. الاستجابة 429 مع Retry-After، دون كشف وجود الحساب.
4. **Password Policy:** طول أدنى 14، ورفض كلمات المرور الشائعة/المسربة بقائمة محلية متاحة، دون انتهاء دوري إجباري. إعادة التعيين عبر SuperAdmin فقط، والتسليم بقناة منفصلة موثوقة لا ترسل كلمة المرور الصريحة بالبريد/SMS.
5. **Emergency Recovery:** Runbook مستقل بموافقتين ومسؤول بنية تحتية مخول؛ لا يضاف جدول ولا يعاد فتح Bootstrap. التنفيذ عبر Identity مع إبطال الجلسات وتسجيل تدقيق.
6. **Retention:** لا حذف تشغيلي فوري لسجلات الإدارة؛ لا تضاف مدد رقمية حتى اعتماد سياسة الاحتفاظ.
7. لا تنشأ جداول إضافية ولا تتغير الجداول الخمسة المعتمدة في هذه الميزة بسبب هذا الملحق. أي احتياج بنيوي جديد يعرض كقرار منفصل قبل التنفيذ.
