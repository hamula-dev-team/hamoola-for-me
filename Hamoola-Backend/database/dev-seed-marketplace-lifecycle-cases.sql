-- =============================================================================
-- Hamoola Local Development Marketplace Lifecycle Cases Seeder (DEV ONLY)
--
-- Purpose:
--   Populates realistic terminal & exception lifecycle states so AdminWeb,
--   ShipperWeb, and PartnerWeb show EVERY tab and filter pill with real data:
--     - Aligns HML-DEMO-012 load_status -> EscrowFunded (matches ActiveEscrowFunded award)
--     - HML-DEMO-020: Completed (award completed + full PH01-PH09 timeline)
--     - HML-DEMO-021: Cancelled (cycle ClosedByAdmin + 1 Quarantined attachment)
--     - HML-DEMO-022: EscrowFunded + ReversalRequest (MutuallyAgreedPendingAdmin)
--     - HML-DEMO-023: EscrowFunded + ReversalRequest (EscalatedToAdminOnTimeout)
--     - HML-DEMO-024: Disputed + LoadDispute (OpenPendingAdminReview / AwardValidity)
--     - HML-DEMO-025: Disputed + LoadDispute (RecommendedForSuperAdmin / DeliveryProof)
--     - Adds 2nd BidRevisionHistory on HML-DEMO-001 pending bid (for Admin vs CONF-02 check)
--
-- Safety:
--   - 100% idempotent (deterministic UUIDs + NOT EXISTS / ON CONFLICT DO NOTHING).
--   - Zero unbalanced ledger entries (never fabricates finance.ledger_commits).
--   - Zero edits to Shehab-owned schemas (identity.*, transport_resources.*).
-- =============================================================================

BEGIN;

DO $$
DECLARE
    v_shipper_id uuid := '20000000-0000-0000-0000-000000000101'::uuid;
    v_partner_id uuid := '20000000-0000-0000-0000-000000000102'::uuid;
    v_admin_id   uuid := '10000000-0000-0000-0000-000000000001'::uuid;
    v_sanaa_id   uuid := '30000000-0000-0000-0000-000000000001'::uuid;
    v_aden_id    uuid := '30000000-0000-0000-0000-000000000002'::uuid;
    v_mukalla_id uuid := '30000000-0000-0000-0000-000000000003'::uuid;
    v_taiz_id    uuid := '30000000-0000-0000-0000-000000000004'::uuid;
    v_hodeidah_hub uuid := '01a28614-ffbc-7e0c-a2f9-0ffefc47d411'::uuid;
    v_food_cat   uuid;
    v_const_cat  uuid;
    v_truck_id   uuid;
    v_body_id    uuid;
    v_doc_type_id uuid;
    v_sanaa_reg  uuid;
    v_aden_reg   uuid;
    v_mukalla_reg uuid;
    v_taiz_reg   uuid;
    v_hodeidah_reg uuid;
    v_now timestamptz := now();
    v_snap jsonb;
