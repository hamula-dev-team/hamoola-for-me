-- ============================================================================
-- Rule 18 Migration: 20261231_2135_mustafa_seed_ye_sa_ae_cities_and_districts.sql
-- Purpose:
--   1. Align data_source CHECK constraints on cities/districts with
--      GeographyGovernanceConstants.DataSources ('GeoNames', 'Saudi_MOMRAH', 'Yemen_OpenSource').
--   2. Ensure SAUDI_MOMRAH & YEMEN_INFO exist in administration.geo_sources (GEONAMES already exists).
--   3. Backfill time_zone_id (IANA) on ALL existing cities & logistics_hubs (YE/SA/AE).
--   4. Map the 21 existing YE cities to verified GeoNames geonameid in geo_source_entity_mappings (0 duplicates).
--   5. Seed clean freight-first cities for SA, YE, and AE using PostGIS ST_Contains (ADM1)
--      with nearest-region fallback for coastal/island points, composite dedup, and external ID mappings.
--   6. Seed curated major-hub districts for SA (MOMRAH CC0-1.0), YE (Yemen-info MIT), and AE (GeoNames).
--   7. Conditionally bump administration.catalog_versions only when rows actually changed.
-- Idempotency: Safe to execute multiple times inside BEGIN..COMMIT.
-- Sources (Rule 14 verified commercial-safe):
--   - GeoNames (CC BY 4.0)
--   - yasseralsamman/saudi-municipal-coding / MOMRAH (MIT code, CC0-1.0 data)
--   - YemenOpenSource/Yemen-info (MIT)
-- ============================================================================

BEGIN;

-- 1. Extend data_source CHECK constraints (matches GeographyGovernanceConstants.DataSources)
ALTER TABLE administration.cities DROP CONSTRAINT IF EXISTS chk_cities_data_source;
ALTER TABLE administration.cities ADD CONSTRAINT chk_cities_data_source
    CHECK (data_source = ANY (ARRAY['Manual'::text, 'OCHA_HDX'::text, 'GeoBoundaries'::text, 'OSM_Nominatim'::text, 'GeoNames'::text, 'Saudi_MOMRAH'::text, 'Yemen_OpenSource'::text, 'ShipperSuggestion'::text]));

ALTER TABLE administration.districts DROP CONSTRAINT IF EXISTS chk_districts_data_source;
ALTER TABLE administration.districts ADD CONSTRAINT chk_districts_data_source
    CHECK (data_source = ANY (ARRAY['Manual'::text, 'OCHA_HDX'::text, 'GeoBoundaries'::text, 'OSM_Nominatim'::text, 'GeoNames'::text, 'Saudi_MOMRAH'::text, 'Yemen_OpenSource'::text, 'ShipperSuggestion'::text]));

-- 2. Ensure geo_sources registry entries exist (GEONAMES already seeded as ...0005)
INSERT INTO administration.geo_sources (
    source_id, source_code, name_ar, name_en, producer_name, official_url,
    adapter_key, data_category, default_license_code, license_url,
    allows_commercial_use, has_share_alike, attribution_template, trust_tier, is_active
) VALUES
    ('51000000-0000-0000-0000-000000000005', 'GEONAMES', 'قاعدة البيانات الجغرافية GeoNames', 'GeoNames Geographical Database', 'GeoNames Association', 'https://www.geonames.org/', 'NONE', 'Places', 'CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/', true, false, 'Data sourced from GeoNames (https://www.geonames.org/) under CC BY 4.0.', 'Institutional', true),
    ('51000000-0000-0000-0000-000000000008', 'SAUDI_MOMRAH', 'الترميز البلدي السعودي (بلدي / MOMRAH)', 'Saudi Municipal Coding (MOMRAH / Balady)', 'Ministry of Municipalities and Housing (via saudi-municipal-coding)', 'https://github.com/yasseralsamman/saudi-municipal-coding', 'NONE', 'Places', 'CC0-1.0', 'https://creativecommons.org/publicdomain/zero/1.0/', true, false, 'Saudi city and district names sourced from MOMRAH municipal coding (CC0-1.0).', 'Authoritative', true),
    ('51000000-0000-0000-0000-000000000009', 'YEMEN_INFO', 'دليل التقسيم الإداري اليمني (Yemen-info)', 'Yemen Administrative Directory (Yemen-info)', 'YemenOpenSource Community', 'https://github.com/YemenOpenSource/Yemen-info', 'NONE', 'Places', 'MIT', 'https://opensource.org/licenses/MIT', true, false, 'Yemen administrative unit names sourced from YemenOpenSource/Yemen-info (MIT License).', 'Community', true)
ON CONFLICT (source_code) DO NOTHING;

-- 3. Backfill IANA time_zone_id on ALL existing cities (incl. is_other_option) and logistics_hubs
CREATE TEMP TABLE _seed_change_flags (
    cities_changed boolean NOT NULL DEFAULT false,
    districts_changed boolean NOT NULL DEFAULT false,
    hubs_changed boolean NOT NULL DEFAULT false
) ON COMMIT DROP;
INSERT INTO _seed_change_flags VALUES (false, false, false);

DO $$
DECLARE v_cnt integer;
BEGIN
    UPDATE administration.cities c
    SET time_zone_id = CASE co.iso_alpha2
            WHEN 'YE' THEN 'Asia/Aden'
            WHEN 'SA' THEN 'Asia/Riyadh'
            WHEN 'AE' THEN 'Asia/Dubai'
        END,
        updated_at_utc = now()
    FROM administration.regions r
    JOIN administration.countries co ON co.country_id = r.country_id
    WHERE c.region_id = r.region_id
      AND c.time_zone_id IS NULL
      AND co.iso_alpha2 IN ('YE', 'SA', 'AE');
    GET DIAGNOSTICS v_cnt = ROW_COUNT;
    IF v_cnt > 0 THEN UPDATE _seed_change_flags SET cities_changed = true; END IF;

    UPDATE administration.logistics_hubs h
    SET time_zone_id = CASE co.iso_alpha2
            WHEN 'YE' THEN 'Asia/Aden'
            WHEN 'SA' THEN 'Asia/Riyadh'
            WHEN 'AE' THEN 'Asia/Dubai'
        END,
        updated_at_utc = now()
    FROM administration.regions r
    JOIN administration.countries co ON co.country_id = r.country_id
    WHERE h.region_id = r.region_id
      AND h.time_zone_id IS NULL
      AND co.iso_alpha2 IN ('YE', 'SA', 'AE');
    GET DIAGNOSTICS v_cnt = ROW_COUNT;
    IF v_cnt > 0 THEN UPDATE _seed_change_flags SET hubs_changed = true; END IF;
END $$;

-- 4. Map the 21 existing YE cities to verified GeoNames geonameid (zero duplicates)
INSERT INTO administration.geo_source_entity_mappings (
    source_id, country_id, target_scope, target_entity_id,
    external_code, external_parent_code, external_name, match_confidence, is_verified
)
SELECT gs.source_id, co.country_id, 'City', v.city_id::uuid, v.gn_id, 'YE', v.gn_name, 1.000, true
FROM (VALUES
    ('30000000-0000-0000-0000-000000000114', '401043', 'Al Jabīn'),
    ('30000000-0000-0000-0000-000000000101', '79455', 'Al Ḩazm'),
    ('30000000-0000-0000-0000-000000000113', '73560', 'Laḩij'),
    ('30000000-0000-0000-0000-000000000104', '79700', 'Al Ghayz̧ah'),
    ('30000000-0000-0000-0000-000000000003', '78754', 'Mukalla'),
    ('30000000-0000-0000-0000-000000000004', '70225', 'Taiz'),
    ('30000000-0000-0000-0000-000000000115', '69426', 'Zinjibār'),
    ('01a28af9-f209-7ea7-a698-5286c9f4dd5b', '75427', 'Hadibu'),
    ('30000000-0000-0000-0000-000000000001', '71137', 'Sanaa'),
    ('30000000-0000-0000-0000-000000000103', '77726', 'Ataq'),
    ('30000000-0000-0000-0000-000000000002', '415189', 'Aden'),
    ('30000000-0000-0000-0000-000000000106', '74477', 'Ibb'),
    ('30000000-0000-0000-0000-000000000110', '79836', 'Al Bayda'),
    ('30000000-0000-0000-0000-000000000105', '79415', 'Al Ḩudaydah'),
    ('30000000-0000-0000-0000-000000000111', '80384', 'Aḑ Ḑāli‘'),
    ('30000000-0000-0000-0000-000000000112', '78977', 'Al Maḩwīt'),
    ('30000000-0000-0000-0000-000000000108', '75337', 'Ḩajjah'),
    ('30000000-0000-0000-0000-000000000107', '76184', 'Dhamār'),
    ('30000000-0000-0000-0000-000000000109', '71334', 'Sa''dah'),
    ('01a28180-fce7-7605-9a35-ec4633515161', '78428', '‘Amrān'),
    ('30000000-0000-0000-0000-000000000102', '72968', 'Ma''rib')
) AS v(city_id, gn_id, gn_name)
JOIN administration.cities c ON c.city_id = v.city_id::uuid
JOIN administration.geo_sources gs ON gs.source_code = 'GEONAMES'
JOIN administration.countries co ON co.iso_alpha2 = 'YE'
ON CONFLICT DO NOTHING;

-- 5. Seed clean Freight-First cities for SA, YE, and AE via PostGIS ST_Contains + composite dedup
CREATE TEMP TABLE _seed_cities (
    city_id uuid PRIMARY KEY,
    iso2 char(2) NOT NULL,
    name_ar text NOT NULL,
    name_en text NOT NULL,
    norm_text text NOT NULL,
    lat numeric(9,6) NOT NULL,
    lon numeric(9,6) NOT NULL,
    radius_km numeric(6,2) NOT NULL,
    sort_order integer NOT NULL,
    settlement_kind text NOT NULL,
    time_zone_id text NOT NULL,
    data_source text NOT NULL,
    gn_id text NOT NULL,
    gn_name text NOT NULL,
    alt_source_code text,
    alt_ext_id text,
    alt_ext_name text
) ON COMMIT DROP;

