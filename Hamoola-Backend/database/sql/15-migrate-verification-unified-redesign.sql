-- ============================================================================
-- Migration 15: Verification Unified Redesign (DB-First)
-- Idempotent migration for hamoola_db_test / hamoola:
--   1. Policy 4 cleanup (drop review drafts & save_review_draft)
--   2. verification.request_sections (reject_type, rejection_code, constraint)
--   3. verification.rejection_reasons catalog + 8 seeded codes
--   4. verification.audit_events append-only table + immutable trigger
--   5. documents.attachments & approved_attachments checksum_sha256
--   6. PL/pgSQL functions (get_or_create_dossier, begin_section_update,
--      begin_request_update, validate_request, decide_dossier,
--      return_request_to_queue, pick_request, takeover_request,
--      release_expired_assignments, release_staff_assignments, close_request)
--   7. settings.entries verification.expiry_alert_days = '30'
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Policy 4 Cleanup: Remove review drafts from verification.requests
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS verification.save_review_draft(uuid, uuid, integer, jsonb, text);

ALTER TABLE verification.requests
    DROP CONSTRAINT IF EXISTS chk_requests_review_draft_data_object;

ALTER TABLE verification.requests
    DROP COLUMN IF EXISTS review_draft_data,
    DROP COLUMN IF EXISTS review_draft_notes;

-- ----------------------------------------------------------------------------
-- 2. Update verification.request_sections with reject_type & rejection_code
-- ----------------------------------------------------------------------------
ALTER TABLE verification.request_sections
    ADD COLUMN IF NOT EXISTS reject_type varchar(10) NULL,
    ADD COLUMN IF NOT EXISTS rejection_code varchar(60) NULL;

UPDATE verification.request_sections
SET reject_type = COALESCE(reject_type, 'RETRY'),
    rejection_code = COALESCE(rejection_code, 'DATA_MISMATCH')
WHERE status = 'REJECTED'
  AND (reject_type IS NULL OR rejection_code IS NULL);

UPDATE verification.request_sections
SET reject_type = NULL,
    rejection_code = NULL
WHERE status <> 'REJECTED'
  AND (reject_type IS NOT NULL OR rejection_code IS NOT NULL);

ALTER TABLE verification.request_sections
    DROP CONSTRAINT IF EXISTS chk_request_sections_reject_meta;

ALTER TABLE verification.request_sections
    ADD CONSTRAINT chk_request_sections_reject_meta CHECK (
        (status = 'REJECTED' AND reject_type IS NOT NULL AND reject_type IN ('RETRY', 'FINAL') AND rejection_code IS NOT NULL)
        OR
        (status <> 'REJECTED' AND reject_type IS NULL AND rejection_code IS NULL)
    );

-- ----------------------------------------------------------------------------
-- 3. Create & seed verification.rejection_reasons
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS verification.rejection_reasons (
    code varchar(60) PRIMARY KEY,
    title_ar varchar(150) NOT NULL,
    title_en varchar(150) NOT NULL,
    description_ar text,
    description_en text,
    default_reject_type varchar(10) NOT NULL CHECK (default_reject_type IN ('RETRY', 'FINAL')),
    applicable_sections text[] NOT NULL,
    is_active boolean NOT NULL DEFAULT TRUE,
    sort_order integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT NOW(),
    updated_at timestamptz NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE TRIGGER trg_rejection_reasons_set_updated_at
    BEFORE UPDATE ON verification.rejection_reasons
    FOR EACH ROW
    EXECUTE FUNCTION verification.set_updated_at();

INSERT INTO verification.rejection_reasons (
    code, title_ar, title_en, description_ar, description_en,
    default_reject_type, applicable_sections, is_active, sort_order
) VALUES
(
    'IMAGE_BLURRY',
    'الصورة غير واضحة',
    'Image is blurry',
    'الصورة المرفقة ضبابية أو غير مقروءة، يرجى إعادة التصوير بإضاءة واضحة.',
    'The uploaded image is blurry or unreadable. Please re-upload a clear photo.',
    'RETRY',
    ARRAY['PERSONAL_ID', 'DRIVER_LICENSE', 'COMMERCIAL_GUARANTEE', 'COMPANY_DOCS', 'TRANSPORT_LICENSE'],
    TRUE,
    10
),
(
    'MISSING_SIDE',
    'وجه مفقود من المستند',
    'Missing document side',
    'لم يتم إرفاق الوجه الأمامي والخلفي للمستند بشكل كامل.',
    'Both front and back sides of the document are required.',
    'RETRY',
    ARRAY['PERSONAL_ID', 'DRIVER_LICENSE', 'COMPANY_DOCS'],
    TRUE,
    20
),
(
    'CORNERS_CLIPPED',
    'أطراف المستند مقصوصة',
    'Document corners clipped',
    'أحد أطراف أو زوايا المستند غير ظاهر بالكامل في الصورة.',
    'One or more corners of the document are cut off in the photo.',
    'RETRY',
    ARRAY['PERSONAL_ID', 'DRIVER_LICENSE', 'COMMERCIAL_GUARANTEE', 'COMPANY_DOCS', 'TRANSPORT_LICENSE'],
    TRUE,
    30
),
(
    'DATA_MISMATCH',
    'عدم تطابق البيانات المدخلة مع المستند',
    'Data mismatch with document',
    'البيانات النصية المدخلة لا تطابق البيانات الظاهرة في المستند المرفق.',
    'The entered data does not match the information shown on the uploaded document.',
    'RETRY',
    ARRAY['PERSONAL_ID', 'DRIVER_LICENSE', 'COMPANY_DOCS', 'TRANSPORT_LICENSE'],
    TRUE,
    40
),
(
    'DOCUMENT_EXPIRED',
    'المستند منتهي الصلاحية',
    'Document expired',
    'تاريخ انتهاء صلاحية المستند المرفق منتهٍ، يرجى إرفاق مستند ساري المفعول.',
    'The uploaded document has expired. Please upload a valid, unexpired document.',
    'RETRY',
    ARRAY['PERSONAL_ID', 'DRIVER_LICENSE', 'COMPANY_DOCS', 'TRANSPORT_LICENSE'],
    TRUE,
    50
),
(
    'WRONG_DOCUMENT_TYPE',
    'نوع المستند غير صحيح',
    'Wrong document type',
    'المرفق لا يطابق نوع المستند المطلوب في هذا القسم.',
    'The uploaded file does not match the required document type for this section.',
    'RETRY',
    ARRAY['PERSONAL_ID', 'DRIVER_LICENSE', 'COMMERCIAL_GUARANTEE', 'COMPANY_DOCS', 'TRANSPORT_LICENSE'],
    TRUE,
    60
),
(
    'FACE_MISMATCH',
    'عدم تطابق الصورة الشخصية مع الهوية',
    'Selfie face mismatch',
    'صورة السيلفي مع الهوية لا تتطابق مع الصورة الشخصية في مستند الهوية.',
    'The selfie with ID does not match the portrait on the identity document.',
    'RETRY',
    ARRAY['PERSONAL_ID'],
    TRUE,
    70
),
(
    'FORGERY_SUSPECTED',
    'اشتباه تزوير أو تلاعب بالمستند',
    'Suspected forgery or tampering',
    'تم رصد مؤشرات تلاعب أو تزوير في المستند المرفق مما يستوجب الرفض النهائي.',
    'Signs of document tampering or forgery were detected, resulting in final rejection.',
    'FINAL',
    ARRAY['PERSONAL_ID', 'DRIVER_LICENSE', 'COMMERCIAL_GUARANTEE', 'COMPANY_DOCS', 'TRANSPORT_LICENSE'],
    TRUE,
    80
)
ON CONFLICT (code) DO NOTHING;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'verification.request_sections'::regclass
          AND conname = 'fk_request_sections_rejection_code'
    ) THEN
        ALTER TABLE verification.request_sections
            ADD CONSTRAINT fk_request_sections_rejection_code
            FOREIGN KEY (rejection_code)
            REFERENCES verification.rejection_reasons(code)
            ON DELETE RESTRICT;
    END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 4. Create verification.audit_events + Append-Only trigger
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS verification.audit_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    request_id uuid NOT NULL REFERENCES verification.requests(id),
    section_code varchar(30) NULL,
    event_type varchar(50) NOT NULL,
    actor_type varchar(20) NOT NULL CHECK (actor_type IN ('APPLICANT', 'STAFF', 'SYSTEM')),
    actor_id uuid NULL,
    payload jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = 'verification.audit_events'::regclass
          AND conname = 'chk_audit_events_actor_consistency'
    ) THEN
        ALTER TABLE verification.audit_events
            ADD CONSTRAINT chk_audit_events_actor_consistency CHECK (
                (actor_type = 'SYSTEM' AND actor_id IS NULL)
                OR
                (actor_type IN ('APPLICANT', 'STAFF') AND actor_id IS NOT NULL)
            );
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_audit_events_request_created
    ON verification.audit_events (request_id, created_at DESC);

CREATE OR REPLACE FUNCTION verification.guard_audit_events_immutable()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
    RAISE EXCEPTION 'VERIFICATION_AUDIT_IMMUTABLE: Audit events are append-only';
END;
$function$;

CREATE OR REPLACE TRIGGER trg_audit_events_immutable
    BEFORE UPDATE OR DELETE ON verification.audit_events
    FOR EACH ROW
    EXECUTE FUNCTION verification.guard_audit_events_immutable();

-- ----------------------------------------------------------------------------
-- 5. Add checksum_sha256 to documents.attachments & documents.approved_attachments
-- ----------------------------------------------------------------------------
ALTER TABLE documents.attachments
    ADD COLUMN IF NOT EXISTS checksum_sha256 varchar(64) NULL;

ALTER TABLE documents.attachments
    DROP CONSTRAINT IF EXISTS chk_attachments_checksum_sha256;

ALTER TABLE documents.attachments
    ADD CONSTRAINT chk_attachments_checksum_sha256
    CHECK (checksum_sha256 IS NULL OR checksum_sha256 ~ '^[0-9a-f]{64}$');

ALTER TABLE documents.approved_attachments
    ADD COLUMN IF NOT EXISTS checksum_sha256 varchar(64) NULL;

ALTER TABLE documents.approved_attachments
    DROP CONSTRAINT IF EXISTS chk_approved_attachments_checksum_sha256;

ALTER TABLE documents.approved_attachments
    ADD CONSTRAINT chk_approved_attachments_checksum_sha256
    CHECK (checksum_sha256 IS NULL OR checksum_sha256 ~ '^[0-9a-f]{64}$');

-- ----------------------------------------------------------------------------
-- 6. PL/pgSQL Functions
-- ----------------------------------------------------------------------------

-- 6a. verification.get_or_create_dossier
CREATE OR REPLACE FUNCTION verification.get_or_create_dossier(
    p_user_id uuid,
    p_portal_account_id uuid,
    p_required_sections text[]
)
RETURNS uuid
LANGUAGE plpgsql
AS $function$
DECLARE
    v_acc_user_id uuid;
    v_request_id uuid;
    v_sec text;
    v_clean_sec text;
