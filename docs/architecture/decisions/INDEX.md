# فهرس القرارات المعمارية والوظيفية

هذا الفهرس هو بوابة التصفح ومصدر فهرسة موحد؛ لا ينسخ نصوص القرارات. النص الأصلي يبقى في الملف المشار إليه. في كل سجل تُقرأ حالة القرار منفصلة عن حالة التنفيذ والتحقق. لا يُعد وجود الكود اعتمادًا وظيفيًا.

## أولوية المصادر

1. قرار المالك الصريح وحالته في المصدر الأصلي.
2. سجلات القرارات المتخصصة، ومنها سجل Database Evolution المرجعي للحالة هناك.
3. ADR للقرارات المعمارية؛ ومواصفات المجال للقرارات الوظيفية التي تملكها.
4. المواصفات التقنية وخطط التنفيذ أدلة تفصيلية تابعة، ولا تنشئ قرارًا مستقلًا إلا إذا نُص على اعتماده صراحة.
5. تقارير As-Is والأرشيفات أدلة تاريخية/تنفيذية، وليست مصدر اعتماد.

## Approved Decisions

### قرارات ADR

| Decision ID | العنوان | الحالة في المصدر | الموديولات | Feature/المجال | المصدر الأصلي | سابق/استبدال | التنفيذ والتحقق |
|---|---|---|---|---|---|---|---|
| AD-013 | فصل مسودة الملف عن الملف الرسمي المعتمد | Approved | User Management | الملف الشخصي والتوثيق | [ADR](architecture-decision-records.md#L53) | — | متباين حسب المسار؛ لا يُفترض Verified |
| AD-014 | فصل الرقابة الإدارية عن ملكية البيانات | Approved | Administration, User Management | المراجعة | [ADR](architecture-decision-records.md#L62) | — | مستخدم كحد ملكية في المواصفات |
| AD-015 | عزل ملكية أصول المركبات | Approved | Transport Resources, Driver | المركبات | [ADR](architecture-decision-records.md#L72) | — | سياق Persistence وتحقق التنفيذ في المصادر التقنية |
| AD-016 | مسودة هوية سائق معزولة ولقطات تاريخية | Superseded in part | User Management | هوية السائق | [ADR](architecture-decision-records.md#L84) | استبدل هيكل المسودة بـ AD-028/Approach C | تاريخي جزئيًا |
| AD-017 | تخزين الملفات خارج قاعدة البيانات مع حماية الوصول | Approved | User Management, Shared Storage | الوثائق | [ADR](architecture-decision-records.md#L95) | — | التنفيذ بحسب مسارات التخزين؛ غير مدعى Verified هنا |
| AD-018 | استقبال موحد وتخزين مرحلي مقاوم للفشل | Approved | User Management | رفع الوثائق | [ADR](architecture-decision-records.md#L107) | — | تفاصيل التنفيذ في ADR |
| AD-019 | مسار تخزين وثائق هوية السائق | Approved | User Management, Shared Storage | وثائق السائق | [ADR](architecture-decision-records.md#L128) | — | تفاصيل التنفيذ في ADR |
| AD-020 | دورة الرفع المرحلي والتعويض | Approved | User Management | رفع الوثائق | [ADR](architecture-decision-records.md#L140) | — | تفاصيل التنفيذ في ADR |
| AD-021 | حصر نطاق مسار الهوية وتأجيل Snapshots للإرسال المجمع | Approved | User Management | التحقق الشخصي | [ADR](architecture-decision-records.md#L162) | — | تاريخ التنفيذ يحتاج مراجعة |
| AD-022 | استمرارية التسجيل وإعادة المحاولة في PostgreSQL | Approved | User Management, Identity | التسجيل | [ADR](architecture-decision-records.md#L173) | — | توجد مخازن وخدمات؛ التحقق الكامل غير مستنتج |
| AD-023 | معاملة ذرية لإنشاء الملفات المتخصصة | Approved | User Management | التسجيل والملفات | [ADR](architecture-decision-records.md#L203) | — | تاريخي/تنفيذي بحسب المسار |
| AD-024 | نوع حساب شركة النقل وعلاقات السائقين | Approved, later clarified | User Management, Driver, Transport Partner | العلاقة المهنية | [ADR](architecture-decision-records.md#L217) | توضيحات AD-043 وDEC-DRV-001 | العلاقة الكاملة ليست منفذة بحسب خريطة التبعيات |
| AD-025 | تجميد المسودة بعد عدم النشاط | Approved | User Management | المسودات | [ADR](architecture-decision-records.md#L248) | — | حالة التنفيذ تحتاج تحققًا |
| AD-026 | إعادة التقديم بعد الرفض وحفظ التاريخ | Approved | User Management, Administration | التوثيق | [ADR](architecture-decision-records.md#L260) | — | حالة التنفيذ حسب المواصفات |
| AD-027 | توحيد أنواع الحسابات الخمسة | Superseded/updated | User Management | الهوية والحساب | [ADR](architecture-decision-records.md#L272) | AD-031, AD-044/045, AD-047 | تاريخي |
| AD-028 | مسودة واحدة مستمرة ولقطات تاريخية | Approved with Approach C addendum | User Management | المسودات | [ADR](architecture-decision-records.md#L311) | يوفق لاحقًا مع مسودات مستقلة للسائق | تفاصيل التنفيذ موزعة |
| AD-029 | استبدال المستند بسجل جديد وحفظ القديم | Approved | User Management, Administration | الوثائق | [ADR](architecture-decision-records.md#L354) | — | حالة التنفيذ تختلف بحسب المسار |
| AD-030 | تنسيق داخل العملية عبر BuildingBlocks ومعاملات محلية | Approved | Administration, User Management, BuildingBlocks | التكامل بين الموديولات | [ADR](architecture-decision-records.md#L373) | استثناءات Outbox محددة بـ AD-040 | منفذ جزئيًا بحسب المواصفات |
| AD-031 | أنواع الحسابات والقنوات والفصل التجاري | Updated; see AD-047 | Identity, User Management | التسجيل والقنوات | [ADR](architecture-decision-records.md#L392) | AD-033, AD-044/045, AD-047 | أجزاء منفذة مع Database Evolution معلّق |
| AD-032 | مسار توثيق شركة التاجر | Superseded/updated | Merchant, Administration | توثيق الشركة التجارية | [ADR](architecture-decision-records.md#L426) | AD-033 | تاريخي جزئيًا |
| AD-033 | إلغاء اشتراط النشاط التجاري للتاجر | Approved — implementation pending | Merchant, Administration | التاجر | [ADR](architecture-decision-records.md#L464) | — | UM spec يسجل فجوات تطبيق |
| AD-034 | إلغاء CompanyPurpose كمتطلب مستقل | Approved — implementation pending | Merchant, Administration | شركة التاجر | [ADR](architecture-decision-records.md#L483) | مكمّل AD-033 | UM spec يسجل فجوات تطبيق |
| AD-035 | حقول وصفية وكتالوجات توافقية للتاجر | Approved — implementation pending | Merchant, Administration | التاجر | [ADR](architecture-decision-records.md#L500) | مكمّل AD-033/034 | UM spec يسجل فجوات تطبيق |
| AD-036 | حصر تحقق التفويض في المراجعة وإخراج إدارة الممثلين من النطاق | Approved — code alignment pending | Merchant, Administration | الممثل القانوني | [ADR](architecture-decision-records.md#L513) | — | بعض صلاحيات الموظفين مستبعدة/غير محسومة |
| AD-037 | VerificationSubmissionBundle وقضايا مستقلة لكل مسودة | Approved — implementation pending | User Management, Transport Resources, Administration, Mobile | التقديم الأول | [ADR](architecture-decision-records.md#L551) | استُخدم في AD-040؛ توقيت السائق مواءمته في DEC-DRV-001 | التنفيذ غير مؤكد بالكامل |
| AD-038 | طلبات تعديل منفصلة بعد الاعتماد | Approved — implementation pending | User Management, Transport Resources, Administration, Mobile | التعديلات بعد الاعتماد | [ADR](architecture-decision-records.md#L563) | تحديث قيد 409 بتاريخ 2026-11-30 | التنفيذ قيد المواءمة |
| AD-039 | إعادة التقديم بعد FINAL_REJECTION | Approved — implementation pending | Administration, User Management, Transport Resources, Communication, Mobile | الرفض النهائي | [ADR](architecture-decision-records.md#L575) | مرتبط UX-33 | التنفيذ يحتاج تحققًا |
| AD-040 | استثناء Outbox للتقديم الأول وإشعارات In-App | Approved؛ نطاقان استثنائيان فقط | User Management, Transport Resources, Administration, Communication | التقديم والإشعارات العادية | [ADR](architecture-decision-records.md#L585) | استثناء من AD-030؛ لا ينسخه عمومًا | المركز موجود؛ الربط بين الأحداث متفاوت |
| AD-041 | تسجيل بسيط للسائق | Approved | Identity, User Management, Mobile | تسجيل السائق | [ADR](architecture-decision-records.md#L605) | AD-042 وDEC-DRV-001 | التنفيذ غير متحقق شاملًا |
| AD-042 | تقديم الهوية والرخصة قبل بدء نمط العمل | Approved; historical conflict resolved by DEC-DRV-001 | User Management, Transport Resources, Administration, Mobile | بدء رحلة السائق | [ADR](architecture-decision-records.md#L616) | DEC-DRV-001 يحدد السماح بعد Submitted دون انتظار الاعتماد النهائي | تصحيح التعارض موثق في DEC-DRV-001 |
| AD-043 | دعوة/طلب متبادل لسائق الشركة | Approved with technical details pending | Driver, Transport Partner, Mobile/Web | ارتباط السائق بالشركة | [ADR](architecture-decision-records.md#L634) | DEC-DRV-001 وCOMPANY-DRIVER-JOIN يفصلان المسارات | سجل العلاقة غير مكتمل حسب خريطة التبعيات |
| AD-044 | توحيد TransportOffice/TransportCompany تحت TransportPartner | Approved | Identity, User Management, Transport Resources, Administration, Transport Partner | الشريك | [ADR](architecture-decision-records.md#L664) | موضح وموسع في AD-047 | Persistence الانتقالية ما زالت قائمة |
| AD-045 | هوية الشاحن والملفات التجارية التابعة للمنشأة | Approved | Identity, User Management, Administration | التاجر والمنشأة | [ADR](architecture-decision-records.md#L685) | مواءم بـ AD-047 | التنفيذ المستهدف غير مكتمل |
| AD-046 | الملكية المالية والفوترة | Approved | Finance, Transport Requests, Offers Agreements, User Management | سياق Cargo والفوترة | [ADR](architecture-decision-records.md#L710) | — | مجالات مالية مستقبلية؛ لا دليل تنفيذ كامل |
| AD-047 | PrimaryIntent وهوية بشرية موحدة وفصل المنشأة | Approved final *(محدّث بـ `AD-051`: `Shipper` بدل `Customer`)* | Identity, User Management | الحساب والصفة والمنشأة | [ADR](architecture-decision-records.md#L749) | يعيد تفسير AD-031 ويوسع AD-045؛ محدّث بـ AD-051 | تنفيذ Database Evolution معلّق جزئيًا |
| AD-048 | Default Deny وعدم استنتاج صلاحيات الموظفين | Approved per TASK 02; date not supplied | Administration, Identity | Authorization الإداري | [ADR](architecture-decision-records.md#ad-048-default-deny) | توضيح حاكم على المصفوفات الناقصة | لا تنشئ صلاحية من فراغ؛ التنفيذ يحتاج مراجعة أدوار |
| AD-049 | سجل قرارات مركزي دون نسخ النصوص في Features | Approved per TASK 02; date not supplied | جميع الموديولات | حوكمة التوثيق | [ADR](architecture-decision-records.md#ad-049-central-index) | ينشئ INDEX هذا الفهرس بوصفه مدخلًا فقط | توثيقي |
| AD-050 | تصنيف الموديولات التجارية والمجالات المستقبلية | Approved per TASK 02; date not supplied | جميع الموديولات | حدود الموديولات | [ADR](architecture-decision-records.md#ad-050-module-taxonomy)؛ [خريطة المعمارية](../README.md) | اعتماد التصنيف في PROP-017 | توصيف معماري؛ لا يثبت الفصل الفيزيائي |
| AD-051 | اعتماد نموذج `Shipper` الموحد وتوحيد قنوات التطبيقات (`TASK 04`) | Approved (`2026-12-06`) | Identity, User Management, Merchant, Transport Partner, Administration | نموذج الحسابات والقنوات | [ADR](architecture-decision-records.md#ad-051-shipper-and-channels) | يحدّث AD-047 وDEC-EVO-01.5 (`Shipper` بدل `Customer` و`PartnerWeb` بدل `OfficeWeb`) | التنفيذ مؤجل لما بعد خطة FEAT-IDN-001 |
| AD-052 | اعتماد نطاقات الجلسات (`Web`, `ShipperApp`, `DriverApp`, `Admin`) والتمييز عن `ClientChannel` (`TASK 05` — محدّث بفصل `Mobile Scope`) | Approved (`2026-12-06`؛ محدّث `2026-12-07`) | Identity, User Management | نطاقات الجلسات | [ADR](architecture-decision-records.md#ad-052-application-scopes) | يوضح نطاقات `DEC-DEV-01` ويكمل `AD-051` | التنفيذ مؤجل ضمن تصميم الجلسات |
| AD-053 | توحيد ترتيب التسجيل وملكية Feature التسجيل لـ `User Management` (`TASK 05`) | Approved (`2026-12-06`) | User Management (المالك), Identity (المساند) | التسجيل وتدفق البداية | [ADR](architecture-decision-records.md#ad-053-registration-flow-and-ownership) | يوحّد Mobile والويب ويحسم ملكية أول Feature | التنفيذ مؤجل لمواصفة التسجيل |
| AD-054 | الحساب الموحد للشاحن والتاجر وقواعد صلاحية الوصول إلى البوابات (`TASK 05`) | Approved (`2026-12-06`) | Identity, User Management, Merchant, Transport Partner, Administration | الوصول للبوابات والتاجر الموحد | [ADR](architecture-decision-records.md#ad-054-unified-shipper-and-portal-access) | يكمل `AD-045`, `AD-047`, `AD-048`, `AD-051` | التنفيذ تدريجي حسب الميزات |
| AD-055 | استثناء معاملة PostgreSQL منسقة ومحدودة لإنشاء حسابات الإدارة | Approved — implementation pending | Identity, Administration | FEAT-ADM-001 فقط | [ADR](architecture-decision-records.md#ad-055-limited-admin-provisioning-transaction) | استثناء محدد من AD-014/AD-030؛ لا تعميم | [خطة ADM-001](../../../features/ADMINISTRATION/FEAT-ADM-001/DATABASE-IMPLEMENTATION-PLAN.md) |

### قرارات وظيفية ومراجع أصلية

| Decision ID | العنوان/الموضوع | الحالة | الموديول/الميزة | المصدر الأصلي | سابق/استبدال | التنفيذ والتحقق |
|---|---|---|---|---|---|---|
| DEC-USER-001.1..4 | بيانات الهوية الأساسية والاسم وحذف طلب الصورة وفصل البيانات | Approved بحسب المصدر الأصلي | User Management / الهوية | [قرارات الهوية والملف](identity-profile-and-document-decisions.md) | — | متباين؛ لا ادعاء تحقق |
| DEC-DOC-001 | كتالوج الوثائق وغرض الإثبات | Approved بحسب المصدر الأصلي | الوثائق / Identity, User Management | [قرارات الهوية والملف](identity-profile-and-document-decisions.md) | — | التفاصيل التنفيذية في التخصصات |
| DEC-ADM-001..007 | الطابور والحجز والتدقيق والترقية والرفض وإعادة الفتح | Approved بحسب المصدر الأصلي | Administration & Verification | [قرارات الإدارة](administration-verification-decisions.md)؛ التفاصيل في [المواصفة](administration-phase1-technical-specification.md) | يتبع AD-014/030 | المواصفة تسجل تفاوت التنفيذ |
| ADM-001-DEC-01..20 | تهيئة SuperAdmin وحسابات موظفي الإدارة والأدوار والجلسات | Approved — implementation pending | Administration / FEAT-ADM-001 | [الميزة والقرارات الموحدة](../../../features/ADMINISTRATION/FEAT-ADM-001/الميزة.md)؛ [خطة قاعدة البيانات](../../../features/ADMINISTRATION/FEAT-ADM-001/DATABASE-IMPLEMENTATION-PLAN.md) | AD-055 للاستثناء المعماري المحدود | التصميم موثق؛ التنفيذ والاختبارات لم يبدآ |
| DEC-CUST-001 | العميل الشخصي والتاجر الفردي والشاحن عبر منشأة | Approved بحسب المصدر الأصلي | Customer/Merchant | [قرارات التاجر](merchant-lifecycle-decisions.md) | PC-MERCH-V1-01 يظل استثناءً غير معتمد | مجال التنفيذ متفاوت |
| DEC-DRV-001 | أهلية السائق وتوقيت اختيار النمط والارتباط | Approved — implementation pending | Driver Management | [قرارات السائق](driver-lifecycle-decisions.md) | يحسم تعارض AD-037/042 بحسب مصدر القرار DEC-DRV-001 | علاقة الشركة غير مكتملة تقنيًا |
| DEC-PRT-001 | دورة TransportPartner والتراخيص | Approved — implementation pending | Transport Partner Management | [قرارات الشريك](transport-partner-decisions.md) | تُقرأ مع تحفظ تفسير مهلة 14 يومًا | UM spec يسجل نقصًا وتنفيذًا جزئيًا |
| DEC-UM-001 / UM-REVIEW-01..17 | حالات UserManagement وشريك النقل وقرارات التحقق | Approved — implementation pending كما تصنفها المواصفة؛ حالات كل بند منفصلة | User Management, Administration, Transport Partner | [المواصفة](user-management-module-technical-specification.md) | قرارات وقيود قانونية موضحة داخل المصدر | يشمل PartiallyImplemented/Blocked/NotImplemented |
| DEC-VEH-001..006.3 | تعريف المركبة وملكيتها ووثائقها ومواصفاتها | حسب حالة كل نص؛ المفتوح يبقى Open | Transport Resources, Driver, Administration | [قرارات الموارد](transport-resources-decisions.md) | — | لا يستنتج من وجود المواصفة اكتمال التطبيق |
| DEC-EVO-01.1..01.6 | هوية بشرية وقنوات وتسجيل *(محدّث بـ `AD-051`)* | Approved في Decision Log؛ رأس التحليل مصحح بموجب PROP-002 وAD-051 | User Management, Identity | [Decision Log](../database/database-evolution-decision-log.md)؛ [تحليل البند](../database/01-identity-primary-intent.md) | AD-051 | تنفيذ/مهاجرات معلقة |
| DEC-EVO-02.1..02.4.D | مسودة الهوية والترقية وأهلية السائق | Approved في Decision Log | User Management, Administration, Driver | [Decision Log](../database/database-evolution-decision-log.md)؛ [تحليل البند](../database/01-identity-primary-intent.md) | — | Roadmap يصرح بالتنفيذ المعلق |
| DEC-EVO-03.1 | فصل الملف المهني عن الشخص وإثبات الرخصة | Approved, clarified by DEC-EVO-03.5 | Driver Management | [Decision Log](../database/database-evolution-decision-log.md) | توضيح `.5` | مفاهيمي |
| DEC-EVO-03.2 | رخص متعددة وإصدارات لبياناتها | Superseded by DEC-EVO-03.5 | Driver Management | [Decision Log](../database/database-evolution-decision-log.md) | `.5` | لا ينفذ |
| DEC-EVO-03.4 | إدخال بيانات الرخصة إداريًا | Partially superseded/revised by DEC-EVO-03.5 | Driver Management, Administration | [Decision Log](../database/database-evolution-decision-log.md) | `.5` | لا تخزن الحقول المفصلة بعد التصحيح |
| DEC-EVO-03.5 | التحقق البصري من الرخصة دون بيانات منظمة | Approved corrective conceptual decision | Driver Management, Administration, Mobile | [Decision Log](../database/database-evolution-decision-log.md) | المرجع الحاكم لنطاق البيانات | مفاهيمي؛ التنفيذ يحتاج مطابقة |
| DEC-EVO-03.6 | الضمانة التجارية للسائق المستقل | Approved conceptual | Driver Management, Administration | [Decision Log](../database/database-evolution-decision-log.md) | — | أثر التحديث على الحالة يبقى مفتوحًا |
| DEC-EVO-03.7 | تعدد مركبات السائق المستقل | Approved conceptual | Driver, Transport Resources | [Decision Log](../database/database-evolution-decision-log.md) | — | مفاهيمي؛ قيود التزامن مفتوحة |
| DRIVER-LIFECYCLE-01..34 | دورة السائق المستقل | Approved — implementation pending | Driver Management | [قرارات السائق](driver-lifecycle-decisions.md) | يقرأ مع DEC-EVO-03.5..7 | غير مكتمل تقنيًا |
| MERCHANT-LIFECYCLE-01..15 | دورة التاجر الفردي | Approved — implementation pending | Merchant Management | [قرارات التاجر](merchant-lifecycle-decisions.md) | — | مدد المراجعة وبعض التفاصيل مفتوحة |
| COMPANY-DRIVER-JOIN-01..07 | طلب السائق للانضمام لشركة | Approved — implementation pending | Driver, Transport Partner | [قرارات السائق](driver-lifecycle-decisions.md) | مستقل عن دعوة AD-043 | حالات/أدوار الشركة مفتوحة؛ لا سجل مكتمل |
| PC-MERCH-V1-01 | عدم حجب أول شحنة بسبب السجل التجاري | Under analysis; not Approved | Merchant, Transport Requests, Finance | [ADR §index](merchant-lifecycle-decisions.md)؛ [قرارات التاجر](merchant-lifecycle-decisions.md) | لا يتجاوز DEC-CUST-001 مؤقتًا | بانتظار حسم شروط المنتج |
| BE-REVIEW-01..05 | أجهزة/جلسات، App Lock، تغيير كلمة، الاستعادة، تعارض المسودات | Approved previously بحسب مراجعة Identity؛ التطبيق غير متحقق بالكامل | Identity, Mobile, Administration | [Identity review](identity-usermanagement-decisions-review.md) | — | PartiallyImplemented/NotVerified بحسب المراجعة |
| DEC-AUTH-01 | ترتيب مصادقة الحساب والقناة | Approved per PROP-005: كلمة المرور ثم حالة الحساب ثم Client Channel | Identity | [تصميم الجلسات](trusted-devices-and-sessions-design.md#login-order) | — | تغيير توثيقي؛ التنفيذ يحتاج تحققًا |
| DEC-DEV-01 | جلسة نشطة واحدة لكل مستخدم داخل كل Application Scope *(محدّث بـ `AD-052`: `Web Scope`, `ShipperApp Session Scope`, `DriverApp Session Scope`, `Admin Scope`)* | Approved per PROP-003 وAD-052 | Identity, Web/Mobile/Admin | [تصميم الجلسات](trusted-devices-and-sessions-design.md#session-scope-constraint) | يصحح وصف session الواحد غير المقيد بالنطاق؛ `AD-052` يحدد النطاقات الأربعة | DB constraint/implementation needs verification |
| DEC-REC-03 | تغيير رقم الهاتف عند توفر الرقم القديم | Approved per PROP-006: لا يتم تغيير الرقم أو إبطال الجلسات إلا بعد OTP ناجح؛ عند الإتمام تُبطل جميع الجلسات ورموز التحديث القائمة | Identity | [تصميم الجلسات](trusted-devices-and-sessions-design.md#phone-change) | سابقًا مؤجل؛ الحالة محدثة | التنفيذ يحتاج تحققًا |
| SMS-OTP-01 | تخزين/حدود OTP ذريًا عبر عدة نسخ Backend | Approved per PROP-007 | Identity | [تصميم الجلسات](trusted-devices-and-sessions-design.md#otp-persistence) | مرجع سابق مشار إليه؛ النص التنفيذي يحدد PostgreSQL كمرجع مشترك | الحقول والحجز تحتاج migration/تحقق |
| PWA-UPDATE-01 | تحديث ويب Prompt-on-Update | Approved بحسب مراجعة Identity؛ التنفيذ غير متحقق | Web | [Identity review](identity-usermanagement-decisions-review.md#L93) | — | NotVerified |
| MASTER-REVIEW-01 / BE-REVIEW-18 | مصفوفة الصلاحيات الكاملة | غير معتمد كقرار جديد؛ Default Deny معتمد بـ AD-048 | Administration, Identity | [تقرير المراجعة](identity-usermanagement-master-review-open-decisions.md) | لا تستنتج الصلاحيات الناقصة | الصلاحيات غير المغطاة ممنوعة حتى قرار صريح |

## Pending Owner Decisions

| المعرف/الموضوع | الحالة والسبب | المصدر |
|---|---|---|
| PC-MERCH-V1-01 | تبقى أسئلة سياسة التاجر الفردي مفتوحة؛ القواعد الحالية تستمر مؤقتًا، ولا يطبق استثناء غير محسوم | [قرارات التاجر](merchant-lifecycle-decisions.md) |
| أهلية الأشكال القانونية حسب النشاط | لا تعتمد مصفوفة دون مصدر قانوني موثق؛ `UM-REVIEW-14` يسجل Blocked | [User Management spec](user-management-module-technical-specification.md) |
| تفسير مهلة 14 يومًا | قرار دورة الترخيص يظل مربوطًا بالنص المعتمد في DEC-PRT-001، لكن معنى بداية/نهاية فترة السماح وتطبيقها لا يوسع قانونيًا حتى مطابقة النص الأصلي؛ التحفظ محفوظ | [User Management spec](user-management-module-technical-specification.md#L146) |
| أدوار الشركة في قبول طلب السائق وحالاته | تفاصيل صلاحيات المنشأة وحالات الطلب الدقيقة لم تحسم | [قرارات السائق](driver-lifecycle-decisions.md) |
| الحالة الوظيفية للهوية مقابل Disabled/Suspended في الدخول | ترتيب التحقق حُسم؛ تفاصيل سلوك الحالات وحالات التظلم/المراجعة تظل حسب النقاط المفتوحة في المراجع | [Identity review](identity-usermanagement-master-review-open-decisions.md) |

## Superseded Decisions

| القرار | استبدل/نقح بـ | الأثر | المصدر |
|---|---|---|---|
| AD-016 | AD-028 Approach C | لا يستخدم نموذج المسودة المنفصلة القديم | [ADR](architecture-decision-records.md#L84) |
| AD-027 ونطاق AD-031 القديم | AD-044/045/047 | تبقى المعرفات لأثر التاريخ؛ AD-047 يحدد PrimaryIntent والهوية البشرية | [ADR](architecture-decision-records.md#L272) |
| AD-032 | AD-033 | أُلغي اشتراط نشاط التاجر | [ADR](architecture-decision-records.md#L426) |
| DEC-EVO-03.2 | DEC-EVO-03.5 | لا تحفظ بيانات الرخصة المنظمة/الإصدارات وفق `.2` | [Decision Log](../database/database-evolution-decision-log.md#L44) |
| أجزاء من DEC-EVO-03.4 | DEC-EVO-03.5 | يستمر الفحص البصري فقط؛ تلغى حقول إدخال الرخصة | [Decision Log](../database/database-evolution-decision-log.md#L45) |
| تعارض AD-037/AD-042 في توقيت نمط السائق | DEC-DRV-001 | محسوم: بعد تقديم الهوية والرخصة Submitted، دون انتظار الاعتماد النهائي | [Driver decisions](driver-lifecycle-decisions.md) |
| `DEC-D1` | DEC-DEV-05 | حوار اختيار أول جهاز رئيسي ملغى؛ أول جهاز يصبح Primary تلقائيًا | [Session design](trusted-devices-and-sessions-design.md#L39) |

## Historical Decisions

- يحتفظ ADR الأصلي بـ AD-013..047 وتحديثاتها؛ لا تحذف المعرفات المستبدلة.
- يحتفظ سجل Database Evolution بالقرارات السابقة وتواريخها. DEC-EVO-03.2 و`.4` لا تحذفان؛ تسجلان كتاريخ مستبدل/منقح.
- `historical-execution-archive-transport-company.md` دليل تنفيذ تاريخي فقط، وليس قاعدة حالية. [الأرشيف](historical-execution-archive-transport-company.md)
- تقارير `historical review reports removed from the final structure` وتقارير بناء النظام القديمة ليست إثباتًا لحالة تنفيذ اليوم؛ الوقائع التقنية الحديثة في الجرد والكود فقط.

## Resolved Conflicts

| الموضوع | التسوية المعتمدة | ما يبقى مفتوحًا |
|---|---|---|
| Outbox مقابل التنسيق المباشر | AD-030 هو الأساس داخل العملية؛ AD-040 استثناء محدود للتقديم الأول الموحد وإشعارات In-App، بلا broker أو تعميم | نطاق أحداث In-App التي أُوصلت فعليًا قيد التحقق |
| توقيت اختيار نمط السائق | DEC-DRV-001 يحسمه بعد تقديم الهوية والرخصة بحالة Submitted؛ AD-042 تعارضه التاريخي لا يعيد فتحه | تفاصيل التنفيذ |
| رخصة السائق | DEC-EVO-03.5 هو المصدر الحاكم: الصور والطلب والنتيجة والتدقيق؛ لا بيانات رخصة منظمة ولا OCR | مدى مواءمة الكود والتخزين |
| فصل الموديولات | ثمانية حدود معتمدة؛ Driver/Merchant/Transport Partner لها فصل مشروع وعقود، مع Persistence انتقالية في UserManagement | فصل DbContexts والجداول/Migrations |
| تحقق Login | بعد صحة كلمة المرور: حالة الحساب أولًا ثم Client Channel | رسائل الحالات والسياسة التفصيلية للحساب تظل حسب المصادر |

## Crosswalk: PROP-001..017 المعتمدة

المعرفات `PROP-*` معرفات تتبع للموافقة في TASK 02 وليست معرفات قرار دائمة. جرى ربطها بالقرار الأصلي، ولم يُعاد ترقيم القرارات القديمة. لا يتضمن الطلب تاريخ اعتماد مستقلًا؛ لذلك لا ينسب الفهرس تاريخًا للمقترحات.

| PROP | موضع الدمج/القرار الأصلي | ملاحظة الحالة |
|---|---|---|
| PROP-001 | AD-030/AD-040 وقرار مركز الإشعارات | الاستثناءان محددان؛ لا تعميم Outbox |
| PROP-002 | `database/README.md` وDEC-EVO في Decision Log | Decision Log هو مرجع الحالة؛ رأس التحليل لا يعلوه |
| PROP-003 | DEC-DEV-01 وتصميم الجلسات | جلسة نشطة لكل مستخدم داخل Application Scope |
| PROP-004 | `architecture/README.md` | منطقي/بنيوي/فيزيائي مراحل منفصلة |
| PROP-005 | DEC-AUTH-01 وتصميم Login | كلمة المرور ثم حالة الحساب ثم Client Channel |
| PROP-006 | DEC-REC-03 وتصميم استعادة/تغيير الهاتف | تحديث الرقم وإبطال الجلسات بعد OTP ناجح فقط |
| PROP-007 | SMS-OTP-01 وتصميم OTP | تخزين مشترك ذري وحدود متزامنة بين نسخ Backend؛ لا تضف أرقام حدود غير منصوص عليها |
| PROP-008 | AD-043 وDEC-DRV-001 وخريطة الموديولات | Driver Management يملك سجل العلاقة؛ Transport Partner يقرر عبر Coordinator |
| PROP-009 | AD-040 و`architecture/README.md` | إشعارات عادية In-App عبر المركز؛ OTP في Identity |
| PROP-010 | AD-048 | Default Deny؛ لا صلاحيات موظف مستنتجة |
| PROP-011 | PC-MERCH-V1-01 وقرارات التاجر | لا استثناء؛ القواعد الحالية تستمر مؤقتًا حتى الحسم |
| PROP-012 | UM-REVIEW-14 | لا مصفوفة قانونية دون سند رسمي موثق |
| PROP-013 | DEC-PRT-001/UM-REVIEW-09 | نحافظ على النص المعتمد والتحفظ على تفسير 14 يومًا حتى مطابقة المصدر |
| PROP-014 | AD-049 وهذا الفهرس | الفهرس يشير ولا ينسخ؛ مواصفات Features لا تعيد تسجيل النص |
| PROP-015 | DEC-DRV-001 وAD-042 | التوقيت حُسم؛ تصحيح الإشارة التاريخية |
| PROP-016 | DEC-EVO-03.5 | المرجع النهائي لنطاق بيانات رخصة القيادة |
| PROP-017 | AD-050 و`architecture/README.md` | الثمانية مصنفة؛ Finance/Offers/TransportRequests/Trips مستقبلية وSupport قيد التقييم |
