--
-- PostgreSQL database dump
--

\restrict jx4yl2Ywy6ui36MhQvj47dNBSsEnRih3uJ1esuExelpqZIWs1LKPqmjQf8rhaGf

-- Dumped from database version 17.12
-- Dumped by pg_dump version 17.12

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
-- Name: user_management; Type: SCHEMA; Schema: -; Owner: postgres
--

CREATE SCHEMA user_management;


ALTER SCHEMA user_management OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: CommercialProfiles; Type: TABLE; Schema: user_management; Owner: postgres
--

CREATE TABLE user_management."CommercialProfiles" (
    "UserProfileId" uuid NOT NULL,
    "RegistryData" jsonb,
    "RepresentativeData" jsonb
);


ALTER TABLE user_management."CommercialProfiles" OWNER TO postgres;

--
-- Name: DriverProfiles; Type: TABLE; Schema: user_management; Owner: postgres
--

CREATE TABLE user_management."DriverProfiles" (
    "UserProfileId" uuid NOT NULL,
    "LicenseData" jsonb,
    "VehicleData" jsonb
);


ALTER TABLE user_management."DriverProfiles" OWNER TO postgres;

--
-- Name: IndividualProfiles; Type: TABLE; Schema: user_management; Owner: postgres
--

CREATE TABLE user_management."IndividualProfiles" (
    "UserProfileId" uuid NOT NULL
);


ALTER TABLE user_management."IndividualProfiles" OWNER TO postgres;

--
-- Name: ProfileDocuments; Type: TABLE; Schema: user_management; Owner: postgres
--

CREATE TABLE user_management."ProfileDocuments" (
    "Id" uuid NOT NULL,
    "UserId" uuid NOT NULL,
    "Type" character varying(50) NOT NULL,
    "ContentType" character varying(100) NOT NULL,
    "FileName" character varying(255) NOT NULL,
    "Content" bytea NOT NULL,
    "UploadedAtUtc" timestamp with time zone NOT NULL
);


ALTER TABLE user_management."ProfileDocuments" OWNER TO postgres;

--
-- Name: ProfileVerificationCases; Type: TABLE; Schema: user_management; Owner: postgres
--

CREATE TABLE user_management."ProfileVerificationCases" (
    "Id" uuid NOT NULL,
    "UserProfileId" uuid NOT NULL,
    "UserId" uuid NOT NULL,
    "Status" character varying(50) NOT NULL,
    "SubmissionNumber" integer NOT NULL,
    "CreatedAtUtc" timestamp with time zone NOT NULL,
    "UpdatedAtUtc" timestamp with time zone NOT NULL,
    "Events" jsonb NOT NULL
);


ALTER TABLE user_management."ProfileVerificationCases" OWNER TO postgres;

--
-- Name: RegistrationOperations; Type: TABLE; Schema: user_management; Owner: postgres
--

CREATE TABLE user_management."RegistrationOperations" (
    "IdempotencyKey" uuid NOT NULL,
    "RequestFingerprint" character varying(128) NOT NULL,
    "FingerprintKeyVersion" character varying(64) NOT NULL,
    "RegistrationBindingId" uuid NOT NULL,
    "RegistrationAccessTokenHash" bytea NOT NULL,
    "EncryptedRegistrationAccessToken" bytea,
    "TokenEncryptionKeyVersion" character varying(64) NOT NULL,
    "EncryptedVerificationProof" bytea,
    "ProofEncryptionKeyVersion" character varying(64),
    "VerificationProofExpiresAtUtc" timestamp with time zone,
    "RegistrationAccessTokenExpiresAtUtc" timestamp with time zone NOT NULL,
    "IdempotencyExpiresAtUtc" timestamp with time zone NOT NULL,
    "MaskedPhoneNumber" character varying(30) NOT NULL,
    "OtpExpiresAtUtc" timestamp with time zone NOT NULL,
    "ResendAvailableAtUtc" timestamp with time zone NOT NULL,
    "OtpDispatchSucceeded" boolean NOT NULL
);


ALTER TABLE user_management."RegistrationOperations" OWNER TO postgres;

