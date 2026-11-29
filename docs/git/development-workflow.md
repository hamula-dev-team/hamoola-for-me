# سير العمل اليومي للـ Git — Daily Git Development Workflow

هذا هو الدليل التشغيلي المعتمد للعمل اليومي بين أعضاء الفريق (ووكلاء الذكاء الاصطناعي) داخل مستودع **HamoolaProject** بنظام **الفروع المعزولة** و**مجلدات العمل المستقلة (`git worktree`)**.

---

## 1. الخريطة الأساسية للمجلدات والفروع (تُضبط مرة واحدة على كل جهاز)

يعتمد المشروع في `HamoolaProject` على مبدأ واضح يمنع تداخل الملفات أو أخطاء الـ IDE:
- **الفرع `main`** يحتوي على **كامل المنصة** (`AdminWeb` + `OfficeWeb` + `Mobile` + `Hamoola-Backend` + `docs`).
- **كل فرع تطويري معزول** يحتوي **مجلده ووثائقه فقط** (ولا يحتوي على بقية الأنظمة).
- **لتفادي حذف الملفات عند تبديل الفروع داخل Visual Studio أو VS Code**، نربط كل فرع بمجلده الدائم عبر `git worktree`:

| المشروع / الغرض | المجلد المحلي على القرص | الأداة المقترحة | الفرع المثبّت عليه |
| :--- | :--- | :--- | :--- |
| **المنصة كاملة (للقراءة والتكامل وإصدار `main`)** | `D:\None\HamoolaProject` | أي محرر / طرفية | `main` |
| **الباك إند (`.NET 10`)** | `D:\None\Hamoola-Worktrees\Backend` | **Visual Studio** (`Hamoola-Backend/Hamoola.slnx`) | `Hamoola/Backend` |
| **لوحة تحكم الإدارة (`React`)** | `D:\None\Hamoola-Worktrees\AdminWeb` | VS Code / Terminal | `frontend/admin-web` |
| **بوابة مكاتب وشركات النقل (`React`)** | `D:\None\Hamoola-Worktrees\OfficeWeb` | VS Code / Terminal | `frontend/office-web` |
| **تطبيق الموبايل (`Flutter`)** | `D:\None\Hamoola-Worktrees\Mobile` | VS Code / Android Studio | `frontend/mobile` |
| **وثائق القرارات والسيناريوهات** | عبر `worktree` مؤقت عند الحاجة | محرر Markdown | `docs/backend-decisions-scenarios` |

> [!IMPORTANT]
> **القواعد الذهبية الثلاث للعمل اليومي:**
> 1. **لا تحذف `D:\None\HamoolaProject` أبداً:** فهو يحمل قاعدة `.git` الأصلية التي تعتمد عليها كل مجلدات `Hamoola-Worktrees`.
> 2. **لا تبدّل الفروع بين المشاريع داخل نفس المجلد:** اعمل دائماً داخل الـ Worktree المخصص للمشروع الذي تعدّله.
> 3. **لا تدمج الفروع المعزولة مباشرةً في `main`:** لأن كل فرع معزول يحوي في تاريخه حذف المجلدات الأخرى؛ التحديث إلى `main` يتم حصراً عبر سكربت التجميع الآمن (`release/sync-...` ← PR).

### إعداد الجهاز الجديد لأول مرة (One-Time Machine Setup)

```powershell
# 1. استنساخ المستودع على main في المجلد الأساسي
git clone https://github.com/hamula-dev-team/HamoolaProject.git D:\None\HamoolaProject
cd D:\None\HamoolaProject
git fetch origin --all --prune

# 2. إنشاء مجلدات العمل المعزولة الأربعة
New-Item -ItemType Directory -Force -Path D:\None\Hamoola-Worktrees | Out-Null
git worktree add D:\None\Hamoola-Worktrees\Backend   Hamoola/Backend
git worktree add D:\None\Hamoola-Worktrees\AdminWeb  frontend/admin-web
git worktree add D:\None\Hamoola-Worktrees\OfficeWeb frontend/office-web
git worktree add D:\None\Hamoola-Worktrees\Mobile    frontend/mobile
```

