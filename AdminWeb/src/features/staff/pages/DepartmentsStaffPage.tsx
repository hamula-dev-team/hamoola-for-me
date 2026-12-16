import { KeyRound, Lock, Plus, ShieldCheck } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAdminStore } from '../../../shared/admin/adminStore.ts';
import type {
  AdminStaffMember,
  DepartmentCode,
  PermissionCode,
  RoleCode,
} from '../../../shared/admin/types.ts';

export function DepartmentsStaffPage() {
  const { t, i18n } = useTranslation('admin');
  const {
    departments,
    roles,
    permissions,
    staffList,
    hasPermission,
    createStaff,
    updateStaffStatus,
    updateStaffDepartmentAndAccess,
    resetStaffPassword,
  } = useAdminStore();

  const isAr = !i18n.language.startsWith('en');
  const canManage = hasPermission('administration.staff.manage');

  const [deptFilter, setDeptFilter] = useState<'ALL' | DepartmentCode>('ALL');
  const [notice, setNotice] = useState<string | null>(null);

  // Create Staff Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newNameAr, setNewNameAr] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newJobAr, setNewJobAr] = useState('');
  const [newDept, setNewDept] = useState<DepartmentCode>('VERIFICATION');
  const [newRoles, setNewRoles] = useState<RoleCode[]>(['VERIFICATION_OFFICER']);
  const [newDirectPerms, setNewDirectPerms] = useState<PermissionCode[]>([]);

  // Edit Access Modal State
  const [editTarget, setEditTarget] = useState<AdminStaffMember | null>(null);
  const [editDept, setEditDept] = useState<DepartmentCode>('VERIFICATION');
  const [editRoles, setEditRoles] = useState<RoleCode[]>([]);
  const [editDirectPerms, setEditDirectPerms] = useState<PermissionCode[]>([]);

  const filteredStaff = staffList.filter(
    (s) => deptFilter === 'ALL' || s.departmentCode === deptFilter,
  );

  const handleOpenEdit = (staff: AdminStaffMember) => {
    setEditTarget(staff);
    setEditDept(staff.departmentCode);
    setEditRoles(staff.roles);
    setEditDirectPerms(staff.directPermissions);
  };

  const handleCreateSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newNameAr.trim() || !newEmail.trim()) return;
    createStaff({
      fullNameAr: newNameAr,
      fullNameEn: newNameAr,
      jobTitleAr: newJobAr || 'موظف إدارة',
      jobTitleEn: newJobAr || 'Admin Staff',
      email: newEmail,
      departmentCode: newDept,
      roles: newRoles,
      directPermissions: newDirectPerms,
    });
    setShowCreateModal(false);
    setNewNameAr('');
    setNewEmail('');
    setNewJobAr('');
    setNewDirectPerms([]);
  };

  const handleSaveEdit = () => {
    if (!editTarget) return;
    updateStaffDepartmentAndAccess(
      editTarget.id,
      editDept,
      editRoles,
      editDirectPerms,
    );
    setEditTarget(null);
  };

  const toggleInList = <T extends string>(
    list: T[],
    item: T,
    setter: (next: T[]) => void,
  ) => {
    setter(
      list.includes(item) ? list.filter((x) => x !== item) : [...list, item],
    );
  };

  return (
    <div className="space-y-5">
      <section className="rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-[20px] font-bold text-[#0F172A]">
              {t('staff.title')}
            </h1>
            <p className="mt-1 text-[13.5px] text-[#64748B]">
              {t('staff.subtitle')}
            </p>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-[12px] bg-[#4338CA] px-4 py-2.5 text-[13.5px] font-bold text-[#FFFFFF] hover:opacity-95"
            >
              <Plus className="h-4 w-4" />
              <span>{t('staff.addStaffBtn')}</span>
            </button>
          )}
        </div>

        {/* Filter Bar by the 6 Approved Departments */}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setDeptFilter('ALL')}
            className={[
              'cursor-pointer rounded-[10px] border px-3 py-1.5 text-[12.5px] font-bold',
              deptFilter === 'ALL'
                ? 'border-[#4338CA] bg-[#4338CA] text-[#FFFFFF]'
                : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]',
            ].join(' ')}
          >
            {t('staff.allDepartments')} ({staffList.length})
          </button>
          {departments.map((dept) => {
            const count = staffList.filter(
              (s) => s.departmentCode === dept.code,
            ).length;
            const active = deptFilter === dept.code;
            return (
              <button
                key={dept.code}
                type="button"
                onClick={() => setDeptFilter(dept.code)}
                className={[
                  'cursor-pointer rounded-[10px] border px-3 py-1.5 text-[12.5px] font-bold',
                  active
                    ? 'border-[#4338CA] bg-[#4338CA] text-[#FFFFFF]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]',
                ].join(' ')}
              >
                {isAr ? dept.nameAr : dept.nameEn} ({count})
              </button>
            );
          })}
        </div>
      </section>

      {notice && (
        <div className="rounded-[12px] border border-[#BBF7D0] bg-[#DCFCE7] px-4 py-3 text-[13px] font-semibold text-[#16A34A]">
          {notice}
        </div>
      )}

      {/* Staff List */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {filteredStaff.map((staff) => {
          const dept = departments.find((d) => d.code === staff.departmentCode);
          const statusStyle =
            staff.employmentStatus === 'ACTIVE'
              ? 'bg-[#DCFCE7] text-[#16A34A]'
              : 'bg-[#FEE2E2] text-[#DC2626]';

          return (
            <article
              key={staff.id}
              className="flex flex-col justify-between rounded-[16px] border border-[#E2E8F0] bg-[#FFFFFF] p-5 shadow-xs"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[12px] font-bold text-[#4338CA]">
                        {staff.employeeCode}
                      </span>
                      {staff.isSystemProtected && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-bold text-[#D97706]">
                          <Lock className="h-3 w-3" />
                          {t('staff.protectedBadge')}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-1 text-[16px] font-bold text-[#0F172A]">
                      {isAr ? staff.fullNameAr : staff.fullNameEn}
                    </h2>
                    <div className="text-[12.5px] text-[#64748B]">
                      {isAr ? staff.jobTitleAr : staff.jobTitleEn} •{' '}
                      {isAr ? dept?.nameAr : dept?.nameEn}
                    </div>
                    <div
                      dir="ltr"
                      className="mt-0.5 text-start font-mono text-[12px] text-[#64748B]"
                    >
                      {staff.email}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11.5px] font-bold ${statusStyle}`}
                  >
                    {staff.employmentStatus}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {staff.roles.map((r) => (
                    <span
                      key={r}
                      className="rounded-md bg-[#EEF2FF] px-2 py-0.5 font-mono text-[11.5px] font-bold text-[#4338CA]"
                    >
                      {r}
                    </span>
                  ))}
                  {staff.directPermissions.map((p) => (
                    <span
                      key={p}
                      className="rounded-md bg-[#F1F5F9] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#0F172A]"
                    >
                      +{p}
                    </span>
                  ))}
                </div>
              </div>

              {canManage && (
                <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E2E8F0] pt-3">
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(staff)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-bold text-[#0F172A] hover:border-[#4338CA]"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-[#4338CA]" />
                    <span>{t('staff.editAccessBtn')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      resetStaffPassword(staff.id);
                      setNotice(t('staff.passwordResetDone'));
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#CBD5E1] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-bold text-[#0F172A] hover:border-[#4338CA]"
                  >
                    <KeyRound className="h-3.5 w-3.5 text-[#D97706]" />
                    <span>{t('staff.resetPassBtn')}</span>
                  </button>

                  {!staff.isSystemProtected && (
                    <button
                      type="button"
                      onClick={() =>
                        updateStaffStatus(
                          staff.id,
                          staff.employmentStatus === 'ACTIVE'
                            ? 'SUSPENDED'
                            : 'ACTIVE',
                          'تحديث الحالة الوظيفية من الإدارة العليا',
                        )
                      }
                      className="cursor-pointer rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-[12px] font-bold text-[#DC2626]"
                    >
                      {staff.employmentStatus === 'ACTIVE'
                        ? t('staff.suspendBtn')
                        : t('staff.activateBtn')}
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Create Staff Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="max-h-[90vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-[16px] bg-[#FFFFFF] p-5 shadow-xl"
          >
            <h3 className="text-[17px] font-bold text-[#0F172A]">
              {t('staff.createModalTitle')}
            </h3>
            <input
              required
              type="text"
              value={newNameAr}
              onChange={(e) => setNewNameAr(e.target.value)}
              placeholder={t('staff.fullNameLabel')}
              className="w-full rounded-[10px] border border-[#CBD5E1] px-3 py-2.5 text-[13.5px] outline-none focus:border-[#4338CA]"
            />
            <input
              required
              type="email"
              dir="ltr"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder={t('staff.emailLabel')}
              className="w-full rounded-[10px] border border-[#CBD5E1] px-3 py-2.5 text-[13.5px] outline-none focus:border-[#4338CA]"
            />
            <input
              type="text"
              value={newJobAr}
              onChange={(e) => setNewJobAr(e.target.value)}
              placeholder={t('staff.jobTitleLabel')}
              className="w-full rounded-[10px] border border-[#CBD5E1] px-3 py-2.5 text-[13.5px] outline-none focus:border-[#4338CA]"
            />
            <div>
              <label className="mb-1 block text-[12px] font-bold text-[#64748B]">
                {t('staff.departmentLabel')}
              </label>
              <select
                value={newDept}
                onChange={(e) => setNewDept(e.target.value as DepartmentCode)}
                className="w-full rounded-[10px] border border-[#CBD5E1] px-3 py-2 text-[13.5px]"
              >
                {departments.map((d) => (
                  <option key={d.code} value={d.code}>
                    {isAr ? d.nameAr : d.nameEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-[#64748B]">
                {t('staff.rolesLabel')}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {roles.map((r) => (
                  <button
                    key={r.code}
                    type="button"
                    onClick={() => toggleInList(newRoles, r.code, setNewRoles)}
                    className={[
                      'cursor-pointer rounded-lg border px-2.5 py-1 text-[11.5px] font-bold',
                      newRoles.includes(r.code)
                        ? 'border-[#4338CA] bg-[#4338CA] text-[#FFFFFF]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]',
                    ].join(' ')}
                  >
                    {isAr ? r.nameAr : r.nameEn}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-[#64748B]">
                {t('staff.directPermsLabel')}
              </label>
              <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-[#E2E8F0] p-2">
                {permissions.map((p) => (
                  <button
                    key={p.code}
                    type="button"
                    onClick={() =>
                      toggleInList(newDirectPerms, p.code, setNewDirectPerms)
                    }
                    className={[
                      'cursor-pointer rounded-md border px-2 py-1 font-mono text-[11px] font-semibold',
                      newDirectPerms.includes(p.code)
                        ? 'border-[#4338CA] bg-[#EEF2FF] text-[#4338CA]'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#64748B]',
                    ].join(' ')}
                  >
                    {p.code}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[11.5px] text-[#64748B]">
              {t('staff.autoImpliedNote')}
            </p>
            <div className="flex gap-2 pt-2">
              <button
                type="submit"
                className="flex-1 cursor-pointer rounded-[10px] bg-[#4338CA] py-2.5 text-[13.5px] font-bold text-[#FFFFFF]"
              >
                {t('staff.saveBtn')}
              </button>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="cursor-pointer rounded-[10px] border border-[#CBD5E1] px-4 py-2.5 text-[13.5px] font-bold text-[#0F172A]"
              >
                {t('queue.cancel')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Department & Access Modal */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-[16px] bg-[#FFFFFF] p-5 shadow-xl">
            <h3 className="text-[17px] font-bold text-[#0F172A]">
              {t('staff.editAccessBtn')} — {editTarget.employeeCode}
            </h3>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-[#64748B]">
                {t('staff.departmentLabel')}
              </label>
              <select
                disabled={editTarget.isSystemProtected}
                value={editDept}
                onChange={(e) => setEditDept(e.target.value as DepartmentCode)}
                className="w-full rounded-[10px] border border-[#CBD5E1] px-3 py-2 text-[13.5px]"
              >
                {departments.map((d) => (
                  <option key={d.code} value={d.code}>
                    {isAr ? d.nameAr : d.nameEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-[#64748B]">
                {t('staff.rolesLabel')}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {roles.map((r) => (
                  <button
                    key={r.code}
                    type="button"
                    onClick={() => toggleInList(editRoles, r.code, setEditRoles)}
                    className={[
                      'cursor-pointer rounded-lg border px-2.5 py-1 text-[11.5px] font-bold',
                      editRoles.includes(r.code)
                        ? 'border-[#4338CA] bg-[#4338CA] text-[#FFFFFF]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]',
                    ].join(' ')}
                  >
                    {isAr ? r.nameAr : r.nameEn}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-bold text-[#64748B]">
                {t('staff.directPermsLabel')}
              </label>
              <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-lg border border-[#E2E8F0] p-2">
                {permissions.map((p) => (
                  <button
                    key={p.code}
                    type="button"
                    onClick={() =>
                      toggleInList(editDirectPerms, p.code, setEditDirectPerms)
                    }
                    className={[
                      'cursor-pointer rounded-md border px-2 py-1 font-mono text-[11px] font-semibold',
                      editDirectPerms.includes(p.code)
                        ? 'border-[#4338CA] bg-[#EEF2FF] text-[#4338CA]'
                        : 'border-[#E2E8F0] bg-[#FFFFFF] text-[#64748B]',
                    ].join(' ')}
                  >
                    {p.code}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[11.5px] text-[#64748B]">
              {t('staff.autoImpliedNote')}
            </p>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={handleSaveEdit}
                className="flex-1 cursor-pointer rounded-[10px] bg-[#4338CA] py-2.5 text-[13.5px] font-bold text-[#FFFFFF]"
              >
                {t('staff.saveBtn')}
              </button>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="cursor-pointer rounded-[10px] border border-[#CBD5E1] px-4 py-2.5 text-[13.5px] font-bold text-[#0F172A]"
              >
                {t('queue.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
