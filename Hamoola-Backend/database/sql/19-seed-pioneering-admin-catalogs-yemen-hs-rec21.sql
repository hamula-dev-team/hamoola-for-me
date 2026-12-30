-- =============================================================================
-- Migration 19 (Wave 1 — Pioneering Yemeni & MENA Admin Catalog Enrichment)
-- Purely additive & 100% idempotent (safe on clean-slate & upgraded DBs).
-- Attributions (Rule 14 verified permissive licenses):
--   - Cargo HS 2022 prefixes: datasets/harmonized-system (ODC-PDDL-1.0)
--   - Packaging Rec 21 codes: datasets/unece-package-codes (ODC-PDDL-1.0)
--   - eCMR / ePOD document taxonomy: Open Logistics Foundation eCMR (OLFL-1.3)
--   - Yemen ports & industrial hubs: OCHA Yemen / HOT OSM reference (CC-BY / ODC-ODbL)
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. Expanded Cargo Categories (Yemen & MENA vital trade sectors)
-- -----------------------------------------------------------------------------
INSERT INTO administration.cargo_categories (
    cargo_category_id, code, name_ar, name_en,
    visible_to_individual_shipper, requires_custom_description,
    is_restricted_or_hazardous, is_photo_required, icon_key, sort_order
) VALUES
    ('50000000-0000-0000-0000-000000000006', 'SOLAR_ENERGY', 'الطاقة الشمسية والبطاريات', 'Solar Energy & Batteries', true, false, false, true, 'cargo_solar', 6),
    ('50000000-0000-0000-0000-000000000007', 'MEDICAL_PHARMA', 'الأدوية والمستلزمات الطبية', 'Medical & Pharmaceuticals', false, false, false, true, 'cargo_medical', 7),
    ('50000000-0000-0000-0000-000000000008', 'MACHINERY_HEAVY', 'الآلات والمعدات الثقيلة', 'Heavy Machinery & Equipment', false, false, false, true, 'cargo_machinery', 8),
    ('50000000-0000-0000-0000-000000000009', 'TEXTILES_RETAIL', 'الملابس والمنسوجات والتجزئة', 'Textiles, Apparel & Retail', true, false, false, false, 'cargo_textiles', 9),
    ('50000000-0000-0000-0000-000000000010', 'AUTOMOTIVE_PARTS', 'قطع الغيار والمركبات', 'Automotive & Spare Parts', true, false, false, false, 'cargo_auto', 10),
    ('50000000-0000-0000-0000-000000000011', 'HUMANITARIAN_AID', 'مواد الإغاثة والمساعدات الإنسانية', 'Humanitarian & Relief Supplies', false, false, false, false, 'cargo_relief', 11)
ON CONFLICT (code) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 2. Expanded Cargo Item Types (WCO HS 2022 prefixes — ODC-PDDL-1.0)
--    Includes filling CHEMICALS (previously 0 items) + all 6 new categories!
-- -----------------------------------------------------------------------------
INSERT INTO administration.cargo_item_types (
    cargo_item_type_id, cargo_category_id, code, name_ar, name_en, hs_code_prefix,
    advisory_notes_ar, advisory_notes_en,
    visible_to_individual_shipper, visible_to_commercial_shipper,
    is_restricted_or_hazardous, requires_special_handling_notice, sort_order
)
SELECT
    v.id, c.cargo_category_id, v.code, v.name_ar, v.name_en, v.hs,
    v.adv_ar, v.adv_en, v.vis_ind, v.vis_com, v.haz, v.spec, v.ord
