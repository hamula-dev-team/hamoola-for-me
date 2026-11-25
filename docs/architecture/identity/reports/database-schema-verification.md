# تقرير فحص ومطابقة المخطط الفعلي لقاعدة بيانات PostgreSQL
## Hamoola Platform — Real PostgreSQL Database Schema Verification Report

**تاريخ الفحص:** 23 نوفمبر 2026  
**المشروع:** منصة حمولة (`HamoolaProject` / `Hamoola-Backend`)  
**الموديول المستهدف:** `Hamoola.Identity`  
**طبيعة المهمة:** فحص وقراءة حية للمخطط الفعلي (Read-Only Live Schema Audit) دون أي تعديل في البيانات أو الكود.  
**المرجع:** المراجعة المعمارية النهائية [phase-01-final-architecture-review.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/identity/reports/phase-01-final-architecture-review.md) وخطة التحليل [phase-02-analysis.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/identity/reports/phase-02-analysis.md).

---

## 1. بيانات الاتصال وقاعدة البيانات التي تم فحصها (Connection & Database Profile)

تم الاتصال الفعلي والمباشر بمحرك قاعدة البيانات المحلي وقراءة الجداول والفهارس والبيانات كالتالي:

| العنصر | القيمة المكتشفة والمحققة |
| :--- | :--- |
| **اسم قاعدة البيانات (Database Name)** | `hamoola` |
| **محرك قاعدة البيانات (DBMS)** | PostgreSQL 18.0 (Windows x64 Service: `postgresql-x64-18`) |
| **المنفذ والمضيف (Host & Port)** | `127.0.0.1:5432` / `localhost:5432` |
| **المستخدم المالك (Owner/Superuser)** | `postgres` |
| **طريقة المصادقة المطبقة (Auth Method)** | `scram-sha-256` |
| **ترميز قاعدة البيانات (Encoding & Collation)** | `UTF8` / `English_United States.1252` |
| **سلسلة الاتصال المعتمدة لبيئة التطوير** | `Host=localhost;Port=5432;Database=hamoola;Username=postgres;Password=shihab;` |

---

## 2. المخططات (Schemas) والجداول الموجودة فعلياً في قاعدة البيانات

تم استعلام جداول النظام `information_schema.schemata` و `information_schema.tables` داخل قاعدة البيانات `hamoola`، وجاءت النتيجة الفعلية كالتالي:

### أ. المخططات الموجودة (Schemas):
1. `public`: المخطط الافتراضي، يحتوي على جدول تاريخ الترحيلات `__EFMigrationsHistory`.
2. `identity`: المخطط المعماري المخصص لموديول الهوية والمصادقة.

### ب. قائمة الجداول الفعلية الكاملة (Physical Tables):

| المخطط (Schema) | اسم الجدول (Table Name) | نوع الكائن | عدد السجلات الحالية | الملاحظات المعمارية |
| :--- | :--- | :--- | :---: | :--- |
| `public` | `__EFMigrationsHistory` | BASE TABLE | **1** | يسجل الترحيل التاريخي الوحيد المطبق. |
| `identity` | `AspNetUsers` | BASE TABLE | **0** | جدول المستخدمين الرئيسي في ASP.NET Identity. |
| `identity` | `AspNetRoles` | BASE TABLE | **0** | جدول الأدوار الأمنية (`VerificationReviewer`, إلخ). |
| `identity` | `AspNetUserRoles` | BASE TABLE | **0** | جدول الربط N:M بين المستخدمين والأدوار. |
| `identity` | `AspNetUserClaims` | BASE TABLE | **0** | ادعاءات المستخدمين (User Claims). |
| `identity` | `AspNetRoleClaims` | BASE TABLE | **0** | ادعاءات الأدوار (Role Claims). |
| `identity` | `AspNetUserLogins` | BASE TABLE | **0** | ارتباطات الدخول الخارجية (External Logins). |
| `identity` | `AspNetUserTokens` | BASE TABLE | **0** | رموز النظام الخاصة بـ ASP.NET Identity. |

> [!NOTE]
> لا توجد أي جداول لموديولات أخرى (مثل `user_management` أو `administration`) داخل قاعدة البيانات `hamoola` حالياً؛ حيث تعمل تلك الموديولات في الذاكرة الحية (InMemory Stores) بانتظار مراحل ترحيلها المستقلة.

