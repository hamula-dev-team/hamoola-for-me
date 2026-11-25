# خطة معالجة سلامة بيانات التحقق — Phase 7.2-A (Verification Data Integrity Remediation)
**المشروع:** منصة حمولة (`HamoolaProject` / `Hamoola-Backend`)  
**المرحلة:** Phase 7.2-A — تحليل وإعداد خطة تصحيح سلامة البيانات (Plan Only — Pending Owner Approval)  
**المرجع التدقيقي:** [phase-07.1.1-final-audit-report.md](file:///c:/Users/shiha/Desktop/HamoolaProject/docs/architecture/readiness/phase-07.1.1-final-audit-report.md)  
**الترحيل قيد المراجعة:** [`20261125002714_AddDurableUploadAndCaseIngestionLifecycle.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Migrations/20261125002714_AddDurableUploadAndCaseIngestionLifecycle.cs)  
**البيئة المفحوصة:** `hamoola_dev` (`hamoola-dev-pg`, Port `5434`)  
**الحالة:** **مسودة مقترحة بانتظار موافقة المالك الصريحة (لم يُنفذ أي UPDATE / DELETE / INSERT / Migration)**

---

## 1. نطاق المهمة والالتزامات الحاكمة
بناءً على نتائج التدقيق في Phase 7.1.1، تعالج هذه الخطة المشكلات الأربع المرصودة في `hamoola_dev` فقط:
- **(A)** `31` صفاً في `user_management.verification_requests` وُسِمَت `Delivered` بلا `VerificationCase` مقابل.
- **(B)** `426` صفاً حقيقية/مربوطة في `user_management.verification_requests` بلا تعبئة `ingestion_case_id`.
- **(C)** `3` قضايا يتيمة في `administration.verification_cases` من اختبار `CaseIngestionService_ParallelDuplicateCalls`.
- **(D)** السجل `Failed` الوحيد (`8f9a2ada-fe3d-4b33-aa1b-ecfbbcffc6be`) وتداخل اختبارات الوحدة مع `hamoola_dev`.

> **تعهد التوقف:** هذه الوثيقة تحليل وخطة تغيير مقترحة فقط؛ لم يتم إجراء أي تعديل أو حذف في قاعدة البيانات أو الكود البرمجي، وتُعرَض القرارات أدناه للحصول على موافقتك قبل بدء التنفيذ.

---

## A — معالجة 31 طلباً موسوماً `Delivered` بلا `VerificationCase`

### A1. إثبات المصدر والأسباب الجذرية
بفحص كافة الطلبات الـ `31` التي تحقق `ingestion_status = 'Delivered'` وتفتقر إلى صف مقابل في `administration.verification_cases`، ثبت أن **100% (`31/31`)** منها تعود إلى `user_profiles.full_name = 'Test User'` مع `has_identity = false` و`has_registration_process = false` (لم تُنشأ عبر واجهات التسجيل أو HTTP API، بل أُدخلت عبر `TestDbContextHelper.CreateTestProfileAsync` المرتبط بـ `hamoola_dev`):

1. **الفئة الأولى (`14` صفاً — `-infinity` / لقطة فارغة `{}`):**
   - **المصدر:** [`SubmitDraftAsync_WhenAlreadySubmitted_Returns409Conflict_Per_AC_SC09_08`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/Drafts/UserProfileDraftServiceTests.cs#L423-L470).
   - **السبب:** يُدرج `VerificationSnapshot` (`{}`) و`VerificationRequest` مباشرة في `UserManagementDbContext` لاختبار رفض التقديم المتكرر (`409 Conflict`), دون استدعاء `IVerificationCaseIngestionService` أصلاً.
2. **الفئة الثانية (`14` صفاً — `"Salim Ahmed"`، 3 وثائق لكل لقطة):**
   - **المصدر:** [`SubmitDraftAsync_WhenReady_CreatesImmutableSnapshotAndVerificationRequest_Per_SC09`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/Drafts/UserProfileDraftServiceTests.cs#L359-L420).
   - **السبب:** يبني [`UserProfileDraftService`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Drafts/UserProfileDraftService.cs#L24-L38) بالمعامل الاختياري `caseIngestionService = null`، فيُحفظ `VerificationSnapshot` و`VerificationRequest` في `hamoola_dev` دون إرسال أي قضية إلى `Administration`.
3. **الفئة الثالثة (`3` صفوف — `"Ingest Fault User"`، وثيقتان لكل لقطة، قبل الترحيل):**
   - **المصدر:** تشغيلات ما قبل Phase 7.1 لاختبار [`CaseIngestionFault_DuringSubmit_PreservesSnapshotWithoutDoubleIngestionSideEffects`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/Phase7/Phase7DraftFreezeConcurrencyAndStorageFaultTests.cs#L509-L548).
   - **السبب:** حقنت تعطل `FaultInjectingCaseIngestionService` أثناء التقديم قبل وجود أعمدة `IngestionStatus`.

**السبب الجذري لتصنيفها `Delivered`:** قام الترحيل [`20261125002714_AddDurableUploadAndCaseIngestionLifecycle.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Migrations/20261125002714_AddDurableUploadAndCaseIngestionLifecycle.cs#L188-L194) بوسم كل الصفوف الـ `457` السابقة بـ `'Delivered'` بتحديث عام غير مشروط دون التفريق بين ما له قضية في `Administration` وما أُنشئ في اختبارات وحدة معزولة.

### A2. القائمة الكاملة للسجلات الـ 31 ومعرفاتها

| # | `request_id` | `user_profile_id` | `user_id` | `snapshot_id` | `draft_id` | `created_at_utc` | الفئة المصدرية |
|---|---|---|---|---|---|---|---|
| 1 | `0b2592e0-eec7-462c-bd07-34bef20fc478` | `836e606f-dcf1-41e0-916f-8e87fe0f697b` | `2728a54e-0fc2-4480-a2e2-084dd29b2190` | `3eb3b989-b5cc-48cf-a445-bda9bf93fb72` | `3fe4d05d-d9bf-47ef-9e6b-920524d02db6` | `-infinity` | `{}` (`WhenAlreadySubmitted`) |
| 2 | `19de40d9-e886-4ba4-adc4-b2ecd7220aa7` | `32ef9fe2-1c77-436f-8205-0ed65c4fd941` | `4be695a0-14c1-448e-9230-c9e70d403e68` | `289e36b8-2d05-4cde-ad55-76cae2216c50` | `601bd401-5edb-4e7e-a85c-20a718212b81` | `-infinity` | `{}` (`WhenAlreadySubmitted`) |
| 3 | `1c076d43-e13a-4db9-8f9c-3e4a54b6aab3` | `d2ffebb9-5d47-4a3f-bfca-63e7657ca276` | `4a227812-403f-42ac-9b26-54c3c9343c59` | `31cb9b0b-595b-4259-8a8e-da652b4beb7a` | `6848fa3e-3060-4497-9347-5e18567e2b9b` | `-infinity` | `{}` (`WhenAlreadySubmitted`) |
| 4 | `48aa73a5-400b-483c-996a-ebdc7c9b214a` | `0a6ced1d-82aa-402f-86be-cf04a349ab66` | `bf7614ab-211f-4d47-94df-1042e6eaf9a2` | `505fa8f2-1b00-4bab-bc9e-ac0d786596e4` | `991b2279-69ee-42f7-bf6f-6c95481aaf10` | `-infinity` | `{}` (`WhenAlreadySubmitted`) |
| 5 | `674c7e6f-9a17-4249-8828-63cc53f3b969` | `08ca4a2c-9d7b-4a12-b0c8-e663e524ce8d` | `9a49eb13-aeea-4391-a85a-122fd9bc50bc` | `2b1453a4-dd12-4d34-9d94-c6fc2137e8a9` | `d7f62b52-8ea6-4ffe-8335-ffe6436c8433` | `-infinity` | `{}` (`WhenAlreadySubmitted`) |
| 6 | `67db3e20-a8c3-4e45-b349-42b7a8075575` | `f216e8c1-3c05-45e9-93e5-cbc320471363` | `ba6df8fe-b52a-4a33-9ecc-20e4cd8ec352` | `185b1510-0b82-4903-8dfe-c5358f07bdf1` | `8a9c48ed-8f68-404c-a7b9-4e73f08142c0` | `-infinity` | `{}` (`WhenAlreadySubmitted`) |
| 7 | `79d9f58e-c827-4c8c-995d-c54226566073` | `6c68df11-1a2e-4b4f-ae73-7a292e109eeb` | `8b2d0c65-436d-42fc-9936-04617e127d1a` | `98845423-0c0d-4645-bbec-7f3d0175e32d` | `55f368cc-5958-47c7-8bd7-a6eb9572d1b7` | `-infinity` | `{}` (`WhenAlreadySubmitted`) |
| 8 | `9ae8ec2d-f98e-43ed-9883-4e75752b82b3` | `37f864f6-7180-45e5-9825-5527067349cc` | `f1806c37-6c9d-4da8-b062-8d2a9b952f35` | `e958bb67-9d3f-404b-a166-7afd62e5a97d` | `235f60db-7ae4-4189-b9e0-d3b95f2dd645` | `-infinity` | `{}` (`WhenAlreadySubmitted`) |
| 9 | `ab323b26-e112-41c0-91ce-ecee9ce6e2dd` | `92461582-c11f-4555-a8fc-c96ec04046b7` | `30765c2c-c8b4-4941-9528-fa359af07194` | `47688e50-e5a7-4af6-9f3a-1c1b997bad99` | `72b8b51e-a90c-44ed-bc89-e37ec3494d36` | `-infinity` | `{}` (`WhenAlreadySubmitted`) |
| 10 | `abd2898e-343e-4b14-b743-ff0f5eb78333` | `2cd9d0d7-d709-4228-869d-16f03d05e704` | `4b047282-8da0-4da2-872e-7db1c299a30b` | `c43ea8ba-9751-45a5-b39a-a7583bb551e2` | `790521ed-5349-491a-b18a-09613ab55ac7` | `-infinity` | `{}` (`WhenAlreadySubmitted`) |
| 11 | `b30e1f28-14a9-4cc6-ada6-f1261df5cdd4` | `554f4d62-0aa8-435d-a61e-b4ee72417ee9` | `3adb2628-b37a-4999-9d24-1f1f7fbbc28f` | `e7f584ee-17e0-4855-843c-32c400165c16` | `b074327c-1ddd-443e-a51b-621cbb4273a1` | `-infinity` | `{}` (`WhenAlreadySubmitted`) |
| 12 | `bb808f1b-9448-4685-a1b4-7316e6117fc8` | `6f6bedab-9c17-4f1b-bccd-91b0722eb3d3` | `551520d9-a434-4f06-8353-2997daaa0303` | `ffb64295-7efe-4418-b3ac-4215ee3a7d67` | `f21097b1-4f9a-4c4b-b6ca-b2484ae89bc0` | `-infinity` | `{}` (`WhenAlreadySubmitted`) |
| 13 | `def8d605-0b81-4a0e-b99c-465db9156f6e` | `c1856387-e72d-4db3-b714-9a67e75fdff2` | `5f229122-4ad0-4bc6-9f79-05624a05f884` | `d9349fb3-b61f-410e-9628-8cf028a3f424` | `43b829f4-656b-40a1-9b4a-7f89db12335c` | `-infinity` | `{}` (`WhenAlreadySubmitted`) |
| 14 | `e8c4a8ea-45b5-4250-b287-bdd996c0bec0` | `060689fc-5eed-4c38-b464-0319c612480f` | `75706473-f5cc-4862-8108-90730e9b621d` | `5bb896ca-8802-481e-929a-7cad9b0e7b12` | `7e939b9a-7f15-4551-88d0-e47a0ddbfa80` | `-infinity` | `{}` (`WhenAlreadySubmitted`) |
| 15 | `e6e77c71-f97a-42f0-afc9-e15338bc144e` | `2eef7210-0439-4f99-afa7-d5a811a49032` | `f039db62-3d85-45c8-80a3-ddfb649a03c5` | `f06ad5a1-0d7c-4bb1-b8d3-963ccf9243c2` | `06f3dd7f-7e53-449c-89b2-163a21279292` | `2026-11-24 20:09:32.857156+00` | `"Salim Ahmed"` (`SubmitDraft_WhenReady`) |
| 16 | `6f2be959-7194-4025-8f38-9be981f24fb2` | `676a6a23-2643-4d10-9e5b-383031dad327` | `cb76d00f-7f3e-468b-8eac-f9b01a1c44b4` | `422355d3-88eb-47f5-ad49-938a5186844f` | `5e7210fd-d891-415a-96a1-4fd767ac4b2e` | `2026-11-24 21:06:32.531118+00` | `"Salim Ahmed"` (`SubmitDraft_WhenReady`) |
| 17 | `d4ca07bc-6991-49ec-81e7-13236a9937a2` | `4bd00241-09ee-4776-81c1-b73f094a9474` | `b83a7822-7236-46e0-9e70-1ae4a9c94212` | `2a6482a4-ac9f-4e10-9fa0-b727fd093afb` | `41a2d0b8-1bb9-4a1a-af68-68713b2a2b36` | `2026-11-24 21:11:06.316515+00` | `"Salim Ahmed"` (`SubmitDraft_WhenReady`) |
| 18 | `f4130a36-ef65-4900-b1f8-419804d6acd2` | `f9706467-7291-4e2a-a115-74d993c41ab2` | `b94c9f00-ad32-4b35-9e8c-c1343a52c3da` | `ecdfe443-2133-46b5-986c-45b64f8cb5ed` | `0078aaee-b944-49af-b631-ffbcdba99033` | `2026-11-24 21:15:33.403857+00` | `"Salim Ahmed"` (`SubmitDraft_WhenReady`) |
| 19 | `89965b52-c866-4e7e-a90a-a7c26cb3a85d` | `bc378e01-db97-4a9f-9c08-5a3bfe1bae8c` | `33e04837-b4f0-4b1c-ad74-c1f3aa3c1945` | `a6c60c20-a2cc-470d-98b8-923ab597b341` | `b0ada6ff-c655-4ab5-83bd-8f862ace6e0d` | `2026-11-24 21:36:26.433201+00` | `"Salim Ahmed"` (`SubmitDraft_WhenReady`) |
| 20 | `927d4a84-fe02-439c-81dd-afe9416d5f12` | `0800823a-475b-4cba-a70d-bb2bc22961be` | `641d73f8-f948-4d85-a55f-9a62f70d7400` | `65e62a3d-d36b-46c9-b5ab-4462befda72a` | `1878d07e-b299-4282-8d75-62231baa6b96` | `2026-11-24 21:46:14.602058+00` | `"Salim Ahmed"` (`SubmitDraft_WhenReady`) |
| 21 | `df562466-cbd9-40ad-ad16-4fc45e45be83` | `56f7d344-d645-4414-9b02-3feeded3d698` | `3f31c201-fdde-4ebe-a189-9d1b77352ce1` | `c5fba4e1-19ca-419b-9f01-59c2a8c9c141` | `5208aa7d-463c-4f68-9f08-286dc3bf3815` | `2026-11-24 22:29:43.927692+00` | `"Salim Ahmed"` (`SubmitDraft_WhenReady`) |
| 22 | `5d38c0c9-ee17-48d9-b8f0-30d9d64a3229` | `b8d6adab-9df9-4abe-bcb9-8a5f31478567` | `582edb84-9795-41eb-841b-7d3bf3f5b71c` | `b9ae85ee-2485-46d7-b231-c26ff2376243` | `fe9e3f4e-88a2-474a-b914-c7d1a54f0052` | `2026-11-24 22:31:03.013052+00` | `"Salim Ahmed"` (`SubmitDraft_WhenReady`) |
| 23 | `b0cee1dc-85db-4b27-ada0-130c0eea0835` | `a813d128-522b-46c8-8c54-141e866b8c99` | `5bbb4beb-6fd9-49b1-88ea-10c913574efa` | `bc2dd5ae-8099-405a-95ce-df0734d5df64` | `cc98341f-1095-47e2-8640-ba78334915c6` | `2026-11-24 22:47:27.189182+00` | `"Salim Ahmed"` (`SubmitDraft_WhenReady`) |
| 24 | `47761fa8-af6a-4529-bd07-3a5b036c41c1` | `93bea785-1286-48d6-a741-440466f22096` | `ac33ec46-5e62-4fff-81e0-8e7e4e00008d` | `e7b7fc0a-5740-4e77-8d3b-9ade92b5d1bc` | `19d223e1-5f0a-40f7-80f7-2c46674a97e8` | `2026-11-24 23:25:45.347186+00` | `"Salim Ahmed"` (`SubmitDraft_WhenReady`) |
| 25 | `8eae3dc2-599e-4208-ab3b-73d5fb64c549` | `f8d52f55-1770-4afe-b4b7-e27ad202f275` | `e2d1d527-3d24-465d-a607-31f11674f05a` | `f4760736-9a8d-45e7-bb55-6326c7db9c4b` | `fe90e1f0-8503-422d-9b53-66f008c83f09` | `2026-11-24 23:41:41.188303+00` | `"Salim Ahmed"` (`SubmitDraft_WhenReady`) |
| 26 | `10c1f920-2986-4edc-a377-695f168e738a` | `57ce65b7-0954-4479-bac3-b25fd13d24a6` | `996304ef-f5f4-4dd9-bbc8-a86ae992dc33` | `0d108bf1-5059-4d59-8be8-f87a7be69fb5` | `ca69fbd1-d990-4a8f-9427-dc8bfefbcb2a` | `2026-11-24 23:50:46.431508+00` | `"Ingest Fault User"` (`CaseIngestionFault`) |
| 27 | `14b2595a-7c04-4f0a-b797-a53658786e2e` | `c28c5ebf-73d6-436f-a21f-69edf96da65b` | `8b58dbda-eb92-4a34-a44c-1761ef94cde0` | `8b9e3ced-b0e5-4d98-b203-e49a94470f7b` | `1f1fb63d-4835-4d6c-91da-747b62664667` | `2026-11-24 23:50:46.495083+00` | `"Salim Ahmed"` (`SubmitDraft_WhenReady`) |
| 28 | `581cc210-7e16-4e91-93fd-1358f8ecff0d` | `c9ea574a-6f09-49f8-9da6-3bbde8e9dd90` | `30d1ca91-315c-4562-a175-075b2032f9c0` | `efc24210-4ddf-4141-93f2-dc341508fb8c` | `bdcd2b67-a785-4ec2-ae93-3490cd0562f5` | `2026-11-24 23:52:05.342127+00` | `"Ingest Fault User"` (`CaseIngestionFault`) |
| 29 | `b54bac99-febd-4046-b96c-ec1fda8e4c3b` | `418eb98d-f0c0-4009-8687-f9bc0c2339db` | `cc083f37-d5cf-4a3b-872d-a4a722fd5dbb` | `4a2f62e5-1a17-4fec-a43e-42d602194884` | `39c46a62-277e-45cb-87e1-fb1b4e8485fa` | `2026-11-24 23:52:05.416521+00` | `"Salim Ahmed"` (`SubmitDraft_WhenReady`) |
| 30 | `91d16af8-06da-4781-ae6c-25e91947aeba` | `1f32bd07-f099-439a-a678-39d49d0fa7e2` | `3ee5c64a-12de-4d19-a612-f622ebdcd1d3` | `32d557a9-2179-4f0a-a34f-8dd0ffcc9a7e` | `c28b9159-99c8-49c3-a7a6-bb4f2469facf` | `2026-11-24 23:54:15.291112+00` | `"Ingest Fault User"` (`CaseIngestionFault`) |
| 31 | `9e2cd2ee-3456-4f5b-8aaa-30a8f9a6a486` | `d4b1ccc3-89d6-4679-84ca-82295a6d747d` | `65a7b319-96d8-420b-b599-3c9bf660adad` | `ab733c15-d590-43f6-8f36-bb9007aa451c` | `8f7eb413-d0f2-49cd-b38c-3d8610167f04` | `2026-11-24 23:54:15.341907+00` | `"Salim Ahmed"` (`SubmitDraft_WhenReady`) |

### A3. تقييم الحالة الصحيحة وخيارات المعالجة
**تحذير هندسي مهم حول سلوك Worker:** يبحث [`VerificationCaseIngestionRetryWorker`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/UserManagement/Infrastructure/Workers/VerificationCaseIngestionRetryWorker.cs#L68-L73) دورياً عن `NotAttempted` و`InProgress` و`RetryPending`. لذا **يُحظر تصحيح الـ 31 صفاً إلى `NotAttempted` أو `RetryPending` ما دامت في `hamoola_dev`** لأن Worker سيدفعها فور الإقلاع إلى `Administration` كـ 31 قضية وهمية لـ `'Test User'`!

| الخيار | الوصف | الأثر على السكيما والـ Worker | التوصية |
|---|---|---|---|
| **الخيار A1 (تصحيح دلالي إلى `Failed` دون Migration)** | تحويل الـ `31` صفاً إلى `Failed` مع `last_ingestion_error = 'REMEDIATED_UNIT_TEST_ARTIFACT_NO_CASE'` وتثبيت `ingestion_attempt_count = 6` وصفر حذف. | لا يحتاج Migration؛ يتوقف Worker تماماً عن لمسها؛ تزول صفة `Delivered` الكاذبة؛ يصبح كل `Delivered` في الجدول مقابل قضية حقيقية 100%. | يحل الإشكال فوراً ضمن البنية الحالية، لكنه يخلط التسمية مع `Failed` التشغيلية. |
| **الخيار A2 (توسيع `CaseIngestionStatus` أو إضافة وسم عزل `TestArtifact` — موصى به معمارياً)** | إضافة حالة صريحة مثل `NotApplicable` / `LocalTestOnly` إلى `CaseIngestionStatus` (أو عمود `is_test_artifact boolean`) بحيث تُوسم الـ 31 صفاً (والسجل `8f9a2ada`) كبيانات اختبار معزولة ولا تدخل في عداد `Delivered` أو `Failed` الإنتاجي. | يتطلب Migration صغيرة لاحقاً (فقط بموافقتك)، ويعزل بيانات الاختبار بصراحة دلالية 100% دون حذف. | **الموصى به** إذا أُبقي على بيانات الوحدة التاريخية داخل `hamoola_dev`. |
| **الخيار A3 (استبعاد/حذف سجلات اختبارات الوحدة `'Test User'` خارج `hamoola_dev` بعد موافقتك)** | نقل أو حذف سجلات `'Test User'` من `hamoola_dev` وإلزام `Hamoola.UserManagement.Tests` بقاعدة اختبارية منفصلة مستقبلاً (`hamoola_unit_tests`). | تنظيف جذري لـ `hamoola_dev`، لكنه عملية `DELETE` تستوجب موافقتك الصريحة وفق القواعد. | خيار تنظيف نهائي اختياري لك إن رغبت بعدم بقاء صفوف وحدة في `hamoola_dev`. |

---

## B — معالجة 426 طلباً حقيقياً بلا `ingestion_case_id`

### B1. التحقق العلاقاتي والتأكد من التطابق `1:1`
نتيجة التحقق القرائي المباشر على جميع الـ **426** صفاً (`WHERE r.ingestion_case_id IS NULL AND c.id IS NOT NULL`):
- **العدد الإجمالي والتميز:** `426` طلباً مميزاً يقابل `426` قضية مميزة في `administration.verification_cases` (`distinct_requests = 426`, `distinct_admin_cases = 426`).
- **فحص التعدد والتعارض:** `vreq_with_non_one_case = 0` | `admin_cases_multi_vreq = 0` (`1:1` تام).
- **مطابقة الحقول المرجعية (100%):**
  - `r.snapshot_id = c.snapshot_id`: **`426/426`**
  - `r.user_profile_id = c.user_profile_id`: **`426/426`**
  - `r.submission_number = c.submission_number`: **`426/426`**
- **توزع المصادر وحالات المراجعة:**
  - `274` طلباً لها هوية مسجلة في `identity."AspNetUsers"` (`Phase 5/6/7` عبر HTTP API).
  - `152` طلباً دون هوية `AspNetUsers` ولكنها مررت قضايا فعلية في `administration.verification_cases` (`108` `Ahmed Test Driver` من [`AdministrationVerificationIntegrationTests.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Administration/AdministrationVerificationIntegrationTests.cs#L68)، و`18` `Submit EndToEnd User` + `18` `Snapshot Stream User` من [`DraftApiIntegrationTests.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/UserManagement/DraftApiIntegrationTests.cs#L190-L254)، و`8` `Phase7 Coordination Subject` من `Phase7CoordinationAndRetryFaultTests`).
  - توزع الحالات متطابق منطقياً: `182 Submitted/Open`, `104 Approved/Completed`, `55 Submitted/Claimed`, `51 Rejected/RejectedWaitingAction`, `20 Submitted/Reopened`, `12 Approved/Reopened`, `2 Approved/Claimed`.

### B2. خطة التحديث الآمنة (`Backfill`) لـ `ingestion_case_id`
تعبئة `ingestion_case_id`, `ingestion_delivered_at_utc`, و`ingestion_attempt_count` في سكيما `user_management` عملية صيانة بيانات لمرة واحدة (`One-time Data Remediation`) باستخدام خريطة الارتباط الفعلية `c.verification_request_id = r.id`؛ ولا تغير `request_status` ولا تمس `AD-030` في كود التطبيق.
- يُقيد الـ SQL بشرط التزامني: `WHERE r.ingestion_status = 'Delivered' AND r.ingestion_case_id IS NULL` والربط الصارم بـ `c.verification_request_id = r.id AND c.snapshot_id = r.snapshot_id AND c.user_profile_id = r.user_profile_id`، داخل معاملة مع فحص `426` صفاً بالضبط.

---

## C — التحقيق في 3 `VerificationCases` اليتيمة

### C1. المعرفات ونتائج الفحص المباشر
| # | `case_id` (`administration`) | `verification_request_id` | `user_id` | `user_profile_id` | `snapshot_id` | `status` | `created_at_utc` |
|---|---|---|---|---|---|---|---|
| 1 | `b0b801f4-77ba-462c-a257-85c904a9d520` | `4aee6700-fa88-479a-8d2b-d38fd891ad3d` | `2ed9f538-cffb-48fe-bb8f-1393cb400acc` | `3473f58f-114d-4bc6-8479-48a3f4092640` | `9d4c47e6-600c-492e-b3ce-7d9b83fe5a2b` | `Open` | `2026-11-24 23:52:28.313501+00` |
| 2 | `92b03258-d8fe-4fd4-8618-1a181b4b54d4` | `d4e622d8-8ad1-4a0a-8c34-9df4fa95ddff` | `ddad0cc4-4b2f-4861-9c1e-af965ddd68f2` | `04e15c15-6337-485b-b649-cc22a6a6a39b` | `6939c0e2-b293-46dc-b03f-b39e0d58ca1b` | `Open` | `2026-11-24 23:54:43.372710+00` |
| 3 | `6d6f898a-4e74-43bc-95c8-1eea0a637fe8` | `626e455c-2583-4635-adf8-568f56707a6d` | `c90f3444-54e0-4370-9905-67c91270ef13` | `d07ac39a-e140-4588-8a97-bfec4ec85613` | `42e0ed39-8ee6-47e3-ab7d-119d9b9a811c` | `Open` | `2026-11-25 00:43:02.456787+00` |

- **السمات المشتركة للثلاث:** `full_name = 'Idempotent Ingest User'`, `account_type = 'Individual'`, `phone_number = '+967770001234'`, `has_claims = false`, `has_decisions = false`, `has_identity = false`, `has_profile = false`.
- **المصدر والسبب:** أنشأها الاختبار [`CaseIngestionService_ParallelDuplicateCalls_CreateSingleVerificationCase`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.Api.IntegrationTests/Phase7/Phase7CoordinationAndRetryFaultTests.cs#L461-L485) الذي يستدعي `VerificationCaseIngestionService.IngestCaseAsync` بـ `Guid.NewGuid()` لـ 4 معرفات (`userId`, `profileId`, `requestId`, `snapshotId`) مباشرة ضد `AdministrationDbContext` (`hamoola_dev`) دون وجود أي سجل مقابل في `UserManagement` أو `Identity`.
- **هل هي بيانات اختبار بحتة؟** **نعم 100%** (غير مرتبطة بأي مستخدم أو طلب أو لقطة، ولم تتعرض لأي حجز أو قرار).
- **أثرها الحالي وخيارات التعامل:** بقاؤها بحالة `Open` يجعلها تظهر في استعلامات الطابور (`GET /api/administration/verification-queue`) دون `Snapshot` مقابل (`404` إذا حاول مراجع استعراض تفاصيل اللقطة). **المقترح:**
  - **على مستوى الكود الاختباري مستقبلاً:** تعديل الاختبار لينشئ `UserProfile`/`Snapshot`/`VerificationRequest` أولاً في نطاق معزول أو يستخدم قاعدة اختبارية مستقلة (`hamoola_test`) بدلاً من حقن معرفات يتيمة في `hamoola_dev`.
  - **على مستوى القضايا الثلاث القائمة في `hamoola_dev`:** عرض خيارين على المالك: **(C1 بدون حذف)** تصنيفها أو إغلاقها/نقلها من `Open` إذا تقرر إبقاؤها، أو **(C2 بموافقة المالك الصريحة)** حذف القضايا الثلاث اليتيمة وحدها لأنها لا ترتبط بأي `Snapshot` أو `Document` أو `Identity`.

---

## D — السجل `Failed` الوحيد (`8f9a2ada-fe3d-4b33-aa1b-ecfbbcffc6be`)

- **تفاصيل السجل:** `user_profile_id = 25a2e4c4-ec80-4735-ba2b-af3f98cfcab3`, `snapshot_id = a1404450-e229-45e7-bd29-48f44af1b92d`, `draft_id = 33641e39-a95a-4d0d-a595-7f3c4090096b`, `full_name = 'Test User'`, `snapshot_payload = {"fullName": "Ingest Fault User", ...}` (`2` profile_docs, `2` snapshot_docs, `2` upload_ops, `has_identity = false`, `has_reg = false`).
- **علاقته بالاختبار المنشئ:** هو النسخة الرابعة (بعد الترحيل) لاختبار الوحدة [`CaseIngestionFault_DuringSubmit_PreservesSnapshotWithoutDoubleIngestionSideEffects`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/Phase7/Phase7DraftFreezeConcurrencyAndStorageFaultTests.cs#L509-L548) عند `2026-11-25 00:42:17.172678+00`، وتحول لاحقاً إلى `Failed` (`6` محاولات) أثناء تشغيل `TrackB_02_ExhaustsBackoffRetries` (`+56` دقيقة) على نفس قاعدة `hamoola_dev`.
- **الأمان والعزل:** لا يؤثر على `VerificationCaseIngestionRetryWorker` حالياً (لأن `Failed` مستبعدة من الاستطلاع)، ولكن **يجب عزل `TestDbContextHelper`** (`Hamoola.UserManagement.Tests`) عن `hamoola_dev` عبر توجيهه إلى قاعدة اختبارية منفصلة (`hamoola_unit_tests`) أو تنفيذ الاختبار داخل Rollback/عزل لا يبقي صفوف `'Test User'` `RetryPending` داخل `hamoola_dev`، حتى لا تتكرر الظاهرة في كل تشغيل اختبارات وحدة! وبالنسبة للسجل القائم، يُوسم مع الـ 31 صفاً (`TestArtifact` / `REMEDIATED_UNIT_TEST_ARTIFACT`) أو يعالج بموافقتك.

---

## E — خطة العزل وخطوات SQL المقترحة (بانتظار الموافقة)

### 1. خطة عزل بيانات الاختبارات عن `hamoola_dev` (للوقاية المستقبلية)
1. **فصل قاعدة اختبارات الوحدة والتكامل الآلية عن `hamoola_dev` النظيفة (أو فصل Unit Test DB):**
   - تعديل [`TestDbContextHelper.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/tests/Hamoola.UserManagement.Tests/Unit/Drafts/TestDbContextHelper.cs#L70) كي لا يكتب صفوف `'Test User'` في `hamoola_dev` المشتركة (إنشاء/استخدام قاعدة اختبارية مستقلة `hamoola_test` لكل تشغيل آلي أو Rollback/Cleanup).
   - ضمان أن `CaseIngestionService_ParallelDuplicateCalls` لا يترك `VerificationCases` يتيمة في `hamoola_dev`، وأن `CaseIngestionFault_DuringSubmit` لا يترك طلبات `RetryPending` معلقة ليلتقطها Workers.

### 2. نصوص SQL المقترحة لكل تغيير (لا تُنفذ الآن)

#### أ) خطة البند B — تعبئة `ingestion_case_id` للـ `426` طلباً (آمن وغير إتلافي، `0` حذف)
```sql
BEGIN;

-- التحقق قبل التحديث: يجب أن يعيد بالضبط 426، و0 متعددة
DO $$
DECLARE
    v_match_count integer;
    v_multi_count integer;
BEGIN
    SELECT COUNT(*)
    INTO v_match_count
    FROM user_management.verification_requests r
    JOIN administration.verification_cases c ON c.verification_request_id = r.id
    WHERE r.ingestion_status = 'Delivered'
      AND r.ingestion_case_id IS NULL
      AND c.snapshot_id = r.snapshot_id
      AND c.user_profile_id = r.user_profile_id;

    SELECT COUNT(*)
    INTO v_multi_count
    FROM (
        SELECT c.verification_request_id
        FROM administration.verification_cases c
        GROUP BY c.verification_request_id
        HAVING COUNT(*) <> 1
    ) t;

    IF v_match_count <> 426 OR v_multi_count <> 0 THEN
        RAISE EXCEPTION 'Pre-check failed: expected 426 matches and 0 multi, got match=%, multi=%', v_match_count, v_multi_count;
    END IF;
END $$;

-- التحديث المرجعي لـ 426 صفاً بالضبط
UPDATE user_management.verification_requests AS r
SET ingestion_case_id = c.id,
    ingestion_delivered_at_utc = COALESCE(r.ingestion_delivered_at_utc, c.created_at_utc),
    ingestion_attempt_count = GREATEST(r.ingestion_attempt_count, 1),
    updated_at_utc = NOW()
FROM administration.verification_cases AS c
WHERE c.verification_request_id = r.id
  AND c.snapshot_id = r.snapshot_id
  AND c.user_profile_id = r.user_profile_id
  AND r.ingestion_status = 'Delivered'
  AND r.ingestion_case_id IS NULL;

COMMIT;
```
- **الأثر المتوقع:** تحديث **`426`** صفاً في `user_management.verification_requests` (`ingestion_case_id` يصبح ممتلئاً ومطابقاً لـ `c.id`)، `0` تعديل في `administration`، `0` حذف.

#### ب) خطة البند A و D — تصحيح الـ `31` صفاً الوهمية (`Delivered` بلا Case) والسجل `Failed` (`8f9a2ada`)
*(يعتمد على قرارك بين الخيار A1 بدون Migration، أو الخيار A2 بإضافة حالة `TestArtifact`/`NotApplicable` via Migration، أو الخيار A3 بالتنظيف)*:

- **SQL المقترح للخيار A1 (بدون حذف وبدون Migration):**
```sql
BEGIN;

-- التحقق قبل التحديث: يجب أن يعيد بالضبط 31 صفاً
DO $$
DECLARE v_count integer;
BEGIN
    SELECT COUNT(*)
    INTO v_count
    FROM user_management.verification_requests r
    JOIN user_management.user_profiles p ON p.id = r.user_profile_id
    LEFT JOIN administration.verification_cases c ON c.verification_request_id = r.id
    WHERE r.ingestion_status = 'Delivered'
      AND c.id IS NULL
      AND p.full_name = 'Test User'
      AND NOT EXISTS (SELECT 1 FROM identity."AspNetUsers" u WHERE u."Id" = p.user_id);

    IF v_count <> 31 THEN
        RAISE EXCEPTION 'Pre-check failed: expected 31 unlinked Delivered Test User rows, got %', v_count;
    END IF;
END $$;

UPDATE user_management.verification_requests AS r
SET ingestion_status = 'Failed',
    ingestion_attempt_count = 6,
    last_ingestion_error = 'REMEDIATED_UNIT_TEST_ARTIFACT_NO_CASE: Isolated unit-test record created without Administration ingestion.',
    next_ingestion_retry_at_utc = NULL,
    ingestion_lease_owner = NULL,
    ingestion_lease_expires_at_utc = NULL,
    updated_at_utc = NOW()
FROM user_management.user_profiles AS p
WHERE r.user_profile_id = p.id
  AND r.ingestion_status = 'Delivered'
  AND p.full_name = 'Test User'
  AND NOT EXISTS (SELECT 1 FROM identity."AspNetUsers" u WHERE u."Id" = p.user_id)
  AND NOT EXISTS (SELECT 1 FROM administration.verification_cases c WHERE c.verification_request_id = r.id);

COMMIT;
```
- **الأثر المتوقع للخيار A1:** تحديث **`31`** صفاً بالضبط من `Delivered` إلى `Failed` (مع وسم خطأ واضح)؛ ويبقى `8f9a2ada` (`Failed`, `Test User`) على حالته (أو تحديث رسالته التوضيحية ليتطابق التوسيم مع الـ 31)، ويصبح عدد `delivered_without_admin_case = 0`!
- *(ملاحظة للخيار A2: إذا اخترت إضافة حالة صريحة مثل `TestArtifact` أو عمود `is_test_artifact` عبر Migration في Phase 7.2-B، فسيستبدل `'Failed'` بالحالة الصريحة الجديدة لتمييز الـ `31` + السجل `8f9a2ada` أي `32` صفاً عن أي `Failed` حقيقي).*

#### ج) خطة البند C — التعامل مع الـ `3` `VerificationCases` اليتيمة (`Idempotent Ingest User`)
- **الحالة الحالية:** `3` صفوف (`b0b801f4...`, `92b03258...`, `6d6f898a...`) بحالة `Open` في `administration.verification_cases` بلا `VerificationRequest` أو `Snapshot`، مما يعني ظهورها كـ 3 قضايا معطلة في طابور المراجعة (`/api/administration/verification-queue`). وفق [`VerificationEnums.cs`](file:///c:/Users/shiha/Desktop/HamoolaProject/Hamoola-Backend/Backend/Modules/Administration/Domain/Enums/VerificationEnums.cs#L3-L10)، القيم المتاحة حالياً لـ `VerificationCaseStatus` هي حصراً: `Open`, `Claimed`, `Completed`, `RejectedWaitingAction`, `Reopened` (ولا توجد حالة `Cancelled`).
- **الخيار C1 (بدون حذف وبدون تغيير Enum):** إبقاء القضايا الثلاث دون حذف حالياً أو نقلها إلى حالة منتهية كـ `Completed` غير مستحسن دلالياً لأنها لم تُعتمد؛ أو توسيع `VerificationCaseStatus` لاحقاً بحالة `Cancelled`/`TestArtifact` إذا أُريد إبقاؤها تاريخياً خارج الطابور.
- **SQL المقترح للخيار C2 (حذف مقيّد وآمن للـ 3 قضايا اختبارية فقط — يتطلب موافقتك الصريحة):**
```sql
BEGIN;

DO $$
DECLARE v_orphan_cnt integer;
BEGIN
    SELECT COUNT(*)
    INTO v_orphan_cnt
    FROM administration.verification_cases c
    WHERE c.id IN (
        'b0b801f4-77ba-462c-a257-85c904a9d520',
        '92b03258-d8fe-4fd4-8618-1a181b4b54d4',
        '6d6f898a-4e74-43bc-95c8-1eea0a637fe8'
    )
      AND c.full_name = 'Idempotent Ingest User'
      AND NOT EXISTS (SELECT 1 FROM user_management.verification_requests r WHERE r.id = c.verification_request_id)
      AND NOT EXISTS (SELECT 1 FROM administration.verification_claims cl WHERE cl.case_id = c.id)
      AND NOT EXISTS (SELECT 1 FROM administration.verification_decisions dec WHERE dec.case_id = c.id);

    IF v_orphan_cnt <> 3 THEN
        RAISE EXCEPTION 'Pre-check failed: expected exact 3 orphan test cases, got %', v_orphan_cnt;
    END IF;
END $$;

DELETE FROM administration.verification_cases
WHERE id IN (
    'b0b801f4-77ba-462c-a257-85c904a9d520',
    '92b03258-d8fe-4fd4-8618-1a181b4b54d4',
    '6d6f898a-4e74-43bc-95c8-1eea0a637fe8'
)
  AND full_name = 'Idempotent Ingest User';

COMMIT;
```
- **الأثر المتوقع للخيار C2:** إزالة `3` قضايا اختبارية يتيمة فقط، وتصفير طابور `Open` من القضايا الفاقدة للـ Snapshot دون مساس بأي طلب أو وثيقة أو لقطة.

### 3. خطة التحقق قبل وبعد التنفيذ
- **استعلامات ما قبل التنفيذ (`Pre-checks`):** التأكد من الأعداد الدقيقة (`426` مطابقة و`0` متعددة؛ `31` `Delivered` بلا Case و`1` `Failed`; `3` قضايا يتيمة بلا Claims/Decisions).
- **استعلامات ما بعد التنفيذ (`Post-checks`):**
  1. `SELECT COUNT(*) FROM user_management.verification_requests WHERE ingestion_status = 'Delivered' AND ingestion_case_id IS NULL;` -> يجب أن يعيد **`0`**.
  2. `SELECT COUNT(*) FROM user_management.verification_requests r LEFT JOIN administration.verification_cases c ON c.verification_request_id = r.id WHERE r.ingestion_status = 'Delivered' AND c.id IS NULL;` -> يجب أن يعيد **`0`**.
  3. `SELECT COUNT(*) FROM user_management.verification_requests r JOIN administration.verification_cases c ON c.verification_request_id = r.id WHERE r.ingestion_case_id <> c.id;` -> يجب أن يعيد **`0`**.
  4. `SELECT COUNT(*) FROM user_management.verification_requests WHERE ingestion_status NOT IN ('Delivered', 'Failed');` -> يجب أن يعيد **`0`**.
  5. التأكد من بقاء `100%` من الـ `VerificationSnapshots` والـ `ProfileDocuments` دون فقد أي سجل تاريخي.

---

## 4. قرارات مفتوحة مطلوبة من المالك قبل البدء بأي تنفيذ
يرجى توجيهي باختيارك الصريح للبنود الأربعة التالية حتى ننتقل إلى التنفيذ الدقيق:

1. **معالجة الـ 31 طلباً (`A`) والسجل `Failed` الوحيد (`D`) (`Test User`):**
   - **خيار 1 (بدون Migration):** تحديث الـ `31` صفاً إلى `Failed` بوسم `REMEDIATED_UNIT_TEST_ARTIFACT_NO_CASE` دون حذف أي صف.
   - **خيار 2 (أوضح دلالياً — Migration خفيفة):** إضافة حالة `CaseIngestionStatus.TestArtifact` (أو عمود `is_test_artifact`) لوسم الـ `31` + `8f9a2ada` (الإجمالي `32`) بوضوح تام وعزلها عن حالات `Failed` الحقيقية.
   - **خيار 3 (تنظيف بموافقتك):** حذف بيانات `'Test User'` (`32` طلباً وما يخصها من الاختبارات المعزولة) وفصل `Hamoola.UserManagement.Tests` عن `hamoola_dev` نهائياً.
2. **تعبئة `ingestion_case_id` للـ 426 طلباً (`B`):**
   - هل توافق على تنفيذ معاملة Backfill الموصوفة أعلاه لـ `426` صفاً (`ingestion_case_id`, `ingestion_delivered_at_utc`, `ingestion_attempt_count >= 1`) على `hamoola_dev`؟ (وهل تُطبق عبر سكربت صيانة لمرة واحدة أم عبر `Migration` رسمية؟ — يُنصح بـ Migration/Script موثق بحيث تبقى حالة القاعدة قابلة للتكرار).
3. **القضايا الثلاث اليتيمة في الإدارة (`C` — `Idempotent Ingest User`):**
   - هل توافق على **حذف القضايا الثلاث اليتيمة** هذه فقط (`DELETE` محصور بـ 3 صفوف اختبارية لا تملك `Snapshot` ولا `Request` ولا `Claims` ولا `Decisions`) لإخلاء طابور `Open` من القضايا المعطلة، أم تفضّل إبقاءها / تعديلها؟
4. **عزل اختبارات الوحدة/التكامل مستقبلاً:**
   - هل توافق على فصل `TestDbContextHelper` (`Hamoola.UserManagement.Tests`) واختبار `CaseIngestionService_ParallelDuplicateCalls` نحو قاعدة اختبارية معزولة (مثل `hamoola_test`) بدلاً من تلويث `hamoola_dev` المخصصة للتطوير والتجارب الحية؟
