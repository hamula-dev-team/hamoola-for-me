import { Building2, ExternalLink, Search, User } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import {
  ApprovedDocumentsGrid,
  ExpiryDateCell,
  ExpiryRadarBar,
  InfoField,
  OpenUpdateRequestBanner,
  OperationalStatusBadge,
  ProfileHeaderShell,
} from '../components/ProfileComplianceWidgets.tsx';
import {
  type ExpiryFilter,
  formatProfileValue,
  worstExpiryHealth,
} from '../domain/complianceExpiry.ts';

type ShipperTypeFilter = 'ALL' | 'INDIVIDUAL' | 'BUSINESS';
type DetailTab = 'DETAILS' | 'DOCUMENTS' | 'HISTORY';

export function ShippersDirectoryPage() {
  const { t, i18n } = useTranslation('admin');
  const { shipperId } = useParams<{ shipperId?: string }>();
  const navigate = useNavigate();
  const { shippers, identities, companies, requests } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');

  const [typeFilter, setTypeFilter] = useState<ShipperTypeFilter>('ALL');
  const [expiryFilter, setExpiryFilter] = useState<ExpiryFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<DetailTab>('DETAILS');

  if (shipperId) {
    const shipper = shippers.find((s) => s.id === shipperId);
    const identity = shipper
      ? identities.find((i) => i.id === shipper.identityId)
      : undefined;
    const company =
      shipper && shipper.companyId
        ? companies.find((c) => c.id === shipper.companyId)
        : undefined;

    if (!shipper || !identity) {
      return (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center"
        >
          <p className="text-[14px] font-bold text-[#64748B]">
            {t('profiles.common.notFound')}
          </p>
          <Link
            to="/shippers"
            className="mt-4 inline-block rounded-[10px] bg-[#4338CA] px-4 py-2 text-[13px] font-bold text-[#FFFFFF]"
          >
            {t('profiles.shippers.backToList')}
          </Link>
        </div>
      );
    }

    const displayTitle =
      shipper.shipperType === 'BUSINESS' && company
        ? company.enterpriseName
        : identity.fullNameAr;

    const allVerifiedDocs = [
      ...(company ? company.documents : []),
      ...identity.documents,
    ];

    const upgradeReq = requests.find(
      (r) =>
        r.userId === shipper.userId &&
        r.requestType === 'COMPANY' &&
        r.subRoleLabel === 'BUSINESS_SHIPPER',
    );

    return (
      <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-4">
        <OpenUpdateRequestBanner userId={shipper.userId} isAr={isAr} />

        <ProfileHeaderShell
          kind="SHIPPER"
          profileId={shipper.id}
          backTo="/shippers"
          backLabel={t('profiles.shippers.backToList')}
          title={displayTitle}
          subtitle={`${identity.fullNameAr} • ${identity.phone}`}
          roleBadge={formatProfileValue(shipper.shipperType, isAr)}
          operationalStatus={shipper.operationalStatus}
          statusReason={shipper.statusReason}
          approvedAt={shipper.approvedAt}
          approvedByStaffCode={shipper.approvedByStaffCode}
        />

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 rounded-[14px] border border-[#E2E8F0] bg-[#FFFFFF] p-2 shadow-xs">
          {(
            [
              ['DETAILS', t('profiles.shippers.tabs.details')],
              ['DOCUMENTS', t('profiles.shippers.tabs.documents')],
              ['HISTORY', t('profiles.shippers.tabs.history')],
            ] as Array<[DetailTab, string]>
          ).map(([tabKey, tabLabel]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => setActiveTab(tabKey)}
              className={`cursor-pointer rounded-[10px] px-4 py-2 text-[13px] font-bold transition-colors ${
                activeTab === tabKey
                  ? 'bg-[#4338CA] text-[#FFFFFF]'
                  : 'text-[#475569] hover:bg-[#F8FAFC]'
              }`}
            >
              {tabLabel}
            </button>
          ))}
        </div>

        {activeTab === 'DETAILS' && (
          <div className="space-y-4">
            {shipper.shipperType === 'BUSINESS' && company && (
              <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
                <div className="mb-4 flex items-center gap-2 border-b border-[#F1F5F9] pb-3">
                  <Building2 className="h-4.5 w-4.5 text-[#4338CA]" />
                  <h2 className="text-[15px] font-bold text-[#0F172A]">
                    {t('profiles.shippers.companyCardTitle')}
                  </h2>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <InfoField
                    label={t('profiles.fields.enterpriseName')}
                    value={company.enterpriseName}
                  />
                  <InfoField
                    label={t('profiles.fields.crNumber')}
                    value={company.commercialRegistrationNumber}
                    ltr
                  />
                  <InfoField
                    label={t('profiles.fields.crExpiry')}
                    value={
                      <ExpiryDateCell date={company.crExpiryDate} isAr={isAr} />
                    }
                  />
                </div>
              </section>
            )}

            <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
              <div className="mb-4 flex items-center gap-2 border-b border-[#F1F5F9] pb-3">
                <User className="h-4.5 w-4.5 text-[#4338CA]" />
                <h2 className="text-[15px] font-bold text-[#0F172A]">
                  {shipper.shipperType === 'BUSINESS'
                    ? t('profiles.shippers.repIdentityTitle')
                    : t('profiles.shippers.personalIdentityTitle')}
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <InfoField
                  label={t('profiles.fields.fullName')}
                  value={identity.fullNameAr}
                />
                <InfoField
                  label={t('profiles.fields.phone')}
                  value={identity.phone}
                  ltr
                />
                <InfoField
                  label={t('profiles.fields.nationality')}
                  value={formatProfileValue(identity.nationalityCode, isAr)}
                />
                <InfoField
                  label={t('profiles.fields.idNumber')}
                  value={identity.idNumber}
                  ltr
                />
                <InfoField
                  label={t('profiles.fields.issuingAuthority')}
                  value={identity.idIssuingAuthority}
                />
                <InfoField
                  label={t('profiles.fields.idIssueDate')}
                  value={identity.idIssueDate}
                  ltr
                />
                <InfoField
                  label={t('profiles.fields.idExpiryDate')}
                  value={
                    <ExpiryDateCell date={identity.idExpiryDate} isAr={isAr} />
                  }
                />
                <InfoField
                  label={t('profiles.fields.birthInfo')}
                  value={`${identity.placeOfBirth} • ${identity.dateOfBirth}`}
                />
              </div>
            </section>
          </div>
        )}

        {activeTab === 'DOCUMENTS' && (
          <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
            <h2 className="mb-4 text-[15px] font-bold text-[#0F172A]">
              {t('profiles.common.verifiedDocumentsTitle')}
            </h2>
            <ApprovedDocumentsGrid
              documents={allVerifiedDocs}
              approvedAt={shipper.approvedAt}
              approvedByStaffCode={shipper.approvedByStaffCode}
              isAr={isAr}
            />
          </section>
        )}

        {activeTab === 'HISTORY' && (
          <section className="space-y-3 rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
            <h2 className="text-[15px] font-bold text-[#0F172A]">
              {t('profiles.shippers.tabs.history')}
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <InfoField
                label={t('profiles.fields.shipperAccountKind')}
                value={formatProfileValue(shipper.shipperType, isAr)}
              />
              <InfoField
                label={t('profiles.fields.sourceRequestId')}
                value={identity.sourceRequestId}
                ltr
              />
              <InfoField
                label={t('profiles.fields.upgradeRecord')}
                value={
                  shipper.shipperType === 'BUSINESS' && company ? (
                    <span dir="ltr">{company.sourceRequestId}</span>
                  ) : upgradeReq ? (
                    <Link
                      to={`/verification-queue/${shipper.userId}`}
                      className="inline-flex items-center gap-1 text-[#4338CA] hover:underline"
                    >
                      <span>{t('profiles.shippers.pendingUpgradeLink')}</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  ) : (
                    t('profiles.common.none')
                  )
                }
              />
            </div>
          </section>
        )}
      </div>
    );
  }

  // Directory List View (/shippers)
  const enriched = shippers
    .map((s) => {
      const identity = identities.find((i) => i.id === s.identityId);
      const company = s.companyId
        ? companies.find((c) => c.id === s.companyId)
        : undefined;
      const health = worstExpiryHealth([
        identity?.idExpiryDate,
        company?.crExpiryDate,
      ]);
      const displayTitle =
        s.shipperType === 'BUSINESS' && company
          ? company.enterpriseName
          : identity?.fullNameAr ?? s.userId;
      const docCode =
        s.shipperType === 'BUSINESS' && company
          ? company.commercialRegistrationNumber
          : identity?.idNumber ?? '—';
      const primaryExpiry =
        s.shipperType === 'BUSINESS' && company
          ? company.crExpiryDate
          : identity?.idExpiryDate;

      return {
        shipper: s,
        identity,
        company,
        health,
        displayTitle,
        docCode,
        primaryExpiry,
      };
    })
    .filter((row) => typeFilter === 'ALL' || row.shipper.shipperType === typeFilter);

  const filtered = enriched.filter((row) => {
    if (expiryFilter !== 'ALL' && row.health !== expiryFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      row.displayTitle.toLowerCase().includes(q) ||
      (row.identity?.fullNameAr ?? '').toLowerCase().includes(q) ||
      (row.identity?.phone ?? '').toLowerCase().includes(q) ||
      row.docCode.toLowerCase().includes(q)
    );
  });

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-[#0F172A]">
            {t('profiles.shippers.title')}
          </h1>
          <p className="mt-0.5 text-[13px] text-[#64748B]">
            {t('profiles.shippers.subtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['ALL', 'INDIVIDUAL', 'BUSINESS'] as ShipperTypeFilter[]).map(
            (key) => (
              <button
                key={key}
                type="button"
                onClick={() => setTypeFilter(key)}
                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition-colors ${
                  typeFilter === key
                    ? 'bg-[#4338CA] text-[#FFFFFF]'
                    : 'border border-[#E2E8F0] bg-[#FFFFFF] text-[#475569] hover:bg-[#F8FAFC]'
                }`}
              >
                {key === 'ALL'
                  ? t('queue.tabs.ALL')
                  : formatProfileValue(key, isAr)}
              </button>
            ),
          )}
        </div>
      </header>

      <ExpiryRadarBar
        itemsHealth={enriched.map((e) => e.health)}
        activeFilter={expiryFilter}
        onChangeFilter={setExpiryFilter}
        isAr={isAr}
      />

      <section className="space-y-4 rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
        <div className="relative max-w-[380px]">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('profiles.shippers.searchPlaceholder')}
            className="w-full rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] py-2 pe-3 ps-9 text-[13px] text-[#0F172A] outline-none focus:border-[#4338CA]"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-start text-[13px]">
            <thead>
              <tr className="border-b border-[#E2E8F0] text-[12px] text-[#64748B]">
                <th className="py-3 pe-3 text-start font-bold">
                  {t('profiles.shippers.colName')}
                </th>
                <th className="py-3 pe-3 text-start font-bold">
                  {t('profiles.shippers.colType')}
                </th>
                <th className="py-3 pe-3 text-start font-bold">
                  {t('profiles.shippers.colIdentifier')}
                </th>
                <th className="py-3 pe-3 text-start font-bold">
                  {t('profiles.common.expiryCol')}
                </th>
                <th className="py-3 pe-3 text-start font-bold">
                  {t('queue.statusCol')}
                </th>
                <th className="py-3 text-end font-bold">
                  {t('queue.actionCol')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filtered.map((row) => (
                <tr
                  key={row.shipper.id}
                  onClick={() => navigate(`/shippers/${row.shipper.id}`)}
                  className="cursor-pointer transition-colors hover:bg-[#F8FAFC]"
                >
                  <td className="py-3.5 pe-3">
                    <div className="font-bold text-[#0F172A]">
                      {row.displayTitle}
                    </div>
                    <div className="text-[12px] text-[#64748B]">
                      {row.shipper.shipperType === 'BUSINESS'
                        ? `${row.identity?.fullNameAr ?? ''} • `
                        : ''}
                      <span dir="ltr" className="tabular-nums">
                        {row.identity?.phone ?? ''}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 pe-3">
                    <span className="inline-block rounded-full bg-[#EEF2FF] px-2.5 py-0.5 text-[11.5px] font-bold text-[#4338CA]">
                      {formatProfileValue(row.shipper.shipperType, isAr)}
                    </span>
                  </td>
                  <td dir="ltr" className="py-3.5 pe-3 font-semibold text-[#0F172A] tabular-nums">
                    {row.docCode}
                  </td>
                  <td className="py-3.5 pe-3">
                    <ExpiryDateCell date={row.primaryExpiry} isAr={isAr} />
                  </td>
                  <td className="py-3.5 pe-3">
                    <OperationalStatusBadge
                      status={row.shipper.operationalStatus}
                      isAr={isAr}
                    />
                  </td>
                  <td className="py-3.5 text-end">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/shippers/${row.shipper.id}`);
                      }}
                      className="cursor-pointer rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-1.5 text-[12px] font-bold text-[#4338CA] hover:bg-[#EEF2FF]"
                    >
                      {t('profiles.common.openProfileBtn')}
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-[13px] font-medium text-[#94A3B8]"
                  >
                    {t('profiles.common.emptyList')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