---

## 2. دليل العمل اليومي حسب كل مجلد وفرع

### أ. مجلد الباك إند — `D:\None\Hamoola-Worktrees\Backend` (فرع `Hamoola/Backend`)

هذا هو المجلد المشترك بينك وبين زميلك في تطوير الباك إند. افتح الحل دائماً من:  
`D:\None\Hamoola-Worktrees\Backend\Hamoola-Backend\Hamoola.slnx`.

#### تهيئة البيئة المحلية لأول مرة (أو بعد سحب تحديثات DevOps)
```powershell
cd D:\None\Hamoola-Worktrees\Backend\Hamoola-Backend
powershell -ExecutionPolicy Bypass -File ./scripts/setup-dev-secrets.ps1
docker compose up -d postgres
powershell -ExecutionPolicy Bypass -File ./scripts/apply-migrations.ps1
```
*(راجع الدليل الكامل: [DEVELOPMENT_ENVIRONMENT_AND_DOCKER_STANDARDIZATION.md](../../Hamoola-Backend/docs/DEVELOPMENT_ENVIRONMENT_AND_DOCKER_STANDARDIZATION.md)).*

#### الحالة 1: عمل يومي سريع ومباشر على `Hamoola/Backend` (بدون تعديلات غير محفوظة لدى زميلك أو معك)
```powershell
cd D:\None\Hamoola-Worktrees\Backend

# 1. اسحب آخر تعديلات زميلك قبل البدء أو قبل الدفع
git pull --rebase origin Hamoola/Backend

# 2. تحقق من البناء والاختبارات (مع تشغيل Docker postgres على 5434)
dotnet build Hamoola-Backend/Hamoola.slnx
dotnet test Hamoola-Backend/Hamoola.slnx --no-build

# 3. احفظ وارفع تعديلاتك
git status --short
git add .
git commit -m "fix(identity): clarify otp rate limit response (Relates to #14)"
git push origin Hamoola/Backend
```

#### الحالة 2: لديك تعديلات غير محفوظة بـ Commit، ورفع زميلك تحديثات جديدة إلى GitHub
**القاعدة:** لا تفقد تعديلاتك أبداً؛ احفظها مؤقتاً بـ `stash` ثم اسحب ثم أعدها:
```powershell
cd D:\None\Hamoola-Worktrees\Backend

# 1. احفظ تعديلاتك الحالية مع أي ملفات جديدة أنشأتها
git stash push -u -m "wip-before-sync"

# 2. اجلب تحديثات زميلك بأمان
git pull --rebase origin Hamoola/Backend

# 3. أرجع تعديلاتك فوق النسخة المحدثة
git stash pop
```
- إذا ظهر تعارض (`CONFLICT`) في ملف، افتحه وحل علامات `<<<<<<<` / `>>>>>>>` ثم تأكد من نجاح `dotnet test`.
- بعد التأكد، احذف النسخة المؤقتة إذا لم تُحذف تلقائياً (`git stash drop`).

#### الحالة 3: ميزة كبيرة تستغرق عدة أيام (`feature/backend/issue-X-...`)
عندما تعمل على ميزة كبيرة لا تريد دفعها ناقصة إلى `Hamoola/Backend`:
```powershell
cd D:\None\Hamoola-Worktrees\Backend
git pull --rebase origin Hamoola/Backend

# 1. إنشاء فرع ميزة من نفس الـ Worktree (يبقى معزولاً للباك إند فقط)
git checkout -b feature/backend/issue-30-trip-settlement

# 2. نفّذ الكود والاختبارات وارفع فرع الميزة
dotnet test Hamoola-Backend/Hamoola.slnx
git add .
git commit -m "feat(finance): implement trip settlement calculation (Fixes #30)"
git push -u origin feature/backend/issue-30-trip-settlement
```
- افتح **Pull Request** على GitHub: `base: Hamoola/Backend` ⟵ `compare: feature/backend/issue-30-trip-settlement` وادمج بـ **Merge Commit**.
- **لا تنسَ إرجاع هذا الـ Worktree لفرعه الأساسي بعد الدمج:**
  ```powershell
  git checkout Hamoola/Backend
  git pull --ff-only origin Hamoola/Backend
  git branch -d feature/backend/issue-30-trip-settlement
  ```