BEGIN
    IF p_required_sections IS NULL OR array_length(p_required_sections, 1) IS NULL THEN
        RAISE EXCEPTION 'p_required_sections must be a non-empty array';
    END IF;

    SELECT upa.user_id INTO v_acc_user_id
    FROM identity.user_portal_accounts upa
    WHERE upa.id = p_portal_account_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Portal account % not found', p_portal_account_id;
    END IF;

    IF v_acc_user_id <> p_user_id THEN
        RAISE EXCEPTION 'portal_account_id (%) does not belong to user_id (%)',
            p_portal_account_id, p_user_id;
    END IF;

    SELECT r.id INTO v_request_id
    FROM verification.requests r
    WHERE r.portal_account_id = p_portal_account_id
      AND r.request_type = 'DOSSIER'
    FOR UPDATE;

    IF NOT FOUND THEN
        INSERT INTO verification.requests (
            user_id, portal_account_id, request_type, status
        ) VALUES (
            p_user_id, p_portal_account_id, 'DOSSIER', 'DRAFT'
        )
        RETURNING id INTO v_request_id;
    END IF;

    FOREACH v_sec IN ARRAY p_required_sections
    LOOP
        v_clean_sec := upper(btrim(v_sec));
        IF v_clean_sec NOT IN ('PERSONAL_ID', 'DRIVER_LICENSE', 'COMMERCIAL_GUARANTEE', 'COMPANY_DOCS', 'TRANSPORT_LICENSE') THEN
            RAISE EXCEPTION 'Invalid section_type %', v_sec;
        END IF;

        INSERT INTO verification.request_sections (request_id, section_type, status)
        VALUES (v_request_id, v_clean_sec, 'NOT_SUBMITTED')
        ON CONFLICT (request_id, section_type) DO NOTHING;
    END LOOP;

    RETURN v_request_id;
END;
$function$;

-- 6b. verification.begin_section_update
DROP FUNCTION IF EXISTS verification.begin_section_update(uuid, uuid, character varying);

CREATE OR REPLACE FUNCTION verification.begin_section_update(
    p_request_id uuid,
    p_user_id uuid,
    p_section_code character varying
)
RETURNS verification.requests
LANGUAGE plpgsql
AS $function$
#variable_conflict use_column
DECLARE
    v_req verification.requests%ROWTYPE;
    v_sec verification.request_sections%ROWTYPE;
    v_clean_section VARCHAR(30) := upper(btrim(p_section_code));
    v_has_other_submitted BOOLEAN;
BEGIN
    IF v_clean_section NOT IN ('PERSONAL_ID', 'DRIVER_LICENSE', 'COMMERCIAL_GUARANTEE', 'COMPANY_DOCS', 'TRANSPORT_LICENSE') THEN
        RAISE EXCEPTION 'Invalid section_type %', p_section_code;
    END IF;

    SELECT * INTO v_req
    FROM verification.requests r
    WHERE r.id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Verification request % not found', p_request_id;
    END IF;

    IF v_req.user_id <> p_user_id THEN
        RAISE EXCEPTION 'Request % does not belong to user %', p_request_id, p_user_id;
    END IF;

    SELECT * INTO v_sec
    FROM verification.request_sections rs
    WHERE rs.request_id = p_request_id
      AND rs.section_type = v_clean_section
    FOR UPDATE;

    IF FOUND THEN
        IF v_sec.status = 'REJECTED' AND v_sec.reject_type = 'FINAL' THEN
            RAISE EXCEPTION 'VERIFICATION_SECTION_FINAL_REJECTED: Section % on request % was permanently rejected',
                v_clean_section, p_request_id;
        END IF;

        IF v_sec.status = 'SUBMITTED' THEN
            RAISE EXCEPTION 'VERIFICATION_SECTION_LOCKED: Section % on request % is currently submitted for review and locked',
                v_clean_section, p_request_id;
        END IF;
    END IF;

    IF v_req.status = 'SUBMITTED'
       AND v_req.assigned_staff_id IS NOT NULL
       AND v_req.assignment_expires_at IS NOT NULL
       AND v_req.assignment_expires_at > NOW() THEN
        RAISE EXCEPTION 'VERIFICATION_LOCKED_FOR_REVIEW: Request % is currently under active staff review and cannot be edited', p_request_id;
    END IF;

    INSERT INTO verification.request_sections (request_id, section_type, status)
    VALUES (p_request_id, v_clean_section, 'DRAFT')
    ON CONFLICT (request_id, section_type)
    DO UPDATE SET
        status = 'DRAFT',
        rejection_reason = NULL,
        reject_type = NULL,
        rejection_code = NULL,
        submitted_at = NULL,
        reviewed_by_staff_id = NULL,
        reviewed_at = NULL;

    SELECT EXISTS (
        SELECT 1 FROM verification.request_sections
        WHERE request_id = p_request_id
          AND section_type <> v_clean_section
          AND status = 'SUBMITTED'
    ) INTO v_has_other_submitted;

    IF v_req.status = 'SUBMITTED' AND NOT v_has_other_submitted THEN
        UPDATE verification.requests
        SET status = 'DRAFT',
            submitted_at = NULL,
            assigned_staff_id = NULL,
            assigned_at = NULL,
            assignment_expires_at = NULL,
            assignment_version = v_req.assignment_version + 1
        WHERE id = p_request_id
        RETURNING * INTO v_req;
    ELSIF v_req.status IN ('REJECTED', 'PARTIALLY_REJECTED', 'APPROVED', 'CANCELLED') THEN
        UPDATE verification.requests
        SET status = 'DRAFT',
            attempt_number = v_req.attempt_number + 1,
            submitted_at = NULL,
            reviewed_by_staff_id = NULL,
            reviewed_at = NULL,
            rejection_reason = NULL,
            assigned_staff_id = NULL,
            assigned_at = NULL,
            assignment_expires_at = NULL,
            assignment_version = v_req.assignment_version + 1
        WHERE id = p_request_id
        RETURNING * INTO v_req;
    ELSIF v_req.status NOT IN ('DRAFT', 'SUBMITTED') THEN
        RAISE EXCEPTION 'Cannot begin section update on request % with status %', p_request_id, v_req.status;
    END IF;

    INSERT INTO verification.audit_events (
        request_id, section_code, event_type, actor_type, actor_id, payload
    ) VALUES (
        p_request_id,
        v_clean_section,
        'SECTION_UPDATE_STARTED',
        'APPLICANT',
        p_user_id,
        jsonb_build_object('previous_section_status', COALESCE(v_sec.status, 'NEW'))
    );

    RETURN v_req;
END;
$function$;

-- 6c. verification.begin_request_update (Policy 4 cleanup)
CREATE OR REPLACE FUNCTION verification.begin_request_update(p_request_id uuid, p_user_id uuid)
RETURNS verification.requests
LANGUAGE plpgsql
AS $function$
#variable_conflict use_column
DECLARE
    v_req verification.requests%ROWTYPE;
BEGIN
    SELECT * INTO v_req
    FROM verification.requests r
    WHERE r.id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Verification request % not found', p_request_id;
    END IF;

    IF v_req.user_id <> p_user_id THEN
        RAISE EXCEPTION 'Request % does not belong to user %', p_request_id, p_user_id;
    END IF;

    IF v_req.status = 'DRAFT' THEN
        RETURN v_req;
    END IF;

    IF v_req.status = 'SUBMITTED' THEN
        IF v_req.assigned_staff_id IS NOT NULL
           AND v_req.assignment_expires_at IS NOT NULL
           AND v_req.assignment_expires_at > NOW() THEN
            RAISE EXCEPTION 'VERIFICATION_LOCKED_FOR_REVIEW: Request % is currently under active staff review and cannot be edited', p_request_id;
        END IF;

        UPDATE verification.requests
        SET status = 'DRAFT',
            submitted_at = NULL,
            assigned_staff_id = NULL,
            assigned_at = NULL,
            assignment_expires_at = NULL,
            assignment_version = v_req.assignment_version + 1
        WHERE id = p_request_id
        RETURNING * INTO v_req;

        RETURN v_req;
    END IF;

    IF v_req.status NOT IN ('REJECTED', 'PARTIALLY_REJECTED', 'APPROVED', 'CANCELLED') THEN
        RAISE EXCEPTION 'Cannot begin update on request % with status %', p_request_id, v_req.status;
    END IF;

    UPDATE verification.requests
    SET status = 'DRAFT',
        attempt_number = v_req.attempt_number + 1,
        submitted_at = NULL,
        reviewed_by_staff_id = NULL,
        reviewed_at = NULL,
        rejection_reason = NULL,
        assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = v_req.assignment_version + 1
    WHERE id = p_request_id
    RETURNING * INTO v_req;

    RETURN v_req;
END;
$function$;

-- 6d. verification.validate_request (remove review_draft_notes + add age >= 18 check)
CREATE OR REPLACE FUNCTION verification.validate_request()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
    v_acc RECORD;
    v_id_rec RECORD;
    v_drv_rec RECORD;
    v_cmp_rec RECORD;
    v_sub_date DATE;
    v_doc_count INTEGER;
    v_has_cr_pdf BOOLEAN;
    v_has_cr_imgs BOOLEAN;
    v_submitted_sections TEXT[];
