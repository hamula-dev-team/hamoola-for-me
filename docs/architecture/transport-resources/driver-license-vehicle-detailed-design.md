# التصميم التفصيلي لمساري رخصة القيادة وإدارة المركبات (`Driver License & Vehicle Verification — Phase A Detailed Design`)

**تاريخ التصميم:** 2026-11-25  
**الحالة:** تصميم تفصيلي للمرحلة `Phase A` — **وثيقة تصميم فقط (لم يبدأ أي تعديل برمجي أو Migration بعد)**  
**المرجع:** [driver-license-vehicle-verification-implementation-plan.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/driver-license-vehicle-verification-implementation-plan.md)

---

## 1. تصميم رخصة القيادة داخل `UserManagement`

### أ) الكيانات والجداول (`user_management` schema)
1. **توسيع `driver_profiles` (البيانات الرسمية المعتمدة — `1:1` مع `user_profiles`):**
   - الأعمدة الحالية المُبقاة: `user_profile_id` (PK/FK), `driver_license_number`, `license_expiry_date`, `license_type`, `updated_at_utc`.
   - الأعمدة المضافة:
     - `license_issue_date` (`date NULL`)
     - `license_issuing_authority` (`varchar(150) NULL`)
     - `is_driver_license_approved` (`boolean NOT NULL DEFAULT false`)
     - `approved_license_snapshot_id` (`uuid NULL`)
     - `official_license_version` (`integer NOT NULL DEFAULT 0`)
2. **`driver_license_drafts` (`1:1` مع `driver_profiles`):**
   - `id` (`uuid PK`), `user_profile_id` (`uuid UNIQUE FK -> user_profiles.id`), `draft_status` (`varchar(50)`), `license_number` (`varchar(64) NULL`), `license_type` (`varchar(50) NULL`), `issue_date` (`date NULL`), `expiry_date` (`date NULL`), `issuing_authority` (`varchar(150) NULL`), `edit_version` (`integer DEFAULT 1`), `last_activity_at_utc`, `frozen_at_utc`, `resumed_at_utc`, `concurrency_version` (`xid` / `bigint`).
3. **`driver_license_documents`:**
   - نفس أعمدة وبنية `profile_documents` (`id`, `driver_license_draft_id`, `user_profile_id`, `document_type`: `LicenseFrontImage | LicenseBackImage`, `status`: `Uploaded | Superseded | Rejected`, `storage_relative_path`, `sha256_hash`, `mime_type`, `file_size_bytes`, `rejection_reason`, `replaced_by_document_id`), وتُرفع عبر `DocumentUploadOperation` نفسها مع `DraftSubjectType = DriverLicense`.
4. **اللقطات وطلبات المراجعة:**
   - إعادة استخدام `verification_snapshots` و`verification_snapshot_documents` و`verification_requests` في `user_management` مع `draft_subject_type = 'DriverLicense'`.

---

## 2. تصميم المركبات والمجموعات والوثائق داخل `TransportResources`

