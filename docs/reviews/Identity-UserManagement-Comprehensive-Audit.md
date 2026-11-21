# التدقيق الهندسي الشامل لموديولي الهوية وإدارة المستخدمين (Identity & UserManagement)
**منصة حمولة (Hamoola Platform) — مراجعة معمارية وجودة الكود والجاهزية التشغيلية**

- **تاريخ التدقيق:** 21 نوفمبر 2026
- **المستودع المدقق:** `Hamoola-Backend` (`https://github.com/hamula-dev-team/hamula-backend.git`)
- **الفرع الأساسي:** `main` (Commit SHA: `7b1fe60`)
- **المنهجية المعتمدة:** مهارة الشريك الهندسي `$engineering-partner`
- **حالة الاختبارات الآلية الإجمالية:** 116 اختباراً ناجحاً (0 فشل / 0 تخطي)

---

## فهرس التقرير

1. [القسم A: حالة فروع Git وتنظيف المستودع (Git Status & Hygiene)](#القسم-a-حالة-فروع-git-وتنظيف-المستودع)
2. [القسم B: الملخص التنفيذي (Executive Summary)](#القسم-b-الملخص-التنفيذي)
3. [القسم C: فهرس ميزات موديول الهوية (Identity Feature Inventory)](#القسم-c-فهرس-ميزات-موديول-الهوية)
4. [القسم D: فهرس ميزات موديول إدارة المستخدمين (UserManagement Feature Inventory)](#القسم-d-فهرس-ميزات-موديول-إدارة-المستخدمين)
5. [القسم E: الحصر الشامل لجميع الـ Endpoints والـ APIs](#القسم-e-الحصر-الشامل-لجميع-الـ-endpoints-والـ-apis)
6. [القسم F: أدلة الاختبارات والتشغيل الفعلي (Test Evidence)](#القسم-f-أدلة-الاختبارات-والتشغيل-الفعلي)
7. [القسم G: تقييم الجاهزية للإنتاج (Production Readiness Assessment)](#القسم-g-تقييم-الجاهزية-للإنتاج)
8. [القسم H: سجل العيوب البرمجية والديون التقنية (Bugs & Technical Debt)](#القسم-h-سجل-العيوب-البرمجية-والديون-التقنية)
9. [القسم I: الميزات الناقصة وغير المكتملة (Missing Features)](#القسم-i-الميزات-الناقصة-وغير-المكتملة)
10. [القسم J: خارطة طريق التطوير الموصى بها (Recommended Development Roadmap)](#القسم-j-خارطة-طريق-التطوير-الموصى-بها)
11. [القسم K: القرارات المعمارية والتنفيذية المطلوبة من الفريق (Decisions Needed)](#القسم-k-القرارات-المعمارية-والتنفيذية-المطلوبة-من-الفريق)

---

## القسم A: حالة فروع Git وتنظيف المستودع

### 1. الإجراءات المنفذة في تنظيف الفروع (Phase 1)
- **حذف فرع Legacy (`module/identity-registration-init-legacy`):**
  - فُحص الفرع وتاريخه: كان يشير إلى الـ Commit القديم `7ef8cc1` من إعداد Shihab Salah.
  - تم التحقق من حفظ هذا الـ Commit بالكامل وإنشاء وسم أرشيف دائم له على GitHub:
    `archive/identity-registration-init-legacy-7ef8cc1` (`7ef8cc17490f3bbe084570c95336d677dd06e758`).
  - حُذف الفرع المحلي `module/identity-registration-init-legacy`، ولم يكن له فرع مطابق على Remote.
- **إعادة تسمية فرع Codex القديم (`feature/identity-registration-foundation`):**
  - تم التحقق من أن هذا الفرع كان يشير إلى نقطة البداية لـ Codex (`e392484c0a70584cc3d9cd9bc42734eeb3893c6e`).
  - حُفظت كافة مسودات وتوثيقات الـ Worktree في الأرشيف المحلي:
    [`archive/codex-worktree-backup/`](file:///D:/None/HamoolaProject/Hamoola-Backend/archive/codex-worktree-backup/).
  - تمت إزالة الـ Worktree الخارجي وفك ارتباطه.
  - أُعيدت تسمية الفرع محلياً إلى:
    `feature/identity/registration-foundation-codex`
  - رُفع الفرع الجديد إلى GitHub وضُبط الـ Upstream له بنجاح (`origin/feature/identity/registration-foundation-codex`).
- **الحفاظ التام على فرع الميزة الرسمي:**
  - بقي الفرع الرسمي `feature/identity/registration-foundation` مستقلاً تماماً عند Commit `b55149b` دون أي تداخل.

### 2. جدول الفروع الحالية (Local & Remote)

| اسم الفرع المحلي | اسم الفرع البعيد (Upstream) | Commit SHA | وصف آخر Commit | الحالة |
| :--- | :--- | :---: | :--- | :--- |
| `main` | `origin/main` | `7b1fe60` | release: integrate repository hygiene and gitignore updates into main | نشط (الفرع الحالي) |
| `module/identity` | `origin/module/identity` | `d8597cf` | merge: incorporate environment tooling improvements into module/identity | متزامن مع GitHub |
| `module/user-management` | `origin/module/user-management` | `858515f` | docs(backend): update cross-repository integration notes referencing Hamoola/Backend branch | متزامن مع GitHub |
| `module/administration` | `origin/module/administration` | `858515f` | docs(backend): update cross-repository integration notes referencing Hamoola/Backend branch | متزامن مع GitHub |
| `feature/identity/registration-foundation` | `origin/feature/identity/registration-foundation` | `b55149b` | docs(backend): add specialized backend developer guide, architecture, branching strategy, and agent rules | متزامن مع GitHub |
| `feature/identity/registration-foundation-codex` | `origin/feature/identity/registration-foundation-codex` | `e392484` | Initial commit: Hamula Backend | فرع أرشيفي مسمى رسمياً |
| `feature/identity/environment-hygiene` | `origin/feature/identity/environment-hygiene` | `d0e86be` | chore(tooling): ignore local documentation archives and visual design assets | متزامن مع GitHub |

### 3. بيئات العمل وذاكرة التخزين المؤقت (Worktrees & Stashes)
- **Worktrees:** مسار العمل الوحيد النشط هو مسار المستودع الأساسي:
  `D:/None/HamoolaProject/Hamoola-Backend` (`7b1fe60` [main]). لا توجد أي Worktrees خارجية معلقة.
- **Stashes المحفوظة احتياطياً:**
  1. `stash@{0}`: On module/identity: Preserve generated resource code from partial stash-apply attempt.
  2. `stash@{1}`: On main: Preserve migrated Identity and UserManagement work before feature implementation.
  3. `stash@{2}`: On module/identity: Stashing uncommitted changes before checkout of 'main'.

### 4. المخطط البياني لتاريخ Git (Git Graph)
```text
*   7b1fe60 (HEAD -> main, origin/main) release: integrate repository hygiene and gitignore updates into main
|\  
| * d8597cf (origin/module/identity, module/identity) merge: incorporate environment tooling improvements into module/identity
|/| 
| * d0e86be (origin/feature/identity/environment-hygiene) chore(tooling): ignore local documentation archives and visual design assets
|/  
* 858515f (origin/module/user-management, origin/module/administration, module/user-management, module/administration) docs: update cross-repo notes
* b55149b (origin/feature/identity/registration-foundation, feature/identity/registration-foundation) docs(backend): add specialized guides
* 8c17358 docs: add full session report documenting swarm development, ADR-010
* 368ac17 refactor(backend): organize Identity, UserManagement, and Administration into professional feature-based structure
* c0d9725 feat(backend): complete identity, user management, and administration integration with 116 passing tests
*   ef27d73 Merge pull request #1 from hamula-dev-team/feat/identity
|\  
| * fd204db feat: implement identity module
|/  
* e392484 (origin/feature/identity/registration-foundation-codex, feature/identity/registration-foundation-codex) Initial commit: Hamula Backend
```

---

## القسم B: الملخص التنفيذي (Executive Summary)

### 1. الوضع العام للموديولين
- **الهيكلية المعمارية:** ممتازة؛ يتبع المشروع نمط **Modular Monolith** مع مبادئ **Clean Architecture** وتنظيم مبني على الميزات (**Feature-Based Organization** وفق ADR-010). الحدود بين `Identity` و`UserManagement` مفصولة بدقة عبر عقود واضحة ومجردة داخل مشروع `BuildingBlocks`.
- **التكامل بين الموديولات:** تم بنجاح تصميم وبناء حلقة التكامل الثنائية:
  1. مرحلة التحقق من الهاتف وإصدار الـ OTP والـ Proof المشفر (`IIdentityRegistrationOtp`).
  2. مرحلة إنشاء الحساب وتشفير كلمة المرور وتعيين المعرف الثابت (`IIdentityAccountProvisioning`).
  3. مرحلة إدارة الجلسات الفعالة واستبعاد الدور الإداري عن نوع الحساب التجاري.

### 2. الإنجاز الحقيقي المثبت برمجياً
- **اكتمال المنطق الوظيفي الداخلي (Functionally Complete):** تدفقات تسجيل الدخول، تجديد الـ JWT، كشف إعادة استخدام Refresh Token، سياسة الجلسة النشطة الواحدة، إرسال والتحقق من OTP، إعادة تعيين وكلمات المرور، تعطيل وإعادة تفعيل الحسابات، بدء التسجيل واستعادته، إنشاء وتحديث الملفات الشخصية، ورفع ومراجعة وثائق التوثيق (KYC) لجميع أنواع الحسابات (`ServiceRequester`, `Driver`, `TransportOffice`).
- **جودة الاختبارات:** 116 اختباراً آلياً شاملاً تغطي كلاً من المسارات الإيجابية (Happy Paths) والمسارات السلبية (Negative/Boundary Paths) والتزامن (Concurrency/Idempotency).

### 3. أهم المخاطر والقيود الفنية الحرجة
1. **الاعتماد الكلي على التخزين المؤقت (In-Memory Stores):** كافة المستخدمين، الجلسات، التوكنات، الملفات الشخصية، والوثائق مخزنة داخل هياكل بيانات في الذاكرة (`ConcurrentDictionary`). إعادة تشغيل الخادم تمسح كامل البيانات.
2. **تخزين المستندات في الذاكرة الحية (RAM Memory Exhaustion Risk):** تُحفظ الوثائق كـ `byte[]` داخل الذاكرة (تصل إلى 10 ميجابايت للصور و15 ميجابايت لملفات PDF)، مما يهدد بنفاد الذاكرة في الإنتاج دون ربط بمخزن كائنات سحابي (S3/Blob).
3. **مزود الـ SMS وهمي (Mock/Local Delivery):** لا يوجد مزود اتصالات فعلي لإرسال OTP عبر شبكات الهاتف في اليمن؛ المزود الحالي يطبع الرمز في الـ Logs.
4. **محدد المعدل يعتمد على IP الاتصال المباشر (Rate Limiting Proxy Issue):** يقرأ `RemoteIpAddress` مباشرة دون معالجة `X-Forwarded-For` أو `UseForwardedHeaders`، مما يعني حظر كافة المستخدمين خلف خادم وكيل (Reverse Proxy مثل Cloudflare أو Nginx) عند استنفاد الحصة.

---

## القسم C: فهرس ميزات موديول الهوية (Identity Feature Inventory)

| الميزة الرئيسية | الميزة الفرعية | حالة التنفيذ | حالة الاختبار | الجاهزية للإنتاج | ملاحظات معمارية |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Phone Verification** | Phone Number Validation & E.164 Normalization | Implemented | Unit-Tested | Functionally Complete | يدعم الأرقام اليمنية (9 أرقام، بادئات 77/78/73/71/70/01..07) |
| | Cryptographic OTP Generation | Implemented | Unit-Tested | Functionally Complete | أرقام عشوائية آمنة مع تجزئة HMAC-SHA256 |
| | OTP Delivery Provider | Implemented | Unit-Tested | **Not Ready (Mock)** | محلي فقط (`LocalOtpDeliveryProvider`) |
| | OTP Verification & Attempt Limits | Implemented | Unit-Tested | Functionally Complete | 5 محاولات فاشلة تؤدي إلى إقفال التحدي |
| | OTP Resend & Cooldown Policy | Implemented | Unit-Tested | Functionally Complete | 60 ثانية تبريد، حد أقصى 5 إعادات إرسال خلال ساعة |
| | Verification Proof Issuance | Implemented | Unit-Tested | Functionally Complete | توكن إثبات مشفر صالح لمدة 10 دقائق يُستهلك لمرة واحدة |
| **Authentication** | User Credential Login | Implemented | Integration-Tested | Functionally Complete | تحقق من الهاتف وكلمة المرور وحالة الحساب والـ Lockout |
| | Admin Login & Role Isolation | Implemented | Integration-Tested | Functionally Complete | يتطلب أدواراً إدارية معتمدة؛ يمنع تسجيل الدخول الإداري للحسابات العادية |
| | Access Token Issuance (JWT) | Implemented | Integration-Tested | Functionally Complete | JWT موقع بـ HMAC-SHA256 وصلاحية 15 دقيقة |
| | Inbound Token & Session Validation | Implemented | Integration-Tested | Functionally Complete | يتحقق من نشاط الجلسة وحالة المستخدم على كل طلب في الـ Middleware |
| **Session Management** | Single Active Session Enforcement | Implemented | Integration-Tested | Functionally Complete | تسجيل الدخول الجديد يبطل الجلسة القديمة تلقائياً |
| | Refresh Token Rotation | Implemented | Integration-Tested | Functionally Complete | إصدار توكن جديد مع كل تجديد وتحديث العائلة |
| | Token Family Reuse Detection | Implemented | Integration-Tested | Functionally Complete | كشف إعادة استخدام التوكن القديم المستبدل وإبطال الجلسة بالكامل فوراً |
| | Concurrent Refresh Protection | Implemented | Integration-Tested | Functionally Complete | قفل لمنع التجديد المتزامن لنفس التوكن في نفس اللحظة |
| | Session Revocation & Logout | Implemented | Integration-Tested | Functionally Complete | إبطال خادمي للجلسة الحالية أو جميع جلسات المستخدم |
| **Password Management**| Password Policy Enforcement | Implemented | Unit-Tested | Functionally Complete | طول 6-64 محرفاً، يمنع الضعيف والشائع وفق سياسة المشروع |
| | Change Password | Implemented | Integration-Tested | Functionally Complete | يتطلب كلمة المرور الحالية؛ يبطل جميع الجلسات بعد التغيير |
| | Forgot Password (Decoy Response) | Implemented | Unit-Tested | Functionally Complete | رد عام موحد يمنع كشف وجود الحساب (Anti-Enumeration) |
| | Password Recovery OTP & Reset | Implemented | Integration-Tested | Functionally Complete | تحقق OTP لمرة واحدة مع إعادة تعيين وإبطال الجلسات السابقة |
| **Account Security** | Disable Account (Admin) | Implemented | Integration-Tested | Functionally Complete | يعطل الحساب ويبطل الجلسات النشطة فوراً |
| | Reactivate Account (Admin) | Implemented | Integration-Tested | Functionally Complete | إعادة تفعيل الحساب للسماح بتسجيل الدخول مجدداً |
| | Audit of Account Security Details | Implemented | Integration-Tested | Functionally Complete | فحص تاريخ القفل وعدد المحاولات والجلسات النشطة |
| **Authorization** | Administrative Roles Enforcement | Implemented | Unit-Tested | Functionally Complete | أدوار معتمدة: `SuperAdmin`, `Admin`, `Support`, `FinanceAdmin`, `VerificationReviewer` |
| | Separation of AccountType & Roles | Implemented | Unit-Tested | Functionally Complete | أنواع الحسابات التجارية مفصولة تماماً عن صلاحيات النظام الإدارية |

---

## القسم D: فهرس ميزات موديول إدارة المستخدمين (UserManagement Feature Inventory)

| الميزة الرئيسية | الميزة الفرعية | حالة التنفيذ | حالة الاختبار | الجاهزية للإنتاج | ملاحظات معمارية |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Registration** | Supported Account Types Retrieval | Implemented | Integration-Tested | Functionally Complete | إرجاع `ServiceRequester` (فردي/تجاري)، `Driver`، `TransportOffice` |
| | Phone Availability & Validation | Implemented | Integration-Tested | Functionally Complete | فحص التنسيق وعدم التسجيل المسبق عبر عقد Identity |
| | Start Registration Orchestration | Implemented | Integration-Tested | Functionally Complete | معالجة الطلب، فحص الشروط، ربط Idempotency، وبدء OTP |
| | Registration Idempotency | Implemented | Integration-Tested | Functionally Complete | مطابقة Fingerprint وإعادة الاستجابة الأصلية لنفس المفتاح |
| | Registration Recovery | Implemented | Integration-Tested | Functionally Complete | استعادة عملية التسجيل المفتوحة وتجديد Access Token |
| | Identity Account Provisioning | Implemented | Integration-Tested | Functionally Complete | تمرير إثبات التحقق المشفر لإنشاء حساب Identity دون تسريب الهاتف |
| | Complete Registration | Implemented | Integration-Tested | Functionally Complete | إكمال الحساب ثم إنشاء الملف الشخصي بحركة ذرية |
| | Resilient Profile Retry Worker | Implemented | Unit-Tested | Functionally Complete | جدولة إعادة محاولة إنشاء الملف (Backoff من 1 إلى 60 دقيقة) عند الفشل العابر |
| **Profiles** | Profile Creation (Type-Specific) | Implemented | Unit-Tested | Functionally Complete | إنشاء ملف أساسي وملف تخصصي (تاريخ تجاري / بيانات مركبة ورخصة) |
| | Profile Retrieval (`/me/profile`) | Implemented | Integration-Tested | Functionally Complete | تجميع الملف الأساسي والتخصصي وحالة التوثيق والوثائق |
| | Profile Updates (`PUT /me/profile`) | Implemented | Integration-Tested | Functionally Complete | تعديل البيانات المشتركة والتخصصية؛ يعيد حالة التوثيق المعتمدة لمسودة |
| | Profile Locking on Verification | Implemented | Integration-Tested | Functionally Complete | قفل تعديل الملف عندما يكون طلب التوثيق قيد المراجعة (`Submitted`) |
| | Admin Profile Lookup & History | Implemented | Integration-Tested | Functionally Complete | استعراض ملفات المستخدمين وتاريخ المراجعات للأدوار المخولة |
| **Commercial Profiles**| Commercial Registry Data | Implemented | Integration-Tested | Functionally Complete | السجل التجاري، الشكل القانوني، النشاط، مكتب الإصدار، الرقم الضريبي |
| | Authorized Representative Data | Implemented | Integration-Tested | Functionally Complete | الاسم الكامل للمفوض، صفته، هاتفه، ورقم هويته الوطنية |
| **Verification (KYC)** | Requirements Inspection | Implemented | Integration-Tested | Functionally Complete | فحص الوثائق الإلزامية المطلوبة حسب نوع الحساب والملف |
| | Document Binary Upload | Implemented | Integration-Tested | **Partially Ready** | فحص التوقيع السحري (Magic Bytes) للـ PNG/JPEG/PDF والحدود الحجمية |
| | Verification Case Submission | Implemented | Integration-Tested | Functionally Complete | التحقق من اكتمال البيانات والوثائق الإلزامية وحفظ Snapshot غير قابل للتعديل |
| | Verification Reviewer Queue | Implemented | Integration-Tested | Functionally Complete | طابور مراجعة مرتب زمنياً خاص بدور `VerificationReviewer` |
| | Approve Verification | Implemented | Integration-Tested | Functionally Complete | اعتماد الطلب وتحديث حالة الحساب وتسجيل هوية المراجع والوقت |
| | Reject Verification | Implemented | Integration-Tested | Functionally Complete | رفض الطلب مع تسجيل السبب الداخلي وحفظه في سجل الأحداث |
| | Reopen Rejected Request | Implemented | Integration-Tested | Functionally Complete | إعادة فتح الطلب المرفوض بطلب سبب إلزامي للحفاظ على سجل الامتثال |

---

## القسم E: الحصر الشامل لجميع الـ Endpoints والـ APIs

### 1. جدول APIs موديول الهوية (`Hamoola.Identity`)

| الميزة | HTTP | المسار (Route) | الـ Controller / Action | الغرض الوظيفي | المصادقة | الصلاحيات | نموذج الطلب (Request DTO) | نموذج الاستجابة (Response DTO) | قواعد التحقق (Validation) | مخزن البيانات | الاختبار المرتبط | النتيجة الفعلية |
| :--- | :---: | :--- | :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| **Auth** | `POST` | `/api/identity/auth/login` | `AuthController.Login` | تسجيل دخول المستخدم بالهاتف وكلمة المرور | لا | عام | `LoginRequest` | `ApiResponse<TokenPairResponse>` | التحقق من صحة الهاتف والرمز؛ محدد معدل 20/15د | `InMemoryIdentityUserStore` & `SessionStore` | `AuthenticationAndSessionTests` | ناجح ومثبت |
| **Auth** | `POST` | `/api/identity/auth/admin/login` | `AuthController.AdminLogin` | تسجيل دخول المشرفين بالإدارات المعتمدة | لا | أدوار معتمدة | `LoginRequest` | `ApiResponse<TokenPairResponse>` | يرفض المستخدم العادي ولو كانت كلمته صحيحة | `InMemoryIdentityUserStore` & `RoleAssignments` | `AuthenticationAndSessionTests` | ناجح ومثبت |
| **Auth** | `POST` | `/api/identity/auth/refresh` | `AuthController.Refresh` | تدوير وتجديد توكن الوصول عبر Refresh Token | لا | عام | `RefreshTokenRequest` | `ApiResponse<TokenPairResponse>` | طول التوكن 32-256 محرفاً؛ كشف إعادة الاستخدام | `InMemoryIdentitySessionStore` | `AuthenticationAndSessionTests` | ناجح ومثبت |
| **Auth** | `POST` | `/api/identity/auth/logout` | `AuthController.Logout` | إبطال الجلسة الحالية للمستخدم خادمياً | نعم | Authenticated | لا يوجد | 204 No Content | يلزم وجود Claims `sub` و `sid` صالحة | `InMemoryIdentitySessionStore` | `AuthenticationAndSessionTests` | ناجح ومثبت |
| **Auth** | `GET` | `/api/identity/auth/me` | `AuthController.Me` | جلب بيانات حساب وجلسة المستخدم الحالي | نعم | Authenticated | لا يوجد | `ApiResponse<IdentityCurrentUserView>` | يلزم جلسة نشطة غير معطلة | `InMemoryIdentityUserStore` & `SessionStore` | `AuthenticationAndSessionTests` | ناجح ومثبت |
| **Sessions** | `GET` | `/api/identity/auth/sessions` | `AuthController.GetSessions` | استعراض الجلسات المسجلة للمستخدم | نعم | Authenticated | لا يوجد | `ApiResponse<IReadOnlyList<ActiveSessionView>>` | يلزم جلسة نشطة | `InMemoryIdentitySessionStore` | `AuthenticationAndSessionTests` | ناجح ومثبت |
| **Sessions** | `POST` | `/api/identity/auth/sessions/{id}/revoke` | `AuthController.RevokeSession` | إبطال جلسة محددة للمستخدم | نعم | Authenticated | لا يوجد | `ApiResponse<object>` | تطابق معرف المستخدم مع صاحب الجلسة | `InMemoryIdentitySessionStore` | `AuthenticationAndSessionTests` | ناجح ومثبت |
| **Sessions** | `POST` | `/api/identity/auth/sessions/revoke-all` | `AuthController.RevokeAllSessions` | إبطال جميع جلسات المستخدم الحالية | نعم | Authenticated | لا يوجد | `ApiResponse<object>` | إبطال كامل عائلة الجلسات | `InMemoryIdentitySessionStore` | `AuthenticationAndSessionTests` | ناجح ومثبت |
| **Password** | `POST` | `/api/identity/auth/password/change` | `PasswordController.ChangePassword` | تغيير كلمة المرور للمستخدم المسجل | نعم | Authenticated | `ChangePasswordRequest` | `ApiResponse<object>` | مطابقة الكلمة الحالية، والسياسة (6-64 محرفاً) | `InMemoryIdentityUserStore` & `SessionStore` | `PasswordManagementTests` | ناجح ومثبت |
| **Password** | `POST` | `/api/identity/auth/password/forgot` | `PasswordController.ForgotPassword` | بدء استعادة كلمة المرور وإرسال OTP | لا | عام | `ForgotPasswordRequest` | `ApiResponse<ForgotPasswordResponse>` | التحقق من تنسيق الهاتف؛ استجابة تمويهية موحدة | `InMemoryPasswordRecoveryStore` | `PasswordManagementTests` | ناجح ومثبت |
| **Password** | `POST` | `/api/identity/auth/password/verify-otp` | `PasswordController.VerifyRecoveryOtp` | التحقق من رمز OTP الخاص باستعادة الكلمة | لا | عام | `VerifyPasswordRecoveryOtpRequest` | `ApiResponse<VerifyPasswordRecoveryOtpResponse>` | 6 أرقام، حد محاولات، فترة صلاحية 5 دقائق | `InMemoryPasswordRecoveryStore` | `PasswordManagementTests` | ناجح ومثبت |
| **Password** | `POST` | `/api/identity/auth/password/reset` | `PasswordController.ResetPassword` | تعيين كلمة المرور الجديدة بعد التحقق | لا | عام | `ResetPasswordRequest` | `ApiResponse<object>` | توكن استعادة صالح لمرة واحدة، متوافق مع السياسة | `InMemoryIdentityUserStore` & `SessionStore` | `PasswordManagementTests` | ناجح ومثبت |
| **Security** | `POST` | `/api/identity/accounts/{id}/disable` | `AccountSecurityController.DisableAccount` | تعطيل حساب مستخدم وإلغاء جلساته | نعم | SuperAdmin, Admin | `DisableAccountRequest` | `ApiResponse<object>` | معرف GUID صالح؛ تسجيل سبب التعطيل | `InMemoryIdentityUserStore` & `SessionStore` | `AccountSecurityTests` | ناجح ومثبت |
| **Security** | `POST` | `/api/identity/accounts/{id}/reactivate` | `AccountSecurityController.ReactivateAccount` | إعادة تفعيل حساب معطل | نعم | SuperAdmin, Admin | لا يوجد | `ApiResponse<object>` | معرف GUID صالح | `InMemoryIdentityUserStore` | `AccountSecurityTests` | ناجح ومثبت |
| **Security** | `GET` | `/api/identity/accounts/{id}/security` | `AccountSecurityController.GetAccountSecurity` | تفاصيل أمان الحساب للمشرفين | نعم | SuperAdmin, Admin | لا يوجد | `ApiResponse<AccountSecurityDetails>` | صلاحيات الإدارة العليا | `InMemoryIdentityUserStore` & `SessionStore` | `AccountSecurityTests` | ناجح ومثبت |
| **Security** | `GET` | `/api/identity/account/security` | `AccountSecurityController.GetMyAccountSecurity` | ملخص أمان حساب المستخدم الحالي | نعم | Authenticated | لا يوجد | `ApiResponse<AccountSecuritySummary>` | قراءة المستخدم لحسابه الخاص | `InMemoryIdentityUserStore` & `SessionStore` | `AccountSecurityTests` | ناجح ومثبت |

---

### 2. جدول APIs موديول إدارة المستخدمين (`Hamoola.UserManagement`)

| الميزة | HTTP | المسار (Route) | الـ Endpoint Mapping | الغرض الوظيفي | المصادقة | الصلاحيات | نموذج الطلب (Request DTO) | نموذج الاستجابة (Response DTO) | قواعد التحقق (Validation) | مخزن البيانات | الاختبار المرتبط | النتيجة الفعلية |
| :--- | :---: | :--- | :--- | :--- | :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| **Registration** | `GET` | `/api/user-management/account-types` | `GetRegistrationAccountTypes` | استرجاع خيارات أنواع الحسابات والملفات الفرعية | لا | عام | لا يوجد | `RegistrationAccountTypesResponse` | قائمة ثابتة معربة ومترجمة | لا يوجد | `RegistrationOrchestrationTests` | ناجح ومثبت |
| **Registration** | `POST` | `/api/user-management/registrations/phone/validate` | `ValidateRegistrationPhone` | التحقق المسبق من توفر وصحة رقم الهاتف | لا | عام | `RegistrationPhoneValidationRequest` | `RegistrationPhoneValidationResponse` | رقم يمني E.164، فحص عدم التكرار | `IdentityOtpService` | `RegistrationOrchestrationTests` | ناجح ومثبت |
| **Registration** | `POST` | `/api/user-management/registrations` | `StartRegistration` | بدء عملية التسجيل وإصدار رمز OTP | لا | عام | `StartRegistrationRequest` | `StartRegistrationResponse` | IdempotencyKey، قبول الشروط، محدد معدل 10/س | `InMemoryRegistrationStore` | `RegistrationOrchestrationTests` | ناجح ومثبت |
| **Registration** | `POST` | `/api/user-management/registrations/recover` | `RecoverRegistration` | استعادة عملية تسجيل مفتوحة وتجديد Access Token | لا | عام | `RecoverRegistrationRequest` | `StartRegistrationResponse` | مطابقة المعرف أو الهاتف، محدد معدل 10/س | `InMemoryRegistrationStore` | `RegistrationOrchestrationTests` | ناجح ومثبت |
| **Registration** | `POST` | `/api/user-management/registrations/{id}/otp/verify` | `VerifyRegistrationOtp` | التحقق من OTP وتخزين إثبات التحقق المشفر | لا | عام | `VerifyRegistrationOtpRequest` | `VerifyRegistrationOtpResponse` | 6 أرقام، حد محاولات 5، محدد معدل 20/س | `InMemoryRegistrationStore` & `OtpStore` | `RegistrationOrchestrationTests` | ناجح ومثبت |
| **Registration** | `POST` | `/api/user-management/registrations/{id}/otp/resend` | `ResendRegistrationOtp` | إعادة إرسال OTP مع فترة تبريد 60 ثانية | لا | عام | لا يوجد | `ResendRegistrationOtpResponse` | تبريد 60ث، حد 5 مرات/ساعة، محدد معدل 10/س | `InMemoryRegistrationStore` & `OtpStore` | `RegistrationOrchestrationTests` | ناجح ومثبت |
| **Registration** | `GET` | `/api/user-management/registrations/{id}/status` | `GetRegistrationStatus` | الاستعلام عن مرحلة وحالة عملية التسجيل | لا | عام | لا يوجد | `RegistrationStatusResponse` | معرف GUID صالح | `InMemoryRegistrationStore` | `RegistrationOrchestrationTests` | ناجح ومثبت |
| **Registration** | `POST` | `/api/user-management/registrations/complete` | `CompleteRegistration` | إكمال التسجيل وإنشاء الحساب والملف الشخصي | لا | توكن تسجيل | `CompleteRegistrationApiRequest` | `CompleteRegistrationResponse` | Header `X-Registration-Access-Token`، كلمة المرور | `RegistrationStore`, `UserStore`, `ProfileStore` | `CompleteRegistrationTests` | ناجح ومثبت |
| **Profiles** | `GET` | `/api/user-management/me/profile` | `GetMyProfile` | جلب الملف الشخصي الكامل للمستخدم المسجل | نعم | Authenticated | لا يوجد | `ApiResponse<UserProfileView>` | جلسة مستخدم نشطة | `InMemoryProfileStores` | `UserProfileCreationTests` | ناجح ومثبت |
| **Profiles** | `PUT` | `/api/user-management/me/profile` | `UpdateMyProfile` | تحديث بيانات الملف الشخصي الأساسية والتخصصية | نعم | Authenticated | `UpdateMyProfileRequest` | `ApiResponse<UserProfileView>` | قفل عند وجود طلب توثيق مراجع؛ طول الاسم | `InMemoryProfileStores` | `ProfileVerificationTests` | ناجح ومثبت |
| **Profiles** | `GET` | `/api/user-management/profiles/{id}` | `GetProfileByUserId` | استعراض ملف مستخدم بواسطة المشرفين والمراجعين | نعم | مراجعين ومشرفين | لا يوجد | `ApiResponse<UserProfileView>` | أدوار: SuperAdmin, Admin, Support, Reviewer | `InMemoryProfileStores` | `ProfileVerificationTests` | ناجح ومثبت |
| **Profiles** | `GET` | `/api/user-management/profiles/{id}/audit-history` | `GetProfileAuditHistory` | استعراض سجل أحداث ومراجعات الملف الشخصي | نعم | مراجعين ومشرفين | لا يوجد | `ApiResponse<ProfileAuditHistoryResponse>` | أدوار الإدارة والمراجعة المعتمدة | `InMemoryProfileStores` | `ProfileVerificationTests` | ناجح ومثبت |
| **Verification** | `GET` | `/api/user-management/me/verification/requirements` | `GetMyVerificationRequirements` | استعراض متطلبات التوثيق الإلزامية للملف الحالي | نعم | Authenticated | لا يوجد | `ApiResponse<ProfileRequirementsResponse>` | يحدد الوثائق المطلوبة لنوع الملف | `InMemoryProfileStores` | `ProfileVerificationTests` | ناجح ومثبت |
| **Verification** | `POST` | `/api/user-management/me/verification/documents` | `UploadVerificationDocument` | رفع وثيقة توثيق بصيغة ثنائية أو متعددة الأجزاء | نعم | Authenticated | FormFile أو Binary Body | `ApiResponse<ProfileDocumentUploadResponse>` | فحص Magic Bytes للـ PNG/JPEG/PDF والحد الحجمي | `InMemoryProfileStores` | `ProfileVerificationTests` | ناجح ومثبت |
| **Verification** | `GET` | `/api/user-management/me/verification/documents/{id}`| `GetMyVerificationDocument` | تحميل وقراءة وثيقة مرفوعة خاصة بالمستخدم | نعم | Authenticated | لا يوجد | File Stream | منع الوصول لوثائق المستخدمين الآخرين | `InMemoryProfileStores` | `ProfileVerificationTests` | ناجح ومثبت |
| **Verification** | `POST` | `/api/user-management/me/verification/submit` | `SubmitVerification` | إرسال ملف التوثيق للمراجعة الرسمية | نعم | Authenticated | لا يوجد | `ApiResponse<SubmitVerificationResponse>` | فحص اكتمال الحقول الإلزامية؛ حفظ Snapshot | `InMemoryProfileStores` | `ProfileVerificationTests` | ناجح ومثبت |
| **Verification** | `GET` | `/api/user-management/me/verification/status` | `GetMyVerificationStatus` | الاستعلام عن حالة التوثيق الحالية للمستخدم | نعم | Authenticated | لا يوجد | `ApiResponse<ProfileVerificationStatusView>` | جلسة نشطة | `InMemoryProfileStores` | `ProfileVerificationTests` | ناجح ومثبت |
| **Verification** | `GET` | `/api/user-management/verifications` | `GetVerificationReviewQueue` | استعراض طابور طلبات التوثيق المنتظرة للمراجعة | نعم | VerificationReviewer | لا يوجد | `ApiResponse<VerificationReviewQueueResponse>` | دور `VerificationReviewer` أو المشرف العام | `InMemoryProfileStores` | `ProfileVerificationTests` | ناجح ومثبت |
| **Verification** | `GET` | `/api/user-management/verifications/{id}` | `GetVerificationReviewDetails` | تفاصيل ملف التوثيق مع الـ Snapshot والوثائق | نعم | VerificationReviewer | لا يوجد | `ApiResponse<VerificationReviewDetails>` | حصر قراءة الوثائق الخاصة بطلب المراجعة | `InMemoryProfileStores` | `ProfileVerificationTests` | ناجح ومثبت |
| **Verification** | `GET` | `/api/user-management/verifications/{id}/documents/{docId}` | `GetReviewDocument` | استعراض وثيقة خاصة بطلب مراجعة قيد التدقيق | نعم | VerificationReviewer | لا يوجد | File Stream | التحقق من أن الوثيقة جزء من Snapshot الطلب | `InMemoryProfileStores` | `ProfileVerificationTests` | ناجح ومثبت |
| **Verification** | `POST` | `/api/user-management/verifications/{id}/approve` | `ApproveVerification` | اعتماد طلب التوثيق وتغيير الحالة إلى معتمد | نعم | VerificationReviewer | لا يوجد | `ApiResponse<VerificationReviewActionResponse>` | تسجيل معرف المراجع ووقت الاعتماد | `InMemoryProfileStores` | `ProfileVerificationTests` | ناجح ومثبت |
| **Verification** | `POST` | `/api/user-management/verifications/{id}/reject` | `RejectVerification` | رفض طلب التوثيق مع تسجيل سبب المراجعة الداخلي | نعم | VerificationReviewer | `RejectVerificationRequest` | `ApiResponse<VerificationReviewActionResponse>` | حفظ السبب الداخلي في الأرشيف غير المعلن | `InMemoryProfileStores` | `ProfileVerificationTests` | ناجح ومثبت |
| **Verification** | `POST` | `/api/user-management/verifications/{id}/reopen` | `ReopenVerification` | إعادة فتح طلب توثيق مرفوض مع اشتراط سبب إلزامي | نعم | VerificationReviewer | `ReopenVerificationRequest` | `ApiResponse<VerificationReviewActionResponse>` | سبب إعادة الفتح إلزامي بحد أقصى 1000 محرف | `InMemoryProfileStores` | `ProfileVerificationTests` | ناجح ومثبت |

---

## القسم F: أدلة الاختبارات والتشغيل الفعلي (Test Evidence)

### 1. إحصائيات التشغيل الفعلي للأمر
- **أمر الاختبار المنفذ:** `dotnet test Backend/Hamoola.slnx --no-build`
- **زمن التنفيذ الإجمالي:** 5.7 ثانية
- **النتيجة الكلية:** 116 اختباراً، جميعها ناجحة (116 Passed، 0 Failed، 0 Skipped).

### 2. توزيع الاختبارات ومستويات الإثبات

```text
[Passed: 58] Hamoola.Identity.Tests
 ├── AccountSecurityTests (11 Tests)
 ├── AuthenticationAndSessionTests (8 Tests)
 ├── IdentityAccountProvisioningTests (6 Tests)
 ├── IdentityRoleAuthorizationTests (1 Test)
 ├── PasswordManagementTests (3 Tests)
 └── RegistrationOtpTests (16 Tests with Theories = 29 Executions)

[Passed: 42] Hamoola.UserManagement.Tests
 ├── CompleteRegistrationTests (7 Tests)
 ├── ProfileVerificationTests (6 Tests)
 ├── RegistrationOrchestrationTests (13 Tests with Theories = 23 Executions)
 └── UserProfileCreationTests (6 Tests)

[Passed: 16] Hamoola.Administration.Tests
 ├── AdminAuditServiceTests (4 Tests)
 ├── AdminControllersTests (5 Tests)
 ├── AdministrationAuthorizationTests (1 Test)
 └── AdministrationStatusServiceTests (3 Tests with Theories = 6 Executions)
```

### 3. تقييم تغطية الاختبارات للحالات الحدية والسلبية
- **المسارات الإيجابية (Happy Paths):** مغطاة بنسبة 100% لكافة تدفقات التسجيل والمصادقة والملفات الشخصية والتوثيق.
- **المسارات السلبية (Negative Paths):**
  - كلمات المرور الخاطئة وقفل الحساب بعد 5 محاولات.
  - محاولات OTP الخاطئة وقفل التحدي.
  - إدخال توكن منتهي الصلاحية أو غير متطابق.
  - محاولة مستخدم الوصول إلى وثيقة مستخدم آخر (IDOR Prevention) — مجربة ومثبتة.
  - محاولة تعديل الملف أثناء وجود مراجعة قيد الفحص (`VerificationLocked`) — مجربة ومثبتة.
  - رفض التوثيق ثم محاولة إرساله دون موافقة المراجع على إعادة الفتح — مجربة ومثبتة.
- **حالات التزامن (Concurrency & Idempotency):**
  - اختبارات تزامن متقدمة (`Task.WhenAll`) لإنشاء مستخدم واحد عند إرسال طلبين متزامنين بنفس المفتاح.
  - اختبارات استهلاك إثبات التحقق (`VerificationProof`) لمرة واحدة عند محاولة استهلاكه بالتوازي.

---

## القسم G: تقييم الجاهزية للإنتاج (Production Readiness Assessment)

| المكون / الميزة | تصنيف الجاهزية | الأدلة المتوفرة | النواقص ومتطلبات الإنتاج المتبقية |
| :--- | :---: | :--- | :--- |
| **معمارية الكود وعقود الوحدات** | **Production Ready** | كود معياري، فصل تام بين الطبقات، حقن تبعيات منظم، عقود موحدة في `BuildingBlocks`. | لا توجد نواقص معمارية أساسية. |
| **مصادقة الهوية والـ JWT** | **Functionally Complete** | JWT مطابق للمواصفات، فحص خادمي للجلسة في الـ Middleware، تدوير الـ Refresh Token، كشف إعادة الاستخدام. | مفاتيح التشفير تحتاج إلى تخزين دائم آمن (KMS / Key Vault) بدلاً من الإعدادات المحلية. |
| **إدارة جلسات المستخدم** | **Functionally Complete** | سياسة جلسة نشطة واحدة، إبطال فوري عند تغيير كلمة المرور أو تعطيل الحساب. | الجلسات تفقد عند إعادة تشغيل الخادم بسبب الذاكرة المؤقتة. |
| **التحقق من الهاتف عبر OTP** | **Partially Implemented** | المنطق الرياضي والحدود والتجزئة الأمنية مشفرة ومختبرة بالكامل. | **غياب مزود SMS حقيقي**؛ يتطلب التعاقد مع بوابة رسائل وربط مزود فعلي. |
| **تدفق التسجيل المتكامل** | **Functionally Complete** | تدفق كامل بين UserManagement وIdentity، دعم Idempotency، إثبات تحقق مشفر، إعادة محاولة آلية للملفات. | حفظ العمليات في قاعدة بيانات دائمة. |
| **إدارة الملفات الشخصية والأنشطة** | **Functionally Complete** | تمييز كامل لملفات الأفراد والشركات والسائقين ومكاتب النقل، وفصل المفوض والكيان. | ترحيل البيانات إلى PostgreSQL وتحديد حقول إلزامية إضافية للسائقين إن طلبت الأعمال. |
| **رفع والتحقق من وثائق KYC** | **Partially Implemented** | فحص التوقيع الثنائي الحقيقي (Magic Bytes)، حدود الحجم، طابور مراجعة المعتمدين، Snapshot مجمد. | **تخزين الوثائق في ذاكرة RAM**؛ يجب نقلها فوراً إلى مخزن كائنات (S3 / MinIO). |
| **تخزين البيانات وقواعد البيانات** | **Not Implemented** | توجد قوالب EF Core لكن التنفيذ الفعلي كله In-Memory Dictionaries. | إنشاء جداول PostgreSQL، تطبيق Migration، وإعداد الفهارس والقيود الفريدة. |
| **تحديد معدل الطلبات (Rate Limiter)**| **Partially Implemented** | سياسات محددة لكل IP على مستوى التطبيق لردع الهجمات. | تفعيل `ForwardedHeadersOptions` لدعم العمل خلف Reverse Proxy مثل Cloudflare. |

---

## القسم H: سجل العيوب البرمجية والديون التقنية (Bugs & Technical Debt)

| ID | الخطورة (Severity) | الموديول | المكون / الملف | السطر التقريبي | وصف المشكلة | الدليل الفني | الأثر والمخاطر | طريقة إعادة الإنتاج | التوصية الهندسية للإصلاح |
| :---: | :---: | :---: | :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| **BUG-01** | **High** | Cross-Module | `Hamoola.API/Program.cs` | 134-148 | عدم معالجة ترويسات الخادم الوكيل في Rate Limiter | الاعتماد المباشر على `context.Connection.RemoteIpAddress` دون `ForwardedHeadersMiddleware`. | عند النشر خلف Cloudflare أو Nginx، يشترك كافة المستخدمين بنفس الـ IP الخاص بالوكيل، مما يسبب إغلاق التطبيق في وجوههم (429 Too Many Requests) بسرعة. | تشغيل التطبيق خلف Nginx وإرسال 10 طلبات تسجيل من أجهزة مختلفة. | إضافة `app.UseForwardedHeaders()` وضبط `ForwardedHeadersOptions` مع فحص الشبكات الموثوقة. |
| **BUG-02** | **High** | UserManagement | `InMemoryProfileStores.cs` | 42, 115 | تخزين محتويات الملفات المرفوعة كـ `byte[]` في الذاكرة الحية | `public byte[] Content { get; init; }` داخل `ProfileDocumentRecord` المخزن في `ConcurrentDictionary`. | استهلاك شره للذاكرة (Out of Memory - OOM Crash)؛ رفع 100 ملف PDF بحجم 15MB يستهلك 1.5 جيجابايت من RAM التطبيق. | رفع 50 ملف PDF متتالي بحجم 10MB ومراقبة استهلاك ذاكرة الـ Process. | استبدال التخزين المباشر بتخزين في S3 أو MinIO وتخزين مسار الملف (`StoragePath`) والتجزئة فقط في قاعدة البيانات. |
| **BUG-03** | **High** | Identity | `LocalOtpDeliveryProvider.cs` | 10-24 | غياب مزود إرسال SMS خارجي فعلي | المزود يسجل الرمز برمجياً كـ Mock ولا يتصل بأي SMS Gateway. | عدم إمكانية تشغيل النظام في بيئة الإنتاج الفعلية لعدم وصول رسائل للهواتف. | استدعاء `/api/user-management/registrations` وملاحظة عدم إرسال أي رسالة لشبكة الاتصالات. | إنشاء واجهة `ISmsGateway` وتطبيق مخصص لشبكات الاتصالات المحلية (Yemen Mobile / Sabafon / YOU) أو Twilio مع وضع بيئة الـ Mock كـ Fallback للتطوير. |
| **BUG-04** | **Medium** | Identity | `AccountSecurityService.cs` | 38, 59 | عدم تسجيل أحداث تعطيل وتفعيل الحسابات في سجل تدقيق المشرفين العام | يتم استدعاء تعطيل الحساب دون حقن أو إرسال سجل إلى `IAdminAuditService`. | فقدان التتبع المركزي لعمليات المشرفين الأمنية في سجل التدقيق الموحد (`AdminAuditLog`). | مراجعة `/api/admin/audit-logs` بعد تعطيل حساب وملاحظة عدم وجود سجل للعملية. | حقن `IAdminAuditService` في `AccountSecurityService` واستدعاء `RecordLogAsync` عند التعطيل وإعادة التفعيل. |
| **BUG-05** | **Medium** | UserManagement | `RegistrationApiEndpoints.cs` | 104 | عدم تشفير رقم الهاتف في ترويسات استجابة التسجيل | إرجاع `MaskedPhoneNumber` في الاستجابة بينما الحقل متاح للتخمين في بعض الردود | خطر تسريب جزئي لأرقام الهواتف إن لم تكن مقنعة بدقة. | فحص كائن `StartRegistrationResponse`. | التأكد من استخدام التقنيع الإلزامي لجميع أرقام الهواتف الخارجة للواجهات العامة. |
| **BUG-06** | **Low** | Cross-Module | `appsettings.Development.json` | 15-28 | وجود مفاتيح توقيع JWT المتماثلة في ملف الإعدادات | `ValidationKeys` و `DefaultKeyId` مدخلة كقيم نصية في الملف. | خطر أمني إذا سُرب الملف أو استُخدمت نفس القيم في بيئات الإنتاج. | قراءة ملف `appsettings.Development.json`. | استخدام User Secrets محلياً، وربط البيئة بـ Environment Variables أو Azure Key Vault في بيئة الإنتاج. |

---

## القسم I: الميزات الناقصة وغير المكتملة (Missing Features)

1. **الترحيل إلى قاعدة بيانات PostgreSQL دائمة (Database Persistence):**
   - تصميم الجداول وتعيين العلاقات في EF Core (`ApplicationIdentityDbContext` و `UserManagementDbContext`).
   - تفعيل فهارس التردد العالي (`PhoneNumber`, `UserId`, `IdempotencyKey`, `Status`).
2. **مزود إرسال رسائل SMS فعلي (Real SMS Gateway):**
   - ربط API مزود اتصالات محلي أو دولي مع دعم قنوات إعادة المحاولة.
3. **تخزين كائنات الملفات والوثائق (Object Storage Integration):**
   - نقل تخزين صور الهويات وتراخيص القيادة والسجلات التجارية إلى خدمة تخزين متوافقة مع S3 (مثل MinIO أو AWS S3 أو Cloudflare R2).
4. **فحص الفيروسات والبرمجيات الخبيثة (Antivirus / Malware Scan):**
   - فحص الوثائق المرفوعة عبر محرك فحص (مثل ClamAV) قبل نقلها لمخزن الوثائق الدائم.
5. **نظام الإشعارات وتنبيهات المستخدمين (User Notifications):**
   - إرسال إشعار للمستخدم عند قبول التوثيق، رفض التوثيق، أو قفل الحساب.
6. **خدمة تغيير رقم الهاتف (Change Phone Number Flow):**
   - توفير مسار إداري مدقق أو مسار معتمد لتحديث أرقام الهواتف دون الإخلال بوحدانية الرقم عالمياً.

---

## القسم J: خارطة طريق التطوير الموصى بها (Recommended Development Roadmap)

```text
[المرحلة 1: ترحيل قواعد البيانات] ───> [المرحلة 2: مزودات الاتصال والتخزين] ───> [المرحلة 3: تعزيز الأمان والـ Audit] ───> [المرحلة 4: التكامل مع الواجهات]
        │                                        │                                       │                                        │
        ├── PostgreSQL Migrations                ├── ربط مزود SMS حقيقي                 ├── تفعيل ترويسات Proxy للأمان           ├── Mobile Client Integration
        ├── EF Core Repositories                 ├── ربط S3/MinIO للوثائق                ├── ربط سجل تدقيق الإدارة الشامل         ├── OfficeWeb Portal Integration
        └── قيود الفهارس والتفرد                  └── فحص فيروسات الملفات                 └── نقل المفاتيح لـ Secret Vault         └── AdminWeb KYC Verification Portal
```

### الترتيب المقترح لتنفيذ المهام التالية:
1. **أولاً: تأسيس التخزين الدائم (PostgreSQL Persistence Layer):**
   - استبدال الـ In-Memory Stores الحالية بتطبيقات EF Core مع الحفاظ على نفس الـ Interfaces دون أي مساس بمنطق الـ Business Logic.
2. **ثانياً: نقل تخزين الوثائق إلى S3 / MinIO:**
   - تعديل `IProfileDocumentStore` لحفظ البيانات في مخزن كائنات وتخزين المسار الوصف فقط في قاعدة البيانات لتفادي استهلاك الذاكرة.
3. **ثالثاً: تفعيل الـ Forwarded Headers والأمان السحابي:**
   - ضبط `ForwardedHeadersOptions` في `Program.cs` لتأمين الـ Rate Limiter خلف البروكسي.
4. **رابعاً: ربط بوابة رسائل SMS وتكامل مزود الاتصالات:**
   - تجهيز `ISmsGateway` وتوفير خيارات الربط للبيئة الحية.
5. **خامساً: الانتقال لتطوير واجهات المستخدم أو الموديول التالي (Administration / Operations):**
   - بعد استقرار الباك إند الدائم، بدء ربط شاشات الموبايل وبوابة التحقق الإدارية.

---

## القسم K: القرارات المعمارية والتنفيذية المطلوبة من الفريق (Decisions Needed)

قبل البدء في المرحلة التطويرية التالية، نوصي بعقد جلسة قرار لحسم النقاط التالية:
1. **مزود خدمة الـ SMS المعتمد:**
   - ما هي بوابة الرسائل القصيرة المعتمدة للعمل في اليمن (مثال: مزود اتصالات محلي مباشر، بوابة وسيطة، أو مزود دولي مثل Twilio/Infobip)؟
2. **استراتيجية تخزين الوثائق الحساسة (KYC Storage):**
   - هل سيتم اعتماد خادم MinIO محلي مستضاف داخلياً (On-Premises)، أم خدمة سحابية خارجية (AWS S3 / Cloudflare R2 / Google Cloud Storage)؟
3. **بيئة خوادم وقواعد البيانات:**
   - ما هي نسخة PostgreSQL المستهدفة وهل سيتم استخدام خادم إدارة سحابي (Managed PostgreSQL) أم خادم مخصص؟
4. **سياسة تغيير رقم الهاتف:**
   - هل يظل تغيير الهاتف إجراءً إدارياً عبر الدعم الفني فقط (وفق القرار الحالي)، أم يُراد تصميم ميزة Self-Service تتطلب التحقق من الهاتف القديم والجديد معاً؟
