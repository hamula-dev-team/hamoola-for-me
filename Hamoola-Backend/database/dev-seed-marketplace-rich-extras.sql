-- =============================================================================
-- Hamoola Local Development Rich Optional Demo Extras (DEV ONLY)
--
-- Idempotent & safe to re-run:
--   - Deterministic UUIDs (35000000..39000000 ranges).
--   - Never modifies any immutable load_publishing_snapshots rows!
--   - Leaves earlier simple demo loads (005, 009, 010, 011...) minimal so the
--     marketplace shows realistic variety alongside fully-populated loads.
--
-- Run AFTER dev-seed-marketplace-demo.sql and BEFORE dev-seed-demo-attachments.ps1
-- (or run dev-seed-demo-attachments.ps1 -ApplySql to populate real files + SHA-256).
-- =============================================================================

BEGIN;

DO $$
DECLARE
    v_shipper_id uuid := '20000000-0000-0000-0000-000000000101'::uuid;
    v_kg_unit_id uuid;

    -- Resolved catalog variables
    v_sanaa record;
    v_aden record;
    v_hodeidah_hub record;
    v_mukalla record;
    v_wadiah_hub record;
    v_taiz record;

    v_dist_17 numeric(8,2);
    v_dist_18 numeric(8,2);
    v_dist_19 numeric(8,2);

    v_loc_o uuid;
    v_loc_d uuid;

    v_orig_17 jsonb;
    v_dest_17 jsonb;
    v_orig_18 jsonb;
    v_dest_18 jsonb;
    v_orig_19 jsonb;
    v_dest_19 jsonb;