### أ) `TransportResourcesDbContext` (`transport_resources` schema، `1:N` للسائق)
1. **`vehicles` (الوحدات الرسمية المعتمدة أو قيد المراجعة الأولى):**
   - `id` (`uuid PK`), `owner_user_profile_id` (`uuid NOT NULL`), `owner_user_id` (`uuid NOT NULL`)
   - `unit_role` (`varchar(30)`: `Integrated | Tractor | Trailer`)
   - `vehicle_type` (`varchar(50)`: إحدى القيم الثماني المعتمدة)
   - `make` (`varchar(100) NULL` — إلزامي للـ `Integrated` و`Tractor`، اختياري لـ `Trailer`)
   - `model` (`varchar(100) NULL` — اختياري لـ `Trailer`)
   - `manufacture_year` (`integer NOT NULL`)
   - `plate_number` (`varchar(50) NOT NULL`)
   - `chassis_number` (`varchar(100) NOT NULL`)
   - `color` (`varchar(50) NULL` — اختياري لـ `Trailer`)
   - `trailer_type` (`varchar(50) NULL` — إلزامي عند `unit_role = Trailer`)
   - `body_type` (`varchar(50) NOT NULL` — القائمة الموحدة ذات الـ 9 أنواع)
   - `max_payload_kg` (`numeric(12,2) NOT NULL` — التخزين الموحد بالكيلوجرام)
   - `input_payload_unit` (`varchar(20) NOT NULL`: `Ton | Kilogram`)
   - `volume_capacity_cubic_meters` (`numeric(10,2) NOT NULL`)
   - `registration_card_number` (`varchar(100) NULL`), `registration_issuing_authority` (`varchar(150) NULL`), `registration_issue_date` (`date NULL`), `registration_expiry_date` (`date NULL`)
   - `ownership_proof_type` (`varchar(50) NULL`: `OwnershipDeed | SaleContract | OfficialOwnershipDocument`)
   - `is_approved` (`boolean NOT NULL DEFAULT false`), `is_active` (`boolean NOT NULL DEFAULT false`), `official_version` (`integer NOT NULL DEFAULT 0`), `approved_snapshot_id` (`uuid NULL`), `replaced_by_vehicle_id` (`uuid NULL`), `created_at_utc`, `updated_at_utc`.
2. **`vehicle_combinations` (مجموعات القاطرة والمقطورة — `Q5`):**
   - `id` (`uuid PK`), `owner_user_profile_id` (`uuid NOT NULL`)
   - `tractor_vehicle_id` (`uuid NOT NULL FK -> vehicles.id`)
   - `trailer_vehicle_id` (`uuid NOT NULL FK -> vehicles.id`)
   - `compatibility_status` (`varchar(30) NOT NULL`: `PendingReview | Compatible | Incompatible`)
   - `compatibility_reviewed_by_admin_id` (`uuid NULL`), `compatibility_reviewed_at_utc` (`timestamptz NULL`), `compatibility_notes` (`varchar(1000) NULL`)
   - `is_active` (`boolean NOT NULL DEFAULT false`), `official_version` (`integer NOT NULL DEFAULT 0`), `replaced_by_combination_id` (`uuid NULL`), `created_at_utc`, `updated_at_utc`.
3. **`vehicle_drafts` (`1:N` للسائق — مسودة مستقلة لكل طلب إضافة/استبدال مركبة أو جزء):**
   - `id` (`uuid PK`), `owner_user_profile_id` (`uuid NOT NULL`), `owner_user_id` (`uuid NOT NULL`)
   - `draft_subject_type` (`varchar(50)`: `VehicleIntegrated | VehicleTractor | VehicleTrailer`)
   - `target_vehicle_id` (`uuid NULL` — عند استبدال مركبة/جزء قائم)، `target_combination_id` (`uuid NULL` — عند `VehicleTractor`/`VehicleTrailer`)
   - `draft_status` (`varchar(50)`), `payload_json` (`jsonb`), `edit_version` (`integer DEFAULT 1`), `last_activity_at_utc`, `frozen_at_utc`, `resumed_at_utc`, `concurrency_version`.
4. **`vehicle_documents` و`vehicle_document_upload_operations`:**
   - تتبع دورة `AD-020`/`AD-029` عبر `IPhysicalDocumentStorage`:
     - صور المركبة/الجزء الـ 4 (`.jpg`/`.jpeg`/`.png` فقط): `VehicleFrontImage`, `VehicleBackImage`, `VehicleSideImage`, `VehiclePlateImage`.
     - وثائق رسمية (`.jpg`/`.jpeg`/`.png`/`.pdf`): `RegistrationCardFront`, `RegistrationCardBack`, `OwnershipProofDocument`.
   - مع تصميم قابلية التوسع لإضافة `InsuranceDocument` مستقبلاً دون تعديل بنية المسودة (`Q2`).
5. **`vehicle_verification_snapshots`، `vehicle_snapshot_documents`، و`vehicle_verification_requests`:**
   - في `transport_resources` مع `draft_subject_type`, `vehicle_combination_id`, `ingestion_status` وRetry worker مستقل.