--
-- Name: RegistrationProcesses; Type: TABLE; Schema: user_management; Owner: postgres
--

CREATE TABLE user_management."RegistrationProcesses" (
    "RegistrationBindingId" uuid NOT NULL,
    "ProvisioningRequestId" uuid NOT NULL,
    "IdentityUserId" uuid,
    "AccountType" character varying(50) NOT NULL,
    "RequesterProfileType" character varying(50),
    "FullName" character varying(200) NOT NULL,
    "PhoneNumberE164" character varying(20),
    "Status" character varying(50) NOT NULL,
    "TermsAccepted" boolean NOT NULL,
    "TermsVersion" character varying(50) NOT NULL,
    "TermsAcceptedAtUtc" timestamp with time zone NOT NULL,
    "RetryCount" integer NOT NULL,
    "LastError" character varying(2000),
    "NextRetryAtUtc" timestamp with time zone,
    "CreatedAtUtc" timestamp with time zone NOT NULL,
    "UpdatedAtUtc" timestamp with time zone NOT NULL
);


ALTER TABLE user_management."RegistrationProcesses" OWNER TO postgres;

--
-- Name: TransportOfficeProfiles; Type: TABLE; Schema: user_management; Owner: postgres
--

CREATE TABLE user_management."TransportOfficeProfiles" (
    "UserProfileId" uuid NOT NULL
);


ALTER TABLE user_management."TransportOfficeProfiles" OWNER TO postgres;

--
-- Name: UserProfiles; Type: TABLE; Schema: user_management; Owner: postgres
--

CREATE TABLE user_management."UserProfiles" (
    "Id" uuid NOT NULL,
    "UserId" uuid NOT NULL,
    "FullName" character varying(200) NOT NULL,
    "AccountType" character varying(50) NOT NULL,
    "RequesterProfileType" character varying(50),
    "ProfileType" character varying(50) NOT NULL,
    "IdentityData" jsonb,
    "CreatedAtUtc" timestamp with time zone NOT NULL,
    "UpdatedAtUtc" timestamp with time zone NOT NULL
);


ALTER TABLE user_management."UserProfiles" OWNER TO postgres;

--
-- Name: __EFMigrationsHistory; Type: TABLE; Schema: user_management; Owner: postgres
--

CREATE TABLE user_management."__EFMigrationsHistory" (
    "MigrationId" character varying(150) NOT NULL,
    "ProductVersion" character varying(32) NOT NULL
);


ALTER TABLE user_management."__EFMigrationsHistory" OWNER TO postgres;

--
-- Data for Name: CommercialProfiles; Type: TABLE DATA; Schema: user_management; Owner: postgres
--

COPY user_management."CommercialProfiles" ("UserProfileId", "RegistryData", "RepresentativeData") FROM stdin;
\.


--
-- Data for Name: DriverProfiles; Type: TABLE DATA; Schema: user_management; Owner: postgres
--

COPY user_management."DriverProfiles" ("UserProfileId", "LicenseData", "VehicleData") FROM stdin;
\.


--
-- Data for Name: IndividualProfiles; Type: TABLE DATA; Schema: user_management; Owner: postgres
--

COPY user_management."IndividualProfiles" ("UserProfileId") FROM stdin;
\.


--
-- Data for Name: ProfileDocuments; Type: TABLE DATA; Schema: user_management; Owner: postgres
--

COPY user_management."ProfileDocuments" ("Id", "UserId", "Type", "ContentType", "FileName", "Content", "UploadedAtUtc") FROM stdin;
\.


--
-- Data for Name: ProfileVerificationCases; Type: TABLE DATA; Schema: user_management; Owner: postgres
--

COPY user_management."ProfileVerificationCases" ("Id", "UserProfileId", "UserId", "Status", "SubmissionNumber", "CreatedAtUtc", "UpdatedAtUtc", "Events") FROM stdin;
\.


--
-- Data for Name: RegistrationOperations; Type: TABLE DATA; Schema: user_management; Owner: postgres
--

