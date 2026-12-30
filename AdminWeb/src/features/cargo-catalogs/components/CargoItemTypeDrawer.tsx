import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import type {
  CargoCategoryDto,
  CargoItemTypeDto,
  CargoItemTypeFormInput,
} from '../types/cargoCatalogs.types.ts';

export interface CargoItemTypeDrawerProps {
  open: boolean;
  categories: CargoCategoryDto[];
  defaultCategoryId?: string;
  editingItem: CargoItemTypeDto | null;
  prefill?: {
    cargoCategoryId: string;
    nameAr: string;
    nameEn?: string;
    advisoryNotesAr?: string;
  } | null;
  nextSortOrder: number;
  submitting: boolean;
  serverError: string | null;
  onDirtyChange: (dirty: boolean) => void;
  onClose: () => void;
  onSubmit: (payload: CargoItemTypeFormInput) => Promise<void>;
}

function toInitialForm(
  editingItem: CargoItemTypeDto | null,
  categories: CargoCategoryDto[],
  defaultCategoryId: string | undefined,
  prefill: CargoItemTypeDrawerProps['prefill'],
  nextSortOrder: number,
): CargoItemTypeFormInput {
  if (editingItem) {
    return {
      cargoCategoryId: editingItem.cargoCategoryId,
      code: editingItem.code,
      nameAr: editingItem.nameAr,
      nameEn: editingItem.nameEn,
      hsCodePrefix: editingItem.hsCodePrefix ?? '',
      advisoryNotesAr: editingItem.advisoryNotesAr ?? '',
      advisoryNotesEn: editingItem.advisoryNotesEn ?? '',
      visibleToIndividualShipper: editingItem.visibleToIndividualShipper,
      visibleToCommercialShipper: editingItem.visibleToCommercialShipper,
      isRestrictedOrHazardous: editingItem.isRestrictedOrHazardous,
      requiresSpecialHandlingNotice: editingItem.requiresSpecialHandlingNotice,
      sortOrder: editingItem.sortOrder,
    };
  }
  const firstSelectable =
    categories.find((c) => !c.requiresCustomDescription)?.cargoCategoryId ?? '';
  return {
    cargoCategoryId:
      prefill?.cargoCategoryId || defaultCategoryId || firstSelectable,
    code: '',
    nameAr: prefill?.nameAr ?? '',
    nameEn: prefill?.nameEn ?? '',
    hsCodePrefix: '',
    advisoryNotesAr: prefill?.advisoryNotesAr ?? '',
    advisoryNotesEn: '',
    visibleToIndividualShipper: true,
    visibleToCommercialShipper: true,
    isRestrictedOrHazardous: false,
    requiresSpecialHandlingNotice: false,
    sortOrder: nextSortOrder,
  };
}

export function CargoItemTypeDrawer({
  open,
  categories,
  defaultCategoryId,
  editingItem,
  prefill,
  nextSortOrder,
  submitting,
  serverError,
  onDirtyChange,
  onClose,
  onSubmit,
}: CargoItemTypeDrawerProps) {
  const { t, i18n } = useTranslation(['catalogs', 'common']);
  const isEn = i18n.language.startsWith('en');
  const title = editingItem
    ? t('catalogs:drawer.editItemTypeTitle', {
        name: isEn ? editingItem.nameEn : editingItem.nameAr,
      })
    : t('catalogs:drawer.createItemTypeTitle');

  return (
    <CenteredModal
      open={open}
      size="lg"
      title={title}
      closeAriaLabel={t('catalogs:drawer.closeAria')}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="min-h-[42px] cursor-pointer rounded-[12px] border border-line bg-surface px-4 text-[13.5px] font-bold text-ink-secondary hover:bg-surface-subtle disabled:opacity-60"
          >
            {t('common:actions.cancel')}
          </button>
          <button
            type="submit"
            form="cargo-item-type-form"
            disabled={submitting}
            className="min-h-[42px] cursor-pointer rounded-[12px] bg-primary px-5 text-[13.5px] font-extrabold text-white hover:bg-primary-hover disabled:opacity-60"
          >
            {submitting
              ? t('common:actions.saving')
              : editingItem
                ? t('common:actions.save')
                : t('catalogs:fields.createSubmitLabel')}
          </button>
        </>
      }
    >
      <CargoItemTypeFormBody
        key={
          editingItem?.cargoItemTypeId ??
          `new-${prefill?.cargoCategoryId ?? defaultCategoryId ?? 'any'}-${prefill?.nameAr ?? ''}`
        }
        categories={categories}
        defaultCategoryId={defaultCategoryId}
        editingItem={editingItem}
        prefill={prefill}
        nextSortOrder={nextSortOrder}
        serverError={serverError}
        onDirtyChange={onDirtyChange}
        onSubmit={onSubmit}
      />
    </CenteredModal>
  );
}

