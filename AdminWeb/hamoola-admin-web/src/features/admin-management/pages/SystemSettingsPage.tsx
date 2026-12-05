import React, { useCallback, useEffect, useState } from 'react';
import {
  Sliders,
  Clock,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Info,
} from 'lucide-react';
import {
  platformUsersService,
  type SystemSettingEntry,
} from '../services/platformUsersService';
import { Button } from '../../../shared/components/ui/Button';
import { Badge } from '../../../shared/components/ui/Badge';
import { formatDateTime } from '../../../shared/utils/dateUtils';

const SESSION_LIFETIME_KEY = 'Auth:SessionLifetimeDays';

export const SystemSettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<SystemSettingEntry[]>([]);
  const [sessionDays, setSessionDays] = useState('15');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const loadSettings = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const items = await platformUsersService.listSettings();
      setSettings(items);
      const sessionSetting = items.find((s) => s.key === SESSION_LIFETIME_KEY);
      if (sessionSetting?.value) {
        setSessionDays(sessionSetting.value);
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر تحميل إعدادات النظام.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSaveSessionLifetime = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    const parsed = Number.parseInt(sessionDays.trim(), 10);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 30) {
      setErrorMessage('يجب أن تكون مدة الجلسة رقماً صحيحاً بين 1 و 30 يوماً.');
      return;
    }

    setIsSaving(true);
    try {
      await platformUsersService.updateSetting(SESSION_LIFETIME_KEY, String(parsed));
      setSuccessMessage(`تم حفظ مدة صلاحية الجلسة الجديدة (${parsed} يوم) في قاعدة البيانات بنجاح.`);
      await loadSettings();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر حفظ إعداد مدة الجلسة.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <Sliders className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              إعدادات النظام والأمان
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              التحكم المركزي في سياسات الجلسات والإعدادات المخزنة في قاعدة البيانات (SuperAdmin فقط)
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={loadSettings}
          isLoading={isLoading}
          icon={<RefreshCw className="w-4 h-4" />}
        >
          تحديث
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

      <form
        onSubmit={handleSaveSessionLifetime}
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5 shadow-xs"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                مدة صلاحية الجلسة (Refresh Token Lifetime)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                المدة الافتراضية المعتمدة 15 يوماً (النطاق المسموح: من 1 إلى 30 يوماً)
              </p>
            </div>
          </div>
          <Badge variant="amber" size="sm">
            {SESSION_LIFETIME_KEY}
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
          <div>
            <label
              htmlFor="session-lifetime-days"
              className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              عدد الأيام (1 — 30 يوم)
            </label>
            <input
              id="session-lifetime-days"
              type="number"
              min={1}
              max={30}
              required
              value={sessionDays}
              onChange={(e) => setSessionDays(e.target.value)}
              className="w-full h-11 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500/30"
            />
          </div>

          <div className="flex justify-start sm:justify-end">
            <Button
              type="submit"
              variant="amber"
              isLoading={isSaving}
              icon={<Save className="w-4 h-4" />}
            >
              حفظ مدة الجلسة
            </Button>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            تُطبق القيمة الجديدة فوراً على عمليات تسجيل الدخول الجديدة وعمليات تجديد الجلسة. بينما تبقى الجلسات القائمة صالحة حتى موعد انتهائها أو تسجيل الخروج.
          </span>
        </div>
      </form>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            جميع إعدادات النظام المسجلة ({settings.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-4 py-3">المفتاح</th>
                <th className="px-4 py-3">القيمة</th>
                <th className="px-4 py-3">الوصف</th>
                <th className="px-4 py-3">آخر تحديث</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {settings.map((s) => (
                <tr key={s.key}>
                  <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white" dir="ltr">
                    {s.key}
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-amber-600 dark:text-amber-400">
                    {s.value}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{s.description || '—'}</td>
                  <td className="px-4 py-3 text-slate-500">{formatDateTime(s.updatedAtUtc)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
