import React, { useState } from 'react';
import { User, Phone, Lock, Shield, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { Modal } from '../../../shared/components/ui/Modal';
import { Input } from '../../../shared/components/ui/Input';
import { Button } from '../../../shared/components/ui/Button';
import { employeeService } from '../services/employeeService';
import type { AdminUser } from '../types/employee';

export interface CreateAdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newEmployee: AdminUser) => void;
}

export const CreateAdminModal: React.FC<CreateAdminModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [role, setRole] = useState<'Admin' | 'VerificationReviewer'>('VerificationReviewer');
  const [initialPassword, setInitialPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const resetForm = () => {
    setFullName('');
    setPhoneNumber('');
    setRole('VerificationReviewer');
    setInitialPassword('');
    setShowPassword(false);
    setErrorMessage(null);
  };

  const handleClose = () => {
    if (isLoading) return;
    resetForm();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !phoneNumber.trim() || !initialPassword) {
      setErrorMessage('يرجى ملء جميع الحقول المطلوبة.');
      return;
    }

    if (initialPassword.length < 8) {
      setErrorMessage('يجب ألا تقل كلمة المرور عن 8 خانات وتحتوي على أحرف كبيرة وصغيرة وأرقام ورموز.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const created = await employeeService.createEmployee({
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim(),
        role,
        initialPassword,
      });

      resetForm();
      onSuccess(created);
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'حدث خطأ أثناء إنشاء حساب الموظف.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="إضافة موظف إداري جديد"
      description="إنشاء حساب إداري جديد وتعيين الصلاحيات وكلمة المرور الأولية للوصول للمنظومة"
      size="md"
    >
      {errorMessage && (
        <div className="mb-5 p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/50 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <p className="text-xs font-medium text-rose-700 dark:text-rose-300 leading-relaxed">
            {errorMessage}
          </p>
        </div>
      )}

      <form id="create-admin-form" onSubmit={handleSubmit} className="space-y-4">
        {/* Full Name */}
        <Input
          label="الاسم الكامل"
          placeholder="مثال: سارة أحمد الأصبحي"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          required
          icon={<User className="w-4 h-4" />}
          autoFocus
        />

        {/* Phone Number */}
        <Input
          label="رقم الهاتف الإداري"
          type="tel"
          dir="ltr"
          placeholder="+967770000002"
          value={phoneNumber}
          onChange={(e) => setPhoneNumber(e.target.value)}
          required
          helperText="يرجى إدخال الرقم بالصيغة الدولية مع رمز الدولة (مثال: +967770000002)"
          icon={<Phone className="w-4 h-4" />}
        />

        {/* Role Select */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            الدور والصلاحية <span className="text-rose-500 mr-1">*</span>
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-slate-400">
              <Shield className="w-4 h-4" />
            </div>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as 'Admin' | 'VerificationReviewer')}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white pr-10 pl-3.5 py-2.5 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 cursor-pointer"
            >
              <option value="VerificationReviewer">
                مراجع التحقق والاعتماد (VerificationReviewer) — فحص وتوثيق الحسابات
              </option>
              <option value="Admin">
                مسؤول النظام (Admin) — الرقابة والتدقيق والعمليات الإدارية
              </option>
            </select>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            يحدد الصلاحيات المتاحة للموظف داخل لوحة الإدارة ومسارات الوصول المسموحة.
          </p>
        </div>

        {/* Initial Password */}
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            كلمة المرور الأولية <span className="text-rose-500 mr-1">*</span>
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-slate-400">
              <Lock className="w-4 h-4" />
            </div>
            <input
              type={showPassword ? 'text' : 'password'}
              dir="ltr"
              placeholder="••••••••"
              value={initialPassword}
              onChange={(e) => setInitialPassword(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white pr-10 pl-10 py-2.5 text-sm transition-colors focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 placeholder:text-slate-400"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            يجب أن تتكون من 8 خانات على الأقل وتتضمن حروفاً كبيرة وصغيرة وأرقاماً ورموزاً خاصة.
          </p>
        </div>

        {/* Actions Footer */}
        <div className="pt-4 flex items-center justify-end gap-3 border-t border-slate-100 dark:border-slate-800">
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={isLoading}
          >
            إلغاء
          </Button>
          <Button
            type="submit"
            variant="amber"
            isLoading={isLoading}
          >
            إنشاء الحساب وتعيين الصلاحية
          </Button>
        </div>
      </form>
    </Modal>
  );
};
