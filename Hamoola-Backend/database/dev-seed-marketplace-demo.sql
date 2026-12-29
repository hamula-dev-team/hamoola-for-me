-- =============================================================================
-- Hamoola Local Development Marketplace Demo Seeder (DEV ONLY — NEVER RUN IN PROD)
--
-- Idempotent & safe to re-run:
--   - Deterministic UUIDs (30000000/31000000/32000000/33000000/34000000 ranges).
--   - Uses ON CONFLICT DO NOTHING / NOT EXISTS so user edits are NEVER overwritten.
--   - Zero mutations to Shehab-owned schemas (identity.*, transport_resources.*).
--   - Double-entry balanced ledger commits for wallet funding & security deposit.
--   - Fail-closed privacy (P0-1A): public search index uses ONLY verified catalog
--     centroids (never private ExactPin coordinates).
--
-- Prerequisites:
--   - SQL migrations 00..17 applied
--   - dev-seed-accounts.sql & dev-seed-finance-accounts.sql applied
-- =============================================================================

BEGIN;

-- =============================================================================
-- 1. Security Deposit Policies (YER, SAR, USD -> Readiness = Ready)
--    Shippers: Exempt (manageable/editable from AdminWeb at any time).
--    Drivers & Partners: FixedRequired with 72h grace, 48h cooldown, 14d review.
-- =============================================================================
INSERT INTO finance.security_deposit_policies (
    policy_id,
    actor_role_code,
    currency_code,
    enforcement_mode,
    required_amount,
    reserve_rate_per_settlement,
    replenish_grace_hours,
    cooldown_release_hours,
    slash_maker_checker_threshold,
    policy_version,
    effective_from_utc,
    is_active,
    audit_reason,
    created_by_actor_user_id,
    created_at_utc,
    updated_at_utc,
    concurrency_version,
    uncovered_claim_review_days
)
SELECT
    v.policy_id::uuid,
    v.actor_role_code,
    v.currency_code,
    v.enforcement_mode,
    v.required_amount,
    NULL,
    v.grace_hours,
    v.cooldown_hours,
    v.threshold,
    1,
    now() - interval '1 day',
    true,
    v.audit_reason,
    '10000000-0000-0000-0000-000000000001'::uuid,
    now(),
    now(),
    1,
    14
FROM (VALUES
    -- YER
    ('34000000-0000-0000-0000-000000000001', 'IndividualShipper', 'YER', 'Exempt',        NULL::numeric, NULL::int, NULL::int, 0::numeric,      'سياسة ديمو: إعفاء الشاحن العادي (YER)'),
    ('34000000-0000-0000-0000-000000000002', 'CommercialShipper', 'YER', 'Exempt',        NULL::numeric, NULL::int, NULL::int, 0::numeric,      'سياسة ديمو: إعفاء الشاحن التجاري (YER)'),
    ('34000000-0000-0000-0000-000000000003', 'IndependentDriver', 'YER', 'FixedRequired', 20000.0000,    72,        48,        15000.0000,    'سياسة ديمو: ضمان ثابت للسائق المستقل (YER)'),
    ('34000000-0000-0000-0000-000000000004', 'TransportPartner',  'YER', 'FixedRequired', 50000.0000,    72,        48,        30000.0000,    'سياسة ديمو: ضمان ثابت لشريك النقل (YER)'),
    -- SAR
    ('34000000-0000-0000-0000-000000000005', 'IndividualShipper', 'SAR', 'Exempt',        NULL::numeric, NULL::int, NULL::int, 0::numeric,      'سياسة ديمو: إعفاء الشاحن العادي (SAR)'),
    ('34000000-0000-0000-0000-000000000006', 'CommercialShipper', 'SAR', 'Exempt',        NULL::numeric, NULL::int, NULL::int, 0::numeric,      'سياسة ديمو: إعفاء الشاحن التجاري (SAR)'),
    ('34000000-0000-0000-0000-000000000007', 'IndependentDriver', 'SAR', 'FixedRequired', 200.0000,      72,        48,        150.0000,      'سياسة ديمو: ضمان ثابت للسائق المستقل (SAR)'),
    ('34000000-0000-0000-0000-000000000008', 'TransportPartner',  'SAR', 'FixedRequired', 500.0000,      72,        48,        300.0000,      'سياسة ديمو: ضمان ثابت لشريك النقل (SAR)'),
    -- USD
    ('34000000-0000-0000-0000-000000000009', 'IndividualShipper', 'USD', 'Exempt',        NULL::numeric, NULL::int, NULL::int, 0::numeric,      'سياسة ديمو: إعفاء الشاحن العادي (USD)'),
    ('34000000-0000-0000-0000-000000000010', 'CommercialShipper', 'USD', 'Exempt',        NULL::numeric, NULL::int, NULL::int, 0::numeric,      'سياسة ديمو: إعفاء الشاحن التجاري (USD)'),
    ('34000000-0000-0000-0000-000000000011', 'IndependentDriver', 'USD', 'FixedRequired', 50.0000,       72,        48,        30.0000,       'سياسة ديمو: ضمان ثابت للسائق المستقل (USD)'),
    ('34000000-0000-0000-0000-000000000012', 'TransportPartner',  'USD', 'FixedRequired', 100.0000,      72,        48,        60.0000,       'سياسة ديمو: ضمان ثابت لشريك النقل (USD)')
) AS v(policy_id, actor_role_code, currency_code, enforcement_mode, required_amount, grace_hours, cooldown_hours, threshold, audit_reason)
WHERE NOT EXISTS (
    SELECT 1
    FROM finance.security_deposit_policies p
    WHERE p.actor_role_code = v.actor_role_code
      AND p.currency_code = v.currency_code
      AND p.is_active = true
)
ON CONFLICT (policy_id) DO NOTHING;

-- =============================================================================
-- 2. Balanced Double-Entry Wallets & Security Deposits (Shipper & Partner)
--    - Shipper: 2,500,000 YER | 25,000 SAR | 6,000 USD (for PreHold & Escrow)
--    - Partner: Ensures 50,000 YER | 500 SAR | 100 USD Security Deposit + free
--               available balance across all 3 currencies.
-- =============================================================================
DO $$
DECLARE
    v_shipper_id uuid := '20000000-0000-0000-0000-000000000101'::uuid;
    v_partner_id uuid := '20000000-0000-0000-0000-000000000102'::uuid;
    v_admin_id   uuid := '10000000-0000-0000-0000-000000000001'::uuid;

    rec record;
    v_wallet_id    uuid;
    v_wallet_la_id uuid;
    v_offset_la_id uuid;
    v_commit_id    uuid;
    v_seq          bigint;
    v_dep_amt      numeric(20,4);
    v_avail_amt    numeric(20,4);