BEGIN
    NEW.request_type := upper(btrim(NEW.request_type));
    NEW.status       := upper(btrim(NEW.status));

    SELECT upa.user_id, upa.account_type, upa.verification_status, upa.account_status, u.primary_role
    INTO v_acc
    FROM identity.user_portal_accounts upa
    JOIN identity.users u ON u.id = upa.user_id
    WHERE upa.id = NEW.portal_account_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Portal account % not found', NEW.portal_account_id;
    END IF;

    IF v_acc.user_id <> NEW.user_id THEN
        RAISE EXCEPTION 'portal_account_id (%) does not belong to user_id (%)',
            NEW.portal_account_id, NEW.user_id;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF NEW.user_id IS DISTINCT FROM OLD.user_id
           OR NEW.portal_account_id IS DISTINCT FROM OLD.portal_account_id THEN
            RAISE EXCEPTION 'Immutable request fields (user_id, portal_account_id) cannot change';
        END IF;

        IF NEW.request_type IS DISTINCT FROM OLD.request_type AND NEW.request_type <> 'DOSSIER' THEN
            RAISE EXCEPTION 'Immutable request_type cannot change from % to %', OLD.request_type, NEW.request_type;
        END IF;

        IF current_setting('hamoola.allow_dossier_migration', true) <> 'true' THEN
            IF OLD.status IN ('APPROVED', 'REJECTED', 'PARTIALLY_REJECTED', 'CANCELLED') AND NEW.status IS DISTINCT FROM OLD.status THEN
                IF NEW.status NOT IN ('DRAFT', 'SUBMITTED') OR NEW.attempt_number <> OLD.attempt_number + 1 THEN
                    RAISE EXCEPTION 'Closed request (%) can only re-open into DRAFT/SUBMITTED with attempt_number = %',
                        OLD.status, OLD.attempt_number + 1;
                END IF;
            ELSE
                IF NEW.attempt_number IS DISTINCT FROM OLD.attempt_number THEN
                    RAISE EXCEPTION 'attempt_number can only increment when reopening a closed request';
                END IF;
            END IF;
        END IF;
    END IF;

    IF current_setting('hamoola.allow_dossier_migration', true) = 'true' THEN
        RETURN NEW;
    END IF;

    IF NEW.request_type = 'DOSSIER' AND NEW.status = 'SUBMITTED' THEN
        v_sub_date := (NEW.submitted_at AT TIME ZONE 'UTC')::date;

        SELECT ARRAY(
            SELECT section_type
            FROM verification.request_sections
            WHERE request_id = NEW.id AND status = 'SUBMITTED'
        ) INTO v_submitted_sections;

        IF v_submitted_sections IS NULL OR array_length(v_submitted_sections, 1) IS NULL THEN
            RAISE EXCEPTION 'DOSSIER request % requires at least one SUBMITTED section', NEW.id;
        END IF;

        -- Validate PERSONAL_ID if submitted
        IF 'PERSONAL_ID' = ANY(v_submitted_sections) THEN
            SELECT * INTO v_id_rec FROM verification.id_drafts WHERE request_id = NEW.id;
            IF NOT FOUND
               OR v_id_rec.first_name IS NULL OR v_id_rec.second_name IS NULL
               OR v_id_rec.third_name IS NULL OR v_id_rec.last_name IS NULL
               OR v_id_rec.id_document_type IS NULL OR v_id_rec.nationality_code IS NULL
               OR v_id_rec.id_number IS NULL OR length(btrim(v_id_rec.id_number)) = 0
               OR v_id_rec.id_issuing_authority IS NULL OR length(btrim(v_id_rec.id_issuing_authority)) = 0
               OR v_id_rec.id_issue_date IS NULL OR v_id_rec.id_expiry_date IS NULL
               OR v_id_rec.place_of_birth IS NULL OR length(btrim(v_id_rec.place_of_birth)) = 0
               OR v_id_rec.date_of_birth IS NULL THEN
                RAISE EXCEPTION 'PERSONAL_ID draft data on request % is incomplete for status %', NEW.id, NEW.status;
            END IF;

            IF v_id_rec.date_of_birth > (v_sub_date - INTERVAL '18 years')::date THEN
                RAISE EXCEPTION 'VERIFICATION_UNDER_AGE: Applicant must be at least 18 years old (dob: %, submitted: %)',
                    v_id_rec.date_of_birth, v_sub_date;
            END IF;

            IF v_id_rec.id_expiry_date < v_sub_date THEN
                RAISE EXCEPTION 'PERSONAL_ID document is expired (%) at submission date (%)', v_id_rec.id_expiry_date, v_sub_date;
            END IF;

            IF EXISTS (
                SELECT 1 FROM profiles.identities pi
                WHERE pi.nationality_code = v_id_rec.nationality_code
                  AND pi.id_number = v_id_rec.id_number
                  AND pi.user_id <> NEW.user_id
            ) THEN
                RAISE EXCEPTION 'Identity document number (%) for nationality (%) is already verified for another user',
                    v_id_rec.id_number, v_id_rec.nationality_code;
            END IF;

            SELECT COUNT(DISTINCT document_type)
            INTO v_doc_count
            FROM documents.attachments
            WHERE request_id = NEW.id
              AND document_type IN ('ID_FRONT', 'ID_BACK', 'SELFIE_WITH_ID');

            IF v_doc_count <> 3 THEN
                RAISE EXCEPTION 'PERSONAL_ID section on request % requires all 3 documents (ID_FRONT, ID_BACK, SELFIE_WITH_ID); found %',
                    NEW.id, v_doc_count;
            END IF;
        END IF;

        -- Validate DRIVER_LICENSE if submitted
        IF 'DRIVER_LICENSE' = ANY(v_submitted_sections) THEN
            IF v_acc.primary_role <> 'DRIVER' THEN
                RAISE EXCEPTION 'Only DRIVER users can submit DRIVER_LICENSE section';
            END IF;
            SELECT * INTO v_drv_rec FROM verification.driver_drafts WHERE request_id = NEW.id;
            IF NOT FOUND
               OR v_drv_rec.driver_type IS NULL
               OR v_drv_rec.license_number IS NULL OR length(btrim(v_drv_rec.license_number)) = 0
               OR v_drv_rec.license_category IS NULL
               OR v_drv_rec.license_expiry_date IS NULL THEN
                RAISE EXCEPTION 'DRIVER_LICENSE draft data on request % is incomplete', NEW.id;
            END IF;

            IF v_drv_rec.license_expiry_date < v_sub_date THEN
                RAISE EXCEPTION 'DRIVER license is expired (%) at submission date (%)', v_drv_rec.license_expiry_date, v_sub_date;
            END IF;

            SELECT COUNT(DISTINCT document_type)
            INTO v_doc_count
            FROM documents.attachments
            WHERE request_id = NEW.id
              AND document_type IN ('LICENSE_FRONT', 'LICENSE_BACK');

            IF v_doc_count <> 2 THEN
                RAISE EXCEPTION 'DRIVER_LICENSE section on request % requires LICENSE_FRONT and LICENSE_BACK documents', NEW.id;
            END IF;
        END IF;

        -- Validate COMMERCIAL_GUARANTEE if submitted
        IF 'COMMERCIAL_GUARANTEE' = ANY(v_submitted_sections) THEN
            IF v_acc.primary_role <> 'DRIVER' THEN
                RAISE EXCEPTION 'Only DRIVER users can submit COMMERCIAL_GUARANTEE section';
            END IF;
            SELECT * INTO v_drv_rec FROM verification.driver_drafts WHERE request_id = NEW.id;
            IF NOT FOUND OR v_drv_rec.driver_type <> 'INDEPENDENT' THEN
                RAISE EXCEPTION 'COMMERCIAL_GUARANTEE section requires INDEPENDENT driver_type on request %', NEW.id;
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM documents.attachments
                WHERE request_id = NEW.id AND document_type = 'COMMERCIAL_GUARANTEE'
            ) THEN
                RAISE EXCEPTION 'COMMERCIAL_GUARANTEE section on request % requires COMMERCIAL_GUARANTEE document', NEW.id;
            END IF;
        END IF;

        -- Validate COMPANY_DOCS if submitted
        IF 'COMPANY_DOCS' = ANY(v_submitted_sections) THEN
            IF v_acc.primary_role NOT IN ('SHIPPER', 'PARTNER') THEN
                RAISE EXCEPTION 'Only SHIPPER or PARTNER users can submit COMPANY_DOCS section';
            END IF;

            IF v_acc.primary_role = 'SHIPPER' AND NOT EXISTS (
                SELECT 1 FROM profiles.shippers s
                WHERE s.portal_account_id = NEW.portal_account_id AND s.operational_status = 'ACTIVE'
            ) THEN
                RAISE EXCEPTION 'Business shipper upgrade/update requires an ACTIVE verified shipper profile first';
            END IF;

            SELECT * INTO v_cmp_rec FROM verification.company_drafts WHERE request_id = NEW.id;
            IF NOT FOUND
               OR v_cmp_rec.company_role IS NULL
               OR v_cmp_rec.enterprise_name IS NULL OR length(btrim(v_cmp_rec.enterprise_name)) = 0
               OR v_cmp_rec.commercial_registration_number IS NULL OR length(btrim(v_cmp_rec.commercial_registration_number)) = 0
               OR v_cmp_rec.cr_expiry_date IS NULL THEN
                RAISE EXCEPTION 'COMPANY_DOCS draft data on request % is incomplete', NEW.id;
            END IF;

            IF v_cmp_rec.cr_expiry_date < v_sub_date THEN
                RAISE EXCEPTION 'COMPANY commercial registration is expired (%) at submission date (%)', v_cmp_rec.cr_expiry_date, v_sub_date;
            END IF;

            SELECT
                EXISTS (SELECT 1 FROM documents.attachments WHERE request_id = NEW.id AND document_type = 'CR_PDF'),
                (
                    EXISTS (SELECT 1 FROM documents.attachments WHERE request_id = NEW.id AND document_type = 'CR_FRONT')
                    AND EXISTS (SELECT 1 FROM documents.attachments WHERE request_id = NEW.id AND document_type = 'CR_BACK')
                )
            INTO v_has_cr_pdf, v_has_cr_imgs;

            IF NOT (v_has_cr_pdf OR v_has_cr_imgs) THEN
                RAISE EXCEPTION 'COMPANY_DOCS section on request % requires either CR_PDF or both CR_FRONT and CR_BACK documents', NEW.id;
            END IF;

            IF NOT EXISTS (
                SELECT 1 FROM documents.attachments
                WHERE request_id = NEW.id AND document_type = 'TAX_CARD'
            ) THEN
                RAISE EXCEPTION 'COMPANY_DOCS section on request % requires TAX_CARD document', NEW.id;
            END IF;
        END IF;

        -- Validate TRANSPORT_LICENSE if submitted
        IF 'TRANSPORT_LICENSE' = ANY(v_submitted_sections) THEN
            IF v_acc.primary_role <> 'PARTNER' THEN
                RAISE EXCEPTION 'Only PARTNER users can submit TRANSPORT_LICENSE section';
            END IF;
            SELECT * INTO v_cmp_rec FROM verification.company_drafts WHERE request_id = NEW.id;
            IF NOT FOUND
               OR v_cmp_rec.company_role <> 'TRANSPORT_PARTNER'
               OR v_cmp_rec.transport_license_number IS NULL OR length(btrim(v_cmp_rec.transport_license_number)) = 0
               OR v_cmp_rec.transport_license_expiry_date IS NULL THEN
                RAISE EXCEPTION 'TRANSPORT_LICENSE draft data on request % is incomplete', NEW.id;
            END IF;
            IF v_cmp_rec.transport_license_expiry_date < v_sub_date THEN
                RAISE EXCEPTION 'Transport license is expired (%) at submission date (%)',
                    v_cmp_rec.transport_license_expiry_date, v_sub_date;
            END IF;
            IF NOT EXISTS (
                SELECT 1 FROM documents.attachments
                WHERE request_id = NEW.id AND document_type = 'TRANSPORT_LICENSE'
            ) THEN
                RAISE EXCEPTION 'TRANSPORT_LICENSE section on request % requires TRANSPORT_LICENSE document', NEW.id;
            END IF;
        END IF;
    END IF;

    RETURN NEW;
END;
$function$;

-- 6e. verification.decide_dossier (remove p_verified_data, validate rejection_reasons, fix IF FOUND, copy checksum_sha256, audit_events)
DROP FUNCTION IF EXISTS verification.decide_dossier(uuid, uuid, jsonb, jsonb, integer);

CREATE OR REPLACE FUNCTION verification.decide_dossier(
    p_request_id uuid,
    p_staff_id uuid,
    p_section_decisions jsonb,
    p_expected_assignment_version integer DEFAULT NULL::integer
)
RETURNS TABLE(
    request_id uuid,
    dossier_status character varying,
    account_verification_status character varying,
    identity_id uuid,
    company_id uuid,
    shipper_id uuid,
    driver_id uuid,
    partner_id uuid
)
LANGUAGE plpgsql
AS $function$
#variable_conflict use_column
DECLARE
    v_req verification.requests%ROWTYPE;
    v_acc RECORD;
    v_now TIMESTAMPTZ := NOW();

    v_sec RECORD;
    v_dec RECORD;
    v_reason_rec verification.rejection_reasons%ROWTYPE;
    v_norm_decision TEXT;
    v_norm_reject_type TEXT;
    v_final_reason TEXT;
    v_submitted_count INTEGER := 0;

    v_id_draft verification.id_drafts%ROWTYPE;
    v_drv_draft verification.driver_drafts%ROWTYPE;
    v_cmp_draft verification.company_drafts%ROWTYPE;

    v_identity_id UUID;
    v_company_id UUID;
    v_shipper_id UUID;
    v_driver_id UUID;
    v_partner_id UUID;
    v_company_code VARCHAR(20);

    v_pid_status VARCHAR(20);
    v_drv_lic_status VARCHAR(20);
    v_cg_status VARCHAR(20);
    v_cmp_docs_status VARCHAR(20);
    v_tp_lic_status VARCHAR(20);

    v_has_approved BOOLEAN := FALSE;
    v_has_rejected BOOLEAN := FALSE;
    v_dossier_status VARCHAR(20);
    v_acc_verif_status VARCHAR(25);
    v_summary_reason TEXT;
    v_all_required_approved BOOLEAN := FALSE;
    v_pid_approved_now BOOLEAN := FALSE;
    v_drv_approved_now BOOLEAN := FALSE;
    v_cmp_approved_now BOOLEAN := FALSE;
