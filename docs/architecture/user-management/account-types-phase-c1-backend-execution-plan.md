# خطة التنفيذ النهائية للمرحلة C1 — Backend فقط (تصميم نهائي نظيف بدون حلول انتقالية)
# Phase C1: Six Account Types, Channel Enforcement, Commercial Verification & Clean Dev DB Reset (Backend Only)

**الحالة:** معتمد ومغلق رسمياً (Phase C1 — Backend Only) — اجتاز 457/457 اختباراً آلياً + Full E2E Audit + Active-Token IDOR على `hamoola_test`  
**النطاق:** **Backend فقط** (`Hamoola-Backend` + `docs/architecture/architecture-decision-records.md`)  
**خارج النطاق (مؤجل):** Flutter (`Mobile`)، `CompanyWeb`، `OfficeWeb`، `TransportCompanyWeb` (لا إنشاء مشاريع ولا تعديل واجهات).

---

## 1. نطاق Phase C1 النهائي

1. **اعتماد الأنواع الستة النهائية فقط (Zero Transitional Types):**
   - تحديث `UserAccountType` و`UserProfileType` إلى القيم الست فقط:
     `Customer`, `IndividualMerchant`, `CompanyMerchant`, `Driver`, `TransportOffice`, `TransportCompany`.
   - **إلغاء `LegacyCommercial` و`LegacyClassificationRequired` وأي آلية إعادة تصنيف نهائياً.**
   - **ثبات `AccountType` المطلق (`Immutable`):** لا يُسمح بتغيير `AccountType` بعد إنشاء الحساب نهائياً، سواء من المستخدم أو من الإدارة أو بأي استثناء.
   - استبعاد `PlatformManager` و`Admin` و`SuperAdmin` و`VerificationReviewer` من التسجيل العام.
2. **فرض القنوات في Backend (`Channel Enforcement`):**
   - فرض الربط الصارم في `RegistrationEligibilityService` و`GET /api/user-management/account-types` ومسار الدخول/الجلسة عبر `ClientChannel`:
     - `Mobile` ← `Customer`, `IndividualMerchant`, `Driver`
     - `CompanyWeb` ← `CompanyMerchant`
     - `OfficeWeb` ← `TransportOffice`
     - `TransportCompanyWeb` ← `TransportCompany`
     
3. **معالجة بيانات التطوير الحالية (`hamoola_dev`):**
   - بفحص `hamoola_dev` تبيّن وجود 1,750 حساباً اختبارياً فقط (منها 214 `Commercial` بأسماء اختبارية مثل `Oversized User`, `Phase8 Commercial Co`, `Test User` وأعمدة `commercial_profiles` فارغة بالكامل)، ولا توجد أي بيانات إنتاجية.
   - بما أنه لا يمكن تحويل `Commercial` آلياً دون تخمين، يُعتمد **إعادة تهيئة قاعدة بيانات التطوير (`hamoola_dev` و`hamoola_test`)** وحذف البيانات الاختبارية القديمة، ثم تطبيق Schema الأنواع الستة وإعادة بذر بيانات اختبار نظيفة.
4. **توثيق التاجر الفرد (`IndividualMerchant`) والشركة التجارية (`CompanyMerchant`):**
   - حقول التاجر الفرد (10 حقول) + الهوية الشخصية.
   - حقول الشركة التجارية (16 حقلاً) + هوية الممثل القانوني + إثبات الصفة (`RepresentativeAuthorization`).
   - كتالوج الأنشطة التجارية المؤهلة (`commercial_activity_catalog`) **المقتصر على أنشطة النقل والشحن والخدمات اللوجستية فقط** (يكفي نشاط واحد مؤهل على الأقل + مراجعة إدارية).
   - عزل `CompanyMerchant` كطالب خدمة نقل فقط (منع أي صلاحيات أسطول/مركبات/سائقين).
5. **تكامل `Administration`:**
   - دعم `DraftSubjectType.IndividualMerchantCommercial = 6` و`DraftSubjectType.CompanyMerchantCommercial = 7` في `VerificationCaseIngestionService` و`VerificationDecisionService` و`VerificationRetryWorker` عبر `ICommercialVerificationCoordinator`.
   - Endpoints إدارة كتالوج الأنشطة التجارية فقط (بدون أي Endpoint لتغيير `AccountType`).
