# تقرير التنظيف النهائي وتوحيد وثائق المسودات المستقلة للسائق (`Approach C`)

**تاريخ التقرير:** 2026-11-25  
**المرجع الأساسي للملاحظات:** [driver-independent-drafts-final-consistency-review.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/driver-independent-drafts-final-consistency-review.md)  
**طبيعة المهمة:** تنظيف وتوحيد وتوثيق فقط (بدون تعديل أي كود أو قاعدة بيانات أو Migrations أو اختبارات)

---

## 1. الوثائق التي تمت مراجعتها وتعديلها

| الوثيقة | الإجراء | ملخص التعديلات المنفذة |
| :--- | :--- | :--- |
| [architecture-decision-records.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/architecture-decision-records.md) | **تحديث توضيحي (دون محو التاريخ)** | - في `AD-014`: إضافة ملاحظة تاريخية توضح استبعاد `Transactional Outbox` لاحقاً واعتماد التنسيق `In-Process` وفق `AD-030`.<br>- في `AD-016`: إضافة ملاحظة استبدال معماري توضح تجاوز `driver_identity_drafts` واستقرار `UserProfileDraft` وفق `AD-028` وملحقه.<br>- في `AD-021`: إضافة ملاحظة استبدال معماري توضح استبدال الإرسال الموحد باعتماد المسودات الثلاث المستقلة (`Approach C`). |
| [personal-identity-draft-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-requirements.md) | **تنظيف وتوحيد** | - إزالة الإشارة إلى `Gender` كفجوة وتثبيت عدم وجود `Gender` في مسودة الهوية أو DTO التسجيل.<br>- إزالة الإشارات القديمة لـ `email` و`additionalFields` كعناصر مفتوحة، وحصر `CommonIdentityPayload` في الحقول الـ 12 المعتمدة والصور الأربع. |
| [driver-license-draft-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/driver-license-draft-requirements.md) | **تحديث قرار معتمد** | - استبدال السؤال المفتوح حول الرخصة المنتهية بالقرار المعتمد: السماح بتقديم رخصة منتهية الصلاحية للمراجعة الإدارية دون منع من Backend، مع تأكيد أن ذلك لا يعني القبول التلقائي ولا أهلية السائق للتشغيل. |
| [vehicle-draft-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/transport-resources/vehicle-draft-requirements.md) | **تحديث وإغلاق نواقص** | - توضيح أن قائمة الهياكل التسعة موحدة للمركبة والمقطورة.<br>- إضافة **قفل طلب الاستبدال** بعد التقديم (`Submitted` / `DRAFT_LOCKED`) حتى قرار الإدارة.<br>- توثيق **مسار التعافي عند فشل الترقية بعد الموافقة** (`PromotionFailed`, `RetryPending` وفق `AD-030` واستمرار المجموعة الرسمية القديمة حتى نجاح الترقية).<br>- إضافة القسم `7.4` لقواعد **توافق القاطرة والمقطورة والهيكل** (الاختيار الحر من القائمة التسعة، الفحص قبل الاعتماد، الإدارة المركزية للقواعد، والمراجعة اليدوية عند اختيار «هيكل مخصص آخر»، دون اختراع مصفوفة توافق تفصيلية). |
| [driver-profile-drafts-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/driver-profile-drafts-requirements.md) | **تنظيف وتوحيد شامل** | - إزالة البقايا القديمة (`9 حقول + 3 صور`، `LicenseStatus` كفجوة، `إثبات الملكية الاختياري`) وتصحيح جدول الفجوات والسطر 81.<br>- توضيح **الأهلية التشغيلية (`Operational Eligibility`)** والفصل الصريح بين `UserProfile.VerificationStatus`، واعتماد كل مسودة، والمركبة الرسمية، وطلب الاستبدال، وتأكيد بقاء السائق `Verified` ببياناته ومركبته الرسمية القديمة أثناء المراجعة.<br>- تثبيت آلية التعافي `PromotionFailed`/`RetryPending` ومنع استخدام لقطات قديمة. |
| [driver-independent-drafts-documentation-cleanup-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/driver-independent-drafts-documentation-cleanup-report.md) | **إنشاء** | هذا التقرير الختامي. |

