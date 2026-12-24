-- ============================================================================
-- Hamoola Local Development Finance Seeder (Mustafa Scope — finance.* ONLY)
-- 1. Ensures Hamoula treasury platform_financial_accounts cover ALL 16 seeded
--    Yemeni banks, e-wallets, and remittance networks (1:1 System Ledger).
-- 2. Seeds realistic financial accounts for the dev Transport Partner
--    (+967 771000002 / 20000000-0000-0000-0000-000000000102): 3 Verified + 1 Pending.
-- 3. Posts an idempotent balanced double-entry opening balance (250,000 YER)
--    so payout fee/net preview and withdrawals can be tested immediately.
-- ============================================================================

BEGIN;

-- 1. Ensure System Ledger Accounts (1:1 Debit) for the remaining 14 providers
INSERT INTO finance.ledger_accounts (
    ledger_account_id,
    account_code,
    account_name,
    account_type,
    wallet_id,
    currency_code,
    normal_balance,
    account_status,
    created_by_actor_user_id
)
SELECT
    gen_random_uuid(),
    v.ledger_code,
    v.ledger_name,
    'System',
    NULL,
    'YER',
    'Debit',
    'Active',
    '10000000-0000-0000-0000-000000000001'::uuid
FROM (VALUES
    ('SYS:PLAT:JAWALI_WALLET:DEV03',      'Platform Account — Hamoola Treasury Jawali Wallet (YER)'),
    ('SYS:PLAT:ONE_CASH_WALLET:DEV04',    'Platform Account — Hamoola Treasury ONE Cash Wallet (YER)'),
    ('SYS:PLAT:FLOOSAK_WALLET:DEV05',     'Platform Account — Hamoola Treasury Floosak Wallet (YER)'),
    ('SYS:PLAT:CAC_BANK_MM:DEV06',        'Platform Account — Hamoola Treasury CAC Bank (YER)'),
    ('SYS:PLAT:TADHAMON_BANK:DEV07',      'Platform Account — Hamoola Treasury Tadhamon Bank (YER)'),
    ('SYS:PLAT:CASH_PAY_WALLET:DEV08',    'Platform Account — Hamoola Treasury Cash Pay Wallet (YER)'),
    ('SYS:PLAT:PYES_AL_AMAL:DEV09',       'Platform Account — Hamoola Treasury PYes Wallet (YER)'),
    ('SYS:PLAT:SABACASH_WALLET:DEV10',    'Platform Account — Hamoola Treasury SabaCash Wallet (YER)'),
    ('SYS:PLAT:SHAMIL_MONEY:DEV11',       'Platform Account — Hamoola Treasury Shamil Bank (YER)'),
    ('SYS:PLAT:AL_NAJM_EXPRESS:DEV12',    'Platform Account — Hamoola Treasury Al-Najm Express (YER)'),
    ('SYS:PLAT:AL_IMTIYAZ_EXPRESS:DEV13', 'Platform Account — Hamoola Treasury Al-Imtiyaz Express (YER)'),
    ('SYS:PLAT:KURAIMI_EXPRESS:DEV14',    'Platform Account — Hamoola Treasury Kuraimi Express (YER)'),
    ('SYS:PLAT:YEMEN_EXPRESS:DEV15',      'Platform Account — Hamoola Treasury Yemen Express (YER)'),
    ('SYS:PLAT:AL_HAZMI_EXPRESS:DEV16',   'Platform Account — Hamoola Treasury Al-Hazmi Express (YER)')
) AS v(ledger_code, ledger_name)
ON CONFLICT (account_code, currency_code) DO NOTHING;

