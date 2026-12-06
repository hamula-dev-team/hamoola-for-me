import React, { useEffect, useState, useCallback } from 'react';
import {
  ShieldCheck,
  Search,
  Filter,
  RefreshCw,
  AlertCircle,
  Clock,
  Activity,
  ShieldAlert,
} from 'lucide-react';
import { auditService, type AdminAuditLogDto, type AdminAuditSummaryDto } from '../services/auditService';
import { formatDateTime } from '../../../shared/utils/dateUtils';
import { Badge } from '../../../shared/components/ui/Badge';
import { Button } from '../../../shared/components/ui/Button';

export const AuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AdminAuditLogDto[]>([]);
  const [summary, setSummary] = useState<AdminAuditSummaryDto | null>(null);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [actionFilter, setActionFilter] = useState('');
  const [targetTypeFilter, setTargetTypeFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');

  const fetchLogs = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [logsRes, summaryRes] = await Promise.allSettled([
        auditService.getLogs({
          action: actionFilter.trim() || undefined,
          targetType: targetTypeFilter.trim() || undefined,
          severity: severityFilter || undefined,
          page,
          pageSize,
        }),
        auditService.getSummary(),
      ]);

      if (logsRes.status === 'fulfilled') {
        setLogs(logsRes.value.items || []);
        setTotalCount(logsRes.value.totalCount || 0);
        setTotalPages(logsRes.value.totalPages || 1);
      } else {
        throw logsRes.reason;
      }

      if (summaryRes.status === 'fulfilled') {
        setSummary(summaryRes.value);
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'فشل في تحميل سجلات التدقيق.');
    } finally {
      setIsLoading(false);
    }
  }, [actionFilter, targetTypeFilter, severityFilter, page, pageSize]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const getSeverityBadge = (severity: string | number) => {
    const s = String(severity).toLowerCase();
    if (s === '3' || s === 'critical') return <Badge variant="error" size="sm" dot>حرج جداً</Badge>;
    if (s === '2' || s === 'securityalert') return <Badge variant="warning" size="sm" dot>تنبيه أمني</Badge>;
    if (s === '1' || s === 'warning') return <Badge variant="amber" size="sm" dot>تحذير</Badge>;
    return <Badge variant="neutral" size="sm" dot>معلومة</Badge>;
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              سجلات الرقابة والتدقيق الإداري
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              تتبع كافة العمليات والقرارات والفعاليات المنفذة على مستوى المنظومة
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={fetchLogs}
          isLoading={isLoading}
          icon={<RefreshCw className="w-4 h-4" />}
        >
          تحديث السجلات
        </Button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">إجمالي السجلات المسجلة</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">
              {summary?.totalCount ?? totalCount}
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 flex items-center justify-center">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">عدد السجلات المعروضة</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{logs.length}</p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">تنبيهات وأحداث حرجة</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">
              {(summary?.bySeverity?.Critical || 0) + (summary?.bySeverity?.SecurityAlert || 0)}
            </p>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          <input
            type="text"
            placeholder="تصفية حسب نوع الإجراء (Action)..."
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              setPage(1);
            }}
            className="w-full pl-4 pr-10 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <input
            type="text"
            placeholder="الهدف (TargetType)..."
            value={targetTypeFilter}
            onChange={(e) => {
              setTargetTypeFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
          />

          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <select
              value={severityFilter}
              onChange={(e) => {
                setSeverityFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            >
              <option value="">كافة درجات الخطورة</option>
              <option value="Info">معلومة (Info)</option>
              <option value="Warning">تحذير (Warning)</option>
              <option value="SecurityAlert">تنبيه أمني (Security)</option>
              <option value="Critical">حرج (Critical)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex items-center justify-between text-xs text-rose-700 dark:text-rose-300 font-semibold">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600" />
            <span>{errorMessage}</span>
          </div>
          <Button variant="danger" size="sm" onClick={fetchLogs}>
            إعادة المحاولة
          </Button>
        </div>
      )}

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold select-none">
              <tr>
                <th className="py-3.5 px-4">الإجراء والعملية</th>
                <th className="py-3.5 px-4">الهدف والمستهدف</th>
                <th className="py-3.5 px-4">المنفذ والدور</th>
                <th className="py-3.5 px-4">الخطورة</th>
                <th className="py-3.5 px-4">عنوان IP</th>
                <th className="py-3.5 px-4">الوقت (UTC)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-200">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-8 h-8 border-3 border-amber-500 border-t-transparent rounded-full animate-spin" />
                      <p className="text-xs text-slate-500 mt-2 font-medium">جاري تحميل سجلات التدقيق...</p>
                    </div>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 text-center text-slate-400 text-xs">
                    لا توجد سجلات تدقيق مطابقة للشروط المحددة.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4">
                      <span className="font-bold text-slate-900 dark:text-white block font-mono text-[11px]">
                        {log.action}
                      </span>
                      {log.details && (
                        <span className="text-[11px] text-slate-500 block truncate max-w-xs mt-0.5">
                          {log.details}
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                        {log.targetType}
                      </span>
                      {log.targetId && (
                        <span className="text-[10px] text-slate-400 font-mono block">
                          ID: {log.targetId.slice(0, 8)}...
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      <Badge variant="info" size="sm">
                        {log.performedByRole || 'Admin'}
                      </Badge>
                      <span className="text-[10px] text-slate-400 font-mono block mt-1">
                        {log.performedByUserId?.slice(0, 8)}...
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      {getSeverityBadge(log.severity)}
                    </td>

                    <td className="py-3.5 px-4 font-mono text-[11px] text-slate-500">
                      {log.ipAddress || '—'}
                    </td>

                    <td className="py-3.5 px-4 text-slate-500 font-mono text-[11px]">
                      {formatDateTime(log.timestampUtc)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalCount > pageSize && (
          <div className="px-6 py-4 bg-slate-50/50 dark:bg-slate-800/30 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 font-medium">
              عرض {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, totalCount)} من أصل {totalCount} سجل
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                السابق
              </Button>
              <span className="px-3 py-1 font-bold text-slate-700 dark:text-slate-300">
                {page} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                التالي
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
