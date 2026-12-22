# Hamoola Backend Design System & Architecture Guidelines

المعيار الموحد لبناء خدمات **`Hamoola-Backend`** (`.NET 10` In-Process Modular Monolith + `PostgreSQL 18` + `EF Core 10`) وضمان التطابق الكامل بين مساري الفريق (`Shehab` & `Mustafa`) عند التطوير والدمج.

---

## 1. المبادئ الحاكمة: البساطة المتزنة (`Proportional Simplicity`)

- **«فرّق تسد» بدون تعقيد مصطنع:** اكتب كوداً نظيفاً، احترافياً، مقروءاً، وقابلاً للتوسع مع تجنب `Over-engineering`.
- **منع الفئات الضخمة (`God Classes`):** أي Service أو Handler واحد يجب ألا يتجاوز **`150–200` سطر**. قسّم العمليات الكبيرة إلى شرائح واضحة (`Commands` / `Queries` / `FeatureServices`) حسب السياق الفعلي.
- **منع التقطيع الشكلي المبالغ فيه:** لا تنشئ 6 طبقات أو 6 ملفات طقوسية لعملية `CRUD` بسيطة، ولا تضف `MediatR` دون حاجة؛ استعمل **`CQRS-Lite`** بحقن الـ Handler أو الخدمة مباشرة في Minimal API Endpoints.
- **منع التكرار:** استخلص المنطق المشترك مثل فحص `RowVersion` (`xmin`), فحص التكرار, تدوين التدقيق, وتحويل `Result` إلى استجابة HTTP عبر **`EndpointResultMapper`** بدلاً من تكراره.

---

## 2. الأنماط المعتمدة (`SOLID` & Patterns)

1. **`Vertical Feature Slices` + `CQRS-Lite`:** كل ميزة معزولة في شريحة (`Command`/`Query` + `Handler` + `Request`/`Dto`) تُحقن مباشرة في `MapGroup` داخل `APIs/`.
2. **`Result` / `Result<T>` + `DomainError`:** جميع أخطاء الأعمال والتحقق المتوقعة تُرجَع عبر `Result` دون رمي استثناءات منطقية؛ تُحفظ الاستثناءات للأعطال التقنية غير المتوقعة ويعالجها **`GlobalExceptionHandler`**.
3. **`Encapsulated Domain Entities`:** خصائص بـ `private set`، وإنشاء عبر `Create(...)`، ومعرّفات **`Guid.CreateVersion7()`** (`UUIDv7` لتوافق فهارس B-Tree في PostgreSQL 18).
4. **`Anti-Corruption Layer (ACL)`:** عزل كل التكاملات الخارجية (OTP / SMS Gateway / البريد / مزودي الدفع أو KYC) خلف واجهات في `Application/Abstractions` وتنفيذها في `Infrastructure/`.

---

## 3. سياسة التعليقات والتوثيق (`XML Docs` & `Why` Comments)

- **`XML Docs` (`/// <summary>`) إلزامية على:**
  - جميع نقاط النهاية (`Endpoints`) وعقود الطلبات والاستجابات (`*Request`, `*Dto`) حتى تظهر تلقائياً في `Swagger / OpenAPI`.
  - واجهات `Hamoola.BuildingBlocks` و`Application/Contracts/`.
  - قواعد الـ `Domain` غير البديهية.
- **التعليقات داخل الدوال (`//`):** تشرح **«لماذا» (`Why`)** فقط (سبب قيد، لماذا وُضع قفل `FOR UPDATE`، لماذا فُصل تحقق تزامن) وتُمنع التعليقات التي تترجم السطر حرفياً.

---

## 4. هيكل المجلدات القياسي لكل وحدة (`Modules/<ModuleName>/Hamoola.Modules.<ModuleName>/`)

