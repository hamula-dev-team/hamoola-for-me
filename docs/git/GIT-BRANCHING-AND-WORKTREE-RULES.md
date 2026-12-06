# قواعد إدارة الفروع وبيئات العمل — Git Branching & Worktree Rules

هذه الوثيقة هي المرجع العملي المعتمد لإدارة الفروع (`Branches`) وبيئات العمل المتوازية (`Worktrees`) في مستودع **HamoolaProject**.  
الهدف منها ضمان أن تبدأ كل ميزة (`Feature`) في فرع مستقل وبيئة عمل معزولة مشتقة مباشرة من أحدث نسخة معتمدة من الفرع الأصلي، دون تداخل أو فقدان للأعمال.

---

## 1. الفرع الأصلي ومصدره الرسمي (Official Base Branch)

- **المستودع الرئيسي:** `HamoolaProject`
- **Remote الرسمي:** `origin` -> `https://github.com/hamula-dev-team/HamoolaProject.git`
- **الفرع الأصلي المعتمد:** `main` (`refs/heads/main`)
- **مصدر التحقق:** `origin/HEAD -> origin/main`
- **ملاحظة حول `Hamoola-Backend`:** مجلد `Hamoola-Backend/` مدمج داخل `HamoolaProject` كـ **Git Subtree**، وليس مستودع Git منفصلاً على القرص، وبالتالي يخضع لفرع `main` في `HamoolaProject` عند تطوير الميزات المتكاملة، مع وجود فرع التكامل `Hamoola/Backend`.

### كيفية تحديث الفرع الأصلي المحلي بأمان

```powershell
git -C "C:\Users\shiha\Desktop\HamoolaProject" fetch origin --prune
git -C "C:\Users\shiha\Desktop\HamoolaProject" branch -f main origin/main
```

> **ملاحظة:** إذا كان `main` مفتوحاً في Worktree مخصصة (نظيفة)، استخدم `git pull --ff-only origin main` داخلها. لا تنفذ أي تطوير مباشر على `main`.

---

## 2. بنية أسماء الفروع (Branch Naming Convention)

### أ) الفروع الدائمة والتكاملية (Long-Lived Branches)
- `main`: الفرع الأصلي الرسمي المستقر.
- فروع النطاقات/التكامل الموجودة على `origin`:
  - `Hamoola/Backend`
  - `frontend/admin-web`
  - `frontend/main-web`
  - `frontend/mobile`
  - `frontend/partner-web`
  - `frontend/shipper-web`

### ب) فروع العمل المؤقتة (Short-Lived Branches)
تُكتب بصيغة `kebab-case` بأحرف إنجليزية صغيرة فقط:

```text
<type>/<scope>/<short-kebab-name>
```

**الأنواع (`<type>`):**
- `feature`: ميزة جديدة أو مسار عمل جديد.
- `fix`: إصلاح خلل برمجي.
- `chore`: صيانة، بنية تحتية، أو إعدادات أدوات/Docker.
- `docs`: توثيق معماري أو إجرائي.
- `refactor`: إعادة هيكلة داخلية دون تغيير سلوك المنتج.

**النطاقات (`<scope>`):**
- `shipper` — تطبيق الشاحن (`Mobile/apps/shipper_app`)
- `driver` — تطبيق السائق (`Mobile/apps/driver_app`)
- `mobile` — الحزم المشتركة أو تغييرات Mobile شاملة (`Mobile/packages/*`)
- `backend` — خدمات الباك إند (`Hamoola-Backend/`)
- `admin-web` — لوحة الإدارة (`AdminWeb/`)
- `main-web` — البوابة الرئيسية (`MainWeb/`)
- `partner-web` — بوابة الشركاء (`PartnerWeb/`)
- `shipper-web` — بوابة الشاحن (`ShipperWeb/`)
- `office-web` — بوابة مكاتب النقل (`OfficeWeb/`)
- `web` — تغييرات مشتركة في الويب (`WebShared/` أو أكثر من بوابة)
- `docker` — بيئة الحاويات والتشغيل (`docker/`, `compose*.yaml`)
- `docs` — التوثيق العام (`docs/`)

**أمثلة صحيحة:**
- `feature/shipper/shipment-creation`
- `feature/driver/trip-tracking`
- `feature/backend/verification-review-api`
- `feature/web/auth-session-guard`
- `fix/admin-web/audit-filter-reset`

---

## 3. القواعد الإلزامية لإنشاء Feature Branch

1. **الاشتقاق المباشر من `origin/main`:** كل Feature جديدة يجب أن تنطلق من أحدث نسخة معتمدة من `origin/main`.
2. **منع التفرع من Feature أخرى:** يُمنع إنشاء فرع Feature من داخل فرع Feature سابقة أو حالية.
3. **منع بدء Feature داخل فرع قائم:** لا تبدأ ميزة جديدة في نفس فرع ميزة سابقة.
4. **منع التعديل المباشر على `main`:** لا تُنفذ أي أعمال تطوير أو Commits مباشرة على `main`.
5. **عزل النطاق:** كل Feature لها فرع مستقل وWorktree مستقلة.

