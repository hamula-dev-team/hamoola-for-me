# خارطة طريق مواءمة قاعدة بيانات Hamoola (`Database Evolution Roadmap`)

**تاريخ التأسيس:** 2026-12-03  
**المرجع الأساسي للوضع الحالي (`As-Is`):** [database-schema-inventory-as-is.md](database-schema-inventory-as-is.md)  
**المرجع المعماري الحاكم (`To-Be`):** [../decisions/architecture-decision-records.md](../decisions/architecture-decision-records.md) (`ADR-DB-06`, `AD-031`, `AD-041`–`AD-047`, `PC-MERCH-V1-01`)

---

## 1. الهدف العام
مواءمة قاعدة بيانات منصة **حمولة (`Hamoola`)** وبنيتها الخلفية وواجهاتها تدريجياً ومنضبطاً (بنداً ببند) مع القرارات المعمارية المعتمدة، بحيث ينفصل كل بند في التحليل والقرار والأثر قبل أي تنفيذ برمجي أو Migration.

---

## 2. ضوابط العمل والحوكمة
1. **العمل المتتابع:** يُحلَّل كل بند على حدة، ولا يبدأ التحليل التفصيلي للبند التالي قبل إغلاق البند الحالي واعتماد قراراته من مالك المشروع.
2. **الفصل الصارم:** الفصل الواضح في كل بند بين: *القرار الوظيفي المعتمد*، *الوضع الفعلي As-Is*، *التصميم المستهدف المقترح To-Be*، *التوصية الهندسية*، و*القرار المنتظر موافقة مالك المشروع*.
3. **حظر التنفيذ المبكر:** لا تُنشأ أي Migrations أو تعديلات كود أو قاعدة بيانات قبل اعتماد قرارات البند وتكامل التبعيات.
4. **عزل الوحدات (`ADR-DB-06`):** لا توجد Foreign Keys عابرة للمخططات (`Cross-Schema FKs`)؛ التكامل عبر معرفات منطقية وعقود `BuildingBlocks`.

---

## 3. قائمة بنود العمل وترتيبها حسب الاعتماديات

