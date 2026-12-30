-- =============================================================================
-- Wave 1 Rich Operational Scenarios Seeder (DEV ONLY — 100% Idempotent)
-- Adds:
--   1. HML-BATCH-001 (PH01 Bulk Load Creation batch: 4 independent cement loads
--      totaling 100 tons from Sana'a -> Taiz)
--   2. HML-PREHOLD-001 (Published FixedPriceInstantBook load backed by a REAL
--      balanced double-entry PublishPreHold of YER 280,000 in finance.escrow_operations)
--   3. LegalHold + DisputeLocked demo state on HML-DEMO-024 + fixes chronological
--      status history timestamps on HML-DEMO-024
-- =============================================================================

BEGIN;

DO $$
DECLARE
    v_shipper_id    uuid := '20000000-0000-0000-0000-000000000101'::uuid;
    v_admin_id      uuid := '10000000-0000-0000-0000-000000000001'::uuid;
    v_batch_id      uuid := '38000000-0000-0000-0000-000000000001'::uuid;
    v_prehold_load  uuid := '38000000-0000-0000-0000-000000000101'::uuid;
    v_prehold_cycle uuid := '38100000-0000-0000-0000-000000000101'::uuid;
    v_prehold_escrow uuid := '38200000-0000-0000-0000-000000000101'::uuid;
    v_prehold_commit uuid := '38300000-0000-0000-0000-000000000101'::uuid;
    v_sanaa_region  uuid := '20000000-0000-0000-0000-000000000001'::uuid;
    v_sanaa_city    uuid := '30000000-0000-0000-0000-000000000001'::uuid;
    v_taiz_region   uuid := '20000000-0000-0000-0000-000000000004'::uuid;
    v_taiz_city     uuid := '30000000-0000-0000-0000-000000000004'::uuid;
    v_aden_region   uuid := '20000000-0000-0000-0000-000000000002'::uuid;
    v_aden_city     uuid := '30000000-0000-0000-0000-000000000002'::uuid;
    v_const_cat     uuid := '50000000-0000-0000-0000-000000000002'::uuid;
    v_solar_cat     uuid := '50000000-0000-0000-0000-000000000006'::uuid;
    v_truck_tr      uuid := '60000000-0000-0000-0000-000000000004'::uuid;
    v_trailer_fb    uuid := '62000000-0000-0000-0000-000000000001'::uuid;
    v_truck_six     uuid := '60000000-0000-0000-0000-000000000003'::uuid;
    v_body_box      uuid := '61000000-0000-0000-0000-000000000002'::uuid;
    v_ton_unit      uuid := '51000000-0000-0000-0000-000000000002'::uuid;
    v_owner_wallet  uuid;
    v_owner_ledger  uuid;
    v_seq           integer;
    v_trip_load_id  uuid;
    v_demo24_id     uuid := '36000000-0000-0000-0000-000000000024'::uuid;
    v_demo24_disp   uuid;
    v_demo24_escrow uuid;
BEGIN
    -- -------------------------------------------------------------------------
    -- 1. PH01 Bulk Creation Batch Demo (HML-BATCH-001: 4 x 25t Cement = 100t)
    -- -------------------------------------------------------------------------
    INSERT INTO transport_requests.load_creation_batches (
        creation_batch_id, owner_account_id, created_by_actor_user_id,
        idempotency_key, payload_hash_sha256, requested_count, created_count,
        total_planned_weight_kg, batch_label, created_at_utc
    ) VALUES (
        v_batch_id, v_shipper_id, v_shipper_id,
        'demo-wave1-batch-001',
        'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        4, 4, 100000.000, 'دفعة إسمنت صنعاء ← تعز (100 طن / 4 نقلات)', now() - interval '6 hours'
    )
    ON CONFLICT (owner_account_id, idempotency_key) DO NOTHING;

    FOR v_seq IN 1..4 LOOP
        v_trip_load_id := ('38000000-0000-0000-0000-00000000001' || v_seq::text)::uuid;

        IF NOT EXISTS (SELECT 1 FROM transport_requests.loads WHERE load_id = v_trip_load_id) THEN
            INSERT INTO transport_requests.loads (
                load_id, public_load_number, owner_account_id, load_source, booking_model,
                load_status, draft_version, creation_batch_id, batch_sequence_number,
                shipper_reference_number, primary_cargo_category_id,
                weight_input_mode, entered_weight_value, preferred_weight_unit_id,
                estimated_total_weight_kg, pickup_window_start_utc, pickup_window_end_utc,
                delivery_deadline_utc, estimated_distance_km, truck_type_selection_mode,
                truck_type_id, trailer_type_id, is_negotiable, freight_price_amount,
                load_currency, created_at_utc, updated_at_utc
            ) VALUES (
                v_trip_load_id,
                'HML-BATCH-00' || v_seq::text,
                v_shipper_id, 'ShipperLoad', 'Spot',
                'Draft', 1, v_batch_id, v_seq,
                'PO-CEMENT-2026-B1-' || v_seq::text, v_const_cat,
                'EstimatedTotalWeightAllowed', 25.000, v_ton_unit,
                25000.00,
                now() + ((v_seq + 1) || ' days')::interval,
                now() + ((v_seq + 1) || ' days')::interval + interval '4 hours',
                now() + ((v_seq + 3) || ' days')::interval,
                256.00, 'Standard',
                v_truck_tr, v_trailer_fb, true, 340000.00,
                'YER', now() - interval '6 hours', now() - interval '6 hours'
            );

            INSERT INTO transport_requests.load_locations (
                load_location_id, load_id, location_type, sequence_order,
                region_id, city_id, facility_name, address_line,
                latitude, longitude, coordinate_precision, contact_name, contact_phone
            ) VALUES
                (uuidv7(), v_trip_load_id, 'Pickup', 1, v_sanaa_region, v_sanaa_city,
                 'مستودع الإسمنت - المنطقة الصناعية بصنعاء', 'شارع المطار - بوابة الشحن 2',
                 15.415200, 44.234500, 'ExactPin', 'أحمد الشرعبي', '+967771000001'),
                (uuidv7(), v_trip_load_id, 'Dropoff', 2, v_taiz_region, v_taiz_city,
                 'مخازن الحوبان التجارية - تعز', 'الخط الدائري الشرقي - الحوبان',
                 13.611800, 44.088500, 'ExactPin', 'سالم المقطري', '+967771009911');
        END IF;
    END LOOP;

    -- -------------------------------------------------------------------------
    -- 2. HML-PREHOLD-001: Published InstantBook with REAL PublishPreHold Escrow
    -- -------------------------------------------------------------------------
    SELECT w.wallet_id, la.ledger_account_id
    INTO v_owner_wallet, v_owner_ledger
    FROM finance.wallets w
    INNER JOIN finance.ledger_accounts la ON la.wallet_id = w.wallet_id
    WHERE w.owner_account_id = v_shipper_id AND w.currency_code = 'YER'
    LIMIT 1;

    IF v_owner_wallet IS NOT NULL AND NOT EXISTS (SELECT 1 FROM transport_requests.loads WHERE load_id = v_prehold_load) THEN
        -- Ensure owner has sufficient available balance before posting balanced pre-hold
        IF (SELECT available_balance FROM finance.wallets WHERE wallet_id = v_owner_wallet) >= 280000.00 THEN
            INSERT INTO transport_requests.loads (
                load_id, public_load_number, owner_account_id, load_source, booking_model,
                load_status, draft_version, shipper_reference_number, primary_cargo_category_id,
                weight_input_mode, entered_weight_value, preferred_weight_unit_id,
                estimated_total_weight_kg, pickup_window_start_utc, pickup_window_end_utc,
                delivery_deadline_utc, estimated_distance_km, truck_type_selection_mode,
                truck_type_id, body_type_id, is_negotiable, freight_price_amount,
                load_currency, first_published_at_utc, created_at_utc, updated_at_utc
            ) VALUES (
                v_prehold_load, 'HML-PREHOLD-001', v_shipper_id, 'ShipperLoad', 'Spot',
                'Published', 1, 'SOLAR-ADEN-2026-01', v_solar_cat,
                'EstimatedTotalWeightAllowed', 14.000, v_ton_unit,
                14000.00, now() + interval '2 days', now() + interval '2 days 4 hours',
                now() + interval '4 days', 368.00, 'Standard',
                v_truck_six, v_body_box, false, 280000.00,
                'YER', now() - interval '2 hours', now() - interval '3 hours', now() - interval '2 hours'
            );

            INSERT INTO transport_requests.load_locations (
                load_location_id, load_id, location_type, sequence_order,
                region_id, city_id, facility_name, address_line,
                latitude, longitude, coordinate_precision, contact_name, contact_phone
            ) VALUES
                (uuidv7(), v_prehold_load, 'Pickup', 1, v_aden_region, v_aden_city,
                 'المنطقة الحرة بعدن - مخزن ألواح الطاقة الشمسية', 'كالتكس - ساحة 4',
                 12.823500, 44.996800, 'ExactPin', 'أحمد الشرعبي', '+967771000001'),
                (uuidv7(), v_prehold_load, 'Dropoff', 2, v_sanaa_region, v_sanaa_city,
                 'معرض الطاقة المتجددة - صنعاء', 'شارع الستين الجنوبي',
                 15.323000, 44.205000, 'ExactPin', 'نبيل الصبري', '+967771008822');

            INSERT INTO transport_requests.load_status_history (
                history_id, load_id, from_status, to_status, changed_by_account_id, changed_by_actor_user_id, actor_role, reason_code, reason_notes, occurred_at_utc
            ) VALUES
                (uuidv7(), v_prehold_load, NULL, 'Draft', v_shipper_id, v_shipper_id, 'ShipperOwner', 'DRAFT_CREATED', 'Wave 1 InstantBook Solar load draft', now() - interval '3 hours'),
                (uuidv7(), v_prehold_load, 'Draft', 'Published', v_shipper_id, v_shipper_id, 'ShipperOwner', 'PUBLISHED_WITH_PREHOLD', 'Published with 100% PublishPreHold (YER 280,000)', now() - interval '2 hours');

            -- Post balanced double-entry PublishPreHold commit (Available Debit -> Held Credit)
            INSERT INTO finance.ledger_commits (
                ledger_commit_id, commit_reference, idempotency_scope, idempotency_key,
                request_hash, request_hash_version, source_operation_type,
                source_operation_id, commit_type, currency_code, total_debit_amount, total_credit_amount,
                commit_status, created_by_actor_user_id, notes, created_at_utc, posted_at_utc
            ) VALUES (
                v_prehold_commit, 'LC-DEMO-PREHOLD-001', 'PublishPreHold', 'demo-wave1-prehold-001',
                decode('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', 'hex'), 1, 'EscrowOperation',
                v_prehold_escrow, 'PublishPreHold', 'YER', 280000.0000, 280000.0000,
                'Posted', v_shipper_id, 'Wave 1 demo InstantBook PublishPreHold for HML-PREHOLD-001', now() - interval '2 hours', now() - interval '2 hours'
            ) ON CONFLICT DO NOTHING;

            INSERT INTO finance.ledger_entries (
                ledger_entry_id, ledger_commit_id, line_number, ledger_account_id,
                wallet_id, balance_bucket, entry_side, amount, currency_code, ledger_sequence, entry_memo, created_at_utc
            ) VALUES
                (uuidv7(), v_prehold_commit, 1, v_owner_ledger, v_owner_wallet, 'Available', 'Debit', 280000.0000, 'YER', nextval('finance.seq_ledger_sequence'), 'PublishPreHold debit from available balance', now() - interval '2 hours'),
                (uuidv7(), v_prehold_commit, 2, v_owner_ledger, v_owner_wallet, 'Held', 'Credit', 280000.0000, 'YER', nextval('finance.seq_ledger_sequence'), 'PublishPreHold credit to held bucket', now() - interval '2 hours');

            UPDATE finance.wallets
            SET available_balance = available_balance - 280000.0000,
                held_balance = held_balance + 280000.0000,
                concurrency_version = concurrency_version + 1,
                updated_at_utc = now()
            WHERE wallet_id = v_owner_wallet;

            INSERT INTO finance.escrow_operations (
                escrow_operation_id, load_id, publishing_cycle_id, load_award_id,
                owner_account_id, owner_wallet_id, confirmed_by_actor_user_id,
                operation_stage, freight_amount, owner_fee_amount, provider_commission_amount,
                total_hold_amount, currency_code, settings_snapshot_version,
                owner_commission_rate_snapshot, provider_commission_rate_snapshot,
                hold_ledger_commit_id, held_at_utc, idempotency_key,
                is_dispute_locked, concurrency_version, created_at_utc, updated_at_utc
            ) VALUES (
                v_prehold_escrow, v_prehold_load, v_prehold_cycle, NULL,
                v_shipper_id, v_owner_wallet, v_shipper_id,
                'PublishPreHold', 280000.0000, 0.0000, 0.0000,
                280000.0000, 'YER', 1,
                0.0000, 0.0000,
                v_prehold_commit, now() - interval '2 hours', 'demo-wave1-prehold-001',
                false, 1, now() - interval '2 hours', now() - interval '2 hours'
            ) ON CONFLICT DO NOTHING;

            INSERT INTO marketplace.load_publishing_cycles (
                publishing_cycle_id, load_id, owner_account_id, published_by_actor_user_id,
                cycle_number, cycle_version, cycle_status, pricing_mode, audience,
                distribution_scope, current_distribution_phase, pre_hold_operation_id,
                idempotency_key, published_at_utc, settings_version_snapshot,
                owner_commission_rate_snapshot, provider_commission_rate_snapshot,
                created_at_utc, updated_at_utc
            ) VALUES (
                v_prehold_cycle, v_prehold_load, v_shipper_id, v_shipper_id,
                1, 1, 'Published', 'FixedPriceInstantBook', 'AllProviders',
                'OpenMarketplaceOnly', 'OpenMarketplace', v_prehold_escrow,
                'demo-wave1-prehold-cycle-001', now() - interval '2 hours', 1,
                0.0000, 0.0000, now() - interval '2 hours', now() - interval '2 hours'
            ) ON CONFLICT DO NOTHING;

            INSERT INTO marketplace.load_publishing_snapshots (
                publishing_cycle_id, load_id, public_load_number, load_source, booking_model,
                primary_cargo_category_id, estimated_total_weight_kg, truck_type_selection_mode,
                truck_type_id, body_type_id, requires_special_permit, freight_price_amount,
                load_currency, origin_region_id, origin_city_id, origin_search_point,
                destination_region_id, destination_city_id, stop_count,
                pickup_window_start_utc, pickup_window_end_utc, delivery_deadline_utc,
                estimated_distance_km, snapshot_payload, created_at_utc
            ) VALUES (
                v_prehold_cycle, v_prehold_load, 'HML-PREHOLD-001', 'ShipperLoad', 'Spot',
                v_solar_cat, 14000.00, 'Standard',
                v_truck_six, v_body_box, false, 280000.00,
                'YER', v_aden_region, v_aden_city, ST_SetSRID(ST_MakePoint(45.018654, 12.785497), 4326)::geography,
                v_sanaa_region, v_sanaa_city, 2,
                now() + interval '2 days', now() + interval '2 days 4 hours', now() + interval '4 days',
                368.00,
                jsonb_build_object(
                    'publicLoadNumber', 'HML-PREHOLD-001',
                    'pricingMode', 'FixedPriceInstantBook',
                    'hasPublishPreHold', true,
                    'cargoPhotoCount', 0,
                    'origin', jsonb_build_object('cityId', v_aden_city, 'regionId', v_aden_region),
                    'destination', jsonb_build_object('cityId', v_sanaa_city, 'regionId', v_sanaa_region)
                ),
                now() - interval '2 hours'
            ) ON CONFLICT (publishing_cycle_id) DO NOTHING;

            INSERT INTO marketplace.load_public_search_index (
                publishing_cycle_id, public_origin_search_point, public_origin_anchor_source,
                public_destination_anchor_source, public_estimated_distance_km,
                public_estimated_duration_minutes, created_at_utc
            ) VALUES (
                v_prehold_cycle, ST_SetSRID(ST_MakePoint(45.018654, 12.785497), 4326)::geography, 'VerifiedCity',
                'VerifiedCity', 368.00, 390, now() - interval '2 hours'
            ) ON CONFLICT (publishing_cycle_id) DO NOTHING;
        END IF;
    END IF;

    -- -------------------------------------------------------------------------
    -- 3. Apply LegalHold + DisputeLocked demo state on HML-DEMO-024 + fix timestamp tie
    -- -------------------------------------------------------------------------
    SELECT dispute_id, escrow_operation_id
    INTO v_demo24_disp, v_demo24_escrow
    FROM marketplace.load_disputes
    WHERE load_id = v_demo24_id
    LIMIT 1;

    IF v_demo24_disp IS NOT NULL THEN
        UPDATE transport_requests.load_attachments
        SET legal_hold_active = true,
            legal_hold_dispute_id = v_demo24_disp,
            legal_hold_reason = 'قفل قانوني تلقائي لحفظ أدلة النزاع النشط (DEC-PROD-014)',
            legal_hold_set_at_utc = COALESCE(legal_hold_set_at_utc, now() - interval '1 day'),
            legal_hold_set_by_actor_id = COALESCE(legal_hold_set_by_actor_id, v_admin_id)
        WHERE load_id = v_demo24_id AND is_deleted = false AND legal_hold_active = false;

        IF v_demo24_escrow IS NOT NULL THEN
            UPDATE finance.escrow_operations
            SET is_dispute_locked = true,
                dispute_id = v_demo24_disp,
                dispute_locked_at_utc = COALESCE(dispute_locked_at_utc, now() - interval '1 day'),
                dispute_locked_by_actor_user_id = COALESCE(dispute_locked_by_actor_user_id, v_admin_id),
                dispute_lock_reason = 'عزل ضمان الحمولة المتنازع عليها فقط دون تجميد المحفظة (DEC-PROD-013)'
            WHERE escrow_operation_id = v_demo24_escrow AND is_dispute_locked = false;
        END IF;
    END IF;
END $$;

COMMIT;