COPY user_management."RegistrationOperations" ("IdempotencyKey", "RequestFingerprint", "FingerprintKeyVersion", "RegistrationBindingId", "RegistrationAccessTokenHash", "EncryptedRegistrationAccessToken", "TokenEncryptionKeyVersion", "EncryptedVerificationProof", "ProofEncryptionKeyVersion", "VerificationProofExpiresAtUtc", "RegistrationAccessTokenExpiresAtUtc", "IdempotencyExpiresAtUtc", "MaskedPhoneNumber", "OtpExpiresAtUtc", "ResendAvailableAtUtc", "OtpDispatchSucceeded") FROM stdin;
\.


--
-- Data for Name: RegistrationProcesses; Type: TABLE DATA; Schema: user_management; Owner: postgres
--

COPY user_management."RegistrationProcesses" ("RegistrationBindingId", "ProvisioningRequestId", "IdentityUserId", "AccountType", "RequesterProfileType", "FullName", "PhoneNumberE164", "Status", "TermsAccepted", "TermsVersion", "TermsAcceptedAtUtc", "RetryCount", "LastError", "NextRetryAtUtc", "CreatedAtUtc", "UpdatedAtUtc") FROM stdin;
\.


--
-- Data for Name: TransportOfficeProfiles; Type: TABLE DATA; Schema: user_management; Owner: postgres
--

COPY user_management."TransportOfficeProfiles" ("UserProfileId") FROM stdin;
\.


--
-- Data for Name: UserProfiles; Type: TABLE DATA; Schema: user_management; Owner: postgres
--

COPY user_management."UserProfiles" ("Id", "UserId", "FullName", "AccountType", "RequesterProfileType", "ProfileType", "IdentityData", "CreatedAtUtc", "UpdatedAtUtc") FROM stdin;
\.


--
-- Data for Name: __EFMigrationsHistory; Type: TABLE DATA; Schema: user_management; Owner: postgres
--

COPY user_management."__EFMigrationsHistory" ("MigrationId", "ProductVersion") FROM stdin;
20261123013329_InitialUserManagement	10.0.0
\.


--
-- Name: CommercialProfiles PK_CommercialProfiles; Type: CONSTRAINT; Schema: user_management; Owner: postgres
--

ALTER TABLE ONLY user_management."CommercialProfiles"
    ADD CONSTRAINT "PK_CommercialProfiles" PRIMARY KEY ("UserProfileId");


--
-- Name: DriverProfiles PK_DriverProfiles; Type: CONSTRAINT; Schema: user_management; Owner: postgres
--

ALTER TABLE ONLY user_management."DriverProfiles"
    ADD CONSTRAINT "PK_DriverProfiles" PRIMARY KEY ("UserProfileId");


--
-- Name: IndividualProfiles PK_IndividualProfiles; Type: CONSTRAINT; Schema: user_management; Owner: postgres
--

ALTER TABLE ONLY user_management."IndividualProfiles"
    ADD CONSTRAINT "PK_IndividualProfiles" PRIMARY KEY ("UserProfileId");


--
-- Name: ProfileDocuments PK_ProfileDocuments; Type: CONSTRAINT; Schema: user_management; Owner: postgres
--

ALTER TABLE ONLY user_management."ProfileDocuments"
    ADD CONSTRAINT "PK_ProfileDocuments" PRIMARY KEY ("Id");


--
-- Name: ProfileVerificationCases PK_ProfileVerificationCases; Type: CONSTRAINT; Schema: user_management; Owner: postgres
--

ALTER TABLE ONLY user_management."ProfileVerificationCases"
    ADD CONSTRAINT "PK_ProfileVerificationCases" PRIMARY KEY ("Id");


--
-- Name: RegistrationOperations PK_RegistrationOperations; Type: CONSTRAINT; Schema: user_management; Owner: postgres
--

ALTER TABLE ONLY user_management."RegistrationOperations"
    ADD CONSTRAINT "PK_RegistrationOperations" PRIMARY KEY ("IdempotencyKey");


--
-- Name: RegistrationProcesses PK_RegistrationProcesses; Type: CONSTRAINT; Schema: user_management; Owner: postgres
--

