-- Rule 18 idempotent migration (Task 2A):
-- Replace deprecated Arabic terminology ("الترسية") in administration.pricing_mode_policies
-- with canonical Arabic term ("إسناد الحمولة") per DEC-PROD-023 / DEC-PROD-027 / DEC-PROD-028.
-- Bumps PRICING_MODE_POLICIES catalog version ONLY when a published row actually changes.

BEGIN;

DO $$
DECLARE
    v_updated_count integer := 0;
BEGIN
    UPDATE administration.pricing_mode_policies
    SET
        description_ar = 'يمكن النشر برصيد صفر واستقبال عروض الناقلين ثم شحن المحفظة قبل إسناد الحمولة.',
        updated_at_utc = timezone('utc', now())
    WHERE pricing_mode_code = 'OpenBidding'
      AND description_ar LIKE '%الترسية%';

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count > 0 THEN
        UPDATE administration.catalog_versions
        SET
            current_version = current_version + 1,
            updated_at_utc = timezone('utc', now())
        WHERE catalog_key = 'PRICING_MODE_POLICIES';
    END IF;
END $$;

COMMIT;
