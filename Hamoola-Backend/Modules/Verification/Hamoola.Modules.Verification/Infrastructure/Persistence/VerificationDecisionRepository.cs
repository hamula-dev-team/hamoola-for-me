using System.Text.Json;
using Dapper;
using Hamoola.Modules.Verification.Application.Abstractions;
using Npgsql;

namespace Hamoola.Modules.Verification.Infrastructure.Persistence;

internal sealed class VerificationDecisionRepository(NpgsqlDataSource dataSource) : IVerificationDecisionRepository
{
    private static readonly JsonSerializerOptions CamelCaseJson = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public async Task<DecideDossierOutcome> DecideDossierAtomicAsync(
        Guid requestId,
        Guid staffId,
        IReadOnlyList<AdminSectionDecisionInput> sectionDecisions,
        int? expectedAssignmentVersion,
        CancellationToken cancellationToken)
    {
        var decisionsJson = JsonSerializer.Serialize(sectionDecisions, CamelCaseJson);

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        await using var tx = await conn.BeginTransactionAsync(cancellationToken);

        try
        {
            const string sql = """
                SELECT
                    request_id AS RequestId,
                    dossier_status AS DossierStatus,
                    account_verification_status AS AccountVerificationStatus,
                    identity_id AS IdentityId,
                    company_id AS CompanyId,
                    shipper_id AS ShipperId,
                    driver_id AS DriverId,
                    partner_id AS PartnerId
                FROM verification.decide_dossier(
                    @RequestId,
                    @StaffId,
                    CAST(@DecisionsJson AS jsonb),
                    @ExpectedVersion
                );
                """;

            var row = await conn.QueryFirstAsync<DecideDossierFunctionRow>(new CommandDefinition(
                sql,
                new
                {
                    RequestId = requestId,
                    StaffId = staffId,
                    DecisionsJson = decisionsJson,
                    ExpectedVersion = expectedAssignmentVersion
                },
                tx,
                cancellationToken: cancellationToken));

            await tx.CommitAsync(cancellationToken);
            return new DecideDossierOutcome(
                true,
                null,
                row.RequestId,
                row.DossierStatus,
                row.AccountVerificationStatus,
                row.IdentityId,
                row.CompanyId,
                row.ShipperId,
                row.DriverId,
                row.PartnerId);
        }
        catch (PostgresException ex)
        {
            await tx.RollbackAsync(cancellationToken);
            var isDuplicateId = ex.SqlState == PostgresErrorCodes.UniqueViolation &&
                string.Equals(ex.ConstraintName, "uq_identities_nationality_id_number", StringComparison.OrdinalIgnoreCase);
            var isReject = !isDuplicateId &&
                sectionDecisions.Any(d => string.Equals(d.Decision, "REJECT", StringComparison.OrdinalIgnoreCase));
            var mappedError = isReject
                ? VerificationPostgresExceptionMapper.MapReject(ex)
                : VerificationPostgresExceptionMapper.MapApprove(ex);
            return new DecideDossierOutcome(
                false,
                mappedError,
                requestId,
                string.Empty,
                string.Empty,
                null,
                null,
                null,
                null,
                null);
        }
        catch
        {
            await tx.RollbackAsync(cancellationToken);
            throw;
        }
    }

    private sealed record DecideDossierFunctionRow(
        Guid RequestId,
        string DossierStatus,
        string AccountVerificationStatus,
        Guid? IdentityId,
        Guid? CompanyId,
        Guid? ShipperId,
        Guid? DriverId,
        Guid? PartnerId);
}