---

## 4. قواعد إنشاء Worktree لكل Feature وهيكلية المجلد المركزي

جميع بيئات العمل المرتبطة بمشروع Hamoola تُنظم مركزياً داخل:

```text
C:\Users\shiha\Desktop\Hamoola-Worktrees\
└── HamoolaProject\
    ├── <branch-slug-1>\
    ├── <branch-slug-2>\
    └── ...
```

- **الجذر الرئيسي للمستودع:** يبقى `C:\Users\shiha\Desktop\HamoolaProject` هو المجلد الرئيسي للمستودع (يحتوي `.git/`).
- **الـ Worktrees المربوطة (`Linked Worktrees`):** تُنشأ جميعها تحت `C:\Users\shiha\Desktop\Hamoola-Worktrees\HamoolaProject\<branch-slug>`، حيث يُستبدل `/` في اسم الفرع بـ `-` (مثل `feature/shipper/order-flow` -> `feature-shipper-order-flow`).

---

## 5. العلاقة بين Branch و Worktree

- علاقة **1:1**: كل Feature Branch نشطة ترتبط بـ Worktree واحدة مخصصة لها فقط.
- لا يُسمح بفتح نفس الفرع في أكثر من Worktree في الوقت نفسه (Git يمنع ذلك افتراضياً).
- لا تُستخدم Worktree واحدة لتطوير ميزتين مختلفتين أو التبديل بين عدة Features غير مكتملة داخل نفس المجلد.

---

## 6. قواعد تحديث الفروع من الفرع الأصلي

عند وجود تحديثات جديدة في `origin/main` تحتاجها الميزة أثناء العمل:

1. تأكد من نظافة الـ Worktree أو احفظ عملك في Commit مرحلي أولاً (أو `git stash push -m "..."`).
2. اسحب أحدث `origin/main`:
   ```powershell
   git fetch origin
   ```
3. ادمج أو أعد التمركز من `origin/main` بحسب سياسة الفرع:
   - **إذا كان الفرع محلياً ولم يُرفع بعد أو لم يشارك مع الآخرين:**
     ```powershell
     git rebase origin/main
     ```
   - **إذا كان الفرع مرفوعاً ومشاركاً على Remote (لتجنب Force Push):**
     ```powershell
     git merge origin/main
     ```
4. شغّل اختبارات المشروع بعد التحديث للتأكد من عدم حدوث تعارضات.

---

## 7. قواعد Commit ورسائل Commit

- **التزام وحدة الغرض:** لا تخلط تعديلات ميزتين في Commit واحد.
- **صيغة Conventional Commits:**
  ```text
  <type>(<scope>): <concise imperative summary>
  ```
  أمثلة:
  - `feat(shipper): add shipment draft validation`
  - `fix(backend): handle expired otp verification token`
  - `docs(git): add branching and worktree rules`
- اربط الرسالة برقم الـ Issue في السطر التذييلي عند الحاجة (`Relates to #123` أو `Fixes #123`).

---

## 8. قواعد التعامل مع الميزات المتوازية

- عند العمل على أكثر من ميزة بالتوازي (مثلاً Backend + Shipper + AdminWeb):
  - أنشئ Worktree مستقلة لكل فرع ميزة داخل `C:\Users\shiha\Desktop\Hamoola-Worktrees\HamoolaProject\`.
  - افتح كل بيئة عمل في نافذة محرر مستقلة أو استهدف مسارها مباشرة.
  - لا تنقل التغييرات يدوياً بين الـ Worktrees عبر النسخ واللصق؛ استخدم Git.

---

## 9. التعامل مع اعتماد Feature على Feature أخرى غير مدمجة

إذا احتاجت `Feature B` إلى كود موجود في `Feature A` التي لم تُدمج بعد في `main`:

1. **ممنوع** جعل فرع `Feature A` قاعدة لفرع `Feature B` تلقائياً.
2. **توقّف عن إنشاء الفرع** ووثّق الاعتمادية (ما الذي تحتاجه `Feature B` من `Feature A` ولماذا).
3. اتفق مع الفريق/المالك على أحد الحلول المعتمدة:
   - انتظار مراجعة ودمج `Feature A` في `main` أولاً (الخيار المفضل).
   - أو فصل الجزء المشترك (مثل Contract/API DTO) ودمجه في `main` مسبقاً.
   - أو اعتماد Stacked PR بقرار موثق صريح.

---

## 10. Pull Request والمراجعة والدمج

- قبل فتح PR:
  1. تأكد من تحديث الفرع مع أحدث `origin/main`.
  2. شغّل البناء والاختبارات ذات الصلة (Backend Build/Tests، `dart analyze`، `npm run build` حسب النطاق).
  3. راجع `git status` و`git diff` للتأكد من عدم وجود ملفات مؤقتة أو تغييرات خارج نطاق الميزة.
- ادفع الفرع إلى `origin` وافتح PR يستهدف `main`:
  ```powershell
  git push -u origin feature/<scope>/<short-kebab-name>
  ```
- يتم الدمج عبر PR بعد المراجعة والاعتماد وفق سياسة المستودع. يُحظر `--force` على الفروع المشتركة أو `main`.

---

## 11. إغلاق Feature وتنظيف Worktree والفرع بعد التأكد من الدمج

لا تحذف Worktree أو فرعاً إلا **بعد التأكد من دمجه في `origin/main`** ونظافة بيئة العمل:

```powershell
# 1. تحديث المرجع من Remote
git -C "C:\Users\shiha\Desktop\HamoolaProject" fetch origin --prune