-- 2. Seed remaining 14 Hamoula Treasury Platform Financial Accounts (total = 16/16)
INSERT INTO finance.platform_financial_accounts (
    platform_account_id,
    financial_provider_id,
    linked_ledger_account_id,
    currency_code,
    identifier_type,
    account_display_name_ar,
    account_display_name_en,
    account_holder_name,
    account_number_or_identifier,
    branch_or_routing_notes,
    is_allowed_for_topup,
    is_allowed_for_payout_source,
    daily_collection_limit,
    sort_order,
    is_active,
    managed_by_finance_admin_user_id
)
SELECT
    v.platform_account_id::uuid,
    p.provider_id,
    la.ledger_account_id,
    'YER',
    v.identifier_type,
    v.name_ar,
    v.name_en,
    'شركة حمولة للخدمات اللوجستية',
    v.identifier,
    v.notes,
    true,
    true,
    v.daily_limit,
    v.sort_order,
    true,
    '10000000-0000-0000-0000-000000000001'::uuid
FROM (VALUES
    ('91000000-0000-0000-0000-000000000003', 'JAWALI_WALLET',      'SYS:PLAT:JAWALI_WALLET:DEV03',      'WalletMobileNumber',  'محفظة خزينة حمولة — جوالي',       'Hamoola Treasury — Jawali Wallet',       '777100202', 'محفظة التحصيل الفوري والصرف',   20000000.0000, 3),
    ('91000000-0000-0000-0000-000000000004', 'ONE_CASH_WALLET',    'SYS:PLAT:ONE_CASH_WALLET:DEV04',    'WalletMobileNumber',  'محفظة خزينة حمولة — ون كاش',      'Hamoola Treasury — ONE Cash Wallet',     '777100203', 'محفظة التحصيل الفوري والصرف',   20000000.0000, 4),
    ('91000000-0000-0000-0000-000000000005', 'FLOOSAK_WALLET',     'SYS:PLAT:FLOOSAK_WALLET:DEV05',     'WalletMobileNumber',  'محفظة خزينة حمولة — فلوسك',       'Hamoola Treasury — Floosak Wallet',      '777100205', 'محفظة بنك اليمن والكويت',       20000000.0000, 5),
    ('91000000-0000-0000-0000-000000000006', 'CAC_BANK_MM',        'SYS:PLAT:CAC_BANK_MM:DEV06',        'BankAccountNumber',   'حساب خزينة حمولة — كاك بنك',      'Hamoola Treasury — CAC Bank',            '3002001006','فرع صنعاء الرئيسي',             50000000.0000, 6),
    ('91000000-0000-0000-0000-000000000007', 'TADHAMON_BANK',      'SYS:PLAT:TADHAMON_BANK:DEV07',      'BankAccountNumber',   'حساب خزينة حمولة — بنك التضامن',  'Hamoola Treasury — Tadhamon Bank',       '3002001007','فرع صنعاء الرئيسي',             50000000.0000, 7),
    ('91000000-0000-0000-0000-000000000008', 'CASH_PAY_WALLET',    'SYS:PLAT:CASH_PAY_WALLET:DEV08',    'WalletMobileNumber',  'محفظة خزينة حمولة — كاش باي',     'Hamoola Treasury — Cash Pay Wallet',     '777100208', 'محفظة التحصيل الفوري',          15000000.0000, 8),
    ('91000000-0000-0000-0000-000000000009', 'PYES_AL_AMAL',       'SYS:PLAT:PYES_AL_AMAL:DEV09',       'WalletMobileNumber',  'محفظة خزينة حمولة — بيس الأمل',   'Hamoola Treasury — PYes Wallet',         '777100209', 'محفظة بنك الأمل',               15000000.0000, 9),
    ('91000000-0000-0000-0000-000000000010', 'SABACASH_WALLET',    'SYS:PLAT:SABACASH_WALLET:DEV10',    'WalletMobileNumber',  'محفظة خزينة حمولة — سبأكاش',      'Hamoola Treasury — SabaCash Wallet',     '777100210', 'محفظة سبأكاش الرسمية',          15000000.0000, 10),
    ('91000000-0000-0000-0000-000000000011', 'SHAMIL_MONEY',       'SYS:PLAT:SHAMIL_MONEY:DEV11',       'BankAccountNumber',   'حساب خزينة حمولة — مصرف الشامل',  'Hamoola Treasury — Shamil Bank',         '3002001011','فرع صنعاء الرئيسي',             40000000.0000, 11),
    ('91000000-0000-0000-0000-000000000012', 'AL_NAJM_EXPRESS',    'SYS:PLAT:AL_NAJM_EXPRESS:DEV12',    'RemittanceRecipient', 'خزينة حمولة — شبكة النجم',        'Hamoola Treasury — Al-Najm Express',     '777100212', 'استلام وإرسال الحوالات',        30000000.0000, 12),
    ('91000000-0000-0000-0000-000000000013', 'AL_IMTIYAZ_EXPRESS', 'SYS:PLAT:AL_IMTIYAZ_EXPRESS:DEV13', 'RemittanceRecipient', 'خزينة حمولة — شبكة الامتياز',     'Hamoola Treasury — Al-Imtiyaz Express',  '777100213', 'استلام وإرسال الحوالات',        30000000.0000, 13),
    ('91000000-0000-0000-0000-000000000014', 'KURAIMI_EXPRESS',    'SYS:PLAT:KURAIMI_EXPRESS:DEV14',    'RemittanceRecipient', 'خزينة حمولة — الكريمي إكسبرس',    'Hamoola Treasury — Kuraimi Express',     '777100214', 'استلام وإرسال الحوالات',        30000000.0000, 14),
    ('91000000-0000-0000-0000-000000000015', 'YEMEN_EXPRESS',      'SYS:PLAT:YEMEN_EXPRESS:DEV15',      'RemittanceRecipient', 'خزينة حمولة — يمن إكسبرس',        'Hamoola Treasury — Yemen Express',       '777100215', 'استلام وإرسال الحوالات',        30000000.0000, 15),
    ('91000000-0000-0000-0000-000000000016', 'AL_HAZMI_EXPRESS',   'SYS:PLAT:AL_HAZMI_EXPRESS:DEV16',   'RemittanceRecipient', 'خزينة حمولة — شبكة الحزمي',       'Hamoola Treasury — Al-Hazmi Express',    '777100216', 'استلام وإرسال الحوالات',        30000000.0000, 16)
) AS v(platform_account_id, provider_code, ledger_code, identifier_type, name_ar, name_en, identifier, notes, daily_limit, sort_order)
JOIN finance.financial_providers p ON p.provider_code = v.provider_code
JOIN finance.ledger_accounts la ON la.account_code = v.ledger_code AND la.currency_code = 'YER'
ON CONFLICT DO NOTHING;

