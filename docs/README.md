# الفهرس المركزي للتوثيق — Hamoola Documentation Hub (`docs/`)

هذا هو **الفهرس المركزي** لوثائق منصة **حمولة (Hamoola)** داخل مستودع `HamoolaProject`. صُمّم لتحديد المرجع الوحيد المعتمد لكل موضوع ومنع تضارب التعليمات.

---

## 1. من أين تبدأ؟ (خريطة المسؤوليات الواضحة)

| حاجتك | المرجع الرسمي الوحيد (`Single Source of Truth`) | الغرض منه |
| :--- | :--- | :--- |
| **التثبيت والتشغيل اليومي (Docker + Local)** | [DEVELOPMENT_WORKFLOW.md](./DEVELOPMENT_WORKFLOW.md) | الإصدارات المعتمدة، الأسرار المحلية، PostgreSQL `5434`، Docker Compose (شاملاً `--profile mobile`)، وتشغيل الأنظمة الأربعة |
| **مرجع المنافذ السريع والفحوصات** | [LOCAL_RUNBOOK.md](./testing/LOCAL_RUNBOOK.md) | جدول المنافذ (`5434`, `5223`, `3000`, `3001`, `8080`) وأوامر التشغيل والفحص السريعة دون تكرار خطوات التهيئة |
| **حسابات التطوير والـ OTP** | [DEVELOPER_CREDENTIALS.md](./testing/DEVELOPER_CREDENTIALS.md) | آلية البذر الإداري (`DevelopmentIdentityDataSeeder`) واستخراج OTP في `Development` دون تخزين أسرار |
| **سير عمل Git والفروع والـ PRs** | [development-workflow.md](./git/development-workflow.md) و[branching-strategy.md](./git/branching-strategy.md) | الفروع الستة، Worktrees الاختيارية، Feature Ownership، وتجميع `main` عبر `prepare-main-release.ps1` |
| **قواعد المساهمة وميثاق الوكلاء** | [CONTRIBUTING.md](../CONTRIBUTING.md) و[AGENTS.md](../AGENTS.md) | متطلبات المساهمين ومعايير DoD وقواعد AI Agents |

---

## 2. هيكل مجلد التوثيق (`docs/`)

- **`architecture/` — القرارات المعمارية والموديولات وقاعدة البيانات:**
  - [approved-product-and-system-decisions.md](./architecture/approved-product-and-system-decisions.md) — القرارات المعتمدة للمنتج والنظام (`V1`)
  - [decision-traceability-matrix-and-vertical-slices.md](./architecture/decision-traceability-matrix-and-vertical-slices.md) — مصفوفة التتبع والشرائح الرأسية `1–5`
  - [module-boundaries.md](./architecture/module-boundaries.md) و[module-folder-structure-standard.md](./architecture/module-folder-structure-standard.md) — حدود الموديولات وهيكل الطبقات
  - [repository-structure.md](./architecture/repository-structure.md) — بنية المستودع الموحد والأفرع
  - [database-design-decisions.md](./architecture/database-design-decisions.md) و[database-and-cross-module-architecture-analysis.md](./architecture/database-and-cross-module-architecture-analysis.md) — تصميم PostgreSQL 18 (`68` جدولاً و`26` ترحيلاً عبر `identity`, `user_management`, `administration`, `transport_resources`)
  - [driver-management-decisions.md](./architecture/driver-management-decisions.md)، [maps-and-location-decisions.md](./architecture/maps-and-location-decisions.md)، [identity-auth-impact-analysis-v1.md](./architecture/identity-auth-impact-analysis-v1.md)، [impact-analysis-user-management-verification.md](./architecture/impact-analysis-user-management-verification.md)، [pwa-portals-impact-analysis.md](./architecture/pwa-portals-impact-analysis.md)، [superadmin-provisioning-guide.md](./architecture/superadmin-provisioning-guide.md)
  - **ملاحظة حول عقود الـ API الحية:** عند تشغيل `Hamoola.API` في بيئة `Development`، تتوفر مواصفات OpenAPI/Swagger الحية على `http://localhost:5223/swagger`.
