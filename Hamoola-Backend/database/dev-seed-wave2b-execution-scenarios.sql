-- =============================================================================
-- Wave 2B Execution (PH06-PH09) Rich Yemen Operational Scenarios Seeder (DEV ONLY)
-- 100% Idempotent — Safe to re-run, preserves balanced double-entry finance ledger.
-- Scenarios seeded for Shipper (+967 771000001) & Partner (+967 771000002):
--   1. HML-EXEC-001: PendingAssignment (PH06) — ActiveEscrowHeld YER 320,000
--   2. HML-EXEC-002: InTransit (PH07) + Active RouteCheckpointDelay Exception
--   3. HML-EXEC-003: ArrivedAtDropoff (PH08) — Active OTP '482917' + Escrow YER 290,000
--   4. HML-EXEC-004: DeliveryProofPending (PH08 Fallback) — ePOD uploaded, awaiting Shipper confirm
--   5. HML-EXEC-005: Completed (PH08/PH09) — OTP verified + Escrow ReleasedToProvider (claimable)
--   6. HML-EXEC-006: Completed + Active PostClosureClaim (CLM-26-001001) + LegalHold
--   7-9. HML-EXEC-007..009: 3 Historical Completed Trips -> Carrier reaches 5 resolved trips (DEC-PROD-012)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

BEGIN;

DO $$
DECLARE
    v_shipper_id    uuid := '20000000-0000-0000-0000-000000000101'::uuid;
    v_partner_id    uuid := '20000000-0000-0000-0000-000000000102'::uuid;
    v_admin_id      uuid := '10000000-0000-0000-0000-000000000001'::uuid;
    v_sanaa_reg     uuid := '20000000-0000-0000-0000-000000000001'::uuid;
    v_sanaa_city    uuid := '30000000-0000-0000-0000-000000000001'::uuid;
    v_aden_reg      uuid := '20000000-0000-0000-0000-000000000002'::uuid;
    v_aden_city     uuid := '30000000-0000-0000-0000-000000000002'::uuid;
    v_mukalla_reg   uuid := '20000000-0000-0000-0000-000000000003'::uuid;
    v_mukalla_city  uuid := '30000000-0000-0000-0000-000000000003'::uuid;
    v_taiz_reg      uuid := '20000000-0000-0000-0000-000000000004'::uuid;
    v_taiz_city     uuid := '30000000-0000-0000-0000-000000000004'::uuid;
    v_food_cat      uuid;
    v_const_cat     uuid;
    v_truck_six     uuid;
    v_body_box      uuid;
    v_ton_unit      uuid := '51000000-0000-0000-0000-000000000002'::uuid;
    v_owner_wallet  uuid;
    v_owner_ledger  uuid;
    v_partner_wallet uuid;
    v_partner_ledger uuid;
    v_sys_bank_acct uuid;
    v_now           timestamptz := now();

    -- Helper loop vars
    v_idx           int;
    v_load_id       uuid;
    v_cycle_id      uuid;
    v_award_id      uuid;
    v_escrow_id     uuid;
    v_hold_commit   uuid;
    v_rel_commit    uuid;
    v_assign_id     uuid;
    v_proof_id      uuid;
    v_pub_num       text;
    v_load_status   text;
    v_award_status  text;
    v_escrow_stage  text;
    v_exec_status   text;
    v_amount        numeric(12,2);
    v_orig_reg      uuid;
    v_orig_city     uuid;
    v_dest_reg      uuid;
    v_dest_city     uuid;
    v_orig_lat      numeric(9,6);
    v_orig_lng      numeric(9,6);
    v_dest_lat      numeric(9,6);
    v_dest_lng      numeric(9,6);
    v_orig_fac      text;
    v_dest_fac      text;
    v_driver_name   text;
    v_driver_phone  text;
    v_plate         text;
    v_topup_commit  uuid := '39900000-0000-0000-0000-000000000001'::uuid;
    v_otp_salt      text := 'WAVE2BDEMOSALT01';
    v_otp_hash      text;
    v_claim_id      uuid := '39800000-0000-0000-0000-000000000006'::uuid;