-- 3. Seed realistic financial accounts for dev Transport Partner (+967 771000002)
INSERT INTO finance.user_financial_accounts (
    user_financial_account_id,
    owner_account_id,
    financial_provider_id,
    currency_code,
    identifier_type,
    account_alias_name,
    account_holder_name,
    account_number_or_identifier,
    supports_topup,
    supports_payout,
    is_default_for_topup,
    is_default_for_payout,
    verification_status,
    verified_at_utc,
    verified_by_finance_admin_user_id,
    is_active
)
SELECT
    v.id::uuid,
    '20000000-0000-0000-0000-000000000102'::uuid,
    p.provider_id,
    'YER',
    v.identifier_type,
    v.alias_name,
    'سالم عبدالله حسين اليافعي',
    v.identifier,
    v.supports_topup,
    v.supports_payout,
    v.default_topup,
    v.default_payout,
    v.ver_status,
    CASE WHEN v.ver_status = 'Verified' THEN now() ELSE NULL END,
    CASE WHEN v.ver_status = 'Verified' THEN '10000000-0000-0000-0000-000000000001'::uuid ELSE NULL END,
    true
FROM (VALUES
    ('92000000-0000-0000-0000-000000000101', 'AL_KURAIMI_BANK', 'BankAccountNumber',   'حساب الشركة الرئيسي',      '302771002', true,  true,  true,  true,  'Verified'),
    ('92000000-0000-0000-0000-000000000102', 'JAIB_WALLET',     'WalletMobileNumber',  'محفظة جيب للعمليات',       '771000002', true,  true,  false, false, 'Verified'),
    ('92000000-0000-0000-0000-000000000103', 'AL_NAJM_EXPRESS', 'RemittanceRecipient', 'استلام حوالات النجم',      '771000002', false, true,  false, false, 'Verified'),
    ('92000000-0000-0000-0000-000000000104', 'JAWALI_WALLET',   'WalletMobileNumber',  'محفظة جوالي الاحتياطية',   '771000022', true,  true,  false, false, 'PendingVerification')
) AS v(id, provider_code, identifier_type, alias_name, identifier, supports_topup, supports_payout, default_topup, default_payout, ver_status)
JOIN finance.financial_providers p ON p.provider_code = v.provider_code
ON CONFLICT DO NOTHING;

