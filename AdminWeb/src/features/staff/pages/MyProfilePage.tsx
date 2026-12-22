import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import { AppIcon } from '../../../shared/components/icons/AppIcon.tsx';
import { formatShortPersonName } from '../../../shared/utils/personName.ts';
import {
  type StaffDepartmentCatalogDto,
  type StaffPermissionCatalogDto,
  fetchDepartmentsCatalogApi,
  fetchPermissionsCatalogApi,
} from '../api/staffApi.ts';

/**
 * Self-service read-only profile page (/profile) accessible to any signed-in employee,
 * displaying their real staff identity, department, status, and active capabilities.
 */
export function MyProfilePage() {
  const { t, i18n } = useTranslation('admin');
  const { accessToken, currentStaff, effectivePermissions } = useAdminStore();
  const isAr = !i18n.language.startsWith('en');

  const [departments, setDepartments] = useState<StaffDepartmentCatalogDto[]>([]);
  const [permissions, setPermissions] = useState<StaffPermissionCatalogDto[]>([]);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    void Promise.all([
      fetchDepartmentsCatalogApi(accessToken, i18n.language),
      fetchPermissionsCatalogApi(accessToken, i18n.language),
    ]).then(([deptsRes, permsRes]) => {
      if (!active) return;
      if (deptsRes.ok && deptsRes.data) setDepartments(deptsRes.data);
      if (permsRes.ok && permsRes.data) setPermissions(permsRes.data.permissions);
    });
    return () => {
      active = false;
    };
  }, [accessToken, i18n.language]);

  const dept = departments.find((d) => d.code === currentStaff.departmentCode);
  const effectiveCodeSet = new Set(effectivePermissions.map((e) => e.code));
  const effectivePermDetails = permissions.filter((p) =>
    effectiveCodeSet.has(p.code),
  );
  const shortName = formatShortPersonName(
    isAr ? currentStaff.fullNameAr : currentStaff.fullNameEn,
  );

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="mx-auto max-w-[920px] space-y-5">
      <header className="border-b border-[#E2E8F0] pb-4">
        <p className="text-[12px] font-semibold text-[#64748B]">
          {t('myProfile.breadcrumb')}
        </p>
        <h1 className="mt-1 text-[24px] font-bold text-[#0F172A]">
          {shortName}
        </h1>
      </header>

      <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-6">
        <h2 className="mb-4 text-[16px] font-bold text-[#0F172A]">
          {t('myProfile.identityTitle')}
        </h2>

        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <dt className="text-[12px] font-semibold text-[#64748B]">
              {t('myProfile.fields.employeeCode')}
            </dt>
            <dd dir="ltr" className="mt-1 text-start font-mono text-[14px] font-bold text-[#0F172A] tabular-nums">
              {currentStaff.employeeCode}
            </dd>
          </div>

          <div className="rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <dt className="text-[12px] font-semibold text-[#64748B]">
              {t('myProfile.fields.email')}
            </dt>
            <dd dir="ltr" className="mt-1 truncate text-start text-[13.5px] font-semibold text-[#0F172A]">
              {currentStaff.email || '—'}
            </dd>
          </div>

          <div className="rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <dt className="text-[12px] font-semibold text-[#64748B]">
              {t('myProfile.fields.department')}
            </dt>
            <dd className="mt-1 text-[14px] font-bold text-[#0F172A]">
              {dept ? (isAr ? dept.nameAr : dept.nameEn) : currentStaff.departmentCode}
            </dd>
          </div>

          <div className="rounded-[12px] border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
            <dt className="text-[12px] font-semibold text-[#64748B]">
              {t('myProfile.fields.status')}
            </dt>
            <dd className="mt-1">
              <span className="inline-block rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[12px] font-bold text-[#15803D]">
                {t(`staff.statuses.${currentStaff.employmentStatus}`)}
              </span>
            </dd>
          </div>
        </dl>
      </section>

      <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-6">
        <h2 className="mb-3 text-[16px] font-bold text-[#0F172A]">
          {t('myProfile.capabilitiesTitle')}
        </h2>

        {effectivePermDetails.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {effectivePermDetails.map((perm) => (
              <span
                key={perm.code}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[12.5px] font-semibold text-[#0F172A]"
              >
                <AppIcon name="checkCircle" size="xs" className="text-[#16A34A]" />
                <span>{isAr ? perm.nameAr : perm.nameEn}</span>
              </span>
            ))}
          </div>
        ) : (
          <p className="text-[13px] text-[#64748B]">—</p>
        )}
      </section>
    </div>
  );
}
