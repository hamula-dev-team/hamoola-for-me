# مراجعة جاهزية قاعدة البيانات ومقترحات التعديلات الضرورية
**المعرف:** DATABASE-READINESS-AND-CHANGE-PROPOSALS-01  
**الحالة:** Readiness Review Documented — Read-only Follow-up Checks Pending — No Migration Authorized  
**تاريخ المراجعة:** 2026-12-10  
**قاعدة البيانات:** `hamoola_dev` — PostgreSQL 18.7

**المراجع الحاكمة:**
- [LOCAL-DATABASE-INVENTORY.md](LOCAL-DATABASE-INVENTORY.md) — خط الأساس الفعلي الوصفي.
- [FEATURE-CYCLE-IMPLEMENTATION-AND-FINAL-TESTS.md](../FEATURE-CYCLE-IMPLEMENTATION-AND-FINAL-TESTS.md) — سجل الاختبارات النهائي.
- [DESIGN-CLOSURE-01-APPROVED.md](../DESIGN-CLOSURE-01-APPROVED.md) — القرارات الوظيفية/التصميمية المعتمدة.
- [FEAT-ADM-001 DATABASE IMPLEMENTATION PLAN](../../features/ADMINISTRATION/FEAT-ADM-001/DATABASE-IMPLEMENTATION-PLAN.md) — تصميم SQL-first للجداول الخمسة.

> هذه الوثيقة لا تنفذ DDL أو Migration، ولا تعدل بيانات أو EF Core أو Model Snapshots، ولا تشغل اختبارات. وجود البنية لا يساوي اجتياز الاختبار السلوكي.

---

## 1. قواعد المراجعة

- `LOCAL-DATABASE-INVENTORY.md` هو وصف As-Is لقاعدة التطوير المحلية في 2026-12-10، وليس شهادة جاهزية.
- لا يُعد الاختبار Passed لمجرد وجود جدول أو فهرس؛ يلزم تنفيذ الاختبار وإرفاق الدليل.
- `Not evidenced` تعني أن الجرد لا يثبت المتطلب، ولا تعني بالضرورة غيابه من الكود أو إعدادات التشغيل.
- لا نضيف جداول عامة أو Outbox أو أعمدة أو FK عابرة للمخططات دون حاجة مثبتة وقرار معتمد.
- لا Backfill تخميني، ولا نقل أو حذف للسجلات التاريخية.
- جميع الاختبارات النهائية تظل `Not Run` حتى تشغيلها وفق الخطة بعد اكتمال تطوير كل ميزة.

الحالات المستخدمة: **Observed** (مثبت في الجرد)، **Partial** (جزء مثبت)، **Not evidenced** (غير مثبت بالجرد)، **Gap candidate** (مرشح تعديل يحتاج الحسم)، **Not Run** (لم ينفذ)، **External Blocker** (شرط خارجي).

## 2. ملخص خط الأساس

أثبت الجرد:
- 8 مخططات، 77 جدولاً، 950 عموداً، 805 قيود، و231 فهرساً.
- 31 Migration مسجلة: Identity 7، Administration 9، TransportResources 1، UserManagement 14.
- تطابق MigrationIds المسجلة مع ملفات المصدر في السياقات الأربعة التي لديها Migrations وفق المقارنة الساكنة.
- الجداول الخمسة لـ ADM-001 موجودة، وهي SQL-first ومستثناة عمداً من Model Snapshots وفق الخطة.
- مجموع الصفوف 32؛ الصفوف الموجودة في الجداول غير الخاصة بتاريخ Migration هي صف واحد في `identity.admin_bootstrap_state`. لم تُقرأ بيانات الأعمال أو المعلومات الشخصية.
- لا يوجد مخطط `communication`، ولا Migration أو Snapshot لـ `CommunicationDbContext`. هذه ملاحظة As-Is خارج نطاق تغييرات الميزات الثلاث ما لم يثبت اختبار معتمد أنها مطلوبة.

**الاستنتاج:** لا حاجة لإعادة بناء القاعدة أو إنشاء الجداول الأساسية من جديد. المتبقي ضمانات محددة وفحوص ملكية وصلاحيات وتنفيذ وسلوك.

---

## 3. CAND-001 — التسجيل والتحقق من الهاتف

### 3.1 مطابقة اختبارات C1-DB