-- 4. Idempotent balanced opening balance (250,000 YER) for dev Transport Partner
DO $$
DECLARE
    v_owner_id      uuid := '20000000-0000-0000-0000-000000000102'::uuid;
    v_admin_id      uuid := '10000000-0000-0000-0000-000000000001'::uuid;
    v_wallet_id     uuid;
    v_wallet_la_id  uuid;
    v_offset_la_id  uuid;
    v_commit_id     uuid;
    v_seq           bigint;
    v_amount        numeric(20,4) := 250000.0000;
BEGIN
    IF EXISTS (
        SELECT 1 FROM finance.ledger_commits
        WHERE idempotency_scope = 'DevSeed'
          AND idempotency_key = 'dev-partner-opening-yer-2026'
    ) THEN
        RETURN;
    END IF;

    INSERT INTO finance.wallets (
        wallet_id, owner_account_id, currency_code, available_balance, held_balance, wallet_status
    ) VALUES (
        gen_random_uuid(), v_owner_id, 'YER', 0, 0, 'Active'
    )
    ON CONFLICT (owner_account_id, currency_code) DO NOTHING;

    SELECT wallet_id INTO v_wallet_id
    FROM finance.wallets
    WHERE owner_account_id = v_owner_id AND currency_code = 'YER';

    SELECT ledger_account_id INTO v_wallet_la_id
    FROM finance.ledger_accounts
    WHERE wallet_id = v_wallet_id;

    IF v_wallet_la_id IS NULL THEN
        v_wallet_la_id := gen_random_uuid();
        INSERT INTO finance.ledger_accounts (
            ledger_account_id, account_code, account_name, account_type, wallet_id,
            currency_code, normal_balance, account_status, created_by_actor_user_id
        ) VALUES (
            v_wallet_la_id,
            'WAL:' || upper(replace(v_wallet_id::text, '-', '')),
            'Wallet Ledger Account (' || v_owner_id::text || ')',
            'Wallet',
            v_wallet_id,
            'YER',
            'Credit',
            'Active',
            v_admin_id
        );
    END IF;

    INSERT INTO finance.ledger_accounts (
        ledger_account_id, account_code, account_name, account_type, wallet_id,
        currency_code, normal_balance, account_status, created_by_actor_user_id
    ) VALUES (
        gen_random_uuid(),
        'SYS:ADJUSTMENT_OFFSET',
        'System Adjustment Offset (YER)',
        'System',
        NULL,
        'YER',
        'Debit',
        'Active',
        v_admin_id
    )
    ON CONFLICT (account_code, currency_code) DO NOTHING;

    SELECT ledger_account_id INTO v_offset_la_id
    FROM finance.ledger_accounts
    WHERE account_code = 'SYS:ADJUSTMENT_OFFSET' AND currency_code = 'YER';

    v_seq := nextval('finance.seq_ledger_sequence');
    v_commit_id := gen_random_uuid();

    INSERT INTO finance.ledger_commits (
        ledger_commit_id, commit_reference, idempotency_scope, idempotency_key,
        request_hash, request_hash_version, source_operation_type, source_operation_id,
        commit_type, currency_code, total_debit_amount, total_credit_amount,
        commit_status, posted_sequence, created_by_actor_user_id, notes
    ) VALUES (
        v_commit_id,
        'DEV-OPEN-PARTNER-YER',
        'DevSeed',
        'dev-partner-opening-yer-2026',
        sha256(convert_to('dev-partner-opening-yer-2026:250000', 'UTF8')),
        1,
        'DevOpeningBalance',
        v_wallet_id,
        'Adjustment',
        'YER',
        v_amount,
        v_amount,
        'Posted',
        v_seq,
        v_admin_id,
        'رصيد افتتاحي تجريبي لاختبار السحب ومعاينة الرسوم'
    );

    INSERT INTO finance.ledger_entries (
        ledger_entry_id, ledger_commit_id, line_number, ledger_account_id, wallet_id,
        balance_bucket, entry_side, amount, currency_code, ledger_sequence, entry_memo
    ) VALUES
        (gen_random_uuid(), v_commit_id, 1, v_offset_la_id, NULL, 'NotApplicable', 'Debit', v_amount, 'YER', v_seq, 'Dev opening balance offset'),
        (gen_random_uuid(), v_commit_id, 2, v_wallet_la_id, v_wallet_id, 'Available', 'Credit', v_amount, 'YER', v_seq, 'Dev opening balance credit');

    UPDATE finance.wallets
    SET available_balance = available_balance + v_amount,
        last_applied_ledger_sequence = v_seq,
        balance_updated_at_utc = now(),
        updated_at_utc = now(),
        concurrency_version = concurrency_version + 1
    WHERE wallet_id = v_wallet_id;
