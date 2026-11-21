/**
 * ============================================================================
 * HAMOULA PLATFORM ADMIN DASHBOARD — THEME CONTROLLER (إدارة المظهر)
 * القواعد الصارمة:
 * 1. النمط الافتراضي عند أول تشغيل هو: النمط الفاتح (Light Mode).
 * 2. التبديل الفوري عند النقر بين الفاتح والداكن.
 * 3. الحفظ الدائم للتفضيل في localStorage.
 * ============================================================================
 */

(function () {
  'use strict';

  const STORAGE_KEY = 'hamoula_admin_theme';
  const THEME_LIGHT = 'light';
  const THEME_DARK = 'dark';

  /**
   * تطبيق الثيم على وسم <html> وتحديث زر التبديل
   * @param {string} theme - 'light' أو 'dark'
   */
  function applyTheme(theme) {
    const htmlEl = document.documentElement;
    const toggleBtn = document.getElementById('themeToggleBtn');
    const toggleIcon = document.getElementById('themeToggleIcon');
    const toggleText = document.getElementById('themeToggleText');

    if (theme === THEME_DARK) {
      htmlEl.setAttribute('data-theme', 'dark');
      if (toggleIcon) toggleIcon.textContent = '🌙';
      if (toggleText) toggleText.textContent = 'النمط الداكن';
      if (toggleBtn) {
        toggleBtn.setAttribute('title', 'التبديل إلى النمط الفاتح');
        toggleBtn.setAttribute('aria-label', 'التبديل إلى النمط الفاتح');
      }
    } else {
      htmlEl.removeAttribute('data-theme');
      if (toggleIcon) toggleIcon.textContent = '☀️';
      if (toggleText) toggleText.textContent = 'النمط الفاتح';
      if (toggleBtn) {
        toggleBtn.setAttribute('title', 'التبديل إلى النمط الداكن');
        toggleBtn.setAttribute('aria-label', 'التبديل إلى النمط الداكن');
      }
    }

    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (e) {
      console.warn('تعذر حفظ تفضيل المظهر في localStorage', e);
    }
  }

  /**
   * الحصول على الثيم المحفوظ أو البدء بالنمط الفاتح افتراضياً
   * @returns {string}
   */
  function getInitialTheme() {
    try {
      const savedTheme = localStorage.getItem(STORAGE_KEY);
      if (savedTheme === THEME_DARK) {
        return THEME_DARK;
      }
    } catch (e) {
      // تجاهل أخطاء التخزين
    }
    // النمط الفاتح هو الافتراضي الصارم
    return THEME_LIGHT;
  }

  /**
   * تبديل الثيم الحالي
   */
  function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? THEME_DARK : THEME_LIGHT;
    const nextTheme = currentTheme === THEME_LIGHT ? THEME_DARK : THEME_LIGHT;
    applyTheme(nextTheme);

    // إشعار مستمعي الأحداث
    window.dispatchEvent(new CustomEvent('hamoula:themeChange', { detail: { theme: nextTheme } }));
  }

  // التهيئة الفورية قبل اكتمال تحميل DOM لتفادي وميض الشاشة
  const initialTheme = getInitialTheme();
  applyTheme(initialTheme);

  // ربط الأحداث بعد اكتمال تحميل الـ DOM
  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(initialTheme);

    const toggleBtn = document.getElementById('themeToggleBtn');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', toggleTheme);
    }
  });

  // إتاحة الدالة عالمياً
  window.HamoulaTheme = {
    apply: applyTheme,
    toggle: toggleTheme,
    get: () => document.documentElement.getAttribute('data-theme') === 'dark' ? THEME_DARK : THEME_LIGHT
  };
})();
