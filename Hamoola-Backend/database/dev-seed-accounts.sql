-- =============================================================================
-- Hamoola Local Development Account Seeder (DEV ONLY â€” NEVER RUN IN PRODUCTION)
-- Idempotent seed for testing AdminWeb (:5173), ShipperWeb (:5174), and PartnerWeb (:5175).
-- Default password for all local dev accounts: Hamoola@2026
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

BEGIN;

SET LOCAL hamoola.allow_root_bootstrap = 'on';

-- 1. AdminWeb SuperAdmin (admin@hamoula.com / Hamoola@2026)
INSERT INTO staff.employees (
    id,
    employee_code,
    full_name_ar,
    full_name_en,
    department_code,
    employment_status,
    email,
    password_hash,
    is_system_protected
)
VALUES (
    '10000000-0000-0000-0000-000000000001'::uuid,
    'EMP-0001',
    'Ù…Ø¯ÙŠØ± Ø§Ù„Ù†Ø¸Ø§Ù… Ø§Ù„Ø¹Ø§Ù…',
    'Hamoola Super Admin',
    'EXECUTIVE',
    'ACTIVE',
    'admin@hamoula.com',
    crypt('Hamoola@2026', gen_salt('bf', 12)),
    true
)
ON CONFLICT (email) DO NOTHING;

INSERT INTO staff.employee_roles (
    id,
    staff_id,
    role_code,
    assignment_status
)
SELECT
    '10000000-0000-0000-0000-000000000101'::uuid,
    e.id,
    'SUPER_ADMIN',
    'ACTIVE'
FROM staff.employees e
WHERE e.email = 'admin@hamoula.com'
  AND NOT EXISTS (
      SELECT 1 FROM staff.employee_roles r
      WHERE r.staff_id = e.id AND r.role_code = 'SUPER_ADMIN' AND r.assignment_status = 'ACTIVE'
  );

-- 2. AdminWeb Operations Admin (ops@hamoula.com / Hamoola@2026)
INSERT INTO staff.employees (
    id,
    employee_code,
    full_name_ar,
    full_name_en,
    department_code,
    employment_status,
    created_by_staff_id,
    email,
    password_hash,
    is_system_protected
)
SELECT
    '10000000-0000-0000-0000-000000000002'::uuid,
    'EMP-0002',
    'Ù…Ø´Ø±Ù Ø§Ù„Ø¹Ù…Ù„ÙŠØ§Øª Ø§Ù„Ø¥Ø¯Ø§Ø±ÙŠ',
    'Hamoola Operations Admin',
    'EXECUTIVE',
    'ACTIVE',
    root.id,
    'ops@hamoula.com',
    crypt('Hamoola@2026', gen_salt('bf', 12)),
    false
FROM staff.employees root
WHERE root.email = 'admin@hamoula.com'
ON CONFLICT (email) DO NOTHING;

INSERT INTO staff.employee_roles (
    id,
    staff_id,
    role_code,
    assignment_status,
    assigned_by_staff_id
)
SELECT
    '10000000-0000-0000-0000-000000000102'::uuid,
    e.id,
    'ADMIN',
    'ACTIVE',
    root.id
FROM staff.employees e
JOIN staff.employees root ON root.email = 'admin@hamoula.com'
WHERE e.email = 'ops@hamoula.com'
  AND NOT EXISTS (
      SELECT 1 FROM staff.employee_roles r
      WHERE r.staff_id = e.id AND r.role_code = 'ADMIN' AND r.assignment_status = 'ACTIVE'
  );

-- 3. ShipperWeb Verified Business Shipper (+967 771000001 / Hamoola@2026)
INSERT INTO identity.users (
    id,
    country_code,
    phone_number,
    password_hash,
    is_phone_verified,
    global_status,
    preferred_language,
    email,
    primary_role,
    first_name,
    second_name,
    third_name,
    last_name,
    customer_code
)
VALUES (
    '20000000-0000-0000-0000-000000000001'::uuid,
    '+967',
    '771000001',
    'AQAAAAIAAYagAAAAELaAfJWVO8Mg/6JgdzCzaaaMmS9k9O1J49m+RNV1LceHRFEMd2laX2uWQe7e/CXvbw==',
    true,
    'ACTIVE',
    'ar',
    'shipper@hamoula.com',
    'SHIPPER',
    'Ø£Ø­Ù…Ø¯',
    'Ù…Ø­Ù…Ø¯',
    'Ø¹Ù„ÙŠ',
    'Ø§Ù„Ø´Ø±Ø¹Ø¨ÙŠ',
    'HML-CUS-00001'
)
ON CONFLICT DO NOTHING;

INSERT INTO identity.user_portal_accounts (
    id,
    user_id,
    portal_code,
    account_type,
    verification_status,
    account_status,
    verified_at
)
SELECT
    '20000000-0000-0000-0000-000000000101'::uuid,
    u.id,
    'SHIPPER_WEB',
    'SHIPPER_BUSINESS',
    'VERIFIED',
    'ACTIVE',
    now()
