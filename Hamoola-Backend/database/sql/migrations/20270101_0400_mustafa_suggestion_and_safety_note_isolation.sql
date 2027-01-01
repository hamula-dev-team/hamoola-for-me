BEGIN;

ALTER TABLE administration.cargo_item_suggestions
    ADD COLUMN IF NOT EXISTS clarification_request_note TEXT NULL;

ALTER TABLE administration.safety_review_items
    ADD COLUMN IF NOT EXISTS internal_note TEXT NULL;

COMMENT ON COLUMN administration.cargo_item_suggestions.admin_resolution_note IS
    'User-facing public resolution reason (e.g., rejection reason). Strictly excluded from unauthenticated checks and never used for internal notes or owner-only clarification prompts.';

COMMENT ON COLUMN administration.cargo_item_suggestions.clarification_request_note IS
    'Owner-only clarification question from moderation/safety. Strictly excluded from followers and duplicate checks across all statuses.';

COMMENT ON COLUMN administration.safety_review_items.decision_note IS
    'User-facing safety review decision note (shown to owner/followers on Reject, or owner-only on NeedsInfo). Never pre-filled with internal referral notes.';

COMMENT ON COLUMN administration.safety_review_items.internal_note IS
    'Internal-only safety/moderation referral note. Strictly excluded from shipper DTOs and notifications.';

-- Pattern 1: Safety-approved internal summaries that previously leaked into admin_resolution_note
UPDATE administration.cargo_item_suggestions s
SET internal_admin_note = s.admin_resolution_note,
    admin_resolution_note = NULL
WHERE s.internal_admin_note IS NULL
  AND s.admin_resolution_note IS NOT NULL
  AND (
      s.admin_resolution_note LIKE '[اجتاز مراجعة السلامة]%'
      OR EXISTS (
          SELECT 1
          FROM administration.safety_review_items sr
          WHERE sr.target_type = 'CARGO_ITEM_SUGGESTION'
            AND sr.target_id = s.suggestion_id
            AND sr.status = 'Approved'
            AND sr.decision_note IS NOT NULL
            AND trim(s.admin_resolution_note) = trim(concat('[اجتاز مراجعة السلامة] ', sr.decision_note))
      )
  );

-- Pattern 2: Owner-only clarification prompts sitting in public admin_resolution_note
UPDATE administration.cargo_item_suggestions s
SET clarification_request_note = s.admin_resolution_note,
    admin_resolution_note = NULL
WHERE s.clarification_request_note IS NULL
  AND s.admin_resolution_note IS NOT NULL
  AND (
      s.status = 'NeedsClarification'
      OR (s.status = 'Pending' AND s.last_clarification_reply IS NOT NULL)
  );

-- Pattern 3: Safety review tickets whose decision_note held internal referral/approval notes
UPDATE administration.safety_review_items sr
SET internal_note = sr.decision_note,
    decision_note = NULL
WHERE sr.internal_note IS NULL
  AND sr.decision_note IS NOT NULL
  AND sr.status IN ('Open', 'Approved');

COMMIT;
