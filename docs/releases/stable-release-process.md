# إجراءات ومعايير الإصدار المستقر — Stable Release & Baseline Process

---

## 1. تعريف النسخة المستقرة (What is a Stable Release?)

تعتبر النسخة مستقرة في منصة حمولة وتصلح للتحديث على فرع `main` فقط عند استيفاء الشروط التالية مجتمعة:
1. **اكتمال كافة ميزات الموديول:** انتهاء كافة متطلبات النطاق الوظيفي المعتمد في الـ Milestone.
2. **سلامة البناء الكاملة:** بناء كافة المشاريع بدون أخطاء أو تحذيرات حرجة.
3. **نجاح 100% لجميع الاختبارات:** اجتياز كامل حزم اختبارات الوحدة، المكونات، والتكامل.
4. **مطابقة العقود والـ Endpoints:** توافق الواجهات التام مع أحدث نسخة من الباك إند وعقوده.
5. **خلو المستودع من الأسرار والملفات المؤقتة:** التأكد من تفعيل `.gitignore` ونظافة السجل.

---

## 2. إجراءات تحديث `main` وإصدار النسخة

1. التأكد من دمج كافة فروع الميزات في فروع الموديولات الخاصة بها عبر Merge Commits.
2. تشغيل الاختبارات الشاملة على فروع الموديولات.
3. فتح Pull Request لدمج الموديول في `main`.
4. مراجعة واعتماد الـ PR ودمجه بـ **Merge Commit**.
5. رفع التحديث إلى GitHub: `git push origin main`.
6. تثبيت Tag الإصدار (مثل `v1.0.0-foundation`) عند الحاجة:
   ```powershell
   git tag -a v1.0.0-foundation -m "release: stable foundation of Hamoola platform"
   git push origin v1.0.0-foundation
   ```

---

## 3. آلية تحديث وتثبيت Git Submodule للباك إند

عند تحديث الباك إند واعتماد نسخة جديدة مستقرة منه في `hamula-backend`:
1. الانتقال إلى مجلد الباك إند داخل المستودع الرئيسي:
   ```powershell
   cd Hamoola-Backend
   git checkout main
   git pull origin main
   cd ..
   ```
2. تسجيل مرجع الـ Gitlink الجديد في المستودع الرئيسي:
   ```powershell
   git add Hamoola-Backend
   git commit -m "chore(project): update backend submodule to latest stable commit"
   git push origin main
   ```
