using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace Hamoola.Modules.Administration.Domain.Finance;

/// <summary>
/// Supported platform currency with formatting precision, freight price floor,
/// wallet top-up floor, and usage scope flags.
/// </summary>
public sealed partial class Currency
{
    private static readonly Guid AuditNamespaceGuid = new("9b6c7a4d-5e2b-4c3e-8d1a-3f8d72b11a01");

    private Currency() { }

    public string CurrencyCode { get; private set; } = string.Empty;
    public string NameAr { get; private set; } = string.Empty;
    public string NameEn { get; private set; } = string.Empty;
    public string SymbolAr { get; private set; } = string.Empty;
    public string SymbolEn { get; private set; } = string.Empty;
    public short DecimalPlaces { get; private set; }
    public decimal MinFreightAmount { get; private set; }
    public decimal MinTopupAmount { get; private set; }
    public bool IsAllowedForFreight { get; private set; }
    public bool IsAllowedForCargoValue { get; private set; }
    public int SortOrder { get; private set; }
    public bool IsActive { get; private set; }
    public DateTimeOffset CreatedAtUtc { get; private set; }
    public DateTimeOffset UpdatedAtUtc { get; private set; }
    public uint RowVersion { get; private set; }

    [GeneratedRegex("^[A-Z]{3}$", RegexOptions.CultureInvariant)]
    public static partial Regex CodePattern();

    public static Currency Create(
        string currencyCode,
        string nameAr,
        string nameEn,
        string symbolAr,
        string symbolEn,
        short decimalPlaces,
        decimal minFreightAmount,
        decimal minTopupAmount,
        bool isAllowedForFreight,
        bool isAllowedForCargoValue,
        int sortOrder,
        bool isActive,
        DateTimeOffset nowUtc)
    {
        return new Currency
        {
            CurrencyCode = currencyCode.Trim().ToUpperInvariant(),
            NameAr = nameAr.Trim(),
            NameEn = nameEn.Trim(),
            SymbolAr = symbolAr.Trim(),
            SymbolEn = symbolEn.Trim(),
            DecimalPlaces = decimalPlaces,
            MinFreightAmount = decimal.Round(minFreightAmount, 2, MidpointRounding.AwayFromZero),
            MinTopupAmount = decimal.Round(minTopupAmount, 2, MidpointRounding.AwayFromZero),
            IsAllowedForFreight = isAllowedForFreight,
            IsAllowedForCargoValue = isAllowedForCargoValue,
            SortOrder = sortOrder,
            IsActive = isActive,
            CreatedAtUtc = nowUtc,
            UpdatedAtUtc = nowUtc,
        };
    }

    /// <summary>Updates mutable currency properties while keeping CurrencyCode and DecimalPlaces immutable.</summary>
    public void Update(
        string nameAr,
        string nameEn,
        string symbolAr,
        string symbolEn,
        decimal minFreightAmount,
        decimal minTopupAmount,
        bool isAllowedForFreight,
        bool isAllowedForCargoValue,
        int sortOrder,
        bool isActive,
        DateTimeOffset nowUtc)
    {
        NameAr = nameAr.Trim();
        NameEn = nameEn.Trim();
        SymbolAr = symbolAr.Trim();
        SymbolEn = symbolEn.Trim();
        MinFreightAmount = decimal.Round(minFreightAmount, 2, MidpointRounding.AwayFromZero);
        MinTopupAmount = decimal.Round(minTopupAmount, 2, MidpointRounding.AwayFromZero);
        IsAllowedForFreight = isAllowedForFreight;
        IsAllowedForCargoValue = isAllowedForCargoValue;
        SortOrder = sortOrder;
        IsActive = isActive;
        UpdatedAtUtc = nowUtc;
    }

    public void SetActive(bool isActive, DateTimeOffset nowUtc)
    {
        IsActive = isActive;
        UpdatedAtUtc = nowUtc;
    }

    public void SetSortOrder(int sortOrder, DateTimeOffset nowUtc)
    {
        SortOrder = sortOrder;
        UpdatedAtUtc = nowUtc;
    }

    /// <summary>
    /// Computes a stable RFC 4122 UUIDv5 for <c>administration.admin_audit_log.target_entity_id</c>
    /// because <c>Currency</c> uses a natural 3-letter ISO primary key.
    /// </summary>
    public static Guid ToAuditTargetGuid(string currencyCode)
    {
        var normalized = currencyCode.Trim().ToUpperInvariant();
        var nsBytes = AuditNamespaceGuid.ToByteArray();
        SwapGuidByteOrder(nsBytes);

        var nameBytes = Encoding.UTF8.GetBytes($"administration.currencies:{normalized}");
        var combined = new byte[nsBytes.Length + nameBytes.Length];
        Buffer.BlockCopy(nsBytes, 0, combined, 0, nsBytes.Length);
        Buffer.BlockCopy(nameBytes, 0, combined, nsBytes.Length, nameBytes.Length);

        var hash = SHA1.HashData(combined);
        var result = new byte[16];
        Buffer.BlockCopy(hash, 0, result, 0, 16);

        result[6] = (byte)((result[6] & 0x0F) | 0x50);
        result[8] = (byte)((result[8] & 0x3F) | 0x80);

        SwapGuidByteOrder(result);
        return new Guid(result);
    }

    private static void SwapGuidByteOrder(byte[] bytes)
    {
        (bytes[0], bytes[3]) = (bytes[3], bytes[0]);
        (bytes[1], bytes[2]) = (bytes[2], bytes[1]);
        (bytes[4], bytes[5]) = (bytes[5], bytes[4]);
        (bytes[6], bytes[7]) = (bytes[7], bytes[6]);
    }
}