6. **تحديث الـ ADRs:**
   - اعتماد `AD-031` (تحديث `AD-027`) الموثّق في `docs/architecture/architecture-decision-records.md`.

---

## 2. قائمة المهام التنفيذية مرتبة حسب الاعتماديات

| الترتيب | المهمة | الاعتمادية | الموديول / المسار |
| :---: | :--- | :---: | :--- |
| **1** | اعتماد `AD-031` (تحديث `AD-027`) في السجل المعماري | — | `docs/architecture/architecture-decision-records.md` |
| **2** | إضافة `ClientChannel` و`DraftSubjectType` (6، 7) وعقود التنسيق المشتركة | 1 | `BuildingBlocks` |
| **3** | تحديث `UserAccountType` و`UserProfileType` إلى القيم الست النهائية فقط + تثبيت عدم قابلية التغيير | 2 | `UserManagement.Domain` |
| **4** | إنشاء كيانات `IndividualMerchantProfile`, `CompanyMerchantProfile`, `AuthorizedRepresentative`, `CommercialActivityCatalog`, `MerchantSelectedActivity` (وإزالة/استبدال `CommercialProfile` العام) | 3 | `UserManagement.Domain` & `EF Configurations` |
| **5** | تنفيذ `Channel Enforcement` ومنع `PlatformManager` ورفض أي نوع خارج الأنواع الستة في التسجيل | 2, 3 | `UserManagement.Application` (`RegistrationEligibilityService`, `RegistrationApiEndpoints`) |
| **6** | بناء `CommercialActivityCatalogService` وEndpoints الاستعلام والإدارة (مقتصر على النقل والشحن واللوجستيات) | 4 | `UserManagement.Application` & `APIs` |
| **7** | بناء مسودة وتوثيق `IndividualMerchant` و`CompanyMerchant` + `AuthorizedRepresentative` داخل `UserProfileDraftService` و`DraftApiEndpoints` | 4, 6 | `UserManagement.Application` & `APIs` |
| **8** | تنفيذ `ICommercialVerificationCoordinator` وربط `VerificationDecisionService` و`VerificationRetryWorker` في `Administration` | 2, 7 | `UserManagement` & `Administration` |
| **9** | توليد Migrations النهائية (`UserManagement` + `Administration`)، وإعادة تهيئة `hamoola_test` و`hamoola_dev` وبذر بيانات اختبارية نظيفة للأنواع الستة | 4, 8 | `Infrastructure/Migrations` + `hamoola_test` + `hamoola_dev` |
| **10** | كتابة وتشغيل حزمة الاختبارات الكاملة (Unit + Integration + Architecture + Migration QA + Live E2E) | 5–9 | `Backend/tests/*` |

---

## 3. الجداول والكيانات والعلاقات التي ستتأثر

### 3.1 `user_management`
- **جداول معدّلة:**
  - `user_profiles`: حصر `account_type` و`profile_type` على القيم الست النهائية فقط (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `Driver`, `TransportOffice`, `TransportCompany`) — **دون أي عمود تصنيف انتقالي**.
  - `registration_processes`: حصر `account_type` على القيم الست + إضافة `registration_channel` (`varchar(40)`).
  - `user_profile_drafts`: دعم حمولات `IndividualMerchant` و`CompanyMerchant` المنظمة.
- **جداول جديدة:**
  - `individual_merchant_profiles` (`1:1` مع `user_profiles`)
  - `company_merchant_profiles` (`1:1` مع `user_profiles`)
  - `authorized_representatives` (`1:1` مع `company_merchant_profiles`)
  - `commercial_activity_catalog` (المرجع المركزي لأنشطة النقل والشحن واللوجستيات فقط)
  - `merchant_selected_activities` (`M:N` بين الملفات التجارية والكتالوج)
- **جداول مستبدلة/محذوفة:**
  - `commercial_profiles` العام الموروث: يُستبدل بجدولي `individual_merchant_profiles` و`company_merchant_profiles` لبنية نظيفة `1:1` متوافقة مع `AD-027`/`AD-031`.

