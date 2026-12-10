# FEAT-ADM-001 — تهيئة المدير الأعلى وإدارة حسابات موظفي الإدارة وصلاحياتهم

**المجال:** `ADMINISTRATION`  
**الموديول الوظيفي المالك:** `Administration`  
**الموديول المساند:** `Identity`  
**التطبيق:** `AdminWeb`  
**الحالة:** القرارات والتصميم معتمدان؛ ترحيلا قاعدة البيانات مطبقان محلياً؛ خدمات وواجهات الميزة Pending
**الفرع:** `feature/FEAT-ADM-001-admin-account-provisioning`

## الغرض
تأسيس حساب `SuperAdmin` وحيد، ثم تمكينه من إنشاء حسابات موظفي الإدارة وإسناد أدوارهم وتخصصاتهم وإدارة تفعيلهم، مع فصل حسابات الإدارة عن حسابات المستخدمين العاديين.

## المرجع الوظيفي الوحيد
- [الميزة.md](الميزة.md) — المرجع الوظيفي الموحد للميزة والقرارات المعتمدة `ADM-001-DEC-01` إلى `ADM-001-DEC-20`.

## خطة التصميم التقني
- [DATABASE-IMPLEMENTATION-PLAN.md](DATABASE-IMPLEMENTATION-PLAN.md) — التصميم المستهدف للجداول الخمسة والقيود والفهارس وPostgreSQL routines وأدوار قاعدة البيانات والمعاملات وترتيب النشر.

## نقطة اكتمال الميزة
1. تهيئة حساب `SuperAdmin` واحد فقط عبر Bootstrap محمي لمرة واحدة.
2. تسجيل دخوله إلى `AdminWeb` ضمن `Admin Scope`.
3. تمكينه من إنشاء حسابات الموظفين الإداريين المعتمدة وإسناد دور واحد وتخصص واحد عند انطباقه.
4. حفظ بيانات اعتماد الدخول لدى `Identity` وسجل الموظف والتفويض لدى `Administration`.
5. فرض حالة الحساب والموظف والدور الحالي عند كل طلب محمي، وفق `AD-048 — Default Deny`.

## مراجع معمارية حاكمة
- [AD-048 — Default Deny](../../../docs/architecture/decisions/architecture-decision-records.md#ad-048-default-deny)
- [AD-055 — استثناء المعاملة المنسقة لـ ADM-001](../../../docs/architecture/decisions/architecture-decision-records.md#ad-055-limited-admin-provisioning-transaction)
- [معمارية Identity وUserManagement وAdministration](../../../docs/architecture/decisions/identity-user-management-administration-architecture.md)
- [مرجع Identity](../../../docs/architecture/decisions/identity-module-reference.md)
- [مواصفة Administration Phase 1](../../../docs/architecture/decisions/administration-phase1-technical-specification.md)

## حدود الحالة
اعتماد القرارات والتصميم لا يعني تنفيذها. لا توجد موافقة ضمن هذه الحزمة على تعديل الكود أو إنشاء/تطبيق Migrations أو تغيير قاعدة البيانات أو تشغيل الاختبارات.