| الاختبار | ما أثبته الجرد | الحالة |
|---|---|---|
| C1-DB-001 — ApplicationUser وUserProfile | الجدولان موجودان، و`user_profiles.user_id` عليه فهرس فريد | Partial؛ اختبار الرحلة والربط المنطقي لم ينفذ |
| C1-DB-002 — منع حساب ثان للرقم نفسه | يوجد فهرس فريد على `AspNetUsers.NormalizedUserName`، لكن لم يثبت أن UserName هو الهاتف المطبع | Not evidenced؛ افحص Provisioning والتطبيع قبل أي فهرس جديد |
| C1-DB-003 — عدم إنشاء ملفات تخصصية مبكراً | الجداول التخصصية موجودة | Not Run؛ وجود الجداول لا يثبت عدم إنشاء صفوف |
| C1-DB-004 — AccountType = PrimaryIntent | العمود موجود | Partial؛ قيمة الإنشاء لم تختبر |
| C1-DB-005 — منع تغيير AccountType | Trigger واسم دالة `prevent_account_type_mutation` موجودان | Partial؛ جسم الدالة لم يقرأ والاختبار لم ينفذ |
| C1-DB-006 — إزالة ProfileType | لا يظهر العمود في `user_profiles`، وسجل Migration يتضمن إزالته | Partial؛ فحص مراجع الكود لم يوثق هنا |
| C1-DB-007 — ملكية التسجيل والهوية | RegistrationProcess/Operations في UserManagement وبيانات OTP في Identity | Observed structurally؛ اختبار عقود الخدمات لم ينفذ |
| C1-DB-008/009 — رفض العمليات عند غياب/عدم اكتمال UserProfile | الجداول موجودة | Not Run؛ يتطلب اختبار الخدمات |
| C1-DB-010 — فصل سلاسل Migration | السجلات منفصلة ومتطابقة مع المصدر | Observed |
| C1-DB-011/012/013 — قاعدة نظيفة وبيانات ممثلة وRestore | لا يوجد تنفيذ اختبار موثق | Not Run |
| C1-DB-014 — FK/Unique/Check | توجد قيود وفهارس كثيرة، لكن لا توجد مطابقة اختبارية كاملة لكل invariant | Partial |
| C1-DB-015 — صلاحيات الموديولات | ACL للمخططات مذكورة، لكن صلاحيات كل هوية تشغيل وعقودها غير مثبتة | Not evidenced |

### 3.2 Gap candidate C1-DB-A — دورة حياة `identity.otp_send_logs`

الجرد يثبت:
- `status` له Default حالي `Succeeded`.
- الحالات المسموحة: `Reserved` و`Succeeded` و`FailedReleased`.
- لا يظهر CHECK يربط الحالة بـ `reservation_expires_at_utc`.
- توجد فهارس بحث بالهاتف والوقت والحالة.

هذا يتعارض مع DCL-C1-02: لا تعتبر نتيجة الإرسال المجهولة نجاحاً؛ تبقى Reserved حتى المصالحة.

**المقترح المحدود:**
1. إزالة Default `Succeeded` حتى تُكتب الحالة الابتدائية صراحة.
2. CHECK يفرض أن `Reserved` يتطلب `reservation_expires_at_utc IS NOT NULL`.
3. CHECK يفرض أن `Succeeded` أو `FailedReleased` يتطلبان `reservation_expires_at_utc IS NULL`.
4. لا نضيف `completed_at_utc`؛ لم يثبت أنه مطلوب من القرار أو الاختبار.
5. لا يتغير OTP validity أو ResendCooldown أو حدود الإرسال.

**شرط الاعتماد:** فحص مسارات إنشاء السجل والمصالحة وتحديثه في كود CAND-001، والتأكد من أن كل كتابة تلتزم بالقيود المقترحة. لا ينفذ التعديل الآن.

### 3.3 تفرد رقم الهاتف — لا فهرس جديد حالياً

لا يظهر UNIQUE مباشر على `AspNetUsers.PhoneNumber`، لكن يوجد `UserNameIndex` فريد على `NormalizedUserName`.

لا نضيف فهرساً آخر قبل إثبات:
- أن UserName/NormalizedUserName يمثل الهاتف المطبع في كل Provisioning.
- أن كل المسارات تستخدم تطبيعاً موحداً.
- أن الهاتف هو مفتاح التفرد المعتمد لكل أنواع الحسابات المقصودة.

**القرار الحالي:** فحص الكود أولاً؛ إذا كان الفهرس الحالي يضمن التفرد المطلوب فلا نكرر الضمان. لا Migration لهذا الموضوع حالياً.

---

## 4. CAND-002 — الجلسات والأجهزة والوصول المقيد

