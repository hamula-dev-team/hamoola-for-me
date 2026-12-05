import React from 'react';
import { Sun, Moon, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../../core/auth/AuthContext';
import { useTheme } from '../../../core/theme/ThemeContext';
import { AdminAvatar3D } from '../ui/Avatar3D';
import { Badge } from '../ui/Badge';

export const AdminHeader: React.FC = () => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="h-17 px-8 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between sticky top-0 z-10 transition-colors">
      {/* Title / Breadcrumbs */}
      <div className="flex items-center gap-3">
        <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">
          بوابة الإدارة المركزية
        </h2>
        <span className="text-slate-300 dark:text-slate-700">•</span>
        <Badge variant="amber" size="sm" dot>
          بيئة تشغيل آمنة
        </Badge>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-4">
        {/* Theme Toggle */}
        <button
          onClick={toggleTheme}
          title={theme === 'dark' ? 'التحويل للنمط الفاتح' : 'التحويل للنمط الداكن'}
          className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>

        <div className="h-5 w-px bg-slate-200 dark:bg-slate-800" />

        {/* User Avatar & Badges */}
        <div className="flex items-center gap-2.5">
          <AdminAvatar3D
            variant={user?.isAdmin ? 'Admin' : 'Reviewer'}
            name={user?.isSuperAdmin ? 'SuperAdmin' : user?.isAdmin ? 'Admin' : 'Reviewer'}
            size="xs"
          />
          {user?.isSuperAdmin ? (
            <Badge variant="warning" size="sm">
              <ShieldCheck className="w-3.5 h-3.5 ml-1 inline" />
              SuperAdmin
            </Badge>
          ) : user?.isAdmin ? (
            <Badge variant="info" size="sm">
              Admin
            </Badge>
          ) : (
            <Badge variant="neutral" size="sm">
              Reviewer
            </Badge>
          )}
        </div>

        {/* Logout Button */}
        <button
          onClick={() => logout()}
          title="تسجيل الخروج"
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>خروج</span>
        </button>
      </div>
    </header>
  );
};