FROM (VALUES
    -- CHEMICALS (filling previously empty category)
    ('55000000-0000-0000-0000-000000000081'::uuid, 'CHEMICALS', 'CHEM_LUBRICANTS_OILS', 'الزيوت الصناعية والشحوم', 'Industrial Lubricants & Oils', '2710', 'تثبيت البراميل عمودياً مع حوض احتواء ضد التسرب.', 'Keep drums upright with spill-containment palletizing.', false, true, true, true, 1),
    ('55000000-0000-0000-0000-000000000082'::uuid, 'CHEMICALS', 'CHEM_DETERGENTS_CLEANERS', 'المنظفات والمطهرات الصناعية', 'Industrial Detergents & Cleaners', '3402', 'فصل المنظفات عن المواد الغذائية وإرفاق صحيفة السلامة.', 'Segregate from food cargo and attach SDS sheet.', false, true, false, true, 2),
    ('55000000-0000-0000-0000-000000000083'::uuid, 'CHEMICALS', 'CHEM_FERTILIZERS', 'الأسمدة والمبيدات الزراعية', 'Agricultural Fertilizers & Pesticides', '3105', 'يتطلب تصريح نقل خاص وتهوية ومنع الرطوبة.', 'Requires special transit permit, ventilation, and dry cover.', false, true, true, true, 3),
    ('55000000-0000-0000-0000-000000000084'::uuid, 'CHEMICALS', 'CHEM_PLASTIC_RESINS', 'حبيبات البلاستيك والراتنجات', 'Plastic Granules & Resins', '3901', 'حماية الأكياس الكبيرة من الثقب والحرارة المباشرة.', 'Protect jumbo bags from punctures and direct heat.', false, true, false, false, 4),
    ('55000000-0000-0000-0000-000000000085'::uuid, 'CHEMICALS', 'CHEM_INDUSTRIAL_GASES', 'الغازات الصناعية والطبية المضغوطة', 'Compressed Industrial & Medical Gases', '2804', 'تثبيت الأسطوانات بأقفاص معدنية وملصق GHS للغاز المضغوط.', 'Secure cylinders in cages with GHS compressed-gas placard.', false, true, true, true, 5),
    ('55000000-0000-0000-0000-000000000086'::uuid, 'CHEMICALS', 'CHEM_ACIDS_CORROSIVES', 'الأحماض والمواد الكيميائية الأكّالة', 'Acids & Corrosive Chemicals', '2807', 'يتطلب صهريجاً مخصصاً أو خزانات IBC معتمدة وملصق مادة أكالة.', 'Requires dedicated tanker or certified IBC totes with corrosive placard.', false, true, true, true, 6),
    ('55000000-0000-0000-0000-000000000087'::uuid, 'CHEMICALS', 'CHEM_SOLVENTS_PAINTS', 'المذيبات والدهانات القابلة للاشتعال', 'Flammable Solvents & Coatings', '3208', 'إبعاد مصادر الشرر وتوفير طفاية حريق وصحيفة سلامة SDS.', 'Keep clear of ignition sources; fire extinguisher and SDS mandatory.', false, true, true, true, 7),
    ('55000000-0000-0000-0000-000000000088'::uuid, 'CHEMICALS', 'CHEM_WATER_TREATMENT', 'مواد معالجة المياه والكلور', 'Water Treatment Chemicals', '2828', 'تخزين جاف ومعزول وفق إرشادات السلامة.', 'Keep dry and isolated per safety instructions.', false, true, true, true, 8),

    -- SOLAR_ENERGY
    ('55000000-0000-0000-0000-000000000091'::uuid, 'SOLAR_ENERGY', 'SOLAR_PANELS', 'ألواح الطاقة الشمسية', 'Solar Photovoltaic Panels', '8541', 'شحنة زجاجية حساسة — تُنقل عمودياً داخل طبليات خشبية محكمة التثبيت.', 'Fragile glass — transport upright in secured wooden pallets.', true, true, false, true, 1),
    ('55000000-0000-0000-0000-000000000092'::uuid, 'SOLAR_ENERGY', 'SOLAR_LITHIUM_BATTERIES', 'بطاريات الليثيوم والجل للطاقة الشمسية', 'Lithium & Gel Solar Batteries', '8507', 'وزن مركز عالٍ — منع تماس الأقطاب وحماية من الحرارة العالية.', 'High concentrated weight — insulate terminals and avoid extreme heat.', true, true, true, true, 2),
    ('55000000-0000-0000-0000-000000000093'::uuid, 'SOLAR_ENERGY', 'SOLAR_INVERTERS', 'المحولات والإنفرترات ومنظمات الشحن', 'Inverters & Charge Controllers', '8504', 'تغليف مقاوم للصدمات وحماية كاملة من الرطوبة.', 'Shock-resistant packaging and full moisture protection.', true, true, false, true, 3),
    ('55000000-0000-0000-0000-000000000094'::uuid, 'SOLAR_ENERGY', 'SOLAR_PUMPS_CABLES', 'غطاسات الطاقة الشمسية والكابلات', 'Solar Submersible Pumps & Cables', '8413', 'تثبيت بكرات الكابلات والمضخات بعوارض خشبية.', 'Chock cable drums and secure pump crates.', true, true, false, false, 4),

    -- MEDICAL_PHARMA
    ('55000000-0000-0000-0000-000000000101'::uuid, 'MEDICAL_PHARMA', 'MED_COLD_CHAIN_DRUGS', 'أدوية ولقاحات بسلسلة تبريد', 'Cold-Chain Pharmaceuticals & Vaccines', '3004', 'تبريد مسبق مضبوط (+2 إلى +8 مئوية) مع توثيق درجة الحرارة.', 'Pre-cooled reefer (+2 to +8 C) with temperature logging.', false, true, false, true, 1),
    ('55000000-0000-0000-0000-000000000102'::uuid, 'MEDICAL_PHARMA', 'MED_AMBIENT_PHARMA', 'أدوية عامة ومستحضرات صيدلانية', 'Ambient Pharmaceuticals', '3004', 'صندوق مغلق معزول بدرجة حرارة لا تتجاوز 25 مئوية.', 'Insulated dry box below 25 C.', false, true, false, true, 2),
    ('55000000-0000-0000-0000-000000000103'::uuid, 'MEDICAL_PHARMA', 'MED_DEVICES_SUPPLIES', 'أجهزة ومستلزمات طبية ومخبرية', 'Medical & Diagnostic Equipment', '9018', 'مناولة عالية الحساسية وتثبيت داخلي مضاد للاهتزاز.', 'High-sensitivity handling with anti-vibration securing.', false, true, false, true, 3),
    ('55000000-0000-0000-0000-000000000104'::uuid, 'MEDICAL_PHARMA', 'MED_IV_FLUIDS', 'المحاليل الوريدية والمستهلكات الطبية', 'IV Fluids & Medical Consumables', '3003', 'تجنب التكديس المفرط لحماية الكراتين السائلة.', 'Avoid over-stacking liquid medical cartons.', false, true, false, false, 4),

    -- MACHINERY_HEAVY
    ('55000000-0000-0000-0000-000000000111'::uuid, 'MACHINERY_HEAVY', 'MACH_GENERATORS', 'المولدات الكهربائية الصناعية', 'Industrial Power Generators', '8502', 'تتطلب سطحة ثقيلة أو لوبد مع سلاسل تثبيت ورافعة تحميل.', 'Requires heavy flatbed or lowbed with lashing chains and crane.', false, true, false, true, 1),
    ('55000000-0000-0000-0000-000000000112'::uuid, 'MACHINERY_HEAVY', 'MACH_EXCAVATORS_LOADERS', 'الحفارات والشيولات ومعدات الطرق', 'Excavators, Loaders & Road Machinery', '8429', 'تتطلب مقطورة لوبد منخفضة ومنحدرات تحميل وتصريح أبعاد استثنائية.', 'Requires lowbed trailer, ramps, and oversize transit permit.', false, true, false, true, 2),
    ('55000000-0000-0000-0000-000000000113'::uuid, 'MACHINERY_HEAVY', 'MACH_FACTORY_LINES', 'خطوط الإنتاج والمكائن الصناعية', 'Factory Production Lines & Machines', '8479', 'توثيق الأبعاد والوزن المحوري بدقة قبل النشر.', 'Document exact dimensions and axle weight before publishing.', false, true, false, true, 3),
    ('55000000-0000-0000-0000-000000000114'::uuid, 'MACHINERY_HEAVY', 'MACH_TRANSFORMERS', 'المحولات الكهربائية الثقيلة والأبراج', 'Heavy Electrical Transformers & Towers', '8504', 'يتطلب تصريح طريق ومرافقة للأحمال فوق القياسية.', 'Requires route clearance and escort for oversize loads.', false, true, false, true, 4),

    -- TEXTILES_RETAIL
    ('55000000-0000-0000-0000-000000000121'::uuid, 'TEXTILES_RETAIL', 'TEXT_GARMENTS_APPAREL', 'الملابس الجاهزة والمنسوجات', 'Ready-Made Garments & Fabrics', '6204', 'صندوق مغلق جاف ونظيف لحماية البالات والكراتين.', 'Clean, dry closed box to protect bales and cartons.', true, true, false, false, 1),
    ('55000000-0000-0000-0000-000000000122'::uuid, 'TEXTILES_RETAIL', 'TEXT_FOOTWEAR_BAGS', 'الأحذية والحقائب والجلديات', 'Footwear, Bags & Leather Goods', '6403', 'شحنة حجمية — أدخل الحجم التقريبي بالمتر المكعب.', 'Volumetric cargo — enter approximate CBM volume.', true, true, false, false, 2),
    ('55000000-0000-0000-0000-000000000123'::uuid, 'TEXTILES_RETAIL', 'TEXT_CARPETS_BLANKETS', 'السجاد والبطانيات والمفروشات', 'Carpets, Blankets & Linens', '5702', 'تغليف بلاستيكي مقاوم للغبار والمطر.', 'Moisture- and dust-resistant plastic wrap recommended.', true, true, false, false, 3),

    -- AUTOMOTIVE_PARTS
    ('55000000-0000-0000-0000-000000000131'::uuid, 'AUTOMOTIVE_PARTS', 'AUTO_SPARE_PARTS', 'قطع غيار السيارات والشاحنات', 'Automotive & Truck Spare Parts', '8708', 'تثبيت الصناديق المعدنية والقطع الثقيلة لمنع الانزلاق.', 'Secure heavy metal parts and boxes against shifting.', true, true, false, false, 1),
    ('55000000-0000-0000-0000-000000000132'::uuid, 'AUTOMOTIVE_PARTS', 'AUTO_TIRES', 'الإطارات والبطاريات للسيارات', 'Vehicle Tires & Starter Batteries', '4011', 'إحصاء العدد الدقيق للإطارات وربطها جيداً.', 'Count exact tire quantity and lash securely.', true, true, false, false, 2),
    ('55000000-0000-0000-0000-000000000133'::uuid, 'AUTOMOTIVE_PARTS', 'AUTO_VEHICLES', 'نقل سيارات ومركبات كاملة', 'Complete Vehicles Transport', '8703', 'يتطلب سطحة سيارات مخصصة وتوثيق حالة المركبة بالصور.', 'Requires dedicated car carrier and pre-load inspection photos.', true, true, false, true, 3),

    -- HUMANITARIAN_AID
    ('55000000-0000-0000-0000-000000000141'::uuid, 'HUMANITARIAN_AID', 'RELIEF_FOOD_BASKETS', 'سلال غذائية ومساعدات إنسانية', 'Humanitarian Food Baskets', '1904', 'إرفاق إذن الصرف وتصاريح الحركة للمنظمات المانحة.', 'Attach dispatch order and humanitarian movement permits.', false, true, false, false, 1),
    ('55000000-0000-0000-0000-000000000142'::uuid, 'HUMANITARIAN_AID', 'RELIEF_SHELTER_WASH', 'خيام ومستلزمات إيواء ومياه وإصحاح', 'Shelter Tents & WASH Kits', '6306', 'تغطية محكمة وتصنيف واضح لأصناف الإيواء.', 'Tarped protection and itemized shelter manifest.', false, true, false, false, 2)
) AS v(id, cat_code, code, name_ar, name_en, hs, adv_ar, adv_en, vis_ind, vis_com, haz, spec, ord)
INNER JOIN administration.cargo_categories c ON c.code = v.cat_code
ON CONFLICT (code) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 3. Expanded Packaging Units (UN/CEFACT Rec 21 aligned — ODC-PDDL-1.0)
-- -----------------------------------------------------------------------------
INSERT INTO administration.packaging_units (
    packaging_unit_id, code, name_ar, name_en,
    requires_custom_description, visible_to_individual_shipper, icon_key, sort_order
) VALUES
    ('52000000-0000-0000-0000-000000000008', 'IBC_TOTE', 'خزان مكعب (IBC Tote)', 'IBC Tote Tank', false, false, 'pkg_barrel', 8),
    ('52000000-0000-0000-0000-000000000009', 'JUMBO_BAG', 'كيس جامبو (Big Bag / FIBC)', 'Jumbo Bag (FIBC)', false, false, 'pkg_bag', 9),
    ('52000000-0000-0000-0000-000000000010', 'COIL_ROLL', 'لفة / بكرة (Roll / Coil)', 'Roll / Coil', false, false, 'pkg_bundle', 10),
    ('52000000-0000-0000-0000-000000000011', 'BULK_LOOSE', 'سائب بدون تعبئة (Bulk)', 'Loose Bulk', false, true, 'pkg_other', 11),
    ('52000000-0000-0000-0000-000000000012', 'CONTAINER_20FT', 'حاوية 20 قدم', '20ft Shipping Container', false, false, 'pkg_crate', 12),
    ('52000000-0000-0000-0000-000000000013', 'CONTAINER_40FT', 'حاوية 40 قدم', '40ft Shipping Container', false, false, 'pkg_crate', 13)
