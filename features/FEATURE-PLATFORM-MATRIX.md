# مصفوفة الميزات والمنصات المركزية — منصة حمولة (`FEATURE-PLATFORM-MATRIX.md`)

| الحقل | القيمة |
|---|---|
| **الإصدار** | `3.0.0` *(اعتماد المجالات الوظيفية الخمسة ووسم `Cross-User` الثانوي والهيكلية الهجينة — المهمة 51866)* |
| **الحالة** | `Approved Matrix Structure — Living Registry` |
| **آخر تحديث** | `2026-12-06` |
| **المرجع** | [FEATURE-DOCUMENTATION-STANDARD.md](./FEATURE-DOCUMENTATION-STANDARD.md) · [فهرس-الميزات.md](./فهرس-الميزات.md) · [قواعد-توثيق-الميزات.md](./قواعد-توثيق-الميزات.md) |

---

## 1. المجالات الوظيفية الخمسة المعتمدة ووسم `Cross-User`

- **المجالات الأساسية:** `SHARED` · `SHIPPER` · `DRIVER` · `TRANSPORT-PARTNER` · `ADMINISTRATION`
- **الوسم الثانوي:** `Cross-User` (`Yes` / `No`) — يُستخدم فقط عند وجود دورة عمل أو تفاعل وظيفي بين أكثر من طرف.

---

## 2. المصفوفة المركزية الموحدة لجميع الميزات

| Feature ID | Feature Name | Feature Domain | Primary Functional Owner | User Categories | Participating Actors | Cross-User Tag | Applications / Platforms | Backend Modules | Dependencies | Documentation Status | Approval Status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `CAND-001` | تسجيل الحساب والتحقق من رقم الهاتف والملف الأساسي | **`SHARED`** | `UserManagement` | `Shipper`, `Driver`, `TransportPartner` | المستخدم المسجِّل | `No` | `MainWeb` *(توجيه فقط)*, `ShipperWeb`, `PartnerWeb`, `Shipper App`, `Driver App` *(استبعاد `AdminWeb`)* | `UserManagement`, `Identity` | مخرجات سابقة لـ `CAND-002`..`005` (`feature-structure-workspace/SHARED/CAND-001/`) | `Draft` *(`الميزة` مكتملة الأسئلة؛ `DB` مكتمل؛ `Tech v0.5.0` مكتمل)* | `Partial` *(`Q1–Q8` & `DB v0.4.0` `Approved`؛ `Tech v0.5.0` & `platforms/*` `Draft`)* |
| `CAND-002` | تسجيل الدخول وإدارة الجلسات (`Login & Sessions`) | **`SHARED`** | `Identity` | `Shipper`, `Driver`, `TransportPartner`, `Staff` | المستخدم + الجهاز | `No` | `MainWeb`, `ShipperWeb`, `PartnerWeb`, `AdminWeb`, `Shipper App`, `Driver App` | `Identity` | `CAND-001`, `AD-052` | `Pending` | `Pending` |
| `CAND-003` | استعادة كلمة المرور (`Password Recovery`) | **`SHARED`** | `Identity` | `Shipper`, `Driver`, `TransportPartner` *(Staff قيد الحسم)* | المستخدم | `No` | `MainWeb`, `ShipperWeb`, `PartnerWeb`, `Shipper App`, `Driver App` *(`AdminWeb`: `Pending`)* | `Identity` | `CAND-001`, `CAND-002` | `Pending` | `Pending` |
| `CAND-004` | التهيئة الأولية بعد التسجيل (`Onboarding`) | **`SHARED`** *(مبدئي)* | `UserManagement` | `Shipper`, `Driver`, `TransportPartner` | المستخدم | `No` | `ShipperWeb`, `PartnerWeb`, `Shipper App`, `Driver App` | `UserManagement` | `CAND-001`, `CAND-002` | `Pending` | `Pending` |
| `CAND-005` | توثيق الهوية والاعتماد (`KYC & Verification`) | **`SHARED`** *(تقديم)* / **`ADMINISTRATION`** *(مراجعة)* | `UserManagement` *(التقديم)* / `Administration` *(المراجعة)* | `Shipper`, `Driver`, `TransportPartner`, `Staff` | مقدم الطلب + المراجع الإداري | `Yes` *(تفاعل إداري)* | `ShipperWeb`, `PartnerWeb`, `AdminWeb`, `Shipper App`, `Driver App` | `UserManagement`, `TransportResources`, `Administration` | `CAND-001`, `CAND-004`, حسم `AD-042` vs `AD-037` | `Pending` | `Pending` |
| `FEAT-MER-*` | الحمولات والطلبات والعروض للشاحن | **`SHIPPER`** *(حمولات)* / `Cross-User` *(عروض)* | `TransportRequests` / `OffersAgreements` / `MerchantManagement` | `Shipper` *(ويستفيد `Driver`, `TransportPartner` في العروض)* | الشاحن، السائق، شريك النقل | `Yes` *(للعروض والإسناد)* | `ShipperWeb`, `PartnerWeb`, `Shipper App`, `Driver App` | `MerchantManagement`, `TransportRequests`, `OffersAgreements` | `CAND-005` | `Pending` | `Pending` |
| `FEAT-DRV-*` | ملف السائق والرخص والمركبات والرحلات | **`DRIVER`** *(ملف/رخصة/مركبة)* / **`TRANSPORT-PARTNER`** *(أسطول)* | `DriverManagement` / `TransportResources` / `Trips` | `Driver` (`Independent` & `Company`), `TransportPartner` | السائق، شركة النقل | `Yes` *(للربط `AD-043` والرحلات)* | `Driver App`, `PartnerWeb` | `DriverManagement`, `TransportResources`, `Trips` | `CAND-005`, `AD-043` | `Pending` | `Pending` |
| `FEAT-TRS-*` | التتبع المباشر والخرائط وحالات الرحلة | **`DRIVER`** / **`SHIPPER`** *(مقترح تفعيل `Trips`)* | `Trips` / `TransportResources` | `Shipper`, `Driver`, `TransportPartner`, `Staff` | الشاحن، السائق، الشريك | `Yes` | `ShipperWeb`, `PartnerWeb`, `AdminWeb`, `Shipper App`, `Driver App` | `Trips`, `TransportResources` | `FEAT-MER-*`, `FEAT-DRV-*` | `Pending` | `Pending` |
| `FEAT-WAL-*` | المحفظة والمدفوعات والمعاملات *(بادئة `WAL` تحتاج مراجعة عند تفعيل `المالية`)* | **`SHARED`** *(أو مجال مالي عند التفعيل)* | `Finance` *(مجال مستقبلي)* | `Shipper`, `Driver`, `TransportPartner`, `Staff` | الأطراف المالية + الإدارة | `Yes` | `ShipperWeb`, `PartnerWeb`, `AdminWeb`, `Shipper App`, `Driver App` | `Finance` *(مستقبلي)* | `AD-046` | `Pending` | `Pending` |
| `FEAT-NTF-*` | الإشعارات الفورية والتنبيهات | **`SHARED`** | `Communication` (`NTF`) | `Shipper`, `Driver`, `TransportPartner`, `Staff` | النظام + المستخدم | `No` | `ShipperWeb`, `PartnerWeb`, `AdminWeb`, `Shipper App`, `Driver App` | `Communication` | `AD-040` | `Pending` | `Pending` |
