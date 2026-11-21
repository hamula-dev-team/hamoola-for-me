# 06 — المعمارية المنفذة فعليًا

## الخلاصة

المشروع منظم حسب الميزات، وفيه بعض مفاهيم الطبقات داخل الميزة، لكنه ليس تطبيق Clean Architecture أو BLoC مطبقًا كما تصفه بعض وثائقه. العرض (screens/widgets)، مخازن المحاكاة، وقواعد البيانات موجودة، لكن الحدود بينها غير ثابتة: الشاشات تصل إلى singletons، والمخازن تستعمل DAOs، والموجّه يركب callbacks وقواعد تنقل.

## مسار تنفيذ تقريبي

```mermaid
flowchart LR
    UI[Screen / Widget] --> Router[app_router.dart callbacks]
    Router --> Store[SimulationStore singleton]
    Store --> DAO[DAO]
    DAO --> SQLite[(SQLite محلية)]
    Store -. بعض الحالة .-> Memory[ذاكرة التطبيق]
    UI --> Pref[SharedPreferences]
```

لا توجد في المسار طبقة REST API أو Repository interface أو DTO mapping مثبتة. هذا رسم مبسط مستنتج من الاستدعاءات الظاهرة، وليس رسم runtime أو بنية إلزامية.

## التنظيم والفصل

- `lib/features/` يحتوي ميزات auth وonboarding وclient وmerchant وdriver وcommon، وتظهر مجلدات presentation وdomain/models في بعض الميزات.
- `lib/core/` يضم router وdatabase وstorage وtheme وresponsive وwidgets وutils.
- `*_simulation_store.dart` ليست Models صرفة: تحتوي محاكاة تدفقات/قواعد أعمال، إشعار تغييرات، وعمليات قراءة/كتابة عبر DAOs.
- `app_router.dart` مركزي كبير (نحو 995 سطرًا وفق الملف المفحوص) ويحتوي builders وتمرير بيانات وتحويلات وربط إجراءات.
- توجد تبعيات مباشرة بين الميزات: `DriverSimulationStore` يعتمد على `MerchantSimulationStore`، كما يستورد طبقة Flutter وDAO. `AuthUser` يرتبط بعناصر Flutter `Color` و`IconData`.
- `AppPreferences` يستورد المسارات من `app_router.dart` بينما الراوتر يستورد `AppPreferences`؛ توجد دورة اعتماد بين التخزين والتنقل.

## التخزين والتهيئة

`main.dart` يهيئ التطبيق وقاعدة SQLite ويزرع سجلات demo ويحمّل المخازن والتفضيلات قبل `runApp`. `AppDatabase` singleton. مخطط قاعدة البيانات يتضمن users وcargos وorders وtrips وwallet_transactions وrole_wallets. وجود SQLite هنا وسيلة محلية للنموذج، وليس دليلًا على عمل Backend.

`AppDatabase` يستخدم `sqflite_common_ffi` في بيئات desktop/test؛ كما يستورد `dart:io` ويفحص Web دون مسار بديل مكتمل مثبت. `_onUpgrade` يعيد استدعاء إنشاء الجداول `CREATE TABLE IF NOT EXISTS` ولا ينفذ ALTER/migration موثقة. هذا يحتاج اختبار ترقية فعلي قبل تغيير مخطط.

## التنقل

GoRouter معرف مركزيًا. اختيار الدور يوجه إلى route مناسب بعد المحاكاة. لا يظهر حارس مصادقة يعتمد Token أو صلاحيات Backend. المسار `/auth/journey-start` يعيد التوجيه إلى login، وملف `JourneyStartScreen` orphan. توجد مشاركة بين واجهة client وبعض routes الخاصة بالتاجر.

## ما يعمل جيدًا كبداية

- تقسيم ميزات واضح نسبيًا، ومسارات مركزية سهلة الاستكشاف.
- DAOs وجداول محلية تعطي النموذج تدفقًا قابلًا للتكرار دون Backend.
- بعض المكونات العامة وملفات الثيم والاستجابة موجودة.
- فصل مصدر بيانات محلي عن widget في بعض السيناريوهات أفضل من تضمين كل البيانات داخل الشاشة.

## ما يحتاج قرارًا قبل التوسع

تحديد مسؤولية Store/Repository/DAO، حدود بيانات كل role، ومكان تحويل API DTO إلى model. ثم تحديد ما إذا كان المطلوب استمرار ChangeNotifier أو تبني إدارة حالة أخرى. لا تستلزم نتائج التدقيق اختيار Clean Architecture بعينه؛ المطلوب أولًا حدود قابلة للاختبار والاستبدال وفق حجم المزايا.