FROM identity.users u
WHERE u.country_code = '+967' AND u.phone_number = '771000001'
  AND NOT EXISTS (
      SELECT 1 FROM identity.user_portal_accounts a
      WHERE a.user_id = u.id AND a.portal_code = 'SHIPPER_WEB'
  );

-- 4. PartnerWeb Verified Transport Partner (+967 771000002 / Hamoola@2026)
INSERT INTO identity.users (
    id,
    country_code,
    phone_number,
    password_hash,
    is_phone_verified,
    global_status,
    preferred_language,
    email,
    primary_role,
    first_name,
    second_name,
    third_name,
    last_name,
    customer_code
)
VALUES (
    '20000000-0000-0000-0000-000000000002'::uuid,
    '+967',
    '771000002',
    'AQAAAAIAAYagAAAAELaAfJWVO8Mg/6JgdzCzaaaMmS9k9O1J49m+RNV1LceHRFEMd2laX2uWQe7e/CXvbw==',
    true,
    'ACTIVE',
    'ar',
    'partner@hamoula.com',
    'PARTNER',
    'Ø³Ø§Ù„Ù…',
    'Ø¹Ø¨Ø¯Ø§Ù„Ù„Ù‡',
    'Ø­Ø³ÙŠÙ†',
    'Ø§Ù„ÙŠØ§ÙØ¹ÙŠ',
    'HML-CUS-00002'
)
ON CONFLICT DO NOTHING;

INSERT INTO identity.user_portal_accounts (
    id,
    user_id,
    portal_code,
    account_type,
    verification_status,
    account_status,
    verified_at
)
SELECT
    '20000000-0000-0000-0000-000000000102'::uuid,
    u.id,
    'PARTNER_WEB',
    'TRANSPORT_PARTNER',
    'VERIFIED',
    'ACTIVE',
    now()
FROM identity.users u
WHERE u.country_code = '+967' AND u.phone_number = '771000002'
  AND NOT EXISTS (
      SELECT 1 FROM identity.user_portal_accounts a
      WHERE a.user_id = u.id AND a.portal_code = 'PARTNER_WEB'
  );

-- 5. Dev Platform Treasury Receiving & Disbursement Accounts (Al-Kuraimi YER & Jaib YER)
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
VALUES
(
    '90000000-0000-0000-0000-000000000001'::uuid,
    'SYS:PLAT:AL_KURAIMI_BANK:DEV01',
    'Platform Account — Hamoola Treasury Al-Kuraimi (YER)',
    'System',
    NULL,
    'YER',
    'Debit',
    'Active',
    '10000000-0000-0000-0000-000000000001'::uuid
),
(
    '90000000-0000-0000-0000-000000000002'::uuid,
    'SYS:PLAT:JAIB_WALLET:DEV02',
    'Platform Account — Hamoola Treasury Jaib Wallet (YER)',
    'System',
    NULL,
    'YER',
    'Debit',
    'Active',
    '10000000-0000-0000-0000-000000000001'::uuid
)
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
    '91000000-0000-0000-0000-000000000001'::uuid,
    p.provider_id,
    la.ledger_account_id,
    'YER',
    'BankAccountNumber',
    'حساب خزينة حمولة — بنك الكريمي (ريال يمني)',
    'Hamoola Treasury — Al-Kuraimi Bank (YER)',
    'شركة حمولة للخدمات اللوجستية',
    '3001234567',
    'فرع صنعاء الرئيسي — تحصيل وصرف',
    true,
    true,
    50000000.0000,
    1,
    true,
    '10000000-0000-0000-0000-000000000001'::uuid
FROM finance.financial_providers p
JOIN finance.ledger_accounts la ON la.account_code = 'SYS:PLAT:AL_KURAIMI_BANK:DEV01' AND la.currency_code = 'YER'
WHERE p.provider_code = 'AL_KURAIMI_BANK'
ON CONFLICT DO NOTHING;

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
    '91000000-0000-0000-0000-000000000002'::uuid,
    p.provider_id,
    la.ledger_account_id,
    'YER',
    'WalletMobileNumber',
    'محفظة خزينة حمولة — جيب (ريال يمني)',
    'Hamoola Treasury — Jaib Wallet (YER)',
    'شركة حمولة للخدمات اللوجستية',
    '777100200',
    'محفظة التحصيل الفوري والصرف',
    true,
    true,
    20000000.0000,
    2,
    true,
    '10000000-0000-0000-0000-000000000001'::uuid
FROM finance.financial_providers p
JOIN finance.ledger_accounts la ON la.account_code = 'SYS:PLAT:JAIB_WALLET:DEV02' AND la.currency_code = 'YER'
WHERE p.provider_code = 'JAIB_WALLET'
ON CONFLICT DO NOTHING;

COMMIT;

