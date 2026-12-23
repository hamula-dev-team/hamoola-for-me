using System.Security.Cryptography;
using System.Text;

namespace Hamoola.Modules.Administration.Domain.Governance;

/// <summary>
/// Shared domain state and deterministic UUIDv5 audit-ID generation for
/// string-keyed publishing policy matrices (<c>Audience</c>, <c>Distribution</c>, <c>PricingMode</c>).
/// </summary>
public abstract class PublishingMatrixPolicyBase
{
    private static readonly Guid AuditNamespaceGuid = new("2b5e1d40-94c8-4c11-9a8d-77f2b9e43a02");

    public string NameAr { get; protected set; } = string.Empty;
    public string NameEn { get; protected set; } = string.Empty;
    public string? DescriptionAr { get; protected set; }
    public string? DescriptionEn { get; protected set; }
    public bool AllowedForIndividualShipper { get; protected set; }
    public bool IsDefaultForIndividualShipper { get; protected set; }
    public bool AllowedForCommercialShipper { get; protected set; }
    public bool IsDefaultForCommercialShipper { get; protected set; }
    public bool AllowedForOutboundPartner { get; protected set; }
    public bool IsDefaultForOutboundPartner { get; protected set; }
    public string? IconKey { get; protected set; }
    public int SortOrder { get; protected set; }
    public bool IsActive { get; protected set; }
    public DateTimeOffset CreatedAtUtc { get; protected set; }
    public DateTimeOffset UpdatedAtUtc { get; protected set; }
    public Guid? UpdatedByAdminUserId { get; protected set; }
    public uint RowVersion { get; protected set; }

    public abstract string Code { get; }

    public void UpdateMatrix(
        string nameAr,
        string nameEn,
        string? descriptionAr,
        string? descriptionEn,
        bool allowedForIndividualShipper,
        bool isDefaultForIndividualShipper,
        bool allowedForCommercialShipper,
        bool isDefaultForCommercialShipper,
        bool allowedForOutboundPartner,
        bool isDefaultForOutboundPartner,
        int sortOrder,
        bool isActive,
        Guid adminUserId,
        DateTimeOffset nowUtc)
    {
        NameAr = nameAr.Trim();
        NameEn = nameEn.Trim();
        DescriptionAr = string.IsNullOrWhiteSpace(descriptionAr) ? null : descriptionAr.Trim();
        DescriptionEn = string.IsNullOrWhiteSpace(descriptionEn) ? null : descriptionEn.Trim();
        AllowedForIndividualShipper = allowedForIndividualShipper;
        IsDefaultForIndividualShipper = allowedForIndividualShipper && isDefaultForIndividualShipper;
        AllowedForCommercialShipper = allowedForCommercialShipper;
        IsDefaultForCommercialShipper = allowedForCommercialShipper && isDefaultForCommercialShipper;
        AllowedForOutboundPartner = allowedForOutboundPartner;
        IsDefaultForOutboundPartner = allowedForOutboundPartner && isDefaultForOutboundPartner;
        SortOrder = sortOrder;
        IsActive = isActive;
        UpdatedByAdminUserId = adminUserId;
        UpdatedAtUtc = nowUtc;
    }

    public void ClearDefaultForIndividual(DateTimeOffset nowUtc)
    {
        IsDefaultForIndividualShipper = false;
        UpdatedAtUtc = nowUtc;
    }

    public void ClearDefaultForCommercial(DateTimeOffset nowUtc)
    {
        IsDefaultForCommercialShipper = false;
        UpdatedAtUtc = nowUtc;
    }

    public void ClearDefaultForOutbound(DateTimeOffset nowUtc)
    {
        IsDefaultForOutboundPartner = false;
        UpdatedAtUtc = nowUtc;
    }

    public void SetActive(bool isActive, Guid adminUserId, DateTimeOffset nowUtc)
    {
        IsActive = isActive;
        UpdatedByAdminUserId = adminUserId;
        UpdatedAtUtc = nowUtc;
    }

    public void SetSortOrder(int sortOrder, Guid adminUserId, DateTimeOffset nowUtc)
    {
        SortOrder = sortOrder;
        UpdatedByAdminUserId = adminUserId;
        UpdatedAtUtc = nowUtc;
    }

    public Guid ToAuditTargetGuid(string kind)
    {
        var nsBytes = AuditNamespaceGuid.ToByteArray();
        var nameBytes = Encoding.UTF8.GetBytes($"policy:{kind}:{Code}");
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
