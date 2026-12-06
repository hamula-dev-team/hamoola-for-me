# معمارية منصة حمولة

هذا الملف مدخل معماري موجز يصف البنية الحالية والحدود المستهدفة. القرار الأصلي يبقى في مصدره المفهرس في [`decisions/INDEX.md`](decisions/INDEX.md)، ووثائق قاعدة البيانات في [`database/README.md`](database/README.md). وجود التنفيذ لا يعني اعتماد قاعدة وظيفية، وحالة الاعتماد لا تعني اكتمال التنفيذ.

## المعمارية الحالية والمستهدفة

الـ Backend تطبيق Modular Monolith يستضيفه `Hamoola.API`. التطبيقات (Mobile وواجهات الويب) طبقات عرض تتصل بعقود API، وليست Business Modules. قواعد الأعمال والتحقق الملزم والصلاحيات وملكية الموارد وحالة البيانات يفرضها Backend؛ التحقق في العميل لتحسين التجربة فقط. التنظيم المستهدف داخل كل موديول طبقي (APIs, Application, Domain, Infrastructure)، وداخل الطبقات حسب Feature عند وجود حاجة فعلية. `BuildingBlocks` قدرة تقنية مشتركة للعقود والأدوات والبنية التحتية، ولا ينبغي أن يملك قواعد مجال تجاري.

الهدف هو ثمانية Business Modules بحدود ملكية بيانات وعقود واضحة، مع بقاء تفاصيل التنفيذ التدريجي موثقة أدناه. لا يعني فصل API أو المشروع فصل قاعدة البيانات أو EF Core.

## الموديولات التجارية الثمانية

| الموديول | المسؤولية والملكية الأساسية | الحالة الفيزيائية الحالية |
|---|---|---|
| **Identity & Access Management** (`Hamoola.Identity`) | حساب الدخول وبيانات الاعتماد، OTP الخاص بالمصادقة، الجلسات والرموز، استعادة كلمة المرور وحالة الدخول والأدوار التقنية. لا يملك الهوية القانونية أو ملفات KYC. | مشروع مستقل و`ApplicationIdentityDbContext` ومخطط `identity`. |
| **User Management** (`Hamoola.UserManagement`) | الهوية البشرية الأساسية والملف الشخصي المشترك ومسودته ووثائق الهوية وعملية التسجيل. لا يملك قرار المراجعة الإدارية. | مشروع وسياق EF Core مستقلان حاليًا، لكنه يستضيف انتقاليًا Persistence لكيانات Driver وMerchant وTransport Partner في `user_management`. |
| **Administration & Verification** (`Hamoola.Administration`) | قضايا المراجعة والحجوزات والقرارات وسجل التدقيق والحوكمة الإدارية. لا يملك البيانات الأصلية أو وثائق المجالات الأخرى. | مشروع و`AdministrationDbContext` ومخطط `administration`. |
| **Driver Management** (`Hamoola.DriverManagement`) | الملف المهني للسائق، متطلبات ورخص السائق وفق `DEC-EVO-03.5`، الأهلية وعلاقة السائق بشريك النقل. لا يملك الهوية البشرية أو المركبات. | مشروع وواجهات/عقود تسجيل مستقلة؛ Persistence ما زال في `UserManagementDbContext` ومخطط `user_management`. |
| **Merchant Management** (`Hamoola.MerchantManagement`) | ملفات التاجر والأنشطة والأشكال القانونية والوثائق التجارية وأهلية الصفة التجارية. لا يملك الهوية البشرية أو Cargo/العروض. | مشروع وواجهات/عقود تسجيل مستقلة؛ Persistence ما زال في `UserManagementDbContext` ومخطط `user_management`. |
| **Transport Partner Management** (`Hamoola.TransportPartnerManagement`) | منشأة شريك النقل وملفات التأسيس والتراخيص والجهات المصدرة والأهلية. لا يملك المركبات أو السائقين أو قرار المراجعة. | مشروع وواجهات/عقود تسجيل مستقلة؛ بيانات المكتب والشركة ما زالت في `UserManagementDbContext` ومخطط `user_management`؛ توحيدها مع `OrganizationProfile` مستهدف لاحق. |
| **Transport Resources Management** (`Hamoola.TransportResources`) | المركبات والقاطرات والمقطورات والوثائق والتوليفات وحقوق الاستخدام. لا يملك رخصة السائق أو قرار المراجعة. | مشروع و`TransportResourcesDbContext` ومخطط `transport_resources`. |
| **Notifications & Communication Management** (`Hamoola.Communication`) | مركز الإشعارات العادية داخل التطبيق، التوجيه والتخزين والقراءة ومنع التكرار. OTP المصادقة يبقى في Identity؛ قنوات SMS/Push ليست ضمن الملكية الحالية للمركز. | مشروع مفعّل و`CommunicationDbContext` ومخطط `communication` وواجهات `/api/notifications`. |

