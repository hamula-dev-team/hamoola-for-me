-- ============================================================================
-- Rule 18 Migration: 20261231_2215_mustafa_fix_hadramaut_adm1_boundary.sql
-- Purpose:
--   Rebuild the corrupted Hadramaut ADM1 boundary polygon
--   (currently ~453,081 km2 / 177 parts covering all of Yemen)
--   from the clean ST_Union of its 28 verified ADM2 child districts
--   (~160,530 km2 / 1 single valid MultiPolygon).
--   Conditionally bumps administration.catalog_versions ('REGIONS') only
--   when the row was actually updated.
-- Idempotency:
--   Guarded by ST_Area(boundary_geom::geography) / 1e6 > 200000, so re-running
--   produces UPDATE 0 and leaves catalog_versions untouched.
-- ============================================================================

BEGIN;

DO $$
DECLARE
    v_hadramaut_id constant uuid := '20000000-0000-0000-0000-000000000003';
    v_rebuilt geometry(MultiPolygon, 4326);
    v_child_count integer;
    v_updated integer;
BEGIN
    SELECT COUNT(*),
           ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_Union(c.boundary_geom)), 3))
      INTO v_child_count, v_rebuilt
      FROM administration.regions c
     WHERE c.parent_region_id = v_hadramaut_id
       AND c.admin_level = 2
       AND c.boundary_geom IS NOT NULL;

    IF v_child_count = 0 OR v_rebuilt IS NULL OR ST_IsEmpty(v_rebuilt) THEN
        RAISE EXCEPTION 'Cannot rebuild Hadramaut ADM1 boundary: no valid ADM2 child geometries found (count=%)', v_child_count;
    END IF;

    IF ST_Area(v_rebuilt::geography) / 1e6 > 200000 THEN
        RAISE EXCEPTION 'Rebuilt Hadramaut ADM1 geometry unexpectedly large (% km2)', round(ST_Area(v_rebuilt::geography) / 1e6);
    END IF;

    UPDATE administration.regions r
       SET boundary_geom = v_rebuilt,
           boundary_updated_at_utc = now(),
           updated_at_utc = now(),
           verification_notes = CONCAT_WS(
               ' | ',
               NULLIF(btrim(r.verification_notes), ''),
               format('Rebuilt ADM1 MultiPolygon from ST_Union of %s ADM2 child districts (Rule 18 fix)', v_child_count)
           )
     WHERE r.region_id = v_hadramaut_id
       AND r.admin_level = 1
       AND (
           r.boundary_geom IS NULL
           OR ST_Area(r.boundary_geom::geography) / 1e6 > 200000
       );

    GET DIAGNOSTICS v_updated = ROW_COUNT;

    IF v_updated > 0 THEN
        UPDATE administration.catalog_versions
           SET current_version = current_version + 1,
               updated_at_utc = now()
         WHERE catalog_key = 'REGIONS';
    END IF;
END $$;

COMMIT;
