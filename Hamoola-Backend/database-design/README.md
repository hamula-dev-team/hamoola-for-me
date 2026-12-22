# Hamoola PostgreSQL 18 Schema Isolation & EF Core Module Map

This directory records the database-layer structure and refactoring scripts applied to the `hamoola` PostgreSQL 18 database to align 100% with the `Hamoola-Backend` Modular Monolith (`.agent/rules/01-backend-architecture.md` and `.agent/rules/10-postgres-efcore-governance.md`).

## 1. Module-to-Schema Mapping (6 Isolated Schemas, `0` Cross-Schema FKs)

| PostgreSQL Schema | Backend Module / Bounded Context | Owned Tables | Intra-Schema FKs | Cross-Schema FKs |
| :--- | :--- | :--- | :---: | :---: |
| `administration` | `Administration` | `admin_departments`, `admin_roles`, `admin_permissions`, `admin_permission_dependencies`, `admin_role_permissions`, `admin_staff`, `admin_staff_roles`, `admin_staff_permissions`, `admin_audit_logs`, `system_settings` | Kept intact | **0** |
| `catalog` | `Catalog` (Static Reference) | `arab_nationalities`, `vehicle_unit_types`, `vehicle_body_types`, `license_vehicle_compatibilities` | `fk_lvc_transport_unit_type` | **0** |
| `identity` | `Identity` | `users`, `portals`, `terms_versions`, `user_terms_acceptances`, `user_portal_accounts`, `otp_verifications` | Kept intact | **0** |
| `profiles` | `Profiles` | `identities`, `companies`, `shippers`, `drivers`, `partners`, `vehicles` | Kept intact | **0** |
| `verification` | `Verification` | `requests`, `request_documents`, `id_drafts`, `driver_drafts`, `company_drafts`, `vehicle_drafts` | Kept intact | **0** |
| `fleet` | `Fleet` | `partner_driver_affiliations`, `vehicle_driver_assignments` | `fk_vda_affiliation` | **0** |

## 2. Key Architectural Decisions Applied (`01-schema-isolation-and-catalog-refactor.sql`)

1. **Dedicated `catalog` Schema:** Shared reference tables (`arab_nationalities`, `vehicle_unit_types`, `vehicle_body_types` from `verification`; `license_vehicle_compatibilities` from `fleet`) were consolidated into `catalog` with `catalog.set_updated_at()`.
2. **Zero Cross-Schema Foreign Keys:** All 37 cross-schema foreign keys (external `user_id`, `portal_account_id`, `*_by_staff_id`, `*_by_account_id`, `driver_id`, `transport_partner_id`, `vehicle_id`, `source_request_id`, `target_vehicle_id`, and `catalog` code references) were removed and backed by B-Tree indexes (`CREATE INDEX`). Referential integrity across modules is enforced by `Hamoola-Backend` `Contracts` (`I*Reader`, `I*Coordinator`).
3. **Database-Separability & Cycle Removal:**
   - Removed cross-schema write triggers (`profiles.propagate_driver_status`, `profiles.propagate_partner_status`, `profiles.propagate_vehicle_status`, `profiles.sync_identity_name_to_user`).
   - **Mandatory Backend Implementation Note:** When implementing the `Profiles`, `Fleet`, and `Identity` modules in `Hamoola-Backend`, implement these 4 reactions via post-commit Application / Transactional Outbox event handlers:
     - Driver/Partner/Vehicle status change to `SUSPENDED`/`REVOKED` -> end active `Fleet` assignments & suspend/terminate/cancel `Fleet` affiliations.
     - Verified `profiles.identities` name sync -> update `identity.users` full name via `IUserIdentityCoordinator` (using session GUC `hamoola.allow_verified_name_sync = 'on'` inside the `Identity` transaction).
   - Updated `fleet.validate_vehicle_driver_assignment`, `verification.validate_request`, and `verification.approve_request` (`02-update-catalog-function-refs.sql`) to reference `catalog.license_vehicle_compatibilities`.

## 3. Incremental Policy & Auth Extensions (`03`–`06`)

- `03-add-administration-system-settings.sql`: Added `administration.system_settings` and initial `IDENTITY_OTP` settings.
- `04-add-otp-delivery-provider-setting.sql`: Added `identity.otp.delivery_provider` toggle (`DEV_PREVIEW` / `ANDROID_SMS_GATEWAY`).
- `05-add-full-sms-and-preview-controls.sql`: Added bilingual SMS templates, brand names, `SMS_GATEWAY` URL/timeout controls, and `dev_preview_enabled` toggle.
- `06-add-auth-settings-and-otp-consumed.sql`: Added `identity.otp_verifications.consumed_at` (`chk_otp_consumed_after_verified`) for single-use `setupToken` consumption and seeded `IDENTITY_AUTH` settings (`access_token_minutes`, `max_failed_login_attempts`, `lockout_minutes`, `password_min_length`).
- `07-add-admin-auth-settings.sql`: Seeded dedicated internal staff security settings under `ADMIN_AUTH` (`access_token_minutes`, `max_failed_login_attempts`, `lockout_minutes`, `password_min_length`).
- `08-add-verification-queue-and-drafts.sql`: Extended `verification.requests` (zero cross-schema FKs) with active queue lease fields (`assigned_staff_id`, `assigned_at`, `assignment_expires_at`, `assignment_version`) and saved review draft fields (`review_draft_data`, `review_draft_notes`), allowed reopening `CANCELLED` requests, and added atomic queue functions (`pick_request`, `save_review_draft`, `return_request_to_queue`, `takeover_request`, `close_request`, `release_staff_assignments`, `release_expired_assignments`) paired with `Administration` migration `20261217040000_AddVerificationQueuePermissionAndSettings` (`verification.queue.manage` + `VERIFICATION_QUEUE` settings).