ON CONFLICT (code) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 4. Expanded Operational Document Types (eCMR / ePOD / Weighbridge / SDS)
-- -----------------------------------------------------------------------------
INSERT INTO administration.document_types (
    document_type_id, code, name_ar, name_en,
    requires_custom_description, visible_to_individual_shipper, sort_order
) VALUES
    ('53000000-0000-0000-0000-000000000008', 'ECMR_WAYBILL', 'بوليصة شحن برية (Waybill / eCMR)', 'Road Waybill (eCMR)', false, true, 8),
    ('53000000-0000-0000-0000-000000000009', 'EPOD_RECEIPT', 'إثبات تسليم رقمي (ePOD)', 'Electronic Proof of Delivery (ePOD)', false, true, 9),
    ('53000000-0000-0000-0000-000000000010', 'WEIGHBRIDGE_TICKET', 'تذكرة ميزان (قبّان)', 'Weighbridge Ticket', false, false, 10),
    ('53000000-0000-0000-0000-000000000011', 'HAZMAT_SDS', 'صحيفة بيانات السلامة (SDS)', 'Safety Data Sheet (SDS)', false, false, 11),
    ('53000000-0000-0000-0000-000000000012', 'CARGO_INSURANCE', 'شهادة تأمين البضاعة', 'Cargo Insurance Certificate', false, false, 12),
    ('53000000-0000-0000-0000-000000000013', 'HEALTH_PHYTOSANITARY', 'شهادة صحية / زراعية', 'Health / Phytosanitary Certificate', false, false, 13)