```text
Modules/<ModuleName>/Hamoola.Modules.<ModuleName>/
├── Domain/
│   └── <SubArea>/              # Pure C# Entities, ValueObjects, Enums, Domain Errors (Zero EF/Npgsql/HTTP)
├── Application/
│   ├── Abstractions/           # Ports (I*Repository, I*Reader, IExternal*Client)
│   ├── Contracts/              # Narrow Cross-Module Interfaces (I*Reader, I*Gate, I*Coordinator)
│   └── Features/
│       └── <Area>/<Slice>/     # *Command, *Query, *Handler, *Dto (Zero Infrastructure/HttpContext/IFormFile)
├── Infrastructure/
│   └── Persistence/
│       ├── <Module>DbContext.cs
│       ├── Configurations/     # IEntityTypeConfiguration<T>
│       ├── ReadModels/         # Keyless Views / Tuned SQL Read Projections
│       ├── Migrations/         # Module-isolated EF Migrations
│       └── *Repository.cs      # internal sealed implementations
├── APIs/
│   ├── <Module>ModuleExtensions.cs
│   └── Endpoints/              # Thin Minimal API *Endpoints & *Request records via EndpointResultMapper
└── Resources/
    ├── <Module>Resource.cs
    ├── <Module>Resource.resx     # Default English (en)
    └── <Module>Resource.ar.resx  # Arabic (Accept-Language: ar)
```

### اللواحق الموحدة (`Naming Suffixes`)
`*Command` | `*Query` | `*Handler` | `*Service` | `*Request` | `*Dto` | `*Endpoints` | `*Configuration` | `*ReadModel` | `*Resource`

---

## 5. حدود الوحدات ومناطق الملكية (`Shehab` <-> `Mustafa`)

| المسار / المالك | الوحدات والمخططات المملوكة | النطاق الوظيفي |
| :--- | :--- | :--- |
| **شهاب (`Shehab`)** | `Identity` (`identity` بما فيها `nationalities`), `Staff` (`staff`, `rbac`, `settings`, `audit`), `Profiles` (`profiles` بدون `vehicles`), `Verification` (`verification`, `documents`) | التسجيل، OTP، الجنسيات المعتمدة، الدخول والجلسات، التوثيق KYC/KYB ومرفقاته (`documents.attachments`)، ملفات الحسابات الموثقة، إدارة الموظفين (`staff.employees`) والأقسام والأدوار والصلاحيات (`rbac.*` بصيغة `view`/`manage`) والتدقيق العام (`audit.logs`)، وإعدادات الهوية وطابور التوثيق (`settings.entries`). |
| **مصطفى (`Mustafa`)** | `Administration` (`administration`), `TransportRequests` (`transport_requests`), `Marketplace` (`marketplace`), `Execution`, `Finance` | دورة الحمولة الكاملة `PH01–PH09`، كتالوجات التشغيل والمركبات الموحدة (`administration.truck_types`, `body_types`...)، سياسات المنصة والمزايدة (`administration.system_settings`)، السوق والترسية، التنفيذ، والضمان المالي. |

*(تم عزل مخططات شهاب إلى 8 مخططات نظيفة: `identity`, `staff`, `rbac`, `settings`, `audit`, `verification`, `documents`, `profiles` مع حذف `vehicles` و`fleet` و`catalog` وإزالة جداول التبعيات، وإبقاء `administration` فارغاً بالكامل لمصطفى).*

---

## 6. العقود الموحدة في `Hamoola.BuildingBlocks` و`Hamoola.API`

### أ) غلاف الاستجابة (`ApiResponse<T>`) و`DomainError`
- شكل JSON القياسي (`camelCase`):
  ```json
  {
    "success": true,
    "data": {},
    "code": "Module.Area.Feature.Success",
    "message": "Localized message",
    "validationErrors": null,
    "meta": null,
    "traceId": "00-..."
  }
  ```
- المصانع: `ApiResponse<T>.Ok(data, message?, meta?, traceId?, code?)` و`ApiResponse<T>.Fail(code, message, validationErrors?, traceId?)`.
- أخطاء الأعمال عبر `DomainError(string Code, ErrorKind Kind = ErrorKind.Unprocessable, IReadOnlyDictionary<string, string[]>? FieldErrors = null, params object[] Args)` حيث `ErrorKind` يدعم `Validation=400`, `Unauthorized=401`, `Forbidden=403`, `NotFound=404`, `Conflict=409`, `Unprocessable=422`, `TooManyRequests=429`, `ServiceUnavailable=503`.
- تحويل موحّد عبر `EndpointResultMapper` يقرأ من `IStringLocalizer<TModuleResource>` ثم `IStringLocalizer<SharedResource>` مع تمرير `traceId`.