ALTER TABLE ONLY user_management."RegistrationProcesses"
    ADD CONSTRAINT "PK_RegistrationProcesses" PRIMARY KEY ("RegistrationBindingId");


--
-- Name: TransportOfficeProfiles PK_TransportOfficeProfiles; Type: CONSTRAINT; Schema: user_management; Owner: postgres
--

ALTER TABLE ONLY user_management."TransportOfficeProfiles"
    ADD CONSTRAINT "PK_TransportOfficeProfiles" PRIMARY KEY ("UserProfileId");


--
-- Name: UserProfiles PK_UserProfiles; Type: CONSTRAINT; Schema: user_management; Owner: postgres
--

ALTER TABLE ONLY user_management."UserProfiles"
    ADD CONSTRAINT "PK_UserProfiles" PRIMARY KEY ("Id");


--
-- Name: __EFMigrationsHistory PK___EFMigrationsHistory; Type: CONSTRAINT; Schema: user_management; Owner: postgres
--

ALTER TABLE ONLY user_management."__EFMigrationsHistory"
    ADD CONSTRAINT "PK___EFMigrationsHistory" PRIMARY KEY ("MigrationId");


--
-- Name: IX_ProfileDocuments_UploadedAtUtc; Type: INDEX; Schema: user_management; Owner: postgres
--

CREATE INDEX "IX_ProfileDocuments_UploadedAtUtc" ON user_management."ProfileDocuments" USING btree ("UploadedAtUtc");


--
-- Name: IX_ProfileDocuments_UserId; Type: INDEX; Schema: user_management; Owner: postgres
--

CREATE INDEX "IX_ProfileDocuments_UserId" ON user_management."ProfileDocuments" USING btree ("UserId");


--
-- Name: IX_ProfileVerificationCases_Status; Type: INDEX; Schema: user_management; Owner: postgres
--

CREATE INDEX "IX_ProfileVerificationCases_Status" ON user_management."ProfileVerificationCases" USING btree ("Status");


--
-- Name: IX_ProfileVerificationCases_Status_UpdatedAtUtc; Type: INDEX; Schema: user_management; Owner: postgres
--

CREATE INDEX "IX_ProfileVerificationCases_Status_UpdatedAtUtc" ON user_management."ProfileVerificationCases" USING btree ("Status", "UpdatedAtUtc");


--
-- Name: IX_ProfileVerificationCases_UserId; Type: INDEX; Schema: user_management; Owner: postgres
--

CREATE INDEX "IX_ProfileVerificationCases_UserId" ON user_management."ProfileVerificationCases" USING btree ("UserId");


--
-- Name: IX_ProfileVerificationCases_UserProfileId; Type: INDEX; Schema: user_management; Owner: postgres
--

CREATE INDEX "IX_ProfileVerificationCases_UserProfileId" ON user_management."ProfileVerificationCases" USING btree ("UserProfileId");


--
-- Name: IX_RegistrationOperations_IdempotencyExpiresAtUtc; Type: INDEX; Schema: user_management; Owner: postgres
--

CREATE INDEX "IX_RegistrationOperations_IdempotencyExpiresAtUtc" ON user_management."RegistrationOperations" USING btree ("IdempotencyExpiresAtUtc");


--
-- Name: IX_RegistrationOperations_RegistrationBindingId; Type: INDEX; Schema: user_management; Owner: postgres
--

CREATE INDEX "IX_RegistrationOperations_RegistrationBindingId" ON user_management."RegistrationOperations" USING btree ("RegistrationBindingId");


--
-- Name: IX_RegistrationProcesses_IdentityUserId; Type: INDEX; Schema: user_management; Owner: postgres
--

CREATE INDEX "IX_RegistrationProcesses_IdentityUserId" ON user_management."RegistrationProcesses" USING btree ("IdentityUserId");


--
-- Name: IX_RegistrationProcesses_NextRetryAtUtc; Type: INDEX; Schema: user_management; Owner: postgres
--

CREATE INDEX "IX_RegistrationProcesses_NextRetryAtUtc" ON user_management."RegistrationProcesses" USING btree ("NextRetryAtUtc");