INSERT INTO _seed_cities VALUES
    ('f77116eb-a75d-5216-a038-7043ad101448', 'SA', 'الرياض', 'Riyadh', 'الرياض riyadh', 24.687730, 46.721850, 35.00, 10, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '108410', 'Riyadh', 'SAUDI_MOMRAH', '21282', 'الرياض'),
    ('3b0b4442-dfb2-5046-8795-15b07d450fa6', 'SA', 'الخرج', 'Al Kharj', 'الخرج al kharj', 24.155410, 47.334570, 15.00, 20, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '109353', 'Al Kharj', 'SAUDI_MOMRAH', '21207', 'الخرج'),
    ('4f73f86d-b623-568e-8085-a1c84648b252', 'SA', 'المجمعة', 'Al Majma''ah', 'المجمعه al majma''ah', 25.910970, 45.356650, 10.00, 110, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '109194', 'Al Majma‘ah', 'SAUDI_MOMRAH', '19352', 'المجمعة'),
    ('c05567d7-b127-5c1f-81e9-0db00296042a', 'SA', 'الزلفي', 'Al Zulfi', 'الزلفي al zulfi', 26.299450, 44.815420, 10.00, 111, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '107781', 'Az Zulfī', 'SAUDI_MOMRAH', '21348', 'الزلفي'),
    ('9376ae15-0fbe-5565-874e-69a9cf3df11e', 'SA', 'شقراء', 'Shaqra', 'شقراء shaqra', 25.240190, 45.251040, 8.00, 112, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '102170', 'Shaqra', 'SAUDI_MOMRAH', '20066', 'شقراء'),
    ('35da50b7-7618-5eec-8ebd-ecad4245fd9b', 'SA', 'الدوادمي', 'Al Dawadmi', 'الدوادمي al dawadmi', 24.507720, 44.392370, 12.00, 113, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '110325', 'Ad Dawādimī', 'SAUDI_MOMRAH', '20210', 'الدوادمي'),
    ('616ced96-e99d-53ff-886f-ce0d35058f8e', 'SA', 'وادي الدواسر', 'Wadi Al Dawasir', 'وادي الدواسر wadi al dawasir', 20.491730, 45.156650, 12.00, 114, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '100596', 'Wadi ad-Dawasir', 'SAUDI_MOMRAH', '20743', 'وادي الدواسر'),
    ('dab2dacb-dbbe-5cdf-aaba-88fd06d029c2', 'SA', 'الأفلاج', 'Al Aflaj', 'الافلاج al aflaj', 22.292060, 46.723760, 10.00, 115, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '104716', 'Laylá', 'SAUDI_MOMRAH', '21248', 'الأفلاج'),
    ('0e6487e4-6456-504f-8af2-301e478469a5', 'SA', 'حوطة بني تميم', 'Hotat Bani Tamim', 'حوطه بني تميم hotat bani tamim', 23.495980, 46.878010, 8.00, 116, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '13631408', 'Ḥawṭah Banī Tamīm', 'SAUDI_MOMRAH', '21274', 'حوطه بنى تميم'),
    ('a1cdc4ca-23ce-57eb-919f-0ae9d005cd21', 'SA', 'المزاحمية', 'Al Muzahimiyah', 'المزاحميه al muzahimiyah', 24.469460, 46.281000, 8.00, 117, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '108994', 'Al Muzāḩimīyah', 'SAUDI_MOMRAH', '21151', 'المزاحمية'),
    ('b2293cdb-641c-5ffe-a21d-271dcc61e72d', 'SA', 'عفيف', 'Afif', 'عفيف afif', 23.906500, 42.917240, 10.00, 118, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '110250', 'Afif', 'SAUDI_MOMRAH', '20451', 'عفيف'),
    ('b3bbe907-e428-5bb7-949e-51780419c2dd', 'SA', 'الدرعية', 'Diriyah', 'الدرعيه diriyah', 24.751870, 46.538740, 8.00, 119, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '110312', 'Ad Dir‘īyah', 'SAUDI_MOMRAH', '21200', 'الدرعية'),
    ('2520094b-dace-5af4-a3fb-f2fc8d510097', 'SA', 'القويعية', 'Al Quway''iyah', 'القويعيه al quway''iyah', 24.065060, 45.284380, 10.00, 120, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '108868', 'Al Quway‘īyah', 'SAUDI_MOMRAH', '20806', 'القويعية'),
    ('d453117b-4fa7-5c46-9ddb-463164a3d650', 'SA', 'رماح', 'Rumah', 'رماح rumah', 25.563950, 47.164080, 8.00, 121, 'TownOrVillage', 'Asia/Riyadh', 'Saudi_MOMRAH', '102744', 'Rumāḩ', 'SAUDI_MOMRAH', '18074', 'رماح'),
    ('4c558195-20a2-5a56-9aef-c40b0a94571f', 'SA', 'السليل', 'As Sulayyil', 'السليل as sulayyil', 20.460670, 45.577920, 8.00, 122, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '108048', 'As Sulayyil', 'SAUDI_MOMRAH', '17743', 'السليل'),
    ('c0fdf7d6-f253-5f80-bc21-a2969f520ec5', 'SA', 'ثادق', 'Thadiq', 'ثادق thadiq', 25.296780, 45.869790, 7.00, 123, 'TownOrVillage', 'Asia/Riyadh', 'Saudi_MOMRAH', '101484', 'Thādiq', 'SAUDI_MOMRAH', '20280', 'ثادق'),
    ('3cb47284-2eee-5ae2-880b-879983727087', 'SA', 'حريملاء', 'Huraymila', 'حريملاء huraymila', 25.125780, 46.128640, 7.00, 124, 'TownOrVillage', 'Asia/Riyadh', 'Saudi_MOMRAH', '105703', 'Ḩuraymilā’', 'SAUDI_MOMRAH', '20297', 'حريملاء'),
    ('c9af4ae6-3f7c-514d-bd6e-592f21dfe923', 'SA', 'ضرما', 'Dhurma', 'ضرما dhurma', 24.595510, 46.133740, 7.00, 125, 'TownOrVillage', 'Asia/Riyadh', 'Saudi_MOMRAH', '106837', 'Ḑurumā', 'SAUDI_MOMRAH', '21182', 'ضرما'),
    ('2985e643-b67c-5bee-a2ab-5beb2120094c', 'SA', 'جدة', 'Jeddah', 'جده jeddah', 21.490120, 39.186240, 30.00, 11, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '105343', 'Jeddah', 'SAUDI_MOMRAH', '18394', 'جدة'),
    ('1018b8b5-2a10-5190-a88a-b3107fc880ab', 'SA', 'مكة المكرمة', 'Makkah', 'مكه المكرمه makkah', 21.426640, 39.825630, 22.00, 13, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '104515', 'Makkah', 'SAUDI_MOMRAH', '15423', 'مكة المكرمة'),
    ('3116bf3b-6a5c-5635-b1a5-de868d836eb6', 'SA', 'الطائف', 'Taif', 'الطائف taif', 21.270280, 40.415830, 18.00, 17, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '107968', 'Ta’if', 'SAUDI_MOMRAH', '19403', 'الطائف'),
    ('674e37f3-2747-5992-a1a2-7d6b48a30280', 'SA', 'رابغ', 'Rabigh', 'رابغ rabigh', 22.798560, 39.034930, 12.00, 126, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '103035', 'Rābigh', 'SAUDI_MOMRAH', '16594', 'رابغ'),
    ('359ec8b7-3a24-5288-a327-c446c4159fea', 'SA', 'الليث', 'Al Lith', 'الليث al lith', 20.148040, 40.272240, 10.00, 127, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '109253', 'Al Līth', 'SAUDI_MOMRAH', '16791', 'الليث'),
    ('b37fe393-a7ad-5f00-a07f-60aaff8df64b', 'SA', 'القنفذة', 'Al Qunfudhah', 'القنفذه al qunfudhah', 19.126390, 41.078890, 10.00, 128, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '108896', 'Al Qunfudhah', 'SAUDI_MOMRAH', '16655', 'القنفذة'),
    ('facf4a2c-5e81-5ae1-b42a-cfbc94a6563c', 'SA', 'الخرمة', 'Al Khurmah', 'الخرمه al khurmah', 21.911490, 42.030920, 8.00, 129, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '109306', 'Al Khurmah', 'SAUDI_MOMRAH', '19963', 'الخرمة'),
    ('7b50355e-91ff-5174-a604-f2156c058ccc', 'SA', 'تربة', 'Turabah', 'تربه turabah', 21.214060, 41.633100, 8.00, 130, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '101322', 'Turabah', 'SAUDI_MOMRAH', '18485', 'تربة'),
    ('ec4fbf18-7234-5fc9-92a2-07f64f16ad14', 'SA', 'الجموم', 'Al Jumum', 'الجموم al jumum', 21.619510, 39.696590, 8.00, 131, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '109417', 'Al Jumūm', 'SAUDI_MOMRAH', '16515', 'الجموم'),
    ('87d15983-51a9-502e-a4b4-bccd51eda1d9', 'SA', 'خليص', 'Khulays', 'خليص khulays', 22.155530, 39.320150, 8.00, 132, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '104923', 'Khulayş', 'SAUDI_MOMRAH', '16265', 'خليص'),
    ('0814c350-64a2-5fa1-85ad-2d68b5d21a0b', 'SA', 'الموية', 'Al Muwayh', 'المويه al muwayh', 22.433330, 41.758290, 8.00, 133, 'TownOrVillage', 'Asia/Riyadh', 'Saudi_MOMRAH', '409993', 'Al Muwayh', 'SAUDI_MOMRAH', '16166', 'الموية'),
    ('d1888c75-facd-595f-b1ca-fa2bae6c6122', 'SA', 'المدينة المنورة', 'Madinah', 'المدينه المنوره madinah', 24.468610, 39.614170, 25.00, 14, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '109223', 'Madinah', 'SAUDI_MOMRAH', '14001', 'المدينة المنورة'),
    ('6c5bb9bf-e561-5473-9c20-5512e40c223f', 'SA', 'ينبع', 'Yanbu', 'ينبع yanbu', 24.089540, 38.061800, 18.00, 18, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '100425', 'Yanbu', 'SAUDI_MOMRAH', '19269', 'ينبع'),
    ('d09fc07f-03cc-52c9-b485-1d288ffd5b3b', 'SA', 'العلا', 'Al Ula', 'العلا al ula', 26.608530, 37.923160, 10.00, 134, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '108841', 'Al-`Ula', 'SAUDI_MOMRAH', '2017', 'العلا'),
    ('aba39e97-fc27-5e7f-8060-95c04ca037d3', 'SA', 'بدر', 'Badr', 'بدر badr', 23.782920, 38.790470, 8.00, 135, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '107744', 'Badr Ḩunayn', 'SAUDI_MOMRAH', '15902', 'بدر'),
    ('5f6bf2e7-7f2f-56da-a2df-e1ecea429ea7', 'SA', 'خيبر', 'Khaybar', 'خيبر khaybar', 25.713440, 39.280310, 8.00, 136, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '104979', 'Khaybar', 'SAUDI_MOMRAH', '15984', 'خيبر'),
    ('7f9f9922-397d-500c-bc40-ca286d418a9c', 'SA', 'مهد الذهب', 'Mahd Al Thahab', 'مهد الذهب mahd al thahab', 23.499660, 40.884080, 8.00, 137, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '104578', 'Mahd adh Dhahab', 'SAUDI_MOMRAH', '18760', 'مهد الذهب'),
    ('569b4179-f673-550a-b50a-7df8e52325b3', 'SA', 'الحناكية', 'Al Henakiyah', 'الحناكيه al henakiyah', 24.883750, 40.543950, 8.00, 138, 'TownOrVillage', 'Asia/Riyadh', 'Saudi_MOMRAH', '109671', 'Al Ḩanākīyah', 'SAUDI_MOMRAH', '19300', 'الحناكية'),
    ('1f14f37f-a9ec-510a-81c1-449a782b02e1', 'SA', 'بريدة', 'Buraydah', 'بريده buraydah', 26.325990, 43.974970, 18.00, 21, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '107304', 'Buraydah', 'SAUDI_MOMRAH', '15718', 'بريدة'),
    ('1f8674dd-db57-5501-b09a-80e84be089f8', 'SA', 'عنيزة', 'Unaizah', 'عنيزه unaizah', 26.087930, 43.963680, 12.00, 139, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '100768', 'Unaizah', 'SAUDI_MOMRAH', '6114', 'عنيزة'),
    ('e1b17d01-6e68-5332-80b7-e7f5668f3717', 'SA', 'الرس', 'Al Rass', 'الرس al rass', 25.869440, 43.497300, 10.00, 140, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '108435', 'Ar Rass', 'SAUDI_MOMRAH', '14237', 'الرس'),
    ('3574c8e1-7e4e-56cd-aae5-b0ae7e396268', 'SA', 'البكيرية', 'Al Bukayriyah', 'البكيريه al bukayriyah', 26.139150, 43.657820, 8.00, 141, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '109878', 'Al Bukayrīyah', 'SAUDI_MOMRAH', '14254', 'البكيرية'),
    ('1d89e9ec-d6d3-5416-a79e-2f5618c7bbfb', 'SA', 'المذنب', 'Al Mithnab', 'المذنب al mithnab', 25.860120, 44.222280, 8.00, 142, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '109131', 'Al Mithnab', 'SAUDI_MOMRAH', '14261', 'المذنب'),
    ('3e465f19-3b29-51e4-b2fe-0a2dd6ab36d3', 'SA', 'البدائع', 'Al Badayea', 'البدائع al badayea', 25.985460, 43.736590, 8.00, 143, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '397833', 'Al Badā’i‘ al Wusţá', 'SAUDI_MOMRAH', '6145', 'البدائع'),
    ('779cc185-e11d-58ff-b369-c5a9801b175d', 'SA', 'رياض الخبراء', 'Riyadh Al Khabra', 'رياض الخبراء riyadh al khabra', 26.066720, 43.553440, 7.00, 144, 'TownOrVillage', 'Asia/Riyadh', 'Saudi_MOMRAH', '11835536', 'Riyāḑ al Khabrā’', 'SAUDI_MOMRAH', '11877', 'رياض الخبراء'),
    ('453155bd-874b-5ea5-aa61-339e0411187d', 'SA', 'الدمام', 'Dammam', 'الدمام dammam', 26.434420, 50.103260, 25.00, 12, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '110336', 'Dammam', 'SAUDI_MOMRAH', '11048', 'الدمام'),
    ('5eedb04c-367a-5ad8-b3d8-67e0481d1f2e', 'SA', 'الخبر', 'Al Khobar', 'الخبر al khobar', 26.279440, 50.208330, 16.00, 15, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '109323', 'Khobar', 'SAUDI_MOMRAH', '11045', 'الخبر'),
    ('665c0118-4590-5162-8dc9-f731656adc97', 'SA', 'الظهران', 'Dhahran', 'الظهران dhahran', 26.288640, 50.113960, 10.00, 145, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '107797', 'Dhahran', 'SAUDI_MOMRAH', '11049', 'الظهران'),
    ('57399840-10a2-533d-ad60-07de756cf341', 'SA', 'الجبيل', 'Jubail', 'الجبيل jubail', 27.017400, 49.622510, 18.00, 16, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '109435', 'Al Jubayl', 'SAUDI_MOMRAH', '19366', 'الجبيل'),
    ('15c26685-06c7-52cf-8c3a-e9b85e65e25c', 'SA', 'الأحساء', 'Al Ahsa', 'الاحساء al ahsa', 25.364670, 49.587640, 22.00, 19, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '109571', 'Al Hufūf', 'SAUDI_MOMRAH', '13789', 'الاحساء'),
    ('a771c466-694e-5480-98ad-b6b87f9f1964', 'SA', 'حفر الباطن', 'Hafar Al Batin', 'حفر الباطن hafar al batin', 28.432790, 45.970770, 15.00, 22, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '106297', 'Hafar Al-Batin', 'SAUDI_MOMRAH', '13427', 'حفر الباطن'),
    ('91ae3763-2881-56f2-9dc6-09b45dc1c2b3', 'SA', 'القطيف', 'Qatif', 'القطيف qatif', 26.565420, 50.008900, 12.00, 146, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '108927', 'Al Qaţīf', 'SAUDI_MOMRAH', '6121', 'القطيف'),
    ('42f5df0f-d982-5067-9ed6-2154ff192311', 'SA', 'رأس تنورة', 'Ras Tanura', 'راس تنوره ras tanura', 26.707420, 50.067350, 10.00, 147, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '102891', 'Ras Tanura', 'SAUDI_MOMRAH', '19373', 'رأس تنورة'),
    ('4fd3a4fd-5f2e-5b95-b9c6-788cc66f6d40', 'SA', 'بقيق', 'Abqaiq', 'بقيق abqaiq', 25.934020, 49.668800, 10.00, 148, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '107312', 'Abqaiq', 'SAUDI_MOMRAH', '11056', 'بقيق'),
    ('220330b6-17c4-5749-9d2e-740e9b6a84fb', 'SA', 'النعيرية', 'Al Nairyah', 'النعيريه al nairyah', 27.473240, 48.474790, 8.00, 149, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '108610', 'An Nu‘ayrīyah', 'SAUDI_MOMRAH', '11073', 'النعيرية'),
    ('4f621485-4f7f-52db-9a88-392a471cc451', 'SA', 'الخفجي', 'Al Khafji', 'الخفجي al khafji', 28.439050, 48.491320, 10.00, 150, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '109380', 'Al Khafjī', 'SAUDI_MOMRAH', '11868', 'الخفجي'),
    ('2e302b7b-f9fa-5b8a-bd2c-f57ba375087f', 'SA', 'القيصومة', 'Al Qaisumah', 'القيصومه al qaisumah', 28.311170, 46.127290, 8.00, 151, 'TownOrVillage', 'Asia/Riyadh', 'Saudi_MOMRAH', '108918', 'Qaisumah', 'SAUDI_MOMRAH', '11027', 'القيصومة'),
    ('71840e63-6c0a-506e-9fad-66a47fa6a190', 'SA', 'سيهات', 'Saihat', 'سيهات saihat', 26.483450, 50.048490, 8.00, 152, 'City', 'Asia/Riyadh', 'GeoNames', '102318', 'Sayhāt', NULL, NULL, NULL),
    ('7e7e1d5e-7043-505a-9bb3-fad7d698858e', 'SA', 'صفوى', 'Safwa', 'صفوي safwa', 26.649700, 49.955220, 8.00, 153, 'City', 'Asia/Riyadh', 'GeoNames', '102585', 'Şafwá', NULL, NULL, NULL),
    ('5cd0721a-ebf4-56a1-941d-11c775a7eff5', 'SA', 'أبها', 'Abha', 'ابها abha', 18.216390, 42.505280, 16.00, 23, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '110690', 'Abha', 'SAUDI_MOMRAH', '6166', 'أبها'),
    ('c53801fa-aada-5b84-abb0-926b25ac5503', 'SA', 'خميس مشيط', 'Khamis Mushait', 'خميس مشيط khamis mushait', 18.300000, 42.733330, 16.00, 24, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '105072', 'Khamis Mushait', 'SAUDI_MOMRAH', '1339', 'خميس مشيط'),
    ('9e29910e-6c64-5734-9c5f-94a1a26769fd', 'SA', 'بيشة', 'Bisha', 'بيشه bisha', 20.000540, 42.605200, 12.00, 154, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '103369', 'Bīshah', 'SAUDI_MOMRAH', '2694', 'بيشة'),
    ('9d615b8e-f957-5e5b-976a-af92e7173a74', 'SA', 'محايل عسير', 'Muhayil Asir', 'محايل عسير muhayil asir', 18.546390, 42.048890, 10.00, 155, 'City', 'Asia/Riyadh', 'GeoNames', '103947', 'Muḩāyil', NULL, NULL, NULL),
    ('19c5e813-a791-54ec-813c-cbfb58d43795', 'SA', 'النماص', 'Al Namas', 'النماص al namas', 19.145470, 42.120090, 8.00, 157, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '108617', 'An Nimas', 'SAUDI_MOMRAH', '2499', 'النماص'),
    ('26776d99-bd2f-57b4-946b-d0c4382c904c', 'SA', 'سراة عبيدة', 'Sarat Abidah', 'سراه عبيده sarat abidah', 18.089000, 43.132000, 8.00, 158, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '12500245', 'Sarāt ‘Abīdah', 'SAUDI_MOMRAH', '3086', 'سراة عبيدة'),
    ('7a5182b9-52a6-5e2f-bc66-bf445bd36db1', 'SA', 'ظهران الجنوب', 'Dhahran Al Janub', 'ظهران الجنوب dhahran al janub', 17.672310, 43.523580, 8.00, 159, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '100385', 'Z̧ahrān', 'SAUDI_MOMRAH', '4393', 'ظهران الجنوب'),
    ('504c4d93-9e22-5441-aef3-69f83e80f18a', 'SA', 'تثليث', 'Tathlith', 'تثليث tathlith', 19.531850, 43.519720, 8.00, 160, 'TownOrVillage', 'Asia/Riyadh', 'Saudi_MOMRAH', '101547', 'Tathlīth', 'SAUDI_MOMRAH', '2607', 'تثليث'),
    ('e6ddbc0e-4a4b-55c0-866b-4250486e236e', 'SA', 'تبوك', 'Tabuk', 'تبوك tabuk', 28.399800, 36.571510, 18.00, 25, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '101628', 'Tabuk', 'SAUDI_MOMRAH', '19375', 'تبوك'),
    ('f6e22335-6382-57e0-9776-d4397749165e', 'SA', 'ضباء', 'Duba', 'ضباء duba', 27.351340, 35.690140, 10.00, 161, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '106909', 'Duba', 'SAUDI_MOMRAH', '12655', 'ضباء'),
    ('3f0e32e9-1901-5825-9c4b-ed6a4f7dc658', 'SA', 'الوجه', 'Al Wajh', 'الوجه al wajh', 26.230940, 36.464920, 10.00, 162, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '108773', 'Al Wajh', 'SAUDI_MOMRAH', '12679', 'الوجه'),
    ('771b3dc1-bd3d-56c5-b44c-e7c478f84a23', 'SA', 'أملج', 'Umluj', 'املج umluj', 25.021260, 37.268500, 10.00, 163, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '100926', 'Umluj', 'SAUDI_MOMRAH', '12587', 'أملج'),
    ('9dc0f92b-4d7e-5311-a2fb-aeae4a496e5e', 'SA', 'تيماء', 'Tayma', 'تيماء tayma', 27.622330, 38.538820, 10.00, 164, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '101516', 'Taymā’', 'SAUDI_MOMRAH', '12578', 'تيماء'),
    ('20ef88b8-e883-58d0-bfe4-d2ad17aecb5e', 'SA', 'حقل', 'Haql', 'حقل haql', 29.286270, 34.946870, 8.00, 165, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '106102', 'Ḩaql', 'SAUDI_MOMRAH', '12694', 'حقل'),
    ('14d5ac9c-4143-5352-ae00-ec8bed3189b5', 'SA', 'حائل', 'Hail', 'حائل hail', 27.521880, 41.690730, 18.00, 26, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '106281', 'Ha''il', 'SAUDI_MOMRAH', '13674', 'حائل'),
    ('91dd8f19-9832-5cc7-8d32-641e09093281', 'SA', 'بقعاء', 'Baqaa', 'بقعاء baqaa', 27.906470, 42.388980, 8.00, 166, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '107588', 'Baq‘ā’', 'SAUDI_MOMRAH', '10061', 'بقعاء'),
    ('a3d74ea6-c749-5b21-ac62-0fd8cb414498', 'SA', 'عرعر', 'Arar', 'عرعر arar', 30.975310, 41.038080, 14.00, 27, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '108512', 'Arar', 'SAUDI_MOMRAH', '1778', 'عرعر'),
    ('7979a48e-9947-57e2-9854-9acb2aa19f46', 'SA', 'رفحاء', 'Rafha', 'رفحاء rafha', 29.634250, 43.519410, 10.00, 167, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '103012', 'Rafha', 'SAUDI_MOMRAH', '12226', 'رفحاء'),
    ('72e46368-e24a-528e-8027-40840dd4ede2', 'SA', 'طريف', 'Turaif', 'طريف turaif', 31.672000, 38.663000, 10.00, 168, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '101313', 'Ţurayf', 'SAUDI_MOMRAH', '12190', 'طريف'),
    ('3b1b4d48-fac5-5067-bda9-3bf2c972a237', 'SA', 'العويقيلة', 'Al Uwayqilah', 'العويقيله al uwayqilah', 30.362790, 42.239350, 7.00, 169, 'TownOrVillage', 'Asia/Riyadh', 'Saudi_MOMRAH', '108791', 'Al ‘Uwayqīlah', 'SAUDI_MOMRAH', '12518', 'العويقيلة'),
    ('df88ebca-6ed4-533b-821b-21ab9659ba43', 'SA', 'جازان', 'Jazan', 'جازان jazan', 16.889170, 42.551110, 14.00, 28, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '105299', 'Jizan', 'SAUDI_MOMRAH', '15716', 'جازان'),
    ('7d8238d0-e1b6-59fe-a8cb-89d99b4bf756', 'SA', 'صبيا', 'Sabya', 'صبيا sabya', 17.149500, 42.625370, 10.00, 170, 'City', 'Asia/Riyadh', 'GeoNames', '102651', 'Şabyā', NULL, NULL, NULL),
    ('e9474b1d-ad7e-5a36-a9cb-5da0cbe4b580', 'SA', 'أبو عريش', 'Abu Arish', 'ابو عريش abu arish', 16.968870, 42.832510, 10.00, 171, 'City', 'Asia/Riyadh', 'GeoNames', '110619', 'Abū ‘Arīsh', NULL, NULL, NULL),
    ('cc9ec506-7771-5664-b2ec-46877a8ef90b', 'SA', 'صامطة', 'Samtah', 'صامطه samtah', 16.596010, 42.944350, 10.00, 172, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '102451', 'Şāmitah', 'SAUDI_MOMRAH', '14463', 'صامطة'),
    ('450b287a-d1fa-525d-a1fb-cb25a271cfdc', 'SA', 'بيش', 'Baish', 'بيش baish', 17.375990, 42.538650, 8.00, 173, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '7370569', 'Baysh', 'SAUDI_MOMRAH', '12293', 'بيش'),
    ('681c663f-60e1-5c58-b5af-add982e61047', 'SA', 'الدرب', 'Al Darb', 'الدرب al darb', 17.722850, 42.252610, 8.00, 174, 'TownOrVillage', 'Asia/Riyadh', 'GeoNames', '110328', 'Ad Darb', NULL, NULL, NULL),
    ('b2dcb2a5-0979-53fd-8f4c-2560ad4961f6', 'SA', 'نجران', 'Najran', 'نجران najran', 17.493260, 44.127660, 16.00, 29, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '103630', 'Najrān', 'SAUDI_MOMRAH', '3731', 'نجران'),
    ('a1079ead-a4e0-5de4-9a5c-f55109b834ce', 'SA', 'شرورة', 'Sharurah', 'شروره sharurah', 17.490830, 47.112620, 10.00, 175, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '8019123', 'Sharurah', 'SAUDI_MOMRAH', '3736', 'شرورة'),
    ('adc06a83-51fe-588c-9751-614c49aac553', 'SA', 'الباحة', 'Al Bahah', 'الباحه al bahah', 20.012880, 41.467670, 12.00, 30, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '109953', 'Al Bahah', 'SAUDI_MOMRAH', '14244', 'الباحة'),
    ('53968805-48ed-5851-afbc-009b75796c72', 'SA', 'بلجرشي', 'Baljurashi', 'بلجرشي baljurashi', 19.859440, 41.557220, 8.00, 176, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '107692', 'Baljurashi', 'SAUDI_MOMRAH', '3554', 'بلجرشي'),
    ('388db1b1-066c-5830-b012-e06cfafb9637', 'SA', 'المخواة', 'Al Makhwah', 'المخواه al makhwah', 19.779440, 41.435560, 8.00, 177, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '109121', 'Al Makhwāh', 'SAUDI_MOMRAH', '8768', 'المخواة'),
    ('2d675947-b5ef-50e3-b46c-2460f92748b6', 'SA', 'سكاكا', 'Sakaka', 'سكاكا sakaka', 29.969740, 40.206410, 14.00, 31, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '102527', 'Sakakah', 'SAUDI_MOMRAH', '12532', 'سكاكا'),
    ('fb9b30a8-9abb-519d-8753-ab320a647291', 'SA', 'دومة الجندل', 'Dumat Al Jandal', 'دومه الجندل dumat al jandal', 29.814770, 39.857170, 10.00, 178, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '400461', 'Dawmat al Jandal', 'SAUDI_MOMRAH', '12195', 'دومة الجندل'),
    ('86a55c4d-a5d7-543c-9805-de4659b8a367', 'SA', 'القريات', 'Al Qurayyat', 'القريات al qurayyat', 31.331760, 37.342820, 12.00, 179, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '108648', 'Qurayyat', 'SAUDI_MOMRAH', '12536', 'القريات'),
    ('be2c0221-c697-5599-8838-24aefb97faad', 'SA', 'طبرجل', 'Tabarjal', 'طبرجل tabarjal', 30.499870, 38.216030, 10.00, 180, 'City', 'Asia/Riyadh', 'Saudi_MOMRAH', '101631', 'Ţubarjal', 'SAUDI_MOMRAH', '12209', 'طبرجل'),
    ('b06bf8b0-4db3-5112-94b8-4c03511ef4ac', 'YE', 'سيئون', 'Seiyun', 'سيئون seiyun', 15.943330, 48.793330, 12.00, 201, 'City', 'Asia/Aden', 'Yemen_OpenSource', '70981', 'Seiyun', 'YEMEN_INFO', '256', 'سيئون'),
    ('6de645fd-7d11-522a-8bb9-355aaabe485f', 'YE', 'تريم', 'Tarim', 'تريم tarim', 16.056940, 48.998890, 10.00, 202, 'City', 'Asia/Aden', 'Yemen_OpenSource', '70160', 'Tarim', 'YEMEN_INFO', '257', 'تريم'),
    ('4b66ab10-1281-57ae-a0e0-5c4df8371788', 'YE', 'الشحر', 'Ash Shihr', 'الشحر ash shihr', 14.760260, 49.605370, 10.00, 203, 'City', 'Asia/Aden', 'Yemen_OpenSource', '30490', 'Ash Shiḩr', 'YEMEN_INFO', '261', 'الشحر'),
    ('c7cf6bda-4287-5da6-a40a-30e9ee6c8e29', 'YE', 'شبام', 'Shibam', 'شبام shibam', 15.926940, 48.626670, 7.00, 204, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '70676', 'Shibām', 'YEMEN_INFO', '254', 'شبام'),
    ('3d28e617-aa3c-5f92-8e72-f9853e41d1f2', 'YE', 'القطن', 'Al Qatn', 'القطن al qatn', 15.840560, 48.455560, 8.00, 205, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '79478', 'Al Qaţan', 'YEMEN_INFO', '253', 'القطن'),
    ('31c9c170-973f-5a1d-bb61-919e854c089d', 'YE', 'غيل باوزير', 'Ghayl Ba Wazir', 'غيل باوزير ghayl ba wazir', 14.776110, 49.366110, 8.00, 206, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '75618', 'Ghayl Bā Wazīr', 'YEMEN_INFO', '263', 'غيل باوزير'),
    ('3554e6d6-a517-5054-be2d-c76dbb432f82', 'YE', 'باجل', 'Bajil', 'باجل bajil', 15.058980, 43.287310, 9.00, 207, 'City', 'Asia/Aden', 'Yemen_OpenSource', '77408', 'Bājil', 'YEMEN_INFO', '58', 'باجل'),
    ('d13ba5e1-b255-5ecb-b471-b210b93d0696', 'YE', 'زبيد', 'Zabid', 'زبيد zabid', 14.195100, 43.315180, 8.00, 208, 'City', 'Asia/Aden', 'Yemen_OpenSource', '69500', 'Zabīd', 'YEMEN_INFO', '43', 'زبيد'),
    ('b2f0c489-c7fc-53e7-9039-9ba42fcd8253', 'YE', 'بيت الفقيه', 'Bayt Al Faqih', 'بيت الفقيه bayt al faqih', 14.516350, 43.324460, 8.00, 209, 'City', 'Asia/Aden', 'Yemen_OpenSource', '76991', 'Bayt al Faqīh', 'YEMEN_INFO', '37', 'بيت الفقية'),
    ('cd4274a7-9728-5b4c-b00b-8fe7f72284fe', 'YE', 'المراوعة', 'Al Marawi''ah', 'المراوعه al marawi''ah', 14.830690, 43.153910, 7.00, 210, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '78909', 'Al Marāwi‘ah', 'YEMEN_INFO', '45', 'المراوعة'),
    ('4fe483ec-5ce4-586f-873e-962cfaed45b4', 'YE', 'الجراحي', 'Al Jarahi', 'الجراحي al jarahi', 14.132540, 43.388450, 7.00, 211, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '79284', 'Al Jarrāḩī', 'YEMEN_INFO', '46', 'الجراحي'),
    ('0910b4e1-beb6-582d-87da-ca25a5359045', 'YE', 'التحيتا', 'At Tuhayta', 'التحيتا at tuhayta', 14.183560, 43.226370, 7.00, 212, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '77655', 'At Tuḩaytā’', 'YEMEN_INFO', '38', 'التحيتا'),
    ('314bcae0-dc88-5734-b5f1-6e2fd38db363', 'YE', 'الدريهمي', 'Ad Durayhimi', 'الدريهمي ad durayhimi', 14.637020, 43.055050, 7.00, 213, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '80309', 'Ad Durayhimī', 'YEMEN_INFO', '41', 'الدريهمي'),
    ('651ac384-55fe-53bd-96a0-3595b8acd7bd', 'YE', 'رداع', 'Rada''', 'رداع rada''', 14.415100, 44.837090, 10.00, 214, 'City', 'Asia/Aden', 'Yemen_OpenSource', '71491', 'Radā‘', 'YEMEN_INFO', '180', 'رداع'),
    ('3766f98d-8cd2-5f60-a207-2517a177efc4', 'YE', 'يريم', 'Yarim', 'يريم yarim', 14.298040, 44.377950, 9.00, 215, 'City', 'Asia/Aden', 'Yemen_OpenSource', '69559', 'Yarīm', 'YEMEN_INFO', '145', 'يريم'),
    ('3b80540c-f9fe-5c3c-a28c-035f993049a6', 'YE', 'ذي السفال', 'Dhi As Sufal', 'ذي السفال dhi as sufal', 13.834460, 44.114690, 8.00, 216, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '76154', 'Dhī as Sufāl', 'YEMEN_INFO', '133', 'ذي السفال'),
    ('b067d356-a9c2-56ab-b7bc-87ebcd802f59', 'YE', 'جبلة', 'Jiblah', 'جبله jiblah', 13.921620, 44.146680, 7.00, 217, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '74185', 'Jiblah', 'YEMEN_INFO', '129', 'جبلة'),
    ('fe03b084-5b6f-5451-8371-922e6b95b2fd', 'YE', 'القاعدة', 'Al Qa''idah', 'القاعده al qa''idah', 13.755500, 44.131990, 7.00, 218, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '78690', 'Al Qā‘idah', 'YEMEN_INFO', '133', 'ذي السفال'),
    ('8ff2a2e9-61b8-567e-b7d1-ed8a961f05f7', 'YE', 'معبر', 'Ma''bar', 'معبر ma''bar', 14.793950, 44.293540, 7.00, 219, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '73409', 'Ma‘bar', 'YEMEN_INFO', '63', 'جهران'),
    ('8d500ef1-2818-54e6-8147-c8a793106ccf', 'YE', 'التربة', 'At Turbah', 'التربه at turbah', 13.212700, 44.124150, 8.00, 220, 'City', 'Asia/Aden', 'Yemen_OpenSource', '77646', 'At Turbah', 'YEMEN_INFO', '211', 'الشمايتين'),
    ('5a5ccf97-82d1-5866-9fff-ea291e8f01a2', 'YE', 'المخا', 'Mocha', 'المخا mocha', 13.318140, 43.249910, 9.00, 221, 'City', 'Asia/Aden', 'Yemen_OpenSource', '78751', 'Mocha', 'YEMEN_INFO', '202', 'المخا'),
    ('993d7750-19df-55fc-bed4-e5f246cf3d63', 'YE', 'جعار', 'Ja''ar', 'جعار ja''ar', 13.223000, 45.305590, 8.00, 222, 'City', 'Asia/Aden', 'Yemen_OpenSource', '74368', 'Ja‘ār', 'YEMEN_INFO', '335', 'خنفر'),
    ('a0f62824-a118-54d4-b7be-19dc6f36a359', 'YE', 'لودر', 'Lawdar', 'لودر lawdar', 13.882820, 45.868590, 8.00, 223, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '73504', 'Lawdar', 'YEMEN_INFO', '328', 'لودر'),
    ('b0f464a1-73e0-59d1-9c21-25cfad07e589', 'YE', 'مودية', 'Mudiyah', 'موديه mudiyah', 13.928400, 46.082540, 7.00, 224, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '72557', 'Mūdīyah', 'YEMEN_INFO', '325', 'مودية'),
    ('4177bb70-ba7b-503b-9c75-7e81abbdca51', 'YE', 'بيحان', 'Bayhan', 'بيحان bayhan', 14.800670, 45.718890, 8.00, 225, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '77017', 'Bayḩān', 'YEMEN_INFO', '182', 'بيحان'),
    ('a94d0191-0be6-5d9d-b60d-5a511a156295', 'YE', 'عزان', 'Azzan', 'عزان azzan', 14.327050, 47.448580, 7.00, 226, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '77522', '‘Azzān', 'YEMEN_INFO', '196', 'ميفعة'),
    ('6aef6c90-e319-506e-b063-59776774c92f', 'YE', 'قشن', 'Qishn', 'قشن qishn', 15.424090, 51.678360, 7.00, 227, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '71834', 'Qishn', 'YEMEN_INFO', '281', 'قشن'),
    ('c7aea899-50d2-5326-89a7-b7a6341c4642', 'YE', 'سيحوت', 'Sayhut', 'سيحوت sayhut', 15.210560, 51.245560, 7.00, 228, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '71005', 'Sayḩūt', 'YEMEN_INFO', '278', 'سيحوت'),
    ('1dfb3488-b429-506a-a44a-23f742641e22', 'YE', 'عبس', 'Abs', 'عبس abs', 16.002950, 43.197250, 8.00, 229, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '70357', 'Abs', 'YEMEN_INFO', '118', 'عبس'),
    ('b73e5d61-2e01-5136-98aa-a8f862470b48', 'YE', 'حرض', 'Haradh', 'حرض haradh', 16.409650, 43.058830, 8.00, 230, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '75163', 'Ḩaraḑ', 'YEMEN_INFO', '114', 'حرض'),
    ('39f11ed3-9b1c-5fe7-b542-d8f161e496d6', 'YE', 'خمر', 'Khamir', 'خمر khamir', 15.987920, 43.953620, 7.00, 231, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '73861', 'Khamir', 'YEMEN_INFO', '84', 'خمر'),
    ('d041fe6d-c9c6-554e-9c01-d9371e0541a9', 'YE', 'ريدة', 'Raydah', 'ريده raydah', 15.814210, 44.040850, 7.00, 232, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '71558', 'Raydah', 'YEMEN_INFO', '87', 'ريدة'),
    ('9dcf69e7-3266-5f90-b964-c79eb8e3cf3f', 'YE', 'مناخة', 'Manakhah', 'مناخه manakhah', 15.074220, 43.741560, 7.00, 233, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '73091', 'Manākhah', 'YEMEN_INFO', '26', 'مناخة'),
    ('e76df9ae-f859-5e7f-9466-1cd36f8bb470', 'YE', 'دمت', 'Damt', 'دمت damt', 14.090310, 44.670060, 8.00, 234, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '408866', 'Ḩammām Damt', 'YEMEN_INFO', '291', 'دمت'),
    ('79e3a486-d8df-5093-8767-3b126647475e', 'YE', 'قعطبة', 'Qa''tabah', 'قعطبه qa''tabah', 13.854930, 44.705800, 8.00, 235, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '71904', 'Qa‘ţabah', 'YEMEN_INFO', '292', 'قعطبة'),
    ('8abc93d1-46e4-54b8-a7e9-49c72c486918', 'YE', 'قلنسية', 'Qalansiyah', 'قلنسيه qalansiyah', 12.689580, 53.487090, 7.00, 236, 'TownOrVillage', 'Asia/Aden', 'Yemen_OpenSource', '71799', 'Qalansīyah', 'YEMEN_INFO', '324', 'قلنسية وعبد الكوري'),
    ('2b9e1c3e-2c2f-51f5-9a4a-f515dc101f75', 'AE', 'أبوظبي', 'Abu Dhabi', 'ابوظبي abu dhabi', 24.451180, 54.396960, 25.00, 10, 'City', 'Asia/Dubai', 'GeoNames', '292968', 'Abu Dhabi', NULL, NULL, NULL),
    ('2065ade6-cb63-5893-b904-230b6854335d', 'AE', 'دبي', 'Dubai', 'دبي dubai', 25.077250, 55.309270, 28.00, 11, 'City', 'Asia/Dubai', 'GeoNames', '292223', 'Dubai', NULL, NULL, NULL),
    ('5c6ee3cb-f701-5af4-bc21-8445eb154393', 'AE', 'الشارقة', 'Sharjah', 'الشارقه sharjah', 25.334200, 55.412210, 18.00, 12, 'City', 'Asia/Dubai', 'GeoNames', '292672', 'Sharjah', NULL, NULL, NULL),
    ('40286205-b60d-5cef-a788-b5426f4d3755', 'AE', 'عجمان', 'Ajman', 'عجمان ajman', 25.401770, 55.478780, 12.00, 13, 'City', 'Asia/Dubai', 'GeoNames', '292932', 'Ajman', NULL, NULL, NULL),
    ('83efa01c-a028-56e4-999c-3b8b71fdb0ff', 'AE', 'رأس الخيمة', 'Ras Al Khaimah', 'راس الخيمه ras al khaimah', 25.789530, 55.943200, 15.00, 14, 'City', 'Asia/Dubai', 'GeoNames', '291074', 'Ras Al Khaimah', NULL, NULL, NULL),
    ('2ea96996-e97a-54a3-98c7-b348d4b38e75', 'AE', 'الفجيرة', 'Fujairah', 'الفجيره fujairah', 25.116410, 56.341410, 12.00, 15, 'City', 'Asia/Dubai', 'GeoNames', '292878', 'Fujairah', NULL, NULL, NULL),
    ('90135509-de51-5171-a528-f30ff0adbf34', 'AE', 'أم القيوين', 'Umm Al Quwain', 'ام القيوين umm al quwain', 25.564730, 55.555170, 12.00, 16, 'City', 'Asia/Dubai', 'GeoNames', '290594', 'Umm Al Quwain City', NULL, NULL, NULL),
    ('03fa034a-a048-5a2c-88c6-87c3aad15785', 'AE', 'العين', 'Al Ain', 'العين al ain', 24.191670, 55.760560, 18.00, 17, 'City', 'Asia/Dubai', 'GeoNames', '292913', 'Al Ain City', NULL, NULL, NULL),
    ('cf55534a-773f-5051-87da-c23fd68a4256', 'AE', 'خورفكان', 'Khor Fakkan', 'خورفكان khor fakkan', 25.331320, 56.341990, 10.00, 18, 'City', 'Asia/Dubai', 'GeoNames', '291696', 'Khawr Fakkān', NULL, NULL, NULL),
    ('0fdf23d5-d93b-52b6-a2ca-e1994afeb4b8', 'AE', 'كلباء', 'Kalba', 'كلباء kalba', 25.051300, 56.354220, 10.00, 19, 'City', 'Asia/Dubai', 'GeoNames', '291763', 'Kalbā', NULL, NULL, NULL),
    ('00c06de6-402a-5dd4-b006-695f76f558ec', 'AE', 'دبا الفجيرة', 'Dibba Al Fujairah', 'دبا الفجيره dibba al fujairah', 25.592460, 56.261760, 10.00, 20, 'City', 'Asia/Dubai', 'GeoNames', '292231', 'Dibba Al-Fujairah', NULL, NULL, NULL),
    ('0fa863ed-9e7d-55bc-adfa-2a30f398cf03', 'AE', 'دبا الحصن', 'Dibba Al Hisn', 'دبا الحصن dibba al hisn', 25.619550, 56.272910, 6.00, 21, 'TownOrVillage', 'Asia/Dubai', 'GeoNames', '292239', 'Dibba Al-Hisn', NULL, NULL, NULL),
    ('256c40c8-c2d3-5ed6-81fa-861badfb3736', 'AE', 'الذيد', 'Al Dhaid', 'الذيد al dhaid', 25.288120, 55.881570, 9.00, 22, 'City', 'Asia/Dubai', 'GeoNames', '292953', 'Adh Dhayd', NULL, NULL, NULL),
    ('141d1b14-cdb1-5560-b654-0b5c3482fce7', 'AE', 'مدينة زايد', 'Madinat Zayed', 'مدينه زايد madinat zayed', 23.654160, 53.705220, 12.00, 23, 'City', 'Asia/Dubai', 'GeoNames', '291580', 'Zayed City', NULL, NULL, NULL),
    ('841bded8-0245-5584-a1c2-cf116eed241f', 'AE', 'الرويس', 'Al Ruwais', 'الرويس al ruwais', 24.110280, 52.730560, 12.00, 24, 'City', 'Asia/Dubai', 'GeoNames', '292688', 'Ar Ruways', NULL, NULL, NULL),
    ('787d6ff9-7268-5321-aa9f-06bc42bcf5ec', 'AE', 'غياثي', 'Ghayathi', 'غياثي ghayathi', 23.842500, 52.810000, 10.00, 25, 'TownOrVillage', 'Asia/Dubai', 'GeoNames', '11048854', 'Ghayathi', NULL, NULL, NULL),
    ('8fb9a4d8-f9ea-53af-9012-be7702df13be', 'AE', 'ليوا', 'Liwa', 'ليوا liwa', 23.143550, 53.788100, 10.00, 26, 'TownOrVillage', 'Asia/Dubai', 'GeoNames', '291279', 'Muzayri‘', NULL, NULL, NULL),
    ('92b41b89-f9f2-5399-9980-4e25999dbab3', 'AE', 'حتا', 'Hatta', 'حتا hatta', 24.800730, 56.127260, 8.00, 27, 'TownOrVillage', 'Asia/Dubai', 'GeoNames', '292862', 'Ḩattā', NULL, NULL, NULL);