BEGIN
    SELECT unit_id INTO v_kg_unit_id FROM administration.measurement_units WHERE code = 'KG' LIMIT 1;

    -- Lookup verified Yemen cities & hubs
    SELECT ci.city_id, ci.name_ar, ci.name_en, ci.region_id, ci.center_latitude, ci.center_longitude,
           r.name_ar AS reg_ar, r.name_en AS reg_en, c.country_id, c.name_ar AS ctr_ar, c.name_en AS ctr_en
      INTO v_sanaa
    FROM administration.cities ci
    JOIN administration.regions r ON r.region_id = ci.region_id
    JOIN administration.countries c ON c.country_id = r.country_id
    WHERE ci.city_id = '30000000-0000-0000-0000-000000000001'::uuid;

    SELECT ci.city_id, ci.name_ar, ci.name_en, ci.region_id, ci.center_latitude, ci.center_longitude,
           r.name_ar AS reg_ar, r.name_en AS reg_en, c.country_id, c.name_ar AS ctr_ar, c.name_en AS ctr_en
      INTO v_aden
    FROM administration.cities ci
    JOIN administration.regions r ON r.region_id = ci.region_id
    JOIN administration.countries c ON c.country_id = r.country_id
    WHERE ci.city_id = '30000000-0000-0000-0000-000000000002'::uuid;

    SELECT ci.city_id, ci.name_ar, ci.name_en, ci.region_id, ci.center_latitude, ci.center_longitude,
           r.name_ar AS reg_ar, r.name_en AS reg_en, c.country_id, c.name_ar AS ctr_ar, c.name_en AS ctr_en
      INTO v_mukalla
    FROM administration.cities ci
    JOIN administration.regions r ON r.region_id = ci.region_id
    JOIN administration.countries c ON c.country_id = r.country_id
    WHERE ci.city_id = '30000000-0000-0000-0000-000000000003'::uuid;

    SELECT ci.city_id, ci.name_ar, ci.name_en, ci.region_id, ci.center_latitude, ci.center_longitude,
           r.name_ar AS reg_ar, r.name_en AS reg_en, c.country_id, c.name_ar AS ctr_ar, c.name_en AS ctr_en
      INTO v_taiz
    FROM administration.cities ci
    JOIN administration.regions r ON r.region_id = ci.region_id
    JOIN administration.countries c ON c.country_id = r.country_id
    WHERE ci.city_id = '30000000-0000-0000-0000-000000000004'::uuid;

    SELECT h.hub_id, h.name_ar, h.name_en, h.hub_kind, h.region_id, h.center_latitude, h.center_longitude,
           r.name_ar AS reg_ar, r.name_en AS reg_en, c.country_id, c.name_ar AS ctr_ar, c.name_en AS ctr_en
      INTO v_hodeidah_hub
    FROM administration.logistics_hubs h
    JOIN administration.regions r ON r.region_id = h.region_id
    JOIN administration.countries c ON c.country_id = r.country_id
    WHERE h.hub_id = '01a28614-ffbc-7e0c-a2f9-0ffefc47d411'::uuid;

    SELECT h.hub_id, h.name_ar, h.name_en, h.hub_kind, h.region_id, h.center_latitude, h.center_longitude,
           r.name_ar AS reg_ar, r.name_en AS reg_en, c.country_id, c.name_ar AS ctr_ar, c.name_en AS ctr_en
      INTO v_wadiah_hub
    FROM administration.logistics_hubs h
    JOIN administration.regions r ON r.region_id = h.region_id
    JOIN administration.countries c ON c.country_id = r.country_id
    WHERE h.hub_id = '01a28615-0087-7a0e-b52b-cbf5560165e1'::uuid;

    -- =========================================================================
    -- 1. HML-DEMO-017: Full Refrigerated Dairy Load (OpenBidding, YER)
    --    Temp Control (Continuous 2-6 C), PRE_COOLING + LIFTGATE, FOOD_DAIRY,
    --    dimensions/volume/non-stackable, 2 CargoPhotos in snapshotPayload
    -- =========================================================================
    IF NOT EXISTS (SELECT 1 FROM transport_requests.loads WHERE load_id = '30000000-0000-0000-0000-000000000017'::uuid) THEN
        v_dist_17 := round((ST_Distance(
            ST_SetSRID(ST_MakePoint(v_sanaa.center_longitude::double precision, v_sanaa.center_latitude::double precision), 4326)::geography,
            ST_SetSRID(ST_MakePoint(v_aden.center_longitude::double precision, v_aden.center_latitude::double precision), 4326)::geography
        ) / 1000.0)::numeric, 2);

        v_orig_17 := jsonb_build_object(
            'locationType', 'Pickup', 'sequenceOrder', 1,
            'countryId', v_sanaa.country_id, 'countryNameAr', v_sanaa.ctr_ar, 'countryNameEn', v_sanaa.ctr_en,
            'regionId', v_sanaa.region_id, 'regionNameAr', v_sanaa.reg_ar, 'regionNameEn', v_sanaa.reg_en,
            'cityId', v_sanaa.city_id, 'cityNameAr', v_sanaa.name_ar, 'cityNameEn', v_sanaa.name_en,
            'publicDisplayNameAr', v_sanaa.name_ar, 'publicDisplayNameEn', v_sanaa.name_en
        );
        v_dest_17 := jsonb_build_object(
            'locationType', 'Dropoff', 'sequenceOrder', 2,
            'countryId', v_aden.country_id, 'countryNameAr', v_aden.ctr_ar, 'countryNameEn', v_aden.ctr_en,
            'regionId', v_aden.region_id, 'regionNameAr', v_aden.reg_ar, 'regionNameEn', v_aden.reg_en,
            'cityId', v_aden.city_id, 'cityNameAr', v_aden.name_ar, 'cityNameEn', v_aden.name_en,
            'publicDisplayNameAr', v_aden.name_ar, 'publicDisplayNameEn', v_aden.name_en
        );

        INSERT INTO transport_requests.loads (
            load_id, public_load_number, owner_account_id, load_source, booking_model,
            load_status, draft_version, first_published_at_utc,
            primary_cargo_category_id, weight_input_mode, entered_weight_value,
            preferred_weight_unit_id, estimated_total_weight_kg, estimated_total_volume_cbm,
            pickup_window_start_utc, pickup_window_end_utc, delivery_deadline_utc,
            estimated_distance_km, truck_type_selection_mode, truck_type_id,
            body_type_id, trailer_type_id,
            required_temp_min_c, required_temp_max_c, temp_control_mode,
            requires_special_permit, is_negotiable, freight_price_amount, load_currency,
            handling_instructions, created_at_utc, updated_at_utc
        ) VALUES (
            '30000000-0000-0000-0000-000000000017'::uuid, 'HML-DEMO-017', v_shipper_id, 'ShipperLoad', 'Spot',
            'Published', 1, now() - interval '6 hours',
            '50000000-0000-0000-0000-000000000001'::uuid, 'EstimatedTotalWeightAllowed', 14400.00,
            v_kg_unit_id, 14400.00, 36.0,
            now() + interval '3 days', now() + interval '3 days 10 hours', now() + interval '5 days',
            v_dist_17, 'Standard', '60000000-0000-0000-0000-000000000004'::uuid,
            '61000000-0000-0000-0000-000000000003'::uuid, '62000000-0000-0000-0000-000000000004'::uuid,
            2.0, 6.0, 'Continuous',
            false, true, 495000.00, 'YER',
            'تبريد مستمر بين 2 و6 درجات مئوية منذ الوصول وحتى التفريغ — يُمنع فتح الباب دون حضور المستلم',
            now() - interval '8 hours', now() - interval '6 hours'
        );

        v_loc_o := gen_random_uuid();
        v_loc_d := gen_random_uuid();
        INSERT INTO transport_requests.load_locations (
            load_location_id, load_id, location_type, sequence_order,
            region_id, city_id, latitude, longitude, location_point, coordinate_precision,
            window_start_utc, window_end_utc, contact_name, contact_phone
        ) VALUES
        (v_loc_o, '30000000-0000-0000-0000-000000000017'::uuid, 'Pickup', 1,
         v_sanaa.region_id, v_sanaa.city_id, v_sanaa.center_latitude, v_sanaa.center_longitude,
         ST_SetSRID(ST_MakePoint(v_sanaa.center_longitude::double precision, v_sanaa.center_latitude::double precision), 4326)::geography,
         'CityCenterApprox', now() + interval '3 days', now() + interval '3 days 10 hours', 'مشرف التبريد (سري)', '+967771000117'),
        (v_loc_d, '30000000-0000-0000-0000-000000000017'::uuid, 'Dropoff', 2,
         v_aden.region_id, v_aden.city_id, v_aden.center_latitude, v_aden.center_longitude,
         ST_SetSRID(ST_MakePoint(v_aden.center_longitude::double precision, v_aden.center_latitude::double precision), 4326)::geography,
         'CityCenterApprox', now() + interval '4 days 12 hours', now() + interval '5 days', 'مستلم المخزن المركزي (سري)', '+967772000117');

        INSERT INTO transport_requests.load_handling_requirements (load_id, requirement_id, is_mandatory)
        VALUES
            ('30000000-0000-0000-0000-000000000017'::uuid, '64000000-0000-0000-0000-000000000004'::uuid, true), -- PRE_COOLING
            ('30000000-0000-0000-0000-000000000017'::uuid, '64000000-0000-0000-0000-000000000003'::uuid, false) -- LIFTGATE
        ON CONFLICT DO NOTHING;

        INSERT INTO transport_requests.load_items (
            load_item_id, load_id, item_order, pickup_location_id, dropoff_location_id,
            cargo_item_type_id, item_description, quantity, packaging_unit_id,
            unit_weight_kg, total_item_weight_kg, length_cm, width_cm, height_cm, unit_volume_cbm,
            is_stackable, notes
        ) VALUES (
            gen_random_uuid(), '30000000-0000-0000-0000-000000000017'::uuid, 1, v_loc_o, v_loc_d,
            '55000000-0000-0000-0000-000000000007'::uuid, 'طبليات ألبان وأجبان طازجة (سلسلة تبريد)', 24, '52000000-0000-0000-0000-000000000004'::uuid,
            600.000, 14400.00, 120.00, 100.00, 125.00, 1.5000,
            false, 'غير قابل للتكديس — يُرجى إرفاق قراءة حرارة الصندوق قبل التحميل'
        );

        INSERT INTO marketplace.load_publishing_cycles (
            publishing_cycle_id, load_id, owner_account_id, published_by_actor_user_id,
            cycle_number, cycle_version, cycle_status, pricing_mode, audience,
            distribution_scope, current_distribution_phase,
            settings_version_snapshot, owner_commission_rate_snapshot, provider_commission_rate_snapshot,
            original_bidding_deadline_utc, bidding_deadline_utc, bidding_extension_count, published_at_utc
        ) VALUES (
            '31000000-0000-0000-0000-000000000017'::uuid, '30000000-0000-0000-0000-000000000017'::uuid, v_shipper_id, v_shipper_id,
            1, 1, 'Published', 'OpenBidding', 'AllProviders', 'OpenMarketplaceOnly', 'OpenMarketplace',
            1, 0.0300, 0.0200,
            now() + interval '6 days', now() + interval '6 days', 0, now() - interval '6 hours'
        );

        INSERT INTO marketplace.load_publishing_snapshots (
            publishing_cycle_id, load_id, public_load_number, load_source, booking_model,
            primary_cargo_category_id, estimated_total_weight_kg, estimated_total_volume_cbm,
            truck_type_selection_mode, truck_type_id, body_type_id, trailer_type_id,
            required_temp_min_c, required_temp_max_c, temp_control_mode,
            requires_special_permit, freight_price_amount, load_currency,
            origin_region_id, origin_city_id, origin_search_point,
            destination_region_id, destination_city_id,
            stop_count, pickup_window_start_utc, pickup_window_end_utc, delivery_deadline_utc,
            estimated_distance_km, snapshot_payload, created_at_utc
        ) VALUES (
            '31000000-0000-0000-0000-000000000017'::uuid, '30000000-0000-0000-0000-000000000017'::uuid, 'HML-DEMO-017', 'ShipperLoad', 'Spot',
            '50000000-0000-0000-0000-000000000001'::uuid, 14400.00, 36.0,
            'Standard', '60000000-0000-0000-0000-000000000004'::uuid, '61000000-0000-0000-0000-000000000003'::uuid, '62000000-0000-0000-0000-000000000004'::uuid,
            2.0, 6.0, 'Continuous',
            false, 495000.00, 'YER',
            v_sanaa.region_id, v_sanaa.city_id,
            ST_SetSRID(ST_MakePoint(v_sanaa.center_longitude::double precision, v_sanaa.center_latitude::double precision), 4326)::geography,
            v_aden.region_id, v_aden.city_id,
            2, now() + interval '3 days', now() + interval '3 days 10 hours', now() + interval '5 days',
            v_dist_17,
            jsonb_build_object(
                'version', 1, 'publishedAtUtc', (now() - interval '6 hours')::text,
                'origin', v_orig_17, 'destination', v_dest_17, 'stops', jsonb_build_array(v_orig_17, v_dest_17),
                'items', jsonb_build_array(jsonb_build_object(
                    'itemOrder', 1, 'itemDescription', 'طبليات ألبان وأجبان طازجة (سلسلة تبريد)',
                    'quantity', 24, 'packagingUnitCode', 'PALLET', 'unitWeightKg', 600.0,
                    'totalItemWeightKg', 14400.0, 'unitVolumeCbm', 1.5, 'isStackable', false,
                    'cargoItemTypeId', '55000000-0000-0000-0000-000000000007',
                    'cargoItemTypeCode', 'FOOD_DAIRY', 'cargoItemTypeNameAr', 'منتجات الألبان',
                    'cargoItemTypeNameEn', 'Dairy Products', 'hsCodePrefix', '0401',
                    'requiresSpecialHandlingNotice', true
                )),
                'cargoPhotos', jsonb_build_array(
                    jsonb_build_object('attachmentId', '36000000-0000-0000-0000-000000000001', 'displayOrder', 1, 'mimeType', 'image/png'),
                    jsonb_build_object('attachmentId', '36000000-0000-0000-0000-000000000002', 'displayOrder', 2, 'mimeType', 'image/png')
                ),
                'handlingRequirements', jsonb_build_array(
                    jsonb_build_object('requirementId', '64000000-0000-0000-0000-000000000004', 'code', 'PRE_COOLING', 'nameAr', 'تبريد مسبق قبل الوصول', 'nameEn', 'Pre-Cooling Required', 'isMandatory', true),
                    jsonb_build_object('requirementId', '64000000-0000-0000-0000-000000000003', 'code', 'LIFTGATE', 'nameAr', 'بوابة هيدروليكية خلفية', 'nameEn', 'Hydraulic Liftgate', 'isMandatory', false)
                )
            ),
            now() - interval '6 hours'
        );

        INSERT INTO marketplace.load_public_search_index (
            publishing_cycle_id, public_origin_search_point, public_origin_anchor_source,
            public_destination_anchor_source, public_estimated_distance_km, created_at_utc
        ) VALUES (
            '31000000-0000-0000-0000-000000000017'::uuid,
            ST_SetSRID(ST_MakePoint(v_sanaa.center_longitude::double precision, v_sanaa.center_latitude::double precision), 4326)::geography,
            'VerifiedCity', 'VerifiedCity', v_dist_17, now() - interval '6 hours'
        ) ON CONFLICT DO NOTHING;
    END IF;

    -- =========================================================================
    -- 2. HML-DEMO-018: Restricted/Hazardous Industrial Load (OpenBidding, SAR)
    --    Special Permit + HSE_PPE_KIT + STRAPS_CHAINS + CargoPhoto (Disclosure!)
    -- =========================================================================
    IF NOT EXISTS (SELECT 1 FROM transport_requests.loads WHERE load_id = '30000000-0000-0000-0000-000000000018'::uuid) THEN
        v_dist_18 := round((ST_Distance(
            ST_SetSRID(ST_MakePoint(v_wadiah_hub.center_longitude::double precision, v_wadiah_hub.center_latitude::double precision), 4326)::geography,
            ST_SetSRID(ST_MakePoint(v_sanaa.center_longitude::double precision, v_sanaa.center_latitude::double precision), 4326)::geography
        ) / 1000.0)::numeric, 2);

        v_orig_18 := jsonb_build_object(
            'locationType', 'Pickup', 'sequenceOrder', 1,
            'countryId', v_wadiah_hub.country_id, 'countryNameAr', v_wadiah_hub.ctr_ar, 'countryNameEn', v_wadiah_hub.ctr_en,
            'regionId', v_wadiah_hub.region_id, 'regionNameAr', v_wadiah_hub.reg_ar, 'regionNameEn', v_wadiah_hub.reg_en,
            'logisticsHubId', v_wadiah_hub.hub_id, 'hubKind', v_wadiah_hub.hub_kind,
            'hubNameAr', v_wadiah_hub.name_ar, 'hubNameEn', v_wadiah_hub.name_en,
            'publicDisplayNameAr', v_wadiah_hub.name_ar, 'publicDisplayNameEn', v_wadiah_hub.name_en
        );
        v_dest_18 := jsonb_build_object(
            'locationType', 'Dropoff', 'sequenceOrder', 2,
            'countryId', v_sanaa.country_id, 'countryNameAr', v_sanaa.ctr_ar, 'countryNameEn', v_sanaa.ctr_en,
            'regionId', v_sanaa.region_id, 'regionNameAr', v_sanaa.reg_ar, 'regionNameEn', v_sanaa.reg_en,
            'cityId', v_sanaa.city_id, 'cityNameAr', v_sanaa.name_ar, 'cityNameEn', v_sanaa.name_en,
            'publicDisplayNameAr', v_sanaa.name_ar, 'publicDisplayNameEn', v_sanaa.name_en
        );

        INSERT INTO transport_requests.loads (
            load_id, public_load_number, owner_account_id, load_source, booking_model,
            load_status, draft_version, first_published_at_utc,
            primary_cargo_category_id, weight_input_mode, entered_weight_value,
            preferred_weight_unit_id, estimated_total_weight_kg, estimated_total_volume_cbm,
            pickup_window_start_utc, pickup_window_end_utc, delivery_deadline_utc,
            estimated_distance_km, truck_type_selection_mode, truck_type_id,
            body_type_id, trailer_type_id, requires_special_permit,
            is_negotiable, freight_price_amount, load_currency,
            handling_instructions, created_at_utc, updated_at_utc
        ) VALUES (
            '30000000-0000-0000-0000-000000000018'::uuid, 'HML-DEMO-018', v_shipper_id, 'ShipperLoad', 'Spot',
            'Published', 1, now() - interval '5 hours',
            '50000000-0000-0000-0000-000000000005'::uuid, 'EstimatedTotalWeightAllowed', 16000.00,
            v_kg_unit_id, 16000.00, 22.0,
            now() + interval '4 days', now() + interval '4 days 12 hours', now() + interval '7 days',
            v_dist_18, 'Standard', '60000000-0000-0000-0000-000000000004'::uuid,
            '61000000-0000-0000-0000-000000000001'::uuid, '62000000-0000-0000-0000-000000000001'::uuid, true,
            true, 8400.00, 'SAR',
            'مواد صناعية مقيدة — يلزم معدات سلامة شخصية وتصريح نقل ساري قبل دخول المنفذ',
            now() - interval '7 hours', now() - interval '5 hours'
        );

        v_loc_o := gen_random_uuid();
        v_loc_d := gen_random_uuid();
        INSERT INTO transport_requests.load_locations (
            load_location_id, load_id, location_type, sequence_order,
            region_id, city_id, logistics_hub_id, latitude, longitude, location_point, coordinate_precision,
            window_start_utc, window_end_utc, contact_name, contact_phone
        ) VALUES
        (v_loc_o, '30000000-0000-0000-0000-000000000018'::uuid, 'Pickup', 1,
         v_wadiah_hub.region_id, NULL, v_wadiah_hub.hub_id, v_wadiah_hub.center_latitude, v_wadiah_hub.center_longitude,
         ST_SetSRID(ST_MakePoint(v_wadiah_hub.center_longitude::double precision, v_wadiah_hub.center_latitude::double precision), 4326)::geography,
         'CityCenterApprox', now() + interval '4 days', now() + interval '4 days 12 hours', 'مخلص جمركي (سري)', '+967771000118'),
        (v_loc_d, '30000000-0000-0000-0000-000000000018'::uuid, 'Dropoff', 2,
         v_sanaa.region_id, v_sanaa.city_id, NULL, v_sanaa.center_latitude, v_sanaa.center_longitude,
         ST_SetSRID(ST_MakePoint(v_sanaa.center_longitude::double precision, v_sanaa.center_latitude::double precision), 4326)::geography,
         'CityCenterApprox', now() + interval '6 days', now() + interval '7 days', 'مهندس السلامة (سري)', '+967772000118');

        INSERT INTO transport_requests.load_handling_requirements (load_id, requirement_id, is_mandatory)
        VALUES
            ('30000000-0000-0000-0000-000000000018'::uuid, '64000000-0000-0000-0000-000000000005'::uuid, true), -- HSE_PPE_KIT
            ('30000000-0000-0000-0000-000000000018'::uuid, '64000000-0000-0000-0000-000000000002'::uuid, true)  -- STRAPS_CHAINS
        ON CONFLICT DO NOTHING;

        INSERT INTO transport_requests.load_items (
            load_item_id, load_id, item_order, pickup_location_id, dropoff_location_id,
            item_description, quantity, packaging_unit_id,
            unit_weight_kg, total_item_weight_kg, length_cm, width_cm, height_cm, unit_volume_cbm,
            is_stackable, notes
        ) VALUES (
            gen_random_uuid(), '30000000-0000-0000-0000-000000000018'::uuid, 1, v_loc_o, v_loc_d,
            'براميل مذيبات صناعية محكمة الإغلاق (تصنيف خطورة)', 80, '52000000-0000-0000-0000-000000000006'::uuid,
            200.000, 16000.00, 58.00, 58.00, 88.00, 0.2750,
            false, 'تُثبّت البراميل عمودياً مع إبعادها عن مصادر الحرارة'
        );

        INSERT INTO marketplace.load_publishing_cycles (
            publishing_cycle_id, load_id, owner_account_id, published_by_actor_user_id,
            cycle_number, cycle_version, cycle_status, pricing_mode, audience,
            distribution_scope, current_distribution_phase,
            settings_version_snapshot, owner_commission_rate_snapshot, provider_commission_rate_snapshot,
            original_bidding_deadline_utc, bidding_deadline_utc, bidding_extension_count, published_at_utc
        ) VALUES (
            '31000000-0000-0000-0000-000000000018'::uuid, '30000000-0000-0000-0000-000000000018'::uuid, v_shipper_id, v_shipper_id,
            1, 1, 'Published', 'OpenBidding', 'AllProviders', 'OpenMarketplaceOnly', 'OpenMarketplace',
            1, 0.0300, 0.0200,
            now() + interval '7 days', now() + interval '7 days', 0, now() - interval '5 hours'
        );

        INSERT INTO marketplace.load_publishing_snapshots (
            publishing_cycle_id, load_id, public_load_number, load_source, booking_model,
            primary_cargo_category_id, estimated_total_weight_kg, estimated_total_volume_cbm,
            truck_type_selection_mode, truck_type_id, body_type_id, trailer_type_id,
            requires_special_permit, freight_price_amount, load_currency,
            origin_region_id, origin_logistics_hub_id, origin_search_point,
            destination_region_id, destination_city_id,
            stop_count, pickup_window_start_utc, pickup_window_end_utc, delivery_deadline_utc,
            estimated_distance_km, snapshot_payload, created_at_utc
        ) VALUES (
            '31000000-0000-0000-0000-000000000018'::uuid, '30000000-0000-0000-0000-000000000018'::uuid, 'HML-DEMO-018', 'ShipperLoad', 'Spot',
            '50000000-0000-0000-0000-000000000005'::uuid, 16000.00, 22.0,
            'Standard', '60000000-0000-0000-0000-000000000004'::uuid, '61000000-0000-0000-0000-000000000001'::uuid, '62000000-0000-0000-0000-000000000001'::uuid,
            true, 8400.00, 'SAR',
            v_wadiah_hub.region_id, v_wadiah_hub.hub_id,
            ST_SetSRID(ST_MakePoint(v_wadiah_hub.center_longitude::double precision, v_wadiah_hub.center_latitude::double precision), 4326)::geography,
            v_sanaa.region_id, v_sanaa.city_id,
            2, now() + interval '4 days', now() + interval '4 days 12 hours', now() + interval '7 days',
            v_dist_18,
            jsonb_build_object(
                'version', 1, 'publishedAtUtc', (now() - interval '5 hours')::text,
                'origin', v_orig_18, 'destination', v_dest_18, 'stops', jsonb_build_array(v_orig_18, v_dest_18),
                'items', jsonb_build_array(jsonb_build_object(
                    'itemOrder', 1, 'itemDescription', 'براميل مذيبات صناعية محكمة الإغلاق (تصنيف خطورة)',
                    'quantity', 80, 'packagingUnitCode', 'BARREL', 'unitWeightKg', 200.0,
                    'totalItemWeightKg', 16000.0, 'unitVolumeCbm', 0.275, 'isStackable', false,
                    'requiresSpecialHandlingNotice', true
                )),
                'cargoPhotos', jsonb_build_array(
                    jsonb_build_object('attachmentId', '36000000-0000-0000-0000-000000000003', 'displayOrder', 1, 'mimeType', 'image/png')
                ),
                'handlingRequirements', jsonb_build_array(
                    jsonb_build_object('requirementId', '64000000-0000-0000-0000-000000000005', 'code', 'HSE_PPE_KIT', 'nameAr', 'معدات سلامة لدخول المصانع (HSE)', 'nameEn', 'HSE Safety PPE Kit', 'isMandatory', true),
                    jsonb_build_object('requirementId', '64000000-0000-0000-0000-000000000002', 'code', 'STRAPS_CHAINS', 'nameAr', 'أحزمة وسلاسل تثبيت', 'nameEn', 'Straps & Chains', 'isMandatory', true)
                )
            ),
            now() - interval '5 hours'
        );

        INSERT INTO marketplace.load_public_search_index (
            publishing_cycle_id, public_origin_search_point, public_origin_anchor_source,
            public_destination_anchor_source, public_estimated_distance_km, created_at_utc
        ) VALUES (
            '31000000-0000-0000-0000-000000000018'::uuid,
            ST_SetSRID(ST_MakePoint(v_wadiah_hub.center_longitude::double precision, v_wadiah_hub.center_latitude::double precision), 4326)::geography,
            'VerifiedLogisticsHub', 'VerifiedCity', v_dist_18, now() - interval '5 hours'
        ) ON CONFLICT DO NOTHING;
    END IF;

    -- =========================================================================
    -- 3. HML-DEMO-019: Multi-Item Construction Load (FixedPriceInstantBook, USD)
    --    2 items (Rebar + Pipes), ESCORT + CRANE + TARPING, ExactPin private gate
    -- =========================================================================
    IF NOT EXISTS (SELECT 1 FROM transport_requests.loads WHERE load_id = '30000000-0000-0000-0000-000000000019'::uuid) THEN
        v_dist_19 := round((ST_Distance(
            ST_SetSRID(ST_MakePoint(v_hodeidah_hub.center_longitude::double precision, v_hodeidah_hub.center_latitude::double precision), 4326)::geography,
            ST_SetSRID(ST_MakePoint(v_mukalla.center_longitude::double precision, v_mukalla.center_latitude::double precision), 4326)::geography
        ) / 1000.0)::numeric, 2);

        v_orig_19 := jsonb_build_object(
            'locationType', 'Pickup', 'sequenceOrder', 1,
            'countryId', v_hodeidah_hub.country_id, 'countryNameAr', v_hodeidah_hub.ctr_ar, 'countryNameEn', v_hodeidah_hub.ctr_en,
            'regionId', v_hodeidah_hub.region_id, 'regionNameAr', v_hodeidah_hub.reg_ar, 'regionNameEn', v_hodeidah_hub.reg_en,
            'logisticsHubId', v_hodeidah_hub.hub_id, 'hubKind', v_hodeidah_hub.hub_kind,
            'hubNameAr', v_hodeidah_hub.name_ar, 'hubNameEn', v_hodeidah_hub.name_en,
            'publicDisplayNameAr', v_hodeidah_hub.name_ar, 'publicDisplayNameEn', v_hodeidah_hub.name_en
        );
        v_dest_19 := jsonb_build_object(
            'locationType', 'Dropoff', 'sequenceOrder', 2,
            'countryId', v_mukalla.country_id, 'countryNameAr', v_mukalla.ctr_ar, 'countryNameEn', v_mukalla.ctr_en,
            'regionId', v_mukalla.region_id, 'regionNameAr', v_mukalla.reg_ar, 'regionNameEn', v_mukalla.reg_en,
            'cityId', v_mukalla.city_id, 'cityNameAr', v_mukalla.name_ar, 'cityNameEn', v_mukalla.name_en,
            'publicDisplayNameAr', v_mukalla.name_ar, 'publicDisplayNameEn', v_mukalla.name_en
        );

        INSERT INTO transport_requests.loads (
            load_id, public_load_number, owner_account_id, load_source, booking_model,
            load_status, draft_version, first_published_at_utc,
            primary_cargo_category_id, weight_input_mode, entered_weight_value,
            preferred_weight_unit_id, estimated_total_weight_kg, estimated_total_volume_cbm,
            pickup_window_start_utc, pickup_window_end_utc, delivery_deadline_utc,
            estimated_distance_km, truck_type_selection_mode, truck_type_id,
            body_type_id, trailer_type_id, requires_special_permit,
            is_negotiable, freight_price_amount, load_currency,
            handling_instructions, created_at_utc, updated_at_utc
        ) VALUES (
            '30000000-0000-0000-0000-000000000019'::uuid, 'HML-DEMO-019', v_shipper_id, 'ShipperLoad', 'Spot',
            'Published', 1, now() - interval '3 hours',
            '50000000-0000-0000-0000-000000000002'::uuid, 'EstimatedTotalWeightAllowed', 26500.00,
            v_kg_unit_id, 26500.00, 34.0,
            now() + interval '5 days', now() + interval '5 days 12 hours', now() + interval '8 days',
            v_dist_19, 'Standard', '60000000-0000-0000-0000-000000000004'::uuid,
            '61000000-0000-0000-0000-000000000001'::uuid, '62000000-0000-0000-0000-000000000001'::uuid, false,
            false, 1850.00, 'USD',
            'شحنة متعددة الأصناف: حديد تسليح بطول 12م ومواسير صناعية — يلزم رافعة تفريغ وسيارة مرافقة عند المنحدرات',
            now() - interval '4 hours', now() - interval '3 hours'
        );

        v_loc_o := gen_random_uuid();
        v_loc_d := gen_random_uuid();
        INSERT INTO transport_requests.load_locations (
            load_location_id, load_id, location_type, sequence_order,
            region_id, city_id, logistics_hub_id, latitude, longitude, location_point, coordinate_precision,
            facility_name, address_line, window_start_utc, window_end_utc, contact_name, contact_phone
        ) VALUES
        (v_loc_o, '30000000-0000-0000-0000-000000000019'::uuid, 'Pickup', 1,
         v_hodeidah_hub.region_id, NULL, v_hodeidah_hub.hub_id, v_hodeidah_hub.center_latitude, v_hodeidah_hub.center_longitude,
         ST_SetSRID(ST_MakePoint(v_hodeidah_hub.center_longitude::double precision, v_hodeidah_hub.center_latitude::double precision), 4326)::geography,
         'CityCenterApprox', NULL, NULL, now() + interval '5 days', now() + interval '5 days 12 hours', 'مندوب الميناء (سري)', '+967771000119'),
        (v_loc_d, '30000000-0000-0000-0000-000000000019'::uuid, 'Dropoff', 2,
         v_mukalla.region_id, v_mukalla.city_id, NULL, 14.549500, 49.131200,
         ST_SetSRID(ST_MakePoint(49.131200, 14.549500), 4326)::geography,
         'ExactPin', 'مشروع توسعة الساحل — بوابة المواد (سري)', 'المنطقة الشرقية — مدخل رقم 2، المكلا',
         now() + interval '7 days 12 hours', now() + interval '8 days', 'مدير الموقع (سري)', '+967772000119');

        INSERT INTO transport_requests.load_handling_requirements (load_id, requirement_id, is_mandatory)
        VALUES
            ('30000000-0000-0000-0000-000000000019'::uuid, '64000000-0000-0000-0000-000000000006'::uuid, true),  -- CRANE_LOADER
            ('30000000-0000-0000-0000-000000000019'::uuid, '64000000-0000-0000-0000-000000000007'::uuid, false), -- ESCORT_VEHICLE
            ('30000000-0000-0000-0000-000000000019'::uuid, '64000000-0000-0000-0000-000000000001'::uuid, false)  -- TARPING
        ON CONFLICT DO NOTHING;

        INSERT INTO transport_requests.load_items (
            load_item_id, load_id, item_order, pickup_location_id, dropoff_location_id,
            cargo_item_type_id, item_description, quantity, packaging_unit_id,
            unit_weight_kg, total_item_weight_kg, length_cm, width_cm, height_cm, unit_volume_cbm,
            is_stackable, notes
        ) VALUES
        (gen_random_uuid(), '30000000-0000-0000-0000-000000000019'::uuid, 1, v_loc_o, v_loc_d,
         '55000000-0000-0000-0000-000000000025'::uuid, 'حزم حديد تسليح بطول 12 متراً', 10, '52000000-0000-0000-0000-000000000005'::uuid,
         2000.000, 20000.00, 1200.00, 40.00, 40.00, 1.9200,
         true, 'يُلزم التثبيت بسلاسل معدنية ثقيلة'),
        (gen_random_uuid(), '30000000-0000-0000-0000-000000000019'::uuid, 2, v_loc_o, v_loc_d,
         '55000000-0000-0000-0000-000000000033'::uuid, 'مواسير حديد وضغط عالٍ', 13, '52000000-0000-0000-0000-000000000005'::uuid,
         500.000, 6500.00, 600.00, 50.00, 50.00, 1.1500,
         false, 'فوق حزم التسليح بعد وضع فواصل خشبية');

        INSERT INTO marketplace.load_publishing_cycles (
            publishing_cycle_id, load_id, owner_account_id, published_by_actor_user_id,
            cycle_number, cycle_version, cycle_status, pricing_mode, audience,
            distribution_scope, current_distribution_phase,
            settings_version_snapshot, owner_commission_rate_snapshot, provider_commission_rate_snapshot,
            original_bidding_deadline_utc, bidding_deadline_utc, bidding_extension_count, published_at_utc
        ) VALUES (
            '31000000-0000-0000-0000-000000000019'::uuid, '30000000-0000-0000-0000-000000000019'::uuid, v_shipper_id, v_shipper_id,
            1, 1, 'Published', 'FixedPriceInstantBook', 'AllProviders', 'OpenMarketplaceOnly', 'OpenMarketplace',
            1, 0.0300, 0.0200,
            NULL, NULL, 0, now() - interval '3 hours'
        );

        INSERT INTO marketplace.load_publishing_snapshots (
            publishing_cycle_id, load_id, public_load_number, load_source, booking_model,
            primary_cargo_category_id, estimated_total_weight_kg, estimated_total_volume_cbm,
            truck_type_selection_mode, truck_type_id, body_type_id, trailer_type_id,
            requires_special_permit, freight_price_amount, load_currency,
            origin_region_id, origin_logistics_hub_id, origin_search_point,
            destination_region_id, destination_city_id,
            stop_count, pickup_window_start_utc, pickup_window_end_utc, delivery_deadline_utc,
            estimated_distance_km, snapshot_payload, created_at_utc
        ) VALUES (
            '31000000-0000-0000-0000-000000000019'::uuid, '30000000-0000-0000-0000-000000000019'::uuid, 'HML-DEMO-019', 'ShipperLoad', 'Spot',
            '50000000-0000-0000-0000-000000000002'::uuid, 26500.00, 34.0,
            'Standard', '60000000-0000-0000-0000-000000000004'::uuid, '61000000-0000-0000-0000-000000000001'::uuid, '62000000-0000-0000-0000-000000000001'::uuid,
            false, 1850.00, 'USD',
            v_hodeidah_hub.region_id, v_hodeidah_hub.hub_id,
            ST_SetSRID(ST_MakePoint(v_hodeidah_hub.center_longitude::double precision, v_hodeidah_hub.center_latitude::double precision), 4326)::geography,
            v_mukalla.region_id, v_mukalla.city_id,
            2, now() + interval '5 days', now() + interval '5 days 12 hours', now() + interval '8 days',
            v_dist_19,
            jsonb_build_object(
                'version', 1, 'publishedAtUtc', (now() - interval '3 hours')::text,
                'origin', v_orig_19, 'destination', v_dest_19, 'stops', jsonb_build_array(v_orig_19, v_dest_19),
                'items', jsonb_build_array(
                    jsonb_build_object(
                        'itemOrder', 1, 'itemDescription', 'حزم حديد تسليح بطول 12 متراً',
                        'quantity', 10, 'packagingUnitCode', 'BUNDLE', 'unitWeightKg', 2000.0,
                        'totalItemWeightKg', 20000.0, 'unitVolumeCbm', 1.92, 'isStackable', true,
                        'cargoItemTypeId', '55000000-0000-0000-0000-000000000025',
                        'cargoItemTypeCode', 'CONST_STEEL_REBAR', 'cargoItemTypeNameAr', 'الحديد وحديد التسليح',
                        'cargoItemTypeNameEn', 'Steel & Rebar', 'hsCodePrefix', '7214',
                        'requiresSpecialHandlingNotice', true
                    ),
                    jsonb_build_object(
                        'itemOrder', 2, 'itemDescription', 'مواسير حديد وضغط عالٍ',
                        'quantity', 13, 'packagingUnitCode', 'BUNDLE', 'unitWeightKg', 500.0,
                        'totalItemWeightKg', 6500.0, 'unitVolumeCbm', 1.15, 'isStackable', false,
                        'cargoItemTypeId', '55000000-0000-0000-0000-000000000033',
                        'cargoItemTypeCode', 'CONST_PIPES', 'cargoItemTypeNameAr', 'الأنابيب والمواسير',
                        'cargoItemTypeNameEn', 'Pipes & Conduits', 'hsCodePrefix', '3917',
                        'requiresSpecialHandlingNotice', false
                    )
                ),
                'cargoPhotos', jsonb_build_array(
                    jsonb_build_object('attachmentId', '36000000-0000-0000-0000-000000000004', 'displayOrder', 1, 'mimeType', 'image/png')
                ),
                'handlingRequirements', jsonb_build_array(
                    jsonb_build_object('requirementId', '64000000-0000-0000-0000-000000000006', 'code', 'CRANE_LOADER', 'nameAr', 'ونش / رافعة تحميل على الشاحنة', 'nameEn', 'Truck-Mounted Crane', 'isMandatory', true),
                    jsonb_build_object('requirementId', '64000000-0000-0000-0000-000000000007', 'code', 'ESCORT_VEHICLE', 'nameAr', 'سيارة مرافقة للأحمال الاستثنائية', 'nameEn', 'Escort Vehicle', 'isMandatory', false),
                    jsonb_build_object('requirementId', '64000000-0000-0000-0000-000000000001', 'code', 'TARPING', 'nameAr', 'غطاء طربال ضد المطر والشمس', 'nameEn', 'Tarping Required', 'isMandatory', false)
                )
            ),
            now() - interval '3 hours'
        );

        INSERT INTO marketplace.load_public_search_index (
            publishing_cycle_id, public_origin_search_point, public_origin_anchor_source,
            public_destination_anchor_source, public_estimated_distance_km, created_at_utc
        ) VALUES (
            '31000000-0000-0000-0000-000000000019'::uuid,
            ST_SetSRID(ST_MakePoint(v_hodeidah_hub.center_longitude::double precision, v_hodeidah_hub.center_latitude::double precision), 4326)::geography,
            'VerifiedLogisticsHub', 'VerifiedCity', v_dist_19, now() - interval '3 hours'
        ) ON CONFLICT DO NOTHING;
    END IF;

    -- =========================================================================
    -- 4. Two Drafts in ShipperWeb /loads/drafts (1 Simple + 1 Rich)
    -- =========================================================================
    IF NOT EXISTS (SELECT 1 FROM transport_requests.loads WHERE load_id = '30000000-0000-0000-0000-000000000021'::uuid) THEN
        INSERT INTO transport_requests.loads (
            load_id, public_load_number, owner_account_id, load_source, booking_model,
            load_status, draft_version,
            primary_cargo_category_id, weight_input_mode, entered_weight_value,
            preferred_weight_unit_id, estimated_total_weight_kg,
            pickup_window_start_utc, pickup_window_end_utc, delivery_deadline_utc,
            truck_type_selection_mode, truck_type_id, body_type_id,
            requires_special_permit, is_negotiable, freight_price_amount, load_currency,
            handling_instructions, created_at_utc, updated_at_utc
        ) VALUES (
            '30000000-0000-0000-0000-000000000021'::uuid, 'HML-DRAFT-001', v_shipper_id, 'ShipperLoad', 'Spot',
            'Draft', 1,
            '50000000-0000-0000-0000-000000000003'::uuid, 'EstimatedTotalWeightAllowed', 2500.00,
            v_kg_unit_id, 2500.00,
            now() + interval '5 days', now() + interval '5 days 8 hours', now() + interval '7 days',
            'Standard', '60000000-0000-0000-0000-000000000001'::uuid, '61000000-0000-0000-0000-000000000002'::uuid,
            false, true, 120000.00, 'YER',
            'مسودة بسيطة جاهزة للمراجعة والنشر',
            now() - interval '2 hours', now() - interval '2 hours'
        );

        v_loc_o := gen_random_uuid();
        v_loc_d := gen_random_uuid();
        INSERT INTO transport_requests.load_locations (
            load_location_id, load_id, location_type, sequence_order,
            region_id, city_id, latitude, longitude, location_point, coordinate_precision,
            window_start_utc, window_end_utc
        ) VALUES
        (v_loc_o, '30000000-0000-0000-0000-000000000021'::uuid, 'Pickup', 1,
         v_sanaa.region_id, v_sanaa.city_id, v_sanaa.center_latitude, v_sanaa.center_longitude,
         ST_SetSRID(ST_MakePoint(v_sanaa.center_longitude::double precision, v_sanaa.center_latitude::double precision), 4326)::geography,
         'CityCenterApprox', now() + interval '5 days', now() + interval '5 days 8 hours'),
        (v_loc_d, '30000000-0000-0000-0000-000000000021'::uuid, 'Dropoff', 2,
         v_taiz.region_id, v_taiz.city_id, v_taiz.center_latitude, v_taiz.center_longitude,
         ST_SetSRID(ST_MakePoint(v_taiz.center_longitude::double precision, v_taiz.center_latitude::double precision), 4326)::geography,
         'CityCenterApprox', now() + interval '6 days 12 hours', now() + interval '7 days');
    END IF;

    IF NOT EXISTS (SELECT 1 FROM transport_requests.loads WHERE load_id = '30000000-0000-0000-0000-000000000022'::uuid) THEN
        INSERT INTO transport_requests.loads (
            load_id, public_load_number, owner_account_id, load_source, booking_model,
            load_status, draft_version,
            primary_cargo_category_id, weight_input_mode, entered_weight_value,
            preferred_weight_unit_id, estimated_total_weight_kg, estimated_total_volume_cbm,
            pickup_window_start_utc, pickup_window_end_utc, delivery_deadline_utc,
            truck_type_selection_mode, truck_type_id, body_type_id, trailer_type_id,
            required_temp_min_c, required_temp_max_c, temp_control_mode,
            requires_special_permit, is_negotiable, freight_price_amount, load_currency,
            handling_instructions, created_at_utc, updated_at_utc
        ) VALUES (
            '30000000-0000-0000-0000-000000000022'::uuid, 'HML-DRAFT-002', v_shipper_id, 'ShipperLoad', 'Spot',
            'Draft', 1,
            '50000000-0000-0000-0000-000000000001'::uuid, 'EstimatedTotalWeightAllowed', 9600.00,
            v_kg_unit_id, 9600.00, 24.0,
            now() + interval '6 days', now() + interval '6 days 10 hours', now() + interval '8 days',
            'Standard', '60000000-0000-0000-0000-000000000003'::uuid, '61000000-0000-0000-0000-000000000003'::uuid, NULL,
            0.0, 4.0, 'StartStop',
            false, true, 330000.00, 'YER',
            'مسودة مكتملة بكافة البيانات الاختيارية والصور والملفات لاختبار المراجعة والنشر',
            now() - interval '1 hour', now() - interval '1 hour'
        );

        v_loc_o := gen_random_uuid();
        v_loc_d := gen_random_uuid();
        INSERT INTO transport_requests.load_locations (
            load_location_id, load_id, location_type, sequence_order,
            region_id, city_id, latitude, longitude, location_point, coordinate_precision,
            window_start_utc, window_end_utc, contact_name, contact_phone
        ) VALUES
        (v_loc_o, '30000000-0000-0000-0000-000000000022'::uuid, 'Pickup', 1,
         v_aden.region_id, v_aden.city_id, v_aden.center_latitude, v_aden.center_longitude,
         ST_SetSRID(ST_MakePoint(v_aden.center_longitude::double precision, v_aden.center_latitude::double precision), 4326)::geography,
         'CityCenterApprox', now() + interval '6 days', now() + interval '6 days 10 hours', 'مسؤول المخزن البارد', '+967771000222'),
        (v_loc_d, '30000000-0000-0000-0000-000000000022'::uuid, 'Dropoff', 2,
         v_sanaa.region_id, v_sanaa.city_id, v_sanaa.center_latitude, v_sanaa.center_longitude,
         ST_SetSRID(ST_MakePoint(v_sanaa.center_longitude::double precision, v_sanaa.center_latitude::double precision), 4326)::geography,
         'CityCenterApprox', now() + interval '7 days 12 hours', now() + interval '8 days', 'مستلم فرع صنعاء', '+967772000222');

        INSERT INTO transport_requests.load_handling_requirements (load_id, requirement_id, is_mandatory)
        VALUES ('30000000-0000-0000-0000-000000000022'::uuid, '64000000-0000-0000-0000-000000000004'::uuid, true)
        ON CONFLICT DO NOTHING;

        INSERT INTO transport_requests.load_items (
            load_item_id, load_id, item_order, pickup_location_id, dropoff_location_id,
            cargo_item_type_id, item_description, quantity, packaging_unit_id,
            unit_weight_kg, total_item_weight_kg, length_cm, width_cm, height_cm, unit_volume_cbm,
            is_stackable, notes
        ) VALUES (
            gen_random_uuid(), '30000000-0000-0000-0000-000000000022'::uuid, 1, v_loc_o, v_loc_d,
            '55000000-0000-0000-0000-000000000007'::uuid, 'منتجات ألبان مبردة جاهزة للنشر', 16, '52000000-0000-0000-0000-000000000004'::uuid,
            600.000, 9600.00, 120.00, 100.00, 125.00, 1.5000,
            false, 'أبعاد الطبلية القياسية 120x100x125 سم'
        );
    END IF;
END $$;

COMMIT;
