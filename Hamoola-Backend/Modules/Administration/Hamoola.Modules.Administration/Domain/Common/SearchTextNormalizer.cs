using System.Text;

namespace Hamoola.Modules.Administration.Domain.Common;

/// <summary>Normalizes Arabic and English text for consistent `normalized_search_text` matching.</summary>
public static class SearchTextNormalizer
{
    public static string Normalize(string nameAr, string nameEn)
    {
        var combined = $"{NormalizeArabic(nameAr)} {nameEn.Trim().ToLowerInvariant()}".Trim();
        return string.Join(' ', combined.Split(' ', StringSplitOptions.RemoveEmptyEntries));
    }

    private static string NormalizeArabic(string input)
    {
        if (string.IsNullOrWhiteSpace(input)) return string.Empty;

        var sb = new StringBuilder(input.Length);
        foreach (var ch in input.Trim())
        {
            // Skip Arabic diacritics (harakat) and tatweel
            if ((ch >= '\u064B' && ch <= '\u065F') || ch == '\u0670' || ch == '\u0640')
                continue;

            sb.Append(ch switch
            {
                'أ' or 'إ' or 'آ' => 'ا',
                'ة' => 'ه',
                'ى' => 'ي',
                _ => char.ToLowerInvariant(ch),
            });
        }

        return sb.ToString();
    }
}
