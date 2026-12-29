-- ============================================================================
-- Approved Attachments Archival & Expiry Radar Fix
-- 1. Replace full unique constraint uq_approved_attachments_owner_doc with
--    partial unique index (WHERE is_current = true) so superseded historical
--    versions are preserved.
-- 2. Backfill expiry_date on existing current approved attachments.
-- ============================================================================

BEGIN;

ALTER TABLE documents.approved_attachments
    DROP CONSTRAINT IF EXISTS uq_approved_attachments_owner_doc;

DROP INDEX IF EXISTS documents.uq_approved_attachments_owner_doc;

CREATE UNIQUE INDEX IF NOT EXISTS uq_approved_attachments_owner_doc_current
    ON documents.approved_attachments (entity_type, owner_id, document_type)
    WHERE is_current = TRUE;

UPDATE documents.approved_attachments aa
SET expiry_date = pi.id_expiry_date,
    updated_at = NOW()
FROM profiles.identities pi
WHERE aa.is_current = TRUE
  AND aa.expiry_date IS NULL
  AND aa.entity_type = 'PERSONAL_ID'
  AND aa.owner_id = pi.id
  AND aa.document_type IN ('ID_FRONT', 'ID_BACK', 'SELFIE_WITH_ID');

UPDATE documents.approved_attachments aa
SET expiry_date = pd.license_expiry_date,
    updated_at = NOW()
FROM profiles.drivers pd
WHERE aa.is_current = TRUE
  AND aa.expiry_date IS NULL
  AND aa.entity_type = 'DRIVER'
  AND aa.owner_id = pd.id
  AND aa.document_type IN ('LICENSE_FRONT', 'LICENSE_BACK');

UPDATE documents.approved_attachments aa
SET expiry_date = pc.cr_expiry_date,
    updated_at = NOW()
FROM profiles.companies pc
WHERE aa.is_current = TRUE
  AND aa.expiry_date IS NULL
  AND aa.entity_type = 'COMPANY'
  AND aa.owner_id = pc.id
  AND aa.document_type IN ('CR_FRONT', 'CR_BACK', 'CR_PDF');

UPDATE documents.approved_attachments aa
SET expiry_date = pp.transport_license_expiry_date,
    updated_at = NOW()
FROM profiles.partners pp
WHERE aa.is_current = TRUE
  AND aa.expiry_date IS NULL
  AND aa.entity_type = 'COMPANY'
  AND aa.owner_id = pp.commercial_entity_id
  AND aa.document_type = 'TRANSPORT_LICENSE';

COMMIT;