---

## 3. قائمة `TrailerType` المعتمدة ونطاقات التحقق المقترحة

- **`TrailerType` (`Enum` + `varchar(50)` في DB لسهولة التوسعة — معتمد رسمياً وفق `Q4`):**
  1. `Flatbed` (سطحة)
  2. `Box` (صندوق مغلق)
  3. `Refrigerated` (مبردة)
  4. `Tanker` (صهريج)
  5. `Tipper` (قلاب)
  6. `Lowbed` (لوابد / معدات ثقيلة)
  7. `ContainerChassis` (حاملة حاويات)
  8. `Curtainsider` (ستائر جانبية)
  9. `Custom` (مقطورة مخصصة أخرى — **تخضع للمراجعة اليدوية من الإدارة**)
- **نطاقات التحقق الأولية (قيم مقترحة قابلة للتعديل عبر الإعدادات `Options` وليست قيوداً نهائية ثابتة):**
  - `ManufactureYear`: مقترح مبدئياً `1970 <= year <= CurrentYear + 1`.
  - `MaxPayload`: `> 0`؛ وبحد أقصى مقترح مبدئياً `<= 200,000 kg` (`200 Ton`) بعد التحويل (`Ton -> kg` بالضرب في `1000`).
  - `VolumeCapacityCubicMeters`: `> 0` وبحد أقصى مقترح مبدئياً `<= 500 m³`.
  - *(ملاحظة: تُعرَّف هذه الحدود في إعدادات قابلة للضبط في `TransportResources` تمهيداً لمراجعتها حسب فئات الشاحنات والمقطورات قبل تثبيتها نهائياً).*

---

## 4. آلية مراجعة التوافق اليدوية وسجل المراجعات والاستبدال الجزئي لـ `VehicleCombination`

1. **إنشاء المجموعة المبدئية:** عند تقديم مسودة `TractorWithTrailer` لأول مرة، يُنشئ `TransportResources` سجل `vehicle_combinations` (`CompatibilityStatus = PendingReview`, `IsActive = false`) ويرسل قضيتي `VehicleTractor` و`VehicleTrailer` إلى `Administration` مع نفس `VehicleCombinationId`.
2. **سجل مراجعة التوافق التاريخي (`vehicle_combination_compatibility_reviews` في `Administration`):**
   - جدول **إلحاقي تاريخي (`Append-Only Audit/Review History`)** يحتفظ بكل مراجعة وقرار إداري للتوافق عبر الزمن (وليس آخر حالة فقط)، ويتضمن: `id`, `vehicle_combination_id`, `tractor_case_id`, `trailer_case_id`, `decision` (`Compatible` | `Incompatible`), `reviewed_by_admin_id`, `reviewed_by_admin_name`, `reviewed_at_utc`, `notes`, `attempt_number`.
   - عند كل مراجعة عبر `POST /api/administration/vehicle-combinations/{combinationId}/compatibility`، يُضاف سجل جديد في `vehicle_combination_compatibility_reviews` ويُرسل القرار عبر `IVehicleCombinationCompatibilityCoordinator` إلى `TransportResources`.
3. **بوابة التفعيل الصارمة في `TransportResources`:**
   - لا تتحول `VehicleCombination.IsActive` إلى `true` إلا عند تحقق الشروط الثلاثة معاً: `Tractor.IsApproved == true && Trailer.IsApproved == true && CompatibilityStatus == Compatible`.
