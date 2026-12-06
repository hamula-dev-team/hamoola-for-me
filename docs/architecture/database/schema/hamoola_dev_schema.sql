--
-- PostgreSQL database dump
--

\restrict f8VdT32l03WeExv74r6cMkHkG3Fk6k9rfpShDu9sVpoH2gBk6yVRZkSdbMw6Suu

-- Dumped from database version 18.7
-- Dumped by pg_dump version 18.7

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: administration; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA administration;


--
-- Name: identity; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA identity;


--
-- Name: transport_resources; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA transport_resources;


--
-- Name: user_management; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA user_management;


--
-- Name: btree_gist; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;


--
-- Name: EXTENSION btree_gist; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION btree_gist IS 'support for indexing common datatypes in GiST';


--
-- Name: prevent_account_type_mutation(); Type: FUNCTION; Schema: user_management; Owner: -
--

CREATE FUNCTION user_management.prevent_account_type_mutation() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
                BEGIN
                    IF NEW.account_type IS DISTINCT FROM OLD.account_type THEN
                        RAISE EXCEPTION 'AccountType is immutable and cannot be changed after account creation (OLD=%, NEW=%).', OLD.account_type, NEW.account_type
                            USING ERRCODE = 'check_violation';
                    END IF;
                    RETURN NEW;
                END;
                $$;


--
-- Name: trg_prevent_new_legacy_license_version(); Type: FUNCTION; Schema: user_management; Owner: -
--

CREATE FUNCTION user_management.trg_prevent_new_legacy_license_version() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
                BEGIN
                    IF (TG_OP = 'INSERT') THEN
                        IF (NEW.is_legacy_record = true) THEN
                            RAISE EXCEPTION 'LegacyRecordViolation: New transport_company_license_versions rows cannot be inserted with is_legacy_record = true (id: %).',
                                NEW.id
                            USING ERRCODE = '23514';
                        END IF;
                        RETURN NEW;
                    ELSIF (TG_OP = 'UPDATE') THEN
                        IF (OLD.is_legacy_record = false AND NEW.is_legacy_record = true) THEN
                            RAISE EXCEPTION 'LegacyRecordViolation: Modern transport_company_license_versions row (id: %) cannot be converted to is_legacy_record = true.',
                                NEW.id
                            USING ERRCODE = '23514';
                        END IF;
                        IF (OLD.is_legacy_record = true AND NEW.is_legacy_record = false) THEN
                            RAISE EXCEPTION 'LegacyRecordViolation: Historical transport_company_license_versions row (id: %) cannot be promoted to non-legacy operational status.',
                                NEW.id
                            USING ERRCODE = '23514';
                        END IF;
                        RETURN NEW;
                    END IF;
                    RETURN NULL;
                END;
                $$;


--
-- Name: trg_prevent_terminal_draft_mutation(); Type: FUNCTION; Schema: user_management; Owner: -
--

CREATE FUNCTION user_management.trg_prevent_terminal_draft_mutation() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
                BEGIN
                    IF (TG_OP = 'DELETE') THEN
                        IF (OLD.draft_status IN (4, 5)) THEN
                            RAISE EXCEPTION 'ImmutableDraftException: Cannot delete an approved or final-rejected draft (id: %, status: %).',
                                OLD.id, OLD.draft_status
                            USING ERRCODE = '23514';
                        END IF;
                        RETURN OLD;
                    ELSIF (TG_OP = 'UPDATE') THEN
                        IF (OLD.draft_status IN (4, 5)) THEN
                            RAISE EXCEPTION 'ImmutableDraftException: Cannot update or mutate an approved or final-rejected draft (id: %, status: %).',
                                OLD.id, OLD.draft_status
                            USING ERRCODE = '23514';
                        END IF;
                        RETURN NEW;
                    END IF;
                    RETURN NULL;
                END;
                $$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: __EFMigrationsHistory; Type: TABLE; Schema: administration; Owner: -
--

CREATE TABLE administration."__EFMigrationsHistory" (
    "MigrationId" character varying(150) NOT NULL,
    "ProductVersion" character varying(32) NOT NULL
);


--
-- Name: admin_audit_logs; Type: TABLE; Schema: administration; Owner: -
--

CREATE TABLE administration.admin_audit_logs (
    id uuid NOT NULL,
    performed_by_user_id uuid NOT NULL,
    performed_by_role character varying(100) NOT NULL,
    action character varying(100) NOT NULL,
    target_type character varying(100) NOT NULL,
    target_id character varying(100),
    details character varying(2000),
    metadata_json text,
    ip_address character varying(50) NOT NULL,
    severity character varying(50) NOT NULL,
    timestamp_utc timestamp with time zone NOT NULL
);


--
-- Name: admin_override_operations; Type: TABLE; Schema: administration; Owner: -
--

CREATE TABLE administration.admin_override_operations (
    id uuid NOT NULL,
    case_id uuid NOT NULL,
    super_admin_id uuid NOT NULL,
    super_admin_name character varying(200) NOT NULL,
    operation_type character varying(50) NOT NULL,
    justification character varying(1000) NOT NULL,
    details_payload text,
    executed_at_utc timestamp with time zone NOT NULL
);


--
-- Name: document_audit_records; Type: TABLE; Schema: administration; Owner: -
--

CREATE TABLE administration.document_audit_records (
    id uuid NOT NULL,
    case_id uuid NOT NULL,
    document_id uuid NOT NULL,
    reviewer_id uuid NOT NULL,
    status character varying(50) NOT NULL,
    reason_code character varying(100),
    reviewer_notes character varying(1000),
    audited_at_utc timestamp with time zone NOT NULL
);


--
-- Name: rejection_reason_items; Type: TABLE; Schema: administration; Owner: -
--

CREATE TABLE administration.rejection_reason_items (
    id uuid NOT NULL,
    decision_id uuid NOT NULL,
    target_type character varying(50) NOT NULL,
    target_identifier character varying(100),
    reason_code character varying(100) NOT NULL,
    description character varying(1000) NOT NULL,
    requires_replacement boolean NOT NULL
);


--
-- Name: system_settings; Type: TABLE; Schema: administration; Owner: -
--

CREATE TABLE administration.system_settings (
    key character varying(100) NOT NULL,
    value character varying(2000) NOT NULL,
    description character varying(500) NOT NULL,
    updated_at_utc timestamp with time zone NOT NULL,
    updated_by_user_id uuid NOT NULL
);


--
-- Name: vehicle_combination_compatibility_reviews; Type: TABLE; Schema: administration; Owner: -
--

CREATE TABLE administration.vehicle_combination_compatibility_reviews (
    id uuid NOT NULL,
    vehicle_combination_id uuid CONSTRAINT vehicle_combination_compatibili_vehicle_combination_id_not_null NOT NULL,
    tractor_case_id uuid,
    trailer_case_id uuid,
    is_compatible boolean CONSTRAINT vehicle_combination_compatibility_review_is_compatible_not_null NOT NULL,
    reviewed_by_admin_id uuid CONSTRAINT vehicle_combination_compatibility_reviewed_by_admin_id_not_null NOT NULL,
    reviewed_by_admin_name character varying(200) CONSTRAINT vehicle_combination_compatibili_reviewed_by_admin_name_not_null NOT NULL,
    reviewed_at_utc timestamp with time zone CONSTRAINT vehicle_combination_compatibility_revi_reviewed_at_utc_not_null NOT NULL,
    notes character varying(1000),
    attempt_number integer CONSTRAINT vehicle_combination_compatibility_revie_attempt_number_not_null NOT NULL
);


--
-- Name: verification_cases; Type: TABLE; Schema: administration; Owner: -
--

CREATE TABLE administration.verification_cases (
    id uuid NOT NULL,
    verification_request_id uuid NOT NULL,
    user_id uuid NOT NULL,
    user_profile_id uuid NOT NULL,
    snapshot_id uuid NOT NULL,
    account_type character varying(50) NOT NULL,
    submission_number integer NOT NULL,
    full_name character varying(200) NOT NULL,
    phone_number character varying(50) NOT NULL,
    status character varying(50) NOT NULL,
    active_claim_id uuid,
    submitted_at_utc timestamp with time zone NOT NULL,
    created_at_utc timestamp with time zone NOT NULL,
    completed_at_utc timestamp with time zone,
    last_reopened_at_utc timestamp with time zone,
    reopen_count integer NOT NULL,
    concurrency_version bigint NOT NULL,
    draft_subject_type character varying(50),
    vehicle_combination_id uuid,
    CONSTRAINT ck_verification_cases_valid_account_type CHECK (((account_type)::text = ANY (ARRAY[('Customer'::character varying)::text, ('IndividualMerchant'::character varying)::text, ('CompanyMerchant'::character varying)::text, ('Driver'::character varying)::text, ('TransportOffice'::character varying)::text, ('TransportCompany'::character varying)::text]))),
    CONSTRAINT ck_verification_cases_valid_draft_subject_type CHECK (((draft_subject_type IS NULL) OR ((draft_subject_type)::text = ANY (ARRAY[('PersonalIdentity'::character varying)::text, ('DriverLicense'::character varying)::text, ('VehicleIntegrated'::character varying)::text, ('VehicleTractor'::character varying)::text, ('VehicleTrailer'::character varying)::text, ('IndividualMerchantCommercial'::character varying)::text, ('CompanyMerchantCommercial'::character varying)::text, ('TransportOfficeFoundation'::character varying)::text, ('TransportOfficeCargoOfficeLicense'::character varying)::text, ('TransportOfficeCargoAgencyLicense'::character varying)::text, ('TransportCompanyFoundation'::character varying)::text, ('TransportCompanyLicense'::character varying)::text]))))
);


--
-- Name: verification_claims; Type: TABLE; Schema: administration; Owner: -
--

CREATE TABLE administration.verification_claims (
    id uuid NOT NULL,
    case_id uuid NOT NULL,
    reviewer_id uuid NOT NULL,
    reviewer_name character varying(200) NOT NULL,
    claimed_at_utc timestamp with time zone NOT NULL,
    expires_at_utc timestamp with time zone NOT NULL,
    released_at_utc timestamp with time zone,
    status character varying(50) NOT NULL,
    extension_count integer NOT NULL,
    release_reason character varying(500),
    concurrency_version bigint NOT NULL
);


--
-- Name: verification_decisions; Type: TABLE; Schema: administration; Owner: -
--

CREATE TABLE administration.verification_decisions (
    id uuid NOT NULL,
    case_id uuid NOT NULL,
    reviewer_id uuid NOT NULL,
    reviewer_name character varying(200) NOT NULL,
    decision_type character varying(50) NOT NULL,
    processing_status character varying(50) NOT NULL,
    review_notes character varying(2000),
    decided_at_utc timestamp with time zone NOT NULL,
    completed_at_utc timestamp with time zone,
    retry_count integer NOT NULL,
    last_failure_error character varying(2000),
    next_retry_at_utc timestamp with time zone,
    is_exhausted boolean NOT NULL,
    last_attempt_at_utc timestamp with time zone,
    lease_expires_at_utc timestamp with time zone,
    lease_owner character varying(100),
    lease_token uuid,
    target_activity_kind character varying(50),
    target_draft_id uuid
);


--
-- Name: AspNetRoleClaims; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity."AspNetRoleClaims" (
    "Id" integer NOT NULL,
    "RoleId" uuid NOT NULL,
    "ClaimType" text,
    "ClaimValue" text
);


--
-- Name: AspNetRoleClaims_Id_seq; Type: SEQUENCE; Schema: identity; Owner: -
--

ALTER TABLE identity."AspNetRoleClaims" ALTER COLUMN "Id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME identity."AspNetRoleClaims_Id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: AspNetRoles; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity."AspNetRoles" (
    "Id" uuid NOT NULL,
    "Name" character varying(256),
    "NormalizedName" character varying(256),
    "ConcurrencyStamp" text
);


--
-- Name: AspNetUserClaims; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity."AspNetUserClaims" (
    "Id" integer NOT NULL,
    "UserId" uuid NOT NULL,
    "ClaimType" text,
    "ClaimValue" text
);


--
-- Name: AspNetUserClaims_Id_seq; Type: SEQUENCE; Schema: identity; Owner: -
--

