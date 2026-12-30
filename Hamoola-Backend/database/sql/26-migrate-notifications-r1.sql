-- =============================================================================
-- Migration 26: Wave 2C — InApp Notifications R1 (Platform-Wide Bounded Context)
-- Idempotent PostgreSQL 18 DDL (safe to re-run with ON_ERROR_STOP=1)
-- =============================================================================

CREATE SCHEMA IF NOT EXISTS notifications;

-- 1. Core in-app notification records across ShipperWeb, PartnerWeb, and AdminWeb
CREATE TABLE IF NOT EXISTS notifications.in_app_notifications (
    notification_id       uuid         NOT NULL DEFAULT uuidv7(),
    portal_scope          text         NOT NULL,
    recipient_account_id  uuid         NULL,
    recipient_staff_id    uuid         NULL,
    target_staff_role     text         NULL,
    category              text         NOT NULL,
    severity              text         NOT NULL,
    event_code            text         NOT NULL,
    title_ar              text         NOT NULL,
    title_en              text         NOT NULL,
    body_ar               text         NOT NULL,
    body_en               text         NOT NULL,
    action_route          text         NULL,
    entity_type           text         NULL,
    entity_id             uuid         NULL,
    dedupe_key            text         NULL,
    metadata_json         jsonb        NOT NULL DEFAULT '{}'::jsonb,
    is_read               boolean      NOT NULL DEFAULT false,
    read_at_utc           timestamptz  NULL,
    archived_at_utc       timestamptz  NULL,
    created_at_utc        timestamptz  NOT NULL DEFAULT now(),

    CONSTRAINT pk_in_app_notifications PRIMARY KEY (notification_id),
    CONSTRAINT chk_notifications_portal_scope CHECK (
        portal_scope IN ('ShipperWeb', 'PartnerWeb', 'AdminWeb')
    ),
    CONSTRAINT chk_notifications_category CHECK (
        category IN ('Marketplace', 'Execution', 'Finance', 'Disputes', 'System')
    ),
    CONSTRAINT chk_notifications_severity CHECK (
        severity IN ('Info', 'Success', 'Warning', 'Critical')
    ),
    CONSTRAINT chk_notifications_recipient_target CHECK (
        (
            portal_scope IN ('ShipperWeb', 'PartnerWeb')
            AND recipient_account_id IS NOT NULL
            AND recipient_staff_id IS NULL
            AND target_staff_role IS NULL
        )
        OR (
            portal_scope = 'AdminWeb'
            AND recipient_account_id IS NULL
            AND (
                (recipient_staff_id IS NOT NULL AND target_staff_role IS NULL)
                OR (recipient_staff_id IS NULL AND target_staff_role IN ('SuperAdmin', 'Admin', 'FinanceAdmin', 'AllStaff'))
            )
        )
    ),
    CONSTRAINT chk_notifications_read_consistency CHECK (
        (is_read = false AND read_at_utc IS NULL)
        OR (is_read = true AND read_at_utc IS NOT NULL)
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_in_app_notifications_dedupe
    ON notifications.in_app_notifications (dedupe_key)
    WHERE dedupe_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_account_inbox
    ON notifications.in_app_notifications (recipient_account_id, portal_scope, is_read, created_at_utc DESC)
    WHERE recipient_account_id IS NOT NULL AND archived_at_utc IS NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_staff_direct
    ON notifications.in_app_notifications (recipient_staff_id, is_read, created_at_utc DESC)
    WHERE recipient_staff_id IS NOT NULL AND archived_at_utc IS NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_staff_role
    ON notifications.in_app_notifications (target_staff_role, created_at_utc DESC)
    WHERE target_staff_role IS NOT NULL AND archived_at_utc IS NULL;

CREATE INDEX IF NOT EXISTS idx_notifications_entity_lookup
    ON notifications.in_app_notifications (entity_type, entity_id, created_at_utc DESC)
    WHERE entity_id IS NOT NULL;

-- 2. Per-staff read receipts for role-broadcast AdminWeb notifications
CREATE TABLE IF NOT EXISTS notifications.staff_broadcast_reads (
    notification_id  uuid         NOT NULL,
    staff_id         uuid         NOT NULL,
    read_at_utc      timestamptz  NOT NULL DEFAULT now(),

    CONSTRAINT pk_staff_broadcast_reads PRIMARY KEY (notification_id, staff_id),
    CONSTRAINT fk_staff_broadcast_reads_notification
        FOREIGN KEY (notification_id)
        REFERENCES notifications.in_app_notifications (notification_id)
        ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_staff_broadcast_reads_staff
    ON notifications.staff_broadcast_reads (staff_id, notification_id);

-- 3. Per-account / per-staff notification category preferences (Critical events remain locked ON)
CREATE TABLE IF NOT EXISTS notifications.notification_preferences (
    preference_id   uuid         NOT NULL DEFAULT uuidv7(),
    portal_scope    text         NOT NULL,
    owner_type      text         NOT NULL,
    owner_id        uuid         NOT NULL,
    category        text         NOT NULL,
    in_app_enabled  boolean      NOT NULL DEFAULT true,
    updated_at_utc  timestamptz  NOT NULL DEFAULT now(),

    CONSTRAINT pk_notification_preferences PRIMARY KEY (preference_id),
    CONSTRAINT uq_notification_preferences_owner_cat UNIQUE (portal_scope, owner_type, owner_id, category),
    CONSTRAINT chk_notification_preferences_portal CHECK (
        portal_scope IN ('ShipperWeb', 'PartnerWeb', 'AdminWeb')
    ),
    CONSTRAINT chk_notification_preferences_owner_type CHECK (
        owner_type IN ('PortalAccount', 'StaffMember')
    ),
    CONSTRAINT chk_notification_preferences_category CHECK (
        category IN ('Marketplace', 'Execution', 'Finance', 'Disputes', 'System')
    )
);
