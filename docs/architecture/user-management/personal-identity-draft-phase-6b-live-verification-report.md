# تقرير التحقق الحي على `hamoola_dev` — Phase 6-B (`Personal Identity Draft — Phase 6-B Live Verification Report`)

**تاريخ التقرير:** 2026-11-25  
**قاعدة البيانات المستهدفة:** `hamoola_dev` على `localhost:5434`  
**النتيجة النهائية:** **`PASS`** (مكتمل بنجاح؛ لا توجد تغييرات Git أو مراحل لاحقة منفذة).

---

## 1. نتيجة النسخة الاحتياطية (`Gate 3 Backup`)
- **الأداة المستخدمة:** `pg_dump -U postgres -d hamoola_dev` (PostgreSQL 17.12).
- **مسار الملف (خارج المستودع):** `C:\Users\shiha\HamoolaBackups\hamoola_dev_2026-11-25_19-21.sql`
- **حجم الملف:** `10,157,834` بايت (~9.69 MB).
- **التحقق من القراءة والاكتمال:** تمت قراءة الترويسة والنهاية (`-- PostgreSQL database dump complete`) بنجاح قبل تطبيق أي Migration.

---

## 2. أعداد الصفوف قبل الترقية وبعدها (مباشرة بعد Migrations)

| الجدول | قبل الترقية | بعد الترقية مباشرة | التغير |
|---|---:|---:|---:|
| `user_management.user_profiles` | `1,739` | `1,739` | `0` |
| `user_management.user_profile_drafts` | `1,080` | `1,080` | `0` |
| `user_management.profile_documents` | `1,431` | `1,431` | `0` |
| `user_management.verification_snapshots` | `684` | `684` | `0` |
| `user_management.verification_requests` | `590` | `590` | `0` |
| `administration.verification_cases` | `592` | `592` | `0` |

*(بعد تشغيل اختبارات Live API لحسابي الاختبار الجديدين ارتفع إجمالي القضايا في الطابور إلى `596` مع بقاء كافة السجلات التاريخية الـ `1,739` دون أي مساس).*

---

## 3. نتائج تطبيق الـ Migrations المعتمدة

| Migration | DbContext | النتيجة |
|---|---|---|
| `20261125133355_Phase1PersonalIdentityDraftSchema` | `UserManagementDbContext` | **نجحت (`Done`, Exit Code `0`)** |
| `20261125133359_Phase1PersonalIdentityDraftSubjectType` | `AdministrationDbContext` | **نجحت (`Done`, Exit Code `0`)** |

- لم تُطبق أي Migration أخرى.

---

## 4. نتائج فحوصات سلامة البيانات التاريخية بعد الترقية

- **`user_management.user_profiles`:** `1,739 / 1,739` تحتفظ بـ `full_name` غير فارغ، `official_identity_payload IS NULL` (`1,739`)، و`official_identity_version = 0` (`1,739`).
- **`user_management.verification_snapshots`:** `684 / 684` تحتفظ بـ `snapshot_sha256` غير فارغ، و`draft_subject_type IS NULL` (`684`).
- **`user_management.verification_requests`:** `590 / 590` تحتفظ بـ `draft_subject_type IS NULL`.
- **`administration.verification_cases`:** `592 / 592` تحتفظ بـ `draft_subject_type IS NULL`.
- **صفر فقدان بيانات، صفر Backfill تخميني، وصفر تعديل على البيانات التاريخية.**

---

## 5. نتائج سيناريوهات Live API Verification (`http://localhost:5099`)

تم تشغيل `Hamoola.API` (بيئة `Development` المتصلة بـ `hamoola_dev`) وتنفيذ السيناريوهات الخمسة بحسابات اختبارية معزولة:

| # | السيناريو | النتيجة الفعلية | التفاصيل المرصودة |
|---|---|---|---|
| 1 | حفظ مسودة الهوية الشخصية بـ 12 حقلاً و4 صور (`PersonalPhoto`, `IdentityFront`, `IdentityBack`, `IdentitySelfie`) + رفض PDF | **نجح** | `PUT /draft/identity` + رفع 4 ملفات PNG (`201 Created`، `EditVersion = 6`)؛ ورفض `bad.pdf` على `IdentityFront` بـ `400 BadRequest` |
| 2 | تقديم المسودة للتحقق | **نجح** | `POST /draft/submit` أنشأ `SnapshotId = 142e7c8c-b126-4bf5-9c7d-5cc86b3108ef` و`RequestId = 1d7af6ab-872d-4b44-a12c-64536c7ed95c` |
| 3 | مراجعة واعتماد طلب التحقق لغير السائقين (`Individual`) | **نجح** | Claim + `POST /decisions/approve` مع `X-Claim-Id` -> `ProcessingStatus = Completed`؛ في `hamoola_dev`: `verification_status = Verified`, `verified_version = 1`, `is_identity_approved = true`, `official_identity_version = 1`, `has_official_payload = true` |
| 4 | استمرار حالة السائق (`Driver`) `Unverified` وفق الحراس المؤقتين | **نجح** | بعد حفظ وتقديم واعتماد هوية السائق (`ProcessingStatus = Completed`): في `hamoola_dev`: `verification_status = Unverified`, `verified_version = 0`, `is_identity_approved = true`, `official_identity_version = 1`, `has_official_payload = true` |
| 5 | عدم تأثر السيناريوهات والبيانات القديمة | **نجح** | `GET /api/administration/verification-queue` أعاد القضايا بنجاح (`596` إجمالي، وعينة من `10` قضايا تاريخية بـ `draftSubjectType = null`)؛ وجميع الـ `1,739` ملفاً تاريخياً بقيت دون مساس |

---

## 6. المشكلات التي ظهرت أثناء التنفيذ وكيفية معالجتها
- لم تظهر أي أخطاء في الكود الإنتاجي أو قاعدة البيانات.
- أثناء كتابة سكربت اختبار Live API، تم تصحيح أسماء الحقول والترويسات في السكربت فقط (`idempotencyKey`/`termsAccepted`، حقل `otp`، استخلاص OTP المقنّع من السجل، ومسار `decisions/approve` مع ترويسة `X-Claim-Id`) وإيقاف خادم الاختبار المؤقت بعد الانتهاء.

---

## 7. الضوابط والنتيجة النهائية والتوصية
- لم يُنفذ أي `git commit` أو `push` أو `merge`.
- لم تبدأ `Phase 6-C` أو أي مرحلة لاحقة.
- **النتيجة النهائية:** **`PASS`**
- **التوصية بالخطوة التالية:** اعتماد إغلاق **Phase 6-B** والانتقال للمرحلة التالية المعتمدة (مراجعة وتنظيم الـ Commits/PRs أو بدء مسار رخصة القيادة / المركبات وفق أولوياتك).

