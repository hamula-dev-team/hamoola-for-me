# UX Writing & Canonical Arabic/English Glossary

Complements [`00-workspace-boundaries.md`](../../../rules/00-workspace-boundaries.md) §3 and [`05-localization-and-rtl.md`](../../../rules/05-localization-and-rtl.md).

## 1. Voice & Clarity Rules (GOV.UK / NN/g)
* **Direct, Human, Single-Language Copy:** Write short functional labels in the active language only (zero appended English codes in Arabic labels, except explicit technical input fields).
* **Buttons Describe Action + Outcome:** e.g., `استكمال الضمان`, `طلب استرداد`, `متابعة العملية`, `حفظ التعديلات` (avoid vague `موافق` / `إرسال` when specificity helps).
* **Ban Technical & Server Jargon from User UI:** Never show terms like `API`, `/api/v1`, `DTO`, `IdempotencyKey`, `PayloadHash`, `مفتاح العملية`, `وفق السياسة المطبّقة من الخادم`, `Fail-Closed`, `409`, `Null`, `Enum`, `Zero Fake Data`, or raw role codes (`TRANSPORT_PARTNER`, `SHIPPER_BUSINESS`).
* **Calm Healthy Copy:** Keep exempt/compliant messages concise (1 line); avoid warning words when no action is required.
* **No Duplicate Error Surfaces:** Don't repeat the same error message in a toast, banner, and `<EmptyState>` simultaneously.

## 2. Canonical Actor & Portal Terms
* `الشاحن العادي` (`IndividualShipper`) — **never** «التاجر»
* `الشاحن التجاري` (`CommercialShipper`) — **never** «التاجر»
* `شريك النقل` (`TransportPartner`)
* `سائق مستقل` (`IndependentDriver`)
* `سائق أسطول` (`FleetDriver`)

## 3. Canonical Geography Terms
* `المدن والقرى` (Cities & Villages)
* `الأحياء والمناطق الفرعية` (Districts & Sub-areas)
* `المرافق اللوجستية الكبرى` (Major Logistics Hubs)
* `خريطة الموقع والنطاق` (Location & Coverage Map)

## 4. Canonical Financial & Operational Terms (`DEC-PROD-023` — `2027-01-01`)
* **`وديعة الالتزام`** *(Security Deposit — refundable)* — **NEVER** «الكفالة» / «كفالة» / «الكفالة التشغيلية» / «الضمان المالي» / «الدفع» / «تأمين»! Helper copy when needed: `وديعة مستردة لضمان جدية الالتزام`.
* **`استكمال الوديعة`** *(Replenish Deposit)* | **`الوديعة المتاحة للسحب`** *(Unreserved / Refundable Deposit)* | **`وديعة محجوزة لمطالبة`** *(Deposit Held for Claim)* | **`مهلة استكمال الوديعة`** *(Replenishment Grace Period)*.
* **`الرصيد المتاح`** *(Available Balance)* vs **`الرصيد المحجوز`** *(Held Balance — reserved trip freight + pending payouts)*.
* **`أجرة الرحلة المحجوزة`** *(Freight Escrow Hold)* — Shipper action: **`تأكيد الدفع وحجز الأجرة`**; Release action: **`تأكيد التسليم وصرف الأجرة`**.
* **`رسوم الخدمة`** *(Commission / Platform Service Fee)*.
* **`إسناد الحمولة`** / **`إسناد الحمولة إلى الناقل`** *(Load Award)* — **NEVER** «الترسية» / «تمت الترسية» / «ترسياتي» in user-facing UI! Use **`الحمولات الفائزة`** for carriers and **`تكليف السائق بالرحلة`** for fleet driver assignment.
* **`استقبال عروض الأسعار`** *(OpenBidding)* | **`الحجز الفوري بسعر ثابت`** *(FixedPriceInstantBook)* | **`أجرة النقل المقترحة`** *(optional suggested rate on OpenBidding)*.
* **Search, Distance, ETA & Geofence Terms:** **`موقع البحث`** (search center), **`البحث ضمن نطاق محدد`** (radius search), **`المسافة المباشرة`** (straight-line distance), **`المسافة إلى موقع التحميل`** (approach/deadhead distance), **`مسافة نقل الحمولة`** (loaded trip distance), **`مدة القيادة المتوقعة`** (estimated driving duration), **`موعد الوصول المتوقع`** (ETA), **`نطاق اكتشاف الوصول والمغادرة`** (geofencing).
* **`مطالبات غير مغطاة`** *(Uncovered Claims)* vs **`التعويضات المستلمة`** *(Received Compensations)*.
* **`لم نتأكد من نتيجة العملية`** *(Unconfirmed Operation Outcome)* — clearer than «توجد عملية مالية غير محسومة النتيجة».
* **`متابعة العملية`** *(Continue / Resume Operation)* — clearer than «متابعة بنفس المفتاح».
* **`لا تملك صلاحية الوصول للمحفظة`** *(No Wallet Access)* — for full `403`, clearer than «غير مصرح بالوصول المالي».
* Neutral counterparty unavailable message: **`تعذر إتمام قبول العرض حالياً. يرجى المحاولة لاحقاً أو اختيار عرض آخر.`**
* **Load Creation Wizard, Location Suggestions & Documents (`DEC-PROD-027` — `2027-01-01`):**
  * خطوات الإنشاء: **`الشاحنة ومتطلبات النقل`** | **`اختيار شاحنة بمواصفات جاهزة`** | **`المواعيد وأجرة النقل`** | **`كيف تريد تحديد أجرة النقل؟`** | **`من يمكنه الاطلاع على الحمولة؟`** | **`تفاصيل الأجرة والعمولة`** | **`متطلبات نشر الحمولة`** | **`صور البضاعة والوثائق`** | **`وثائق الحمولة`**.
  * مقترحات المواقع: **`مقترحات إضافة المواقع`** | **`اعتماد وإضافة الموقع`** | **`تمت الإضافة إلى الدليل`** | **`تم الربط بموقع موجود`** | **`المواقع الأكثر اقتراحاً`**.
  * الوثائق والأهلية: **`متطلبات الوثائق`** | **`متى تُطلب الوثيقة؟`** | **`متى يجب إرفاقها؟`** | **`متاح للشاحن الفردي`** | **`للشاحن التجاري فقط`** | **`إيصال الوزن`** | **`إرفاق الوثيقة`**.
