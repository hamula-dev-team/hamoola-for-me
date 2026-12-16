import { Check, Lock } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';

export function RolesMatrixPage() {
  const { t, i18n } = useTranslation('admin');
  const { roles, permissions, dependencies } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');

  return (
    <div className="space-y-5">
      <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
        <h1 className="text-[20px] font-bold text-[#0F172A]">
          {t('roles.title')}
        </h1>
        <p className="mt-1 text-[13.5px] text-[#64748B]">
          {t('roles.subtitle')}
        </p>
      </section>

      {/* Role Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {roles.map((role) => (
          <article
            key={role.code}
            className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-4 shadow-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[15.5px] font-bold text-[#0F172A]">
                  {isAr ? role.nameAr : role.nameEn}
                </h2>
                <div className="font-mono text-[11.5px] font-semibold text-[#4338CA]">
                  {role.code}
                </div>
              </div>
              {role.isSystem && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[11px] font-bold text-[#64748B]">
                  <Lock className="h-3 w-3" />
                  {t('roles.systemBadge')}
                </span>
              )}
            </div>
            <p className="mt-2 text-[12.5px] text-[#64748B]">
              {isAr ? role.descriptionAr : role.descriptionEn}
            </p>
            <div className="mt-3 flex flex-wrap gap-1">
              {role.permissions.map((p) => (
                <span
                  key={p}
                  className="rounded-md bg-[#EEF2FF] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#4338CA]"
                >
                  {p}
                </span>
              ))}
            </div>
          </article>
        ))}
      </div>

      {/* Role x Permission Matrix Table */}
      <section className="overflow-x-auto rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
        <h2 className="mb-3 text-[16px] font-bold text-[#0F172A]">
          {t('roles.matrixTitle')}
        </h2>
        <table className="w-full min-w-[780px] border-collapse text-start text-[12.5px]">
          <thead>
            <tr className="border-b border-[#E2E8F0] text-[#64748B]">
              <th className="py-2.5 pe-3 text-start font-bold">Permission</th>
              {roles.map((r) => (
                <th
                  key={r.code}
                  className="px-2 py-2.5 text-center font-mono text-[11px] font-bold"
                >
                  {r.code}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {permissions.map((perm) => (
              <tr key={perm.code} className="border-b border-[#F1F5F9]">
                <td className="py-2.5 pe-3">
                  <div className="font-bold text-[#0F172A]">
                    {isAr ? perm.nameAr : perm.nameEn}
                  </div>
                  <div className="font-mono text-[11px] text-[#64748B]">
                    {perm.code} • {perm.departmentCode}
                  </div>
                </td>
                {roles.map((role) => {
                  const has = role.permissions.includes(perm.code);
                  return (
                    <td key={role.code} className="px-2 py-2.5 text-center">
                      {has ? (
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#DCFCE7] text-[#16A34A]">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      ) : (
                        <span className="text-[#CBD5E1]">—</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Cross-Department AUTO_IMPLIED Dependencies */}
      <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
        <h2 className="mb-3 text-[16px] font-bold text-[#0F172A]">
          {t('roles.depsTitle')}
        </h2>
        <div className="space-y-2">
          {dependencies.map((dep) => (
            <div
              key={`${dep.permissionCode}-${dep.requiredPermissionCode}`}
              className="rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-[12.5px]"
            >
              <div className="font-mono font-bold text-[#0F172A]">
                {dep.permissionCode}{' '}
                <span className="text-[#4338CA]">REQUIRES</span>{' '}
                {dep.requiredPermissionCode}
              </div>
              <div className="mt-1 text-[#64748B]">
                {isAr ? dep.rationaleAr : dep.rationaleEn}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
