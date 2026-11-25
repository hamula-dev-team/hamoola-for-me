# المراجعة النهائية لاتساق وثائق مسودات السائق والتحقق النهائي

**تاريخ المراجعة:** 2026-11-25  
**طبيعة المهمة:** مراجعة معمارية وتوثيقية نهائية فقط (Read-Only Review — لم يتم تعديل أي ملف أو كود أو قاعدة بيانات)  
**النتيجة الإجمالية للجاهزية:** **جاهز بعد معالجة ملاحظات محددة**

---

## 1. ملخص تنفيذي ونتيجة المراجعة

تمت مراجعة المحتوى الفعلي الكامل لجميع الوثائق السبع المحددة والقرارات المعمارية `AD-013` إلى `AD-030` وسياسة فصل المسؤوليات.

- **النتيجة العامة:** القرارات الخمسة المعتمدة (**Approach C**، ملكية `DriverLicenseDraft` في `UserManagement`، بقاء السائق `Verified` أثناء استبدال المركبة أو تعديل الهوية/الرخصة، الاستبدال الجزئي للقاطرة والمقطورة، والتحقق النهائي عبر المسودات الثلاث) **موثقة بوضوح في المراجع الأساسية** (`AD-015`, ملحق `AD-028`, `personal-identity-draft-requirements.md`, `driver-license-draft-requirements.md`, `vehicle-draft-requirements.md`).
- **سبب عدم إعلان «جاهز بالكامل دون ملاحظات»:** كشفت المراجعة المباشرة وجود **بقايا نصية قديمة متناقضة** داخل جدول الفجوات والسطر 81 من [driver-profile-drafts-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/driver-profile-drafts-requirements.md) (تذكر 3 صور للهوية، وحقل `LicenseStatus` المحذوف، وإثبات الملكية الاختياري)، بالإضافة إلى إشارات قديمة في `AD-014`/`AD-016`/`AD-021` ونقص تفصيلي في حالتين ضمن الاستبدال الجزئي للقاطرة والمقطورة (تغيير البديل بعد التقديم، وآلية تعافي `TransportResources` عند فشل الترقية).

---

## 2. قائمة الملفات التي تمت مراجعتها

1. [architecture-decision-records.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/architecture-decision-records.md) (`AD-013` إلى `AD-030` وملحق `AD-028`)
2. [personal-identity-draft-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/personal-identity-draft-requirements.md)
3. [driver-license-draft-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/user-management/driver-license-draft-requirements.md)
4. [vehicle-draft-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/transport-resources/vehicle-draft-requirements.md)
5. [driver-profile-drafts-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/driver-profile-drafts-requirements.md)
6. [driver-independent-drafts-architectural-analysis.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/driver-independent-drafts-architectural-analysis.md)
7. [driver-independent-drafts-documentation-update-report.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/driver-independent-drafts-documentation-update-report.md)
8. [backend-flutter-responsibility-separation-policy.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/backend-flutter-responsibility-separation-policy.md) (مرجع مساند)

---

## 3. نتائج الفحص التفصيلية لكل محور (`A` إلى `G`)

### المحور A: اتساق ADRs
| البند المفحوص | النتيجة | الدليل | الوصف والأثر على التنفيذ |
|---|---|---|---|
| `AD-015` وملحق `AD-028` | **سليم ومتسق** | `architecture-decision-records.md` (الأسطر 59–61، 316–328) | يوضح `AD-015` ملكية `UserManagement` للهوية والرخصة و`TransportResources` للمركبات، ويحافظ ملحق `AD-028` على `UserProfileDraft` مع إجازة `DriverLicenseDraft` و`VehicleDraft`. |
| `AD-013` و`AD-030` | **سليم** | `architecture-decision-records.md` (الأسطر 35–40، 351–366) | متسقان مع عدم المساس بالبيانات الرسمية أثناء المراجعة والتنسيق `In-Process`. |
| إشارات تاريخية في `AD-014`, `AD-016`, `AD-021` | **ملاحظة تاريخية** | `architecture-decision-records.md` (`AD-014` سطر 49: Outbox؛ `AD-016` سطر 65: `driver_identity_drafts`؛ `AD-021` سطر 144: إرسال موحد) | قد تُربك المنفذ الجديد إن لم يُشر فيها إلى تحديثها عبر `AD-028` وملحقه و`AD-030`. |
| بقايا نصية قديمة في `driver-profile-drafts-requirements.md` | **تعارض نصي** | `driver-profile-drafts-requirements.md` (السطر 81 + جدول الفجوات الأسطر 138–140) | انظر القسم 4 أدناه (يذكر 3 صور، `LicenseStatus`، وملكية اختيارية). |