* **Multi-Truck, Suggestions, Safety Review, Saved Locations & Load Lists (`DEC-PROD-028` — `2027-01-01`):**
  * **NEVER** «نقلة» / «نقلات» in user-facing Arabic UI — use **`طلب النقل`** / **`الحمولة`** / **`الشاحنة`** / **`الرحلة`** / **`عدد الشاحنات المطلوبة`** / **`عدد الحمولات`** / **`وزن الحمولة لكل شاحنة`** / **`أجرة النقل لكل شاحنة`** / **`توزيع البضاعة على الشاحنات`**.
  * **`مقترحاتي للأصناف`:** `الكل` / `بانتظار ردي` / `قيد المراجعة` / `معتمدة` / `مغلقة` | `مطلوب توضيح منك` / `تم إرسال ردك` / `مرتبط بصنف معتمد` / `تمت إضافة الصنف` / `قيد مراجعة السلامة` / `إخفاء من قائمتي` / `تم سحب المقترح`.
  * **`مراجعة سلامة البضائع`:** `رقم تعريف المادة UN` / `فئة الخطورة` / `مجموعة التعبئة` / `صحيفة بيانات السلامة SDS` / `الموعد النهائي للمراجعة` / `اعتماد نتيجة المراجعة` / `طلب معلومات إضافية` / `إعادة فتح المراجعة` | النتائج: `بضاعة عادية` / `تتطلب اشتراطات نقل خاصة` / `بضاعة خطرة` / `المعلومات غير كافية` / `غير مدعومة حالياً`.
  * **`مواقعي المحفوظة`:** `موقع دقيق مؤكد` / `موقع تقريبي يحتاج إلى تحديد` / `لم يُحدد على الخريطة` / `استُخدم X مرة` / `استخدام في حمولة`.
  * **`حمولاتي` / `حمولات العملاء`:** `المسودات` / `المنشورة` / `قيد التنفيذ` / `المكتملة` / `الملغاة` | `مراجعة العروض` / `بانتظار الحجز` / `متابعة الرحلة`.
* **قواعد الوثائق وقت النشر (`1C.1` — بدلاً من «لقطة»):** استخدم **`قواعد دورة النشر #...`** / **`القواعد المعتمدة وقت نشر الحمولة`** / **`متطلبات الوثائق وقت النشر`** / **`للاسترشاد فقط`** — **يُحظر** إظهار «لقطة دورة النشر» أو «لقطة قواعد ثابتة» أو «لقطة الوثائق الثابتة» في واجهات المستخدم.
* **عمليات الحاويات وحمولات العودة (`3A.2` / `3H`):** ميّز صراحةً بين **`إعادة الحاوية الفارغة`** (`Empty Container Return`) و**`عودة الشاحنة فارغة`** (`Empty Running`) و**`حمولة العودة`** (`Backhaul`).
* *Note:* Keep internal code/DB identifiers unchanged (`LoadAward`, `AwardingService`, `SecurityDeposit`, `geofence_radius_km`).