---

### ب. مجلد بوابة الإدارة — `D:\None\Hamoola-Worktrees\AdminWeb` (فرع `frontend/admin-web`)

يحتوي على `AdminWeb/` و`docs/` الخاصة بتصميم بوابة الإدارة فقط.

#### العمل اليومي والتحقق
```powershell
cd D:\None\Hamoola-Worktrees\AdminWeb
git pull --rebase origin frontend/admin-web

# تشغيل/فحص الواجهة قبل الدفع
cd AdminWeb/hamoola-admin-web
npm install        # عند وجود تغييرات في package.json فقط
npm run build
cd ..\..

git add AdminWeb docs
git commit -m "feat(admin-web): enhance verification review drawer (Relates to #21)"
git push origin frontend/admin-web
```

#### لميزة كبيرة في بوابة الإدارة (`feature/admin-web/...`)
```powershell
cd D:\None\Hamoola-Worktrees\AdminWeb
git pull --rebase origin frontend/admin-web
git checkout -b feature/admin-web/issue-28-audit-filters
# ... التطوير والاختبار ثم الدفع ...
git push -u origin feature/admin-web/issue-28-audit-filters
```
- افتح PR إلى **`frontend/admin-web`**، وبعد دمجه نفّذ:
  ```powershell
  git checkout frontend/admin-web
  git pull --ff-only origin frontend/admin-web
  git branch -d feature/admin-web/issue-28-audit-filters
  ```

---

### ج. مجلد بوابة مكاتب وشركات النقل — `D:\None\Hamoola-Worktrees\OfficeWeb` (فرع `frontend/office-web`)

يحتوي على `OfficeWeb/` و`docs/` الخاصة بتصميم بوابة المكاتب والشركات فقط.

#### العمل اليومي والتحقق
```powershell
cd D:\None\Hamoola-Worktrees\OfficeWeb
git pull --rebase origin frontend/office-web

cd OfficeWeb/hamoola-office-web
npm install        # عند تغير الاعتماديات فقط
npm run build
# وعند توفر اختبارات E2E للميزة:
# npx playwright test
cd ..\..

git add OfficeWeb docs
git commit -m "feat(office-web): refine private loads filters (Relates to #25)"
git push origin frontend/office-web
```

#### لميزة كبيرة في بوابة المكاتب (`feature/office-web/...`)
```powershell
cd D:\None\Hamoola-Worktrees\OfficeWeb
git pull --rebase origin frontend/office-web
git checkout -b feature/office-web/issue-25-live-trip-map
# ... التطوير ثم الدفع ...
git push -u origin feature/office-web/issue-25-live-trip-map
```
- افتح PR: `base: frontend/office-web` ⟵ `compare: feature/office-web/issue-25-live-trip-map`.
- **تأكيد مهم:** يدمج Git هذا الـ PR بسلاسة تامة (`✓ Able to merge`) ودون أي حذف لمجلدات، لأن كلا الفرعين معزول بنفس الهيكل (`OfficeWeb/` و`docs/`).
- بعد الدمج: `git checkout frontend/office-web` ثم `git pull --ff-only origin frontend/office-web` ثم `git branch -d feature/office-web/issue-25-live-trip-map`.

---

### د. مجلد تطبيق الموبايل — `D:\None\Hamoola-Worktrees\Mobile` (فرع `frontend/mobile`)

يحتوي على `Mobile/` و`docs/` الخاصة بتصميم الموبايل فقط.

