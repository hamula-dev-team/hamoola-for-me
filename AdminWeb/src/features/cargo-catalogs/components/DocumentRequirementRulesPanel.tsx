import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CatalogApiError } from '../../../shared/api/httpClient.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { CenteredModal } from '../../../shared/components/ui/CenteredModal.tsx';
import { ConfirmDialog } from '../../../shared/components/ui/ConfirmDialog.tsx';
import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import { vehiclesApi } from '../../vehicles-handling/api/vehiclesApi.ts';
import type {
  BodyTypeDto,
  TrailerTypeDto,
} from '../../vehicles-handling/types/vehicles.types.ts';
import { cargoCatalogsApi } from '../api/cargoCatalogsApi.ts';
import type {
  CargoCategoryDto,
  DocumentRequirementRuleDto,
  DocumentRequirementRuleFormInput,
  DocumentRequirementStage,
  DocumentTriggerKind,
  DocumentTypeDto,
} from '../types/cargoCatalogs.types.ts';

const TRIGGER_KINDS: readonly DocumentTriggerKind[] = [
  'CargoHazardous',
  'PortPickup',
  'SpecialPermit',
  'TemperatureControl',
  'CargoCategory',
  'BodyType',
  'TrailerType',
] as const;

const STAGES: readonly DocumentRequirementStage[] = [
  'Recommended',
  'RequiredBeforeDispatch',
  'RequiredBeforePublish',
] as const;

const REF_REQUIRED_TRIGGERS = new Set<DocumentTriggerKind>([
  'CargoCategory',
  'BodyType',
  'TrailerType',
]);

export interface DocumentRequirementRulesPanelProps {
  categories: CargoCategoryDto[];
  documentTypes: DocumentTypeDto[];
  onNotify: (tone: 'success' | 'error' | 'info', msg: string) => void;
  onRulesCountChange?: (activeCount: number, totalCount: number) => void;
}

const EMPTY_FORM: DocumentRequirementRuleFormInput = {
  documentTypeId: '',
  triggerKind: 'CargoHazardous',
  triggerRefId: '',
  requirementStage: 'RequiredBeforeDispatch',
  notesAr: '',
  notesEn: '',
  sortOrder: 10,
};

