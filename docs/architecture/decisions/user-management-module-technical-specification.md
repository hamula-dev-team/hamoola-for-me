# المواصفة التقنية الموحدة لموديول إدارة المستخدمين وشريك النقل (`Hamoola.UserManagement` & `TransportPartner`)

> **الحالة:** `Approved — Implementation Pending` (مرجع تقني موحد للقرارات المعتمدة؛ الموافقة على القرار لا تعني اكتمال التنفيذ أو التحقق)  
> **تاريخ الاعتماد والتوحيد:** `2026-12-04`  
> **النطاق المعماري:** `Hamoola.UserManagement` + `Hamoola.BuildingBlocks` + `Hamoola.Identity` (حوكمة الحساب والتسجيل كموديول مساند وفق `AD-053`) + `Hamoola.TransportResources` (`TransportPartnerProfile` المستهدف) + تكامل `Hamoola.Administration` + قنوات `Mobile` و`WebPlatform` و`PartnerWeb` (`AD-051`؛ سابقاً: `OfficeWeb`)  
> **المراجع الحاكمة:** [identity-user-management-administration-architecture.md](identity-user-management-administration-architecture.md) | [administration-phase1-technical-specification.md](administration-phase1-technical-specification.md) | [database-evolution-roadmap.md](../database/database-evolution-roadmap.md) | [historical-execution-archive-transport-company.md](historical-execution-archive-transport-company.md) | [AD-051..054](architecture-decision-records.md#ad-051-shipper-and-channels)

---

## 1. الغرض ونطاق المواصفة

توحّد هذه الوثيقة المرجع التقني المعتمد لـ `Hamoola.UserManagement` ومسارات التاجر الفردي (`IndividualMerchant` / `IndividualCommercialProfile`) وشريك النقل الموحد (`TransportPartner`: شركات ومكاتب ووكالات النقل)، وتحل محل الوثائق الثماني المتفرقة السابقة بعد نقل قراراتها المعتمدة وحسم تعارضاتها وإرساء معايير التحقق من التنفيذ.

---

## 2. منهجية دورة حياة القرار ومعيار إثبات التطبيق

### 2.1 دورة حياة القرار داخل حوكمة المشروع (`Decision Lifecycle Governance`)

| الحالة | التعريف | شرط الانتقال |
|---|---|---|
| `Proposed` | مقترح ولم تتم مناقشته | عرضه على صاحب المشروع |
| `Discussed` | تمت مناقشته ولم يحسم | تسجيل نتيجة النقاش |
| `Approved` | وافق صاحب المشروع على القرار معمارياً ووظيفياً | وجود موافقة صريحة |
| `Documented` | تم إدراجه في الوثائق الأساسية | اكتمال نص القرار |
| `ReadyForImplementation` | متطلباته ومعايير قبوله جاهزة | وجود مواصفات قابلة للتنفيذ |
| `InProgress` | بدأ التنفيذ | وجود مهمة تنفيذ مرتبطة |
| `Implemented` | تم تعديل النظام وفق القرار | وجود دليل على التغيير |
| `PendingVerification` | التنفيذ موجود ولم يكتمل اختباره | وجود اختبارات أو فحوص معلقة |
| `Verified` | اجتاز جميع معايير القبول | أدلة اختبارات ناجحة |
| `Closed` | اكتمل التطبيق والتحقق والموافقة على الإغلاق | اعتماد نتيجة التحقق |

**الحالات الإضافية:** `Deferred` (مؤجل بقرار)، `Blocked` (متوقف بسبب اعتماد أو تبعية)، `Rejected` (مرفوض)، `Superseded` (استبدله قرار أحدث).

**قواعد الحوكمة الملزمة:**
1. لا ينتقل القرار إلى `Implemented` لمجرد كتابة الكود أو وجود خطة دون دليل.
2. لا ينتقل القرار إلى `Verified` قبل اجتياز جميع معايير القبول.
3. لا ينتقل القرار إلى `Closed` قبل اكتمال سلسلة الأدلة واعتماد نتيجة التحقق.
4. إذا اعتُمد القرار وبقي التنفيذ مؤجلاً، تبقى حالته `ReadyForImplementation` أو `Deferred` بحسب قرار التأجيل.
5. القرار المرفوض لا يُحذف من سجل القرارات.
6. القرار المعدل يحفظ مرجعه التاريخي وعلاقته بالقرار البديل.
7. تبقى حالة التنفيذ والتحقق مستقلة تماماً عن حالة الاعتماد المعماري.

### 2.2 معيار إثبات تطبيق القرار (`Decision Implementation Verification Standard`)

لكي يُصنف أي قرار بوصفه `Verified`، يجب استيفاء السلسلة التالية كاملة:
- **أ. التتبع (`Traceability`):** `Decision → Requirement → Component → Code/Schema → Test → Test Result → Verification Evidence`.
- **ب. أدلة الكود:** مسارات الملفات المعدلة، أسماء الـ Classes/Interfaces/Endpoints، تسجيلات DI، وإثبات عدم بقاء مسار قديم يناقض القرار.
- **ج. أدلة قاعدة البيانات (عند الانطباق):** اسم الجدول والحقول والقيود والفهارس، الـ Migration المعنية، وتطبيقها واختبارها على قاعدة اختبار معزولة دون اشتراط Migration لقرار لا يحتاج تعديل DB.
- **د. أدلة الاختبارات:** المسار الطبيعي الناجح، المسار المرفوض، الحدود الزمنية، التزامن، صلاحيات المستخدم، منع التكرار وعدم تكرار الآثار الجانبية، والاحتفاظ بالتاريخ عند التعديل والتصحيح.
- **هـ. أدلة التشغيل:** أوامر الاختبار المنفذة، النتيجة الفعلية (الناجحة/الفاشلة/المتخطاة)، اسم البيئة المعزولة، وأي اعتماد خارجي لم يُختبر.
- **و. شروط عدم القبول:** لا يُعد القرار مطبقاً إذا وُجد في وثيقة فقط، أو عبر Class/Interface غير مستخدم، أو Endpoint بلا منطق خلفي، أو Migration غير مطبقة/غير مختبرة، أو اختبار غير مشغّل، أو فشل حالات الرفض والأمان، أو وجود Mock في مسار إنتاجي، أو بقاء تعارض قديم يسمح بسلوك مخالف.

---

## 3. المجموعة A: الهوية والحسابات والبوابات

### 3.1 `UM-REVIEW-01` — حالات الحساب العامة (`AccountStatus`)
- **القرار المعتمد:**
  1. الحالات المعتمدة في `Hamoola.BuildingBlocks.Contracts.Governance.AccountStatus`: `Active`، `Suspended`، `Disabled`.
  2. حالة الحساب البشري مستقلة عن حالة المنشأة والترخيص.
  3. `Active`: يسمح بالدخول الطبيعي بحسب الصلاحيات.
  4. `Suspended`: يسمح بدخول مقيد يقتصر على الاطلاع على سبب التعليق والتظلم والدعم، مع حظر العمليات التشغيلية.
  5. `Disabled`: يمنع استخدام الحساب منعاً كاملًا، مع إبطال الجلسات وتحديث `SecurityStamp` عند التعطيل.
  6. لا يُفعّل الدخول المقيد لـ `Suspended` قبل اكتمال آليته.
  7. لا تُستخدم `ApplicationUser.IsEnabled` كمصدر حقيقة مستقل يناقض `AccountStatus`.
- **دورة انتقال حالة الحساب:** `Active ↔ Suspended` (تعليق إداري مؤقت ثم استعادة عبر قرار إداري موثق برفع التعليق)، و`Active / Suspended → Disabled` (تعطيل كامل مع إبطال فوري للجلسات والـ Refresh Tokens وتدوير `SecurityStamp`). **تنبيه غير محسوم:** لم يُعتمد بعد مسار إعادة تفعيل حساب معطل بـ `Disabled` (يُسجّل تفصيلاً غير محسوم دون اختراع مسار).
- **الفرق بين تعليق الحساب وتعليق نشاط المنشأة:** تعليق الحساب البشري (`AccountStatus.Suspended`) يقيد دخول الشخص نفسه، بينما تعليق ترخيص/نشاط المنشأة (`TransportPartner`) يوقف نشاط المنشأة ولا يعلّق تلقائياً حساب الشخص أو منشآته الأخرى (`DEC-PRT-001` #16).
- **معايير القبول:**
  - `UM-REVIEW-01-AC-01`: وجود مصدر حقيقة واحد لحالة الحساب (`AccountStatus`) وتوافق `IsEnabled` معه دون استقلالية متعارضة.
  - `UM-REVIEW-01-AC-02`: استجابة جميع مسارات الدخول وتجديد الـ Refresh Token لحالة الحساب الحالية.
  - `UM-REVIEW-01-AC-03`: منع `Disabled` تسجيل الدخول واستخدام الجلسات القديمة وتحديث `SecurityStamp`.
  - `UM-REVIEW-01-AC-04`: اقتصار `Suspended` (عند تفعيل آليته) على قائمة واجهات محددة ومختبرة (سبب التعليق، التظلم، الدعم) وحجب العمليات التشغيلية.
  - `UM-REVIEW-01-AC-05`: عدم تأثر حساب الشخص تلقائياً عند تعليق ترخيص المنشأة.
  - `UM-REVIEW-01-AC-06`: توفر اختبارات انتقال الحالات ومحاولات تجاوز الصلاحيات.

### 3.2 `UM-REVIEW-02` — التوقيت الرسمي للمنصة (`Asia/Aden`)
- **القرار المعتمد:** المنطقة التقويمية لليمن `V1` هي `Asia/Aden` (`UTC+03:00`)؛ تُحفظ اللحظات الزمنية بـ `UTC`، وتُستخدم التواريخ التقويمية `DateOnly` عند الملاءمة، وتُحسب صلاحية المستندات والتراخيص وفق التوقيت اليمني؛ نهاية يوم الانتهاء المحلي هي نهاية الصلاحية الافتراضية، ويبدأ الانتهاء عند بداية اليوم التالي محلياً (`00:00:00` بتوقيت اليمن).
- **معايير القبول:**
  - `UM-REVIEW-02-AC-01`: وجود مصدر مركزي موحد للتوقيت (مثل `YemenCalendarTimeProvider` على مستوى مشترك).
  - `UM-REVIEW-02-AC-02`: عدم وجود حسابات مستقلة ومتعارضة للتوقيت في وحدات النظام.
  - `UM-REVIEW-02-AC-03`: تطابق حساب التاريخ في `C#` و`PostgreSQL` (`AT TIME ZONE 'Asia/Aden'`).
  - `UM-REVIEW-02-AC-04`: اختبار بقاء الصلاحية حتى نهاية يوم الانتهاء المحلي (`23:59:59 UTC+3`).
  - `UM-REVIEW-02-AC-05`: اختبار لحظة الانتقال إلى اليوم التالي في اليمن والتحويل بين `UTC` و`Asia/Aden` دون انتهاء مبكر.

### 3.3 `UM-REVIEW-07` — بوابتا اعتماد `TransportPartner`
- **القرار المعتمد:**
  - **قبل `Gate 1`:** يجوز إنشاء `OrganizationProfile` بحالة `Draft`؛ لا يُشترط اعتماد الهوية لإنشاء مسودة المنشأة.
  - **`Gate 1` — اعتماد الهوية الشخصية:** بعد `IsIdentityApproved == true` يُسمح بتقديم وثائق المنشأة للمراجعة، ويُسمح بتجهيز مسودات تراخيص الأنشطة ورفع ملفاتها وحفظها؛ ولا يجوز تجاوز اعتماد الهوية.
  - **`Gate 2` — اعتماد المنشأة:** لا يُسمح بإرسال طلب ترخيص نشاط للمراجعة قبل اعتماد المنشأة (`409 FOUNDATION_APPROVAL_REQUIRED`)؛ وبعد اعتماد المنشأة يمكن تقديم تراخيص الأنشطة بصورة مستقلة.
- **معايير القبول:**
  - `UM-REVIEW-07-AC-01`: إمكانية إنشاء مسودة `OrganizationProfile` قبل اعتماد الهوية.
  - `UM-REVIEW-07-AC-02`: منع تقديم وثائق المنشأة قبل `Gate 1`.
  - `UM-REVIEW-07-AC-03`: إتاحة تجهيز وحفظ مسودة ترخيص نشاط بعد `Gate 1` وقبل `Gate 2`.
  - `UM-REVIEW-07-AC-04`: منع تقديم الترخيص قبل `Gate 2` وإرجاع `409 FOUNDATION_APPROVAL_REQUIRED`.
  - `UM-REVIEW-07-AC-05`: فرض التحقق من البوابات في Backend وليس Flutter/الواجهة فقط.
  - `UM-REVIEW-07-AC-06`: تغطية الاختبارات لجميع تركيبات حالتي الهوية والمنشأة.

---

## 4. المجموعة B: التاجر الفردي (`IndividualMerchant`) وFlutter

### 4.1 `UM-REVIEW-03` — فصل شاشات التوثيق للتاجر الفردي
- **القرار المعتمد:** استخدام `IdentityVerificationScreen` للهوية الشخصية، و`IndividualMerchantVerificationScreen` للتوثيق التجاري، وعرض بطاقتين مستقلتين في `MerchantAccountScreen` مع استقلال دورة الاعتماد والحالة والنتيجة لكل مسار (`DEC-CUST-001` #2–3).
- **مواءمة الوثائق والحقول (`DEC-CUST-001` #6 + `DEC-DOC-001` + `AD-033..036`):**
  - الوثائق الإلزامية للتاجر الفردي في اليمن `V1`: **السجل التجاري + رخصة مزاولة المهنة + وثيقة الغرفة التجارية** (تُرفع كصور/ملفات وتستخرج الإدارة بياناتها دون إلزام المستخدم بنسخها يدوياً)، والرقم الضريبي اختياري عند التقديم (`DEC-CUST-001` #8)، مع منع إضافة `RepresentativeAuthorization` (`AD-036`) وإزالة اشتراط حقول النشاط الملغاة (`AD-033..035` في `CommercialMerchantDraftService.cs`).
- **معايير القبول:**
  - `UM-REVIEW-03-AC-01`: وجود الشاشتين (`IdentityVerificationScreen` و`IndividualMerchantVerificationScreen`) والتوجيه الصحيح لكل منهما.
  - `UM-REVIEW-03-AC-02`: عدم دمج حالات الاعتماد الشخصية والتجارية في `MerchantAccountScreen`؛ واعتماد إحداهما لا يغيّر نتيجة الأخرى.
  - `UM-REVIEW-03-AC-03`: اختبارات Flutter للتنقل والعرض والحالات الفارغة والتحميل والفشل واستمرار عرض الحالة الصحيحة عند إعادة فتح التطبيق.

### 4.2 `UM-REVIEW-04` — عقد مستندات التاجر
- **القرار المعتمد:**
  - `POST /api/user-management/merchants/me/draft/commercial/documents` لرفع المستند أو استبداله.
  - `DELETE /api/user-management/merchants/me/draft/commercial/documents/{documentId}?expectedEditVersion=...` لحذف المستند.
  - إعادة استخدام مسار المعاينة المحمي الموجود (`GET /api/user-management/documents/{documentId}` أو المسار الموحد `/stream` وفق `UM-REVIEW-13`) دون إضافة `PUT` أو `stream` مكررين بلا حاجة.
  - فحص `DraftStatus` في Backend عند كل تعديل أو رفع أو حذف لمنع التعديل في الحالات: `Submitted`, `UnderReview`, `Frozen`, `Approved`.
- **معايير القبول:**
  - `UM-REVIEW-04-AC-01`: نجاح الرفع والاستبدال قبل الإرسال في حالة `Draft` فقط. بعد إرسال الطلب وقبوله للمراجعة، لا يسمح للمستخدم بالتعديل أو الرفع حتى تسجل الإدارة قرار رفض صريحاً يفتح إعادة التقديم، أو يكون المستخدم معتمداً ويبدأ مسار تحديث مستقل وفق `DEC-DOC-002`.
  - `UM-REVIEW-04-AC-02`: نجاح الحذف باستخدام `expectedEditVersion` ورفض الإصدار القديم (`409`) دون فقدان بيانات.
  - `UM-REVIEW-04-AC-03`: رفض التعديل والرفع والحذف في الحالات المقفلة (`Submitted`, `UnderReview`, `Frozen`, `Approved`).
  - `UM-REVIEW-04-AC-04`: منع الوصول لمستندات مستخدم آخر (`IDOR`) وعدم خلط اعتماد الهوية الشخصية بمنع حذف مستند تجاري قيد المسودة.
  - `UM-REVIEW-04-AC-05`: اختبارات API وIntegration تغطي جميع الحالات.

### 4.3 `UM-REVIEW-05` — `MerchantSimulationStore`
- **القرار المعتمد:** الاستخدام المؤقت في بيئات `Development` و`Testing` فقط؛ يُحظر عرض البيانات الوهمية كبيانات حقيقية، ويُحظر ربط الحمولات أو العمليات المالية الحقيقية بمخزن وهمي أو إطلاق الشاشات الوهمية في `Production`، ويُستبدل بمستودعات Backend حقيقية عند اكتمال الوحدات التشغيلية.
- **معايير القبول:**
  - `UM-REVIEW-05-AC-01`: إمكانية تشغيل المحاكاة في `Development`/`Testing` مع توضيح أن البيانات تجريبية.
  - `UM-REVIEW-05-AC-02`: منع تضمين مزود المحاكاة في إعداد `Production` ومنع أي معاملة مالية حقيقية عبر Mock.
  - `UM-REVIEW-05-AC-03`: وجود اختبارات أو فحوص إعدادات تمنع التسليم الإنتاجي عند وجود Mock غير مسموح.

---

## 5. المجموعة C: شريك النقل وتراخيصه (`TransportPartner`)

### 5.1 `UM-REVIEW-08` — تعدد الأنشطة المستقلة لشريك النقل
- **القرار المعتمد:** `TransportPartner` يمثل المنشأة الموحدة، ويمكن للمنشأة ممارسة أكثر من نشاط بترخيص ومراجعة وحالة وأهلية مستقلة؛ اعتماد نشاط لا يعتمد الآخر، وتعليق أو رفض نشاط لا يوقف الأنشطة المعتمدة الأخرى تلقائياً، ولا ترتبط أنشطة شريك النقل بجدول `merchant_selected_activities` (ربطاً بـ `AD-033..035` والفصل عن التجار).
- **كتالوج الأنشطة الكامل المستخرج من الوثائق الأصلية (تمهيداً للتوحيد تحت `TransportPartner` في البند 8):**
  1. **أنشطة شركات نقل البضائع (6 أنشطة):** `GeneralCargo` (نقل البضائع العامة)، `RefrigeratedFrozen` (المبردة والمجمدة)، `Containers` (الحاويات)، `PetroleumDerivatives` (المشتقات النفطية)، `HazardousMaterials` (المواد الخطرة)، `HeavyExceptionalLoads` (الحمولات والمعدات الثقيلة والاستثنائية).
  2. **أنشطة مكاتب ووكالات النقل (نشاطان):** `CargoTransportOffice` (مكتب نقل البضائع)، `CargoTransportAgency` (وكالة نقل البضائع).
- **معايير القبول:**
  - `UM-REVIEW-08-AC-01`: إمكانية إنشاء وإدارة أكثر من نشاط للمنشأة الواحدة بسجل ترخيص مستقل لكل نشاط.
  - `UM-REVIEW-08-AC-02`: استقلال الحالات والقرارات بين الأنشطة دون انتقال تلقائي للحالة.
  - `UM-REVIEW-08-AC-03`: قراءة محرك الأهلية التشغيلية للنشاط المطلوب وترخيصه الخاص، وعدم وجود FK أو اعتماد تشغيلي على `merchant_selected_activities`.

### 5.2 `UM-REVIEW-09` — دورة حياة الترخيص وإصداراته والتنبيهات وفترة السماح
- **القرار المعتمد:**
  - فصل `Authorization` (الحالة الحالية: `NotApproved`, `Approved`, `Suspended`, `Revoked`) عن `LicenseVersion` (الإصدارات التاريخية غير القابلة للتعديل).
  - التجديد المبكر لا يقطع سريان الإصدار الحالي أثناء المراجعة؛ ولا تتداخل فترات سريان إصدارين للنشاط نفسه (يبدأ الإصدار المتصل الجديد بعد انتهاء السابق، محمياً بقيد عدم التداخل).
  - `Revoked` نهائي على السجل نفسه ولا يُعاد اعتماده عليه؛ واعتماد تجديد لنشاط `Suspended` أو `Revoked` يحفظ الإصدار الجديد ولا يعيد تفعيل النشاط تلقائياً دون قرار إداري صريح.
  - تطبيق تنبيهات `30 يوماً` و`7 أيام` قبل الانتهاء، وفترة سماح `14 يوماً` بعد الانتهاء وفق `DEC-PRT-001` #9–15.
  - ربط تقديم طلب الإصدار ومراجعته بدورة `VerificationCase` و`VerificationCycle` المعتمدة في `Administration` (دون اختراع أسماء حالات موازية مثل `FinalRejected` تناقض `Administration`).
  - عند التصحيح الإداري ينشأ إصدار بديل دون محو السابق (القسم 6.3).
- **معايير القبول:**
  - `UM-REVIEW-09-AC-01`: حفظ أكثر من إصدار تاريخي غير قابل للتعديل مع إمكانية الرجوع لبيانات كل إصدار.
  - `UM-REVIEW-09-AC-02`: قيد قاعدة بيانات ومنطق يمنع تداخل فترات السريان للنشاط نفسه.
  - `UM-REVIEW-09-AC-03`: استمرار فعالية الإصدار الحالي أثناء مراجعة التجديد المبكر، وبداية المتصل بعد انتهاء السابق.
  - `UM-REVIEW-09-AC-04`: نهائية `Revoked` على السجل وعدم إعادة تفعيل `Suspended`/`Revoked` تلقائياً عند التجديد.
  - `UM-REVIEW-09-AC-05`: تطبيق تنبيهات `30d`/`7d` وفترة السماح `14d` ثم التعليق، واختبارات الحدود الزمنية والتجديد والتعليق والإلغاء والتصحيح الإداري.

### 5.3 `UM-REVIEW-10` — كتالوج الجهات المصدرة (`TransportLicenseIssuingAuthorityCatalog`)
- **القرار المعتمد:** يبدأ الكتالوج فارغاً دون جهات أو فروع غير موثقة؛ تتطلب الإضافة `LegalBasisReference` مع حفظ التغييرات التاريخية ولقطة من معلومات الجهة وقت التقديم؛ لا تُضاف الجهات غير المعروفة تلقائياً؛ يُرفض الاختيار غير المختص بالنشاط أو المحافظة؛ وتُحال الجهة غير المدرجة للمراجعة الإدارية الخاصة. ويتولى المراجع الإداري تحديد الجهة من الوثيقة المرفوعة دون إلزام المستخدم بنسخ بياناتها يدوياً (`DEC-DOC-001`).
- **معايير القبول:**
  - `UM-REVIEW-10-AC-01`: منع إدخال جهة دون `LegalBasisReference` وقصر الإضافة/التعديل/التعطيل على الصلاحية الإدارية المخولة.
  - `UM-REVIEW-10-AC-02`: تسجيل التغييرات في التاريخ والتدقيق وثبات اللقطات التاريخية عند تعديل الكتالوج.
  - `UM-REVIEW-10-AC-03`: رفض الجهة المعروفة غير المختصة وتحويل الجهة غير المدرجة لمسار المراجعة الخاصة دون بذْر بيانات أولية مختلقة لفروع المحافظات.

### 5.4 `UM-REVIEW-11` — حوكمة تغييرات المنشأة بعد الاعتماد
- **القرار المعتمد:** مراقبة التغييرات الجوهرية بعد اعتماد المنشأة (`LegalEntityName`, `CommercialRegistrationNumber`, `LegalForm`, `EntityLegalNature`) دون إيقاف التراخيص تلقائياً؛ يُنشأ تنبيه `FoundationChangeReviewRecommended` لتقرر الإدارة إبقاء الترخيص فعالاً أو طلب تحديثه أو تعليق المتأثر منه؛ وإذا تغيرت المنشأة جوهرياً أثناء مراجعة ترخيص قائم، يُمنع الاعتماد الصامت مع حفظ `SubmittedAgainstFoundationVersion`، ويُطبق هذا السلوك على المكتب والشركة ضمن `TransportPartner`.
- **معايير القبول:**
  - `UM-REVIEW-11-AC-01`: تمييز التغيير الجوهري عن العادي وإنشاء `FoundationChangeReviewRecommended` عند التغيير الجوهري.
  - `UM-REVIEW-11-AC-02`: احتفاظ طلب الترخيص بـ `SubmittedAgainstFoundationVersion` ومنع الاعتماد الصامت عند اختلاف النسخة الجوهرية.
  - `UM-REVIEW-11-AC-03`: عدم توقف التراخيص غير المتأثرة تلقائياً، وشمول السلوك للمكتب والشركة ضمن `TransportPartner`.

### 5.5 `UM-REVIEW-14` — أهلية الأشكال القانونية
- **القرار المعتمد:** قبول الشكل القانوني وفق أهلية النشاط في مرجعية قانونية مثبتة؛ لا يُرفض `SoleProprietorship` بصورة عامة ولا يُفترض قبوله لجميع الأنشطة؛ يربط كتالوج الأشكال القانونية بالأنشطة المسموح بها دون إضافة أهلية غير مثبتة.
- **معايير القبول:**
  - `UM-REVIEW-14-AC-01`: وجود تحقق يربط الشكل القانوني والنشاط بدلاً من حكم عام موحد، وإمكانية قبول شكل لنشاط ورفضه لآخر وفق الكتالوج.
  - `UM-REVIEW-14-AC-02`: خلو الكتالوج من أهلية غير مسندة وتوثيق مصدر التحقق القانوني.

### 5.6 `UM-REVIEW-15` — النطاق الجغرافي
- **القرار المعتمد:** دعم `National` ونطاق محافظة واحدة ونطاق عدة محافظات، مع الفصل بين محافظة إصدار الترخيص ونطاق الممارسة؛ يقتصر الأمر في `V1` على توثيق النطاق في بيانات الترخيص مع تأجيل فرضه في محرك مطابقة العروض والطلبات إلى قرار تشغيلي مستقل.
- **معايير القبول:**
  - `UM-REVIEW-15-AC-01`: حفظ النطاق الوطني أو محافظة واحدة أو عدة محافظات دون تعارض، والتحقق من أكواد المحافظات المعتمدة.
  - `UM-REVIEW-15-AC-02`: عدم استخدام محافظة الإصدار تلقائياً كنطاق ممارسة، وعدم منع محرك المطابقة للعروض بسبب نطاق غير مفعّل تشغيلياً.

---

## 6. المجموعة D: القرارات التقنية والتكامل والقواعد المكملة

### 6.1 `UM-REVIEW-12` — ترقيم الدورات وحماية التاريخ
- **القرار المعتمد:** `VerificationCycle` مملوك لـ `Administration`، و`LicenseVersion` مملوك لمسار الترخيص؛ لا ينشئ `UserManagement` ترقيماً موازياً لدورات `Administration` (لا قاعدة `MAX(cycle_number)+1` تنشئ دورة `Administration` موازية)؛ لكل نشاط ترقيم مستقل لإصداراته؛ السجلات التاريخية المعتمدة غير قابلة للتعديل والحذف بحماية متكاملة (تطبيق + DB)، مع قصر `Trigger` قاعدة البيانات على الحاجة الفعلية لحماية السجلات التاريخية دون تعطيل مسارات التصحيح والترحيل المصرح بها.
- **معايير القبول:**
  - `UM-REVIEW-12-AC-01`: عدم وجود مصدرين لترقيم دورة المراجعة نفسها، وإثبات ملكية كل دورة وإصدار.
  - `UM-REVIEW-12-AC-02`: منع حذف أو تعديل الإصدار التاريخي المعتمد من المسارات العادية دون إعاقة مسارات التصحيح والترحيل المصرح بها، وتغطية التزامن وحماية الأرشيف.

### 6.2 `UM-REVIEW-13` — الوصول الآمن إلى المستندات
- **القرار المعتمد:** توحيد التخزين على `profile_documents` بحد أقصى `15 MiB` واستخدام البث المحمي المباشر `/stream` (عدم إضافة `Presigned URL` مستقل عبر HMAC لشريك النقل)؛ التحقق من الصلاحيات والملكية في كل طلب، عدم كشف مسارات التخزين، الحفاظ على `SHA-256` وسلامة الملفات، وتسجيل الوصول الإداري وفق سياسة التدقيق.
- **معايير القبول:**
  - `UM-REVIEW-13-AC-01`: توحيد التخزين في `profile_documents` ورفض الملفات `> 15 MiB` أو التي تغيرت بصمة `SHA-256` لها.
  - `UM-REVIEW-13-AC-02`: التحقق من الملكية والصلاحيات ومنع كشف المسار الفيزيائي وتسجيل الاطلاع الإداري، وإزالة أي مسار HMAC متعارض.

### 6.3 `UM-REVIEW-16` — `RetryWorker` وتأجيل `Lease`/`Fencing`
- **القرار المعتمد:** الحفاظ على `RetryWorker` و`StartupReconciliationService` مع `FOR UPDATE SKIP LOCKED`، ومنع التنافس على العنصر نفسه، والمحافظة على `IdempotencyKey`، والبقاء على المعاملات المحلية المستقلة وفق `ADM-07-03` (دون `SharedTransaction`). **عدم إضافة `LeaseOwner` أو `LeaseToken` أو `LeaseExpiresAtUtc` أو `Fencing` حالياً**، وإعادة تقييمها فقط عند ثبوت حاجة فعلية للتوسع الأفقي متعدد النسخ.
- **معايير القبول:**
  - `UM-REVIEW-16-AC-01`: عدم معالجة عاملين لنفس العنصر في وقت واحد، والتعافي الآمن دون تكرار الآثار الجانبية.
  - `UM-REVIEW-16-AC-02`: التزام المعاملات المحلية المستقلة وفق `ADM-07-03` وعدم وجود حقول `Lease` أو `SharedTransaction` مخالفة في التصميم المستهدف.

### 6.4 القواعد السبع المكملة المعتمدة
1. **الممثل القانوني لـ `CommercialShipper` (`DEC-COM-001`):** صاحب الحساب نفسه هو الممثل القانوني الوحيد؛ يُمنع إضافة أو تسجيل أو دعوة أي شخص آخر مفوض. تُستخدم هوية صاحب الحساب المعتمدة، وتُحفظ وثائق المنشأة/النشاط لإثبات الكيان وارتباطه بصاحب الحساب. لا يُنشأ جدول ممثلين أو مستند تفويض لشخص آخر في هذا المسار.
2. **التراخيص غير محددة المدة (§4.2):** يُرفض غياب تاريخ الانتهاء افتراضياً إلا بوجود سند قانوني موثق للجهة والنشاط (`AllowsIndefiniteLicenses`).
3. **التصحيح الإداري للترخيص (§4.3):** لا يُعدّل الإصدار المعتمد مباشرة؛ ينفذ عبر مسار إداري موثق ينشئ إصداراً بديلاً مع حفظ السابق وسببه والمنفذ والتوقيت.
4. **حوكمة الجهات والبيانات القانونية (§4.4):** يبدأ الكتالوج فارغاً دون بيانات غير محققة أو أشكال/صلاحيات جغرافية مختلقة، مع تتبع المصدر الرسمي.
5. **بيانات `QA` و`Dev` (§4.5):** لا تُحذف بيانات خارج نطاق `Clean-Slate` المعتمد لـ `hamoola_dev` (`DEC-EVO-01.2`) دون خطة وصلاحية معتمدة.
6. **مسودات التاجر والتراخيص (§4.6):** لا يُضاف تجميد تلقائي بعد 90 يوماً لمسودات `CommercialDraftStatus` أو مسودات التراخيص حالياً (يبقى على `UserProfileDraft` فقط).
7. **إدخال بيانات الوثائق (§4.7):** يرفع المستخدم صورة/ملف الوثيقة وتستخرج الإدارة البيانات الموجودة داخلها دون إلزام المستخدم بنسخ أرقامها أو تواريخها يدوياً (`DEC-DOC-001`).

---

## 7. حسم التعارضات الاثني عشر وربط القرارين المنقولين

| المعرف | المعالجة المعتمدة | المرجع الحاسم |
|---|---|---|
| `CONF-01` | تطبيق رفع الوثيقة واستخراج الإدارة لبياناتها ومنع نسخ بيانات الوثيقة يدوياً من المستخدم | `DEC-DOC-001` و§6.4 البند 7 |
| `CONF-02` | إلزام التاجر الفردي في اليمن `V1` بالوثائق الثلاث (السجل التجاري + رخصة المهنة + الغرفة التجارية) | `DEC-CUST-001` #6 |
| `CONF-03` | توحيد وثائق `TransportPartner` الخمس (بإلزام البطاقة الضريبية ومستند التمثيل وترخيص النقل والسجل والهوية) | `DEC-PRT-001` #1 |
| `CONF-04` | اعتماد تنبيهات `30` و`7` أيام وفترة السماح `14` يوماً بعد الانتهاء بدلاً من التوقف الفوري | `DEC-PRT-001` #9–15 |
| `CONF-05` | إزالة `SharedTransaction` والالتزام بالمعاملات المحلية المستقلة عبر `BuildingBlocks` | `ADM-04-01`, `ADM-05-01`, `ADM-07-03` |
| `CONF-06` | الالتزام بدورة `Administration` (`VerificationCase`/`VerificationCycle`) وعدم إنشاء دورة `FinalRejected` موازية | `DEC-ADM-001`, `DEC-ADM-005`, `UM-REVIEW-09`, `UM-REVIEW-12` |
| `CONF-07` | توحيد القنوات على `OfficeWeb` و`WebPlatform` وإلغاء `CompanyWeb` و`TransportCompanyWeb` | `DEC-EVO-01.5`, `DEC-PRT-001` #5 |
| `CONF-08` | عدم اعتماد `UserProfile.VerificationStatus`/`VerifiedVersion`/`ApprovedAtUtc` مصادرَ موثوقة (`Legacy`) | `DEC-EVO-02.4.C1..C3` |
| `INT-CONF-01` | توحيد التخزين على `profile_documents` بحد `15 MiB` والبث المباشر `/stream` وإلغاء مسار `HMAC Presigned URL` | `UM-REVIEW-13` |
| `INT-CONF-02` | توحيد مسودة المنشأة المرتبطة بـ `OrganizationProfile` في البندين 7 و8 (`database-evolution-roadmap.md`) | `DEC-EVO-01.3`, `DEC-EVO-02.1`, `UM-REVIEW-07` |
| `INT-CONF-03` | تطبيق حوكمة تغييرات المنشأة الجوهرية (`FoundationChangeReviewRecommended`) على المكتب والشركة ضمن `TransportPartner` | `UM-REVIEW-11` |
| `INT-CONF-04` | اعتماد عقد مستندات التاجر المحدود بـ `POST` و`DELETE` وإعادة استخدام المعاينة وفحص `DraftStatus` | `UM-REVIEW-04` |

- **ربط القرارين غير المكررين:** يُنفذ `UM-REVIEW-06` (إزالة اشتراطات النشاط الملغاة من `CommercialMerchantDraftService.cs` مع إبقاء الأعمدة) تطبيقاً لـ `AD-033..035`؛ ويُنفذ `UM-REVIEW-17` (عدم ربط أنشطة `TransportPartner` بـ `merchant_selected_activities`) تطبيقاً للفصل المعتمد في `AD-033..035` و`DEC-PRT-001`.

---

## 8. مصفوفة التنفيذ والقبول (`Decision Implementation and Acceptance Matrix`)

> **ملاحظة الفحص الميداني (`2026-12-04`):** اعتمدت عمودا `Implementation Status` و`Evidence` على الفحص المباشر للشيفرة البرمجية الحالية في `Hamoola-Backend` و`Mobile/hamoola-mobile`، وليس على التقارير القديمة وحدها.

| Decision ID | Decision Title | Approval Status | Business Lifecycle | Technical Requirements | Affected Components | Database Impact | API / UI Impact | Acceptance Criteria | Required Tests | Implementation Status | Evidence | Dependencies | Blockers | Verification Status | Closure Conditions |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `UM-REVIEW-01` | حالات الحساب العامة (`AccountStatus`) | `Approved` (`Documented`) | `Active ↔ Suspended → Disabled` مستقل عن المنشأة | توحيد `AccountStatus` في `BuildingBlocks`، تقييد `IsEnabled`، تفعيل دخول `Suspended` المقيد لاحقاً | `BuildingBlocks`, `Identity`, `Administration` | فحص `AspNetUsers.AccountStatus` و`chk_*_sync` | واجهات الدخول، `RefreshToken`، `UserAccountGovernanceController` | `UM-REVIEW-01-AC-01`..`AC-06` | Unit + Integration لحظر `Disabled` و`Suspended` وتجاوز الصلاحيات | `PartiallyImplemented` | `AccountStatus.cs` و`IUserAccountGovernanceCoordinator.cs` موجودان؛ ولم يُفعّل الدخول المقيد لـ `Suspended` ولم يُحسم إرجاع `Disabled` | `ADM-07-03` | تأجيل المرحلة 3 للدخول المقيد وحسم إرجاع `Disabled` | `PendingVerification` | حسم إرجاع `Disabled` + تطبيق `Suspended` + إزالة `SharedTransaction` + نجاح الاختبارات |
| `UM-REVIEW-02` | التوقيت الرسمي للمنصة (`Asia/Aden`) | `Approved` (`Documented`) | حفظ UTC وحساب التواريخ بتوقيت اليمن `DateOnly` | مزود وقت مركزي موحد في `BuildingBlocks` ومطابقة SQL | `BuildingBlocks`, `UserManagement`, `TransportResources` | لا يتطلب Migration (دوال SQL بـ `Asia/Aden`) | توحيد العرض بين Backend وFlutter/Web | `UM-REVIEW-02-AC-01`..`AC-05` | Unit + SQL لحدود `23:59:59` و`00:00:00` | `PartiallyImplemented` | `YemenCalendarTimeProvider.cs` مطبّق في `TransportCompanies` فقط وليس معمّماً على كل الوحدات | — | تعميم المزود على `Driver` و`TransportPartner` الموحد | `PendingVerification` | تعميم المزود مركزياً ونجاح اختبارات الحدود الزمنية |
| `UM-REVIEW-03` | فصل شاشات التاجر الفردي في Flutter | `Approved` (`Documented`) | تسجيل ← هوية (`Mobile`) ← تجاري مستقل | استخدام `IdentityVerificationScreen` + `IndividualMerchantVerificationScreen` + بطاقتي `MerchantAccountScreen` + 3 وثائق (`CONF-02`) + بدون نسخ يدوي (`CONF-01`) | `Mobile` (`features/merchant`, `AppRouter`), `CommercialMerchantDraftEndpoints` | لا Migration (تطبيق `DEC-CUST-001`) | فصل الشاشات وإزالة حقول النشاط/التفويض والنسخ اليدوي | `UM-REVIEW-03-AC-01`..`AC-03` | Flutter Widget + Integration للتنقل والحالات | `PartiallyImplemented` | `individual_merchant_verification_screen.dart` موجودة في `Mobile`، لكن `CommercialMerchantDraftService.cs` ما زال يشترط `PrimaryActivityCode` و`registration_repository` يحتاج مواءمة | `AD-033..035`, `DEC-CUST-001`, `DEC-DOC-001` | حسم مواءمة الحقول بين `CONF-01` و`CONF-02` | `PendingVerification` | مواءمة الشاشة مع 3 وثائق + بدون نسخ يدوي + نجاح اختبارات Flutter & API |
| `UM-REVIEW-04` | عقد مستندات التاجر الفردي | `Approved` (`Documented`) | `POST` رفع/استبدال، `DELETE` مع `expectedEditVersion`، حماية الحالات المقفلة | فحص `DraftStatus` في `Upload`/`Save`؛ عدم تكرار `PUT`/`stream` | `CommercialMerchantDraftEndpoints`, `CommercialMerchantDraftService`, `PhysicalDocumentStorageService` | لا Migration | `POST /documents` + `DELETE /documents/{id}?expectedEditVersion=` + `/documents/{id}` | `UM-REVIEW-04-AC-01`..`AC-05` | API + Integration للـ OCC و`IDOR` والحالات المقفلة | `PartiallyImplemented` | `CommercialMerchantDraftEndpoints.cs:66` يحوي `MapDelete` فعلاً؛ يلزم التحقق من فحص `DraftStatus` في كل عمليات الرفع والتعديل وعزل حظر الهوية عن التجاري | `UM-REVIEW-13` | مراجعة `PhysicalDocumentStorageService.IsIdentityOrProfileApprovedAsync` | `PendingVerification` | إثبات فحص `DraftStatus` والـ `expectedEditVersion` ونجاح اختبارات التكامل |
| `UM-REVIEW-05` | الإبقاء المؤقت على `MerchantSimulationStore` | `Approved` (`Documented`) | تشغيل Mock في `Dev/Testing` فقط ومنعه في `Production` | عزل مزود المحاكاة ببيئة التشغيل وفحص منع الإنتاج | `Mobile` (`merchant_simulation_store.dart`, `app_router.dart`, `*_home_screen.dart`) | لا يوجد | وسم تجريبي في Dev ومنع شاشات Mock في Production | `UM-REVIEW-05-AC-01`..`AC-03` | فحص إعدادات Build/Env ومنع المعاملات المالية على Mock | `PartiallyImplemented` | `MerchantSimulationStore` مستخدم في `app_router.dart:682` و`client/driver/merchant_home_screen.dart` دون حارس بناء إنتاجي موثق | بناء الوحدات التشغيلية لاحقاً | عدم وجود حارس `Production` صريح ومختبر | `PendingVerification` | إضافة حارس البيئة/البناء في Flutter وإثبات عدم عمله في `Production` |
| `UM-REVIEW-07` | بوابتا اعتماد `TransportPartner` (`Gate 1` & `Gate 2`) | `Approved` (`Documented`) | `OrganizationProfile Draft` ← `Gate 1` (هوية) ← تجهيز التراخيص وتقديم المنشأة ← `Gate 2` (اعتماد المنشأة) ← إرسال التراخيص | فرض `Gate 1` و`Gate 2` (`409 FOUNDATION_APPROVAL_REQUIRED`) في Backend | `UserManagement` (`OrganizationProfile`, `TransportPartner` drafts) | دعم أعمدة/جداول `OrganizationProfile` في البندين 7–8 | `POST .../submit` يرجع `409` قبل اعتماد المنشأة | `UM-REVIEW-07-AC-01`..`AC-06` | Integration لجميع تركيبات الهوية والمنشأة | `PartiallyImplemented` | موجود جزئياً في مساري `TransportCompanies` و`TransportOffices` المنفصلين قبل التوحيد في `OrganizationProfile`، ويمنع فتح مسودة المنشأة قبل الهوية خلافاً لـ `Pre-Gate 1` | `DEC-EVO-01.3` (البندان 7 و8) | إعادة البناء تحت `OrganizationProfile` الموحد | `PendingVerification` | تنفيذ البوابتين على `OrganizationProfile` + السماح بمسودة المنشأة قبل `Gate 1` ونجاح الاختبارات |
| `UM-REVIEW-08` | تعدد الأنشطة المستقلة لـ `TransportPartner` | `Approved` (`Documented`) | أكثر من نشاط مستقل (6 نقل + مكتب/وكالة) دون ربط بـ `merchant_selected_activities` | سجل ترخيص مستقل لكل `(Partner, ActivityKind)` ومحرك أهلية بالنشاط | `UserManagement`, `TransportResources` (`TransportPartnerProfile`) | توحيد كيانات الأنشطة في البند 8 | واجهات اختيار وإدارة التراخيص حسب النشاط | `UM-REVIEW-08-AC-01`..`AC-03` | Unit + Integration لاستقلال الأنشطة والمنع من `merchant_selected_activities` | `PartiallyImplemented` | منفذ بشكل منفصل في `TransportCompanies` (6 أنشطة) و`TransportOffices` (نشاطان) قبل التوحيد تحت `TransportPartnerProfile` | البند 8 (`DEC-PRT-001`) | توحيد المكتب والشركة تحت `TransportPartner` | `PendingVerification` | توحيد الكتالوج تحت `TransportPartnerProfile` في `TransportResources` ونجاح الاختبارات |
| `UM-REVIEW-09` | دورة حياة الترخيص وإصداراته والتجديد والسماح | `Approved` (`Documented`) | `Authorization` + `LicenseVersion` غير قابل للتعديل + تجديد مبكر + `30d/7d` + `14d` سماح + دورة `Administration` | قيد منع التداخل، نهائية `Revoked`، إزالة `FinalRejected` الموازية، إضافة تنبيهات `30d/7d` وفترة السماح `14d` | `UserManagement`, `TransportResources`, `Administration`, `DailyTransitionSweeper` | قيد عدم التداخل وفهارس الإصدارات | APIs التجديد والتنبيهات وفترة السماح | `UM-REVIEW-09-AC-01`..`AC-05` | Unit + DB + Integration للحدود الزمنية والتجديد والتعليق والإلغاء والسماح | `PartiallyImplemented` | `TransportCompanyLicense` + `Version` + `GiST` منفذة، لكنها تخلو من فترة السماح `14d` وتنبيهات `30d/7d` (`CONF-04`) وتستخدم `FinalRejected` (`CONF-06`) | `DEC-PRT-001`, البند 8, `Administration` | حل تعارضي `CONF-04` و`CONF-06` في الكود | `PendingVerification` | تطبيق السماح `14d` والتوحيد مع دورة `Administration` ونجاح جميع الاختبارات |
| `UM-REVIEW-10` | كتالوج الجهات المصدرة (`IssuingAuthorityCatalog`) | `Approved` (`Documented`) | يبدأ فارغاً، يتطلب `LegalBasisReference`، لقطة تاريخية، رفض غير المختص، `Other` للمراجعة الخاصة، استخراج إداري | جدول الكتالوج وسجل تغييراته ومنع البذْر المختلق؛ نقل تحديد الجهة للمراجع وفق `DEC-DOC-001` | `UserManagement` / `TransportResources`, `Administration` | `transport_license_issuing_authority_catalog` + `audit_logs` | واجهات الإدارة للكتالوج والمراجعة الخاصة | `UM-REVIEW-10-AC-01`..`AC-03` | Unit + Integration للصلاحيات و`LegalBasisReference` وثبات اللقطة | `PartiallyImplemented` | الكيان والكتالوج والـ Endpoints موجودة (Phase D1)، لكنها تفترض إدخال المستخدم لبيانات الترخيص والجهة يدوياً (`CONF-01`) وتنتظر تزويد الجهات القانونية | `DEC-DOC-001`, مصدر قانوني خارجي للجهات | عدم توفر القائمة القانونية الرسمية للفروع بالمحافظات | `PendingVerification` | مواءمة الاستخراج الإداري + إثبات خلوه من بيانات مختلقة ونجاح الاختبارات |
| `UM-REVIEW-11` | حوكمة تغييرات المنشأة بعد الاعتماد | `Approved` (`Documented`) | تغيير جوهري ← `FoundationChangeReviewRecommended` دون إيقاف تلقائي؛ منع الاعتماد الصامت عند اختلاف النسخة | حفظ `SubmittedAgainstFoundationVersion`، شاشة مقارنة ومراجعة إدارية | `UserManagement`, `Administration` | أعمدة `SubmittedAgainstFoundationVersion` والتنبيه | تنبيهات المراجعة الإدارية وإغلاقها | `UM-REVIEW-11-AC-01`..`AC-03` | Unit + Integration للمكتب والشركة | `PartiallyImplemented` | منفذ جزئياً في `TransportOffices` (`PhaseD1` / `FoundationChangeReviewRecommended`) وغائب عن `TransportCompanies` (`INT-CONF-03`) | البندين 7 و8 | تعميمه على `TransportPartner` الموحد | `PendingVerification` | تعميم السلوك على المكتب والشركة ضمن `TransportPartner` ونجاح الاختبارات |
| `UM-REVIEW-12` | ترقيم الدورات وحماية التاريخ | `Approved` (`Documented`) | `VerificationCycle` لـ `Administration`، `LicenseVersion` للترخيص، حماية الأرشيف | إزالة أي ترقيم `Administration` موازٍ؛ قصر DB Triggers على حماية التاريخ المعتمد فقط | `UserManagement`, `Administration` | مراجعة Triggers وجداول المسودات | — | `UM-REVIEW-12-AC-01`..`AC-02` | اختبارات التزامن وحماية الأرشيف ومسار التصحيح | `PartiallyImplemented` | يوجد `trg_prevent_terminal_draft_mutation` و`MAX(cycle_number)+1` في `TransportCompanies` (`CONF-06`) ويحتاج مواءمة مع `Administration` | `DEC-ADM-001`, البند 8 | فك الازدواجية مع `VerificationCycle` | `PendingVerification` | إثبات ملكية كل ترقيم وعدم إعاقة التصحيح الإداري ونجاح الاختبارات |
| `UM-REVIEW-13` | الوصول الآمن إلى المستندات (`profile_documents` + `15 MiB` + `/stream`) | `Approved` (`Documented`) | توحيد الرفع والحفظ والبث عبر `/stream` | توحيد جدول `profile_documents` و`15 MiB` وإزالة `verification_documents` و`Presigned URL` HMAC | `UserManagement`, `Administration` | توحيد `verification_documents` ← `profile_documents` (البند 8) | إيقاف `/download` & `/content` بـ HMAC وتوحيد `/stream` | `UM-REVIEW-13-AC-01`..`AC-02` | Integration لـ `15 MiB`, `SHA-256`, `IDOR`, Audit | `PartiallyImplemented` | `profile_documents` و`15 MiB` و`/stream` مطبّقة في الهوية والتاجر والمكتب، بينما `TransportCompany` لا يزال يستخدم `verification_documents` و`10 MiB` و`PresignedUrlHmacKey` | البند 8 (`INT-CONF-01`) | ترحيل وثائق `TransportCompany` | `PendingVerification` | إزالة مسار HMAC وتوحيد الكل على `profile_documents` + `15 MiB` + `/stream` ونجاح الاختبارات |
| `UM-REVIEW-14` | أهلية الأشكال القانونية (`SoleProprietorship` حسب النشاط) | `Approved` (`Documented`) | قبول/رفض الشكل القانوني حسب كتالوج النشاط والسند القانوني | ربط `CompanyLegalFormCatalog` بأهلية النشاط دون حكم عام واحد | `UserManagement`, `TransportResources` | توسيع `CompanyLegalFormCatalog` عند التوحيد | التحقق الآلي عند اختيار النشاط والشكل | `UM-REVIEW-14-AC-01`..`AC-02` | Unit + Integration لاختلاف الأهلية بين الأنشطة | `NotImplemented` | في الكود الحالي: `CompanyMerchant` يرفض `Sole` مطلقاً بينما `TransportOffice` يقبله، دون مصفوفة أهلية قانونية مرتبطة بكل نشاط | مصدر قانوني خارجي + البند 7/8 | عدم توفر مصفوفة الأهلية القانونية الرسمية لكل نشاط | `Blocked` | توفر السند القانوني + تطبيق مصفوفة الربط + نجاح الاختبارات |
| `UM-REVIEW-15` | النطاق الجغرافي للترخيص في `V1` | `Approved` (`Documented`) | حفظ `National` / محافظة / عدة محافظات منفصلاً عن محافظة الإصدار؛ لا قيد مطابقة في `V1` | فصل حقل محافظة الإصدار عن نطاق الممارسة في بيانات الترخيص | `UserManagement`, `TransportResources` | حقول النطاق الجغرافي على الترخيص | عرض وتوثيق النطاق دون حجب العروض في `V1` | `UM-REVIEW-15-AC-01`..`AC-02` | Unit للتحقق من أكواد المحافظات وعدم حجب المطابقة | `PartiallyImplemented` | `TransportCompanyLicenseVersion` يدعم `GeographicScopeType` و`AuthorizedGovernorates`، بينما `TransportOffice` يكتفي بـ `LicenseGovernorateCode` | البند 8 | توحيد النموذج في `TransportPartner` | `PendingVerification` | توحيد الحقول وفصل محافظة الإصدار وتأكيد عدم الحجب التشغيلي في `V1` |
| `UM-REVIEW-16` | `RetryWorker` وتأجيل `Lease`/`Fencing` | `Approved` (`Documented`) | `RetryWorker` + `StartupReconciliationService` + `SKIP LOCKED` + `IdempotencyKey` | إزالة `SharedTransaction` (`SetDbConnection`) وإزالة `LeaseOwner`/`LeaseToken`/`LeaseExpiresAtUtc`/`Fencing` والعودة للمعاملات المحلية (`ADM-07-03`) | `Administration`, `UserManagement`, `Identity` | إزالة حقول `Lease` غير المعتمدة في الترحيل المخطط | — | `UM-REVIEW-16-AC-01`..`AC-02` | Integration للتعافي والـ `IdempotencyKey` والمعاملات المحلية | `NotImplemented` *(الكود الحالي يخالفه)* | الكود الحالي (`VerificationDecision.cs:22`, `VerificationDecisionExecutionDispatcher.cs:141,195`, `PostgreSqlAdminAuditStore.cs:59`) يطبق `LeaseToken` و`SharedTransaction`! | `ADM-04-01`, `ADM-05-01`, `ADM-07-03`, `IdempotencyKey` | تنفيذ إزالة `SharedTransaction` وحقول `Lease` | `PendingVerification` | مطابقة `Administration` مع `ADM-07-03` و`IdempotencyKey` ونجاح اختبارات التعافي |
| `AD-033..035` (`UM-REVIEW-06`/`17`) | إزالة اشتراط النشاط التجاري من `CommercialMerchantDraftService` وفصل `TransportPartner` عن `merchant_selected_activities` | `Approved` *(قرار سابق)* | إزالة الاشتراط من الكود مع بقاء الأعمدة التاريخية | تعديل `EvaluateReadinessAsync` في `CommercialMerchantDraftService.cs` | `UserManagement` | لا Migration (بقاء الأعمدة التاريخية) | عدم طلب النشاط في Flutter و`WebPlatform` | نجاح الإرسال بدون حقول النشاط وبدون ربط بـ `merchant_selected_activities` | تحديث `PhaseC1AccountTypesIntegrationTests` | `NotImplemented` *(في التاجر)* / `Implemented` *(في النقل)* | `CommercialMerchantDraftService.cs:108,190` ما زال يقرأ/يشترط `PrimaryActivityCode`؛ بينما النقل لا يرتبط بـ `merchant_selected_activities` | البند 6 (`IndividualCommercialProfile`) | — | `PendingVerification` | تعديل `CommercialMerchantDraftService` وتحديث اختباراته |

---

## 9. ملحق خط الأساس الفعلي (`As-Is Baseline Appendix` المحفوظ من `user-management-module-reference.md`)

> **ملاحظة حفظ تاريخي:** يوثّق هذا الملحق الحقائق التنفيذية للوضع القائم (`As-Is`) كما وردت في `user-management-module-reference.md` قبل حذفها، مع التنويه بأن بعض مساراتها (`6 AccountTypes`, `CompanyWeb`, `ProfileType`, `DriverLicense` النصية) مصنفة كوضع حالي ينتظر المواءمة وفق خارطة طريق `database-evolution`.

1. **نقاط الدخول في الكود:** `Hamoola.UserManagement.ModuleRegistration.RegisterUserManagementModule` و`UserManagementModuleExtensions.AddUserManagementModule` و`Program.cs:143-149` (مع ملاحظة إغفال `ModuleRegistration.MapUserManagementModuleEndpoints()` لـ `MapDriverLicenseDraftEndpoints()`).
2. **الجداول الفعلية في `user_management` (21 جدولاً في الأساس + جداول `Phase D1`/`E` اللاحقة):** تضمن الأساس 8 هجرات أولية (`Initial` حتى `PhaseC2`)، ثم أُضيفت 5 هجرات (`PhaseD1` حتى `Phase4LicenseVersionSourceIdempotency`) ليصبح إجمالي الهجرات المرصودة في `Infrastructure/Migrations/` **13 هجرة**.
3. **الخدمات الخلفية الست (`Background Workers`):** `RegistrationCleanupService` (`1m`), `RegistrationProfileRetryService` (`30s`), `DocumentCleanupWorker` (`60m`), `DocumentUploadRecoveryWorker` (`10s`), `DraftInactivityWorker` (`1h`, 90 يوماً على `UserProfileDraft` فقط), `VerificationCaseIngestionRetryWorker` (`15s`, 6 محاولات).
4. **ملاحظات وتحذيرات الكود القائم (`As-Is Caveats`):**
   - `UserManagementModuleExtensions.cs:32-36` لا يزال يرمي استثناءً خارج بيئتي `Development` و`Testing`.
   - بقاء `InMemoryProfileDocumentStore` و`InMemoryProfileVerificationStore` ومسارات `/verifications/review-*` المعلّمة `[DEPRECATED per AD-014]`.
   - بقاء `ProfileType` / `ProfileTypeResolver` في الكود رغم قرار إزالتها (`DEC-EVO-01.1`).

---

## 10. مصفوفة نقل المحتوى والأرشفة للوثائق الثماني الأصلية (`Transfer & Archival Matrix`)

| الوثيقة الأصلية | مصير المحتوى وتفاصيل نقله | الوجهة الجديدة | حالة النقل |
|---|---|---|---|
| `individual-merchant-flutter-backend-implementation-plan.md` | توصيات الفصل وتأجيل التشغيل المالي (`UM-REVIEW-03`, `05`, `06`) + حسم `CONF-01`/`CONF-02` | `Tech Spec` (§4, §7, §8) + `Baseline` (`DEC-UM-001`) | `Fully Transferred` |
| `individual-merchant-technical-specification.md` | عقد مستندات التاجر (`UM-REVIEW-04`) + حسم تناقض المتن والملحق (`INT-CONF-04`) + مصفوفة الفجوات | `Tech Spec` (§4.2, §7, §8) + `Baseline` | `Fully Transferred` |
| `transport-company-verification-design.md` | `AccountStatus` (`UM-REVIEW-01`)، توقيت `Asia/Aden` (`UM-REVIEW-02`)، البوابتان (`UM-REVIEW-07`)، الأنشطة الـ 6 (`UM-REVIEW-08`)، دورة الإصدارات (`UM-REVIEW-09`)، النطاق الجغرافي (`UM-REVIEW-15`)؛ وتصنيف `SharedTransaction` و`Presigned URL` و`Lease` كمتجاوزة/معدلة بالقرارات المعتمدة | `Tech Spec` (§3, §5, §6, §7, §8) + `Baseline` (`DEC-UM-001`) + `database-evolution` | `Fully Transferred` |
| `transport-company-verification-implementation-plan.md` | تفاصيل المراحل والهجرات وترتيبها و`PostgreSqlAdminAuditStore` (`Class B` §3) | `Tech Spec` (§8) + `historical-execution-archive-transport-company.md` | `Fully Transferred / Historical` |
| `transport-company-verification-final-execution-report.md` | نتائج `594/594` وتغطية `92.44%` وإصلاح `UserProfileId` والـ 39 سيناريو حُفظت كاملة كأرشيف تنفيذ تاريخي | [historical-execution-archive-transport-company.md](historical-execution-archive-transport-company.md) | `Historical Archive Preserved` |
| `transport-office-verification-design.md` | بوابتا `Gate 1/2`، نشاطا المكتب/الوكالة (`UM-REVIEW-08`)، كتالوج الجهات (`UM-REVIEW-10`)، حوكمة تغييرات المنشأة (`UM-REVIEW-11`)، الأشكال القانونية (`UM-REVIEW-14`)، وحسم `TaxCard` و`DEC-DOC-001` (`CONF-01`, `CONF-03`, `CONF-04`) | `Tech Spec` (§3, §5, §6, §7, §8) + `Baseline` (`DEC-UM-001`) + `database-evolution` | `Fully Transferred` |
| `transport-office-verification-implementation-plan.md` | ترتيب الـ Migrations وتوصيات QA (`Class B`) وربطها بخارطة الطريق | `Tech Spec` (§8) + `database-evolution-dependency-register.md` | `Fully Transferred` |
| `user-management-module-reference.md` | جرد الـ `As-Is` للكيانات، الـ Endpoints، العمال الخلفيين، الهجرات، والتحذيرات الميدانية | `Tech Spec` (§9 `As-Is Baseline Appendix`) + [../database/../database/database-schema-inventory-as-is.md](../database/database-schema-inventory-as-is.md) | `As-Is Baseline Preserved` |


---

## ملحق مواءمة مع القرار `DEC-DOC-002` — قفل المستندات وتحديثها بعد الاعتماد

**الحالة:** `Approved — Implementation Pending`  
**المرجع الحاكم:** [`identity-profile-and-document-decisions.md`](identity-profile-and-document-decisions.md#dec-doc-002).

يُقرأ `UM-REVIEW-04` بعد اعتماد `DEC-DOC-002` وفق الضوابط التالية:

1. صلاحية الرفع والاستبدال والحذف في `Draft` تخص مرحلة تجهيز المستند قبل إرسال طلب المراجعة فقط.
2. تُلغى أي قراءة تسمح للمستخدم بالتعديل في `ActionRequired` لمجرد كونها حالة مسودة/استكمال عامة؛ لا تفتح صلاحية المستخدم إلا بعد قرار إداري صريح بالرفض يتيح إعادة التقديم، ويكون نطاق إعادة الرفع هو المستندات/البيانات المطلوب تصحيحها.
3. بعد الإرسال الناجح، تكون حالات `Submitted` و`UnderReview` وأي حالة انتظار قرار إداري حالات قفل كامل للمستخدم. وتظهر له الرسالة: «تم إرسال طلبك سابقاً، وطلبك قيد المراجعة لدى الإدارة».
4. لا يُعامل `Approved` على أنه حالة مسودة قابلة للتعديل المباشر؛ بل يفتح للمستخدم شاشة عرض المستندات المعتمدة وإجراءات تحديث منفصلة على مستوى كل مستند، مع حفظ الإصدارات السابقة وإخضاع الإصدار الجديد للمراجعة الإدارية.
5. إذا استُخدم `ActionRequired` داخلياً لأغراض سير العمل، فلا يمنح بذاته صلاحية رفع للمستخدم؛ يجب أن يكون القرار الإداري المسجل هو رفض الطلب وفتح إعادة التقديم وفق `DEC-DOC-002`. لا يُسمح بحالة معلقة أو رسالة إدارية غير نهائية بتجاوز القفل.
6. تظل ضوابط `expectedEditVersion` و`IDOR` واختبارات API/Integration نافذة، وتضاف إليها اختبارات قفل الطلب المرسل وسجل إصدارات التحديث.

عند أي تعارض بين صياغة أقدم في `UM-REVIEW-04` وبين القاعدة أعلاه، تكون الأولوية للقرار الأحدث والأعلى `DEC-DOC-002`.


### ملحق مواءمة `DEC-COM-001` — منع الممثل المفوض في `CommercialShipper`

**الحالة:** `Owner Approved — Must Be Reflected in Greenfield Design`.

- صاحب حساب `CommercialShipper` هو الممثل القانوني الوحيد للملف.
- يُمنع وجود ممثل آخر مفوض، ولا توجد واجهات أو APIs أو جداول أو علاقات لدعوة ممثل أو تسجيله أو إدارة صلاحياته.
- تُحفظ وثائق المنشأة والنشاط لإثبات الكيان وارتباطه بصاحب الحساب؛ ولا يُطلب مستند تفويض لشخص آخر.
- يُسقط `commercial_shipper_representatives` وأي بديل له من التصميم المستهدف.
- هذا الملحق خاص بـ `CommercialShipper` ولا يعمم تغييراً على مجالات أخرى.

عند التعارض مع صياغة أقدم في هذه المواصفة تسمح بممثل مفوض في `CommercialShipper`، تكون الأولوية لـ `DEC-COM-001`.