BEGIN
    IF p_section_decisions IS NULL OR jsonb_typeof(p_section_decisions) <> 'array' OR jsonb_array_length(p_section_decisions) = 0 THEN
        RAISE EXCEPTION 'p_section_decisions must be a non-empty JSON array';
    END IF;

    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Verification request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'Verification request % must be in SUBMITTED status to decide (current: %)',
            p_request_id, v_req.status;
    END IF;

    IF v_req.assigned_staff_id IS NOT NULL
       AND v_req.assigned_staff_id <> p_staff_id
       AND v_req.assignment_expires_at > v_now THEN
        RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_CONFLICT: Verification request % is currently assigned to another officer', p_request_id;
    END IF;

    IF p_expected_assignment_version IS NOT NULL THEN
        IF v_req.assigned_staff_id IS DISTINCT FROM p_staff_id
           OR v_req.assignment_expires_at IS NULL
           OR v_req.assignment_expires_at <= v_now
           OR v_req.assignment_version <> p_expected_assignment_version THEN
            RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_STALE: Verification request % assignment is no longer active or version mismatch', p_request_id;
        END IF;
    END IF;

    IF NOT staff.staff_has_permission(p_staff_id, 'verification.manage') THEN
        RAISE EXCEPTION 'Staff member % lacks verification.manage permission for request %',
            p_staff_id, p_request_id;
    END IF;

    SELECT upa.id, upa.user_id, upa.account_type, upa.verification_status, u.primary_role
    INTO v_acc
    FROM identity.user_portal_accounts upa
    JOIN identity.users u ON u.id = upa.user_id
    WHERE upa.id = v_req.portal_account_id
    FOR UPDATE OF upa;

    -- Validate and apply decision for every SUBMITTED section
    FOR v_sec IN
        SELECT * FROM verification.request_sections
        WHERE request_id = p_request_id AND status = 'SUBMITTED'
        FOR UPDATE
    LOOP
        v_submitted_count := v_submitted_count + 1;
        SELECT
            upper(btrim(elem->>'decision')) AS decision,
            NULLIF(upper(btrim(elem->>'rejectionCode')), '') AS rejection_code,
            NULLIF(upper(btrim(elem->>'rejectType')), '') AS reject_type,
            COALESCE(NULLIF(btrim(elem->>'reason'), ''), NULLIF(btrim(elem->>'rejectionReason'), '')) AS reason_text
        INTO v_dec
        FROM jsonb_array_elements(p_section_decisions) elem
        WHERE upper(btrim(COALESCE(NULLIF(elem->>'sectionCode', ''), NULLIF(elem->>'sectionType', ''), ''))) = v_sec.section_type
        LIMIT 1;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Missing decision for SUBMITTED section % on request %',
                v_sec.section_type, p_request_id;
        END IF;

        IF v_dec.decision IN ('APPROVE', 'APPROVED') THEN
            v_norm_decision := 'APPROVED';
        ELSIF v_dec.decision IN ('REJECT', 'REJECTED') THEN
            v_norm_decision := 'REJECTED';
        ELSE
            RAISE EXCEPTION 'Invalid decision % for SUBMITTED section % on request %',
                v_dec.decision, v_sec.section_type, p_request_id;
        END IF;

        IF v_norm_decision = 'REJECTED' THEN
            IF v_dec.rejection_code IS NULL THEN
                RAISE EXCEPTION 'VERIFICATION_INVALID_REJECTION_CODE: rejectionCode is required when rejecting section %',
                    v_sec.section_type;
            END IF;

            SELECT * INTO v_reason_rec
            FROM verification.rejection_reasons rr
            WHERE rr.code = v_dec.rejection_code
              AND rr.is_active = TRUE;

            IF NOT FOUND THEN
                RAISE EXCEPTION 'VERIFICATION_INVALID_REJECTION_CODE: Unknown or inactive rejectionCode %',
                    v_dec.rejection_code;
            END IF;

            IF NOT (v_sec.section_type = ANY(v_reason_rec.applicable_sections)) THEN
                RAISE EXCEPTION 'VERIFICATION_INVALID_REJECTION_CODE: rejectionCode % is not applicable to section %',
                    v_dec.rejection_code, v_sec.section_type;
            END IF;

            v_norm_reject_type := COALESCE(v_dec.reject_type, v_reason_rec.default_reject_type);
            IF v_norm_reject_type NOT IN ('RETRY', 'FINAL') THEN
                RAISE EXCEPTION 'VERIFICATION_INVALID_REJECT_TYPE: Invalid rejectType % for section %',
                    v_norm_reject_type, v_sec.section_type;
            END IF;

            IF v_reason_rec.default_reject_type = 'FINAL' AND v_norm_reject_type <> 'FINAL' THEN
                RAISE EXCEPTION 'VERIFICATION_INVALID_REJECT_TYPE: rejectionCode % requires FINAL rejectType',
                    v_dec.rejection_code;
            END IF;

            v_final_reason := COALESCE(v_dec.reason_text, v_reason_rec.title_ar);

            UPDATE verification.request_sections
            SET status = 'REJECTED',
                rejection_reason = v_final_reason,
                reject_type = v_norm_reject_type,
                rejection_code = v_dec.rejection_code,
                reviewed_by_staff_id = p_staff_id,
                reviewed_at = v_now
            WHERE id = v_sec.id;
        ELSE
            UPDATE verification.request_sections
            SET status = 'APPROVED',
                rejection_reason = NULL,
                reject_type = NULL,
                rejection_code = NULL,
                reviewed_by_staff_id = p_staff_id,
                reviewed_at = v_now
            WHERE id = v_sec.id;
        END IF;
    END LOOP;

    IF v_submitted_count = 0 THEN
        RAISE EXCEPTION 'No SUBMITTED sections found on request %', p_request_id;
    END IF;

    -- Load updated section statuses & whether each group was approved in THIS decision
    SELECT status INTO v_pid_status FROM verification.request_sections WHERE request_id = p_request_id AND section_type = 'PERSONAL_ID';
    SELECT status INTO v_drv_lic_status FROM verification.request_sections WHERE request_id = p_request_id AND section_type = 'DRIVER_LICENSE';
    SELECT status INTO v_cg_status FROM verification.request_sections WHERE request_id = p_request_id AND section_type = 'COMMERCIAL_GUARANTEE';
    SELECT status INTO v_cmp_docs_status FROM verification.request_sections WHERE request_id = p_request_id AND section_type = 'COMPANY_DOCS';
    SELECT status INTO v_tp_lic_status FROM verification.request_sections WHERE request_id = p_request_id AND section_type = 'TRANSPORT_LICENSE';

    v_pid_approved_now := EXISTS (
        SELECT 1 FROM jsonb_array_elements(p_section_decisions) elem
        WHERE upper(btrim(COALESCE(NULLIF(elem->>'sectionCode', ''), NULLIF(elem->>'sectionType', ''), ''))) = 'PERSONAL_ID'
          AND upper(btrim(elem->>'decision')) IN ('APPROVE', 'APPROVED')
    );
    v_drv_approved_now := EXISTS (
        SELECT 1 FROM jsonb_array_elements(p_section_decisions) elem
        WHERE upper(btrim(COALESCE(NULLIF(elem->>'sectionCode', ''), NULLIF(elem->>'sectionType', ''), ''))) IN ('DRIVER_LICENSE', 'COMMERCIAL_GUARANTEE')
          AND upper(btrim(elem->>'decision')) IN ('APPROVE', 'APPROVED')
    );
    v_cmp_approved_now := EXISTS (
        SELECT 1 FROM jsonb_array_elements(p_section_decisions) elem
        WHERE upper(btrim(COALESCE(NULLIF(elem->>'sectionCode', ''), NULLIF(elem->>'sectionType', ''), ''))) IN ('COMPANY_DOCS', 'TRANSPORT_LICENSE')
          AND upper(btrim(elem->>'decision')) IN ('APPROVE', 'APPROVED')
    );

    -- 1. Activate PERSONAL_ID if APPROVED
    SELECT pi.id INTO v_identity_id FROM profiles.identities pi WHERE pi.user_id = v_req.user_id;
    IF v_pid_status = 'APPROVED' AND (v_pid_approved_now OR v_identity_id IS NULL) THEN
        SELECT * INTO v_id_draft FROM verification.id_drafts WHERE request_id = p_request_id;
        IF FOUND THEN
            IF v_identity_id IS NULL THEN
                INSERT INTO profiles.identities (
                    user_id, source_request_id,
                    first_name, second_name, third_name, last_name,
                    id_document_type, nationality_code, id_number, id_issuing_authority,
                    id_issue_date, id_expiry_date, place_of_birth, date_of_birth,
                    approved_by_staff_id, approved_at
                ) VALUES (
                    v_req.user_id, p_request_id,
                    v_id_draft.first_name, v_id_draft.second_name, v_id_draft.third_name, v_id_draft.last_name,
                    v_id_draft.id_document_type, v_id_draft.nationality_code, v_id_draft.id_number, v_id_draft.id_issuing_authority,
                    v_id_draft.id_issue_date, v_id_draft.id_expiry_date, v_id_draft.place_of_birth, v_id_draft.date_of_birth,
                    p_staff_id, v_now
                )
                RETURNING id INTO v_identity_id;
            ELSE
                UPDATE profiles.identities
                SET source_request_id = p_request_id,
                    first_name = v_id_draft.first_name,
                    second_name = v_id_draft.second_name,
                    third_name = v_id_draft.third_name,
                    last_name = v_id_draft.last_name,
                    id_document_type = v_id_draft.id_document_type,
                    nationality_code = v_id_draft.nationality_code,
                    id_number = v_id_draft.id_number,
                    id_issuing_authority = v_id_draft.id_issuing_authority,
                    id_issue_date = v_id_draft.id_issue_date,
                    id_expiry_date = v_id_draft.id_expiry_date,
                    place_of_birth = v_id_draft.place_of_birth,
                    date_of_birth = v_id_draft.date_of_birth,
                    operational_status = 'ACTIVE',
                    status_reason = NULL,
                    approved_by_staff_id = p_staff_id,
                    approved_at = v_now
                WHERE id = v_identity_id;
            END IF;

            IF EXISTS (SELECT 1 FROM documents.attachments WHERE request_id = p_request_id AND document_type IN ('ID_FRONT', 'ID_BACK', 'SELFIE_WITH_ID')) THEN
                UPDATE documents.approved_attachments aa
                SET is_current = FALSE, superseded_at = v_now, updated_at = v_now
                WHERE aa.entity_type = 'PERSONAL_ID'
                  AND aa.owner_id = v_identity_id
                  AND aa.is_current = TRUE
                  AND aa.document_type IN ('ID_FRONT', 'ID_BACK', 'SELFIE_WITH_ID');

                INSERT INTO documents.approved_attachments (
                    id, entity_type, owner_id, user_id, portal_account_id, source_request_id,
                    document_type, file_storage_key, mime_type, file_size_bytes, checksum_sha256,
                    expiry_date, is_current, superseded_at,
                    approved_by_staff_id, approved_at, created_at, updated_at
                )
                SELECT
                    a.id, 'PERSONAL_ID', v_identity_id, v_req.user_id, v_req.portal_account_id, p_request_id,
                    a.document_type, a.file_storage_key, a.mime_type, a.file_size_bytes, a.checksum_sha256,
                    v_id_draft.id_expiry_date, TRUE, NULL,
                    p_staff_id, v_now, v_now, v_now
                FROM documents.attachments a
                WHERE a.request_id = p_request_id
                  AND a.document_type IN ('ID_FRONT', 'ID_BACK', 'SELFIE_WITH_ID');

                PERFORM set_config('hamoola.allow_attachment_cleanup', 'true', true);
                DELETE FROM documents.attachments
                WHERE request_id = p_request_id
                  AND document_type IN ('ID_FRONT', 'ID_BACK', 'SELFIE_WITH_ID');
            END IF;

            IF v_acc.primary_role = 'SHIPPER' THEN
                SELECT s.id INTO v_shipper_id FROM profiles.shippers s WHERE s.portal_account_id = v_req.portal_account_id;
                IF v_shipper_id IS NULL THEN
                    INSERT INTO profiles.shippers (
                        portal_account_id, shipper_type, personal_identity_id, commercial_entity_id,
                        source_request_id, approved_by_staff_id, approved_at
                    ) VALUES (
                        v_req.portal_account_id, 'INDIVIDUAL', v_identity_id, NULL,
                        p_request_id, p_staff_id, v_now
                    )
                    RETURNING id INTO v_shipper_id;
                END IF;
            END IF;
        END IF;
    END IF;

    -- 2. Activate DRIVER if all required driver sections + PERSONAL_ID are APPROVED
    IF v_acc.primary_role = 'DRIVER' AND v_pid_status = 'APPROVED' AND v_drv_lic_status = 'APPROVED' THEN
        SELECT * INTO v_drv_draft FROM verification.driver_drafts WHERE request_id = p_request_id;
        IF FOUND THEN
            SELECT d.id INTO v_driver_id FROM profiles.drivers d WHERE d.portal_account_id = v_req.portal_account_id;
            IF (v_drv_draft.driver_type <> 'INDEPENDENT' OR v_cg_status = 'APPROVED') AND (v_drv_approved_now OR v_driver_id IS NULL) THEN
                IF v_driver_id IS NULL THEN
                    IF v_acc.account_type = 'DRIVER' THEN
                        UPDATE identity.user_portal_accounts
                        SET account_type = CASE COALESCE(v_drv_draft.driver_type, 'FLEET')
                                WHEN 'INDEPENDENT' THEN 'DRIVER_INDEPENDENT'
                                ELSE 'DRIVER_FLEET'
                            END
                        WHERE id = v_req.portal_account_id;
                    END IF;
                    INSERT INTO profiles.drivers (
                        portal_account_id, personal_identity_id, source_request_id,
                        driver_type, license_number, license_category, license_expiry_date,
                        approved_by_staff_id, approved_at
                    ) VALUES (
                        v_req.portal_account_id, v_identity_id, p_request_id,
                        v_drv_draft.driver_type, v_drv_draft.license_number, v_drv_draft.license_category, v_drv_draft.license_expiry_date,
                        p_staff_id, v_now
                    )
                    RETURNING id INTO v_driver_id;
                ELSE
                    UPDATE profiles.drivers
                    SET license_number = v_drv_draft.license_number,
                        license_category = v_drv_draft.license_category,
                        license_expiry_date = v_drv_draft.license_expiry_date,
                        operational_status = 'ACTIVE',
                        status_reason = NULL,
                        approved_by_staff_id = p_staff_id,
                        approved_at = v_now
                    WHERE id = v_driver_id;
                END IF;

                IF EXISTS (SELECT 1 FROM documents.attachments WHERE request_id = p_request_id AND document_type IN ('LICENSE_FRONT', 'LICENSE_BACK', 'COMMERCIAL_GUARANTEE')) THEN
                    UPDATE documents.approved_attachments aa
                    SET is_current = FALSE, superseded_at = v_now, updated_at = v_now
                    WHERE aa.entity_type = 'DRIVER'
                      AND aa.owner_id = v_driver_id
                      AND aa.is_current = TRUE
                      AND aa.document_type IN (
                          SELECT a.document_type FROM documents.attachments a
                          WHERE a.request_id = p_request_id
                            AND a.document_type IN ('LICENSE_FRONT', 'LICENSE_BACK', 'COMMERCIAL_GUARANTEE')
                      );

                    INSERT INTO documents.approved_attachments (
                        id, entity_type, owner_id, user_id, portal_account_id, source_request_id,
                        document_type, file_storage_key, mime_type, file_size_bytes, checksum_sha256,
                        expiry_date, is_current, superseded_at,
                        approved_by_staff_id, approved_at, created_at, updated_at
                    )
                    SELECT
                        a.id, 'DRIVER', v_driver_id, v_req.user_id, v_req.portal_account_id, p_request_id,
                        a.document_type, a.file_storage_key, a.mime_type, a.file_size_bytes, a.checksum_sha256,
                        CASE WHEN a.document_type IN ('LICENSE_FRONT', 'LICENSE_BACK') THEN v_drv_draft.license_expiry_date ELSE NULL END,
                        TRUE, NULL,
                        p_staff_id, v_now, v_now, v_now
                    FROM documents.attachments a
                    WHERE a.request_id = p_request_id
                      AND a.document_type IN ('LICENSE_FRONT', 'LICENSE_BACK', 'COMMERCIAL_GUARANTEE');

                    PERFORM set_config('hamoola.allow_attachment_cleanup', 'true', true);
                    DELETE FROM documents.attachments
                    WHERE request_id = p_request_id
                      AND document_type IN ('LICENSE_FRONT', 'LICENSE_BACK', 'COMMERCIAL_GUARANTEE');
                END IF;
            END IF;
        END IF;
    END IF;

    -- 3. Activate COMPANY if all required company sections + PERSONAL_ID are APPROVED
    IF v_acc.primary_role IN ('SHIPPER', 'PARTNER') AND v_pid_status = 'APPROVED' AND v_cmp_docs_status = 'APPROVED' THEN
        SELECT * INTO v_cmp_draft FROM verification.company_drafts WHERE request_id = p_request_id;
        IF FOUND THEN
            SELECT c.id INTO v_company_id FROM profiles.companies c WHERE c.source_request_id = p_request_id;
            IF (v_cmp_draft.company_role <> 'TRANSPORT_PARTNER' OR v_tp_lic_status = 'APPROVED') AND (v_cmp_approved_now OR v_company_id IS NULL) THEN
                IF v_company_id IS NULL THEN
                    INSERT INTO profiles.companies (
                        personal_identity_id, source_request_id,
                        enterprise_name, commercial_registration_number, cr_expiry_date,
                        approved_by_staff_id, approved_at
                    ) VALUES (
                        v_identity_id, p_request_id,
                        v_cmp_draft.enterprise_name, v_cmp_draft.commercial_registration_number, v_cmp_draft.cr_expiry_date,
                        p_staff_id, v_now
                    )
                    RETURNING id INTO v_company_id;
                ELSE
                    UPDATE profiles.companies
                    SET enterprise_name = v_cmp_draft.enterprise_name,
                        commercial_registration_number = v_cmp_draft.commercial_registration_number,
                        cr_expiry_date = v_cmp_draft.cr_expiry_date,
                        operational_status = 'ACTIVE',
                        status_reason = NULL,
                        approved_by_staff_id = p_staff_id,
                        approved_at = v_now
                    WHERE id = v_company_id;
                END IF;

                IF v_cmp_draft.company_role = 'BUSINESS_SHIPPER' THEN
                    UPDATE profiles.shippers
                    SET shipper_type = 'BUSINESS',
                        commercial_entity_id = v_company_id,
                        source_request_id = p_request_id,
                        operational_status = 'ACTIVE',
                        status_reason = NULL,
                        approved_by_staff_id = p_staff_id,
                        approved_at = v_now
                    WHERE portal_account_id = v_req.portal_account_id
                    RETURNING id INTO v_shipper_id;
                ELSIF v_cmp_draft.company_role = 'TRANSPORT_PARTNER' THEN
                    SELECT p.id, p.company_code INTO v_partner_id, v_company_code
                    FROM profiles.partners p WHERE p.portal_account_id = v_req.portal_account_id;
                    IF v_partner_id IS NULL THEN
                        v_company_code := verification.generate_partner_company_code();
                        INSERT INTO profiles.partners (
                            portal_account_id, commercial_entity_id, source_request_id,
                            company_code, transport_license_number, transport_license_expiry_date,
                            approved_by_staff_id, approved_at
                        ) VALUES (
                            v_req.portal_account_id, v_company_id, p_request_id,
                            v_company_code, v_cmp_draft.transport_license_number, v_cmp_draft.transport_license_expiry_date,
                            p_staff_id, v_now
                        )
                        RETURNING id INTO v_partner_id;
                    ELSE
                        UPDATE profiles.partners
                        SET transport_license_number = v_cmp_draft.transport_license_number,
                            transport_license_expiry_date = v_cmp_draft.transport_license_expiry_date,
                            operational_status = 'ACTIVE',
                            status_reason = NULL,
                            approved_by_staff_id = p_staff_id,
                            approved_at = v_now
                        WHERE id = v_partner_id;
                    END IF;
                END IF;

                IF EXISTS (SELECT 1 FROM documents.attachments WHERE request_id = p_request_id AND document_type IN ('CR_FRONT', 'CR_BACK', 'CR_PDF', 'TAX_CARD', 'TRANSPORT_LICENSE')) THEN
                    UPDATE documents.approved_attachments aa
                    SET is_current = FALSE, superseded_at = v_now, updated_at = v_now
                    WHERE aa.entity_type = 'COMPANY'
                      AND aa.owner_id = v_company_id
                      AND aa.is_current = TRUE
                      AND (
                          aa.document_type IN (
                              SELECT a.document_type FROM documents.attachments a
                              WHERE a.request_id = p_request_id
                                AND a.document_type IN ('CR_FRONT', 'CR_BACK', 'CR_PDF', 'TAX_CARD', 'TRANSPORT_LICENSE')
                          )
                          OR (
                              aa.document_type IN ('CR_PDF', 'CR_FRONT', 'CR_BACK')
                              AND EXISTS (
                                  SELECT 1 FROM documents.attachments a
                                  WHERE a.request_id = p_request_id
                                    AND a.document_type IN ('CR_PDF', 'CR_FRONT', 'CR_BACK')
                              )
                          )
                      );

                    INSERT INTO documents.approved_attachments (
                        id, entity_type, owner_id, user_id, portal_account_id, source_request_id,
                        document_type, file_storage_key, mime_type, file_size_bytes, checksum_sha256,
                        expiry_date, is_current, superseded_at,
                        approved_by_staff_id, approved_at, created_at, updated_at
                    )
                    SELECT
                        a.id, 'COMPANY', v_company_id, v_req.user_id, v_req.portal_account_id, p_request_id,
                        a.document_type, a.file_storage_key, a.mime_type, a.file_size_bytes, a.checksum_sha256,
                        CASE
                            WHEN a.document_type IN ('CR_FRONT', 'CR_BACK', 'CR_PDF') THEN v_cmp_draft.cr_expiry_date
                            WHEN a.document_type = 'TRANSPORT_LICENSE' THEN v_cmp_draft.transport_license_expiry_date
                            ELSE NULL
                        END,
                        TRUE, NULL,
                        p_staff_id, v_now, v_now, v_now
                    FROM documents.attachments a
                    WHERE a.request_id = p_request_id
                      AND a.document_type IN ('CR_FRONT', 'CR_BACK', 'CR_PDF', 'TAX_CARD', 'TRANSPORT_LICENSE');

                    PERFORM set_config('hamoola.allow_attachment_cleanup', 'true', true);
                    DELETE FROM documents.attachments
                    WHERE request_id = p_request_id
                      AND document_type IN ('CR_FRONT', 'CR_BACK', 'CR_PDF', 'TAX_CARD', 'TRANSPORT_LICENSE');
                END IF;
            END IF;
        END IF;
    END IF;

    -- 4. Compute required-section completeness and dossier overall status
    IF v_acc.primary_role = 'DRIVER' THEN
        IF v_drv_draft.request_id IS NULL THEN
            SELECT * INTO v_drv_draft FROM verification.driver_drafts WHERE request_id = p_request_id;
        END IF;
        v_all_required_approved := (v_pid_status = 'APPROVED')
            AND (v_drv_lic_status = 'APPROVED')
            AND (COALESCE(v_drv_draft.driver_type, 'FLEET') <> 'INDEPENDENT' OR v_cg_status = 'APPROVED');
    ELSIF v_acc.primary_role = 'PARTNER' THEN
        v_all_required_approved := (v_pid_status = 'APPROVED')
            AND (v_cmp_docs_status = 'APPROVED')
            AND (v_tp_lic_status = 'APPROVED');
    ELSIF v_acc.primary_role = 'SHIPPER' THEN
        v_all_required_approved := (v_pid_status = 'APPROVED')
            AND (v_cmp_docs_status IS NULL OR v_cmp_docs_status IN ('NOT_SUBMITTED', 'DRAFT', 'APPROVED'));
    ELSE
        v_all_required_approved := (v_pid_status = 'APPROVED');
    END IF;

    SELECT
        EXISTS (SELECT 1 FROM verification.request_sections WHERE request_id = p_request_id AND status = 'APPROVED'),
        EXISTS (SELECT 1 FROM verification.request_sections WHERE request_id = p_request_id AND status = 'REJECTED'),
        string_agg(DISTINCT rejection_reason, ' | ') FILTER (WHERE status = 'REJECTED' AND rejection_reason IS NOT NULL)
    INTO v_has_approved, v_has_rejected, v_summary_reason
    FROM verification.request_sections
    WHERE request_id = p_request_id;

    IF v_has_rejected AND v_has_approved THEN
        v_dossier_status := 'PARTIALLY_REJECTED';
    ELSIF v_has_rejected THEN
        v_dossier_status := 'REJECTED';
    ELSIF v_has_approved THEN
        v_dossier_status := 'APPROVED';
        v_summary_reason := NULL;
    ELSE
        v_dossier_status := 'REJECTED';
    END IF;

    UPDATE verification.requests
    SET status = v_dossier_status,
        reviewed_by_staff_id = p_staff_id,
        reviewed_at = v_now,
        rejection_reason = v_summary_reason,
        assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = assignment_version + 1
    WHERE id = p_request_id;

    -- 5. Sync identity.user_portal_accounts
    IF v_dossier_status = 'APPROVED' AND v_all_required_approved THEN
        v_acc_verif_status := 'VERIFIED';
        UPDATE identity.user_portal_accounts
        SET verification_status = 'VERIFIED',
            verified_at = COALESCE(verified_at, v_now),
            account_type = CASE
                WHEN v_acc.primary_role = 'DRIVER' THEN
                    CASE COALESCE(v_drv_draft.driver_type, 'FLEET') WHEN 'INDEPENDENT' THEN 'DRIVER_INDEPENDENT' ELSE 'DRIVER_FLEET' END
                WHEN v_acc.primary_role = 'SHIPPER' AND v_cmp_docs_status = 'APPROVED' THEN 'SHIPPER_BUSINESS'
                WHEN v_acc.primary_role = 'SHIPPER' THEN 'SHIPPER_INDIVIDUAL'
                WHEN v_acc.primary_role = 'PARTNER' AND v_cmp_docs_status = 'APPROVED' THEN 'TRANSPORT_PARTNER'
                ELSE account_type
            END
        WHERE id = v_req.portal_account_id;
    ELSE
        IF v_acc.primary_role = 'SHIPPER' AND v_pid_status = 'APPROVED' AND v_acc.verification_status = 'VERIFIED' THEN
            v_acc_verif_status := 'VERIFIED';
        ELSIF v_has_rejected AND v_acc.verification_status IN ('UNDER_REVIEW', 'UNVERIFIED', 'REJECTED') THEN
            v_acc_verif_status := 'REJECTED';
            UPDATE identity.user_portal_accounts
            SET verification_status = 'REJECTED',
                verified_at = NULL
            WHERE id = v_req.portal_account_id;
        ELSIF NOT v_all_required_approved AND v_acc.verification_status = 'UNDER_REVIEW' THEN
            v_acc_verif_status := 'UNVERIFIED';
            UPDATE identity.user_portal_accounts
            SET verification_status = 'UNVERIFIED',
                verified_at = NULL
            WHERE id = v_req.portal_account_id;
        ELSE
            v_acc_verif_status := v_acc.verification_status;
        END IF;
    END IF;

    INSERT INTO audit.logs (
        actor_type, actor_id, permission_used, action_code,
        target_schema, target_table, target_id,
        reason, metadata
    ) VALUES (
        'STAFF', p_staff_id, 'verification.manage', 'VERIFICATION_DOSSIER_DECIDED',
        'verification', 'requests', p_request_id,
        v_summary_reason,
        jsonb_build_object(
            'dossier_status', v_dossier_status,
            'portal_account_id', v_req.portal_account_id,
            'decisions', p_section_decisions
        )
    );

    INSERT INTO verification.audit_events (
        request_id, section_code, event_type, actor_type, actor_id, payload
    ) VALUES (
        p_request_id,
        NULL,
        'DOSSIER_DECIDED',
        'STAFF',
        p_staff_id,
        jsonb_build_object(
            'dossier_status', v_dossier_status,
            'account_verification_status', v_acc_verif_status,
            'decisions', p_section_decisions
        )
    );

    RETURN QUERY SELECT
        p_request_id,
        v_dossier_status,
        v_acc_verif_status,
        v_identity_id,
        v_company_id,
        v_shipper_id,
        v_driver_id,
        v_partner_id;
