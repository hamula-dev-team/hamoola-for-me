const CURRENCY_LABELS_AR: Record<string, string> = {
  YER: 'ريال يمني',
  SAR: 'ريال سعودي',
  USD: 'دولار أمريكي',
  AED: 'درهم إماراتي',
  OMR: 'ريال عماني',
  KWD: 'دينار كويتي',
  QAR: 'ريال قطري',
  BHD: 'دينار بحريني',
};

export function formatCurrencyLabel(
  currencyCode: string | null | undefined,
  lang: 'ar' | 'en',
): string {
  const code = (currencyCode ?? '').trim().toUpperCase();
  if (!code) return '';
  if (lang === 'en') return code;
  return CURRENCY_LABELS_AR[code] ?? code;
}