---

## 3. تفاصيل بنية جداول `identity` الحالية في قاعدة البيانات

تم استخراج تفاصيل الأعمدة والأنواع والمفاتيح والفهارس الفعلية لجداول `identity` وجاءت كالتالي:

### 1. جدول `identity.AspNetUsers`:
- **الأعمدة وأنواعها:**
  - `Id` (uuid, NOT NULL, PK)
  - `CreatedAt` (timestamp with time zone, NOT NULL)
  - `UserName` (character varying(256), NULL)
  - `NormalizedUserName` (character varying(256), NULL)
  - `Email` (character varying(256), NULL)
  - `NormalizedEmail` (character varying(256), NULL)
  - `EmailConfirmed` (boolean, NOT NULL)
  - `PasswordHash` (text, NULL)
  - `SecurityStamp` (text, NULL)
  - `ConcurrencyStamp` (text, NULL)
  - `PhoneNumber` (text, NULL)
  - `PhoneNumberConfirmed` (boolean, NOT NULL)
  - `TwoFactorEnabled` (boolean, NOT NULL)
  - `LockoutEnd` (timestamp with time zone, NULL)
  - `LockoutEnabled` (boolean, NOT NULL)
  - `AccessFailedCount` (integer, NOT NULL)
- **الفهارس والقيود:**
  - `PK_AspNetUsers` (Unique B-tree on `Id`)
  - `UserNameIndex` (Unique B-tree on `NormalizedUserName`)
  - `EmailIndex` (B-tree on `NormalizedEmail`)

### 2. جدول `identity.AspNetRoles`:
- **الأعمدة:** `Id` (uuid, PK), `Name` (varchar(256)), `NormalizedName` (varchar(256)), `ConcurrencyStamp` (text).
- **الفهارس:** `PK_AspNetRoles` على `Id`, و `RoleNameIndex` (Unique) على `NormalizedName`.

### 3. جداول العلاقات والادعاءات:
- `AspNetUserRoles`: مفتاح أساسي مركب `(UserId, RoleId)` مع مفاتيح أجنبية لـ `AspNetUsers(Id)` و `AspNetRoles(Id)` بحذف متسلسل `ON DELETE CASCADE`.
- `AspNetUserClaims`: مفتاح أساسي `Id` (integer متسلسل)، مع مفتاح أجنبي `UserId` وفهرس `IX_AspNetUserClaims_UserId`.
- `AspNetRoleClaims`: مفتاح أساسي `Id` (integer متسلسل)، مع مفتاح أجنبي `RoleId` وفهرس `IX_AspNetRoleClaims_RoleId`.
- `AspNetUserLogins`: مفتاح أساسي مركب `(LoginProvider, ProviderKey)` مع مفتاح أجنبي `UserId`.
- `AspNetUserTokens`: مفتاح أساسي مركب `(UserId, LoginProvider, Name)` مع مفتاح أجنبي `UserId`.

---

## 4. مقارنة المخطط الفعلي مع EF Core Migrations و ModelSnapshot

تمت مطابقة نتائج الفحص الحي لقاعدة البيانات مع ملفات المشروع التالية:
- `Backend/Modules/Identity/Infrastructure/Migrations/20261118014331_InitialIdentity.cs`
- `Backend/Modules/Identity/Infrastructure/Migrations/ApplicationIdentityDbContextModelSnapshot.cs`
- سجل جدول الترحيلات `public.__EFMigrationsHistory`

### نتيجة المقارنة:
1. **تطابق بنسبة 100% بين الترحيل وقاعدة البيانات:**
   - جدول `public.__EFMigrationsHistory` يحتوي على سجل واحد بالضبط:
     `MigrationId = 20261118014331_InitialIdentity`, `ProductVersion = 10.0.0`.
   - الجداول السبعة الموجودة في السكيما `identity` تطابق تماماً وبلا أي اختلاف كود ملف `20261118014331_InitialIdentity.cs`.
2. **تطابق بنسبة 100% مع `ModelSnapshot` القديم:**
   - ملف `ApplicationIdentityDbContextModelSnapshot.cs` يمثل بدقة متناهية الحالة الفيزيائية الحالية في قاعدة البيانات `hamoola`.
