# Hamoola Backend — AI Agents Guidelines & Development Policy

مرحباً بك في مستودع الباك إند لمنصة **حمولة (Hamoola Backend)** (`hamula-backend`).

---

## 1. القواعد العامة الإلزامية

1. **الفرع الرئيسي `main`:** يُمنع منعاً باتاً تنفيذ أي Commit مباشر على `main`.
2. **فروع الموديولات:** ينقسم الباك إند إلى 3 فروع موديولات رئيسية:
   - `module/identity`
   - `module/user-management`
   - `module/administration`
3. **تطوير الميزات:** ينطلق كل فرع ميزة من فرع الموديول التابع له:
   `feature/<module>/issue-<id>-<short-description>`
4. **الربط مع المستودع الرئيسي:** تتم مزامنة التحديثات من `main` هذا المستودع إلى المستودع الرئيسي `HamoolaProject` عبر فرع `Hamoola/Backend` باستخدام **Git Subtree**.
5. **معايير الاكتمال (DoD):**
   - نجاح بناء الحل بنسبة 100% (0 Errors).
   - نجاح 100% لجميع اختبارات الوحدة واختبارات الـ HTTP Integration (150/150 اختباراً حالياً).
   - الالتزام التام بمبادئ SOLID وClean Architecture.