<a id="notifications-center"></a>

### مركز الإشعارات العادية داخل التطبيق

يملك `Hamoola.Communication` تخزين الإشعارات العادية وقراءتها وترقيمها ومنع التكرار. يرسل الموديول المالك للحدث طلب الإنشاء عبر `INotificationDispatchCoordinator`. يبقى OTP ورسائل المصادقة ضمن Identity، ولا تصبح رسائل SMS أو Push ملكية للمركز لمجرد وجوده. يقتصر Outbox على الاستثناءين الموثقين في AD-040.

### مجالات مفهرسة مستقبلًا وقيد التقييم

`Finance`, `OffersAgreements`, `TransportRequests` (ويشمل Cargo)، و`Trips` مجالات مستقبلية للفهرسة؛ لا يعني وجود مشاريع/مجلدات هيكلية أنها موديولات أعمال منفذة أو معتمدة. `Support` مجال قيد التقييم، ولا يستنتج من اسمه حد مستقل نهائي.

## ملكية البيانات والحدود

- يملك كل موديول بيانات مجاله وقرارات تعديلها. الإدارة تملك سجل القضية والقرار والتدقيق، ولا تملك الملف أو الوثيقة التي تراجعها.
- الهوية البشرية في User Management، حساب الدخول في Identity، والكيان الاعتباري مستقل عن الشخص. `PrimaryIntent` (`Shipper` «شاحن» / `Driver` «سائق» / `TransportPartner` «شريك نقل» وفق `AD-047` و`AD-051`) يوجه بداية التجربة ولا ينشئ حسابًا بشريًا ثانيًا، كما يستخدم التاجر الفردي والتاجر التجاري حساب `Shipper` نفسه عبر `ShipperWeb` (`WebPlatform`) و`Mobile` (`AD-054`).
- **ملكية التسجيل (`AD-053`):** `User Management` هو المالك لـ Feature تسجيل المستخدم وإنشاء حسابه وملفه البشري الأساسي (`RegistrationProcess` و`UserProfile`)، بينما يشارك `Identity` كموديول مساند لـ `ApplicationUser` و`OTP` و`VerificationProof` وكلمة المرور؛ ويتوحد التدفق الوظيفي بين الويب والموبايل (`PrimaryIntent ← البيانات الأولية ← إرسال OTP ← تحقق OTP ← كلمة المرور ← الإتمام`).
- **نطاقات الجلسات وصلاحية البوابات (`AD-052` و`AD-054`):** تُطبق سياسة الجلسة النشطة الواحدة داخل ثلاثة `Application Scopes` مستقلة (`Web Scope` المشترك بين `MainWeb`/`ShipperWeb`/`PartnerWeb`، و`Mobile Scope`، و`Admin Scope` المعزول)، مع فصل `Application Scope` عن `ClientChannel`، وعدم استخدام `PrimaryIntent` وحده لمنع الوصول إلى بوابة أخرى عند وجود صفة أو عضوية أو تفويض صالح (مع استمرار `Default Deny` — `AD-048`).
- Driver Management يملك سجل علاقة السائق بالشريك وفق الموافقة الوظيفية؛ Transport Partner Management يعرض قرارات المنشأة عبر عقد `Coordinator`. لا تنشأ نسختان لمصدر حقيقة العلاقة.
- المركبات وحقوقها في Transport Resources؛ يستطيع Driver Management الاستعلام عن الأهلية عبر عقد لا بقراءة جداول مباشرة.
- الشحن بصفة شخصية أو تجارية يتبع المالك المالي الذي يستنتجه Backend وفق `AD-046`؛ المجال المالي المستقبلي لا يغير ملكية الهوية أو المنشأة.
- المستندات الخاصة تخزن خارج قاعدة البيانات مع Metadata ومراجع محمية؛ الموديول الذي يملك المستند يملك قواعده، والقدرة التقنية المشتركة لا تقرر غرضه التجاري.

