# تقرير تحديث الوثائق المعمارية ومتطلبات المسودات المستقلة للسائق

**تاريخ التقرير:** 2026-11-25  
**طبيعة المهمة:** توثيق القرارات المعمارية المعتمدة فقط (بدون أي تعديل برمجي أو على قاعدة البيانات أو تشغيل اختبارات)  
**المرجع الأساسي:** [driver-independent-drafts-architectural-analysis.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/driver-independent-drafts-architectural-analysis.md)

---

## 1. القرارات الخمسة التي تم توثيقها
1. **اعتماد Approach C وتوضيح `AD-028`:** الإبقاء على `UserProfileDraft` كمسودة الهوية الشخصية المشتركة لأنواع الحسابات الخمسة (`Individual`, `Commercial`, `Driver`, `TransportOffice`, `TransportCompany`)، وإنشاء `DriverLicenseDraft` مستقلة في `UserManagement` و`VehicleDraft` مستقلة في `TransportResources` للسائق، لكل منها دورة حياة، `EditVersion`, `Snapshots`, وطلبات مراجعة مستقلة.
2. **ملكية مسودة رخصة القيادة:** يملك `UserManagement` مسودة `DriverLicenseDraft` وبيانات رخصة القيادة المهنية، ويملك `TransportResources` بيانات المركبات والمقطورات ووثائقها وارتباطاتها.
3. **استبدال المركبة بعد اعتماد السائق:** يبقى السائق `Verified` وتبقى المركبة الرسمية الحالية معتمدة ومتاحة أثناء مراجعة البديلة، ولا يحدث الاستبدال الرسمي إلا بعد اعتماد البديلة مع حفظ المركبة السابقة وسجلاتها التاريخية.
4. **السماح بالاستبدال الجزئي للقاطرة والمقطورة:** جواز استبدال القاطرة وحدها أو المقطورة وحدها مع بقاء الجزء الآخر رسمياً معتمداً، والتحقق الإلزامي من التوافق بعد كل استبدال جزئي، ومنع اعتماد تركيبة غير متوافقة، وعدم فرض إعادة مراجعة تلقائية للجزء الآخر ما لم تستلزم قاعدة توافق ذلك.
5. **تعديل الهوية (ورخصة القيادة) بعد اعتماد السائق:** بقاء البيانات الرسمية القديمة سارية وبقاء السائق `Verified` أثناء المراجعة، وتحديث البيانات الرسمية فقط عند الاعتماد مع حفظ التاريخ والـ Snapshots السابقة.
6. **التحقق النهائي للسائق (`Final Driver Verification`):** لا يصبح السائق `Verified` إلا باعتماد المسودات الثلاث معاً (وفي `TractorWithTrailer`: اعتماد القاطرة والمقطورة وتوافقهما)، وفق تنسيق `AD-030` (`In-Process` عبر `BuildingBlocks`، معاملات محلية مستقلة، Idempotency وإعادة المحاولة والاستعادة بعد Restart دون Shared DB Transaction أو اعتماد Transactional Outbox كنمط أساسي).

---

## 2. قائمة الملفات التي أُنشئت أو عُدّلت

| الملف | الإجراء | ملخص التغييرات |
| :--- | :--- | :--- |
| [architecture-decision-records.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/architecture-decision-records.md) | **تعديل** | إضافة توضيح ملكية المسودات تحت `AD-015` + إضافة **ملحق `AD-028 (2026-11-25)`** لتوثيق Approach C، الاستبدال/التعديل بعد الاعتماد، والتحقق النهائي للسائق وفق `AD-030`. |
| [personal-identity-draft-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-requirements.md) | **تعديل** | إغلاق تعارض `AD-028` السابق، وتوثيق سياسة تعديل الهوية بعد اعتماد السائق (بقاء السائق `Verified` بالبيانات الرسمية القديمة أثناء المراجعة). |
| [driver-license-draft-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/driver-license-draft-requirements.md) | **تعديل** | إغلاق نقطة التوفيق مع `AD-028` باعتماد `DriverLicenseDraft` مستقلة داخل `UserManagement`، وتوثيق التعديل بعد الاعتماد وشرطها في التحقق النهائي للسائق. |
| [vehicle-draft-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/transport-resources/vehicle-draft-requirements.md) | **تعديل** | توثيق بقاء السائق `Verified` أثناء الاستبدال، إضافة القسم `7.3` لقواعد **الاستبدال الجزئي للقاطرة والمقطورة** والتوافق، وتحديث القسم `9` وفق `AD-028`/`AD-015`. |
| [driver-profile-drafts-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/driver-profile-drafts-requirements.md) | **تعديل** | تحديث الأقسام `5`, `6`, `7` لتعكس ملكية الموديولات، التحقق النهائي للسائق وحالات الفشل والاستعادة (`AD-030`)، وإضافة **9 سيناريوهات قبول** معتمدة. |
| [driver-independent-drafts-documentation-update-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/driver-independent-drafts-documentation-update-report.md) | **إنشاء** | هذا التقرير الختامي. |

---