4. **آلية الاستبدال الجزئي (`Partial Replacement Flow`):**
   - تبقى المجموعة الرسمية الحالية `C_old` (`Tractor_A + Trailer_B`, `IsActive = true`) فعّالة ومؤهلة تشغيلياً طوال فترة المراجعة.
   - عند تقديم طلب استبدال جزء واحد (مثلاً استبدال `Tractor_A` بـ `Tractor_C`)، يُنشئ `TransportResources` كيان المركبة البديلة `Tractor_C` (`IsApproved = false`, `IsActive = false`) ومجموعة جديدة قيد الانتظار `C_new` تربط **الجزء البديل (`Tractor_C`) بالجزء القديم غير المستبدل (`Trailer_B`)** مع `CompatibilityStatus = PendingReview`, `IsActive = false`, `replaced_combination_id = C_old.Id`.
   - تُراجع الإدارة قضية `Tractor_C` فقط (دون إعادة تقديم `Trailer_B`) وتسجل قرار التوافق اليدوي لـ `C_new` في `vehicle_combination_compatibility_reviews`.
   - لا تُفعّل `C_new` إلا بعد **اعتماد الجزأين (`Tractor_C` و`Trailer_B`) وتسجيل موافقة التوافق (`Compatible`)**؛ وعندها فقط تُغلق `C_old` (`IsActive = false`, `replaced_by_combination_id = C_new.Id`) وتُفعّل `C_new` (`IsActive = true`, `OfficialVersion = C_old.OfficialVersion + 1`) ذرياً. وإذا رُفض الجزء البديل أو ثبُت عدم التوافق (`Incompatible`)، تبقى `C_old` فعّالة دون أي تأثير.

---

## 5. تصميم `OperationalEligibility` وحدود الصلاحية وتعدد المركبات (`Q1` + `Q3`)

- واجهة `IDriverOperationalEligibilityService` في `BuildingBlocks/Contracts/Verification/` تعيد:
  ```csharp
  public sealed record DriverOperationalEligibilityResult(
      bool IsEligible,
      bool IsDriverVerified,
      bool IsIdentityApproved,
      bool IsDriverLicenseValid,
      bool HasAtLeastOneValidVehicle,
      IReadOnlyList<string> BlockingReasons);
  ```
- **المنطقة الزمنية وحدود تاريخ الصلاحية (`Date Boundary & Timezone`):**
  - يُقاس التاريخ الحالي عبر `TimeProvider` باستخدام **تاريخ UTC (`DateOnly.FromDateTime(timeProvider.GetUtcNow().UtcDateTime)`)** اتساقاً مع جميع طوابع `*Utc` في النظام (وقابل للضبط لاحقاً إلى توقيت اليمن `Asia/Aden` UTC+3 إذا تقرر ذلك).
  - **المقارنة شاملة ليوم الانتهاء (`Inclusive`):** تكون الوثيقة سارية إذا كان `ExpiryDate >= currentDate` (وتُعد منتهية بدءاً من اليوم التالي للانتهاء `ExpiryDate < currentDate`).
- **قواعد الاحتساب الفوري (Read-Time، دون أي Worker يُسقط `Verified`):**
  1. `IsDriverVerified`: `UserProfile.VerificationStatus == "Verified"`.
  2. `IsIdentityApproved`: `UserProfile.IsIdentityApproved && UserProfile.ApprovedIdentitySnapshotId != null`.
  3. `IsDriverLicenseValid`: `DriverProfile.IsDriverLicenseApproved && DriverProfile.LicenseExpiryDate >= currentDate`.
  4. `HasAtLeastOneValidVehicle`: عبر `IDriverVehicleVerificationStatusReader` — تُقيَّم كل مركبة/مجموعة على حدة، ويكفي وجود **وحدة معتمدة واحدة صالحة على الأقل**:
     - مركبة متكاملة: `IsApproved && IsActive && (RegistrationExpiryDate == null || RegistrationExpiryDate >= currentDate)`، **أو**
     - مجموعة `VehicleCombination`: `IsActive && CompatibilityStatus == Compatible` مع صلاحية بطاقتي تسجيل القاطرة والمقطورة (`>= currentDate` أو `null`).
