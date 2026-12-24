-- ============================================================================
-- Hamoola SQL-First Migration #11
-- Adds audit_reason to finance.financial_provider_configurations and seeds
-- idempotent v1 ManualReceiptOnly baseline configs for all active providers.
-- Target Engine: PostgreSQL 18
-- ============================================================================

BEGIN;

ALTER TABLE finance.financial_provider_configurations
    ADD COLUMN IF NOT EXISTS audit_reason text NULL;

INSERT INTO finance.financial_provider_configurations (
    provider_config_id,
    financial_provider_id,
    config_version,
    is_current,
    effective_from_utc,
    integration_mode,
    fee_type,
    fee_value,
    min_operation_amount,
    max_operation_amount,
    vault_secret_ref,
    webhook_enabled,
    is_active,
    created_by_finance_admin_user_id,
    audit_reason,
    created_at_utc,
    updated_at_utc
)
SELECT
    gen_random_uuid(),
    p.provider_id,
    1,
    true,
    now(),
    'ManualReceiptOnly',
    'None',
    0,
    NULL,
    NULL,
    NULL,
    false,
    true,
    '00000000-0000-0000-0000-000000000001'::uuid,
    'الإعداد الأساسي الأولي (إيصال تحويل يدوي)',
    now(),
    now()
FROM finance.financial_providers p
WHERE NOT EXISTS (
    SELECT 1
    FROM finance.financial_provider_configurations c
    WHERE c.financial_provider_id = p.provider_id
)
ON CONFLICT (financial_provider_id, config_version) DO NOTHING;

COMMIT;
