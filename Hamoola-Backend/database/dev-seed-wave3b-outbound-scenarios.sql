-- =============================================================================
-- Wave 3B Partner Outbound Loads (Subcontracting / Brokerage) Demo Seeder (DEV ONLY)
-- 100% Idempotent — Safe to re-run, preserves balanced double-entry finance ledger.
-- Scenarios seeded for Transport Partner (+967 771000002 / 20000000-...-0102):
--   1. HML-OUT-001: Draft (Ready to Publish) — Client: مؤسسة هائل سعيد أنعم التجارية (HSA-2026-410)
--   2. HML-OUT-002: Published (OpenBidding + 2 incoming subcontractor bids) — Client: شركة مصافي عدن (ARC-882)
--   3. HML-OUT-003: EscrowFunded / InTransit (Subcontracted + Blind Waybill ready) — Client: مجموعة شاهر التجارية (SH-194)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

BEGIN;

DO $$
DECLARE
    v_partner_id       uuid := '20000000-0000-0000-0000-000000000102'::uuid;
    v_sub_carrier_a    uuid := '20000000-0000-0000-0000-000000000103'::uuid;
    v_sub_carrier_b    uuid := '20000000-0000-0000-0000-000000000104'::uuid;
    v_sanaa_reg        uuid := '20000000-0000-0000-0000-000000000001'::uuid;
    v_sanaa_city       uuid := '30000000-0000-0000-0000-000000000001'::uuid;
    v_aden_reg         uuid := '20000000-0000-0000-0000-000000000002'::uuid;
    v_aden_city        uuid := '30000000-0000-0000-0000-000000000002'::uuid;
    v_mukalla_reg      uuid := '20000000-0000-0000-0000-000000000003'::uuid;
    v_mukalla_city     uuid := '30000000-0000-0000-0000-000000000003'::uuid;
    v_taiz_reg         uuid := '20000000-0000-0000-0000-000000000004'::uuid;
    v_taiz_city        uuid := '30000000-0000-0000-0000-000000000004'::uuid;
    v_ton_unit         uuid := '51000000-0000-0000-0000-000000000002'::uuid;
    v_food_cat         uuid;
    v_const_cat        uuid;
    v_truck_six        uuid;
    v_body_box         uuid;
    v_partner_wallet   uuid;
    v_partner_ledger   uuid;
    v_now              timestamptz := now();

    -- Deterministic Wave 3B Outbound UUIDs (4100... namespace)
    v_load_1           uuid := '41000000-0000-0000-0000-000000000001'::uuid;
    v_load_2           uuid := '41000000-0000-0000-0000-000000000002'::uuid;
    v_load_3           uuid := '41000000-0000-0000-0000-000000000003'::uuid;
    v_cycle_2          uuid := '41100000-0000-0000-0000-000000000002'::uuid;
    v_cycle_3          uuid := '41100000-0000-0000-0000-000000000003'::uuid;
    v_bid_2a           uuid := '41200000-0000-0000-0000-000000000021'::uuid;
    v_bid_2b           uuid := '41200000-0000-0000-0000-000000000022'::uuid;
    v_bid_3            uuid := '41200000-0000-0000-0000-000000000031'::uuid;
    v_award_3          uuid := '41300000-0000-0000-0000-000000000003'::uuid;
    v_escrow_3         uuid := '41400000-0000-0000-0000-000000000003'::uuid;
    v_hold_commit_3    uuid := '41500000-0000-0000-0000-000000000003'::uuid;
    v_assign_3         uuid := '41600000-0000-0000-0000-000000000003'::uuid;
    v_proof_3          uuid := '41700000-0000-0000-0000-000000000003'::uuid;
