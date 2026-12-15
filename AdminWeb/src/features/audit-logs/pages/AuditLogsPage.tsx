import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';

export function AuditLogsPage() {
  const { t } = useTranslation('admin');
  const { auditLogs } = useAdminStore();
  const [actionFilter, setActionFilter] = useState<string>('ALL');

  const actions = Array.from(new Set(auditLogs.map((l) => l.actionCode)));
  const visible = auditLogs.filter(
    (l) => actionFilter === 'ALL' || l.actionCode === actionFilter,
  );

  return (
    <div className="space-y-5">
      <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[20px] font-bold text-[#0F172A]">
              {t('audit.title')}
            </h1>
            <p className="mt-1 text-[13.5px] text-[#64748B]">
              {t('audit.subtitle')}
            </p>
          </div>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-2 text-[13px] font-semibold"
          >
            <option value="ALL">{t('audit.filterAll')}</option>
            {actions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section className="overflow-x-auto rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
        <table className="w-full min-w-[740px] border-collapse text-start text-[12.5px]">
          <thead>
            <tr className="border-b border-[#E2E8F0] text-[#64748B]">
              <th className="py-2.5 pe-3 text-start font-bold">
                {t('audit.actorCol')}
              </th>
              <th className="py-2.5 pe-3 text-start font-bold">
                {t('audit.actionCol')}
              </th>
              <th className="py-2.5 pe-3 text-start font-bold">
                {t('audit.permissionCol')}
              </th>
              <th className="py-2.5 pe-3 text-start font-bold">
                {t('audit.targetCol')}
              </th>
              <th className="py-2.5 pe-3 text-start font-bold">
                {t('audit.reasonCol')}
              </th>
              <th className="py-2.5 text-start font-bold">
                {t('audit.timeCol')}
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((log) => (
              <tr key={log.id} className="border-b border-[#F1F5F9]">
                <td className="py-2.5 pe-3 font-semibold text-[#0F172A]">
                  {log.actorNameAr}{' '}
                  <span className="font-mono text-[11px] text-[#64748B]">
                    ({log.actorEmployeeCode})
                  </span>
                </td>
                <td className="py-2.5 pe-3">
                  <span className="rounded-md bg-[#EEF2FF] px-2 py-0.5 font-mono text-[11px] font-bold text-[#4338CA]">
                    {log.actionCode}
                  </span>
                </td>
                <td className="py-2.5 pe-3 font-mono text-[11.5px] text-[#64748B]">
                  {log.permissionUsed ?? '—'}
                </td>
                <td className="py-2.5 pe-3 font-mono text-[11.5px] text-[#0F172A]">
                  {log.targetSchema}.{log.targetTable}
                </td>
                <td className="py-2.5 pe-3 text-[#64748B]">
                  {log.reason ?? '—'}
                </td>
                <td
                  dir="ltr"
                  className="py-2.5 font-mono text-[11.5px] text-[#64748B]"
                >
                  {log.createdAt}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
