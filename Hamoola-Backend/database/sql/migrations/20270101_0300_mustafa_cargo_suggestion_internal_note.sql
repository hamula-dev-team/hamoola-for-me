BEGIN;

ALTER TABLE administration.cargo_item_suggestions
    ADD COLUMN IF NOT EXISTS internal_admin_note TEXT NULL;

COMMENT ON COLUMN administration.cargo_item_suggestions.admin_resolution_note IS
    'User-facing resolution or clarification note visible to the suggestion owner (and public rejection reason for authenticated duplicate checks).';

COMMENT ON COLUMN administration.cargo_item_suggestions.internal_admin_note IS
    'Admin-only internal moderation/safety note. Strictly excluded from shipper DTOs, public duplicate checks, and in-app notifications.';

COMMIT;
