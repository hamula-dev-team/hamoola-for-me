# استراتيجية المزامنة ثنائية الاتجاه للـ Subtree — Git Subtree Bidirectional Sync Guide

---

## 1. نظرة عامة والمعمارية المعتمدة

تم الانتقال في منصة **Hamoola** من نظام **Git Submodule** إلى نظام **Git Subtree** لربط مستودع الباك إند (`hamula-backend`) بالمستودع الرئيسي (`HamoolaProject`).

### لماذا Git Subtree؟
1. **سهولة الاستنساخ (Clone Experience):** يحتوي المستودع الرئيسي الآن على كامل الكود المصدري للباك إند داخل مجلد `Hamoola-Backend/`. يمكن لأي مهندس أو وكيل ذكاء اصطناعي تشغيل `git clone` بدون الحاجة إلى `--recurse-submodules` أو `git submodule update`.
2. **استقلالية مستودع الباك إند:** مستودع `https://github.com/hamula-dev-team/hamula-backend.git` يظل مستودعاً مستقلاً وله تاريخه وفروعه الخاصة، ويمكن العمل عليه مباشرة.
3. **مزامنة التغييرات بسلاسة:** تدعم بنية Subtree المزامنة في كلا الاتجاهين (سحب التحديثات من الباك إند إلى المستودع الرئيسي، أو دفع التعديلات من الرئيسي إلى مستودع الباك إند).

---

## 2. الإعداد الأولي للمستودع (One-Time Remote Setup)

داخل المستودع الرئيسي `HamoolaProject`، يتم إضافة Remote خاص بمستودع الباك إند:

```powershell
git remote add backend-upstream https://github.com/hamula-dev-team/hamula-backend.git
git fetch backend-upstream
```

---

## 3. السيناريو الأول: تطوير ميزة في مستودع الباك إند المستقل ومزامنتها في المستودع الرئيسي (المسار الموصى به)

هذا هو **المسار القياسي والأكثر أماناً** لتفادي أي تضارب.

### الخطوة 1: التطوير والدمج في مستودع `hamula-backend`
1. إنشاء فرع ميزة انطلاقاً من فرع الموديول المعني:
   ```powershell
   git checkout module/user-management
   git pull origin module/user-management
   git checkout -b feature/user-management/document-verification-api
   ```
2. تنفيذ الميزة، كتابة الاختبارات (Unit + HTTP Integration)، والتحقق من نجاح البناء 100%.
3. دمج فرع الميزة في فرع الموديول:
   ```powershell
   git checkout module/user-management
   git merge --no-ff feature/user-management/document-verification-api -m "merge: integrate document verification API"
   git push origin module/user-management
   ```
4. بعد استقرار الموديول واعتماد التحديث، يُدمج في `main` الباك إند:
   ```powershell
   git checkout main
   git merge --no-ff module/user-management -m "release: integrate user-management milestone into main"
   git push origin main
   ```

### الخطوة 2: مزامنة التحديثات داخل المستودع الرئيسي `HamoolaProject`
**القاعدة الإلزامية:** تتم المزامنة دائماً عبر فرع `Hamoola/Backend` أولاً، ويُحظر السحب المباشر على `main`.

1. الانتقال إلى فرع التكامل في المستودع الرئيسي:
   ```powershell
   cd d:\None\HamoolaProject
   git checkout Hamoola/Backend
   git pull origin Hamoola/Backend
   ```
2. سحب آخر تحديثات الباك إند عبر Subtree:
   ```powershell
   git fetch backend-upstream
   git subtree pull --prefix=Hamoola-Backend backend-upstream main -m "chore(backend): sync backend updates from hamula-backend main"
   ```
3. تشغيل الاختبارات للتأكد من سلامة الكود داخل المستودع الرئيسي:
   ```powershell
   dotnet test Hamoola-Backend/Hamoola.slnx --no-build
   ```
4. رفع فرع التكامل إلى GitHub:
   ```powershell
   git push origin Hamoola/Backend
   ```
5. فتح Pull Request من `Hamoola/Backend` إلى `main`، أو الدمج بـ Merge Commit بعد الاعتماد:
   ```powershell
   git checkout main
   git pull origin main
   git merge --no-ff Hamoola/Backend -m "release: integrate backend subtree updates into main"
   git push origin main
   ```

---

## 4. السيناريو الثاني: تعديل كود الباك إند من داخل المستودع الرئيسي ودفع التعديل إلى مستودع الباك إند

في حال تم إجراء تعديل طارئ أو مراجعة معمارية لملفات الباك إند مباشرة من داخل المستودع الرئيسي:

1. الالتزام بإجراء التعديل على فرع ميزة متفرع من `Hamoola/Backend`:
   ```powershell
   git checkout Hamoola/Backend
   git checkout -b feature/backend/security-fix
   # تنفيذ التعديل وعمل Commit
   git commit -m "fix(security): resolve token validation edge case"
   ```
2. دمج التعديل في `Hamoola/Backend`:
   ```powershell
   git checkout Hamoola/Backend
   git merge --no-ff feature/backend/security-fix
   ```
3. دفع التعديلات الفرعية (Subtree Commits) إلى مستودع الباك إند:
   ```powershell
   git subtree push --prefix=Hamoola-Backend backend-upstream module/identity
   # أو دفعه مباشرة إلى فرع محدد في مستودع الباك إند
   ```

---

## 5. السيناريو الثالث: التعامل مع تضاربات الدمج (Merge Conflict Resolution)

### القاعدة الذهبية لتفادي التضارب
> **التطوير الأساسي للباك إند يتم دائماً في مستودع الباك إند أولاً (`hamula-backend`).**  
> المستودع الرئيسي `HamoolaProject` يعمل كمستودع تجميعي واستعراضي (Aggregation & Whole-Platform Repository).

### خطوات حل التضارب إن وقع أثناء `git subtree pull`:
1. عند ظهور تعارض أثناء `git subtree pull`:
   ```text
   CONFLICT (content): Merge conflict in Hamoola-Backend/Backend/...
   Automatic merge failed; fix conflicts and then commit the result.
   ```
2. فحص الملفات المتعارضة عبر `git status`.
3. فتح الملفات المتعارضة في المحرر وحل التعارض مع المحافظة على معايير الكود والاختبارات.
4. التأكد من نجاح بناء الحل وتشغيل الاختبارات:
   ```powershell
   dotnet test Hamoola-Backend/Hamoola.slnx
   ```
5. إضافة الملفات المحلولة وإتمام الـ Commit:
   ```powershell
   git add Hamoola-Backend/
   git commit -m "merge: resolve subtree conflicts with backend-upstream/main"
   ```
6. رفع التحديث إلى فرع `Hamoola/Backend`.
