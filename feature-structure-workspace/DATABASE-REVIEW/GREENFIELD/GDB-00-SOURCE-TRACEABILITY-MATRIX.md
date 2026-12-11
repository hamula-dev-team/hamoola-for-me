# GDB-00-SOURCE-TRACEABILITY-MATRIX — مصفوفة تتبع مصادر الحقيقة وحالات اعتمادها (`GDB-00`)

| الحقل | القيمة |
|---|---|
| **الفرع المفحوص** | `planning/feature-cycle-cand001-cand002-adm001-20261210` |
| **الحالة** | **Verified on Branch (`2026-12-11`)** — فُحصت جميع المسارات وأحجامها ورؤوس اعتمادها الفعلية |

---

## 1. مصادر الحقيقة الموجودة على الفرع (`29` وثيقة مفحوصة)

| # | المسار | الأولوية | الحجم | الحالة المثبتة في المصدر | الدور والملاحظات لمراجعة `Greenfield` |
|---:|---|---|---:|---|---|
| 1 | `feature-structure-workspace/DESIGN-CLOSURE-01-APPROVED.md` | `1` | `20,034 B` | `Approved by Product Owner — 2026-12-10` | قرارات التصميم المغلقة `DCL-C1-01..02`, `DCL-C2-03..11`, `DCL-ADM-12..17` + شروط التحقق الخارجي (§5) |
| 2 | `docs/architecture/decisions/identity-user-management-administration-architecture.md` | `1` | `79,105 B` | `IDENTITY-TAXONOMY-01 Approved (2026-12-11)` + تجميع `Baseline 2.2` | المرجع المباشر لتوحيد `CommercialShipper`, حدود `PrimaryIntent`, `AD-046` المالي, `FleetDriver`, ومصفوفة القنوات |
| 3 | `docs/architecture/BACKEND-MODULE-BOUNDARIES-AND-OWNERSHIP.md` | `1` | `15,402 B` | `Approved (BACKEND-REBUILD-03 — 2026-12-11)` | حدود المشاريع الخمسة (`API`, `BuildingBlocks`, `UserManagement`, `Identity`, `Administration`) ومنع اختلاط الملكيات |
| 4 | `docs/architecture/BACKEND-MODULE-FOUNDATION-AND-DEPENDENCY-BASELINE.md` | `1` | `16,599 B` | وثيقة تأسيس معتمدة (`BACKEND-REBUILD-04`) | خط أساس الطبقات واتجاهات الاعتماد وComposition Root |
| 5 | `feature-structure-workspace/CAND-001/الميزة.md` | `2` | `163,404 B` | `معتمد` (`Q1.1–Q8.3` + `G2-01..G2-10` + ملحق `DCL-C1`) | المرجع الوظيفي الكامل لتسجيل المستخدم والـ `OTP` والتعافي وإعادة المحاولة والحدود الزمنية |
| 6 | `feature-structure-workspace/CAND-002/WORKING-ANALYSIS-G0-G2.md` | `2` | `875,638 B` | `G0 Approved`, `G1 Approved`, `G2 Closed/Approved (2026-12-08)` *(تحليل G2 وظيفي؛ بعض مخرجات/أسئلة التنفيذ محالة إلى G3/G5/G6)* | المرجع الوظيفي للدخول والجلسات والأجهزة الموثوقة والوصول المقيد واستعادة الحساب ودخول الإدارة |
| 7 | `features/ADMINISTRATION/FEAT-ADM-001/الميزة.md` | `2` | `41,134 B` | `القرارات والتصميم معتمدان` (`ADM-001-DEC-01..20`) | المرجع الوظيفي لتهيئة `SuperAdmin` وإدارة موظفي الإدارة وعزل جلسات الإدارة (`Admin Scope`) |
| 8 | `docs/architecture/decisions/architecture-decision-records.md` | `3` | `149,090 B` | يحتوي قرارات `AD-013..AD-055` بحالاتها التاريخية والمحدثة | مرجع `AD-044..055` مع الانتباه إلى تحديث `AD-045/047` بـ `IDENTITY-TAXONOMY-01` و`AD-051` |
| 9 | `docs/architecture/decisions/INDEX.md` | `3` | `34,255 B` | فهرس مركزي موحد (`INDEX`) | بوابة تتبع حالة كل قرار؛ يحوي روابط تاريخية لبعض ملفات `database/` |
| 10 | `docs/architecture/decisions/trusted-devices-and-sessions-design.md` | `3` | `112,044 B` | يحتوي قرارات `DEC-AUTH-01`, `DEC-DEV-01`, `DEC-REC-03`, `SMS-OTP-01` (`Approved`) | تفاصيل تصميم الجلسات والأجهزة وحجز OTP الموزع |
| 11 | `docs/architecture/decisions/merchant-lifecycle-decisions.md` | `3` | `33,724 B` | `DEC-CUST-001`, `MERCHANT-LIFECYCLE-01..15` (`Implementation Pending`) + `PC-MERCH-V1-01` (`Open`) | يُقرأ مع `IDENTITY-TAXONOMY-01` الذي وحّد التاجر الفردي والشركة في `CommercialShipper` |
| 12 | `docs/architecture/decisions/driver-lifecycle-decisions.md` | `3` | `68,440 B` | `DRIVER-LIFECYCLE-01..34` + `COMPANY-DRIVER-JOIN-01..07` (`Approved — Implementation Pending`) + توضيح `2026-12-11` | يثبت `FleetDriver` وعزل التسجيل عن `DriverProfile` |
| 13 | `docs/architecture/decisions/transport-partner-decisions.md` | `3` | `17,417 B` | `DEC-PRT-001` (`Approved — Implementation Pending`) | توحيد شريك النقل وبعض التفاصيل المفتوحة مثل مهلة 14 يوماً |
| 14 | `docs/architecture/decisions/identity-profile-and-document-decisions.md` | `3` | `41,026 B` | `DEC-USER-001.1..4`, `DEC-DOC-001` (`Approved`) | الاسم الأولي مقابل الاسم الرباعي وكتالوج الوثائق |
| 15 | `docs/architecture/backend-architecture-standard.md` | `3` | `27,142 B` | المعيار المعماري المعتمد (`Modular Monolith + Clean Architecture`) | يثبت حدود `DbContext` ومنع `Cross-Schema FKs` واستثناءات `AD-040`/`AD-055` |
| 16 | `docs/architecture/README.md` | `3` | `17,936 B` | محدث بخريطة المشاريع الخمسة (`BACKEND-REBUILD-03`) مع جدول تاريخي موسوم `Superseded` | مدخل معماري؛ يحتوي رابطاً مكسوراً إلى `database/README.md` المحذوف |
| 17 | `feature-structure-workspace/FEATURE-CYCLE-IMPLEMENTATION-AND-FINAL-TESTS.md` | `3` | `149,675 B` | `خطة تخطيط؛ ليست تصريحاً بالتنفيذ` | مرجع اختبارات القبول النهائية ومعايير `PostgreSQL` الحقيقية وفصل سلاسل `Migrations` لكل Feature |
| 18 | `feature-structure-workspace/DATABASE-REVIEW/HAMOOLA-DEV-ACTUAL-INVENTORY.md` | `4 (As-Is)` | `242,534 B` | **جرد وصفي فعلي حديث (`2026-12-11T12:53:28Z`) — غير معتمد تلقائياً كتصميم** | خط الأساس المادي الفعلي لـ `hamoola_dev` الذي تُقاس عليه العيوب والفجوات |
| 19 | `feature-structure-workspace/DATABASE-BASELINE-01/LOCAL-DATABASE-INVENTORY.md` | `4 (Historical)` | `187,741 B` | جرد تاريخي (`2026-12-10`) | مرجع مقارن يوضح التعديلات التي طرأت بين 10 و11 ديسمبر |
| 20 | `feature-structure-workspace/DATABASE-BASELINE-01/DATABASE-READINESS-AND-CHANGE-PROPOSALS-01.md` | `4 (Review)` | `25,736 B` | `Readiness Review Documented — No Migration Authorized` (`2026-12-10`) | يضم رصد فجوات مبكرة مثل `otp_send_logs`, `AspNetUsers` وتفرد الهاتف |
| 21 | `feature-structure-workspace/DATABASE-BASELINE-01/ACTUAL-HAMOOLA-DEV-SCHEMA.md` | `4 (Working Snapshot)` | `259,939 B` | جرد تقني أعدّ أثناء `BACKEND-REBUILD-06` | أُدمج وتم تحديثه وتوسيعه رسمياً في الوثيقة (#18) المرفوعة |
| 22 | `feature-structure-workspace/CAND-002/G3-CENTRAL-DATABASE-REVIEW.md` | `4 (Design Review)` | `249,130 B` | `G3-JDB-01..14 Approved Functional/Design Decisions` (رهن مطابقة DB الفعلية) | مراجع `CAND-002` المركزية وجدول `DeviceId` (`2026-12-10`) |
| 23 | `features/ADMINISTRATION/FEAT-ADM-001/DATABASE-IMPLEMENTATION-PLAN.md` | `4 (Feature DB Plan)` | `37,832 B` | تصميم SQL-first للجداول الخمسة و`9` دوال `SECURITY DEFINER` | مرجع أساسي لمراجعة `ADM-001` في `GDB-01` و`GDB-03` |
| 24 | `feature-structure-workspace/CAND-001/DATABASE-DESIGN.md` | `4 (Draft)` | `61,047 B` | `Draft — Ready for Final Owner Review` (`0.5.5`, مبني على قاعدة سابقة) | مرجع سياق لـ `CAND-001` قبل التحول لـ `Greenfield` |
| 25 | `feature-structure-workspace/CAND-001/DB-02-DATABASE-DESIGN-AND-MIGRATION-READINESS.md` | `4 (Pre-Approval Draft)` | `29,231 B` | مسودة جاهزية وخطوات إزالة `ProfileType` | مرجع تاريخي |
| 26 | `feature-structure-workspace/CAND-001/DB-03-A-USER-ACCOUNT-TYPE-AND-PRIMARY-INTENT.md` | `4 (Design Plan)` | `26,978 B` | خطة مواءمة `PrimaryIntent` و`VerificationCase` | مهم لتوثيق تعارض `administration.verification_cases` |
| 27 | `feature-structure-workspace/CAND-001/DB-03-B-PROFILETYPE-REMOVAL-DESIGN.md` | `4 (Design Plan)` | `24,175 B` | خطة إزالة `ProfileType` | أُزيل في `hamoola_dev` ويُمنع وجوده في `Greenfield` |
| 28 | `docs/architecture/database/database-evolution-decision-log.md` | `3/4 (Mixed)` | `101,713 B` | `DEC-EVO-01.* / 02.* / 03.* Approved (Conceptual)` مع نصوص `Roadmap` | **ملف مختلط** يحوي قرارات معتمدة مفاهيمياً وإشارات لملف `roadmap` المحذوف |
| 29 | `docs/architecture/database/01-identity-primary-intent.md` | `3/4 (Mixed)` | `315,527 B` | تحليل `PrimaryIntent` و`DEC-EVO` مع قوائم فحص `As-Is` قديمة | **ملف مختلط** يحوي إشارات لجداول محذوفة و`ModelSnapshot` قديم |
| *(ملحق `GDB-02`)* | `docs/architecture/decisions/user-management-module-technical-specification.md` | `3` | مفحوص في `GDB-02` | `Approved — Implementation Pending` (`2026-12-04`) | يوثق `UM-REVIEW-01..17` و`CONF-01..08` و`INT-CONF-01..04`؛ يُقرأ مع تحديث `IDENTITY-TAXONOMY-01 (2026-12-11)` الذي ألغى الانقسام الفردي/الشركي للتجار لصالح `CommercialShipper` الموحد |

---

## 2. المراجع المفقودة أو المحذوفة المرصودة على الفرع (`9` مسارات)

رُصدت هذه الإشارات داخل الوثائق القائمة عند التحقق الفيزيائي من الشجرة، وجميعها غير موجودة حالياً:

| # | المسار المشار إليه في وثائق قديمة/أخرى | الحالة الفيزيائية على الفرع | التفسير والمصدر المرجعي |
|---|---|---|---|
| 1 | `feature-structure-workspace/CAND-001/TECHNICAL-DESIGN.md` | غير موجود (`False`) | مشار إليه في `CAND-002/G3-CENTRAL-DATABASE-REVIEW.md`؛ غير موجود حالياً في `CAND-001/` |
| 2 | `feature-structure-workspace/CAND-001/UI-UX-DESIGN.md` | غير موجود (`False`) | الموجود حالياً في `CAND-001/` هو `G4-APPLICATION-UI-UX.md` |
| 3 | `feature-structure-workspace/CAND-001/IMPLEMENTATION-AND-TESTS.md` | غير موجود (`False`) | توحّد سجل الاختبارات على مستوى الدورة في `FEATURE-CYCLE-IMPLEMENTATION-AND-FINAL-TESTS.md` |
| 4–7 | `docs/architecture/database/{README.md, DATABASE-LIFECYCLE-STRATEGY.md, database-evolution-roadmap.md, database-schema-inventory-as-is.md}` | محذوفة (`False`) | حُذفت في `BACKEND-REBUILD-05` بوصفها توثيق قاعدة البيانات القديمة خارج `feature-structure-workspace/` |
| 8–9 | `features/ADMINISTRATION/FEAT-ADM-001/sql/{01-adm001-roles-and-privileges.sql, 02-adm001-routines.sql}` | محذوفة (`False`) | حُذفت سكربتات SQL القديمة في `BACKEND-REBUILD-05` *(أما أجسام الدوال الفعلية في `hamoola_dev` فموثقة في الجرد الحي)* |

---

## 3. الوثائق المقترحة الملغاة (`Superseded — Not Approved for Implementation`)

تُسجل للوضوح التام ومنع الخلط:
- `feature-structure-workspace/CAND-001/CAND-001-DATABASE-DESIGN-NEW.md` (`Superseded`)
- `feature-structure-workspace/CAND-001/CAND-001-DOMAIN-MODEL-DESIGN.md` (`Superseded`)
- `feature-structure-workspace/CAND-001/CAND-001-DOMAIN-ERD.md` (`Superseded`)
- `feature-structure-workspace/CAND-001/CAND-001-DOMAIN-DESIGN-OPEN-ISSUES.md` (`Superseded`)
- `feature-structure-workspace/CAND-001/CAND-001-DATABASE-TRACEABILITY-MATRIX.md` (`Superseded`)
- وتُراجع ملفات `ACTUAL-DATABASE-ALIGNMENT.md`, `DOMAIN-MODEL-DESIGN.md`, `ENTITY-TO-TABLE-MAPPING.md`, `DATABASE-RELATIONSHIPS-AND-CONSTRAINTS.md`, `DOMAIN-DESIGN-OPEN-ISSUES.md` (التي أُعدت في `BACKEND-REBUILD-06` لمطابقة `hamoola_dev` الحالية) ضمن مراجعات `GDB-01..02` بوصفها وثائق مطابقة مرحلية غير حاكمة على شكل `Greenfield` المستهدف.
