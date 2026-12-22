using System.Data;
using System.Data.Common;
using Hamoola.BuildingBlocks.Results;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Hamoola.Modules.Staff.Infrastructure.Persistence;

/// <summary>
/// Runs Staff EF Core + Dapper unit-of-work blocks with deterministic owned transaction and connection cleanup.
/// </summary>
internal static class StaffDbTransactionHelper
{
    public static async Task<Result<T>> ExecuteResultAsync<T>(
        StaffDbContext dbContext,
        Func<DbConnection, DbTransaction, Task<Result<T>>> action,
        CancellationToken cancellationToken)
    {
        await using var ownedTx = dbContext.Database.CurrentTransaction is null
            ? await dbContext.Database.BeginTransactionAsync(cancellationToken)
            : null;
        var activeTx = ownedTx ?? dbContext.Database.CurrentTransaction!;

        var connection = dbContext.Database.GetDbConnection();
        var shouldClose = connection.State != ConnectionState.Open;
        if (shouldClose)
        {
            await connection.OpenAsync(cancellationToken);
        }

        try
        {
            var outcome = await action(connection, activeTx.GetDbTransaction());
            if (outcome.IsFailure)
            {
                if (ownedTx is not null)
                {
                    await ownedTx.RollbackAsync(cancellationToken);
                }

                return outcome;
            }

            if (ownedTx is not null)
            {
                await ownedTx.CommitAsync(cancellationToken);
            }

            return outcome;
        }
        catch
        {
            if (ownedTx is not null)
            {
                await ownedTx.RollbackAsync(cancellationToken);
            }

            throw;
        }
        finally
        {
            if (shouldClose)
            {
                await connection.CloseAsync();
            }
        }
    }
}
