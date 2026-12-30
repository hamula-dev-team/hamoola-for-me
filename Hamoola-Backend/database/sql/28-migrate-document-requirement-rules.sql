-- =============================================================================
-- Migration 28: Wave 3C — Smart Conditional Document Requirement Rules
-- Scope:
--   1. administration.document_requirement_rules (declarative trigger matrix)
--   2. Enable is_photo_required = true for CHEMICALS (restricted/hazardous gap fix)
--   3. Practical low-friction Yemen/MENA seed rules (dry loads stay 0 forced docs)
--   4. Bump administration.catalog_versions (DOCUMENT_TYPES) for delta sync
-- Idempotent: safe for clean install and repeated execution (ON_ERROR_STOP=1).
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS administration.document_requirement_rules (
    rule_id             uuid        NOT NULL DEFAULT uuidv7(),
    document_type_id    uuid        NOT NULL,
    trigger_kind        text        NOT NULL,
    trigger_ref_id      uuid        NULL,
    requirement_stage   text        NOT NULL,
    notes_ar            text        NULL,
    notes_en            text        NULL,
    is_active           boolean     NOT NULL DEFAULT true,
    sort_order          integer     NOT NULL DEFAULT 0,
    created_at_utc      timestamptz NOT NULL DEFAULT now(),
    updated_at_utc      timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT pk_document_requirement_rules PRIMARY KEY (rule_id),
    CONSTRAINT fk_doc_req_rules_document_type
        FOREIGN KEY (document_type_id)
        REFERENCES administration.document_types (document_type_id)
        ON DELETE RESTRICT,
    CONSTRAINT chk_doc_req_rules_trigger_kind CHECK (
        trigger_kind IN (
            'CargoCategory',
            'CargoHazardous',
            'PortPickup',
            'SpecialPermit',
            'TemperatureControl',
            'BodyType',
            'TrailerType'
        )
    ),
    CONSTRAINT chk_doc_req_rules_trigger_ref CHECK (
        (trigger_kind IN ('CargoCategory', 'BodyType', 'TrailerType') AND trigger_ref_id IS NOT NULL)
        OR (trigger_kind IN ('CargoHazardous', 'PortPickup', 'SpecialPermit', 'TemperatureControl') AND trigger_ref_id IS NULL)
    ),
    CONSTRAINT chk_doc_req_rules_stage CHECK (
        requirement_stage IN ('Recommended', 'RequiredBeforePublish', 'RequiredBeforeDispatch')
    ),
    CONSTRAINT chk_doc_req_rules_sort_order CHECK (sort_order >= 0)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_doc_req_rules_active_tuple
    ON administration.document_requirement_rules (
        document_type_id,
        trigger_kind,
        COALESCE(trigger_ref_id, '00000000-0000-0000-0000-000000000000'::uuid)
    )
    WHERE is_active = true;

CREATE INDEX IF NOT EXISTS ix_doc_req_rules_active_lookup
    ON administration.document_requirement_rules (is_active, trigger_kind, sort_order);

-- Fix CHEMICALS gap: restricted/hazardous cargo should require at least 1 cargo/packaging photo before publish.
UPDATE administration.cargo_categories
SET is_photo_required = true,
    updated_at_utc = now()
WHERE code = 'CHEMICALS'
  AND is_photo_required = false;

-- Low-friction MENA/Yemen baseline document requirement rules (dry general cargo stays unblocked at publish).
INSERT INTO administration.document_requirement_rules (
    rule_id, document_type_id, trigger_kind, trigger_ref_id, requirement_stage,
    notes_ar, notes_en, is_active, sort_order
)
SELECT
    v.rule_id,
    dt.document_type_id,
    v.trigger_kind,
    v.trigger_ref_id,
    v.requirement_stage,
    v.notes_ar,
    v.notes_en,
    true,
    v.sort_order
FROM (VALUES
    (
        '56000000-0000-0000-0000-000000000001'::uuid,
        'HAZMAT_SDS',
        'CargoHazardous',
        NULL::uuid,
        'RequiredBeforeDispatch',
        'صحيفة بيانات السلامة (SDS) مطلوبة قبل تحرك الشاحنة للمواد الخطرة أو الكيميائية أو البطاريات.',
        'Safety Data Sheet (SDS) is required before dispatch for hazardous, chemical, or battery cargo.',
        10
    ),
    (
        '56000000-0000-0000-0000-000000000002'::uuid,
        'DELIVERY_ORDER',
        'PortPickup',
        NULL::uuid,
        'RequiredBeforeDispatch',
        'إذن التسليم (DO) مطلوب لإخراج الشحنة من الميناء قبل انطلاق الشاحنة.',
        'Delivery Order (DO) is required for port pickup release before dispatch.',
        20
    ),
    (
        '56000000-0000-0000-0000-000000000003'::uuid,
        'GATE_PASS',
        'PortPickup',
        NULL::uuid,
        'RequiredBeforeDispatch',
        'تصريح دخول الميناء مطلوب لدخول الشاحنة إلى رصيف التحميل قبل الانطلاق.',
        'Port gate pass is required for truck access before dispatch.',
        30
    ),
    (
        '56000000-0000-0000-0000-000000000004'::uuid,
        'TRANSIT_PERMIT',
        'SpecialPermit',
        NULL::uuid,
        'RequiredBeforeDispatch',
        'تصريح المرور أو النقل الخاص مطلوب قبل انطلاق الشاحنة.',
        'Special transit permit is required before dispatch.',
        40
    ),
    (
        '56000000-0000-0000-0000-000000000005'::uuid,
        'HEALTH_PHYTOSANITARY',
        'CargoCategory',
        '50000000-0000-0000-0000-000000000007'::uuid,
        'Recommended',
        'يُوصى بإرفاق الشهادة الصحية أو ترخيص التداول الطبي لتسريع العبور.',
        'Health or medical handling certificate is recommended for smoother transit.',
        50
    ),
    (
        '56000000-0000-0000-0000-000000000006'::uuid,
        'HEALTH_PHYTOSANITARY',
        'CargoCategory',
        '50000000-0000-0000-0000-000000000004'::uuid,
        'Recommended',
        'يُوصى بإرفاق الشهادة الزراعية عند النقل عبر المنافذ أو بين المحافظات.',
        'Phytosanitary certificate is recommended for regulated agricultural moves.',
        60
    ),
    (
        '56000000-0000-0000-0000-000000000007'::uuid,
        'PACKING_LIST',
        'CargoCategory',
        '50000000-0000-0000-0000-000000000008'::uuid,
        'Recommended',
        'يُوصى بإرفاق قائمة التعبئة أو الأبعاد التفصيلية للمعدات الثقيلة.',
        'Detailed packing list or dimension sheet is recommended for heavy machinery.',
        70
    ),
    (
        '56000000-0000-0000-0000-000000000008'::uuid,
        'CARGO_INSURANCE',
        'TemperatureControl',
        NULL::uuid,
        'Recommended',
        'يُوصى بإرفاق شهادة التأمين للشحنات المبردة أو الحساسة حرارياً.',
        'Cargo insurance certificate is recommended for temperature-controlled freight.',
        80
    )
) AS v(rule_id, doc_code, trigger_kind, trigger_ref_id, requirement_stage, notes_ar, notes_en, sort_order)
JOIN administration.document_types dt ON dt.code = v.doc_code
WHERE (
    v.trigger_ref_id IS NULL
    OR EXISTS (
        SELECT 1
        FROM administration.cargo_categories cc
        WHERE cc.cargo_category_id = v.trigger_ref_id
    )
)
ON CONFLICT DO NOTHING;

-- Bump DOCUMENT_TYPES and CARGO_CATEGORIES catalog versions so delta-sync clients refresh immediately.
UPDATE administration.catalog_versions
SET current_version = current_version + 1,
    updated_at_utc = now()
WHERE catalog_key IN ('DOCUMENT_TYPES', 'CARGO_CATEGORIES');

COMMIT;