| # | اسم البند | النطاق والحدود | الاعتماديات | الحالة | وثيقة التحليل |
|---:|---|---|---|---|---|
| **1** | **الهوية البشرية الموحدة و`PrimaryIntent` (`AD-047`)** | `AspNetUser`، `UserProfile` (`DEC-EVO-01.3`, `DEC-EVO-01.4`)، `RegistrationProcess`، `AccountType` (`Customer`, `Driver`, `TransportPartner`)، `ProfileType` (إزالة `DEC-EVO-01.1`)، `VerificationCase.account_type`، `ClientChannel` (`WebPlatform` — `DEC-EVO-01.5`)، ومنع الإنشاء التلقائي في التخزين (`DEC-EVO-01.6`) *(جميع القرارات الستة `DEC-EVO-01.1`–`DEC-EVO-01.6` معتمدة توثيقياً؛ التنفيذ البرمجي والاختبارات و`Clean-Slate`/`Migration` في مراحل التنفيذ اللاحقة)* | الأساس لجميع البنود اللاحقة | **`Decisions Approved — Ready for Closing Gate`** | [01-identity-primary-intent.md](./01-identity-primary-intent.md) |
| **2** | **توثيق الهوية الشخصية** | مسودة الهوية `UserProfileDraft` (`DEC-EVO-02.1`)، وأهلية الشحن الشخصي (`DEC-EVO-02.2`)، ومنع تعديل المسودة المعتمدة (`DEC-EVO-02.3`)، وعزل ترقية الهوية (`DEC-EVO-02.4.A`)، وعزل `SubmitDraftAsync` وتوافق `null` (`DEC-EVO-02.4.B`)، وتصنيف `VerificationStatus`/`VerifiedVersion`/`ApprovedAtUtc` كـ `Legacy — Non-Authoritative` (`DEC-EVO-02.4.C1–C3`)، والتقييم عند الطلب لأهلية السائق (`DEC-EVO-02.4.D`) — *الاعتماديات التنفيذية والمؤجلة مسجلة في `DEP-03`, `DEP-10`–`DEP-17`؛ `Ready for Item 3`* | يعتمد على البند `1` | **`Architecture & Decisions Closed — Implementation Pending`** | [01-identity-primary-intent.md §10](./01-identity-primary-intent.md) |
| **3** | **ملف السائق ورخصة القيادة (`AD-041`, `AD-042`)** | `DriverProfile`، `DriverLicenseDraft`، فصلها عن `PrimaryIntent`، التوثيق التتابعي (البطاقتان أولاً ثم نمط العمل) | يعتمد على `1`, `2` | `Not Started` | — |
| **4** | **نمط السائق المستقل ومركبته** | `TransportResources` (`Vehicle`, `VehicleDraft`, `VehicleCombination`)، إتاحة المركبة للمستقل دون ربط حصري بـ `PrimaryIntent` | يعتمد على `1`, `3` | `Not Started` | — |
| **5** | **نمط سائق الشركة وعلاقة الانضمام والتخصيص (`AD-043`, `AD-044`)** | فصل السائق الداخلي (توظيف + صلاحيات مقيدة + أصول الشريك) عن سائق الشبكة المستقل (`CompanyCode` + دعوة/طلب) | يعتمد على `1`, `3`, `8` | `Not Started` | — |
| **6** | **التاجر الفردي (`IndividualCommercialProfile`)** | فصل `IndividualCommercialProfile` (`1:1` مع `UserProfile`) و`IndividualCommercialDraft` (`v1.9`) و`PC-MERCH-V1-01` دون ذمة مالية مستقلة (`AD-046`)، ومواءمة `DEC-UM-001` (`UM-REVIEW-03..05`, `AD-033..035`, `DEC-CUST-001`, `DEC-DOC-001`) | يعتمد على `1`, `2` | `Not Started` *(متطلبات `DEC-UM-001` معتمدة توثيقياً — التنفيذ معلق)* | — |
| **7** | **المنشأة الاعتبارية (`OrganizationProfile`) والتمثيل (`OrganizationRepresentative`)** | فصل الكيان الاعتباري عن `UserProfile` في `UserManagement`، التوثيق التدريجي (`Draft` قبل الهوية؛ الرفع والتقديم بعدها)، وممثل واحد في `V1` (`AD-045`, `AD-047`, `DEC-UM-001` `UM-REVIEW-07`, `11`, `14`) | يعتمد على `1`, `2` | `Not Started` *(متطلبات `DEC-UM-001` معتمدة توثيقياً — التنفيذ معلق)* | — |
| **8** | **الشاحن التجاري للمنشأة وشريك النقل (`TransportPartner`)** | صفات المنشأة (`CommercialShipper` و/أو `TransportPartner`)، توحيد أصول وتراخيص `TransportOffice` و`TransportCompany` في `TransportPartnerProfile` (`TransportResources`) المرتبط بـ `organization_id` (`AD-044`, `AD-047`, `DEC-PRT-001`, `DEC-UM-001` `UM-REVIEW-08..15`) | يعتمد على `7` (و`5`) | `Not Started` *(متطلبات `DEC-UM-001` معتمدة توثيقياً — التنفيذ معلق)* | — |
| **9** | **التبعيات والتكاملات اللاحقة (`Finance`, `Cargo`, `Administration`, `Frontend`)** | `finance.financial_parties` (`AD-046`)، حقول `Cargo` الخمسة، `VerificationSubmissionBundle` (`AD-037`)، ومواءمة `Mobile` / `WebPlatform` / `OfficeWeb` / `AdminWeb` وإزالة `SharedTransaction`/`Lease` (`UM-REVIEW-01`, `05`, `16`) | يعتمد على `1`–`8` | `Not Started` *(متطلبات `DEC-UM-001` معتمدة توثيقياً — التنفيذ معلق)* | — |

---

## 4. شروط البدء والإغلاق والانتقال بين البنود

- **شرط البدء:** مراجعة مالك المشروع واعتماده للانتقال إلى البند.
- **شرط الإغلاق والانتقال:**
  1. اكتمال مستند تحليل البند بالأدلة الفعلية.
  2. إجابة مالك المشروع عن جميع القرارات المفتوحة في [database-evolution-decision-log.md](./database-evolution-decision-log.md) وتحديث حالتها إلى `Approved` / `Rejected` / `Deferred`.
  3. تسجيل جميع التبعيات في [database-evolution-dependency-register.md](./database-evolution-dependency-register.md).
  4. صدور توجيه صريح من مالك المشروع بالانتقال إلى البند التالي.

---

## 5. سجل الإغلاق المعماري والتوثيقي للبند الثاني (`Item 2 Closure Notice`)

> أُغلق البند الثاني من ناحية التحليل والقرارات المعمارية والتوثيق، بعد اعتماد جميع قراراته التسعة وتسجيل الاعتماديات التنفيذية والمؤجلة المرتبطة به.
>
> لم يبدأ التنفيذ البرمجي أو تعديل قاعدة البيانات أو إنشاء Migrations لهذا البند.
>
> تبقى جميع الاعتماديات التنفيذية والمؤجلة مسجلة في Dependency Register، وتُعالج ضمن البنود المختصة في خارطة الطريق، وفق نطاق كل بند وقراراته المعتمدة.
>
> لا يعني هذا الإغلاق أن قاعدة البيانات أو التطبيق أصبحا مطبقين للتصميم المستهدف، ولا يُعد إذناً ببدء التنفيذ.
>
> الحالة: `Architecture & Decisions Closed — Implementation Pending`.
>
> الانتقال: `Ready for Item 3`.
