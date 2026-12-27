-- ============================================================================
-- Phase 4 Migration: Cargo Hierarchy (cargo_item_types), Audience Visibility,
-- Zero-PII Item Suggestions & LoadItems Classification Link
-- Idempotent: safe to run multiple times on hamoola_db / hamoola_db_test.
-- References: DEC-COM-001, DEC-ISH-001 §7, OTM v5 GoodItem (MIT), WCO HS 2022 (ODC-PDDL-1.0)
-- ============================================================================

BEGIN;

-- 1. Extend administration.cargo_categories with Commercial Shipper & Partner Capability visibility
ALTER TABLE administration.cargo_categories
    ADD COLUMN IF NOT EXISTS visible_to_commercial_shipper boolean NOT NULL DEFAULT true,
    ADD COLUMN IF NOT EXISTS visible_to_transport_partner boolean NOT NULL DEFAULT true;

-- Keep CHEMICALS closed by default (safety policy pending Phase 5); OTHER excluded from partner capability list
UPDATE administration.cargo_categories
SET visible_to_individual_shipper = false,
    visible_to_commercial_shipper = false,
    visible_to_transport_partner = false,
    updated_at_utc = now()
WHERE code = 'CHEMICALS'
  AND (visible_to_individual_shipper = true
       OR visible_to_commercial_shipper = true
       OR visible_to_transport_partner = true);

UPDATE administration.cargo_categories
SET visible_to_transport_partner = false,
    updated_at_utc = now()
WHERE code = 'OTHER'
  AND visible_to_transport_partner = true;

DROP INDEX IF EXISTS administration.ix_cargo_categories_active_ui;
CREATE INDEX IF NOT EXISTS ix_cargo_categories_active_ui
    ON administration.cargo_categories (
        is_active,
        visible_to_individual_shipper,
        visible_to_commercial_shipper,
        sort_order
    );

-- 2. Create administration.cargo_item_types (sub-level goods types under top-level cargo_categories)
CREATE TABLE IF NOT EXISTS administration.cargo_item_types (
    cargo_item_type_id              uuid        NOT NULL DEFAULT gen_random_uuid(),
    cargo_category_id               uuid        NOT NULL,
    code                            text        NOT NULL,
    name_ar                         text        NOT NULL,
    name_en                         text        NOT NULL,
    hs_code_prefix                  varchar(6)  NULL,
    advisory_notes_ar               text        NULL,
    advisory_notes_en               text        NULL,
    visible_to_individual_shipper   boolean     NOT NULL DEFAULT true,
    visible_to_commercial_shipper   boolean     NOT NULL DEFAULT true,
    is_restricted_or_hazardous      boolean     NOT NULL DEFAULT false,
    requires_special_handling_notice boolean    NOT NULL DEFAULT false,
    sort_order                      integer     NOT NULL DEFAULT 0,
    is_active                       boolean     NOT NULL DEFAULT true,
    created_at_utc                  timestamptz NOT NULL DEFAULT now(),
    updated_at_utc                  timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT pk_cargo_item_types PRIMARY KEY (cargo_item_type_id),
    CONSTRAINT fk_cargo_item_types_category FOREIGN KEY (cargo_category_id)
        REFERENCES administration.cargo_categories (cargo_category_id) ON DELETE RESTRICT,
    CONSTRAINT uq_cargo_item_types_code UNIQUE (code),
    CONSTRAINT uq_cargo_item_types_id_category UNIQUE (cargo_item_type_id, cargo_category_id),
    CONSTRAINT chk_cargo_item_types_code_format CHECK (code ~ '^[A-Z0-9_]+$'),
    CONSTRAINT chk_cargo_item_types_names_nonempty CHECK (
        btrim(name_ar) <> '' AND btrim(name_en) <> ''
    ),
    CONSTRAINT chk_cargo_item_types_hs_code CHECK (
        hs_code_prefix IS NULL OR hs_code_prefix ~ '^[0-9]{2,6}$'
    ),
    CONSTRAINT chk_cargo_item_types_sort_order CHECK (sort_order >= 0)
);

CREATE INDEX IF NOT EXISTS ix_cargo_item_types_category_active_ui
    ON administration.cargo_item_types (cargo_category_id, is_active, sort_order);

