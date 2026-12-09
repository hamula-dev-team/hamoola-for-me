# FEAT-ADM-001 — تهيئة المدير الأعلى وإدارة حسابات موظفي الإدارة وصلاحياتهم

**المجال:** `ADMINISTRATION`  
**الموديول الوظيفي المالك:** `Administration`  
**الموديولات المساندة:** `Identity`  
**التطبيق:** `AdminWeb`  
**الحالة:** قيد التحليل — بانتظار اعتماد القرارات الوظيفية  
**الفرع:** `feature/FEAT-ADM-001-admin-account-provisioning`

## الغرض
تأسيس أول حساب `SuperAdmin` وحيد، وتمكينه من الدخول إلى `AdminWeb`، ثم إنشاء حسابات موظفي الإدارة وإسناد أدوارهم وصلاحياتهم، مع حفظ سجل الموظف والأدوار/الصلاحيات في مصادر البيانات المعتمدة، والتحقق من قدرة الحسابات المنشأة على تسجيل الدخول والوصول المصرح به فقط.

## نقطة اكتمال الميزة
تنتهي الميزة عند تحقق ما يلي:
1. تهيئة حساب `SuperAdmin` واحد فقط وفق آلية التهيئة المعتمدة.
2. نجاح تسجيل دخوله إلى `AdminWeb` ضمن `Admin Scope`.
3. قدرته على إنشاء حسابات الموظفين الإداريين المعتمدين وإسناد أدوارهم/صلاحياتهم.
4. حفظ حساب الهوية وسجل الموظف وإسنادات الأدوار/الصلاحيات في قواعد البيانات التي يملكها كل موديول.
5. نجاح تسجيل دخول الموظفين المنشئين والتحقق من فرض صلاحياتهم من الخادم.
6. رفض أي وصول لا تغطيه صلاحية معتمدة وفق `AD-048 Default Deny`.

لا تشمل الميزة تنفيذ وظائف المراجعة أو الدعم أو المالية أو إدارة حسابات المستخدمين العاديين؛ بل تقتصر على تأسيس الحسابات الإدارية وإسناد صلاحياتها والتحقق من الدخول والتفويض.

## ملفات الميزة
- `الميزة.md`: المرجع الوظيفي الوحيد بعد اعتماد القرارات.
- `DECISION-BASELINE-REVIEW.md`: سجل مؤقت لجرد القرارات والمراجع والفجوات قبل نقل خلاصتها إلى `الميزة.md`. يُحذف أو يؤرشف خارج مجلد الميزة بعد إتمام الاعتماد والدمج وفق معيار التوثيق.

## مراجع حاكمة
- [DEC-ADM-02 — إدارة حسابات الموظفين](../../../../docs/architecture/decisions/identity-user-management-administration-architecture.md#master-canonical-26-9)
- [AD-048 — Default Deny](../../../../docs/architecture/decisions/architecture-decision-records.md)
- [AD-052 — Application Scopes](../../../../docs/architecture/decisions/architecture-decision-records.md#ad-052-application-scopes)
- [مرجع هوية وإدارة المستخدمين والإدارة](../../../../docs/architecture/decisions/identity-user-management-administration-architecture.md)
- [مرجع هوية الدخول الحالي](../../../../docs/architecture/decisions/identity-module-reference.md)
- [مواصفة الإدارة التقنية Phase 1](../../../../docs/architecture/decisions/administration-phase1-technical-specification.md)