END;
$function$;

-- 6f. verification.return_request_to_queue (clean 3-arg signature + audit_events)
DROP FUNCTION IF EXISTS verification.return_request_to_queue(uuid, uuid, integer, jsonb, text, boolean, integer);

CREATE OR REPLACE FUNCTION verification.return_request_to_queue(
    p_request_id uuid,
    p_staff_id uuid,
    p_expected_assignment_version integer DEFAULT NULL::integer
)
RETURNS verification.requests
LANGUAGE plpgsql
AS $function$
#variable_conflict use_column
DECLARE
    v_req verification.requests%ROWTYPE;
    v_now TIMESTAMPTZ := NOW();
    v_is_active_assignee BOOLEAN := FALSE;
    v_is_super_admin BOOLEAN := staff.is_super_admin(p_staff_id);
    v_prev_staff_id UUID;
    v_had_active_lease BOOLEAN := FALSE;
    v_cooldown_minutes INTEGER := verification.get_cooldown_minutes();
    v_blocked_until TIMESTAMPTZ := NULL;
BEGIN
    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_RETURN_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    v_is_active_assignee := v_req.assigned_staff_id = p_staff_id
        AND v_req.assignment_expires_at IS NOT NULL
        AND v_req.assignment_expires_at > v_now;

    IF NOT v_is_active_assignee AND NOT v_is_super_admin THEN
        RAISE EXCEPTION 'VERIFICATION_RETURN_FORBIDDEN: Staff % cannot return request %', p_staff_id, p_request_id;
    END IF;

    IF p_expected_assignment_version IS NOT NULL AND v_req.assignment_version <> p_expected_assignment_version THEN
        RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_STALE: Assignment version mismatch for request %', p_request_id;
    END IF;

    v_prev_staff_id := v_req.assigned_staff_id;
    v_had_active_lease := v_prev_staff_id IS NOT NULL
        AND v_req.assignment_expires_at IS NOT NULL
        AND v_req.assignment_expires_at > v_now;

    UPDATE verification.requests
    SET assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = assignment_version + 1
    WHERE id = p_request_id
    RETURNING * INTO v_req;

    IF v_had_active_lease
       AND v_prev_staff_id IS NOT NULL
       AND v_prev_staff_id <> p_staff_id
       AND v_is_super_admin
       AND NOT staff.is_super_admin(v_prev_staff_id) THEN
        IF v_cooldown_minutes > 0 THEN
            v_blocked_until := v_now + make_interval(mins => v_cooldown_minutes);
        END IF;

        INSERT INTO verification.staff_queue_restrictions (
            request_id, staff_id, blocked_until, reason_code, pending_notice_type, notice_created_at
        ) VALUES (
            p_request_id,
            v_prev_staff_id,
            v_blocked_until,
            'UNLOCKED_BY_ADMIN',
            'UNLOCKED_BY_ADMIN',
            v_now
        )
        ON CONFLICT (request_id, staff_id) DO UPDATE SET
            blocked_until = EXCLUDED.blocked_until,
            reason_code = EXCLUDED.reason_code,
            pending_notice_type = EXCLUDED.pending_notice_type,
            notice_created_at = EXCLUDED.notice_created_at,
            updated_at = v_now;
    END IF;

    INSERT INTO verification.audit_events (
        request_id, section_code, event_type, actor_type, actor_id, payload
    ) VALUES (
        p_request_id,
        NULL,
        'REQUEST_RETURNED_TO_QUEUE',
        'STAFF',
        p_staff_id,
        jsonb_build_object(
            'previous_staff_id', v_prev_staff_id,
            'assignment_version', v_req.assignment_version
        )
    );

    RETURN v_req;
