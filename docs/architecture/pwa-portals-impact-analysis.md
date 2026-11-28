# تقرير التحليل المعماري والفني لأثر القرارات المعتمدة على تطبيقات الويب (PWA)
## Hamoola Platform — Web Portals (OfficeWeb & AdminWeb) Architectural & Technical Impact Analysis

**المشروع:** منصة حمولة (Hamoola Platform)  
**النطاق:** `OfficeWeb` (Hamoola Transport Office PWA) & `AdminWeb` (Hamoola Administration PWA)  
**المرجع الأساسي:** وثيقة القرارات المعتمدة الموحدة `docs/architecture/approved-product-and-system-decisions.md`  
**تاريخ التحليل:** 24 نوفمبر 2026 *(محدّث بتاريخ 26 نوفمبر 2026 لإدراج القرار المعتمد **`PWA-UPDATE-01`** — حسم `PEND-04`)*  
**إعداد:** Agent E — Web Portals & PWA Specialist  
**الحالة:** تحليل فني معماري شامل وجاهز للتنفيذ

---

## 1. الملخص التنفيذي (Executive Summary)

تم إجراء تدقيق فني معماري عميق وشامل لبوابتي الويب:
1. **بوابة مكتب النقل (`OfficeWeb/hamoola-office-web`)** — تعمل على منفذ `3001`.
2. **بوابة الإدارة المركزية (`AdminWeb/hamoola-admin-web`)** — تعمل على منفذ `3000`.

يهدف هذا التحليل إلى مطابقة الواقع البرمجي الحالي مع حزمة القرارات المعتمدة رسمياً في V1 (`DEC-PWA-01`, `PWA-UPDATE-01`, `DEC-DFT-02`, `DEC-DFT-03`, `DEC-DFT-04`, `DEC-KYC-01`, `DEC-KYC-02`, `DEC-ADM-01`, `DEC-ADM-02`, `DEC-NAV-01`, `DEC-DEV-04`, `DEC-DEV-05`)، وتحديد الفجوات المعمارية والبرمجية، ووضع خطة عمل تنفيذية دقيقة.

### أهم نتائج التدقيق:
1. **معمارية PWA القابلة للتثبيت وآلية تحديثها (`DEC-PWA-01`, `PWA-UPDATE-01`):** مصنفة **Missing / Pending Implementation**. التطبيقات حالياً SPA عادية مبنية بـ React 19 + Vite 8 + Tailwind CSS v4، لكن تفتقر تماماً إلى إعداد `vite-plugin-pwa`، ولا يوجد Manifest مستقل لكل منهما، ومجلدات `public/` لا تحوي أي أيقونات PWA (فقط `.gitkeep`)، ولا توجد استراتيجية Service Worker لتطبيق **`Prompt-on-Update`** أو منع العمليات الحرجة عند التحديث الإلزامي مع حفظ مسودات `IndexedDB` (`PWA-UPDATE-01`).
2. **حفظ المسودات عبر IndexedDB (DEC-DFT-02):** مصنفة **Missing**. نموذج استكمال الملف في OfficeWeb يعتمد على الذاكرة اللحظية `useState`، وتُفقد المدخلات غير المحفوظة عند إعادة التحميل أو انقطاع الاتصال. لا توجد طبقة IndexedDB معزولة بالحساب.
3. **المزامنة المركزية ومفتاح منع التكرار (DEC-DFT-03, DEC-DFT-04):** مصنفة **Partial**. حفظ المسودات ورفع المرفقات يتم عبر API، ولكن ينقص إرسال `Idempotency-Key` عند تقديم طلب التوثيق لمنع التكرار، ولا توجد استراتيجية Outbox للمزامنة عند استعادة الاتصال.
4. **تطابق DTOs لملفات التحقق ومعاينة المستندات (DEC-KYC-01, DEC-KYC-02):** مصنفة **Conflicting / Mismatch**. كشفت مراجعة الكود عن خطأ جوهري في واجهة الإدارة `AdminWeb`: حقول `IdentityProfileData` في الـ Types والـ UI تستخدم أسماء غير مطابقة لعقود الباك إند (`nationalIdNumber` بدلاً من `documentNumber`، و `commercialRegistrationNumber` بدلاً من `registrationNumber`، و `taxIdentificationNumber` بدلاً من `taxNumber`، و `companyName` بدلاً من `businessName`)، مما يجعل هذه الحقول تظهر كـ `—` فارغة في شاشة مراجعة الإدارة! بينما نافذة معاينة المستندات (Lightbox) مبنية بشكل ممتاز وتدعم الصور وPDF والتكبير والتدوير.
5. **الرقابة الإدارية (DEC-ADM-01, DEC-ADM-02):** إدارة الموظفين (`DEC-ADM-02`) **Implemented & Verified** بنجاح. بينما دليل المستخدمين وتعليق الحسابات (`DEC-ADM-01`) **Missing** كلياً في `AdminWeb` (مجلد `features/users` يحوي `.gitkeep` فقط).
6. **التوجيه بعد الدخول وأشرطة الحالة (DEC-NAV-01):** **Implemented & Verified** بنجاح في `OfficeWeb` (التوجيه لـ `/orders` مباشرة وظهور `VerificationNoticeBanner`).
7. **إدارة الأجهزة والجلسات (DEC-DEV-04, DEC-DEV-05):** مصنفة **Missing / Pending Backend API**. لا توجد واجهات في أي من البوابتين لإدارة الأجهزة الموثوقة أو تعيين الجهاز الرئيسي.

