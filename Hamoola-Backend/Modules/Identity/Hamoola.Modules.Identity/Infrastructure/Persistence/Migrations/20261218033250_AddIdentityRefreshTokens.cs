using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Modules.Identity.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddIdentityRefreshTokens : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                CREATE TABLE IF NOT EXISTS identity.refresh_tokens (
                    id uuid NOT NULL DEFAULT gen_random_uuid(),
                    user_id uuid NOT NULL,
                    portal_account_id uuid NOT NULL,
                    token_family_id uuid NOT NULL,
                    token_hash character varying(128) NOT NULL,
                    client_platform character varying(24) NOT NULL DEFAULT 'WEB',
                    device_id character varying(128),
                    expires_at timestamp with time zone NOT NULL,
                    created_at timestamp with time zone NOT NULL DEFAULT now(),
                    revoked_at timestamp with time zone,
                    replaced_by_token_id uuid,
                    revoke_reason character varying(64),
                    client_ip character varying(64),
                    user_agent character varying(256),
                    CONSTRAINT pk_identity_refresh_tokens PRIMARY KEY (id),
                    CONSTRAINT fk_identity_refresh_tokens_user FOREIGN KEY (user_id)
                        REFERENCES identity.users(id) ON DELETE CASCADE,
                    CONSTRAINT fk_identity_refresh_tokens_account FOREIGN KEY (portal_account_id)
                        REFERENCES identity.user_portal_accounts(id) ON DELETE CASCADE,
                    CONSTRAINT chk_identity_refresh_tokens_token_hash_non_empty CHECK (length(btrim(token_hash)) = 64),
                    CONSTRAINT chk_identity_refresh_tokens_client_platform CHECK (client_platform IN ('WEB', 'MOBILE', 'MOBILE_ANDROID', 'MOBILE_IOS')),
                    CONSTRAINT chk_identity_refresh_tokens_expires_after_created CHECK (expires_at > created_at),
                    CONSTRAINT chk_identity_refresh_tokens_revoked_after_created CHECK (revoked_at IS NULL OR revoked_at >= created_at)
                );

                CREATE UNIQUE INDEX IF NOT EXISTS uq_identity_refresh_tokens_hash
                    ON identity.refresh_tokens (token_hash);

                CREATE INDEX IF NOT EXISTS idx_identity_refresh_tokens_active_user
                    ON identity.refresh_tokens (user_id, expires_at)
                    WHERE revoked_at IS NULL;

                CREATE INDEX IF NOT EXISTS idx_identity_refresh_tokens_family
                    ON identity.refresh_tokens (token_family_id);

                CREATE OR REPLACE FUNCTION identity.revoke_refresh_tokens_on_user_freeze()
                RETURNS trigger
                LANGUAGE plpgsql
                AS $function$
                BEGIN
                    IF NEW.global_status IS DISTINCT FROM OLD.global_status
                       AND NEW.global_status <> 'ACTIVE' THEN
                        UPDATE identity.refresh_tokens
                        SET revoked_at = COALESCE(revoked_at, GREATEST(clock_timestamp(), created_at)),
                            revoke_reason = COALESCE(revoke_reason, 'ACTOR_SUSPENDED')
                        WHERE user_id = NEW.id
                          AND revoked_at IS NULL;
                    END IF;

                    RETURN NEW;
                END;
                $function$;

                DROP TRIGGER IF EXISTS trg_users_revoke_refresh_tokens ON identity.users;
                CREATE TRIGGER trg_users_revoke_refresh_tokens
                    AFTER UPDATE OF global_status ON identity.users
                    FOR EACH ROW EXECUTE FUNCTION identity.revoke_refresh_tokens_on_user_freeze();

                CREATE OR REPLACE FUNCTION identity.revoke_refresh_tokens_on_account_freeze()
                RETURNS trigger
                LANGUAGE plpgsql
                AS $function$
                BEGIN
                    IF NEW.account_status IS DISTINCT FROM OLD.account_status
                       AND NEW.account_status <> 'ACTIVE' THEN
                        UPDATE identity.refresh_tokens
                        SET revoked_at = COALESCE(revoked_at, GREATEST(clock_timestamp(), created_at)),
                            revoke_reason = COALESCE(revoke_reason, 'ACTOR_SUSPENDED')
                        WHERE portal_account_id = NEW.id
                          AND revoked_at IS NULL;
                    END IF;

                    RETURN NEW;
                END;
                $function$;

                DROP TRIGGER IF EXISTS trg_user_portal_accounts_revoke_refresh_tokens ON identity.user_portal_accounts;
                CREATE TRIGGER trg_user_portal_accounts_revoke_refresh_tokens
                    AFTER UPDATE OF account_status ON identity.user_portal_accounts
                    FOR EACH ROW EXECUTE FUNCTION identity.revoke_refresh_tokens_on_account_freeze();
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DROP TRIGGER IF EXISTS trg_user_portal_accounts_revoke_refresh_tokens ON identity.user_portal_accounts;
                DROP TRIGGER IF EXISTS trg_users_revoke_refresh_tokens ON identity.users;
                DROP FUNCTION IF EXISTS identity.revoke_refresh_tokens_on_account_freeze();
                DROP FUNCTION IF EXISTS identity.revoke_refresh_tokens_on_user_freeze();
                DROP TABLE IF EXISTS identity.refresh_tokens;
                """);
        }
    }
}