#### العمل اليومي والتحقق
```powershell
cd D:\None\Hamoola-Worktrees\Mobile
git pull --rebase origin frontend/mobile

cd Mobile/hamoola-mobile
flutter pub get    # عند تغير pubspec.yaml فقط
flutter analyze
flutter test
cd ..\..

git add Mobile docs
git commit -m "feat(mobile): improve trip tracking status banner (Relates to #19)"
git push origin frontend/mobile
```

#### لميزة كبيرة في الموبايل (`feature/mobile/...`)
```powershell
cd D:\None\Hamoola-Worktrees\Mobile
git pull --rebase origin frontend/mobile
git checkout -b feature/mobile/issue-32-driver-trips
# ... التطوير والفحص ثم الدفع ...
git push -u origin feature/mobile/issue-32-driver-trips
```
- افتح PR إلى **`frontend/mobile`**، وبعد الدمج أرجع الـ Worktree إلى `frontend/mobile` واحذف فرع الميزة.

---

### هـ. فرع القرارات والسيناريوهات — `docs/backend-decisions-scenarios`

يحتوي في جذره على مجلد `backend-decisions-scenarios/` فقط (والذي يناظر `docs/backend-decisions-scenarios/` على `main`).

```powershell
# تحديثه بأمان عبر worktree مؤقت عند تعديل حزمة القرارات فقط
cd D:\None\HamoolaProject
git worktree add "$env:TEMP\wt-decisions" docs/backend-decisions-scenarios
# ... تعديل الملفات داخل %TEMP%\wt-decisions\backend-decisions-scenarios\ ...
git -C "$env:TEMP\wt-decisions" add .
git -C "$env:TEMP\wt-decisions" commit -m "docs(decisions): update scenario rules"
git -C "$env:TEMP\wt-decisions" push origin docs/backend-decisions-scenarios
git worktree remove "$env:TEMP\wt-decisions"
```

---

## 3. مجلد المنصة الكاملة — `D:\None\HamoolaProject` (فرع `main`) وآلية التجميع الآمن

### الاستخدام اليومي لـ `D:\None\HamoolaProject`
- يُفتح عند اختبار النظام كاملاً معاً (الباك إند + الويب + الموبايل) أو لمراجعة التوثيق العام في `docs/`.
- لتحديثه بعد اعتماد أي Pull Request في `main`:
  ```powershell
  cd D:\None\HamoolaProject
  git pull --ff-only origin main
  ```

### متى نسحب من الفروع المعزولة؟ ومتى نُحدّث `main`؟ (سياسة التزامن الثابتة للفريق)

> [!IMPORTANT]
> **القاعدة المعتمدة للتنسيق اليومي بين أعضاء الفريق:**
> - **التطوير والتزامن اليومي يتم على الفروع المعزولة مباشرةً، وليس عبر `main`.**  
>   إذا رفع أحد أعضاء الفريق تعديلاً على الباك إند (`Hamoola/Backend`) والموبايل (`frontend/mobile`) مثلاً، فإنه يرفع كل تعديل على **فرعه المعزول فقط**؛ ومن يريد سحب هذا الشغل يومياً يسحبه من الـ Worktree الخاص بكل فرع (`git pull --rebase origin Hamoola/Backend` في `Worktrees/Backend`، و`git pull --rebase origin frontend/mobile` في `Worktrees/Mobile`) دون الحاجة لتحديث `main` في كل مرة.
> - **تحديث `main` يتم في نقاط التكامل والاعتماد (`Release Sync`):**  
>   يُحدّث `main` عبر [prepare-main-release.ps1](../../scripts/prepare-main-release.ps1) + Pull Request فقط عند تحقق إحدى الحالات الأربع التالية:
>   1. **اكتمال شريحة أو ميزة مكتملة (`Slice / Milestone Completion`).**
>   2. **توافق واجهات مع باك إند (`Cross-System Integration`):** مثل تعديل API وربطه بواجهة الويب أو الموبايل وتثبيت نسخة متوافقة من الكل.
>   3. **قبل اختبار شامل أو عرض/تسليم نسخة (`QA / Demo / Release Baseline`).**
>   4. **تجميع دوري (مثلاً نهاية الأسبوع)** إذا تراكمت تعديلات مستقرة في أكثر من فرع حتى لا يبتعد `main` طويلاً.

