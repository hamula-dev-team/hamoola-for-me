# 06 — إدارة الحالة والتنقل

## الحالة

1. **داخل الشاشة:** setState وTextEditingController وFocusNode وTimer لحالات إدخال، tabs، modals، تحميل تجريبي وتقدم.
2. **بين الشاشات:** singleton ChangeNotifier stores:
   - AuthSimulationStore للمستخدمين والجلسة والتحقق.
   - MerchantSimulationStore للحمولات/الطلبات/العروض/المحافظ وحالات الدفع والرحلات والتقييم.
   - DriverSimulationStore للفرص والعروض والطلبات المباشرة والرحلات والمفضلة.
3. **بعد إعادة التشغيل:** SQLite للكيانات التي أضيفت لها DAOs، وSharedPreferences لحالة Onboarding ومعرّف المستخدم. الاستمرارية جزئية وليست لكل حالة.

## ما ينجح في النموذج

- الشاشات المختلفة يمكنها رؤية التغييرات المحلية في Store مشترك.
- توجد resetToDemo/loadFromDatabase لتجهيز بيانات العرض.
- بعض خطوات الطلب والدفع والرحلة تختبر كعمليات محلية، ولها تغطية test في المصدر.

## الحدود والمخاطر

- الوصول المباشر إلى Singleton يمنع عزل feature أو تبديل مصدر البيانات.
- ليست كل القوائم متسقة في persistence: عروض وطلبات السائق المباشرة والمفضلة تبقى في الذاكرة؛ الرحلات لها DAO؛ الطلبات والمحافظ وبعض العروض لها DAO.
- توجد بيانات demo في أكثر من نموذج/seeder/screen؛ ليس هناك حسم موحد لمصدر الحقيقة.
- الأخطاء تُخفى في persistence ببعض catchError، فلا تتطابق النتيجة المرئية بالضرورة مع المخزون المحلي.
- لا lifecycle لـremote loading/success/error لأن العمليات remote غير موجودة.
- الاعتماد flutter_bloc غير مستخدم في lib؛ لا يصح وصف الحالة الفعلية بأنها BLoC.

## التنقل الفعلي

GoRouter واحد مركزي بمسارات لكل دور. التوجيه يعتمد على named constants String وextra/query، مع callbacks. يوجد redirect لتخطي onboarding للمستخدم العائد، لكن لا يوجد auth/role guard عام. context.push يحافظ على stack، وcontext.go يستبدله؛ بعض المسارات تأتي عبر Navigator داخل الشاشة.

## تحسينات مقترحة عند الانتقال

- اختيار وحدة حالة feature-level قابلة للحقن (Cubit/ChangeNotifier أو غيرها وفق قرار الفريق).
- تعريف حالات صريحة مثل Initial/Loading/Success/Failure عند وجود عملية async.
- حصر البيانات العابرة في route arguments typed وتجنب fallback إلى demo بصمت في روابط production.
- إبقاء cache/drafts المحلية منفصلة عن حالة الخادم وكتابة سياسة sync/conflict قبل دعم offline.
