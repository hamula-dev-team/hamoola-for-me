import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Users,
  UserPlus,
  Search,
  RefreshCw,
  AlertCircle,
  Shield,
  ShieldCheck,
  CheckCircle2,
  Phone,
  Calendar,
} from 'lucide-react';
import { employeeService } from '../services/employeeService';
import type { AdminUser } from '../types/employee';
import { CreateAdminModal } from '../components/CreateAdminModal';
import { Badge } from '../../../shared/components/ui/Badge';
import { Button } from '../../../shared/components/ui/Button';
import { formatDateTime } from '../../../shared/utils/dateUtils';

export const AdminUsersPage: React.FC = () => {
  const [employees, setEmployees] = useState<AdminUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  // Modal & Alerts
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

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
    fetchEmployees();
  }, [fetchEmployees]);

  const handleCreateSuccess = (newEmployee: AdminUser) => {
    setEmployees((prev) => [newEmployee, ...prev]);
    setSuccessMessage(`تم إنشاء حساب الموظف "${newEmployee.fullName}" وتعيين دوره بنجاح.`);
    setTimeout(() => {
      setSuccessMessage(null);
    }, 6000);
  };

  // Filtered employees
  const filteredEmployees = useMemo(() => {
    return employees.filter((emp) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = emp.fullName.toLowerCase().includes(q);
        const matchPhone = emp.phoneNumber.toLowerCase().includes(q);
        if (!matchName && !matchPhone) return false;
      }
      if (roleFilter !== 'all' && emp.role !== roleFilter) {
        return false;
      }
      return true;
    });
  }, [employees, searchQuery, roleFilter]);

  // Metrics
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
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shadow-sm">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              إدارة موظفي ومسؤولي النظام
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              إدارة حسابات فريق الإدارة ومراجعي التوثيق وتعيين الصلاحيات الأولية
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchEmployees}
            isLoading={isLoading}
            icon={<RefreshCw className="w-4 h-4" />}
          >
            تحديث
          </Button>
          <Button
            variant="amber"
            size="sm"
            onClick={() => setIsCreateModalOpen(true)}
            icon={<UserPlus className="w-4 h-4" />}
          >
            + إضافة موظف جديد
          </Button>
        </div>
      </div>

      {/* Success Notification */}
      {successMessage && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-3 animate-fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">
            {successMessage}
          </p>
        </div>
      )}

      {/* Error Alert */}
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

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center font-bold">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
              إجمالي الموظفين
            </span>
            <span className="text-xl font-black text-slate-900 dark:text-white">
              {metrics.total}
            </span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
              المدير العام
            </span>
            <span className="text-xl font-black text-slate-900 dark:text-white">
              {metrics.superAdmins}
            </span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 dark:text-sky-400 flex items-center justify-center font-bold">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
              مسؤولو النظام
            </span>
            <span className="text-xl font-black text-slate-900 dark:text-white">
              {metrics.admins}
            </span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
              مراجعو التحقق
            </span>
            <span className="text-xl font-black text-slate-900 dark:text-white">
              {metrics.reviewers}
            </span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row items-center gap-4">
        {/* Search Input */}
        <div className="relative flex-1 w-full">
          <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-slate-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            placeholder="بحث باسم الموظف أو رقم هاتفه..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
          />
        </div>

        {/* Role Filter */}
        <div className="flex items-center gap-2 w-full md:w-auto">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full md:w-56 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 cursor-pointer"
          >
            <option value="all">جميع الأدوار والصلاحيات</option>
            <option value="SuperAdmin">المدير العام (SuperAdmin)</option>
            <option value="Admin">مسؤول النظام (Admin)</option>
            <option value="VerificationReviewer">مراجع التحقق (VerificationReviewer)</option>
          </select>
        </div>
      </div>

      {/* Employees Table */}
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
                    <div className="flex flex-col items-center justify-center gap-2">
                      <RefreshCw className="w-6 h-6 animate-spin text-amber-500" />
                      <p className="text-xs font-medium">جاري جلب قائمة الموظفين...</p>
                    </div>
                  </td>
                </tr>
              ) : filteredEmployees.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Users className="w-8 h-8 text-slate-300 dark:text-slate-700" />
                      <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">
                        لم يتم العثور على موظفين
                      </p>
                      <p className="text-xs text-slate-400">
                        {searchQuery || roleFilter !== 'all'
                          ? 'جرب تعديل خيارات البحث أو الفلترة.'
                          : 'يمكنك إضافة موظف جديد عبر زر "+ إضافة موظف جديد".'}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredEmployees.map((emp) => (
                  <tr
                    key={emp.userId}
                    className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    {/* Name & Avatar */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-700 dark:text-amber-400 font-bold flex items-center justify-center text-xs shrink-0">
                          {emp.fullName ? emp.fullName.slice(0, 2) : 'مو'}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-white leading-tight">
                            {emp.fullName}
                          </p>
                          <p className="text-[11px] font-mono text-slate-400 dark:text-slate-500 mt-0.5">
                            ID: {emp.userId.slice(0, 8)}...
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Phone */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-mono text-xs">
                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span dir="ltr">{emp.phoneNumber}</span>
                      </div>
                    </td>

                    {/* Role Badge */}
                    <td className="px-5 py-4">{getRoleBadge(emp.role)}</td>

                    {/* Created At */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 text-xs">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span>{formatDateTime(emp.createdAtUtc)}</span>
                      </div>
                    </td>

                    {/* Status */}
                    <td className="px-5 py-4">
                      <Badge variant="success" size="sm" dot>
                        نشط
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Employee Modal */}
      <CreateAdminModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={handleCreateSuccess}
      />
    </div>
  );
};