### 4.1 مطابقة اختبارات C2-DB

| الاختبار | ما أثبته الجرد | الحالة |
|---|---|---|
| C2-DB-001 — Read-only baseline | تقرير الجرد موجود واستعلاماته قراءة فقط | Observed؛ اعتماد الجرد لا يعتمد DDL |
| C2-DB-002 — الجلسات الخارجية التاريخية | `user_sessions` فارغ محلياً | Observed محلياً فقط |
| C2-DB-003 — جلسات AdminWeb التاريخية | `user_sessions` فارغ محلياً و`admin_sessions` موجود وفارغ | Observed محلياً فقط |
| C2-DB-004 — Refresh القديم | `refresh_tokens` فارغ محلياً | Observed محلياً فقط |
| C2-DB-005 — جداول الأجهزة والتحديات والوصول المقيد | الجداول موجودة ولا تظهر ضمن الجداول ذات الصفوف | Observed محلياً؛ لا Backfill |
| C2-DB-006 — عدم تعديل بيانات CAND-001 | لا يوجد اختبار Migration جديد | Not Run للمigrations المستقبلية |
| C2-DB-007 — جلسة واحدة لكل User/Scope | Partial Unique Index موجود | Observed structurally؛ اختبار التزامن Not Run |
| C2-DB-008 — Primary واحد | فهرس التفرد الجزئي موجود | Observed structurally؛ اختبار التزامن Not Run |
| C2-DB-009 — العلاقات داخل الملكية | لا يظهر FK عابر للمخططات | Observed |
| C2-DB-010 — History/Snapshot | MigrationIds مطابقة؛ استثناء ADM-001 SQL-first موثق | Observed مع الاستثناء المعتمد |
| C2-DB-011/012 — ترتيب Migration وRestore | لا اختبار مستقبلي موثق | Not Run |
| C2-DB-013 — القيود ضد السباقات | فهارس وقيود أساسية موجودة، وبعض اتساق الحالات يحتاج استكمالاً | Partial |
| C2-DB-014 — أكثر من Backend | التخزين مركزي في PostgreSQL بحسب التصميم | Not Run؛ يلزم اختبار متعدد النسخ |

### 4.2 ضمانات موجودة لا نكررها

الجرد يثبت وجود:
- جلسة خارجية نشطة واحدة لكل `(user_id, application_scope)`.
- Primary نشط واحد وفق الفهرس الجزئي.
- منع تكرار TrustedDevice النشط وفق الفهرس الجزئي.
- تحدٍّ واحد قابل للتحقق للسياق المحدد.
- Restricted Access واحد Pending/Active لكل مستخدم وScope.
- تفرد Refresh Token Hash.
- اتساق زوج حقلي الاستبدال.
- سقف الجلسة الخارجية وربطها بالجهاز وفق القيود الموجودة.
- فصل جلسات AdminWeb في `identity.admin_sessions` ورموزها في `identity.admin_refresh_tokens`.

هذه مطابقة بنيوية فقط، ولا تحل محل اختبارات PostgreSQL والتزامن.

### 4.3 Gap candidate C2-DB-A — سبب إلغاء الجلسة

الجرد يثبت وجود `revoked_at_utc` و`revoke_reason_code` وقيد يمنع الجلسة النشطة من حمل `revoked_at_utc`، لكنه لا يثبت قيد اتساق بين وقت الإلغاء وسبب الإلغاء.

**المقترح المحدود:** إذا لم تكن الجلسة ملغاة يكون `revoke_reason_code` فارغاً؛ وإذا ألغيت تحفظ قيمة سبب معتمدة وغير فارغة. لا نخترع قائمة أكواد جديدة ولا نعمل Backfill تخمينياً.

**شرط الاعتماد:** فحص جميع مسارات الإلغاء وقائمة الأكواد المعتمدة، ثم فحص أي بيانات Legacy في البيئة المستهدفة. يجب أن يكتب السبب ووقت الإلغاء في المعاملة نفسها.

### 4.4 Refresh Token — فحص قبل أي قيد

الجرد يثبت أعمدة `token_hash` و`token_family_id` و`replaced_by_token_id` و`rotated_at_utc` و`is_revoked` و`revoked_at_utc`، مع تفرد Hash. لا يظهر CHECK يربط حقول الإلغاء والتدوير.

