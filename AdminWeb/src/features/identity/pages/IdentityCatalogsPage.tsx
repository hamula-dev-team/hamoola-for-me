import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import { resolveApiErrorMessage } from '../../../shared/api/errorMessages.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { useToast } from '../../../shared/toast/toastContext.ts';
import { identityAdminApi } from '../api/identityAdminApi.ts';
import { NationalityFormModal, PublishTermsModal } from '../components/IdentityActionModals.tsx';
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
  const [submitting, setSubmitting] = useState(false);

  const handleTogglePortal = async (code: string, rowVersion: string) => {
    const res = await identityAdminApi.togglePortal(locale, code, rowVersion);
    if (res.ok) {
      showToast(res.message || t('common:actions.saved'), 'success');
      await loadPortals();
    } else {
      showToast(resolveApiErrorMessage(res, t), 'error');
    }
  };

  const handleSaveNationality = async (payload: { code: string; nameAr: string; nameEn: string }) => {
    setSubmitting(true);
    const res = editingNat
      ? await identityAdminApi.updateNationality(locale, editingNat.code, {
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
    }
  };

  const handleToggleNationality = async (code: string) => {
    const res = await identityAdminApi.toggleNationality(locale, code);
    if (res.ok) {
      showToast(res.message || t('common:actions.saved'), 'success');
      await loadNationalities();
    } else {
      showToast(resolveApiErrorMessage(res, t), 'error');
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
        <h1 className="text-[22px] font-extrabold text-[#0F172A]">
          {t('identity:screens.IdentityCatalogsScreen.title')}
        </h1>
        <p className="mt-1 text-[14px] text-[#64748B]">
          {t('identity:screens.IdentityCatalogsScreen.subtitle')}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0]">
        {canPortals && (
          <button
            type="button"
            onClick={() => setTab('portals')}
            className={`border-b-2 px-4 py-3 text-[14px] font-bold ${
              tab === 'portals' ? 'border-[#0B1E3D] text-[#0B1E3D]' : 'border-transparent text-[#64748B]'
            }`}
          >
            {t('identity:screens.IdentityCatalogsScreen.tabs.portals')}
          </button>
        )}
        {canNationalities && (
          <button
            type="button"
            onClick={() => setTab('nationalities')}
            className={`border-b-2 px-4 py-3 text-[14px] font-bold ${
              tab === 'nationalities' ? 'border-[#0B1E3D] text-[#0B1E3D]' : 'border-transparent text-[#64748B]'
            }`}
          >
            {t('identity:screens.IdentityCatalogsScreen.tabs.nationalities')}
          </button>
        )}
        {canTerms && (
          <button
            type="button"
            onClick={() => setTab('terms')}
            className={`border-b-2 px-4 py-3 text-[14px] font-bold ${
              tab === 'terms' ? 'border-[#0B1E3D] text-[#0B1E3D]' : 'border-transparent text-[#64748B]'
            }`}
          >
            {t('identity:screens.IdentityCatalogsScreen.tabs.terms')}
          </button>
        )}
      </div>

      {tab === 'portals' && canPortals && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {portalsLoading ? (
            <div className="col-span-full rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center text-[14px] text-[#64748B]">
              {t('identity:screens.IdentityCatalogsScreen.portals.loading')}
            </div>
          ) : (
            portals.map((portal) => {
              const isAdminPortal = portal.code === 'ADMIN_WEB';
              return (
                <div
                  key={portal.code}
                  className="flex flex-col justify-between rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-[16px] font-bold text-[#0F172A]">
                          {locale === 'ar' ? portal.nameAr : portal.nameEn}
                        </h3>
                        <p dir="ltr" className="text-[12px] font-semibold text-[#64748B]">
                          {portal.code}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-[12px] font-bold ${
                          portal.isActive ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#E2E8F0] text-[#334155]'
                        }`}
                      >
                        {portal.isActive
                          ? t('identity:screens.IdentityCatalogsScreen.portals.active')
                          : t('identity:screens.IdentityCatalogsScreen.portals.inactive')}
                      </span>
                    </div>
                    <p className="mt-3 text-[13px] text-[#64748B]">
                      {t(`identity:statuses.portalCategory.${portal.portalCategory}`, {
                        defaultValue: portal.portalCategory,
                      })}
                    </p>
                  </div>

                  <div className="mt-4 border-t border-[#F1F5F9] pt-3">
                    {isAdminPortal ? (
                      <span className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#64748B]">
                        <AppIcon name="shield" size="sm" />
                        {t('identity:screens.IdentityCatalogsScreen.portals.adminProtected')}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleTogglePortal(portal.code, portal.rowVersion)}
                        className="h-[40px] w-full rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] text-[13px] font-bold text-[#0B1E3D] hover:bg-[#F8FAFC]"
                      >
                        {t('identity:screens.IdentityCatalogsScreen.portals.toggleBtn')}
                      </button>
                    )}
                  </div>
                </div>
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
              className="inline-flex h-[44px] items-center gap-2 rounded-[10px] bg-[#0B1E3D] px-4 text-[14px] font-bold text-white hover:bg-[#142F5C]"
            >
              <AppIcon name="plus" size="sm" />
              <span>{t('identity:screens.IdentityCatalogsScreen.nationalities.addBtn')}</span>
            </button>
          </div>
          <div className="overflow-hidden rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-xs">
            {nationalitiesLoading ? (
              <div className="p-8 text-center text-[14px] text-[#64748B]">
                {t('identity:screens.IdentityCatalogsScreen.nationalities.loading')}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-[#E2E8F0] text-start">
                  <thead className="bg-[#F8FAFC] text-[12px] font-bold text-[#475569]">
                    <tr>
                      <th className="px-4 py-3.5 text-start">{t('identity:screens.IdentityCatalogsScreen.nationalities.columns.code')}</th>
                      <th className="px-4 py-3.5 text-start">{t('identity:screens.IdentityCatalogsScreen.nationalities.columns.nameAr')}</th>
                      <th className="px-4 py-3.5 text-start">{t('identity:screens.IdentityCatalogsScreen.nationalities.columns.nameEn')}</th>
                      <th className="px-4 py-3.5 text-start">{t('identity:screens.IdentityCatalogsScreen.nationalities.columns.status')}</th>
                      <th className="px-4 py-3.5 text-end">{t('identity:screens.IdentityCatalogsScreen.nationalities.columns.actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-[14px]">
                    {nationalities.map((nat) => (
                      <tr key={nat.code} className="hover:bg-[#F8FAFC]">
                        <td dir="ltr" className="px-4 py-3.5 font-bold text-[#0F172A]">
                          {nat.code}
                        </td>
                        <td className="px-4 py-3.5 text-[#0F172A]">{nat.nameAr}</td>
                        <td dir="ltr" className="px-4 py-3.5 text-[#475569]">
                          {nat.nameEn}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`rounded-full px-3 py-1 text-[12px] font-bold ${
                              nat.isActive ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#E2E8F0] text-[#334155]'
                            }`}
                          >
                            {nat.isActive
                              ? t('identity:screens.IdentityCatalogsScreen.nationalities.active')
                              : t('identity:screens.IdentityCatalogsScreen.nationalities.inactive')}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-end">
                          <div className="inline-flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingNat(nat);
                                setNatModalOpen(true);
                              }}
                              className="h-[36px] rounded-[8px] border border-[#CBD5E1] px-3 text-[13px] font-semibold text-[#0F172A] hover:bg-[#F1F5F9]"
                            >
                              {t('identity:screens.IdentityCatalogsScreen.nationalities.editBtn')}
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleToggleNationality(nat.code)}
                              className="h-[36px] rounded-[8px] border border-[#CBD5E1] px-3 text-[13px] font-semibold text-[#0B1E3D] hover:bg-[#F1F5F9]"
                            >
                              {t('identity:screens.IdentityCatalogsScreen.nationalities.toggleBtn')}
                            </button>
                          </div>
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

      {tab === 'terms' && canTerms && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={termsRoleFilter}
              onChange={(e) => setTermsRoleFilter(e.target.value)}
              className="h-[44px] rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 text-[14px] text-[#0F172A]"
            >
              <option value="">{t('identity:screens.IdentityCatalogsScreen.terms.allRoles')}</option>
              <option value="SHIPPER">{t('identity:statuses.role.SHIPPER')}</option>
              <option value="DRIVER">{t('identity:statuses.role.DRIVER')}</option>
              <option value="PARTNER">{t('identity:statuses.role.PARTNER')}</option>
            </select>

            <button
              type="button"
              onClick={() => setTermsModalOpen(true)}
              className="inline-flex h-[44px] items-center gap-2 rounded-[10px] bg-[#0B1E3D] px-4 text-[14px] font-bold text-white hover:bg-[#142F5C]"
            >
              <AppIcon name="plus" size="sm" />
              <span>{t('identity:screens.IdentityCatalogsScreen.terms.publishBtn')}</span>
            </button>
          </div>

          <div className="overflow-hidden rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] shadow-xs">
            {termsLoading ? (
              <div className="p-8 text-center text-[14px] text-[#64748B]">
                {t('identity:screens.IdentityCatalogsScreen.terms.loading')}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-[#E2E8F0] text-start">
                  <thead className="bg-[#F8FAFC] text-[12px] font-bold text-[#475569]">
                    <tr>
                      <th className="px-4 py-3.5 text-start">{t('identity:screens.IdentityCatalogsScreen.terms.columns.role')}</th>
                      <th className="px-4 py-3.5 text-start">{t('identity:screens.IdentityCatalogsScreen.terms.columns.version')}</th>
                      <th className="px-4 py-3.5 text-start">{t('identity:screens.IdentityCatalogsScreen.terms.columns.title')}</th>
                      <th className="px-4 py-3.5 text-start">{t('identity:screens.IdentityCatalogsScreen.terms.columns.status')}</th>
                      <th className="px-4 py-3.5 text-start">{t('identity:screens.IdentityCatalogsScreen.terms.columns.publishedAt')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] text-[14px]">
                    {terms.map((item) => (
                      <tr key={item.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-4 py-3.5 font-semibold text-[#0F172A]">
                          {t(`identity:statuses.role.${item.targetRole}`, { defaultValue: item.targetRole })}
                        </td>
                        <td dir="ltr" className="px-4 py-3.5 font-bold text-[#0F172A]">
                          {item.versionCode}
                        </td>
                        <td className="px-4 py-3.5 text-[#0F172A]">
                          {locale === 'ar' ? item.titleAr : item.titleEn}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`rounded-full px-3 py-1 text-[12px] font-bold ${
                              item.isActive ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#F1F5F9] text-[#64748B]'
                            }`}
                          >
                            {item.isActive
                              ? t('identity:screens.IdentityCatalogsScreen.terms.activeBadge')
                              : t('identity:screens.IdentityCatalogsScreen.terms.archivedBadge')}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-[13px] text-[#475569]">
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
    </div>
  );
}