### خطوات تنفيذ `Release Sync` لتحديث `main` من الفروع المعزولة

عندما يتحقق أحد المعايير الأربعة أعلاه وتريدون تحديث `main` بالنسخة الكاملة والأحدث:

1. **ممنوع** تنفيذ `git merge origin/Hamoola/Backend` أو `git merge origin/frontend/office-web` داخل `main`؛ لأن ذلك سيحذف بقية المشاريع أو يعطي `Can't automatically merge`.
2. **استخدم سكربت الأتمتة المعتمد من جذر `D:\None\HamoolaProject`:**
   ```powershell
   cd D:\None\HamoolaProject

   # لمعاينة ما سيتغير في main أولاً دون أي Commit أو Push:
   powershell -ExecutionPolicy Bypass -File ./scripts/prepare-main-release.ps1 -DryRun

   # لإنشاء فرع التجميع release/sync-YYYY-MM-DD ورفعه تلقائياً:
   powershell -ExecutionPolicy Bypass -File ./scripts/prepare-main-release.ps1
   ```
3. ينفّذ السكربت ما يلي بأمان داخل `worktree` مؤقت (دون لمس ملفاتك غير المتتبعة أو `.env`):
   - ينشئ فرع `release/sync-YYYY-MM-DD` انطلاقاً من `origin/main`.
   - يستخرج أحدث لقطة من كل فرع معزول إلى مجلده الصحيح عبر `git archive` (متضمناً وضع `backend-decisions-scenarios/` داخل `docs/backend-decisions-scenarios/`).
   - يفحص ألا تتسرب ملفات حساسة مثل `.env` أو مفاتيح API.
   - يدفع الفرع إلى `origin` ويطبع رابط إنشاء الـ **Pull Request**.
4. تفتح الرابط على GitHub (`base: main` ⟵ `compare: release/sync-...`)، وتضغط **Merge pull request** ثم **Delete branch** على GitHub.
5. أخيراً تحدّث `main` المحلي:
   ```powershell
   cd D:\None\HamoolaProject
   git pull --ff-only origin main
   ```

---

## 4. مرجع سريع لحل المشكلات الشائعة

| الموقف | السبب | الحل الصحيح فوراً |
| :--- | :--- | :--- |
| Visual Studio فتح `D:\None\HamoolaProject` وأظهر آلاف التغييرات عند تبديل الفرع | التبديل داخل مجلد واحد بين `main` وفرع معزول | أغلق الحل وافتح `Hamoola.slnx` من `D:\None\Hamoola-Worktrees\Backend\` فقط |
| ظهر `Can't automatically merge` عند فتح PR على GitHub | إما أن `base` و`compare` معكوسان، أو حاولت دمج فرع معزول مباشرة إلى `main` | لفرع ميزة: ادمج مع فرع مشروعه المعزول. ولتحديث `main`: استخدم `scripts/prepare-main-release.ps1` |
| `git push` رُفض لوجود commits جديدة من زميلك (`non-fast-forward`) | زميلك رفع تعديلاً على نفس الفرع قبلك | نفّذ `git stash push -u` (إن وجدت تعديلات غير محفوظة) ← `git pull --rebase origin <branch>` ← `git stash pop` ← `git push` |
| لا تريد نسيان أي ملف محلي مثل `.env` أو `google-maps-key.js` عند الدفع | ملفات أسرار محلية غير متتبعة | افحص `git status --short` دائماً قبل `git add`؛ ولا تقرب ملفات `.env` أو المفاتيح من Git |
