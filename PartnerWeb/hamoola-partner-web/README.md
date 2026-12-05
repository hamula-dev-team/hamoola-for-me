# Hamoola Transport Office Web

بوابة مكتب النقل هي Web Application مستقلة مبنية باستخدام React وTypeScript وVite وTailwind CSS. تتكامل مع Backend الشامل عبر ASP.NET Core REST APIs.

هذا التطبيق يخص مكتب النقل فقط. اعتماد هذه التقنية لا يغير تطبيق Mobile المبني بـFlutter أو AdminWeb.

## تشغيل محلي

من مجلد المشروع:

    npm install
    npm run dev

أوامر المشروع:

| الأمر | الغرض |
|---|---|
| npm run dev | تشغيل Vite للتطوير |
| npm run build | تشغيل فحص TypeScript وإنشاء build |
| npm run preview | معاينة build محليًا |
| npm run test:e2e | تشغيل Playwright E2E |

يحوّل إعداد Vite (`port: 3001`) طلبات `/api` في التطوير إلى Backend محلي على `http://localhost:5223`. إعداد نشر الإنتاج وعنوان API خارج بيئة Vite يحتاج إلى إعداد نشر موثق؛ لا تفترض أن proxy التطوير هو عقد الإنتاج.

> **الدليل الرسمي الموحد للفريق:** لإعداد Docker والباك إند وPostgreSQL (`5434`) وإرشادات Git اليومية، راجع `docs/DEVELOPMENT_WORKFLOW.md` على فرع `main` (لا يتضمن فرع `frontend/office-web` المعزول مجلد `docs/` الرئيسي محلياً).

## تنظيم المصدر الحالي

المجلد src مقسم إلى:

- app: تركيب التطبيق.
- core: التوجيه والمصادقة وعميل API.
- features: auth وonboarding وverification وdashboard وorders.
- shared: مكونات وأدوات مشتركة.

صفحات الحساب والتحقق ورفع المستندات تتصل بواجهات Backend. واجهة الطلبات موجودة، لكن بعض قراءاتها وإجراءاتها ما زالت تعتمد على demo/mock وlocalStorage؛ لا تعتبر بيانات الطلبات المحلية سجلًا محفوظًا في Backend.

لا تستخدم هذا الوصف لتفترض جاهزية كل شاشة أو اكتمال كل workflow. راجع مصفوفة [تكامل API](../docs/project-assessment/06-api-integration-matrix.md) و[ملخص التقييم](../docs/project-assessment/01-executive-summary.md).

## الوثائق والقرارات

- [فهرس وثائق OfficeWeb](../docs/README.md)
- [ADR-001: قرار React + TypeScript](../docs/ADR-001-react-typescript-office-web.md)
- [معمارية الواجهة](../docs/frontend-architecture.md)
- [التصميم والواجهة](../docs/design-system.md)

لا يضيف هذا README مكتبة لإدارة الحالة أو تغييرًا في قواعد العمل أو عقود API.

