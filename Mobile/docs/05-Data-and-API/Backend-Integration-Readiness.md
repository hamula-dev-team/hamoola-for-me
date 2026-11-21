# 07 — جاهزية الربط مع Backend

## النتيجة

**تكامل Backend: غير موجود.** لا يوجد في lib عميل HTTP/REST أو عنوان API أو Repository/RemoteDataSource أو DTOs لعقود الشبكة أو إدارة رمز وصول. قاعدة SQLite الحالية ومخازن البيانات محلية وتستخدم demo data. مواصفات C#/ASP.NET Core/REST/PostgreSQL/Swagger هي هدف المشروع كما ورد في طلب الفحص، وليست مكونات موجودة في مساحة العمل.

## ما الموجود اليوم

| محور | الحالة المثبتة |
|---|---|
| API layer | غير موجودة؛ لم يظهر استخدام http أو Dio. |
| فصل UI/مصدر البيانات | جزئي؛ DAO يفصل بعض عمليات SQLite، لكن الشاشات تستدعي مخازن singleton مباشرة. |
| Models | نماذج Typed مثل AuthUser وMerchantOrder وCargoCardItem وDriverOffer وDriverTrip. |
| DTOs | لم تظهر طبقة request/response مستقلة أو تحويل JSON موحد لـREST. التسلسل الذي يظهر يخدم SQLite. |
| عمليات الشبكة | غير موجودة. استثناء خرائط البلاطات الخارجية، وهي تحميل صور tiles مباشرة وليست REST لنطاق حمولة. |
| Authentication | محاكاة local login/OTP؛ لا JWT أو refresh token أو secure storage. SharedPreferences تحفظ user id فقط. |
| Loading / Success / Error | موجودة داخل بعض الشاشات لعمليات محلية ومؤقتة؛ لا تمثيل موحد لاستجابة الخادم. |
| رفع صور ومستندات | غير موجود؛ اختيار الصور/الماسح محاكاة تعتمد assets، ولا توجد image picker/camera dependencies. |
| البيانات التجريبية | موجودة في Auth/Driver/Merchant models وDatabaseSeeder وداخل بعض الشاشات. |
| قاعدة محلية | SQLite schema v2 مع DAOs؛ ليست source of truth للنظام. |
| البيئة/URLs | لا توجد إعدادات dev/staging/prod لـAPI أو base URL. |

## عوائق الربط التدريجي

1. تعريفات الحالة المحلية لا تساوي تلقائياً حالات خدمة الخادم. توجد سلاسل status متعددة في الطلبات والعروض والتوثيق، ومسميات من قبيل accepted/declined/rejected.
2. بعض الروابط تعتمد fallback إلى بيانات demo/REQ-1024 إذا لم يصل المعرف. هذا قد يجعل شاشة العرض تبدو ناجحة مع معرف خاطئ.
3. Store واحد يدير عدة وحدات أعمال؛ إدخال API داخل هذه المخازن سيخلط مصدر الحقيقة الجديد بالمحاكاة.
4. ترويسة الملكية/الدور ليست موحدة؛ تدفق العميل يفتح شاشات Merchant، والمخازن تغذي أدواراً متعددة.
5. معظم الأخطاء المحلية تُخفى، فلا توجد سياسة retry/error mapping أو اتفاق حول offline behavior.
6. بيانات هوية وكلمات مرور مخزنة محلياً بصيغة نصية/JSON. يجب عدم نقل هذا النمط إلى الإنتاج.
7. تتبع الخرائط يحتاج قراراً عن مصدر الموقع والاتصال اللحظي (polling أو SignalR/WebSocket مثلاً)، وليس مجرد استبدال URL بلاطات الخريطة.

## تجهيز مقترح للتكامل Module by Module

هذه خطوات مقترحة للتخطيط فقط؛ لم يُنفذ منها شيء:

