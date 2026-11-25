# Phase 7.2 — Development Readiness & Audit Closure Report

**التاريخ:** 2026-11-25  
**الحالة:** مكتملة ومعتمدة للانتقال إلى Phase 8 (بعد التحقق الشامل: 354/354 اختباراً ناجحاً في دورتين متتاليتين مع عزل كامل لقواعد الاختبار ومفاتيح التشفير)  
**المرجع الأساسي:** [phase-07.1.1-final-audit-report.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/phase-07.1.1-final-audit-report.md) و [phase-07.2-A-data-integrity-remediation-plan.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/phase-07.2-A-data-integrity-remediation-plan.md)

---

## 1. ملخص تنفيذي (Executive Summary)

أغلقت المرحلة **7.2** جميع الملاحظات والمخاطر التي كشفها التدقيق النهائي (`Phase 7.1.1`) قبل بدء التجارب الحية (`Phase 8`):
1. **تنظيف وتصحيح بيانات `hamoola_dev` ضمن النطاق المعتمد حصراً:** حذف `32` سجل `VerificationRequest` خاصة باختبارات `'Test User'`، وتعبئة `ingestion_case_id` لـ `426` طلباً حقيقياً متطابقاً 1:1، وحذف `3` حالات يتيمة (`Idempotent Ingest User`) من `administration.verification_cases`، مع التحقق من `0` فجوات بعد المعالجة (`508/508` مطابقة تامة).
2. **العزل الدائم للاختبارات عن `hamoola_dev`:** إنشاء وتهيئة `hamoola_test` لاختبارات التكامل و`hamoola_unit_tests` لاختبارات الوحدة (بسبب عدم توفر حزم SQLite/InMemory في الكاش المحلي مع انقطاع شبكة NuGet)، وربطهما بحواجز منع صريحة (`EnsureIsolatedTestDatabase` و`EnsureIsolatedUnitDatabase`) ومسارات تخزين معزولة في مجلد النظام المؤقت.
3. **إغلاق فجوات Crash Recovery لـ `AD-020` + القتل الفعلي للعملية (`OS Process.Kill()`):** تغطية جميع نقاط الانهيار السبع (`Initiated`, `FilesStaged`, `File.Move` قبل حفظ `FilesPromoted`, `CHECKSUM_MISMATCH`, استنفاد `5` محاولات `IsExhausted`, إلغاء `CancellationToken` داخل `DocumentUploadRecoveryWorker`, واختبار قتل عملية `Hamoola.API.dll` فعلياً وإعادة تشغيلها مع استكمال الـ OTP والتسجيل واستعادة الرفع المعلق).
4. **حوكمة مفاتيح التشفير (`ConfiguredKeyLoader.ResolveRequiredKey` + `dotnet user-secrets`):** إلغاء التوليد العشوائي الصامت نهائياً، وإلزام توفير مفاتيح `IdentitySecurity` و`RegistrationSecurity` (32 بايت Base64)، وضبط المفاتيح السبعة في `dotnet user-secrets` لـ `Hamoola.API` دون طباعة أو حفظ في المستودع.
5. **التحقق النهائي الشامل:** نجاح **354/354** اختباراً (`0 Failed, 0 Skipped`) في دورتين متتاليتين وبالتوازي بين مشاريع الوحدة والتكامل، وتأكيد عدم مساس أي اختبار بقاعدة `hamoola_dev` أو `HamoolaStorage` بعد تطبيق العزل الكامل.

---

## 2. معالجة سلامة البيانات في `hamoola_dev`

### 2.1 الإجراءات المنفذة (ضمن Transaction واحدة)
تم التحقق أولاً من حاوية `hamoola-dev-pg` (`Port 5434`) و`current_database() = hamoola_dev` وغياب أي مفاتيح أجنبية مشيرة إلى `verification_requests`، ثم نُفذت العمليات المعتمدة:
- **حذف 32 سجل اختبار (`'Test User'`):**
  - `31` طلباً موسوماً `Delivered` دون `VerificationCase` مقابل.
  - سجل `Failed` الوحيد: `8f9a2ada-fe3d-4b33-aa1b-ecfbbcffc6be`.
  - مع الحفاظ التام على `UserProfiles` و`Snapshots` و`ProfileDocuments` وملفات القرص.
- **تعبئة `ingestion_case_id` لـ 426 طلباً حقيقياً:**
  - ربط كل طلب بحالته المقابلة في `administration.verification_cases` عبر `verification_request_id` وتحديث `ingestion_delivered_at_utc` و`ingestion_attempt_count`.
- **حذف 3 حالات يتيمة في `administration.verification_cases` (`Idempotent Ingest User`):**
  - `b0b801f4-77ba-462c-a257-85c904a9d520`
  - `92b03258-d8fe-4fd4-8618-1a181b4b54d4`
  - `6d6f898a-4e74-43bc-95c8-1eea0a637fe8`