---

## 2. مصفوفة تصنيف القرارات المعتمدة ومطابقتها البرمجية (Decision Compliance Matrix)

| المعرف | نص القرار المعتمد | الحالة الراهنة في الكود | مستوى التأثير | المكونات والملفات المتأثرة |
| :--- | :--- | :--- | :--- | :--- |
| **DEC-PWA-01** | تطبيقان PWA مستقلان قابلان للتثبيت بوضع `standalone` بدون Electron/Tauri | **Missing** | حرج (Architecture) | `package.json`, `vite.config.ts`, `index.html`, `public/manifest.json`, Service Worker |
| **PWA-UPDATE-01** (`PEND-04` — اعتماد 26 نوفمبر 2026) | آلية `Prompt-on-Update` لتحديث `OfficeWeb` و`AdminWeb`؛ إشعار التحديث مع حفظ المسودات في `IndexedDB` واستعادتها؛ التفعيل بعد موافقة المستخدم؛ منع العمليات الحرجة عند التحديث الإلزامي دون فقدان المسودات | **Missing** *(يُنفَّذ في `F-01.4`)* | حرج (UX & Data Safety) | `vite.config.ts` (`registerType: 'prompt'`), `useServiceWorker.ts`, `useForcedUpdate.ts`, `PwaUpdateNotification.tsx`, `indexedDbDrafts.ts` |
| **DEC-DFT-02** | حفظ المسودات محلياً عبر IndexedDB واستعادتها وعزلها بالحساب | **Missing** | عالي (Data Loss Risk) | `OfficeWeb/src/core/storage/`, `CompleteProfilePage.tsx`, `useProfileDraft.ts` |
| **DEC-DFT-03** | المزامنة المركزية للمسودات والمرفقات المؤقتة مع الباك إند | **Partial** | متوسط (Sync) | `CompleteProfilePage.tsx`, `ordersService.ts`, Background Sync Queue |
| **DEC-DFT-04** | تحويل المسودة لطلب توثيق رسمي مع مفتاح منع التكرار Idempotency | **Partial** (ناقص Idempotency) | عالي (Data Integrity) | `ReviewSubmitPage.tsx`, `apiClient.ts`, `types.ts` |
| **DEC-KYC-01** | صلاحيات مراجعة التوثيق وحصرها بـ SuperAdmin و VerificationReviewer | **Implemented & Verified** | مكتمل | `RoleGuard.tsx`, `AdminSidebar.tsx`, `admin-users.spec.ts` |
| **DEC-KYC-02** | قفل التعديل أثناء المراجعة + تطابق DTOs و Lightbox لمعاينة الوثائق | **Conflicting** (DTO Mismatch) | حرج (Functional Bug) | `AdminWeb/types.ts`, `VerificationReviewDetailPage.tsx`, `DocumentLightboxModal.tsx` |
| **DEC-ADM-01** | تعليق الحساب وإعادة تفعيله فورياً مع إلغاء الجلسات وحجب الدخول | **Missing** | عالي (Governance) | `AdminWeb/src/features/users/`, `AdminSidebar.tsx`, `routes.tsx` |
| **DEC-ADM-02** | إدارة موظفي ومسؤولي النظام حصراً عبر SuperAdmin وتوثيق التدقيق | **Implemented & Verified** | مكتمل | `AdminUsersPage.tsx`, `employeeService.ts`, `CreateAdminModal.tsx` |
| **DEC-NAV-01** | التوجيه المباشر بعد الدخول لصفحة العمليات مع شريط الحالة السياقي | **Implemented & Verified** | مكتمل | `OfficeWeb/AppRouter.tsx`, `OrdersPage.tsx`, `VerificationNoticeBanner.tsx` |
| **DEC-DEV-04** | قسم إدارة الأجهزة والجلسات، إزالة الثقة، والخروج عن بُعد | **Missing** | متوسط (Feature) | `OfficeWeb/src/features/settings/`, `AdminWeb/src/features/settings/` |
| **DEC-DEV-05** | الجهاز الرئيسي وضوابط حمايته ومنع حذف آخر جهاز موثوق | **Pending Backend** | متوسط (Feature) | يتطلب اكتمال عقود API في موديول Identity أولاً |