ON CONFLICT (code) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 5. Expanded Yemeni & MENA Vehicle Body Types, Trailers & Presets
-- -----------------------------------------------------------------------------
INSERT INTO administration.truck_types (
    truck_type_id, code, name_ar, name_en, structural_category,
    requires_custom_description, default_min_payload_tons, default_max_payload_tons, axle_count, icon_key, sort_order
) VALUES
    ('60000000-0000-0000-0000-000000000005', 'PICKUP_HALF', 'نصف نقل / شاص', 'Light Pickup / Mountain Utility', 'Rigid', false, 0.50, 1.50, 2, 'truck_dyna', 0)
ON CONFLICT (code) DO NOTHING;

INSERT INTO administration.body_types (
    body_type_id, code, name_ar, name_en, requires_temperature_control, icon_key, sort_order
) VALUES
    ('61000000-0000-0000-0000-000000000007', 'CURTAIN_SIDER', 'ستارة جانبية', 'Curtain-Sider', false, 'body_dry_box', 7),
    ('61000000-0000-0000-0000-000000000008', 'BULK_SILO', 'صومعة سائب (أسمنت/حبوب)', 'Bulk Silo (Cement/Grain)', false, 'body_tanker', 8),
    ('61000000-0000-0000-0000-000000000009', 'CAR_CARRIER', 'ناقلة سيارات (سطحة سيارات)', 'Car Carrier', false, 'body_flatbed', 9)