### 3.2 `administration`
- `verification_cases`: دعم `account_type` للقيم الست النهائية و`draft_subject_type` (`6`, `7`) دون أي حالة استثنائية لتغيير `AccountType`.

---

## 4. خطة Migration وإعادة تهيئة قاعدة بيانات التطوير (Dev DB Reset & Recovery Plan)

1. **التحقق والنسخ الاحتياطي الاحترازي:**
   - أخذ نسخة احتياطية احترازية (`pg_dump -Fc`) لقاعدة `hamoola_dev` قبل إعادة التهيئة (تحسباً لأي مرجع اختباري).
2. **إعادة التهيئة النظيفة لبيئة التطوير (`hamoola_dev` و`hamoola_test`):**
   - حذف البيانات الاختبارية القديمة وإعادة تطبيق `Migrations` من البداية أو عبر Migration النظيفة بعد تنظيف الجداول (`user_management`, `administration`, `identity`, `transport_resources`).
   - التأكد من عدم وجود أي قيمة قديمة (`Individual`, `Commercial`, `LegacyCommercial`) في قاعدة البيانات.
3. **إعادة البذر النظيف (`Clean Dev Seeding`):**
   - بذر حسابات المشرفين (`SuperAdmin`, `VerificationReviewer`).
   - بذر قائمة أولية من أنشطة النقل والشحن واللوجستيات في `commercial_activity_catalog`.
   - بذر حسابات اختبارية نظيفة للأنواع الستة (`Customer`, `IndividualMerchant`, `CompanyMerchant`, `Driver`, `TransportOffice`, `TransportCompany`) لاستخدامها في التطوير والـ E2E.
4. **اختبار الاستعادة (`Rollback / Reset Verification`):**
   - التحقق من إمكانية إسقاط وإعادة بناء `hamoola_test` من الصفر (`dotnet ef database update`) دون أخطاء، ثم التحقق من القيود والفهارس وعلاقات `1:1`.

---

## 5. الاختبارات المطلوبة قبل وبعد التنفيذ

### 5.1 قبل التنفيذ (Baseline)
- تشغيل جميع الاختبارات الحالية للتأكد من نجاحها (430/430) كخط أساس قبل أي تعديل.

### 5.2 بعد التنفيذ (Acceptance & Verification)
1. **Unit Tests:**
   - قواعد `RegistrationEligibilityService` للأنواع الستة فقط + رفض `Commercial`, `Individual`, `LegacyCommercial`, `PlatformManager`.
   - فرض `Channel Enforcement` لكل نوع حساب مع كل قناة.
   - التحقق من ثبات `AccountType` المطلق وعدم وجود أي مسار لتعديله بعد الإنشاء.
   - التحقق من حقول `IndividualMerchant` (10) و`CompanyMerchant` (16 + الممثل القانوني + `RepresentativeAuthorization`).
   - التحقق من رفض أي نشاط غير مرتبط بالنقل والشحن واللوجستيات (مثل تجارة الجملة/التجزئة/المصانع/الاستيراد والتصدير) وقبول نشاط مؤهل واحد على الأقل.
2. **Architecture Tests:**
   - مطابقة `module-folder-structure-standard.md` وعزل `CompanyMerchant` عن `TransportResources`.
3. **HTTP Integration Tests:**
   - `GET /api/user-management/account-types?channel=...` يرجع فقط أنواع القناة المحددة.
   - محاولات التجاوز (`CompanyMerchant` عبر `Mobile` أو `Customer` عبر `CompanyWeb`) ترجع `403`/`422`.
   - دورة كاملة لـ `IndividualMerchant` (`Mobile`) و`CompanyMerchant` (`CompanyWeb`) شاملة المراجعة والاعتماد في `Administration`.
   - اختبار عزل الصلاحيات ومنع `CompanyMerchant` من مسارات الأسطول وعروض النقل، واختبارات IDOR.
4. **Migration QA & Live E2E:**
   - إعادة بناء `hamoola_unit_tests`, `hamoola_test`, `hamoola_dev` بنظافة تامة وتنفيذ اختبار حي (Live E2E) على `Hamoola.API`.
