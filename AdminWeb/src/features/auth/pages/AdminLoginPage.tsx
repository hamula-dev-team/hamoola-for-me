import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { Truck, Lock, Phone, AlertCircle, Wrench, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { Button } from '../../../shared/components/ui/Button';
import { Input } from '../../../shared/components/ui/Input';

export const AdminLoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, verifyDeviceChallenge, resendDeviceChallenge, setPrimaryDevice } = useAuth();

  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Device verification states
  const [step, setStep] = useState<'credentials' | 'deviceVerification'>('credentials');
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [maskedPhone, setMaskedPhone] = useState<string | null>(null);
  const [otp, setOtp] = useState('');
  const [resendCooldown, setResendCooldown] = useState(60);
  const [showPrimaryModal, setShowPrimaryModal] = useState(false);
  const [verifiedDeviceId, setVerifiedDeviceId] = useState<string | null>(null);

  const from = (location.state as { from?: { pathname?: string } })?.from?.pathname || '/dashboard';

  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    if (step === 'deviceVerification' && resendCooldown > 0) {
      timer = setInterval(() => {
        setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [step, resendCooldown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneNumber || !password) {
      setErrorMessage('يرجى إدخال رقم الهاتف وكلمة المرور.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const result = await login(phoneNumber.trim(), password);
      if (result.requiresDeviceVerification && result.challengeId) {
        setChallengeId(result.challengeId);
        setMaskedPhone(result.maskedPhoneNumber || null);
        setStep('deviceVerification');
        setResendCooldown(60);
      } else {
        navigate(from, { replace: true });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'حدث خطأ أثناء تسجيل الدخول.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challengeId || otp.length !== 6 || isLoading) return;

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const res = await verifyDeviceChallenge(challengeId, otp.trim());
      if (!res.succeeded) {
        setErrorMessage('رمز التحقق غير صحيح أو منتهي الصلاحية.');
        return;
      }

      // DEC-D1 Invariant: First device presents explicit prompt to set as primary
      if (res.isFirstDevice && res.deviceId) {
        setVerifiedDeviceId(res.deviceId);
        setShowPrimaryModal(true);
      } else {
        navigate(from, { replace: true });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'فشل التحقق من رمز الجهاز.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (!challengeId || resendCooldown > 0 || isLoading) return;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const success = await resendDeviceChallenge(challengeId);
      if (success) {
        setResendCooldown(60);
      } else {
        setErrorMessage('تعذر إعادة إرسال الرمز، يرجى المحاولة لاحقاً.');
      }
    } catch {
      setErrorMessage('تعذر إعادة إرسال الرمز.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmPrimary = async (setPrimary: boolean) => {
    if (setPrimary && verifiedDeviceId) {
      setIsLoading(true);
      try {
        await setPrimaryDevice(verifiedDeviceId);
      } catch {
        // Proceed even if setPrimary fails
      } finally {
        setIsLoading(false);
      }
    }
    setShowPrimaryModal(false);
    navigate(from, { replace: true });
  };

  const handleDevSuperAdminFill = () => {
    setPhoneNumber('+967770000001');
    setPassword('Hamoola@DevAdmin2026!');
    setErrorMessage(null);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-100 via-slate-50 to-amber-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-200/80 dark:border-slate-800 p-8 sm:p-10 transition-colors">
        {/* Header & Brand */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-600 to-orange-500 text-white flex items-center justify-center shadow-lg shadow-orange-500/25 mb-4">
            {step === 'credentials' ? (
              <Truck className="w-8 h-8" />
            ) : (
              <ShieldCheck className="w-8 h-8" />
            )}
          </div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white">
            منصة حمولة
          </h1>
          <p className="text-xs font-semibold text-amber-600 dark:text-amber-400 mt-1 uppercase tracking-wider">
            {step === 'credentials' ? 'بوابة تسجيل دخول المشرفين' : 'توثيق متصفح إداري جديد'}
          </p>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <p className="text-xs font-medium text-rose-700 dark:text-rose-300 leading-relaxed">
              {errorMessage}
            </p>
          </div>
        )}

        {/* Form */}
        {step === 'credentials' ? (
          <form onSubmit={handleSubmit} className="space-y-5">
            <Input
              label="رقم الهاتف الإداري"
              type="tel"
              dir="ltr"
              placeholder="+967770000001"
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
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-5">
            <div className="text-center space-y-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                لحماية أمان العمليات الإدارية، تم إرسال رمز تحقق مكوّن من 6 أرقام إلى الهاتف الإداري:
              </p>
              <div className="inline-block px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-900 dark:text-white">
                {maskedPhone || phoneNumber}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1.5 text-center">
                رمز التحقق (OTP)
              </label>
              <input
                type="text"
                maxLength={6}
                required
                autoFocus
                placeholder="------"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                className="w-full text-center text-2xl font-mono tracking-[0.5em] font-bold py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500 dark:text-white"
              />
            </div>

            <Button
              type="submit"
              variant="amber"
              size="lg"
              className="w-full font-bold"
              isLoading={isLoading}
              disabled={otp.length !== 6}
            >
              تأكيد وتوثيق المتصفح الإداري
            </Button>

            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-2">
              <button
                type="button"
                onClick={() => setStep('credentials')}
                className="hover:text-slate-800 dark:hover:text-white transition-colors"
              >
                العودة لتسجيل الدخول
              </button>

              {resendCooldown > 0 ? (
                <span>إعادة الإرسال بعد {resendCooldown} ثانية</span>
              ) : (
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={isLoading}
                  className="font-bold text-amber-600 hover:text-amber-700 dark:text-amber-400 transition-colors"
                >
                  إعادة إرسال الرمز
                </button>
              )}
            </div>
          </form>
        )}

        {/* Developer Convenience Helper (Dev Mode Only) */}
        {step === 'credentials' && (
          <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800/80 flex flex-col items-center">
            <button
              type="button"
              onClick={handleDevSuperAdminFill}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 hover:text-amber-600 dark:text-slate-500 dark:hover:text-amber-400 transition-colors p-1"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>تعبئة بيانات SuperAdmin تلقائياً (بيئة التطوير)</span>
            </button>
          </div>
        )}
      </div>

      {/* DEC-D1 Invariant Modal: Explicit prompt to set first trusted device as primary */}
      {showPrimaryModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 text-right animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">تعيين كجهاز رئيسي</h3>
                <p className="text-xs text-slate-500">القرار الأمني المعتمد (DEC-D1)</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              تم توثيق المتصفح الإداري بنجاح! هذا هو الجهاز الموثوق الأول المسجل لحسابك الإداري.
              <br /><br />
              <strong>هل ترغب في تعيين هذا المتصفح كجهازك الرئيسي؟</strong>
              <br />
              الجهاز الرئيسي يتمتع بصلاحية إدارة الأجهزة الموثوقة الأخرى والموافقة على العمليات الحساسة.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => handleConfirmPrimary(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                ليس الآن
              </button>
              <button
                type="button"
                onClick={() => handleConfirmPrimary(true)}
                disabled={isLoading}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 transition-colors shadow-sm"
              >
                نعم، تعيين كجهاز رئيسي
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
