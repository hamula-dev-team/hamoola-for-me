# دليل تسليم الواجهات الأمامية وربط الباك إند (`FRONTEND_API_HANDOFF.md`)

هذا المستند موجه لزميل تطوير الـ Backend لتوضيح كيف تعمل بوابات الويب الأربع حالياً بدون Backend، وكيف يتم ربطها بالـ APIs الفعلية بسهولة تامة دون المساس بتصميم الواجهات.

---

## 1. آلية التبديل من Mock إلى Live Backend

تعمل كل البوابات الأربع (`MainWeb`, `ShipperWeb`, `PartnerWeb`, `AdminWeb`) بوضعين:
- **`VITE_API_MODE=mock` *(الافتراضي حالياً)*:** يعتمد على `mockSessionStore` وبيانات تجريبية داخل المتصفح (`localStorage`) لتشغيل جميع المسارات والتفاعلات دون أي خادم Backend.
- **`VITE_API_MODE=live`:** يوجّه جميع الطلبات إلى خادم الـ Backend عبر `VITE_API_PROXY_TARGET` (الافتراضي `http://localhost:5223` محلياً أو `http://host.docker.internal:5223` داخل Docker).

```powershell
# مثال لتشغيل البوابات مربوطة بالباك إند المحلي:
$env:VITE_API_MODE="live"
$env:VITE_API_PROXY_TARGET="http://localhost:5223"
docker compose -f docker-compose.dev.yml up -d --force-recreate
```

---

## 2. خريطة البوابات والـ Endpoints المتوقعة

### أ. المصادقة الموحدة والحسابات (`WebShared/core/src/api/createUnifiedAuthService.ts`)
- `POST /api/identity/auth/login`
- `POST /api/identity/auth/logout`
- `POST /api/identity/auth/refresh`
- `GET  /api/identity/auth/me`
- `GET  /api/user-management/profiles/me`
- `POST /api/user-management/registrations/phone/validate`
- `POST /api/user-management/registrations`
- `POST /api/user-management/registrations/{bindingId}/otp/verify`
- `POST /api/user-management/registrations/{bindingId}/complete`
- `PUT  /api/user-management/transport-partners/me/partner-type` (`Company` | `Office`)
- `PUT  /api/user-management/business-shippers/me/draft/commercial` *(ترقية الملف التجاري لـ `Shipper`)*

### ب. بوابة الشاحن الموحدة (`ShipperWeb` — المنفذ `3003`, Base: `/shipper/`)
- ملف العقود المرجعي: [loads.ts](../WebShared/core/src/types/loads.ts)
- خدمات الشاحن القابلة للربط: `ShipperWeb/hamoola-shipper-web/src/services/`
- المسارات الوظيفية المطلوبة من Backend:
  - `GET/POST/PUT/DELETE /api/loads` (إنشاء/تعديل/حذف المسودة بـ `OwnerAccountId` + `ActorUserId`).
  - `POST /api/loads/{id}/publish` & `POST /api/loads/{id}/republish` (مع تطبيق بوابة النشر الثلاثية: `CanPublish` اللحظي + `Fail-Closed` + `LoadHolds` + `WeightPolicy`).
  - `POST /api/loads/{id}/offers/{offerId}/accept` (ترسية ذرية + فتح تأكيد الضمان `FullPrepaidEscrow`).
  - `POST /api/loads/{id}/escrow/confirm` (التحقق الذري للرصيد وحجز 100% من `OwnerAccountId` بدون سحب صامت).
  - `POST /api/loads/{id}/delivery/confirm` & `POST /api/loads/{id}/ratings` (تأكيد الاستلام والتقييم النهائي).

### ج. بوابة شريك النقل الموحدة (`PartnerWeb` — المنفذ `3001`, Base: `/partner/`)
- خدمات الشريك: `PartnerWeb/hamoola-partner-web/src/services/`
- فصل المسارات:
  - `Inbound`: سوق الحمولات المفتوحة والموجهة للشركاء + تقديم/تعديل العرض + إسناد `FleetDriver` والمركبة **(دون إعادة نشر)**.
  - `Outbound`: إنشاء ونشر حمولات الشريك الموجهة حصراً لـ `IndependentDriversOnly` + حجز ضمانها من محفظة الشريك.
  - إدارة الأسطول: `/api/transport-partners/me/fleet-drivers` و`/api/transport-partners/me/fleet-vehicles`.

### د. لوحة الإدارة المركزية (`AdminWeb` — المنفذ `3000`, وصول معزول)
- خدمات الإدارة: `AdminWeb/hamoola-admin-web/src/features/*/services/`
- تشمل: مراجعة توثيق الحسابات والملفات التجارية، إدارة مستخدمي المنصة، إدارة `CargoCategoryCatalog`، تعليقات `LoadHolds`، `PendingAdminReview`، `CompensationPending`، مراجعة الاعتراضات المالية، و`SystemSettings`.
