# منصة حمولة — Hamoola Platform

المستودع الرئيسي الموحد لواجهات الويب، تطبيق الموبايل، الحزمة المشتركة، والوثائق المرجعية المعتمدة لمنصة **حمولة (Hamoola)** للخدمات اللوجستية ونقل البضائع.

---

## 1. بنية المنصة المعتمدة

```text
HamoolaProject/ (main — المرجع الموحد الكامل)
├── MainWeb/hamoola-main-web/        # البوابة التعريفية والدخول الموحد للويب (منفذ 3004)
├── ShipperWeb/hamoola-shipper-web/  # بوابة الشاحن الموحدة: عادي + ملف تجاري (منفذ 3003)
├── PartnerWeb/hamoola-partner-web/  # بوابة شريك النقل الموحدة: شركة / مكتب (منفذ 3001)
├── AdminWeb/hamoola-admin-web/      # لوحة تحكم الإدارة المعزولة أمنياً (منفذ 3000)
├── Hamoola-Backend/                 # مساحة الباك إند النظيفة على فرع Hamoola/Backend (منفذ 5223)
├── Mobile/hamoola-mobile/           # تطبيق الموبايل Flutter (التصميم الحالي دون ربط باك إند)
├── WebShared/                       # المكونات والرموز والعقود المشتركة (@hamoola/tokens, web-ui, web-core)
├── docs/                            # مجلد التوثيق الوحيد على main
│   ├── القرارات/DEC-BE-001-دورة-حياة-الحمولة-الكاملة.md
│   ├── WORKFLOW.md                  # الدليل الشامل للعمل (Git, Worktrees, WebShared, Docker, CI)
│   ├── AI_CONTEXT.md                # السياق المعماري للوكلاء والمطورين
│   └── FRONTEND_API_HANDOFF.md      # دليل ربط الباك إند بالواجهات الجاهزة
├── .antigravity/rules.md            # القواعد الدستورية غير القابلة للتفاوض
├── AGENTS.md                        # إرشادات الوكلاء ومصفوفة المهارات (Skills)
├── docker-compose.dev.yml           # تشغيل بوابات الويب الأربع عبر Docker
├── scripts/                         # سكربتات الأتمتة (setup-worktrees.ps1, ...)
└── .github/                         # بوابات الحماية وCI وقوالب PRs وIssues
```

---

## 2. التشغيل السريع (Quick Start)

### أ. تشغيل جميع بوابات الويب عبر Docker (وضع Frontend Mock الجاهز)
```powershell
docker compose -f docker-compose.dev.yml up -d --build
```
- **البوابة الرئيسية والدخول الموحد (`MainWeb`):** `http://localhost:3004` *(تفتح منه تلقائياً `/shipper` و`/partner` تحت نفس الأصل)*
- **بوابة الشاحن (`ShipperWeb` مباشر):** `http://localhost:3003/shipper/`
- **بوابة شريك النقل (`PartnerWeb` مباشر):** `http://localhost:3001/partner/`
- **بوابة الإدارة المعزولة (`AdminWeb`):** `http://localhost:3000` *(وصول مباشر مستقل دون روابط من البوابة العامة)*

### ب. تشغيل بوابة واحدة محلياً بدون Docker
```powershell
cd MainWeb/hamoola-main-web   # أو ShipperWeb / PartnerWeb / AdminWeb
npm install
npm run dev
```

### ج. إعداد بيئة التطوير مع `git worktree`
```powershell
powershell -ExecutionPolicy Bypass -File ./scripts/setup-worktrees.ps1
```
للتفاصيل الكاملة حول الفروع، `WebShared`، الـ CI، وآلية الربط بالباك إند لاحقاً: راجع [docs/WORKFLOW.md](./docs/WORKFLOW.md) و[docs/FRONTEND_API_HANDOFF.md](./docs/FRONTEND_API_HANDOFF.md).
