using Dapper;
using Hamoola.BuildingBlocks.Contracts;
using Npgsql;

namespace Hamoola.Modules.Verification.Infrastructure.Services;

/// <summary>
/// Verification-owned cross-module reader that checks <c>documents.approved_attachments</c>
/// for any current mandatory document whose <c>expiry_date</c> is strictly in the past.
/// </summary>
internal sealed class VerificationOperationalEligibilityReader(NpgsqlDataSource dataSource)
    : IVerificationOperationalEligibilityReader
{
    public async Task<VerificationOperationalEligibilitySnapshot> CheckOperationalEligibilityAsync(
        Guid portalAccountId,
        CancellationToken cancellationToken)
    {
        if (portalAccountId == Guid.Empty)
        {
            return new VerificationOperationalEligibilitySnapshot(false);
        }

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);

        const string sql = """
            SELECT
                aa.document_type AS DocumentType,
                aa.expiry_date AS ExpiryDate
            FROM documents.approved_attachments aa
            WHERE aa.portal_account_id = @PortalAccountId
              AND aa.is_current = TRUE
              AND aa.expiry_date IS NOT NULL
              AND aa.expiry_date < CURRENT_DATE
            ORDER BY aa.expiry_date ASC
            LIMIT 1;
            """;

        var row = await conn.QueryFirstOrDefaultAsync<ExpiredDocumentRow>(new CommandDefinition(
            sql,
            new { PortalAccountId = portalAccountId },
            cancellationToken: cancellationToken));

        return row is null
            ? new VerificationOperationalEligibilitySnapshot(false)
            : new VerificationOperationalEligibilitySnapshot(
                HasExpiredMandatoryDocument: true,
                FirstExpiredDocumentType: row.DocumentType,
                FirstExpiredAt: row.ExpiryDate);
    }

    private sealed record ExpiredDocumentRow(string DocumentType, DateOnly ExpiryDate);
}