## 3. معالجة التوافق مع `AD-013` إلى `AD-030`
- **`AD-013`:** ثبات البيانات الرسمية أثناء مراجعة التعديلات أو الاستبدالات بعد الاعتماد.
- **`AD-014` & `AD-030`:** احتفاظ `Administration` بمسؤولية المراجعة والقرار وتنسيق الترقية عبر عقود `BuildingBlocks` (`In-Process`) مع معاملات محلية مستقلة وآليات إعادة المحاولة والاستعادة (`VerificationRetryWorker`) بدون Shared Transaction أو Outbox كأساس.
- **`AD-015`:** تأكيد ملكية `UserManagement` للهوية ورخصة القيادة، وملكية `TransportResources` للمركبات والقاطرة والمقطورة ووثائقها.
- **`AD-028`:** إضافة ملحق `AD-028` يوضح أن `UserProfileDraft` ينظم مسودة الهوية الشخصية المشتركة للأنواع الخمسة دون منع وجود مسودات نطاق مستقلة (`DriverLicenseDraft`, `VehicleDraft`) في الموديولات المالكة لها.
- **`AD-017`, `AD-018`, `AD-019`, `AD-020`, `AD-025`, `AD-026`, `AD-027`, `AD-029`:** استمرار سريانها الكامل على جميع المسودات الثلاث دون تغيير.

---

## 4. قواعد الاستبدال الجزئي للقاطرة والمقطورة (الموثقة في `vehicle-draft-requirements.md`)
- السماح باستبدال القاطرة وحدها أو المقطورة وحدها دون إلزام باستبدال الجزء الآخر.
- بقاء الجزء غير المستبدل رسمياً معتمداً وبقاء المجموعة الرسمية سارية والسائق `Verified` أثناء مراجعة البديل.
- عدم فرض إعادة مراجعة تلقائية للجزء الآخر ما لم تستلزم قاعدة توافق موثقة ذلك.
- التحقق الإلزامي من توافق القاطرة والمقطورة بعد كل استبدال جزئي ومنع تفعيل أي تركيبة غير متوافقة.
- تحديث المجموعة الرسمية عند اعتماد البديل المتوافق فقط مع حفظ تاريخ الجزء السابق وارتباطه بالمجموعة.

---

## 5. سيناريوهات القبول المضافة (في `driver-profile-drafts-requirements.md` القسم 7)
1. اعتماد المسودات الثلاث -> تحول السائق إلى `Verified`.
2. رفض إحدى المسودات وإعادة تقديمها -> بقاء الموافقات الأخرى وبقاء السائق `Unverified` حتى اعتماد المرفوضة.
3. اعتماد الهوية والرخصة مع بقاء المركبة قيد المراجعة -> بقاء السائق `Unverified`.
4. استبدال مركبة كاملة لسائق `Verified` -> بقاء `Verified` بالمركبة الحالية حتى اعتماد البديلة وحفظ التاريخ.
5. استبدال القاطرة وحدها -> بقاء المقطورة رسمية والتحقق من التوافق عند اعتماد القاطرة البديلة.
6. استبدال المقطورة وحدها -> بقاء القاطرة رسمية والتحقق من التوافق ومنع غير المتوافقة.
7. فشل الاتصال بين الموديولات بعد اعتماد أحد الطلبات -> حفظ الحالة محلياً واستعادة التنسيق بعد التعافي أو Restart بدون ازدواجية.
8. تعديل الهوية بعد اعتماد السائق -> بقاء البيانات الرسمية القديمة سارية والسائق `Verified` أثناء المراجعة.
9. عدم تأثر أنواع الحسابات غير السائقين (`Individual`, `Commercial`, `TransportOffice`, `TransportCompany`).

---

## 6. التعارضات والأسئلة المفتوحة المتبقية
- لا توجد تعارضات معمارية غير محسومة بين `AD-013`–`AD-030` ومتطلبات المسودات الثلاث بعد توثيق ملحق `AD-028` وتوضيح `AD-015`.
- تبقى نقاط تفصيلية تقنية/منتجية للتصميم التفصيلي عند التنفيذ (مذكورة في وثائقها دون تخمين):
  1. قائمة قيم `TrailerType` وجدول قواعد التوافق التفصيلية بين `VehicleType`/`BodyType` للقاطرة والمقطورة، ونطاقات الأوزان وسنوات الصنع.
  2. الاستثناء المرحلي الموثق في `personal-identity-draft-requirements.md` حول إسناد فحص صيغ حقول الهوية لـ Flutter مقابل `backend-flutter-responsibility-separation-policy.md`، ومواءمة حقل `Gender` غير الموجود في `StartRegistrationRequest` الحالي.
  3. تأكيد تعامل النظام مع رخصة قيادة منتهية الصلاحية (`IssueDate + 5 years` في الماضي) عند التقديم (السماح للمراجعة الإدارية مقابل المنع).

---

## 7. تأكيد الالتزام بالقيود الصارمة
- لم يتم تعديل أي Source Code أو Entities أو DTOs أو Services أو APIs أو DbContext أو EF Configurations.
- لم يتم إنشاء أو تشغيل أي Migrations، ولم يتم الاتصال بقاعدة البيانات أو تعديل أي بيانات، ولم يتم تشغيل أي اختبارات أو تنفيذ Commit/Push/Merge.