BEGIN
    SELECT cargo_category_id INTO v_food_cat FROM administration.cargo_categories WHERE is_active ORDER BY name_en ASC LIMIT 1;
    SELECT cargo_category_id INTO v_const_cat FROM administration.cargo_categories WHERE is_active ORDER BY name_en DESC LIMIT 1;
    SELECT truck_type_id INTO v_truck_id FROM administration.truck_types WHERE is_active ORDER BY name_en ASC LIMIT 1;
    SELECT body_type_id INTO v_body_id FROM administration.body_types WHERE is_active ORDER BY name_en ASC LIMIT 1;
    SELECT document_type_id INTO v_doc_type_id FROM administration.document_types WHERE is_active LIMIT 1;

    SELECT region_id INTO v_sanaa_reg FROM administration.cities WHERE city_id = v_sanaa_id;
    SELECT region_id INTO v_aden_reg FROM administration.cities WHERE city_id = v_aden_id;
    SELECT region_id INTO v_mukalla_reg FROM administration.cities WHERE city_id = v_mukalla_id;
    SELECT region_id INTO v_taiz_reg FROM administration.cities WHERE city_id = v_taiz_id;
    SELECT region_id INTO v_hodeidah_reg FROM administration.logistics_hubs WHERE hub_id = v_hodeidah_hub;

    -- -------------------------------------------------------------------------
    -- 0. Reconcile HML-DEMO-012 status with its existing ActiveEscrowFunded award
    -- -------------------------------------------------------------------------
    UPDATE transport_requests.loads l
    SET load_status = 'EscrowFunded',
        draft_version = l.draft_version + 1,
        updated_at_utc = v_now
    WHERE l.load_id = '30000000-0000-0000-0000-000000000012'::uuid
      AND l.load_status = 'Published'
      AND EXISTS (
          SELECT 1 FROM marketplace.load_awards a
          WHERE a.load_id = l.load_id AND a.award_status = 'ActiveEscrowFunded'
      );

    INSERT INTO transport_requests.load_status_history (
        history_id, load_id, from_status, to_status, changed_by_account_id,
        changed_by_actor_user_id, actor_role, reason_code, reason_notes, occurred_at_utc
    )
    SELECT
        '36700000-0000-0000-0000-000000000012'::uuid,
        '30000000-0000-0000-0000-000000000012'::uuid,
        'Published', 'EscrowFunded', v_shipper_id, v_shipper_id, 'ShipperOwner',
        'AWARD_ESCROW_FUNDED', 'تثبيت الترسية وحجز أجرة النقل بنجاح (مواءمة بيانات الديمو)',
        v_now - interval '2 hours'
    WHERE EXISTS (SELECT 1 FROM transport_requests.loads WHERE load_id = '30000000-0000-0000-0000-000000000012'::uuid)
      AND NOT EXISTS (SELECT 1 FROM transport_requests.load_status_history WHERE history_id = '36700000-0000-0000-0000-000000000012'::uuid);

    -- -------------------------------------------------------------------------
    -- 1. Add Revision #2 on HML-DEMO-001 pending bid (only if rev #2 doesn't exist)
    -- -------------------------------------------------------------------------
    IF EXISTS (SELECT 1 FROM marketplace.bids WHERE bid_id = '32000000-0000-0000-0000-000000000001'::uuid)
       AND NOT EXISTS (
           SELECT 1 FROM marketplace.bid_revision_history
           WHERE bid_id = '32000000-0000-0000-0000-000000000001'::uuid AND revision_number = 2
       )
       AND EXISTS (
           SELECT 1 FROM marketplace.bid_revision_history
           WHERE bid_id = '32000000-0000-0000-0000-000000000001'::uuid AND revision_number = 1
       ) THEN
        UPDATE marketplace.bids
        SET offered_amount = 415000.00,
            bid_version = 3,
            is_edited = true,
            last_revised_at_utc = v_now - interval '45 minutes',
            updated_at_utc = v_now - interval '45 minutes'
        WHERE bid_id = '32000000-0000-0000-0000-000000000001'::uuid
          AND bid_version = 2
          AND bid_status = 'Pending';

        INSERT INTO marketplace.bid_revision_history (
            revision_id, bid_id, publishing_cycle_id, revision_number,
            previous_version, new_version, previous_amount, new_amount,
            changed_fields, previous_snapshot_json, new_snapshot_json,
            change_reason, revised_by_actor_user_id, revised_at_utc
        ) VALUES (
            '36600000-0000-0000-0000-000000000002'::uuid,
            '32000000-0000-0000-0000-000000000001'::uuid,
            '31000000-0000-0000-0000-000000000001'::uuid,
            2, 2, 3, 430000.00, 415000.00,
            ARRAY['offeredAmount']::text[],
            '{"offeredAmount": 430000}'::jsonb,
            '{"offeredAmount": 415000}'::jsonb,
            'عرض تنافسي محدث لتحسين فرص الترسية',
            v_partner_id,
            v_now - interval '45 minutes'
        )
        ON CONFLICT (bid_id, revision_number) DO NOTHING;
    END IF;

    -- -------------------------------------------------------------------------
    -- 2. HML-DEMO-020: Completed Load (Sanaa -> Aden, YER 320,000)
    -- -------------------------------------------------------------------------
    IF NOT EXISTS (SELECT 1 FROM transport_requests.loads WHERE load_id = '36000000-0000-0000-0000-000000000020'::uuid) THEN
        INSERT INTO transport_requests.loads (
            load_id, public_load_number, owner_account_id, load_source, booking_model,
            load_status, draft_version, shipper_reference_number, primary_cargo_category_id,
            weight_input_mode, entered_weight_value, estimated_total_weight_kg, estimated_total_volume_cbm,
            pickup_window_start_utc, pickup_window_end_utc, delivery_deadline_utc, estimated_distance_km,
            truck_type_selection_mode, truck_type_id, body_type_id, requires_special_permit,
            handling_instructions, is_negotiable, freight_price_amount, load_currency,
            first_published_at_utc, created_at_utc, updated_at_utc, is_deleted
        ) VALUES (
            '36000000-0000-0000-0000-000000000020'::uuid, 'HML-DEMO-020', v_shipper_id, 'ShipperLoad', 'Spot',
            'Completed', 6, 'PO-2026-020', v_food_cat,
            'EstimatedTotalWeightAllowed', 14000, 14000, 28.5,
            v_now - interval '6 days', v_now - interval '5 days', v_now - interval '3 days', 362.5,
            'Standard', v_truck_id, v_body_id, false,
            'تم التسليم بحالة ممتازة مع توقيع المستلم', false, 320000.00, 'YER',
            v_now - interval '7 days', v_now - interval '7 days', v_now - interval '2 days', false
        );

        INSERT INTO transport_requests.load_locations (
            load_location_id, load_id, location_type, sequence_order, region_id, city_id,
            latitude, longitude, coordinate_precision, facility_name, address_line,
            window_start_utc, window_end_utc
        ) VALUES
            ('36010000-0000-0000-0000-000000000201'::uuid, '36000000-0000-0000-0000-000000000020'::uuid, 'Pickup', 1, v_sanaa_reg, v_sanaa_id, 15.369400, 44.191000, 'CityCenterApprox', 'مستودعات حزيز التجارية', 'خط صنعاء - ذمار', v_now - interval '6 days', v_now - interval '5 days'),
            ('36010000-0000-0000-0000-000000000202'::uuid, '36000000-0000-0000-0000-000000000020'::uuid, 'Dropoff', 2, v_aden_reg, v_aden_id, 12.785500, 45.018700, 'CityCenterApprox', 'مستودع المنصورة المركزي', 'شارع التسعين', v_now - interval '4 days', v_now - interval '3 days');

        INSERT INTO transport_requests.load_status_history (
            history_id, load_id, from_status, to_status, changed_by_account_id, changed_by_actor_user_id, actor_role, reason_code, reason_notes, occurred_at_utc
        ) VALUES
            ('36700000-0000-0000-0000-000000000201'::uuid, '36000000-0000-0000-0000-000000000020'::uuid, NULL, 'Draft', v_shipper_id, v_shipper_id, 'ShipperOwner', 'DRAFT_CREATED', 'إنشاء مسودة الحمولة', v_now - interval '7 days'),
            ('36700000-0000-0000-0000-000000000202'::uuid, '36000000-0000-0000-0000-000000000020'::uuid, 'Draft', 'Published', v_shipper_id, v_shipper_id, 'ShipperOwner', 'LOAD_PUBLISHED', 'نشر الحمولة بحجز فوري', v_now - interval '6 days 20 hours'),
            ('36700000-0000-0000-0000-000000000203'::uuid, '36000000-0000-0000-0000-000000000020'::uuid, 'Published', 'EscrowFunded', v_shipper_id, v_shipper_id, 'ShipperOwner', 'AWARD_ESCROW_FUNDED', 'حجز أجرة النقل وترسية الحمولة لشريك النقل', v_now - interval '6 days 12 hours'),
            ('36700000-0000-0000-0000-000000000204'::uuid, '36000000-0000-0000-0000-000000000020'::uuid, 'EscrowFunded', 'InTransit', v_partner_id, v_partner_id, 'PartnerDispatcher', 'TRIP_STARTED', 'بدء نقل الحمولة باتجاه عدن', v_now - interval '5 days'),
            ('36700000-0000-0000-0000-000000000205'::uuid, '36000000-0000-0000-0000-000000000020'::uuid, 'InTransit', 'Completed', v_shipper_id, v_shipper_id, 'ShipperOwner', 'DELIVERY_CONFIRMED', 'تأكيد التسليم وإغلاق الرحلة بنجاح', v_now - interval '2 days');

        INSERT INTO marketplace.load_publishing_cycles (
            publishing_cycle_id, load_id, owner_account_id, published_by_actor_user_id,
            cycle_number, cycle_version, cycle_status, pricing_mode, audience,
            distribution_scope, current_distribution_phase, published_at_utc, closed_at_utc,
            created_at_utc, updated_at_utc
        ) VALUES (
            '36100000-0000-0000-0000-000000000020'::uuid, '36000000-0000-0000-0000-000000000020'::uuid, v_shipper_id, v_shipper_id,
            1, 2, 'Awarded', 'FixedPriceInstantBook', 'AllProviders',
            'OpenMarketplaceOnly', 'OpenMarketplace', v_now - interval '6 days 20 hours', v_now - interval '6 days 12 hours',
            v_now - interval '6 days 20 hours', v_now - interval '2 days'
        );

        v_snap := jsonb_build_object('origin', jsonb_build_object('cityNameAr', 'صنعاء'), 'destination', jsonb_build_object('cityNameAr', 'عدن'));
        INSERT INTO marketplace.load_publishing_snapshots (
            publishing_cycle_id, load_id, public_load_number, load_source, booking_model,
            primary_cargo_category_id, estimated_total_weight_kg, truck_type_selection_mode,
            freight_price_amount, load_currency, origin_region_id, origin_city_id,
            origin_search_point, destination_region_id, destination_city_id,
            stop_count, pickup_window_start_utc, pickup_window_end_utc, delivery_deadline_utc,
            estimated_distance_km, snapshot_payload, created_at_utc
        ) VALUES (
            '36100000-0000-0000-0000-000000000020'::uuid, '36000000-0000-0000-0000-000000000020'::uuid,
            'HML-DEMO-020', 'ShipperLoad', 'Spot', v_food_cat, 14000, 'Standard',
            320000.00, 'YER', v_sanaa_reg, v_sanaa_id,
            ST_SetSRID(ST_MakePoint(44.191000, 15.369400), 4326)::geography,
            v_aden_reg, v_aden_id, 2, v_now - interval '6 days', v_now - interval '5 days', v_now - interval '3 days',
            362.5, v_snap, v_now - interval '6 days 20 hours'
        );

        INSERT INTO marketplace.load_awards (
            award_id, load_id, publishing_cycle_id, award_source, winning_bid_id,
            owner_account_id, awarded_by_actor_user_id, winning_provider_account_id, winning_provider_type, winning_vehicle_id,
            award_status, agreed_freight_amount, load_currency, settings_version_snapshot,
            owner_commission_rate_snapshot, owner_fee_amount, total_owner_escrow_amount,
            provider_commission_rate_snapshot, estimated_provider_commission_amount, estimated_net_payout_amount,
            escrow_operation_id, escrow_funded_at_utc, operational_commitment_snapshot_json,
            awarded_at_utc, completed_at_utc, award_version, created_at_utc, updated_at_utc
        ) VALUES (
            '36200000-0000-0000-0000-000000000020'::uuid, '36000000-0000-0000-0000-000000000020'::uuid, '36100000-0000-0000-0000-000000000020'::uuid,
            'InstantBook', NULL, v_shipper_id, v_shipper_id, v_partner_id, 'TransportPartner', NULL,
            'Completed', 320000.00, 'YER', 1, 0.0000, 0.00, 320000.00,
            0.0500, 16000.00, 304000.00, '36300000-0000-0000-0000-000000000020'::uuid,
            v_now - interval '6 days 12 hours', '{}'::jsonb,
            v_now - interval '6 days 12 hours', v_now - interval '2 days', 2,
            v_now - interval '6 days 12 hours', v_now - interval '2 days'
        );
    END IF;

    -- -------------------------------------------------------------------------
    -- 3. HML-DEMO-021: Cancelled Load (ClosedByAdmin + Quarantined Attachment)
    -- -------------------------------------------------------------------------
    IF NOT EXISTS (SELECT 1 FROM transport_requests.loads WHERE load_id = '36000000-0000-0000-0000-000000000021'::uuid) THEN
        INSERT INTO transport_requests.loads (
            load_id, public_load_number, owner_account_id, load_source, booking_model,
            load_status, draft_version, shipper_reference_number, primary_cargo_category_id,
            weight_input_mode, entered_weight_value, estimated_total_weight_kg,
            pickup_window_start_utc, pickup_window_end_utc, estimated_distance_km,
            truck_type_selection_mode, truck_type_id, requires_special_permit,
            is_negotiable, freight_price_amount, load_currency,
            first_published_at_utc, created_at_utc, updated_at_utc, is_deleted
        ) VALUES (
            '36000000-0000-0000-0000-000000000021'::uuid, 'HML-DEMO-021', v_shipper_id, 'ShipperLoad', 'Spot',
            'Cancelled', 3, 'PO-2026-021', v_const_cat,
            'EstimatedTotalWeightAllowed', 22000, 22000,
            v_now - interval '3 days', v_now - interval '2 days', 284.0,
            'Standard', v_truck_id, true,
            true, 490000.00, 'YER',
            v_now - interval '4 days', v_now - interval '4 days', v_now - interval '1 day', false
        );

        INSERT INTO transport_requests.load_locations (
            load_location_id, load_id, location_type, sequence_order, region_id, city_id, logistics_hub_id,
            latitude, longitude, coordinate_precision, facility_name
        ) VALUES
            ('36010000-0000-0000-0000-000000000211'::uuid, '36000000-0000-0000-0000-000000000021'::uuid, 'Pickup', 1, v_taiz_reg, v_taiz_id, NULL, 13.577900, 44.017800, 'ExactPin', 'مصنع مواد البناء - تعز'),
            ('36010000-0000-0000-0000-000000000212'::uuid, '36000000-0000-0000-0000-000000000021'::uuid, 'Dropoff', 2, v_hodeidah_reg, NULL, v_hodeidah_hub, 14.802200, 42.951100, 'CityCenterApprox', 'ميناء الحديدة');

        INSERT INTO transport_requests.load_status_history (
            history_id, load_id, from_status, to_status, changed_by_account_id, changed_by_actor_user_id, actor_role, reason_code, reason_notes, occurred_at_utc
        ) VALUES
            ('36700000-0000-0000-0000-000000000211'::uuid, '36000000-0000-0000-0000-000000000021'::uuid, 'Draft', 'Published', v_shipper_id, v_shipper_id, 'ShipperOwner', 'LOAD_PUBLISHED', 'نشر للمزايدة المفتوحة', v_now - interval '4 days'),
            ('36700000-0000-0000-0000-000000000212'::uuid, '36000000-0000-0000-0000-000000000021'::uuid, 'Published', 'Cancelled', NULL, v_admin_id, 'SuperAdmin', 'CLOSED_BY_ADMIN', 'إلغاء الحمولة لعدم استيفاء تصريح النقل الخاص', v_now - interval '1 day');

        INSERT INTO marketplace.load_publishing_cycles (
            publishing_cycle_id, load_id, owner_account_id, published_by_actor_user_id,
            cycle_number, cycle_version, cycle_status, pricing_mode, audience,
            distribution_scope, current_distribution_phase, original_bidding_deadline_utc, bidding_deadline_utc,
            published_at_utc, closed_at_utc, closed_by_actor_user_id, closed_by_actor_role, close_reason_code, created_at_utc, updated_at_utc
        ) VALUES (
            '36100000-0000-0000-0000-000000000021'::uuid, '36000000-0000-0000-0000-000000000021'::uuid, v_shipper_id, v_shipper_id,
            1, 2, 'ClosedByAdmin', 'OpenBidding', 'AllProviders',
            'OpenMarketplaceOnly', 'OpenMarketplace', v_now + interval '2 days', v_now + interval '2 days',
            v_now - interval '4 days', v_now - interval '1 day', v_admin_id, 'SuperAdmin', 'CLOSED_BY_ADMIN', v_now - interval '4 days', v_now - interval '1 day'
        );

        IF v_doc_type_id IS NOT NULL THEN
            INSERT INTO transport_requests.load_attachments (
                attachment_id, load_id, uploaded_by_account_id, attachment_category,
                document_type_id, display_order, original_file_name, mime_type, file_extension,
                file_size_bytes, file_hash_sha256, storage_bucket, storage_object_key,
                upload_status, scan_status, quarantined_reason, moderated_by_admin_user_id, moderated_at_utc,
                created_at_utc, updated_at_utc, is_deleted
            ) VALUES (
                '36750000-0000-0000-0000-000000000021'::uuid, '36000000-0000-0000-0000-000000000021'::uuid, v_shipper_id,
                'SupportingDocument', v_doc_type_id, 1, 'permit-draft-blurry.pdf', 'application/pdf', 'pdf',
                12480, repeat('a', 64), 'local-dev', 'demo-quarantined/permit-draft-blurry.pdf',
                'Uploaded', 'Quarantined', 'نسخة التصريح غير واضحة وتفتقر للختم الرسمي', v_admin_id, v_now - interval '1 day',
                v_now - interval '3 days', v_now - interval '1 day', false
            )
            ON CONFLICT (attachment_id) DO NOTHING;
        END IF;
    END IF;

    -- -------------------------------------------------------------------------
    -- 4. HML-DEMO-022: EscrowFunded + ReversalRequest (MutuallyAgreedPendingAdmin)
    -- -------------------------------------------------------------------------
    IF NOT EXISTS (SELECT 1 FROM transport_requests.loads WHERE load_id = '36000000-0000-0000-0000-000000000022'::uuid) THEN
        INSERT INTO transport_requests.loads (
            load_id, public_load_number, owner_account_id, load_source, booking_model,
            load_status, draft_version, primary_cargo_category_id,
            weight_input_mode, entered_weight_value, estimated_total_weight_kg,
            pickup_window_start_utc, pickup_window_end_utc, estimated_distance_km,
            truck_type_selection_mode, truck_type_id, body_type_id, requires_special_permit,
            is_negotiable, freight_price_amount, load_currency,
            first_published_at_utc, created_at_utc, updated_at_utc, is_deleted
        ) VALUES (
            '36000000-0000-0000-0000-000000000022'::uuid, 'HML-DEMO-022', v_shipper_id, 'ShipperLoad', 'Spot',
            'EscrowFunded', 3, v_food_cat,
            'EstimatedTotalWeightAllowed', 9500, 9500,
            v_now + interval '2 days', v_now + interval '3 days', 590.0,
            'Standard', v_truck_id, v_body_id, false,
            false, 240000.00, 'YER',
            v_now - interval '2 days', v_now - interval '2 days', v_now - interval '6 hours', false
        );

        INSERT INTO transport_requests.load_locations (
            load_location_id, load_id, location_type, sequence_order, region_id, city_id,
            latitude, longitude, coordinate_precision, facility_name
        ) VALUES
            ('36010000-0000-0000-0000-000000000221'::uuid, '36000000-0000-0000-0000-000000000022'::uuid, 'Pickup', 1, v_mukalla_reg, v_mukalla_id, 14.542500, 49.124200, 'CityCenterApprox', 'منطقة المكلا الصناعية'),
            ('36010000-0000-0000-0000-000000000222'::uuid, '36000000-0000-0000-0000-000000000022'::uuid, 'Dropoff', 2, v_aden_reg, v_aden_id, 12.785500, 45.018700, 'CityCenterApprox', 'مستودع عدن اللوجستي');

        INSERT INTO marketplace.load_publishing_cycles (
            publishing_cycle_id, load_id, owner_account_id, published_by_actor_user_id,
            cycle_number, cycle_version, cycle_status, pricing_mode, audience,
            distribution_scope, current_distribution_phase, published_at_utc, closed_at_utc,
            created_at_utc, updated_at_utc
        ) VALUES (
            '36100000-0000-0000-0000-000000000022'::uuid, '36000000-0000-0000-0000-000000000022'::uuid, v_shipper_id, v_shipper_id,
            1, 2, 'Awarded', 'FixedPriceInstantBook', 'AllProviders',
            'OpenMarketplaceOnly', 'OpenMarketplace', v_now - interval '2 days', v_now - interval '12 hours',
            v_now - interval '2 days', v_now - interval '6 hours'
        );

        v_snap := jsonb_build_object('origin', jsonb_build_object('cityNameAr', 'المكلا'), 'destination', jsonb_build_object('cityNameAr', 'عدن'));
        INSERT INTO marketplace.load_publishing_snapshots (
            publishing_cycle_id, load_id, public_load_number, load_source, booking_model,
            primary_cargo_category_id, estimated_total_weight_kg, truck_type_selection_mode,
            freight_price_amount, load_currency, origin_region_id, origin_city_id,
            origin_search_point, destination_region_id, destination_city_id,
            stop_count, pickup_window_start_utc, pickup_window_end_utc, estimated_distance_km, snapshot_payload, created_at_utc
        ) VALUES (
            '36100000-0000-0000-0000-000000000022'::uuid, '36000000-0000-0000-0000-000000000022'::uuid,
            'HML-DEMO-022', 'ShipperLoad', 'Spot', v_food_cat, 9500, 'Standard',
            240000.00, 'YER', v_mukalla_reg, v_mukalla_id,
            ST_SetSRID(ST_MakePoint(49.124200, 14.542500), 4326)::geography,
            v_aden_reg, v_aden_id, 2, v_now + interval '2 days', v_now + interval '3 days', 590.0, v_snap, v_now - interval '2 days'
        );

        INSERT INTO marketplace.load_awards (
            award_id, load_id, publishing_cycle_id, award_source, winning_bid_id,
            owner_account_id, awarded_by_actor_user_id, winning_provider_account_id, winning_provider_type, winning_vehicle_id,
            award_status, agreed_freight_amount, load_currency, settings_version_snapshot,
            owner_commission_rate_snapshot, owner_fee_amount, total_owner_escrow_amount,
            provider_commission_rate_snapshot, estimated_provider_commission_amount, estimated_net_payout_amount,
            escrow_operation_id, escrow_funded_at_utc, operational_commitment_snapshot_json,
            awarded_at_utc, award_version, created_at_utc, updated_at_utc
        ) VALUES (
            '36200000-0000-0000-0000-000000000022'::uuid, '36000000-0000-0000-0000-000000000022'::uuid, '36100000-0000-0000-0000-000000000022'::uuid,
            'InstantBook', NULL, v_shipper_id, v_shipper_id, v_partner_id, 'TransportPartner', NULL,
            'ActiveEscrowFunded', 240000.00, 'YER', 1, 0.0000, 0.00, 240000.00,
            0.0500, 12000.00, 228000.00, '36300000-0000-0000-0000-000000000022'::uuid,
            v_now - interval '12 hours', '{}'::jsonb,
            v_now - interval '12 hours', 1, v_now - interval '12 hours', v_now - interval '6 hours'
        );

        INSERT INTO marketplace.load_reversal_requests (
            reversal_request_id, award_id, load_id, requested_by_account_id, requested_by_actor_user_id,
            requested_by_role, counterparty_account_id, award_status_at_request,
            reason_code, reason_details, request_status, response_window_minutes_snapshot,
            response_deadline_utc, settings_version_snapshot, suggested_compensation_rate_snapshot,
            is_within_free_reversal_window, counterparty_responded_at_utc, counterparty_responded_by_actor_user_id,
            counterparty_response_notes, request_version, created_at_utc, updated_at_utc
        ) VALUES (
            '36400000-0000-0000-0000-000000000022'::uuid, '36200000-0000-0000-0000-000000000022'::uuid, '36000000-0000-0000-0000-000000000022'::uuid,
            v_shipper_id, v_shipper_id, 'LoadOwner', v_partner_id, 'ActiveEscrowFunded',
            'MUTUAL_SCHEDULE_POSTPONE', 'تأجيل جاهزية البضاعة في المكلا لمدة أسبوع مع موافقة شريك النقل على الفسخ',
            'MutuallyAgreedPendingAdmin', 120, v_now - interval '4 hours', 1, 0.0000,
            true, v_now - interval '5 hours', v_partner_id, 'نوافق على إلغاء الترسية وإعادة الجدولة لاحقاً',
            2, v_now - interval '6 hours', v_now - interval '5 hours'
        );
    END IF;

    -- -------------------------------------------------------------------------
    -- 5. HML-DEMO-023: EscrowFunded + ReversalRequest (EscalatedToAdminOnTimeout)
    -- -------------------------------------------------------------------------
    IF NOT EXISTS (SELECT 1 FROM transport_requests.loads WHERE load_id = '36000000-0000-0000-0000-000000000023'::uuid) THEN
        INSERT INTO transport_requests.loads (
            load_id, public_load_number, owner_account_id, load_source, booking_model,
            load_status, draft_version, primary_cargo_category_id,
            weight_input_mode, entered_weight_value, estimated_total_weight_kg,
            pickup_window_start_utc, pickup_window_end_utc, estimated_distance_km,
            truck_type_selection_mode, truck_type_id, body_type_id, requires_special_permit,
            is_negotiable, freight_price_amount, load_currency,
            first_published_at_utc, created_at_utc, updated_at_utc, is_deleted
        ) VALUES (
            '36000000-0000-0000-0000-000000000023'::uuid, 'HML-DEMO-023', v_shipper_id, 'ShipperLoad', 'Spot',
            'EscrowFunded', 3, v_const_cat,
            'EstimatedTotalWeightAllowed', 16000, 16000,
            v_now + interval '1 day', v_now + interval '2 days', 256.0,
            'Standard', v_truck_id, v_body_id, false,
            false, 1200.00, 'SAR',
            v_now - interval '3 days', v_now - interval '3 days', v_now - interval '3 hours', false
        );

        INSERT INTO transport_requests.load_locations (
            load_location_id, load_id, location_type, sequence_order, region_id, city_id,
            latitude, longitude, coordinate_precision
        ) VALUES
            ('36010000-0000-0000-0000-000000000231'::uuid, '36000000-0000-0000-0000-000000000023'::uuid, 'Pickup', 1, v_sanaa_reg, v_sanaa_id, 15.369400, 44.191000, 'CityCenterApprox'),
            ('36010000-0000-0000-0000-000000000232'::uuid, '36000000-0000-0000-0000-000000000023'::uuid, 'Dropoff', 2, v_taiz_reg, v_taiz_id, 13.577900, 44.017800, 'CityCenterApprox');

        INSERT INTO marketplace.load_publishing_cycles (
            publishing_cycle_id, load_id, owner_account_id, published_by_actor_user_id,
            cycle_number, cycle_version, cycle_status, pricing_mode, audience,
            distribution_scope, current_distribution_phase, published_at_utc, closed_at_utc,
            created_at_utc, updated_at_utc
        ) VALUES (
            '36100000-0000-0000-0000-000000000023'::uuid, '36000000-0000-0000-0000-000000000023'::uuid, v_shipper_id, v_shipper_id,
            1, 2, 'Awarded', 'FixedPriceInstantBook', 'AllProviders',
            'OpenMarketplaceOnly', 'OpenMarketplace', v_now - interval '3 days', v_now - interval '1 day',
            v_now - interval '3 days', v_now - interval '3 hours'
        );

        v_snap := jsonb_build_object('origin', jsonb_build_object('cityNameAr', 'صنعاء'), 'destination', jsonb_build_object('cityNameAr', 'تعز'));
        INSERT INTO marketplace.load_publishing_snapshots (
            publishing_cycle_id, load_id, public_load_number, load_source, booking_model,
            primary_cargo_category_id, estimated_total_weight_kg, truck_type_selection_mode,
            freight_price_amount, load_currency, origin_region_id, origin_city_id,
            origin_search_point, destination_region_id, destination_city_id,
            stop_count, pickup_window_start_utc, pickup_window_end_utc, estimated_distance_km, snapshot_payload, created_at_utc
        ) VALUES (
            '36100000-0000-0000-0000-000000000023'::uuid, '36000000-0000-0000-0000-000000000023'::uuid,
            'HML-DEMO-023', 'ShipperLoad', 'Spot', v_const_cat, 16000, 'Standard',
            1200.00, 'SAR', v_sanaa_reg, v_sanaa_id,
            ST_SetSRID(ST_MakePoint(44.191000, 15.369400), 4326)::geography,
            v_taiz_reg, v_taiz_id, 2, v_now + interval '1 day', v_now + interval '2 days', 256.0, v_snap, v_now - interval '3 days'
        );

        INSERT INTO marketplace.load_awards (
            award_id, load_id, publishing_cycle_id, award_source, winning_bid_id,
            owner_account_id, awarded_by_actor_user_id, winning_provider_account_id, winning_provider_type, winning_vehicle_id,
            award_status, agreed_freight_amount, load_currency, settings_version_snapshot,
            owner_commission_rate_snapshot, owner_fee_amount, total_owner_escrow_amount,
            provider_commission_rate_snapshot, estimated_provider_commission_amount, estimated_net_payout_amount,
            escrow_operation_id, escrow_funded_at_utc, operational_commitment_snapshot_json,
            awarded_at_utc, award_version, created_at_utc, updated_at_utc
        ) VALUES (
            '36200000-0000-0000-0000-000000000023'::uuid, '36000000-0000-0000-0000-000000000023'::uuid, '36100000-0000-0000-0000-000000000023'::uuid,
            'InstantBook', NULL, v_shipper_id, v_shipper_id, v_partner_id, 'TransportPartner', NULL,
            'ActiveEscrowFunded', 1200.00, 'SAR', 1, 0.0000, 0.00, 1200.00,
            0.0500, 60.00, 1140.00, '36300000-0000-0000-0000-000000000023'::uuid,
            v_now - interval '1 day', '{}'::jsonb,
            v_now - interval '1 day', 1, v_now - interval '1 day', v_now - interval '3 hours'
        );

        INSERT INTO marketplace.load_reversal_requests (
            reversal_request_id, award_id, load_id, requested_by_account_id, requested_by_actor_user_id,
            requested_by_role, counterparty_account_id, award_status_at_request,
            reason_code, reason_details, request_status, response_window_minutes_snapshot,
            response_deadline_utc, settings_version_snapshot, suggested_compensation_rate_snapshot,
            is_within_free_reversal_window, escalated_at_utc, request_version, created_at_utc, updated_at_utc
        ) VALUES (
            '36400000-0000-0000-0000-000000000023'::uuid, '36200000-0000-0000-0000-000000000023'::uuid, '36000000-0000-0000-0000-000000000023'::uuid,
            v_partner_id, v_partner_id, 'WinningProvider', v_shipper_id, 'ActiveEscrowFunded',
            'VEHICLE_BREAKDOWN', 'تعطل الشاحنة الرئيسية قبل التحميل ولم يتوفر بديل خلال المهلة',
            'EscalatedToAdminOnTimeout', 120, v_now - interval '5 hours', 1, 0.1000,
            false, v_now - interval '5 hours', 2, v_now - interval '7 hours', v_now - interval '3 hours'
        );
    END IF;

    -- -------------------------------------------------------------------------
    -- 6. HML-DEMO-024: Disputed + LoadDispute (OpenPendingAdminReview / AwardValidity)
    -- -------------------------------------------------------------------------
    IF NOT EXISTS (SELECT 1 FROM transport_requests.loads WHERE load_id = '36000000-0000-0000-0000-000000000024'::uuid) THEN
        INSERT INTO transport_requests.loads (
            load_id, public_load_number, owner_account_id, load_source, booking_model,
            load_status, draft_version, primary_cargo_category_id,
            weight_input_mode, entered_weight_value, estimated_total_weight_kg,
            pickup_window_start_utc, pickup_window_end_utc, estimated_distance_km,
            truck_type_selection_mode, truck_type_id, body_type_id, requires_special_permit,
            is_negotiable, freight_price_amount, load_currency,
            first_published_at_utc, created_at_utc, updated_at_utc, is_deleted
        ) VALUES (
            '36000000-0000-0000-0000-000000000024'::uuid, 'HML-DEMO-024', v_shipper_id, 'ShipperLoad', 'Spot',
            'Disputed', 4, v_food_cat,
            'EstimatedTotalWeightAllowed', 19000, 19000,
            v_now - interval '1 day', v_now, 232.0,
            'Standard', v_truck_id, v_body_id, false,
            false, 650.00, 'USD',
            v_now - interval '3 days', v_now - interval '3 days', v_now - interval '2 hours', false
        );

        INSERT INTO transport_requests.load_locations (
            load_location_id, load_id, location_type, sequence_order, region_id, city_id, logistics_hub_id,
            latitude, longitude, coordinate_precision, facility_name
        ) VALUES
            ('36010000-0000-0000-0000-000000000241'::uuid, '36000000-0000-0000-0000-000000000024'::uuid, 'Pickup', 1, v_hodeidah_reg, NULL, v_hodeidah_hub, 14.802200, 42.951100, 'CityCenterApprox', 'ميناء الحديدة - رصيف 4'),
            ('36010000-0000-0000-0000-000000000242'::uuid, '36000000-0000-0000-0000-000000000024'::uuid, 'Dropoff', 2, v_sanaa_reg, v_sanaa_id, NULL, 15.369400, 44.191000, 'ExactPin', 'سوق الجملة - صنعاء');

        INSERT INTO marketplace.load_publishing_cycles (
            publishing_cycle_id, load_id, owner_account_id, published_by_actor_user_id,
            cycle_number, cycle_version, cycle_status, pricing_mode, audience,
            distribution_scope, current_distribution_phase, published_at_utc, closed_at_utc,
            created_at_utc, updated_at_utc
        ) VALUES (
            '36100000-0000-0000-0000-000000000024'::uuid, '36000000-0000-0000-0000-000000000024'::uuid, v_shipper_id, v_shipper_id,
            1, 2, 'Awarded', 'FixedPriceInstantBook', 'AllProviders',
            'OpenMarketplaceOnly', 'OpenMarketplace', v_now - interval '3 days', v_now - interval '2 days',
            v_now - interval '3 days', v_now - interval '2 hours'
        );

        v_snap := jsonb_build_object('origin', jsonb_build_object('cityNameAr', 'ميناء الحديدة'), 'destination', jsonb_build_object('cityNameAr', 'صنعاء'));
        INSERT INTO marketplace.load_publishing_snapshots (
            publishing_cycle_id, load_id, public_load_number, load_source, booking_model,
            primary_cargo_category_id, estimated_total_weight_kg, truck_type_selection_mode,
            freight_price_amount, load_currency, origin_region_id, origin_logistics_hub_id,
            origin_search_point, destination_region_id, destination_city_id,
            stop_count, pickup_window_start_utc, pickup_window_end_utc, estimated_distance_km, snapshot_payload, created_at_utc
        ) VALUES (
            '36100000-0000-0000-0000-000000000024'::uuid, '36000000-0000-0000-0000-000000000024'::uuid,
            'HML-DEMO-024', 'ShipperLoad', 'Spot', v_food_cat, 19000, 'Standard',
            650.00, 'USD', v_hodeidah_reg, v_hodeidah_hub,
            ST_SetSRID(ST_MakePoint(42.951100, 14.802200), 4326)::geography,
            v_sanaa_reg, v_sanaa_id, 2, v_now - interval '1 day', v_now, 232.0, v_snap, v_now - interval '3 days'
        );

        INSERT INTO marketplace.load_awards (
            award_id, load_id, publishing_cycle_id, award_source, winning_bid_id,
            owner_account_id, awarded_by_actor_user_id, winning_provider_account_id, winning_provider_type, winning_vehicle_id,
            award_status, agreed_freight_amount, load_currency, settings_version_snapshot,
            owner_commission_rate_snapshot, owner_fee_amount, total_owner_escrow_amount,
            provider_commission_rate_snapshot, estimated_provider_commission_amount, estimated_net_payout_amount,
            escrow_operation_id, escrow_funded_at_utc, operational_commitment_snapshot_json,
            awarded_at_utc, award_version, created_at_utc, updated_at_utc
        ) VALUES (
            '36200000-0000-0000-0000-000000000024'::uuid, '36000000-0000-0000-0000-000000000024'::uuid, '36100000-0000-0000-0000-000000000024'::uuid,
            'InstantBook', NULL, v_shipper_id, v_shipper_id, v_partner_id, 'TransportPartner', NULL,
            'ActiveEscrowFunded', 650.00, 'USD', 1, 0.0000, 0.00, 650.00,
            0.0500, 32.50, 617.50, '36300000-0000-0000-0000-000000000024'::uuid,
            v_now - interval '2 days', '{}'::jsonb,
            v_now - interval '2 days', 1, v_now - interval '2 days', v_now - interval '2 hours'
        );

        INSERT INTO marketplace.load_disputes (
            dispute_id, dispute_code, load_id, award_id, escrow_operation_id,
            dispute_category, dispute_status, raised_by_account_id, raised_by_actor_user_id,
            raised_by_role, against_account_id, claim_summary, evidence_snapshot_json,
            resolution_currency, concurrency_version, created_at_utc, updated_at_utc
        ) VALUES (
            '36500000-0000-0000-0000-000000000024'::uuid, 'DSP-26-DEMO01',
            '36000000-0000-0000-0000-000000000024'::uuid, '36200000-0000-0000-0000-000000000024'::uuid, '36300000-0000-0000-0000-000000000024'::uuid,
            'AwardValidity', 'OpenPendingAdminReview', v_partner_id, v_partner_id,
            'WinningProvider', v_shipper_id,
            'وزن الحمولة الفعلي في الميناء بلغ 23 طن بدل 19 طن المعلنة في عقد الترسية',
            '{"claimedWeightKg": 23000, "declaredWeightKg": 19000}'::jsonb,
            'USD', 1, v_now - interval '2 hours', v_now - interval '2 hours'
        );
    END IF;

    -- -------------------------------------------------------------------------
    -- 7. HML-DEMO-025: Disputed + LoadDispute (RecommendedForSuperAdmin / DeliveryProof)
    -- -------------------------------------------------------------------------
    IF NOT EXISTS (SELECT 1 FROM transport_requests.loads WHERE load_id = '36000000-0000-0000-0000-000000000025'::uuid) THEN
        INSERT INTO transport_requests.loads (
            load_id, public_load_number, owner_account_id, load_source, booking_model,
            load_status, draft_version, primary_cargo_category_id,
            weight_input_mode, entered_weight_value, estimated_total_weight_kg,
            pickup_window_start_utc, pickup_window_end_utc, estimated_distance_km,
            truck_type_selection_mode, truck_type_id, body_type_id, requires_special_permit,
            is_negotiable, freight_price_amount, load_currency,
            first_published_at_utc, created_at_utc, updated_at_utc, is_deleted
        ) VALUES (
            '36000000-0000-0000-0000-000000000025'::uuid, 'HML-DEMO-025', v_shipper_id, 'ShipperLoad', 'Spot',
            'Disputed', 4, v_const_cat,
            'EstimatedTotalWeightAllowed', 15000, 15000,
            v_now - interval '4 days', v_now - interval '3 days', 590.0,
            'Standard', v_truck_id, v_body_id, false,
            false, 380000.00, 'YER',
            v_now - interval '5 days', v_now - interval '5 days', v_now - interval '1 hour', false
        );

        INSERT INTO transport_requests.load_locations (
            load_location_id, load_id, location_type, sequence_order, region_id, city_id,
            latitude, longitude, coordinate_precision
        ) VALUES
            ('36010000-0000-0000-0000-000000000251'::uuid, '36000000-0000-0000-0000-000000000025'::uuid, 'Pickup', 1, v_aden_reg, v_aden_id, 12.785500, 45.018700, 'CityCenterApprox'),
            ('36010000-0000-0000-0000-000000000252'::uuid, '36000000-0000-0000-0000-000000000025'::uuid, 'Dropoff', 2, v_mukalla_reg, v_mukalla_id, 14.542500, 49.124200, 'CityCenterApprox');

        INSERT INTO marketplace.load_publishing_cycles (
            publishing_cycle_id, load_id, owner_account_id, published_by_actor_user_id,
            cycle_number, cycle_version, cycle_status, pricing_mode, audience,
            distribution_scope, current_distribution_phase, published_at_utc, closed_at_utc,
            created_at_utc, updated_at_utc
        ) VALUES (
            '36100000-0000-0000-0000-000000000025'::uuid, '36000000-0000-0000-0000-000000000025'::uuid, v_shipper_id, v_shipper_id,
            1, 2, 'Awarded', 'FixedPriceInstantBook', 'AllProviders',
            'OpenMarketplaceOnly', 'OpenMarketplace', v_now - interval '5 days', v_now - interval '4 days',
            v_now - interval '5 days', v_now - interval '1 hour'
        );

        v_snap := jsonb_build_object('origin', jsonb_build_object('cityNameAr', 'عدن'), 'destination', jsonb_build_object('cityNameAr', 'المكلا'));
        INSERT INTO marketplace.load_publishing_snapshots (
            publishing_cycle_id, load_id, public_load_number, load_source, booking_model,
            primary_cargo_category_id, estimated_total_weight_kg, truck_type_selection_mode,
            freight_price_amount, load_currency, origin_region_id, origin_city_id,
            origin_search_point, destination_region_id, destination_city_id,
            stop_count, pickup_window_start_utc, pickup_window_end_utc, estimated_distance_km, snapshot_payload, created_at_utc
        ) VALUES (
            '36100000-0000-0000-0000-000000000025'::uuid, '36000000-0000-0000-0000-000000000025'::uuid,
            'HML-DEMO-025', 'ShipperLoad', 'Spot', v_const_cat, 15000, 'Standard',
            380000.00, 'YER', v_aden_reg, v_aden_id,
            ST_SetSRID(ST_MakePoint(45.018700, 12.785500), 4326)::geography,
            v_mukalla_reg, v_mukalla_id, 2, v_now - interval '4 days', v_now - interval '3 days', 590.0, v_snap, v_now - interval '5 days'
        );

        INSERT INTO marketplace.load_awards (
            award_id, load_id, publishing_cycle_id, award_source, winning_bid_id,
            owner_account_id, awarded_by_actor_user_id, winning_provider_account_id, winning_provider_type, winning_vehicle_id,
            award_status, agreed_freight_amount, load_currency, settings_version_snapshot,
            owner_commission_rate_snapshot, owner_fee_amount, total_owner_escrow_amount,
            provider_commission_rate_snapshot, estimated_provider_commission_amount, estimated_net_payout_amount,
            escrow_operation_id, escrow_funded_at_utc, operational_commitment_snapshot_json,
            awarded_at_utc, award_version, created_at_utc, updated_at_utc
        ) VALUES (
            '36200000-0000-0000-0000-000000000025'::uuid, '36000000-0000-0000-0000-000000000025'::uuid, '36100000-0000-0000-0000-000000000025'::uuid,
            'InstantBook', NULL, v_shipper_id, v_shipper_id, v_partner_id, 'TransportPartner', NULL,
            'ActiveEscrowFunded', 380000.00, 'YER', 1, 0.0000, 0.00, 380000.00,
            0.0500, 19000.00, 361000.00, '36300000-0000-0000-0000-000000000025'::uuid,
            v_now - interval '4 days', '{}'::jsonb,
            v_now - interval '4 days', 1, v_now - interval '4 days', v_now - interval '1 hour'
        );

        INSERT INTO marketplace.load_disputes (
            dispute_id, dispute_code, load_id, award_id, escrow_operation_id,
            dispute_category, dispute_status, raised_by_account_id, raised_by_actor_user_id,
            raised_by_role, against_account_id, claim_summary, evidence_snapshot_json,
            investigated_by_admin_user_id, admin_investigation_notes, recommended_outcome,
            recommended_owner_amount, recommended_provider_amount, recommended_at_utc,
            resolution_currency, concurrency_version, created_at_utc, updated_at_utc
        ) VALUES (
            '36500000-0000-0000-0000-000000000025'::uuid, 'DSP-26-DEMO02',
            '36000000-0000-0000-0000-000000000025'::uuid, '36200000-0000-0000-0000-000000000025'::uuid, '36300000-0000-0000-0000-000000000025'::uuid,
            'DeliveryProof', 'RecommendedForSuperAdmin', v_shipper_id, v_shipper_id,
            'LoadOwner', v_partner_id,
            'تلف جزئي في 4 منصات أثناء التفريغ في المكلا مع تسليم بقية الكمية سليمة',
            '{"damagedPallets": 4, "totalPallets": 18}'::jsonb,
            v_admin_id,
            'تم التحقق من صور التسليم؛ يوصى بتسوية جزئية عادلة تغطي قيمة التلف وتصرف أجرة النقل للمسافة المنجزة',
            'SplitSettlement', 100000.00, 280000.00, v_now - interval '1 hour',
            'YER', 2, v_now - interval '1 day', v_now - interval '1 hour'
        );
    END IF;
END $$;

COMMIT;