---

## 3. التحليل الفني والمعماري التفصيلي لكل قرار (In-Depth Technical Analysis)

### 3.1 معمارية PWA القابلة للتثبيت (DEC-PWA-01)

#### الواقع البرمجي الحالي:
- التطبيقان يتبعان هيكل SPA تقليدي يعتمد على `vite` (`@vitejs/plugin-react` و `@tailwindcss/vite`).
- لا يوجد أي أثر لحزمة `vite-plugin-pwa` في أي من المشروعين.
- ملفات `public/` فارغة (تحوي `.gitkeep` فقط)، ولا توجد أيقونات، ولا ملفات Manifest، ولا وسوم Meta المخصصة لتطبيقات الويب التقدمية في `index.html`.
- غياب أي معالجة لتحديثات Service Worker أو العمل دون اتصال.

#### المتطلبات المعمارية والتنفيذية:
1. **تثبيت الحزم المطلوبة:**
   ```bash
   npm install vite-plugin-pwa -D
   npm install workbox-window
   ```
2. **إعداد تطبيق مكتب النقل (`OfficeWeb`):**
   - **الاسم الكامل:** `حمولة - بوابة مكتب النقل | Hamoola Transport Office`
   - **الاسم المختصر:** `مكتب حمولة`
   - **معرف التطبيق (id):** `com.hamoola.pwa.office`
   - **اللون الأساسي (Theme Color):** البرتقالي اللوجستي `#FF6B00`
   - **لون الخلفية (Background Color):** `#F8FAFC`
   - **وضع العرض (Display):** `standalone`
   - **مسار البداية (Start URL):** `/orders`
   - **النطاق (Scope):** `/`
   - **الاتجاه واللغة:** `dir: rtl`, `lang: ar`
   - **الأيقونات:** تصميم حزمة أيقونات (192x192، 512x512، maskable، apple-touch-icon) تحمل شعار الشاحنة البرتقالي المميز للمكتب.
3. **إعداد تطبيق إدارة المنصة (`AdminWeb`):**
   - **الاسم الكامل:** `منصة حمولة — بوابة إدارة المنصة`
   - **الاسم المختصر:** `إدارة حمولة`
   - **معرف التطبيق (id):** `com.hamoola.pwa.admin`
   - **اللون الأساسي (Theme Color):** الكهرماني/الداكن `#D97706` / `#0F172A`
   - **لون الخلفية (Background Color):** `#0F172A`
   - **وضع العرض (Display):** `standalone`
   - **مسار البداية (Start URL):** `/dashboard`
   - **النطاق (Scope):** `/`
   - **الاتجاه واللغة:** `dir: rtl`, `lang: ar`
   - **الأيقونات:** حزمة أيقونات بألوان الإدارة المميزة (Slate & Amber).
4. **استراتيجية Service Worker وإدارة التحديثات (`PWA-UPDATE-01` — `PEND-04` محسوم في 26 نوفمبر 2026):**
   - **اعتماد `Prompt-on-Update` (`registerType: 'prompt'`)** بدلاً من التحديث التلقائي الصامت (`Auto-Update`) في كلٍّ من **`OfficeWeb`** و**`AdminWeb`** دون استثناء.
   - **حظر التحديث المفاجئ:** يُمنع استخدام `skipWaiting: true` التلقائي الصامت؛ **ولا يُفعَّل الإصدار الجديد إلا بعد موافقة المستخدم الصريحة وإعادة تحميل التطبيق**.
   - **التحديث الاعتيادي وإشعار المستخدم:** عند توفر إصدار جديد يظهر مكوّن إشعار (`PwaUpdateNotification.tsx` / `useServiceWorker.ts`) كشريط عائم (Banner) يوضح توفر التحديث ويتيح للمستخدم حفظ عمله أولاً قبل الموافقة على التحديث.
   - **حفظ المسودات في `IndexedDB` واستعادتها (`DEC-DFT-02` & `PWA-UPDATE-01`):** تُحفظ جميع النماذج والمسودات غير المحفوظة محلياً في `IndexedDB` قبل أي إعادة تحميل، مع ضمان استعادتها تلقائياً بعد التحديث.
   - **التحديث الإلزامي (Security / Breaking API Update):** عند وجود تحديث أمني أو تغيير غير متوافق في API (`useForcedUpdate.ts`):
     - **تُمنع العمليات الحرجة** التي تتطلب الإصدار الجديد برسالة واضحة حتى يتم التحديث.
     - تظهر نافذة تحديث إلزامية للمستخدم تطلب الموافقة وإعادة التحميل.
     - **يُحفظ عمل المستخدم ومسوداته في `IndexedDB` قبل إعادة التحميل الإلزامية ولا يُفقَد ولا يُستبدَل بصمت**، وتُستعاد المسودات تلقائياً بعد التحديث.
   - **التخزين المؤقت (Caching Strategies):**
     - الأصول الثابتة والخطوط (Google Fonts Cairo): `CacheFirst` مع مدة صلاحية 1 سنة.
     - هيكل التطبيق (App Shell): `StaleWhileRevalidate`.
     - طلبات الـ API (`/api/*`): `NetworkOnly` مع استثناء مسودات القراءة التي تعتمد على IndexedDB.

