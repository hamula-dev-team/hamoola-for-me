# Hamoola Platform — Single Persistent Draft Architecture Alignment Report
## تقرير المواءمة المعمارية: اعتماد مبدأ المسودة الواحدة المستمرة لكل مستخدم (AD-028) وتحديث سيناريوهات المرحلة الثالثة

**المشروع:** منصة حمولة (`HamoolaProject`)  
**الموديول:** إدارة المستخدمين (`Hamoola.UserManagement`) بالتكامل مع الهوية والإدارة  
**المرحلة:** المرحلة الثالثة — إدارة المسودات (Phase 3: Draft Management)  
**تاريخ التقرير:** 2026-11-24  
**الحالة:** معتمد ومكتمل بنسبة 100% (Approved & Aligned)  
**القرار المعماري المعتمد:** `AD-028: معمارية المسودة الواحدة المستمرة لكل مستخدم واللقطات التاريخية`  
**المراجع الحاكمة:** `AD-013`, `AD-014`, `AD-015`, `AD-022`, `AD-023`, `AD-024`, `AD-025`, `AD-026`, `AD-027`, `AD-028`, `SC-01` إلى `SC-07`

---

## 1. ملخص القرار المعماري المعتمد (AD-028)

اعتمد صاحب المشروع تصحيحاً وتأكيداً معمارياً جوهرياً لتوحيد وتثبيت دورة حياة مسودة الملف الشخصي في موديول `UserManagement`:

> **لكل مستخدم مسودة واحدة فقط مستمرة مرتبطة بملفه الشخصي طوال دورة حياة الحساب في جدول `user_profile_drafts`، محمية بالقيد الفريد الفيزيائي `UNIQUE(user_profile_id)`. لا يتم إنشاء مسودة ثانية أو جديدة عند طلب تحديث بيانات مستخدم معتمد، ولا عند رفض طلب التوثيق، ولا بعد الموافقة والترقية الرسمية. التقديمات المتكررة تُنشئ لقطات مجمدة جديدة ثابتة (`VerificationSnapshots`) وطلبات توثيق جديدة (`VerificationRequests`)، بينما تستمر المسودة نفسها دون مساس.**

---

## 2. جدول الملفات المعدلة والمنشأة

