import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, UserCheck, ShieldCheck, Truck, Users, Building2, Sliders, Layers } from 'lucide-react';
import { useAuth } from '../../../core/auth/AuthContext';
import { cn } from '../../utils/cn';

interface NavItem {
  name: string;
  path: string;
  icon: React.ElementType;
  badge?: string;
  roles?: string[];
}

export const AdminSidebar: React.FC = () => {
  const { user } = useAuth();

  const navItems: NavItem[] = [
    {
      name: 'لوحة التحكم',
      path: '/dashboard',
      icon: LayoutDashboard,
    },
    {
      name: 'التحقق والاعتماد',
      path: '/verifications',
      icon: UserCheck,
      roles: ['VerificationReviewer', 'Admin', 'SuperAdmin'],
    },
    {
      name: 'حسابات المنصة',
      path: '/users',
      icon: Building2,
      roles: ['Admin', 'SuperAdmin'],
    },
    {
      name: 'حوكمة الحمولات والكتالوج',
      path: '/loads-governance',
      icon: Layers,
      roles: ['Admin', 'FinanceAdmin', 'SuperAdmin'],
    },
    {
      name: 'سجلات الرقابة والتدقيق',
      path: '/audit-logs',
      icon: ShieldCheck,
      roles: ['Admin', 'SuperAdmin'],
    },
    {
      name: 'إدارة موظفي النظام',
      path: '/admin-users',
      icon: Users,
      roles: ['SuperAdmin'],
    },
    {
      name: 'إعدادات النظام',
      path: '/settings',
      icon: Sliders,
      roles: ['SuperAdmin'],
    },
  ];

  const visibleItems = navItems.filter((item) => {
    if (!item.roles) return true;
    if (user?.isSuperAdmin) return true;
    return item.roles.some((r) => user?.roles.includes(r));
  });

  return (
    <aside className="w-68 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col shrink-0 h-screen sticky top-0 transition-colors z-20">
      {/* Brand Header */}
      <div className="h-17 px-6 flex items-center gap-3 border-b border-slate-100 dark:border-slate-800">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-md shadow-orange-500/20">
          <Truck className="w-5 h-5" />
        </div>
        <div>
          <h1 className="font-bold text-base text-slate-900 dark:text-white leading-tight">
            حمولة
          </h1>
          <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
            إدارة المنصة
          </span>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
        <div className="px-3 py-2 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
          القائمة الرئيسية
        </div>

        {visibleItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all group select-none',
                  isActive
                    ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 font-semibold border-r-3 border-amber-600 dark:border-amber-500'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-200'
                )
              }
            >
              <Icon className="w-5 h-5 shrink-0 transition-colors" />
              <span className="flex-1">{item.name}</span>
              {item.badge && (
                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-500 text-white">
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer / User Identity Card */}
      <div className="p-4 border-t border-slate-100 dark:border-slate-800">
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold flex items-center justify-center text-xs">
            {user?.roles[0]?.slice(0, 2) || 'AD'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
              {user?.isSuperAdmin
                ? 'المدير العام (SuperAdmin)'
                : user?.isAdmin
                ? 'مسؤول النظام (Admin)'
                : 'مراجع التحقق (Reviewer)'}
            </p>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              {user?.id.slice(0, 8)}...
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
};