END $$;

-- 5. Seed SAR & USD Hamoula Treasury Accounts (1:1 System Ledger) for Top 3 Flagship Channels
--    (AL_KURAIMI_BANK, JAIB_WALLET, JAWALI_WALLET) — demonstrates multi-currency slots alongside
--    empty "+ Add SAR/USD Account" slots on the remaining 11 multi-currency providers.
INSERT INTO finance.ledger_accounts (
    ledger_account_id,
    account_code,
    account_name,
    account_type,
    wallet_id,
    currency_code,
    normal_balance,
    account_status,
    created_by_actor_user_id
)
SELECT
    gen_random_uuid(),
    v.ledger_code,
    v.ledger_name,
    'System',
    NULL,
    v.currency_code,
    'Debit',
    'Active',
    '10000000-0000-0000-0000-000000000001'::uuid
FROM (VALUES
    ('SYS:PLAT:AL_KURAIMI_BANK:DEV01_SAR', 'Platform Account — Hamoola Treasury Kuraimi Bank (SAR)',  'SAR'),
    ('SYS:PLAT:AL_KURAIMI_BANK:DEV01_USD', 'Platform Account — Hamoola Treasury Kuraimi Bank (USD)',  'USD'),
    ('SYS:PLAT:JAIB_WALLET:DEV02_SAR',     'Platform Account — Hamoola Treasury Jaib Wallet (SAR)',   'SAR'),
    ('SYS:PLAT:JAIB_WALLET:DEV02_USD',     'Platform Account — Hamoola Treasury Jaib Wallet (USD)',   'USD'),
    ('SYS:PLAT:JAWALI_WALLET:DEV03_SAR',   'Platform Account — Hamoola Treasury Jawali Wallet (SAR)', 'SAR'),
    ('SYS:PLAT:JAWALI_WALLET:DEV03_USD',   'Platform Account — Hamoola Treasury Jawali Wallet (USD)', 'USD')
) AS v(ledger_code, ledger_name, currency_code)
ON CONFLICT (account_code, currency_code) DO NOTHING;

