# إجراءات ومعايير الإصدار المستقر — Stable Release & Baseline Process

---

## 1. متى نُحدّث `main`؟ (إيقاع التزامن المعتمد للفريق)

- **التزامن اليومي بين المطورين لا يمر عبر `main`:** كل مطور يرفع ويسحب يومياً على الفروع المعزولة الخاصة بكل مسار (`Hamoola/Backend`, `frontend/mobile`, `frontend/admin-web`, `frontend/office-web`, `docs/backend-decisions-scenarios`).
- **يُحدّث `main` فقط عند إحدى المحطات الأربع التالية:**
  1. اكتمال شريحة عمل أو ميزة متكاملة (`Slice / Milestone`).
  2. ربط وتوافق تغييرات متقابلة بين الباك إند والواجهات (`Cross-System Sync`).
  3. جاهزية نسخة لاختبار تكاملي شامل أو عرض/إصدار (`QA / Demo / Release Baseline`).
  4. مزامنة دورية أسبوعية عند استقرار عدة فروع معزولة.

---

## 2. معايير اعتماد النسخة المستقرة

تعتبر النسخة مستقرة وجاهزة للدمج في فرع `main` فقط عند استيفاء:
1. **اكتمال ميزات المشروع/الموديول** بالكامل واجتياز المراجعة.
2. **بناء الحل بنجاح 100%** (0 Errors) في المشاريع المحدّثة (`dotnet build Hamoola.slnx`، `npm run build`، `flutter analyze`).
3. **نجاح الاختبارات الآلية** للواجهات والباك إند (والمعمارية `ArchitectureTests`).
4. **تطابق العقود والواجهات** بنسبة 100% بين الواجهات والباك إند.

---

## 3. إجراءات تحديث `main` بالنسخة الكاملة والأحدث

> [!IMPORTANT]
> لأن الفروع الخمسة (`Hamoola/Backend`, `frontend/admin-web`, `frontend/office-web`, `frontend/mobile`, `docs/backend-decisions-scenarios`) فروع **معزولة بمجلداتها فقط**، يُحظر تنفيذ `git merge` مباشر منها إلى `main`. يتم التحديث دائماً عبر **لقطة تجميع آمنة** (`release/sync-...`).

1. التأكد من أن كل فرع معزول على `origin` يحتوي نسخته المستقرة والمختبرة بعد دمج فروع الميزات (`feature/*`) الخاصة به.
2. من جذر `HamoolaProject` على `main` المحدث، معاينة وتوليد فرع التجميع الآمن:
   ```powershell
   cd D:\None\HamoolaProject
   git pull --ff-only origin main

   # معاينة التغييرات أولاً
   powershell -ExecutionPolicy Bypass -File ./scripts/prepare-main-release.ps1 -DryRun

   # إنشاء ورفع فرع التجميع release/sync-YYYY-MM-DD
   powershell -ExecutionPolicy Bypass -File ./scripts/prepare-main-release.ps1
   ```
3. مراجعة التغييرات وفتح **Pull Request** على GitHub:  
   `base: main` ⟵ `compare: release/sync-YYYY-MM-DD`.
4. الدمج بـ **Merge Commit** (مع حذف الفرع المؤقت `release/sync-...` بعد إتمام الدمج).
5. سحب التحديث في النسخة الكاملة المحلية:
   ```powershell
   cd D:\None\HamoolaProject
   git pull --ff-only origin main
   ```