| # | مسار الملف | نوع الإجراء | ملخص التعديل / الإنشاء |
| :-: | :--- | :---: | :--- |
| 1 | [`docs/architecture/architecture-decision-records.md`](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/architecture-decision-records.md) | **تعديل** | إضافة وتوثيق القرار المعماري الجديد **`AD-028`** في الفهرس والمتن بكافة قواعده السبع ونتائجه وتبعاته. |
| 2 | [`docs/architecture/user-management/implementation-plan.md`](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/implementation-plan.md) | **تعديل** | تصحيح البند (83) لإلغاء الافتراض القديم القائل بـ "تهيئة مسودة عند بدء التحديث لمستخدم معتمد"، واستبداله بتأكيد استمرار نفس المسودة الواحدة وفق `AD-028`. |
| 3 | [`docs/architecture/user-management/scenarios/phase-03/SC-01-draft-initialization.md`](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/scenarios/phase-03/SC-01-draft-initialization.md) | **تعديل** | إضافة `AD-028` للمراجع الحاكمة؛ والتأكيد على أن التهيئة الأولية الفارغة تنشئ المسودة الدائمة الوحيدة للحساب المحمية بـ `AC-SC01-13`. |
| 4 | [`docs/architecture/user-management/scenarios/phase-03/SC-02-draft-retrieval.md`](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/scenarios/phase-03/SC-02-draft-retrieval.md) | **تعديل** | إضافة `AD-028` للمراجع الحاكمة؛ والتأكيد على أن `GET /me/draft` تقرأ وتجهز المسودة المستمرة نفسها مع الدمج الحي لمعلومات الرفض. |
| 5 | [`docs/architecture/user-management/scenarios/phase-03/SC-03-common-identity-editing.md`](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/scenarios/phase-03/SC-03-common-identity-editing.md) | **تعديل** | إضافة `AD-028` للمراجع الحاكمة؛ وتثبيت حفظ بيانات الهوية المشتركة داخل المسودة المستمرة نفسها دون إنشاء مسودات أخرى. |
| 6 | [`docs/architecture/user-management/scenarios/phase-03/SC-04-specialized-profile-editing.md`](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/scenarios/phase-03/SC-04-specialized-profile-editing.md) | **تعديل** | إضافة `AD-028` للمراجع الحاكمة؛ وتثبيت حفظ البيانات التخصصية بحسب نوع الحساب داخل المسودة المستمرة نفسها. |
| 7 | [`docs/architecture/user-management/scenarios/phase-03/SC-05-draft-documents-management.md`](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/scenarios/phase-03/SC-05-draft-documents-management.md) | **تعديل** | إضافة `AD-028` للمراجع الحاكمة؛ وتثبيت إدارة وثائق المسودة المستمرة وصون الوثائق التاريخية في اللقطات السابقة (`VerificationSnapshotDocument`). |
| 8 | [`docs/architecture/user-management/scenarios/phase-03/SC-06-draft-inactivity-freezing-resumption.md`](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/scenarios/phase-03/SC-06-draft-inactivity-freezing-resumption.md) | **تعديل** | إضافة `AD-028` للمراجع الحاكمة؛ وتصحيح البند (26) ومعيار القبول `AC-SC06-13` لتوضيح أن التجميد يمس المسودة المستمرة دون إنشاء مسودات تحديثية منفصلة. |
| 9 | [`docs/architecture/user-management/scenarios/phase-03/SC-07-draft-rejection-and-resubmission.md`](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/scenarios/phase-03/SC-07-draft-rejection-and-resubmission.md) | **إنشاء بالكامل** | بناء وتوثيق السيناريو السابع كاملاً وفق معمارية المسودة المستمرة، مع 11 معيار قبول دقيق ومخطط تسلسلي كامل. |

---

## 3. التعارضات والافتراضات القديمة التي عُثر عليها وكيف عولجت

