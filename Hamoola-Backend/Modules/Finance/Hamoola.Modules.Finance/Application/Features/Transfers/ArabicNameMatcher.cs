using System.Text.RegularExpressions;

namespace Hamoola.Modules.Finance.Application.Features.Transfers;

/// <summary>
/// Normalizes Arabic/Latin legal and account-holder names to flag obvious mismatches
/// before FinanceAdmin verifies a bank, e-wallet, or remittance account.
/// </summary>
internal static partial class ArabicNameMatcher
{
    public static string EvaluateMatch(string? legalName, string? accountHolderName)
    {
        var normLegal = Normalize(legalName);
        var normHolder = Normalize(accountHolderName);

        if (string.IsNullOrEmpty(normLegal) || string.IsNullOrEmpty(normHolder))
        {
            return "Unknown";
        }

        if (string.Equals(normLegal, normHolder, StringComparison.Ordinal))
        {
            return "Exact";
        }

        var legalTokens = normLegal.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var holderTokens = normHolder.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        if (legalTokens.Length == 0 || holderTokens.Length == 0)
        {
            return "Unknown";
        }

        var holderSet = new HashSet<string>(holderTokens, StringComparer.Ordinal);
        var overlap = legalTokens.Count(t => holderSet.Contains(t));
        var ratio = (double)overlap / Math.Min(legalTokens.Length, holderTokens.Length);

        if (overlap >= 2 || ratio >= 0.5)
        {
            return "Partial";
        }

        return "Mismatch";
    }

    public static string Normalize(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return string.Empty;
        var s = raw.Trim().ToLowerInvariant();
        s = ArabicDiacriticsRegex().Replace(s, string.Empty);
        s = s.Replace('أ', 'ا')
            .Replace('إ', 'ا')
            .Replace('آ', 'ا')
            .Replace('ٱ', 'ا')
            .Replace('ة', 'ه')
            .Replace('ى', 'ي')
            .Replace('ؤ', 'و')
            .Replace('ئ', 'ي');
        s = NonWordRegex().Replace(s, " ");
        return MultiSpaceRegex().Replace(s, " ").Trim();
    }

    [GeneratedRegex(@"[\u064B-\u065F\u0670\u0640]")]
    private static partial Regex ArabicDiacriticsRegex();

    [GeneratedRegex(@"[^\p{L}\p{N}\s]")]
    private static partial Regex NonWordRegex();

    [GeneratedRegex(@"\s+")]
    private static partial Regex MultiSpaceRegex();
}