### المحور B: استقلال المسودات الثلاث
| البند المفحوص | النتيجة | الدليل | الوصف والأثر |
|---|---|---|---|
| مالك واضح، دورة حياة مستقلة، `EditVersion`، `Snapshots`، `VerificationRequest`، مراجعة ورفض وإعادة تقديم، `AD-020`/`AD-029` | **سليم** | `architecture-decision-records.md` (سطر 322)؛ `driver-profile-drafts-requirements.md` (القسم 5)؛ `driver-independent-drafts-architectural-analysis.md` (القسم 5) | موثق أن لكل مسودة دورة حياة مستقلة و`EditVersion` و`Snapshots` وطلبات مراجعة مستقلة مع الالتزام بـ `AD-020` و`AD-029`. |
| سلوك وجود مسودتين معتمدتين والثالثة قيد المراجعة | **سليم** | `driver-profile-drafts-requirements.md` (القسم 6.1 والقسم 7 البندان 2 و3) | موضح بقاء السائق `Unverified` وبقاء الموافقات الأخرى سليمة. |

### المحور C: التحقق النهائي للسائق
| البند المفحوص | النتيجة | الدليل | الوصف والأثر |
|---|---|---|---|
| الفصل بين التحقق الأولي والتعديل/الاستبدال بعد الاعتماد | **سليم** | `driver-profile-drafts-requirements.md` (القسم 6.1 و6.2)؛ `personal-identity-draft-requirements.md` (سطر 102)؛ `driver-license-draft-requirements.md` (سطر 80)؛ `vehicle-draft-requirements.md` (القسم 7.2) | السائق الجديد لا يصبح `Verified` إلا بالثلاث معاً؛ وبعد الاعتماد يبقى `Verified` أثناء مراجعة أي تعديل أو استبدال. |
| التمييز بين الحالات الخمس المطلوبة (`UserProfile.VerificationStatus`، اعتماد كل مسودة، الأهلية التشغيلية، المركبة الرسمية، طلب الاستبدال) | **نقص جزئي** | `driver-independent-drafts-architectural-analysis.md` (القسم 6 و7)؛ `vehicle-draft-requirements.md` (القسم 7.2 و7.3) | التمييز واضح بين `UserProfile.VerificationStatus` واعتماد المسودات والمركبة الرسمية وطلب الاستبدال، لكن **قاعدة «أهلية السائق التشغيلية»** (علاقتها بالتشغيل الفعلي في الموديولات اللاحقة) غير مفردة بقاعدة صريحة في وثيقة المتطلبات نفسها. |