BEGIN
    -- Ensure System Adjustment Offset ledger accounts for YER, SAR, USD
    FOR rec IN SELECT unnest(ARRAY['YER', 'SAR', 'USD']) AS cur LOOP
        INSERT INTO finance.ledger_accounts (
            ledger_account_id, account_code, account_name, account_type, wallet_id,
            currency_code, normal_balance, account_status, created_by_actor_user_id
        ) VALUES (
            gen_random_uuid(),
            'SYS:ADJUSTMENT_OFFSET',
            'System Adjustment Offset (' || rec.cur || ')',
            'System',
            NULL,
            rec.cur,
            'Debit',
            'Active',
            v_admin_id
        )
        ON CONFLICT (account_code, currency_code) DO NOTHING;
    END LOOP;

    -- Shipper opening balances (YER, SAR, USD)
    FOR rec IN
        SELECT * FROM (VALUES
            ('YER', 2500000.0000::numeric, 'dev-demo-shipper-open-yer-2026', 'DEV-DEMO-SHP-YER'),
            ('SAR',   25000.0000::numeric, 'dev-demo-shipper-open-sar-2026', 'DEV-DEMO-SHP-SAR'),
            ('USD',    6000.0000::numeric, 'dev-demo-shipper-open-usd-2026', 'DEV-DEMO-SHP-USD')
        ) AS t(cur, amt, idem, ref_code)
    LOOP
        IF NOT EXISTS (
            SELECT 1 FROM finance.ledger_commits
            WHERE idempotency_scope = 'DevSeed' AND idempotency_key = rec.idem
        ) THEN
            INSERT INTO finance.wallets (
                wallet_id, owner_account_id, currency_code, available_balance, held_balance, wallet_status
            ) VALUES (
                gen_random_uuid(), v_shipper_id, rec.cur, 0, 0, 'Active'
            )
            ON CONFLICT (owner_account_id, currency_code) DO NOTHING;

            SELECT wallet_id INTO v_wallet_id
            FROM finance.wallets WHERE owner_account_id = v_shipper_id AND currency_code = rec.cur;

            SELECT ledger_account_id INTO v_wallet_la_id
            FROM finance.ledger_accounts WHERE wallet_id = v_wallet_id;

            IF v_wallet_la_id IS NULL THEN
                v_wallet_la_id := gen_random_uuid();
                INSERT INTO finance.ledger_accounts (
                    ledger_account_id, account_code, account_name, account_type, wallet_id,
                    currency_code, normal_balance, account_status, created_by_actor_user_id
                ) VALUES (
                    v_wallet_la_id,
                    'WAL:' || upper(replace(v_wallet_id::text, '-', '')),
                    'Wallet Ledger Account (' || v_shipper_id::text || ')',
                    'Wallet',
                    v_wallet_id,
                    rec.cur,
                    'Credit',
                    'Active',
                    v_admin_id
                );
            END IF;

            SELECT ledger_account_id INTO v_offset_la_id
            FROM finance.ledger_accounts
            WHERE account_code = 'SYS:ADJUSTMENT_OFFSET' AND currency_code = rec.cur;

            v_seq := nextval('finance.seq_ledger_sequence');
            v_commit_id := gen_random_uuid();

            INSERT INTO finance.ledger_commits (
                ledger_commit_id, commit_reference, idempotency_scope, idempotency_key,
                request_hash, request_hash_version, source_operation_type, source_operation_id,
                commit_type, currency_code, total_debit_amount, total_credit_amount,
                commit_status, posted_sequence, created_by_actor_user_id, notes
            ) VALUES (
                v_commit_id, rec.ref_code, 'DevSeed', rec.idem,
                sha256(convert_to(rec.idem || ':' || rec.amt::text, 'UTF8')), 1,
                'DevOpeningBalance', v_wallet_id, 'Adjustment', rec.cur,
                rec.amt, rec.amt, 'Posted', v_seq, v_admin_id,
                'رصيد افتتاحي تجريبي للشاحن لاختبار الترسية والضمان (' || rec.cur || ')'
            );

            INSERT INTO finance.ledger_entries (
                ledger_entry_id, ledger_commit_id, line_number, ledger_account_id, wallet_id,
                balance_bucket, entry_side, amount, currency_code, ledger_sequence, entry_memo
            ) VALUES
                (gen_random_uuid(), v_commit_id, 1, v_offset_la_id, NULL, 'NotApplicable', 'Debit', rec.amt, rec.cur, v_seq, 'Dev demo shipper offset'),
                (gen_random_uuid(), v_commit_id, 2, v_wallet_la_id, v_wallet_id, 'Available', 'Credit', rec.amt, rec.cur, v_seq, 'Dev demo shipper credit');

            UPDATE finance.wallets
            SET available_balance = available_balance + rec.amt,
                last_applied_ledger_sequence = v_seq,
                balance_updated_at_utc = now(),
                updated_at_utc = now(),
                concurrency_version = concurrency_version + 1
            WHERE wallet_id = v_wallet_id;
        END IF;
    END LOOP;

    -- Partner SAR & USD opening balances (YER already funded by dev-seed-finance-accounts.sql)
    FOR rec IN
        SELECT * FROM (VALUES
            ('SAR', 2500.0000::numeric, 'dev-demo-partner-open-sar-2026', 'DEV-DEMO-PRT-SAR'),
            ('USD',  600.0000::numeric, 'dev-demo-partner-open-usd-2026', 'DEV-DEMO-PRT-USD')
        ) AS t(cur, amt, idem, ref_code)
    LOOP
        IF NOT EXISTS (
            SELECT 1 FROM finance.ledger_commits
            WHERE idempotency_scope = 'DevSeed' AND idempotency_key = rec.idem
        ) THEN
            INSERT INTO finance.wallets (
                wallet_id, owner_account_id, currency_code, available_balance, held_balance, wallet_status
            ) VALUES (
                gen_random_uuid(), v_partner_id, rec.cur, 0, 0, 'Active'
            )
            ON CONFLICT (owner_account_id, currency_code) DO NOTHING;

            SELECT wallet_id INTO v_wallet_id
            FROM finance.wallets WHERE owner_account_id = v_partner_id AND currency_code = rec.cur;

            SELECT ledger_account_id INTO v_wallet_la_id
            FROM finance.ledger_accounts WHERE wallet_id = v_wallet_id;

            IF v_wallet_la_id IS NULL THEN
                v_wallet_la_id := gen_random_uuid();
                INSERT INTO finance.ledger_accounts (
                    ledger_account_id, account_code, account_name, account_type, wallet_id,
                    currency_code, normal_balance, account_status, created_by_actor_user_id
                ) VALUES (
                    v_wallet_la_id,
                    'WAL:' || upper(replace(v_wallet_id::text, '-', '')),
                    'Wallet Ledger Account (' || v_partner_id::text || ')',
                    'Wallet',
                    v_wallet_id,
                    rec.cur,
                    'Credit',
                    'Active',
                    v_admin_id
                );
            END IF;

            SELECT ledger_account_id INTO v_offset_la_id
            FROM finance.ledger_accounts
            WHERE account_code = 'SYS:ADJUSTMENT_OFFSET' AND currency_code = rec.cur;

            v_seq := nextval('finance.seq_ledger_sequence');
            v_commit_id := gen_random_uuid();

            INSERT INTO finance.ledger_commits (
                ledger_commit_id, commit_reference, idempotency_scope, idempotency_key,
                request_hash, request_hash_version, source_operation_type, source_operation_id,
                commit_type, currency_code, total_debit_amount, total_credit_amount,
                commit_status, posted_sequence, created_by_actor_user_id, notes
            ) VALUES (
                v_commit_id, rec.ref_code, 'DevSeed', rec.idem,
                sha256(convert_to(rec.idem || ':' || rec.amt::text, 'UTF8')), 1,
                'DevOpeningBalance', v_wallet_id, 'Adjustment', rec.cur,
                rec.amt, rec.amt, 'Posted', v_seq, v_admin_id,
                'رصيد افتتاحي تجريبي لشريك النقل (' || rec.cur || ')'
            );

            INSERT INTO finance.ledger_entries (
                ledger_entry_id, ledger_commit_id, line_number, ledger_account_id, wallet_id,
                balance_bucket, entry_side, amount, currency_code, ledger_sequence, entry_memo
            ) VALUES
                (gen_random_uuid(), v_commit_id, 1, v_offset_la_id, NULL, 'NotApplicable', 'Debit', rec.amt, rec.cur, v_seq, 'Dev demo partner offset'),
                (gen_random_uuid(), v_commit_id, 2, v_wallet_la_id, v_wallet_id, 'Available', 'Credit', rec.amt, rec.cur, v_seq, 'Dev demo partner credit');

            UPDATE finance.wallets
            SET available_balance = available_balance + rec.amt,
                last_applied_ledger_sequence = v_seq,
                balance_updated_at_utc = now(),
                updated_at_utc = now(),
                concurrency_version = concurrency_version + 1
            WHERE wallet_id = v_wallet_id;
        END IF;
    END LOOP;

    -- Partner balanced self-transfer Available -> SecurityDeposit (YER 50,000 | SAR 500 | USD 100)
    -- Only executes once per currency via DevSeed idempotency_key, leaving user deposit edits untouched.
    FOR rec IN
        SELECT * FROM (VALUES
            ('YER', 50000.0000::numeric, 'dev-demo-partner-deposit-yer-2026', 'DEV-DEMO-DEP-YER'),
            ('SAR',   500.0000::numeric, 'dev-demo-partner-deposit-sar-2026', 'DEV-DEMO-DEP-SAR'),
            ('USD',   100.0000::numeric, 'dev-demo-partner-deposit-usd-2026', 'DEV-DEMO-DEP-USD')
        ) AS t(cur, dep_amt, idem, ref_code)
    LOOP
        IF NOT EXISTS (
            SELECT 1 FROM finance.ledger_commits
            WHERE idempotency_scope = 'DevSeed' AND idempotency_key = rec.idem
        ) THEN
            SELECT wallet_id, security_deposit_balance, available_balance
              INTO v_wallet_id, v_dep_amt, v_avail_amt
            FROM finance.wallets
            WHERE owner_account_id = v_partner_id AND currency_code = rec.cur;

            IF v_wallet_id IS NOT NULL AND v_dep_amt < rec.dep_amt AND v_avail_amt >= rec.dep_amt THEN
                SELECT ledger_account_id INTO v_wallet_la_id
                FROM finance.ledger_accounts WHERE wallet_id = v_wallet_id;

                v_seq := nextval('finance.seq_ledger_sequence');
                v_commit_id := gen_random_uuid();

                INSERT INTO finance.ledger_commits (
                    ledger_commit_id, commit_reference, idempotency_scope, idempotency_key,
                    request_hash, request_hash_version, source_operation_type, source_operation_id,
                    commit_type, currency_code, total_debit_amount, total_credit_amount,
                    commit_status, posted_sequence, created_by_actor_user_id, notes
                ) VALUES (
                    v_commit_id, rec.ref_code, 'DevSeed', rec.idem,
                    sha256(convert_to(rec.idem || ':' || rec.dep_amt::text, 'UTF8')), 1,
                    'SecurityDepositSelfTopUp', v_wallet_id, 'SecurityDepositLock', rec.cur,
                    rec.dep_amt, rec.dep_amt, 'Posted', v_seq, v_admin_id,
                    'تحويل تجريبي متوازن إلى الضمان المالي لضمان جاهزية المنافسة (' || rec.cur || ')'
                );

                INSERT INTO finance.ledger_entries (
                    ledger_entry_id, ledger_commit_id, line_number, ledger_account_id, wallet_id,
                    balance_bucket, entry_side, amount, currency_code, ledger_sequence, entry_memo
                ) VALUES
                    (gen_random_uuid(), v_commit_id, 1, v_wallet_la_id, v_wallet_id, 'Available', 'Debit', rec.dep_amt, rec.cur, v_seq, 'Transfer to security deposit'),
                    (gen_random_uuid(), v_commit_id, 2, v_wallet_la_id, v_wallet_id, 'SecurityDeposit', 'Credit', rec.dep_amt, rec.cur, v_seq, 'Security deposit funded');

                UPDATE finance.wallets
                SET available_balance = available_balance - rec.dep_amt,
                    security_deposit_balance = security_deposit_balance + rec.dep_amt,
                    last_applied_ledger_sequence = v_seq,
                    balance_updated_at_utc = now(),
                    updated_at_utc = now(),
                    concurrency_version = concurrency_version + 1
                WHERE wallet_id = v_wallet_id;
            END IF;
        END IF;
    END LOOP;