### ب) التوطين (`.resx` + `en` افتراضي)
- الإنجليزية (`*.resx`) هي الافتراضية (`DefaultRequestCulture("en")`).
- العربية (`*.ar.resx`) تُخدم عبر `Accept-Language: ar`.
- `Hamoola.ArchitectureTests` يتحقق آلياً من تطابق `100%` للمفاتيح بين `*.resx` و`*.ar.resx`.

### ج) هوية الفاعل الموحدة (`ICurrentActorContext` & `HamoolaActorRoles`) & `JWT Claims`
- الـ Claims القياسية في كل Access Token:
  - `"sub"` ← `ActorUserId` (`users.id` للعميل، و`staff_members.id` للموظف).
  - `"account_id"` ← `AccountId` (`Guid?`: معرّف `user_portal_accounts.id` للعميل، و`null` للموظف الإداري).
  - `"role"` ← `ActorRole` من قيم `HamoolaActorRoles`:
    - العملاء: `ShipperOwner`, `PartnerDispatcher`, `IndependentDriver`, `FleetDriver` (والسائق غير الموثق `DRIVER` يأخذ `IndependentDriver` مع ضبط `verification_status`).
    - الموظفون: `SuperAdmin`, `FinanceAdmin`, `Admin` (بينما التوثيق والصلاحيات الـ 17 التفصيلية تُدار داخل وحدة `Staff`).
  - Claims إضافية متفق عليها: `"account_type"` (`SHIPPER_INDIVIDUAL`, `SHIPPER_BUSINESS`, ...), `"verification_status"` (`UNVERIFIED`, `UNDER_REVIEW`, `VERIFIED`, `REJECTED`), `"token_purpose"` (`access` / `admin_access`), وClaims مساندة للإدارة (`"employee_code"`, `"department_code"`, `"staff_role"`).

### د) التزامن والمسارات وPostgreSQL 18
- **المسارات:** `/api/v1/{scope}/{area}/{resource-plural}` بصيغة `kebab-case`.
- **التزامن التفاؤلي:** حقل **`rowVersion`** (`string?`) في عقود `Request`/`Dto` مرتبطاً بـ `uint RowVersion` ← عمود نظام PostgreSQL **`xmin`** (`UseXminAsConcurrencyToken()` / `.IsRowVersion()`).
- **التواريخ والتسمية:** أسماء الجداول والأعمدة بـ `snake_case` عبر `UseSnakeCaseNamingConvention()`. أعمدة التوقيت `timestamptz` بصيغة `*_utc` لكل الجداول والميجريشنات الجديدة (مع الإبقاء على `created_at`/`updated_at` للجداول القائمة المستقرة).
- **تجربة المطور (`Hamoola.API`):** `UseExceptionHandler()` + `GlobalExceptionHandler` + `AddProblemDetails()` + `UseRequestLocalization("en", "ar")` + `SwaggerGen` مع ملفات XML و`Accept-Language` Filter، و`"launchBrowser": true` + `"launchUrl": "swagger"` في `launchSettings.json`.

---

## 7. حوكمة الجلسات والـ `Refresh Tokens` (المرجع القياسي — قاعدة `13`)

- **جداول معزولة ومهجّرة لكل مسار:** `staff.refresh_tokens` داخل `StaffDbContext` و`identity.refresh_tokens` داخل `IdentityDbContext` بتخزين بصمة `SHA-256` (`token_hash`)، وعائلة التدوير (`token_family_id`)، وتمييز المنصة والجهاز (`client_platform`, `device_id`)، وإبطال فوري عند التجميد أو كشف إعادة الاستخدام (`REUSE_DETECTED`).
- **التبادل الهجين الآمن:** كوكي `HttpOnly; SameSite=Lax` معزولة المسار لبوابات الويب (`hamoola_staff_rt` و`hamoola_identity_rt` مع CORS `AllowCredentials`)، وتمرير `RefreshToken` في JSON لتطبيقات فلاتر عند إرسال `X-Client-Platform: mobile`.
- **الضبط المركزي:** تُقرأ المدد من `settings.entries` (`staff.auth.refresh_token_hours` و`identity.auth.refresh_token_days`).