END;
$function$;

-- 6g. verification.pick_request (remove review_draft_* + log audit_events)
CREATE OR REPLACE FUNCTION verification.pick_request(
    p_request_id uuid,
    p_staff_id uuid,
    p_timeout_minutes integer,
    p_max_active integer,
    p_ignore_max_limit boolean DEFAULT false
)
RETURNS verification.requests
LANGUAGE plpgsql
AS $function$
#variable_conflict use_column
DECLARE
    v_req verification.requests%ROWTYPE;
    v_now TIMESTAMPTZ := NOW();
    v_cooldown_minutes INTEGER := verification.get_cooldown_minutes();
    v_blocked_until TIMESTAMPTZ := NULL;
    v_active_count INTEGER;
    v_is_super_admin BOOLEAN := staff.is_super_admin(p_staff_id);
BEGIN
    IF p_timeout_minutes IS NULL OR p_timeout_minutes < 1 THEN
        RAISE EXCEPTION 'VERIFICATION_INVALID_TIMEOUT: timeout must be >= 1 minute';
    END IF;
    IF p_max_active IS NULL OR p_max_active < 1 THEN
        RAISE EXCEPTION 'VERIFICATION_INVALID_MAX_ACTIVE: max_active must be >= 1';
    END IF;

    IF NOT staff.staff_has_permission(p_staff_id, 'verification.manage') THEN
        RAISE EXCEPTION 'VERIFICATION_PICK_FORBIDDEN: Employee % lacks verification.manage', p_staff_id;
    END IF;

    IF v_cooldown_minutes > 0 THEN
        v_blocked_until := v_now + make_interval(mins => v_cooldown_minutes);
    END IF;

    WITH expired_local AS (
        SELECT r.id, r.assigned_staff_id AS prev_staff_id
        FROM verification.requests r
        WHERE r.status = 'SUBMITTED'
          AND r.assigned_staff_id IS NOT NULL
          AND r.assignment_expires_at <= v_now
          AND (r.id = p_request_id OR r.assigned_staff_id = p_staff_id)
        FOR UPDATE OF r
    ),
    updated_local AS (
        UPDATE verification.requests r
        SET assigned_staff_id = NULL,
            assigned_at = NULL,
            assignment_expires_at = NULL,
            assignment_version = r.assignment_version + 1
        FROM expired_local el
        WHERE r.id = el.id
        RETURNING el.id AS request_id, el.prev_staff_id
    )
    INSERT INTO verification.staff_queue_restrictions (
        request_id, staff_id, blocked_until, reason_code, pending_notice_type, notice_created_at
    )
    SELECT
        ul.request_id,
        ul.prev_staff_id,
        v_blocked_until,
        'EXPIRED',
        'EXPIRED',
        v_now
    FROM updated_local ul
    WHERE NOT staff.is_super_admin(ul.prev_staff_id)
    ON CONFLICT (request_id, staff_id) DO UPDATE SET
        blocked_until = EXCLUDED.blocked_until,
        reason_code = EXCLUDED.reason_code,
        pending_notice_type = EXCLUDED.pending_notice_type,
        notice_created_at = EXCLUDED.notice_created_at,
        updated_at = v_now;

    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_PICK_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    IF v_req.assigned_staff_id = p_staff_id
       AND v_req.assignment_expires_at IS NOT NULL
       AND v_req.assignment_expires_at > v_now THEN
        RETURN v_req;
    END IF;

    IF v_req.assigned_staff_id IS NOT NULL
       AND v_req.assigned_staff_id <> p_staff_id
       AND v_req.assignment_expires_at > v_now THEN
        RAISE EXCEPTION 'VERIFICATION_PICK_ALREADY_ASSIGNED: Request % is already assigned', p_request_id;
    END IF;

    IF NOT v_is_super_admin THEN
        IF EXISTS (
            SELECT 1
            FROM verification.staff_queue_restrictions sr
            WHERE sr.staff_id = p_staff_id
              AND sr.request_id = p_request_id
              AND sr.blocked_until IS NOT NULL
              AND sr.blocked_until > v_now
        ) THEN
            RAISE EXCEPTION 'VERIFICATION_PICK_COOLDOWN_ACTIVE: Request % is in cooldown for employee %', p_request_id, p_staff_id;
        END IF;
    END IF;

    IF NOT COALESCE(p_ignore_max_limit, FALSE) THEN
        SELECT COUNT(*)::int INTO v_active_count
        FROM verification.requests r
        WHERE r.status = 'SUBMITTED'
          AND r.assigned_staff_id = p_staff_id
          AND r.assignment_expires_at > v_now
          AND r.id <> p_request_id;

        IF v_active_count >= p_max_active THEN
            RAISE EXCEPTION 'VERIFICATION_PICK_MAX_ACTIVE_REACHED: Staff % already holds % active requests', p_staff_id, v_active_count;
        END IF;
    END IF;

    UPDATE verification.requests
    SET assigned_staff_id = p_staff_id,
        assigned_at = v_now,
        assignment_expires_at = v_now + make_interval(mins => p_timeout_minutes),
        assignment_version = assignment_version + 1
    WHERE id = p_request_id
    RETURNING * INTO v_req;

    INSERT INTO verification.audit_events (
        request_id, section_code, event_type, actor_type, actor_id, payload
    ) VALUES (
        p_request_id,
        NULL,
        'REQUEST_PICKED',
        'STAFF',
        p_staff_id,
        jsonb_build_object(
            'assignment_version', v_req.assignment_version,
            'assignment_expires_at', v_req.assignment_expires_at
        )
    );

    RETURN v_req;
