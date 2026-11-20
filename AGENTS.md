# Hamoola Backend — AI Agents Guidelines & Entry Point

مرحباً بك في مستودع **Hamoola Backend** (`Hamoola-Backend`).  
هذا المستند هو نقطة الدخول الإلزامية لجميع وكلاء الذكاء الاصطناعي (AI Agents) والمساعدين البرمجيين ومطوري الفريق.

---

## 1. القواعد الصارمة غير القابلة للتفاوض (Non-Negotiable Rules)

1. **قراءة التوثيق أولاً:** قبل إجراء أي تعديل، اقرأ وثائق المشروع في `docs/` وسجل القرارات المعمارية المعتمدة في `docs/02-القرارات-المعمارية/`.
2. **فحص Git Status:** افحص دائماً حالة الفرع والمستودع قبل بدء أي عمل عبر `git status`.
3. **الالتزام بفروع الميزات:** لا تعدل على `main` أو فروع الموديولات `module/*` مباشرة. أنشئ فرع الميزة الخاص بك من فرع الموديول المطابق:
   `main` ➔ `module/{module-name}` ➔ `feature/{module-name}/{feature-name}`.
4. **منع Force Push والحذف:** يُمنع منعاً باتاً استخدام `git push --force` أو حذف أي فرع بعد الدمج أو حذف تاريخ الـ Git.
5. **استمرار التخزين In-Memory:** التخزين الحالي هو In-Memory Storage محمي و Thread-Safe خلف واجهات (Interfaces) واضحة. يُمنع منعاً باتاً إدخال PostgreSQL أو EF Core Migrations في هذه المرحلة حتى اعتماد استقرار النماذج.
6. **عدم اختراع موديولات وهمية:** لا تنشئ موديولات غير معتمدة مثل `module/backend-foundation`؛ البنية المشتركة مدارة عبر `BuildingBlocks` و `Hamoola.API`.
7. **التحقق والاختبار الإلزامي:** لا يُقبل أي عمل دون تشغيل `dotnet build` و `dotnet test` والتحقق من نسبة نجاح 100% لجميع الاختبارات السابقة والجديدة.
8. **حدود التوقف الذاتي:** توقف واطلب توجيه المستخدم فقط عند القرارات التجارية، أو الصلاحيات، أو مخاطر فقدان البيانات. نفذ القرارات الفنية الروتينية باستقلالية واحترافية.

---

## 2. مهارة المشروع والمنهجية الهندسية

المشروع يتبع مهارة الشريك الهندسي:
`$engineering-partner` (`C:\Users\Mostafa Tonin\.gemini\config\skills\engineering-partner\SKILL.md`)
استخدمها كمنهجية تفكير وتنفيذ:
`inspect ➔ brief plan ➔ implement ➔ test ➔ review ➔ document ➔ handoff`

---

## 3. خريطة أدلة التطوير (Documentation Map)

| المستند | محتواه والغرض منه |
| :--- | :--- |
| [CONTRIBUTING.md](file:///D:/None/HamoolaProject/Hamoola-Backend/CONTRIBUTING.md) | دليل المساهمة وسير عمل Git التفصيلي للفريق والوكلاء |
| [backend-architecture.md](file:///D:/None/HamoolaProject/Hamoola-Backend/docs/architecture/backend-architecture.md) | المعمارية العامة للـ Modular Monolith والطبقات الأربع |
| [module-boundaries.md](file:///D:/None/HamoolaProject/Hamoola-Backend/docs/architecture/module-boundaries.md) | حدود الموديولات، مسؤولياتها، وقواعد الاتصال البيني عبر العقود |
| [branching-strategy.md](file:///D:/None/HamoolaProject/Hamoola-Backend/docs/git/branching-strategy.md) | استراتيجية الفروع والتسميات المعتمدة للباك إند |
| [backend-feature-development.md](file:///D:/None/HamoolaProject/Hamoola-Backend/docs/development/backend-feature-development.md) | الدليل الإرشادي لتنفيذ واختبار الميزات خطوة بخطوة |
| [backend-agent-guide.md](file:///D:/None/HamoolaProject/Hamoola-Backend/docs/ai/backend-agent-guide.md) | دليل عمل الوكلاء وسرب المهام (Swarm / Subagents) ومنع التعارضات |