---

### 3.2 تخزين واستعادة المسودات عبر IndexedDB (DEC-DFT-02)

#### الواقع البرمجي الحالي:
- صفحة `CompleteProfilePage.tsx` تعتمد كلياً على `useState` لـ 20 حقلاً ووثيقة.
- يتم جلب البيانات من السيرفر عند أول تحميل فقط عبر `GET /api/user-management/profiles/me`.
- في حال انقطاع الإنترنت أو إغلاق المتصفح أو التنقل العرضي دون الضغط على "حفظ المسودة والانتقال للمراجعة"، تضيع كافة التعديلات المدخلة.
- لا توجد طبقة تخزين محلي مستديمة.

#### التصميم المعماري المقترح:
1. **قاعدة البيانات المحلية (`IndexedDB`):**
   - اسم القاعدة: `hamoola_web_storage`
   - الإصدار: `1`
   - اسم الجدول (Object Store): `drafts`
   - المفتاح الأساسي: مركّب `[userId, formKey]` (مثال: `["usr_1234", "transport_office_profile"]`).
2. **ضمانات الأمان وعزل الحسابات (Account Isolation):**
   - يتم ربط كل مسودة بالـ `userId` المستخرج من `AuthContext`.
   - عند تسجيل خروج المستخدم أو تسجيل دخول مستخدم آخر، تظل المسودة معزولة ولا يمكن للمستخدم الجديد الوصول إليها.
   - **حظر صريح:** يُحظر تماماً حفظ كلمات المرور أو رموز OTP أو Access Tokens داخل مسودات IndexedDB.
3. **خطاف الحفظ التلقائي (`useDraftPersistence`):**
   - مراقبة تغييرات الحقول مع Debounce لمدة `600ms`.
   - كتابة التغييرات محلياً في IndexedDB فورياً.
   - عند فتح النموذج: فحص إذا كانت المسودة المحلية أحدث من بيانات السيرفر؛ إن وُجدت، يُعرض إشعار للمستخدم: "تم استرجاع مسودة غير محفوظة محلياً من جهازك [استعادة / تجاهل]".
   - مسح المسودة المحلية فور استلام تأكيد نجاح الإرسال النهائي للتوثيق (`DEC-DFT-04`).

---

### 3.3 المزامنة المركزية ومفتاح منع التكرار (DEC-DFT-03 & DEC-DFT-04)

#### الواقع البرمجي الحالي:
- صفحة `ReviewSubmitPage.tsx` تستدعي `POST /api/user-management/verifications` مع جسم فارغ `{}`:
  ```typescript
  const response = await apiClient.post<ApiResponse<SubmitVerificationResponse>>(
    '/api/user-management/verifications',
    {}
  );
  ```
- لا يتم إرسال أي `Idempotency-Key` في الترويسة أو الجسم.
- في حال كان اتصال الإنترنت متذبذباً، قد يضغط المستخدم الزر أكثر من مرة مما يؤدي لطلبات مكررة وأخطاء تعارض 409 أو إنشاء سجلات متعددة.

#### المعالجة المطلوبة:
1. توليد مفتاح فريد `idempotencyKey = crypto.randomUUID()` عند بدء عملية التقديم وإرساله في ترويسة الطلب `X-Idempotency-Key`.
2. في حال فشل الطلب بسبب انقطاع الشبكة، يتم الاحتفاظ بالطلب في طابور محلي (Outbox Sync Queue) وإعادة المحاولة بنفس المفتاح عند عودة الاتصال.
3. استدعاء دالة `draftStore.removeDraft(userId, 'complete_profile')` فور نجاح الإرسال.

