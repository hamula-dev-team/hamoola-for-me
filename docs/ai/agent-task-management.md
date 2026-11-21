# ميثاق وقواعد إدارة مهام الوكلاء عبر GitHub — AI Agent Task Management Charter

---

## 1. الغرض والمبادئ الحاكمة

ينظم هذا الميثاق تفاعل **وكلاء الذكاء الاصطناعي (AI Agents)** مع مستودعات منصة **Hamoola** وإدارتهم للمهام عبر **GitHub Issues** و**GitHub Projects**.

### المبادئ غير القابلة للتفاوض:
1. **لا يعمل أي وكيل بدون Issue محددة:** يُمنع تكليف أو قيام أي وكيل بكتابة أي كود أو تعديل ملفات بدون ارتباط مباشر برقم Issue معتمدة ومجدولة في لوحة المشروع.
2. **الاستقلالية الهندسية ضمن النطاق:** يتخذ الوكيل القرارات التقنية الروتينية باستقلالية، ويلتزم بطلب الموافقة فقط في الحالات الحرجة المحددة في `AGENTS.md`.
3. **منع التضارب بين الوكلاء المتوازيين (Collision Prevention):** لا يجوز لوكيلين التعديل على نفس الموديول أو نفس الملف في وقت واحد.

---

## 2. بروتوكول تكليف الوكيل بالمهام (Task Assignment Protocol)

عند تكليف وكيل بمهمة جديدة، يجب استخدام القالب المعتمد:

```markdown
### تكليف الوكيل: @AgentName
- **رقم الـ Issue:** #<Issue-Number>
- **الموديول المستهدف:** scope:<module>
- **فرع العمل المعتمد:** feature/<module>/issue-<id>-<description>
- **هدف المهمة:** <ملخص وظيفي وهندسي محدد>
- **معايير القبول المشروطة:**
  - [ ] بناء 100% بنجاح دون أي خطأ.
  - [ ] كتابة اختبارات آلية واجتياز الـ 150 اختباراً الحالية.
  - [ ] عدم المساس بموديولات أخرى خارج النطاق.
```

---

## 3. قواعد التفرع والـ Commits الخاصة بالوكيل

### 3.1 إنشاء الفرع
ينشئ الوكيل فرعاً خاصاً بالمهمة انطلاقاً من فرع الموديول المعني:
```powershell
# مثال للباك إند
git checkout module/user-management
git pull origin module/user-management
git checkout -b feature/user-management/issue-14-otp-resend-test
```

### 3.2 رسائل الـ Commit
يجب أن تحتوي رسائل الـ Commit على التوصيف المعياري والإشارة إلى الـ Issue:
```text
feat(identity): add OTP resend rate limit HTTP test (Relates to #14)
fix(user-management): resolve DI scoped lifetime leak (Fixes #15)
```

---

## 4. بروتوكول التحقق والتسليم قبل إغلاق الـ Issue (Verification Protocol)

قبل أن يغلق الوكيل مهمته أو يطلب دمج عمله، يجب عليه تقديم تقرير هندسي موجز يحتوي:
1. **معرفات الـ Commits (Commit SHAs):** قائمة الـ Commits المنفذة.
2. **أدلة الاختبار الفعلي:** نتيجة تشغيل `dotnet test` (عدد الاختبارات الإجمالي والناجحة والفاشلة).
3. **التحقق من عدم حدوث تضارب:** مطابقة الكود مع Clean Architecture وخلوه من الملفات المؤقتة.
4. **تحديث حالة الـ Issue:** نقل الحالة إلى `status:in-review` أو إرفاق رابط الـ PR.

---

## 5. مصفوفة منع التضارب بين الوكلاء المتوازيين (Agent Collision Matrix)

لتنفيذ مهام متعددة بالتوازي بأمان:

| الموديول | الوكيل المسؤول | الفرع المعتمد | قاعدة العزل |
| :--- | :--- | :--- | :--- |
| **Identity** | `sec-identity-agent` | `module/identity` | محظور تعديل أي ملف خارج `Backend/Modules/Identity/` |
| **UserManagement** | `user-mgmt-agent` | `module/user-management` | محظور تعديل أي ملف خارج `Backend/Modules/UserManagement/` |
| **Administration** | `admin-module-agent` | `module/administration` | محظور تعديل أي ملف خارج `Backend/Modules/Administration/` |
| **BuildingBlocks** | `core-architect-agent` | `Hamoola/Backend` | لا يُعدل إلا بعد التنسيق مع جميع وكلاء الموديولات |
| **Frontend Mobile** | `mobile-flutter-agent` | `frontend/mobile` | محظور تعديل أي ملفات في الباك إند |
| **Frontend Web** | `web-react-agent` | `frontend/admin-web` أو `frontend/office-web` | محظور تعديل أي ملفات خارج مجلدات الويب |