## العلاقات والتكامل

التكامل بين الموديولات يتم عبر عقود `BuildingBlocks/Contracts` (`Reader`, `Gate`, `Coordinator`) وعبر Composition Root في `Hamoola.API`. يمنع الوصول المباشر إلى جداول موديول آخر وForeign Keys العابرة للمخططات وفق القرار المعماري القائم. جدول مختصر:

| المصدر | الهدف | سبب العلاقة / العقد | الحالة |
|---|---|---|---|
| User Management | Identity | إنشاء حساب الدخول والتحقق من OTP عبر عقود التسجيل | منفذ |
| Administration | Identity | حالة الحساب والحوكمة والتدقيق | منفذ عبر العقود |
| User Management | Administration | تقديم قضية تحقق | منفذ عبر `IVerificationCaseIngestionService` |
| Administration | User Management | لقطات الهوية والترقية وطلب الاستكمال | منفذ عبر Coordinators/Readers |
| Administration | Driver / Merchant / Transport Partner | تطبيق قرار المراجع لدى مالك المجال | عقود/تسجيل موديولات موجودة؛ استمرار Persistence انتقالية لبعضها |
| Driver Management | User Management | قراءة حالة الهوية لأهلية السائق | عقد Reader؛ البيانات مملوكة لـ User Management |
| Driver Management | Transport Resources | قراءة حالة أهلية المركبة | عقد Reader؛ بيانات المركبة مملوكة لـ Transport Resources |
| Transport Resources | Administration | تقديم المركبة للمراجعة وقراءة نتيجة القرار | منفذ عبر عقود |
| Driver Management | Transport Partner Management | طلب/علاقة سائق بالشريك: Driver Management يملك السجل، والشريك يقرر عبر Coordinator | قاعدة ملكية معتمدة؛ تنفيذ العلاقة غير مكتمل |
| الموديول المالك للحدث | Communication | إنشاء إشعار In-App عادي عبر `INotificationDispatchCoordinator` | المركز منفذ؛ تغطية أحداث المجالات قيد توصيل العقود |

لا يُفترض وجود Event Bus عام. `AD-030` يحدد تنسيقًا داخل العملية بمعاملات محلية؛ `AD-040` يحد الاستثناءات المعتمدة للـ Outbox، وتفاصيل نطاقه في فهرس القرارات.

## الفصل البنيوي وPersistence الانتقالية

المشاريع المنفصلة و`ModuleRegistration` وEndpoints/عقود Application لموديولات Driver وMerchant وTransport Partner موجودة ومسجلة في `Hamoola.API`. هذا فصل منطقي وبنيوي جزئي. **الفصل الفيزيائي للبيانات غير مكتمل**: الفحص الحالي وجد `UserManagementDbContext` في User Management، ولا وجد DbContext مستقلة للموديولات الثلاثة؛ كما ظلت كيانات ومخططاتها ضمن `user_management`. فصل DbContext والجداول وMigrations وتوحيد TransportOffice/Company مراحل Database Evolution لاحقة ومقيدة بتبعياتها.

