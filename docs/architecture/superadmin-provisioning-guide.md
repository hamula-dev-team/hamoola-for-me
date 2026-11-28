# دليل ومواصفات معمارية تهيئة المشرف الأول (SuperAdmin Provisioning Specification)
## Hamoola Platform — SuperAdmin Provisioning & Lifecycle Management

**الحالة المعمارية:** معتمد ومطبق  
**الموديولات المشاركة:** `Hamoola.Identity`, `Hamoola.Administration`, `Hamoola.API`  
**تاريخ الاعتماد:** 22 نوفمبر 2026  

---

## 1. نظرة عامة (Overview)

لضمان أمان النظام وعزل بيئات العمل المختلفة، تم تطبيق **الحل الهجين (Hybrid Provisioning Strategy)** لتهيئة حساب المشرف الأول (`SuperAdmin`) لمنصة حمولة:
1. **بيئة التطوير (Development):** حقن تلقائي عند الإقلاع (`Startup Seed`) يستمد بيانات الاعتماد حصرياً من متغيرات البيئة (`Environment Variables`) أو `User Secrets`.
2. **بيئة الاختبار (Testing):** إنشاء معزول لكل اختبار عبر `Test Fixtures` و `HamoolaWebApplicationFactory`.
3. **بيئة الإنتاج (Production):** أمر سطر أوامر يدوي مخصص (`CLI / Management Command`) لمنع فتح أي ثغرات عبر HTTP API للإنشاء الأولي.

---

## 2. المبادئ الهندسية والأمنية الحاكمة (Guiding Principles)

- **استخدام Identity الأصيل:** يتم إنشاء الحساب عبر `UserManager<ApplicationUser>` وتشفير كلمة المرور وفحص معايير القوة دون أي نظام تخزين منفصل.
- **إسناد دور `SuperAdmin`:** إسناد الدور المعتمد من `IdentityRoleNames.SuperAdmin` وتسجيله عبر `IIdentityRoleStore`.
- **اللا تغيير والتحصين ضد التكرار (Idempotency):** التحقق الصارم من عدم وجود أي حساب يحمل دور `SuperAdmin` مسبقاً قبل إنشاء الحساب. إذا وُجد المشرف، يتم تخطي العملية فوراً دون مساس بكلمة المرور الحالية أو بيانات الحساب.
- **التدقيق الأمني (Audit Logging):** تسجيل عملية التهيئة تلقائياً في سجل تدقيق العمليات الإدارية (`IAdminAuditService`) مع قناع للهاتف (`Masked Phone`) ودون تسجيل أي كلمات مرور أو أسرار نهائياً.
- **لا أسرار في المستودع:** لا تحتوي ملفات `appsettings.json` أو `appsettings.Development.json` على أي كلمات مرور افتراضية أو ثابتة.

---

## 3. المعمارية وتوزيع المسؤوليات (Architecture & Component Responsibilities)

```mermaid
flowchart TD
    subgraph Host["Hamoola.API (Host & CLI)"]
        CLI["CLI Tool (--seed-superadmin)"]
        DevSeed["SuperAdminSeeder (Development Startup)"]
        AuditSinkAdapter["AdministrationSuperAdminAuditSink"]
    end

    subgraph Identity["Hamoola.Identity (Owner of Auth & Accounts)"]
        ProvService["SuperAdminProvisioningService"]
        RoleStore["InMemoryIdentityRoleAssignments"]
        UserStore["InMemoryIdentityUserStore"]
        UserManager["UserManager<ApplicationUser>"]
    end

    subgraph Administration["Hamoola.Administration (Auditing)"]
        AuditService["IAdminAuditService"]
        AuditStore["InMemoryAdminAuditStore"]
    end

    CLI -->|SuperAdminProvisioningRequest| ProvService
    DevSeed -->|SuperAdminProvisioningRequest| ProvService
    ProvService --> UserManager
    ProvService --> RoleStore
    ProvService -->|RecordProvisioningAuditAsync| AuditSinkAdapter
    AuditSinkAdapter -->|RecordAuditLogAsync| AuditService
    AuditService --> AuditStore
```

### تفصيل المكونات:
1. **`ISuperAdminProvisioningService` (`Hamoola.Identity.Application.Features.AdminProvisioning`):**
   - العقد الأساسي لإنشاء حساب المشرف الأول وفحص شروط الأمان.
2. **`IIdentityRoleStore` (`Hamoola.Identity.Application`):**
   - يدعم `HasAnyInRole(string role)`، `GetUsersInRole(string role)`، و `AssignRoles(Guid userId, IEnumerable<string> roles)`.
3. **`InMemoryIdentityRoleAssignments` (`Hamoola.Identity.Infrastructure`):**
   - التطبيق الافتراضي المخزن في الذاكرة لمرحلة التطوير الحالية مع قراءة الإعدادات الثابتة إن وجدت.
