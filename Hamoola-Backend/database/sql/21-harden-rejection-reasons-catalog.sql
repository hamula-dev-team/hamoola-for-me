-- 21-harden-rejection-reasons-catalog.sql
-- Hardens verification.rejection_reasons with domain CHECK constraints.

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'chk_rejection_reasons_code_format'
          AND conrelid = 'verification.rejection_reasons'::regclass
    ) THEN
        ALTER TABLE verification.rejection_reasons
            ADD CONSTRAINT chk_rejection_reasons_code_format
            CHECK (code ~ '^[A-Z0-9_]{2,60}$');
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'chk_rejection_reasons_sections_nonempty'
          AND conrelid = 'verification.rejection_reasons'::regclass
    ) THEN
        ALTER TABLE verification.rejection_reasons
            ADD CONSTRAINT chk_rejection_reasons_sections_nonempty
            CHECK (cardinality(applicable_sections) > 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'chk_rejection_reasons_sections_valid'
          AND conrelid = 'verification.rejection_reasons'::regclass
    ) THEN
        ALTER TABLE verification.rejection_reasons
            ADD CONSTRAINT chk_rejection_reasons_sections_valid
            CHECK (
                applicable_sections <@ ARRAY[
                    'PERSONAL_ID',
                    'DRIVER_LICENSE',
                    'COMMERCIAL_GUARANTEE',
                    'COMPANY_DOCS',
                    'TRANSPORT_LICENSE'
                ]::text[]
            );
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'chk_rejection_reasons_sort_order_nonneg'
          AND conrelid = 'verification.rejection_reasons'::regclass
    ) THEN
        ALTER TABLE verification.rejection_reasons
            ADD CONSTRAINT chk_rejection_reasons_sort_order_nonneg
            CHECK (sort_order >= 0);
    END IF;
END $$;
