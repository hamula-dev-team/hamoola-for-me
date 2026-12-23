-- ============================================================================
-- 10-alter-finance-provider-logo.sql
-- Idempotent upgrade adding logo_url to finance.financial_providers and
-- backfilling official Codava Payment Icons slugs for seeded Yemeni providers.
-- ============================================================================
BEGIN;

ALTER TABLE finance.financial_providers
    ADD COLUMN IF NOT EXISTS logo_url text NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'chk_fp_logo_url'
          AND conrelid = 'finance.financial_providers'::regclass
    ) THEN
        ALTER TABLE finance.financial_providers
            ADD CONSTRAINT chk_fp_logo_url CHECK (
                logo_url IS NULL
                OR (
                    char_length(logo_url) <= 512
                    AND (logo_url ~ '^codava:[a-z0-9-]+$' OR logo_url ~ '^https?://')
                )
            );
    END IF;
END
$$;

UPDATE finance.financial_providers
SET logo_url = CASE provider_code
    WHEN 'AL_KURAIMI_BANK'    THEN 'codava:al-kuraimi-islamic-microfinance-bank'
    WHEN 'JAWALI_WALLET'      THEN 'codava:jawali'
    WHEN 'ONE_CASH_WALLET'    THEN 'codava:one-cash'
    WHEN 'JAIB_WALLET'        THEN 'codava:jaib'
    WHEN 'FLOOSAK_WALLET'     THEN 'codava:floosak'
    WHEN 'CAC_BANK_MM'        THEN 'codava:cac-bank'
    WHEN 'TADHAMON_BANK'      THEN 'codava:tadhamon-bank'
    WHEN 'CASH_PAY_WALLET'    THEN 'codava:cash-wallet'
    WHEN 'PYES_AL_AMAL'       THEN 'codava:pyes'
    WHEN 'SABACASH_WALLET'    THEN 'codava:saba-cash'
    WHEN 'SHAMIL_MONEY'       THEN 'codava:shamil-money'
    WHEN 'AL_NAJM_EXPRESS'    THEN 'codava:annajm-transfer'
    WHEN 'AL_IMTIYAZ_EXPRESS' THEN 'codava:al-emtiaz-transfer'
    WHEN 'KURAIMI_EXPRESS'    THEN 'codava:kuraimi-express'
    WHEN 'YEMEN_EXPRESS'      THEN 'codava:yemen-express'
    WHEN 'AL_HAZMI_EXPRESS'   THEN 'codava:hazmi-transfer'
    ELSE logo_url
END
WHERE logo_url IS NULL;

COMMIT;