ALTER TABLE identity."AspNetUserClaims" ALTER COLUMN "Id" ADD GENERATED BY DEFAULT AS IDENTITY (
    SEQUENCE NAME identity."AspNetUserClaims_Id_seq"
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: AspNetUserLogins; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity."AspNetUserLogins" (
    "LoginProvider" text NOT NULL,
    "ProviderKey" text NOT NULL,
    "ProviderDisplayName" text,
    "UserId" uuid NOT NULL
);


--
-- Name: AspNetUserRoles; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity."AspNetUserRoles" (
    "UserId" uuid NOT NULL,
    "RoleId" uuid NOT NULL
);


--
-- Name: AspNetUserTokens; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity."AspNetUserTokens" (
    "UserId" uuid NOT NULL,
    "LoginProvider" text NOT NULL,
    "Name" text NOT NULL,
    "Value" text
);


--
-- Name: AspNetUsers; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity."AspNetUsers" (
    "Id" uuid NOT NULL,
    "CreatedAt" timestamp with time zone NOT NULL,
    "UserName" character varying(256),
    "NormalizedUserName" character varying(256),
    "Email" character varying(256),
    "NormalizedEmail" character varying(256),
    "EmailConfirmed" boolean NOT NULL,
    "PasswordHash" text,
    "SecurityStamp" text,
    "ConcurrencyStamp" text,
    "PhoneNumber" text,
    "PhoneNumberConfirmed" boolean NOT NULL,
    "TwoFactorEnabled" boolean NOT NULL,
    "LockoutEnd" timestamp with time zone,
    "LockoutEnabled" boolean NOT NULL,
    "AccessFailedCount" integer NOT NULL,
    "IsEnabled" boolean DEFAULT true NOT NULL,
    account_status integer DEFAULT 1 NOT NULL,
    CONSTRAINT chk_aspnetusers_account_status_is_enabled_sync CHECK ((((account_status = 3) AND ("IsEnabled" = false)) OR ((account_status = ANY (ARRAY[1, 2])) AND ("IsEnabled" = true))))
);


--
-- Name: __EFMigrationsHistory; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity."__EFMigrationsHistory" (
    "MigrationId" character varying(150) NOT NULL,
    "ProductVersion" character varying(32) NOT NULL
);


--
-- Name: otp_challenges; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity.otp_challenges (
    id uuid NOT NULL,
    registration_binding_id uuid NOT NULL,
    phone_number character varying(20) NOT NULL,
    code_hash character varying(256) NOT NULL,
    hmac_key_version character varying(50) NOT NULL,
    expires_at_utc timestamp with time zone NOT NULL,
    resend_available_at_utc timestamp with time zone NOT NULL,
    attempt_count integer DEFAULT 0 NOT NULL,
    resend_count integer DEFAULT 0 NOT NULL,
    state integer DEFAULT 0 NOT NULL,
    is_consumed boolean DEFAULT false NOT NULL,
    consumed_at_utc timestamp with time zone,
    created_at_utc timestamp with time zone NOT NULL
);


--
-- Name: otp_send_logs; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity.otp_send_logs (
    id uuid NOT NULL,
    phone_number character varying(20) NOT NULL,
    sent_at_utc timestamp with time zone NOT NULL
);


--
-- Name: password_recoveries; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity.password_recoveries (
    id uuid NOT NULL,
    user_id uuid,
    phone_number character varying(20) NOT NULL,
    otp_hash bytea,
    recovery_token_hash bytea,
    can_verify_otp boolean DEFAULT true NOT NULL,
    failed_attempts integer DEFAULT 0 NOT NULL,
    is_completed boolean DEFAULT false NOT NULL,
    created_at_utc timestamp with time zone NOT NULL,
    expires_at_utc timestamp with time zone NOT NULL,
    resend_available_at_utc timestamp with time zone NOT NULL,
    recovery_token_expires_at_utc timestamp with time zone
);


--
-- Name: password_recovery_send_logs; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity.password_recovery_send_logs (
    id uuid NOT NULL,
    phone_number character varying(20) NOT NULL,
    sent_at_utc timestamp with time zone NOT NULL
);


--
-- Name: phone_lockouts; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity.phone_lockouts (
    phone_number character varying(20) NOT NULL,
    lockout_level integer DEFAULT 1 NOT NULL,
    locked_until_utc timestamp with time zone NOT NULL,
    created_at_utc timestamp with time zone NOT NULL,
    updated_at_utc timestamp with time zone NOT NULL
);


--
-- Name: provisioning_requests; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity.provisioning_requests (
    provisioning_request_id uuid NOT NULL,
    registration_binding_id uuid NOT NULL,
    identity_user_id uuid NOT NULL,
    request_fingerprint bytea NOT NULL,
    phone_number_e164 character varying(20) NOT NULL,
    created_at_utc timestamp with time zone NOT NULL
);


--
-- Name: refresh_tokens; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity.refresh_tokens (
    id uuid NOT NULL,
    session_id uuid NOT NULL,
    token_hash bytea NOT NULL,
    token_family_id uuid NOT NULL,
    replaced_by_token_id uuid,
    rotated_at_utc timestamp with time zone,
    is_revoked boolean DEFAULT false NOT NULL,
    created_at_utc timestamp with time zone NOT NULL,
    expires_at_utc timestamp with time zone NOT NULL,
    revoked_at_utc timestamp with time zone
);


--
-- Name: user_sessions; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity.user_sessions (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    device_id character varying(100) NOT NULL,
    device_name character varying(150),
    ip_address character varying(50),
    user_agent character varying(500),
    is_active boolean DEFAULT true NOT NULL,
    is_administrative_session boolean DEFAULT false NOT NULL,
    created_at_utc timestamp with time zone NOT NULL,
    last_activity_at_utc timestamp with time zone NOT NULL,
    expires_at_utc timestamp with time zone NOT NULL,
    refresh_token_expires_at_utc timestamp with time zone NOT NULL,
    revoked_at_utc timestamp with time zone,
    revoke_reason character varying(250)
);


--
-- Name: verification_proofs; Type: TABLE; Schema: identity; Owner: -
--

CREATE TABLE identity.verification_proofs (
    id uuid NOT NULL,
    registration_binding_id uuid NOT NULL,
    phone_number_e164 character varying(20) NOT NULL,
    encrypted_proof bytea,
    proof_digest character varying(128) NOT NULL,
    key_version character varying(50) NOT NULL,
    encryption_key_version character varying(50) NOT NULL,
    is_consumed boolean DEFAULT false NOT NULL,
    expires_at_utc timestamp with time zone NOT NULL,
    consumed_at_utc timestamp with time zone,
    created_at_utc timestamp with time zone NOT NULL
);


--
-- Name: __EFMigrationsHistory; Type: TABLE; Schema: transport_resources; Owner: -
--

CREATE TABLE transport_resources."__EFMigrationsHistory" (
    "MigrationId" character varying(150) NOT NULL,
    "ProductVersion" character varying(32) NOT NULL
);


--
-- Name: vehicle_combinations; Type: TABLE; Schema: transport_resources; Owner: -
--

CREATE TABLE transport_resources.vehicle_combinations (
    id uuid NOT NULL,
    owner_user_profile_id uuid NOT NULL,
    tractor_vehicle_id uuid NOT NULL,
    trailer_vehicle_id uuid NOT NULL,
    compatibility_status character varying(30) NOT NULL,
    compatibility_reviewed_by_admin_id uuid,
    compatibility_reviewed_at_utc timestamp with time zone,
    compatibility_notes character varying(1000),
    is_active boolean DEFAULT false NOT NULL,
    official_version integer DEFAULT 0 NOT NULL,
    replaced_combination_id uuid,
    replaced_by_combination_id uuid,
    created_at_utc timestamp with time zone NOT NULL,
    updated_at_utc timestamp with time zone NOT NULL
);


--
-- Name: vehicle_documents; Type: TABLE; Schema: transport_resources; Owner: -
--

CREATE TABLE transport_resources.vehicle_documents (
    id uuid NOT NULL,
    vehicle_draft_id uuid NOT NULL,
    owner_user_profile_id uuid NOT NULL,
    document_type character varying(50) NOT NULL,
    file_name character varying(255) NOT NULL,
    mime_type character varying(100) NOT NULL,
    file_size_bytes bigint NOT NULL,
    storage_path character varying(500) NOT NULL,
    sha256_hash character varying(64) NOT NULL,
    document_status character varying(50) DEFAULT 'Uploaded'::character varying NOT NULL,
    rejection_reason character varying(500),
    replaced_by_document_id uuid,
    created_at_utc timestamp with time zone NOT NULL,
    updated_at_utc timestamp with time zone NOT NULL
);


--
-- Name: vehicle_drafts; Type: TABLE; Schema: transport_resources; Owner: -
--

CREATE TABLE transport_resources.vehicle_drafts (
    id uuid NOT NULL,
    owner_user_profile_id uuid NOT NULL,
    owner_user_id uuid NOT NULL,
    draft_subject_type character varying(50) NOT NULL,
    target_vehicle_id uuid,
    target_combination_id uuid,
    draft_status character varying(50) DEFAULT 'Draft'::character varying NOT NULL,
    payload_json jsonb,
    edit_version integer DEFAULT 1 NOT NULL,
    last_activity_at_utc timestamp with time zone NOT NULL,
    frozen_at_utc timestamp with time zone,
    resumed_at_utc timestamp with time zone,
    created_at_utc timestamp with time zone NOT NULL,
    updated_at_utc timestamp with time zone NOT NULL,
    concurrency_version integer DEFAULT 1 NOT NULL
);


--
-- Name: vehicle_snapshot_documents; Type: TABLE; Schema: transport_resources; Owner: -
--

CREATE TABLE transport_resources.vehicle_snapshot_documents (
    id uuid NOT NULL,
    snapshot_id uuid NOT NULL,
    document_id uuid NOT NULL,
    document_type character varying(50) NOT NULL,
    file_name character varying(255) NOT NULL,
    mime_type character varying(100) NOT NULL,
    file_size_bytes bigint NOT NULL,
    storage_path character varying(500) NOT NULL,
    sha256_hash character varying(64) NOT NULL,
    captured_at_utc timestamp with time zone NOT NULL
);


--
-- Name: vehicle_verification_requests; Type: TABLE; Schema: transport_resources; Owner: -
--

CREATE TABLE transport_resources.vehicle_verification_requests (
    id uuid NOT NULL,
    vehicle_draft_id uuid NOT NULL,
    owner_user_profile_id uuid NOT NULL,
    snapshot_id uuid NOT NULL,
    vehicle_combination_id uuid,
    submission_number integer NOT NULL,
    draft_subject_type character varying(50) NOT NULL,
    request_status character varying(50) DEFAULT 'Submitted'::character varying NOT NULL,
    reviewer_admin_id uuid,
    decided_at_utc timestamp with time zone,
    rejection_reason_summary character varying(1000),
    ingestion_status character varying(50) DEFAULT 'NotAttempted'::character varying NOT NULL,
    ingestion_case_id uuid,
    ingestion_attempt_count integer DEFAULT 0 NOT NULL,
    last_ingestion_error character varying(2000),
    submitted_at_utc timestamp with time zone NOT NULL,
    created_at_utc timestamp with time zone NOT NULL,
    updated_at_utc timestamp with time zone NOT NULL
);


--
-- Name: vehicle_verification_snapshots; Type: TABLE; Schema: transport_resources; Owner: -
--

CREATE TABLE transport_resources.vehicle_verification_snapshots (
    id uuid NOT NULL,
    vehicle_draft_id uuid NOT NULL,
    owner_user_profile_id uuid NOT NULL,
    target_vehicle_id uuid,
    vehicle_combination_id uuid,
    submission_number integer NOT NULL,
    draft_subject_type character varying(50) NOT NULL,
    snapshot_data_payload jsonb NOT NULL,
    snapshot_sha256 character varying(64) NOT NULL,
    captured_at_utc timestamp with time zone NOT NULL
);


--
-- Name: vehicles; Type: TABLE; Schema: transport_resources; Owner: -
--

CREATE TABLE transport_resources.vehicles (
    id uuid NOT NULL,
    owner_user_profile_id uuid NOT NULL,
    owner_user_id uuid NOT NULL,
    unit_role character varying(30) NOT NULL,
    vehicle_type character varying(50) NOT NULL,
    make character varying(100),
    model character varying(100),
    manufacture_year integer NOT NULL,
    plate_number character varying(50) NOT NULL,
    chassis_number character varying(100) NOT NULL,
    color character varying(50),
    trailer_type character varying(50),
    body_type character varying(50) NOT NULL,
    max_payload_kg numeric(12,2) NOT NULL,
    input_payload_unit character varying(20) NOT NULL,
    volume_capacity_cubic_meters numeric(10,2) NOT NULL,
    registration_card_number character varying(100),
    registration_issuing_authority character varying(150),
    registration_issue_date date,
    registration_expiry_date date,
    ownership_proof_type character varying(50),
    is_approved boolean DEFAULT false NOT NULL,
    is_active boolean DEFAULT false NOT NULL,
    official_version integer DEFAULT 0 NOT NULL,
    approved_snapshot_id uuid,
    replaced_by_vehicle_id uuid,
    created_at_utc timestamp with time zone NOT NULL,
    updated_at_utc timestamp with time zone NOT NULL
);


--
-- Name: __EFMigrationsHistory; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management."__EFMigrationsHistory" (
    "MigrationId" character varying(150) NOT NULL,
    "ProductVersion" character varying(32) NOT NULL
);


--
-- Name: authorized_representatives; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.authorized_representatives (
    id uuid NOT NULL,
    company_merchant_profile_id uuid NOT NULL,
    full_name character varying(200) NOT NULL,
    identity_document_type character varying(50) NOT NULL,
    identity_document_number character varying(100) NOT NULL,
    representative_capacity character varying(100) NOT NULL,
    authorization_document_id uuid,
    authorization_expiry_date date,
    is_identity_approved boolean DEFAULT false NOT NULL,
    updated_at_utc timestamp with time zone NOT NULL,
    approved_identity_snapshot_id uuid,
    approved_identity_version integer DEFAULT 0 NOT NULL,
    document_number character varying(100),
    issue_date date,
    issuing_authority character varying(200),
    representation_basis character varying(50),
    representative_status character varying(30) DEFAULT 'Pending'::character varying NOT NULL,
    scope_of_powers character varying(1000),
    suspended_at_utc timestamp with time zone,
    suspended_by_admin_id uuid,
    suspension_reason character varying(1000),
    validity_start_date date
);


--
-- Name: commercial_activity_catalog; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.commercial_activity_catalog (
    id uuid NOT NULL,
    code character varying(50) NOT NULL,
    name_ar character varying(200) NOT NULL,
    name_en character varying(200) NOT NULL,
    category character varying(50) NOT NULL,
    is_eligible_for_merchant boolean DEFAULT true NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at_utc timestamp with time zone NOT NULL,
    updated_at_utc timestamp with time zone NOT NULL
);


--
-- Name: company_legal_form_catalog; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.company_legal_form_catalog (
    id uuid NOT NULL,
    code character varying(60) NOT NULL,
    name_ar character varying(150) NOT NULL,
    name_en character varying(150) NOT NULL,
    required_document_types_json jsonb CONSTRAINT company_legal_form_catalog_required_document_types_jso_not_null NOT NULL,
    optional_document_types_json jsonb CONSTRAINT company_legal_form_catalog_optional_document_types_jso_not_null NOT NULL,
    allows_combined_formation_document boolean DEFAULT true CONSTRAINT company_legal_form_catalog_allows_combined_formation_d_not_null NOT NULL,
    requires_custom_name_input boolean DEFAULT false NOT NULL,
    requires_manual_admin_review boolean DEFAULT false CONSTRAINT company_legal_form_catalog_requires_manual_admin_revie_not_null NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    display_order integer NOT NULL,
    created_at_utc timestamp with time zone NOT NULL,
    updated_at_utc timestamp with time zone NOT NULL
);


--
-- Name: company_merchant_profiles; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.company_merchant_profiles (
    user_profile_id uuid NOT NULL,
    company_legal_name character varying(200),
    trade_name character varying(200),
    legal_form character varying(100),
    commercial_registration_number character varying(50),
    tax_number character varying(50),
    primary_activity_code character varying(50),
    secondary_activity_summary character varying(500),
    issuing_office character varying(200),
    registration_date date,
    renewal_or_expiry_date date,
    governorate character varying(100),
    registered_address character varying(300),
    official_email character varying(200),
    official_phone character varying(30),
    business_description character varying(1000),
    is_commercial_approved boolean DEFAULT false NOT NULL,
    approved_commercial_snapshot_id uuid,
    approved_at_utc timestamp with time zone,
    updated_at_utc timestamp with time zone NOT NULL,
    company_purpose character varying(1000),
    district character varying(100),
    legal_form_code character varying(60),
    other_legal_form_name character varying(200),
    registered_activities_text character varying(2000),
    registered_capital numeric(18,2)
);


--
-- Name: document_upload_operations; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.document_upload_operations (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    user_profile_id uuid NOT NULL,
    draft_id uuid,
    operation_kind character varying(50) NOT NULL,
    document_type character varying(50) NOT NULL,
    account_type character varying(50) NOT NULL,
    target_document_id uuid NOT NULL,
    replaced_document_id uuid,
    replaced_storage_path character varying(500),
    original_file_name character varying(255) NOT NULL,
    declared_content_type character varying(100) NOT NULL,
    verified_mime_type character varying(100),
    verified_extension character varying(20),
    file_size_bytes bigint NOT NULL,
    sha256_hash character varying(64),
    temp_relative_path character varying(500),
    permanent_relative_path character varying(500),
    expected_edit_version integer,
    status character varying(50) NOT NULL,
    failure_reason character varying(200),
    error_details character varying(2000),
    is_permanent_failure boolean DEFAULT false NOT NULL,
    is_exhausted boolean DEFAULT false NOT NULL,
    retry_count integer DEFAULT 0 NOT NULL,
    next_retry_at_utc timestamp with time zone,
    lease_owner character varying(100),
    lease_expires_at_utc timestamp with time zone,
    concurrency_version integer DEFAULT 1 NOT NULL,
    created_at_utc timestamp with time zone NOT NULL,
    updated_at_utc timestamp with time zone NOT NULL,
    completed_at_utc timestamp with time zone,
    compensated_at_utc timestamp with time zone,
    replaced_document_previous_status character varying(50)
);


--
-- Name: driver_license_drafts; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.driver_license_drafts (
    id uuid NOT NULL,
    user_profile_id uuid NOT NULL,
    draft_status character varying(50) DEFAULT 'Draft'::character varying NOT NULL,
    license_number character varying(64),
    license_type character varying(50),
    issue_date date,
    expiry_date date,
    issuing_authority character varying(150),
    edit_version integer DEFAULT 1 NOT NULL,
    last_activity_at_utc timestamp with time zone NOT NULL,
    frozen_at_utc timestamp with time zone,
    resumed_at_utc timestamp with time zone,
    created_at_utc timestamp with time zone NOT NULL,
    updated_at_utc timestamp with time zone NOT NULL,
    concurrency_version integer DEFAULT 1 NOT NULL,
    CONSTRAINT ck_driver_license_drafts_valid_license_type CHECK (((license_type IS NULL) OR ((license_type)::text = ANY (ARRAY[('HeavyTransport'::character varying)::text, ('PublicWorksVehicles'::character varying)::text, ('LightTransport'::character varying)::text]))))
);


--
-- Name: driver_profiles; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.driver_profiles (
    user_profile_id uuid NOT NULL,
    driver_license_number character varying(50),
    license_expiry_date date,
    license_type character varying(50),
    updated_at_utc timestamp with time zone NOT NULL,
    approved_license_snapshot_id uuid,
    is_driver_license_approved boolean DEFAULT false NOT NULL,
    license_issue_date date,
    license_issuing_authority character varying(150),
    official_license_version integer DEFAULT 0 NOT NULL
);


--
-- Name: individual_merchant_profiles; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.individual_merchant_profiles (
    user_profile_id uuid NOT NULL,
    business_name character varying(200),
    commercial_registration_number character varying(50),
    primary_activity_code character varying(50),
    business_activity_name character varying(200),
    issuing_office character varying(200),
    registration_date date,
    renewal_or_expiry_date date,
    registered_address character varying(300),
    city character varying(100),
    business_description character varying(1000),
    tax_number character varying(50),
    is_commercial_approved boolean DEFAULT false NOT NULL,
    approved_commercial_snapshot_id uuid,
    approved_at_utc timestamp with time zone,
    updated_at_utc timestamp with time zone NOT NULL
);


--
-- Name: individual_profiles; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.individual_profiles (
    user_profile_id uuid NOT NULL,
    national_id_number character varying(50),
    birth_date date,
    nationality character varying(50),
    updated_at_utc timestamp with time zone NOT NULL
);


--
-- Name: merchant_selected_activities; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.merchant_selected_activities (
    id uuid NOT NULL,
    user_profile_id uuid NOT NULL,
    activity_catalog_id uuid NOT NULL,
    created_at_utc timestamp with time zone NOT NULL
);


--
-- Name: profile_documents; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.profile_documents (
    id uuid NOT NULL,
    user_profile_id uuid NOT NULL,
    document_type character varying(50) NOT NULL,
    file_name character varying(255) NOT NULL,
    mime_type character varying(100) NOT NULL,
    file_size_bytes bigint NOT NULL,
    storage_path character varying(500) NOT NULL,
    sha256_hash character varying(64) NOT NULL,
    document_number character varying(100),
    issue_date date,
    expiry_date date,
    document_status character varying(50) DEFAULT 'Uploaded'::character varying NOT NULL,
    rejection_reason character varying(500),
    created_at_utc timestamp with time zone NOT NULL,
    updated_at_utc timestamp with time zone NOT NULL
);


--
-- Name: registration_operations; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.registration_operations (
    idempotency_key uuid NOT NULL,
    request_fingerprint character varying(128) NOT NULL,
    fingerprint_key_version character varying(64) NOT NULL,
    registration_binding_id uuid NOT NULL,
    registration_access_token_hash bytea NOT NULL,
    encrypted_registration_access_token bytea,
    token_encryption_key_version character varying(64) NOT NULL,
    encrypted_verification_proof bytea,
    proof_encryption_key_version character varying(64),
    verification_proof_expires_at_utc timestamp with time zone,
    registration_access_token_expires_at_utc timestamp with time zone CONSTRAINT registration_operations_registration_access_token_expi_not_null NOT NULL,
    idempotency_expires_at_utc timestamp with time zone NOT NULL,
    masked_phone_number character varying(30) NOT NULL,
    otp_expires_at_utc timestamp with time zone NOT NULL,
    resend_available_at_utc timestamp with time zone NOT NULL,
    otp_dispatch_succeeded boolean NOT NULL
);


--
-- Name: registration_processes; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.registration_processes (
    registration_binding_id uuid NOT NULL,
    provisioning_request_id uuid NOT NULL,
    identity_user_id uuid,
    account_type character varying(50) NOT NULL,
    full_name character varying(200) NOT NULL,
    phone_number_e164 character varying(20),
    status character varying(50) NOT NULL,
    terms_accepted boolean NOT NULL,
    terms_version character varying(50) NOT NULL,
    terms_accepted_at_utc timestamp with time zone NOT NULL,
    retry_count integer NOT NULL,
    last_error character varying(2000),
    next_retry_at_utc timestamp with time zone,
    created_at_utc timestamp with time zone NOT NULL,
    updated_at_utc timestamp with time zone NOT NULL,
    registration_channel character varying(40),
    CONSTRAINT ck_registration_processes_valid_account_type CHECK (((account_type)::text = ANY (ARRAY[('Customer'::character varying)::text, ('IndividualMerchant'::character varying)::text, ('CompanyMerchant'::character varying)::text, ('Driver'::character varying)::text, ('TransportOffice'::character varying)::text, ('TransportCompany'::character varying)::text])))
);


--
-- Name: transport_company_foundation_drafts; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.transport_company_foundation_drafts (
    id uuid NOT NULL,
    transport_company_profile_id uuid CONSTRAINT transport_company_foundatio_transport_company_profile__not_null NOT NULL,
    cycle_number integer DEFAULT 1 NOT NULL,
    edit_version integer DEFAULT 1 NOT NULL,
    draft_status integer DEFAULT 1 NOT NULL,
    company_name_ar character varying(200),
    company_name_en character varying(200),
    legal_form_id uuid,
    commercial_registration_number character varying(50),
    commercial_registration_expiry_date date,
    tax_number character varying(50),
    commercial_registration_document_id uuid,
    rejection_reason text,
    action_required_notes text,
    submitted_at_utc timestamp with time zone,
    reviewed_at_utc timestamp with time zone,
    reviewed_by_admin_id uuid,
    created_at_utc timestamp with time zone NOT NULL,
    updated_at_utc timestamp with time zone NOT NULL,
    CONSTRAINT chk_company_foundation_draft_validity_consistency CHECK (((draft_status = ANY (ARRAY[1, 3])) OR ((draft_status = ANY (ARRAY[2, 4, 5])) AND (company_name_ar IS NOT NULL) AND (btrim((company_name_ar)::text) <> ''::text) AND (legal_form_id IS NOT NULL) AND (commercial_registration_number IS NOT NULL) AND (btrim((commercial_registration_number)::text) <> ''::text) AND (commercial_registration_expiry_date IS NOT NULL) AND (tax_number IS NOT NULL) AND (btrim((tax_number)::text) <> ''::text) AND (commercial_registration_document_id IS NOT NULL))))
);


--
-- Name: transport_company_license_draft_documents; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.transport_company_license_draft_documents (
    id uuid NOT NULL,
    license_draft_id uuid CONSTRAINT transport_company_license_draft_docum_license_draft_id_not_null NOT NULL,
    document_id uuid NOT NULL,
    document_role integer DEFAULT 1 CONSTRAINT transport_company_license_draft_document_document_role_not_null NOT NULL,
    superseded_document_id uuid,
    replacement_reason text,
    is_current_certificate boolean DEFAULT true CONSTRAINT transport_company_license_draft_is_current_certificate_not_null NOT NULL,
    uploaded_at_utc timestamp with time zone CONSTRAINT transport_company_license_draft_docume_uploaded_at_utc_not_null NOT NULL
);


--
-- Name: transport_company_license_drafts; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.transport_company_license_drafts (
    id uuid NOT NULL,
    transport_company_profile_id uuid CONSTRAINT transport_company_license_d_transport_company_profile__not_null NOT NULL,
    activity_kind integer NOT NULL,
    cycle_number integer DEFAULT 1 NOT NULL,
    edit_version integer DEFAULT 1 NOT NULL,
    draft_status integer DEFAULT 1 NOT NULL,
    effective_from date,
    effective_to date,
    is_indefinite boolean DEFAULT false NOT NULL,
    official_document_expiry_date date,
    transport_license_number character varying(100),
    geographic_scope_type integer,
    authorized_governorates text[],
    transport_license_document_id uuid,
    rejection_reason text,
    action_required_notes text,
    submitted_at_utc timestamp with time zone,
    reviewed_at_utc timestamp with time zone,
    reviewed_by_admin_id uuid,
    created_at_utc timestamp with time zone NOT NULL,
    updated_at_utc timestamp with time zone NOT NULL,
    CONSTRAINT chk_company_license_draft_validity_consistency CHECK (((draft_status = ANY (ARRAY[1, 3])) OR ((draft_status = ANY (ARRAY[2, 4, 5])) AND (transport_license_number IS NOT NULL) AND (btrim((transport_license_number)::text) <> ''::text) AND (effective_from IS NOT NULL) AND (transport_license_document_id IS NOT NULL) AND (((is_indefinite = false) AND (effective_to IS NOT NULL) AND (official_document_expiry_date IS NOT NULL) AND (effective_from <= effective_to) AND (effective_to <= official_document_expiry_date)) OR ((is_indefinite = true) AND (effective_to IS NULL) AND (official_document_expiry_date IS NULL))))))
);


--
-- Name: transport_company_license_version_documents; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.transport_company_license_version_documents (
    id uuid NOT NULL,
    license_version_id uuid CONSTRAINT transport_company_license_version_d_license_version_id_not_null NOT NULL,
    document_id uuid CONSTRAINT transport_company_license_version_document_document_id_not_null NOT NULL,
    document_role integer DEFAULT 1 CONSTRAINT transport_company_license_version_docume_document_role_not_null NOT NULL,
    frozen_at_utc timestamp with time zone CONSTRAINT transport_company_license_version_docume_frozen_at_utc_not_null NOT NULL
);


--
-- Name: transport_company_license_versions; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.transport_company_license_versions (
    id uuid NOT NULL,
    transport_company_license_id uuid CONSTRAINT transport_company_license_v_transport_company_license__not_null NOT NULL,
    transport_company_profile_id uuid CONSTRAINT transport_company_license_v_transport_company_profile__not_null NOT NULL,
    activity_kind integer NOT NULL,
    is_current boolean DEFAULT true NOT NULL,
    version_number integer NOT NULL,
    effective_from date NOT NULL,
    effective_to date,
    is_indefinite boolean DEFAULT false NOT NULL,
    official_document_expiry_date date,
    transport_license_number character varying(100) CONSTRAINT transport_company_license_ver_transport_license_number_not_null NOT NULL,
    geographic_scope_type integer DEFAULT 1 CONSTRAINT transport_company_license_versio_geographic_scope_type_not_null NOT NULL,
    authorized_governorates text[] CONSTRAINT transport_company_license_vers_authorized_governorates_not_null NOT NULL,
    approved_license_document_id uuid CONSTRAINT transport_company_license_v_approved_license_document__not_null NOT NULL,
    created_at_utc timestamp with time zone NOT NULL,
    is_legacy_record boolean DEFAULT false NOT NULL,
    source_draft_id uuid,
    source_verification_request_id uuid,
    CONSTRAINT chk_company_license_version_legacy_guard CHECK (((is_legacy_record = false) OR ((is_indefinite = false) AND (official_document_expiry_date IS NULL)))),
    CONSTRAINT chk_company_license_version_validity_consistency CHECK (((effective_from IS NOT NULL) AND (((is_indefinite = false) AND (effective_to IS NOT NULL) AND (effective_to >= effective_from) AND ((is_legacy_record = true) OR ((official_document_expiry_date IS NOT NULL) AND (effective_to <= official_document_expiry_date)))) OR ((is_indefinite = true) AND (is_legacy_record = false) AND (effective_to IS NULL) AND (official_document_expiry_date IS NULL)))))
);


--
-- Name: transport_company_licenses; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.transport_company_licenses (
    id uuid NOT NULL,
    transport_company_profile_id uuid CONSTRAINT transport_company_licenses_transport_company_profile_i_not_null NOT NULL,
    activity_kind integer NOT NULL,
    authorization_status integer DEFAULT 1 NOT NULL,
    is_current boolean DEFAULT true NOT NULL,
    active_effective_version_id uuid,
    latest_approved_version_id uuid,
    suspended_reason text,
    revoked_reason text,
    created_at_utc timestamp with time zone NOT NULL,
    updated_at_utc timestamp with time zone NOT NULL
);


--
-- Name: transport_company_profiles; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.transport_company_profiles (
    user_profile_id uuid NOT NULL,
    commercial_registration_number character varying(50),
    tax_number character varying(50),
    fleet_operator_license_number character varying(50),
    fleet_operator_license_expiry_date date,
    authorized_manager_name character varying(200),
    updated_at_utc timestamp with time zone NOT NULL,
    account_verification_status integer DEFAULT 1 NOT NULL,
    company_name_ar character varying(200),
    company_name_en character varying(200),
    foundation_document_id uuid,
    is_foundation_approved boolean DEFAULT false NOT NULL,
    legal_form_id uuid,
    selected_activity_kinds integer[] DEFAULT ARRAY[]::integer[] NOT NULL
);


--
-- Name: transport_license_authority_audit_logs; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.transport_license_authority_audit_logs (
    id uuid NOT NULL,
    issuing_authority_id uuid CONSTRAINT transport_license_authority_audit_issuing_authority_id_not_null NOT NULL,
    action_type character varying(50) NOT NULL,
    admin_user_id uuid NOT NULL,
    legal_reason character varying(500) NOT NULL,
    before_state_json jsonb,
    after_state_json jsonb CONSTRAINT transport_license_authority_audit_log_after_state_json_not_null NOT NULL,
    occurred_at_utc timestamp with time zone NOT NULL
);


--
-- Name: transport_license_issuing_authority_catalog; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.transport_license_issuing_authority_catalog (
    id uuid NOT NULL,
    code character varying(60) NOT NULL,
    authority_name_ar character varying(200) CONSTRAINT transport_license_issuing_authority__authority_name_ar_not_null NOT NULL,
    authority_name_en character varying(200) CONSTRAINT transport_license_issuing_authority__authority_name_en_not_null NOT NULL,
    authority_type character varying(50) CONSTRAINT transport_license_issuing_authority_cat_authority_type_not_null NOT NULL,
    branch_name character varying(150),
    governorate_code character varying(50) CONSTRAINT transport_license_issuing_authority_c_governorate_code_not_null NOT NULL,
    geographic_scope character varying(30) CONSTRAINT transport_license_issuing_authority_c_geographic_scope_not_null NOT NULL,
    allowed_governorates_json jsonb CONSTRAINT transport_license_issuing_au_allowed_governorates_json_not_null NOT NULL,
    allowed_activity_kinds_json jsonb CONSTRAINT transport_license_issuing_a_allowed_activity_kinds_jso_not_null NOT NULL,
    legal_basis_reference character varying(500) CONSTRAINT transport_license_issuing_author_legal_basis_reference_not_null NOT NULL,
    status character varying(30) NOT NULL,
    requires_extra_verification boolean DEFAULT false CONSTRAINT transport_license_issuing_a_requires_extra_verificatio_not_null NOT NULL,
    created_at_utc timestamp with time zone CONSTRAINT transport_license_issuing_authority_cat_created_at_utc_not_null NOT NULL,
    updated_at_utc timestamp with time zone CONSTRAINT transport_license_issuing_authority_cat_updated_at_utc_not_null NOT NULL
);


--
-- Name: transport_office_activity_authorizations; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.transport_office_activity_authorizations (
    id uuid NOT NULL,
    transport_office_profile_id uuid CONSTRAINT transport_office_activity_a_transport_office_profile_i_not_null NOT NULL,
    activity_kind character varying(50) NOT NULL,
    authorization_status character varying(30) DEFAULT 'NotApproved'::character varying CONSTRAINT transport_office_activity_authori_authorization_status_not_null NOT NULL,
    current_approved_version_id uuid,
    current_version_number integer DEFAULT 0 CONSTRAINT transport_office_activity_autho_current_version_number_not_null NOT NULL,
    approved_license_document_id uuid,
    license_expiry_date date,
    last_reviewed_foundation_snapshot_id uuid,
    last_reviewed_foundation_version integer,
    foundation_change_review_recommended boolean DEFAULT false CONSTRAINT transport_office_activity_a_foundation_change_review_r_not_null NOT NULL,
    governance_reason character varying(1000),
    governance_admin_id uuid,
    governance_updated_at_utc timestamp with time zone,
    concurrency_version integer DEFAULT 1 CONSTRAINT transport_office_activity_authoriz_concurrency_version_not_null NOT NULL,
    created_at_utc timestamp with time zone CONSTRAINT transport_office_activity_authorization_created_at_utc_not_null NOT NULL,
    updated_at_utc timestamp with time zone CONSTRAINT transport_office_activity_authorization_updated_at_utc_not_null NOT NULL
);


--
-- Name: transport_office_activity_license_versions; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.transport_office_activity_license_versions (
    id uuid NOT NULL,
    activity_authorization_id uuid CONSTRAINT transport_office_activity_li_activity_authorization_id_not_null NOT NULL,
    version_number integer CONSTRAINT transport_office_activity_license_versi_version_number_not_null NOT NULL,
    license_snapshot_id uuid CONSTRAINT transport_office_activity_license__license_snapshot_id_not_null NOT NULL,
    verification_request_id uuid CONSTRAINT transport_office_activity_lice_verification_request_id_not_null NOT NULL,
    approved_license_document_id uuid CONSTRAINT transport_office_activity_l_approved_license_document__not_null NOT NULL,
    transport_license_number character varying(80) CONSTRAINT transport_office_activity_lic_transport_license_number_not_null NOT NULL,
    issuing_authority_id uuid,
    custom_issuing_authority_name character varying(200),
    license_governorate_code character varying(60) CONSTRAINT transport_office_activity_lic_license_governorate_code_not_null NOT NULL,
    license_branch_name character varying(150),
    licensed_entity_name character varying(250) CONSTRAINT transport_office_activity_license_licensed_entity_name_not_null NOT NULL,
    licensed_activity_text character varying(300) CONSTRAINT transport_office_activity_licen_licensed_activity_text_not_null NOT NULL,
    transport_category character varying(100),
    license_issue_date date CONSTRAINT transport_office_activity_license_v_license_issue_date_not_null NOT NULL,
    license_expiry_date date,
    submitted_against_foundation_snapshot_id uuid CONSTRAINT transport_office_activity_l_submitted_against_foundati_not_null NOT NULL,
    submitted_against_foundation_version integer CONSTRAINT transport_office_activity__submitted_against_foundati_not_null1 NOT NULL,
    last_reviewed_foundation_snapshot_id uuid CONSTRAINT transport_office_activity_l_last_reviewed_foundation_s_not_null NOT NULL,
    last_reviewed_foundation_version integer CONSTRAINT transport_office_activity_l_last_reviewed_foundation_v_not_null NOT NULL,
    approved_by_admin_id uuid CONSTRAINT transport_office_activity_license_approved_by_admin_id_not_null NOT NULL,
    approved_at_utc timestamp with time zone CONSTRAINT transport_office_activity_license_vers_approved_at_utc_not_null NOT NULL
);


--
-- Name: transport_office_license_drafts; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.transport_office_license_drafts (
    id uuid NOT NULL,
    user_profile_id uuid NOT NULL,
    activity_kind character varying(50) NOT NULL,
    draft_status character varying(50) DEFAULT 'Draft'::character varying NOT NULL,
    edit_version integer DEFAULT 1 NOT NULL,
    submission_cycle_id uuid NOT NULL,
    license_payload jsonb,
    last_activity_at_utc timestamp with time zone,
    created_at_utc timestamp with time zone NOT NULL,
    updated_at_utc timestamp with time zone NOT NULL
);


--
-- Name: transport_office_profiles; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.transport_office_profiles (
    user_profile_id uuid NOT NULL,
    commercial_registration_number character varying(50),
    broker_license_number character varying(50),
    broker_license_expiry_date date,
    office_manager_name character varying(200),
    updated_at_utc timestamp with time zone NOT NULL,
    approved_at_utc timestamp with time zone,
    approved_authorization_document_id uuid,
    approved_chamber_card_document_id uuid,
    approved_commercial_registry_document_id uuid,
    approved_formation_document_id uuid,
    approved_foundation_snapshot_id uuid,
    authorization_document_number character varying(80),
    authorization_expiry_date date,
    authorization_issue_date date,
    authorization_issuing_authority character varying(200),
    chamber_card_expiry_date date,
    chamber_issuing_authority character varying(150),
    chamber_membership_number character varying(80),
    commercial_issuing_office character varying(150),
    commercial_registration_date date,
    commercial_renewal_or_expiry_date date,
    entity_legal_nature character varying(40),
    formation_date date,
    formation_document_number character varying(80),
    foundation_verified_version integer DEFAULT 0 NOT NULL,
    is_foundation_approved boolean DEFAULT false NOT NULL,
    legal_entity_name character varying(250),
    legal_form_code character varying(60),
    other_legal_form_name character varying(200),
    registered_commercial_activities_text character varying(500),
    representation_basis character varying(50),
    representative_capacity character varying(150)
);


--
-- Name: user_profile_drafts; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.user_profile_drafts (
    id uuid NOT NULL,
    user_profile_id uuid NOT NULL,
    full_name character varying(200) NOT NULL,
    draft_status character varying(50) DEFAULT 'Draft'::character varying NOT NULL,
    common_identity_payload jsonb,
    specialized_payload jsonb,
    edit_version integer DEFAULT 1 NOT NULL,
    last_activity_at_utc timestamp with time zone NOT NULL,
    frozen_at_utc timestamp with time zone,
    resumed_at_utc timestamp with time zone,
    created_at_utc timestamp with time zone NOT NULL,
    updated_at_utc timestamp with time zone NOT NULL,
    commercial_draft_status character varying(50),
    commercial_edit_version integer DEFAULT 1 NOT NULL,
    commercial_last_activity_at_utc timestamp with time zone,
    commercial_payload jsonb,
    commercial_updated_at_utc timestamp with time zone,
    office_foundation_draft_status character varying(50),
    office_foundation_edit_version integer DEFAULT 1 NOT NULL,
    office_foundation_last_activity_at_utc timestamp with time zone,
    office_foundation_payload jsonb,
    office_foundation_submission_cycle_id uuid,
    office_foundation_updated_at_utc timestamp with time zone
);


--
-- Name: user_profiles; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.user_profiles (
    id uuid NOT NULL,
    user_id uuid NOT NULL,
    full_name character varying(200) NOT NULL,
    account_type character varying(50) NOT NULL,
    profile_type character varying(50) NOT NULL,
    verification_status character varying(50) DEFAULT 'Unverified'::character varying NOT NULL,
    verified_version integer DEFAULT 0 NOT NULL,
    approved_at_utc timestamp with time zone,
    created_at_utc timestamp with time zone NOT NULL,
    updated_at_utc timestamp with time zone NOT NULL,
    approved_identity_snapshot_id uuid,
    is_identity_approved boolean DEFAULT false NOT NULL,
    official_identity_payload jsonb,
    official_identity_version integer DEFAULT 0 NOT NULL,
    CONSTRAINT ck_user_profiles_profile_type_matches_account CHECK (((profile_type)::text = (account_type)::text)),
    CONSTRAINT ck_user_profiles_valid_account_type CHECK (((account_type)::text = ANY (ARRAY[('Customer'::character varying)::text, ('IndividualMerchant'::character varying)::text, ('CompanyMerchant'::character varying)::text, ('Driver'::character varying)::text, ('TransportOffice'::character varying)::text, ('TransportCompany'::character varying)::text])))
);


--
-- Name: verification_documents; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.verification_documents (
    id uuid NOT NULL,
    owner_user_id uuid NOT NULL,
    storage_path character varying(500) NOT NULL,
    original_file_name character varying(255) NOT NULL,
    content_type character varying(100) NOT NULL,
    file_size_bytes bigint NOT NULL,
    sha256_checksum character varying(64) NOT NULL,
    created_at_utc timestamp with time zone NOT NULL
);


--
-- Name: verification_requests; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.verification_requests (
    id uuid NOT NULL,
    user_profile_id uuid NOT NULL,
    snapshot_id uuid NOT NULL,
    submission_number integer NOT NULL,
    request_status character varying(50) DEFAULT 'Pending'::character varying NOT NULL,
    reviewer_admin_id uuid,
    submitted_at_utc timestamp with time zone NOT NULL,
    claimed_at_utc timestamp with time zone,
    decided_at_utc timestamp with time zone,
    rejection_reason_summary character varying(1000),
    created_at_utc timestamp with time zone NOT NULL,
    updated_at_utc timestamp with time zone NOT NULL,
    concurrency_version integer DEFAULT 1 NOT NULL,
    ingestion_attempt_count integer DEFAULT 0 NOT NULL,
    ingestion_case_id uuid,
    ingestion_delivered_at_utc timestamp with time zone,
    ingestion_lease_expires_at_utc timestamp with time zone,
    ingestion_lease_owner character varying(100),
    ingestion_status character varying(50) DEFAULT 'NotAttempted'::character varying NOT NULL,
    last_ingestion_attempt_at_utc timestamp with time zone,
    last_ingestion_error character varying(2000),
    next_ingestion_retry_at_utc timestamp with time zone,
    draft_subject_type character varying(50),
    CONSTRAINT ck_verification_requests_valid_draft_subject_type CHECK (((draft_subject_type IS NULL) OR ((draft_subject_type)::text = ANY (ARRAY[('PersonalIdentity'::character varying)::text, ('DriverLicense'::character varying)::text, ('VehicleIntegrated'::character varying)::text, ('VehicleTractor'::character varying)::text, ('VehicleTrailer'::character varying)::text, ('IndividualMerchantCommercial'::character varying)::text, ('CompanyMerchantCommercial'::character varying)::text, ('TransportOfficeFoundation'::character varying)::text, ('TransportOfficeCargoOfficeLicense'::character varying)::text, ('TransportOfficeCargoAgencyLicense'::character varying)::text, ('TransportCompanyFoundation'::character varying)::text, ('TransportCompanyLicense'::character varying)::text]))))
);


--
-- Name: verification_snapshot_documents; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.verification_snapshot_documents (
    id uuid NOT NULL,
    snapshot_id uuid NOT NULL,
    document_id uuid NOT NULL,
    document_type character varying(50) NOT NULL,
    storage_path character varying(500) NOT NULL,
    sha256_hash character varying(64) NOT NULL,
    expiry_date date,
    captured_at_utc timestamp with time zone NOT NULL,
    file_name character varying(255) DEFAULT ''::character varying NOT NULL,
    file_size_bytes bigint DEFAULT 0 NOT NULL,
    mime_type character varying(100) DEFAULT 'application/octet-stream'::character varying NOT NULL
);


--
-- Name: verification_snapshots; Type: TABLE; Schema: user_management; Owner: -
--

CREATE TABLE user_management.verification_snapshots (
    id uuid NOT NULL,
    user_profile_id uuid NOT NULL,
    submission_number integer NOT NULL,
    account_type character varying(50) NOT NULL,
    snapshot_data_payload jsonb NOT NULL,
    snapshot_sha256 character varying(64) NOT NULL,
    captured_at_utc timestamp with time zone NOT NULL,
    draft_subject_type character varying(50),
    CONSTRAINT ck_verification_snapshots_valid_draft_subject_type CHECK (((draft_subject_type IS NULL) OR ((draft_subject_type)::text = ANY (ARRAY[('PersonalIdentity'::character varying)::text, ('DriverLicense'::character varying)::text, ('VehicleIntegrated'::character varying)::text, ('VehicleTractor'::character varying)::text, ('VehicleTrailer'::character varying)::text, ('IndividualMerchantCommercial'::character varying)::text, ('CompanyMerchantCommercial'::character varying)::text, ('TransportOfficeFoundation'::character varying)::text, ('TransportOfficeCargoOfficeLicense'::character varying)::text, ('TransportOfficeCargoAgencyLicense'::character varying)::text, ('TransportCompanyFoundation'::character varying)::text, ('TransportCompanyLicense'::character varying)::text]))))
);


--
-- Name: __EFMigrationsHistory PK___EFMigrationsHistory; Type: CONSTRAINT; Schema: administration; Owner: -
--

ALTER TABLE ONLY administration."__EFMigrationsHistory"
    ADD CONSTRAINT "PK___EFMigrationsHistory" PRIMARY KEY ("MigrationId");


--
-- Name: admin_audit_logs PK_admin_audit_logs; Type: CONSTRAINT; Schema: administration; Owner: -
--

ALTER TABLE ONLY administration.admin_audit_logs
    ADD CONSTRAINT "PK_admin_audit_logs" PRIMARY KEY (id);


--
-- Name: admin_override_operations PK_admin_override_operations; Type: CONSTRAINT; Schema: administration; Owner: -
--

ALTER TABLE ONLY administration.admin_override_operations
    ADD CONSTRAINT "PK_admin_override_operations" PRIMARY KEY (id);


--
-- Name: document_audit_records PK_document_audit_records; Type: CONSTRAINT; Schema: administration; Owner: -
--

ALTER TABLE ONLY administration.document_audit_records
    ADD CONSTRAINT "PK_document_audit_records" PRIMARY KEY (id);


--
-- Name: rejection_reason_items PK_rejection_reason_items; Type: CONSTRAINT; Schema: administration; Owner: -
--

ALTER TABLE ONLY administration.rejection_reason_items
    ADD CONSTRAINT "PK_rejection_reason_items" PRIMARY KEY (id);


--
-- Name: system_settings PK_system_settings; Type: CONSTRAINT; Schema: administration; Owner: -
--

ALTER TABLE ONLY administration.system_settings
    ADD CONSTRAINT "PK_system_settings" PRIMARY KEY (key);


--
-- Name: vehicle_combination_compatibility_reviews PK_vehicle_combination_compatibility_reviews; Type: CONSTRAINT; Schema: administration; Owner: -
--

ALTER TABLE ONLY administration.vehicle_combination_compatibility_reviews
    ADD CONSTRAINT "PK_vehicle_combination_compatibility_reviews" PRIMARY KEY (id);


--
-- Name: verification_cases PK_verification_cases; Type: CONSTRAINT; Schema: administration; Owner: -
--

ALTER TABLE ONLY administration.verification_cases
    ADD CONSTRAINT "PK_verification_cases" PRIMARY KEY (id);


--
-- Name: verification_claims PK_verification_claims; Type: CONSTRAINT; Schema: administration; Owner: -
--

ALTER TABLE ONLY administration.verification_claims
    ADD CONSTRAINT "PK_verification_claims" PRIMARY KEY (id);


--
-- Name: verification_decisions PK_verification_decisions; Type: CONSTRAINT; Schema: administration; Owner: -
--

ALTER TABLE ONLY administration.verification_decisions
    ADD CONSTRAINT "PK_verification_decisions" PRIMARY KEY (id);


--
-- Name: AspNetRoleClaims PK_AspNetRoleClaims; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity."AspNetRoleClaims"
    ADD CONSTRAINT "PK_AspNetRoleClaims" PRIMARY KEY ("Id");


--
-- Name: AspNetRoles PK_AspNetRoles; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity."AspNetRoles"
    ADD CONSTRAINT "PK_AspNetRoles" PRIMARY KEY ("Id");


--
-- Name: AspNetUserClaims PK_AspNetUserClaims; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity."AspNetUserClaims"
    ADD CONSTRAINT "PK_AspNetUserClaims" PRIMARY KEY ("Id");


--
-- Name: AspNetUserLogins PK_AspNetUserLogins; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity."AspNetUserLogins"
    ADD CONSTRAINT "PK_AspNetUserLogins" PRIMARY KEY ("LoginProvider", "ProviderKey");


--
-- Name: AspNetUserRoles PK_AspNetUserRoles; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity."AspNetUserRoles"
    ADD CONSTRAINT "PK_AspNetUserRoles" PRIMARY KEY ("UserId", "RoleId");


--
-- Name: AspNetUserTokens PK_AspNetUserTokens; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity."AspNetUserTokens"
    ADD CONSTRAINT "PK_AspNetUserTokens" PRIMARY KEY ("UserId", "LoginProvider", "Name");


--
-- Name: AspNetUsers PK_AspNetUsers; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity."AspNetUsers"
    ADD CONSTRAINT "PK_AspNetUsers" PRIMARY KEY ("Id");


--
-- Name: __EFMigrationsHistory PK___EFMigrationsHistory; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity."__EFMigrationsHistory"
    ADD CONSTRAINT "PK___EFMigrationsHistory" PRIMARY KEY ("MigrationId");


--
-- Name: otp_challenges PK_otp_challenges; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.otp_challenges
    ADD CONSTRAINT "PK_otp_challenges" PRIMARY KEY (id);


--
-- Name: otp_send_logs PK_otp_send_logs; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.otp_send_logs
    ADD CONSTRAINT "PK_otp_send_logs" PRIMARY KEY (id);


--
-- Name: password_recoveries PK_password_recoveries; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.password_recoveries
    ADD CONSTRAINT "PK_password_recoveries" PRIMARY KEY (id);


--
-- Name: password_recovery_send_logs PK_password_recovery_send_logs; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.password_recovery_send_logs
    ADD CONSTRAINT "PK_password_recovery_send_logs" PRIMARY KEY (id);


--
-- Name: phone_lockouts PK_phone_lockouts; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.phone_lockouts
    ADD CONSTRAINT "PK_phone_lockouts" PRIMARY KEY (phone_number);


--
-- Name: provisioning_requests PK_provisioning_requests; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.provisioning_requests
    ADD CONSTRAINT "PK_provisioning_requests" PRIMARY KEY (provisioning_request_id);


--
-- Name: refresh_tokens PK_refresh_tokens; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.refresh_tokens
    ADD CONSTRAINT "PK_refresh_tokens" PRIMARY KEY (id);


--
-- Name: user_sessions PK_user_sessions; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.user_sessions
    ADD CONSTRAINT "PK_user_sessions" PRIMARY KEY (id);


--
-- Name: verification_proofs PK_verification_proofs; Type: CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.verification_proofs
    ADD CONSTRAINT "PK_verification_proofs" PRIMARY KEY (id);


--
-- Name: __EFMigrationsHistory PK___EFMigrationsHistory; Type: CONSTRAINT; Schema: transport_resources; Owner: -
--

ALTER TABLE ONLY transport_resources."__EFMigrationsHistory"
    ADD CONSTRAINT "PK___EFMigrationsHistory" PRIMARY KEY ("MigrationId");


--
-- Name: vehicle_combinations PK_vehicle_combinations; Type: CONSTRAINT; Schema: transport_resources; Owner: -
--

ALTER TABLE ONLY transport_resources.vehicle_combinations
    ADD CONSTRAINT "PK_vehicle_combinations" PRIMARY KEY (id);


--
-- Name: vehicle_documents PK_vehicle_documents; Type: CONSTRAINT; Schema: transport_resources; Owner: -
--

ALTER TABLE ONLY transport_resources.vehicle_documents
    ADD CONSTRAINT "PK_vehicle_documents" PRIMARY KEY (id);


--
-- Name: vehicle_drafts PK_vehicle_drafts; Type: CONSTRAINT; Schema: transport_resources; Owner: -
--

ALTER TABLE ONLY transport_resources.vehicle_drafts
    ADD CONSTRAINT "PK_vehicle_drafts" PRIMARY KEY (id);


--
-- Name: vehicle_snapshot_documents PK_vehicle_snapshot_documents; Type: CONSTRAINT; Schema: transport_resources; Owner: -
--

ALTER TABLE ONLY transport_resources.vehicle_snapshot_documents
    ADD CONSTRAINT "PK_vehicle_snapshot_documents" PRIMARY KEY (id);


--
-- Name: vehicle_verification_requests PK_vehicle_verification_requests; Type: CONSTRAINT; Schema: transport_resources; Owner: -
--

ALTER TABLE ONLY transport_resources.vehicle_verification_requests
    ADD CONSTRAINT "PK_vehicle_verification_requests" PRIMARY KEY (id);


--
-- Name: vehicle_verification_snapshots PK_vehicle_verification_snapshots; Type: CONSTRAINT; Schema: transport_resources; Owner: -
--

ALTER TABLE ONLY transport_resources.vehicle_verification_snapshots
    ADD CONSTRAINT "PK_vehicle_verification_snapshots" PRIMARY KEY (id);


--
-- Name: vehicles PK_vehicles; Type: CONSTRAINT; Schema: transport_resources; Owner: -
--

ALTER TABLE ONLY transport_resources.vehicles
    ADD CONSTRAINT "PK_vehicles" PRIMARY KEY (id);


--
-- Name: __EFMigrationsHistory PK___EFMigrationsHistory; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management."__EFMigrationsHistory"
    ADD CONSTRAINT "PK___EFMigrationsHistory" PRIMARY KEY ("MigrationId");


--
-- Name: authorized_representatives PK_authorized_representatives; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.authorized_representatives
    ADD CONSTRAINT "PK_authorized_representatives" PRIMARY KEY (id);


--
-- Name: commercial_activity_catalog PK_commercial_activity_catalog; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.commercial_activity_catalog
    ADD CONSTRAINT "PK_commercial_activity_catalog" PRIMARY KEY (id);


--
-- Name: company_legal_form_catalog PK_company_legal_form_catalog; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.company_legal_form_catalog
    ADD CONSTRAINT "PK_company_legal_form_catalog" PRIMARY KEY (id);


--
-- Name: company_merchant_profiles PK_company_merchant_profiles; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.company_merchant_profiles
    ADD CONSTRAINT "PK_company_merchant_profiles" PRIMARY KEY (user_profile_id);


--
-- Name: document_upload_operations PK_document_upload_operations; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.document_upload_operations
    ADD CONSTRAINT "PK_document_upload_operations" PRIMARY KEY (id);


--
-- Name: driver_license_drafts PK_driver_license_drafts; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.driver_license_drafts
    ADD CONSTRAINT "PK_driver_license_drafts" PRIMARY KEY (id);


--
-- Name: driver_profiles PK_driver_profiles; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.driver_profiles
    ADD CONSTRAINT "PK_driver_profiles" PRIMARY KEY (user_profile_id);


--
-- Name: individual_merchant_profiles PK_individual_merchant_profiles; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.individual_merchant_profiles
    ADD CONSTRAINT "PK_individual_merchant_profiles" PRIMARY KEY (user_profile_id);


--
-- Name: individual_profiles PK_individual_profiles; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.individual_profiles
    ADD CONSTRAINT "PK_individual_profiles" PRIMARY KEY (user_profile_id);


--
-- Name: merchant_selected_activities PK_merchant_selected_activities; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.merchant_selected_activities
    ADD CONSTRAINT "PK_merchant_selected_activities" PRIMARY KEY (id);


--
-- Name: profile_documents PK_profile_documents; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.profile_documents
    ADD CONSTRAINT "PK_profile_documents" PRIMARY KEY (id);


--
-- Name: registration_operations PK_registration_operations; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.registration_operations
    ADD CONSTRAINT "PK_registration_operations" PRIMARY KEY (idempotency_key);


--
-- Name: registration_processes PK_registration_processes; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.registration_processes
    ADD CONSTRAINT "PK_registration_processes" PRIMARY KEY (registration_binding_id);


--
-- Name: transport_company_foundation_drafts PK_transport_company_foundation_drafts; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_foundation_drafts
    ADD CONSTRAINT "PK_transport_company_foundation_drafts" PRIMARY KEY (id);


--
-- Name: transport_company_license_draft_documents PK_transport_company_license_draft_documents; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_license_draft_documents
    ADD CONSTRAINT "PK_transport_company_license_draft_documents" PRIMARY KEY (id);


--
-- Name: transport_company_license_drafts PK_transport_company_license_drafts; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_license_drafts
    ADD CONSTRAINT "PK_transport_company_license_drafts" PRIMARY KEY (id);


--
-- Name: transport_company_license_version_documents PK_transport_company_license_version_documents; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_license_version_documents
    ADD CONSTRAINT "PK_transport_company_license_version_documents" PRIMARY KEY (id);


--
-- Name: transport_company_license_versions PK_transport_company_license_versions; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_license_versions
    ADD CONSTRAINT "PK_transport_company_license_versions" PRIMARY KEY (id);


--
-- Name: transport_company_licenses PK_transport_company_licenses; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_licenses
    ADD CONSTRAINT "PK_transport_company_licenses" PRIMARY KEY (id);


--
-- Name: transport_company_profiles PK_transport_company_profiles; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_profiles
    ADD CONSTRAINT "PK_transport_company_profiles" PRIMARY KEY (user_profile_id);


--
-- Name: transport_license_authority_audit_logs PK_transport_license_authority_audit_logs; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_license_authority_audit_logs
    ADD CONSTRAINT "PK_transport_license_authority_audit_logs" PRIMARY KEY (id);


--
-- Name: transport_license_issuing_authority_catalog PK_transport_license_issuing_authority_catalog; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_license_issuing_authority_catalog
    ADD CONSTRAINT "PK_transport_license_issuing_authority_catalog" PRIMARY KEY (id);


--
-- Name: transport_office_activity_authorizations PK_transport_office_activity_authorizations; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_office_activity_authorizations
    ADD CONSTRAINT "PK_transport_office_activity_authorizations" PRIMARY KEY (id);


--
-- Name: transport_office_activity_license_versions PK_transport_office_activity_license_versions; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_office_activity_license_versions
    ADD CONSTRAINT "PK_transport_office_activity_license_versions" PRIMARY KEY (id);


--
-- Name: transport_office_license_drafts PK_transport_office_license_drafts; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_office_license_drafts
    ADD CONSTRAINT "PK_transport_office_license_drafts" PRIMARY KEY (id);


--
-- Name: transport_office_profiles PK_transport_office_profiles; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_office_profiles
    ADD CONSTRAINT "PK_transport_office_profiles" PRIMARY KEY (user_profile_id);


--
-- Name: user_profile_drafts PK_user_profile_drafts; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.user_profile_drafts
    ADD CONSTRAINT "PK_user_profile_drafts" PRIMARY KEY (id);


--
-- Name: user_profiles PK_user_profiles; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.user_profiles
    ADD CONSTRAINT "PK_user_profiles" PRIMARY KEY (id);


--
-- Name: verification_documents PK_verification_documents; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.verification_documents
    ADD CONSTRAINT "PK_verification_documents" PRIMARY KEY (id);


--
-- Name: verification_requests PK_verification_requests; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.verification_requests
    ADD CONSTRAINT "PK_verification_requests" PRIMARY KEY (id);


--
-- Name: verification_snapshot_documents PK_verification_snapshot_documents; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.verification_snapshot_documents
    ADD CONSTRAINT "PK_verification_snapshot_documents" PRIMARY KEY (id);


--
-- Name: verification_snapshots PK_verification_snapshots; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.verification_snapshots
    ADD CONSTRAINT "PK_verification_snapshots" PRIMARY KEY (id);


--
-- Name: transport_company_license_versions uq_no_overlapping_company_activity_effective_versions; Type: CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_license_versions
    ADD CONSTRAINT uq_no_overlapping_company_activity_effective_versions EXCLUDE USING gist (transport_company_profile_id WITH =, activity_kind WITH =, daterange(effective_from, COALESCE(effective_to, 'infinity'::date), '[]'::text) WITH &&) WHERE ((is_current = true));


--
-- Name: ix_admin_audit_logs_action; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_admin_audit_logs_action ON administration.admin_audit_logs USING btree (action);


--
-- Name: ix_admin_audit_logs_performed_by_user_id; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_admin_audit_logs_performed_by_user_id ON administration.admin_audit_logs USING btree (performed_by_user_id);


--
-- Name: ix_admin_audit_logs_timestamp_utc; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_admin_audit_logs_timestamp_utc ON administration.admin_audit_logs USING btree (timestamp_utc);


--
-- Name: ix_admin_override_operations_case_id; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_admin_override_operations_case_id ON administration.admin_override_operations USING btree (case_id);


--
-- Name: ix_admin_override_operations_super_admin_id; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_admin_override_operations_super_admin_id ON administration.admin_override_operations USING btree (super_admin_id);


--
-- Name: ix_document_audit_records_case_id; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_document_audit_records_case_id ON administration.document_audit_records USING btree (case_id);


--
-- Name: ix_document_audit_records_case_id_document_id; Type: INDEX; Schema: administration; Owner: -
--

CREATE UNIQUE INDEX ix_document_audit_records_case_id_document_id ON administration.document_audit_records USING btree (case_id, document_id);


--
-- Name: ix_document_audit_records_document_id; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_document_audit_records_document_id ON administration.document_audit_records USING btree (document_id);


--
-- Name: ix_document_audit_records_reviewer_id; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_document_audit_records_reviewer_id ON administration.document_audit_records USING btree (reviewer_id);


--
-- Name: ix_rejection_reason_items_decision_id; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_rejection_reason_items_decision_id ON administration.rejection_reason_items USING btree (decision_id);


--
-- Name: ix_vc_compat_reviews_combination_id; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_vc_compat_reviews_combination_id ON administration.vehicle_combination_compatibility_reviews USING btree (vehicle_combination_id);


--
-- Name: ix_verification_cases_account_type; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_verification_cases_account_type ON administration.verification_cases USING btree (account_type);


--
-- Name: ix_verification_cases_draft_subject_type; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_verification_cases_draft_subject_type ON administration.verification_cases USING btree (draft_subject_type);


--
-- Name: ix_verification_cases_snapshot_id; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_verification_cases_snapshot_id ON administration.verification_cases USING btree (snapshot_id);


--
-- Name: ix_verification_cases_status; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_verification_cases_status ON administration.verification_cases USING btree (status);


--
-- Name: ix_verification_cases_user_id; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_verification_cases_user_id ON administration.verification_cases USING btree (user_id);


--
-- Name: ix_verification_cases_user_profile_id; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_verification_cases_user_profile_id ON administration.verification_cases USING btree (user_profile_id);


--
-- Name: ix_verification_cases_vehicle_combination_id; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_verification_cases_vehicle_combination_id ON administration.verification_cases USING btree (vehicle_combination_id);


--
-- Name: ix_verification_cases_verification_request_id; Type: INDEX; Schema: administration; Owner: -
--

CREATE UNIQUE INDEX ix_verification_cases_verification_request_id ON administration.verification_cases USING btree (verification_request_id);


--
-- Name: ix_verification_claims_case_id; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_verification_claims_case_id ON administration.verification_claims USING btree (case_id);


--
-- Name: ix_verification_claims_expires_at_utc; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_verification_claims_expires_at_utc ON administration.verification_claims USING btree (expires_at_utc);


--
-- Name: ix_verification_claims_reviewer_id; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_verification_claims_reviewer_id ON administration.verification_claims USING btree (reviewer_id);


--
-- Name: ix_verification_claims_status; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_verification_claims_status ON administration.verification_claims USING btree (status);


--
-- Name: ix_verification_decisions_case_id; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_verification_decisions_case_id ON administration.verification_decisions USING btree (case_id);


--
-- Name: ix_verification_decisions_next_retry_at_utc; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_verification_decisions_next_retry_at_utc ON administration.verification_decisions USING btree (next_retry_at_utc);


--
-- Name: ix_verification_decisions_processing_status; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_verification_decisions_processing_status ON administration.verification_decisions USING btree (processing_status);


--
-- Name: ix_verification_decisions_retry_queue; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_verification_decisions_retry_queue ON administration.verification_decisions USING btree (processing_status, is_exhausted, next_retry_at_utc, lease_expires_at_utc);


--
-- Name: ix_verification_decisions_reviewer_id; Type: INDEX; Schema: administration; Owner: -
--

CREATE INDEX ix_verification_decisions_reviewer_id ON administration.verification_decisions USING btree (reviewer_id);


--
-- Name: uq_verification_decisions_active_case; Type: INDEX; Schema: administration; Owner: -
--

CREATE UNIQUE INDEX uq_verification_decisions_active_case ON administration.verification_decisions USING btree (case_id) WHERE ((processing_status)::text = ANY (ARRAY[('PendingPromotion'::character varying)::text, ('PromotionFailed'::character varying)::text, ('PendingDraftReopen'::character varying)::text, ('DraftReopenFailed'::character varying)::text, ('RetryingUnderAdminOverride'::character varying)::text]));


--
-- Name: EmailIndex; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX "EmailIndex" ON identity."AspNetUsers" USING btree ("NormalizedEmail");


--
-- Name: IX_AspNetRoleClaims_RoleId; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX "IX_AspNetRoleClaims_RoleId" ON identity."AspNetRoleClaims" USING btree ("RoleId");


--
-- Name: IX_AspNetUserClaims_UserId; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX "IX_AspNetUserClaims_UserId" ON identity."AspNetUserClaims" USING btree ("UserId");


--
-- Name: IX_AspNetUserLogins_UserId; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX "IX_AspNetUserLogins_UserId" ON identity."AspNetUserLogins" USING btree ("UserId");


--
-- Name: IX_AspNetUserRoles_RoleId; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX "IX_AspNetUserRoles_RoleId" ON identity."AspNetUserRoles" USING btree ("RoleId");


--
-- Name: IX_password_recoveries_user_id; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX "IX_password_recoveries_user_id" ON identity.password_recoveries USING btree (user_id);


--
-- Name: RoleNameIndex; Type: INDEX; Schema: identity; Owner: -
--

CREATE UNIQUE INDEX "RoleNameIndex" ON identity."AspNetRoles" USING btree ("NormalizedName");


--
-- Name: UserNameIndex; Type: INDEX; Schema: identity; Owner: -
--

CREATE UNIQUE INDEX "UserNameIndex" ON identity."AspNetUsers" USING btree ("NormalizedUserName");


--
-- Name: ix_aspnetusers_account_status; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX ix_aspnetusers_account_status ON identity."AspNetUsers" USING btree (account_status);


--
-- Name: ix_otp_challenges_phone_number_expires_at; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX ix_otp_challenges_phone_number_expires_at ON identity.otp_challenges USING btree (phone_number, expires_at_utc);


--
-- Name: ix_otp_challenges_registration_binding_id; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX ix_otp_challenges_registration_binding_id ON identity.otp_challenges USING btree (registration_binding_id);


--
-- Name: ix_otp_send_logs_phone_number_sent_at_utc; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX ix_otp_send_logs_phone_number_sent_at_utc ON identity.otp_send_logs USING btree (phone_number, sent_at_utc);


--
-- Name: ix_password_recoveries_phone_expires; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX ix_password_recoveries_phone_expires ON identity.password_recoveries USING btree (phone_number, expires_at_utc);


--
-- Name: ix_password_recoveries_recovery_token_hash; Type: INDEX; Schema: identity; Owner: -
--

CREATE UNIQUE INDEX ix_password_recoveries_recovery_token_hash ON identity.password_recoveries USING btree (recovery_token_hash) WHERE (recovery_token_hash IS NOT NULL);


--
-- Name: ix_password_recovery_send_logs_phone_sent_at; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX ix_password_recovery_send_logs_phone_sent_at ON identity.password_recovery_send_logs USING btree (phone_number, sent_at_utc);


--
-- Name: ix_provisioning_requests_identity_user_id; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX ix_provisioning_requests_identity_user_id ON identity.provisioning_requests USING btree (identity_user_id);


--
-- Name: ix_provisioning_requests_registration_binding_id; Type: INDEX; Schema: identity; Owner: -
--

CREATE UNIQUE INDEX ix_provisioning_requests_registration_binding_id ON identity.provisioning_requests USING btree (registration_binding_id);


--
-- Name: ix_refresh_tokens_session_id; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX ix_refresh_tokens_session_id ON identity.refresh_tokens USING btree (session_id);


--
-- Name: ix_refresh_tokens_token_family_id; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX ix_refresh_tokens_token_family_id ON identity.refresh_tokens USING btree (token_family_id);


--
-- Name: ix_refresh_tokens_token_hash; Type: INDEX; Schema: identity; Owner: -
--

CREATE UNIQUE INDEX ix_refresh_tokens_token_hash ON identity.refresh_tokens USING btree (token_hash);


--
-- Name: ix_user_sessions_user_id_active; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX ix_user_sessions_user_id_active ON identity.user_sessions USING btree (user_id) WHERE (is_active = true);


--
-- Name: ix_verification_proofs_phone_number_e164; Type: INDEX; Schema: identity; Owner: -
--

CREATE INDEX ix_verification_proofs_phone_number_e164 ON identity.verification_proofs USING btree (phone_number_e164);


--
-- Name: ix_verification_proofs_registration_binding_id; Type: INDEX; Schema: identity; Owner: -
--

CREATE UNIQUE INDEX ix_verification_proofs_registration_binding_id ON identity.verification_proofs USING btree (registration_binding_id);


--
-- Name: IX_vehicle_snapshot_documents_snapshot_id; Type: INDEX; Schema: transport_resources; Owner: -
--

CREATE INDEX "IX_vehicle_snapshot_documents_snapshot_id" ON transport_resources.vehicle_snapshot_documents USING btree (snapshot_id);


--
-- Name: IX_vehicle_verification_requests_snapshot_id; Type: INDEX; Schema: transport_resources; Owner: -
--

CREATE INDEX "IX_vehicle_verification_requests_snapshot_id" ON transport_resources.vehicle_verification_requests USING btree (snapshot_id);


--
-- Name: ix_vehicle_combinations_owner_user_profile_id; Type: INDEX; Schema: transport_resources; Owner: -
--

CREATE INDEX ix_vehicle_combinations_owner_user_profile_id ON transport_resources.vehicle_combinations USING btree (owner_user_profile_id);


--
-- Name: ix_vehicle_documents_draft_id_type_active; Type: INDEX; Schema: transport_resources; Owner: -
--

CREATE UNIQUE INDEX ix_vehicle_documents_draft_id_type_active ON transport_resources.vehicle_documents USING btree (vehicle_draft_id, document_type) WHERE ((document_status)::text <> 'Superseded'::text);


--
-- Name: ix_vehicle_drafts_owner_user_profile_id; Type: INDEX; Schema: transport_resources; Owner: -
--

CREATE INDEX ix_vehicle_drafts_owner_user_profile_id ON transport_resources.vehicle_drafts USING btree (owner_user_profile_id);


--
-- Name: ix_vehicle_verification_requests_combination_id; Type: INDEX; Schema: transport_resources; Owner: -
--

CREATE INDEX ix_vehicle_verification_requests_combination_id ON transport_resources.vehicle_verification_requests USING btree (vehicle_combination_id);


--
-- Name: ix_vehicle_verification_requests_ingestion_status; Type: INDEX; Schema: transport_resources; Owner: -
--

CREATE INDEX ix_vehicle_verification_requests_ingestion_status ON transport_resources.vehicle_verification_requests USING btree (ingestion_status);


--
-- Name: ix_vehicles_owner_user_profile_id; Type: INDEX; Schema: transport_resources; Owner: -
--

CREATE INDEX ix_vehicles_owner_user_profile_id ON transport_resources.vehicles USING btree (owner_user_profile_id);


--
-- Name: IX_merchant_selected_activities_activity_catalog_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX "IX_merchant_selected_activities_activity_catalog_id" ON user_management.merchant_selected_activities USING btree (activity_catalog_id);


--
-- Name: IX_transport_company_foundation_drafts_commercial_registration~; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX "IX_transport_company_foundation_drafts_commercial_registration~" ON user_management.transport_company_foundation_drafts USING btree (commercial_registration_document_id);


--
-- Name: IX_transport_company_foundation_drafts_legal_form_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX "IX_transport_company_foundation_drafts_legal_form_id" ON user_management.transport_company_foundation_drafts USING btree (legal_form_id);


--
-- Name: IX_transport_company_license_draft_documents_document_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX "IX_transport_company_license_draft_documents_document_id" ON user_management.transport_company_license_draft_documents USING btree (document_id);


--
-- Name: IX_transport_company_license_draft_documents_superseded_docume~; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX "IX_transport_company_license_draft_documents_superseded_docume~" ON user_management.transport_company_license_draft_documents USING btree (superseded_document_id);


--
-- Name: IX_transport_company_license_drafts_transport_license_document~; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX "IX_transport_company_license_drafts_transport_license_document~" ON user_management.transport_company_license_drafts USING btree (transport_license_document_id);


--
-- Name: IX_transport_company_license_version_documents_document_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX "IX_transport_company_license_version_documents_document_id" ON user_management.transport_company_license_version_documents USING btree (document_id);


--
-- Name: IX_transport_company_license_versions_approved_license_documen~; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX "IX_transport_company_license_versions_approved_license_documen~" ON user_management.transport_company_license_versions USING btree (approved_license_document_id);


--
-- Name: IX_transport_company_license_versions_transport_company_profil~; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX "IX_transport_company_license_versions_transport_company_profil~" ON user_management.transport_company_license_versions USING btree (transport_company_profile_id);


--
-- Name: IX_transport_company_licenses_active_effective_version_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX "IX_transport_company_licenses_active_effective_version_id" ON user_management.transport_company_licenses USING btree (active_effective_version_id);


--
-- Name: IX_transport_company_licenses_latest_approved_version_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX "IX_transport_company_licenses_latest_approved_version_id" ON user_management.transport_company_licenses USING btree (latest_approved_version_id);


--
-- Name: IX_transport_company_profiles_foundation_document_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX "IX_transport_company_profiles_foundation_document_id" ON user_management.transport_company_profiles USING btree (foundation_document_id);


--
-- Name: IX_transport_company_profiles_legal_form_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX "IX_transport_company_profiles_legal_form_id" ON user_management.transport_company_profiles USING btree (legal_form_id);


--
-- Name: ix_authorized_representatives_company_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE UNIQUE INDEX ix_authorized_representatives_company_id ON user_management.authorized_representatives USING btree (company_merchant_profile_id);


--
-- Name: ix_commercial_activity_catalog_code; Type: INDEX; Schema: user_management; Owner: -
--

CREATE UNIQUE INDEX ix_commercial_activity_catalog_code ON user_management.commercial_activity_catalog USING btree (code);


--
-- Name: ix_company_foundation_drafts_status; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_company_foundation_drafts_status ON user_management.transport_company_foundation_drafts USING btree (draft_status);


--
-- Name: ix_company_legal_form_catalog_code; Type: INDEX; Schema: user_management; Owner: -
--

CREATE UNIQUE INDEX ix_company_legal_form_catalog_code ON user_management.company_legal_form_catalog USING btree (code);


--
-- Name: ix_company_license_drafts_status; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_company_license_drafts_status ON user_management.transport_company_license_drafts USING btree (draft_status);


--
-- Name: ix_company_license_versions_license_version; Type: INDEX; Schema: user_management; Owner: -
--

CREATE UNIQUE INDEX ix_company_license_versions_license_version ON user_management.transport_company_license_versions USING btree (transport_company_license_id, version_number);


--
-- Name: ix_company_merchant_profiles_cr_number; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_company_merchant_profiles_cr_number ON user_management.company_merchant_profiles USING btree (commercial_registration_number);


--
-- Name: ix_document_upload_operations_lease_expires_at_utc; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_document_upload_operations_lease_expires_at_utc ON user_management.document_upload_operations USING btree (lease_expires_at_utc);


--
-- Name: ix_document_upload_operations_next_retry_at_utc; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_document_upload_operations_next_retry_at_utc ON user_management.document_upload_operations USING btree (next_retry_at_utc);


--
-- Name: ix_document_upload_operations_status; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_document_upload_operations_status ON user_management.document_upload_operations USING btree (status);


--
-- Name: ix_document_upload_operations_target_document_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_document_upload_operations_target_document_id ON user_management.document_upload_operations USING btree (target_document_id);


--
-- Name: ix_document_upload_operations_user_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_document_upload_operations_user_id ON user_management.document_upload_operations USING btree (user_id);


--
-- Name: ix_document_upload_operations_user_profile_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_document_upload_operations_user_profile_id ON user_management.document_upload_operations USING btree (user_profile_id);


--
-- Name: ix_driver_license_drafts_user_profile_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE UNIQUE INDEX ix_driver_license_drafts_user_profile_id ON user_management.driver_license_drafts USING btree (user_profile_id);


--
-- Name: ix_individual_merchant_profiles_cr_number; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_individual_merchant_profiles_cr_number ON user_management.individual_merchant_profiles USING btree (commercial_registration_number);


--
-- Name: ix_merchant_selected_activities_profile_activity; Type: INDEX; Schema: user_management; Owner: -
--

CREATE UNIQUE INDEX ix_merchant_selected_activities_profile_activity ON user_management.merchant_selected_activities USING btree (user_profile_id, activity_catalog_id);


--
-- Name: ix_profile_documents_user_profile_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_profile_documents_user_profile_id ON user_management.profile_documents USING btree (user_profile_id);


--
-- Name: ix_profile_documents_user_profile_id_document_type_active; Type: INDEX; Schema: user_management; Owner: -
--

CREATE UNIQUE INDEX ix_profile_documents_user_profile_id_document_type_active ON user_management.profile_documents USING btree (user_profile_id, document_type) WHERE ((document_status)::text <> 'Superseded'::text);


--
-- Name: ix_registration_operations_registration_binding_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_registration_operations_registration_binding_id ON user_management.registration_operations USING btree (registration_binding_id);


--
-- Name: ix_registration_processes_identity_user_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_registration_processes_identity_user_id ON user_management.registration_processes USING btree (identity_user_id);


--
-- Name: ix_registration_processes_next_retry_at_utc; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_registration_processes_next_retry_at_utc ON user_management.registration_processes USING btree (next_retry_at_utc);


--
-- Name: ix_registration_processes_phone_number_e164; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_registration_processes_phone_number_e164 ON user_management.registration_processes USING btree (phone_number_e164);


--
-- Name: ix_registration_processes_provisioning_request_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_registration_processes_provisioning_request_id ON user_management.registration_processes USING btree (provisioning_request_id);


--
-- Name: ix_registration_processes_status; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_registration_processes_status ON user_management.registration_processes USING btree (status);


--
-- Name: ix_transport_company_licenses_status; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_transport_company_licenses_status ON user_management.transport_company_licenses USING btree (authorization_status);


--
-- Name: ix_transport_license_authorities_code; Type: INDEX; Schema: user_management; Owner: -
--

CREATE UNIQUE INDEX ix_transport_license_authorities_code ON user_management.transport_license_issuing_authority_catalog USING btree (code);


--
-- Name: ix_transport_license_authority_audit_logs_authority_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_transport_license_authority_audit_logs_authority_id ON user_management.transport_license_authority_audit_logs USING btree (issuing_authority_id);


--
-- Name: ix_transport_office_activity_auth_profile_activity; Type: INDEX; Schema: user_management; Owner: -
--

CREATE UNIQUE INDEX ix_transport_office_activity_auth_profile_activity ON user_management.transport_office_activity_authorizations USING btree (transport_office_profile_id, activity_kind);


--
-- Name: ix_transport_office_license_drafts_profile_activity; Type: INDEX; Schema: user_management; Owner: -
--

CREATE UNIQUE INDEX ix_transport_office_license_drafts_profile_activity ON user_management.transport_office_license_drafts USING btree (user_profile_id, activity_kind);


--
-- Name: ix_transport_office_license_versions_auth_version; Type: INDEX; Schema: user_management; Owner: -
--

CREATE UNIQUE INDEX ix_transport_office_license_versions_auth_version ON user_management.transport_office_activity_license_versions USING btree (activity_authorization_id, version_number);


--
-- Name: ix_user_profile_drafts_user_profile_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE UNIQUE INDEX ix_user_profile_drafts_user_profile_id ON user_management.user_profile_drafts USING btree (user_profile_id);


--
-- Name: ix_user_profiles_user_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE UNIQUE INDEX ix_user_profiles_user_id ON user_management.user_profiles USING btree (user_id);


--
-- Name: ix_verification_documents_owner_user_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_verification_documents_owner_user_id ON user_management.verification_documents USING btree (owner_user_id);


--
-- Name: ix_verification_documents_sha256; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_verification_documents_sha256 ON user_management.verification_documents USING btree (sha256_checksum);


--
-- Name: ix_verification_requests_ingestion_lease_expires_at_utc; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_verification_requests_ingestion_lease_expires_at_utc ON user_management.verification_requests USING btree (ingestion_lease_expires_at_utc);


--
-- Name: ix_verification_requests_ingestion_status; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_verification_requests_ingestion_status ON user_management.verification_requests USING btree (ingestion_status);


--
-- Name: ix_verification_requests_next_ingestion_retry_at_utc; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_verification_requests_next_ingestion_retry_at_utc ON user_management.verification_requests USING btree (next_ingestion_retry_at_utc);


--
-- Name: ix_verification_requests_snapshot_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE UNIQUE INDEX ix_verification_requests_snapshot_id ON user_management.verification_requests USING btree (snapshot_id);


--
-- Name: ix_verification_requests_user_profile_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_verification_requests_user_profile_id ON user_management.verification_requests USING btree (user_profile_id);


--
-- Name: ix_verification_snapshot_documents_snapshot_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_verification_snapshot_documents_snapshot_id ON user_management.verification_snapshot_documents USING btree (snapshot_id);


--
-- Name: ix_verification_snapshots_user_profile_id; Type: INDEX; Schema: user_management; Owner: -
--

CREATE INDEX ix_verification_snapshots_user_profile_id ON user_management.verification_snapshots USING btree (user_profile_id);


--
-- Name: uq_company_license_version_document; Type: INDEX; Schema: user_management; Owner: -
--

CREATE UNIQUE INDEX uq_company_license_version_document ON user_management.transport_company_license_version_documents USING btree (license_version_id, document_id);


--
-- Name: uq_company_license_version_source_draft; Type: INDEX; Schema: user_management; Owner: -
--

CREATE UNIQUE INDEX uq_company_license_version_source_draft ON user_management.transport_company_license_versions USING btree (source_draft_id) WHERE (source_draft_id IS NOT NULL);


--
-- Name: uq_company_license_version_source_request; Type: INDEX; Schema: user_management; Owner: -
--

CREATE UNIQUE INDEX uq_company_license_version_source_request ON user_management.transport_company_license_versions USING btree (source_verification_request_id) WHERE (source_verification_request_id IS NOT NULL);


--
-- Name: uq_single_current_activity_license; Type: INDEX; Schema: user_management; Owner: -
--

CREATE UNIQUE INDEX uq_single_current_activity_license ON user_management.transport_company_licenses USING btree (transport_company_profile_id, activity_kind) WHERE (is_current = true);


--
-- Name: uq_single_current_primary_certificate_per_draft; Type: INDEX; Schema: user_management; Owner: -
--

CREATE UNIQUE INDEX uq_single_current_primary_certificate_per_draft ON user_management.transport_company_license_draft_documents USING btree (license_draft_id) WHERE ((document_role = 1) AND (is_current_certificate = true));


--
-- Name: uq_single_open_company_foundation_draft; Type: INDEX; Schema: user_management; Owner: -
--

CREATE UNIQUE INDEX uq_single_open_company_foundation_draft ON user_management.transport_company_foundation_drafts USING btree (transport_company_profile_id) WHERE (draft_status = ANY (ARRAY[1, 2, 3]));


--
-- Name: uq_single_open_company_license_draft; Type: INDEX; Schema: user_management; Owner: -
--

CREATE UNIQUE INDEX uq_single_open_company_license_draft ON user_management.transport_company_license_drafts USING btree (transport_company_profile_id, activity_kind) WHERE (draft_status = ANY (ARRAY[1, 2, 3]));


--
-- Name: transport_company_foundation_drafts trg_company_foundation_draft_immutability; Type: TRIGGER; Schema: user_management; Owner: -
--

CREATE TRIGGER trg_company_foundation_draft_immutability BEFORE DELETE OR UPDATE ON user_management.transport_company_foundation_drafts FOR EACH ROW EXECUTE FUNCTION user_management.trg_prevent_terminal_draft_mutation();


--
-- Name: transport_company_license_drafts trg_company_license_draft_immutability; Type: TRIGGER; Schema: user_management; Owner: -
--

CREATE TRIGGER trg_company_license_draft_immutability BEFORE DELETE OR UPDATE ON user_management.transport_company_license_drafts FOR EACH ROW EXECUTE FUNCTION user_management.trg_prevent_terminal_draft_mutation();


--
-- Name: transport_company_license_versions trg_company_license_version_legacy_guard; Type: TRIGGER; Schema: user_management; Owner: -
--

CREATE TRIGGER trg_company_license_version_legacy_guard BEFORE INSERT OR UPDATE ON user_management.transport_company_license_versions FOR EACH ROW EXECUTE FUNCTION user_management.trg_prevent_new_legacy_license_version();


--
-- Name: registration_processes trg_registration_processes_immutable_account_type; Type: TRIGGER; Schema: user_management; Owner: -
--

CREATE TRIGGER trg_registration_processes_immutable_account_type BEFORE UPDATE ON user_management.registration_processes FOR EACH ROW EXECUTE FUNCTION user_management.prevent_account_type_mutation();


--
-- Name: user_profiles trg_user_profiles_immutable_account_type; Type: TRIGGER; Schema: user_management; Owner: -
--

CREATE TRIGGER trg_user_profiles_immutable_account_type BEFORE UPDATE ON user_management.user_profiles FOR EACH ROW EXECUTE FUNCTION user_management.prevent_account_type_mutation();


--
-- Name: admin_override_operations FK_admin_override_operations_verification_cases_case_id; Type: FK CONSTRAINT; Schema: administration; Owner: -
--

ALTER TABLE ONLY administration.admin_override_operations
    ADD CONSTRAINT "FK_admin_override_operations_verification_cases_case_id" FOREIGN KEY (case_id) REFERENCES administration.verification_cases(id) ON DELETE CASCADE;


--
-- Name: document_audit_records FK_document_audit_records_verification_cases_case_id; Type: FK CONSTRAINT; Schema: administration; Owner: -
--

ALTER TABLE ONLY administration.document_audit_records
    ADD CONSTRAINT "FK_document_audit_records_verification_cases_case_id" FOREIGN KEY (case_id) REFERENCES administration.verification_cases(id) ON DELETE CASCADE;


--
-- Name: rejection_reason_items FK_rejection_reason_items_verification_decisions_decision_id; Type: FK CONSTRAINT; Schema: administration; Owner: -
--

ALTER TABLE ONLY administration.rejection_reason_items
    ADD CONSTRAINT "FK_rejection_reason_items_verification_decisions_decision_id" FOREIGN KEY (decision_id) REFERENCES administration.verification_decisions(id) ON DELETE CASCADE;


--
-- Name: verification_claims FK_verification_claims_verification_cases_case_id; Type: FK CONSTRAINT; Schema: administration; Owner: -
--

ALTER TABLE ONLY administration.verification_claims
    ADD CONSTRAINT "FK_verification_claims_verification_cases_case_id" FOREIGN KEY (case_id) REFERENCES administration.verification_cases(id) ON DELETE CASCADE;


--
-- Name: verification_decisions FK_verification_decisions_verification_cases_case_id; Type: FK CONSTRAINT; Schema: administration; Owner: -
--

ALTER TABLE ONLY administration.verification_decisions
    ADD CONSTRAINT "FK_verification_decisions_verification_cases_case_id" FOREIGN KEY (case_id) REFERENCES administration.verification_cases(id) ON DELETE CASCADE;


--
-- Name: AspNetRoleClaims FK_AspNetRoleClaims_AspNetRoles_RoleId; Type: FK CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity."AspNetRoleClaims"
    ADD CONSTRAINT "FK_AspNetRoleClaims_AspNetRoles_RoleId" FOREIGN KEY ("RoleId") REFERENCES identity."AspNetRoles"("Id") ON DELETE CASCADE;


--
-- Name: AspNetUserClaims FK_AspNetUserClaims_AspNetUsers_UserId; Type: FK CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity."AspNetUserClaims"
    ADD CONSTRAINT "FK_AspNetUserClaims_AspNetUsers_UserId" FOREIGN KEY ("UserId") REFERENCES identity."AspNetUsers"("Id") ON DELETE CASCADE;


--
-- Name: AspNetUserLogins FK_AspNetUserLogins_AspNetUsers_UserId; Type: FK CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity."AspNetUserLogins"
    ADD CONSTRAINT "FK_AspNetUserLogins_AspNetUsers_UserId" FOREIGN KEY ("UserId") REFERENCES identity."AspNetUsers"("Id") ON DELETE CASCADE;


--
-- Name: AspNetUserRoles FK_AspNetUserRoles_AspNetRoles_RoleId; Type: FK CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity."AspNetUserRoles"
    ADD CONSTRAINT "FK_AspNetUserRoles_AspNetRoles_RoleId" FOREIGN KEY ("RoleId") REFERENCES identity."AspNetRoles"("Id") ON DELETE CASCADE;


--
-- Name: AspNetUserRoles FK_AspNetUserRoles_AspNetUsers_UserId; Type: FK CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity."AspNetUserRoles"
    ADD CONSTRAINT "FK_AspNetUserRoles_AspNetUsers_UserId" FOREIGN KEY ("UserId") REFERENCES identity."AspNetUsers"("Id") ON DELETE CASCADE;


--
-- Name: AspNetUserTokens FK_AspNetUserTokens_AspNetUsers_UserId; Type: FK CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity."AspNetUserTokens"
    ADD CONSTRAINT "FK_AspNetUserTokens_AspNetUsers_UserId" FOREIGN KEY ("UserId") REFERENCES identity."AspNetUsers"("Id") ON DELETE CASCADE;


--
-- Name: password_recoveries FK_password_recoveries_AspNetUsers_user_id; Type: FK CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.password_recoveries
    ADD CONSTRAINT "FK_password_recoveries_AspNetUsers_user_id" FOREIGN KEY (user_id) REFERENCES identity."AspNetUsers"("Id") ON DELETE CASCADE;


--
-- Name: provisioning_requests FK_provisioning_requests_AspNetUsers_identity_user_id; Type: FK CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.provisioning_requests
    ADD CONSTRAINT "FK_provisioning_requests_AspNetUsers_identity_user_id" FOREIGN KEY (identity_user_id) REFERENCES identity."AspNetUsers"("Id") ON DELETE CASCADE;


--
-- Name: refresh_tokens FK_refresh_tokens_user_sessions_session_id; Type: FK CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.refresh_tokens
    ADD CONSTRAINT "FK_refresh_tokens_user_sessions_session_id" FOREIGN KEY (session_id) REFERENCES identity.user_sessions(id) ON DELETE CASCADE;


--
-- Name: user_sessions FK_user_sessions_AspNetUsers_user_id; Type: FK CONSTRAINT; Schema: identity; Owner: -
--

ALTER TABLE ONLY identity.user_sessions
    ADD CONSTRAINT "FK_user_sessions_AspNetUsers_user_id" FOREIGN KEY (user_id) REFERENCES identity."AspNetUsers"("Id") ON DELETE CASCADE;


--
-- Name: vehicle_snapshot_documents FK_vehicle_snapshot_documents_vehicle_verification_snapshots_s~; Type: FK CONSTRAINT; Schema: transport_resources; Owner: -
--

ALTER TABLE ONLY transport_resources.vehicle_snapshot_documents
    ADD CONSTRAINT "FK_vehicle_snapshot_documents_vehicle_verification_snapshots_s~" FOREIGN KEY (snapshot_id) REFERENCES transport_resources.vehicle_verification_snapshots(id) ON DELETE CASCADE;


--
-- Name: vehicle_verification_requests FK_vehicle_verification_requests_vehicle_verification_snapshot~; Type: FK CONSTRAINT; Schema: transport_resources; Owner: -
--

ALTER TABLE ONLY transport_resources.vehicle_verification_requests
    ADD CONSTRAINT "FK_vehicle_verification_requests_vehicle_verification_snapshot~" FOREIGN KEY (snapshot_id) REFERENCES transport_resources.vehicle_verification_snapshots(id) ON DELETE CASCADE;


--
-- Name: authorized_representatives FK_authorized_representatives_company_merchant_profiles_compan~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.authorized_representatives
    ADD CONSTRAINT "FK_authorized_representatives_company_merchant_profiles_compan~" FOREIGN KEY (company_merchant_profile_id) REFERENCES user_management.company_merchant_profiles(user_profile_id) ON DELETE CASCADE;


--
-- Name: company_merchant_profiles FK_company_merchant_profiles_user_profiles_user_profile_id; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.company_merchant_profiles
    ADD CONSTRAINT "FK_company_merchant_profiles_user_profiles_user_profile_id" FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE;


--
-- Name: driver_license_drafts FK_driver_license_drafts_user_profiles_user_profile_id; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.driver_license_drafts
    ADD CONSTRAINT "FK_driver_license_drafts_user_profiles_user_profile_id" FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE;


--
-- Name: driver_profiles FK_driver_profiles_user_profiles_user_profile_id; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.driver_profiles
    ADD CONSTRAINT "FK_driver_profiles_user_profiles_user_profile_id" FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE;


--
-- Name: individual_merchant_profiles FK_individual_merchant_profiles_user_profiles_user_profile_id; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.individual_merchant_profiles
    ADD CONSTRAINT "FK_individual_merchant_profiles_user_profiles_user_profile_id" FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE;


--
-- Name: individual_profiles FK_individual_profiles_user_profiles_user_profile_id; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.individual_profiles
    ADD CONSTRAINT "FK_individual_profiles_user_profiles_user_profile_id" FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE;


--
-- Name: merchant_selected_activities FK_merchant_selected_activities_commercial_activity_catalog_ac~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.merchant_selected_activities
    ADD CONSTRAINT "FK_merchant_selected_activities_commercial_activity_catalog_ac~" FOREIGN KEY (activity_catalog_id) REFERENCES user_management.commercial_activity_catalog(id) ON DELETE RESTRICT;


--
-- Name: merchant_selected_activities FK_merchant_selected_activities_user_profiles_user_profile_id; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.merchant_selected_activities
    ADD CONSTRAINT "FK_merchant_selected_activities_user_profiles_user_profile_id" FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE;


--
-- Name: profile_documents FK_profile_documents_user_profiles_user_profile_id; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.profile_documents
    ADD CONSTRAINT "FK_profile_documents_user_profiles_user_profile_id" FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE;


--
-- Name: registration_operations FK_registration_operations_registration_processes_registration~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.registration_operations
    ADD CONSTRAINT "FK_registration_operations_registration_processes_registration~" FOREIGN KEY (registration_binding_id) REFERENCES user_management.registration_processes(registration_binding_id) ON DELETE CASCADE;


--
-- Name: transport_company_foundation_drafts FK_transport_company_foundation_drafts_company_legal_form_cata~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_foundation_drafts
    ADD CONSTRAINT "FK_transport_company_foundation_drafts_company_legal_form_cata~" FOREIGN KEY (legal_form_id) REFERENCES user_management.company_legal_form_catalog(id) ON DELETE RESTRICT;


--
-- Name: transport_company_foundation_drafts FK_transport_company_foundation_drafts_transport_company_profi~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_foundation_drafts
    ADD CONSTRAINT "FK_transport_company_foundation_drafts_transport_company_profi~" FOREIGN KEY (transport_company_profile_id) REFERENCES user_management.transport_company_profiles(user_profile_id) ON DELETE RESTRICT;


--
-- Name: transport_company_foundation_drafts FK_transport_company_foundation_drafts_verification_documents_~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_foundation_drafts
    ADD CONSTRAINT "FK_transport_company_foundation_drafts_verification_documents_~" FOREIGN KEY (commercial_registration_document_id) REFERENCES user_management.verification_documents(id) ON DELETE RESTRICT;


--
-- Name: transport_company_license_draft_documents FK_transport_company_license_draft_documents_transport_company~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_license_draft_documents
    ADD CONSTRAINT "FK_transport_company_license_draft_documents_transport_company~" FOREIGN KEY (license_draft_id) REFERENCES user_management.transport_company_license_drafts(id) ON DELETE CASCADE;


--
-- Name: transport_company_license_draft_documents FK_transport_company_license_draft_documents_verification_docu~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_license_draft_documents
    ADD CONSTRAINT "FK_transport_company_license_draft_documents_verification_docu~" FOREIGN KEY (document_id) REFERENCES user_management.verification_documents(id) ON DELETE RESTRICT;


--
-- Name: transport_company_license_draft_documents FK_transport_company_license_draft_documents_verification_doc~1; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_license_draft_documents
    ADD CONSTRAINT "FK_transport_company_license_draft_documents_verification_doc~1" FOREIGN KEY (superseded_document_id) REFERENCES user_management.verification_documents(id) ON DELETE RESTRICT;


--
-- Name: transport_company_license_drafts FK_transport_company_license_drafts_transport_company_profiles~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_license_drafts
    ADD CONSTRAINT "FK_transport_company_license_drafts_transport_company_profiles~" FOREIGN KEY (transport_company_profile_id) REFERENCES user_management.transport_company_profiles(user_profile_id) ON DELETE RESTRICT;


--
-- Name: transport_company_license_drafts FK_transport_company_license_drafts_verification_documents_tra~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_license_drafts
    ADD CONSTRAINT "FK_transport_company_license_drafts_verification_documents_tra~" FOREIGN KEY (transport_license_document_id) REFERENCES user_management.verification_documents(id) ON DELETE RESTRICT;


--
-- Name: transport_company_license_version_documents FK_transport_company_license_version_documents_transport_compa~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_license_version_documents
    ADD CONSTRAINT "FK_transport_company_license_version_documents_transport_compa~" FOREIGN KEY (license_version_id) REFERENCES user_management.transport_company_license_versions(id) ON DELETE CASCADE;


--
-- Name: transport_company_license_version_documents FK_transport_company_license_version_documents_verification_do~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_license_version_documents
    ADD CONSTRAINT "FK_transport_company_license_version_documents_verification_do~" FOREIGN KEY (document_id) REFERENCES user_management.verification_documents(id) ON DELETE RESTRICT;


--
-- Name: transport_company_license_versions FK_transport_company_license_versions_transport_company_licens~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_license_versions
    ADD CONSTRAINT "FK_transport_company_license_versions_transport_company_licens~" FOREIGN KEY (transport_company_license_id) REFERENCES user_management.transport_company_licenses(id) ON DELETE RESTRICT;


--
-- Name: transport_company_license_versions FK_transport_company_license_versions_transport_company_profil~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_license_versions
    ADD CONSTRAINT "FK_transport_company_license_versions_transport_company_profil~" FOREIGN KEY (transport_company_profile_id) REFERENCES user_management.transport_company_profiles(user_profile_id) ON DELETE RESTRICT;


--
-- Name: transport_company_license_versions FK_transport_company_license_versions_verification_documents_a~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_license_versions
    ADD CONSTRAINT "FK_transport_company_license_versions_verification_documents_a~" FOREIGN KEY (approved_license_document_id) REFERENCES user_management.verification_documents(id) ON DELETE RESTRICT;


--
-- Name: transport_company_licenses FK_transport_company_licenses_transport_company_license_versio~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_licenses
    ADD CONSTRAINT "FK_transport_company_licenses_transport_company_license_versio~" FOREIGN KEY (active_effective_version_id) REFERENCES user_management.transport_company_license_versions(id) ON DELETE RESTRICT;


--
-- Name: transport_company_licenses FK_transport_company_licenses_transport_company_license_versi~1; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_licenses
    ADD CONSTRAINT "FK_transport_company_licenses_transport_company_license_versi~1" FOREIGN KEY (latest_approved_version_id) REFERENCES user_management.transport_company_license_versions(id) ON DELETE RESTRICT;


--
-- Name: transport_company_licenses FK_transport_company_licenses_transport_company_profiles_trans~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_licenses
    ADD CONSTRAINT "FK_transport_company_licenses_transport_company_profiles_trans~" FOREIGN KEY (transport_company_profile_id) REFERENCES user_management.transport_company_profiles(user_profile_id) ON DELETE RESTRICT;


--
-- Name: transport_company_profiles FK_transport_company_profiles_company_legal_form_catalog_legal~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_profiles
    ADD CONSTRAINT "FK_transport_company_profiles_company_legal_form_catalog_legal~" FOREIGN KEY (legal_form_id) REFERENCES user_management.company_legal_form_catalog(id) ON DELETE RESTRICT;


--
-- Name: transport_company_profiles FK_transport_company_profiles_user_profiles_user_profile_id; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_profiles
    ADD CONSTRAINT "FK_transport_company_profiles_user_profiles_user_profile_id" FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE;


--
-- Name: transport_company_profiles FK_transport_company_profiles_verification_documents_foundatio~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_company_profiles
    ADD CONSTRAINT "FK_transport_company_profiles_verification_documents_foundatio~" FOREIGN KEY (foundation_document_id) REFERENCES user_management.verification_documents(id) ON DELETE RESTRICT;


--
-- Name: transport_license_authority_audit_logs FK_transport_license_authority_audit_logs_transport_license_is~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_license_authority_audit_logs
    ADD CONSTRAINT "FK_transport_license_authority_audit_logs_transport_license_is~" FOREIGN KEY (issuing_authority_id) REFERENCES user_management.transport_license_issuing_authority_catalog(id) ON DELETE CASCADE;


--
-- Name: transport_office_activity_authorizations FK_transport_office_activity_authorizations_transport_office_p~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_office_activity_authorizations
    ADD CONSTRAINT "FK_transport_office_activity_authorizations_transport_office_p~" FOREIGN KEY (transport_office_profile_id) REFERENCES user_management.transport_office_profiles(user_profile_id) ON DELETE CASCADE;


--
-- Name: transport_office_activity_license_versions FK_transport_office_activity_license_versions_transport_office~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_office_activity_license_versions
    ADD CONSTRAINT "FK_transport_office_activity_license_versions_transport_office~" FOREIGN KEY (activity_authorization_id) REFERENCES user_management.transport_office_activity_authorizations(id) ON DELETE CASCADE;


--
-- Name: transport_office_license_drafts FK_transport_office_license_drafts_user_profiles_user_profile_~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_office_license_drafts
    ADD CONSTRAINT "FK_transport_office_license_drafts_user_profiles_user_profile_~" FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE;


--
-- Name: transport_office_profiles FK_transport_office_profiles_user_profiles_user_profile_id; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.transport_office_profiles
    ADD CONSTRAINT "FK_transport_office_profiles_user_profiles_user_profile_id" FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE;


--
-- Name: user_profile_drafts FK_user_profile_drafts_user_profiles_user_profile_id; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.user_profile_drafts
    ADD CONSTRAINT "FK_user_profile_drafts_user_profiles_user_profile_id" FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE;


--
-- Name: verification_requests FK_verification_requests_user_profiles_user_profile_id; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.verification_requests
    ADD CONSTRAINT "FK_verification_requests_user_profiles_user_profile_id" FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE;


--
-- Name: verification_requests FK_verification_requests_verification_snapshots_snapshot_id; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.verification_requests
    ADD CONSTRAINT "FK_verification_requests_verification_snapshots_snapshot_id" FOREIGN KEY (snapshot_id) REFERENCES user_management.verification_snapshots(id) ON DELETE CASCADE;


--
-- Name: verification_snapshot_documents FK_verification_snapshot_documents_verification_snapshots_snap~; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.verification_snapshot_documents
    ADD CONSTRAINT "FK_verification_snapshot_documents_verification_snapshots_snap~" FOREIGN KEY (snapshot_id) REFERENCES user_management.verification_snapshots(id) ON DELETE CASCADE;


--
-- Name: verification_snapshots FK_verification_snapshots_user_profiles_user_profile_id; Type: FK CONSTRAINT; Schema: user_management; Owner: -
--

ALTER TABLE ONLY user_management.verification_snapshots
    ADD CONSTRAINT "FK_verification_snapshots_user_profiles_user_profile_id" FOREIGN KEY (user_profile_id) REFERENCES user_management.user_profiles(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict f8VdT32l03WeExv74r6cMkHkG3Fk6k9rfpShDu9sVpoH2gBk6yVRZkSdbMw6Suu