**لا نعتمد قيداً الآن.** يجب فحص Entity/Service والإجابة عن:
1. هل `is_revoked` و`revoked_at_utc` يكتبان دائماً معاً؟
2. هل `replaced_by_token_id` و`rotated_at_utc` يكتبان دائماً معاً؟
3. هل توجد انتقالات مشروعة تخالف هذا الاقتران؟
4. ما أثر reuse على الرمز والعائلة؟

بعد إثبات العقد فقط يمكن اقتراح CHECK ضيق. لا نضيف أعمدة أو جدولاً لهذا الموضوع الآن.

### 4.5 Login Idempotency وRefresh Result Recovery

DCL-C2-05/06 حسمتا LoginOperationId الثابت وRefresh recovery المشفر المرتبط بالعملية والعائلة بنافذة دقيقتين. الجرد لا يعرض تخزيناً مخصصاً واضحاً لهذه النتائج، لكن G3/DCL تركا اختيار التخزين الفيزيائي للتنفيذ ومنعا إنشاء جدول عام غير لازم.

**القرار:** افحص الكود والتخزين الحالي ومفاتيح التشفير أولاً. لا ننشئ جدول LoginOperations أو Recovery قبل إثبات غياب تخزين دائم مناسب. إذا ثبت الغياب، يقدم اقتراح مستقل محدود مرتبط بالاختبارات DCL-C2-008..013.

---

## 5. FEAT-ADM-001 — حسابات موظفي الإدارة

### 5.1 مطابقة اختبارات C3-DB

| الاختبار | ما أثبته الجرد | الحالة |
|---|---|---|
| C3-DB-001 — الجداول الخمسة | الجداول الخمسة المعتمدة موجودة | Observed |
| C3-DB-002 — ملكية الجداول | الجرد يثبت مالك المخططين `postgres` ولا يعرض مالك كل جدول | Not evidenced؛ فحص ملكية Read-only مطلوب |
| C3-DB-003 — ملكية المخططات وEF History | مالك المخططين `postgres`؛ لا مقارنة تاريخية أو ملكية History مفصلة | Partial |
| C3-DB-004 — Bootstrap state | صف واحد موجود، لكن قيم الصف لم تُقرأ | Partial؛ فحص تقني Read-only مطلوب |
| C3-DB-005 — Hash الجلسة | CHECK بطول 32 بايت موجود | Observed structurally |
| C3-DB-006 — جلسة نشطة واحدة | Partial Unique Index موجود | Observed structurally |
| C3-DB-007 — أسباب الإنهاء | CHECK بالقيم الخمس المعتمدة موجود | Observed |
| C3-DB-008 — حماية آخر SuperAdmin | الفهرس يمنع أكثر من واحد فعال، لكنه لا يمنع الوصول إلى صفر | Partial؛ يحتاج روتين وقفل الحوكمة |
| C3-DB-009..011 — SECURITY DEFINER/search_path/SQL الديناميكي | الجرد لا يجد دوال PL/pgSQL في Identity أو Administration | Gap confirmed |
| C3-DB-012 — PUBLIC EXECUTE | لا توجد routines للميزة لفحص ACL الخاص بها | Blocked |
| C3-DB-013 — Default Privileges | الجرد لا يقدم فحصاً كاملاً لها | Not evidenced |
| C3-DB-014..020 — صلاحيات التشغيل والمنسق والمالكين | لا يوجد إثبات كامل لكل جدول/دور/توقيع | Not evidenced؛ يلزم تدقيق ACL |
| C3-DB-021 — مقاومة تغيير search_path | لا توجد routines منشورة للاختبار | Blocked |
| C3-DB-022/023 — الذرية بين Identity وAdministration | لا توجد routines منسقة للميزة بحسب الجرد | Gap confirmed |
| C3-DB-024 — SQL-first دون Snapshots | الجداول الخمسة مستثناة عمداً وفق الخطة | Observed؛ لا تعدّل Snapshots |
| C3-DB-025 — Migration History | Identity 7 وAdministration 9، ومتطابقة مع ملفات المصدر بحسب الجرد | Observed statically؛ الاختبار النهائي Not Run |
| C3-DB-026 — منع تكرار Bootstrap | لا توجد routines منشورة لاختبار السلوك | Blocked |
| C3-DB-027 — Restore | لا دليل اختبار استعادة | Not Run |
| C3-DB-028 — Audit | جدول Audit موجود، لكن سلوك التسجيل ومنع الأسرار لم يختبرا | Partial |

### 5.2 ما لا يحتاج Migration جديدة

الجداول الخمسة موجودة، وكذلك قيود البريد والأدوار والتخصصات واتساق التعطيل وHash الجلسة وأسباب الإنهاء وتفرد الجلسة.

