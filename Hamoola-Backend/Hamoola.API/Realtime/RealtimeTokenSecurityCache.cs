using System.Collections.Concurrent;
using Hamoola.BuildingBlocks.Realtime;
using Microsoft.Extensions.Caching.Memory;

namespace Hamoola.API.Realtime;

internal sealed class RealtimeTokenSecurityCache : IRealtimeTokenSecurityCache, IDisposable
{
    private static readonly TimeSpan DefaultTtl = TimeSpan.FromSeconds(20);
    private readonly MemoryCache memoryCache = new(new MemoryCacheOptions { SizeLimit = 10_000 });
    private readonly ConcurrentDictionary<string, SemaphoreSlim> _locks = new(StringComparer.Ordinal);

    public void Dispose() => memoryCache.Dispose();

    public ValueTask<UserTokenSecuritySnapshot?> GetOrCreateUserAsync(
        Guid userId,
        Func<CancellationToken, Task<UserTokenSecuritySnapshot?>> factory,
        CancellationToken cancellationToken = default)
        => GetOrCreateCoreAsync(UserKey(userId), factory, cancellationToken);

    public ValueTask<StaffTokenSecuritySnapshot?> GetOrCreateStaffAsync(
        Guid staffId,
        Func<CancellationToken, Task<StaffTokenSecuritySnapshot?>> factory,
        CancellationToken cancellationToken = default)
        => GetOrCreateCoreAsync(StaffKey(staffId), factory, cancellationToken);

    public ValueTask<TokenFamilySecuritySnapshot?> GetOrCreateFamilyAsync(
        Guid tokenFamilyId,
        Func<CancellationToken, Task<TokenFamilySecuritySnapshot?>> factory,
        CancellationToken cancellationToken = default)
        => GetOrCreateCoreAsync(FamilyKey(tokenFamilyId), factory, cancellationToken);

    public ValueTask<TrustedDeviceSecuritySnapshot?> GetOrCreateDeviceAsync(
        Guid trustedDeviceId,
        Func<CancellationToken, Task<TrustedDeviceSecuritySnapshot?>> factory,
        CancellationToken cancellationToken = default)
        => GetOrCreateCoreAsync(DeviceKey(trustedDeviceId), factory, cancellationToken);

    public void EvictUser(Guid userId) => memoryCache.Remove(UserKey(userId));

    public void EvictStaff(Guid staffId) => memoryCache.Remove(StaffKey(staffId));

    public void EvictFamily(Guid tokenFamilyId) => memoryCache.Remove(FamilyKey(tokenFamilyId));

    public void EvictDevice(Guid trustedDeviceId) => memoryCache.Remove(DeviceKey(trustedDeviceId));

    private async ValueTask<T?> GetOrCreateCoreAsync<T>(
        string key,
        Func<CancellationToken, Task<T?>> factory,
        CancellationToken cancellationToken) where T : class
    {
        if (memoryCache.TryGetValue(key, out T? cached))
        {
            return cached;
        }

        var gate = _locks.GetOrAdd(key, static _ => new SemaphoreSlim(1, 1));
        await gate.WaitAsync(cancellationToken);
        try
        {
            if (memoryCache.TryGetValue(key, out cached))
            {
                return cached;
            }

            var value = await factory(cancellationToken);
            if (value is not null)
            {
                var options = new MemoryCacheEntryOptions()
                    .SetSize(1)
                    .SetAbsoluteExpiration(DefaultTtl);
                memoryCache.Set(key, value, options);
            }

            return value;
        }
        finally
        {
            gate.Release();
        }
    }

    private static string UserKey(Guid userId) => $"auth:sec:user:{userId:D}";
    private static string StaffKey(Guid staffId) => $"auth:sec:staff:{staffId:D}";
    private static string FamilyKey(Guid tokenFamilyId) => $"auth:sec:family:{tokenFamilyId:D}";
    private static string DeviceKey(Guid trustedDeviceId) => $"auth:sec:device:{trustedDeviceId:D}";
}
