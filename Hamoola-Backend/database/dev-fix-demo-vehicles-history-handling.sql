-- =============================================================================
-- Hamoola Local Development Demo Data Alignment (DEV ONLY, 100% Idempotent)
--
-- Fixes & enriches HML-DEMO-001..025 in hamoola_db_test:
--   1. Fixes HML-DEMO-020..025 mismatched DYNA truck/body/category vs weight.
--   2. Populates realistic handling_instructions for HML-DEMO-021..025.
--   3. Populates transport_requests.load_items for HML-DEMO-020..025.
--   4. Populates transport_requests.load_handling_requirements across 001..025.
--   5. Populates transport_requests.load_status_history where missing.
--
-- Safety:
--   - Respects chk_load_status_history_actor_role & chk_loads_publish_readiness.
--   - Never touches immutable marketplace.load_publishing_snapshots.
--   - Never touches Shehab-owned schemas (identity.*, transport_resources.*).
-- =============================================================================

BEGIN;

DO $$
DECLARE
    v_shipper_id uuid := '20000000-0000-0000-0000-000000000101'::uuid;
    v_partner_id uuid := '20000000-0000-0000-0000-000000000102'::uuid;
    v_admin_id   uuid := '10000000-0000-0000-0000-000000000001'::uuid;

    -- Truck Types
    v_dyna     uuid := '60000000-0000-0000-0000-000000000001'::uuid;
    v_lorry    uuid := '60000000-0000-0000-0000-000000000002'::uuid;
    v_six      uuid := '60000000-0000-0000-0000-000000000003'::uuid;
    v_tractor  uuid := '60000000-0000-0000-0000-000000000004'::uuid;

    -- Body Types
    v_flatbed  uuid := '61000000-0000-0000-0000-000000000001'::uuid;
    v_drybox   uuid := '61000000-0000-0000-0000-000000000002'::uuid;
    v_reefer   uuid := '61000000-0000-0000-0000-000000000003'::uuid;
    v_dropside uuid := '61000000-0000-0000-0000-000000000004'::uuid;
    v_tanker   uuid := '61000000-0000-0000-0000-000000000006'::uuid;

    -- Trailer Types
    v_semi_flat40 uuid := '62000000-0000-0000-0000-000000000001'::uuid;
    v_lowbed      uuid := '62000000-0000-0000-0000-000000000002'::uuid;
    v_chassis     uuid := '62000000-0000-0000-0000-000000000003'::uuid;
    v_semi_reefer uuid := '62000000-0000-0000-0000-000000000004'::uuid;

    -- Cargo Categories
    v_food   uuid := '50000000-0000-0000-0000-000000000001'::uuid;
    v_const  uuid := '50000000-0000-0000-0000-000000000002'::uuid;
    v_agri   uuid := '50000000-0000-0000-0000-000000000004'::uuid;
    v_chem   uuid := '50000000-0000-0000-0000-000000000005'::uuid;

    -- Packaging Units
    v_carton uuid := '52000000-0000-0000-0000-000000000001'::uuid;
    v_bag    uuid := '52000000-0000-0000-0000-000000000002'::uuid;
    v_pallet uuid := '52000000-0000-0000-0000-000000000004'::uuid;
    v_bundle uuid := '52000000-0000-0000-0000-000000000005'::uuid;

    -- Cargo Item Types
    v_item_rice     uuid := '55000000-0000-0000-0000-000000000001'::uuid;
    v_item_canned   uuid := '55000000-0000-0000-0000-000000000005'::uuid;
    v_item_cement   uuid := '55000000-0000-0000-0000-000000000021'::uuid;
    v_item_rebar    uuid := '55000000-0000-0000-0000-000000000025'::uuid;
    v_item_ceramic  uuid := '55000000-0000-0000-0000-000000000028'::uuid;
    v_item_pipes    uuid := '55000000-0000-0000-0000-000000000033'::uuid;
    v_item_grains   uuid := '55000000-0000-0000-0000-000000000061'::uuid;

    -- Handling Requirements
    v_hr_tarp       uuid := '64000000-0000-0000-0000-000000000001'::uuid;
    v_hr_straps     uuid := '64000000-0000-0000-0000-000000000002'::uuid;
    v_hr_liftgate   uuid := '64000000-0000-0000-0000-000000000003'::uuid;
    v_hr_precool    uuid := '64000000-0000-0000-0000-000000000004'::uuid;
    v_hr_hse        uuid := '64000000-0000-0000-0000-000000000005'::uuid;
    v_hr_crane      uuid := '64000000-0000-0000-0000-000000000006'::uuid;
    v_hr_escort     uuid := '64000000-0000-0000-0000-000000000007'::uuid;
    v_hr_twist      uuid := '64000000-0000-0000-0000-000000000008'::uuid;
    v_hr_ramps      uuid := '64000000-0000-0000-0000-000000000009'::uuid;

    v_now timestamptz := now();
    v_rec record;
