using System.Security.Cryptography;
using System.Text;

namespace Hamoola.Modules.Administration.Domain.Governance;

/// <summary>Role-scoped capability and commission policy in <c>administration.actor_operation_policies</c>.</summary>
public sealed class ActorOperationPolicy
{
    private static readonly Guid AuditNamespaceGuid = new("5d9a8f12-71c4-4822-910b-8c3e12f94b10");

    private ActorOperationPolicy() { }

    public string ActorRoleCode { get; private set; } = string.Empty;
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public decimal OwnerCommissionRate { get; private set; }
    public decimal ProviderCommissionRate { get; private set; }
    public bool CanCreateAndPublishLoads { get; private set; }
    public bool CanUsePrivateNetwork { get; private set; }
    public bool CanPlaceBids { get; private set; }
    public bool CanInstantBook { get; private set; }
    public bool CanRequestReversal { get; private set; }
    public bool CanTopupWallet { get; private set; }
    public bool CanWithdrawPayout { get; private set; }
    public int? MaxPublishedLoadsOverride { get; private set; }
    public string MaxPendingBidsMode { get; private set; } = "InheritDefault";
    public int? MaxPendingBidsOverride { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public Guid? UpdatedByAdminUserId { get; private set; }
    public uint RowVersion { get; private set; }

    public void Update(
        string nameAr,
        string nameEn,
        decimal ownerCommissionRate,
        decimal providerCommissionRate,
        bool canCreateAndPublishLoads,
        bool canUsePrivateNetwork,
        bool canPlaceBids,
        bool canInstantBook,
        bool canRequestReversal,
        bool canTopupWallet,
        bool canWithdrawPayout,
        int? maxPublishedLoadsOverride,
        string maxPendingBidsMode,
        int? maxPendingBidsOverride,
        bool isActive,
        Guid adminUserId,
        DateTimeOffset nowUtc)
    {
        var normalizedMode = maxPendingBidsMode.Trim();
        var validCoupling = normalizedMode switch
        {
            "InheritDefault" => maxPendingBidsOverride is null,
            "CustomLimit" => maxPendingBidsOverride is >= 1,
            "Unlimited" => maxPendingBidsOverride is null,
            _ => false,
        };
        if (!validCoupling)
        {
            throw new ArgumentException("Invalid coupling between MaxPendingBidsMode and MaxPendingBidsOverride.", nameof(maxPendingBidsMode));
        }

        NameAr = nameAr.Trim();
        NameEn = nameEn.Trim();
        OwnerCommissionRate = decimal.Round(ownerCommissionRate, 4, MidpointRounding.AwayFromZero);
        ProviderCommissionRate = decimal.Round(providerCommissionRate, 4, MidpointRounding.AwayFromZero);
        CanCreateAndPublishLoads = canCreateAndPublishLoads;
        CanUsePrivateNetwork = canUsePrivateNetwork;
        CanPlaceBids = canPlaceBids;
        CanInstantBook = canInstantBook;
        CanRequestReversal = canRequestReversal;
        CanTopupWallet = canTopupWallet;
        CanWithdrawPayout = canWithdrawPayout;
        MaxPublishedLoadsOverride = maxPublishedLoadsOverride;
        MaxPendingBidsMode = normalizedMode;
        MaxPendingBidsOverride = maxPendingBidsOverride;
        IsActive = isActive;
        UpdatedByAdminUserId = adminUserId;
        UpdatedAtUtc = nowUtc;
    }

    public void SetActive(bool isActive, Guid adminUserId, DateTimeOffset nowUtc)
    {
        IsActive = isActive;
        UpdatedByAdminUserId = adminUserId;
        UpdatedAtUtc = nowUtc;
    }

    public Guid ToAuditTargetGuid()
    {
        var nsBytes = AuditNamespaceGuid.ToByteArray();
        var nameBytes = Encoding.UTF8.GetBytes($"actor-policy:{ActorRoleCode}");
        var buffer = new byte[nsBytes.Length + nameBytes.Length];
        nsBytes.CopyTo(buffer, 0);
        nameBytes.CopyTo(buffer, nsBytes.Length);
        var hash = SHA256.HashData(buffer);
        var guidBytes = new byte[16];
        Array.Copy(hash, guidBytes, 16);
        guidBytes[6] = (byte)((guidBytes[6] & 0x0F) | 0x50);
        guidBytes[8] = (byte)((guidBytes[8] & 0x3F) | 0x80);
        return new Guid(guidBytes);
    }
}
