using Hamoola.Modules.Finance.Application.Abstractions;
using Microsoft.EntityFrameworkCore;

namespace Hamoola.Modules.Finance.Infrastructure.Persistence;

/// <summary>Allocates strictly monotonic ledger sequence numbers from <c>finance.seq_ledger_sequence</c>.</summary>
internal sealed class PostgresLedgerSequenceGenerator(FinanceDbContext db) : ILedgerSequenceGenerator
{
    public async Task<long> NextSequenceAsync(CancellationToken ct = default)
    {
        var values = await db.Database
            .SqlQueryRaw<long>("SELECT nextval('finance.seq_ledger_sequence') AS \"Value\"")
            .ToListAsync(ct);
        return values[0];
    }
}