3. **لا توجد أي جداول أو أعمدة شاردة أو مهملة:**
   - لا توجد أي جداول قديمة مثل `RegistrationSessions` أو `OtpChallenges` تم إنشاؤها مسبقاً في قاعدة البيانات.

---

## 5. الفجوات والاختلافات المكتشفة بين المخطط الفعلي والنموذج البرمجي (Gap Analysis)

| الكيان في الكود البرمجي | وجوده في قاعدة البيانات `hamoola` | وجوده في `Migrations` الحالية | الإجراء المطلوب في المرحلة الثانية |
| :--- | :---: | :---: | :--- |
| `identity.AspNetUsers` (7 جداول) | **موجود ومطابق** | **موجود** | لا تعديل، يبقى كما هو بحالته المستقرة. |
| `identity.otp_challenges` | **غير موجود** | **غير موجود** | إنشاء عبر Migration الجديد `CreateTable`. |
| `identity.phone_lockouts` | **غير موجود** | **غير موجود** | إنشاء عبر Migration الجديد `CreateTable`. |
| `identity.verification_proofs` | **غير موجود** | **غير موجود** | إنشاء عبر Migration الجديد `CreateTable`. |
| `identity.provisioning_requests` | **غير موجود** | **غير موجود** | إنشاء عبر Migration الجديد `CreateTable`. |
| `identity.user_sessions` | **غير موجود** | **غير موجود** | إنشاء عبر Migration الجديد `CreateTable`. |
| `identity.refresh_tokens` | **غير موجود** | **غير موجود** | إنشاء عبر Migration الجديد `CreateTable`. |

---

## 6. تقييم أثر إضافة الجداول الستة الجديدة (Migration Impact Analysis)

بناءً على حالة قاعدة البيانات الفعلية:
1. **طبيعة التغييرات (Additive Only):**
   - الترحيل الجديد `AddIdentityPersistentStoresAndSessions` سيكون ترحيلاً **إضافياً خالصاً (Pure Additive Migration)**.
   - لن يتضمن أي عمليات حذف أعمدة (`DropColumn`)، أو حذف جداول (`DropTable`)، أو تغيير أنواع بيانات (`AlterColumn`).
2. **سلامة المفاتيح الأجنبية (Foreign Key Safety):**
   - الجداول الجديدة التي ترتبط بـ `AspNetUsers` (`provisioning_requests` و `user_sessions`) ستنشئ قيود Foreign Keys تشير إلى `identity.AspNetUsers(Id)` الموجود مسبقاً بنجاح وسلاسة.
3. **حالة البيانات الحالية (Data Loss Risk = 0):**
   - تم التحقق من أن عدد السجلات في جداول `identity` هو **0 سجل**.
   - لا توجد أي بيانات تشغيلية أو مستخدمين فعليين معرضين لخطر التلف أو الفقدان في قاعدة البيانات المحلية.

---

## 7. الخلاصة والجاهزية المعمارية للمرحلة الثانية

1. **تم التأكد التام من هوية قاعدة البيانات الحقيقية:** قاعدة البيانات هي `hamoola` على منفذ `5432` ومملوكة للمستخدم `postgres`.
2. **المخطط نظيف ومطابق تماماً لتاريخ ترحيلات EF Core:** لا توجد تشوهات أو جداول غير موثقة أو ترحيلات مفقودة.
3. **جاهزية ملف الترحيل القادم:** عند تشغيل `dotnet ef migrations add AddIdentityPersistentStoresAndSessions`، سيقوم EF Core بمقارنة النموذج البرمجي المكتمل في المرحلة الأولى مع `ModelSnapshot` القائم، وسينتج ملف Migration نقي يحتوي على إنشاء الجداول الستة الجديدة وفهارسها وقيودها فقط.
4. **توصية التنفيذ:** إدراج سلسلة الاتصال في `appsettings.Development.json` والبدء الآمن في توليد وتطبيق ترحيل المرحلة الثانية.

---

*(تم إعداد التقرير بناءً على استعلامات حية ومباشرة لقاعدة بيانات PostgreSQL دون إجراء أي تعديل برمجياً أو في قاعدة البيانات؛ والعمل متوقف بانتظار توجيهاتكم).*

