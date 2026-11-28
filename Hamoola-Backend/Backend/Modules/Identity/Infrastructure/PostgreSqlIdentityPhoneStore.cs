using Hamoola.Identity.Application;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Hamoola.Identity.Infrastructure;

public sealed class PostgreSqlIdentityPhoneStore(IServiceScopeFactory scopeFactory) : IIdentityPhoneStore
{
    public async ValueTask<bool> IsAvailableAsync(string phoneNumberE164, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();

        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<ApplicationIdentityDbContext>();

        var exists = await db.Users
            .AsNoTracking()
            .AnyAsync(u => u.PhoneNumber == phoneNumberE164, cancellationToken);

        return !exists;
    }
}

