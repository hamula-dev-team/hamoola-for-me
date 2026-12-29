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

## 4. Canonical Financial & Operational Terms
* **`الضمان المالي`** *(Security Deposit)* — **NEVER** «الكفالة» / «كفالة» / «كفالتك» / «الكفالة التشغيلية»!
* **`ضمان غير محجوز`** *(Unreserved / Refundable Deposit)* — clearer than «المتاح من الضمان» (avoids confusion with Wallet Available Balance).
* **`مهلة الاستكمال`** *(Replenishment Grace Period)* — clearer than «ضمن المهلة».
* **`الرصيد المتاح`** *(Available Balance)* vs **`الرصيد المحجوز`** *(Held Balance — freight escrow + pending payouts)*.
* **`أجرة النقل المحجوزة`** *(Freight Escrow Hold)* — use only when referring strictly to load escrow, not combined `HeldBalance`.
* **`مطالبات غير مغطاة`** *(Uncovered Claims)* vs **`التعويضات المستلمة`** *(Received Compensations)*.
* **`لم نتأكد من نتيجة العملية`** *(Unconfirmed Operation Outcome)* — clearer than «توجد عملية مالية غير محسومة النتيجة».
* **`متابعة العملية`** *(Continue / Resume Operation)* — clearer than «متابعة بنفس المفتاح».
* **`لا تملك صلاحية الوصول للمحفظة`** *(No Wallet Access)* — for full `403`, clearer than «غير مصرح بالوصول المالي».
* Neutral counterparty unavailable message: **`تعذر إتمام قبول العرض حالياً. يرجى المحاولة لاحقاً أو اختيار عرض آخر.`**