بناءً عليه:
- لا ننشئ جداول ADM-001 مرة أخرى.
- لا ننشئ Roles/Permissions/RoleAssignments إضافية.
- لا نعدل Model Snapshots لمجرد استثناء SQL-first المعتمد.
- لا نغير ملكية المخططين المشتركين.
- لا نضيف جداول للنشاط أو المسودات أو Runbook؛ هذه متطلبات تنفيذ/تشغيل.

### 5.3 ما يلزم قبل إغلاق ADM-001

1. تدقيق Read-only لمالك الجداول الخمسة وخصائص الأدوار وعضوياتها.
2. فحص ACL وDefault Privileges وامتيازات DML/EXECUTE لكل دور.
3. نشر routines المعتمدة بملكية `adm001_routine_owner` و`SECURITY DEFINER` و`search_path=pg_catalog`.
4. تنفيذ قفل الحوكمة وحماية آخر SuperAdmin والذرية بين المخططين.
5. تجهيز Runbook استرداد آخر SuperAdmin وفق DCL-ADM-16.
6. اختبار Audit وعدم تسجيل كلمات مرور أو Tokens أو أسرار.

هذه أعمال تنفيذ وصلاحيات وليست كلها تغييرات جداول أو Migrations.

---

## 6. قائمة مقترحات التعديل الضرورية فقط

| Proposal ID | النطاق | المقترح | سبب الحاجة | شرط الحسم |
|---|---|---|---|---|
| DB-CHG-01 | CAND-001 / otp_send_logs | إزالة Default Succeeded وإضافة CHECK لاتساق Reserved والحجز والحالات النهائية | القيمة الافتراضية قد تسجل نجاحاً قبل إثباته، وقيد اتساق الحجز غير ظاهر | مراجعة مسارات الكتابة والمصالحة |
| DB-CHG-02 | CAND-002 / user_sessions | CHECK لاتساق revoked_at_utc وrevoke_reason_code | DCL-C2-029 | فحص الأكواد ومسارات الإلغاء والبيانات القديمة |
| DB-CHG-03 | CAND-002 / refresh_tokens | لا تعديل الآن؛ احتمال CHECK فقط بعد فحص الحالات | لا يجوز افتراض اقتران الحقول من أسماء الأعمدة | فحص Entity/Service والانتقالات |
| DB-CHG-04 | CAND-002 / Login & Refresh Recovery | لا جدول/عمود الآن؛ تحديد التخزين بعد فحص التنفيذ | DCL حسم السلوك ولم يحسم جدولاً جديداً | فحص التخزين الحالي والتشفير |
| DB-CHG-05 | CAND-001 / تفرد الهاتف | لا فهرس جديد الآن | يوجد UserNameIndex فريد لكن ربطه بالهاتف غير مثبت | فحص Provisioning والتطبيع |
| DB-CHG-06 | ADM-001 / ownership & privileges | لا تغيير جداول؛ تدقيق الملكية والصلاحيات ثم routines | اختبارات C3-DB-002 و009..023 غير مثبتة/متوقفة | نتائج تدقيق Read-only وخطة تنفيذ |
| DB-CHG-07 | ADM-001 / Bootstrap | لا تعديل؛ فحص قيم الصف الوحيد | العدد مثبت لكن حالة الإكمال لم تُقرأ | فحص تقني Read-only ومقارنة التصميم |

### 6.1 ما تقرر عدم إضافته الآن

- لا مخطط communication ضمن هذه الحزمة.
- لا Outbox عام.
- لا جدول LoginOperations/RefreshRecovery قبل إثبات الحاجة.
- لا جداول إضافية لـ ADM-001.
- لا FK عابر للمخططات.
- لا Backfill تخميني للجلسات أو الأجهزة أو أسباب الإلغاء.
- لا فهرس مكرر لضمان موجود.

---

## 7. فحوصات Read-only المطلوبة قبل الحسم النهائي

