using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hamoola.Administration.Migrations;

public partial class Feat_Adm001_AdminEmployees : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            """
            SET LOCAL ROLE adm001_schema_owner;

            CREATE TABLE administration.admin_employees (
                admin_account_id uuid NOT NULL,
                is_active boolean NOT NULL DEFAULT TRUE,
                role_name character varying(40) NOT NULL,
                reviewer_specialization character varying(60) NULL,
                created_at_utc timestamp with time zone NOT NULL,
                created_by_admin_account_id uuid NULL,
                updated_at_utc timestamp with time zone NOT NULL,
                updated_by_admin_account_id uuid NULL,
                deactivated_at_utc timestamp with time zone NULL,
                deactivated_by_admin_account_id uuid NULL,
                deactivation_reason text NULL,
                CONSTRAINT pk_admin_employees PRIMARY KEY (admin_account_id),
                CONSTRAINT fk_admin_employees_created_by FOREIGN KEY (created_by_admin_account_id)
                    REFERENCES administration.admin_employees (admin_account_id) ON DELETE RESTRICT,
                CONSTRAINT fk_admin_employees_updated_by FOREIGN KEY (updated_by_admin_account_id)
                    REFERENCES administration.admin_employees (admin_account_id) ON DELETE RESTRICT,
                CONSTRAINT fk_admin_employees_deactivated_by FOREIGN KEY (deactivated_by_admin_account_id)
                    REFERENCES administration.admin_employees (admin_account_id) ON DELETE RESTRICT,
                CONSTRAINT ck_admin_employees_role_name CHECK (
                    role_name IN ('SuperAdmin', 'VerificationReviewer', 'Admin', 'Support', 'FinanceAdmin')
                ),
                CONSTRAINT ck_admin_employees_reviewer_specialization CHECK (
                    (role_name = 'VerificationReviewer'
                        AND reviewer_specialization IS NOT NULL
                        AND reviewer_specialization IN ('Shipper', 'CommercialShipper', 'TransportPartner', 'Driver'))
                    OR
                    (role_name <> 'VerificationReviewer' AND reviewer_specialization IS NULL)
                ),
                CONSTRAINT ck_admin_employees_deactivation_consistency CHECK (
                    (is_active = TRUE
                        AND deactivated_at_utc IS NULL
                        AND deactivated_by_admin_account_id IS NULL
                        AND deactivation_reason IS NULL)
                    OR
                    (is_active = FALSE
                        AND deactivated_at_utc IS NOT NULL
                        AND deactivated_by_admin_account_id IS NOT NULL
                        AND deactivation_reason IS NOT NULL
                        AND char_length(btrim(deactivation_reason)) > 0)
                )
            );

            CREATE UNIQUE INDEX ux_admin_employees_single_active_superadmin
                ON administration.admin_employees (role_name)
                WHERE is_active = TRUE AND role_name = 'SuperAdmin';

            RESET ROLE;
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql(
            """
            SET LOCAL ROLE adm001_schema_owner;

            DROP TABLE administration.admin_employees;

            RESET ROLE;
            """);
    }
}