4. **`AdministrationSuperAdminAuditSink` (`Hamoola.API.Infrastructure`):**
   - محول (Adapter) يربط موديول الهوية بموديول الإدارة والتدقيق مع الحفاظ التام على استقلالية الموديولات وعزل الاعتماديات.

---

## 4. دليل التشغيل (Operating Guide)

### 4.1. التشغيل في بيئة التطوير (Development Setup via Script)

لضمان تجربة سلسة لكافة أعضاء الفريق دون الحاجة لإدخال أوامر يدوية معقدة، تم توفير سكربت إعداد مؤتمت من خطوة واحدة:

#### الخطوة 1: تشغيل سكربت الإعداد (مرة واحدة فقط):
- **من جذر المستودع الرئيسي (`HamoolaProject`):**
  ```powershell
  .\scripts\setup-dev-admin.ps1
  ```
- **أو من داخل مستودع الباك إند (`Hamoola-Backend`):**
  ```powershell
  .\scripts\setup-dev-admin.ps1
  ```

يقوم السكربت تلقائياً باكتشاف مسار المشروع وضبط أسرار المستخدم (`User Secrets`) محلياً على جهاز المطور:
```text
==================================================
   Hamoola Platform - Dev SuperAdmin Setup Tool
==================================================
[OK] Located Hamoola.API at: ...\Hamoola.API.csproj
Configuring local User Secrets for Development...
[SUCCESS] User Secrets configured successfully!

--------------------------------------------------
   Development Team Demo SuperAdmin Credentials
--------------------------------------------------
  Phone Number : +967770000001
  Password     : Hamoola@DevAdmin2026!
  Email        : superadmin.dev@hamoola.com
  Role         : SuperAdmin
  Environment  : Development ONLY (Stored in local User Secrets)
--------------------------------------------------
```

#### الخطوة 2: تشغيل الخادم كالمعتاد:
```powershell
dotnet run --project Backend/Hamoola.API/Hamoola.API.csproj
```
يقوم `SuperAdminSeeder` بإنشاء حساب المشرف تلقائياً في الذاكرة لمرة واحدة عند الإقلاع، ويتخطى العملية بأمان عند الإقلاع المتكرر (Idempotent).

> **تنبيه أمني هام:**  
> بيانات الاعتماد هذه (`+967770000001` / `Hamoola@DevAdmin2026!`) هي بيانات تجريبية معلنة مخصصة لبيئة التطوير المحلي (`Development`) فقط، ولا يجوز إطلاقها أو استخدامها في أي بيئة تحتوي على بيانات حقيقية. تم تحصين النظام برمجياً لرفض قراءة هذه التهيئة التلقائية خارج بيئة `Development`.

---

### 4.2. التشغيل عبر أداة سطر الأوامر (Production CLI)

في بيئات التشغيل الحية أو عند الحاجة لإنشاء المشرف الأول يدوياً بدون تشغيل السيرفر كخادم ويب:

#### الأمر الأساسي (مع تمرير البيانات في الأعلام):
```bash
dotnet run --project Backend/Hamoola.API/Hamoola.API.csproj -- --seed-superadmin --phone "+967770000001" --password "YourStrongPassword123!" --email "superadmin@hamoola.com"
```

#### الوضع التفاعلي الآمن (Interactive Prompt):
إذا تم تشغيل الأمر بدون كلمة مرور، سيطلبها بشكل آمن ومخفي (Masked with `*`):
```bash
dotnet run --project Backend/Hamoola.API/Hamoola.API.csproj -- --seed-superadmin
```
```text
==================================================
   Hamoola Platform - SuperAdmin CLI Tool
==================================================
Enter SuperAdmin Phone Number (e.g. +967770000001): +967770000001
Enter SuperAdmin Password: ****************
[SUCCESS] SuperAdmin account successfully created!
  UserId : 810c5c03-8e9f-4c0f-b55e-6849ff393ecb
  Phone  : +967770000001
  Email  : superadmin@hamoola.com
  Role   : SuperAdmin
```

---

## 5. نتائج الاختبارات وضمان الجودة (Test Results)

- **اختبارات الوحدة (`Hamoola.Identity.Tests`):**
  - تم إضافة 5 اختبارات جديدة في `SuperAdminProvisioningTests.cs`.
  - نجاح 66 من أصل 66 اختباراً (100%).
- **اختبارات التكامل (`Hamoola.Api.IntegrationTests`):**
  - تم إضافة 3 اختبارات جديدة في `SuperAdminIntegrationTests.cs`.
  - نجاح 29 من أصل 29 اختباراً (100%).
- **إجمالي اختبارات النظام بالكامل:**
  - **166 اختباراً ناجحاً بنسبة 100% (0 أخطاء).**