### المحور D: استبدال القاطرة والمقطورة جزئياً
| البند المفحوص | النتيجة | الدليل | الوصف والأثر |
|---|---|---|---|
| استبدال القاطرة فقط / المقطورة فقط، بقاء غير المستبدل رسمياً، التحقق من التوافق، منع غير المتوافقة، عدم إعادة مراجعة الجزء الآخر تلقائياً، حفظ التاريخ والارتباط | **سليم** | `vehicle-draft-requirements.md` (القسم 7.3، الأسطر 172–185)؛ `driver-profile-drafts-requirements.md` (القسم 7 البندان 5 و6) | جميع هذه القواعد موثقة بدقة. |
| رفض الجزء البديل وإعادة تقديمه | **سليم ضمنياً** | `vehicle-draft-requirements.md` (القسم 8) | يخضع لسياسة المسودة والرفض وإعادة التقديم الحالية. |
| **تغيير الجزء البديل بعد تقديم الطلب** و**فشل اعتماد/ترقية الجزء البديل** | **نقص توثيقي** | `vehicle-draft-requirements.md` (القسم 7.3) | لم يُوثّق صراحةً سلوك قفل مسودة البديل بعد التقديم (`DRAFT_LOCKED` ومنع التغيير حتى البت) ولا مسار التعافي المحدد في `TransportResources` عند فشل الترقية بعد موافقة الإدارة. |

### المحور E: التنسيق والاستعادة وفق `AD-030`
| البند المفحوص | النتيجة | الدليل | الوصف والأثر |
|---|---|---|---|
| `In-Process`، معاملات محلية مستقلة، لا Shared DB Transaction، لا Outbox | **سليم** | `architecture-decision-records.md` (سطر 328، 354–362)؛ `driver-profile-drafts-requirements.md` (القسم 5 و6.3) | منصوص عليه صراحةً في الملحق والوثائق. |
| Idempotency، Retry بعد الفشل، Recovery بعد Restart، منع الترقية المكررة، منع استخدام Snapshot قديمة، الحفظ المحلي لنتيجة الاعتماد | **سليم في التحليل / مختصر في المتطلبات** | `driver-independent-drafts-architectural-analysis.md` (القسم 6، البنود 3–5)؛ `driver-profile-drafts-requirements.md` (القسم 6.3) | التحليل المعماري يفصل `LatestApprovedSnapshotId` والتحديث الشرطي الذري وحفظ `FinalVerificationSyncStatus = RetryPending` محلياً، بينما وثيقة المتطلبات (`driver-profile-drafts-requirements.md` سطر 111) اختصرته بـ `VerificationRetryWorker ومثيلاتها`. |

### المحور F: النقاط المفتوحة
| البند المفحوص | النتيجة | الدليل | الوصف |
|---|---|---|---|
| توافق `VehicleType` و`BodyType` و`TrailerType` | **سليم (موثقة كمفتوحة)** | `vehicle-draft-requirements.md` (القسم 9.3)؛ `driver-independent-drafts-documentation-update-report.md` (القسم 6) | موثقة بوضوح كأمر ينتظر الحسم. |
| مواءمة `Gender` وسياسة Flutter/Backend | **سليم (موثقة كمفتوحة)** | `personal-identity-draft-requirements.md` (القسم 6 البند 1 و3) | موثقة بوضوح دون افتراض حل. |
| رخصة القيادة المنتهية الصلاحية عند التقديم | **سليم (موثقة كمفتوحة)** | `driver-license-draft-requirements.md` (القسم 7.3) | موثقة بوضوح كسؤال مفتوح. |

### المحور G: الحسابات غير السائقين
| البند المفحوص | النتيجة | الدليل | الوصف |
|---|---|---|---|
| استمرار اعتماد `Individual`, `Commercial`, `TransportOffice`, `TransportCompany` بالهوية وحدها دون رخصة أو مركبة | **سليم ومتسق** | `architecture-decision-records.md` (سطر 327)؛ `personal-identity-draft-requirements.md` (سطر 102)؛ `driver-profile-drafts-requirements.md` (القسم 6.1 والقسم 7 البند 9) | منصوص عليه في الملحق ووثائق المتطلبات وسيناريو القبول رقم 9. |

---

## 4. قائمة التناقضات المكتشفة بين الوثائق