DO $$
DECLARE
    rec RECORD;
    v_country_id uuid;
    v_region_id uuid;
    v_target_city_id uuid;
    v_inserted integer := 0;
    v_gn_src uuid;
    v_alt_src uuid;
BEGIN
    SELECT source_id INTO v_gn_src FROM administration.geo_sources WHERE source_code = 'GEONAMES';
    FOR rec IN SELECT * FROM _seed_cities ORDER BY iso2, sort_order, name_ar LOOP
        SELECT country_id INTO v_country_id FROM administration.countries WHERE iso_alpha2 = rec.iso2;
        IF v_country_id IS NULL THEN CONTINUE; END IF;

        -- Check if deterministic ID or same-country normalized match / composite duplicate already exists
        SELECT c.city_id INTO v_target_city_id
        FROM administration.cities c
        JOIN administration.regions r ON r.region_id = c.region_id
        WHERE c.city_id = rec.city_id
           OR (r.country_id = v_country_id AND c.is_other_option = false AND (
                c.normalized_search_text = rec.norm_text
                OR (
                    ST_DWithin(c.center_point, ST_SetSRID(ST_MakePoint(rec.lon, rec.lat), 4326)::geography, 3000)
                    AND similarity(c.normalized_search_text, rec.norm_text) >= 0.65
                )
           ))
        ORDER BY CASE WHEN c.city_id = rec.city_id THEN 0 ELSE 1 END
        LIMIT 1;

        IF v_target_city_id IS NULL THEN
            -- Resolve ADM1 region via PostGIS ST_Contains (same country), preferring smallest-area polygon
            -- (guards against oversized/overlapping polygons such as YE Hadramaut ADM1 geometry).
            SELECT r.region_id INTO v_region_id
            FROM administration.regions r
            WHERE r.country_id = v_country_id
              AND r.admin_level = 1
              AND r.boundary_geom IS NOT NULL
              AND ST_Contains(r.boundary_geom, ST_SetSRID(ST_MakePoint(rec.lon, rec.lat), 4326))
            ORDER BY ST_Area(r.boundary_geom::geography) ASC, r.sort_order ASC
            LIMIT 1;

            IF v_region_id IS NULL THEN
                SELECT r.region_id INTO v_region_id
                FROM administration.regions r
                WHERE r.country_id = v_country_id
                  AND r.admin_level = 1
                  AND r.boundary_geom IS NOT NULL
                ORDER BY r.boundary_geom::geography <-> ST_SetSRID(ST_MakePoint(rec.lon, rec.lat), 4326)::geography
                LIMIT 1;
            END IF;

            IF v_region_id IS NULL THEN
                RAISE EXCEPTION 'Could not resolve ADM1 region for % (%)', rec.name_ar, rec.iso2;
            END IF;

            INSERT INTO administration.cities (
                city_id, region_id, name_ar, name_en, normalized_search_text,
                center_latitude, center_longitude, geofence_radius_km,
                is_other_option, sort_order, is_active, settlement_kind,
                data_source, verification_status, verification_notes, time_zone_id
            ) VALUES (
                rec.city_id, v_region_id, rec.name_ar, rec.name_en, rec.norm_text,
                rec.lat, rec.lon, rec.radius_km,
                false, rec.sort_order, true, rec.settlement_kind,
                rec.data_source, 'Verified', 'Rule 18 curated freight-first seed (YE/SA/AE)', rec.time_zone_id
            );
            v_target_city_id := rec.city_id;
            v_inserted := v_inserted + 1;
        END IF;

        -- Map GEONAMES geonameid
        INSERT INTO administration.geo_source_entity_mappings (
            source_id, country_id, target_scope, target_entity_id,
            external_code, external_parent_code, external_name, match_confidence, is_verified
        ) VALUES (
            v_gn_src, v_country_id, 'City', v_target_city_id,
            rec.gn_id, rec.iso2, rec.gn_name, 1.000, true
        ) ON CONFLICT DO NOTHING;

        -- Map secondary authoritative source (SAUDI_MOMRAH or YEMEN_INFO)
        IF rec.alt_source_code IS NOT NULL AND rec.alt_ext_id IS NOT NULL THEN
            SELECT source_id INTO v_alt_src FROM administration.geo_sources WHERE source_code = rec.alt_source_code;
            IF v_alt_src IS NOT NULL THEN
                INSERT INTO administration.geo_source_entity_mappings (
                    source_id, country_id, target_scope, target_entity_id,
                    external_code, external_parent_code, external_name, match_confidence, is_verified
                ) VALUES (
                    v_alt_src, v_country_id, 'City', v_target_city_id,
                    rec.alt_ext_id, rec.iso2, rec.alt_ext_name, 1.000, true
                ) ON CONFLICT DO NOTHING;
            END IF;
        END IF;
    END LOOP;
    IF v_inserted > 0 THEN UPDATE _seed_change_flags SET cities_changed = true; END IF;