BEGIN
    SELECT cargo_category_id INTO v_food_cat FROM administration.cargo_categories WHERE is_active ORDER BY name_en ASC LIMIT 1;
    SELECT cargo_category_id INTO v_const_cat FROM administration.cargo_categories WHERE is_active ORDER BY name_en DESC LIMIT 1;
    SELECT truck_type_id INTO v_truck_six FROM administration.truck_types WHERE is_active ORDER BY name_en ASC LIMIT 1;
    SELECT body_type_id INTO v_body_box FROM administration.body_types WHERE is_active ORDER BY name_en ASC LIMIT 1;

    -- Ensure wallets exist for Shipper & Partner (YER)
    SELECT w.wallet_id, la.ledger_account_id
    INTO v_owner_wallet, v_owner_ledger
    FROM finance.wallets w
    JOIN finance.ledger_accounts la ON la.wallet_id = w.wallet_id
    WHERE w.owner_account_id = v_shipper_id AND w.currency_code = 'YER'
    LIMIT 1;

    SELECT w.wallet_id, la.ledger_account_id
    INTO v_partner_wallet, v_partner_ledger
    FROM finance.wallets w
    JOIN finance.ledger_accounts la ON la.wallet_id = w.wallet_id
    WHERE w.owner_account_id = v_partner_id AND w.currency_code = 'YER'
    LIMIT 1;

    SELECT ledger_account_id INTO v_sys_bank_acct
    FROM finance.ledger_accounts
    WHERE account_code = 'SYS:PLAT:AL_KURAIMI_BANK:DEV01' AND currency_code = 'YER'
    LIMIT 1;

    IF v_owner_wallet IS NULL OR v_partner_wallet IS NULL OR v_sys_bank_acct IS NULL THEN
        RAISE NOTICE 'Skipping Wave 2B demo seed: required YER wallets or treasury ledger account missing.';
        RETURN;
    END IF;

    -- Top up Shipper YER wallet by 5,000,000 YER once via balanced double-entry commit to cover all 9 execution scenarios
    IF NOT EXISTS (SELECT 1 FROM finance.ledger_commits WHERE ledger_commit_id = v_topup_commit) THEN
        INSERT INTO finance.ledger_commits (
            ledger_commit_id, commit_reference, idempotency_scope, idempotency_key,
            request_hash, request_hash_version, source_operation_type, source_operation_id,
            commit_type, currency_code, total_debit_amount, total_credit_amount,
            commit_status, created_by_actor_user_id, notes, created_at_utc, posted_at_utc
        ) VALUES (
            v_topup_commit, 'LC-DEMO-W2B-TOPUP', 'WalletTopUp', 'demo-wave2b-shipper-topup-yer',
            decode(encode(digest('demo-wave2b-shipper-topup-yer', 'sha256'), 'hex'), 'hex'), 1,
            'ManualTopUp', v_topup_commit, 'WalletTopUp', 'YER', 5000000.0000, 5000000.0000,
            'Posted', v_admin_id, 'Wave 2B demo funding for PH06-PH09 execution scenarios',
            v_now - interval '5 days', v_now - interval '5 days'
        );

        INSERT INTO finance.ledger_entries (
            ledger_entry_id, ledger_commit_id, line_number, ledger_account_id,
            wallet_id, balance_bucket, entry_side, amount, currency_code, ledger_sequence, entry_memo, created_at_utc
        ) VALUES
            (uuidv7(), v_topup_commit, 1, v_sys_bank_acct, NULL, 'NotApplicable', 'Debit', 5000000.0000, 'YER', nextval('finance.seq_ledger_sequence'), 'Treasury inflow for Wave 2B demo', v_now - interval '5 days'),
            (uuidv7(), v_topup_commit, 2, v_owner_ledger, v_owner_wallet, 'Available', 'Credit', 5000000.0000, 'YER', nextval('finance.seq_ledger_sequence'), 'Shipper demo funding for Wave 2B', v_now - interval '5 days');

        UPDATE finance.wallets
        SET available_balance = available_balance + 5000000.0000,
            concurrency_version = concurrency_version + 1,
            updated_at_utc = v_now
        WHERE wallet_id = v_owner_wallet;
    END IF;

    v_otp_hash := upper(encode(digest(v_otp_salt || ':482917', 'sha256'), 'hex'));

    FOR v_idx IN 1..9 LOOP
        v_load_id     := ('39000000-0000-0000-0000-00000000000' || v_idx::text)::uuid;
        v_cycle_id    := ('39100000-0000-0000-0000-00000000000' || v_idx::text)::uuid;
        v_award_id    := ('39200000-0000-0000-0000-00000000000' || v_idx::text)::uuid;
        v_escrow_id   := ('39300000-0000-0000-0000-00000000000' || v_idx::text)::uuid;
        v_hold_commit := ('39400000-0000-0000-0000-00000000000' || v_idx::text)::uuid;
        v_rel_commit  := ('39500000-0000-0000-0000-00000000000' || v_idx::text)::uuid;
        v_assign_id   := ('39600000-0000-0000-0000-00000000000' || v_idx::text)::uuid;
        v_proof_id    := ('39700000-0000-0000-0000-00000000000' || v_idx::text)::uuid;
        v_pub_num     := 'HML-EXEC-00' || v_idx::text;

        IF EXISTS (SELECT 1 FROM transport_requests.loads WHERE load_id = v_load_id) THEN
            CONTINUE;
        END IF;

        CASE v_idx
            WHEN 1 THEN
                v_load_status := 'EscrowFunded'; v_award_status := 'ActiveEscrowFunded'; v_escrow_stage := 'ActiveEscrowHeld'; v_exec_status := 'PendingAssignment';
                v_amount := 320000.00;
                v_orig_reg := v_sanaa_reg; v_orig_city := v_sanaa_city; v_orig_lat := 15.3694; v_orig_lng := 44.1910; v_orig_fac := 'مستودعات الشرق للمواد الغذائية - صنعاء';
                v_dest_reg := v_taiz_reg;  v_dest_city := v_taiz_city;  v_dest_lat := 13.5795; v_dest_lng := 44.0209; v_dest_fac := 'مخازن الحوبان التجارية - تعز';
                v_driver_name := NULL; v_driver_phone := NULL; v_plate := NULL;
            WHEN 2 THEN
                v_load_status := 'InTransit'; v_award_status := 'ActiveEscrowFunded'; v_escrow_stage := 'ActiveEscrowHeld'; v_exec_status := 'InTransit';
                v_amount := 480000.00;
                v_orig_reg := v_sanaa_reg; v_orig_city := v_sanaa_city; v_orig_lat := 15.3694; v_orig_lng := 44.1910; v_orig_fac := 'المنطقة الصناعية - صنعاء';
                v_dest_reg := v_aden_reg;  v_dest_city := v_aden_city;  v_dest_lat := 12.7855; v_dest_lng := 45.0187; v_dest_fac := 'المنطقة الحرة - عدن';
                v_driver_name := 'علي أحمد الحبيشي'; v_driver_phone := '+967774112233'; v_plate := '14-40218';
            WHEN 3 THEN
                v_load_status := 'InTransit'; v_award_status := 'ActiveEscrowFunded'; v_escrow_stage := 'ActiveEscrowHeld'; v_exec_status := 'ArrivedAtDropoff';
                v_amount := 290000.00;
                v_orig_reg := v_aden_reg;  v_orig_city := v_aden_city;  v_orig_lat := 12.7855; v_orig_lng := 45.0187; v_orig_fac := 'رصيف ميناء عدن للحاويات';
                v_dest_reg := v_taiz_reg;  v_dest_city := v_taiz_city;  v_dest_lat := 13.5795; v_dest_lng := 44.0209; v_dest_fac := 'سوق الجملة المركزي - تعز';
                v_driver_name := 'نبيل محمد المقطري'; v_driver_phone := '+967775556677'; v_plate := '11-88304';
            WHEN 4 THEN
                v_load_status := 'InTransit'; v_award_status := 'ActiveEscrowFunded'; v_escrow_stage := 'ActiveEscrowHeld'; v_exec_status := 'DeliveryProofPending';
                v_amount := 350000.00;
                v_orig_reg := v_mukalla_reg; v_orig_city := v_mukalla_city; v_orig_lat := 14.5425; v_orig_lng := 49.1242; v_orig_fac := 'ميناء المكلا - ساحة البضائع';
                v_dest_reg := v_sanaa_reg;   v_dest_city := v_sanaa_city;   v_dest_lat := 15.3694; v_dest_lng := 44.1910; v_dest_fac := 'مجمع الستين للتوزيع - صنعاء';
                v_driver_name := 'سعيد سالم باوزير'; v_driver_phone := '+967772349876'; v_plate := '22-61059';
            ELSE
                v_load_status := 'Completed'; v_award_status := 'Completed'; v_escrow_stage := 'ReleasedToProvider'; v_exec_status := 'Completed';
                v_amount := CASE v_idx WHEN 5 THEN 520000.00 WHEN 6 THEN 410000.00 ELSE 260000.00 END;
                v_orig_reg := v_sanaa_reg;   v_orig_city := v_sanaa_city;   v_orig_lat := 15.3694; v_orig_lng := 44.1910; v_orig_fac := 'مستودع التوريدات المركزي - صنعاء';
                v_dest_reg := v_mukalla_reg; v_dest_city := v_mukalla_city; v_dest_lat := 14.5425; v_dest_lng := 49.1242; v_dest_fac := 'المستودع التجاري الشرقي - المكلا';
                v_driver_name := 'فهد عبدالله الصبري'; v_driver_phone := '+967778901122'; v_plate := '14-9051' || v_idx::text;
        END CASE;

        -- 1. Load + Locations + History
        INSERT INTO transport_requests.loads (
            load_id, public_load_number, owner_account_id, load_source, booking_model,
            load_status, draft_version, shipper_reference_number, primary_cargo_category_id,
            weight_input_mode, entered_weight_value, preferred_weight_unit_id,
            estimated_total_weight_kg, pickup_window_start_utc, pickup_window_end_utc,
            delivery_deadline_utc, estimated_distance_km, truck_type_selection_mode,
            truck_type_id, body_type_id, is_negotiable, freight_price_amount,
            load_currency, first_published_at_utc, created_at_utc, updated_at_utc
        ) VALUES (
            v_load_id, v_pub_num, v_shipper_id, 'ShipperLoad', 'Spot',
            v_load_status, 2, 'PO-EXEC-2026-00' || v_idx::text,
            CASE WHEN v_idx % 2 = 0 THEN v_const_cat ELSE v_food_cat END,
            'EstimatedTotalWeightAllowed', 18.000, v_ton_unit, 18000.00,
            v_now - interval '2 days' + (v_idx || ' hours')::interval,
            v_now - interval '2 days' + ((v_idx + 4) || ' hours')::interval,
            v_now + interval '2 days', 310.00, 'Standard',
            v_truck_six, v_body_box, true, v_amount, 'YER',
            v_now - interval '3 days', v_now - interval '3 days', v_now
        );

        INSERT INTO transport_requests.load_locations (
            load_location_id, load_id, location_type, sequence_order,
            region_id, city_id, facility_name, address_line,
            latitude, longitude, coordinate_precision, contact_name, contact_phone
        ) VALUES
            (uuidv7(), v_load_id, 'Pickup', 1, v_orig_reg, v_orig_city, v_orig_fac, 'بوابة الشحن الرئيسية رقم 1', v_orig_lat, v_orig_lng, 'ExactPin', 'أحمد الشرعبي', '+967771000001'),
            (uuidv7(), v_load_id, 'Dropoff', 2, v_dest_reg, v_dest_city, v_dest_fac, 'ساحة التفريغ رقم 3', v_dest_lat, v_dest_lng, 'ExactPin', 'عبدالكريم السقاف', '+967773334455');

        INSERT INTO transport_requests.load_status_history (
            history_id, load_id, from_status, to_status, changed_by_account_id, changed_by_actor_user_id, actor_role, reason_code, reason_notes, occurred_at_utc
        ) VALUES
            (uuidv7(), v_load_id, NULL, 'Draft', v_shipper_id, v_shipper_id, 'ShipperOwner', 'DRAFT_CREATED', 'Wave 2B execution demo load', v_now - interval '3 days'),
            (uuidv7(), v_load_id, 'Draft', 'Published', v_shipper_id, v_shipper_id, 'ShipperOwner', 'PUBLISHED', 'Published to marketplace', v_now - interval '3 days' + interval '1 hour'),
            (uuidv7(), v_load_id, 'Published', 'EscrowFunded', v_shipper_id, v_shipper_id, 'ShipperOwner', 'AWARD_ESCROW_FUNDED', 'Awarded and funded 100%', v_now - interval '2 days');

        IF v_load_status IN ('InTransit', 'Completed') THEN
            INSERT INTO transport_requests.load_status_history (
                history_id, load_id, from_status, to_status, changed_by_account_id, changed_by_actor_user_id, actor_role, reason_code, reason_notes, occurred_at_utc
            ) VALUES (
                uuidv7(), v_load_id, 'EscrowFunded', 'InTransit', v_partner_id, v_partner_id, 'PartnerDispatcher',
                'EXECUTION_IN_TRANSIT', 'تم التحميل والانطلاق نحو وجهة التفريغ', v_now - interval '18 hours'
            );
        END IF;

        IF v_load_status = 'Completed' THEN
            INSERT INTO transport_requests.load_status_history (
                history_id, load_id, from_status, to_status, changed_by_account_id, changed_by_actor_user_id, actor_role, reason_code, reason_notes, occurred_at_utc
            ) VALUES (
                uuidv7(), v_load_id, 'InTransit', 'Completed', NULL, v_partner_id, 'System',
                'EXECUTION_COMPLETED', 'تم التحقق من التسليم وصرف أجرة النقل دفعة واحدة', v_now - interval '6 hours'
            );
        END IF;

        -- 2. Balanced Finance EscrowHold (and EscrowRelease for completed trips 5..9)
        INSERT INTO finance.ledger_commits (
            ledger_commit_id, commit_reference, idempotency_scope, idempotency_key,
            request_hash, request_hash_version, source_operation_type, source_operation_id,
            commit_type, currency_code, total_debit_amount, total_credit_amount,
            commit_status, created_by_actor_user_id, notes, created_at_utc, posted_at_utc
        ) VALUES (
            v_hold_commit, 'LC-W2B-HOLD-00' || v_idx::text, 'EscrowHold', 'demo-w2b-hold-' || v_idx::text,
            decode(encode(digest('demo-w2b-hold-' || v_idx::text, 'sha256'), 'hex'), 'hex'), 1,
            'EscrowOperation', v_escrow_id, 'EscrowHold', 'YER', v_amount, v_amount,
            'Posted', v_shipper_id, 'Wave 2B EscrowHold for ' || v_pub_num,
            v_now - interval '2 days', v_now - interval '2 days'
        );

        INSERT INTO finance.ledger_entries (
            ledger_entry_id, ledger_commit_id, line_number, ledger_account_id,
            wallet_id, balance_bucket, entry_side, amount, currency_code, ledger_sequence, entry_memo, created_at_utc
        ) VALUES
            (uuidv7(), v_hold_commit, 1, v_owner_ledger, v_owner_wallet, 'Available', 'Debit', v_amount, 'YER', nextval('finance.seq_ledger_sequence'), 'Escrow hold debit available', v_now - interval '2 days'),
            (uuidv7(), v_hold_commit, 2, v_owner_ledger, v_owner_wallet, 'Held', 'Credit', v_amount, 'YER', nextval('finance.seq_ledger_sequence'), 'Escrow hold credit held', v_now - interval '2 days');

        UPDATE finance.wallets
        SET available_balance = available_balance - v_amount,
            held_balance = held_balance + v_amount,
            concurrency_version = concurrency_version + 1,
            updated_at_utc = v_now
        WHERE wallet_id = v_owner_wallet;

        IF v_escrow_stage = 'ReleasedToProvider' THEN
            INSERT INTO finance.ledger_commits (
                ledger_commit_id, commit_reference, idempotency_scope, idempotency_key,
                request_hash, request_hash_version, source_operation_type, source_operation_id,
                commit_type, currency_code, total_debit_amount, total_credit_amount,
                commit_status, created_by_actor_user_id, notes, created_at_utc, posted_at_utc
            ) VALUES (
                v_rel_commit, 'LC-W2B-REL-00' || v_idx::text, 'EscrowRelease', 'demo-w2b-release-' || v_idx::text,
                decode(encode(digest('demo-w2b-release-' || v_idx::text, 'sha256'), 'hex'), 'hex'), 1,
                'EscrowOperation', v_escrow_id, 'EscrowRelease', 'YER', v_amount, v_amount,
                'Posted', v_partner_id, 'Wave 2B Single-Payout EscrowRelease for ' || v_pub_num,
                v_now - interval '6 hours', v_now - interval '6 hours'
            );

            INSERT INTO finance.ledger_entries (
                ledger_entry_id, ledger_commit_id, line_number, ledger_account_id,
                wallet_id, balance_bucket, entry_side, amount, currency_code, ledger_sequence, entry_memo, created_at_utc
            ) VALUES
                (uuidv7(), v_rel_commit, 1, v_owner_ledger, v_owner_wallet, 'Held', 'Debit', v_amount, 'YER', nextval('finance.seq_ledger_sequence'), 'Release freight escrow on delivery', v_now - interval '6 hours'),
                (uuidv7(), v_rel_commit, 2, v_partner_ledger, v_partner_wallet, 'Available', 'Credit', v_amount, 'YER', nextval('finance.seq_ledger_sequence'), 'Single-payout freight earnings', v_now - interval '6 hours');

            UPDATE finance.wallets
            SET held_balance = held_balance - v_amount, concurrency_version = concurrency_version + 1, updated_at_utc = v_now
            WHERE wallet_id = v_owner_wallet;

            UPDATE finance.wallets
            SET available_balance = available_balance + v_amount, concurrency_version = concurrency_version + 1, updated_at_utc = v_now
            WHERE wallet_id = v_partner_wallet;
        END IF;

        INSERT INTO finance.escrow_operations (
            escrow_operation_id, load_id, publishing_cycle_id, load_award_id,
            owner_account_id, owner_wallet_id, confirmed_by_actor_user_id,
            operation_stage, freight_amount, owner_fee_amount, provider_commission_amount,
            total_hold_amount, currency_code, settings_snapshot_version,
            owner_commission_rate_snapshot, provider_commission_rate_snapshot,
            hold_ledger_commit_id, held_at_utc, promoted_to_award_at_utc,
            settled_ledger_commit_id, settled_at_utc, settled_by_actor_user_id,
            idempotency_key, is_dispute_locked, concurrency_version, created_at_utc, updated_at_utc
        ) VALUES (
            v_escrow_id, v_load_id, v_cycle_id, v_award_id,
            v_shipper_id, v_owner_wallet, v_shipper_id,
            v_escrow_stage, v_amount, 0.0000, 0.0000,
            v_amount, 'YER', 1, 0.0000, 0.0000,
            v_hold_commit, v_now - interval '2 days', v_now - interval '2 days',
            CASE WHEN v_escrow_stage = 'ReleasedToProvider' THEN v_rel_commit ELSE NULL END,
            CASE WHEN v_escrow_stage = 'ReleasedToProvider' THEN v_now - interval '6 hours' ELSE NULL END,
            CASE WHEN v_escrow_stage = 'ReleasedToProvider' THEN v_partner_id ELSE NULL END,
            'demo-w2b-escrow-' || v_idx::text, false, 1, v_now - interval '2 days', v_now
        );

        -- 3. Marketplace Publishing Cycle + Snapshot + Award
        INSERT INTO marketplace.load_publishing_cycles (
            publishing_cycle_id, load_id, owner_account_id, published_by_actor_user_id,
            cycle_number, cycle_version, cycle_status, pricing_mode, audience,
            distribution_scope, current_distribution_phase, settings_version_snapshot,
            owner_commission_rate_snapshot, provider_commission_rate_snapshot,
            published_at_utc, closed_at_utc, idempotency_key, created_at_utc, updated_at_utc
        ) VALUES (
            v_cycle_id, v_load_id, v_shipper_id, v_shipper_id,
            1, 2, 'Awarded', 'FixedPriceInstantBook', 'AllProviders',
            'OpenMarketplaceOnly', 'OpenMarketplace', 1, 0.0000, 0.0000,
            v_now - interval '3 days', v_now - interval '2 days',
            'demo-w2b-cycle-' || v_idx::text, v_now - interval '3 days', v_now - interval '2 days'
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
            v_cycle_id, v_load_id, v_pub_num, 'ShipperLoad', 'Spot',
            CASE WHEN v_idx % 2 = 0 THEN v_const_cat ELSE v_food_cat END,
            18000.00, 'Standard', v_truck_six, v_body_box, false, v_amount, 'YER',
            v_orig_reg, v_orig_city, ST_SetSRID(ST_MakePoint(v_orig_lng, v_orig_lat), 4326)::geography,
            v_dest_reg, v_dest_city, 2,
            v_now - interval '2 days', v_now - interval '2 days' + interval '4 hours', v_now + interval '2 days',
            310.00,
            jsonb_build_object('publicLoadNumber', v_pub_num, 'pricingMode', 'FixedPriceInstantBook'),
            v_now - interval '3 days'
        );

        INSERT INTO marketplace.load_awards (
            award_id, load_id, publishing_cycle_id, award_source, winning_bid_id,
            owner_account_id, awarded_by_actor_user_id, winning_provider_account_id,
            winning_provider_type, winning_vehicle_id, award_status,
            agreed_freight_amount, load_currency, settings_version_snapshot,
            owner_commission_rate_snapshot, owner_fee_amount, total_owner_escrow_amount,
            provider_commission_rate_snapshot, estimated_provider_commission_amount, estimated_net_payout_amount,
            escrow_operation_id, escrow_funded_at_utc, operational_commitment_snapshot_json,
            awarded_at_utc, completed_at_utc, idempotency_key, award_version, created_at_utc, updated_at_utc
        ) VALUES (
            v_award_id, v_load_id, v_cycle_id, 'InstantBook', NULL,
            v_shipper_id, v_partner_id, v_partner_id,
            'TransportPartner', NULL, v_award_status,
            v_amount, 'YER', 1, 0.0000, 0.00, v_amount,
            0.0000, 0.00, v_amount,
            v_escrow_id, v_now - interval '2 days',
            jsonb_build_object('publicLoadNumber', v_pub_num, 'agreedAmount', v_amount, 'currency', 'YER'),
            v_now - interval '2 days',
            CASE WHEN v_award_status = 'Completed' THEN v_now - interval '6 hours' ELSE NULL END,
            'demo-w2b-award-' || v_idx::text, 1, v_now - interval '2 days', v_now
        );

        -- 4. Execution Assignment + C-Lite Capacity Commitment + Timeline + ePOD
        INSERT INTO execution.load_assignments (
            assignment_id, load_id, award_id, escrow_operation_id,
            owner_account_id, provider_account_id, provider_type, public_load_number,
            execution_status, assigned_driver_name, assigned_driver_phone, assigned_vehicle_plate,
            assigned_truck_type_id, readiness_checklist_json, readiness_confirmed_at_utc,
            has_active_exception, latest_exception_code, latest_exception_summary, latest_exception_at_utc,
            pickup_window_start_utc, delivery_deadline_utc,
            assigned_at_utc, en_route_at_utc, arrived_pickup_at_utc, loading_started_at_utc,
            departed_pickup_at_utc, arrived_dropoff_at_utc, delivered_at_utc, completed_at_utc,
            fault_attribution, concurrency_version, created_at_utc, updated_at_utc
        ) VALUES (
            v_assign_id, v_load_id, v_award_id, v_escrow_id,
            v_shipper_id, v_partner_id, 'TransportPartner', v_pub_num,
            v_exec_status, v_driver_name, v_driver_phone, v_plate,
            CASE WHEN v_idx > 1 THEN v_truck_six ELSE NULL END,
            CASE WHEN v_idx > 1 THEN '{"VehicleRoadworthyConfirmed":true,"CargoSpecMatchedConfirmed":true,"PickupContactVerified":true,"RouteDocumentsReady":true,"DriverFitForDutyConfirmed":true}'::jsonb ELSE '{}'::jsonb END,
            CASE WHEN v_idx > 1 THEN v_now - interval '30 hours' ELSE NULL END,
            CASE WHEN v_idx = 2 THEN true ELSE false END,
            CASE WHEN v_idx = 2 THEN 'RouteCheckpointDelay' ELSE NULL END,
            CASE WHEN v_idx = 2 THEN 'تأخير 45 دقيقة عند نقطة تفتيش نقيل سمارة بسبب ازدحام الشاحنات الثقيلة.' ELSE NULL END,
            CASE WHEN v_idx = 2 THEN v_now - interval '3 hours' ELSE NULL END,
            v_now - interval '2 days', v_now + interval '2 days',
            CASE WHEN v_idx > 1 THEN v_now - interval '30 hours' ELSE NULL END,
            CASE WHEN v_idx >= 2 THEN v_now - interval '28 hours' ELSE NULL END,
            CASE WHEN v_idx >= 2 THEN v_now - interval '24 hours' ELSE NULL END,
            CASE WHEN v_idx >= 2 THEN v_now - interval '22 hours' ELSE NULL END,
            CASE WHEN v_idx >= 2 THEN v_now - interval '18 hours' ELSE NULL END,
            CASE WHEN v_idx >= 3 THEN v_now - interval '9 hours' ELSE NULL END,
            CASE WHEN v_idx >= 4 THEN v_now - interval '7 hours' ELSE NULL END,
            CASE WHEN v_idx >= 5 THEN v_now - interval '6 hours' ELSE NULL END,
            'None', 1, v_now - interval '2 days', v_now
        );

        INSERT INTO execution.capacity_commitments (
            commitment_id, assignment_id, award_id, load_id, provider_account_id,
            commitment_status, window_start_utc, window_end_utc, released_at_utc, release_reason
        ) VALUES (
            uuidv7(), v_assign_id, v_award_id, v_load_id, v_partner_id,
            CASE WHEN v_idx >= 5 THEN 'ReleasedOnCompletion' ELSE 'Committed' END,
            v_now - interval '2 days', v_now + interval '2 days',
            CASE WHEN v_idx >= 5 THEN v_now - interval '6 hours' ELSE NULL END,
            CASE WHEN v_idx >= 5 THEN 'Trip completed and escrow released.' ELSE NULL END
        );

        INSERT INTO execution.load_execution_events (
            event_id, assignment_id, load_id, event_type, from_status, to_status,
            actor_user_id, actor_account_id, actor_role, event_code, event_notes, occurred_at_utc
        ) VALUES (
            uuidv7(), v_assign_id, v_load_id, 'AssignmentInitialized', NULL, 'PendingAssignment',
            v_partner_id, v_partner_id, 'System', 'FUNDED_AWARD_READY', 'تم تهيئة ملف التنفيذ للترسية الممولة.', v_now - interval '2 days'
        );

        IF v_idx >= 2 THEN
            INSERT INTO execution.load_execution_events (
                event_id, assignment_id, load_id, event_type, from_status, to_status,
                actor_user_id, actor_account_id, actor_role, event_code, event_notes, occurred_at_utc
            ) VALUES
                (uuidv7(), v_assign_id, v_load_id, 'DriverAssigned', 'PendingAssignment', 'Assigned', v_partner_id, v_partner_id, 'WinningProvider', 'ASSIGNED', v_driver_name || ' • ' || v_plate, v_now - interval '30 hours'),
                (uuidv7(), v_assign_id, v_load_id, 'StatusChanged', 'Assigned', 'EnRouteToPickup', v_partner_id, v_partner_id, 'WinningProvider', 'EnRouteToPickup', 'الشاحنة في الطريق لنقطة التحميل.', v_now - interval '28 hours'),
                (uuidv7(), v_assign_id, v_load_id, 'StatusChanged', 'EnRouteToPickup', 'ArrivedAtPickup', v_partner_id, v_partner_id, 'WinningProvider', 'ArrivedAtPickup', 'وصول الشاحنة إلى بوابة التحميل.', v_now - interval '24 hours'),
                (uuidv7(), v_assign_id, v_load_id, 'StatusChanged', 'ArrivedAtPickup', 'LoadingStarted', v_partner_id, v_partner_id, 'WinningProvider', 'LoadingStarted', 'بدء تحميل البضاعة ومطابقة الأوزان.', v_now - interval '22 hours'),
                (uuidv7(), v_assign_id, v_load_id, 'StatusChanged', 'LoadingStarted', 'InTransit', v_partner_id, v_partner_id, 'WinningProvider', 'InTransit', 'اكتمل التحميل وانطلقت الرحلة على المسار.', v_now - interval '18 hours');
        END IF;

        IF v_idx = 2 THEN
            INSERT INTO execution.load_execution_events (
                event_id, assignment_id, load_id, event_type, from_status, to_status,
                actor_user_id, actor_account_id, actor_role, event_code, event_notes, occurred_at_utc
            ) VALUES (
                uuidv7(), v_assign_id, v_load_id, 'ExceptionReported', 'InTransit', 'InTransit',
                v_partner_id, v_partner_id, 'WinningProvider', 'RouteCheckpointDelay',
                'تأخير 45 دقيقة عند نقطة تفتيش نقيل سمارة بسبب ازدحام الشاحنات الثقيلة.', v_now - interval '3 hours'
            );
        END IF;

        IF v_idx >= 3 THEN
            INSERT INTO execution.load_execution_events (
                event_id, assignment_id, load_id, event_type, from_status, to_status,
                actor_user_id, actor_account_id, actor_role, event_code, event_notes, occurred_at_utc
            ) VALUES (
                uuidv7(), v_assign_id, v_load_id, 'StatusChanged', 'InTransit', 'ArrivedAtDropoff',
                v_partner_id, v_partner_id, 'WinningProvider', 'ArrivedAtDropoff',
                'وصول الشاحنة إلى موقع التفريغ وإصدار رمز التسليم للمستلم.', v_now - interval '9 hours'
            );
        END IF;

        -- Delivery proof row tailored per scenario
        INSERT INTO execution.delivery_proofs (
            delivery_proof_id, assignment_id, load_id, award_id, proof_status,
            otp_hash_sha256, otp_salt, otp_protected_payload, otp_generated_at_utc, otp_expires_at_utc,
            otp_verified_at_utc, otp_verified_by_actor_id,
            receiver_name, receiver_phone, delivery_notes, evidence_files_json,
            submitted_at_utc, submitted_by_actor_id, shipper_confirmation_deadline_utc,
            confirmed_at_utc, confirmed_by_actor_id, confirmed_by_role,
            escrow_release_idempotency_key, escrow_release_commit_id, escrow_released_at_utc,
            released_net_payout_amount, released_platform_fee_amount, released_currency_code,
            created_at_utc, updated_at_utc
        ) VALUES (
            v_proof_id, v_assign_id, v_load_id, v_award_id,
            CASE v_idx
                WHEN 3 THEN 'OtpIssued'
                WHEN 4 THEN 'PendingShipperConfirmation'
                WHEN 1 THEN 'NotSubmitted'
                WHEN 2 THEN 'NotSubmitted'
                ELSE 'VerifiedByOtp'
            END,
            CASE WHEN v_idx >= 3 THEN v_otp_hash ELSE NULL END,
            CASE WHEN v_idx >= 3 THEN v_otp_salt ELSE NULL END,
            CASE WHEN v_idx = 3 THEN 'DEMO:482917' ELSE NULL END,
            CASE WHEN v_idx >= 3 THEN v_now - interval '9 hours' ELSE NULL END,
            CASE WHEN v_idx = 3 THEN v_now + interval '24 hours' WHEN v_idx >= 4 THEN v_now + interval '15 hours' ELSE NULL END,
            CASE WHEN v_idx >= 5 THEN v_now - interval '6 hours' ELSE NULL END,
            CASE WHEN v_idx >= 5 THEN v_partner_id ELSE NULL END,
            CASE WHEN v_idx >= 4 THEN 'عبدالكريم السقاف' ELSE NULL END,
            CASE WHEN v_idx >= 4 THEN '+967773334455' ELSE NULL END,
            CASE WHEN v_idx = 4 THEN 'تم تفريغ كامل الطبليات وتسليمها لأمين المستودع بانتظار تأكيد الشاحن.'
                 WHEN v_idx >= 5 THEN 'تم التفريغ ومطابقة البضاعة واستلام رمز التسليم من المستلم.'
                 ELSE NULL END,
            CASE WHEN v_idx >= 4 THEN jsonb_build_array(
                jsonb_build_object(
                    'FileId', ('39750000-0000-0000-0000-00000000000' || v_idx::text),
                    'FileName', 'epod-delivery-warehouse-' || v_pub_num || '.jpg',
                    'MimeType', 'image/jpeg',
                    'FileSizeBytes', 124500,
                    'StorageKey', 'demo-epod/epod-warehouse.jpg',
                    'FileHashSha256', 'DEMOEPODHASH000' || v_idx::text,
                    'UploadedAtUtc', to_char((v_now - interval '7 hours') AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
                    'UploadedByActorId', v_partner_id::text,
                    'LegalHoldActive', (v_idx = 6)
                ),
                jsonb_build_object(
                    'FileId', ('39760000-0000-0000-0000-00000000000' || v_idx::text),
                    'FileName', 'signed-epod-receipt-' || v_pub_num || '.pdf',
                    'MimeType', 'application/pdf',
                    'FileSizeBytes', 48200,
                    'StorageKey', 'demo-epod/hamoola_epod_receipt.pdf',
                    'FileHashSha256', 'DEMOEPODPDFHASH00' || v_idx::text,
                    'UploadedAtUtc', to_char((v_now - interval '7 hours') AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
                    'UploadedByActorId', v_partner_id::text,
                    'LegalHoldActive', (v_idx = 6)
                )
            ) ELSE '[]'::jsonb END,
            CASE WHEN v_idx >= 4 THEN v_now - interval '7 hours' ELSE NULL END,
            CASE WHEN v_idx >= 4 THEN v_partner_id ELSE NULL END,
            CASE WHEN v_idx = 4 THEN v_now + interval '17 hours' ELSE NULL END,
            CASE WHEN v_idx >= 5 THEN v_now - interval '6 hours' ELSE NULL END,
            CASE WHEN v_idx >= 5 THEN v_partner_id ELSE NULL END,
            CASE WHEN v_idx >= 5 THEN 'WinningProvider' ELSE NULL END,
            CASE WHEN v_idx >= 5 THEN 'demo-w2b-release-' || v_idx::text ELSE NULL END,
            CASE WHEN v_idx >= 5 THEN v_rel_commit ELSE NULL END,
            CASE WHEN v_idx >= 5 THEN v_now - interval '6 hours' ELSE NULL END,
            CASE WHEN v_idx >= 5 THEN v_amount ELSE NULL END,
            CASE WHEN v_idx >= 5 THEN 0.00 ELSE NULL END,
            CASE WHEN v_idx >= 5 THEN 'YER' ELSE NULL END,
            v_now - interval '2 days', v_now
        );

        IF v_idx >= 5 THEN
            INSERT INTO execution.load_execution_events (
                event_id, assignment_id, load_id, event_type, from_status, to_status,
                actor_user_id, actor_account_id, actor_role, event_code, event_notes, occurred_at_utc
            ) VALUES (
                uuidv7(), v_assign_id, v_load_id, 'EscrowReleased', 'Delivered', 'Completed',
                v_partner_id, v_partner_id, 'WinningProvider', 'SINGLE_PAYOUT_RELEASED',
                'تم صرف صافي أجرة النقل دفعة واحدة إلى محفظة الناقل.', v_now - interval '6 hours'
            );
        END IF;
    END LOOP;

    -- Scenario 6: Active PostClosureClaim on HML-EXEC-006 with LegalHold
    IF NOT EXISTS (SELECT 1 FROM execution.post_closure_claims WHERE claim_id = v_claim_id) THEN
        INSERT INTO execution.post_closure_claims (
            claim_id, claim_code, assignment_id, load_id, award_id, public_load_number,
            filed_by_account_id, filed_by_actor_user_id, filed_by_role, against_account_id,
            claim_category, claim_summary, claimed_amount, currency_code,
            evidence_files_json, claim_status, legal_hold_applied,
            investigated_by_admin_id, investigation_notes, investigated_at_utc,
            concurrency_version, created_at_utc, updated_at_utc
        ) VALUES (
            v_claim_id, 'CLM-26-001001',
            '39600000-0000-0000-0000-000000000006'::uuid,
            '39000000-0000-0000-0000-000000000006'::uuid,
            '39200000-0000-0000-0000-000000000006'::uuid,
            'HML-EXEC-006',
            v_shipper_id, v_shipper_id, 'LoadOwner', v_partner_id,
            'CargoDamage',
            'لوحظ تضرر 3 كراتين من الشحنة بعد الفتح والفحص داخل المستودع؛ أُرفقت صور التلف للمراجعة دون إعادة فتح التسليم المكتمل.',
            35000.00, 'YER',
            '[]'::jsonb,
            'UnderInvestigation', true,
            v_admin_id,
            'تم التحقق من استمرار الحفظ القانوني للأدلة ومقارنة صور التفريغ؛ بانتظار قرار المشرف العام حول المسؤولية.',
            v_now - interval '2 hours',
            2, v_now - interval '4 hours', v_now - interval '2 hours'
        );

        INSERT INTO execution.load_execution_events (
            event_id, assignment_id, load_id, event_type, from_status, to_status,
            actor_user_id, actor_account_id, actor_role, event_code, event_notes, occurred_at_utc
        ) VALUES (
            uuidv7(),
            '39600000-0000-0000-0000-000000000006'::uuid,
            '39000000-0000-0000-0000-000000000006'::uuid,
            'PostClosureClaimFiled', 'Completed', 'Completed',
            v_shipper_id, v_shipper_id, 'LoadOwner', 'CargoDamage',
            'CLM-26-001001: مطالبة مستقلة بعد الإغلاق مع تفعيل LegalHold على جميع الأدلة.',
            v_now - interval '4 hours'
        );
    END IF;
END $$;

COMMIT;