function CargoItemTypeFormBody({
  categories,
  defaultCategoryId,
  editingItem,
  prefill,
  nextSortOrder,
  serverError,
  onDirtyChange,
  onSubmit,
}: Omit<CargoItemTypeDrawerProps, 'open' | 'submitting' | 'onClose'>) {
  const { t, i18n } = useTranslation(['catalogs', 'common']);
  const isEn = i18n.language.startsWith('en');
  const selectableCategories = categories.filter(
    (c) => !c.requiresCustomDescription,
  );
  const [form, setForm] = useState<CargoItemTypeFormInput>(() =>
    toInitialForm(
      editingItem,
      selectableCategories,
      defaultCategoryId,
      prefill,
      nextSortOrder,
    ),
  );
  const [localError, setLocalError] = useState<string | null>(null);

  const selectedCategory = selectableCategories.find(
    (c) => c.cargoCategoryId === form.cargoCategoryId,
  );

  const update = <K extends keyof CargoItemTypeFormInput>(
    key: K,
    value: CargoItemTypeFormInput[K],
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setLocalError(null);
    onDirtyChange(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.cargoCategoryId) {
      setLocalError(t('catalogs:validation.categoryRequired'));
      return;
    }
    const normalizedCode = form.code.trim().toUpperCase();
    if (!/^[A-Z0-9_]+$/.test(normalizedCode)) {
      setLocalError(t('catalogs:validation.codeFormat'));
      return;
    }
    if (!form.nameAr.trim()) {
      setLocalError(t('catalogs:validation.nameArRequired'));
      return;
    }
    if (!form.nameEn.trim()) {
      setLocalError(t('catalogs:validation.nameEnRequired'));
      return;
    }
    const hs = form.hsCodePrefix.trim();
    if (hs && !/^[0-9]{2,6}$/.test(hs)) {
      setLocalError(t('catalogs:validation.hsCodeFormat'));
      return;
    }
    await onSubmit({ ...form, code: normalizedCode });
  };

  const errorBanner = localError ?? serverError;
  const parentHiddenIndividual =
    selectedCategory && !selectedCategory.visibleToIndividualShipper;
  const parentHiddenCommercial =
    selectedCategory && selectedCategory.visibleToCommercialShipper === false;

  return (
    <form
      id="cargo-item-type-form"
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-5"
    >
      {errorBanner && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-[12px] border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-[13px] font-bold text-danger"
        >
          <AppIcon name="alertTriangle" size="sm" className="mt-0.5 shrink-0" />
          <span>{errorBanner}</span>
        </div>
      )}

      {/* Group 1: Identity & Parent Category */}
      <div className="space-y-3 rounded-[14px] border border-line-subtle bg-surface-subtle/50 p-4">
        <h3 className="text-[13px] font-extrabold text-ink">
          {t('catalogs:itemTypeForm.identitySection')}
        </h3>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label
              htmlFor="item-type-category"
              className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
            >
              {t('catalogs:fields.parentCategory')}
            </label>
            <SearchableSelect
              id="item-type-category"
              aria-label={t('catalogs:fields.parentCategory')}
              value={form.cargoCategoryId}
              onValueChange={(val) => update('cargoCategoryId', val)}
              items={selectableCategories.map((c) => ({
                value: c.cargoCategoryId,
                label: isEn ? c.nameEn : c.nameAr,
                keywords: c.code,
              }))}
              className="admin-input w-full px-3 text-[13.5px]"
            />
          </div>
          <div>
            <label
              htmlFor="item-type-code"
              className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
            >
              {t('catalogs:fields.code')}
            </label>
            <input
              id="item-type-code"
              type="text"
              dir="ltr"
              disabled={editingItem !== null}
              value={form.code}
              onChange={(e) => update('code', e.target.value.toUpperCase())}
              placeholder="CONST_CEMENT"
              className="admin-input px-3 font-mono text-[13.5px] disabled:opacity-60"
            />
          </div>
          <div>
            <label
              htmlFor="item-type-name-ar"
              className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
            >
              {t('catalogs:fields.nameAr')}
            </label>
            <input
              id="item-type-name-ar"
              type="text"
              value={form.nameAr}
              onChange={(e) => update('nameAr', e.target.value)}
              className="admin-input px-3 text-[13.5px]"
            />
          </div>
          <div>
            <label
              htmlFor="item-type-name-en"
              className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
            >
              {t('catalogs:fields.nameEn')}
            </label>
            <input
              id="item-type-name-en"
              type="text"
              dir="ltr"
              value={form.nameEn}
              onChange={(e) => update('nameEn', e.target.value)}
              className="admin-input px-3 text-[13.5px]"
            />
          </div>
          <div>
            <label
              htmlFor="item-type-hs"
              className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
            >
              {t('catalogs:fields.hsCodePrefix')}
            </label>
            <input
              id="item-type-hs"
              type="text"
              dir="ltr"
              maxLength={6}
              value={form.hsCodePrefix}
              onChange={(e) => update('hsCodePrefix', e.target.value.replace(/\D/g, ''))}
              placeholder="2523"
              className="admin-input px-3 font-mono text-[13.5px]"
            />
            <p className="mt-1 text-[11px] font-medium text-ink-muted">
              {t('catalogs:fields.hsCodeHint')}
            </p>
          </div>
          <div>
            <label
              htmlFor="item-type-sort"
              className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
            >
              {t('catalogs:fields.sortOrder')}
            </label>
            <input
              id="item-type-sort"
              type="number"
              min={0}
              value={form.sortOrder}
              onChange={(e) => update('sortOrder', Math.max(0, Number(e.target.value) || 0))}
              className="admin-input px-3 text-[13.5px] tabular-nums"
            />
          </div>
        </div>
      </div>

      {/* Group 2: Audience Visibility */}
      <div className="space-y-2.5 rounded-[14px] border border-line-subtle bg-surface-subtle/50 p-4">
        <h3 className="text-[13px] font-extrabold text-ink">
          {t('catalogs:itemTypeForm.audienceSection')}
        </h3>
        {(parentHiddenIndividual || parentHiddenCommercial) && (
          <p className="text-[12px] font-semibold text-warning">
            {t('catalogs:itemTypeForm.parentVisibilityWarning')}
          </p>
        )}
        <div className="grid gap-2.5 md:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[12px] border border-line-subtle bg-surface px-3.5 py-2.5">
            <span className="text-[13px] font-bold text-ink">
              {t('catalogs:fields.visibleToIndividual')}
            </span>
            <input
              type="checkbox"
              checked={form.visibleToIndividualShipper}
              onChange={(e) => update('visibleToIndividualShipper', e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[12px] border border-line-subtle bg-surface px-3.5 py-2.5">
            <span className="text-[13px] font-bold text-ink">
              {t('catalogs:fields.visibleToCommercial')}
            </span>
            <input
              type="checkbox"
              checked={form.visibleToCommercialShipper}
              onChange={(e) => update('visibleToCommercialShipper', e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
          </label>
        </div>
      </div>

      {/* Group 3: Advisory Notes & Safety */}
      <div className="space-y-3 rounded-[14px] border border-line-subtle bg-surface-subtle/50 p-4">
        <h3 className="text-[13px] font-extrabold text-ink">
          {t('catalogs:itemTypeForm.advisorySection')}
        </h3>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label
              htmlFor="item-type-adv-ar"
              className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
            >
              {t('catalogs:fields.advisoryNotesAr')}
            </label>
            <textarea
              id="item-type-adv-ar"
              rows={2}
              value={form.advisoryNotesAr}
              onChange={(e) => update('advisoryNotesAr', e.target.value)}
              className="admin-input h-auto py-2 px-3 text-[13px]"
            />
          </div>
          <div>
            <label
              htmlFor="item-type-adv-en"
              className="mb-1 block text-[12.5px] font-bold text-ink-secondary"
            >
              {t('catalogs:fields.advisoryNotesEn')}
            </label>
            <textarea
              id="item-type-adv-en"
              rows={2}
              dir="ltr"
              value={form.advisoryNotesEn}
              onChange={(e) => update('advisoryNotesEn', e.target.value)}
              className="admin-input h-auto py-2 px-3 text-[13px]"
            />
          </div>
        </div>
        <div className="grid gap-2.5 md:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[12px] border border-line-subtle bg-surface px-3.5 py-2.5">
            <span className="text-[13px] font-bold text-ink">
              {t('catalogs:fields.requiresSpecialHandlingNotice')}
            </span>
            <input
              type="checkbox"
              checked={form.requiresSpecialHandlingNotice}
              onChange={(e) => update('requiresSpecialHandlingNotice', e.target.checked)}
              className="h-4 w-4 accent-primary"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[12px] border border-line-subtle bg-surface px-3.5 py-2.5">
            <span className="text-[13px] font-bold text-ink">
              {t('catalogs:fields.isRestrictedOrHazardous')}
            </span>
            <input
              type="checkbox"
              checked={form.isRestrictedOrHazardous}
              onChange={(e) => update('isRestrictedOrHazardous', e.target.checked)}
              className="h-4 w-4 accent-warning"
            />
          </label>
        </div>
      </div>
    </form>
  );
}
