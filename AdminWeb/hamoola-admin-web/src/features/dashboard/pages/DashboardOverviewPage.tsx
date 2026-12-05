import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  UserCheck,
  ShieldCheck,
  Activity,
  ArrowRight,
  RefreshCw,
  Layers,
  HeartPulse,
} from 'lucide-react';
import { apiClient, type ApiResponse } from '../../../core/api/apiClient';
import { useAuth } from '../../../core/auth/AuthContext';
import { API_ENDPOINTS } from '../../../core/api/endpoints';
import { verificationService } from '../../verification/services/verificationService';
import { auditService, type AdminAuditSummaryDto } from '../../audit/services/auditService';
import { Badge } from '../../../shared/components/ui/Badge';
import { Button } from '../../../shared/components/ui/Button';

interface SystemStatusSummary {
  status: string;
  environment: string;
  timestampUtc: string;
  uptime: string;
  startedAtUtc: string;
  modulesStatus: Record<string, string>;
  totalAuditLogsRecorded: number;
  totalSystemSettingsConfigured: number;
}

export const DashboardOverviewPage: React.FC = () => {
  const navigate = useNavigate();
  const { hasRole } = useAuth();
  const canViewAdminMetrics = hasRole(['Admin', 'SuperAdmin']);

  const [systemStatus, setSystemStatus] = useState<SystemStatusSummary | null>(null);
  const [auditSummary, setAuditSummary] = useState<AdminAuditSummaryDto | null>(null);
  const [pendingVerifications, setPendingVerifications] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(true);

  const fetchDashboardData = async () => {
    setIsLoading(true);
    try {
      const isMockMode = import.meta.env.VITE_API_MODE !== 'live';
      const [statusRes, auditRes, queueRes] = await Promise.allSettled([
        canViewAdminMetrics
          ? isMockMode
            ? Promise.resolve({
                succeeded: true,
                data: {
                  status: 'FrontendReady',
                  environment: 'Frontend-Only Mock',
                  timestampUtc: new Date().toISOString(),
                  uptime: '02:14:00',
                  startedAtUtc: new Date().toISOString(),
                  modulesStatus: {
                    MainWeb: 'Ready (3004)',
                    ShipperWeb: 'Ready (3003)',
                    PartnerWeb: 'Ready (3001)',
                    AdminWeb: 'Ready (3000)',
                  },
                  totalAuditLogsRecorded: 3,
                  totalSystemSettingsConfigured: 3,
                } satisfies SystemStatusSummary,
              })
            : apiClient.get<ApiResponse<SystemStatusSummary>>(API_ENDPOINTS.ADMINISTRATION.STATUS_SUMMARY)
          : Promise.resolve(null),
        canViewAdminMetrics ? auditService.getSummary() : Promise.resolve(null),
        verificationService.getReviewQueue(1, 1),
      ]);

      if (statusRes.status === 'fulfilled' && statusRes.value && statusRes.value.succeeded && statusRes.value.data) {
        setSystemStatus(statusRes.value.data);
      }

      if (auditRes.status === 'fulfilled' && auditRes.value) {
        setAuditSummary(auditRes.value);
      }

      if (queueRes.status === 'fulfilled') {
        setPendingVerifications(queueRes.value.totalCount || 0);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void fetchDashboardData();
  }, [canViewAdminMetrics]);

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white">
            لوحة المؤشرات والعمليات الإدارية
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            متابعة حالة المنظومة، طابور طلبات التحقق الحية، وسجلات الرقابة النشطة
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={fetchDashboardData}
          isLoading={isLoading}
          icon={<RefreshCw className="w-4 h-4" />}
        >
          تحديث المؤشرات
        </Button>
      </div>

      {/* Primary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Verification Queue Card */}
        <div
          onClick={() => navigate('/verifications')}
          className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-amber-500/60 transition-all cursor-pointer group flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              طلبات التحقق المعلقة
            </span>
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center group-hover:scale-105 transition-transform">
              <UserCheck className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <span className="text-3xl font-black text-slate-900 dark:text-white">
              {pendingVerifications}
            </span>
            <span className="text-xs text-slate-400 mr-2">طلب بانتظار المراجعة</span>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-amber-600 dark:text-amber-400">
            <span>الانتقال للطابور</span>
            <ArrowRight className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          </div>
        </div>

        {/* Audit Logs Card (Admin / SuperAdmin only) */}
        {canViewAdminMetrics && (
          <div
            onClick={() => navigate('/audit-logs')}
            className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-amber-500/60 transition-all cursor-pointer group flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                سجلات التدقيق الإداري
              </span>
              <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-600 dark:text-sky-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                <ShieldCheck className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-4">
              <span className="text-3xl font-black text-slate-900 dark:text-white">
                {auditSummary?.totalCount ?? systemStatus?.totalAuditLogsRecorded ?? 0}
              </span>
              <span className="text-xs text-slate-400 mr-2">عملية موثقة</span>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-sky-600 dark:text-sky-400">
              <span>استعراض السجلات</span>
              <ArrowRight className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
            </div>
          </div>
        )}

        {/* System Health Card */}
        <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">حالة النظام</span>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <HeartPulse className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="flex items-center gap-2">
              <span className="text-2xl font-black text-slate-900 dark:text-white">
                {systemStatus?.status || 'نشط ومستقر'}
              </span>
              <Badge variant="success" size="sm" dot>
                Healthy
              </Badge>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              البيئة: {systemStatus?.environment || 'Development'}
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 font-mono">
            {systemStatus?.uptime ? `وقت التشغيل: ${systemStatus.uptime.split('.')[0]}` : 'جاهز لاستقبال الطلبات'}
          </div>
        </div>

        {/* Security Alerts Card */}
        {canViewAdminMetrics && (
          <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                تنبيهات الأمان والرقابة
              </span>
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <Activity className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-4">
              <span className="text-3xl font-black text-slate-900 dark:text-white">
                {(auditSummary?.bySeverity?.Critical || 0) + (auditSummary?.bySeverity?.SecurityAlert || 0)}
              </span>
              <span className="text-xs text-slate-400 mr-2">أحداث حرجة</span>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
              {auditSummary?.bySeverity?.Warning || 0} تحذيرات عادية
            </div>
          </div>
        )}
      </div>

      {/* Modules Status Overview */}
      <div className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-amber-600" />
            حالة موديولات المنظومة (Modular Monolith Status)
          </h2>
          <span className="text-xs text-slate-400 font-medium">جاهزية الخدمات الأساسية</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-slate-800 dark:text-slate-200">Identity Module</span>
              <Badge variant="success" size="sm" dot>نشط</Badge>
            </div>
            <p className="text-[11px] text-slate-500">إدارة الجلسات والأدوار والتوكنات</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-slate-800 dark:text-slate-200">UserManagement</span>
              <Badge variant="success" size="sm" dot>نشط</Badge>
            </div>
            <p className="text-[11px] text-slate-500">التحقق والاعتماد والوثائق الخاصة</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-slate-800 dark:text-slate-200">Administration</span>
              <Badge variant="success" size="sm" dot>نشط</Badge>
            </div>
            <p className="text-[11px] text-slate-500">سجلات التدقيق والرصد والإعدادات</p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-slate-800 dark:text-slate-200">Storage & Document</span>
              <Badge variant="success" size="sm" dot>نشط</Badge>
            </div>
            <p className="text-[11px] text-slate-500">تخزين الملفات والمستندات المشفرة</p>
          </div>
        </div>
      </div>
    </div>
  );
};
