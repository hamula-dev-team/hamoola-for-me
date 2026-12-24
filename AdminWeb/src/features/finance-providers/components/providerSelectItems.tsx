import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { PaymentBrandIcon } from '../../../shared/components/icons/PaymentBrandIcon.tsx';
import type { SearchableSelectItem } from '../../../shared/components/ui/SearchableSelect.tsx';
import type { FinancialProviderDto } from '../types/providers.types.ts';

/** Builds rich SearchableSelect items with official PaymentBrandIcon plates (DESIGN_GUIDELINES §10). */
export function buildProviderSelectItems(
  providers: readonly FinancialProviderDto[],
  isArabic: boolean,
  emptyLabel?: string,
): SearchableSelectItem[] {
  const items: SearchableSelectItem[] = [];
  if (emptyLabel) {
    items.push({ value: '', label: emptyLabel });
  }
  for (const prov of providers) {
    const label = isArabic ? prov.nameAr : prov.nameEn;
    items.push({
      value: prov.providerId,
      label,
      subtitle: prov.providerCode,
      keywords: `${prov.providerCode} ${prov.nameAr} ${prov.nameEn}`,
      leading: (
        <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-[6px] border border-line bg-logo-plate p-0.5">
          <PaymentBrandIcon
            providerCode={prov.providerCode}
            logoUrl={prov.logoUrl}
            alt={label}
            size={18}
            fallback={<AppIcon name="wallet" size="xs" />}
          />
        </span>
      ),
    });
  }
  return items;
}