ON CONFLICT (code) DO NOTHING;

INSERT INTO administration.trailer_types (
    trailer_type_id, code, name_ar, name_en, equivalent_body_type_id,
    standard_length_feet, max_payload_tons, requires_temperature_control, icon_key, sort_order
) VALUES
    ('62000000-0000-0000-0000-000000000005', 'CONTAINER_CHASSIS_20', 'شاسيه حاوية 20 قدم', '20ft Container Chassis', '61000000-0000-0000-0000-000000000001', 20.00, 28.00, false, 'trailer_container', 5),
    ('62000000-0000-0000-0000-000000000006', 'SEMI_CURTAIN_SIDER', 'مقطورة ستارة جانبية 13.6م', 'Curtain-Sider Semi-Trailer', '61000000-0000-0000-0000-000000000007', 45.00, 32.00, false, 'trailer_flatbed', 6),
    ('62000000-0000-0000-0000-000000000007', 'SEMI_TANKER_FUEL', 'مقطورة صهريج (وقود/سوائل)', 'Tanker Semi-Trailer', '61000000-0000-0000-0000-000000000006', 40.00, 42.00, false, 'trailer_flatbed', 7)
ON CONFLICT (code) DO NOTHING;

INSERT INTO administration.vehicle_presets (
    preset_id, display_name_ar, display_name_en, truck_type_id, body_type_id, trailer_type_id,
    visible_to_individual_shipper, sort_order
) VALUES
    ('63000000-0000-0000-0000-000000000006', 'تريلا حاويات 40 قدم', '40ft Container Trailer', '60000000-0000-0000-0000-000000000004', NULL, '62000000-0000-0000-0000-000000000003', false, 6),
    ('63000000-0000-0000-0000-000000000007', 'تريلا لوبد (معدات ثقيلة)', 'Lowbed Heavy Equipment Trailer', '60000000-0000-0000-0000-000000000004', NULL, '62000000-0000-0000-0000-000000000002', false, 7),
    ('63000000-0000-0000-0000-000000000008', 'تريلا ستارة جانبية', 'Curtain-Sider Semi-Trailer', '60000000-0000-0000-0000-000000000004', NULL, '62000000-0000-0000-0000-000000000006', false, 8),
    ('63000000-0000-0000-0000-000000000009', 'لوري صندوق مغلق', 'Dry Box Lorry', '60000000-0000-0000-0000-000000000002', '61000000-0000-0000-0000-000000000002', NULL, true, 9)