BEGIN
    -- Seed realistic subcontractor partner accounts so bid cards display real Yemeni carrier names (idempotent)
    INSERT INTO identity.users (
        id, country_code, phone_number, password_hash, is_phone_verified,
        global_status, preferred_language, email, primary_role,
        first_name, second_name, third_name, last_name, customer_code
    ) VALUES
        (
            '20000000-0000-0000-0000-000000000003'::uuid, '+967', '771000003',
            'AQAAAAIAAYagAAAAELaAfJWVO8Mg/6JgdzCzaaaMmS9k9O1J49m+RNV1LceHRFEMd2laX2uWQe7e/CXvbw==',
            true, 'ACTIVE', 'ar', 'elite-carrier@hamoula.com', 'PARTNER',
            'شركة', 'النخبة', 'للنقل', 'البري', 'HML-CUS-00003'
        ),
        (
            '20000000-0000-0000-0000-000000000004'::uuid, '+967', '771000004',
            'AQAAAAIAAYagAAAAELaAfJWVO8Mg/6JgdzCzaaaMmS9k9O1J49m+RNV1LceHRFEMd2laX2uWQe7e/CXvbw==',
            true, 'ACTIVE', 'ar', 'south-freight@hamoula.com', 'PARTNER',
            'مؤسسة', 'الجنوب', 'للشحن', 'الثقيل', 'HML-CUS-00004'
        )
    ON CONFLICT DO NOTHING;

    INSERT INTO identity.user_portal_accounts (
        id, user_id, portal_code, account_type, verification_status, account_status, verified_at
    ) VALUES
        (v_sub_carrier_a, '20000000-0000-0000-0000-000000000003'::uuid, 'PARTNER_WEB', 'TRANSPORT_PARTNER', 'VERIFIED', 'ACTIVE', v_now),
        (v_sub_carrier_b, '20000000-0000-0000-0000-000000000004'::uuid, 'PARTNER_WEB', 'TRANSPORT_PARTNER', 'VERIFIED', 'ACTIVE', v_now)
    ON CONFLICT DO NOTHING;

    SELECT cargo_category_id INTO v_food_cat FROM administration.cargo_categories WHERE is_active ORDER BY name_en ASC LIMIT 1;
    SELECT cargo_category_id INTO v_const_cat FROM administration.cargo_categories WHERE is_active ORDER BY name_en DESC LIMIT 1;
    SELECT truck_type_id INTO v_truck_six FROM administration.truck_types WHERE is_active ORDER BY name_en ASC LIMIT 1;
    SELECT body_type_id INTO v_body_box FROM administration.body_types WHERE is_active ORDER BY name_en ASC LIMIT 1;

    SELECT w.wallet_id, la.ledger_account_id
    INTO v_partner_wallet, v_partner_ledger
    FROM finance.wallets w
    JOIN finance.ledger_accounts la ON la.wallet_id = w.wallet_id
    WHERE w.owner_account_id = v_partner_id AND w.currency_code = 'YER'
    LIMIT 1;

    -- -------------------------------------------------------------------------
    -- 1. HML-OUT-001 (Draft, Ready to Publish) — Aden -> Taiz
    -- -------------------------------------------------------------------------
    IF NOT EXISTS (SELECT 1 FROM transport_requests.loads WHERE load_id = v_load_1) THEN
        INSERT INTO transport_requests.loads (
            load_id, public_load_number, owner_account_id, load_source, booking_model,
            load_status, draft_version, shipper_reference_number,
            external_client_name, external_client_reference,
            primary_cargo_category_id, weight_input_mode, entered_weight_value,
            preferred_weight_unit_id, estimated_total_weight_kg,
            pickup_window_start_utc, pickup_window_end_utc, delivery_deadline_utc,
            estimated_distance_km, truck_type_selection_mode, truck_type_id, body_type_id,
            is_negotiable, freight_price_amount, load_currency,
            handling_instructions, created_at_utc, updated_at_utc
        ) VALUES (
            v_load_1, 'HML-OUT-001', v_partner_id, 'Outbound', 'Spot',
            'Draft', 1, NULL,
            'مؤسسة هائل سعيد أنعم التجارية', 'HSA-2026-410',
            v_food_cat, 'EstimatedTotalWeightAllowed', 16.000,
            v_ton_unit, 16000.00,
            v_now + interval '1 day', v_now + interval '1 day 4 hours', v_now + interval '3 days',
            182.00, 'Standard', v_truck_six, v_body_box,
            true, 285000.00, 'YER',
            'البضاعة معبأة على طبليات مغلفة — يرجى الالتزام بساعات بوابة المستودع.',
            v_now - interval '4 hours', v_now - interval '1 hour'
        );

        INSERT INTO transport_requests.load_locations (
            load_location_id, load_id, location_type, sequence_order,
            region_id, city_id, facility_name, address_line,
            latitude, longitude, coordinate_precision, contact_name, contact_phone
        ) VALUES
            (uuidv7(), v_load_1, 'Pickup', 1, v_aden_reg, v_aden_city, 'مستودعات المنطقة الحرة - عدن', 'بوابة التحميل الشرقية رقم 2', 12.7855, 45.0187, 'ExactPin', 'سالم باحشوان', '+967771410001'),
            (uuidv7(), v_load_1, 'Dropoff', 2, v_taiz_reg, v_taiz_city, 'مخازن التوزيع المركزية - الحوبان', 'الخط العام - بوابة الاستلام ب', 13.5795, 44.0209, 'ExactPin', 'وليد الأغبري', '+967771410002');

        INSERT INTO transport_requests.load_status_history (
            history_id, load_id, from_status, to_status, changed_by_account_id,
            changed_by_actor_user_id, actor_role, reason_code, reason_notes, occurred_at_utc
        ) VALUES (
            uuidv7(), v_load_1, NULL, 'Draft', v_partner_id, v_partner_id,
            'PartnerDispatcher', 'DRAFT_CREATED', 'إنشاء مسودة حمولة عميل خارجي (Wave 3B)', v_now - interval '4 hours'
        );
    END IF;

    -- -------------------------------------------------------------------------
    -- 2. HML-OUT-002 (Published, OpenBidding + 2 Subcontractor Bids) — Aden -> Mukalla
    -- -------------------------------------------------------------------------
    IF NOT EXISTS (SELECT 1 FROM transport_requests.loads WHERE load_id = v_load_2) THEN
        INSERT INTO transport_requests.loads (
            load_id, public_load_number, owner_account_id, load_source, booking_model,
            load_status, draft_version, shipper_reference_number,
            external_client_name, external_client_reference,
            primary_cargo_category_id, weight_input_mode, entered_weight_value,
            preferred_weight_unit_id, estimated_total_weight_kg,
            pickup_window_start_utc, pickup_window_end_utc, delivery_deadline_utc,
            estimated_distance_km, truck_type_selection_mode, truck_type_id, body_type_id,
            is_negotiable, freight_price_amount, load_currency,
            handling_instructions, first_published_at_utc, created_at_utc, updated_at_utc
        ) VALUES (
            v_load_2, 'HML-OUT-002', v_partner_id, 'Outbound', 'Spot',
            'Published', 2, NULL,
            'شركة مصافي عدن', 'ARC-882',
            v_const_cat, 'EstimatedTotalWeightAllowed', 22.000,
            v_ton_unit, 22000.00,
            v_now + interval '2 days', v_now + interval '2 days 6 hours', v_now + interval '5 days',
            615.00, 'Standard', v_truck_six, v_body_box,
            true, 460000.00, 'YER',
            'شحنة قطع ومعدات صناعية — تتطلب تثبيتاً محكماً وغطاءً واقياً طوال الطريق الساحلي.',
            v_now - interval '12 hours', v_now - interval '14 hours', v_now - interval '12 hours'
        );

        INSERT INTO transport_requests.load_locations (
            load_location_id, load_id, location_type, sequence_order,
            region_id, city_id, facility_name, address_line,
            latitude, longitude, coordinate_precision, contact_name, contact_phone
        ) VALUES
            (uuidv7(), v_load_2, 'Pickup', 1, v_aden_reg, v_aden_city, 'مستودع الإمداد الصناعي - البريقة', 'بوابة الشحن الثقيل رقم 4', 12.7855, 45.0187, 'ExactPin', 'أنور العولقي', '+967771882001'),
            (uuidv7(), v_load_2, 'Dropoff', 2, v_mukalla_reg, v_mukalla_city, 'منطقة خلف اللوجستية - المكلا', 'ساحة الاستلام الشرقية', 14.5425, 49.1242, 'ExactPin', 'عمر بن سلم', '+967771882002');

        INSERT INTO transport_requests.load_status_history (
            history_id, load_id, from_status, to_status, changed_by_account_id,
            changed_by_actor_user_id, actor_role, reason_code, reason_notes, occurred_at_utc
        ) VALUES
            (uuidv7(), v_load_2, NULL, 'Draft', v_partner_id, v_partner_id, 'PartnerDispatcher', 'DRAFT_CREATED', 'إنشاء حمولة عميل خارجي', v_now - interval '14 hours'),
            (uuidv7(), v_load_2, 'Draft', 'Published', v_partner_id, v_partner_id, 'PartnerDispatcher', 'PUBLISHED', 'طرح الحمولة للمزايدة على سوق الناقلين (حجب كامل لاسم العميل)', v_now - interval '12 hours');

        INSERT INTO marketplace.load_publishing_cycles (
            publishing_cycle_id, load_id, owner_account_id, published_by_actor_user_id,
            cycle_number, cycle_version, cycle_status, pricing_mode, audience,
            distribution_scope, current_distribution_phase, settings_version_snapshot,
            owner_commission_rate_snapshot, provider_commission_rate_snapshot,
            published_at_utc, bidding_deadline_utc, idempotency_key, created_at_utc, updated_at_utc
        ) VALUES (
            v_cycle_2, v_load_2, v_partner_id, v_partner_id,
            1, 1, 'Published', 'OpenBidding', 'AllProviders',
            'OpenMarketplaceOnly', 'OpenMarketplace', 1, 0.0000, 0.0000,
            v_now - interval '12 hours', v_now + interval '2 days',
            'demo-w3b-out-cycle-2', v_now - interval '12 hours', v_now - interval '12 hours'
        );

        -- Client-blind immutable publishing snapshot (NO external_client_name / reference!)
        INSERT INTO marketplace.load_publishing_snapshots (
            publishing_cycle_id, load_id, public_load_number, load_source, booking_model,
            primary_cargo_category_id, estimated_total_weight_kg, truck_type_selection_mode,
            truck_type_id, body_type_id, requires_special_permit, freight_price_amount,
            load_currency, origin_region_id, origin_city_id, origin_search_point,
            destination_region_id, destination_city_id, stop_count,
            pickup_window_start_utc, pickup_window_end_utc, delivery_deadline_utc,
            estimated_distance_km, snapshot_payload, created_at_utc
        ) VALUES (
            v_cycle_2, v_load_2, 'HML-OUT-002', 'Outbound', 'Spot',
            v_const_cat, 22000.00, 'Standard', v_truck_six, v_body_box, false, 460000.00, 'YER',
            v_aden_reg, v_aden_city, ST_SetSRID(ST_MakePoint(45.0187, 12.7855), 4326)::geography,
            v_mukalla_reg, v_mukalla_city, 2,
            v_now + interval '2 days', v_now + interval '2 days 6 hours', v_now + interval '5 days',
            615.00,
            jsonb_build_object(
                'publicLoadNumber', 'HML-OUT-002',
                'loadSource', 'Outbound',
                'pricingMode', 'OpenBidding',
                'publicOriginCity', 'عدن',
                'publicDestinationCity', 'المكلا'
            ),
            v_now - interval '12 hours'
        );

        INSERT INTO marketplace.load_public_search_index (
            publishing_cycle_id, public_origin_search_point,
            public_origin_anchor_source, public_destination_anchor_source,
            public_estimated_distance_km, public_estimated_duration_minutes, created_at_utc
        ) VALUES (
            v_cycle_2, ST_SetSRID(ST_MakePoint(45.0187, 12.7855), 4326)::geography,
            'VerifiedCity', 'VerifiedCity', 615.00, 540, v_now - interval '12 hours'
        ) ON CONFLICT (publishing_cycle_id) DO NOTHING;

        -- 2 Incoming Subcontractor Bids on HML-OUT-002 for comparison & awarding
        INSERT INTO marketplace.bids (
            bid_id, publishing_cycle_id, load_id, bidder_account_id, submitted_by_actor_user_id,
            bidder_type, submitted_in_phase, is_network_member_at_submission, bid_status,
            bid_version, offered_amount, load_currency, proposed_truck_type_id, proposed_body_type_id,
            proposed_vehicle_summary, driver_notes, is_edited, idempotency_key,
            disclosure_acknowledged, disclosure_acknowledged_at_utc, disclosure_snapshot_hash, created_at_utc, updated_at_utc
        ) VALUES
            (
                v_bid_2a, v_cycle_2, v_load_2, v_sub_carrier_a, v_sub_carrier_a,
                'TransportPartner', 'OpenMarketplace', false, 'Pending',
                1, 445000.00, 'YER', v_truck_six, v_body_box,
                'شاحنة سكس مغلقة حديثة - متاحة في عدن', 'جاهزون للتحميل في الموعد المحدد مع تغليف كامل.',
                false, 'demo-w3b-bid-2a', true, v_now - interval '6 hours', encode(digest('HML-OUT-002:v1', 'sha256'), 'hex'), v_now - interval '6 hours', v_now - interval '6 hours'
            ),
            (
                v_bid_2b, v_cycle_2, v_load_2, v_sub_carrier_b, v_sub_carrier_b,
                'TransportPartner', 'OpenMarketplace', false, 'Pending',
                1, 455000.00, 'YER', v_truck_six, v_body_box,
                'سكس مرسيدس أكتروس - خط عدن المكلا', 'خبرة طويلة على الخط الساحلي وتوصيل مباشر دون توقف.',
                false, 'demo-w3b-bid-2b', true, v_now - interval '4 hours', encode(digest('HML-OUT-002:v1', 'sha256'), 'hex'), v_now - interval '4 hours', v_now - interval '4 hours'
            );
    END IF;

    -- -------------------------------------------------------------------------
    -- 3. HML-OUT-003 (Awarded / InTransit Subcontracted Outbound) — Sanaa -> Taiz
    -- -------------------------------------------------------------------------
    IF NOT EXISTS (SELECT 1 FROM transport_requests.loads WHERE load_id = v_load_3)
       AND v_partner_wallet IS NOT NULL THEN

        INSERT INTO transport_requests.loads (
            load_id, public_load_number, owner_account_id, load_source, booking_model,
            load_status, draft_version, shipper_reference_number,
            external_client_name, external_client_reference,
            primary_cargo_category_id, weight_input_mode, entered_weight_value,
            preferred_weight_unit_id, estimated_total_weight_kg,
            pickup_window_start_utc, pickup_window_end_utc, delivery_deadline_utc,
            estimated_distance_km, truck_type_selection_mode, truck_type_id, body_type_id,
            is_negotiable, freight_price_amount, load_currency,
            handling_instructions, first_published_at_utc, created_at_utc, updated_at_utc
        ) VALUES (
            v_load_3, 'HML-OUT-003', v_partner_id, 'Outbound', 'Spot',
            'InTransit', 2, NULL,
            'مجموعة شاهر التجارية', 'SH-194',
            v_food_cat, 'EstimatedTotalWeightAllowed', 14.000,
            v_ton_unit, 14000.00,
            v_now - interval '1 day', v_now - interval '20 hours', v_now + interval '1 day',
            265.00, 'Standard', v_truck_six, v_body_box,
            false, 340000.00, 'YER',
            'بضاعة استهلاكية سريعة الدوران — يمنع التكديس العشوائي، والتسليم بموجب بوليصة الشحن العمياء.',
            v_now - interval '2 days', v_now - interval '2 days 2 hours', v_now - interval '5 hours'
        );

        INSERT INTO transport_requests.load_locations (
            load_location_id, load_id, location_type, sequence_order,
            region_id, city_id, facility_name, address_line,
            latitude, longitude, coordinate_precision, contact_name, contact_phone
        ) VALUES
            (uuidv7(), v_load_3, 'Pickup', 1, v_sanaa_reg, v_sanaa_city, 'مستودع التوريدات الرئيسي - صنعاء', 'شارع الستين الشمالي - بوابة 3', 15.3694, 44.1910, 'ExactPin', 'منصور الصبري', '+967771194001'),
            (uuidv7(), v_load_3, 'Dropoff', 2, v_taiz_reg, v_taiz_city, 'مركز توزيع تعز التجاري', 'الحوبان - بوابة الاستلام 1', 13.5795, 44.0209, 'ExactPin', 'طارق الحداد', '+967771194002');

        INSERT INTO transport_requests.load_status_history (
            history_id, load_id, from_status, to_status, changed_by_account_id,
            changed_by_actor_user_id, actor_role, reason_code, reason_notes, occurred_at_utc
        ) VALUES
            (uuidv7(), v_load_3, NULL, 'Draft', v_partner_id, v_partner_id, 'PartnerDispatcher', 'DRAFT_CREATED', 'إنشاء حمولة عميل خارجي', v_now - interval '2 days 2 hours'),
            (uuidv7(), v_load_3, 'Draft', 'Published', v_partner_id, v_partner_id, 'PartnerDispatcher', 'PUBLISHED', 'نشر الحمولة للتعاقد الفرعي', v_now - interval '2 days'),
            (uuidv7(), v_load_3, 'Published', 'EscrowFunded', v_partner_id, v_partner_id, 'PartnerDispatcher', 'AWARD_ESCROW_FUNDED', 'ترسية وتجميد أجرة النقل للناقل الفرعي', v_now - interval '1 day 6 hours'),
            (uuidv7(), v_load_3, 'EscrowFunded', 'InTransit', v_sub_carrier_a, v_sub_carrier_a, 'PartnerDispatcher', 'EXECUTION_IN_TRANSIT', 'انطلقت الشاحنة في الطريق نحو تعز', v_now - interval '5 hours');

        -- Balanced Double-Entry EscrowHold from Partner's YER wallet (Available -> Held)
        INSERT INTO finance.ledger_commits (
            ledger_commit_id, commit_reference, idempotency_scope, idempotency_key,
            request_hash, request_hash_version, source_operation_type, source_operation_id,
            commit_type, currency_code, total_debit_amount, total_credit_amount,
            commit_status, created_by_actor_user_id, notes, created_at_utc, posted_at_utc
        ) VALUES (
            v_hold_commit_3, 'LC-W3B-OUT-HOLD-003', 'EscrowHold', 'demo-w3b-out-hold-3',
            decode(encode(digest('demo-w3b-out-hold-3', 'sha256'), 'hex'), 'hex'), 1,
            'EscrowOperation', v_escrow_3, 'EscrowHold', 'YER', 340000.0000, 340000.0000,
            'Posted', v_partner_id, 'Wave 3B Outbound EscrowHold for HML-OUT-003',
            v_now - interval '1 day 6 hours', v_now - interval '1 day 6 hours'
        );

        INSERT INTO finance.ledger_entries (
            ledger_entry_id, ledger_commit_id, line_number, ledger_account_id,
            wallet_id, balance_bucket, entry_side, amount, currency_code, ledger_sequence, entry_memo, created_at_utc
        ) VALUES
            (uuidv7(), v_hold_commit_3, 1, v_partner_ledger, v_partner_wallet, 'Available', 'Debit', 340000.0000, 'YER', nextval('finance.seq_ledger_sequence'), 'Outbound escrow hold debit available', v_now - interval '1 day 6 hours'),
            (uuidv7(), v_hold_commit_3, 2, v_partner_ledger, v_partner_wallet, 'Held', 'Credit', 340000.0000, 'YER', nextval('finance.seq_ledger_sequence'), 'Outbound escrow hold credit held', v_now - interval '1 day 6 hours');

        UPDATE finance.wallets
        SET available_balance = available_balance - 340000.0000,
            held_balance = held_balance + 340000.0000,
            concurrency_version = concurrency_version + 1,
            updated_at_utc = v_now
        WHERE wallet_id = v_partner_wallet;

        INSERT INTO finance.escrow_operations (
            escrow_operation_id, load_id, publishing_cycle_id, load_award_id,
            owner_account_id, owner_wallet_id, confirmed_by_actor_user_id,
            operation_stage, freight_amount, owner_fee_amount, provider_commission_amount,
            total_hold_amount, currency_code, settings_snapshot_version,
            owner_commission_rate_snapshot, provider_commission_rate_snapshot,
            hold_ledger_commit_id, held_at_utc, promoted_to_award_at_utc,
            idempotency_key, is_dispute_locked, concurrency_version, created_at_utc, updated_at_utc
        ) VALUES (
            v_escrow_3, v_load_3, v_cycle_3, v_award_3,
            v_partner_id, v_partner_wallet, v_partner_id,
            'ActiveEscrowHeld', 340000.0000, 0.0000, 0.0000,
            340000.0000, 'YER', 1, 0.0000, 0.0000,
            v_hold_commit_3, v_now - interval '1 day 6 hours', v_now - interval '1 day 6 hours',
            'demo-w3b-out-escrow-3', false, 1, v_now - interval '1 day 6 hours', v_now
        );

        INSERT INTO marketplace.load_publishing_cycles (
            publishing_cycle_id, load_id, owner_account_id, published_by_actor_user_id,
            cycle_number, cycle_version, cycle_status, pricing_mode, audience,
            distribution_scope, current_distribution_phase, settings_version_snapshot,
            owner_commission_rate_snapshot, provider_commission_rate_snapshot,
            published_at_utc, bidding_deadline_utc, closed_at_utc, idempotency_key, created_at_utc, updated_at_utc
        ) VALUES (
            v_cycle_3, v_load_3, v_partner_id, v_partner_id,
            1, 2, 'Awarded', 'OpenBidding', 'AllProviders',
            'OpenMarketplaceOnly', 'OpenMarketplace', 1, 0.0000, 0.0000,
            v_now - interval '2 days', v_now - interval '1 day', v_now - interval '1 day 6 hours',
            'demo-w3b-out-cycle-3', v_now - interval '2 days', v_now - interval '1 day 6 hours'
        );

        INSERT INTO marketplace.load_publishing_snapshots (
            publishing_cycle_id, load_id, public_load_number, load_source, booking_model,
            primary_cargo_category_id, estimated_total_weight_kg, truck_type_selection_mode,
            truck_type_id, body_type_id, requires_special_permit, freight_price_amount,
            load_currency, origin_region_id, origin_city_id, origin_search_point,
            destination_region_id, destination_city_id, stop_count,
            pickup_window_start_utc, pickup_window_end_utc, delivery_deadline_utc,
            estimated_distance_km, snapshot_payload, created_at_utc
        ) VALUES (
            v_cycle_3, v_load_3, 'HML-OUT-003', 'Outbound', 'Spot',
            v_food_cat, 14000.00, 'Standard', v_truck_six, v_body_box, false, 340000.00, 'YER',
            v_sanaa_reg, v_sanaa_city, ST_SetSRID(ST_MakePoint(44.1910, 15.3694), 4326)::geography,
            v_taiz_reg, v_taiz_city, 2,
            v_now - interval '1 day', v_now - interval '20 hours', v_now + interval '1 day',
            265.00,
            jsonb_build_object('publicLoadNumber', 'HML-OUT-003', 'loadSource', 'Outbound', 'pricingMode', 'OpenBidding'),
            v_now - interval '2 days'
        );

        INSERT INTO marketplace.bids (
            bid_id, publishing_cycle_id, load_id, bidder_account_id, submitted_by_actor_user_id,
            bidder_type, submitted_in_phase, is_network_member_at_submission, bid_status,
            bid_version, offered_amount, load_currency, proposed_truck_type_id, proposed_body_type_id,
            proposed_vehicle_summary, driver_notes, is_edited, decided_at_utc, decided_by_actor_user_id,
            idempotency_key, disclosure_acknowledged, disclosure_acknowledged_at_utc, disclosure_snapshot_hash, created_at_utc, updated_at_utc
        ) VALUES (
            v_bid_3, v_cycle_3, v_load_3, v_sub_carrier_a, v_sub_carrier_a,
            'TransportPartner', 'OpenMarketplace', false, 'Accepted',
            1, 340000.00, 'YER', v_truck_six, v_body_box,
            'سكس صندوق مغلق 14 طن', 'التزام كامل بموعد التحميل.',
            false, v_now - interval '1 day 6 hours', v_partner_id,
            'demo-w3b-bid-3', true, v_now - interval '1 day 12 hours', encode(digest('HML-OUT-003:v1', 'sha256'), 'hex'), v_now - interval '1 day 12 hours', v_now - interval '1 day 6 hours'
        );

        INSERT INTO marketplace.load_awards (
            award_id, load_id, publishing_cycle_id, award_source, winning_bid_id,
            owner_account_id, awarded_by_actor_user_id, winning_provider_account_id,
            winning_provider_type, winning_vehicle_id, award_status,
            agreed_freight_amount, load_currency, settings_version_snapshot,
            owner_commission_rate_snapshot, owner_fee_amount, total_owner_escrow_amount,
            provider_commission_rate_snapshot, estimated_provider_commission_amount, estimated_net_payout_amount,
            escrow_operation_id, escrow_funded_at_utc, operational_commitment_snapshot_json,
            awarded_at_utc, idempotency_key, award_version, created_at_utc, updated_at_utc
        ) VALUES (
            v_award_3, v_load_3, v_cycle_3, 'BidAcceptance', v_bid_3,
            v_partner_id, v_partner_id, v_sub_carrier_a,
            'TransportPartner', NULL, 'ActiveEscrowFunded',
            340000.00, 'YER', 1, 0.0000, 0.00, 340000.00,
            0.0000, 0.00, 340000.00,
            v_escrow_3, v_now - interval '1 day 6 hours',
            jsonb_build_object('publicLoadNumber', 'HML-OUT-003', 'agreedAmount', 340000.00, 'currency', 'YER'),
            v_now - interval '1 day 6 hours', 'demo-w3b-out-award-3', 1, v_now - interval '1 day 6 hours', v_now
        );

        INSERT INTO execution.load_assignments (
            assignment_id, load_id, award_id, escrow_operation_id,
            owner_account_id, provider_account_id, provider_type, public_load_number,
            execution_status, assigned_driver_name, assigned_driver_phone, assigned_vehicle_plate,
            assigned_truck_type_id, readiness_checklist_json, readiness_confirmed_at_utc,
            has_active_exception, pickup_window_start_utc, delivery_deadline_utc,
            assigned_at_utc, en_route_at_utc, arrived_pickup_at_utc, loading_started_at_utc,
            departed_pickup_at_utc, fault_attribution, concurrency_version, created_at_utc, updated_at_utc
        ) VALUES (
            v_assign_3, v_load_3, v_award_3, v_escrow_3,
            v_partner_id, v_sub_carrier_a, 'TransportPartner', 'HML-OUT-003',
            'InTransit', 'ماجد حسين الوصابي', '+967774990123', '12-77410',
            v_truck_six,
            '{"VehicleRoadworthyConfirmed":true,"CargoSpecMatchedConfirmed":true,"PickupContactVerified":true,"RouteDocumentsReady":true,"DriverFitForDutyConfirmed":true}'::jsonb,
            v_now - interval '14 hours', false,
            v_now - interval '1 day', v_now + interval '1 day',
            v_now - interval '14 hours', v_now - interval '12 hours', v_now - interval '9 hours',
            v_now - interval '7 hours', v_now - interval '5 hours',
            'None', 1, v_now - interval '1 day 6 hours', v_now - interval '5 hours'
        );

        INSERT INTO execution.capacity_commitments (
            commitment_id, assignment_id, award_id, load_id, provider_account_id,
            commitment_status, window_start_utc, window_end_utc
        ) VALUES (
            uuidv7(), v_assign_3, v_award_3, v_load_3, v_sub_carrier_a,
            'Committed', v_now - interval '1 day', v_now + interval '1 day'
        );

        INSERT INTO execution.delivery_proofs (
            delivery_proof_id, assignment_id, load_id, award_id, proof_status,
            otp_attempt_count, otp_max_attempts, evidence_files_json,
            concurrency_version, created_at_utc, updated_at_utc
        ) VALUES (
            v_proof_3, v_assign_3, v_load_3, v_award_3, 'NotSubmitted',
            0, 5, '[]'::jsonb, 1, v_now - interval '1 day 6 hours', v_now - interval '1 day 6 hours'
        );

        INSERT INTO execution.load_execution_events (
            event_id, assignment_id, load_id, event_type, from_status, to_status,
            actor_user_id, actor_account_id, actor_role, event_code, event_notes, occurred_at_utc
        ) VALUES
            (uuidv7(), v_assign_3, v_load_3, 'AssignmentInitialized', NULL, 'PendingAssignment', v_partner_id, v_partner_id, 'System', 'FUNDED_AWARD_READY', 'تم تهيئة تنفيذ الحمولة الصادرة للناقل الفرعي.', v_now - interval '1 day 6 hours'),
            (uuidv7(), v_assign_3, v_load_3, 'DriverAssigned', 'PendingAssignment', 'Assigned', v_sub_carrier_a, v_sub_carrier_a, 'WinningProvider', 'ASSIGNED', 'ماجد حسين الوصابي • 12-77410', v_now - interval '14 hours'),
            (uuidv7(), v_assign_3, v_load_3, 'StatusChanged', 'LoadingStarted', 'InTransit', v_sub_carrier_a, v_sub_carrier_a, 'WinningProvider', 'InTransit', 'اكتمل التحميل وانطلقت الشاحنة نحو تعز.', v_now - interval '5 hours');
    END IF;
END $$;

COMMIT;
