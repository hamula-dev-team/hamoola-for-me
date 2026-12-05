import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { Truck, Lock, Phone, AlertCircle, ShieldCheck, Sparkles } from 'lucide-react';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { apiMode, login, loginDemoAdmin } = useAuth();

  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const rawFrom = (location.state as { from?: { pathname?: string } })?.from?.pathname;
  const from =
    rawFrom && rawFrom !== '/login' && !rawFrom.startsWith('/verifications/')
      ? rawFrom
      : '/dashboard';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneNumber.trim() || !password) {
      setErrorMessage('يرجى إدخال رقم الهاتف وكلمة المرور.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      await login(phoneNumber.trim(), password);
      navigate(from, { replace: true });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'حدث خطأ أثناء تسجيل الدخول.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoLogin = async (
    role: 'SuperAdmin' | 'Admin' | 'VerificationReviewer' | 'FinanceAdmin'
  ) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      await loginDemoAdmin(role);
      navigate(from, { replace: true });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-100 via-slate-50 to-amber-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-200/80 dark:border-slate-800 p-8 sm:p-10 transition-colors">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-600 to-orange-500 text-white flex items-center justify-center shadow-lg shadow-orange-500/25 mb-4">
            <Truck className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white">
            منصة حمولة
          </h1>
          <p className="text-xs font-semibold text-amber-600 dark:text-amber-400 mt-1 uppercase tracking-wider">
            بوابة الإدارة المعزولة (Admin Portal)
          </p>
        </div>

        <div className="mb-5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 px-3.5 py-2.5 flex items-center gap-2 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>وصول إداري معزول ومباشر عبر المنفذ المستقل دون ربط بالبوابة العامة.</span>
        </div>

        {errorMessage && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <p className="text-xs font-medium text-rose-700 dark:text-rose-300 leading-relaxed">
              {errorMessage}
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <Input
            label="رقم الهاتف الإداري"
            type="tel"
            dir="ltr"
            placeholder="+967770000002"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
            required
            icon={<Phone className="w-4 h-4" />}
          />

          <Input
            label="كلمة المرور"
            type="password"
            dir="ltr"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            icon={<Lock className="w-4 h-4" />}
          />

          <Button
            type="submit"
            variant="amber"
            size="lg"
            className="w-full mt-2 font-bold shadow-md shadow-amber-500/10"
            isLoading={isLoading}
          >
            تسجيل الدخول للنظام
          </Button>
        </form>

        {apiMode === 'mock' && (
          <div className="mt-7 pt-6 border-t border-slate-100 dark:border-slate-800/80 space-y-2.5">
            <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>دخول إداري تجريبي (Frontend-Only بدون Backend)</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => void handleDemoLogin('SuperAdmin')}>
                SuperAdmin
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => void handleDemoLogin('Admin')}>
                Admin
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => void handleDemoLogin('VerificationReviewer')}>
                مراجع التوثيق
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => void handleDemoLogin('FinanceAdmin')}>
                المسؤول المالي
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