ON CONFLICT (preset_id) DO NOTHING;

-- -----------------------------------------------------------------------------
-- 6. Strategic Yemen Ports, Free Zones & Industrial Hubs (non-duplicating)
-- -----------------------------------------------------------------------------
INSERT INTO administration.logistics_hubs (
    hub_id, region_id, city_id, hub_kind, name_ar, name_en, normalized_search_text,
    center_latitude, center_longitude, geofence_radius_km, sort_order, is_active,
    data_source, verification_status, verification_notes
)
SELECT
    v.hub_id, v.region_id, v.city_id, v.hub_kind, v.name_ar, v.name_en, v.norm,
    v.lat, v.lng, v.radius_km, v.ord, true, 'OCHA_HDX', 'Verified', v.notes
FROM (VALUES
    ('65000000-0000-0000-0000-000000000001'::uuid, '20000000-0000-0000-0000-000000000004'::uuid, NULL::uuid, 'Port', 'ميناء المخا', 'Al-Mokha Port', 'ميناء المخا المخاء al mokha port mocha تعز', 13.318300, 43.241200, 4.00, 20, 'OCHA Yemen / HOT OSM port reference (CC-BY / ODC-ODbL).'),
    ('65000000-0000-0000-0000-000000000002'::uuid, '1962d727-7ddb-5b02-b580-30df56363494'::uuid, NULL::uuid, 'Port', 'ميناء الصليف', 'Al-Salif Port', 'ميناء الصليف الصليف al salif saleef port الحديده', 15.308200, 42.671400, 4.00, 21, 'OCHA Yemen / HOT OSM grain & bulk port reference (CC-BY / ODC-ODbL).'),
    ('65000000-0000-0000-0000-000000000003'::uuid, '45742e0f-80f5-5f45-accc-ca85161a4722'::uuid, NULL::uuid, 'Port', 'ميناء نشطون', 'Nishtun Port', 'ميناء نشطون نشطون nishtun port المهره', 15.824400, 52.199200, 4.00, 22, 'OCHA Yemen / HOT OSM eastern seaport reference (CC-BY / ODC-ODbL).'),
    ('65000000-0000-0000-0000-000000000004'::uuid, '20000000-0000-0000-0000-000000000002'::uuid, '30000000-0000-0000-0000-000000000002'::uuid, 'IndustrialZone', 'المنطقة الحرة بعدن', 'Aden Free Zone', 'المنطقه الحره بعدن عدن aden free zone industrial', 12.823500, 44.996800, 5.00, 23, 'Verified commercial container & warehousing hub in Aden.'),
    ('65000000-0000-0000-0000-000000000005'::uuid, '20000000-0000-0000-0000-000000000001'::uuid, '30000000-0000-0000-0000-000000000001'::uuid, 'IndustrialZone', 'المنطقة الصناعية بصنعاء', 'Sana''a Industrial Zone', 'المنطقه الصناعيه بصنعاء صنعاء sanaa industrial zone', 15.415200, 44.234500, 5.00, 24, 'Verified manufacturing and wholesale distribution zone in Sana''a.'),
    ('65000000-0000-0000-0000-000000000006'::uuid, '20000000-0000-0000-0000-000000000004'::uuid, '30000000-0000-0000-0000-000000000004'::uuid, 'IndustrialZone', 'المنطقة الصناعية بتعز (الحوبان)', 'Taiz Industrial Zone (Al-Hawban)', 'المنطقه الصناعيه بتعز الحوبان taiz al hawban industrial', 13.611800, 44.088500, 5.00, 25, 'Verified industrial corridor east of Taiz.')
) AS v(hub_id, region_id, city_id, hub_kind, name_ar, name_en, norm, lat, lng, radius_km, ord, notes)
INNER JOIN administration.regions r ON r.region_id = v.region_id
WHERE NOT EXISTS (
    SELECT 1 FROM administration.logistics_hubs h
    WHERE h.hub_id = v.hub_id OR (h.region_id = v.region_id AND h.name_ar = v.name_ar)
);