-- 3. Create administration.cargo_item_suggestions (Zero-PII moderation queue, mirrors custom_location_suggestions)
CREATE TABLE IF NOT EXISTS administration.cargo_item_suggestions (
    suggestion_id           uuid        NOT NULL DEFAULT gen_random_uuid(),
    cargo_category_id       uuid        NOT NULL,
    proposed_name           text        NOT NULL,
    normalized_name         text        NOT NULL,
    short_description       text        NULL,
    submitted_account_type  text        NOT NULL,
    occurrence_count        integer     NOT NULL DEFAULT 1,
    status                  text        NOT NULL DEFAULT 'Pending',
    matched_item_type_id    uuid        NULL,
    admin_resolution_note   text        NULL,
    reviewed_by_staff_id    uuid        NULL,
    reviewed_at_utc         timestamptz NULL,
    first_seen_at_utc       timestamptz NOT NULL DEFAULT now(),
    last_seen_at_utc        timestamptz NOT NULL DEFAULT now(),
    created_at_utc          timestamptz NOT NULL DEFAULT now(),
    updated_at_utc          timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT pk_cargo_item_suggestions PRIMARY KEY (suggestion_id),
    CONSTRAINT fk_cis_category FOREIGN KEY (cargo_category_id)
        REFERENCES administration.cargo_categories (cargo_category_id) ON DELETE RESTRICT,
    CONSTRAINT fk_cis_matched_item_type FOREIGN KEY (matched_item_type_id)
        REFERENCES administration.cargo_item_types (cargo_item_type_id) ON DELETE SET NULL,
    CONSTRAINT chk_cis_proposed_name_nonempty CHECK (
        btrim(proposed_name) <> '' AND btrim(normalized_name) <> ''
    ),
    CONSTRAINT chk_cis_account_type CHECK (
        submitted_account_type IN ('SHIPPER_INDIVIDUAL', 'SHIPPER_BUSINESS', 'TRANSPORT_PARTNER')
    ),
    CONSTRAINT chk_cis_occurrence_positive CHECK (occurrence_count >= 1),
    CONSTRAINT chk_cis_status CHECK (
        status IN ('Pending', 'NeedsClarification', 'Approved', 'MatchedExisting', 'Rejected', 'ReferredToSafety')
    ),
    CONSTRAINT chk_cis_short_desc_nonempty CHECK (
        short_description IS NULL OR btrim(short_description) <> ''
    )
);

-- Prevent duplicate active suggestions within the same category after Arabic/English normalization
CREATE UNIQUE INDEX IF NOT EXISTS uq_cis_active_category_name
    ON administration.cargo_item_suggestions (cargo_category_id, normalized_name)
    WHERE status IN ('Pending', 'NeedsClarification', 'ReferredToSafety');

CREATE INDEX IF NOT EXISTS ix_cis_status_queue
    ON administration.cargo_item_suggestions (status, occurrence_count DESC, last_seen_at_utc DESC);

-- 4. Link transport_requests.load_items to administration.cargo_item_types (nullable for "Other"/legacy rows)
ALTER TABLE transport_requests.load_items
    ADD COLUMN IF NOT EXISTS cargo_item_type_id uuid NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fk_load_items_cargo_item_type'
          AND connamespace = 'transport_requests'::regnamespace
    ) THEN
        ALTER TABLE transport_requests.load_items
            ADD CONSTRAINT fk_load_items_cargo_item_type
            FOREIGN KEY (cargo_item_type_id)
            REFERENCES administration.cargo_item_types (cargo_item_type_id)
            ON DELETE RESTRICT;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS ix_load_items_cargo_item_type
    ON transport_requests.load_items (cargo_item_type_id)
    WHERE cargo_item_type_id IS NOT NULL;

-- 5. Catalog versions registry
INSERT INTO administration.catalog_versions (catalog_key, current_version)
VALUES ('CARGO_ITEM_TYPES', 1)
ON CONFLICT (catalog_key) DO NOTHING;

UPDATE administration.catalog_versions
SET current_version = GREATEST(current_version, 2),
    updated_at_utc = now()
WHERE catalog_key = 'CARGO_CATEGORIES';

