# Hamoola WebShared — مكتبات الواجهة المشتركة

تجمع هذه الحزمة المكونات العامة ونظام التصميم وبنية الـ API وPWA المشتركة بين بوابات الويب:
- `OfficeWeb` (`TransportOffice`)
- `TransportCompanyWeb` (`TransportCompany`)
- `CommercialWeb` (`CompanyMerchant`)
- *(وقابلة للاستهلاك لاحقاً من `AdminWeb` عند المواءمة التدريجية)*

## 1. البنية والحدود الصارمة
- **`tokens/` (`@hamoola/tokens`):** متغيرات Tailwind v4 `@theme` والألوان والخطوط (`Cairo`) والحركات وأنماط كل بوابة.
- **`ui/` (`@hamoola/web-ui`):** مكونات واجهة مجردة خالية من أي Business Logic أو Routes:
  `Button`, `Input`, `Select`, `Textarea`, `Card`, `Badge`, `VerificationStatusBadge`, `Dialog`, `Drawer`, `DataTable`, `StateFeedback`, `SessionEvictionModal`, `PwaUpdateBanner`, `PortalLayoutShell`.
- **`core/` (`@hamoola/web-core`):** أنواع API المشتركة، مصنع `createApiClient` (تجديد التوكن وترويسات الجهاز وطرد الجلسة)، دوال التحقق (`validators`)، ودعم PWA (`Prompt-on-Update` و`IndexedDB` drafts).

**ممنوع** وضع شاشات، أو تدفقات أعمال، أو Navigation مقيد بقطاع محدد داخل `WebShared/`.

## 2. آلية الاستهلاك في كل تطبيق
يستهلك كل تطبيق الحزم مباشرةً عبر المسار النسبي `../../WebShared/...` المعرّف في:
- `tsconfig.app.json` (`paths`: `@hamoola/web-ui`, `@hamoola/web-core`, `@hamoola/tokens/*`)
- `vite.config.ts` (`resolve.alias` مع ربط `react` و`react-dom` و`lucide-react` بـ `node_modules` الخاص بالتطبيق)
- `src/index.css` عبر `@import "../../../WebShared/tokens/hamoola-tokens.css";` و`@source "../../../WebShared/ui/src";`

> بما أن المسار النسبي `../../WebShared/...` متطابق في المستودع الموحّد (`main`) وفي كل Worktree معزول عند وجود `WebShared/` في جذره، فإن كل فرع معزول يُبنى مستقلاً 100% دون الحاجة لحزم npm خارجية.

## 3. الاختبار والتحديث والمزامنة
1. اختبر التعديلات المشتركة عبر فحص TypeScript والبناء في التطبيقات المستهلكة:
   ```powershell
   npm run build
   ```
2. اختبر دوال التحقق والمكونات المشتركة:
   ```powershell
   node --test WebShared/core/tests/validators.test.mjs
   ```
3. عند تعديل `WebShared/`، حدّث نسخة `WebShared/` المتزامنة في فروع الويب الأخرى عبر:
   ```powershell
   powershell -ExecutionPolicy Bypass -File ./scripts/sync-web-shared.ps1
   ```