1. **تناقض داخلي في [driver-profile-drafts-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/driver-profile-drafts-requirements.md#L138-L140):**
   - **السطر 138:** يصف متطلب الهوية بـ `(9 حقول + 3 صور)` بينما القسم 2 (سطر 37) و`personal-identity-draft-requirements.md` ينصان على **12 حقلاً + 4 صور**.
   - **السطر 139:** يذكر `حالة قابلة للتحديث` و`غياب LicenseStatus ودورة تحديثه` بينما `driver-license-draft-requirements.md` (القسم 5) **حذف حقل `LicenseStatus` بالكامل**.
   - **السطر 140:** يذكر `إثبات الملكية الاختياري` بينما القسم 4 (سطر 79) و`vehicle-draft-requirements.md` (القسم 6.2) جعلاه **إلزامياً معتمداً**.
2. **تناقض نصي قديم في [driver-profile-drafts-requirements.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/driver-profile-drafts-requirements.md#L81):**
   - السطر 81 لا يزال يحيل إلى «نقطة استبدال جزء واحد والتوفيق مع `AD-028` للمناقشة» رغم أن النقطتين حُسمتا في القسم 5 وملاحق الوثائق.
3. **تعارض تاريخي بين `AD-014` و`AD-030` في [architecture-decision-records.md](file:///C:/Users/shiha/Desktop/HamoolaProject/docs/architecture/architecture-decision-records.md#L49):**
   - `AD-014` يذكر `Transactional Outbox`، بينما `AD-030` يستبعده كنمط أساسي.

---

## 5. قائمة النواقص التي يجب معالجتها قبل بدء التنفيذ

1. تحديث الأسطر `81` و`138–140` في `driver-profile-drafts-requirements.md` لإزالة البقايا المتعارضة مع القرارات المعتمدة.
2. إضافة نص واضح في `vehicle-draft-requirements.md` (القسم 7.3) يحدد:
   - قفل طلب استبدال القاطرة/المقطورة بعد التقديم (`Submitted` / `DRAFT_LOCKED`) حتى صدور قرار الإدارة.
   - سلوك استعادة `TransportResources` المحدد عند فشل ترقية الجزء البديل بعد موافقة الإدارة (`PromotionFailed` / `RetryPending`).
3. نقل تفاصيل آلية منع استخدام Snapshot قديمة ومفهوم الأهلية التشغيلية من وثيقة التحليل المعماري إلى قسم التنسيق في `driver-profile-drafts-requirements.md`.

---

## 6. النقاط المفتوحة التي تحتاج قراراً من المستخدم

1. **جدول التوافق التفصيلي:** قيم `TrailerType` وقواعد التوافق بين القاطرة والمقطورة (`VehicleType`/`BodyType`) عند الاستبدال الجزئي.
2. **التعامل مع رخصة قيادة منتهية الصلاحية (`IssueDate + 5 years` في الماضي):** هل يُسمح بتقديمها لتبتّ الإدارة فيها (كالهوية الوطنية) أم تُرفض عند التقديم؟
3. **مواءمة `Gender` وسياسة التحقق:** توضيح أين يُجمع `Gender` (إذ لا يوجد في `StartRegistrationRequest` الحالي)، وتأكيد الاستثناء المرحلي لعدم وجود Regex على حقول الهوية في Backend.
4. **مصير الحقول المتبقية في `CommonIdentityPayload`:** `email` و`additionalFields`.

---

## 7. تقييم الجاهزية والتوصية

- **تقييم الجاهزية:** **جاهز بعد معالجة ملاحظات محددة** (وليس جاهزاً فوراً قبل تنظيف التناقضات النصية المذكورة في القسم 4 وإضافة تفصيل حالتي القسم 5).
- **التوصية بالخطوة التالية:**
  1. السماح بتنظيف التناقضات الثلاثة في `driver-profile-drafts-requirements.md` وإضافة نقطتي الاستبدال الجزئي المذكورتين في القسم 5.
  2. حسم النقاط المفتوحة الثلاث في القسم 6 (وخاصة توافق القاطرة/المقطورة وحكم الرخصة المنتهية).
  3. بعد ذلك فقط، الانتقال إلى اعتماد خطة التنفيذ المرحلية (`Phase A` -> `Phase E`).