---

### 3.4 تدقيق DTOs لشاشات التحقق ومعاينة المستندات (DEC-KYC-01 & DEC-KYC-02)

#### الخلل المكتشف (Critical DTO Mismatch):
عند مقارنة عقود الباك إند (`ProfileVerificationApplicationService.cs` و `ProfileVerificationSnapshot`) مع تعريفات الفرونت إند في `AdminWeb/src/features/verification/types.ts`، تبيّن وجود تعارض جسيم في أسماء الحقول:

| حقل الباك إند الحقيقي (C# / JSON) | الحقل في فرونت إند AdminWeb الراهن | النتيجة في واجهة المشرف |
| :--- | :--- | :--- |
| `identityData.documentNumber` | `identityData.nationalIdNumber` | **يظهر `—` دائماً حتى لو كانت الهوية مدخلة!** |
| `identityData.birthDate` | `identityData.dateOfBirth` | يفشل في العرض |
| `identityData.expiryDate` | `identityData.idCardExpiry` | يفشل في العرض |
| `commercialRegistryData.registrationNumber` | `commercialRegistryData.commercialRegistrationNumber` | **يظهر رقم السجل التجاري كـ `—` دائماً!** |
| `commercialRegistryData.businessName` | `commercialRegistryData.companyName` | **يظهر الاسم التجاري كـ `—` دائماً!** |
| `commercialRegistryData.taxNumber` | `commercialRegistryData.taxIdentificationNumber` | يظهر الرقم الضريبي فارغاً |
| `commercialRegistryData.businessActivity` | `commercialRegistryData.businessType` | يفشل في عرض النشاط التجاري |
| `transportLicenseData.licenseNumber` | غير معروض بشكل كامل | يفتقر لبيانات تاريخ الانتهاء |
| `profileType` (`Customer`, `Merchant`, `Driver`, `TransportOffice`) | `CommercialRequester`, `IndividualRequester` ... | عدم تطابق تصنيف الحسابات في V1 |

#### نافذة معاينة المستندات (Document Lightbox Modal):
- المكوّن `DocumentLightboxModal.tsx` منفّذ بشكل احترافي ومطابق للمواصفات:
  - يدعم استعراض الصور (JPEG, PNG, WebP) وملفات PDF داخل نافذة عائمة.
  - يوفر أدوات تكبير (Zoom In/Out)، وتدوير (Rotate 90°)، وتنزيل مباشر (Download).
  - يجلب الملف كـ Secure Blob عبر التوكن من خلال المسار المعتمد:
    `/api/user-management/verifications/review/documents/{documentId}/content`
- **التحسين المطلوب:** إضافة معالجة ذكية لانتهاء التوكن أثناء المعاينة وإعادة المحاولة التلقائية بعد التجديد (Silent Refresh).

---

### 3.5 منظومة الرقابة الإدارية وتعليق الحسابات (DEC-ADM-01 & DEC-ADM-02)

#### 1. إدارة الموظفين الإداريين (DEC-ADM-02):
- **الحالة:** `Implemented & Verified`.
- صفحة `AdminUsersPage.tsx` تتيح لـ `SuperAdmin` إضافة موظفين جدد وتعيين أدوارهم (`Admin`, `VerificationReviewer`).
- الحماية مطبقة على مستوى الواجهة والباك إند، وموثقة بالاختبار المؤتمت `e2e/admin-users.spec.ts`.

#### 2. دليل المستخدمين وتعليق وإعادة تفعيل الحسابات (DEC-ADM-01):
- **الحالة:** `Missing`.
- لا توجد شاشة لاستعراض مستخدمي المنصة الخارجيين (`Customer`, `Merchant`, `Driver`, `TransportOffice`).
- لا توجد نافذة تفاعلية لتنفيذ إجراء التعليق الإداري الفوري (`Suspend`) أو إعادة التفعيل (`Reactivate`).
- **المطلوب إنشاؤه:**
  - ميزة `features/users`:
    - `UsersDirectoryPage.tsx`: جدول متقدم مع فلاتر (نوع الحساب، حالة الحساب: نشط/معلق، حالة التوثيق، البحث بالاسم أو الهاتف).
    - `AccountSuspensionModal.tsx`: إدخال السبب الإداري للتعليق (Internal Reason) والملاحظة الموجهة للمستخدم (Public Reason).
    - `AccountReactivationModal.tsx`: تأكيد إعادة التفعيل وتوثيق القرار.
  - إضافة الرابط في `AdminSidebar.tsx` وتقييده بصلاحيات `SuperAdmin` و `Admin`.
  - ربط الخدمة بنقاط النهاية:
    - `POST /api/administration/users/{id}/suspend`
    - `POST /api/administration/users/{id}/reactivate`

---

### 3.6 تجربة التوجيه بعد الدخول وأشرطة الحالة (DEC-NAV-01)

- **الحالة:** `Implemented & Verified`.
- **في `OfficeWeb`:**
  - تم ربط التوجيه المباشر في `AppRouter.tsx` إلى لوحة العمليات التشغيلية `/orders`.
  - شريط التنبيه `VerificationNoticeBanner.tsx` يعرض الحالات بدقة:
    - `Draft`: شريط رمادي يشجع على استكمال البيانات.
    - `Submitted`: شريط أصفر يبين أن الطلب قيد التدقيق التنظيمي مع زر فحص الحالة فورياً.
    - `ClarificationRequested`: شريط برتقالي بارز يعرض ملاحظات المراجع وزر مباشر للتعديل.
    - `Rejected`: شريط أحمر يوضح سبب الرفض وإمكانية إعادة التقديم.
    - `Approved`: يختفي الشريط تلقائياً لتركيز مساحة العمل على العمليات.
  - الإجراءات المقيدة بالتوثيق (تقديم عروض، إسناد سائق، إنشاء طلب) تفتح `RestrictedFeatureModal` دون طرد المستخدم أو مقاطعة تصفحه.
- **في `AdminWeb`:**
  - يتم التوجيه فورياً إلى `/dashboard`.

---

### 3.7 إدارة الأجهزة والجلسات (DEC-DEV-04 & DEC-DEV-05)

- **الحالة:** `Missing / Pending Technical Design & Backend API`.
- القرار يوجب توفير شاشة "إدارة الأجهزة والجلسات" في الملف الشخصي لكافة الحسابات.
- المتطلبات الفنية للواجهة:
  1. عرض قائمة الأجهزة الموثوقة (`Device Name`, `Device Type/Browser`, `Last Active UTC`, `Trust Status: Active/Expired`, `IsPrimary`).
  2. تمييز الجهاز الحالي المستخدم بعلامة `(هذا الجهاز)`.
  3. زر "تسجيل الخروج عن بُعد" وإلغاء الثقة بالأجهزة الأخرى.
  4. **قيد الحماية الصارم (DEC-DEV-05):** منع إزالة صفة الجهاز الرئيسي إلا بعد تعيين جهاز موثوق آخر كجهاز رئيسي أولاً، ومنع حذف آخر جهاز موثوق متبقٍ.
- **الموقف الحالي:** موديول Identity في الباك إند يوفر جدول الجلسات و Refresh Tokens، ولكنه لم يكتمل بعد لجهة endpoints إدارة الأجهزة الموثوقة والجهاز الرئيسي. الواجهة في وضع الاستعداد للتصميم فور اعتماد عقد الـ API.

---

## 4. خطة التعديلات البرمجية التفصيلية (Step-by-Step Action Plan)

### المرحلة 1: تفعيل معمارية PWA الكاملة لكلا البوابتين (`OfficeWeb` & `AdminWeb`)
1. تثبيت `vite-plugin-pwa` و `workbox-window` في المشروعين.
2. تعديل `vite.config.ts` لإضافة الـ Plugin مع كامل الإعدادات (Manifest, Icons, Scope, Theme Colors, Workbox Caching).
3. توليد وإضافة حزم الأيقونات المستقلة لكل بوابة في `public/`:
   - `OfficeWeb/public/icons/` (icon-192.png, icon-512.png, icon-maskable-512.png, favicon.svg).
   - `AdminWeb/public/icons/` (icon-192.png, icon-512.png, icon-maskable-512.png, favicon.svg).
4. تحديث `index.html` بالوسوم:
   - `<link rel="manifest" href="/manifest.webmanifest">`
   - `<meta name="theme-color" content="...">`
   - `<meta name="apple-mobile-web-app-capable" content="yes">`
   - `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`
5. تفعيل آلية التحديث المعتمدة **`PWA-UPDATE-01`** في كلٍّ من **`OfficeWeb`** و**`AdminWeb`**: ضبط `registerType: 'prompt'`، وإنشاء `useServiceWorker.ts` و`PwaUpdateToast.tsx` لعرض Banner التحديث الاعتيادي مع خيار حفظ العمل أولاً، وإنشاء `useForcedUpdate.ts` لمنع العمليات الحرجة عند التحديث الأمني/غير المتوافق مع حفظ واستعادة المسودات في `IndexedDB` دون فقدان عمل المستخدم.

### المرحلة 2: تطبيق حفظ المسودات محلياً عبر IndexedDB في `OfficeWeb`
1. إنشاء مكتبة التخزين المحلي: `src/core/storage/indexedDbClient.ts`.
2. إنشاء خطاف الحفظ التلقائي: `src/features/onboarding/hooks/useProfileDraft.ts`.
3. تعديل `CompleteProfilePage.tsx` لربط الحقول بالمسودة المحلية وتخزينها تلقائياً مع عزلها بـ `userId`.
4. تعديل `ReviewSubmitPage.tsx` لإرسال `X-Idempotency-Key` ومسح المسودة عند نجاح الإرسال.

### المرحلة 3: تصحيح تعارض DTOs لشاشات التحقق في `AdminWeb`
1. تصحيح ملف `AdminWeb/src/features/verification/types.ts`:
   - استبدال `nationalIdNumber` بـ `documentNumber`.
   - استبدال `commercialRegistrationNumber` بـ `registrationNumber`.
   - استبدال `companyName` بـ `businessName`.
   - استبدال `taxIdentificationNumber` بـ `taxNumber`.
   - استبدال `businessType` بـ `businessActivity`.
   - إضافة كافة حقول مكتب النقل والسجل التجاري وترخيص النقل المطابقة للباك إند.
2. تحديث شاشة التفاصيل `VerificationReviewDetailPage.tsx` لتقرأ الحقول المصححة وتزيل مشكلة ظهور `—` الزائفة.

### المرحلة 4: بناء دليل المستخدمين والإشراف الإداري في `AdminWeb`
1. إضافة موديول `src/features/users/` (الصفحة، الجدول، خدمات الـ API، نافذة التعليق، نافذة إلغاء التعليق).
2. إضافة المسار `/users` في `routes.tsx` محمي بصلاحيات `['SuperAdmin', 'Admin']`.
3. إضافة خيار القائمة في `AdminSidebar.tsx` تحت عنوان "دليل المستخدمين والرقابة".

### المرحلة 5: بناء واجهة إدارة الأجهزة والجلسات (DEC-DEV-04)
1. إنشاء شاشة `DevicesSessionsPage.tsx` في كِلا التطبيقين.
2. تجهيز المكونات وفق قواعد حماية الجهاز الرئيسي `DEC-DEV-05`.

---

## 5. استراتيجية الاختبارات والتحقق المؤتمت (Testing & QA Strategy)

| نطاق الاختبار | نوع الاختبار | السيناريو وأهداف التحقق |
| :--- | :--- | :--- |
| **PWA Manifest & Installability** | Playwright E2E | التحقق من تحميل `manifest.webmanifest` بحالة 200، وفحص قيم `display: standalone`، `theme_color`، وأبعاد الأيقونات. |
| **Offline Shell & SW Caching** | Playwright E2E | تفعيل وضع `offline` في المتصفح والتحقق من بقاء هيكل التطبيق والصفحات الرئيسية قابلة للتصفح دون شاشة ديناصور المتصفح. |
| **PWA Prompt-on-Update (Normal Flow)** (`PWA-UPDATE-01`) | Playwright E2E | (`OfficeWeb` & `AdminWeb`): توفر إصدار جديد من SW مع مسودة نموذج غير محفوظة → التأكد من عدم إعادة التحميل تلقائياً → ظهور Banner التحديث → يحفظ المستخدم عمله في `IndexedDB` → يوافق على التحديث → إعادة التحميل → استعادة المسودة كاملة من `IndexedDB`. |
| **PWA Forced Update & Draft Preservation** (`PWA-UPDATE-01`) | Playwright E2E | (`OfficeWeb` & `AdminWeb`): وجود تحديث أمني أو تغيير غير متوافق في API → رفض تنفيذ العمليات الحرجة برسالة واضحة → التأكد من حفظ المسودات محلياً في `IndexedDB` دون فقدان → ظهور إشعار التحديث الإلزامي → موافقة المستخدم وإعادة التحميل → استعادة المسودات آلياً وعودة العمليات للعمل. |
| **IndexedDB Draft Persistence** | Playwright E2E | فتح صفحة استكمال ملف مكتب النقل، كتابة بيانات في عدة حقول، إغلاق التبويب وإعادة فتحه، والتأكد من بقاء البيانات. |
| **Account-Isolated Storage** | Playwright E2E | ملء مسودة بالمستخدم A، تسجيل الخروج، تسجيل الدخول بالمستخدم B، والتأكد التام من عدم تسرب مسودة A للمستخدم B. |
| **KYC Snapshot DTO Alignment** | Playwright E2E | إرسال طلب توثيق مكتب نقل كامل، ثم الدخول كمراجع في AdminWeb والتحقق من ظهور رقم الهوية ورقم السجل التجاري ورقم الترخيص بشكل صحيح (وليس `—`). |
| **Document Lightbox Interaction** | Playwright E2E | النقر على صورة بطاقة وسجل تجاري PDF، والتحقق من فتح الـ Lightbox، تكبير الصورة، وتدويرها 90 درجة وتنزيلها. |
| **User Suspension Flow** | Playwright E2E | دخول SuperAdmin لشاشة دليل المستخدمين، تعليق حساب مكتب نقل مع تدوين السبب، محاولة دخول المكتب والتأكد من منعه مع ظهور سبب التعليق. |

---

## 6. تقييم المخاطر والتوصيات الفنية (Risks & Recommendations)

1. **مخاطر تخزين المستندات الكبيرة في IndexedDB:**
   - *التوصية:* تخزين بيانات النصوص والأرقام والمسودات فقط في IndexedDB، مع الاكتفاء بتخزين `documentId` للمرفقات بعد رفعها للسيرفر، وعدم تخزين ملفات Blob كبيرة في IndexedDB لتفادي تجاوز سعة المتصفح المخصصة أو بطء الأداء.
2. **مخاطر تعارض التعديل المتزامن على المسودة من جهازين (DEC-DFT-03 / PEND-02):**
   - *التوصية:* اعتماد سياسة الختم الزمني `updatedAtUtc` واستراتيجية `Last-Write-Wins` مع إشعار تحذيري للمستخدم إذا كان هناك تعديل أحدث مسجل في السيرفر.
3. **آلية تحديث PWA في البيئات المؤسسية (`PWA-UPDATE-01` — حسم `PEND-04` بتاريخ 26 نوفمبر 2026):**
   - *القرار المعتمد:* اعتماد `Prompt-on-Update` (`registerType: 'prompt'`) حصراً في كلٍّ من **`OfficeWeb`** و**`AdminWeb`** دون تحديث تلقائي صامت، مع حفظ النماذج والمسودات في `IndexedDB` قبل إعادة التحميل واستعادتها بعده؛ وعند التحديث الأمني أو غير المتوافق تُمنع العمليات الحرجة حتى التحديث مع حفظ كامل المسودات وعدم فقدان عمل المستخدم.
4. **حدود وصيغ الوسائط التشغيلية مقابل التوثيق (`CARGO-MEDIA-01` — حسم `Cargo §9` بتاريخ 26 نوفمبر 2026):**
   - *الفصل الصارم في النطاق:* يسري قرار **`CARGO-MEDIA-01`** (`JPG/JPEG/PNG/WEBP` بحد `5 MB` للصور، و`PDF` فقط بحد `15 MB`، وحد `5` صور للحمولة، والتحقق النهائي في Backend عبر Magic Bytes والتخزين الخاص) على **الوسائط التشغيلية للنقل فقط** (صور الحمولة، `POD`، الحوادث، والمرفقات التشغيلية) في `E-03`/`E-06`.
   - *عدم تطابق `HamoolaFileUploader.tsx` الحالي وتحييد `KYC`:* المكون [HamoolaFileUploader.tsx](file:///d:/None/HamoolaProject/OfficeWeb/hamoola-office-web/src/shared/components/HamoolaFileUploader.tsx#L48-L99) مضبوط حالياً لصفحة `KYC` (`CompleteProfilePage.tsx`) على `image/jpeg,image/png,application/pdf` وبحد موحد `15 MB` دون `WEBP`؛ وتبقى سياسات `KYC` والملفات الشخصية الحالية دون تغيير بموجب هذا القرار، بينما يجب عند بناء مكونات رفع العمليات في `OfficeWeb` ومعاينة التشغيل في `AdminWeb` (`E-03`/`E-06`) اعتماد حدود وصيغ `CARGO-MEDIA-01` الموحدة مع Flutter وBackend.
4. **عزل مفاتيح الـ Manifest والأيقونات:**
   - التأكد التام من أن كل تطبيق يمتلك `id` و `scope` و `start_url` مستقلة لمنع تداخل التطبيقين عند تثبيتهما على نفس جهاز الحاسوب الخاص بمدير أو موظف يمتلك الصلاحيتين.

---
**نهاية تقرير التحليل المعماري والفني.**  
*جاهز للعرض والاعتماد للبدء في التنفيذ المباشر.*