- **عزل انتهاء مركبة واحدة في نظام `1:N`:**
  - إذا انتهت صلاحية وثائق مركبة واحدة لدى السائق، لا تتأثر `OperationalEligibility` ولا تتغير `VerificationStatus = Verified` ما دامت لديه **مركبة أخرى معتمدة وصالحة**.
  - تتوقف `OperationalEligibility` (`IsEligible = false`) فقط إذا انتهت صلاحية الرخصة أو انتهت وثائق **جميع** مركبات السائق المعتمدة، مع بقاء `VerificationStatus == "Verified"` و`VerifiedVersion >= 1`، وتعود الأهلية تلقائياً فور اعتماد التجديد.
- **أسباب الحظر (`BlockingReasons`):** `DRIVER_NOT_VERIFIED`, `IDENTITY_NOT_APPROVED`, `DRIVER_LICENSE_NOT_APPROVED`, `DRIVER_LICENSE_EXPIRED`, `NO_APPROVED_VALID_VEHICLE`.

---

## 6. عقود `BuildingBlocks` المطلوبة وتدفق التنسيق (`AD-030`)

1. **توسيع `VerificationCaseIngestionRequest`:** إضافة `Guid? VehicleCombinationId = null` في النهاية للحفاظ على التوافق الخلفي.
2. **توسيع `IVerificationSnapshotReader` (أو إضافة `DraftSubjectType?`):** تمرير `DraftSubjectType?` لتمكين `Administration` من توجيه قراءة اللقطات والوثائق إلى `UserManagement` (`PersonalIdentity`, `DriverLicense`) أو `TransportResources` (`VehicleIntegrated`, `VehicleTractor`, `VehicleTrailer`).
3. **عقود المنسقين الجدد في `BuildingBlocks/Contracts/Verification/`:**
   - `IDriverLicensePromotionCoordinator` / `IDriverLicenseActionRequiredCoordinator` (تنفيذها في `UserManagement`).
   - `IVehiclePromotionCoordinator` / `IVehicleActionRequiredCoordinator` / `IVehicleCombinationCompatibilityCoordinator` (تنفيذها في `TransportResources`).
4. **تحديث `IDriverVehicleVerificationStatusReader`:** إضافة `bool HasValidOperationalVehicle = false` إلى `DriverVehicleVerificationStatusResult` (بقيمة افتراضية `false` متوافقة خلفياً).
5. **تدفق الاعتماد:** `Administration.ApproveCaseAsync` -> منسق المسار حسب `DraftSubjectType` -> ترقية محلية في `UserManagement` أو `TransportResources` -> استدعاء `IFinalDriverVerificationCoordinator.EvaluateAndPromoteDriverAsync` لحساب `Driver` (يحوّل `Unverified` إلى `Verified` لمرة واحدة `VerifiedVersion = 1` عند اكتمال الثلاثة).

---

## 7. تصميم الـ Migrations والقيود والفهارس (للتنفيذ لاحقاً في Phases B–D)

| الموديول | اسم Migration المقترح | الجداول والفهارس والقيود |
|---|---|---|
| **`UserManagement`** (`Phase B`) | `PhaseBDriverLicenseDraftSchema` | توسعة `driver_profiles`؛ إنشاء `driver_license_drafts` (`UNIQUE ix_driver_license_drafts_user_profile_id`) و`driver_license_documents` (`ix_driver_license_documents_draft_id_type`) + Check constraints لـ `LicenseType` |
| **`TransportResources`** (`Phase C`) | `InitialTransportResourcesVehicleSchema` | إنشاء `vehicles`, `vehicle_combinations`, `vehicle_drafts`, `vehicle_documents`, `vehicle_document_upload_operations`, `vehicle_verification_snapshots`, `vehicle_snapshot_documents`, `vehicle_verification_requests` + فهارس `owner_user_profile_id`, `vehicle_combination_id`, `ingestion_status` + Check constraints للأنواع الثمانية والهياكل التسعة و`CompatibilityStatus` |
| **`Administration`** (`Phase D`) | `PhaseDVehicleCombinationCompatibilitySchema` | إضافة `vehicle_combination_id` (`uuid NULL`) + `ix_verification_cases_vehicle_combination_id` على `administration.verification_cases`، وجدول `vehicle_combination_compatibility_reviews` |