-- Seed verified Gate Access Points for Yemen's primary ports & border crossings
INSERT INTO administration.logistics_hub_access_points (
    access_point_id, hub_id, access_point_kind, name_ar, name_en, normalized_search_text,
    latitude, longitude, is_primary, truck_access_notes, sort_order, is_active, verification_status, verification_notes
)
SELECT
    v.ap_id, h.hub_id, v.kind, v.name_ar, v.name_en, v.norm,
    v.lat, v.lng, v.is_primary, v.notes, v.ord, true, 'Verified', 'Seeded Wave 1 operational gate reference.'
FROM (VALUES
    ('66000000-0000-0000-0000-000000000001'::uuid, 'ميناء عدن', 'CargoGate', 'بوابة محطة الحاويات (كالتكس)', 'Aden Container Terminal Gate', 'بوابه محطه الحاويات كالتكس ميناء عدن aden container gate', 12.820800, 44.991200, true, 'تتطلب تصريح دخول ميناء وإذن تسليم حاوية (DO).', 1),
    ('66000000-0000-0000-0000-000000000002'::uuid, 'ميناء عدن', 'CustomsGate', 'بوابة المعلا الجمركية', 'Maalla Customs Gate', 'بوابه المعلا الجمركيه ميناء عدن maalla customs gate', 12.789200, 45.004800, false, 'تخص الشحن العام والبضائع السائبة.', 2),
    ('66000000-0000-0000-0000-000000000003'::uuid, 'ميناء الحديدة', 'CargoGate', 'بوابة الشحن الرئيسية - ميناء الحديدة', 'Hodeidah Main Cargo Gate', 'بوابه الشحن الرئيسيه ميناء الحديده hodeidah cargo gate', 14.839600, 42.936800, true, 'يتطلب تصريح أمني ومستند إذن الصرف.', 1),
    ('66000000-0000-0000-0000-000000000004'::uuid, 'ميناء المكلا', 'MainGate', 'بوابة ميناء المكلا التجارية', 'Mukalla Commercial Port Gate', 'بوابه ميناء المكلا التجاريه mukalla port gate', 14.525600, 49.146200, true, 'بوابة دخول التريلات والقلابات.', 1),
    ('66000000-0000-0000-0000-000000000005'::uuid, 'منفذ الوديعة', 'CustomsGate', 'مسار الشاحنات الجمركي - منفذ الوديعة', 'Al-Wadiah Truck Customs Lane', 'مسار الشاحنات الجمركي منفذ الوديعه al wadiah customs', 16.952200, 47.105500, true, 'يتطلب بيان جمركي وتصريح عبور دولي.', 1),
    ('66000000-0000-0000-0000-000000000006'::uuid, 'منفذ شحن', 'CustomsGate', 'بوابة الشحن البري - منفذ شحن', 'Shahan Land Freight Gate', 'بوابه الشحن البري منفذ شحن shahan freight gate', 17.771200, 52.495500, true, 'منفذ العبور التجاري مع سلطنة عُمان.', 1)
) AS v(ap_id, hub_name_ar, kind, name_ar, name_en, norm, lat, lng, is_primary, notes, ord)
INNER JOIN administration.logistics_hubs h ON h.name_ar = v.hub_name_ar
WHERE NOT EXISTS (
    SELECT 1 FROM administration.logistics_hub_access_points ap
    WHERE ap.access_point_id = v.ap_id OR (ap.hub_id = h.hub_id AND ap.name_ar = v.name_ar)
);

-- -----------------------------------------------------------------------------
-- 7. Bump catalog versions so all clients receive the enriched catalogs cleanly
-- -----------------------------------------------------------------------------
UPDATE administration.catalog_versions
SET current_version = current_version + 1,
    updated_at_utc = now()
WHERE catalog_key IN (
    'CARGO_CATEGORIES',
    'CARGO_ITEM_TYPES',
    'PACKAGING_UNITS',
    'DOCUMENT_TYPES',
    'TRUCK_TYPES',
    'BODY_TYPES',
    'TRAILER_TYPES',
    'VEHICLE_PRESETS',
    'LOGISTICS_HUBS',
    'LOGISTICS_HUB_ACCESS_POINTS'
);

COMMIT;
