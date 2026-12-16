import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import type { OperationalStatus } from '../../../shared/admin/types.ts';

export function EntitiesCompliancePage() {
  const { t } = useTranslation('admin');
  const { entities, hasPermission, updateEntityStatus } = useAdminStore();
  const canManage = hasPermission('verification.entities.status_manage');

  const [reasonById, setReasonById] = useState<Record<string, string>>({});
  const [errorById, setErrorById] = useState<Record<string, string>>({});

  const applyStatus = (entityId: string, status: OperationalStatus) => {
    const reason = (reasonById[entityId] ?? '').trim();
    if (status !== 'ACTIVE' && !reason) {
      setErrorById((prev) => ({
        ...prev,
        [entityId]: t('entities.statusReasonPlaceholder'),
      }));
      return;
    }
    setErrorById((prev) => {
      const copy = { ...prev };
      delete copy[entityId];
      return copy;
    });
    updateEntityStatus(entityId, status, reason);
  };

  return (
    <div className="space-y-5">
      <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
        <h1 className="text-[20px] font-bold text-[#0F172A]">
          {t('entities.title')}
        </h1>
        <p className="mt-1 text-[13.5px] text-[#64748B]">
          {t('entities.subtitle')}
        </p>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {entities.map((ent) => {
          const badge =
            ent.operationalStatus === 'ACTIVE'
              ? 'bg-[#DCFCE7] text-[#16A34A]'
              : ent.operationalStatus === 'SUSPENDED'
                ? 'bg-[#FEF3C7] text-[#D97706]'
                : 'bg-[#FEE2E2] text-[#DC2626]';

          return (
            <article
              key={ent.id}
              className="space-y-3 rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rounded-md bg-[#EEF2FF] px-2 py-0.5 font-mono text-[11.5px] font-bold text-[#4338CA]">
                    {ent.entityKind}
                  </span>
                  <h2 className="mt-1.5 text-[16px] font-bold text-[#0F172A]">
                    {ent.title}
                  </h2>
                  <div className="font-mono text-[12px] text-[#64748B]">
                    {ent.identifier} • {ent.approvedAt}
                  </div>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${badge}`}
                >
                  {ent.operationalStatus}
                </span>
              </div>

              {ent.statusReason && (
                <div className="rounded-[10px] border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[12.5px] font-medium text-[#78350F]">
                  {ent.statusReason}
                </div>
              )}

              {canManage && (
                <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
                  <input
                    type="text"
                    value={reasonById[ent.id] ?? ''}
                    onChange={(e) =>
                      setReasonById((prev) => ({
                        ...prev,
                        [ent.id]: e.target.value,
                      }))
                    }
                    placeholder={t('entities.statusReasonPlaceholder')}
                    className="w-full rounded-[10px] border border-[#CBD5E1] px-3 py-2 text-[12.5px] outline-none focus:border-[#4338CA]"
                  />
                  {errorById[ent.id] && (
                    <div className="text-[12px] font-semibold text-[#DC2626]">
                      {errorById[ent.id]}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {ent.operationalStatus !== 'ACTIVE' && (
                      <button
                        type="button"
                        onClick={() => applyStatus(ent.id, 'ACTIVE')}
                        className="cursor-pointer rounded-[10px] bg-[#16A34A] px-3 py-1.5 text-[12.5px] font-bold text-[#FFFFFF]"
                      >
                        {t('entities.activateBtn')}
                      </button>
                    )}
                    {ent.operationalStatus === 'ACTIVE' && (
                      <button
                        type="button"
                        onClick={() => applyStatus(ent.id, 'SUSPENDED')}
                        className="cursor-pointer rounded-[10px] bg-[#D97706] px-3 py-1.5 text-[12.5px] font-bold text-[#FFFFFF]"
                      >
                        {t('entities.suspendBtn')}
                      </button>
                    )}
                    {ent.operationalStatus !== 'REVOKED' && (
                      <button
                        type="button"
                        onClick={() => applyStatus(ent.id, 'REVOKED')}
                        className="cursor-pointer rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-[12.5px] font-bold text-[#DC2626]"
                      >
                        {t('entities.revokeBtn')}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
