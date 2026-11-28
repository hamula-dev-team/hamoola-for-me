# 00 — الفهرس الرئيسي وخريطة البدء للباك إند (من قرار قرار)

**المستفيد:** مهندس الباك إند (`.NET 10 Modular Monolith + PostgreSQL 18`)  
**المصدر المعتمد:** وثائق منصة حمولة المعتمدة في `Hamoola_Docs` و`docs/architecture/`  
**الهدف:** حصر **وثائق القرارات والسيناريوهات وحقول البيانات فقط** بشكل مرقم ومرتب لتبدأ التنفيذ في الباك إند **قراراً بقرار** دون تشتت بملفات قديمة أو تقارير واجهات.

---

## 1. هرم الأولوية الصارم قبل كتابة أي كود

1. **الوثائق المعتمدة (`01`, `02`, `03`, `11`)**: ملزمة نصاً لتصميم الجداول والحقول وقواعد العمل والـ APIs.
2. **وثائق المستخدمين (`04` إلى `09`)**: تشرح كيف يتفاعل كل نوع مستخدم مع القرارات من التسجيل حتى إغلاق الرحلة والمحاسبة والتقييم.
3. **الوثيقة `10` (`OPEN / HOLD`)**: بنود مفتوحة أو تصميمية أو مؤجلة **يُحظر** تخمينها أو برمجتها قبل قرار صريح من مالك المشروع (مثل `Passkeys` في `V2+` وتنفيذ `Geo/Maps`).
4. **ملاحظة المراجع القديمة:** استبعد أي مسودات قديمة تتعارض مع قرارات V1 المحدثة (مثل مسودة `Passkeys` الملغاة بـ `MOB-AUTH-01`، وجدول `driver_vehicles` القديم `1:N` الملغى بـ `DR-001..003`، ومستويات تذاكر `Tier 1/2/3` الملغاة بـ `ADM-SET-01`، ومسار `/reopen` الملغى بـ `DEC-KYC-REOPEN-01`).

---

## 2. دليل محتويات المجلد المرقم (`00` ← `11`)

| الرقم | اسم الملف | محتواه |
|---|---|---|
| **`00`** | [00-INDEX-AND-EXECUTION-ORDER.md](./00-INDEX-AND-EXECUTION-ORDER.md) | هذا الدليل: ترتيب التنفيذ «من قرار قرار» (`E-00` ← `E-07`) وفهرس الملفات |
| **`01`** | [01-DECISIONS-FOUNDATION-IDENTITY-AUTH-KYC-ADMIN.md](./01-DECISIONS-FOUNDATION-IDENTITY-AUTH-KYC-ADMIN.md) | قرارات الهوية، التسجيل، OTP/SMS، الجلسات، الأجهزة، الاستعادة، KYC، الإدارة، وقاعدة البيانات |
| **`02`** | [02-DECISIONS-DRIVERS-LICENSES-VEHICLES.md](./02-DECISIONS-DRIVERS-LICENSES-VEHICLES.md) | قرارات السائقين، الرخصة، المركبات، القاطرة والمقطورة (`DR-001..003`, `VEH-OWN-01`, `OPR-TRK-01`) |
| **`03`** | [03-DECISIONS-CARGO-PUBLISHING-OPERATIONS-FINANCE-RATINGS.md](./03-DECISIONS-CARGO-PUBLISHING-OPERATIONS-FINANCE-RATINGS.md) | قرارات الحمولة، النشر، العروض، الاتفاق (`001–034`), الإسناد، الرحلات، المالية (`FIN-*`), والتقييمات |
| **`04`** | [04-USER-01-CUSTOMER-DECISIONS-AND-SCENARIO.md](./04-USER-01-CUSTOMER-DECISIONS-AND-SCENARIO.md) | **العميل الفرد (`Customer`)**: قراراته الخاصة + السيناريو الكامل (Mobile) |
| **`05`** | [05-USER-02-MERCHANT-DECISIONS-AND-SCENARIO.md](./05-USER-02-MERCHANT-DECISIONS-AND-SCENARIO.md) | **التاجر (`IndividualMerchant` عبر `Mobile` و`CompanyMerchant` عبر `CompanyWeb` — `AD-031`)**: قراراته + السيناريو الكامل |
| **`06`** | [06-USER-03-INDEPENDENT-DRIVER-DECISIONS-AND-SCENARIO.md](./06-USER-03-INDEPENDENT-DRIVER-DECISIONS-AND-SCENARIO.md) | **السائق المستقل (`Driver`)**: قراراته + السيناريو الكامل (Mobile) |
| **`07`** | [07-USER-04-TRANSPORT-OFFICE-DECISIONS-AND-SCENARIO.md](./07-USER-04-TRANSPORT-OFFICE-DECISIONS-AND-SCENARIO.md) | **مكتب النقل (`TransportOffice`)**: قراراته + السيناريو الكامل (`OfficeWeb`) |
| **`08`** | [08-USER-05-TRANSPORT-COMPANY-DECISIONS-AND-SCENARIO.md](./08-USER-05-TRANSPORT-COMPANY-DECISIONS-AND-SCENARIO.md) | **شركة النقل (`TransportCompany`)**: قراراتها (`DEC-COMP-01`) + السيناريو الكامل (`OfficeWeb`) |
| **`09`** | [09-USER-06-ADMIN-ROLES-DECISIONS-AND-SCENARIO.md](./09-USER-06-ADMIN-ROLES-DECISIONS-AND-SCENARIO.md) | **الإدارة (`AdminWeb`)**: قرارات وسيناريوهات الأدوار الداخلية (`SuperAdmin`, `VerificationReviewer`, `Admin`, `Support`, `FinanceAdmin`) |
| **`10`** | [10-OPEN-DECISIONS-AND-GEO-HOLD-DO-NOT-IMPLEMENT.md](./10-OPEN-DECISIONS-AND-GEO-HOLD-DO-NOT-IMPLEMENT.md) | القائمة الحصرية للبنود المفتوحة/المعلقة المحظور تخمينها (`GEO-*`, `DR-OPEN-*`, `PEND-*`) |
| **`11`** | [11-DATA-FIELDS-ENTITIES-AND-ENUMS-SPEC.md](./11-DATA-FIELDS-ENTITIES-AND-ENUMS-SPEC.md) | **مرجع حقول البيانات والكيانات والأكواد (`Enums` & `Fields`)** جاهز للعكس على DTOs وPostgreSQL |

