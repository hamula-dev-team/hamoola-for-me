using System.Text.Json;
using Dapper;
using Hamoola.Modules.Verification.Application.Abstractions;
using Npgsql;

namespace Hamoola.Modules.Verification.Infrastructure.Persistence;

internal sealed class VerificationDecisionRepository(NpgsqlDataSource dataSource) : IVerificationDecisionRepository
{
    public async Task<ApproveVerificationOutcome> ApproveRequestAtomicAsync(
        Guid requestId,
        Guid staffId,
        IReadOnlyDictionary<string, string>? verifiedData,
        int? expectedAssignmentVersion,
        CancellationToken cancellationToken)
    {
        var verifiedJson = verifiedData is { Count: > 0 }
            ? JsonSerializer.Serialize(verifiedData)
            : null;

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        await using var tx = await conn.BeginTransactionAsync(cancellationToken);

        try
        {
            const string sql = """
                SELECT
                    request_id AS RequestId,
                    request_type AS RequestType,
                    identity_id AS IdentityId,
                    company_id AS CompanyId,
                    shipper_id AS ShipperId
                FROM verification.approve_request(@RequestId, @StaffId, CAST(@VerifiedJson AS jsonb), @ExpectedVersion);
                """;

            var row = await conn.QueryFirstAsync<ApproveFunctionRow>(new CommandDefinition(
                sql,
                new
                {
                    RequestId = requestId,
                    StaffId = staffId,
                    VerifiedJson = verifiedJson,
                    ExpectedVersion = expectedAssignmentVersion
                },
                tx,
                cancellationToken: cancellationToken));

            await tx.CommitAsync(cancellationToken);
            return new ApproveVerificationOutcome(
                true,
                null,
                row.RequestId,
                row.RequestType,
                row.IdentityId,
                row.CompanyId,
                row.ShipperId);
        }
        catch (PostgresException ex)
        {
            await tx.RollbackAsync(cancellationToken);
            return new ApproveVerificationOutcome(
                false,
                VerificationPostgresExceptionMapper.MapApprove(ex),
                requestId,
                string.Empty,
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

    public async Task<RejectVerificationOutcome> RejectRequestAtomicAsync(
        Guid requestId,
        Guid staffId,
        string rejectionReason,
        int? expectedAssignmentVersion,
        CancellationToken cancellationToken)
    {
        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        await using var tx = await conn.BeginTransactionAsync(cancellationToken);

        try
        {
            const string sql = "SELECT verification.reject_request(@RequestId, @StaffId, @Reason, @ExpectedVersion);";
            await conn.ExecuteScalarAsync<Guid>(new CommandDefinition(
                sql,
                new
                {
                    RequestId = requestId,
                    StaffId = staffId,
                    Reason = rejectionReason,
                    ExpectedVersion = expectedAssignmentVersion
                },
                tx,
                cancellationToken: cancellationToken));

            await tx.CommitAsync(cancellationToken);
            return new RejectVerificationOutcome(true, null);
        }
        catch (PostgresException ex)
        {
            await tx.RollbackAsync(cancellationToken);
            return new RejectVerificationOutcome(false, VerificationPostgresExceptionMapper.MapReject(ex));
        }
        catch
        {
            await tx.RollbackAsync(cancellationToken);
            throw;
        }
    }

    private sealed record ApproveFunctionRow(
        Guid RequestId,
        string RequestType,
        Guid? IdentityId,
        Guid? CompanyId,
        Guid? ShipperId);
}