### 2.2 نتيجة التحقق المباشر بعد التنظيف
- `total_vreq = 508`
- `delivered_cnt = 508` | `non_delivered_cnt = 0`
- `delivered_null_case_id = 0`
- `vreq_without_admin_case = 0`
- `mismatched_case_id = 0`
- `remaining_admin_orphan_cases = 0`

> [!NOTE]
> **ملاحظة شفافية حول فترة اكتشاف ثغرة `UseSetting` قبل العزل النهائي:**
> خلال أول تشغيل تجريبي للاختبارات قبل اكتشاف أن `WebApplicationFactory<Program>` يقرأ `builder.Configuration` في `Program.cs` قبل تنفيذ `ConfigureAppConfiguration`، أدخلت الاختبارات تلقائياً `60` طلب تحقق و`62` حالة مراجعة في `hamoola_dev` بين `2026-11-25 01:17:35Z` و`2026-11-25 01:20:19Z`.
> - التزاماً بقاعدة عدم حذف أي بيانات خارج النطاق المعتمد صراحة في Phase 7.2، **لم تُحذف هذه الصفوف الـ 60/62 تلقائياً**.
> - بعد إصلاح `builder.UseSetting(...)` في المصانع، أثبت التدقيق اللاحق عبر دورتي الاختبار الشاملتين (`354/354`) أن `new_vreq_after_isolation_fix = 0` و`new_cases_after_isolation_fix = 0` (أصبح الإجمالي `568` طلباً، منها `564 Delivered` كلها بـ `ingestion_case_id` مكتمل و`0` حالات `Delivered` بلا `case_id`).

---

## 3. عزل قواعد بيانات الاختبار والتخزين

| البيئة / المشروع | قاعدة البيانات المستهدفة | آلية الحماية والحاجز | مسار التخزين |
| :--- | :--- | :--- | :--- |
| اختبارات الوحدة (`Hamoola.UserManagement.Tests`) | `hamoola_unit_tests` | `TestDbContextHelper.EnsureIsolatedUnitDatabase` يرفض `hamoola_dev` بـ `InvalidOperationException` | مسارات مؤقتة لكل اختبار في `%TEMP%` |
| اختبارات التكامل (`Hamoola.Api.IntegrationTests`) | `hamoola_test` | `PostgreSqlHamoolaWebApplicationFactory.EnsureIsolatedTestDatabase` + `builder.UseSetting(...)` قبل `CreateBuilder` | `HamoolaPgIntegrationStorage_<guid>` في `%TEMP%` |
| قاعدة التطوير الحية (`Hamoola.API`) | `hamoola_dev` | معزولة بالكامل عن جميع الاختبارات | `C:\Users\shiha\Desktop\HamoolaStorage` |

