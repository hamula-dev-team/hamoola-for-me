# `hamoola_design_system`

حزمة نظام التصميم المشتركة لتطبيقات حمولة:
- الألوان، الخطوط، الأبعاد، والسمات (`AppColors`, `AppTypography`, `AppDimensions`, `AppTheme`).
- نقاط التوقف والاستجابة (`AppBreakpoints`).
- الترجمة (`AppLocalizations`) والمكونات البصرية المشتركة (`CenteredErrorOverlay`, `DraftStatusBanner`, `ProtectedDocumentPreviewSheet`).


## عزل هوية التطبيقات

- تستخدم `ShipperApp` الثيم `ShipperTheme.lightTheme` ولوحة `ShipperColors` (الأزرق والذهبي).
- تستخدم `DriverApp` الثيم `DriverTheme.lightTheme` ولوحة `DriverColors` (الذهبي الملكي والفولاذي).
- تبقى الخطوط والمقاسات ونقاط الاستجابة والمكونات العامة ضمن الحزمة المشتركة.
- تستمد المكونات المشتركة ألوان الهوية من `Theme.of(context).colorScheme`، وتستمد ألوان الحالات من `AppSemanticColors`، ولا تفترض لوناً رئيسياً ثابتاً.
- `AppColors` و`AppTheme` محفوظان مؤقتاً للتوافق مع شاشات المصادقة القديمة التي لم تُرحّل بعد. لا تستخدمهما في جذور التطبيقات أو المكونات المشتركة الجديدة.
- بعض القيم المحايدة في `ShipperColors` ما زالت مستندة إلى مقترحات الوثيقة، ولم تتحول إلى قرار تصميم معتمد.
- تظل شاشات `FlutterShared/hamoola_auth` بحاجة إلى ترحيل مستقل من الرموز الثابتة إلى الثيم النشط؛ لم تُغيّر في هذه المرحلة حتى لا تتغير ألوانها قبل مراجعتها.
