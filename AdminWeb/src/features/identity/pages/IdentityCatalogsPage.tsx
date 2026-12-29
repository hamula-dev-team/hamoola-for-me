import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import { resolveApiErrorMessage } from '../../../shared/api/errorMessages.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { identityAdminApi } from '../api/identityAdminApi.ts';
import {
  NationalityFormModal,
  PublishTermsModal,
  ReasonConfirmModal,
} from '../components/IdentityActionModals.tsx';
import { useIdentityCatalogs } from '../hooks/useIdentityQueries.ts';
import type { AdminNationalityCatalogItem } from '../types/identityAdmin.types.ts';

export function IdentityCatalogsPage() {
  const { t, i18n } = useTranslation(['identity', 'common']);
  const { currentStaff, hasPermission } = useAdminStore();
  const { showToast } = useToast();
  const locale = i18n.language.startsWith('en') ? 'en' : 'ar';
  const isSuperAdmin = currentStaff.roles.includes('SUPER_ADMIN');

  const canPortals = isSuperAdmin || hasPermission('identity.portals.manage');
  const canNationalities = isSuperAdmin || hasPermission('identity.catalogs.manage');
  const canTerms = isSuperAdmin || hasPermission('identity.terms.manage');

  const initialTab = canPortals ? 'portals' : canNationalities ? 'nationalities' : 'terms';
  const [tab, setTab] = useState<'portals' | 'nationalities' | 'terms'>(initialTab);
  const [termsRoleFilter, setTermsRoleFilter] = useState('');

  const {
    portals,
    portalsLoading,
    loadPortals,
    nationalities,
    nationalitiesLoading,
    loadNationalities,
    terms,
    termsLoading,
    loadTerms,
  } = useIdentityCatalogs(locale, termsRoleFilter);

  const [natModalOpen, setNatModalOpen] = useState(false);
  const [editingNat, setEditingNat] = useState<AdminNationalityCatalogItem | null>(null);
  const [termsModalOpen, setTermsModalOpen] = useState(false);
  const [pendingTogglePortal, setPendingTogglePortal] = useState<{
    code: string;
    name: string;
    rowVersion: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleTogglePortal = async (code: string, rowVersion: string) => {
    setSubmitting(true);
    const res = await identityAdminApi.togglePortal(locale, code, rowVersion);
    setSubmitting(false);
    setPendingTogglePortal(null);
    if (res.ok) {
      showToast(res.message || t('common:actions.saved'), 'success');
      await loadPortals();
    } else {
      showToast(resolveApiErrorMessage(res, t), 'error');
      if (res.status === 409) {
        await loadPortals();
      }
    }
  };

  const handleSaveNationality = async (payload: { code: string; nameAr: string; nameEn: string }) => {
    setSubmitting(true);
    const res = editingNat
      ? await identityAdminApi.updateNationality(locale, editingNat.code, {
          rowVersion: editingNat.rowVersion,
          nameAr: payload.nameAr,
          nameEn: payload.nameEn,
        })
      : await identityAdminApi.createNationality(locale, payload);
    setSubmitting(false);

    if (res.ok) {
      showToast(res.message || t('common:actions.saved'), 'success');
      setNatModalOpen(false);
      setEditingNat(null);
      await loadNationalities();
    } else {
      showToast(resolveApiErrorMessage(res, t), 'error');
      if (res.status === 409) {
        setNatModalOpen(false);
        setEditingNat(null);
        await loadNationalities();
      }
    }
  };

  const handleToggleNationality = async (code: string, rowVersion: string) => {
    const res = await identityAdminApi.toggleNationality(locale, code, rowVersion);
    if (res.ok) {
      showToast(res.message || t('common:actions.saved'), 'success');
      await loadNationalities();
    } else {
      showToast(resolveApiErrorMessage(res, t), 'error');
      if (res.status === 409) {
        await loadNationalities();
      }
    }
  };

  const handlePublishTerms = async (payload: {
    targetRole: string;
    versionCode: string;
    titleAr: string;
    titleEn: string;
    contentAr: string;
    contentEn: string;
  }) => {
    setSubmitting(true);
    const res = await identityAdminApi.publishTerms(locale, payload);
    setSubmitting(false);
    if (res.ok) {
      showToast(res.message || t('common:actions.saved'), 'success');
      setTermsModalOpen(false);
      await loadTerms();
    } else {
      showToast(resolveApiErrorMessage(res, t), 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[20px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
          {t('identity:screens.IdentityCatalogsScreen.title')}
        </h1>
        <p className="mt-1 text-[13px] text-[#64748B] dark:text-[#94A3B8]">
          {t('identity:screens.IdentityCatalogsScreen.subtitle')}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] pb-3 dark:border-[#334155]">
        {canPortals && (
          <button
            type="button"
            onClick={() => setTab('portals')}
            className={`inline-flex h-[36px] cursor-pointer items-center rounded-[6px] border px-3.5 text-[13px] font-semibold transition-colors ${
              tab === 'portals'
                ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
                : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]'
            }`}
          >
            {t('identity:screens.IdentityCatalogsScreen.tabs.portals')}
          </button>
        )}
        {canNationalities && (
          <button
            type="button"
            onClick={() => setTab('nationalities')}
            className={`inline-flex h-[36px] cursor-pointer items-center rounded-[6px] border px-3.5 text-[13px] font-semibold transition-colors ${
              tab === 'nationalities'
                ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
                : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]'
            }`}
          >
            {t('identity:screens.IdentityCatalogsScreen.tabs.nationalities')}
          </button>
        )}
        {canTerms && (
          <button
            type="button"
            onClick={() => setTab('terms')}
            className={`inline-flex h-[36px] cursor-pointer items-center rounded-[6px] border px-3.5 text-[13px] font-semibold transition-colors ${
              tab === 'terms'
                ? 'border-[#0054A6] bg-[#EAEEF4] text-[#00468C] dark:border-[#475569] dark:bg-[#475569] dark:text-[#B3CDEC]'
                : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#14213D] hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9] dark:hover:bg-[#334155]'
            }`}
          >
            {t('identity:screens.IdentityCatalogsScreen.tabs.terms')}
          </button>
        )}
      </div>

      {tab === 'portals' && canPortals && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {portalsLoading ? (
            <div className="col-span-full rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center text-[13px] font-semibold text-[#64748B] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]">
              {t('identity:screens.IdentityCatalogsScreen.portals.loading')}
            </div>
          ) : (
            portals.map((portal) => {
              const isAdminPortal = portal.code === 'ADMIN_WEB';
              return (
                <article
                  key={portal.code}
                  className="flex flex-col overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] transition-colors hover:border-[#93C5FD] dark:border-[#334155] dark:bg-[#1E293B] dark:hover:border-[#80ACE0]"
                >
                  <div
                    className={`h-[3px] w-full ${
                      portal.isActive ? 'bg-[#10B981]' : 'bg-[#64748B]'
                    }`}
                  />
                  <div className="flex flex-1 flex-col justify-between gap-3.5 p-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-[15px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                            {locale === 'ar' ? portal.nameAr : portal.nameEn}
                          </h3>
                          <p dir="ltr" className="mt-0.5 font-mono text-[11.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                            {portal.code}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${
                            portal.isActive
                              ? 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'bg-[#E2E8F0] text-[#334155] dark:bg-[#334155] dark:text-[#94A3B8]'
                          }`}
                        >
                          {portal.isActive
                            ? t('identity:screens.IdentityCatalogsScreen.portals.active')
                            : t('identity:screens.IdentityCatalogsScreen.portals.inactive')}
                        </span>
                      </div>

                      <div className="rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] px-3 py-2 text-[12.5px] font-semibold text-[#475569] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#CBD5E1]">
                        {t(`identity:statuses.portalCategory.${portal.portalCategory}`, {
                          defaultValue: portal.portalCategory,
                        })}
                      </div>
                    </div>

                    {isAdminPortal ? (
                      <div className="flex h-[36px] items-center justify-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] text-[12px] font-semibold text-[#64748B] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#94A3B8]">
                        <AppIcon name="shield" size="sm" />
                        <span>{t('identity:screens.IdentityCatalogsScreen.portals.adminProtected')}</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setPendingTogglePortal({
                            code: portal.code,
                            name: locale === 'ar' ? portal.nameAr : portal.nameEn,
                            rowVersion: portal.rowVersion,
                          })
                        }
                        className="inline-flex h-[36px] w-full cursor-pointer items-center justify-center rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] text-[12.5px] font-semibold text-[#14213D] transition-colors hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
                      >
                        {t('identity:screens.IdentityCatalogsScreen.portals.toggleBtn')}
                      </button>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      {tab === 'nationalities' && canNationalities && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setEditingNat(null);
                setNatModalOpen(true);
              }}
              className="inline-flex h-[38px] cursor-pointer items-center gap-2 rounded-[6px] bg-[#14B8A6] px-4 text-[13px] font-semibold text-[#FFFFFF] transition-colors hover:bg-[#0D9488]"
            >
              <AppIcon name="plus" size="sm" />
              <span>{t('identity:screens.IdentityCatalogsScreen.nationalities.addBtn')}</span>
            </button>
          </div>
          {nationalitiesLoading ? (
            <div className="rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center text-[13px] font-semibold text-[#64748B] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#94A3B8]">
              {t('identity:screens.IdentityCatalogsScreen.nationalities.loading')}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {nationalities.map((nat) => (
                <article
                  key={nat.code}
                  className="flex flex-col overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] transition-colors hover:border-[#93C5FD] dark:border-[#334155] dark:bg-[#1E293B] dark:hover:border-[#80ACE0]"
                >
                  <div
                    className={`h-[3px] w-full ${
                      nat.isActive ? 'bg-[#10B981]' : 'bg-[#64748B]'
                    }`}
                  />
                  <div className="flex flex-1 flex-col justify-between gap-3.5 p-4">
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-[15px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                            {nat.nameAr}
                          </h3>
                          <p dir="ltr" className="mt-0.5 truncate text-[12px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                            {nat.nameEn}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${
                            nat.isActive
                              ? 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300'
                              : 'bg-[#E2E8F0] text-[#334155] dark:bg-[#334155] dark:text-[#94A3B8]'
                          }`}
                        >
                          {nat.isActive
                            ? t('identity:screens.IdentityCatalogsScreen.nationalities.active')
                            : t('identity:screens.IdentityCatalogsScreen.nationalities.inactive')}
                        </span>
                      </div>

                      <div className="flex items-center justify-between rounded-[6px] border border-[#E2E8F0] bg-[#F6F8FB] px-3 py-1.5 dark:border-[#334155] dark:bg-[#0F172A]">
                        <span className="text-[11.5px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                          {t('identity:screens.IdentityCatalogsScreen.nationalities.columns.code')}
                        </span>
                        <span dir="ltr" className="font-mono text-[12.5px] font-bold text-[#14213D] dark:text-[#F1F5F9]">
                          {nat.code}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNat(nat);
                          setNatModalOpen(true);
                        }}
                        className="h-[36px] flex-1 cursor-pointer rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[12.5px] font-semibold text-[#14213D] transition-colors hover:bg-[#F6F8FB] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#F1F5F9] dark:hover:bg-[#334155]"
                      >
                        {t('identity:screens.IdentityCatalogsScreen.nationalities.editBtn')}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleNationality(nat.code, nat.rowVersion)}
                        className="h-[36px] flex-1 cursor-pointer rounded-[6px] bg-[#14B8A6] px-3 text-[12.5px] font-semibold text-[#FFFFFF] transition-colors hover:bg-[#0D9488]"
                      >
                        {t('identity:screens.IdentityCatalogsScreen.nationalities.toggleBtn')}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'terms' && canTerms && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={termsRoleFilter}
              onChange={(e) => setTermsRoleFilter(e.target.value)}
              className="h-[44px] rounded-[6px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[14px] text-[#14213D] dark:border-[#334155] dark:bg-[#1E293B] dark:text-[#F1F5F9]"
            >
              <option value="">{t('identity:screens.IdentityCatalogsScreen.terms.allRoles')}</option>
              <option value="SHIPPER">{t('identity:statuses.role.SHIPPER')}</option>
              <option value="DRIVER">{t('identity:statuses.role.DRIVER')}</option>
              <option value="PARTNER">{t('identity:statuses.role.PARTNER')}</option>
            </select>

            <button
              type="button"
              onClick={() => setTermsModalOpen(true)}
              className="inline-flex h-[44px] items-center gap-2 rounded-[6px] bg-[#14B8A6] dark:bg-[#10B981] px-4 text-[14px] font-bold text-white hover:bg-[#142F5C] dark:hover:bg-[#059669]"
            >
              <AppIcon name="plus" size="sm" />
              <span>{t('identity:screens.IdentityCatalogsScreen.terms.publishBtn')}</span>
            </button>
          </div>

          <div className="overflow-hidden rounded-[6px] border border-[#E2E8F0] bg-[#FFFFFF] dark:border-[#334155] dark:bg-[#1E293B]">
            {termsLoading ? (
              <div className="p-8 text-center text-[14px] text-[#64748B] dark:text-[#94A3B8]">
                {t('identity:screens.IdentityCatalogsScreen.terms.loading')}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-[#E2E8F0] text-start dark:divide-[#334155]">
                  <thead className="bg-[#F8FAFC] text-[12px] font-bold text-[#475569] dark:bg-[#0F172A] dark:text-[#94A3B8]">
                    <tr>
                      <th className="px-4 py-3.5 text-start">{t('identity:screens.IdentityCatalogsScreen.terms.columns.role')}</th>
                      <th className="px-4 py-3.5 text-start">{t('identity:screens.IdentityCatalogsScreen.terms.columns.version')}</th>
                      <th className="px-4 py-3.5 text-start">{t('identity:screens.IdentityCatalogsScreen.terms.columns.title')}</th>
                      <th className="px-4 py-3.5 text-start">{t('identity:screens.IdentityCatalogsScreen.terms.columns.status')}</th>
                      <th className="px-4 py-3.5 text-start">{t('identity:screens.IdentityCatalogsScreen.terms.columns.publishedAt')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-[14px] dark:divide-[#334155]">
                    {terms.map((item) => (
                      <tr key={item.id} className="hover:bg-[#F8FAFC] dark:hover:bg-[#334155]/40">
                        <td className="px-4 py-3.5 font-semibold text-[#14213D] dark:text-[#F1F5F9]">
                          {t(`identity:statuses.role.${item.targetRole}`, { defaultValue: item.targetRole })}
                        </td>
                        <td dir="ltr" className="px-4 py-3.5 font-bold text-[#14213D] dark:text-[#F1F5F9]">
                          {item.versionCode}
                        </td>
                        <td className="px-4 py-3.5 text-[#14213D] dark:text-[#F1F5F9]">
                          {locale === 'ar' ? item.titleAr : item.titleEn}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`rounded-full px-3 py-1 text-[12px] font-bold ${
                              item.isActive
                                ? 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-500/15 dark:text-emerald-300'
                                : 'bg-[#F1F5F9] text-[#64748B] dark:bg-[#334155] dark:text-[#94A3B8]'
                            }`}
                          >
                            {item.isActive
                              ? t('identity:screens.IdentityCatalogsScreen.terms.activeBadge')
                              : t('identity:screens.IdentityCatalogsScreen.terms.archivedBadge')}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-[13px] text-[#475569] dark:text-[#94A3B8]">
                          <span dir="ltr" className="tabular-nums">
                            {new Date(item.publishedAt).toLocaleString(locale === 'ar' ? 'ar-YE' : 'en-GB')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      <NationalityFormModal
        isOpen={natModalOpen}
        editingItem={editingNat}
        submitting={submitting}
        onClose={() => {
          setNatModalOpen(false);
          setEditingNat(null);
        }}
        onConfirm={(payload) => void handleSaveNationality(payload)}
      />

      <PublishTermsModal
        isOpen={termsModalOpen}
        submitting={submitting}
        onClose={() => setTermsModalOpen(false)}
        onConfirm={(payload) => void handlePublishTerms(payload)}
      />

      <ReasonConfirmModal
        isOpen={Boolean(pendingTogglePortal)}
        title={
          pendingTogglePortal
            ? `${t('identity:screens.IdentityCatalogsScreen.portals.toggleBtn')} — ${pendingTogglePortal.name}`
            : t('identity:screens.IdentityCatalogsScreen.portals.toggleBtn')
        }
        reasonOptional
        submitting={submitting}
        onClose={() => setPendingTogglePortal(null)}
        onConfirm={() => {
          if (pendingTogglePortal) {
            void handleTogglePortal(pendingTogglePortal.code, pendingTogglePortal.rowVersion);
          }
        }}
      />
    </div>
  );
}