---

## 2. القرارات الموثقة في هذه الجولة (معتمدة مسبقاً وليست مستحدثة)
- جميع التحديثات في هذه الجولة تعكس **قرارات سبق اعتمادها صراحةً** من المستخدم (Approach C، استبعاد `Gender`/`email`/`additionalFields` من مسودة الهوية، السماح بتقديم الرخصة المنتهية للمراجعة دون أهلية تشغيل تلقائية، قفل طلب استبدال الجزء بعد التقديم، مسار تعافي `PromotionFailed`/`RetryPending`، توحيد قائمة الهياكل التسعة للمركبة والمقطورة، والمراجعة اليدوية لـ «هيكل مخصص آخر» مع إدارة قواعد التوافق مركزياً).

---

## 3. التعارضات التي عولجت وكيفية معالجتها
1. **التعارض الداخلي في `driver-profile-drafts-requirements.md`:** تم تحديث الأسطر القديمة (`81` و`143–145`) لتتطابق كلياً مع الوثائق الثلاث المعتمدة (`12 حقلاً + 4 صور` للهوية، حذف `LicenseStatus`، وإلزامية إثبات الملكية).
2. **التعارض التاريخي في `AD-014`, `AD-016`, `AD-021`:** أُبقيت النصوص التاريخية محفوظة، وأُضيفت ملاحظات توضيحية صريحة تشير إلى استبدالها بـ `AD-030` و`AD-028` وملحقه (`Approach C`).
3. **نقصا الاستبدال الجزئي والتوافق:** تم توثيق قفل الطلب بعد التقديم، ومسار التعافي `PromotionFailed`/`RetryPending`، وقواعد التوافق والهيكل المخصص في `vehicle-draft-requirements.md`.

---

## 4. النقاط التي ما زالت تحتاج موافقة أو تحديداً لاحقاً
1. **مصفوفة التوافق التفصيلية وقيم `TrailerType`:** لم تُعتمد بعد مصفوفة توافق تفصيلية لأنواع القاطرات والمقطورات والهياكل التسعة، وتحتاج تحديداً لاحقاً إذا كانت لازمة للتنفيذ الآلي (بينما تُدار القواعد مركزياً وتُراجع «هيكل مخصص آخر» يدوياً).
2. **نطاقات التحقق الرقمية لبيانات المركبة/المقطورة:** الحدود الدنيا والعليا لسنة الصنع والأوزان (إن لزم فرضها في Backend أو Flutter).
3. **الاستثناء المرحلي لسياسة التحقق في مسودة الهوية:** ما يزال موثقاً في `personal-identity-draft-requirements.md` (القسم 6 البند 1) أن التحقق الوظيفي من الصيغ في Flutter والاكتفاء في Backend بالاكتمال وفحوصات الملفات هو استثناء مرحلي مقارنة بنص `backend-flutter-responsibility-separation-policy.md`.

---

## 5. تأكيد الالتزام بالضوابط
- **تأكيد صريح:** لم يتم تعديل أي Source Code أو DTO أو API أو Entity أو Service أو DbContext أو EF Configuration أو Migration أو Database أو Tests.
- **تأكيد Git:** لم يتم تنفيذ أي `commit` أو `push` أو `merge`.

---

## 6. نتيجة مراجعة الاتساق النهائية
**الوثائق الآن متسقة وموحدة وخالية من التناقضات الداخلية وجاهزة للانتقال إلى مرحلة التصميم التفصيلي والتنفيذ المرحلي (بعد مراجعتك وموافقتك الصريحة على البدء، ومع مراعاة النقاط الثلاث المؤجلة في القسم 4 عند التصميم التفصيلي لكل مرحلة).**