1. **العقد والهوية:** اعتماد OpenAPI من فريق ASP.NET Core، وتحديد Auth/OTP/JWT/refresh/roles وسياسة التخزين الآمن وحراس المسارات.
2. **ملفات المستخدم والتحقق:** فصل DTOs عن AuthUser، رفع المستندات، حالات pending/approved/rejected، ومن يقررها.
3. **الحمولات والطلبات:** تحديد owner/user id وحقول المسار/الميزانية والمواعيد، ثم drafts/publish/cancel وشروط الانتقال.
4. **السوق والعروض والإسناد:** ربط DriverBid وDirectRequest وOffer بمعرفات server، وقواعد قبول/رفض/إغلاق.
5. **المحافظ والمدفوعات والضمان:** واجهات مالية idempotent وledger مركزي، callbacks/receipts وتسويات وrefunds. الرصيد المحلي الحالي لا يمثل أموالاً فعلية.
6. **الرحلات والتتبع والتسليم:** مصدر موقع حقيقي وصلاحيات خلفية، تحديث stages، POD، ثم rating وإغلاق.
7. **الدعم والإشعارات ونقاط الخدمة:** ربط Push/API بعد حسم المالك والصلاحية واحتياجات كل دور.

## مكونات تطبيق لازمة قبل أول endpoint

- ApiClient مهيأ للبيئة مع timeout وserialization وauth headers وأخطاء مشتركة.
- RemoteDataSource/Repository interface لكل Module حتى تبقى الشاشة خارج تفاصيل HTTP/SQLite.
- DTOs typed مطابقة لنسخة OpenAPI مع parsing وفشل parsing واضح.
- state model يميز Initial/Loading/Success/Failure ولا يساوي نجاح الإدخال المحلي بنجاح الخادم.
- token/session manager في تخزين مناسب، وredirect/guards محسوبة.
- سياسة cache/drafts: ما الذي يبقى محلياً، وما عمره، وكيف تتم المزامنة أو معالجة التعارض.
- image upload pipeline وprogress/retry وحفظ IDs/URLs الصادرة من API.
- اختبارات contract/repository على mocks، ثم اختبارات API على بيئة تكامل؛ دون الاعتماد على بيانات Seeder.
- إعدادات base URL منفصلة للتطوير وStaging والإنتاج، دون أسرار مضمنة في التطبيق.

## مخطط معماري مستهدف للتفكير

```mermaid
flowchart LR
  SCREEN[Widgets وRoutes] --> STATE[حالة/Controller للميزة]
  STATE --> REPO[Repository interface]
  REPO --> REMOTE[REST DataSource]
  REMOTE --> API[ASP.NET Core REST]
  API --> PG[(PostgreSQL)]
  REPO -. cache/drafts عند اعتمادها .-> LOCAL[SQLite اختيارية]
  MOCK[Fake DataSource للاختبارات والعرض] -. implementation بديلة .-> REPO
```

الهدف هو فصل مصدر البيانات؛ لا يلزم اعتماد Clean Architecture كاملة أو BLoC إن لم يخدم احتياج الفريق. يلزم فقط أن يتبدل mock/SQLite بخدمة REST من دون بناء منطق الشبكة داخل كل screen.

## قرارات API التي نحتاجها من فريق Backend

- OpenAPI/versioning، وقت إصدار Swagger الذي يُستخدم كعقد مع Flutter.
- مصدر الحقيقة لحالات الطلب والرحلة والتوثيق، وقواعد انتقال الحالات.
- Auth, expiry/refresh, role claims وصلاحيات كل endpoint.
- نماذج ownership وربط العميل/التاجر بالطلبات والحمولات.
- حدود الدفع/الضمان والـledger وإشعارات التسوية.
- تحميل ملفات المستندات وPOD: الحجم والصيغ والتوقيع/الرابط المؤقت.
- GPS realtime وتحديثات السائق والقيود عند عمل التطبيق بالخلفية.
- pagination/search/filter، وerror codes/idempotency.
