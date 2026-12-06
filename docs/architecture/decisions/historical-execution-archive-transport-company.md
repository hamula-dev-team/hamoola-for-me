# أرشيف التنفيذ التاريخي: دورة تسجيل وتوثيق شركة النقل (`TransportCompany` — Phase 8 Historical Archive)

> [!NOTE]
> **طبيعة هذا الملف:** سجل تنفيذ تاريخي محفوظ من الوثيقة الأرشيفية السابقة `transport-company-verification-final-execution-report.md` (بتاريخ `2026-11-28`) قبل إغلاقها وحذفها.
> **تنبيه حوكمة إلزامي:** يُحفظ هذا الملف للتوثيق التاريخي لنتائج البناء والاختبارات والتغطية وإصلاحات Phase 8 فقط؛ **ولا يُعدّ مصدراً لاعتماد معماري قائم بذاته**، إذ تخضع القرارات والتعارضات التي تلت هذا التاريخ للمرجع الأساسي [identity-user-management-administration-architecture.md](INDEX.md) والمواصفة التقنية الموحدة [user-management-module-technical-specification.md](user-management-module-technical-specification.md).

---

## 1. ملخص الإغلاق التاريخي (`2026-11-28`)

- **الفرع التاريخي:** `feature/identity-driver-e2e-verification`
- **حالة الإغلاق التاريخية:** `Completed — Phase 8` لنطاق تسجيل وتوثيق `TransportCompany` فقط (`0 Error(s)` في `Debug` و`Release`، و`11 Warning(s)` عبارة عن `9 NU1900` و`2 CS8602` قائمة مسبقاً).
- **حدود النطاق المسجلة:** لم يشمل ميزات التشغيل والأسطول والسائقين (`TransportResources`, `OffersAgreements`, `Trips`).

---

## 2. نتائج الاختبارات والتغطية المسجلة بتاريخ الإغلاق

| الحزمة | النتيجة المسجلة | التفاصيل |
|---|---:|---|
| `Hamoola.Identity.Tests` | `95 / 95` (`Passed`) | `0 Failed, 0 Skipped` |
| `Hamoola.Administration.Tests` | `55 / 55` (`Passed`) | `0 Failed, 0 Skipped` |
| `Hamoola.UserManagement.Tests` | `234 / 234` (`Passed`) | `0 Failed, 0 Skipped` (متضمنةً اختبار اختلاف `UserProfile.Id` عن `UserId`) |
| `Hamoola.Api.IntegrationTests` | `210 / 210` (`Passed`) | `0 Failed, 0 Skipped` |
| **الإجمالي** | **`594 / 594`** (`100%`) | `0 Failed, 0 Skipped` |
| **تغطية `Cobertura Union`** | **`92.44%`** (`3218/3481` شامل `Configurations/`) | **`91.65%`** (`2886/3149` باستبعاد `Configurations/`) |
| **تغطية `TransportCompanyRegistrationService.cs`** | **`97.9%`** (`93/95`) | — |

---

## 3. الإصلاحات واستقرار الاختبارات المسجلة

1. **إصلاح `TransportCompanyRegistrationService.cs` (سطر 58):** تصحيح تعيين `UserProfileId = userProfile.Id` بدلاً من `userProfile.UserId` لمطابقة `FK_transport_company_profiles_user_profiles_user_profile_id -> user_profiles(id)`، مع الاختبار `TransportCompanyGuardsAndWorkflowsUnitTests.RegisterTransportCompanyAsync_Succeeds_WhenUserProfileIdDiffersFromUserId` (`L514-545`).
2. **استقرار التكامل:** تصريف دفعات `RetryPending` في `TrackB_02`، وتمرير `searchTerm` في `PhaseBDriverLicenseDraftIntegrationTests`، وإضافة `[Collection("DatabaseCollection")]` لفصل اختبارات التكامل.
3. **توزيع الـ Migrations المسجل حينها:** `identity: 4`، `user_management: 13`، `administration: 8`، `transport_resources: 1`.
4. **تنويه تصحيحي تاريخي:** استُبدلت الإشارة الأولية الخاطئة إلى `CompanyRepresentativeGovernanceCoordinator` و`TransportCompanyRepresentativeGovernanceTests` بـ `IUserAccountGovernanceCoordinator` / `UserAccountGovernanceCoordinator` و`UserAccountGovernanceUnitTests` / `Phase3AccountGovernanceAndAuditIntegrationTests`.

---

## 4. تغطية السيناريوهات الـ 39 التاريخية

شملت مصفوفة السيناريوهات التاريخية (01–39): مسودات التأسيس والتراخيص، حظر الإرسال قبل التأسيس (`FOUNDATION_APPROVAL_REQUIRED`)، `ActionRequired` و`FinalRejected`، مشغلات PostgreSQL (`trg_prevent_terminal_draft_mutation`)، `GiST Exclusion` لمنع التداخل الزمني، `DailyTransitionSweeper`، حوكمة `AccountStatus` وإلغاء الجلسات، اختبارات `IDOR`، وترويسة `TransportCompanyWeb` (التي استُبدلت لاحقاً بقرار `OfficeWeb` في `DEC-EVO-01.5` و`DEC-PRT-001`).