export function DocumentRequirementRulesPanel({
  categories,
  documentTypes,
  onNotify,
  onRulesCountChange,
}: DocumentRequirementRulesPanelProps) {
  const { t, i18n } = useTranslation(['catalogs', 'common']);
  const isEn = i18n.language.startsWith('en');

  const [rules, setRules] = useState<DocumentRequirementRuleDto[]>([]);
  const [bodyTypes, setBodyTypes] = useState<BodyTypeDto[]>([]);
  const [trailerTypes, setTrailerTypes] = useState<TrailerTypeDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DocumentRequirementRuleDto | null>(null);
  const [form, setForm] = useState<DocumentRequirementRuleFormInput>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentRequirementRuleDto | null>(null);

  const loadData = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    try {
      const [rulesRes, bodiesRes, trailersRes] = await Promise.allSettled([
        cargoCatalogsApi.listDocumentRules(signal),
        vehiclesApi.listBodyTypes(),
        vehiclesApi.listTrailerTypes(),
      ]);
      if (signal?.aborted) return;
      if (rulesRes.status === 'fulfilled') setRules(rulesRes.value);
      if (bodiesRes.status === 'fulfilled') setBodyTypes(bodiesRes.value);
      if (trailersRes.status === 'fulfilled') setTrailerTypes(trailersRes.value);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  useEffect(() => {
    if (!loading && onRulesCountChange) {
      onRulesCountChange(
        rules.filter((r) => r.isActive).length,
        rules.length,
      );
    }
  }, [loading, onRulesCountChange, rules]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      documentTypeId: documentTypes.find((d) => d.isActive)?.documentTypeId ?? '',
      sortOrder: (rules.length + 1) * 10,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (rule: DocumentRequirementRuleDto) => {
    setEditing(rule);
    setForm({
      documentTypeId: rule.documentTypeId,
      triggerKind: rule.triggerKind,
      triggerRefId: rule.triggerRefId ?? '',
      requirementStage: rule.requirementStage,
      notesAr: rule.notesAr ?? '',
      notesEn: rule.notesEn ?? '',
      sortOrder: rule.sortOrder,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const needsRef = REF_REQUIRED_TRIGGERS.has(form.triggerKind);

  const handleSave = async () => {
    if (!form.documentTypeId) {
      setFormError(t('catalogs:docRules.validationDocRequired'));
      return;
    }
    if (needsRef && !form.triggerRefId) {
      setFormError(t('catalogs:docRules.validationRefRequired'));
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      const payload: DocumentRequirementRuleFormInput = {
        ...form,
        triggerRefId: needsRef ? form.triggerRefId : '',
      };
      if (editing) {
        await cargoCatalogsApi.updateDocumentRule(editing.ruleId, payload, editing.rowVersion);
        onNotify('success', t('catalogs:docRules.updatedToast'));
      } else {
        await cargoCatalogsApi.createDocumentRule(payload);
        onNotify('success', t('catalogs:docRules.createdToast'));
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(
        err instanceof CatalogApiError ? err.message : t('common:errors.unknown'),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (rule: DocumentRequirementRuleDto) => {
    setBusy(true);
    try {
      await cargoCatalogsApi.toggleDocumentRuleActive(
        rule.ruleId,
        !rule.isActive,
        rule.rowVersion,
      );
      onNotify('success', t('catalogs:docRules.updatedToast'));
      await loadData();
    } catch (err) {
      onNotify(
        'error',
        err instanceof CatalogApiError ? err.message : t('common:errors.unknown'),
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await cargoCatalogsApi.deleteDocumentRule(deleteTarget.ruleId);
      setDeleteTarget(null);
      onNotify('success', t('catalogs:docRules.deletedToast'));
      await loadData();
    } catch (err) {
      onNotify(
        'error',
        err instanceof CatalogApiError ? err.message : t('common:errors.unknown'),
      );
    } finally {
      setBusy(false);
    }
  };

  const stageTone = (stage: DocumentRequirementStage) =>
    stage === 'RequiredBeforePublish'
      ? 'danger'
      : stage === 'RequiredBeforeDispatch'
        ? 'warning'
        : 'info';

  return (
    <section className="admin-surface-card space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-extrabold text-ink">
            {t('catalogs:docRules.title')}
          </h2>
          <p className="mt-0.5 text-[12.5px] text-ink-muted">
            {t('catalogs:docRules.subtitle')}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[10px] bg-primary px-4 text-[13px] font-bold text-on-accent hover:bg-primary-hover"
        >
          <AppIcon name="plus" size="xs" />
          <span>{t('catalogs:docRules.addBtn')}</span>
        </button>
      </div>

      {loading ? (
        <div className="h-[180px] animate-pulse rounded-[12px] bg-canvas" />
      ) : rules.length === 0 ? (
        <p className="rounded-[12px] border border-dashed border-line bg-surface-subtle p-6 text-center text-[13px] font-semibold text-ink-muted">
          {t('catalogs:docRules.empty')}
        </p>
      ) : (
        <div className="admin-table-shell">
          <table className="admin-data-table min-w-[720px]">
            <thead>
              <tr>
                <th scope="col" className="col-start">{t('catalogs:docRules.colTrigger')}</th>
                <th scope="col" className="col-start">{t('catalogs:docRules.colDocument')}</th>
                <th scope="col">{t('catalogs:docRules.colStage')}</th>
                <th scope="col">{t('catalogs:columns.status')}</th>
                <th scope="col">{t('catalogs:columns.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule) => (
                <tr key={rule.ruleId}>
                  <td className="col-start">
                    <div className="font-bold text-ink">
                      {t(`catalogs:docRules.triggers.${rule.triggerKind}`)}
                    </div>
                    {(rule.triggerRefNameAr || rule.triggerRefNameEn) && (
                      <div className="text-[12px] text-ink-muted">
                        {isEn ? rule.triggerRefNameEn : rule.triggerRefNameAr}
                      </div>
                    )}
                  </td>
                  <td className="col-start">
                    <div className="font-bold text-ink">
                      {isEn ? rule.documentTypeNameEn : rule.documentTypeNameAr}
                    </div>
                    {(rule.notesAr || rule.notesEn) && (
                      <div className="max-w-[280px] truncate text-[12px] text-ink-muted">
                        {isEn ? rule.notesEn : rule.notesAr}
                      </div>
                    )}
                  </td>
                  <td>
                    <StatusBadge
                      tone={stageTone(rule.requirementStage)}
                      label={t(`catalogs:docRules.stages.${rule.requirementStage}`)}
                    />
                  </td>
                  <td>
                    <StatusBadge
                      tone={rule.isActive ? 'success' : 'neutral'}
                      label={t(rule.isActive ? 'catalogs:badges.active' : 'catalogs:badges.inactive')}
                    />
                  </td>
                  <td>
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openEdit(rule)}
                        className="btn-secondary h-8 px-2.5 text-[12px]"
                      >
                        {t('common:actions.edit')}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleToggle(rule)}
                        className="btn-ghost h-8 px-2.5 text-[12px]"
                      >
                        {rule.isActive
                          ? t('catalogs:docRules.deactivate')
                          : t('catalogs:docRules.activate')}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setDeleteTarget(rule)}
                        className="btn-danger-soft h-8 px-2.5 text-[12px]"
                      >
                        {t('catalogs:docRules.deleteBtn')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <CenteredModal
        open={modalOpen}
        size="md"
        title={t(editing ? 'catalogs:docRules.editTitle' : 'catalogs:docRules.createTitle')}
        closeAriaLabel={t('common:actions.close')}
        onClose={() => setModalOpen(false)}
        footer={
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-secondary h-9 px-4 text-[12.5px]"
            >
              {t('common:actions.cancel')}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSave()}
              className="inline-flex h-9 cursor-pointer items-center rounded-[10px] bg-primary px-4 text-[12.5px] font-bold text-on-accent disabled:opacity-50"
            >
              {t('common:actions.save')}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          {formError && (
            <div role="alert" className="rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[12.5px] font-bold text-danger-strong">
              {formError}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="doc-rule-trigger" className="block text-[12.5px] font-bold text-ink">
                {t('catalogs:docRules.colTrigger')}
              </label>
              <SearchableSelect
                id="doc-rule-trigger"
                aria-label={t('catalogs:docRules.colTrigger')}
                value={form.triggerKind}
                onValueChange={(val) =>
                  setForm((prev) => ({
                    ...prev,
                    triggerKind: val as DocumentTriggerKind,
                    triggerRefId: '',
                  }))
                }
                items={TRIGGER_KINDS.map((tk) => ({
                  value: tk,
                  label: t(`catalogs:docRules.triggers.${tk}`),
                  keywords: tk,
                }))}
                className="admin-input h-10 w-full px-3 text-[13px]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="doc-rule-stage" className="block text-[12.5px] font-bold text-ink">
                {t('catalogs:docRules.colStage')}
              </label>
              <SearchableSelect
                id="doc-rule-stage"
                aria-label={t('catalogs:docRules.colStage')}
                value={form.requirementStage}
                onValueChange={(val) =>
                  setForm((prev) => ({
                    ...prev,
                    requirementStage: val as DocumentRequirementStage,
                  }))
                }
                items={STAGES.map((st) => ({
                  value: st,
                  label: t(`catalogs:docRules.stages.${st}`),
                  keywords: st,
                }))}
                className="admin-input h-10 w-full px-3 text-[13px]"
              />
            </div>

            {needsRef && (
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="doc-rule-ref" className="block text-[12.5px] font-bold text-ink">
                  {t('catalogs:docRules.refLabel')}
                </label>
                <SearchableSelect
                  id="doc-rule-ref"
                  aria-label={t('catalogs:docRules.refLabel')}
                  emptyPrompt={t('catalogs:docRules.selectRef')}
                  value={form.triggerRefId}
                  onValueChange={(val) => setForm((prev) => ({ ...prev, triggerRefId: val }))}
                  items={
                    form.triggerKind === 'CargoCategory'
                      ? categories.map((c) => ({
                          value: c.cargoCategoryId,
                          label: isEn ? c.nameEn : c.nameAr,
                          keywords: c.code,
                        }))
                      : form.triggerKind === 'BodyType'
                        ? bodyTypes.map((b) => ({
                            value: b.bodyTypeId,
                            label: isEn ? b.nameEn : b.nameAr,
                            keywords: b.code,
                          }))
                        : trailerTypes.map((tr) => ({
                            value: tr.trailerTypeId,
                            label: isEn ? tr.nameEn : tr.nameAr,
                            keywords: tr.code,
                          }))
                  }
                  className="admin-input h-10 w-full px-3 text-[13px]"
                />
              </div>
            )}

            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="doc-rule-doc" className="block text-[12.5px] font-bold text-ink">
                {t('catalogs:docRules.colDocument')}
              </label>
              <SearchableSelect
                id="doc-rule-doc"
                aria-label={t('catalogs:docRules.colDocument')}
                emptyPrompt={t('catalogs:docRules.selectDocument')}
                value={form.documentTypeId}
                onValueChange={(val) => setForm((prev) => ({ ...prev, documentTypeId: val }))}
                items={documentTypes
                  .filter((d) => d.isActive)
                  .map((d) => ({
                    value: d.documentTypeId,
                    label: isEn ? d.nameEn : d.nameAr,
                    keywords: d.code,
                  }))}
                className="admin-input h-10 w-full px-3 text-[13px]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="doc-rule-notes-ar" className="block text-[12.5px] font-bold text-ink">
                {t('catalogs:docRules.notesAr')}
              </label>
              <input
                id="doc-rule-notes-ar"
                type="text"
                value={form.notesAr}
                onChange={(e) => setForm((prev) => ({ ...prev, notesAr: e.target.value }))}
                className="admin-input h-10 w-full px-3 text-[13px]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="doc-rule-notes-en" className="block text-[12.5px] font-bold text-ink">
                {t('catalogs:docRules.notesEn')}
              </label>
              <input
                id="doc-rule-notes-en"
                type="text"
                dir="ltr"
                value={form.notesEn}
                onChange={(e) => setForm((prev) => ({ ...prev, notesEn: e.target.value }))}
                className="admin-input h-10 w-full px-3 text-[13px]"
              />
            </div>
          </div>
        </div>
      </CenteredModal>

      <ConfirmDialog
        open={deleteTarget !== null}
        tone="danger"
        title={t('catalogs:docRules.deleteTitle')}
        description={t('catalogs:docRules.deleteDesc')}
        confirmLabel={t('catalogs:docRules.deleteBtn')}
        cancelLabel={t('common:actions.cancel')}
        busy={busy}
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </section>
  );
}
