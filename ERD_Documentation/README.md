# دليل التوثيق الشامل لنموذج البيانات ومخطط الكيانات والعلاقات (ERD) — مشروع حمولة

**تاريخ الاعتماد والتحديث:** 2026-11-17  
**الإصدار:** Version 1.0 (معتمد وفق Chen Conceptual Stage 6 Corrected)  
**الحالة:** معتمد رسمياً (`Approved`)  
**المشروع:** منصة حمولة للخدمات اللوجستية والنقل الثقيل والمتوسط (Hamoola Logistics Platform)

---

## 📌 1. نظرة عامة وفلسفة التصميم المعماري للبيانات (Architecture Philosophy)

يُعد نموذج البيانات ومخطط الكيانات والعلاقات (Entity Relationship Diagram - ERD) العمود الفقري الرقمي لمنصة **حمولة (Hamoola)**. صُمم هذا النموذج ليخدم سوق النقل والخدمات اللوجستية في الجمهورية اليمنية والربط الإقليمي عبر المنافذ البرية والموانئ، مع استيعاب التنوع الكبير في طبيعة المستخدمين (أفراد ومؤسسات)، ومتطلبات الأمان والضمان المالي، ومرونة التفاوض والتشغيل الميداني.

### ركائز التصميم المعماري (Core Architectural Principles):

1. **الفصل الدقيق بين الهوية والملف التعريفي (Identity vs. Profile Separation):**
   - كيان `User` مسؤول حصرياً عن بيانات الاعتماد الأساسية، الدخول، وتوثيق رقم الهاتف.
   - الملفات التشغيلية مفصولة بحسب طبيعة المستخدم: `UserProfile` للأفراد الطبيعيين، `ServiceRequesterProfile` لطلب الخدمة التجاري والشخصي، `DriverProfile` للسائقين والبيانات التشغيلية، و `TransportOfficeProfile` للكيانات الاعتبارية (مكاتب وشركات النقل).

2. **المرونة والامتثال القانوني في التوثيق (Dynamic Document Verification Engine):**
   - فصل أنواع الوثائق `DocumentType` و `VehicleDocumentType` كقوائم ديناميكية تتيح للمنصة إضافة أو تعديل متطلبات التوثيق دون تغيير هيكلية قاعدة البيانات.
   - دعم التوثيق الصارم من خلال طلبات التحقق المستقلة `VerificationRequest` وصور التحقق الحية (Selfie with ID) وصور الوجهين للوثائق الرسمية.

3. **دورة حياة متعددة المراحل لطلبات النقل والعروض (Lifecycle & Multi-Publication Architecture):**
   - فصل الحمولة `Cargo` عن طلب النقل `TransportRequest`؛ فالحمولة هي الأصل المادي المملوك للتاجر، بينما طلب النقل هو العملية اللوجستية التنفيذية.
   - دعم إعادة نشر طلب النقل مرات متعددة عبر كيان مستقل `RequestPublication` دون فقدان سجل الطلب الأساسي.
   - هيكلية التفاوض الشجري `Negotiation Threading` عبر `ParentOfferId` لربط العروض المتبادلة وحفظ التاريخ التعاقدي بدقة تامة.

4. **الالتزام بالضمان المالي والوساطة الموثوقة (Escrow & Financial Integrity):**
   - لا تبدأ أي رحلة ميدانية، ولا تُكشف بيانات التواصل المباشر بين الطرفين، إلا بعد تأكيد الاتفاق `Agreement` وإيداع أجرة النقل كاملة كضمان مالي في المحفظة `WalletTransaction`.
   - فصل حسابات وأرصدة المستخدمين عن العمليات التشغيلية، مع إدارة طلبات الشحن `RechargeRequest` والسحب `WithdrawalRequest` وفق دورة تدقيق مالي صارمة.

5. **فصل مراحل التنفيذ الميداني وإثبات التسليم (Execution Separation & POD):**
   - تخصيص كيان `TripExecution` لإثبات مراحل التحميل والتسليم (Proof of Delivery - POD) بالصور والبيانات الميدانية واسم المستلم ورقم هاتفه.
   - دعم التتبع الجغرافي التاريخي غير الإلزامي عبر `TripLocation` بما يضمن استمرارية الرحلة في المناطق ذات التغطية الضعيفة للإنترنت.

---

## 🗂️ 2. فهرس وثائق الـ ERD وتوزيع النطاقات (Documentation Structure)

تم تنظيم هذا التوثيق في خمس ملفات تفصيلية متكاملة داخل المجلد `D:\HamoolaProject\ERD_Documentation\`:

```
ERD_Documentation/
│
├── README.md                                                        ← (هذا الملف) دليل التوثيق، الفهرس، وفلسفة التصميم المعماري
├── 01-سيناريوهات-العمل-Business-Scenarios.md                        ← سيناريوهات الأعمال المعتمدة ومراحل التشغيل والتحقق
├── 02-مواصفات-نطاقات-البيانات-Data-Domains.md                       ← المواصفات الدقيقة لـ 41 كياناً في 7 نطاقات بيانات
├── 03-مصفوفة-العلاقات-ودرجات-التعدد-Relationships-and-Cardinalities.md ← مصفوفة العلاقات (59 علاقة)، درجات التعدد، والقيود المرجعية
├── 04-مخططات-الكيانات-العلاقات-ERD-Diagrams.md                       ← المخططات البرمجية Mermaid والشرح التفاعلي لمخطط Draw.io
│
└── diagrams/
    └── ERD_Conceptual_Chen_Stage6_Corrected.drawio.html             ← المخطط المفاهيمي التفاعلي المعتمد (Chen Notation Stage 6)