END;
$function$;

-- 6h. verification.takeover_request (remove review_draft_* + log audit_events)
CREATE OR REPLACE FUNCTION verification.takeover_request(
    p_request_id uuid,
    p_actor_staff_id uuid,
    p_timeout_minutes integer,
    p_max_active integer,
    p_ignore_max_limit boolean DEFAULT false,
    p_cooldown_minutes integer DEFAULT 5
)
RETURNS verification.requests
LANGUAGE plpgsql
AS $function$
#variable_conflict use_column
DECLARE
    v_req verification.requests%ROWTYPE;
    v_now TIMESTAMPTZ := NOW();
    v_active_count INTEGER;
    v_prev_staff_id UUID;
    v_prev_expires_at TIMESTAMPTZ;
    v_effective_cooldown INTEGER := LEAST(GREATEST(COALESCE(p_cooldown_minutes, 5), 0), 120);
    v_blocked_until TIMESTAMPTZ := NULL;
BEGIN
    IF p_timeout_minutes IS NULL OR p_timeout_minutes < 1 THEN
        RAISE EXCEPTION 'VERIFICATION_INVALID_TIMEOUT: timeout must be >= 1 minute';
    END IF;
    IF p_max_active IS NULL OR p_max_active < 1 THEN
        RAISE EXCEPTION 'VERIFICATION_INVALID_MAX_ACTIVE: max_active must be >= 1';
    END IF;

    IF NOT staff.is_super_admin(p_actor_staff_id) THEN
        RAISE EXCEPTION 'VERIFICATION_TAKEOVER_FORBIDDEN: Employee % lacks SUPER_ADMIN role', p_actor_staff_id;
    END IF;

    IF v_effective_cooldown > 0 THEN
        v_blocked_until := v_now + make_interval(mins => v_effective_cooldown);
    END IF;

    WITH expired_local AS (
        SELECT r.id, r.assigned_staff_id AS prev_staff_id
        FROM verification.requests r
        WHERE r.status = 'SUBMITTED'
          AND r.assigned_staff_id IS NOT NULL
          AND r.assignment_expires_at <= v_now
          AND (r.id = p_request_id OR r.assigned_staff_id = p_actor_staff_id)
        FOR UPDATE OF r
    ),
    updated_local AS (
        UPDATE verification.requests r
        SET assigned_staff_id = NULL,
            assigned_at = NULL,
            assignment_expires_at = NULL,
            assignment_version = r.assignment_version + 1
        FROM expired_local el
        WHERE r.id = el.id
        RETURNING el.id AS request_id, el.prev_staff_id
    )
    INSERT INTO verification.staff_queue_restrictions (
        request_id, staff_id, blocked_until, reason_code, pending_notice_type, notice_created_at
    )
    SELECT
        ul.request_id,
        ul.prev_staff_id,
        v_blocked_until,
        'EXPIRED',
        'EXPIRED',
        v_now
    FROM updated_local ul
    WHERE NOT staff.is_super_admin(ul.prev_staff_id)
    ON CONFLICT (request_id, staff_id) DO UPDATE SET
        blocked_until = EXCLUDED.blocked_until,
        reason_code = EXCLUDED.reason_code,
        pending_notice_type = EXCLUDED.pending_notice_type,
        notice_created_at = EXCLUDED.notice_created_at,
        updated_at = v_now;

    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_TAKEOVER_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    IF NOT COALESCE(p_ignore_max_limit, FALSE) THEN
        SELECT COUNT(*)::int INTO v_active_count
        FROM verification.requests r
        WHERE r.status = 'SUBMITTED'
          AND r.assigned_staff_id = p_actor_staff_id
          AND r.assignment_expires_at > v_now
          AND r.id <> p_request_id;

        IF v_active_count >= p_max_active THEN
            RAISE EXCEPTION 'VERIFICATION_PICK_MAX_ACTIVE_REACHED: Staff % already holds % active requests', p_actor_staff_id, v_active_count;
        END IF;
    END IF;

    v_prev_staff_id := v_req.assigned_staff_id;
    v_prev_expires_at := v_req.assignment_expires_at;

    UPDATE verification.requests
    SET assigned_staff_id = p_actor_staff_id,
        assigned_at = v_now,
        assignment_expires_at = v_now + make_interval(mins => p_timeout_minutes),
        assignment_version = assignment_version + 1
    WHERE id = p_request_id
    RETURNING * INTO v_req;

    IF v_prev_staff_id IS NOT NULL
       AND v_prev_staff_id <> p_actor_staff_id
       AND v_prev_expires_at IS NOT NULL
       AND v_prev_expires_at > v_now
       AND NOT staff.is_super_admin(v_prev_staff_id) THEN
        INSERT INTO verification.staff_queue_restrictions (
            request_id, staff_id, blocked_until, reason_code, pending_notice_type, notice_created_at
        ) VALUES (
            p_request_id,
            v_prev_staff_id,
            v_blocked_until,
            'TAKEN_OVER_BY_ADMIN',
            'TAKEN_OVER_BY_ADMIN',
            v_now
        )
        ON CONFLICT (request_id, staff_id) DO UPDATE SET
            blocked_until = EXCLUDED.blocked_until,
            reason_code = EXCLUDED.reason_code,
            pending_notice_type = EXCLUDED.pending_notice_type,
            notice_created_at = EXCLUDED.notice_created_at,
            updated_at = v_now;
    END IF;

    INSERT INTO verification.audit_events (
        request_id, section_code, event_type, actor_type, actor_id, payload
    ) VALUES (
        p_request_id,
        NULL,
        'REQUEST_TAKEN_OVER',
        'STAFF',
        p_actor_staff_id,
        jsonb_build_object(
            'previous_staff_id', v_prev_staff_id,
            'assignment_version', v_req.assignment_version,
            'assignment_expires_at', v_req.assignment_expires_at
        )
    );

    RETURN v_req;
END;
$function$;

-- 6i. verification.release_expired_assignments (remove review_draft_* + log audit_events)
CREATE OR REPLACE FUNCTION verification.release_expired_assignments()
RETURNS integer
LANGUAGE plpgsql
AS $function$
DECLARE
    v_now TIMESTAMPTZ := NOW();
    v_cooldown_minutes INTEGER := verification.get_cooldown_minutes();
    v_blocked_until TIMESTAMPTZ := NULL;
    v_released_count INTEGER := 0;
BEGIN
    IF v_cooldown_minutes > 0 THEN
        v_blocked_until := v_now + make_interval(mins => v_cooldown_minutes);
    END IF;

    WITH expired_targets AS (
        SELECT r.id, r.assigned_staff_id AS prev_staff_id
        FROM verification.requests r
        WHERE r.status = 'SUBMITTED'
          AND r.assigned_staff_id IS NOT NULL
          AND r.assignment_expires_at <= v_now
        FOR UPDATE OF r
    ),
    updated_requests AS (
        UPDATE verification.requests r
        SET assigned_staff_id = NULL,
            assigned_at = NULL,
            assignment_expires_at = NULL,
            assignment_version = r.assignment_version + 1
        FROM expired_targets et
        WHERE r.id = et.id
        RETURNING et.id AS request_id, et.prev_staff_id, r.assignment_version
    ),
    upserted_restrictions AS (
        INSERT INTO verification.staff_queue_restrictions (
            request_id, staff_id, blocked_until, reason_code, pending_notice_type, notice_created_at
        )
        SELECT
            ur.request_id,
            ur.prev_staff_id,
            v_blocked_until,
            'EXPIRED',
            'EXPIRED',
            v_now
        FROM updated_requests ur
        WHERE NOT staff.is_super_admin(ur.prev_staff_id)
        ON CONFLICT (request_id, staff_id) DO UPDATE SET
            blocked_until = EXCLUDED.blocked_until,
            reason_code = EXCLUDED.reason_code,
            pending_notice_type = EXCLUDED.pending_notice_type,
            notice_created_at = EXCLUDED.notice_created_at,
            updated_at = v_now
        RETURNING 1
    ),
    logged_events AS (
        INSERT INTO verification.audit_events (
            request_id, section_code, event_type, actor_type, actor_id, payload
        )
        SELECT
            ur.request_id,
            NULL,
            'ASSIGNMENT_EXPIRED_RELEASED',
            'SYSTEM',
            NULL,
            jsonb_build_object(
                'previous_staff_id', ur.prev_staff_id,
                'assignment_version', ur.assignment_version
            )
        FROM updated_requests ur
        RETURNING 1
    )
    SELECT COUNT(*)::int INTO v_released_count FROM updated_requests;

    RETURN COALESCE(v_released_count, 0);
