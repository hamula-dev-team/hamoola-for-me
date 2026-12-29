-- =============================================================================
-- Hamoola Local Development Demo Date Refresher (DEV ONLY — NEVER RUN IN PROD)
--
-- Extends pickup windows and bidding deadlines ONLY on untouched demo loads
-- (HML-DEMO-% with cycle_status = 'Published' and cycle_version = 1) whose
-- deadline is expired or within 2 days. Never duplicates rows and never touches
-- loads modified or closed by the user from the UI.
-- =============================================================================

BEGIN;

UPDATE marketplace.load_publishing_cycles c
SET bidding_deadline_utc = now() + interval '7 days',
    original_bidding_deadline_utc = COALESCE(c.original_bidding_deadline_utc, now() + interval '7 days'),
    updated_at_utc = now()
FROM transport_requests.loads l
WHERE c.load_id = l.load_id
  AND l.public_load_number LIKE 'HML-DEMO-%'
  AND l.public_load_number <> 'HML-DEMO-016'
  AND c.cycle_status = 'Published'
  AND c.cycle_version = 1
  AND c.pricing_mode = 'OpenBidding'
  AND (c.bidding_deadline_utc IS NULL OR c.bidding_deadline_utc < now() + interval '2 days');

UPDATE transport_requests.loads l
SET pickup_window_start_utc = now() + interval '3 days',
    pickup_window_end_utc = now() + interval '3 days 12 hours',
    delivery_deadline_utc = now() + interval '6 days',
    updated_at_utc = now()
WHERE l.public_load_number LIKE 'HML-DEMO-%'
  AND l.public_load_number <> 'HML-DEMO-016'
  AND l.load_status = 'Published'
  AND l.draft_version = 1
  AND l.pickup_window_start_utc < now() + interval '1 day';

COMMIT;
