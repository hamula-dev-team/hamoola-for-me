import React from 'react';

export interface AdminSessionEvictionDetails {
  errorCode: string;
  reason?: string;
  message: string;
  replacementDeviceName?: string;
  replacedAtUtc?: string;
}

interface AdminSessionEvictionModalProps {
  eviction: AdminSessionEvictionDetails;
  onConfirm: () => void;
}

export const AdminSessionEvictionModal: React.FC<AdminSessionEvictionModalProps> = ({ eviction, onConfirm }) => {
  const isNewLogin = eviction.errorCode === 'SESSION_TERMINATED_BY_NEW_LOGIN';
  const isRevokedByAdmin = eviction.errorCode === 'SESSION_REVOKED_BY_ADMIN';

  const formattedTime = eviction.replacedAtUtc
    ? new Date(eviction.replacedAtUtc).toLocaleString('ar-YE', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl text-center animate-in fade-in zoom-in-95 duration-200">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-red-600">
          {isNewLogin ? (
            <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          ) : isRevokedByAdmin ? (
            <svg className="h-8 w-8 text-amber-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          ) : (
            <svg className="h-8 w-8 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          )}
        </div>

        <h3 className="text-xl font-bold text-gray-900">
          {isNewLogin
            ? 'تسجيل دخول موظف من جهاز آخر'
            : isRevokedByAdmin
            ? 'تم إنهاء الجلسة الإدارية'
            : 'انتهت صلاحية الجلسة الإدارية'}
        </h3>

        <p className="mt-2 text-sm leading-relaxed text-gray-600">
          {isNewLogin
            ? 'تم تسجيل الدخول إلى حسابك الإداري من جهاز آخر، وتم إنهاء جلستك النشطة على هذا المتصفح لحماية بوابة الإدارة.'
            : isRevokedByAdmin
            ? 'تم إنهاء جلستك الإدارية بواسطة المشرف العام.'
            : 'انتهت صلاحية جلستك الإدارية، يرجى تسجيل الدخول مجدداً.'}
        </p>

        {isNewLogin && eviction.replacementDeviceName && (
          <div className="mt-4 rounded-xl border border-gray-100 bg-gray-50 p-3.5 text-right text-xs">
            <div className="flex justify-between items-center text-gray-600">
              <span className="font-semibold text-gray-800">{eviction.replacementDeviceName}</span>
              <span>الجهاز البديل:</span>
            </div>
            {formattedTime && (
              <div className="mt-2 flex justify-between items-center text-gray-500 border-t border-gray-200/60 pt-2">
                <span>{formattedTime}</span>
                <span>توقيت الدخول:</span>
              </div>
            )}
          </div>
        )}

        {isNewLogin && (
          <div className="mt-3.5 rounded-lg bg-amber-50 p-3 text-right text-xs text-amber-800 border border-amber-200/60">
            ⚠️ إذا لم تكن أنت، يرجى إبلاغ مسؤول الأمان في حمولة وتغيير كلمة المرور فوراً.
          </div>
        )}

        <div className="mt-6">
          <button
            onClick={onConfirm}
            className="w-full rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 transition"
          >
            الانتقال لتسجيل الدخول
          </button>
        </div>
      </div>
    </div>
  );
};