```

---

## 🌐 3. ملخص نطاقات البيانات السبعة (The 7 Data Domains)

يتألف نموذج بيانات حمولة من **41 كياناً (Entities)** موزعة عبر **7 نطاقات تخصصية (Domains)**:

| النطاق (Domain) | عدد الكيانات | الكيانات المشمولة | الغرض الوظيفي |
|---|:---:|---|---|
| **Domain 1: Accounts & Identity** | 14 | `User`, `UserProfile`, `ServiceRequesterProfile`, `DriverProfile`, `TransportOfficeProfile`, `Address`, `BusinessType`, `VerificationRequest`, `VerificationDocument`, `DocumentType`, `DriverLicense`, `LicenseType`, `Role`, `Permission` | إدارة الحسابات، التحقق من الهوية، بروفايلات المستخدمين، العناوين، والتراخيص والصلاحيات. |
| **Domain 2: Service Providers & Vehicles** | 6 | `Vehicle`, `VehicleType`, `BodyType`, `VehicleDocument`, `VehicleDocumentType`, `MeasurementUnit` | أسطول المركبات، مواصفات الهياكل، وثائق الملكية والتأمين، ووحدات القياس المعتمدة. |
| **Domain 3: Cargo & Transport Requests** | 5 | `Cargo`, `CargoType`, `TransportRequest`, `RequestPublication`, `RequestStatusHistory` | الحمولات ومواصفاتها، طلبات النقل، خيارات استهداف النشر، وسجل تغييرات حالة الطلب. |
| **Domain 4: Offers & Agreements** | 2 | `Offer`, `Agreement` | عروض الأسعار، التفاوض بالعروض المقابلة (ParentOfferId)، وتثبيت الاتفاق النهائي الملزم. |
| **Domain 5: Trip & Execution** | 6 | `Trip`, `TripExecution`, `TripStatusHistory`, `TripLocation`, `TripIssue`, `Rating` | تنفيذ الرحلات الميدانية، إثبات التحميل والتسليم (POD)، التتبع، البلاغات والمشكلات، والتقييمات المتبادلة. |
| **Domain 7: Communication & Notifications** | 2 | `CommunicationLog`, `Notification` | سجل الاتصالات الخارجية (مكالمات / واتساب)، والإشعارات النظامية الفورية عبر التطبيق. |
| **Domain 8: Platform Management & Financials** | 6 | `PlatformManager`, `AdminActionLog`, `SystemSetting`, `Wallet`, `WalletTransaction`, `RechargeRequest`, `WithdrawalRequest` | إدارة المنصة، سجل تدقيق العمليات (Audit Log)، إعدادات النظام، والمحافظ والعمليات المالية والضمان. |

> [!NOTE]
> تم دمج نطاق العمليات المالية والوساطة الضامنة (Domain 6 سابقاً) بالكامل ضمن **Domain 8 (Platform Management & Financials)** لضمان تكامل الرقابة الإدارية والمالية وحماية حقوق المتعاملين في بيئة دفع متماسكة.

---

## 🎨 4. كيفية استعراض واستخدام مخطط Draw.io التفاعلي المعتمد

يحتوي مجلد `diagrams/` على المخطط التفاعلي المعتمد بالكامل وفق تدوين تشين المفاهيمي (Chen Conceptual ERD Stage 6):
- **اسم الملف:** [ERD_Conceptual_Chen_Stage6_Corrected.drawio.html](file:///D:/HamoolaProject/ERD_Documentation/diagrams/ERD_Conceptual_Chen_Stage6_Corrected.drawio.html)

### خطوات الاستعراض التفاعلي:
1. **الفتح المباشر في المتصفح:** انقر نقراً مزدوجاً على الملف أو افتحه عبر متصفح الويب (Google Chrome أو Microsoft Edge). سيتم تشغيل عارض Draw.io المتضمن تلقائياً، مع دعم التحريك بالسحب (Pan) والتكبير والتصغير (Zoom In/Out).
2. **التحرير والتصدير:** يمكنك النقر على زر **Edit** أو فتح الملف مباشرة في موقع [draw.io](https://app.diagrams.net) لتعديل التنسيق أو تصدير صور عالية الدقة بصيغة PNG أو PDF أو SVG.
3. **الطبقات والألوان:** المخطط مرمز بالألوان والرموز القياسية (مستطيل = كيان، معين = علاقة مع درجة التعدد، بيضاوي = خاصية مع تسطير المفاتيح الأساسية PK).

---

## 🔗 5. الارتباط مع معمارية النظام ومراجع المشروع

- **معمارية الـ Backend:** يتوافق هذا الـ ERD بدقة تامة مع قرارات المعمارية في [ADR-009 معمارية الـ Backend](file:///D:/HamoolaProject/docs/02-القرارات-المعمارية/ADR-009-معمارية-الـBackend.md) واختيار قاعدة بيانات **PostgreSQL** كنظام إدارة قواعد البيانات المعتمد.
- **تطبيق Flutter:** تم تصميم الكيانات لتنعكس مباشرة كـ Entities و Models في طبقة Domain & Data في تطبيق الموبايل Flutter المعتمد على نمط Clean Architecture.
- **التوثيق العام:** تم ربط هذا التوثيق بدليل التوثيق الرئيسي [00-دليل-التوثيق.md](file:///D:/HamoolaProject/docs/00-دليل-التوثيق.md) وسجل التغييرات [09-سجل-التغييرات.md](file:///D:/HamoolaProject/docs/09-سجل-التغييرات.md).

> [!IMPORTANT]
> لا يُسمح بتعديل هيكل الكيانات أو العلاقات أو إضافة حقول جديدة دون إعداد وثيقة قرار معماري (ADR) واعتمادها رسمياً من Lead المشروع وتحديث هذا التوثيق ومخطط Draw.io بالتوازي.
