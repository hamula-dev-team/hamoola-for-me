-- =============================================================================
-- Wave 2C InApp Notifications R1 — Rich Bilingual Demo Seeder (DEV ONLY)
-- 100% Idempotent (uses ON CONFLICT (dedupe_key) DO NOTHING).
-- Seeds realistic notifications across ShipperWeb, PartnerWeb, and AdminWeb
-- linked to real Wave 1 / Wave 2B loads (HML-EXEC-001..006, CLM-26-001001).
-- =============================================================================

BEGIN;

DO $$
DECLARE
    v_shipper_id  uuid := '20000000-0000-0000-0000-000000000101'::uuid;
    v_partner_id  uuid := '20000000-0000-0000-0000-000000000102'::uuid;
    v_load_001    uuid;
    v_load_002    uuid;
    v_load_003    uuid;
    v_load_004    uuid;
    v_load_005    uuid;
    v_load_006    uuid;
    v_claim_006   uuid := '39800000-0000-0000-0000-000000000006'::uuid;
    v_now         timestamptz := now();
BEGIN
    SELECT load_id INTO v_load_001 FROM transport_requests.loads WHERE public_load_number = 'HML-EXEC-001' LIMIT 1;
    SELECT load_id INTO v_load_002 FROM transport_requests.loads WHERE public_load_number = 'HML-EXEC-002' LIMIT 1;
    SELECT load_id INTO v_load_003 FROM transport_requests.loads WHERE public_load_number = 'HML-EXEC-003' LIMIT 1;
    SELECT load_id INTO v_load_004 FROM transport_requests.loads WHERE public_load_number = 'HML-EXEC-004' LIMIT 1;
    SELECT load_id INTO v_load_005 FROM transport_requests.loads WHERE public_load_number = 'HML-EXEC-005' LIMIT 1;
    SELECT load_id INTO v_load_006 FROM transport_requests.loads WHERE public_load_number = 'HML-EXEC-006' LIMIT 1;

    -- -------------------------------------------------------------------------
    -- A. ShipperWeb Notifications (5 realistic items: Critical, Warning, Success, Info, Read)
    -- -------------------------------------------------------------------------
    INSERT INTO notifications.in_app_notifications (
        portal_scope, recipient_account_id, category, severity, event_code,
        title_ar, title_en, body_ar, body_en, action_route, entity_type, entity_id,
        dedupe_key, is_read, read_at_utc, created_at_utc
    ) VALUES
    (
        'ShipperWeb', v_shipper_id, 'Execution', 'Critical', 'Execution.ArrivedAtDropoffOtpReady',
        'وصلت الشحنة HML-EXEC-003 — رمز التسليم جاهز',
        'Shipment HML-EXEC-003 Arrived — Delivery OTP Ready',
        'وصلت الشاحنة إلى نقطة التفريغ في تعز. افتح صفحة الحمولة لعرض رمز التأكيد وتزويد المستلم به بعد معاينة البضاعة.',
        'The truck arrived at the Taiz dropoff point. Open the load page to view the temporary delivery code after cargo inspection.',
        COALESCE('/loads/active/' || v_load_003::text, '/loads/active'),
        'Trip', v_load_003,
        'demo-w2c:shipper:exec-003-otp-ready',
        false, NULL, v_now - interval '6 minutes'
    ),
    (
        'ShipperWeb', v_shipper_id, 'Execution', 'Warning', 'Execution.EpodSubmitted',
        'تم رفع إثبات التسليم للحمولة HML-EXEC-004',
        'Delivery Proof (ePOD) Uploaded for HML-EXEC-004',
        'رفع شريك النقل صور ومستندات التسليم للرحلة (عدن ← صنعاء). يرجى المراجعة وتأكيد الاستلام لتحرير أجرة النقل المحجوزة.',
        'The carrier uploaded ePOD photos and waybill for Aden -> Sanaa. Review and confirm receipt to release freight escrow.',
        COALESCE('/loads/active/' || v_load_004::text, '/loads/active'),
        'Trip', v_load_004,
        'demo-w2c:shipper:exec-004-epod-pending',
        false, NULL, v_now - interval '28 minutes'
    ),
    (
        'ShipperWeb', v_shipper_id, 'Execution', 'Critical', 'Execution.ExceptionReported',
        'عارض تشغيلي على الرحلة HML-EXEC-002',
        'Operational Delay Reported on HML-EXEC-002',
        'أبلغ الناقل عن تأخير في نقطة تفتيش على مسار (المكلا ← صنعاء). يمكنك متابعة التحديثات من سجل الرحلة.',
        'The carrier reported a checkpoint delay along Mukalla -> Sanaa. Track live updates from the trip timeline.',
        COALESCE('/loads/active/' || v_load_002::text, '/loads/active'),
        'Trip', v_load_002,
        'demo-w2c:shipper:exec-002-exception',
        false, NULL, v_now - interval '1 hour'
    ),
    (
        'ShipperWeb', v_shipper_id, 'Marketplace', 'Info', 'Marketplace.BidSubmitted',
        'عروض أسعار جديدة متاحة على حمولاتك المنشورة',
        'New Carrier Bids Available on Your Published Loads',
        'قدّم شركاء النقل عروضاً تنافسية على حمولاتك النشطة في السوق. قارن العروض وتحقّق من موثوقية الناقل قبل الترسية.',
        'Transport partners submitted competitive bids on your published loads. Compare offers and carrier reliability before awarding.',
        '/loads/active',
        'Load', v_load_001,
        'demo-w2c:shipper:new-bids-summary',
        false, NULL, v_now - interval '3 hours'
    ),
    (
        'ShipperWeb', v_shipper_id, 'Execution', 'Success', 'Execution.DeliveryConfirmedAndSettled',
        'اكتمل تسليم الحمولة HML-EXEC-005 بنجاح',
        'Shipment HML-EXEC-005 Completed & Settled',
        'تم توثيق استلام الشحنة برمز التسليم وإغلاق التسوية المالية بالكامل.',
        'Shipment delivery was verified by OTP and the financial settlement is complete.',
        COALESCE('/loads/active/' || v_load_005::text, '/loads/active'),
        'Trip', v_load_005,
        'demo-w2c:shipper:exec-005-settled',
        true, v_now - interval '5 hours', v_now - interval '6 hours'
    )
    ON CONFLICT (dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING;

    -- -------------------------------------------------------------------------
    -- B. PartnerWeb Notifications (5 realistic items — privacy-safe, zero raw balances)
    -- -------------------------------------------------------------------------
    INSERT INTO notifications.in_app_notifications (
        portal_scope, recipient_account_id, category, severity, event_code,
        title_ar, title_en, body_ar, body_en, action_route, entity_type, entity_id,
        dedupe_key, is_read, read_at_utc, created_at_utc
    ) VALUES
    (
        'PartnerWeb', v_partner_id, 'Disputes', 'Critical', 'Execution.PostClosureClaimFiled',
        'مطالبة ما بعد الإغلاق CLM-26-001001 على HML-EXEC-006',
        'Post-Closure Claim CLM-26-001001 on HML-EXEC-006',
        'تم تسجيل مطالبة ما بعد الإغلاق وتطبيق الحفظ القانوني على مستندات الرحلة لحين انتهاء مراجعة الإدارة.',
        'A post-closure claim was filed and a legal hold was applied to trip attachments pending administrative review.',
        COALESCE('/execution/' || v_load_006::text, '/execution'),
        'PostClosureClaim', v_claim_006,
        'demo-w2c:partner:claim-006-filed',
        false, NULL, v_now - interval '12 minutes'
    ),
    (
        'PartnerWeb', v_partner_id, 'Marketplace', 'Success', 'Marketplace.BidAccepted',
        'تم ترسية الحمولة HML-EXEC-001 — بانتظار تعيين السائق',
        'Load HML-EXEC-001 Awarded — Driver Assignment Needed',
        'تم تثبيت الترسية وحجز أجرة النقل بالكامل. يرجى تعيين السائق والمركبة وإكمال قائمة الجاهزية للانطلاق.',
        'Award is funded and confirmed. Assign your driver and vehicle and complete the readiness checklist to dispatch.',
        COALESCE('/execution/' || v_load_001::text, '/execution'),
        'Trip', v_load_001,
        'demo-w2c:partner:exec-001-awarded',
        false, NULL, v_now - interval '45 minutes'
    ),
    (
        'PartnerWeb', v_partner_id, 'Execution', 'Warning', 'Execution.EpodSubmitted',
        'إثبات تسليم HML-EXEC-004 بانتظار تأكيد الشاحن',
        'HML-EXEC-004 ePOD Awaiting Shipper Confirmation',
        'تم استلام ملفات إثبات التسليم بنجاح. سيتم تحرير أجرة النقل فور تأكيد الشاحن للاستلام.',
        'Delivery proof files were recorded. Freight payout will be released as soon as the shipper confirms receipt.',
        COALESCE('/execution/' || v_load_004::text, '/execution'),
        'Trip', v_load_004,
        'demo-w2c:partner:exec-004-waiting-confirm',
        false, NULL, v_now - interval '2 hours'
    ),
    (
        'PartnerWeb', v_partner_id, 'Execution', 'Success', 'Execution.DeliveryConfirmedAndSettled',
        'تم توثيق تسليم HML-EXEC-005 وتحويل الأجرة',
        'HML-EXEC-005 Verified & Freight Payout Released',
        'تم التحقق من التسليم وتحويل أجرة النقل إلى محفظتك. افتح المحفظة لمراجعة حركة القيد.',
        'Delivery was verified and freight payout was credited to your wallet. Open your wallet to inspect the ledger entry.',
        '/wallet',
        'Trip', v_load_005,
        'demo-w2c:partner:exec-005-payout',
        false, NULL, v_now - interval '5 hours'
    ),
    (
        'PartnerWeb', v_partner_id, 'Finance', 'Success', 'Finance.SecurityDepositReplenished',
        'الضمان المالي مستوفٍ وأهليتك للمنافسة نشطة',
        'Security Deposit Compliant & Bidding Eligibility Active',
        'حالة الضمان المالي لحسابك مستوفية للسياسة المعتمدة ويمكنك تقديم العروض والحجز الفوري دون قيود.',
        'Your security deposit meets active policy requirements and you can bid and instant-book without restriction.',
        '/wallet',
        'SecurityDeposit', NULL,
        'demo-w2c:partner:deposit-healthy',
        true, v_now - interval '1 day', v_now - interval '1 day'
    )
    ON CONFLICT (dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING;

    -- -------------------------------------------------------------------------
    -- C. AdminWeb Control Tower Role-Broadcast Notifications (4 items)
    -- -------------------------------------------------------------------------
    INSERT INTO notifications.in_app_notifications (
        portal_scope, target_staff_role, category, severity, event_code,
        title_ar, title_en, body_ar, body_en, action_route, entity_type, entity_id,
        dedupe_key, is_read, read_at_utc, created_at_utc
    ) VALUES
    (
        'AdminWeb', 'SuperAdmin', 'Disputes', 'Critical', 'Execution.PostClosureClaimFiled',
        'مطالبة ما بعد الإغلاق CLM-26-001001 بانتظار التحقيق',
        'Post-Closure Claim CLM-26-001001 Pending Investigation',
        'تم فتح مطالبة على الرحلة HML-EXEC-006 مع تفعيل الحفظ القانوني التلقائي للمرفقات. افتح برج متابعة التنفيذ.',
        'A post-closure claim was filed on HML-EXEC-006 with automatic attachment LegalHold. Open Execution Control Tower.',
        '/operations/execution',
        'PostClosureClaim', v_claim_006,
        'demo-w2c:admin:claim-006-open',
        false, NULL, v_now - interval '10 minutes'
    ),
    (
        'AdminWeb', 'Admin', 'Execution', 'Critical', 'Execution.ExceptionReported',
        'عارض تشغيلي نشط على الرحلة HML-EXEC-002',
        'Active Operational Exception on Trip HML-EXEC-002',
        'توقف مؤقت بسبب نقطة تفتيش على مسار (المكلا ← صنعاء). يتطلب المتابعة والإغلاق التشغيلي من برج التحكم.',
        'Route checkpoint delay reported on Mukalla -> Sanaa. Requires operational review and resolution in Control Tower.',
        COALESCE('/operations/loads-marketplace/' || v_load_002::text, '/operations/execution'),
        'Trip', v_load_002,
        'demo-w2c:admin:exec-002-exception',
        false, NULL, v_now - interval '50 minutes'
    ),
    (
        'AdminWeb', 'FinanceAdmin', 'Finance', 'Warning', 'Finance.EscrowAwaitingConfirmation',
        'إثبات تسليم HML-EXEC-004 بانتظار تأكيد الإفراج',
        'HML-EXEC-004 ePOD Pending Payout Release Review',
        'تم رفع إثبات التسليم دون رمز OTP؛ إذا تأخر الشاحن عن التأكيد يمكن للإدارة العليا المراجعة والبت.',
        'Fallback ePOD was submitted without OTP; SuperAdmin can inspect evidence if shipper confirmation stalls.',
        COALESCE('/operations/loads-marketplace/' || v_load_004::text, '/operations/execution'),
        'Trip', v_load_004,
        'demo-w2c:admin:exec-004-fallback',
        false, NULL, v_now - interval '2 hours'
    ),
    (
        'AdminWeb', 'AllStaff', 'System', 'Info', 'System.Wave2CNotificationsReady',
        'تفعيل مركز الإشعارات الموحد عبر البوابات الثلاث',
        'Unified In-App Notification Center Enabled',
        'أصبحت تنبيهات السوق والتنفيذ والضمان المالي والمطالبات تصل لحظياً إلى برج التحكم وبوابات الشاحن وشريك النقل.',
        'Marketplace, execution, security deposit, and claim alerts now route live to AdminWeb, ShipperWeb, and PartnerWeb.',
        '/operations/execution',
        'System', NULL,
        'demo-w2c:admin:system-w2c-ready',
        false, NULL, v_now - interval '4 hours'
    )
    ON CONFLICT (dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING;
END $$;

COMMIT;