BEGIN
    -- =========================================================================
    -- 1. Fix HML-DEMO-020..025 vehicle specs, cargo category & handling text
    -- =========================================================================
    UPDATE transport_requests.loads SET
        truck_type_id = v_six,
        body_type_id = v_drybox,
        trailer_type_id = NULL,
        primary_cargo_category_id = v_food,
        handling_instructions = 'شحنة مواد غذائية جافة على منصات خشبية — يُشترط صندوق مغلق ونظيف وجاف مع توقيع سند الاستلام.',
        updated_at_utc = v_now
    WHERE load_id = '36000000-0000-0000-0000-000000000020'::uuid;

    UPDATE transport_requests.loads SET
        truck_type_id = v_tractor,
        body_type_id = v_flatbed,
        trailer_type_id = v_semi_flat40,
        primary_cargo_category_id = v_const,
        handling_instructions = 'حديد تسليح ومقاطع فولاذية ثقيلة (22 طن) — يتطلب تريلا سطحة 40 قدم وتثبيت بسلاسل وإصدار تصريح نقل خاص قبل التحميل.',
        updated_at_utc = v_now
    WHERE load_id = '36000000-0000-0000-0000-000000000021'::uuid;

    UPDATE transport_requests.loads SET
        truck_type_id = v_lorry,
        body_type_id = v_drybox,
        trailer_type_id = NULL,
        primary_cargo_category_id = v_food,
        handling_instructions = 'شحنة معلبات وأغذية معبأة (9.5 طن) — يُفضل لوري صندوق مغلق، التحميل عبر رصيف المستودع في المكلا.',
        updated_at_utc = v_now
    WHERE load_id = '36000000-0000-0000-0000-000000000022'::uuid;

    UPDATE transport_requests.loads SET
        truck_type_id = v_six,
        body_type_id = v_flatbed,
        trailer_type_id = NULL,
        primary_cargo_category_id = v_const,
        handling_instructions = 'مواد بناء ومواسير ثقيلة (16 طن) — يُشترط شاحنة سكس سطحة مع أحزمة وسلاسل تثبيت وغطاء طربال ضد الأمطار.',
        updated_at_utc = v_now
    WHERE load_id = '36000000-0000-0000-0000-000000000023'::uuid;

    UPDATE transport_requests.loads SET
        truck_type_id = v_tractor,
        body_type_id = v_flatbed,
        trailer_type_id = v_semi_flat40,
        primary_cargo_category_id = v_food,
        handling_instructions = 'أكياس حبوب وأرز مستوردة من ميناء الحديدة (19 طن معلن) — يتطلب تريلا سطحة 40 قدم، طربال مزدوج، والوزن الفعلي عند الميزان محل مراجعة النزاع.',
        updated_at_utc = v_now
    WHERE load_id = '36000000-0000-0000-0000-000000000024'::uuid;

    UPDATE transport_requests.loads SET
        truck_type_id = v_six,
        body_type_id = v_flatbed,
        trailer_type_id = NULL,
        primary_cargo_category_id = v_const,
        handling_instructions = 'منصات سيراميك وبلاط قابلة للكسر (15 طن) — يُشترط التثبيت الجيد ومنع التكديس المباشر، وتوثيق حالة كل منصة عند التفريغ.',
        updated_at_utc = v_now
    WHERE load_id = '36000000-0000-0000-0000-000000000025'::uuid;

    -- =========================================================================
    -- 2. Populate load_items for HML-DEMO-020..025
    -- =========================================================================
    INSERT INTO transport_requests.load_items (
        load_item_id, load_id, item_order, cargo_item_type_id, item_description,
        quantity, packaging_unit_id, unit_weight_kg, total_item_weight_kg,
        length_cm, width_cm, height_cm, is_stackable, notes
    ) VALUES
        ('36020000-0000-0000-0000-000000000201'::uuid, '36000000-0000-0000-0000-000000000020'::uuid, 1, v_item_canned, 'معلبات ومواد غذائية متنوعة على طبليات', 14, v_pallet, 1000.000, 14000.00, 120.00, 100.00, 145.00, false, 'تُسلّم كاملة مع كشف الاستلام الموقّع'),
        ('36020000-0000-0000-0000-000000000211'::uuid, '36000000-0000-0000-0000-000000000021'::uuid, 1, v_item_rebar, 'حزم حديد تسليح بطول 12 متر (ملغاة قبل استكمال التصريح)', 11, v_bundle, 2000.000, 22000.00, 1200.00, 45.00, 45.00, true, 'يتطلب رافعة شوكية أو ونش عند التحميل والتفريغ'),
        ('36020000-0000-0000-0000-000000000221'::uuid, '36000000-0000-0000-0000-000000000022'::uuid, 1, v_item_canned, 'كراتين مواد غذائية جافة جاهزة للتوزيع', 380, v_carton, 25.000, 9500.00, 45.00, 35.00, 30.00, true, 'يُمنع التعرض المباشر للرطوبة'),
        ('36020000-0000-0000-0000-000000000231'::uuid, '36000000-0000-0000-0000-000000000023'::uuid, 1, v_item_pipes, 'ربطات أنابيب ومواسير حديدية لمشاريع المقاولات', 8, v_bundle, 1250.000, 10000.00, 600.00, 80.00, 65.00, false, 'تثبيت بإسفين خشبي وسلاسل'),
        ('36020000-0000-0000-0000-000000000232'::uuid, '36000000-0000-0000-0000-000000000023'::uuid, 2, v_item_cement, 'أكياس إسمنت بورتلاندي', 120, v_bag, 50.000, 6000.00, 75.00, 45.00, 16.00, true, 'تغطية كاملة بطربال مقاوم للمطر'),
        ('36020000-0000-0000-0000-000000000241'::uuid, '36000000-0000-0000-0000-000000000024'::uuid, 1, v_item_rice, 'أكياس أرز بسمتي وحبوب مستوردة — رصيف 4 ميناء الحديدة', 380, v_bag, 50.000, 19000.00, 85.00, 50.00, 18.00, true, 'الوزن المعلن 19 طن؛ تذكرة الميزان المرفقة توضح خلاف الوزن'),
        ('36020000-0000-0000-0000-000000000251'::uuid, '36000000-0000-0000-0000-000000000025'::uuid, 1, v_item_ceramic, 'منصات سيراميك وبلاط أرضيات (18 منصة — محل مراجعة 4 منصات)', 18, v_pallet, 833.333, 15000.00, 120.00, 100.00, 110.00, false, 'قابل للكسر — يُمنع التكديس المباشر أثناء الرحلة')
    ON CONFLICT (load_id, item_order) DO NOTHING;

    -- =========================================================================
    -- 3. Populate load_handling_requirements across HML-DEMO-001..025
    -- =========================================================================
    INSERT INTO transport_requests.load_handling_requirements (load_id, requirement_id, is_mandatory, custom_description)
    VALUES
        -- 001 (Reefer food 18.5t)
        ('30000000-0000-0000-0000-000000000001'::uuid, v_hr_precool, true, NULL),
        ('30000000-0000-0000-0000-000000000001'::uuid, v_hr_liftgate, false, NULL),
        -- 002 (Flatbed construction 22t)
        ('30000000-0000-0000-0000-000000000002'::uuid, v_hr_straps, true, NULL),
        ('30000000-0000-0000-0000-000000000002'::uuid, v_hr_tarp, true, NULL),
        ('30000000-0000-0000-0000-000000000002'::uuid, v_hr_crane, false, NULL),
        -- 003 (Flatbed chemicals 24t)
        ('30000000-0000-0000-0000-000000000003'::uuid, v_hr_hse, true, NULL),
        ('30000000-0000-0000-0000-000000000003'::uuid, v_hr_straps, true, NULL),
        -- 004 (Lorry dry box agriculture 8.5t)
        ('30000000-0000-0000-0000-000000000004'::uuid, v_hr_liftgate, false, NULL),
        -- 005 (Dyna dry box furniture 3.2t)
        ('30000000-0000-0000-0000-000000000005'::uuid, v_hr_straps, true, NULL),
        ('30000000-0000-0000-0000-000000000005'::uuid, v_hr_liftgate, true, NULL),
        -- 006 (Lowbed heavy construction 28t)
        ('30000000-0000-0000-0000-000000000006'::uuid, v_hr_ramps, true, NULL),
        ('30000000-0000-0000-0000-000000000006'::uuid, v_hr_straps, true, NULL),
        ('30000000-0000-0000-0000-000000000006'::uuid, v_hr_escort, true, NULL),
        -- 007 (Reefer food 20t)
        ('30000000-0000-0000-0000-000000000007'::uuid, v_hr_precool, true, NULL),
        ('30000000-0000-0000-0000-000000000007'::uuid, v_hr_hse, false, NULL),
        -- 008 (Container chassis chemicals 21.5t)
        ('30000000-0000-0000-0000-000000000008'::uuid, v_hr_twist, true, NULL),
        ('30000000-0000-0000-0000-000000000008'::uuid, v_hr_hse, true, NULL),
        -- 009 (Lorry dry box food 7.5t)
        ('30000000-0000-0000-0000-000000000009'::uuid, v_hr_liftgate, false, NULL),
        -- 010 (Tipper construction 15t)
        ('30000000-0000-0000-0000-000000000010'::uuid, v_hr_tarp, true, NULL),
        ('30000000-0000-0000-0000-000000000010'::uuid, v_hr_hse, false, NULL),
        -- 011 (Dyna dropside furniture 2.8t)
        ('30000000-0000-0000-0000-000000000011'::uuid, v_hr_straps, true, NULL),
        ('30000000-0000-0000-0000-000000000011'::uuid, v_hr_tarp, true, NULL),
        -- 012 (Six wheeler flatbed agriculture 16t)
        ('30000000-0000-0000-0000-000000000012'::uuid, v_hr_tarp, true, NULL),
        ('30000000-0000-0000-0000-000000000012'::uuid, v_hr_straps, true, NULL),
        -- 013 (Six wheeler dry box food 12t)
        ('30000000-0000-0000-0000-000000000013'::uuid, v_hr_liftgate, false, NULL),
        ('30000000-0000-0000-0000-000000000013'::uuid, v_hr_straps, true, NULL),
        -- 014 (Six wheeler tanker chemicals 18t)
        ('30000000-0000-0000-0000-000000000014'::uuid, v_hr_hse, true, NULL),
        ('30000000-0000-0000-0000-000000000014'::uuid, v_hr_escort, false, NULL),
        -- 015 (Tractor flatbed 40 construction 25t)
        ('30000000-0000-0000-0000-000000000015'::uuid, v_hr_straps, true, NULL),
        ('30000000-0000-0000-0000-000000000015'::uuid, v_hr_crane, true, NULL),
        -- 016 (Dyna dropside agriculture 3.5t)
        ('30000000-0000-0000-0000-000000000016'::uuid, v_hr_tarp, true, NULL),
        -- 020 (Completed Six Wheeler Dry Box food 14t)
        ('36000000-0000-0000-0000-000000000020'::uuid, v_hr_straps, true, NULL),
        ('36000000-0000-0000-0000-000000000020'::uuid, v_hr_liftgate, false, NULL),
        -- 021 (Cancelled Tractor Flatbed 40 construction 22t)
        ('36000000-0000-0000-0000-000000000021'::uuid, v_hr_straps, true, NULL),
        ('36000000-0000-0000-0000-000000000021'::uuid, v_hr_crane, true, NULL),
        ('36000000-0000-0000-0000-000000000021'::uuid, v_hr_hse, true, NULL),
        -- 022 (Reversal Lorry Dry Box food 9.5t)
        ('36000000-0000-0000-0000-000000000022'::uuid, v_hr_liftgate, false, NULL),
        ('36000000-0000-0000-0000-000000000022'::uuid, v_hr_straps, true, NULL),
        -- 023 (Reversal Six Wheeler Flatbed construction 16t)
        ('36000000-0000-0000-0000-000000000023'::uuid, v_hr_tarp, true, NULL),
        ('36000000-0000-0000-0000-000000000023'::uuid, v_hr_straps, true, NULL),
        -- 024 (Disputed Tractor Flatbed 40 food/grains 19t)
        ('36000000-0000-0000-0000-000000000024'::uuid, v_hr_tarp, true, NULL),
        ('36000000-0000-0000-0000-000000000024'::uuid, v_hr_straps, true, NULL),
        ('36000000-0000-0000-0000-000000000024'::uuid, v_hr_hse, false, NULL),
        -- 025 (Disputed Six Wheeler Flatbed ceramic 15t)
        ('36000000-0000-0000-0000-000000000025'::uuid, v_hr_straps, true, NULL),
        ('36000000-0000-0000-0000-000000000025'::uuid, v_hr_crane, false, NULL),
        ('36000000-0000-0000-0000-000000000025'::uuid, v_hr_tarp, true, NULL)
    ON CONFLICT (load_id, requirement_id) DO NOTHING;

    -- =========================================================================
    -- 4. Populate load_status_history for HML-DEMO-001..019 & 022..025
    --    (Only inserts when a load currently has zero history rows.)
    -- =========================================================================
    FOR v_rec IN
        SELECT l.load_id, l.public_load_number, l.load_status, l.created_at_utc, l.first_published_at_utc,
               lpad(right(l.public_load_number, 3), 3, '0') AS num_txt
        FROM transport_requests.loads l
        WHERE l.public_load_number ~ '^HML-DEMO-[0-9]{3}$'
          AND NOT EXISTS (SELECT 1 FROM transport_requests.load_status_history h WHERE h.load_id = l.load_id)
        ORDER BY l.public_load_number
    LOOP
        -- Step 1: Draft created
        INSERT INTO transport_requests.load_status_history (
            history_id, load_id, from_status, to_status, changed_by_account_id,
            changed_by_actor_user_id, actor_role, reason_code, reason_notes, occurred_at_utc
        ) VALUES (
            ('36800000-0000-0000-0000-000000000' || v_rec.num_txt)::uuid,
            v_rec.load_id, NULL, 'Draft', v_shipper_id, v_shipper_id, 'ShipperOwner',
            'DRAFT_CREATED', 'إنشاء مسودة الحمولة وإدخال تفاصيل المسار والبضاعة',
            COALESCE(v_rec.created_at_utc, v_now - interval '5 days')
        ) ON CONFLICT (history_id) DO NOTHING;

        -- Step 2: Published
        INSERT INTO transport_requests.load_status_history (
            history_id, load_id, from_status, to_status, changed_by_account_id,
            changed_by_actor_user_id, actor_role, reason_code, reason_notes, occurred_at_utc
        ) VALUES (
            ('36810000-0000-0000-0000-000000000' || v_rec.num_txt)::uuid,
            v_rec.load_id, 'Draft', 'Published', v_shipper_id, v_shipper_id, 'ShipperOwner',
            'LOAD_PUBLISHED', 'نشر الحمولة في سوق الحمولات لاستقبال العروض أو الحجز الفوري',
            COALESCE(v_rec.first_published_at_utc, v_now - interval '4 days 20 hours')
        ) ON CONFLICT (history_id) DO NOTHING;

        -- Step 3+: Status-specific transitions
        IF v_rec.load_status = 'Suspended' THEN
            INSERT INTO transport_requests.load_status_history (
                history_id, load_id, from_status, to_status, changed_by_account_id,
                changed_by_actor_user_id, actor_role, reason_code, reason_notes, occurred_at_utc
            ) VALUES (
                ('36820000-0000-0000-0000-000000000' || v_rec.num_txt)::uuid,
                v_rec.load_id, 'Published', 'Suspended', NULL, v_admin_id, 'Admin',
                'HOLD_OPERATIONAL_REVIEW', 'تعليق مؤقت لمراجعة المستندات التشغيلية وتصريح النقل',
                v_now - interval '1 day'
            ) ON CONFLICT (history_id) DO NOTHING;

        ELSIF v_rec.load_status = 'EscrowFunded' THEN
            INSERT INTO transport_requests.load_status_history (
                history_id, load_id, from_status, to_status, changed_by_account_id,
                changed_by_actor_user_id, actor_role, reason_code, reason_notes, occurred_at_utc
            ) VALUES (
                ('36820000-0000-0000-0000-000000000' || v_rec.num_txt)::uuid,
                v_rec.load_id, 'Published', 'EscrowFunded', v_shipper_id, v_shipper_id, 'ShipperOwner',
                'AWARD_ESCROW_FUNDED', 'تثبيت الترسية وحجز أجرة النقل بنجاح في الحساب الوسيط',
                v_now - interval '1 day'
            ) ON CONFLICT (history_id) DO NOTHING;

        ELSIF v_rec.load_status = 'Disputed' THEN
            INSERT INTO transport_requests.load_status_history (
                history_id, load_id, from_status, to_status, changed_by_account_id,
                changed_by_actor_user_id, actor_role, reason_code, reason_notes, occurred_at_utc
            ) VALUES
                (
                    ('36820000-0000-0000-0000-000000000' || v_rec.num_txt)::uuid,
                    v_rec.load_id, 'Published', 'EscrowFunded', v_shipper_id, v_shipper_id, 'ShipperOwner',
                    'AWARD_ESCROW_FUNDED', 'تثبيت الترسية وحجز أجرة النقل',
                    v_now - interval '3 days'
                ),
                (
                    ('36830000-0000-0000-0000-000000000' || v_rec.num_txt)::uuid,
                    v_rec.load_id, 'EscrowFunded', 'Disputed',
                    CASE WHEN v_rec.num_txt = '024' THEN v_partner_id ELSE v_shipper_id END,
                    CASE WHEN v_rec.num_txt = '024' THEN v_partner_id ELSE v_shipper_id END,
                    CASE WHEN v_rec.num_txt = '024' THEN 'PartnerDispatcher' ELSE 'ShipperOwner' END,
                    'DISPUTE_OPENED',
                    CASE WHEN v_rec.num_txt = '024'
                        THEN 'فتح نزاع صلاحية ترسية بسبب فرق الوزن الفعلي عن المعلن في الميناء'
                        ELSE 'فتح نزاع إثبات تسليم بسبب تلف جزئي في 4 منصات عند التفريغ'
                    END,
                    v_now - interval '2 hours'
                )
            ON CONFLICT (history_id) DO NOTHING;
        END IF;
    END LOOP;
END $$;

COMMIT;