END $$;

-- =============================================================================
-- 3. 16 Realistic Yemeni Heavy-Haul Demo Loads (HML-DEMO-001 .. HML-DEMO-016)
--    + load_locations + load_items + load_publishing_cycles + immutable
--      load_publishing_snapshots + privacy-safe load_public_search_index
-- =============================================================================
DO $$
DECLARE
    v_shipper_id uuid := '20000000-0000-0000-0000-000000000101'::uuid;
    v_partner_id uuid := '20000000-0000-0000-0000-000000000102'::uuid;
    v_admin_id   uuid := '10000000-0000-0000-0000-000000000001'::uuid;
    v_kg_unit_id uuid;
    v_item_rec   record;

    -- Resolved catalog variables
    v_orig_city record;
    v_orig_hub  record;
    v_dest_city record;
    v_dest_hub  record;
    v_orig_reg_id uuid;
    v_orig_lat    numeric;
    v_orig_lng    numeric;
    v_dest_reg_id uuid;
    v_dest_lat    numeric;
    v_dest_lng    numeric;
    v_orig_json   jsonb;
    v_dest_json   jsonb;
    v_pub_dist_km numeric(8,2);
    v_pickup_start timestamptz;
    v_pickup_end   timestamptz;
    v_delivery_dl  timestamptz;
    v_bid_dl       timestamptz;
    v_closed_at    timestamptz;
    v_susp_at      timestamptz;
    v_pin_lat      numeric;
    v_pin_lng      numeric;
    v_pin_prec     text;
    v_pin_addr     text;
    v_pin_fac      text;
    v_orig_loc_id  uuid;
    v_dest_loc_id  uuid;
    v_country_id   uuid;
    v_country_ar   text;
    v_country_en   text;
    v_orig_reg_ar  text;
    v_orig_reg_en  text;
    v_dest_reg_ar  text;
    v_dest_reg_en  text;