# 2. التحقق أن الفرع مدمج فعلاً في origin/main
git -C "C:\Users\shiha\Desktop\HamoolaProject" branch --merged origin/main

# 3. التأكد من عدم وجود تعديلات غير محفوظة داخل الـ Worktree ثم إزالتها
git -C "C:\Users\shiha\Desktop\Hamoola-Worktrees\HamoolaProject\<branch-slug>" status
git -C "C:\Users\shiha\Desktop\HamoolaProject" worktree remove "C:\Users\shiha\Desktop\Hamoola-Worktrees\HamoolaProject\<branch-slug>"

# 4. حذف الفرع المحلي المدمج
git -C "C:\Users\shiha\Desktop\HamoolaProject" branch -d feature/<scope>/<short-kebab-name>
```

---

## 12. حماية الأعمال غير المحفوظة

- **ممنوع** استخدام `git reset --hard` أو `git clean -fd` قبل فحص التعديلات والملفات غير المتتبعة.
- **ممنوع** حذف مجلد Worktree يدوياً من مستكشف الملفات؛ استخدم دائماً `git worktree move` للنقل و`git worktree remove` للإزالة.
- إذا اضطررت لتعليق العمل مؤقتاً دون Commit، استخدم:
  ```powershell
  git stash push -u -m "wip: <reason>"
  ```
- عند نقل Worktree قائمة إلى مسار جديد، استخدم `git worktree move` فقط لأن Git يحافظ على الملفات المعدلة وغير المتتبعة ويربط المسار الجديد تلقائياً.

---

## 13. الأوامر العملية اليومية (Quick Reference)

### إنشاء Feature Branch + Worktree جديدة من `origin/main`

```powershell
# 1. جلب أحدث main من origin
git -C "C:\Users\shiha\Desktop\HamoolaProject" fetch origin --prune

# 2. إنشاء الفرع والـ Worktree معاً من origin/main مباشرة
git -C "C:\Users\shiha\Desktop\HamoolaProject" worktree add `
  -b feature/shipper/my-feature `
  "C:\Users\shiha\Desktop\Hamoola-Worktrees\HamoolaProject\feature-shipper-my-feature" `
  origin/main
```

### فحص جميع الـ Worktrees المسجلة وحالتها

```powershell
git -C "C:\Users\shiha\Desktop\HamoolaProject" worktree list --porcelain
```

### نقل Worktree موجودة دون كسر الارتباط

```powershell
git -C "C:\Users\shiha\Desktop\HamoolaProject" worktree move "<old-path>" "<new-path>"
```

---

## 14. أمثلة صحيحة وأمثلة ممنوعة

| الحالة | المثال الصحيح | المثال الممنوع |
| :--- | :--- | :--- |
| **إنشاء ميزة جديدة** | `git worktree add -b feature/driver/wallet-topup ...\feature-driver-wallet-topup origin/main` | `git checkout -b feature/driver/wallet-topup` وأنت واقف على `feature/mobile/issue-6-...` |
| **العمل المتوازي** | فتح `Worktree` مستقلة لـ `feature/backend/trips` وأخرى لـ `feature/shipper/trips` | تعديل الميزتين معاً في نفس الفرع ونفس الـ Worktree |
| **نقل Worktree** | `git worktree move <old> <new>` | قص ولصق المجلد من File Explorer |
| **تنظيف بعد الدمج** | التحقق من `branch --merged origin/main` ثم `git worktree remove` ثم `git branch -d` | `git branch -D` أو `Remove-Item -Recurse -Force` دون تحقق |
| **وجود اعتمادية غير مدمجة** | توثيق الاعتمادية والاتفاق على خطة الدمج قبل إنشاء الفرع | بناء فرع الميزة الجديدة فوق فرع ميزة غير مدمجة تلقائياً |
