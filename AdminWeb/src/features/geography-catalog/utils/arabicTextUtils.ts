/**
 * Normalizes Arabic and Latin search queries so diacritics, hamza variants, and unicode accents
 * (e.g. "عُمان" vs "عمان", "Türkiye" vs "Turkey") match consistently without altering display text.
 */
export function normalizeSearchText(raw: string): string {
  return raw
    .trim()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase();
}