BEGIN
    SELECT unit_id INTO v_kg_unit_id FROM administration.measurement_units WHERE code = 'KG' LIMIT 1;

    FOR v_item_rec IN
        SELECT * FROM (VALUES
            -- (num, load_id, cycle_id, load_status, cycle_status, pricing_mode, currency, price, is_neg,
            --  cargo_cat_id, truck_id, body_id, trailer_id, weight_kg, vol_cbm,
            --  orig_city_id, orig_hub_id, dest_city_id, dest_hub_id,
            --  pickup_days, bid_days, item_desc, qty, is_private_pin)
            ('HML-DEMO-001', '30000000-0000-0000-0000-000000000001', '31000000-0000-0000-0000-000000000001',
             'Published', 'Published', 'OpenBidding', 'YER', 450000.00::numeric, true,
             '50000000-0000-0000-0000-000000000001'::uuid, '60000000-0000-0000-0000-000000000004'::uuid, '61000000-0000-0000-0000-000000000003'::uuid, '62000000-0000-0000-0000-000000000004'::uuid,
             18500.00::numeric, 42.0::numeric,
             '30000000-0000-0000-0000-000000000001'::uuid, NULL::uuid, '30000000-0000-0000-0000-000000000002'::uuid, NULL::uuid,
             3, 5, 'مواد غذائية مبردة (ألبان وعصائر معبأة)', 620::numeric, false),

            ('HML-DEMO-002', '30000000-0000-0000-0000-000000000002', '31000000-0000-0000-0000-000000000002',
             'Published', 'Published', 'OpenBidding', 'YER', 380000.00::numeric, true,
             '50000000-0000-0000-0000-000000000002'::uuid, '60000000-0000-0000-0000-000000000003'::uuid, '61000000-0000-0000-0000-000000000001'::uuid, NULL::uuid,
             22000.00::numeric, 28.0::numeric,
             NULL::uuid, '01a28614-ffbc-7e0c-a2f9-0ffefc47d411'::uuid, '30000000-0000-0000-0000-000000000001'::uuid, NULL::uuid,
             2, 4, 'أسمنت وأكياس حديد تسليح — ميناء الحديدة', 440::numeric, false),

            ('HML-DEMO-003', '30000000-0000-0000-0000-000000000003', '31000000-0000-0000-0000-000000000003',
             'Published', 'Published', 'OpenBidding', 'YER', 520000.00::numeric, true,
             '50000000-0000-0000-0000-000000000005'::uuid, '60000000-0000-0000-0000-000000000004'::uuid, '61000000-0000-0000-0000-000000000001'::uuid, '62000000-0000-0000-0000-000000000001'::uuid,
             24000.00::numeric, 38.0::numeric,
             NULL::uuid, '01a28614-fded-77aa-b6cd-4bcbd5bc4be1'::uuid, '30000000-0000-0000-0000-000000000004'::uuid, NULL::uuid,
             4, 6, 'براميل مواد صناعية وتغليف بلاستيكي', 120::numeric, false),

            ('HML-DEMO-004', '30000000-0000-0000-0000-000000000004', '31000000-0000-0000-0000-000000000004',
             'Published', 'Published', 'OpenBidding', 'YER', 290000.00::numeric, true,
             '50000000-0000-0000-0000-000000000004'::uuid, '60000000-0000-0000-0000-000000000002'::uuid, '61000000-0000-0000-0000-000000000002'::uuid, NULL::uuid,
             8500.00::numeric, 22.0::numeric,
             '30000000-0000-0000-0000-000000000003'::uuid, NULL::uuid, '30000000-0000-0000-0000-000000000002'::uuid, NULL::uuid,
             5, 7, 'تمور وحبوب زراعية معبأة بكراتين مقواة', 350::numeric, false),

            ('HML-DEMO-005', '30000000-0000-0000-0000-000000000005', '31000000-0000-0000-0000-000000000005',
             'Published', 'Published', 'OpenBidding', 'YER', 160000.00::numeric, true,
             '50000000-0000-0000-0000-000000000003'::uuid, '60000000-0000-0000-0000-000000000001'::uuid, '61000000-0000-0000-0000-000000000002'::uuid, NULL::uuid,
             3200.00::numeric, 16.0::numeric,
             '30000000-0000-0000-0000-000000000001'::uuid, NULL::uuid, '30000000-0000-0000-0000-000000000102'::uuid, NULL::uuid,
             3, 5, 'أثاث مكتبي وتجهيزات فندقية مغلفة', 48::numeric, false),

            ('HML-DEMO-006', '30000000-0000-0000-0000-000000000006', '31000000-0000-0000-0000-000000000006',
             'Published', 'Published', 'OpenBidding', 'SAR', 6500.00::numeric, true,
             '50000000-0000-0000-0000-000000000002'::uuid, '60000000-0000-0000-0000-000000000004'::uuid, '61000000-0000-0000-0000-000000000001'::uuid, '62000000-0000-0000-0000-000000000002'::uuid,
             28000.00::numeric, 35.0::numeric,
             NULL::uuid, '01a28615-002b-7257-b47f-14eddc6b4099'::uuid, '30000000-0000-0000-0000-000000000102'::uuid, NULL::uuid,
             6, 9, 'معدات إنشائية ثقيلة ومولدات كهربائية', 4::numeric, false),

            ('HML-DEMO-007', '30000000-0000-0000-0000-000000000007', '31000000-0000-0000-0000-000000000007',
             'Published', 'Published', 'OpenBidding', 'SAR', 9200.00::numeric, true,
             '50000000-0000-0000-0000-000000000001'::uuid, '60000000-0000-0000-0000-000000000004'::uuid, '61000000-0000-0000-0000-000000000003'::uuid, '62000000-0000-0000-0000-000000000004'::uuid,
             20000.00::numeric, 48.0::numeric,
             NULL::uuid, '01a28615-0087-7a0e-b52b-cbf5560165e1'::uuid, '30000000-0000-0000-0000-000000000001'::uuid, NULL::uuid,
             4, 8, 'شحنة مواد غذائية مستوردة عبر منفذ الوديعة', 800::numeric, false),

            ('HML-DEMO-008', '30000000-0000-0000-0000-000000000008', '31000000-0000-0000-0000-000000000008',
             'Published', 'Published', 'OpenBidding', 'USD', 1450.00::numeric, true,
             '50000000-0000-0000-0000-000000000005'::uuid, '60000000-0000-0000-0000-000000000004'::uuid, '61000000-0000-0000-0000-000000000001'::uuid, '62000000-0000-0000-0000-000000000003'::uuid,
             21500.00::numeric, 33.0::numeric,
             NULL::uuid, '01a28614-fded-77aa-b6cd-4bcbd5bc4be1'::uuid, '30000000-0000-0000-0000-000000000001'::uuid, NULL::uuid,
             5, 10, 'حاوية 40 قدم قطع غيار صناعية وكهربائية', 1::numeric, false),

            -- FixedPriceInstantBook (4 loads ready for instant booking)
            ('HML-DEMO-009', '30000000-0000-0000-0000-000000000009', '31000000-0000-0000-0000-000000000009',
             'Published', 'Published', 'FixedPriceInstantBook', 'YER', 210000.00::numeric, false,
             '50000000-0000-0000-0000-000000000001'::uuid, '60000000-0000-0000-0000-000000000002'::uuid, '61000000-0000-0000-0000-000000000002'::uuid, NULL::uuid,
             7500.00::numeric, 19.0::numeric,
             NULL::uuid, '01a28614-fded-77aa-b6cd-4bcbd5bc4be1'::uuid, '30000000-0000-0000-0000-000000000106'::uuid, NULL::uuid,
             3, NULL::int, 'أرز ودقيق معبأ — سعر ثابت للحجز الفوري', 250::numeric, false),

            ('HML-DEMO-010', '30000000-0000-0000-0000-000000000010', '31000000-0000-0000-0000-000000000010',
             'Published', 'Published', 'FixedPriceInstantBook', 'YER', 145000.00::numeric, false,
             '50000000-0000-0000-0000-000000000002'::uuid, '60000000-0000-0000-0000-000000000003'::uuid, '61000000-0000-0000-0000-000000000005'::uuid, NULL::uuid,
             15000.00::numeric, 18.0::numeric,
             '30000000-0000-0000-0000-000000000001'::uuid, NULL::uuid, '30000000-0000-0000-0000-000000000107'::uuid, NULL::uuid,
             2, NULL::int, 'بحص ومواد ردم لمشروع طريق ذمار', 15::numeric, false),

            ('HML-DEMO-011', '30000000-0000-0000-0000-000000000011', '31000000-0000-0000-0000-000000000011',
             'Published', 'Published', 'FixedPriceInstantBook', 'YER', 95000.00::numeric, false,
             '50000000-0000-0000-0000-000000000003'::uuid, '60000000-0000-0000-0000-000000000001'::uuid, '61000000-0000-0000-0000-000000000004'::uuid, NULL::uuid,
             2800.00::numeric, 12.0::numeric,
             '30000000-0000-0000-0000-000000000001'::uuid, NULL::uuid, '01a28180-fce7-7605-9a35-ec4633515161'::uuid, NULL::uuid,
             2, NULL::int, 'أدوات منزلية ومفروشات متوسطة الحجم', 30::numeric, false),

            ('HML-DEMO-012', '30000000-0000-0000-0000-000000000012', '31000000-0000-0000-0000-000000000012',
             'Published', 'Published', 'FixedPriceInstantBook', 'YER', 320000.00::numeric, false,
             '50000000-0000-0000-0000-000000000004'::uuid, '60000000-0000-0000-0000-000000000003'::uuid, '61000000-0000-0000-0000-000000000001'::uuid, NULL::uuid,
             16000.00::numeric, 26.0::numeric,
             NULL::uuid, '01a28614-ffbc-7e0c-a2f9-0ffefc47d411'::uuid, '30000000-0000-0000-0000-000000000106'::uuid, NULL::uuid,
             4, NULL::int, 'خضروات وفواكه موسمية معبأة بسلل بلاستيكية', 500::numeric, false),

            -- Privacy Proof (ExactPin private warehouse linked to verified city center)
            ('HML-DEMO-013', '30000000-0000-0000-0000-000000000013', '31000000-0000-0000-0000-000000000013',
             'Published', 'Published', 'OpenBidding', 'YER', 310000.00::numeric, true,
             '50000000-0000-0000-0000-000000000001'::uuid, '60000000-0000-0000-0000-000000000003'::uuid, '61000000-0000-0000-0000-000000000002'::uuid, NULL::uuid,
             12000.00::numeric, 24.0::numeric,
             '30000000-0000-0000-0000-000000000001'::uuid, NULL::uuid, '30000000-0000-0000-0000-000000000004'::uuid, NULL::uuid,
             3, 6, 'شحنة غذائية (مستودع خاص — اختبار خصوصية الموقع)', 300::numeric, true),

            -- Suspended loads with active holds (for AdminWeb moderation)
            ('HML-DEMO-014', '30000000-0000-0000-0000-000000000014', '31000000-0000-0000-0000-000000000014',
             'Suspended', 'Suspended', 'OpenBidding', 'YER', 360000.00::numeric, true,
             '50000000-0000-0000-0000-000000000005'::uuid, '60000000-0000-0000-0000-000000000003'::uuid, '61000000-0000-0000-0000-000000000006'::uuid, NULL::uuid,
             18000.00::numeric, 20.0::numeric,
             '30000000-0000-0000-0000-000000000004'::uuid, NULL::uuid, '30000000-0000-0000-0000-000000000002'::uuid, NULL::uuid,
             3, 5, 'مواد كيميائية سائلة — موقوفة لمراجعة تصريح النقل', 1::numeric, false),

            ('HML-DEMO-015', '30000000-0000-0000-0000-000000000015', '31000000-0000-0000-0000-000000000015',
             'Suspended', 'Suspended', 'OpenBidding', 'YER', 610000.00::numeric, true,
             '50000000-0000-0000-0000-000000000002'::uuid, '60000000-0000-0000-0000-000000000004'::uuid, '61000000-0000-0000-0000-000000000001'::uuid, '62000000-0000-0000-0000-000000000001'::uuid,
             25000.00::numeric, 31.0::numeric,
             NULL::uuid, '01a28614-ffbc-7e0c-a2f9-0ffefc47d411'::uuid, '30000000-0000-0000-0000-000000000108'::uuid, NULL::uuid,
             4, 6, 'حديد ومواسير صناعية — موقوفة لمراجعة مطابقة الوثائق', 180::numeric, false),

            -- Expired bidding cycle (for historical bid & cycle view)
            ('HML-DEMO-016', '30000000-0000-0000-0000-000000000016', '31000000-0000-0000-0000-000000000016',
             'Published', 'BiddingExpired', 'OpenBidding', 'YER', 140000.00::numeric, true,
             '50000000-0000-0000-0000-000000000004'::uuid, '60000000-0000-0000-0000-000000000001'::uuid, '61000000-0000-0000-0000-000000000004'::uuid, NULL::uuid,
             3500.00::numeric, 10.0::numeric,
             '30000000-0000-0000-0000-000000000107'::uuid, NULL::uuid, '30000000-0000-0000-0000-000000000110'::uuid, NULL::uuid,
             -2, -1, 'منتجات زراعية محلية — دورة مزايدة منتهية (أرشيف)', 110::numeric, false)
        ) AS t(
            pub_num, load_id, cycle_id, load_status, cycle_status, pricing_mode, currency, price, is_neg,
            cargo_cat_id, truck_id, body_id, trailer_id, weight_kg, vol_cbm,
            orig_city_id, orig_hub_id, dest_city_id, dest_hub_id,
            pickup_days, bid_days, item_desc, qty, is_private_pin
        )
    LOOP
        IF EXISTS (SELECT 1 FROM transport_requests.loads WHERE load_id = v_item_rec.load_id::uuid) THEN
            CONTINUE;
        END IF;

        -- Resolve Origin (Verified Hub or City)
        v_orig_city := NULL; v_orig_hub := NULL;
        IF v_item_rec.orig_hub_id IS NOT NULL THEN
            SELECT h.hub_id, h.name_ar, h.name_en, h.hub_kind, h.region_id, h.center_latitude, h.center_longitude,
                   r.name_ar AS reg_ar, r.name_en AS reg_en, c.country_id, c.name_ar AS ctr_ar, c.name_en AS ctr_en
              INTO v_orig_hub
            FROM administration.logistics_hubs h
            JOIN administration.regions r ON r.region_id = h.region_id
            JOIN administration.countries c ON c.country_id = r.country_id
            WHERE h.hub_id = v_item_rec.orig_hub_id;

            v_orig_reg_id := v_orig_hub.region_id;
            v_orig_reg_ar := v_orig_hub.reg_ar;
            v_orig_reg_en := v_orig_hub.reg_en;
            v_country_id  := v_orig_hub.country_id;
            v_country_ar  := v_orig_hub.ctr_ar;
            v_country_en  := v_orig_hub.ctr_en;
            v_orig_lat    := v_orig_hub.center_latitude;
            v_orig_lng    := v_orig_hub.center_longitude;

            v_orig_json := jsonb_build_object(
                'locationType', 'Pickup',
                'sequenceOrder', 1,
                'countryId', v_country_id,
                'countryNameAr', v_country_ar,
                'countryNameEn', v_country_en,
                'regionId', v_orig_reg_id,
                'regionNameAr', v_orig_reg_ar,
                'regionNameEn', v_orig_reg_en,
                'cityId', NULL,
                'cityNameAr', NULL,
                'cityNameEn', NULL,
                'logisticsHubId', v_orig_hub.hub_id,
                'hubNameAr', v_orig_hub.name_ar,
                'hubNameEn', v_orig_hub.name_en,
                'hubKind', v_orig_hub.hub_kind,
                'districtId', NULL,
                'districtNameAr', NULL,
                'districtNameEn', NULL,
                'customCityName', NULL,
                'customDistrictName', NULL,
                'publicDisplayNameAr', v_orig_hub.name_ar,
                'publicDisplayNameEn', v_orig_hub.name_en
            );
        ELSE
            SELECT ci.city_id, ci.name_ar, ci.name_en, ci.region_id, ci.center_latitude, ci.center_longitude,
                   r.name_ar AS reg_ar, r.name_en AS reg_en, c.country_id, c.name_ar AS ctr_ar, c.name_en AS ctr_en
              INTO v_orig_city
            FROM administration.cities ci
            JOIN administration.regions r ON r.region_id = ci.region_id
            JOIN administration.countries c ON c.country_id = r.country_id
            WHERE ci.city_id = v_item_rec.orig_city_id;

            v_orig_reg_id := v_orig_city.region_id;
            v_orig_reg_ar := v_orig_city.reg_ar;
            v_orig_reg_en := v_orig_city.reg_en;
            v_country_id  := v_orig_city.country_id;
            v_country_ar  := v_orig_city.ctr_ar;
            v_country_en  := v_orig_city.ctr_en;
            v_orig_lat    := v_orig_city.center_latitude;
            v_orig_lng    := v_orig_city.center_longitude;

            v_orig_json := jsonb_build_object(
                'locationType', 'Pickup',
                'sequenceOrder', 1,
                'countryId', v_country_id,
                'countryNameAr', v_country_ar,
                'countryNameEn', v_country_en,
                'regionId', v_orig_reg_id,
                'regionNameAr', v_orig_reg_ar,
                'regionNameEn', v_orig_reg_en,
                'cityId', v_orig_city.city_id,
                'cityNameAr', v_orig_city.name_ar,
                'cityNameEn', v_orig_city.name_en,
                'logisticsHubId', NULL,
                'hubNameAr', NULL,
                'hubNameEn', NULL,
                'hubKind', NULL,
                'districtId', NULL,
                'districtNameAr', NULL,
                'districtNameEn', NULL,
                'customCityName', NULL,
                'customDistrictName', NULL,
                'publicDisplayNameAr', v_orig_city.name_ar,
                'publicDisplayNameEn', v_orig_city.name_en
            );
        END IF;

        -- Resolve Destination (Verified City)
        SELECT ci.city_id, ci.name_ar, ci.name_en, ci.region_id, ci.center_latitude, ci.center_longitude,
               r.name_ar AS reg_ar, r.name_en AS reg_en, c.country_id, c.name_ar AS ctr_ar, c.name_en AS ctr_en
          INTO v_dest_city
        FROM administration.cities ci
        JOIN administration.regions r ON r.region_id = ci.region_id
        JOIN administration.countries c ON c.country_id = r.country_id
        WHERE ci.city_id = v_item_rec.dest_city_id;

        v_dest_reg_id := v_dest_city.region_id;
        v_dest_reg_ar := v_dest_city.reg_ar;
        v_dest_reg_en := v_dest_city.reg_en;
        v_dest_lat    := v_dest_city.center_latitude;
        v_dest_lng    := v_dest_city.center_longitude;

        v_dest_json := jsonb_build_object(
            'locationType', 'Dropoff',
            'sequenceOrder', 2,
            'countryId', v_dest_city.country_id,
            'countryNameAr', v_dest_city.ctr_ar,
            'countryNameEn', v_dest_city.ctr_en,
            'regionId', v_dest_reg_id,
            'regionNameAr', v_dest_reg_ar,
            'regionNameEn', v_dest_reg_en,
            'cityId', v_dest_city.city_id,
            'cityNameAr', v_dest_city.name_ar,
            'cityNameEn', v_dest_city.name_en,
            'logisticsHubId', NULL,
            'hubNameAr', NULL,
            'hubNameEn', NULL,
            'hubKind', NULL,
            'districtId', NULL,
            'districtNameAr', NULL,
            'districtNameEn', NULL,
            'customCityName', NULL,
            'customDistrictName', NULL,
            'publicDisplayNameAr', v_dest_city.name_ar,
            'publicDisplayNameEn', v_dest_city.name_en
        );

        -- Public centroid-to-centroid straight distance (never private ExactPin distance)
        v_pub_dist_km := round(
            (ST_Distance(
                ST_SetSRID(ST_MakePoint(v_orig_lng::double precision, v_orig_lat::double precision), 4326)::geography,
                ST_SetSRID(ST_MakePoint(v_dest_lng::double precision, v_dest_lat::double precision), 4326)::geography
            ) / 1000.0)::numeric,
            2
        );

        v_pickup_start := now() + make_interval(days => v_item_rec.pickup_days);
        v_pickup_end   := v_pickup_start + interval '12 hours';
        v_delivery_dl  := v_pickup_end + interval '2 days';
        v_bid_dl       := CASE
            WHEN v_item_rec.pricing_mode = 'OpenBidding' THEN now() + make_interval(days => v_item_rec.bid_days)
            ELSE NULL
        END;
        v_closed_at    := CASE
            WHEN v_item_rec.cycle_status NOT IN ('Published', 'Suspended') THEN now() - interval '6 hours'
            ELSE NULL
        END;
        v_susp_at      := CASE
            WHEN v_item_rec.cycle_status = 'Suspended' THEN now() - interval '4 hours'
            ELSE NULL
        END;

        -- Private ExactPin proof on HML-DEMO-013 (offset from Sana'a center; hidden in public search index!)
        IF v_item_rec.is_private_pin THEN
            v_pin_lat  := 15.384210;
            v_pin_lng  := 44.219850;
            v_pin_prec := 'ExactPin';
            v_pin_fac  := 'مستودع الشركة الخاص — بوابة رقم 4 (سري)';
            v_pin_addr := 'شارع الستين الشمالي — خلف المخزن المركزي، صنعاء';
        ELSE
            v_pin_lat  := v_orig_lat;
            v_pin_lng  := v_orig_lng;
            v_pin_prec := 'CityCenterApprox';
            v_pin_fac  := NULL;
            v_pin_addr := NULL;
        END IF;

        -- Insert load
        INSERT INTO transport_requests.loads (
            load_id, public_load_number, owner_account_id, load_source, booking_model,
            load_status, draft_version, first_published_at_utc,
            primary_cargo_category_id, weight_input_mode, entered_weight_value,
            preferred_weight_unit_id, estimated_total_weight_kg, estimated_total_volume_cbm,
            pickup_window_start_utc, pickup_window_end_utc, delivery_deadline_utc,
            estimated_distance_km, truck_type_selection_mode, truck_type_id,
            body_type_id, trailer_type_id, requires_special_permit,
            is_negotiable, freight_price_amount, load_currency,
            handling_instructions, created_at_utc, updated_at_utc
        ) VALUES (
            v_item_rec.load_id::uuid, v_item_rec.pub_num, v_shipper_id, 'ShipperLoad', 'Spot',
            v_item_rec.load_status, 1, now() - interval '1 day',
            v_item_rec.cargo_cat_id, 'EstimatedTotalWeightAllowed', v_item_rec.weight_kg,
            v_kg_unit_id, v_item_rec.weight_kg, v_item_rec.vol_cbm,
            v_pickup_start, v_pickup_end, v_delivery_dl,
            v_pub_dist_km, 'Standard', v_item_rec.truck_id,
            v_item_rec.body_id, v_item_rec.trailer_id, false,
            v_item_rec.is_neg, v_item_rec.price, v_item_rec.currency,
            CASE WHEN v_item_rec.is_private_pin THEN 'يتطلب تأكيد استلام قبل الإفصاح عن بوابة المستودع الخاص' ELSE 'التحميل والتفريغ وفق الموعد المحدد' END,
            now() - interval '2 days', now() - interval '1 day'
        );

        -- Insert origin & destination locations
        v_orig_loc_id := gen_random_uuid();
        v_dest_loc_id := gen_random_uuid();

        INSERT INTO transport_requests.load_locations (
            load_location_id, load_id, location_type, sequence_order,
            region_id, city_id, logistics_hub_id,
            latitude, longitude, location_point, coordinate_precision,
            facility_name, address_line, window_start_utc, window_end_utc,
            contact_name, contact_phone
        ) VALUES
        (
            v_orig_loc_id, v_item_rec.load_id::uuid, 'Pickup', 1,
            v_orig_reg_id, v_item_rec.orig_city_id, v_item_rec.orig_hub_id,
            v_pin_lat, v_pin_lng,
            ST_SetSRID(ST_MakePoint(v_pin_lng::double precision, v_pin_lat::double precision), 4326)::geography,
            v_pin_prec, v_pin_fac, v_pin_addr, v_pickup_start, v_pickup_end,
            'مسؤول مستودع الشحن (سري)', '+967771000001'
        ),
        (
            v_dest_loc_id, v_item_rec.load_id::uuid, 'Dropoff', 2,
            v_dest_reg_id, v_item_rec.dest_city_id, NULL,
            v_dest_lat, v_dest_lng,
            ST_SetSRID(ST_MakePoint(v_dest_lng::double precision, v_dest_lat::double precision), 4326)::geography,
            'CityCenterApprox', NULL, NULL, v_delivery_dl - interval '12 hours', v_delivery_dl,
            'مسؤول الاستلام (سري)', '+967771000099'
        );

        -- Insert 1 demo item
        INSERT INTO transport_requests.load_items (
            load_item_id, load_id, item_order, pickup_location_id, dropoff_location_id,
            item_description, quantity, total_item_weight_kg, is_stackable
        ) VALUES (
            gen_random_uuid(), v_item_rec.load_id::uuid, 1, v_orig_loc_id, v_dest_loc_id,
            v_item_rec.item_desc, v_item_rec.qty, v_item_rec.weight_kg, true
        );

        -- Insert publishing cycle
        INSERT INTO marketplace.load_publishing_cycles (
            publishing_cycle_id, load_id, owner_account_id, published_by_actor_user_id,
            cycle_number, cycle_version, cycle_status,
            pricing_mode, audience, distribution_scope, current_distribution_phase,
            settings_version_snapshot, owner_commission_rate_snapshot, provider_commission_rate_snapshot,
            original_bidding_deadline_utc, bidding_deadline_utc, bidding_extension_count,
            published_at_utc, suspended_at_utc, suspended_by_actor_user_id, suspension_reason_code, suspension_notes,
            closed_at_utc, close_reason_code, close_notes
        ) VALUES (
            v_item_rec.cycle_id::uuid, v_item_rec.load_id::uuid, v_shipper_id, v_shipper_id,
            1, 1, v_item_rec.cycle_status,
            v_item_rec.pricing_mode, 'AllProviders', 'OpenMarketplaceOnly', 'OpenMarketplace',
            1, 0.0300, 0.0200,
            v_bid_dl, v_bid_dl, 0,
            now() - interval '1 day',
            v_susp_at,
            CASE WHEN v_item_rec.cycle_status = 'Suspended' THEN v_admin_id ELSE NULL END,
            CASE WHEN v_item_rec.cycle_status = 'Suspended' THEN 'DOC_REVIEW' ELSE NULL END,
            CASE WHEN v_item_rec.cycle_status = 'Suspended' THEN 'تعليق تجريبي للمراجعة الإدارية من لوحة العمليات' ELSE NULL END,
            v_closed_at,
            CASE WHEN v_item_rec.cycle_status = 'BiddingExpired' THEN 'DEADLINE_ELAPSED' ELSE NULL END,
            CASE WHEN v_item_rec.cycle_status = 'BiddingExpired' THEN 'انتهت مهلة تقديم العروض بدون ترسية' ELSE NULL END
        );

        -- Insert immutable publishing snapshot
        INSERT INTO marketplace.load_publishing_snapshots (
            publishing_cycle_id, load_id, public_load_number, load_source, booking_model,
            primary_cargo_category_id, estimated_total_weight_kg, estimated_total_volume_cbm,
            truck_type_selection_mode, truck_type_id, body_type_id, trailer_type_id,
            requires_special_permit, freight_price_amount, load_currency,
            origin_region_id, origin_city_id, origin_logistics_hub_id, origin_search_point,
            destination_region_id, destination_city_id,
            stop_count, pickup_window_start_utc, pickup_window_end_utc, delivery_deadline_utc,
            estimated_distance_km, snapshot_payload, created_at_utc
        ) VALUES (
            v_item_rec.cycle_id::uuid, v_item_rec.load_id::uuid, v_item_rec.pub_num, 'ShipperLoad', 'Spot',
            v_item_rec.cargo_cat_id, v_item_rec.weight_kg, v_item_rec.vol_cbm,
            'Standard', v_item_rec.truck_id, v_item_rec.body_id, v_item_rec.trailer_id,
            false, v_item_rec.price, v_item_rec.currency,
            v_orig_reg_id, v_item_rec.orig_city_id, v_item_rec.orig_hub_id,
            ST_SetSRID(ST_MakePoint(v_pin_lng::double precision, v_pin_lat::double precision), 4326)::geography,
            v_dest_reg_id, v_item_rec.dest_city_id,
            2, v_pickup_start, v_pickup_end, v_delivery_dl,
            v_pub_dist_km,
            jsonb_build_object(
                'version', 1,
                'publishedAtUtc', (now() - interval '1 day')::text,
                'origin', v_orig_json,
                'destination', v_dest_json,
                'stops', jsonb_build_array(v_orig_json, v_dest_json),
                'items', jsonb_build_array(
                    jsonb_build_object(
                        'itemOrder', 1,
                        'itemDescription', v_item_rec.item_desc,
                        'quantity', v_item_rec.qty,
                        'totalItemWeightKg', v_item_rec.weight_kg,
                        'isStackable', true
                    )
                ),
                'cargoPhotos', '[]'::jsonb
            ),
            now() - interval '1 day'
        );

        -- Insert privacy-safe public search index (ALWAYS verified catalog centroids only!)
        INSERT INTO marketplace.load_public_search_index (
            publishing_cycle_id,
            public_origin_search_point,
            public_origin_anchor_source,
            public_destination_anchor_source,
            public_estimated_distance_km,
            public_estimated_duration_minutes,
            created_at_utc
        ) VALUES (
            v_item_rec.cycle_id::uuid,
            ST_SetSRID(ST_MakePoint(v_orig_lng::double precision, v_orig_lat::double precision), 4326)::geography,
            CASE WHEN v_item_rec.orig_hub_id IS NOT NULL THEN 'VerifiedLogisticsHub' ELSE 'VerifiedCity' END,
            'VerifiedCity',
            v_pub_dist_km,
            NULL,
            now() - interval '1 day'
        )
        ON CONFLICT (publishing_cycle_id) DO NOTHING;
    END LOOP;
END $$;

-- =============================================================================
-- 4. Active Administrative Holds (for AdminWeb /operations/loads-marketplace)
-- =============================================================================
INSERT INTO marketplace.load_holds (
    hold_id, load_id, publishing_cycle_id, hold_category, reason_code, reason_notes,
    source_system, is_active, placed_by_actor_user_id, placed_by_role, placed_at_utc
)
VALUES
(
    '33000000-0000-0000-0000-000000000001'::uuid,
    '30000000-0000-0000-0000-000000000014'::uuid,
    '31000000-0000-0000-0000-000000000014'::uuid,
    'Operational',
    'PERMIT_VERIFICATION',
    'مراجعة تصريح نقل المواد الكيميائية السائلة قبل استئناف استقبال العروض',
    'Administration',
    true,
    '10000000-0000-0000-0000-000000000001'::uuid,
    'SuperAdmin',
    now() - interval '4 hours'
),
(
    '33000000-0000-0000-0000-000000000002'::uuid,
    '30000000-0000-0000-0000-000000000015'::uuid,
    '31000000-0000-0000-0000-000000000015'::uuid,
    'Compliance_CR',
    'DOCUMENT_MISMATCH',
    'التحقق من مطابقة السجل التجاري وشهادة الوزن للمواد الإنشائية',
    'Administration',
    true,
    '10000000-0000-0000-0000-000000000001'::uuid,
    'Admin',
    now() - interval '3 hours'
)
ON CONFLICT (hold_id) DO NOTHING;

-- =============================================================================
-- 5. 8 Realistic Partner Bids covering ALL history & active statuses
--    (proposed_vehicle_id MUST be NULL for TransportPartner per CHECK constraint)
-- =============================================================================
INSERT INTO marketplace.bids (
    bid_id, publishing_cycle_id, load_id, bidder_account_id, submitted_by_actor_user_id,
    bidder_type, submitted_in_phase, is_network_member_at_submission,
    bid_status, bid_version, offered_amount, load_currency,
    proposed_vehicle_id, proposed_truck_type_id, proposed_body_type_id, proposed_trailer_type_id,
    proposed_vehicle_summary, driver_notes,
    is_edited, last_revised_at_utc,
    withdrawn_at_utc, withdrawal_reason,
    decided_at_utc, decided_by_actor_user_id, moderation_reason,
    idempotency_key, created_at_utc, updated_at_utc
)
VALUES
-- 1) Pending + Edited (with revision history row below) on HML-DEMO-001
(
    '32000000-0000-0000-0000-000000000001'::uuid,
    '31000000-0000-0000-0000-000000000001'::uuid,
    '30000000-0000-0000-0000-000000000001'::uuid,
    '20000000-0000-0000-0000-000000000102'::uuid,
    '20000000-0000-0000-0000-000000000102'::uuid,
    'TransportPartner', 'OpenMarketplace', false,
    'Pending', 2, 430000.00, 'YER',
    NULL, '60000000-0000-0000-0000-000000000004'::uuid, '61000000-0000-0000-0000-000000000003'::uuid, '62000000-0000-0000-0000-000000000004'::uuid,
    'رأس تريلا مبرد حديث (أسطول الشركة)', 'جاهزون للتحميل صباح الغد مع ضمان سلسلة التبريد',
    true, now() - interval '6 hours',
    NULL, NULL,
    NULL, NULL, NULL,
    'dev-demo-bid-001', now() - interval '18 hours', now() - interval '6 hours'
),
-- 2) Pending on HML-DEMO-002 (Port of Hodeidah -> Sana'a)
(
    '32000000-0000-0000-0000-000000000002'::uuid,
    '31000000-0000-0000-0000-000000000002'::uuid,
    '30000000-0000-0000-0000-000000000002'::uuid,
    '20000000-0000-0000-0000-000000000102'::uuid,
    '20000000-0000-0000-0000-000000000102'::uuid,
    'TransportPartner', 'OpenMarketplace', false,
    'Pending', 1, 365000.00, 'YER',
    NULL, '60000000-0000-0000-0000-000000000003'::uuid, '61000000-0000-0000-0000-000000000001'::uuid, NULL,
    'شاحنة سكس مسطح متوفرة قرب ميناء الحديدة', 'السعر شامل التحميل من بوابة الميناء والتوصيل للمستودع',
    false, NULL,
    NULL, NULL,
    NULL, NULL, NULL,
    'dev-demo-bid-002', now() - interval '14 hours', now() - interval '14 hours'
),
-- 3) Pending on HML-DEMO-004 (Mukalla -> Aden)
(
    '32000000-0000-0000-0000-000000000003'::uuid,
    '31000000-0000-0000-0000-000000000004'::uuid,
    '30000000-0000-0000-0000-000000000004'::uuid,
    '20000000-0000-0000-0000-000000000102'::uuid,
    '20000000-0000-0000-0000-000000000102'::uuid,
    'TransportPartner', 'OpenMarketplace', false,
    'Pending', 1, 275000.00, 'YER',
    NULL, '60000000-0000-0000-0000-000000000002'::uuid, '61000000-0000-0000-0000-000000000002'::uuid, NULL,
    'لوري صندوق مغلق — خط المكلا عدن', 'إمكانية تتبع الرحلة والالتزام الكامل بموعد التسليم',
    false, NULL,
    NULL, NULL,
    NULL, NULL, NULL,
    'dev-demo-bid-003', now() - interval '10 hours', now() - interval '10 hours'
),
-- 4) Pending on suspended load HML-DEMO-014 (visible in AdminWeb moderation)
(
    '32000000-0000-0000-0000-000000000004'::uuid,
    '31000000-0000-0000-0000-000000000014'::uuid,
    '30000000-0000-0000-0000-000000000014'::uuid,
    '20000000-0000-0000-0000-000000000102'::uuid,
    '20000000-0000-0000-0000-000000000102'::uuid,
    'TransportPartner', 'OpenMarketplace', false,
    'Pending', 1, 340000.00, 'YER',
    NULL, '60000000-0000-0000-0000-000000000003'::uuid, '61000000-0000-0000-0000-000000000006'::uuid, NULL,
    'شاحنة سكس صهريج مرخصة لنقل السوائل', 'بانتظار استكمال مراجعة التصريح واستئناف الدورة',
    false, NULL,
    NULL, NULL,
    NULL, NULL, NULL,
    'dev-demo-bid-004', now() - interval '8 hours', now() - interval '8 hours'
),
-- 5) Withdrawn on HML-DEMO-005
(
    '32000000-0000-0000-0000-000000000005'::uuid,
    '31000000-0000-0000-0000-000000000005'::uuid,
    '30000000-0000-0000-0000-000000000005'::uuid,
    '20000000-0000-0000-0000-000000000102'::uuid,
    '20000000-0000-0000-0000-000000000102'::uuid,
    'TransportPartner', 'OpenMarketplace', false,
    'Withdrawn', 1, 170000.00, 'YER',
    NULL, '60000000-0000-0000-0000-000000000001'::uuid, '61000000-0000-0000-0000-000000000002'::uuid, NULL,
    'دينا صندوق مغلق', 'عرض أولي تم سحبه لاحقاً',
    false, NULL,
    now() - interval '5 hours', 'تغير جدول الشاحنة في مسار مأرب',
    NULL, NULL, NULL,
    'dev-demo-bid-005', now() - interval '16 hours', now() - interval '5 hours'
),
-- 6) Rejected on HML-DEMO-006 (SAR)
(
    '32000000-0000-0000-0000-000000000006'::uuid,
    '31000000-0000-0000-0000-000000000006'::uuid,
    '30000000-0000-0000-0000-000000000006'::uuid,
    '20000000-0000-0000-0000-000000000102'::uuid,
    '20000000-0000-0000-0000-000000000102'::uuid,
    'TransportPartner', 'OpenMarketplace', false,
    'Rejected', 1, 7200.00, 'SAR',
    NULL, '60000000-0000-0000-0000-000000000004'::uuid, '61000000-0000-0000-0000-000000000001'::uuid, '62000000-0000-0000-0000-000000000002'::uuid,
    'رأس تريلا مع مقطورة لوبد', 'السعر المقترح يشمل التأمين والمرافق',
    false, NULL,
    NULL, NULL,
    now() - interval '4 hours', '20000000-0000-0000-0000-000000000101'::uuid, NULL,
    'dev-demo-bid-006', now() - interval '20 hours', now() - interval '4 hours'
),
-- 7) DisqualifiedByAdmin on HML-DEMO-015
(
    '32000000-0000-0000-0000-000000000007'::uuid,
    '31000000-0000-0000-0000-000000000015'::uuid,
    '30000000-0000-0000-0000-000000000015'::uuid,
    '20000000-0000-0000-0000-000000000102'::uuid,
    '20000000-0000-0000-0000-000000000102'::uuid,
    'TransportPartner', 'OpenMarketplace', false,
    'DisqualifiedByAdmin', 1, 590000.00, 'YER',
    NULL, '60000000-0000-0000-0000-000000000004'::uuid, '61000000-0000-0000-0000-000000000001'::uuid, '62000000-0000-0000-0000-000000000001'::uuid,
    'رأس تريلا مسطح', 'ملاحظة: يمكن التواصل المباشر على...',
    false, NULL,
    NULL, NULL,
    now() - interval '2 hours', '10000000-0000-0000-0000-000000000001'::uuid, 'تم استبعاد العرض لمحاولة تضمين بيانات تواصل خارج المنصة',
    'dev-demo-bid-007', now() - interval '12 hours', now() - interval '2 hours'
),
-- 8) ExpiredOrClosed on HML-DEMO-016
(
    '32000000-0000-0000-0000-000000000008'::uuid,
    '31000000-0000-0000-0000-000000000016'::uuid,
    '30000000-0000-0000-0000-000000000016'::uuid,
    '20000000-0000-0000-0000-000000000102'::uuid,
    '20000000-0000-0000-0000-000000000102'::uuid,
    'TransportPartner', 'OpenMarketplace', false,
    'ExpiredOrClosed', 1, 135000.00, 'YER',
    NULL, '60000000-0000-0000-0000-000000000001'::uuid, '61000000-0000-0000-0000-000000000004'::uuid, NULL,
    'دينا جوانب', 'عرض ضمن دورة منتهية للأرشيف',
    false, NULL,
    NULL, NULL,
    now() - interval '6 hours', NULL, NULL,
    'dev-demo-bid-008', now() - interval '2 days', now() - interval '6 hours'
)
ON CONFLICT (bid_id) DO NOTHING;

-- Revision history row for edited bid #1 (455,000 -> 430,000 YER)
INSERT INTO marketplace.bid_revision_history (
    revision_id, bid_id, publishing_cycle_id, revision_number,
    previous_version, new_version, previous_amount, new_amount,
    changed_fields, previous_snapshot_json, new_snapshot_json,
    change_reason, revised_by_actor_user_id, revised_at_utc
)
VALUES (
    '32500000-0000-0000-0000-000000000001'::uuid,
    '32000000-0000-0000-0000-000000000001'::uuid,
    '31000000-0000-0000-0000-000000000001'::uuid,
    1,
    1, 2, 455000.00, 430000.00,
    ARRAY['offeredAmount'],
    jsonb_build_object('offeredAmount', 455000.00, 'currency', 'YER'),
    jsonb_build_object('offeredAmount', 430000.00, 'currency', 'YER'),
    'تخفيض السعر لتقديم عرض أكثر تنافسية',
    '20000000-0000-0000-0000-000000000102'::uuid,
    now() - interval '6 hours'
)
ON CONFLICT (revision_id) DO NOTHING;

COMMIT;
