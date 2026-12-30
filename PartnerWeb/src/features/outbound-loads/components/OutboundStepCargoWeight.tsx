import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import type { PartnerCatalogBundle } from '../../marketplace/types/catalogs.types.ts';

export interface OutboundCargoItemDraft {
  itemDescription: string;
  packagingUnitId: string;
  quantity: string;
  unitWeightKg: string;
  isStackable: boolean;
}

export interface OutboundStepCargoWeightProps {
  lang: 'ar' | 'en';
  catalogs: PartnerCatalogBundle;
  cargoCategoryId: string;
  weightTons: string;
  items: OutboundCargoItemDraft[];
  onChangeCargoCategory: (value: string) => void;
  onChangeWeightTons: (value: string) => void;
  onChangeItems: (next: OutboundCargoItemDraft[]) => void;
}

export function OutboundStepCargoWeight({
  lang,
  catalogs,
  cargoCategoryId,
  weightTons,
  items,
  onChangeCargoCategory,
  onChangeWeightTons,
  onChangeItems,
}: OutboundStepCargoWeightProps) {
  const { t } = useTranslation('outboundLoads');
  const packagingUnits = catalogs.packagingUnits ?? [];

  const computedItemsKg = items.reduce((sum, item) => {
    const qty = Number(item.quantity);
    const unitKg = Number(item.unitWeightKg);
    if (Number.isFinite(qty) && qty > 0 && Number.isFinite(unitKg) && unitKg > 0) {
      return sum + qty * unitKg;
    }
    return sum;
  }, 0);

  const handleAddItem = () => {
    onChangeItems([
      ...items,
      {
        itemDescription: '',
        packagingUnitId: packagingUnits[0]?.packagingUnitId ?? '',
        quantity: '1',
        unitWeightKg: '',
        isStackable: true,
      },
    ]);
  };

  const handleUpdateItem = (index: number, patch: Partial<OutboundCargoItemDraft>) => {
    const next = items.map((row, idx) => (idx === index ? { ...row, ...patch } : row));
    onChangeItems(next);
    const nextKg = next.reduce((sum, item) => {
      const qty = Number(item.quantity);
      const unitKg = Number(item.unitWeightKg);
      if (Number.isFinite(qty) && qty > 0 && Number.isFinite(unitKg) && unitKg > 0) {
        return sum + qty * unitKg;
      }
      return sum;
    }, 0);
    if (nextKg > 0) {
      onChangeWeightTons((nextKg / 1000).toFixed(2));
    }
  };

  const handleRemoveItem = (index: number) => {
    onChangeItems(items.filter((_, idx) => idx !== index));
  };

  return (
    <div className="space-y-5">
      <section className="partner-surface-card space-y-4 rounded-[16px] p-5">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="outbound-cargo-category" className="block text-[12.5px] font-bold text-ink-secondary">
              {t('editor.cargoCategory')} *
            </label>
            <select
              id="outbound-cargo-category"
              name="primaryCargoCategoryId"
              value={cargoCategoryId}
              onChange={(e) => onChangeCargoCategory(e.target.value)}
              className="min-h-[42px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] text-ink outline-none focus:border-primary"
            >
              <option value="">{t('editor.selectOption')}</option>
              {catalogs.cargoCategories.map((c) => (
                <option key={c.cargoCategoryId} value={c.cargoCategoryId}>
                  {lang === 'en' ? c.nameEn : c.nameAr}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="outbound-weight-tons" className="block text-[12.5px] font-bold text-ink-secondary">
              {t('editor.weightTons')} *
            </label>
            <input
              id="outbound-weight-tons"
              name="estimatedTotalWeightTons"
              dir="ltr"
              type="number"
              min="0.1"
              step="0.1"
              value={weightTons}
              onChange={(e) => onChangeWeightTons(e.target.value)}
              placeholder={t('editor.weightPlaceholder')}
              className="min-h-[42px] w-full rounded-[10px] border border-line bg-canvas px-3 text-[13px] tabular-nums text-ink outline-none focus:border-primary"
            />
          </div>
        </div>
      </section>

      {/* Multi-Item Cargo Line Items */}
      <section className="partner-surface-card space-y-3.5 rounded-[16px] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[14.5px] font-extrabold text-ink">{t('editor.itemsTitle')}</h3>
            {computedItemsKg > 0 && (
              <p className="mt-0.5 text-[12px] font-bold text-primary-text">
                {t('editor.itemsTotalWeight', { tons: (computedItemsKg / 1000).toFixed(2) })}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleAddItem}
            className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-[10px] border border-primary-border bg-primary-soft px-3 text-[12.5px] font-bold text-primary-text hover:bg-primary hover:text-on-accent"
          >
            <AppIcon name="plus" size="xs" />
            <span>{t('editor.addItem')}</span>
          </button>
        </div>

        {items.length > 0 && (
          <div className="space-y-3">
            {items.map((item, idx) => (
              <div
                key={idx}
                className="grid gap-3 rounded-[12px] border border-line-subtle bg-surface-subtle p-3.5 md:grid-cols-12"
              >
                <div className="space-y-1 md:col-span-4">
                  <label
                    htmlFor={`outbound-item-desc-${idx}`}
                    className="block text-[11.5px] font-bold text-ink-secondary"
                  >
                    {t('editor.itemDescription')}
                  </label>
                  <input
                    id={`outbound-item-desc-${idx}`}
                    name={`itemDescription_${idx}`}
                    type="text"
                    value={item.itemDescription}
                    onChange={(e) => handleUpdateItem(idx, { itemDescription: e.target.value })}
                    placeholder={t('editor.itemDescriptionPlaceholder')}
                    className="min-h-[38px] w-full rounded-[9px] border border-line bg-canvas px-2.5 text-[12.5px] text-ink outline-none focus:border-primary"
                  />
                </div>

                <div className="space-y-1 md:col-span-3">
                  <label
                    htmlFor={`outbound-item-pkg-${idx}`}
                    className="block text-[11.5px] font-bold text-ink-secondary"
                  >
                    {t('editor.itemPackaging')}
                  </label>
                  <select
                    id={`outbound-item-pkg-${idx}`}
                    name={`itemPackaging_${idx}`}
                    value={item.packagingUnitId}
                    onChange={(e) => handleUpdateItem(idx, { packagingUnitId: e.target.value })}
                    className="min-h-[38px] w-full rounded-[9px] border border-line bg-canvas px-2.5 text-[12.5px] text-ink outline-none focus:border-primary"
                  >
                    <option value="">{t('editor.selectOption')}</option>
                    {packagingUnits.map((p) => (
                      <option key={p.packagingUnitId} value={p.packagingUnitId}>
                        {lang === 'en' ? p.nameEn : p.nameAr}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1 md:col-span-2">
                  <label
                    htmlFor={`outbound-item-qty-${idx}`}
                    className="block text-[11.5px] font-bold text-ink-secondary"
                  >
                    {t('editor.itemQty')}
                  </label>
                  <input
                    id={`outbound-item-qty-${idx}`}
                    name={`itemQty_${idx}`}
                    dir="ltr"
                    type="number"
                    min="1"
                    step="1"
                    value={item.quantity}
                    onChange={(e) => handleUpdateItem(idx, { quantity: e.target.value })}
                    className="min-h-[38px] w-full rounded-[9px] border border-line bg-canvas px-2.5 text-[12.5px] tabular-nums text-ink outline-none focus:border-primary"
                  />
                </div>

                <div className="space-y-1 md:col-span-2">
                  <label
                    htmlFor={`outbound-item-weight-${idx}`}
                    className="block text-[11.5px] font-bold text-ink-secondary"
                  >
                    {t('editor.itemUnitWeightKg')}
                  </label>
                  <input
                    id={`outbound-item-weight-${idx}`}
                    name={`itemUnitWeight_${idx}`}
                    dir="ltr"
                    type="number"
                    min="1"
                    step="1"
                    value={item.unitWeightKg}
                    onChange={(e) => handleUpdateItem(idx, { unitWeightKg: e.target.value })}
                    className="min-h-[38px] w-full rounded-[9px] border border-line bg-canvas px-2.5 text-[12.5px] tabular-nums text-ink outline-none focus:border-primary"
                  />
                </div>

                <div className="flex items-end justify-end md:col-span-1">
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(idx)}
                    className="min-h-[38px] cursor-pointer rounded-[9px] border border-danger-border bg-surface px-2.5 text-[12px] font-bold text-danger-strong hover:bg-danger-bg"
                  >
                    {t('editor.removeItem')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
