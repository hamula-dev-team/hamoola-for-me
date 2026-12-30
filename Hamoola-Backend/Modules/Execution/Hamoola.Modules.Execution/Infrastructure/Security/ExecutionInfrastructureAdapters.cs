using Hamoola.BuildingBlocks.Execution;
using Hamoola.BuildingBlocks.Identity;
using Hamoola.Modules.Execution.Application.Abstractions;
using Microsoft.AspNetCore.DataProtection;

namespace Hamoola.Modules.Execution.Infrastructure.Security;

/// <summary>
/// Encrypts delivery OTP payloads at rest using ASP.NET Core DataProtection so plaintext OTP
/// is never stored in PostgreSQL while still enabling secure owner-only reveal in ShipperWeb.
/// </summary>
internal sealed class DataProtectionOtpSecretProtector(
    IDataProtectionProvider dataProtectionProvider) : IOtpSecretProtector
{
    private readonly IDataProtector _protector =
        dataProtectionProvider.CreateProtector("Hamoola.Execution.DeliveryOtp.v1");

    public string ProtectOtp(string plainOtp) =>
        _protector.Protect(plainOtp.Trim());

    public string? TryUnprotectOtp(string? protectedPayload)
    {
        if (string.IsNullOrWhiteSpace(protectedPayload))
        {
            return null;
        }

        // Allow seeded demo payloads prefixed with "DEMO:" only in non-encrypted demo seed rows.
        if (protectedPayload.StartsWith("DEMO:", StringComparison.Ordinal))
        {
            return protectedPayload["DEMO:".Length..].Trim();
        }

        try
        {
            return _protector.Unprotect(protectedPayload);
        }
        catch
        {
            return null;
        }
    }
}

/// <summary>
/// Default <see cref="IFleetResourceReader"/> used until teammate Shehab merges <c>transport_resources.*</c>.
/// Reads verified carrier display metadata without coupling Execution to Profiles/Identity internals.
/// </summary>
internal sealed class DefaultFleetResourceReader(
    IAccountDisplayReader accountDisplayReader) : IFleetResourceReader
{
    public async Task<ProviderFleetSnapshotDto> GetProviderFleetSnapshotAsync(
        Guid providerAccountId,
        CancellationToken ct = default)
    {
        var summaries = await accountDisplayReader.GetAccountSummariesAsync([providerAccountId], ct);
        var displayName = summaries.TryGetValue(providerAccountId, out var s)
            ? s.DisplayName
            : $"حساب #{providerAccountId.ToString("N")[..8].ToUpperInvariant()}";

        return new ProviderFleetSnapshotDto(
            ProviderAccountId: providerAccountId,
            ProviderDisplayName: displayName,
            HasRegisteredFleetCatalog: false,
            Drivers: [],
            Vehicles: []);
    }
}