| Check ID | الفحص | الغرض |
|---|---|---|
| DB-RO-01 | مالك كل جدول ADM-001 | إثبات C3-DB-002 |
| DB-RO-02 | خصائص الأدوار وعضوياتها | إثبات LOGIN/NOLOGIN وNOINHERIT وSET ROLE |
| DB-RO-03 | ACL وDefault Privileges وhas_table_privilege/has_function_privilege | إثبات حدود DML/EXECUTE وPUBLIC |
| DB-RO-04 | قيم admin_bootstrap_state التقنية | إثبات C3-DB-004 |
| DB-RO-05 | Default وCHECK على otp_send_logs | تثبيت DB-CHG-01 |
| DB-RO-06 | قيود وبيانات الإلغاء التقنية في user_sessions | تثبيت DB-CHG-02 دون كسر Legacy |
| DB-RO-07 | Identity/Provisioning code | حسم تفرد الهاتف |
| DB-RO-08 | RefreshToken entities/services | حسم DB-CHG-03 |
| DB-RO-09 | Login/Refresh result storage ومفاتيح التشفير | حسم DB-CHG-04 |
| DB-RO-10 | routines بعد نشرها | إثبات C3-DB-009..023؛ لا ينفذ الآن |

تقتصر فحوص DB-RO على metadata والحقول التقنية؛ لا حاجة لقراءة بيانات أعمال أو معلومات شخصية.

---

## 8. الشروط الخارجية وغير البنيوية

| الشرط | أثره |
|---|---|
| اعتماد نص الشروط 2026.1 | لا تفعيل تسجيل CAND-001 قبل اعتماد النص |
| Android SMS Gateway | إذا لم يدعم الاستعلام الموثوق، تبقى النتيجة المجهولة معلقة وتحال للتشغيل |
| مزود Restricted Access | يطلب الإلغاء إذا كان مدعوماً؛ Identity يرفض الاعتماد الخاسر في جميع الأحوال |
| CAND-002 G4 UI/UX | نطاق المنصات معتمد، لكن مخرجات التصميم التفصيلية لا يثبتها جرد DB |
| ADM-001 Emergency Recovery | Runbook بمسؤول مخول وموافقتين |
| Backup/Restore | لا DDL غير عكسي قبل إثبات النسخ والاستعادة |

---

## 9. حكم الجاهزية الحالي

| الميزة | الحكم |
|---|---|
| CAND-001 | **Partial** — الجداول وسلسلة Migration موجودة؛ دورة حياة otp_send_logs مرشح تعديل، وتفرد الهاتف يحتاج فحص التنفيذ |
| CAND-002 | **Partial** — معظم فهارس وقواعد الجلسات والأجهزة موجودة؛ يلزم حسم اتساق الإلغاء وRefresh/Recovery وفحوص التزامن |
| FEAT-ADM-001 | **Schema Present, Execution Readiness Pending** — الجداول والقيود الأساسية موجودة؛ routines والصلاحيات والحماية الذرية غير مكتملة/غير مثبتة |

**لا توجد ميزة من الثلاث يمكن إعلان اجتياز اختبارات DB النهائية الآن.** لا يعني ذلك أن الجداول كلها ناقصة؛ بل يعني أن وجود البنية لا يثبت السلوك أو الصلاحيات أو التزامن أو الاستعادة.

---

## 10. بوابة ما قبل Migration

لا يبدأ إنشاء أو تطبيق أي Migration قبل:
1. إكمال فحوص DB-RO-01..09.
2. مراجعة كود OTP وProvisioning وRefresh وLogin Recovery.
3. تثبيت الصيغة النهائية لكل تعديل وربطه باختبار محدد.
4. حذف كل مقترح لا يثبت أنه ضروري؛ لا إضافات بلا قرار/اختبار يفرضها.
5. فحص القاعدة المستهدفة وMigration History وModel Snapshots والبيانات القديمة لكل سياق مالك.
6. إعداد Backup وخطة Restore واختبارهما في بيئة مناسبة.
7. مراجعة SQL وUp/Down أو مسار التراجع وترتيب النشر.
8. موافقة مستقلة وصريحة من مالك المنتج على القائمة النهائية وعلى بدء Migrations.

حتى إغلاق هذه البوابة: **لا DDL، لا Migration جديدة، لا database update، لا Backfill، ولا اختبارات نهائية تغيّر البيانات.**

---

## 11. سجل الحالة

| العنصر | الحالة |
|---|---|
| LOCAL-DATABASE-INVENTORY.md | مرجع As-Is معتمد وصفياً |
| مصفوفات C1-DB / C2-DB / C3-DB | موثقة هنا؛ الاختبارات السلوكية لم تُشغل |
| DB-CHG-01..07 | مقترحات؛ ليست اعتماد DDL |
| DB-RO-01..10 | لم تنفذ ضمن هذه الوثيقة |
| الاختبارات النهائية | Not Run |
| Migrations | لم تُنشأ أو تطبق بموجب هذه المراجعة |
| قاعدة البيانات | لم تعدل بموجب هذه المراجعة |
