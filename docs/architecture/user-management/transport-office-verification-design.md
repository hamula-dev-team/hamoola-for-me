# التصميم التفصيلي لتوثيق واعتماد مكاتب ووكالات النقل (`TransportOffice Verification`)

**الحالة:** مسودة تصميم تفصيلي للمراجعة والاعتماد (لا يتضمن أي تعديل حالي على الكود أو قاعدة البيانات)  
**النطاق المعماري:** `Hamoola.UserManagement` + `Hamoola.BuildingBlocks` + `Hamoola.Administration`  
**المرجع الحالي في الكود:** [`user-management-module-reference.md`](user-management-module-reference.md) | [`TransportOfficeProfile.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/TransportOfficeProfile.cs)

---

## 1. نطاق الموديول وأهدافه

### 1.1 الهدف
تمكين أصحاب حسابات `UserAccountType.TransportOffice` (المسجلين عبر قناة `ClientChannel.OfficeWeb`) من إتمام دورة توثيق واعتماد كاملة، مستقلة ومفصولة عن دورة اعتماد الهوية الشخصية، لتغطية مكاتب ووكالات نقل البضائع في الجمهورية اليمنية.

### 1.2 حدود النطاق
- **يشمل:**
  - حسابات `UserAccountType.TransportOffice` فقط (`ClientChannel.OfficeWeb`).
  - النشاطين المعتمدين: **مكتب نقل البضائع** و**وكالة نقل البضائع**.
  - الوثائق الخمس المعتمدة: (1) ترخيص مزاولة نشاط النقل، (2) السجل التجاري، (3) وثيقة تأسيس المنشأة، (4) هوية وصفة الممثل القانوني وإثبات التفويض عند الحاجة، (5) بطاقة الغرفة التجارية.
- **لا يشمل (خارج النطاق):**
  - حسابات `TransportCompany` (شركات النقل ذات الأساطيل)، `CompanyMerchant`، `IndividualMerchant`، `Driver`، `Customer`.
  - البطاقة الضريبية (`TaxNumber` / `TaxCard`) — مستبعدة تماماً لا إلزامياً ولا اختيارياً.
  - أي آلية OCR أو استخراج آلي للبيانات من الملفات المرفوعة (لا حالياً ولا مستقبلاً).
  - أي تمثيل بواسطة شخص ثالث غير صاحب الحساب.

---

## 2. القرارات المعتمدة نهائياً

| # | القرار | التفاصيل المعتمدة |
|---|---|---|
| **D1** | **الإدخال اليدوي الكامل (Zero OCR)** | يرفع المستخدم ملف الوثيقة ويدخل جميع الحقول يدوياً؛ لا يستخرج النظام أي بيانات من الملفات الآن أو مستقبلاً. يتحقق Backend من اكتمال الحقول وأنواعها واتساقها، ويطابق المراجع الإداري الملف المرفوع مع البيانات المدخلة. |
| **D2** | **فصل دورتي الاعتماد (`Strict Gate`)** | المرحلة 1: اعتماد الهوية الشخصية (`PersonalIdentity`)؛ المرحلة 2: فتح مسودة المنشأة المشتركة وتجهيز التراخيص بعد `IsIdentityApproved == true`؛ المرحلة 3: لا يصبح الحساب `Verified` إلا عند تحقق: `IsIdentityApproved == true && IsFoundationApproved == true` ووجود نشاط واحد على الأقل يحقق `AuthorizationStatus == Approved && CurrentApprovedVersionId != null` (ولا يُحتسب النشاط `Suspended` أو `Revoked`). إعادة فتح أو رفض أي دورة لا يلغي اعتماد الهوية الشخصية. |
| **D3** | **الشكل القانوني** | قبول كلا الشكلين: **المؤسسة الفردية** و**الشركات** بمختلف أشكالها القانونية المقبولة. |
| **D4** | **الممثل القانوني** | صاحب الحساب هو الممثل القانوني الوحيد المسموح به حالياً؛ تُعاد استخدام بيانات الهوية الشخصية المعتمدة (`OfficialIdentityPayload`) ووثائقها دون إعادة إدخالها أو رفعها. |
| **D5** | **الأنشطة المرخصة** | حصر النشاط في **مكاتب نقل البضائع** و**وكالات نقل البضائع** مع التمييز القانوني بينهما داخل بيانات الترخيص والتوثيق، وعدم التوسع لأنشطة نقل أخرى. |
| **D6** | **المستندات المنتهية الصلاحية** | السماح بإرسال المستندات المنتهية الصلاحية للمراجعة الإدارية (لا منع تلقائي عند الإرسال)؛ وتُبرز للمراجع الإداري بوضوح لاتخاذ قرار القبول أو طلب التحديث أو الرفض. |
| **D7** | **البطاقة الضريبية** | خارج نطاق المستندات والبيانات المطلوبة في هذا التصميم (لا إلزامية ولا اختيارية). |
| **D8** | **تعدد الأنشطة** | يُسمح لحساب `TransportOffice` بتوثيق النشاطين معاً (`CargoTransportOffice` و`CargoTransportAgency`) بشرط وجود ترخيص مستقل لكل نشاط؛ ولكل ترخيص بياناته ومستنداته ومراجعته وقرار اعتماده بصورة مستقلة دون اعتماد تلقائي متبادل. |
| **D9** | **الرفض النهائي** | بعد الرفض النهائي (`FinalRejected`) لطلب التوثيق، يُسمح لصاحب المكتب بإنشاء طلب جديد مع الاحتفاظ بالطلب السابق وجميع مستنداته ولقطاته وقرارات المراجعة وسجل التدقيق دون تعديل أو حذف؛ ولا يُعاد فتح الطلب المرفوض نفسه للتعديل. |
| **D10** | **تسلسل اعتماد المنشأة قبل إرسال التراخيص** | اعتماد المنشأة المشتركة (`IsFoundationApproved == true`) شرط مسبق **لإرسال** تراخيص الأنشطة للمراجعة الإدارية؛ يُسمح بتجهيز بيانات التراخيص ورفع ملفاتها مسبقاً بعد اعتماد الهوية، لكن يُمنع إرسالها قبل اعتماد المنشأة (`409 FOUNDATION_APPROVAL_REQUIRED`). |

---

## 3. تعارضات الوضع الحالي في الكود والحل المقترح

> بناءً على مراجعة الكود الحالي (دون تعديله الآن)، توجد التعارضات التالية التي يجب معالجتها عند التنفيذ:

| # | التعارض في الكود الحالي | المرجع في الكود | الحل المعماري المقترح |
|---|---|---|---|
| **C1** | `UserProfileDraftService` يفرض على `TransportOffice` رفع `CommercialRegistryPdf` و`TransportAuthorityLicensePdf` وتعبئة `SpecializedPayload` داخل مسودة `PersonalIdentity`. | [`UserProfileDraftService.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs#L438-L444), [`L1264-L1271`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs#L1264-L1271) | إزالة اشتراط `SpecializedPayload` و`CommercialRegistryPdf` و`TransportAuthorityLicensePdf` من `PersonalIdentity` لحساب `TransportOffice`، لتقتصر المرحلة 1 على الـ 12 حقلاً + 4 صور هوية فقط. |
| **C2** | `VerificationPromotionCoordinator` يرقّي `TransportOffice` إلى `VerificationStatus = "Verified"` بمجرد اعتماد `PersonalIdentity`. | [`VerificationPromotionCoordinator.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Coordinators/VerificationPromotionCoordinator.cs#L154-L162) | إضافة `UserAccountType.TransportOffice` إلى قائمة الاستثناء، بحيث لا يرقّى إلى `Verified` إلا عند تحقق: `IsIdentityApproved == true && IsFoundationApproved == true && (وجود نشاط واحد معتمد على الأقل)`. |
| **C3** | `DraftSubjectType` لا يحتوي على أنواع مستقلة لدورات مكتب النقل. | [`DraftSubjectType.cs`](../../../Hamoola-Backend/Backend/BuildingBlocks/Contracts/Verification/DraftSubjectType.cs) | إضافة ثلاث قيم مستقلة: `TransportOfficeFoundation = 8`, `TransportOfficeCargoOfficeLicense = 9`, `TransportOfficeCargoAgencyLicense = 10`. |
| **C4** | `TransportOfficeProfile` يحتوي على 4 حقول فقط منها `OfficeManagerName` كنص حر متعارض مع نموذج الممثل القانوني الموثق، ويفتقر لحقول الاعتماد المستقلة. | [`TransportOfficeProfile.cs`](../../../Hamoola-Backend/Backend/Modules/UserManagement/Domain/Entities/TransportOfficeProfile.cs) | توسيع `TransportOfficeProfile` بحقول المنشأة المشتركة (`IsFoundationApproved`, `ApprovedFoundationSnapshotId`, `FoundationVerifiedVersion`)، مع اعتبار `IsOfficeApproved` **خاصية مشتقة (`Computed`)** غير مخزنة في الجدول، وإيقاف `OfficeManagerName` لصالح `OfficialIdentityPayload`. |

---

## 4. رحلة التوثيق الكاملة ومخطط النطاقات الثلاثة (End-to-End Lifecycle)

```mermaid
flowchart TD
    A["1. إنشاء حساب TransportOffice عبر OfficeWeb"] --> B["2. اعتماد الهوية الشخصية (PersonalIdentity = 1)"]
    B --> C{"Strict Gate: IsIdentityApproved == true"}
    C -- "لا" --> D["409 IDENTITY_APPROVAL_REQUIRED"]
    C -- "نعم" --> E["فتح النطاقات الثلاثة المستقلة"]

    E --> F["النطاق 1: بيانات المنشأة المشتركة<br/>(TransportOfficeFoundation = 8)<br/>السجل + التأسيس + الممثل + الغرفة"]
    E --> G0["تجهيز وحفظ مسودات التراخيص مسبقاً<br/>(يُسمح بالحفظ والرفع فقط)"]
    F --> F1["FoundationDraftStatus / FoundationSubmissionCycleId<br/>-> IsFoundationApproved = true"]
    F1 --> Gate2{"بوابة D10: IsFoundationApproved == true"}
    G0 --> Gate2
    Gate2 -- "لا" --> Err2["منع الإرسال: 409 FOUNDATION_APPROVAL_REQUIRED"]
    Gate2 -- "نعم" --> GH["إرسال مستقل للتراخيص المرتبطة بـ ApprovedFoundationSnapshotId"]
    GH --> G["النطاق 2: ترخيص مكتب نقل بضائع<br/>(TransportOfficeCargoOfficeLicense = 9)"]
    GH --> H["النطاق 3: ترخيص وكالة نقل بضائع<br/>(TransportOfficeCargoAgencyLicense = 10)"]

    G --> G1["LicenseDraft (CargoOffice) -> IsApproved (CargoTransportOffice)"]
    H --> H1["LicenseDraft (CargoAgency) -> IsApproved (CargoTransportAgency)"]

    F1 --> V{"شرط التفعيل النهائي:<br/>IsIdentityApproved && IsFoundationApproved<br/>&& (>= 1 نشاط معتمد)"}
    G1 --> V
    H1 --> V
    V -- "تحقق" --> OK["VerificationStatus = Verified (VerifiedVersion = 1)<br/>التشغيل يقتصر على النشاط المعتمد فعلياً فقط"]
```

### تفاصيل المراحل:
1. **إنشاء الحساب:** تسجيل عبر `OfficeWeb` ينشئ `UserProfile` (`AccountType = TransportOffice`, `VerificationStatus = "Unverified"`, `IsIdentityApproved = false`) وسجلاً فارغاً في `transport_office_profiles`.
2. **اعتماد الهوية الشخصية (المرحلة 1):** تعبئة `CommonIdentityPayload` (12 حقلاً) ورفع 4 صور، ثم المراجعة الإدارية واعتماد `IsIdentityApproved = true`.
3. **تجهيز مسودات المنشأة والتراخيص (بعد اجتياز بوابة الهوية `IsIdentityApproved == true`):**
   - **النطاق 1 — بيانات المنشأة المشتركة (`Foundation`):** إدخال بيانات السجل التجاري، الشكل القانوني/التأسيس، صفة الممثل القانوني، وبطاقة الغرفة التجارية ورفع ملفاتها، وإرسالها كقضية مستقلة (`DraftSubjectType = TransportOfficeFoundation`).
   - **تجهيز مسودات التراخيص مسبقاً:** يُسمح للمستخدم بعد اعتماد الهوية بتعبئة وحفظ بيانات مسودات التراخيص ورفع ملفاتها مسبقاً وفحص جاهزيتها المبدئية؛ **لكن يُمنع إرسالها للمراجعة الإدارية** (`409 FOUNDATION_APPROVAL_REQUIRED`) إلا بعد تحقق `IsFoundationApproved == true` (القرار D10).
4. **إرسال ومراجعة التراخيص المستقلة (بعد `IsFoundationApproved == true`):**
   - **النطاق 2 — ترخيص مكتب نقل البضائع (`CargoTransportOffice`):** إرسال مسودة الترخيص (`DraftSubjectType = TransportOfficeCargoOfficeLicense`) مع تثبيت `SubmittedAgainstFoundationSnapshotId` و`SubmittedAgainstFoundationVersion` وقت الإرسال.
   - **النطاق 3 — ترخيص وكالة نقل البضائع (`CargoTransportAgency`):** إرسال مسودة الترخيص (`DraftSubjectType = TransportOfficeCargoAgencyLicense`) بصورة مستقلة تماماً عن النطاق 2، دون اشتراط اعتماد أحدهما قبل الآخر.
5. **الاعتماد النهائي والتشغيل:** يصبح الحساب `Verified` عند اعتماد الهوية الشخصية + اعتماد بيانات المنشأة المشتركة + اعتماد **نشاط واحد على الأقل**؛ وتقتصر الصلاحيات التشغيلية على الأنشطة المعتمدة فعلياً والصالحة تشغيلياً (`OperationalEligibility`).

---

## 5. فصل الدورات إلى ثلاثة نطاقات مستقلة و`Strict Gate`

### 5.1 مصفوفة الاستقلالية الكاملة (لا تعارض بين دورة المنشأة ودورتي النشاطين)

| البعد | الهوية الشخصية | النطاق 1: المنشأة المشتركة | النطاق 2: ترخيص مكتب النقل | النطاق 3: ترخيص وكالة النقل |
|---|---|---|---|---|
| **مكان المسودة** | `UserProfileDraft` (`DraftStatus`, `EditVersion`) | `UserProfileDraft` (`FoundationPayload`, `FoundationDraftStatus`, `FoundationEditVersion`, `FoundationSubmissionCycleId`) | `TransportOfficeLicenseDraft` (`ActivityKind = CargoTransportOffice`, `DraftStatus`, `EditVersion`, `SubmissionCycleId`) | `TransportOfficeLicenseDraft` (`ActivityKind = CargoTransportAgency`, `DraftStatus`, `EditVersion`, `SubmissionCycleId`) |
| **السجل الرسمي المعتمد** | `UserProfile` (`IsIdentityApproved`, `OfficialIdentityVersion`) | `TransportOfficeProfile` (`IsFoundationApproved`, `FoundationVerifiedVersion`, `ApprovedFoundationSnapshotId`) | `TransportOfficeActivityAuthorization` (`AuthorizationStatus`, `CurrentApprovedVersionId` في `TransportOfficeActivityLicenseVersion`) | `TransportOfficeActivityAuthorization` (`AuthorizationStatus`, `CurrentApprovedVersionId` في `TransportOfficeActivityLicenseVersion`) |
| **`DraftSubjectType`** | `PersonalIdentity (1)` | `TransportOfficeFoundation (8)` | `TransportOfficeCargoOfficeLicense (9)` | `TransportOfficeCargoAgencyLicense (10)` |
| **أثر `ActionRequired` أو `FinalRejected`** | يؤثر على الهوية فقط | يؤثر على دورة المنشأة فقط (لا يمس الهوية أو النشاطين) | يؤثر على `CargoTransportOffice` فقط (لا يمس المنشأة أو الوكالة) | يؤثر على `CargoTransportAgency` فقط (لا يمس المنشأة أو المكتب) |

> **حسم `IsOfficeApproved`:** لا توجد مسودة عامة للمكتب ولا عمود مخزن في قاعدة البيانات باسم `is_office_approved`؛ بل هي **خاصية منطقية مشتقة (`Computed`)** تتحقق فقط عند: `IsFoundationApproved == true` ووجود نشاط واحد على الأقل يحقق `AuthorizationStatus == Approved && CurrentApprovedVersionId != null` (ولا يُحتسب النشاط الموقوف `Suspended` أو الملغى `Revoked`).

### 5.2 نقاط `Strict Gate` الإلزامية في Backend (البوابة 1 + البوابة 2 وفق D10)
1. **البوابة 1 (`IsIdentityApproved == true`):** تتحقق مركزياً في جميع نقاط المنشأة (`/draft/foundation*`) والتراخيص (`/draft/licenses/{activityKind}*`)؛ وإلا `409 IDENTITY_APPROVAL_REQUIRED` (أو `403 ACCOUNT_TYPE_NOT_TRANSPORT_OFFICE` لغير مكاتب النقل).
2. **البوابة 2 (`IsFoundationApproved == true` — القرار D10):**
   - يُسمح بعد البوابة 1 بحفظ بيانات مسودات التراخيص ورفع ملفاتها وفحص جاهزيتها المبدئية (`GET/PUT/POST/DELETE/readiness`).
   - يُمنع إرسال أي ترخيص نشاط (`POST .../draft/licenses/{activityKind}/submit`) ما لم تكن المنشأة معتمدة (`IsFoundationApproved == true`)؛ وإلا تُرجع نقطة الإرسال `409 Conflict` برمز `FOUNDATION_APPROVAL_REQUIRED`.
   - بعد تحقق `IsFoundationApproved == true`، تُرسل وتُراجع وتُعتمد تراخيص المكتب والوكالة باستقلالية تامة دون اشتراط اعتماد أحدهما قبل الآخر.

---

## 6. الجداول التفصيلية للحقول والمستندات الخمسة (إدخال يدوي حصراً)

> **قاعدة عامة لأنواع الملفات:** عبر `DocumentUploadCoordinator` و`FileIntegrityValidator` (حد أقصى `15 MiB`، فحص Magic Bytes، SHA-256، تخزين فيزيائي بدون `bytea`).

### 6.1 الوثيقة 1: ترخيص مزاولة نشاط النقل (سجل مستقل لكل نشاط مُختار)

> **ملاحظة القرار D8:** يمكن أن يحتوي طلب التوثيق على **ترخيص واحد** (مكتب أو وكالة) أو **ترخيصين مستقلين** (مكتب نقل بضائع + وكالة نقل بضائع). كل سجل في مصفوفة التراخيص يحمل الحقول التالية مستقلةً عن الآخر:

| البيان المطلوب | اسم الحقل التقني المقترح | نوع البيانات | إلزامي أم اختياري؟ | التحقق الآلي والقيم المرجعية |
|---|---|---|---|---|
| **ملف الترخيص (مستقل لكل نشاط)** | للمكتب: `CargoOfficeLicensePdf` (أو `Front`/`Back`)<br>للوكالة: `CargoAgencyLicensePdf` (أو `Front`/`Back`) | ملف PDF أو صورة (`.jpg/.jpeg/.png`) | **إلزامي لكل نشاط مختار** | لا يُشترك ملف واحد بين النشاطين؛ كل نشاط يرفع ملف ترخيصه المستقل في `profile_documents`. |
| **نوع النشاط المرخص به** | `OfficeActivityKind` | Enum (`CargoTransportOffice = 1`, `CargoTransportAgency = 2`) | **إلزامي** | يميز قانونياً بين **مكتب نقل البضائع** و**وكالة نقل البضائع**؛ يمنع اختيار غيرهما. |
| **النص الحرفي للنشاط في الترخيص** | `LicensedActivityText` | نص (`string`, max 300) | **إلزامي** | إدخال يدوي لما ورد حرفياً في الترخيص للمطابقة الإدارية. |
| **رقم الترخيص** | `TransportLicenseNumber` | نص (`string`, max 80) | **إلزامي** | نص يقبل الأرقام والحروف والشرطات؛ غير فارغ. |
| **الجهة المصدرة (من الدليل)** | `IssuingAuthorityId` | `Guid?` (مرجع من `TransportLicenseIssuingAuthorityCatalog`) | **إلزامي** (ما لم يُختر "جهة أخرى") | يجب أن تكون الجهة `Active` ومخولة للمحافظة ونوع النشاط؛ أو اختيار `OtherIssuingAuthority`. |
| **اسم الجهة المصدرة (عند اختيار أخرى)** | `CustomIssuingAuthorityName` | نص (`string?`, max 200) | **مشروط** (إلزامي إذا كان الاختيار "جهة أخرى") | يُلزم المستخدم بإدخال اسم الجهة يدوياً وتُوسم القضية للمراجعة الإدارية الخاصة. |
| **المحافظة** | `LicenseGovernorateCode` | اختيار من قائمة محافظات الجمهورية (Catalog/Enum) | **إلزامي** | يتحقق آلياً من تغطية الجهة المصدرة لهذه المحافظة (إن كانت من الدليل). |
| **الفرع** | `LicenseBranchName` | اختيار من فروع الجهة أو نص (`string?`, max 150) | **اختياري** | يعتمد على ما إذا كان الترخيص صادراً من فرع أو من جهة مركزية. |
| **اسم المنشأة المرخصة** | `LicensedEntityName` | نص (`string`, max 250) | **إلزامي** | إدخال يدوي؛ يطابقه المراجع مع الاسم القانوني في السجل التجاري والتأسيس. |
| **فئة النقل** | `TransportCategory` | قائمة اختيار / نص (`string?`, max 100) | **اختياري** | قد لا تذكر بعض التراخيص فئة محددة؛ لا يمنع الإرسال إذا خلت الوثيقة منه. |
| **تاريخ الإصدار** | `LicenseIssueDate` | تاريخ (`DateOnly`, `yyyy-MM-dd`) | **إلزامي** | `LicenseIssueDate <= today`. |
| **تاريخ الانتهاء** | `LicenseExpiryDate` | تاريخ (`DateOnly?`, `yyyy-MM-dd`) | **اختياري** | إن وُجد: `LicenseExpiryDate >= LicenseIssueDate`. **يُسمح بإرسال المنتهي للمراجعة الإدارية.** |

### 6.2 الوثيقة 2: السجل التجاري (إعادة استخدام نموذج `CompanyMerchant`)

| البيان المطلوب | اسم الحقل التقني المقترح | نوع البيانات | إلزامي أم اختياري؟ | التحقق الآلي والقيم المرجعية |
|---|---|---|---|---|
| **ملف السجل التجاري** | `CommercialRegistryPdf` أو (`CommercialRegistryFront` + `CommercialRegistryBack`) | ملف PDF أو صورتان (`.jpg/.jpeg/.png`) | **إلزامي** | إعادة استخدام نفس أنواع مستندات `CompanyMerchant`. |
| **رقم السجل التجاري** | `CommercialRegistrationNumber` | نص (`string`, max 50) | **إلزامي** | غير فارغ؛ يحفظ الأصفار البادئة والفواصل. |
| **الاسم القانوني للمنشأة** | `LegalEntityName` | نص (`string`, max 250) | **إلزامي** | الاسم الرسمي في السجل التجاري. |
| **النشاط التجاري في السجل** | `RegisteredCommercialActivitiesText` | نص (`string`, max 500) | **إلزامي** | إدخال يدوي للنص الحرفي للأنشطة المسجلة في السجل التجاري بصورة مستقلة (دون ربط بجدول `merchant_selected_activities`). |
| **جهة الإصدار (مكتب السجل)** | `CommercialIssuingOffice` | نص (`string`, max 150) | **إلزامي** | يطابق `IssuingOffice` في `CompanyMerchantProfile`. |
| **تاريخ التسجيل / الإصدار** | `CommercialRegistrationDate` | تاريخ (`DateOnly`, `yyyy-MM-dd`) | **إلزامي** | `CommercialRegistrationDate <= today`. |
| **تاريخ الصلاحية / التجديد** | `CommercialRenewalOrExpiryDate` | تاريخ (`DateOnly?`, `yyyy-MM-dd`) | **اختياري** | إن وُجد: `>= CommercialRegistrationDate`. **يُسمح بإرسال المنتهي للمراجعة الإدارية.** |

### 6.3 الوثيقة 3: وثيقة تأسيس المنشأة (دعم المؤسسة الفردية + الشركات)

| البيان المطلوب | اسم الحقل التقني المقترح | نوع البيانات | إلزامي أم اختياري؟ | التحقق الآلي والقيم المرجعية |
|---|---|---|---|---|
| **تصنيف الشكل القانوني** | `EntityLegalNature` | Enum (`SoleProprietorship = 1`, `Company = 2`) | **إلزامي** | يحدد مسار التحقق لوثائق التأسيس. |
| **الشكل القانوني للشركة** | `LegalFormCode` + `OtherLegalFormName` | مرجع من `CompanyLegalFormCatalog` + نص عند اختيار `OtherRegisteredLegalForm` | **مشروط** (إلزامي إذا `EntityLegalNature == Company`) | يعيد استخدام الكتالوج الموجود (`LLC`, `JointStock`, `GeneralPartnership`, `LimitedPartnership`, `PartnershipLimitedByShares`, `OtherRegisteredLegalForm`). |
| **ملف/ملفات وثيقة التأسيس** | حسب الشكل القانوني (انظر القسم 7 أدناه) | ملف PDF واحد أو عدة ملفات (PDF / صور) | **إلزامي للشركات / اختياري للمؤسسة الفردية** | في المؤسسة الفردية يُكتفى بالسجل التجاري كإثبات للمنشأة، مع إمكانية رفع شهادة القيد الفردية اختيارياً؛ أما الشركات فتخضع لوثائق التأسيس في القسم 7. |
| **رقم وثيقة/قرار التأسيس** | `FormationDocumentNumber` | نص (`string?`, max 80) | **اختياري** | إدخال يدوي إن وُجد رقم مستقل على الوثيقة. |
| **تاريخ التأسيس / التوثيق** | `FormationDate` | تاريخ (`DateOnly?`, `yyyy-MM-dd`) | **اختياري** | إن وُجد: `FormationDate <= today`. |

### 6.4 الوثيقة 4: صفة الممثل القانوني وإثبات التفويض (إعادة استخدام هوية المرحلة 1)

> **تنفيذ القرار D4:** صاحب الحساب هو **الممثل القانوني الوحيد**، ولا يُسمح بتقديم الطلب بواسطة ممثل بديل. بيانات الاسم الرباعي ورقم الهوية وصور الهوية تُشتق تلقائياً من `UserProfile.OfficialIdentityPayload` المعتمدة في المرحلة الأولى، ولا يُطلب إعادة إدخالها أو إعادة رفع مستندات الهوية الشخصية المعتمدة مجدداً. وأي مستند تفويض/تعيين يُرفع إنما يثبت صفة **صاحب الحساب نفسه** في تمثيل المنشأة.

| البيان المطلوب | اسم الحقل التقني المقترح | نوع البيانات | إلزامي أم اختياري؟ | التحقق الآلي والقيم المرجعية |
|---|---|---|---|---|
| **بيانات هوية الممثل (الاسم + رقم الهوية)** | مشتقة للقراءة فقط من `OfficialIdentityPayload` | كائن مشتق (`Read-only`) | **معتمدة مسبقاً** | يتحقق `Strict Gate` من `IsIdentityApproved == true`. |
| **صفة الممثل القانوني** | `RepresentativeCapacity` | نص (`string`, max 150) | **إلزامي** | مثل: "مالك المؤسسة"، "المدير العام"، "الشريك المفوض"، "الوكيل المفوض". |
| **أساس التمثيل** | `RepresentationBasis` | Enum (`OwnerInRegistry = 1`, `CompanyDocuments = 2`, `AdministrativeAppointment = 3`, `CompanyAuthorization = 4`, `LegalPowerOfAttorney = 5`) | **إلزامي** | يحدد هل نحتاج رفع ملف تفويض إضافي أم تكفي وثائق السجل/التأسيس. |
| **ملف إثبات الصفة / التفويض** | `AdministrativeAppointmentDecision` / `RepresentativeAuthorization` / `LegalPowerOfAttorney` | ملف PDF أو صورة | **مشروط** | **لا يُطلب** إذا كان `OwnerInRegistry` (مؤسسة فردية باسم صاحب الحساب) أو `CompanyDocuments` (صفته مثبتة في عقد التأسيس/السجل). **إلزامي** في الحالات الأخرى. |
| **رقم التفويض / الوكالة وتاريخه وجهته** | `AuthorizationDocumentNumber`, `AuthorizationIssueDate`, `AuthorizationIssuingAuthority` | نص + تاريخ + نص | **اختياري / مشروط** عند رفع ملف تفويض | `AuthorizationIssueDate <= today`. |
| **تاريخ انتهاء التفويض** | `AuthorizationExpiryDate` | تاريخ (`DateOnly?`, `yyyy-MM-dd`) | **اختياري** | إن وُجد: `>= AuthorizationIssueDate`. **يُسمح بالمنتهي للمراجعة.** |

### 6.5 الوثيقة 5: بطاقة الغرفة التجارية

| البيان المطلوب | اسم الحقل التقني المقترح | نوع البيانات | إلزامي أم اختياري؟ | التحقق الآلي والقيم المرجعية |
|---|---|---|---|---|
| **ملف/صورة بطاقة الغرفة التجارية** | `ChamberOfCommerceCard` | صورة (`.jpg/.jpeg/.png`) أو PDF | **إلزامي** | صورة واضحة كاملة للبطاقة (أو PDF متعدد الصفحات). |
| **رقم العضوية** | `ChamberMembershipNumber` | نص (`string`, max 80) | **إلزامي** | إدخال يدوي؛ غير فارغ. |
| **جهة الإصدار** | `ChamberIssuingAuthority` | نص (`string`, max 150) | **إلزامي** | اسم الغرفة التجارية والصناعية بالمحافظة. |
| **تاريخ الصلاحية / الانتهاء** | `ChamberCardExpiryDate` | تاريخ (`DateOnly?`, `yyyy-MM-dd`) | **اختياري** | إن وُجد؛ **يُسمح بإرسال المنتهي للمراجعة الإدارية.** |

---

## 7. تصميم الشكل القانوني ومستندات التأسيس المقبولة

| الشكل القانوني | الوثيقة/الوثائق المطلوبة للخانة (3) | القاعدة والتحقق |
|---|---|---|
| **1. المؤسسة الفردية (`SoleProprietorship`)** | • **السجل التجاري يكفي** كإثبات للمنشأة.<br>• اختياري: رفع شهادة القيد الفردية أو وثيقة إضافية (`SoleProprietorshipFormationDocument`) إذا كانت متوفرة. | **قرار معتمد:** لا تُشترط وثيقة تأسيس مستقلة غير منطبقة على المؤسسة الفردية؛ وجود السجل التجاري يفي بالغرض، وإذا توفر مستند قيد إضافي يمكن رفعه اختيارياً. |
| **2. شركة ذات مسؤولية محدودة / مساهمة / توصية بسيطة / توصية بالأسهم** | `ArticlesOfAssociation` + `Bylaws`<br>**أو** `CombinedFormationDocument` | نفس قاعدة `CompanyLegalFormCatalog` المعتمدة في `CompanyMerchant`. |
| **3. شركة تضامن (`GeneralPartnership`)** | `ArticlesOfAssociation` (و`Bylaws` اختياري) أو `CombinedFormationDocument` | نفس قاعدة `CompanyLegalFormCatalog`. |
| **4. شكل قانوني آخر (`OtherRegisteredLegalForm`)** | `OtherFormationDocument` (أو `CombinedFormationDocument`) + إدخال `OtherLegalFormName` | يخضع تلقائياً لوسم `RequiresManualAdminReview = true`. |

---

## 8. التمييز بين مكاتب النقل ووكالات النقل + دليل الجهات المصدرة

### 8.1 التمييز القانوني والتشغيلي بين النشاطين
- **مكتب نقل البضائع (`CargoTransportOffice`):** منشأة تتوسط وتنظم عمليات نقل البضائع برياً وتربط الشاحنين بالناقلين ضمن نطاق نشاط المكاتب المرخصة.
- **وكالة نقل البضائع (`CargoTransportAgency`):** منشأة تمارس نشاط الوكالة التجارية/التمثيل أو تنظيم الشحن والنقل بالوكالة وفق ترخيص وكالة نقل البضائع.
- **التمثيل في النموذج:** حقل `OfficeActivityKind` إلزامي وخاص بكل سجل ترخيص/تفويض في `TransportOfficeActivityAuthorization` (ومسودته في `TransportOfficeLicenseDraft`)، وليس حقلاً في `TransportOfficeProfile` المشترك؛ ولا يُسمح بأي قيم أخرى خارج `CargoTransportOffice` و`CargoTransportAgency`.

### 8.2 دليل الجهات المصدرة لتراخيص النقل (`TransportLicenseIssuingAuthorityCatalog`)
لأن التراخيص في اليمن تصدر من جهات مركزية أو فروع هيئات أو مكاتب نقل بالمحافظات باختصاصات متفاوتة، يُنشأ جدول مُدار إدارياً:

| العمود | النوع | الوصف |
|---|---|---|
| `Id` | `Guid` | المعرف الفريد |
| `Code` | `string (60)` | رمز فريد للجهة (مثل `LTA-HQ-SAN`, `LTA-BR-ADN`) |
| `AuthorityNameAr` / `AuthorityNameEn` | `string (200)` | الاسم الرسمي للجهة |
| `AuthorityType` | Enum | `CentralAuthority` (هيئة مركزية) / `MinistryOffice` (مكتب وزارة) / `GovernorateBranch` (فرع محافظة) / `DelegatedLocalAuthority` (جهة محلية مفوضة) |
| `BranchName` | `string? (150)` | اسم الفرع (اختياري للجهات المركزية) |
| `GovernorateCode` | `string (50)` | المحافظة التي يقع فيها المقر/الفرع (`ALL` إذا كان الاختصاص وطنياً) |
| `GeographicScope` | Enum | `National` / `Governorate` / `Regional` |
| `AllowedGovernoratesJson` | `jsonb` | قائمة المحافظات المشمولة باختصاص الجهة |
| `AllowedActivityKindsJson` | `jsonb` | الأنشطة المخولة بإصدارها (`["CargoTransportOffice", "CargoTransportAgency"]`) |
| `LegalBasisReference` | `string (500)` | رقم وتاريخ القانون/القرار/التفويض الذي يثبت اختصاصها |
| `Status` | Enum | `Active` / `Suspended` / `Inactive` |
| `RequiresExtraVerification` | `bool` | وسم يظهر للمراجع الإداري عند الحاجة لتدقيق إضافي |

- **سياسة تعبئة الدليل:** يُنشأ الدليل ككتالوج قابل للإدارة عبر الإدارة (`Admin` / `SuperAdmin`) **دون إدراج أي جهات غير متحقق من اختصاصها القانوني مسبقاً**.
- **التمييز الصارم بين حالتي التحقق من الجهة المصدرة:**
  1. **جهة معروفة في الكتالوج ولكن غير مطابقة لاختصاص الترخيص:** إذا اختار المستخدم جهة من الدليل وكانت حالتها غير نشطة (`Suspended`/`Inactive`) أو لا يغطي اختصاصها المحافظة (`LicenseGovernorateCode`) أو نوع النشاط (`OfficeActivityKind`)، **يُمنع الإرسال آلياً** (`400 ISSUING_AUTHORITY_JURISDICTION_MISMATCH`).
  2. **جهة غير مدرجة في الكتالوج (`OtherIssuingAuthority`):** يُسمح للمستخدم بإدخال اسم الجهة يدوياً (`CustomIssuingAuthorityName`) وإرسال الطلب إلى **المراجعة الإدارية الخاصة** (`CustomIssuingAuthorityWarning`)، **دون اعتماد تلقائي ودون رفض تلقائي** لمجرد عدم وجودها في الكتالوج.

### 8.3 نموذج تعدد الأنشطة وفصل الحالة الحالية عن سجل الإصدارات التاريخية
لتمكين توثيق `CargoTransportOffice` و`CargoTransportAgency` معاً باستقلال تام (القرار D8 وD10)، وفصل الحالة التشغيلية الحالية عن دورة طلب التوثيق/التجديد وعن التاريخ غير القابل للتعديل:
1. **حالة دورة الطلب/التجديد vs حالة التفويض الحالي:**
   - حالات المراجعة والطلب (`Draft`, `Submitted`/`PendingReview`, `ActionRequired`, `FinalRejected`, `Approved`) تخص **دورة المسودة والطلب فقط** (`TransportOfficeLicenseDraft.DraftStatus` و`VerificationRequest.RequestStatus`)، ولا تُخزن في `TransportOfficeActivityAuthorization`.
   - **جدول الحالة الحالية (`TransportOfficeActivityAuthorization`):** سجل واحد لكل `(TransportOfficeProfileId, ActivityKind)` يمثل **الحالة الرسمية السارية حالياً فقط** بمصدر حقيقة وحيد هو `AuthorizationStatus` (`NotApproved`, `Approved`, `Suspended`, `Revoked`)، مع إلغاء تخزين عمود مكرر لـ `IsApproved` (تُشتق برمجياً كـ `AuthorizationStatus == Approved && CurrentApprovedVersionId != null`). ويشير هذا السجل إلى **الإصدار المعتمد الأحدث** عبر `CurrentApprovedVersionId` و`CurrentVersionNumber`، مع `LicenseExpiryDate`، و`LastReviewedFoundationSnapshotId`/`Version`، و`FoundationChangeReviewRecommended`.
2. **جدول الإصدارات التاريخية غير القابل للتعديل (`TransportOfficeActivityLicenseVersion`):** يُضاف فيه سجل جديد (`Immutable`) لكل اعتماد أو تجديد معتمد بمفتاح `(ActivityAuthorizationId, VersionNumber)`، ويحتفظ بصورة كاملة ومجمدة لكل إصدار تشمل:
   - `LicenseSnapshotId` و`VerificationRequestId` و`ApprovedLicenseDocumentId` وبيانات الترخيص لذلك الإصدار.
   - **مرجع التقديم التاريخي الثابت لذلك الإصدار (لا يتغير مطلقاً):** `SubmittedAgainstFoundationSnapshotId` و`SubmittedAgainstFoundationVersion`.
   - **مرجع المراجعة الإدارية عند اعتماد ذلك الإصدار:** `LastReviewedFoundationSnapshotId` و`LastReviewedFoundationVersion`، إضافةً إلى `ApprovedAtUtc` و`ApprovedByAdminId`.
- **أول ترخيص vs تجديد ترخيص معتمد:**
  - **أول ترخيص:** يكون `CurrentApprovedVersionId == null` و`AuthorizationStatus == NotApproved` (أو لم يُنشأ السجل بعد) حتى اعتماد أول إصدار؛ فلا توجد أهلية تشغيلية خلال المراجعة أو الرفض.
  - **تجديد ترخيص معتمد (`Version 1` سارٍ):** يظل `CurrentApprovedVersionId = Version1.Id` و`AuthorizationStatus == Approved` دون أي تغيير أثناء إرسال التجديد أو إرجاعه `ActionRequired` أو رفضه `FinalRejected`.
- **استقلالية المراجعة والاعتماد:**
  - إذا قُدّم النشاطان معاً، يراجع الإدارة كل ترخيص على حدة؛ فقد يُعتمد `CargoTransportOffice` ويُطلب استكمال أو يُرفض `CargoTransportAgency` (أو العكس) دون أن يؤثر أحدهما على الآخر.
  - لا يؤدي اعتماد أحد النشاطين إلى اعتماد الآخر تلقائياً.
  - يصبح الحساب `UserProfile.VerificationStatus = "Verified"` عند اعتماد الهوية الشخصية + بيانات المنشأة الأساسية + وجود نشاط واحد على الأقل يحقق `AuthorizationStatus == Approved && CurrentApprovedVersionId != null` (ولا يُحتسب النشاط `Suspended` أو `Revoked` حتى لو كان لديه إصدار ترخيص معتمد تاريخياً)؛ بينما تقتصر الصلاحية التشغيلية في المنصة على النشاط المعتمد فعلياً فقط.

### 8.4 دورة حياة كتالوج الجهات المصدرة وعدم الأثر الرجعي
1. **إضافة جهة جديدة:** تتم عبر `Admin`/`SuperAdmin` مع إلزامية إدخال `LegalBasisReference` (المرجعية القانونية أو قرار التفويض) و`AllowedGovernoratesJson` و`AllowedActivityKindsJson`، وتبدأ بحالة `Active`.
2. **تعديل الاختصاصات أو الإيقاف:** عند تعديل المحافظات/الأنشطة المصرح بها أو تغيير الحالة إلى `Suspended` أو `Inactive`، يُسجل التغيير في سجل تدقيق (`AdminAuditLog` + `AuthorityCatalogChangeHistory`) متضمناً المعرف الإداري، التاريخ، القيم قبل/بعد، والسبب القانوني.
3. **ضمان عدم الأثر الرجعي:** عند إرسال أي طلب توثيق، يُلتقط داخل `VerificationSnapshot.SnapshotDataPayload` نسخة مجمدة من بيانات الجهة وقت التقديم (`AuthorityId`, `AuthorityCode`, `AuthorityNameAr`, `AuthorityType`, `LegalBasisReference`, `GovernorateCode`)؛ وبالتالي أي تعديل أو إيقاف لاحق للجهة في الكتالوج **لا يغيّر اللقطات التاريخية أو القرارات المعتمدة مسبقاً**.

---

## 9. التحقق الآلي مقابل التحقق الإداري

### 9.1 التحقق الآلي (Backend)
1. **Strict Gate:** `IsIdentityApproved == true` لجميع نقاط المنشأة والتراخيص (وإلا `409 IDENTITY_APPROVAL_REQUIRED`)، و`IsFoundationApproved == true` عند إرسال أي ترخيص نشاط (`POST .../licenses/{activityKind}/submit`، وإلا `409 FOUNDATION_APPROVAL_REQUIRED`).
2. **التزامن المتفائل:** التحقق من `ExpectedEditVersion == draft.FoundationEditVersion` لدورة المنشأة، ومن `ExpectedEditVersion == licenseDraft.EditVersion` لدورة كل ترخيص نشاط (وإلا `409 CONCURRENCY_CONFLICT`).
3. **الاكتمال والأنواع:** التحقق من وجود الحقول الإلزامية، صحة `OfficeActivityKind`، صحة `EntityLegalNature` و`LegalFormCode`، ووجود المستندات المطلوبة وفق الشكل القانوني و`RepresentationBasis`.
4. **اتساق التواريخ:** عدم قبول أي تاريخ إصدار/تسجيل/تأسيس في المستقبل (`> today`)، وعدم قبول `ExpiryDate < IssueDate`. **يُسمح بإرسال المستندات المنتهية الصلاحية للمراجعة الإدارية، ولا يعني السماح بالإرسال اعتماد صلاحيتها التشغيلية**؛ بل تبرز للمراجع ليقرر قبولها أو طلب تحديثها أو رفضها وفقاً للمتطلبات القانونية والتنظيمية.
5. **الاختصاص:** إذا اختيرت جهة من الكتالوج، يُتحقق آلياً من `Status == Active` ومطابقتها لـ `LicenseGovernorateCode` و`OfficeActivityKind` (الجهة المعروفة غير المطابقة تُمنع آلياً). أما الجهة غير المدرجة (`OtherIssuingAuthority` + `CustomIssuingAuthorityName`) فتُقبل للإرسال وتُوسم للمراجعة الإدارية الخاصة.
6. **سلامة الملفات:** عبر `FileIntegrityValidator` (امتداد، Magic Bytes، حجم ≤ 15 MiB، SHA-256، منع تكرار نوع المستند النشط إلا عبر الاستبدال).
7. **حماية إعادة الإرسال:** منع الإرسال مع وجود مستندات `Rejected` لم تُستبدل (`409 REJECTED_DOCUMENTS_NOT_REPLACED`) أو عمليات رفع `PendingPromotion`.

### 9.2 المراجعة الإدارية (`Administration`)
تظهر للمراجع في `VerificationCase` بأحد الأنواع الثلاثة الصريحة (`DraftSubjectType`: `TransportOfficeFoundation`, `TransportOfficeCargoOfficeLicense`, `TransportOfficeCargoAgencyLicense`):
- مقارنة كل بيان مدخل يدوياً مع الملف المرفوع.
- **شارة تحذير واضحة (`ExpiredDocumentWarning`)** بجانب أي تاريخ منتهي الصلاحية (ترخيص، سجل تجاري، غرفة تجارية، تفويض).
- **شارة تحذير (`CustomIssuingAuthorityWarning`)** إذا كانت الجهة المصدرة غير مدرجة في الدليل.
- إمكانية تدقيق كل مستند على حدة (`DocumentAuditRecord`: `Accepted` / `Rejected` / `RequiresResubmissionOrClarification`) وتوجيه الرفض إلى (`Document` / `Field` / `GeneralClarification`).

---

## 10. حالات التوثيق والصلاحيات والاعتماد النهائي

### 10.1 حالات المسودات في النطاقات الثلاثة والفرق بين `ActionRequired` و`FinalRejected`
تمتلك كل من دورة المنشأة المشتركة (`FoundationDraftStatus`) ودورة كل نشاط (`TransportOfficeLicenseDraft.DraftStatus`) دورة حالة مستقلة:
`NotStarted` → `Draft` → `Submitted` → (`Approved` | `ActionRequired` | `FinalRejected`)

| الحالة | السلوك والانتقال المسموح داخل النطاق المعني | أثرها على الطلب/اللقطة السابقة | أثرها على النطاقات الأخرى والهوية |
|---|---|---|---|
| **`ActionRequired` (طلب استكمال/تعديل)** | تُفتح **نفس المسودة في ذلك النطاق فقط** (`DraftStatus = "ActionRequired"`, `EditVersion++`) لاستكمال النواقص أو استبدال المستندات المرفوضة وإعادة الإرسال (`SubmissionNumber` جديد على نفس `SubmissionCycleId`). | تبقى اللقطة السابقة محفوظة في `VerificationSnapshots` كمرجع تاريخي للرفض. | **صفر أثر** على `IsIdentityApproved` أو المنشأة أو النشاط الآخر. |
| **`FinalRejected` (الرفض النهائي)** | يُغلق الطلب المرفوض نهائياً في ذلك النطاق (`VerificationRequest.RequestStatus = "FinalRejected"`, `VerificationCase.Status = Completed`)، **ولا يُعاد فتح الطلب المرفوض نفسه للتعديل مطلقاً**. | يُحفظ الطلب المرفوض وجميع مستنداته ولقطاته وقرارات المراجعة وسجل التدقيق **غير قابلة للتعديل أو الحذف**. | **صفر أثر:** لا يغلق دورة المنشأة المشتركة، ولا يؤثر على النشاط الآخر، ولا يمس `IsIdentityApproved`. |

- **آلية إعادة تقديم النشاط المرفوض نهائياً (أو دورة المنشأة المرفوضة نهائياً):**
  - يطلب صاحب المكتب بدء دورة جديدة للنطاق المرفوض حصراً (`POST .../draft/licenses/{activityKind}/new-cycle` أو `POST .../draft/foundation/new-cycle`)؛ فينشئ النظام `SubmissionCycleId = Guid.NewGuid()` جديداً ومسودة نظيفة (`DraftStatus = "Draft"`, `EditVersion++`) مع إرفاق مستندات جديدة في `profile_documents` دون المساس بمستندات ولقطات الطلب المرفوض أو بالتراخيص الأخرى.

### 10.2 الصلاحيات
- **صاحب المكتب (`TransportOffice`):** قراءة/تعديل/رفع/حذف/فحص جاهزية/إرسال مسودته الخاصة فقط (التحقق من `userId` عبر `ClaimTypes.NameIdentifier` لمنع IDOR).
- **المراجع الإداري (`AdministrationPolicies.OperationsReviewer`: `Admin`, `VerificationReviewer`, `SuperAdmin`):** عرض القضايا في الطابور، استلام القضية (`Claim`)، معاينة اللقطة والمستندات، إصدار قرار الاعتماد أو الرفض مع تسجيل `AdminAuditLog`.
- **إدارة دليل الجهات المصدرة:** `Admin` أو `SuperAdmin` فقط لإضافة/تعديل/إيقاف جهات `TransportLicenseIssuingAuthorityCatalog`.

### 10.3 الاعتماد النهائي وترقية النطاقات الثلاثة
عند اعتماد أي قضية في `Administration` عبر `ITransportOfficeVerificationCoordinator`:
1. **عند اعتماد `TransportOfficeFoundation (8)`:** تحديث `TransportOfficeProfile` ببيانات المنشأة المعتمدة، وتعيين `IsFoundationApproved = true`، `ApprovedFoundationSnapshotId = snapshot.Id`، `FoundationVerifiedVersion++`، وتحديث `FoundationDraftStatus = "Approved"`.
2. **عند اعتماد `TransportOfficeCargoOfficeLicense (9)` أو `TransportOfficeCargoAgencyLicense (10)`:**
   - **تثبيت المرجع التاريخي ومعالجة اختلاف نسخة المنشأة أثناء المراجعة:** عند إرسال الترخيص، يُثبّت `SubmittedAgainstFoundationSnapshotId` و`SubmittedAgainstFoundationVersion` في لقطة الترخيص **ولا يتغيران مطلقاً** لا أثناء المراجعة ولا عند الاعتماد ولا بعده. عند محاولة الاعتماد في `PromoteTransportOfficeAsync`، يُقارن المرجعان بالنسخة الرسمية الحالية للمنشأة:
     - إذا لم تتغير نسخة المنشأة أثناء المراجعة: يُسجل `LastReviewedFoundationSnapshotId = SubmittedAgainstFoundationSnapshotId` و`LastReviewedFoundationVersion = SubmittedAgainstFoundationVersion`.
     - إذا تغيرت نسخة المنشأة أثناء المراجعة (`profile.FoundationVerifiedVersion != licenseSnapshot.SubmittedAgainstFoundationVersion`) وكان التغيير **غير جوهري**: يُسمح باعتماد الترخيص مع حفظ مرجع التقديم الأصلي ثابتاً، وتسجيل نسخة المنشأة الأحدث التي راجعها الموظف في `LastReviewedFoundationSnapshotId` و`LastReviewedFoundationVersion` وفي `AdminAuditLog`.
     - إذا تغيرت نسخة المنشأة أثناء المراجعة وكان التغيير **جوهرياً**: يُمنع الاعتماد الآلي الصامت؛ ويظهر للمراجع تنبيه إلزامي (`FoundationVersionChangedDuringReview`) ليقرر إما إرجاع الترخيص (`ActionRequired`) أو تأكيد الاعتماد صراحةً مع حفظ مرجع التقديم الأصلي ثابتاً، وتسجيل النسخة المراجَعة في `LastReviewedFoundationSnapshotId` و`LastReviewedFoundationVersion` مع السبب والمراجع والتاريخ في `AdminAuditLog`.
   - **إنشاء الإصدار التاريخي وتحديث المؤشر الحالي بصورة ذرية عند الاعتماد / التجديد (داخل Transaction واحدة):**
     1. يُنشأ سجل جديد **غير قابل للتعديل** في `TransportOfficeActivityLicenseVersion` برقم إصدار متسلسل (`VersionNumber = CurrentVersionNumber + 1`، أو `1` في أول ترخيص) يحمل `SubmittedAgainstFoundationSnapshotId`/`Version` الثابتين الخاصين بهذه الدورة، و`LastReviewedFoundationSnapshotId`/`Version` اللذين راجعهما الموظف عند الاعتماد، و`LicenseSnapshotId = snapshot.Id` و`ApprovedLicenseDocumentId`.
     2. تبقى جميع سجلات الإصدارات السابقة في `TransportOfficeActivityLicenseVersion` ولقطاتها وقراراتها محفوظة كما هي **دون أي تعديل أو حذف**.
     3. يُحدّث (أو يُنشأ في أول اعتماد) سجل الحالة الحالية في `TransportOfficeActivityAuthorization` بصورة ذرية ليشير إلى `CurrentApprovedVersionId` و`CurrentVersionNumber` الجديدين، وتحديث `LicenseExpiryDate`, `ApprovedLicenseDocumentId`, و`LastReviewedFoundationSnapshotId`/`Version`، وتحديث مسودة ذلك النشاط إلى `"Approved"`، **مع تطبيق قاعدتي الحماية:**
        - **حماية الإيقاف والإلغاء:** إذا كان النشاط في حالة `NotApproved` أو `Approved`: يصبح/يبقى `AuthorizationStatus = Approved`. أما إذا كان النشاط في حالة `Suspended` أو `Revoked`: يُحفظ الإصدار الجديد المعتمد تاريخياً وينتقل `CurrentApprovedVersionId` إليه، **لكن يبقى `AuthorizationStatus` كما هو (`Suspended` أو `Revoked`) ولا يُعاد تفعيل النشاط تلقائياً**؛ بل تتطلب إعادة التفعيل قراراً إدارياً مستقلاً وصريحاً وموثقاً في `AdminAuditLog`، وذلك **دون أي أثر على النشاط الآخر**.
        - **حماية تنبيه `FoundationChangeReviewRecommended`:** لا يُغلق اعتماد إصدار ترخيص جديد تنبيه `FoundationChangeReviewRecommended` تلقائياً إذا كان هناك تنبيه تغيير جوهري مفتوح للمنشأة؛ بل يظل التنبيه مفتوحاً حتى يُغلق بإجراء إداري صريح وفق القسم `10.4` مع تسجيل القرار والسبب والمراجع والتاريخ في `AdminAuditLog`.
3. **التحقق من بوابة التفعيل النهائي (`Verified`):** داخل Transaction واحدة، يتحقق المنسق من:
   `profile.IsIdentityApproved == true && office.IsFoundationApproved == true` ووجود نشاط واحد على الأقل يحقق `AuthorizationStatus == Approved && CurrentApprovedVersionId != null` (ولا يُحتسب النشاط `Suspended` أو `Revoked` حتى لو امتلك إصداراً معتمداً تاريخياً)؛
   وعند تحققها معاً، يتم تحديث `UserProfile.VerificationStatus = "Verified"` و`UserProfile.VerifiedVersion = 1` (مرة واحدة فقط)، وتصبح الخاصية المشتقة `office.IsOfficeApproved == true`.

### 10.4 آلية تحديث البيانات الرسمية بعد الاعتماد (`Non-Regression` ودورة تنبيه `FoundationChangeReviewRecommended`)
1. **تعديل بيانات المنشأة المشتركة بعد الاعتماد:** تُحفظ التعديلات في `UserProfileDraft.FoundationPayload` فقط (`FoundationDraftStatus = "Draft"`/`"Submitted"`)، بينما تبقى النسخة الرسمية السابقة في `TransportOfficeProfile` و`IsFoundationApproved == true` **وجميع الأنشطة المعتمدة (`CargoTransportOffice` / `CargoTransportAgency`) فاعلة وسارية تشغيلياً طوال فترة المراجعة**.
2. **إذا رُفض تحديث المنشأة (`ActionRequired` أو `FinalRejected`):** لا تُلغى النسخة الرسمية المعتمدة السابقة للمنشأة ولا تتعطل التراخيص المعتمدة، وتُحفظ لقطة الرفض تاريخياً.
3. **عند اعتماد التحديث الجديد للمنشأة — دورة تنبيه `FoundationChangeReviewRecommended` (دون إيقاف تلقائي):**
   - تتحدث `TransportOfficeProfile` و`FoundationVerifiedVersion++` مع الاحتفاظ باللقطة السابقة في `VerificationSnapshots`.
   - **التغييرات غير الجوهرية** (مثل: تجديد تاريخ السجل التجاري أو بطاقة الغرفة التجارية، أو تحديث رقم العضوية أو بيانات التفويض مع بقاء الاسم القانوني والشكل القانوني): تبقى التراخيص المعتمدة سارية وفاعلة دون تفعيل تنبيه مراجعة.
   - **التغييرات الجوهرية المفعِّلة للتنبيه** (وهي حصراً: تغيّر `LegalEntityName`، أو `EntityLegalNature`، أو `LegalFormCode`/`OtherLegalFormName`، أو `CommercialRegistrationNumber`):
     - **التفعيل والعرض:** لا تُوقف التراخيص المعتمدة تلقائياً؛ بل يُفعّل النظام تنبيهاً إدارياً على سجل الحالة الحالية (`TransportOfficeActivityAuthorization`) لكل نشاط معتمد لم تُراجع فيه النسخة الجديدة بعد (`FoundationChangeReviewRecommended = true`)، ويظهر في قائمة المراجعة الإدارية (`Administration`) مع عرض مقارنة بين `LastReviewedFoundationSnapshotId` (آخر نسخة منشأة روجعت لهذا الترخيص، إضافةً إلى `SubmittedAgainstFoundationSnapshotId` الأصلي المحفوظ في `CurrentApprovedVersion`) و`ApprovedFoundationSnapshotId` (النسخة الجديدة).
     - **المراجعة والإغلاق:** يراجع الموظف الإداري المخول أثر التغيير ثم يغلق التنبيه بأحد قرارين:
       1. `AcknowledgeAndKeepActive`: إقرار عدم التعارض وإغلاق التنبيه (`FoundationChangeReviewRecommended = false`) مع **تحديث `LastReviewedFoundationSnapshotId` و`LastReviewedFoundationVersion` على سجل الحالة الحالية فقط** إلى النسخة الجديدة وإبقاء الترخيص سارياً، **دون أي تغيير على `SubmittedAgainstFoundationSnapshotId` أو `SubmittedAgainstFoundationVersion` في أي سجل داخل `TransportOfficeActivityLicenseVersion`**، ومع حفظ القرار وسببه ومعرف المراجع وتاريخه في `AdminAuditLog`.
       2. `RequireLicenseUpdateOrSuspend`: إغلاق التنبيه وتوجيه طلب تحديث للترخيص أو إيقافه تشغيلياً بقرار إداري صريح مسجل في `AdminAuditLog`.
4. **تعديل/تجديد ترخيص نشاط معتمد (`Non-Regression` وحماية أهلية الإصدار السابق):**
   - عند وجود إصدار معتمد سابق (`CurrentApprovedVersionId != null` و`AuthorizationStatus == Approved`)، فإن إرسال طلب تجديد أو إرجاعه `ActionRequired` أو رفضه `FinalRejected` يحدّث **`TransportOfficeLicenseDraft.DraftStatus` و`VerificationRequest.RequestStatus` فقط**، **ولا يغيّر مطلقاً `TransportOfficeActivityAuthorization.AuthorizationStatus` أو `CurrentApprovedVersionId`**.
   - وبذلك تظل الأهلية التشغيلية للإصدار السابق قائمة وفق تاريخ صلاحيته (`LicenseExpiryDate`) وقرارات الإيقاف أو الإلغاء الإدارية (`Suspended`/`Revoked`) طوال دورة التجديد، ولا ينتقل `CurrentApprovedVersionId` إلا عند اعتماد التجديد الجديد ذرياً.
   - **انتهاء صلاحية الإصدار السابق أثناء مراجعة التجديد:** إذا انتهى `LicenseExpiryDate` للإصدار السابق (`Version 1`) أثناء فترة مراجعة التجديد، **يبقى `AuthorizationStatus = Approved` و`CurrentApprovedVersionId = Version1.Id`** دون تحويل حالة الاعتماد إلى `NotApproved`، بينما **تتوقف `OperationalEligibility` تلقائياً** (`LICENSE_EXPIRED`) حتى يُعتمد التجديد الجديد ذرياً.
   - أما في **أول ترخيص** (عندما يكون `CurrentApprovedVersionId == null`)، فلا يوجد إصدار سابق معتمد، لذا يبقى النشاط غير مؤهل تشغيلياً (`ACTIVITY_NOT_APPROVED`) طوال فترة المراجعة أو الاستكمال أو الرفض وحتى صدور أول اعتماد.

### 10.5 الفصل بين البيانات الرسمية، سجل الإصدارات التاريخية، ومراجع الملفات
لضمان عدم تكرار تخزين الملفات أو طمس تاريخ الإصدارات عند التجديد:
1. **الحالة التشغيلية الحالية (`TransportOfficeProfile` + `TransportOfficeActivityAuthorization`):** تمثل **الحالة التشغيلية السارية حالياً فقط** للمنشأة وللأنشطة المعتمدة، وتشير إلى أحدث إصدار معتمد (`CurrentApprovedVersionId`).
2. **سجل الإصدارات التاريخية غير القابل للتعديل (`TransportOfficeActivityLicenseVersion`):** يحفظ كل إصدار معتمد من الترخيص (`1, 2, 3...`) منفصلاً بمرجع التقديم الأصلي الثابت (`SubmittedAgainstFoundationSnapshotId`/`Version`) ومرجع المراجعة عند الاعتماد ومرجع لقطته ومستنده، دون أي تعديل أو حذف عند التجديد.
3. **مراجع الملفات المعتمدة (`ProfileDocument`):** تُخزن الملفات الفيزيائية مرة واحدة فقط في نظام التخزين الفيزيائي دون نسخ مكررة.
4. **اللقطات التاريخية (`VerificationSnapshot` + `VerificationSnapshotDocuments`):** تُنشأ عند كل إرسال كسجل **غير قابل للتعديل (`Immutable`)** يربط رقم التقديم (`SubmissionNumber`) بـ SHA-256 وقائمة المستندات الدقيقة والبيانات المجمدة وقت الإرسال.

### 10.6 الفصل بين دورة طلب التجديد، `AuthorizationStatus`، والأهلية التشغيلية (`OperationalEligibility`)
على غرار نمط الأهلية التشغيلية المعتمد في المنصة (`DriverOperationalEligibilityService`)، يُفصل تماماً بين ثلاث طبقات مستقلة، مع التمييز الصريح بين **اعتماد وثيقة الترخيص** و**اعتماد صلاحية تشغيل النشاط**:
1. **اعتماد وثيقة الترخيص (حالة دورة الطلب/التجديد `TransportOfficeLicenseDraft.DraftStatus` / `VerificationRequest.RequestStatus` + `TransportOfficeActivityLicenseVersion`):** يثبت صحة ومطابقة المستند الجديد وإضافته كإصدار تاريخي معتمد؛ ولا يؤثر فتح طلب تجديد أو رفضه على الترخيص الساري حالياً، كما لا يكفي اعتماد وثيقة التجديد وحدها لتجاوز قرار إيقاف أو إلغاء قائم.
2. **حالة التفويض وصلاحية تشغيل النشاط (`TransportOfficeActivityAuthorization.AuthorizationStatus` — مصدر الحقيقة الوحيد):** تحمل القيم الرسمية فقط: `NotApproved` | `Approved` | `Suspended` | `Revoked` (مع اشتقاق `IsApproved` برمجياً من `AuthorizationStatus == Approved && CurrentApprovedVersionId != null` دون تخزين عمود مكرر).
   - **قاعدة عدم التحويل عند الانتهاء:** لا تتحول `Approved` إلى `NotApproved` تلقائياً بمرور الزمن أو عند انتهاء صلاحية الإصدار السابق أثناء مراجعة التجديد؛ بل تبقى `Approved` تاريخياً.
   - **قاعدة حماية الإيقاف والإلغاء:** إذا كان النشاط `Suspended` أو `Revoked`، فإن اعتماد إصدار تجديد جديد يحفظ الإصدار الجديد في `TransportOfficeActivityLicenseVersion` **ولا يعيد تفعيل النشاط تلقائياً**؛ إعادة التفعيل تتطلب قراراً إدارياً مستقلاً وصريحاً وموثقاً في `AdminAuditLog`.
3. **الأهلية التشغيلية للنشاط (`OperationalEligibility`):** تُقيّم لحظياً عند كل استخدام تشغيلي (`ITransportOfficeOperationalEligibilityService`) وتشترط اجتماع الشروط التالية لكل نشاط على حدة:
   - `UserProfile.VerificationStatus == "Verified"` و`IsIdentityApproved == true`
   - `TransportOfficeProfile.IsFoundationApproved == true`
   - `AuthorizationStatus == Approved && CurrentApprovedVersionId != null` للنشاط المطلوب تشغيله
   - صلاحية تاريخ الترخيص للإصدار الحالي: `LicenseExpiryDate is null || LicenseExpiryDate >= todayUtc` (الترخيص المنتهي يوقف `OperationalEligibility` تلقائياً رغم بقاء `AuthorizationStatus == Approved`)
   - عدم وجود إيقاف أو إلغاء إداري (`AuthorizationStatus != Suspended && AuthorizationStatus != Revoked`)

وبذلك، لا يعني اعتماد وثيقة الترخيص إدارياً أن النشاط صالح للتشغيل إلى الأبد أو متجاوز لقرارات الإيقاف/الإلغاء، كما لا يؤدي فتح طلب تجديد أو رفضه إلى تعطيل الإصدار السابق الصالح. وتُرجع الخدمة أسباب منع صريحة (`LICENSE_EXPIRED`, `ACTIVITY_SUSPENDED`, `ACTIVITY_REVOKED`, `ACTIVITY_NOT_APPROVED`).

---

## 11. التصميم التقني المقترح (الكيانات، العقود، الخدمات، APIs)

### 11.1 التعديلات المقترحة على قاعدة البيانات (`user_management` schema)
1. **جدول `user_profile_drafts`:** إضافة أعمدة معزولة لدورة المنشأة المشتركة:
   - `office_foundation_payload` (`jsonb`, nullable)
   - `office_foundation_draft_status` (`varchar(50)`, nullable)
   - `office_foundation_edit_version` (`int`, concurrency token, default `1`)
   - `office_foundation_submission_cycle_id` (`uuid`, nullable)
   - `office_foundation_last_activity_at_utc` (`timestamptz`, nullable)
   - `office_foundation_updated_at_utc` (`timestamptz`, nullable)
2. **جدول جديد `transport_office_license_drafts`:** سجل مسودة مستقل لكل `(UserProfileId, ActivityKind)` (`DraftStatus`, `EditVersion`, `SubmissionCycleId`, `LicensePayload`, `UpdatedAtUtc`) لضمان استقلالية التعديل والإرسال والرفض النهائي بين النشاطين.
3. **جدول `transport_office_profiles`:** يضم بيانات المنشأة المشتركة (السجل التجاري، التأسيس، الممثل القانوني، الغرفة التجارية) وحالة اعتماد المنشأة (`is_foundation_approved`, `approved_foundation_snapshot_id`, `foundation_verified_version`, `approved_at_utc`) ومراجع المستندات المعتمدة الأساسية (بدون عمود `is_office_approved` المخزن لأنها خاصية مشتقة).
4. **جدول الحالة الحالية للنشاط `transport_office_activity_authorizations`:** سجل مستقل `1:N` مرتبط بـ `transport_office_profiles` بمفتاح فريد `(transport_office_profile_id, activity_kind)` يمثل الحالة الرسمية السارية حالياً فقط بمصدر حقيقة وحيد (`authorization_status`: `NotApproved` | `Approved` | `Suspended` | `Revoked`، دون عمود مكرر لـ `is_approved`)، مع `current_approved_version_id`, `current_version_number`, `approved_license_document_id`, `license_expiry_date`, `last_reviewed_foundation_snapshot_id`, `last_reviewed_foundation_version`, و`foundation_change_review_recommended`.
5. **جدول الإصدارات التاريخية `transport_office_activity_license_versions`:** جدول غير قابل للتعديل (`1:N` مرتبط بـ `transport_office_activity_authorizations` بمفتاح فريد `(activity_authorization_id, version_number)`) يحفظ لكل إصدار معتمد: `license_snapshot_id`, `verification_request_id`, `approved_license_document_id`, بيانات الترخيص المجمدة، **المرجع التاريخي الثابت (`submitted_against_foundation_snapshot_id`, `submitted_against_foundation_version`)**، ومرجع المراجعة عند الاعتماد (`last_reviewed_foundation_snapshot_id`, `last_reviewed_foundation_version`), `approved_at_utc`, `approved_by_admin_id`.
6. **جدول جديد `transport_license_issuing_authority_catalog` + `transport_license_authority_audit_logs`:** في schema `user_management` لإدارة الجهات المختصة وتوثيق الأساس القانوني وسجل تغييرات الاختصاص والإيقاف. لا يرتبط مكتب النقل بجدول `merchant_selected_activities`؛ بل يُحفظ النص الحرفي للأنشطة التجارية في `registered_commercial_activities_text` بصورة مستقلة.

### 11.2 العقود والخدمات المقترحة
- **`Hamoola.BuildingBlocks`:**
  - تحديث `DraftSubjectType.cs` بإضافة: `TransportOfficeFoundation = 8`, `TransportOfficeCargoOfficeLicense = 9`, `TransportOfficeCargoAgencyLicense = 10`.
  - إضافة `ITransportOfficeVerificationCoordinator` و`ITransportOfficeActionRequiredCoordinator` (على غرار `ICommercialVerificationCoordinator` و`IDraftActionRequiredCoordinator`).
- **`Hamoola.UserManagement`:**
  - `Application/Features/TransportOffices/`:
    - `TransportOfficeFoundationContracts.cs` & `TransportOfficeLicenseContracts.cs`
    - `TransportOfficeDocumentTypes.cs`
    - `TransportOfficeDateValidator.cs` (أو مشاركة `DocumentDateConsistencyValidator`)
    - `TransportLicenseAuthorityContracts.cs`
  - `Infrastructure/Drafts/TransportOfficeFoundationDraftService.cs` & `TransportOfficeLicenseDraftService.cs`
  - `Infrastructure/Coordinators/TransportOfficeVerificationCoordinator.cs` & `TransportOfficeActionRequiredCoordinator.cs`
  - `APIs/Endpoints/TransportOfficeDraftEndpoints.cs` (`/api/user-management/transport-offices/me/draft/foundation*` و`/api/user-management/transport-offices/me/draft/licenses/{activityKind}*`)
  - `APIs/Endpoints/TransportLicenseAuthorityEndpoints.cs`:
    - `GET /api/user-management/transport-license-authorities` (عام / مصادق عليه، يقبل فلترة `?governorate=` و`?activityKind=`)
    - `GET/POST/PUT /api/user-management/admin/transport-license-authorities` (`Admin` / `SuperAdmin`)

---

## 12. خطة الاختبارات (Unit + Integration + E2E)

1. **Unit Tests (`Hamoola.UserManagement.Tests`):**
   - `Strict Gate` البوابة 1: رجوع `409 IDENTITY_APPROVAL_REQUIRED` عند عدم اعتماد الهوية لجميع نقاط المنشأة والتراخيص.
   - `Strict Gate` البوابة 2 (`D10`): السماح بتجهيز مسودة الترخيص ورفع ملفاتها بعد اعتماد الهوية، ومنع إرسالها قبل اعتماد المنشأة مع إرجاع `409 FOUNDATION_APPROVAL_REQUIRED`.
   - `AccountType Guard`: منع غير `TransportOffice` من الوصول (`403`).
   - التحقق من التمييز بين `CargoTransportOffice` و`CargoTransportAgency` واستقلال كل ترخيص.
   - قواعد الشكل القانوني: الاكتفاء بالسجل التجاري للمؤسسة الفردية (مع اختيارية شهادة القيد) مقابل اشتراط وثائق التأسيس لـ `Company`.
   - قواعد `RepresentationBasis`: عدم طلب ملف تفويض لـ `OwnerInRegistry` أو `CompanyDocuments`، وإلزامه لغيرهما.
   - السماح بإرسال التواريخ المنتهية الصلاحية للمراجعة الإدارية مع رفض `IssueDate > today` و`ExpiryDate < IssueDate`.
   - `OperationalEligibility`: التحقق أن الترخيص المعتمد والمنتهي الصلاحية أو الموقوف أو الملغى يُرجع غير مؤهل تشغيلياً (`LICENSE_EXPIRED` / `ACTIVITY_SUSPENDED` / `ACTIVITY_REVOKED`) رغم بقاء `AuthorizationStatus == Approved`.
   - التحقق من اختصاص الجهة المصدرة للمحافظة والنشاط، ومنع الجهة المعروفة غير المطابقة، وقبول `OtherIssuingAuthority` للمراجعة الخاصة.
   - عزل `FoundationEditVersion` و`FoundationDraftStatus` عن `PersonalIdentity` وعن مسودة كل نشاط (`TransportOfficeLicenseDraft`).
2. **Administration Tests (`Hamoola.Administration.Tests`):**
   - استقبال القضايا الثلاث المستقلة (`TransportOfficeFoundation`, `TransportOfficeCargoOfficeLicense`, `TransportOfficeCargoAgencyLicense`).
   - إعادة فتح مسودة نطاق واحد عند `ActionRequired` أو إغلاقه عند `FinalRejected` دون المساس بـ `IsIdentityApproved` أو النطاقين الآخرين.
   - إظهار شارات التحذير للمستندات المنتهية والجهات غير المدرجة في الدليل.
   - تفعيل وإغلاق تنبيه `FoundationChangeReviewRecommended` عند التغييرات الجوهرية في المنشأة دون إيقاف تلقائي للتراخيص المعتمدة.
   - معالجة اختلاف نسخة المنشأة (`FoundationVersionChangedDuringReview`) بين وقت إرسال الترخيص ووقت اعتماده.
3. **Integration & E2E Tests (`Hamoola.Api.IntegrationTests`):**
   - **منع الإرسال قبل المنشأة + التجهيز المسبق:** تسجيل `TransportOffice` ← اعتماد الهوية ← تجهيز مسودة الترخيص ورفع ملفه بنجاح ← محاولة إرسال الترخيص قبل اعتماد المنشأة ترجع `409 FOUNDATION_APPROVAL_REQUIRED`.
   - **اعتماد المنشأة ثم إرسال النشاطين واستقلالهما:** اعتماد المنشأة ← إرسال `CargoTransportOffice` و`CargoTransportAgency` مستقلين ← اعتماد `CargoTransportOffice` (التحقق من تحول الحساب إلى `Verified` والأهلية التشغيلية للمكتب فقط) بينما `ActionRequired` أو `FinalRejected` على `CargoTransportAgency` لا يؤثر على المكتب أو المنشأة أو الهوية.
   - **إعادة التقديم بعد `FinalRejected`:** إنشاء دورة جديدة للنشاط المرفوض نهائياً (`POST .../new-cycle`) وإرسالها واعتمادها، مع التحقق من بقاء الطلب المرفوض السابق ولقطاته ومستنداته دون تعديل أو حذف.
   - **تحديث المنشأة (`Non-Regression`):** تحديث بيانات المنشأة بعد الاعتماد والتأكد من بقاء النسخة الرسمية السابقة والتراخيص المعتمدة سارية أثناء المراجعة، وتفعيل `FoundationChangeReviewRecommended` عند تغيير جوهري بعد الاعتماد.
   - **تجديد الترخيص وحماية الإيقاف/الإلغاء والانتهاء:** أثناء مراجعة التجديد (`PendingReview`/`ActionRequired`/`FinalRejected`) تبقى أهلية `Version 1` قائمة؛ وعند انتهاء `LicenseExpiryDate` لـ `Version 1` أثناء المراجعة تتوقف `OperationalEligibility` (`LICENSE_EXPIRED`) مع بقاء `AuthorizationStatus == Approved`؛ وعند اعتماد تجديد لنشاط `Suspended`/`Revoked` يُحفظ الإصدار الجديد في `TransportOfficeActivityLicenseVersion` ولا يُعاد التفعيل تلقائياً إلا بقرار إداري صريح.
   - **اختلاف نسخة المنشأة أثناء مراجعة الترخيص:** إرسال ترخيص مستنداً إلى `FoundationVersion = 1`، ثم اعتماد تحديث المنشأة إلى `FoundationVersion = 2`، والتحقق من تطبيق قاعدة معالجة اختلاف النسخة قبل اعتماد الترخيص.
   - **اختبار `IDOR`:** منع مستخدم `TransportOffice` من قراءة أو تحميل أو تعديل مسودة/مستند مكتب آخر.

---

## 13. المخاطر والمتطلبات القانونية الخارجية

- **تعدد الجهات المخولة بإصدار تراخيص النقل في المحافظات اليمنية:** لا يتوفر في المشروع نص قانوني موثق يحدد أسماء جميع الفروع والجهات المحلية المخولة في كل محافظة؛ لذا يبدأ `TransportLicenseIssuingAuthorityCatalog` فارغاً من أي جهات غير متحقق منها، وتقوم الإدارة بإدارته وتغذيته بالجهات والمرجعيات القانونية المعتمدة، مع إبقاء مسار الإدخال اليدوي للجهات غير المدرجة للمراجعة الإدارية الخاصة.

