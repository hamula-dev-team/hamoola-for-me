import React, { useCallback, useEffect, useState } from 'react';
import {
  Users,
  Search,
  RefreshCw,
  AlertCircle,
  Ban,
  ShieldAlert,
  RotateCcw,
  CheckCircle2,
  Phone,
  Building2,
} from 'lucide-react';
import {
  platformUsersService,
  type PlatformUserDirectoryItem,
} from '../services/platformUsersService';
import { Badge } from '../../../shared/components/ui/Badge';
import { Button } from '../../../shared/components/ui/Button';
import { Modal } from '../../../shared/components/ui/Modal';
import { formatDateTime } from '../../../shared/utils/dateUtils';

const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  TransportOffice: 'مكتب نقل',
  TransportCompany: 'شركة نقل',
  CompanyMerchant: 'منشأة تجارية',
  Merchant: 'تاجر',
  Driver: 'سائق',
  Customer: 'عميل',
};

type ActionKind = 'suspend' | 'disable' | 'reactivate';

export const PlatformUsersPage: React.FC = () => {
  const [users, setUsers] = useState<PlatformUserDirectoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [accountTypeFilter, setAccountTypeFilter] = useState('all');
  const [accountStatusFilter, setAccountStatusFilter] = useState('all');

  const [pendingAction, setPendingAction] = useState<{
    user: PlatformUserDirectoryItem;
    kind: ActionKind;
  } | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const list = await platformUsersService.listUsers({
        accountType: accountTypeFilter,
        accountStatus: accountStatusFilter,
        search: searchQuery,
      });
      setUsers(list);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر جلب حسابات المستخدمين.');
    } finally {
      setIsLoading(false);
    }
  }, [accountTypeFilter, accountStatusFilter, searchQuery]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleConfirmAction = async () => {
    if (!pendingAction) return;
    const reasonText =
      actionReason.trim() ||
      (pendingAction.kind === 'reactivate' ? 'إعادة تفعيل من الإدارة' : '');
    if (!reasonText) {
      setErrorMessage('يرجى إدخال سبب الإجراء الإداري.');
      return;
    }

    setIsSubmittingAction(true);
    setErrorMessage(null);
    try {
      if (pendingAction.kind === 'suspend') {
        await platformUsersService.suspendUser(pendingAction.user.userId, reasonText);
        setSuccessMessage(`تم تعليق حساب ${pendingAction.user.fullName || pendingAction.user.phoneNumber}.`);
      } else if (pendingAction.kind === 'disable') {
        await platformUsersService.disableUser(pendingAction.user.userId, reasonText);
        setSuccessMessage(`تم تعطيل حساب ${pendingAction.user.fullName || pendingAction.user.phoneNumber}.`);
      } else {
        await platformUsersService.reactivateUser(pendingAction.user.userId, reasonText);
        setSuccessMessage(`تم إعادة تفعيل حساب ${pendingAction.user.fullName || pendingAction.user.phoneNumber}.`);
      }
      setPendingAction(null);
      setActionReason('');
      await loadUsers();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر تنفيذ الإجراء الإداري.');
    } finally {
      setIsSubmittingAction(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              حسابات المنصة والكيانات
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              متابعة حسابات مكاتب النقل والشركات والمنشآت التجارية والسائقين وحوكمة حالتها
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={loadUsers}
          isLoading={isLoading}
          icon={<RefreshCw className="w-4 h-4" />}
        >
          تحديث القائمة
        </Button>
      </div>

      {successMessage && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">
            {successMessage}
          </p>
        </div>
      )}

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          <p className="text-xs font-semibold text-rose-700 dark:text-rose-300">{errorMessage}</p>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث بالاسم أو رقم الهاتف..."
            className="w-full h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 pr-9 pl-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/30"
          />
        </div>

        <select
          value={accountTypeFilter}
          onChange={(e) => setAccountTypeFilter(e.target.value)}
          className="h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs text-slate-900 dark:text-white"
        >
          <option value="all">كل أنواع الحسابات</option>
          <option value="TransportOffice">مكتب نقل</option>
          <option value="TransportCompany">شركة نقل</option>
          <option value="CompanyMerchant">منشأة تجارية</option>
          <option value="Merchant">تاجر</option>
          <option value="Driver">سائق</option>
          <option value="Customer">عميل</option>
        </select>

        <select
          value={accountStatusFilter}
          onChange={(e) => setAccountStatusFilter(e.target.value)}
          className="h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs text-slate-900 dark:text-white"
        >
          <option value="all">كل حالات الحساب</option>
          <option value="Active">نشط (Active)</option>
          <option value="Suspended">معلق (Suspended)</option>
          <option value="Disabled">معطل (Disabled)</option>
        </select>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-xs font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3.5">الحساب والمنشأة</th>
                <th className="px-4 py-3.5">الهاتف</th>
                <th className="px-4 py-3.5">النوع</th>
                <th className="px-4 py-3.5">التوثيق</th>
                <th className="px-4 py-3.5">حالة الحساب</th>
                <th className="px-4 py-3.5">تاريخ التسجيل</th>
                <th className="px-4 py-3.5">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
              {isLoading && users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    جاري تحميل حسابات المنصة...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <Users className="w-7 h-7 mx-auto mb-2 opacity-40" />
                    لا توجد حسابات مطابقة للبحث الحالي
                  </td>
                </tr>
              ) : (
                users.map((item) => (
                  <tr
                    key={item.userId}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-slate-900 dark:text-white">
                        {item.fullName || 'غير مسمى'}
                      </p>
                      <p className="text-[11px] font-mono text-slate-400">
                        {item.userId.slice(0, 8)}...
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-mono" dir="ltr">
                      <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        {item.phoneNumber}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant="neutral" size="sm">
                        {ACCOUNT_TYPE_LABELS[item.accountType || ''] || item.accountType || '—'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col gap-1">
                        <Badge
                          variant={
                            item.verificationStatus === 'Approved'
                              ? 'success'
                              : item.verificationStatus === 'Rejected'
                              ? 'error'
                              : item.verificationStatus === 'Submitted' ||
                                item.verificationStatus === 'UnderReview'
                              ? 'amber'
                              : 'neutral'
                          }
                          size="sm"
                        >
                          {item.verificationStatus || 'غير موثق'}
                        </Badge>
                        {item.verificationDeferredAtUtc && item.verificationStatus !== 'Approved' && (
                          <span className="text-[10px] text-amber-600 font-semibold">
                            تخطي مؤقت للتوثيق
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge
                        variant={
                          item.accountStatus === 'Active' && item.isEnabled
                            ? 'success'
                            : item.accountStatus === 'Suspended'
                            ? 'amber'
                            : 'error'
                        }
                        size="sm"
                        dot
                      >
                        {item.accountStatus}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-slate-500">
                      {formatDateTime(item.createdAtUtc)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        {item.accountStatus === 'Active' && item.isEnabled ? (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setActionReason('');
                                setPendingAction({ user: item, kind: 'suspend' });
                              }}
                              icon={<ShieldAlert className="w-3.5 h-3.5 text-amber-600" />}
                            >
                              تعليق
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setActionReason('');
                                setPendingAction({ user: item, kind: 'disable' });
                              }}
                              icon={<Ban className="w-3.5 h-3.5 text-rose-600" />}
                            >
                              تعطيل
                            </Button>
                          </>
                        ) : (
                          <Button
                            size="sm"
                            variant="amber"
                            onClick={() => {
                              setActionReason('إعادة تفعيل الحساب بعد المراجعة');
                              setPendingAction({ user: item, kind: 'reactivate' });
                            }}
                            icon={<RotateCcw className="w-3.5 h-3.5" />}
                          >
                            إعادة تفعيل
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        isOpen={Boolean(pendingAction)}
        onClose={() => !isSubmittingAction && setPendingAction(null)}
        title={
          pendingAction?.kind === 'suspend'
            ? 'تعليق حساب مستخدم'
            : pendingAction?.kind === 'disable'
            ? 'تعطيل حساب مستخدم'
            : 'إعادة تفعيل حساب مستخدم'
        }
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setPendingAction(null)}
              disabled={isSubmittingAction}
            >
              إلغاء
            </Button>
            <Button
              variant="amber"
              isLoading={isSubmittingAction}
              onClick={handleConfirmAction}
            >
              تأكيد الإجراء
            </Button>
          </div>
        }
      >
        <div className="space-y-3 text-xs">
          <p className="text-slate-600 dark:text-slate-300">
            المستخدم: <strong>{pendingAction?.user.fullName || pendingAction?.user.phoneNumber}</strong>
          </p>
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              سبب الإجراء (يُسجل في سجل التدقيق)
            </label>
            <textarea
              rows={3}
              value={actionReason}
              onChange={(e) => setActionReason(e.target.value)}
              placeholder="اكتب السبب الواضح لهذا الإجراء..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 text-xs text-slate-900 dark:text-white"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
};
