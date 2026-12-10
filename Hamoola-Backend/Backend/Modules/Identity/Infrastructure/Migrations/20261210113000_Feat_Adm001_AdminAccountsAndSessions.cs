using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Identity.Infrastructure.Migrations;

public partial class Feat_Adm001_AdminAccountsAndSessions : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            """
            SET LOCAL ROLE adm001_schema_owner;

            CREATE TABLE identity.admin_accounts (
                id uuid NOT NULL,
                email character varying(256) NOT NULL,
                normalized_email character varying(256) NOT NULL,
                password_hash text NOT NULL,
                security_stamp character varying(64) NOT NULL,
                concurrency_stamp character varying(64) NOT NULL,
                is_enabled boolean NOT NULL DEFAULT TRUE,
                failed_login_count integer NOT NULL DEFAULT 0,
                lockout_end_utc timestamp with time zone NULL,
                password_updated_at_utc timestamp with time zone NOT NULL,
                created_at_utc timestamp with time zone NOT NULL,
                updated_at_utc timestamp with time zone NOT NULL,
                CONSTRAINT pk_admin_accounts PRIMARY KEY (id),
                CONSTRAINT uq_admin_accounts_normalized_email UNIQUE (normalized_email),
                CONSTRAINT ck_admin_accounts_email_nonempty CHECK (char_length(btrim(email)) > 0),
                CONSTRAINT ck_admin_accounts_normalized_email_nonempty CHECK (char_length(btrim(normalized_email)) > 0),
                CONSTRAINT ck_admin_accounts_password_hash_nonempty CHECK (char_length(btrim(password_hash)) > 0),
                CONSTRAINT ck_admin_accounts_security_stamp_nonempty CHECK (char_length(btrim(security_stamp)) > 0),
                CONSTRAINT ck_admin_accounts_concurrency_stamp_nonempty CHECK (char_length(btrim(concurrency_stamp)) > 0),
                CONSTRAINT ck_admin_accounts_failed_login_count CHECK (failed_login_count >= 0)
            );

            CREATE TABLE identity.admin_bootstrap_state (
                id smallint NOT NULL,
                is_completed boolean NOT NULL DEFAULT FALSE,
                bootstrap_admin_account_id uuid NULL,
                completed_at_utc timestamp with time zone NULL,
                CONSTRAINT pk_admin_bootstrap_state PRIMARY KEY (id),
                CONSTRAINT ck_admin_bootstrap_state_singleton CHECK (id = 1),
                CONSTRAINT fk_admin_bootstrap_state_admin_account FOREIGN KEY (bootstrap_admin_account_id)
                    REFERENCES identity.admin_accounts (id) ON DELETE RESTRICT,
                CONSTRAINT ck_admin_bootstrap_state_completion_consistency CHECK (
                    (is_completed = FALSE AND bootstrap_admin_account_id IS NULL AND completed_at_utc IS NULL)
                    OR
                    (is_completed = TRUE AND bootstrap_admin_account_id IS NOT NULL AND completed_at_utc IS NOT NULL)
                )
            );

            INSERT INTO identity.admin_bootstrap_state
                (id, is_completed, bootstrap_admin_account_id, completed_at_utc)
            VALUES (1, FALSE, NULL, NULL)
            ON CONFLICT (id) DO NOTHING;

            CREATE TABLE identity.admin_sessions (
                id uuid NOT NULL,
                admin_account_id uuid NOT NULL,
                session_token_hash bytea NULL,
                is_active boolean NOT NULL,
                created_at_utc timestamp with time zone NOT NULL,
                last_activity_at_utc timestamp with time zone NOT NULL,
                idle_expires_at_utc timestamp with time zone NOT NULL,
                absolute_expires_at_utc timestamp with time zone NOT NULL,
                ended_at_utc timestamp with time zone NULL,
                end_reason_code character varying(40) NULL,
                CONSTRAINT pk_admin_sessions PRIMARY KEY (id),
                CONSTRAINT fk_admin_sessions_admin_account FOREIGN KEY (admin_account_id)
                    REFERENCES identity.admin_accounts (id) ON DELETE RESTRICT,
                CONSTRAINT ck_admin_sessions_token_hash_length CHECK (
                    session_token_hash IS NULL OR octet_length(session_token_hash) = 32
                ),
                CONSTRAINT ck_admin_sessions_activity_after_creation CHECK (
                    last_activity_at_utc >= created_at_utc
                ),
                CONSTRAINT ck_admin_sessions_absolute_expiry CHECK (
                    absolute_expires_at_utc = created_at_utc + INTERVAL '8 hours'
                ),
                CONSTRAINT ck_admin_sessions_idle_expiry CHECK (
                    idle_expires_at_utc = LEAST(
                        last_activity_at_utc + INTERVAL '30 minutes',
                        absolute_expires_at_utc
                    )
                ),
                CONSTRAINT ck_admin_sessions_end_after_creation CHECK (
                    ended_at_utc IS NULL OR ended_at_utc >= created_at_utc
                ),
                CONSTRAINT ck_admin_sessions_active_credential_consistency CHECK (
                    (is_active = TRUE
                        AND session_token_hash IS NOT NULL
                        AND ended_at_utc IS NULL
                        AND end_reason_code IS NULL)
                    OR
                    (is_active = FALSE
                        AND session_token_hash IS NULL
                        AND ended_at_utc IS NOT NULL
                        AND end_reason_code IS NOT NULL
                        AND end_reason_code IN (
                            'IdleTimeout',
                            'AbsoluteMaxCapReached',
                            'ReplacedByNewLogin',
                            'UserLogout',
                            'AdminRevoked'
                        ))
                )
            );

            CREATE UNIQUE INDEX ux_admin_sessions_account_single_active
                ON identity.admin_sessions (admin_account_id)
                WHERE is_active = TRUE;

            CREATE UNIQUE INDEX ux_admin_sessions_session_token_hash
                ON identity.admin_sessions (session_token_hash)
                WHERE session_token_hash IS NOT NULL;

            CREATE INDEX ix_admin_sessions_admin_account_id
                ON identity.admin_sessions (admin_account_id);

            CREATE INDEX ix_admin_sessions_idle_expires_at_utc
                ON identity.admin_sessions (idle_expires_at_utc);

            CREATE INDEX ix_admin_sessions_absolute_expires_at_utc
                ON identity.admin_sessions (absolute_expires_at_utc);

            CREATE TABLE identity.admin_refresh_tokens (
                id uuid NOT NULL,
                session_id uuid NOT NULL,
                token_hash bytea NOT NULL,
                token_family_id uuid NOT NULL,
                parent_token_id uuid NULL,
                created_at_utc timestamp with time zone NOT NULL,
                expires_at_utc timestamp with time zone NOT NULL,
                used_at_utc timestamp with time zone NULL,
                revoked_at_utc timestamp with time zone NULL,
                CONSTRAINT pk_admin_refresh_tokens PRIMARY KEY (id),
                CONSTRAINT uq_admin_refresh_tokens_token_hash UNIQUE (token_hash),
                CONSTRAINT fk_admin_refresh_tokens_session FOREIGN KEY (session_id)
                    REFERENCES identity.admin_sessions (id) ON DELETE RESTRICT,
                CONSTRAINT fk_admin_refresh_tokens_parent FOREIGN KEY (parent_token_id)
                    REFERENCES identity.admin_refresh_tokens (id) ON DELETE RESTRICT,
                CONSTRAINT ck_admin_refresh_tokens_hash_length CHECK (octet_length(token_hash) = 32),
                CONSTRAINT ck_admin_refresh_tokens_expiry_after_creation CHECK (expires_at_utc > created_at_utc),
                CONSTRAINT ck_admin_refresh_tokens_used_after_creation CHECK (
                    used_at_utc IS NULL OR used_at_utc >= created_at_utc
                ),
                CONSTRAINT ck_admin_refresh_tokens_revoked_after_creation CHECK (
                    revoked_at_utc IS NULL OR revoked_at_utc >= created_at_utc
                )
            );

            CREATE INDEX ix_admin_refresh_tokens_session_id
                ON identity.admin_refresh_tokens (session_id);

            CREATE INDEX ix_admin_refresh_tokens_token_family_id
                ON identity.admin_refresh_tokens (token_family_id);

            CREATE INDEX ix_admin_refresh_tokens_expires_at_utc
                ON identity.admin_refresh_tokens (expires_at_utc);

            CREATE UNIQUE INDEX ux_admin_refresh_tokens_parent_token_id
                ON identity.admin_refresh_tokens (parent_token_id)
                WHERE parent_token_id IS NOT NULL;

            RESET ROLE;
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            """
            SET LOCAL ROLE adm001_schema_owner;

            DROP TABLE identity.admin_refresh_tokens;
            DROP TABLE identity.admin_sessions;
            DROP TABLE identity.admin_bootstrap_state;
            DROP TABLE identity.admin_accounts;

            RESET ROLE;
            """);
    }
}