-- 6. Seed CargoItemTypes from DEC-ISH-001 §7 (with optional WCO HS 2022 prefixes from ODC-PDDL-1.0)
INSERT INTO administration.cargo_item_types (
    cargo_item_type_id, cargo_category_id, code, name_ar, name_en, hs_code_prefix,
    advisory_notes_ar, advisory_notes_en,
    visible_to_individual_shipper, visible_to_commercial_shipper,
    is_restricted_or_hazardous, requires_special_handling_notice, sort_order
) VALUES
    -- FOOD (50000000-0000-0000-0000-000000000001)
    ('55000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'FOOD_GRAINS_RICE', 'الحبوب والأرز والبقوليات', 'Grains, Rice & Legumes', '1006', 'يُنصح بحفظ الشحنة جافة وبعيداً عن الرطوبة.', 'Keep dry and protected from moisture.', true, true, false, false, 1),
    ('55000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000001', 'FOOD_FLOUR', 'الدقيق والطحين', 'Flour & Meal', '1101', 'يُفضل التغطية الكاملة لحماية الأكياس من الغبار والرطوبة.', 'Cover fully to protect bags from dust and moisture.', true, true, false, false, 2),
    ('55000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000001', 'FOOD_SUGAR_SALT', 'السكر والملح', 'Sugar & Salt', '1701', 'يُراعى عدم تكديس أوزان مفرطة تسبب تمزق الأكياس.', 'Avoid excessive stacking that could tear bags.', true, true, false, false, 3),
    ('55000000-0000-0000-0000-000000000004', '50000000-0000-0000-0000-000000000001', 'FOOD_OILS_GHEE', 'الزيوت والسمن', 'Edible Oils & Ghee', '1515', 'يُنصح بتثبيت البراميل/الكراتين لمنع التسرب أثناء النقل.', 'Secure drums/cartons to prevent leakage during transit.', true, true, false, false, 4),
    ('55000000-0000-0000-0000-000000000005', '50000000-0000-0000-0000-000000000001', 'FOOD_CANNED_PACKAGED', 'المعلبات والمواد الغذائية المعبأة', 'Canned & Packaged Foods', '2106', NULL, NULL, true, true, false, false, 5),
    ('55000000-0000-0000-0000-000000000006', '50000000-0000-0000-0000-000000000001', 'FOOD_BEVERAGES_WATER', 'المشروبات والمياه', 'Beverages & Bottled Water', '2201', 'انتبه للوزن العالي للطبليات وتجنب التكديس غير الآمن.', 'Mind high pallet weight and avoid unsafe stacking.', true, true, false, false, 6),
    ('55000000-0000-0000-0000-000000000007', '50000000-0000-0000-0000-000000000001', 'FOOD_DAIRY', 'منتجات الألبان', 'Dairy Products', '0401', 'تتطلب معظم منتجات الألبان مركبة مبردة وسلسلة تبريد متصلة.', 'Most dairy products require a refrigerated vehicle and unbroken cold chain.', true, true, false, true, 7),
    ('55000000-0000-0000-0000-000000000008', '50000000-0000-0000-0000-000000000001', 'FOOD_MEAT_FISH', 'اللحوم والأسماك', 'Meat & Seafood', '0201', 'تتطلب مركبة مبردة أو مجمدة مع ضبط درجة الحرارة المطلوبة.', 'Requires refrigerated or frozen transport with set temperature range.', true, true, false, true, 8),
    ('55000000-0000-0000-0000-000000000009', '50000000-0000-0000-0000-000000000001', 'FOOD_FROZEN', 'المواد الغذائية المجمدة', 'Frozen Foods', '2104', 'يتطلب سلسلة تبريد/تجميد متواصلة وتبريد مسبق للصندوق.', 'Requires continuous frozen chain and pre-cooling.', true, true, false, true, 9),
    ('55000000-0000-0000-0000-000000000010', '50000000-0000-0000-0000-000000000001', 'FOOD_BULK_RAW_COMMERCIAL', 'مواد خام ومكونات تصنيع غذائي بالجملة', 'Bulk Food Processing Ingredients', '1102', 'يُنصح بتوضيح نوع التعبئة (أكياس/صهريج غذائي/سائب) في وصف الصنف.', 'Specify packaging mode (bags/food-grade tanker/bulk) in item description.', false, true, false, false, 10),

    -- CONSTRUCTION (50000000-0000-0000-0000-000000000002)
    ('55000000-0000-0000-0000-000000000021', '50000000-0000-0000-0000-000000000002', 'CONST_CEMENT', 'الإسمنت', 'Cement', '2523', 'يُنصح بحماية الإسمنت من الرطوبة والأمطار أثناء النقل.', 'Protect cement from moisture and rain during transit.', true, true, false, false, 1),
    ('55000000-0000-0000-0000-000000000022', '50000000-0000-0000-0000-000000000002', 'CONST_SAND', 'الرمل', 'Sand', '2505', 'وضّح ما إذا كانت الشحنة سائبة (قلاب) أو معبأة بأكياس.', 'Clarify whether sand is loose bulk (tipper) or bagged.', true, true, false, false, 2),
    ('55000000-0000-0000-0000-000000000023', '50000000-0000-0000-0000-000000000002', 'CONST_GRAVEL', 'الحصى والزلط', 'Gravel & Aggregate', '2517', 'وضّح طريقة التحميل والتفريغ المناسبة (قلاب أو سطحة بأكياس).', 'Specify loading/unloading method (tipper or bagged flatbed).', true, true, false, false, 3),
    ('55000000-0000-0000-0000-000000000024', '50000000-0000-0000-0000-000000000002', 'CONST_BLOCKS_BRICKS', 'البلوك والطوب', 'Blocks & Bricks', '6810', 'يُنصح بتثبيت الطبليات جيداً وتوضيح الحاجة لرافعة تفريغ.', 'Secure pallets properly and clarify if offloading crane/forklift is needed.', true, true, false, false, 4),
    ('55000000-0000-0000-0000-000000000025', '50000000-0000-0000-0000-000000000002', 'CONST_STEEL_REBAR', 'الحديد وحديد التسليح', 'Steel & Rebar', '7214', 'اذكر طول الأسياخ/المقاطع للتأكد من ملاءمة طول السطحة أو المقطورة.', 'Mention bar length to ensure flatbed/trailer length compatibility.', true, true, false, true, 5),
    ('55000000-0000-0000-0000-000000000026', '50000000-0000-0000-0000-000000000002', 'CONST_TIMBER_WOOD', 'الأخشاب', 'Timber & Wood', '4407', 'يُنصح بتأمين الربط المحكم وحماية الأخشاب من الرطوبة عند الحاجة.', 'Strap tightly and cover from moisture when needed.', true, true, false, false, 6),
    ('55000000-0000-0000-0000-000000000027', '50000000-0000-0000-0000-000000000002', 'CONST_GLASS', 'الزجاج', 'Glass', '7005', 'مادة قابلة للكسر — يُنصح بالحوامل المائلة وأشرطة التثبيت وعناية خاصة بالمناولة.', 'Fragile material — use A-frames, tie-down straps, and careful handling.', true, true, false, true, 7),
    ('55000000-0000-0000-0000-000000000028', '50000000-0000-0000-0000-000000000002', 'CONST_CERAMIC_TILES', 'السيراميك والبلاط', 'Ceramic & Tiles', '6907', 'مادة ثقيلة وقابلة للكسر — تجنب التكديس العالي غير المؤمّن.', 'Heavy and fragile — avoid unsecured high stacking.', true, true, false, true, 8),
    ('55000000-0000-0000-0000-000000000029', '50000000-0000-0000-0000-000000000002', 'CONST_MARBLE_GRANITE', 'الرخام والجرانيت', 'Marble & Granite', '6802', 'يُنصح باستخدام حوامل ثابتة وأحزمة تثبيت ثقيلة.', 'Use rigid racks and heavy-duty lashing straps.', true, true, false, true, 9),
    ('55000000-0000-0000-0000-000000000030', '50000000-0000-0000-0000-000000000002', 'CONST_GYPSUM', 'الجبس', 'Gypsum & Plaster', '2520', 'احمِ الألواح والأكياس من الرطوبة والماء.', 'Keep boards and bags away from moisture and water.', true, true, false, false, 10),
    ('55000000-0000-0000-0000-000000000031', '50000000-0000-0000-0000-000000000002', 'CONST_PAINTS_FINISHING', 'الدهانات ومواد التشطيب', 'Paints & Finishing Materials', '3209', 'تجنب الحرارة المفرطة وثبّت العبوات عمودياً لمنع التسرب.', 'Avoid excessive heat and keep containers upright.', true, true, false, false, 11),
    ('55000000-0000-0000-0000-000000000032', '50000000-0000-0000-0000-000000000002', 'CONST_INSULATION', 'مواد العزل', 'Insulation Materials', '6806', 'حجم كبير وخفيف نسبياً — يُنصح بإدخال الأبعاد لحساب السعة.', 'Bulky and lightweight — enter dimensions to estimate space.', true, true, false, false, 12),
    ('55000000-0000-0000-0000-000000000033', '50000000-0000-0000-0000-000000000002', 'CONST_PIPES', 'الأنابيب والمواسير', 'Pipes & Conduits', '3917', 'اذكر طول الأنابيب ومادتها (PVC/حديد) للتثبيت المناسب.', 'Note pipe length and material (PVC/steel) for proper securing.', true, true, false, false, 13),
    ('55000000-0000-0000-0000-000000000034', '50000000-0000-0000-0000-000000000002', 'CONST_DOORS_WINDOWS', 'الأبواب والنوافذ', 'Doors & Windows', '4418', 'يُفضل التغليف الواقي للزجاج والحواف.', 'Protective wrapping for glass and edges is recommended.', true, true, false, true, 14),

    -- FURNITURE (50000000-0000-0000-0000-000000000003)
    ('55000000-0000-0000-0000-000000000041', '50000000-0000-0000-0000-000000000003', 'FURN_HOME', 'أثاث منزلي', 'Home Furniture', '9403', 'يُنصح بالتغليف الواقي وبطانيات النقل لمنع الخدوش.', 'Use protective wrapping and moving blankets.', true, true, false, false, 1),
    ('55000000-0000-0000-0000-000000000042', '50000000-0000-0000-0000-000000000003', 'FURN_OFFICE', 'أثاث مكتبي', 'Office Furniture', '9403', NULL, NULL, true, true, false, false, 2),
    ('55000000-0000-0000-0000-000000000043', '50000000-0000-0000-0000-000000000003', 'FURN_BEDROOMS', 'غرف نوم', 'Bedroom Sets', '9403', 'يفضل تفكيك القطع الكبيرة وترقيم البراغي والملحقات.', 'Disassemble large frames and label hardware.', true, true, false, false, 3),
    ('55000000-0000-0000-0000-000000000044', '50000000-0000-0000-0000-000000000003', 'FURN_SEATING', 'مجالس وكراسي', 'Majlis & Seating', '9401', 'احمِ الأقمشة من الغبار والرطوبة بصندوق مغلق.', 'Protect upholstery from dust and moisture in a closed box.', true, true, false, false, 4),
    ('55000000-0000-0000-0000-000000000045', '50000000-0000-0000-0000-000000000003', 'FURN_TABLES_DESKS', 'طاولات ومكاتب', 'Tables & Desks', '9403', NULL, NULL, true, true, false, false, 5),
    ('55000000-0000-0000-0000-000000000046', '50000000-0000-0000-0000-000000000003', 'FURN_HOME_APPLIANCES', 'أجهزة منزلية', 'Home Appliances', '8418', 'يُنصح بنقل الثلاجات والغسالات عمودياً وتثبيتها جيداً.', 'Keep refrigerators/washers upright and securely strapped.', true, true, false, true, 6),
    ('55000000-0000-0000-0000-000000000047', '50000000-0000-0000-0000-000000000003', 'FURN_ELECTRONICS', 'أجهزة إلكترونية', 'Electronics', '8528', 'شحنة حساسة للصدمات والرطوبة — تغليف مبطّن موصى به.', 'Shock- and moisture-sensitive — cushioned packaging advised.', true, true, false, true, 7),
    ('55000000-0000-0000-0000-000000000048', '50000000-0000-0000-0000-000000000003', 'FURN_HOUSEHOLD_ITEMS', 'أدوات ومستلزمات منزلية', 'Household Supplies', '3924', NULL, NULL, true, true, false, false, 8),
    ('55000000-0000-0000-0000-000000000049', '50000000-0000-0000-0000-000000000003', 'FURN_PERSONAL_BELONGINGS', 'منقولات شخصية', 'Personal Belongings', NULL, 'يُنصح بجرد الكراتين وترقيمها قبل التحميل.', 'Inventory and number cartons before loading.', true, false, false, false, 9),
    ('55000000-0000-0000-0000-000000000050', '50000000-0000-0000-0000-000000000003', 'FURN_HOSPITALITY_FIXTURES', 'تجهيزات فنادق ومحلات ومدارس', 'Hotel, Retail & School Fixtures', '9403', NULL, NULL, false, true, false, false, 10),

    -- AGRICULTURE (50000000-0000-0000-0000-000000000004)
    ('55000000-0000-0000-0000-000000000061', '50000000-0000-0000-0000-000000000004', 'AGRI_CROPS_GRAINS', 'الحبوب والمحاصيل الزراعية', 'Raw Agricultural Crops', '1001', 'تُستخدم للحبوب والمحاصيل الخام غير المصنّعة.', 'Used for raw, unprocessed agricultural crops.', true, true, false, false, 1),
    ('55000000-0000-0000-0000-000000000062', '50000000-0000-0000-0000-000000000004', 'AGRI_VEGETABLES', 'الخضروات', 'Fresh Vegetables', '0709', 'تتطلب تهوية جيدة أو تبريداً للمسافات الطويلة.', 'Requires ventilation or cooling for long hauls.', true, true, false, true, 2),
    ('55000000-0000-0000-0000-000000000063', '50000000-0000-0000-0000-000000000004', 'AGRI_FRUITS', 'الفواكه', 'Fresh Fruits', '0810', 'تجنب تكديس الصناديق المفرط وراعِ التبريد عند الحاجة.', 'Avoid over-stacking crates and use cooling as needed.', true, true, false, true, 3),
    ('55000000-0000-0000-0000-000000000064', '50000000-0000-0000-0000-000000000004', 'AGRI_DATES', 'التمور', 'Dates', '0804', 'يُنصح بحمايتها من الحرارة العالية أثناء النقل.', 'Protect from excessive heat during transit.', true, true, false, false, 4),
    ('55000000-0000-0000-0000-000000000065', '50000000-0000-0000-0000-000000000004', 'AGRI_COFFEE', 'البن', 'Coffee Beans (Raw/Green)', '0901', 'احفظ الأكياس جافة وبعيدة عن الروائح القوية.', 'Keep bags dry and away from strong odors.', true, true, false, false, 5),
    ('55000000-0000-0000-0000-000000000066', '50000000-0000-0000-0000-000000000004', 'AGRI_COTTON', 'القطن', 'Cotton', '5201', 'مادة قابلة للاشتعال — يُنصح بتغطية البالات وإبعاد مصادر الحرارة.', 'Flammable fiber — cover bales and keep away from ignition sources.', true, true, false, true, 6),
    ('55000000-0000-0000-0000-000000000067', '50000000-0000-0000-0000-000000000004', 'AGRI_ANIMAL_FEED', 'الأعلاف', 'Animal Feed & Fodder', '2309', 'احمِ البالات/الأكياس من الأمطار والرطوبة.', 'Keep bales/bags dry and sheltered from rain.', true, true, false, false, 7),
    ('55000000-0000-0000-0000-000000000068', '50000000-0000-0000-0000-000000000004', 'AGRI_SEEDS', 'البذور الزراعية', 'Agricultural Seeds', '1209', 'احفظها في بيئة جافة ومعتدلة الحرارة.', 'Store in a dry, temperate environment.', true, true, false, false, 8),
    ('55000000-0000-0000-0000-000000000069', '50000000-0000-0000-0000-000000000004', 'AGRI_SEEDLINGS_PLANTS', 'الشتلات والنباتات', 'Seedlings & Live Plants', '0602', 'تتطلب تثبيتاً لطيفاً وتهوية وحماية من الرياح القوية.', 'Requires gentle securing, ventilation, and wind protection.', true, true, false, true, 9)
ON CONFLICT (code) DO NOTHING;

COMMIT;