--
-- Name: IX_RegistrationProcesses_PhoneNumberE164; Type: INDEX; Schema: user_management; Owner: postgres
--

CREATE INDEX "IX_RegistrationProcesses_PhoneNumberE164" ON user_management."RegistrationProcesses" USING btree ("PhoneNumberE164");


--
-- Name: IX_RegistrationProcesses_ProvisioningRequestId; Type: INDEX; Schema: user_management; Owner: postgres
--

CREATE INDEX "IX_RegistrationProcesses_ProvisioningRequestId" ON user_management."RegistrationProcesses" USING btree ("ProvisioningRequestId");


--
-- Name: IX_RegistrationProcesses_Status; Type: INDEX; Schema: user_management; Owner: postgres
--

CREATE INDEX "IX_RegistrationProcesses_Status" ON user_management."RegistrationProcesses" USING btree ("Status");


--
-- Name: IX_UserProfiles_CreatedAtUtc; Type: INDEX; Schema: user_management; Owner: postgres
--

CREATE INDEX "IX_UserProfiles_CreatedAtUtc" ON user_management."UserProfiles" USING btree ("CreatedAtUtc");


--
-- Name: IX_UserProfiles_UserId; Type: INDEX; Schema: user_management; Owner: postgres
--

CREATE UNIQUE INDEX "IX_UserProfiles_UserId" ON user_management."UserProfiles" USING btree ("UserId");


--
-- Name: CommercialProfiles FK_CommercialProfiles_UserProfiles_UserProfileId; Type: FK CONSTRAINT; Schema: user_management; Owner: postgres
--

ALTER TABLE ONLY user_management."CommercialProfiles"
    ADD CONSTRAINT "FK_CommercialProfiles_UserProfiles_UserProfileId" FOREIGN KEY ("UserProfileId") REFERENCES user_management."UserProfiles"("Id") ON DELETE CASCADE;


--
-- Name: DriverProfiles FK_DriverProfiles_UserProfiles_UserProfileId; Type: FK CONSTRAINT; Schema: user_management; Owner: postgres
--

ALTER TABLE ONLY user_management."DriverProfiles"
    ADD CONSTRAINT "FK_DriverProfiles_UserProfiles_UserProfileId" FOREIGN KEY ("UserProfileId") REFERENCES user_management."UserProfiles"("Id") ON DELETE CASCADE;


--
-- Name: IndividualProfiles FK_IndividualProfiles_UserProfiles_UserProfileId; Type: FK CONSTRAINT; Schema: user_management; Owner: postgres
--

ALTER TABLE ONLY user_management."IndividualProfiles"
    ADD CONSTRAINT "FK_IndividualProfiles_UserProfiles_UserProfileId" FOREIGN KEY ("UserProfileId") REFERENCES user_management."UserProfiles"("Id") ON DELETE CASCADE;


--
-- Name: RegistrationOperations FK_RegistrationOperations_RegistrationProcesses_RegistrationBi~; Type: FK CONSTRAINT; Schema: user_management; Owner: postgres
--

ALTER TABLE ONLY user_management."RegistrationOperations"
    ADD CONSTRAINT "FK_RegistrationOperations_RegistrationProcesses_RegistrationBi~" FOREIGN KEY ("RegistrationBindingId") REFERENCES user_management."RegistrationProcesses"("RegistrationBindingId") ON DELETE CASCADE;


--
-- Name: TransportOfficeProfiles FK_TransportOfficeProfiles_UserProfiles_UserProfileId; Type: FK CONSTRAINT; Schema: user_management; Owner: postgres
--

ALTER TABLE ONLY user_management."TransportOfficeProfiles"
    ADD CONSTRAINT "FK_TransportOfficeProfiles_UserProfiles_UserProfileId" FOREIGN KEY ("UserProfileId") REFERENCES user_management."UserProfiles"("Id") ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict jx4yl2Ywy6ui36MhQvj47dNBSsEnRih3uJ1esuExelpqZIWs1LKPqmjQf8rhaGf