### التعارض الأول: افتراض تهيئة مسودة جديدة عند بدء تحديث بيانات مستخدم معتمد
- **الموضع:** خطة التنفيذ [`implementation-plan.md`](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/implementation-plan.md#L83).
- **النص القديم:** *"تهيئة المسودة التلقائية عند التسجيل الأول وعند بدء التحديث لمستخدم معتمد"*.
- **سبب التعارض:** توحي العبارة بأن المستخدم المعتمد الذي يرغب في تحديث رخصته أو سجله التجاري يتم إنشاء مسودة ثانية له في جدول `user_profile_drafts`، وهو ما ينتهك القيد الفريد `UNIQUE(user_profile_id)`.
- **المعالجة:** تم تعديل النص ليصبح: *"تهيئة المسودة التلقائية الوحيدة عند التسجيل الأول، واستمرار استخدام نفس المسودة عند تحديث بيانات مستخدم معتمد دون إنشاء مسودة جديدة (AD-028)"*.

### التعارض الثاني: الالتباس بين مفهوم المسودة (Draft) ومفهوم اللقطة المجمدة (Snapshot)
- **الموضع:** سيناريوهات تقديم التوثيق وإعادة التقديم بعد الرفض.
- **سبب التعارض:** خلط بعض المفاهيم السابقة بين تقديم المسودة وإعادة تقديمها، مما يثير تساؤلاً: هل تُنشأ مسودة جديدة لكل تقديم؟
- **المعالجة:** تم الحسم القاطع في `AD-028` و `SC-07`: **Snapshot ليست Draft**. عند كل تقديم، تتولد `VerificationSnapshot` مجمدة جديدة وثابتة كصورة طبق الأصل للمراجعة الإدارية، بينما تظل `UserProfileDraft` مسودة واحدة مستمرة وقابلة للتحرير وإعادة التقديم اللانهائي.

### التعارض الثالث: صياغة تجميد مسودة المستخدم المعتمد في SC-06
- **الموضع:** وثيقة [`SC-06-draft-inactivity-freezing-resumption.md`](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/scenarios/phase-03/SC-06-draft-inactivity-freezing-resumption.md#L26) والمعيار `AC-SC06-13`.
- **النص القديم:** *"في حال كان المستخدم معتمداً رسمياً مسبقاً ويقوم بتعديل مسودة تحديثية..."*.
- **سبب التعارض:** استخدام لفظ "مسودة تحديثية" قد يفهم منه أنها مسودة أخرى مستقلة عن المسودة الأصلية.
- **المعالجة:** تم تعديل النص والمعيار ليؤكد صراحة: *"في حال كان المستخدم معتمداً رسمياً مسبقاً ويقوم بتعديل مسودته المستمرة لتحديث بياناته..."* مع الإسناد للقرار `AD-028`.

---

## 4. معايير القبول المعتمدة والمحدثة

1. **معايير SC-01 إلى SC-06:**
   - تم تعزيز المعيار `AC-SC01-13` الذي يفرض القيد الفيزيائي `UNIQUE(user_profile_id)`.
   - تم تحديث المعيار `AC-SC06-13` ليؤكد سريان التجميد والاستئناف على المسودة المستمرة دون مساس بالسجل الرسمي.
2. **معايير السيناريو الجديد SC-07 (11 معيار قبول):**
   - `AC-SC07-01`: استمرار نفس المسودة بعد الرفض وحظر إنشاء مسودة جديدة مطلقا.
   - `AC-SC07-02`: الصون التام للقطة المرفوضة وسجلات التدقيق التاريخية دون تعديل.
   - `AC-SC07-03`: إتاحة المسودة المستمرة للتحرير الفوري بعد الرفض دون قيود عددية.
   - `AC-SC07-04`: دمج معلومات الرفض العامة حياً عند استرجاع المسودة.
   - `AC-SC07-05`: إقران أسباب الرفض المحددة للوثائق داخل مصفوفة المستندات.
   - `AC-SC07-06`: استبدال وثيقة مرفوضة دون المساس بالوثيقة في اللقطة السابقة.
   - `AC-SC07-07`: ترقية الإصدار وتصفير عداد الـ 90 يوماً عند التصحيح بعد الرفض.
   - `AC-SC07-08`: ثبات السجل الرسمي وعدم تأثره بقرارات الرفض.
   - `AC-SC07-09`: إعادة التقديم تُنشئ لقطة جديدة وطلب توثيق جديد وتستمر المسودة نفسها.
   - `AC-SC07-10`: تجميد المسودة بعد الرفض في حال مرور 90 يوماً دون تصحيح.
   - `AC-SC07-11`: حظر التقديم المتكرر أثناء وجود طلب قيد المراجعة.

---

## 5. التحقق من القيود الصارمة

- [x] **عدم تعديل أي كود برمجي:** 0 أسطر كود برمجية تم تعديلها.
- [x] **عدم تعديل أي اختبارات:** 0 اختبارات تم تغييرها.
- [x] **عدم المساس بقاعدة البيانات:** 0 تعديلات على قاعدة البيانات أو الجداول الحية.
- [x] **عدم إنشاء أي Migrations:** لم يتم توليد أي ملف ترحيل.
- [x] **عدم تعديل تطبيقات الفرونت إند:** لا تعديل على Flutter أو AdminWeb.
- [x] **عدم البدء في SC-08 أو SC-09:** التوقف التام عند إنجاز المطلوب وانتظار توجيهات المستخدم.

---

## 6. الخلاصة والتأكيد المعماري

أصبحت جميع وثائق المرحلة الثالثة (`SC-01` إلى `SC-07`) وسجل القرارات المعمارية (`AD-028`) وخطة التنفيذ متسقة اتساقاً مطلقاً مع المبدأ المعماري المعتمد:
**مسودة واحدة مستمرة لكل مستخدم (1:1 Persistent Draft) تقابلها لقطات تاريخية مجمدة متعددة (1:N Snapshots) وسجلات توثيق غير قابلة للتعديل.**

