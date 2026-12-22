import { SearchableSelect } from '../../../shared/components/ui/SearchableSelect.tsx';
import { useTranslation } from 'react-i18next';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { StatusBadge } from '../../../shared/components/ui/StatusBadge.tsx';
import type {
  GeoImportBatchSummaryDto,
  GeoPreferenceRole,
  GeoSourceCoverageRuleDto,
  GeoSourceDto,
} from '../types/geography.types.ts';

export interface GeoSourcesRegistryTableProps {
  sources: GeoSourceDto[];
  rules: GeoSourceCoverageRuleDto[];
  recentBatches?: GeoImportBatchSummaryDto[];
  formatScopeLabel?: (targetScope?: string | null, isEn?: boolean) => string;
  onChangeRuleRole: (rule: GeoSourceCoverageRuleDto, role: GeoPreferenceRole) => Promise<void>;
}

/**
 * Displays all registered geographic data providers and country/level coverage rules
 * with commercial/Share-Alike license enforcement indicators.
 */
export function GeoSourcesRegistryTable({
  sources,
  rules,
  recentBatches = [],
  formatScopeLabel,
  onChangeRuleRole,
}: GeoSourcesRegistryTableProps) {
  const { t, i18n } = useTranslation(['geography']);
  const isEn = i18n.language.startsWith('en');

  const formatDate = (iso: string) =>
    new Intl.DateTimeFormat(isEn ? 'en-GB' : 'ar-EG-u-nu-latn', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(iso));

  return (
    <div className="space-y-4">
      <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-start text-[13.5px]">
            <thead>
              <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-semibold text-ink-muted">
                <th className="px-4 py-3 text-start">{t('geography:mapsCenter.sourceCol')}</th>
                <th className="px-4 py-3 text-start">{t('geography:mapsCenter.producerCol')}</th>
                <th className="px-4 py-3 text-start">{t('geography:mapsCenter.licenseLabel')}</th>
                <th className="px-4 py-3 text-start">{t('geography:mapsCenter.commercialCol')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {sources.map((src) => (
                <tr key={src.sourceId} className="hover:bg-surface-subtle">
                  <td className="px-4 py-3">
                    <p className="font-bold text-ink">{isEn ? src.nameEn : src.nameAr}</p>
                    <p dir="ltr" className="font-mono text-[11.5px] text-ink-muted">{src.sourceCode}</p>
                  </td>
                  <td className="px-4 py-3 text-ink-body">{src.producerName}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      <StatusBadge label={src.defaultLicenseCode} tone="info" />
                      <StatusBadge
                        label={src.hasShareAlike ? t('geography:mapsCenter.shareAlikeYes') : t('geography:mapsCenter.shareAlikeNo')}
                        tone={src.hasShareAlike ? 'warning' : 'success'}
                      />
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      label={src.allowsCommercialUse ? t('geography:mapsCenter.commercialYes') : t('geography:mapsCenter.commercialNo')}
                      tone={src.allowsCommercialUse ? 'success' : 'danger'}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-start text-[13px]">
            <thead>
              <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-semibold text-ink-muted">
                <th className="px-4 py-3 text-start">{t('geography:columns.country')}</th>
                <th className="px-4 py-3 text-start">{t('geography:mapsCenter.scopeLabel')}</th>
                <th className="px-4 py-3 text-start">{t('geography:mapsCenter.sourceCol')}</th>
                <th className="px-4 py-3 text-start">{t('geography:mapsCenter.licenseLabel')}</th>
                <th className="px-4 py-3 text-start">{t('geography:columns.status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {rules.map((r) => (
                <tr key={r.ruleId} className="hover:bg-surface-subtle">
                  <td className="px-4 py-2.5 font-bold text-ink">{isEn ? r.countryNameEn : r.countryNameAr}</td>
                  <td className="px-4 py-2.5 text-ink-body">
                    {formatScopeLabel ? formatScopeLabel(r.targetScope, isEn) : r.targetScope} ({r.externalLevelCode})
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-ink">{isEn ? r.sourceNameEn : r.sourceNameAr}</td>
                  <td className="px-4 py-2.5"><StatusBadge label={r.effectiveLicenseCode} tone={r.effectiveHasShareAlike ? 'warning' : 'info'} /></td>
                  <td className="px-4 py-2.5">
                    <SearchableSelect
                      id={`rule-role-${r.ruleId}`}
                      name={`ruleRole-${r.ruleId}`}
                      aria-label={`${r.countryIso2}-${r.targetScope}-${r.sourceCode}`}
                      value={r.preferenceRole}
                      onValueChange={(value) => void onChangeRuleRole(r, value as GeoPreferenceRole)}
                      className="min-h-[34px] rounded-[8px] border border-line bg-surface-subtle px-2.5 text-[12.5px] font-semibold text-ink outline-none focus:border-primary"
                    >
                      <option value="Primary">{t('geography:mapsCenter.roles.Primary')}</option>
                      <option value="SecondaryCompare">{t('geography:mapsCenter.roles.SecondaryCompare')}</option>
                      <option value="Fallback">{t('geography:mapsCenter.roles.Fallback')}</option>
                      <option value="Blocked">{t('geography:mapsCenter.roles.Blocked')}</option>
                    </SearchableSelect>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {recentBatches.length > 0 && (
        <div className="admin-surface-card overflow-hidden rounded-[16px] border border-line-subtle bg-surface">
          <div className="flex items-center gap-2.5 border-b border-line-subtle px-5 py-3.5">
            <AppIcon name="layers" size="md" className="text-primary-text" />
            <h3 className="text-[15px] font-bold text-ink">{t('geography:readiness.batchesTitle')}</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-start text-[13px]">
              <thead>
                <tr className="border-b border-line-subtle bg-surface-subtle text-[12px] font-semibold text-ink-muted">
                  <th className="px-4 py-3 text-start">{t('geography:readiness.sourceCol')}</th>
                  <th className="px-4 py-3 text-start">{t('geography:readiness.versionCol')}</th>
                  <th className="px-4 py-3 text-start">{t('geography:readiness.licenseCol')}</th>
                  <th className="px-4 py-3 text-start">{t('geography:readiness.recordsCol')}</th>
                  <th className="px-4 py-3 text-start">{t('geography:readiness.importedAtCol')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-subtle">
                {recentBatches.map((batch) => (
                  <tr key={batch.batchId} className="hover:bg-surface-subtle">
                    <td className="px-4 py-3">
                      <p className="font-bold text-ink">{batch.sourceName}</p>
                      <p className="mt-0.5 text-[11.5px] text-ink-muted">{batch.attributionText}</p>
                    </td>
                    <td dir="ltr" className="px-4 py-3 font-mono text-[12.5px] text-ink-body">{batch.sourceVersion}</td>
                    <td className="px-4 py-3"><StatusBadge label={batch.licenseCode} tone="info" /></td>
                    <td dir="ltr" className="px-4 py-3 font-mono font-bold text-ink tabular-nums">{batch.recordsAffectedCount}</td>
                    <td className="px-4 py-3 text-ink-muted tabular-nums">{formatDate(batch.importedAtUtc)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