- **ملاحظة معمارية حول `hamoola_unit_tests`:** لم تتوفر حزم `Microsoft.EntityFrameworkCore.Sqlite` أو `InMemory` في مخزن NuGet المحلي مع عدم وجود اتصال بالإنترنت، لذلك تم عزل اختبارات الوحدة على قاعدة PostgreSQL مستقلة (`hamoola_unit_tests`) مع اختبار تحقق مخصص (`UnitIsolationGuard_And_MissingKeyLoader_Validation`)، وتم توثيق إعداد القاعدتين في [CONTRIBUTING.md](file:///c:/Users/shiha/Desktop/HamoolaProject/CONTRIBUTING.md).
- **اكتشاف ترحيل ناقص في `hamoola_test`:** تبيّن أن عمود `IsEnabled` في `identity."AspNetUsers"` موجود في `hamoola_dev` وفي `ModelSnapshot` لكنه غير مدرج في ملفات الهجرة السابقة؛ تمت إضافته على `hamoola_test` (`ALTER TABLE identity."AspNetUsers" ADD COLUMN IF NOT EXISTS "IsEnabled" boolean NOT NULL DEFAULT true;`) ليطابق `hamoola_dev` ويعمل `DevelopmentIdentityDataSeeder` بنجاح.

---

## 4. تغطية نقاط انهيار AD-020 وقتل العملية الفعلي (`Phase72CrashRecoveryAndIsolationTests`)

تم تنفيذ 9 اختبارات شاملة في [Phase72CrashRecoveryAndIsolationTests.cs](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Phase7/Phase72CrashRecoveryAndIsolationTests.cs):

| الاختبار | نقطة الانهيار / المتطلب المغطى | النتيجة |
| :--- | :--- | :--- |
| `AD020_01_InitiatedExpiredLease_CompensatedAndTempCleaned` | انهيار بعد `Initiated` وانتهاء المهلة -> تعويض وتنظيف المؤقت | Passed |
| `AD020_02_FilesStagedExpiredLease_CompensatedAndTempCleaned` | انهيار بعد `FilesStaged` وقبل `DatabaseCommitted` -> تعويض وحذف الملف المؤقت | Passed |
| `AD020_03_FileMoveSucceededBeforeFilesPromotedCommit_RecoveryIdempotent` | نجاح `File.Move` فيزيائياً ثم انهيار قبل حفظ `FilesPromoted` -> استكمال دون تكرار | Passed |
| `AD020_04_ChecksumMismatchInFilesPromoted_MarksFailedWithoutDeletingHistoricalFiles` | عدم تطابق البصمة (`CHECKSUM_MISMATCH`) في `FilesPromoted` -> `Failed` مع صون الملفات | Passed |
| `AD020_05_ExhaustsFiveBackoffRetries_SetsIsExhaustedFailedAndStopsWorkerPolling` | استنفاد 5 محاولات تراجع أسي -> `IsExhausted = true`, `Failed`, وتوقف الـ Worker | Passed |
| `AD020_06_CancellationDuringRecoveryWorker_RecoversCleanlyOnSubsequentCycle` | إلغاء `CancellationToken` داخل `DocumentUploadRecoveryWorker` -> استئناف نظيف بعد انتهاء المهلة | Passed |
| `SecurityKeys_MissingOrInvalidKey_ThrowsExplicitErrorWithoutLeakingValues` | رفض المفاتيح الناقصة أو الأقصر من 32 بايت دون تسريب القيم | Passed |
| `IsolationGuard_RejectsHamoolaDevConnectionString` | رفض `hamoola_dev` داخل حاجز اختبارات التكامل | Passed |
| `RealOsProcessKill_OtpRegistrationAndPendingUploadRecovery_SurviveAcrossProcessRestart` | تشغيل `Hamoola.API.dll` كعملية نظام مستقلة، بدء OTP وتجهيز عملية `DatabaseCommitted`، قتل العملية عبر `Process.Kill(entireProcessTree: true)`، إعادة التشغيل بالمفاتيح الدائمة، استكمال OTP والتسجيل، واستعادة الرفع المعلق تلقائياً | Passed |

---

## 5. حوكمة مفاتيح التشفير والتوقيع (`ConfiguredKeyLoader` + `user-secrets`)

- استُبدل التوليد العشوائي الصامت في [IdentityModuleExtensions.cs](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Identity/Infrastructure/IdentityModuleExtensions.cs) و[UserManagementModuleExtensions.cs](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/UserManagementModuleExtensions.cs) باستدعاء `ConfiguredKeyLoader.ResolveRequiredKey(...)` في [ConfiguredKeyLoader.cs](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/BuildingBlocks/Security/ConfiguredKeyLoader.cs).
- يرمي `ResolveRequiredKey` استثناء `InvalidOperationException` واضحاً عند نقص أي مفتاح أو عدم تطابق طوله (32 بايت Base64)، مع الإشارة إلى `dotnet user-secrets` ودون تضمين قيمة المفتاح في الرسالة.
- تم ضبط المفاتيح السبعة في `dotnet user-secrets` لمشروع `Hamoola.API` (`UserSecretsId: a6415c38-1c65-4733-8399-17949ddaf60a`) بشكل صامت دون طباعتها ودون إدخال أي سر في Git.

---

## 6. نتائج التحقق النهائي الشامل

### 6.1 البناء والاختبارات (دورتان متتاليتان + تشغيل متوازٍ)
- **البناء (`dotnet build Hamoola-Backend/Hamoola.slnx --no-restore -p:NuGetAudit=false`):** **0 Errors** (نجاح 100%).
- **دورة الاختبار #1 (`dotnet test Hamoola-Backend/Hamoola.slnx --no-build --no-restore`):**
  - `Hamoola.Administration.Tests`: **34/34 Passed**
  - `Hamoola.UserManagement.Tests`: **109/109 Passed**
  - `Hamoola.Identity.Tests`: **83/83 Passed**
  - `Hamoola.Api.IntegrationTests`: **128/128 Passed**
  - **الإجمالي:** **354/354 Passed (0 Failed, 0 Skipped)**
- **دورة الاختبار #2 (التحقق المتكرر + تنفيذ المشاريع الأربعة بالتوازي):**
  - `Hamoola.Administration.Tests`: **34/34 Passed**
  - `Hamoola.UserManagement.Tests`: **109/109 Passed**
  - `Hamoola.Identity.Tests`: **83/83 Passed**
  - `Hamoola.Api.IntegrationTests`: **128/128 Passed**
  - **الإجمالي:** **354/354 Passed (0 Failed, 0 Skipped)**

### 6.2 تدقيق ما بعد التشغيل على `hamoola_dev` و`HamoolaStorage`
- `new_vreq_after_isolation_fix = 0`
- `new_cases_after_isolation_fix = 0`
- `delivered_null_case_id = 0`
- `HamoolaStorage`: **711** ملفاً دائماً و**0** ملف مؤقت (`tmp`).

---

## 7. الحكم النهائي للانتقال إلى Phase 8

**النظام جاهز ومعتمد لبدء Phase 8 (التجارب الحية المتكاملة من الصفر إلى القرار)** مع التوصية الاختيارية فقط بتفويض تنظيف الصفوف الـ 60/62 التي أُنشئت في `hamoola_dev` ما بين `01:17:35Z` و`01:20:19Z` قبل إصلاح `builder.UseSetting(...)` إذا رغبت في إبقاء `hamoola_dev` عند `508` تماماً.