INSERT INTO finance.platform_financial_accounts (
    platform_account_id,
    financial_provider_id,
    linked_ledger_account_id,
    currency_code,
    identifier_type,
    account_display_name_ar,
    account_display_name_en,
    account_holder_name,
    account_number_or_identifier,
    branch_or_routing_notes,
    is_allowed_for_topup,
    is_allowed_for_payout_source,
    daily_collection_limit,
    sort_order,
    is_active,
    managed_by_finance_admin_user_id
)
SELECT
    v.platform_account_id::uuid,
    p.provider_id,
    la.ledger_account_id,
    v.currency_code,
    v.identifier_type,
    v.name_ar,
    v.name_en,
    'شركة حمولة للخدمات اللوجستية',
    v.identifier,
    v.notes,
    true,
    true,
    v.daily_limit,
    v.sort_order,
    true,
    '10000000-0000-0000-0000-000000000001'::uuid
FROM (VALUES
    ('91000000-0000-0000-0000-000000000101', 'AL_KURAIMI_BANK', 'SYS:PLAT:AL_KURAIMI_BANK:DEV01_SAR', 'SAR', 'BankAccountNumber',  'حساب خزينة حمولة — بنك الكريمي (ريال سعودي)', 'Hamoola Treasury — Kuraimi Bank (SAR)',  '3001234568', 'حساب التحصيل بالريال السعودي',  200000.0000, 17),
    ('91000000-0000-0000-0000-000000000102', 'AL_KURAIMI_BANK', 'SYS:PLAT:AL_KURAIMI_BANK:DEV01_USD', 'USD', 'BankAccountNumber',  'حساب خزينة حمولة — بنك الكريمي (دولار أمريكي)','Hamoola Treasury — Kuraimi Bank (USD)',  '3001234569', 'حساب التحصيل بالدولار الأمريكي', 50000.0000, 18),
    ('91000000-0000-0000-0000-000000000103', 'JAIB_WALLET',     'SYS:PLAT:JAIB_WALLET:DEV02_SAR',     'SAR', 'WalletMobileNumber', 'محفظة خزينة حمولة — جيب (ريال سعودي)',         'Hamoola Treasury — Jaib Wallet (SAR)',   '777100201',  'محفظة التحصيل بالريال السعودي',  100000.0000, 19),
    ('91000000-0000-0000-0000-000000000104', 'JAIB_WALLET',     'SYS:PLAT:JAIB_WALLET:DEV02_USD',     'USD', 'WalletMobileNumber', 'محفظة خزينة حمولة — جيب (دولار أمريكي)',        'Hamoola Treasury — Jaib Wallet (USD)',   '777100204',  'محفظة التحصيل بالدولار الأمريكي', 25000.0000, 20),
    ('91000000-0000-0000-0000-000000000105', 'JAWALI_WALLET',   'SYS:PLAT:JAWALI_WALLET:DEV03_SAR',   'SAR', 'WalletMobileNumber', 'محفظة خزينة حمولة — جوالي (ريال سعودي)',       'Hamoola Treasury — Jawali Wallet (SAR)', '777100206',  'محفظة التحصيل بالريال السعودي',  100000.0000, 21),
    ('91000000-0000-0000-0000-000000000106', 'JAWALI_WALLET',   'SYS:PLAT:JAWALI_WALLET:DEV03_USD',   'USD', 'WalletMobileNumber', 'محفظة خزينة حمولة — جوالي (دولار أمريكي)',      'Hamoola Treasury — Jawali Wallet (USD)', '777100207',  'محفظة التحصيل بالدولار الأمريكي', 25000.0000, 22)
) AS v(platform_account_id, provider_code, ledger_code, currency_code, identifier_type, name_ar, name_en, identifier, notes, daily_limit, sort_order)
JOIN finance.financial_providers p ON p.provider_code = v.provider_code
JOIN finance.ledger_accounts la ON la.account_code = v.ledger_code AND la.currency_code = v.currency_code
ON CONFLICT DO NOTHING;

COMMIT;