- **`backend-decisions-scenarios/` — قرارات الأعمال وسيناريوهات الفاعلين (مزامَنة من فرع القرارات):**
  - نقطة البداية: [00-INDEX-AND-EXECUTION-ORDER.md](./backend-decisions-scenarios/00-INDEX-AND-EXECUTION-ORDER.md) وتضم الملفات `01` إلى `11`.
- **`testing/` و`development/` — أدلة الاختبار والجودة:**
  - [LOCAL_RUNBOOK.md](./testing/LOCAL_RUNBOOK.md)، [DEVELOPER_CREDENTIALS.md](./testing/DEVELOPER_CREDENTIALS.md)، [OWNER_INTERACTIVE_TESTING_GUIDE.md](./testing/OWNER_INTERACTIVE_TESTING_GUIDE.md)، [qa-impact-analysis-and-acceptance-matrix.md](./testing/qa-impact-analysis-and-acceptance-matrix.md)
  - [feature-development-guide.md](./development/feature-development-guide.md) و[testing-and-review.md](./development/testing-and-review.md)
- **`git/` و`github/` و`agile-scrum/` و`ai/` و`releases/`:**
  - [branching-strategy.md](./git/branching-strategy.md)، [development-workflow.md](./git/development-workflow.md)
  - [issues-and-pull-requests.md](./github/issues-and-pull-requests.md)، [stable-release-process.md](./releases/stable-release-process.md)
  - [scrum-workflow.md](./agile-scrum/scrum-workflow.md)، [sprint-planning-guide.md](./agile-scrum/sprint-planning-guide.md)، [initial-product-backlog-sprint-1.md](./agile-scrum/initial-product-backlog-sprint-1.md)
  - [agent-development-guide.md](./ai/agent-development-guide.md)، [agent-task-management.md](./ai/agent-task-management.md)، [agent-task-template.md](./ai/agent-task-template.md)
- **`audits/` و`reports/` و`reviews/` — تقارير التدقيق والتقارير التاريخية:**
  - تقارير مرجعية غير تشغيلية (مثل [Hamoola-Platform-Current-State-Audit.md](./audits/Hamoola-Platform-Current-State-Audit.md) و[Persistent-PostgreSql-Migration-Completion-Report.md](./reports/Persistent-PostgreSql-Migration-Completion-Report.md)).

---

## 3. ما الذي لا يزال مؤجلاً أو غير مدعوم حالياً (Current Scope Boundaries)

1. **موديولات الباك إند الهيكلية (Skeleton Modules):** الموديولات الستة (`Support`, `Communication`, `Finance`, `OffersAgreements`, `TransportRequests`, `Trips`) موجودة كـ placeholders في `Hamoola.slnx` ولم تُنفَّذ نقاط نهايتها أو جداولها بعد.
2. **مراحل `OfficeWeb` غير المرتبطة بالـ API بعد:** شاشات التسجيل والحساب والتوثيق تتصل فعلياً بـ `Hamoola.API`، بينما مراحل الأحمال والطلبات ولوحة التشغيل تستخدم مؤقتاً طبقة `mock-frontend-stage` (`backendIntegrationBoundary.ts`).
3. **اختبارات Mobile المؤجلة عمداً (`134 skipped`):** تعتمد على واجهات خلفية لم تُنفَّذ بعد، بينما تنجح الاختبارات النشطة (`156 passed`).
4. **محاكي Android وADB في Docker:** بيئة Flutter Docker (`--profile mobile`) تدعم `pub get`, `analyze`, `test`, وبناء `APK`/`AAB`؛ أما تشغيل المحاكي وADB فيتم محلياً على جهاز المطور.
5. **تجهيز النشر الإنتاجي:** توقيع الإصدار الحقيقي (`keystore`/`key.properties`) وفصل إعدادات Firebase لبيئات `Staging`/`Production` ما زالا خارج بيئة التطوير المحلية الحالية.