END;
$function$;

-- 6j. verification.release_staff_assignments (remove review_draft_*)
CREATE OR REPLACE FUNCTION verification.release_staff_assignments(p_staff_id uuid)
RETURNS integer
LANGUAGE plpgsql
AS $function$
DECLARE
    v_released_count INTEGER;
BEGIN
    UPDATE verification.requests
    SET assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = assignment_version + 1
    WHERE status = 'SUBMITTED'
      AND assigned_staff_id = p_staff_id;

    GET DIAGNOSTICS v_released_count = ROW_COUNT;
    RETURN v_released_count;
END;
$function$;

-- 6k. verification.close_request (remove review_draft_* + log audit_events)
CREATE OR REPLACE FUNCTION verification.close_request(
    p_request_id uuid,
    p_actor_staff_id uuid,
    p_closure_reason text DEFAULT NULL::text,
    p_expected_assignment_version integer DEFAULT NULL::integer
)
RETURNS uuid
LANGUAGE plpgsql
AS $function$
#variable_conflict use_column
DECLARE
    v_req verification.requests%ROWTYPE;
    v_acc_verif_status VARCHAR(25);
    v_clean_reason TEXT := NULLIF(btrim(p_closure_reason), '');
    v_has_approved BOOLEAN;
    v_has_rejected BOOLEAN;
    v_summary_reason TEXT;
    v_new_status VARCHAR(20);
BEGIN
    IF NOT staff.is_super_admin(p_actor_staff_id) THEN
        RAISE EXCEPTION 'VERIFICATION_CLOSE_FORBIDDEN: Employee % lacks SUPER_ADMIN role', p_actor_staff_id;
    END IF;

    SELECT * INTO v_req FROM verification.requests r WHERE r.id = p_request_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'VERIFICATION_QUEUE_NOT_FOUND: Request % not found', p_request_id;
    END IF;

    IF v_req.status <> 'SUBMITTED' THEN
        RAISE EXCEPTION 'VERIFICATION_CLOSE_INVALID_STATUS: Request % has status %', p_request_id, v_req.status;
    END IF;

    IF p_expected_assignment_version IS NOT NULL AND v_req.assignment_version <> p_expected_assignment_version THEN
        RAISE EXCEPTION 'VERIFICATION_ASSIGNMENT_STALE: Assignment version mismatch for request %', p_request_id;
    END IF;

    PERFORM set_config('hamoola.allow_attachment_cleanup', 'true', true);
    DELETE FROM documents.attachments a
    USING verification.request_sections s
    WHERE a.request_id = p_request_id
      AND s.request_id = a.request_id
      AND s.section_type = COALESCE(a.section_type, documents.section_for_document_type(a.document_type))
      AND s.status = 'SUBMITTED';

    UPDATE verification.request_sections
    SET status = 'NOT_SUBMITTED',
        submitted_at = NULL
    WHERE request_id = p_request_id AND status = 'SUBMITTED';

    SELECT
        EXISTS (SELECT 1 FROM verification.request_sections WHERE request_id = p_request_id AND status = 'APPROVED'),
        EXISTS (SELECT 1 FROM verification.request_sections WHERE request_id = p_request_id AND status = 'REJECTED'),
        string_agg(DISTINCT rejection_reason, ' | ') FILTER (WHERE status = 'REJECTED' AND rejection_reason IS NOT NULL)
    INTO v_has_approved, v_has_rejected, v_summary_reason
    FROM verification.request_sections
    WHERE request_id = p_request_id;

    IF v_has_approved AND v_has_rejected THEN
        v_new_status := 'PARTIALLY_REJECTED';
    ELSIF v_has_rejected THEN
        v_new_status := 'REJECTED';
    ELSIF v_has_approved THEN
        v_new_status := 'APPROVED';
    ELSE
        v_new_status := 'CANCELLED';
    END IF;

    UPDATE verification.requests
    SET status = v_new_status,
        rejection_reason = CASE
            WHEN v_new_status IN ('REJECTED', 'PARTIALLY_REJECTED')
                THEN COALESCE(NULLIF(btrim(v_summary_reason), ''), v_clean_reason, 'Verification closed with rejected section')
            ELSE NULL
        END,
        reviewed_at = CASE
            WHEN v_new_status IN ('APPROVED', 'REJECTED', 'PARTIALLY_REJECTED')
                THEN GREATEST(COALESCE(reviewed_at, NOW()), submitted_at, NOW())
            WHEN v_new_status = 'CANCELLED'
                THEN NULL
            ELSE reviewed_at
        END,
        reviewed_by_staff_id = CASE
            WHEN v_new_status IN ('APPROVED', 'REJECTED', 'PARTIALLY_REJECTED')
                THEN COALESCE(reviewed_by_staff_id, p_actor_staff_id)
            WHEN v_new_status = 'CANCELLED'
                THEN NULL
            ELSE reviewed_by_staff_id
        END,
        assigned_staff_id = NULL,
        assigned_at = NULL,
        assignment_expires_at = NULL,
        assignment_version = assignment_version + 1
    WHERE id = p_request_id;

    SELECT verification_status INTO v_acc_verif_status
    FROM identity.user_portal_accounts
    WHERE id = v_req.portal_account_id
    FOR UPDATE;

    IF v_acc_verif_status = 'UNDER_REVIEW' THEN
        UPDATE identity.user_portal_accounts
        SET verification_status = CASE
                WHEN v_has_rejected THEN 'REJECTED'
                WHEN v_has_approved AND v_new_status = 'APPROVED' THEN 'VERIFIED'
                ELSE 'UNVERIFIED'
            END,
            verified_at = CASE WHEN v_has_approved AND v_new_status = 'APPROVED' THEN COALESCE(verified_at, NOW()) ELSE NULL END
        WHERE id = v_req.portal_account_id;
    END IF;

    INSERT INTO audit.logs (
        actor_type, actor_id, permission_used, action_code,
        target_schema, target_table, target_id,
        reason, metadata
    ) VALUES (
        'STAFF', p_actor_staff_id, NULL, 'VERIFICATION_CLOSED',
        'verification', 'requests', p_request_id,
        v_clean_reason,
        jsonb_build_object(
            'request_type', v_req.request_type,
            'portal_account_id', v_req.portal_account_id,
            'attempt_number', v_req.attempt_number
        )
    );

    INSERT INTO verification.audit_events (
        request_id, section_code, event_type, actor_type, actor_id, payload
    ) VALUES (
        p_request_id,
        NULL,
        'REQUEST_CLOSED',
        'STAFF',
        p_actor_staff_id,
        jsonb_build_object(
            'new_status', v_new_status,
            'reason', v_clean_reason
        )
    );

    RETURN p_request_id;
END;
$function$;

-- 6k. verification.reject_request (updated to call 4-arg decide_dossier with default rejectionCode/rejectType)
CREATE OR REPLACE FUNCTION verification.reject_request(
    p_request_id uuid,
    p_staff_id uuid,
    p_rejection_reason text,
    p_expected_assignment_version integer DEFAULT NULL::integer
)
RETURNS uuid
LANGUAGE plpgsql
AS $function$
DECLARE
    v_clean_reason TEXT := btrim(p_rejection_reason);
    v_decisions JSONB;
BEGIN
    IF v_clean_reason IS NULL OR length(v_clean_reason) = 0 THEN
        RAISE EXCEPTION 'Rejection reason is required and cannot be empty';
    END IF;

    SELECT jsonb_agg(jsonb_build_object(
        'sectionType', s.section_type,
        'decision', 'REJECT',
        'rejectionCode', 'DATA_MISMATCH',
        'rejectType', 'RETRY',
        'reason', v_clean_reason
    ))
    INTO v_decisions
    FROM verification.request_sections s
    WHERE s.request_id = p_request_id AND s.status = 'SUBMITTED';

    IF v_decisions IS NULL THEN
        RAISE EXCEPTION 'No SUBMITTED sections found on request % to reject', p_request_id;
    END IF;

    PERFORM verification.decide_dossier(p_request_id, p_staff_id, v_decisions, p_expected_assignment_version);
    RETURN p_request_id;
END;
$function$;

-- 6l. verification.approve_request (updated to call 4-arg decide_dossier for DOSSIER)
CREATE OR REPLACE FUNCTION verification.approve_request(
    p_request_id uuid,
    p_staff_id uuid,
    p_verified_data jsonb DEFAULT NULL::jsonb,
    p_expected_assignment_version integer DEFAULT NULL::integer
)
RETURNS TABLE(
    request_id uuid,
    request_type character varying,
    identity_id uuid,
    company_id uuid,
    shipper_id uuid,
    driver_id uuid,
    partner_id uuid
)
LANGUAGE plpgsql
AS $function$
DECLARE
    v_req_type VARCHAR(20);
    v_decisions JSONB;
    v_res RECORD;
BEGIN
    SELECT r.request_type INTO v_req_type FROM verification.requests r WHERE r.id = p_request_id;
    SELECT jsonb_agg(jsonb_build_object('sectionType', s.section_type, 'decision', 'APPROVE'))
    INTO v_decisions
    FROM verification.request_sections s
    WHERE s.request_id = p_request_id AND s.status = 'SUBMITTED';

    IF v_decisions IS NOT NULL THEN
        SELECT * INTO v_res
        FROM verification.decide_dossier(p_request_id, p_staff_id, v_decisions, p_expected_assignment_version);

        RETURN QUERY SELECT
            v_res.request_id,
            COALESCE(v_req_type, 'DOSSIER')::varchar(20),
            v_res.identity_id,
            v_res.company_id,
            v_res.shipper_id,
            v_res.driver_id,
            v_res.partner_id;
        RETURN;
    END IF;

    RAISE EXCEPTION 'No SUBMITTED sections found on request % to approve', p_request_id;
END;
$function$;

-- ----------------------------------------------------------------------------
-- 7. Seed settings.entries: verification.expiry_alert_days = '30'
-- ----------------------------------------------------------------------------
ALTER TABLE settings.entries
    DROP CONSTRAINT IF EXISTS chk_system_settings_key_format;

ALTER TABLE settings.entries
    ADD CONSTRAINT chk_system_settings_key_format
    CHECK (
        key::text = btrim(lower(key::text))
        AND key::text ~ '^[a-z0-9_]+(\.[a-z0-9_]+){1,2}$'::text
    );

INSERT INTO settings.entries (
    key, category, value_type, value_text, default_value_text,
    min_numeric_value, max_numeric_value,
    name_ar, name_en, description_ar, description_en,
    unit_ar, unit_en, is_editable, is_sensitive
) VALUES (
    'verification.expiry_alert_days',
    'VERIFICATION_QUEUE',
    'INTEGER',
    '30',
    '30',
    1,
    365,
    'أيام التنبيه قبل انتهاء المستندات',
    'Document Expiry Alert Days',
    'عدد الأيام قبل انتهاء صلاحية المستندات الموثقة لإظهار تنبيه قرب الانتهاء.',
    'Number of days before verified document expiry to trigger an expiring-soon alert.',
    'يوم',
    'days',
    TRUE,
    FALSE
)
ON CONFLICT (key) DO NOTHING;

COMMIT;
