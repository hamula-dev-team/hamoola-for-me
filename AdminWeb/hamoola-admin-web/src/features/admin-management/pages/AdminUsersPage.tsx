import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Users,
  Search,
  RefreshCw,
  AlertCircle,
  Shield,
  ShieldCheck,
  Phone,
  Calendar,
  Info,
} from 'lucide-react';
import { employeeService } from '../services/employeeService';
import type { AdminUser } from '../types/employee';
import { Badge } from '../../../shared/components/ui/Badge';
import { Button } from '../../../shared/components/ui/Button';
import { formatDateTime } from '../../../shared/utils/dateUtils';

export const AdminUsersPage: React.FC = () => {
  const [employees, setEmployees] = useState<AdminUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  const fetchEmployees = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await employeeService.getEmployees();
      setEmployees(data);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'فشل في تحميل قائمة موظفي النظام.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchEmployees();
  }, [fetchEmployees]);

  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = (emp.fullName || '').toLowerCase().includes(q);
        const matchPhone = emp.phoneNumber.toLowerCase().includes(q);
        if (!matchName && !matchPhone) return false;
      }
      if (roleFilter !== 'all' && emp.role !== roleFilter) {
        return false;
      }
      return true;
    });
  }, [employees, searchQuery, roleFilter]);

  const metrics = useMemo(() => {
    const total = employees.length;
    const superAdmins = employees.filter((e) => e.role === 'SuperAdmin').length;
    const admins = employees.filter((e) => e.role === 'Admin').length;
    const reviewers = employees.filter((e) => e.role === 'VerificationReviewer').length;
    return { total, superAdmins, admins, reviewers };
  }, [employees]);

  const getRoleBadge = (role: string) => {
    switch (role) {
      case 'SuperAdmin':
        return (
          <Badge variant="amber" size="sm" dot>
            المدير العام (SuperAdmin)
          </Badge>
        );
      case 'Admin':
        return (
          <Badge variant="info" size="sm" dot>
            مسؤول النظام (Admin)
          </Badge>
        );
      case 'VerificationReviewer':
        return (
          <Badge variant="success" size="sm" dot>
            مراجع التحقق (VerificationReviewer)
          </Badge>
        );
      default:
        return (
          <Badge variant="neutral" size="sm">
            {role}
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shadow-sm">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              دليل موظفي ومسؤولي النظام
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              عرض حسابات الإدارة ومراجعي التوثيق المعتمدة في إعدادات الأمان (للقراءة فقط)
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={fetchEmployees}
          isLoading={isLoading}
          icon={<RefreshCw className="w-4 h-4" />}
        >
          تحديث القائمة
        </Button>
      </div>

      <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
        <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <span>
          تُدار أدوار المشرفين والمراجعين مركزياً عبر سياسة الأمان المعتمدة في الخادم لضمان أعلى مستوى من الضبط ولا تُنشأ من الواجهة مباشرة.
        </span>
      </div>

      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-rose-800 dark:text-rose-200">
                خطأ في جلب البيانات
              </p>
              <p className="text-xs text-rose-600 dark:text-rose-400 mt-0.5">{errorMessage}</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={fetchEmployees}>
            إعادة المحاولة
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center font-bold">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
              إجمالي الموظفين
            </span>
            <span className="text-xl font-black text-slate-900 dark:text-white">{metrics.total}</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
              المدراء العامون
            </span>
            <span className="text-xl font-black text-slate-900 dark:text-white">{metrics.superAdmins}</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
              مسؤولو النظام
            </span>
            <span className="text-xl font-black text-slate-900 dark:text-white">{metrics.admins}</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
              مراجعو التوثيق
            </span>
            <span className="text-xl font-black text-slate-900 dark:text-white">{metrics.reviewers}</span>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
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
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="h-10 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 text-xs text-slate-900 dark:text-white"
        >
          <option value="all">جميع الأدوار</option>
          <option value="SuperAdmin">SuperAdmin</option>
          <option value="Admin">Admin</option>
          <option value="VerificationReviewer">VerificationReviewer</option>
        </select>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-sm">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-xs font-semibold border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-5 py-3.5">الموظف الإداري</th>
                <th className="px-5 py-3.5">رقم الهاتف</th>
                <th className="px-5 py-3.5">الدور والصلاحية</th>
                <th className="px-5 py-3.5">تاريخ الإنشاء</th>
                <th className="px-5 py-3.5">حالة الحساب</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {isLoading && employees.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    جاري جلب قائمة الموظفين...
                  </td>
                </tr>
              ) : filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    لم يتم العثور على موظفين مطابقين
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => {
                  const isActive = (emp.accountStatus || 'Active') === 'Active' && emp.isEnabled !== false;
                  return (
                    <tr
                      key={emp.userId}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-400 font-bold flex items-center justify-center text-xs shrink-0">
                            {emp.fullName ? emp.fullName.slice(0, 2) : 'مو'}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-white leading-tight">
                              {emp.fullName || 'مشرف'}
                            </p>
                            <p className="text-[11px] font-mono text-slate-400 dark:text-slate-500 mt-0.5">
                              ID: {emp.userId.slice(0, 8)}...
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-mono text-xs">
                          <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span dir="ltr">{emp.phoneNumber}</span>
                        </div>
                      </td>

                      <td className="px-5 py-4">{getRoleBadge(emp.role)}</td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 text-xs">
                          <Calendar className="w-3.5 h-3.5 shrink-0" />
                          <span>{formatDateTime(emp.createdAtUtc)}</span>
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <Badge variant={isActive ? 'success' : 'error'} size="sm" dot>
                          {isActive ? 'نشط' : emp.accountStatus || 'معطل'}
                        </Badge>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