END $$;

-- 6. Seed curated major-hub districts (SA MOMRAH, YE Yemen-info, AE GeoNames)
CREATE TEMP TABLE _seed_districts (
    district_id uuid PRIMARY KEY,
    city_id uuid NOT NULL,
    name_ar text NOT NULL,
    name_en text NOT NULL,
    norm_text text NOT NULL,
    sort_order integer NOT NULL,
    local_unit_kind text NOT NULL,
    data_source text NOT NULL
) ON COMMIT DROP;

INSERT INTO _seed_districts VALUES
    ('8097323a-e369-510b-80c9-96f136d938ae', 'f77116eb-a75d-5216-a038-7043ad101448', 'العليا', 'AL-OLAYA', 'العليا al-olaya', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('76200fc9-f38b-5676-9895-882bc08c6f6f', 'f77116eb-a75d-5216-a038-7043ad101448', 'الملز', 'AL-MALAZ', 'الملز al-malaz', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('9460618d-c212-5bc8-b066-bba45d6ec973', 'f77116eb-a75d-5216-a038-7043ad101448', 'السلي', 'AS-SULAI', 'السلي as-sulai', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('2c82b604-d10f-570b-9d77-621eb701a097', 'f77116eb-a75d-5216-a038-7043ad101448', 'المناخ', 'AL-MANAKH', 'المناخ al-manakh', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('26bb2991-1e80-5e0b-89c1-5c41fe15abef', 'f77116eb-a75d-5216-a038-7043ad101448', 'النسيم الغربي', 'WEST AN-NASEEM', 'النسيم الغربي west an-naseem', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('6dc4d2d7-f16f-50cb-a83e-30aaf2fd0a02', 'f77116eb-a75d-5216-a038-7043ad101448', 'الروضة', 'AR-RAWDAH', 'الروضه ar-rawdah', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('e828167e-039b-5aeb-bd75-67a69d4c63de', 'f77116eb-a75d-5216-a038-7043ad101448', 'الياسمين', 'AL-YASMEEN', 'الياسمين al-yasmeen', 7, 'Neighborhood', 'Saudi_MOMRAH'),
    ('a50a7548-81e4-5522-8f52-64cc211559f8', 'f77116eb-a75d-5216-a038-7043ad101448', 'النرجس', 'AN-NARJIS', 'النرجس an-narjis', 8, 'Neighborhood', 'Saudi_MOMRAH'),
    ('5979b61f-c41f-50d8-be8c-f9c150d3f005', 'f77116eb-a75d-5216-a038-7043ad101448', 'اليرموك', 'AL-YARMUK', 'اليرموك al-yarmuk', 9, 'Neighborhood', 'Saudi_MOMRAH'),
    ('f957b067-9a00-5716-8f7a-aa7ef648931c', 'f77116eb-a75d-5216-a038-7043ad101448', 'العزيزية', 'AL-AZIZIYAH', 'العزيزيه al-aziziyah', 10, 'Neighborhood', 'Saudi_MOMRAH'),
    ('4a9ceb6c-4aec-59bf-a7b8-ca126b61d619', 'f77116eb-a75d-5216-a038-7043ad101448', 'الدار البيضاء', 'AD-DAR AL- BAIDA', 'الدار البيضاء ad-dar al- baida', 11, 'Neighborhood', 'Saudi_MOMRAH'),
    ('21744b45-a093-529f-bf9a-b4595143f5b5', 'f77116eb-a75d-5216-a038-7043ad101448', 'المصفاة', 'AL-MISFAH', 'المصفاه al-misfah', 12, 'Neighborhood', 'Saudi_MOMRAH'),
    ('a7930888-205d-5981-9494-8c040a74990a', 'f77116eb-a75d-5216-a038-7043ad101448', 'بدر', 'BADER', 'بدر bader', 13, 'Neighborhood', 'Saudi_MOMRAH'),
    ('3cb4d78c-2a69-5056-9d28-931ef31c95f9', 'f77116eb-a75d-5216-a038-7043ad101448', 'طويق', 'TWAEEQ', 'طويق twaeeq', 14, 'Neighborhood', 'Saudi_MOMRAH'),
    ('cbfd2321-28ab-5af5-b74f-902ffbdcb83b', 'f77116eb-a75d-5216-a038-7043ad101448', 'المونسية', 'AL-MUANISIYAH', 'المونسيه al-muanisiyah', 15, 'Neighborhood', 'Saudi_MOMRAH'),
    ('7c97fd01-5f7c-5a92-98ba-c89b4874245d', 'f77116eb-a75d-5216-a038-7043ad101448', 'النخيل', 'AL-NAKHEEL', 'النخيل al-nakheel', 16, 'Neighborhood', 'Saudi_MOMRAH'),
    ('a54ab3e7-19d4-5758-a897-6cad127d5e13', 'f77116eb-a75d-5216-a038-7043ad101448', 'الشفاء', 'ASH-SHIFA', 'الشفاء ash-shifa', 17, 'Neighborhood', 'Saudi_MOMRAH'),
    ('178a81ca-9e67-54bd-bb41-8b5ef6aff855', 'f77116eb-a75d-5216-a038-7043ad101448', 'الجزيرة', 'AL-JAZEERAH', 'الجزيره al-jazeerah', 18, 'Neighborhood', 'Saudi_MOMRAH'),
    ('7d29f3e2-01f1-5ee8-a744-821e0842f5b8', '2985e643-b67c-5bee-a2ab-5beb2120094c', 'الخمرة', 'AL KHOMRAH', 'الخمره al khomrah', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('3952b1ec-db6f-5cbe-b50f-35f7c2f8d4d9', '2985e643-b67c-5bee-a2ab-5beb2120094c', 'الحمراء', 'AL HAMRAH', 'الحمراء al hamrah', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('b71516a3-1465-53dc-9e6d-f5add9baecbd', '2985e643-b67c-5bee-a2ab-5beb2120094c', 'الرويس', 'AL RUWASE', 'الرويس al ruwase', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('699b4cde-4379-5283-b667-1eec7410b64f', '2985e643-b67c-5bee-a2ab-5beb2120094c', 'الفيصلية', 'AL FAYSALEYYAH', 'الفيصليه al faysaleyyah', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('c542fb63-b3c6-55d6-9e4b-60435e393442', '2985e643-b67c-5bee-a2ab-5beb2120094c', 'العزيزية', 'AL AZIZEYYAH', 'العزيزيه al azizeyyah', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('ec4214cc-055a-5cfb-9e72-0f6f3e027482', '2985e643-b67c-5bee-a2ab-5beb2120094c', 'السليمانية', 'AL SULAYMANEYYAH', 'السليمانيه al sulaymaneyyah', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('7a71c094-956f-5f53-a275-a708976a640e', '2985e643-b67c-5bee-a2ab-5beb2120094c', 'أبحر الجنوبية', 'OBHUR AL JANOUBEYYAH', 'ابحر الجنوبيه obhur al janoubeyyah', 7, 'Neighborhood', 'Saudi_MOMRAH'),
    ('d087d267-622f-56db-86a5-2f3932a9a45f', '2985e643-b67c-5bee-a2ab-5beb2120094c', 'أبحر الشمالية', 'OBHUR AL SHAMALYYAH', 'ابحر الشماليه obhur al shamalyyah', 8, 'Neighborhood', 'Saudi_MOMRAH'),
    ('33957431-e731-5641-b7fd-2630ce30176c', '2985e643-b67c-5bee-a2ab-5beb2120094c', 'الحمدانية', 'AL HAMADHNYAH', 'الحمدانيه al hamadhnyah', 9, 'Neighborhood', 'Saudi_MOMRAH'),
    ('53ee2623-4ff0-508f-b200-30570199fa2d', '2985e643-b67c-5bee-a2ab-5beb2120094c', 'النسيم', 'AL NASEEM', 'النسيم al naseem', 10, 'Neighborhood', 'Saudi_MOMRAH'),
    ('776fafeb-ae8d-5f9f-b9c0-0c9aa89fe7b6', '2985e643-b67c-5bee-a2ab-5beb2120094c', 'بني مالك', 'BANE MALEK', 'بني مالك bane malek', 11, 'Neighborhood', 'Saudi_MOMRAH'),
    ('0e80a72c-18c0-511c-a859-7e46c0285f25', '2985e643-b67c-5bee-a2ab-5beb2120094c', 'مشرفة', 'MESHREFAH', 'مشرفه meshrefah', 12, 'Neighborhood', 'Saudi_MOMRAH'),
    ('9588a197-8504-51b1-865d-6eb841d7cfb9', '2985e643-b67c-5bee-a2ab-5beb2120094c', 'الشرفية', 'AL SHARAFEYYAH', 'الشرفيه al sharafeyyah', 13, 'Neighborhood', 'Saudi_MOMRAH'),
    ('aaf3ac91-25a5-5f0d-989b-4cc58cf62dc9', '2985e643-b67c-5bee-a2ab-5beb2120094c', 'السلامة', 'AL SALAMAH', 'السلامه al salamah', 14, 'Neighborhood', 'Saudi_MOMRAH'),
    ('9cb984e3-a619-5897-9fdd-b1508c8a81f9', '2985e643-b67c-5bee-a2ab-5beb2120094c', 'البوادي', 'AL BAWADI', 'البوادي al bawadi', 15, 'Neighborhood', 'Saudi_MOMRAH'),
    ('5329e4ff-70b9-5c90-b889-c27b15428007', '2985e643-b67c-5bee-a2ab-5beb2120094c', 'النزهة', 'AL NUZHA', 'النزهه al nuzha', 16, 'Neighborhood', 'Saudi_MOMRAH'),
    ('aa9f42b8-b61b-5c69-a7e8-6f4054195add', '2985e643-b67c-5bee-a2ab-5beb2120094c', 'الوزيرية', 'AL WAZEEREYYAH', 'الوزيريه al wazeereyyah', 17, 'Neighborhood', 'Saudi_MOMRAH'),
    ('8d424304-a484-5d55-af03-d38274efa78b', '2985e643-b67c-5bee-a2ab-5beb2120094c', 'الحرازات', 'Al-Harazat', 'الحرازات al-harazat', 18, 'Neighborhood', 'Saudi_MOMRAH'),
    ('a026347f-f411-5c07-9bc6-e79f26792fdf', '453155bd-874b-5ea5-aa61-339e0411187d', 'الصناعية', 'Al Senayah', 'الصناعيه al senayah', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('8137eb8f-4e18-5a63-8fdf-6cf6a2a3685e', '453155bd-874b-5ea5-aa61-339e0411187d', 'الفيصلية', 'Al Fysalyah', 'الفيصليه al fysalyah', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('722cbf8d-0d3f-5209-ac75-d853503c9aed', '453155bd-874b-5ea5-aa61-339e0411187d', 'الشاطئ الغربي', 'Al Shateea Al Gharby', 'الشاطئ الغربي al shateea al gharby', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('0d5d5a00-47d9-55af-ae32-6560e78e843f', '453155bd-874b-5ea5-aa61-339e0411187d', 'الشاطئ الشرقي', 'Al Shateea Al Sharky', 'الشاطئ الشرقي al shateea al sharky', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('e2e96e06-575e-50c4-96c4-8dc08e069578', '453155bd-874b-5ea5-aa61-339e0411187d', 'المريكبات', 'Al Murykebat', 'المريكبات al murykebat', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('00b85355-a58b-5283-ae5e-4053861b01e8', '453155bd-874b-5ea5-aa61-339e0411187d', 'الجلوية', 'Al Jalawyah', 'الجلويه al jalawyah', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('1ad1b993-e0b1-5c88-b3a9-d39840edeb5d', '453155bd-874b-5ea5-aa61-339e0411187d', 'أحد', 'Uhod', 'احد uhod', 7, 'Neighborhood', 'Saudi_MOMRAH'),
    ('b17f0342-b5d2-5148-97c5-ed1779844447', '453155bd-874b-5ea5-aa61-339e0411187d', 'بدر', 'Badr', 'بدر badr', 8, 'Neighborhood', 'Saudi_MOMRAH'),
    ('48d9027d-2d5f-5f75-a16e-86d92c61b678', '453155bd-874b-5ea5-aa61-339e0411187d', 'طيبة', 'Teebh', 'طيبه teebh', 9, 'Neighborhood', 'Saudi_MOMRAH'),
    ('45f6eeeb-1257-5847-9c22-30972671a5e6', '453155bd-874b-5ea5-aa61-339e0411187d', 'النور', 'Al Noor', 'النور al noor', 10, 'Neighborhood', 'Saudi_MOMRAH'),
    ('85a26170-d740-5f93-814d-e9195a734211', '453155bd-874b-5ea5-aa61-339e0411187d', 'ضاحية الملك فهد', 'King Fahad Dist', 'ضاحيه الملك فهد king fahad dist', 11, 'Neighborhood', 'Saudi_MOMRAH'),
    ('d85fdf47-5e66-55a9-81cf-0724aecf4f44', '453155bd-874b-5ea5-aa61-339e0411187d', 'المنار', 'Al Manar', 'المنار al manar', 12, 'Neighborhood', 'Saudi_MOMRAH'),
    ('6627e4c0-501a-56df-a1c3-9c5367ed423a', '453155bd-874b-5ea5-aa61-339e0411187d', 'العنود', 'Al Anood', 'العنود al anood', 13, 'Neighborhood', 'Saudi_MOMRAH'),
    ('be40a60d-9fa6-5109-be89-407eef9d0fb4', '453155bd-874b-5ea5-aa61-339e0411187d', 'الراكة الشمالية', 'Al Rakah Al Shamalyah', 'الراكه الشماليه al rakah al shamalyah', 14, 'Neighborhood', 'Saudi_MOMRAH'),
    ('9710caf7-8776-515c-8c09-46131e94203b', '5eedb04c-367a-5ad8-b3d8-67e0481d1f2e', 'العقربية', 'Al Aqrabyah', 'العقربيه al aqrabyah', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('67e6651e-1ca4-5743-9ded-443ff8e12a60', '5eedb04c-367a-5ad8-b3d8-67e0481d1f2e', 'الثقبة', 'Al Thoqbah', 'الثقبه al thoqbah', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('e244d67c-ec9a-5ce1-8b5d-bbf8febcfe2f', '5eedb04c-367a-5ad8-b3d8-67e0481d1f2e', 'العليا', 'Al Ulya', 'العليا al ulya', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('eabb0a7e-1cbe-5aa9-b131-2f5fc23a086f', '5eedb04c-367a-5ad8-b3d8-67e0481d1f2e', 'الراكة الجنوبية', 'Al Rakah Al Jnubyah', 'الراكه الجنوبيه al rakah al jnubyah', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('438f2729-3227-53cc-bf05-698c8bf69db6', '5eedb04c-367a-5ad8-b3d8-67e0481d1f2e', 'الحزام الذهبي', 'Al Hezam Al Thahaby', 'الحزام الذهبي al hezam al thahaby', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('a4e2117e-df06-53e0-a530-6c5e17022bcc', '5eedb04c-367a-5ad8-b3d8-67e0481d1f2e', 'الحزام الأخضر', 'Al Hezam Al Akhdar', 'الحزام الاخضر al hezam al akhdar', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('052f100b-032a-54de-a276-a6a33339a168', '5eedb04c-367a-5ad8-b3d8-67e0481d1f2e', 'الجسر', 'Al Jesser', 'الجسر al jesser', 7, 'Neighborhood', 'Saudi_MOMRAH'),
    ('a83a6076-0899-5662-82c5-3d68e2ab39ff', '5eedb04c-367a-5ad8-b3d8-67e0481d1f2e', 'الخبر الجنوبية', 'Al Khobar Al Jnubyah', 'الخبر الجنوبيه al khobar al jnubyah', 8, 'Neighborhood', 'Saudi_MOMRAH'),
    ('8b07611e-9bce-5d43-956d-55cf92204c8c', '5eedb04c-367a-5ad8-b3d8-67e0481d1f2e', 'الإسكان', 'Al Eskan', 'الاسكان al eskan', 9, 'Neighborhood', 'Saudi_MOMRAH'),
    ('ead82a20-ed7f-537f-a2f3-896f76ea510e', '5eedb04c-367a-5ad8-b3d8-67e0481d1f2e', 'الروابي', 'Al Rawabi', 'الروابي al rawabi', 10, 'Neighborhood', 'Saudi_MOMRAH'),
    ('5ad7f36b-20bd-5252-86d8-2b1c8e3192db', '1018b8b5-2a10-5190-a88a-b3107fc880ab', 'التروية', 'AlTarwyah', 'الترويه altarwyah', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('0a16231e-290a-560f-808c-47bddcde4487', '1018b8b5-2a10-5190-a88a-b3107fc880ab', 'أم الجود', 'OmElGoud', 'ام الجود omelgoud', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('178189d9-090b-5a1b-a35e-cc2e97ae33d3', '1018b8b5-2a10-5190-a88a-b3107fc880ab', 'الشبيكة الجديد', 'AlShebekaAlGadeed', 'الشبيكه الجديد alshebekaalgadeed', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('784c88e7-2121-58c3-b509-b4792e6c0c70', '1018b8b5-2a10-5190-a88a-b3107fc880ab', 'المرسلات', 'AlMorsalat', 'المرسلات almorsalat', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('d454bf6b-2082-535e-8eec-95a38cf11214', '1018b8b5-2a10-5190-a88a-b3107fc880ab', 'العكيشية', 'AlOkayshia', 'العكيشيه alokayshia', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('960d8cfb-2b37-5bc0-8417-320bbcc503f8', '1018b8b5-2a10-5190-a88a-b3107fc880ab', 'الخالدية', 'AlKhaldia', 'الخالديه alkhaldia', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('fb425ce1-8dee-5106-9626-a06c6ecc76be', '1018b8b5-2a10-5190-a88a-b3107fc880ab', 'الهجرة', 'AlHegrah', 'الهجره alhegrah', 7, 'Neighborhood', 'Saudi_MOMRAH'),
    ('a0169e05-2a4c-5fbe-9477-8d3f03731c54', '1018b8b5-2a10-5190-a88a-b3107fc880ab', 'بطحاء قريش', 'BathaaKorish', 'بطحاء قريش bathaakorish', 8, 'Neighborhood', 'Saudi_MOMRAH'),
    ('7adad9e0-ebee-5490-9191-ebdac69d3dca', '1018b8b5-2a10-5190-a88a-b3107fc880ab', 'الهنداوية', 'AlHendaweya', 'الهنداويه alhendaweya', 9, 'Neighborhood', 'Saudi_MOMRAH'),
    ('7e92e724-c9b2-5215-a141-0571e00155fe', '1018b8b5-2a10-5190-a88a-b3107fc880ab', 'رؤى الحرم', 'RuaaAlharam', 'رؤي الحرم ruaaalharam', 10, 'Neighborhood', 'Saudi_MOMRAH'),
    ('22cfe447-f7e0-5f1f-b3e0-2ee3eaa30317', 'd1888c75-facd-595f-b1ca-fa2bae6c6122', 'شظاة', 'Al Wizarat', 'شظاه al wizarat', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('e9e5b0b0-3988-5490-98b3-ed1733581574', 'd1888c75-facd-595f-b1ca-fa2bae6c6122', 'ابيار الماشي', 'Ibriah Almashi', 'ابيار الماشي ibriah almashi', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('edd20219-0521-5b33-ae42-23d2950ac6b6', 'd1888c75-facd-595f-b1ca-fa2bae6c6122', 'الصويدرة', 'Al-Suwaidra', 'الصويدره al-suwaidra', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('69edee3b-0635-528c-acbe-7c27780a845c', 'd1888c75-facd-595f-b1ca-fa2bae6c6122', 'عين الخيف', 'Al Khayf', 'عين الخيف al khayf', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('1213196b-f0a6-5bf4-94a4-1cf8ae6dc6b0', 'd1888c75-facd-595f-b1ca-fa2bae6c6122', 'الفريش', 'Al-Farish', 'الفريش al-farish', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('6893486b-f588-5395-9340-06534a19e25b', 'd1888c75-facd-595f-b1ca-fa2bae6c6122', 'حضوضاء', 'Hadouda', 'حضوضاء hadouda', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('53839400-1087-516c-a800-03fbbb1510ea', 'd1888c75-facd-595f-b1ca-fa2bae6c6122', 'البركة', 'Al Birkah', 'البركه al birkah', 7, 'Neighborhood', 'Saudi_MOMRAH'),
    ('3155bca7-ec8f-5301-8d66-5a89706cbc08', 'd1888c75-facd-595f-b1ca-fa2bae6c6122', 'أبو مرخة', 'Abu Mureiha', 'ابو مرخه abu mureiha', 8, 'Neighborhood', 'Saudi_MOMRAH'),
    ('b7d45530-74b5-59fa-a121-e972bd239ff8', 'd1888c75-facd-595f-b1ca-fa2bae6c6122', 'الصادقية', 'Al-Sadiqiyah', 'الصادقيه al-sadiqiyah', 9, 'Neighborhood', 'Saudi_MOMRAH'),
    ('a8d64c10-b852-5e73-b75a-709d3e4676b3', 'd1888c75-facd-595f-b1ca-fa2bae6c6122', 'العيون', 'Hay Al-Ayoun', 'العيون hay al-ayoun', 10, 'Neighborhood', 'Saudi_MOMRAH'),
    ('3b01bf70-d574-5501-86aa-e0b65282c0fd', '15c26685-06c7-52cf-8c3a-e9b85e65e25c', 'البدرية', 'Al-Budaiyah', 'البدريه al-budaiyah', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('27f64364-bc14-57e9-8892-8a903e1a4e6d', '15c26685-06c7-52cf-8c3a-e9b85e65e25c', 'بلدة القارة', 'Al Qarah District', 'بلده القاره al qarah district', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('fdff4a57-b3c4-524d-831a-04f9cad85fe0', '15c26685-06c7-52cf-8c3a-e9b85e65e25c', 'قباء', 'Qabaa', 'قباء qabaa', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('54202c49-583a-526e-ad2f-35b57783ca70', '15c26685-06c7-52cf-8c3a-e9b85e65e25c', 'الرقيقة', 'Ar Raqeeqah', 'الرقيقه ar raqeeqah', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('206f6534-9138-53d2-91f5-e2c40974dfde', '15c26685-06c7-52cf-8c3a-e9b85e65e25c', 'العليا1', 'Al Olaya', 'العليا1 al olaya', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('648e4804-4429-5733-bb1a-0a378785966c', '15c26685-06c7-52cf-8c3a-e9b85e65e25c', 'البستان1', 'Al Bustan', 'البستان1 al bustan', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('8497fe93-2c52-5d9e-a8fc-bbe876231bc6', '15c26685-06c7-52cf-8c3a-e9b85e65e25c', 'قرية العمران الغربية', 'Al-Amran Al-Gharbiyah', 'قريه العمران الغربيه al-amran al-gharbiyah', 7, 'Neighborhood', 'Saudi_MOMRAH'),
    ('17fbae40-86c2-5321-a449-3d6a3d473f80', '15c26685-06c7-52cf-8c3a-e9b85e65e25c', 'السليمانية', 'Al Sulimaniyah', 'السليمانيه al sulimaniyah', 8, 'Neighborhood', 'Saudi_MOMRAH'),
    ('4888a2b2-c471-5d18-9e27-d1215e522262', '57399840-10a2-533d-ad60-07de756cf341', 'طيبة', 'Al Jubail', 'طيبه al jubail', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('ddd0a21d-2112-57e9-a441-7f75a6cf71fa', '57399840-10a2-533d-ad60-07de756cf341', 'التعاون', 'The Mountain', 'التعاون the mountain', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('56a6616e-1b82-5295-89c7-0f03780a1d6f', '57399840-10a2-533d-ad60-07de756cf341', 'الجوهرة', 'The Jewel - The Mountain', 'الجوهره the jewel - the mountain', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('1a16dcb3-a3f6-5662-a1ac-de8832b18a06', '57399840-10a2-533d-ad60-07de756cf341', 'الصفاة', 'Al Safa - Al Jubail', 'الصفاه al safa - al jubail', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('4b3f8b79-663e-531c-9851-6ad96d9b4fcc', '57399840-10a2-533d-ad60-07de756cf341', 'الربوة', 'Al Rabwah - Al Jubail', 'الربوه al rabwah - al jubail', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('7af511c3-5c3e-5dd6-9a85-51d08d01feac', '57399840-10a2-533d-ad60-07de756cf341', 'البستان', 'Al Jubail', 'البستان al jubail', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('d080cdbf-a85d-5317-80cc-cb451b36340a', '57399840-10a2-533d-ad60-07de756cf341', 'الحمراء', 'Al-Hamra - Al-Jubail', 'الحمراء al-hamra - al-jubail', 7, 'Neighborhood', 'Saudi_MOMRAH'),
    ('09f35425-0db2-5125-ad24-cd4918514ee5', '57399840-10a2-533d-ad60-07de756cf341', 'البحر', 'The Sea - Al Jubail', 'البحر the sea - al jubail', 8, 'Neighborhood', 'Saudi_MOMRAH'),
    ('41a15ed5-6af7-5734-97a9-68bf3d556e13', '6c5bb9bf-e561-5473-9c20-5512e40c223f', 'الامارة', 'Al Amara District', 'الاماره al amara district', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('8cf3a61e-51b2-573c-b449-e05ee2c726ea', '6c5bb9bf-e561-5473-9c20-5512e40c223f', 'الحوراء', 'Al Hurra', 'الحوراء al hurra', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('1ae7e7b1-5af5-5397-ba8e-768bd4738c77', '6c5bb9bf-e561-5473-9c20-5512e40c223f', 'قرطبة', 'Qurtubah', 'قرطبه qurtubah', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('853136f1-6fa3-5f1f-a8ee-078e936e3af1', '6c5bb9bf-e561-5473-9c20-5512e40c223f', 'المرجان', 'Al Marjan', 'المرجان al marjan', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('86dceaab-feaa-5c9f-a11e-ec3a6e7cf0e2', '6c5bb9bf-e561-5473-9c20-5512e40c223f', 'العقيق', 'The Aqiq District', 'العقيق the aqiq district', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('73d03b5a-f470-5834-959e-fe292e3d7ac5', '6c5bb9bf-e561-5473-9c20-5512e40c223f', 'النسيم', 'Al Naseem', 'النسيم al naseem', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('7132bba2-ac73-513a-b964-7e4a8e1f8367', '6c5bb9bf-e561-5473-9c20-5512e40c223f', 'الرحاب', 'Al Rahab', 'الرحاب al rahab', 7, 'Neighborhood', 'Saudi_MOMRAH'),
    ('fc7e21fc-39ba-5aac-adf2-1fd86c2245fb', '6c5bb9bf-e561-5473-9c20-5512e40c223f', 'الروضة', 'Al Rawdah', 'الروضه al rawdah', 8, 'Neighborhood', 'Saudi_MOMRAH'),
    ('5b61c061-ec90-5060-92a9-dee135a18938', '3116bf3b-6a5c-5635-b1a5-de868d836eb6', 'الواصلية', 'Al Wasiliyah', 'الواصليه al wasiliyah', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('14d4682c-7f82-51d4-a66b-6104de824c61', '3116bf3b-6a5c-5635-b1a5-de868d836eb6', 'الرحبة', 'Al Rehab', 'الرحبه al rehab', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('0f0b87e0-81d5-5b6e-b9eb-bdca2f11af46', '3116bf3b-6a5c-5635-b1a5-de868d836eb6', 'اليسرا', 'Al Yusra', 'اليسرا al yusra', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('c1b39b39-6afa-5ce4-ac8f-51bde30d2dc2', '3116bf3b-6a5c-5635-b1a5-de868d836eb6', 'الياسمين', 'Al Yasmin', 'الياسمين al yasmin', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('ed7a9f48-a007-57db-8318-eabe5daf533d', '3116bf3b-6a5c-5635-b1a5-de868d836eb6', 'إشبيلية', 'Ashbiliyah', 'اشبيليه ashbiliyah', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('133bd45c-781e-52b6-934f-6b62b6892762', '3116bf3b-6a5c-5635-b1a5-de868d836eb6', 'الفيحاء', 'Al-Fayha''a', 'الفيحاء al-fayha''a', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('cb7ba146-685c-50aa-93ba-0489f2b6adcf', '3116bf3b-6a5c-5635-b1a5-de868d836eb6', 'أوالة', 'Awalah', 'اواله awalah', 7, 'Neighborhood', 'Saudi_MOMRAH'),
    ('3cda10b4-b62e-5773-bee5-12893d95b8e4', '3116bf3b-6a5c-5635-b1a5-de868d836eb6', 'السر', 'Al Sar District', 'السر al sar district', 8, 'Neighborhood', 'Saudi_MOMRAH'),
    ('34a47339-0f3b-5d89-b417-693847cfe7ce', '1f14f37f-a9ec-510a-81c1-449a782b02e1', 'الموطا', 'The Platform', 'الموطا the platform', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('1ab95290-051e-5274-a04c-bf7182737a56', '1f14f37f-a9ec-510a-81c1-449a782b02e1', 'الجنوب', 'The South', 'الجنوب the south', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('c4a0e6d1-2876-5448-a70d-1285b22e222f', '1f14f37f-a9ec-510a-81c1-449a782b02e1', 'السالمية', 'Al Salamiah', 'السالميه al salamiah', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('820cd74d-a74e-508e-9b5f-18c821d3dfe4', '1f14f37f-a9ec-510a-81c1-449a782b02e1', 'الأنوار', 'Al Anwar', 'الانوار al anwar', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('dea1664a-1be1-5ca7-8b90-85134dbebe97', '1f14f37f-a9ec-510a-81c1-449a782b02e1', 'الرابية', 'Ar Rabiyah', 'الرابيه ar rabiyah', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('cf51e422-649a-5e62-8529-c704016009d0', '1f14f37f-a9ec-510a-81c1-449a782b02e1', 'مبروكة', 'Mabrookah', 'مبروكه mabrookah', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('25fb6cae-c808-5145-914c-03b1decd4f0a', '1f14f37f-a9ec-510a-81c1-449a782b02e1', 'خب الجطيلي', 'The Ghutayli', 'خب الجطيلي the ghutayli', 7, 'Neighborhood', 'Saudi_MOMRAH'),
    ('067387b8-31b7-5355-b927-30234037e750', '1f14f37f-a9ec-510a-81c1-449a782b02e1', 'النور', 'The Light', 'النور the light', 8, 'Neighborhood', 'Saudi_MOMRAH'),
    ('f56ecb50-fc66-5cec-9153-bb1a3b747b90', 'e6ddbc0e-4a4b-55c0-866b-4250486e236e', 'رايس', 'Rayes', 'رايس rayes', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('3ab6a42e-5042-5631-9d2b-42d27642278c', 'e6ddbc0e-4a4b-55c0-866b-4250486e236e', 'الدوائر الحكومية', 'Government Districts', 'الدوائر الحكوميه government districts', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('3d33ec7a-6aa3-5a6b-afbe-c4286d900c6d', 'e6ddbc0e-4a4b-55c0-866b-4250486e236e', 'الجامعة', 'The University', 'الجامعه the university', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('b8ebd635-d4bc-5f07-aa1f-f14754a516bb', 'e6ddbc0e-4a4b-55c0-866b-4250486e236e', 'منطقة الخدمات أ', 'Services Area A', 'منطقه الخدمات ا services area a', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('9efb2a98-5598-5cae-839f-d59330fa89ea', 'e6ddbc0e-4a4b-55c0-866b-4250486e236e', 'الأنعام', 'Al-Anam', 'الانعام al-anam', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('14184e3d-dc05-5d2d-8098-4a6be4bb6713', 'e6ddbc0e-4a4b-55c0-866b-4250486e236e', 'الفنار', 'Al Fanar', 'الفنار al fanar', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('5cdb17a2-708b-5e27-8e44-00be4572f36b', 'e6ddbc0e-4a4b-55c0-866b-4250486e236e', 'واحة الشمال', 'Northern Oasis', 'واحه الشمال northern oasis', 7, 'Neighborhood', 'Saudi_MOMRAH'),
    ('a330df43-d0ff-5c6a-bc5b-e9ce467477a8', 'e6ddbc0e-4a4b-55c0-866b-4250486e236e', 'الحزم', 'Al-Hazm', 'الحزم al-hazm', 8, 'Neighborhood', 'Saudi_MOMRAH'),
    ('4a2a64f4-bcf0-52a2-990d-bf14f54147c1', '5cd0721a-ebf4-56a1-941d-11c775a7eff5', 'السمر', 'Al-Samar', 'السمر al-samar', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('074dc9d7-2579-586e-8edf-937834a61526', '5cd0721a-ebf4-56a1-941d-11c775a7eff5', 'المروة', 'Al-Murwah', 'المروه al-murwah', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('0ede9b87-89a2-5209-b2a7-5c5179c6de56', '5cd0721a-ebf4-56a1-941d-11c775a7eff5', 'الكوثر', 'Al-Kuthar', 'الكوثر al-kuthar', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('b27127cc-1e2f-5337-897d-28786f9bbbc8', '5cd0721a-ebf4-56a1-941d-11c775a7eff5', 'الخزام', 'Al Khuzam', 'الخزام al khuzam', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('5cbc8523-d003-58c9-9430-ab0991dbc9b1', '5cd0721a-ebf4-56a1-941d-11c775a7eff5', 'الياسمين', 'Al Yasmin', 'الياسمين al yasmin', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('f252e366-dd9f-5d7e-b94d-82de2f2da810', '5cd0721a-ebf4-56a1-941d-11c775a7eff5', 'المسك', 'Al-Musk', 'المسك al-musk', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('24bd0342-d969-50f3-9d40-5cecb446d64d', 'c53801fa-aada-5b84-abb0-926b25ac5503', 'الظرفة', 'The Diriyah', 'الظرفه the diriyah', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('430b3407-0bf6-514c-8921-dfe68f9c66a6', 'c53801fa-aada-5b84-abb0-926b25ac5503', 'الدرب', 'The Darb', 'الدرب the darb', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('0a60cd6c-ba89-53c3-aaf9-5d8ee9a29401', 'c53801fa-aada-5b84-abb0-926b25ac5503', 'العرق الجنوبى', 'Southern District', 'العرق الجنوبي southern district', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('1777b687-60bf-5c30-a7e6-17bb3e1c0754', 'c53801fa-aada-5b84-abb0-926b25ac5503', 'البوادي', 'Al-Bawadi', 'البوادي al-bawadi', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('8aba7464-ab97-5d90-a783-617900b71849', 'c53801fa-aada-5b84-abb0-926b25ac5503', 'الهدا', 'Al-Hada', 'الهدا al-hada', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('3ef07675-e40d-543d-bbf1-5bff0eb144d0', 'c53801fa-aada-5b84-abb0-926b25ac5503', 'النور', 'The Light', 'النور the light', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('bf5e5c57-2a88-5b01-9443-7055eed68eb0', 'df88ebca-6ed4-533b-821b-21ab9659ba43', 'الأراك 1', 'Al Arak 1', 'الاراك 1 al arak 1', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('950af9d7-b0bd-5355-8696-f3037ab3b161', 'df88ebca-6ed4-533b-821b-21ab9659ba43', 'القدس 2', 'Al Quds 2', 'القدس 2 al quds 2', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('0676fb5a-3dc7-5e2d-a5e1-ee49a331cb66', 'df88ebca-6ed4-533b-821b-21ab9659ba43', 'الحزم 2', 'Al Hazm 2', 'الحزم 2 al hazm 2', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('6ab08c34-b2aa-571f-8e67-d1269dd25ee6', 'df88ebca-6ed4-533b-821b-21ab9659ba43', 'الأندلس 1', 'Al Andalus 1', 'الاندلس 1 al andalus 1', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('7f10168c-290c-5ac3-84ad-98cf771ccd0a', 'df88ebca-6ed4-533b-821b-21ab9659ba43', 'الأندلس 4', 'Al-Andalus 4', 'الاندلس 4 al-andalus 4', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('7f6c2cd1-fdf8-5bc3-bc55-180dc8c48ae7', 'df88ebca-6ed4-533b-821b-21ab9659ba43', 'الأندلس 2', 'Al-Andalus 2', 'الاندلس 2 al-andalus 2', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('279dfd75-38e0-5c35-9f9c-8b2e7f134433', 'b2dcb2a5-0979-53fd-8f4c-2560ad4961f6', 'نهيقة', 'Nehayyah', 'نهيقه nehayyah', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('2be5bda4-97a5-53c2-9165-657eb88e68cc', 'b2dcb2a5-0979-53fd-8f4c-2560ad4961f6', 'العواكل', 'Al Awali', 'العواكل al awali', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('f55468f0-5107-5da2-a51f-02bce1d75fd2', 'b2dcb2a5-0979-53fd-8f4c-2560ad4961f6', 'القابل', 'Al-Qabil', 'القابل al-qabil', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('87f0d1e3-99ea-517e-9918-4ea87ee6947e', 'b2dcb2a5-0979-53fd-8f4c-2560ad4961f6', 'الموفجة', 'The District', 'الموفجه the district', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('feb9198c-c2cf-58f6-90be-b9d990123e45', 'b2dcb2a5-0979-53fd-8f4c-2560ad4961f6', 'زور ال الحارث', 'Al-Harith', 'زور ال الحارث al-harith', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('a08aa1ea-e33e-52fd-8edd-a80839262ae0', 'b2dcb2a5-0979-53fd-8f4c-2560ad4961f6', 'صاغر', 'Saghr', 'صاغر saghr', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('8d7fc8c9-f975-5c90-b11b-d9cc1fca3c62', '14d5ac9c-4143-5352-ae00-ec8bed3189b5', 'الرصف', 'The Terrace', 'الرصف the terrace', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('f58d31e5-ae4e-5a0d-b8bb-1b15e39a83fd', '14d5ac9c-4143-5352-ae00-ec8bed3189b5', 'سماح', 'Sumah', 'سماح sumah', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('44fd458b-bf93-5b79-92ae-4f8a5fa7f9ff', '14d5ac9c-4143-5352-ae00-ec8bed3189b5', 'برزان', 'Burazan', 'برزان burazan', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('25736968-6393-501f-af33-dc477b61787f', '14d5ac9c-4143-5352-ae00-ec8bed3189b5', 'المزعبر', 'Al-Muzahibar', 'المزعبر al-muzahibar', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('5a16f746-26a9-5c59-b7b0-2bdaf84cd559', '14d5ac9c-4143-5352-ae00-ec8bed3189b5', 'الخزامى', 'Al Khuzama', 'الخزامي al khuzama', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('050f9f3b-1f53-59f1-9cae-790cea412561', '14d5ac9c-4143-5352-ae00-ec8bed3189b5', 'السويفلة', 'Al-Suwaidi', 'السويفله al-suwaidi', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('5549d38f-7035-5645-a445-64a72c659457', 'a771c466-694e-5480-98ad-b6b87f9f1964', 'النخيل', 'The Palms', 'النخيل the palms', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('93768205-7446-51dd-b22f-44a7917767f6', 'a771c466-694e-5480-98ad-b6b87f9f1964', 'الربوة', 'The Rabwah', 'الربوه the rabwah', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('33348d46-e98e-5e9d-90be-b60fcd709345', 'a771c466-694e-5480-98ad-b6b87f9f1964', 'الفيحاء', 'Al-Fayhaa', 'الفيحاء al-fayhaa', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('eabec058-c5ef-58ef-9301-9550f14d69cd', 'a771c466-694e-5480-98ad-b6b87f9f1964', 'الوادي', 'The Valley', 'الوادي the valley', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('fa3ac3d9-c1a9-502e-b8b8-979979a42e19', 'a771c466-694e-5480-98ad-b6b87f9f1964', 'النايفية', 'Al-Naifia', 'النايفيه al-naifia', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('8b1217b8-f6a9-5bb3-8f30-829792658347', 'a771c466-694e-5480-98ad-b6b87f9f1964', 'الريان', 'Ar Rayyan', 'الريان ar rayyan', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('5eaf618a-19f9-52f0-b836-4f554a4871f8', '3b0b4442-dfb2-5046-8795-15b07d450fa6', 'السلمية', 'Al Silmia', 'السلميه al silmia', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('b6aa9043-387d-59ac-ad06-ea2598dc603e', '3b0b4442-dfb2-5046-8795-15b07d450fa6', 'الورود', 'Al Wurud', 'الورود al wurud', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('82f5ea12-1fd3-5e3a-b950-def2895aafa5', '3b0b4442-dfb2-5046-8795-15b07d450fa6', 'اليرموك', 'Al Yarmuk', 'اليرموك al yarmuk', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('754eba2d-695c-52aa-a8d1-0295bb8fe9d5', '3b0b4442-dfb2-5046-8795-15b07d450fa6', 'الريحان', 'Ar Raihan', 'الريحان ar raihan', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('5a913020-7591-5454-82a7-036d4e2b641c', '3b0b4442-dfb2-5046-8795-15b07d450fa6', 'الرفايع', 'Al Rafaye', 'الرفايع al rafaye', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('f0cc4bb1-05d3-5612-ad22-f266de063c68', '3b0b4442-dfb2-5046-8795-15b07d450fa6', 'الجامعة', 'Al Jamiah', 'الجامعه al jamiah', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('4beb7cd2-0c47-5cb3-81ee-394d231aa48e', '91ae3763-2881-56f2-9dc6-09b45dc1c2b3', 'باب الساب', 'Bab Ail Sab', 'باب الساب bab ail sab', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('836f38df-fbb2-5bda-8e83-f9abd6ff855a', '91ae3763-2881-56f2-9dc6-09b45dc1c2b3', 'الشورى', 'Al Shorie', 'الشوري al shorie', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('4533ff4d-8698-58dc-bb76-aeeae7e3c729', '91ae3763-2881-56f2-9dc6-09b45dc1c2b3', 'القديح', 'Al Qadeeh', 'القديح al qadeeh', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('a066b034-b6d0-521a-8f2a-82236d231398', '91ae3763-2881-56f2-9dc6-09b45dc1c2b3', 'الساحل', 'Al Sahel', 'الساحل al sahel', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('28fb49c7-c6e2-505c-b639-60224235efa9', '91ae3763-2881-56f2-9dc6-09b45dc1c2b3', 'الروابي', 'Al Rawabi', 'الروابي al rawabi', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('8d1d0ac8-24d3-578e-b302-b1a106777c04', '91ae3763-2881-56f2-9dc6-09b45dc1c2b3', 'البديعة', 'Al Badeeah', 'البديعه al badeeah', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('cc4e1970-1ab0-58e0-a82a-4e9d3565cf58', '2d675947-b5ef-50e3-b46c-2460f92748b6', 'العزيزية', 'Al Aziziyah', 'العزيزيه al aziziyah', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('2d14a1ea-24ae-57eb-9bbe-027638f3a8ab', '2d675947-b5ef-50e3-b46c-2460f92748b6', 'الشعلة', 'Al Shalhah', 'الشعله al shalhah', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('7db44d53-9c09-5eaf-829e-3bab2e7776f8', '2d675947-b5ef-50e3-b46c-2460f92748b6', 'البديعة', 'Al Badeah', 'البديعه al badeah', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('0fb5ca2a-8ba6-56c2-a3e4-75f9292535f7', '2d675947-b5ef-50e3-b46c-2460f92748b6', 'الصالحية', 'Al-Salehiyah', 'الصالحيه al-salehiyah', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('0fd65d03-98fd-592c-8e8e-24e77d952292', '2d675947-b5ef-50e3-b46c-2460f92748b6', 'الزهور', 'Al Zahoor', 'الزهور al zahoor', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('79417172-45bd-53fd-9e55-166be2dbfe77', '2d675947-b5ef-50e3-b46c-2460f92748b6', 'النور', 'The Light', 'النور the light', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('01c9963a-d6e7-5b92-9fe2-ed19b65a61f1', 'a3d74ea6-c749-5b21-ac62-0fd8cb414498', 'غرناطة الشرقي', 'Eastern Gharnatah', 'غرناطه الشرقي eastern gharnatah', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('4ba1d2a9-beab-58be-8746-3e001df7d27a', 'a3d74ea6-c749-5b21-ac62-0fd8cb414498', 'الشروق الاداري', 'Al-Shurooq Al-Idari', 'الشروق الاداري al-shurooq al-idari', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('4c5bb2ae-af5d-5d04-b304-c78e152b8985', 'a3d74ea6-c749-5b21-ac62-0fd8cb414498', 'النخيل الشمالي', 'Al Nakheel Al Shamali', 'النخيل الشمالي al nakheel al shamali', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('28460b7e-9bf7-5608-bffe-83b4dad54655', 'a3d74ea6-c749-5b21-ac62-0fd8cb414498', 'ضاحية الملك فهد', 'King Fahd District', 'ضاحيه الملك فهد king fahd district', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('9c0520d6-7556-517b-ab0a-a09267688733', 'a3d74ea6-c749-5b21-ac62-0fd8cb414498', 'النهضة', 'Al Nahda', 'النهضه al nahda', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('704d0aeb-91e5-5201-935a-8cd622cbb4ce', 'a3d74ea6-c749-5b21-ac62-0fd8cb414498', 'الفنار', 'Al Fanar', 'الفنار al fanar', 6, 'Neighborhood', 'Saudi_MOMRAH'),
    ('ce4a0039-3225-51e0-912b-932ddf84827f', 'adc06a83-51fe-588c-9751-614c49aac553', 'الروضة', 'Ar Rawdah', 'الروضه ar rawdah', 1, 'Neighborhood', 'Saudi_MOMRAH'),
    ('aba29974-0184-5609-b420-2b1a6cf563df', 'adc06a83-51fe-588c-9751-614c49aac553', 'الفيصل', 'Al Faisal', 'الفيصل al faisal', 2, 'Neighborhood', 'Saudi_MOMRAH'),
    ('102f2bb5-47e9-585f-9a85-ba32a65e4ff5', 'adc06a83-51fe-588c-9751-614c49aac553', 'المصيف', 'Al Masif', 'المصيف al masif', 3, 'Neighborhood', 'Saudi_MOMRAH'),
    ('127557a0-7c6d-578c-a436-4011081e1fb6', 'adc06a83-51fe-588c-9751-614c49aac553', 'الخزامى', 'Al Khuzama', 'الخزامي al khuzama', 4, 'Neighborhood', 'Saudi_MOMRAH'),
    ('ae2fe12e-808f-5479-be04-d2142581aea7', 'adc06a83-51fe-588c-9751-614c49aac553', 'الورود', 'Al Wurud', 'الورود al wurud', 5, 'Neighborhood', 'Saudi_MOMRAH'),
    ('d6bcd0dc-d588-5594-8e24-3983ab1158dc', '30000000-0000-0000-0000-000000000001', 'التحرير', 'Al Tahrir', 'التحرير al tahrir', 2, 'Neighborhood', 'Yemen_OpenSource'),
    ('57b5356e-fdec-5044-a24e-5701c60f3612', '30000000-0000-0000-0000-000000000001', 'شعوب', 'Shu''aub', 'شعوب shu''aub', 3, 'Neighborhood', 'Yemen_OpenSource'),
    ('d51ea7f7-2863-5417-82bd-3698e7357b4c', '30000000-0000-0000-0000-000000000001', 'معين', 'Ma''ain', 'معين ma''ain', 4, 'Neighborhood', 'Yemen_OpenSource'),
    ('52490433-5c43-544f-bfc4-4e71b4d6aa83', '30000000-0000-0000-0000-000000000001', 'الثورة', 'Al Thawrah', 'الثوره al thawrah', 5, 'Neighborhood', 'Yemen_OpenSource'),
    ('2bfc4dd3-591a-5ebc-9c41-dbcae9fdf826', '30000000-0000-0000-0000-000000000001', 'الوحدة', 'Al Wahdah', 'الوحده al wahdah', 6, 'Neighborhood', 'Yemen_OpenSource'),
    ('a48e8733-b192-5d5e-80d1-52e921417231', '30000000-0000-0000-0000-000000000001', 'بني الحارث', 'Bani Al Harith', 'بني الحارث bani al harith', 7, 'UzlahOrSector', 'Yemen_OpenSource'),
    ('89a8b118-ef44-5ddd-85d5-67c29d3e8f75', '30000000-0000-0000-0000-000000000001', 'صنعاء القديمة', 'Old Sana''a', 'صنعاء القديمه old sana''a', 8, 'Neighborhood', 'Yemen_OpenSource'),
    ('36643391-3a9a-5cba-a152-c13c6e01b905', '30000000-0000-0000-0000-000000000002', 'كريتر', 'Crater', 'كريتر crater', 3, 'Neighborhood', 'Yemen_OpenSource'),
    ('5d27af60-ccf5-5dd0-bfd3-07d6cdb334bd', '30000000-0000-0000-0000-000000000002', 'المعلا', 'Al Mualla', 'المعلا al mualla', 4, 'Neighborhood', 'Yemen_OpenSource'),
    ('f4601e1e-1a10-5554-a925-111458931d30', '30000000-0000-0000-0000-000000000002', 'التواهي', 'Al Tawahi', 'التواهي al tawahi', 5, 'Neighborhood', 'Yemen_OpenSource'),
    ('91a527c1-0e30-5fe0-b619-53aaa93ef931', '30000000-0000-0000-0000-000000000002', 'الشيخ عثمان', 'Al Sheikh Othman', 'الشيخ عثمان al sheikh othman', 6, 'Neighborhood', 'Yemen_OpenSource'),
    ('0e545ae3-7ff7-55ac-be33-439589de1ea2', '30000000-0000-0000-0000-000000000002', 'دار سعد', 'Dar Sa''ad', 'دار سعد dar sa''ad', 7, 'Neighborhood', 'Yemen_OpenSource'),
    ('c8074817-d472-57a2-9437-8ac82c36b3d0', '30000000-0000-0000-0000-000000000002', 'البريقة', 'Al Buraiqeh', 'البريقه al buraiqeh', 8, 'Neighborhood', 'Yemen_OpenSource'),
    ('6d9c0cfa-6a60-53e2-a8be-a12c028b1e24', '30000000-0000-0000-0000-000000000003', 'الديس', 'Al Dis', 'الديس al dis', 1, 'Neighborhood', 'Yemen_OpenSource'),
    ('49181af7-4f57-5c30-be59-d27da005c9de', '30000000-0000-0000-0000-000000000003', 'الشرج', 'Al Sharj', 'الشرج al sharj', 2, 'Neighborhood', 'Yemen_OpenSource'),
    ('04d68e55-c723-5c1e-b1f9-2519ed1d8bae', '30000000-0000-0000-0000-000000000003', 'فوه', 'Fuwwah', 'فوه fuwwah', 3, 'Neighborhood', 'Yemen_OpenSource'),
    ('92ebd5c8-bce1-5a4c-a1a2-f97e2c091a80', '30000000-0000-0000-0000-000000000003', 'روكب', 'Rokab', 'روكب rokab', 4, 'Neighborhood', 'Yemen_OpenSource'),
    ('33041b01-bef8-5d38-a0de-fe3746e8e3a0', '30000000-0000-0000-0000-000000000003', 'بويش', 'Buwaysh', 'بويش buwaysh', 5, 'Neighborhood', 'Yemen_OpenSource'),
    ('1f20d82a-ede4-53fe-af36-0c9a5cb3cf5f', '30000000-0000-0000-0000-000000000003', 'ابن سينا', 'Ibn Sina', 'ابن سينا ibn sina', 6, 'Neighborhood', 'Yemen_OpenSource'),
    ('7e11a085-30dc-5502-83e0-33d54a8cf3f7', '30000000-0000-0000-0000-000000000004', 'القاهرة', 'Al Qahirah', 'القاهره al qahirah', 1, 'Neighborhood', 'Yemen_OpenSource'),
    ('aa968028-d66e-5493-bcf0-a148068e1d45', '30000000-0000-0000-0000-000000000004', 'المظفر', 'Al Muzaffar', 'المظفر al muzaffar', 2, 'Neighborhood', 'Yemen_OpenSource'),
    ('9970aa2b-b959-578e-be96-b4391ab8f33d', '30000000-0000-0000-0000-000000000004', 'صالة', 'Salah', 'صاله salah', 3, 'Neighborhood', 'Yemen_OpenSource'),
    ('9f8eb79d-65c6-54b1-9e8b-9e2c64e38c18', '30000000-0000-0000-0000-000000000004', 'الحوبان', 'Al Hawban', 'الحوبان al hawban', 4, 'UzlahOrSector', 'Yemen_OpenSource'),
    ('82f63c86-ca55-5d73-a215-f4e8531fef6d', '30000000-0000-0000-0000-000000000105', 'الميناء', 'Al Mina', 'الميناء al mina', 1, 'Neighborhood', 'Yemen_OpenSource'),
    ('a4bb37d4-f836-5ce2-a062-4e04d6a2708b', '30000000-0000-0000-0000-000000000105', 'الحوك', 'Al Hawak', 'الحوك al hawak', 2, 'Neighborhood', 'Yemen_OpenSource'),
    ('d69e2878-a1fe-5d2a-b706-23115e54127b', '30000000-0000-0000-0000-000000000105', 'الحالي', 'Al Hali', 'الحالي al hali', 3, 'Neighborhood', 'Yemen_OpenSource'),
    ('9de1ead7-92fc-5960-a95b-a7d9b3913043', '2b9e1c3e-2c2f-51f5-9a4a-f515dc101f75', 'مصفح', 'Musaffah', 'مصفح musaffah', 1, 'UzlahOrSector', 'GeoNames'),
    ('7ed0d5c9-4529-5aa3-9c8d-92b5a0c7b562', '2b9e1c3e-2c2f-51f5-9a4a-f515dc101f75', 'بني ياس', 'Bani Yas', 'بني ياس bani yas', 2, 'Neighborhood', 'GeoNames'),
    ('54401255-7362-52c9-b28f-a723c5bbc9b0', '2b9e1c3e-2c2f-51f5-9a4a-f515dc101f75', 'مدينة خليفة', 'Khalifa City', 'مدينه خليفه khalifa city', 3, 'Neighborhood', 'GeoNames'),
    ('92bb9706-3b8c-5531-9bf5-b2d257802614', '2b9e1c3e-2c2f-51f5-9a4a-f515dc101f75', 'مدينة محمد بن زايد', 'Mohammed Bin Zayed City', 'مدينه محمد بن زايد mohammed bin zayed city', 4, 'Neighborhood', 'GeoNames'),
    ('157f6298-2027-5fa4-a035-b0e3640e1b2a', '2065ade6-cb63-5893-b904-230b6854335d', 'القوز', 'Al Quoz', 'القوز al quoz', 1, 'UzlahOrSector', 'GeoNames'),
    ('bb87dc1e-e4c8-577b-bda5-810cdaf347a7', '2065ade6-cb63-5893-b904-230b6854335d', 'القصيص', 'Al Qusais', 'القصيص al qusais', 2, 'Neighborhood', 'GeoNames'),
    ('209c3643-824a-520d-b842-d8443b942f46', '2065ade6-cb63-5893-b904-230b6854335d', 'البرشاء', 'Al Barsha', 'البرشاء al barsha', 3, 'Neighborhood', 'GeoNames'),
    ('31e0d7e4-f3e2-5906-8893-549e5f652556', '2065ade6-cb63-5893-b904-230b6854335d', 'ديرة', 'Deira', 'ديره deira', 4, 'Neighborhood', 'GeoNames'),
    ('0874a408-1ae1-54f5-bea8-04a7412befcb', '5c6ee3cb-f701-5af4-bc21-8445eb154393', 'المنطقة الصناعية', 'Industrial Area', 'المنطقه الصناعيه industrial area', 1, 'UzlahOrSector', 'GeoNames'),
    ('08fbdef8-bada-5a38-b1e8-4345a90178c5', '5c6ee3cb-f701-5af4-bc21-8445eb154393', 'المجاز', 'Al Majaz', 'المجاز al majaz', 2, 'Neighborhood', 'GeoNames');

DO $$
DECLARE v_d_inserted integer;
BEGIN
    INSERT INTO administration.districts (
        district_id, city_id, name_ar, name_en, normalized_search_text,
        is_other_option, sort_order, is_active, local_unit_kind,
        data_source, verification_status, verification_notes
    )
    SELECT sd.district_id, sd.city_id, sd.name_ar, sd.name_en, sd.norm_text,
           false, sd.sort_order, true, sd.local_unit_kind,
           sd.data_source, 'Verified', 'Rule 18 curated hub districts seed'
    FROM _seed_districts sd
    JOIN administration.cities c ON c.city_id = sd.city_id
    WHERE NOT EXISTS (
        SELECT 1 FROM administration.districts d
        WHERE d.district_id = sd.district_id
           OR (d.city_id = sd.city_id AND d.is_other_option = false AND d.normalized_search_text = sd.norm_text)
    );
    GET DIAGNOSTICS v_d_inserted = ROW_COUNT;
    IF v_d_inserted > 0 THEN UPDATE _seed_change_flags SET districts_changed = true; END IF;
END $$;

-- 7. Conditionally bump catalog_versions (only when rows actually changed)
UPDATE administration.catalog_versions cv
SET current_version = cv.current_version + 1, updated_at_utc = now()
FROM _seed_change_flags f
WHERE (cv.catalog_key = 'CITIES' AND f.cities_changed)
   OR (cv.catalog_key = 'DISTRICTS' AND f.districts_changed)
   OR (cv.catalog_key = 'LOGISTICS_HUBS' AND f.hubs_changed);

COMMIT;
