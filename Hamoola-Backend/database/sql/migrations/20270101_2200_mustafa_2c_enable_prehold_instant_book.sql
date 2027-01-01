-- Rule 18 idempotent migration (Task 2C):
-- Enable require_pre_hold_on_instant_book_publish on the active administration.system_settings snapshot
-- per DEC-PROD-002 / DEC-PROD-020 (FixedPriceInstantBook only; OpenBidding remains zero hold on publish).
-- Records an append-only row in administration.system_settings_audit_log and bumps SYSTEM_SETTINGS version
-- ONLY when the current snapshot transitions from false to true.

BEGIN;

DO $$
DECLARE
    v_prev administration.system_settings%ROWTYPE;
    v_next_version integer;
    v_next_id uuid := gen_random_uuid();
    v_now timestamptz := timezone('utc', now());
    v_reason text := 'Task 2C: Enable PublishPreHold for FixedPriceInstantBook loads (OpenBidding stays zero hold on publish).';
    v_prev_snapshot jsonb;
    v_new_snapshot jsonb;
BEGIN
    SELECT *
    INTO v_prev
    FROM administration.system_settings
    WHERE is_current = true
    LIMIT 1
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'administration.system_settings has no active row (is_current = true).';
    END IF;

    IF v_prev.require_pre_hold_on_instant_book_publish = true THEN
        RETURN;
    END IF;

    v_next_version := v_prev.settings_version + 1;
    v_prev_snapshot := jsonb_build_object(
        'settingsVersion', v_prev.settings_version,
        'requirePreHoldOnInstantBookPublish', v_prev.require_pre_hold_on_instant_book_publish,
        'allowOpenBiddingWithZeroBalance', v_prev.allow_open_bidding_with_zero_balance
    );
    v_new_snapshot := jsonb_build_object(
        'settingsVersion', v_next_version,
        'requirePreHoldOnInstantBookPublish', true,
        'allowOpenBiddingWithZeroBalance', v_prev.allow_open_bidding_with_zero_balance
    );

    -- Release partial unique index uq_system_settings_single_current before inserting the next active version.
    UPDATE administration.system_settings
    SET is_current = false
    WHERE settings_id = v_prev.settings_id;

    INSERT INTO administration.system_settings (
        settings_id,
        settings_version,
        is_current,
        effective_from_utc,
        min_pickup_lead_minutes,
        default_individual_pickup_window_minutes,
        max_pickup_advance_days,
        pre_pickup_cutoff_minutes,
        no_show_grace_minutes,
        max_active_drafts_per_owner,
        max_active_published_loads_per_owner,
        max_stops_per_load,
        allow_multistop_for_individual,
        max_items_per_load,
        max_cargo_photos_per_load,
        max_supporting_docs_per_load,
        max_cargo_photo_size_mb,
        max_supporting_doc_size_mb,
        min_network_phase_minutes,
        max_network_phase_minutes,
        default_network_phase_minutes,
        min_bidding_window_minutes,
        max_bidding_window_minutes,
        max_publishing_cycles_per_load,
        default_driver_search_radius_km,
        max_driver_search_radius_km,
        bidding_anti_sniping_threshold_minutes,
        bidding_anti_sniping_extend_minutes,
        bidding_anti_sniping_max_extensions,
        require_pre_hold_on_instant_book_publish,
        allow_open_bidding_with_zero_balance,
        max_bid_revisions_per_bid,
        bid_withdraw_cutoff_minutes,
        max_pending_bids_per_independent_driver,
        max_pending_bids_per_transport_partner,
        max_bulk_loads_per_batch,
        reversal_response_window_minutes,
        free_reversal_hours_before_pickup,
        late_reversal_compensation_rate,
        topup_receipt_review_sla_minutes,
        payout_review_sla_minutes,
        settlement_auto_confirm_hours,
        dispute_claim_window_hours,
        saga_max_auto_retries,
        change_reason,
        created_by_actor_user_id,
        created_by_role,
        created_at_utc
    ) VALUES (
        v_next_id,
        v_next_version,
        true,
        v_now,
        v_prev.min_pickup_lead_minutes,
        v_prev.default_individual_pickup_window_minutes,
        v_prev.max_pickup_advance_days,
        v_prev.pre_pickup_cutoff_minutes,
        v_prev.no_show_grace_minutes,
        v_prev.max_active_drafts_per_owner,
        v_prev.max_active_published_loads_per_owner,
        v_prev.max_stops_per_load,
        v_prev.allow_multistop_for_individual,
        v_prev.max_items_per_load,
        v_prev.max_cargo_photos_per_load,
        v_prev.max_supporting_docs_per_load,
        v_prev.max_cargo_photo_size_mb,
        v_prev.max_supporting_doc_size_mb,
        v_prev.min_network_phase_minutes,
        v_prev.max_network_phase_minutes,
        v_prev.default_network_phase_minutes,
        v_prev.min_bidding_window_minutes,
        v_prev.max_bidding_window_minutes,
        v_prev.max_publishing_cycles_per_load,
        v_prev.default_driver_search_radius_km,
        v_prev.max_driver_search_radius_km,
        v_prev.bidding_anti_sniping_threshold_minutes,
        v_prev.bidding_anti_sniping_extend_minutes,
        v_prev.bidding_anti_sniping_max_extensions,
        true,
        v_prev.allow_open_bidding_with_zero_balance,
        v_prev.max_bid_revisions_per_bid,
        v_prev.bid_withdraw_cutoff_minutes,
        v_prev.max_pending_bids_per_independent_driver,
        v_prev.max_pending_bids_per_transport_partner,
        v_prev.max_bulk_loads_per_batch,
        v_prev.reversal_response_window_minutes,
        v_prev.free_reversal_hours_before_pickup,
        v_prev.late_reversal_compensation_rate,
        v_prev.topup_receipt_review_sla_minutes,
        v_prev.payout_review_sla_minutes,
        v_prev.settlement_auto_confirm_hours,
        v_prev.dispute_claim_window_hours,
        v_prev.saga_max_auto_retries,
        v_reason,
        '00000000-0000-0000-0000-000000000000'::uuid,
        'SystemSeed',
        v_now
    );

    INSERT INTO administration.system_settings_audit_log (
        audit_id,
        settings_version,
        previous_settings_version,
        changed_fields,
        previous_snapshot_json,
        new_snapshot_json,
        change_reason,
        changed_by_actor_user_id,
        changed_by_role,
        changed_at_utc
    ) VALUES (
        gen_random_uuid(),
        v_next_version,
        v_prev.settings_version,
        ARRAY['requirePreHoldOnInstantBookPublish']::text[],
        v_prev_snapshot,
        v_new_snapshot,
        v_reason,
        '00000000-0000-0000-0000-000000000000'::uuid,
        'SystemSeed',
        v_now
    );

    UPDATE administration.catalog_versions
    SET
        current_version = current_version + 1,
        updated_at_utc = v_now
    WHERE catalog_key = 'SYSTEM_SETTINGS';
END $$;

COMMIT;