---

## 3. تسلسل البدء في الباك إند «من قرار قرار» (`E-00` ← `E-07`)

> اتبع هذا التسلسل؛ كل خطوة تُبنى على ما قبلها دون كسر عزل المخططات (`SchemaIsolation_ZeroCrossSchemaForeignKeys`) ودون `DropDatabase` (`Zero DB Reset Policy`).

| الترتيب | المرحلة | القرارات المطلوبة بالترتيب | الموديولات المستهدفة | الحالة الراهنة المرجعية |
|---:|---|---|---|---|
| **1** | **`E-00` تثبيت الأساس وإصلاح الفجوات** | `DEC-REG-02..04` ← `SMS-OTP-01` ← `DEC-PASS-01` ← `DEC-KYC-01, 03, 04` ← `DEC-KYC-REOPEN-01` ← `DEC-DFT-05` ← `DR-001..003` ← `ADR-DB-02, 06, 09` ← `ADM-USER-STATUS-01` | `Identity`, `UserManagement`, `Administration`, `Hamoola.API`, `BuildingBlocks` | توجد أعطال/تباينات محددة في الكود الحالي يلزم إغلاقها أولاً (مثل `payload_json` و`/reopen` و`ChangePasswordAsync` ونقل `administration.employees`). |
| **2** | **`E-01` استكمال الهوية والشركات والأجهزة** | `DEC-ACC-01..02` & `DEC-COMP-01` (`F-01.0`) ← `DEC-DEV-01..05` & `DEC-AUTH-02` (`F-01.1`) ← `DEC-DOC-01` & `DEC-REC-01..03` & `ACC-REC-01` (`F-01.2`) ← `DEC-ADM-01..02` & `ADM-USER-STATUS-01` (`F-01.3`) ← `DEC-DFT-01..04` (`F-01.4`) | `Identity`, `UserManagement`, `Administration` | `TransportCompany` وأجهزة `/api/me/devices` وسقف 90 يوماً واسترداد الهاتف والجهاز غير منفذة بعد. |
| **3** | **`E-02` البيانات المرجعية والإعدادات المركزية** | `FIN-CUR-01` & `Cargo §6` (`F-02.1`) ← `ADM-SET-01` & `FIN-005` & `FIN-001 §7` & `CARGO-MEDIA-01` & `DR-OPEN-05` & `VEH-OWN-01` (`F-02.2`) ← `FIN-011-07/08` (`F-02.3`) | `Administration`, `BuildingBlocks` | جداول `countries`, `governorates`, `cities`, `routes`, `transit_countries`, `currencies` (`YER`, `SAR`, `USD` فقط؛ `OMR` مستبعد) والإعدادات الديناميكية لم تُنشأ بعد. |
| **4** | **`E-03` الحمولات والنشر والاستهداف** | `القرار 001` & `028` & `Cargo §§5–11` & `CARGO-MEDIA-01` (`F-03.1`) ← `القرار 002, 008–023, 029, 030` & `Cargo §§12–14` & `DEC-CUST-02` & `DEC-DRV-01` (`F-03.2`) | `TransportRequests` *(جديد)* | موديول جديد بالكامل (`Class1.cs` حالياً). |
| **5** | **`E-04` العروض والاتفاقات والشبكة والإسناد** | `القرار 003–007, 024–027, 031–033, 034` (`F-04.1`) ← `Cargo §15` & `FIN-019` & `FIN-027` (`F-04.2`) ← `Cargo §16` & `Oper §§1–7` & `OPR-ASN-01` & `OPR-TRK-01` & `VEH-OWN-01` (`F-04.3`) | `OffersAgreements` *(جديد)* | موديول جديد بالكامل. |
| **6** | **`E-05` المحافظ والدفعات والتقارير المالية** | `FIN-001 §§2–4, 8–10` & `D-06` & `FIN-001 §7` (`F-05.1`) ← `FIN-SEQ-01` & `FIN-002-01..05` & `FIN-003` (`F-05.2`) ← `FIN-001 §§17, 20` (`F-05.3`) | `Finance` *(جديد)* + `Administration` | موديول جديد بالكامل. |
| **7** | **`E-06` تنفيذ الرحلات وPOD والحوادث** | `FIN-SEQ-01 (Pickup Gate)` & `Oper §§8–13` & `D-14` & `OPR-TRK-01` & `FIN-011-05..06` & `القرار 034 §4` (`F-06.1`) ← `FIN-004..010` (`F-06.2`) | `Trips` *(جديد)* | موديول جديد بالكامل. |
| **8** | **`E-07` التواصل والتقييمات والخرائط** | `FIN-012..026` & `ADM-SET-01` (`F-07.3`) ← الإشعارات (`F-07.2`) ← الخرائط والمواقع (`F-07.1` — **موقوف حتى حسم الملف `10`**) | `Communication` *(جديد)* + `Geo (HOLD)` | `Communication` غير منفذ بعد؛ و`Geo` في حالة `HOLD` على مستوى التنفيذ. |