توجد contexts مستقلة حاليًا لـ Identity وAdministration وTransport Resources وCommunication. تبقى الجداول وMigrations الحالية وواجهات HTTP متوافقة أثناء الانتقال وفق الخطة المعتمدة، ولا يُستنتج اكتمال الفصل من أسماء المشاريع أو تسجيلها.

## التطبيقات والقدرات التقنية المشتركة

Flutter (`Mobile`) و`AdminWeb` و`MainWeb` (بوابة توجيه ونقطة دخول بقناة الوجهة) و`PartnerWeb` (قناة `PartnerWeb`) و`ShipperWeb` (قناة `WebPlatform`) واجهات/تطبيقات تخدم أكثر من موديول (ولا يوجد تطبيق `OfficeWeb` حاليًا). مسؤولية العميل: العرض، التنقل، حالة النماذج، التحقق المبدئي، تجهيز الطلب وعرض أخطاء الخادم. مسؤولية Backend: قواعد الأعمال والتحقق النهائي والصلاحيات والملكية وسلامة البيانات والمعاملات وIdempotency وآلات الحالات والتخزين الخاص. التحقق المزدوج جائز فقط عندما يكون تحقق العميل لتحسين UX وتظل قاعدة الخادم هي الملزمة.

`BuildingBlocks` وEF Core provider/configuration/storage adapters ووقت النظام والتوطين قدرات تقنية مشتركة؛ لا تجعلها وحدات أعمال. يجب أن تحدد عقود التكامل مالك البيانات والاتجاه، وتمنع التبعيات الدائرية.

## قاعدة البيانات والقرارات

- [فهرس القرارات وحالاتها ومصادرها](decisions/INDEX.md) هو مدخل القرار، وليس نسخة لنصوصه.
- [قاعدة البيانات وEvolution](database/README.md) تربط جرد As-Is بسجل قرارات التطور والتبعيات والخطة.
- قرار المالك وحالة التنفيذ وحالة التحقق حقول منفصلة. تغيّر المصدر التقني أو ينجح اختبار لا يمنح موافقة وظيفية تلقائيًا.
- المجالات المستقبلية لا تُفصّل كميزات أو نماذج بيانات معتمدة حتى صدور توجيه واعتماد مستقلين.

## حالة استخراج الموديولات

خطة الاستخراج الموثقة وصلت إلى اكتمال المشاريع والتسجيل والعقود المستقلة لـ Driver Management وMerchant Management وTransport Partner Management، وإلى تفعيل Communication ومركز إشعارات In-App. بقي الفصل الفيزيائي لجداول المجالات الثلاثة ودمج TransportOffice/TransportCompany مؤجلاً عمدًا ضمن Database Evolution؛ لا تزال كياناتها وعمليات EF Core في `UserManagementDbContext` ومخطط `user_management`. الخطة حافظت على 27 migration قائمة وعلى عقود HTTP، وأي نقل لاحق يتبع سجل Evolution. هذه الحالة تصف الأدلة المسجلة في خطة الاستخراج ولا تعني أن تحقق الاختبارات حديث أو أن الفصل الفيزيائي تم.

قواعد اتجاه الاعتماد: لا وصول مباشر إلى جداول موديول آخر؛ التكامل عبر عقود `Reader` و`Gate` و`Coordinator` في `BuildingBlocks/Contracts`، مع تركيب الخدمات في `Hamoola.API`. مخطط الاعتماد المنطقي لا يحتوي دورات حسب الخطة، والاستضافة الانتقالية في User Management تعتمد على العقود دون اعتماد عكسي من الموديولات المستخرجة.

## وثائق الميزات (`features`)

تُوثَّق الميزات الوظيفية للنظام بشكل مستقل باللغة العربية داخل مجلد [`features`](../../features/README.md) في جذر المشروع، مع الإشارة إلى القرارات المعتمدة ومصادرها داخل `docs/architecture/` دون نقلها أو تكرارها.
