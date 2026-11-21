/**
 * ============================================================================
 * HAMOULA PLATFORM ADMIN DASHBOARD — INTERACTION COMPONENTS
 * النوافذ المنبثقة، التنبيهات العائمة، القوائم المنسدلة، والإشعارات
 * ============================================================================
 */

(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. إدارة القوائم المنسدلة (Dropdowns Manager)
  // --------------------------------------------------------------------------
  function initDropdowns() {
    const notifBtn = document.getElementById('notifDropdownBtn');
    const notifMenu = document.getElementById('notifDropdownMenu');

    const profileBtn = document.getElementById('profileDropdownBtn');
    const profileMenu = document.getElementById('profileDropdownMenu');

    // تبديل قائمة الإشعارات
    if (notifBtn && notifMenu) {
      notifBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (profileMenu) profileMenu.classList.remove('show');
        notifMenu.classList.toggle('show');
      });
    }

    // تبديل قائمة الملف الشخصي للمدير
    if (profileBtn && profileMenu) {
      profileBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (notifMenu) notifMenu.classList.remove('show');
        profileMenu.classList.toggle('show');
      });
    }

    // إغلاق القوائم عند النقر خارجها
    document.addEventListener('click', (e) => {
      if (notifMenu && !notifMenu.contains(e.target) && notifBtn && !notifBtn.contains(e.target)) {
        notifMenu.classList.remove('show');
      }
      if (profileMenu && !profileMenu.contains(e.target) && profileBtn && !profileBtn.contains(e.target)) {
        profileMenu.classList.remove('show');
      }
    });

    // زر تحديد جميع الإشعارات كمقروءة
    const markAllReadBtn = document.getElementById('markAllReadBtn');
    const notifBadge = document.getElementById('notifBadge');

    if (markAllReadBtn) {
      markAllReadBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const unreadItems = document.querySelectorAll('.notification-item.unread');
        unreadItems.forEach(item => item.classList.remove('unread'));
        if (notifBadge) {
          notifBadge.style.display = 'none';
        }
        window.showToast('مركز الإشعارات', 'تم تحديد كافة الإشعارات كمقروءة بنجاح', 'success');
      });
    }

    // النقر على إشعار فردي يزيل عنه حالة عدم القراءة
    const notifItems = document.querySelectorAll('.notification-item');
    notifItems.forEach(item => {
      item.addEventListener('click', () => {
        if (item.classList.contains('unread')) {
          item.classList.remove('unread');
          updateNotificationBadge();
        }
      });
    });
  }

  function updateNotificationBadge() {
    const remainingUnread = document.querySelectorAll('.notification-item.unread').length;
    const notifBadge = document.getElementById('notifBadge');
    if (notifBadge) {
      if (remainingUnread > 0) {
        notifBadge.textContent = remainingUnread;
        notifBadge.style.display = 'flex';
      } else {
        notifBadge.style.display = 'none';
      }
    }
  }

  // --------------------------------------------------------------------------
  // 2. إدارة النوافذ المنبثقة (Modals Manager)
  // --------------------------------------------------------------------------
  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;

    modal.classList.add('show');
    document.body.style.overflow = 'hidden';
  }

  function closeModal(modalId) {
    const modal = typeof modalId === 'string' ? document.getElementById(modalId) : modalId;
    if (!modal) return;

    modal.classList.remove('show');
    document.body.style.overflow = '';
  }

  // تفويض أحداث إغلاق النوافذ المنبثقة عالمياً (Global Modal Dismiss Delegation)
  document.addEventListener('click', (e) => {
    // 1. النقر على أي زر أو عنصر يحمل data-dismiss="modal"
    const dismissBtn = e.target.closest('[data-dismiss="modal"]');
    if (dismissBtn) {
      e.preventDefault();
      const modal = dismissBtn.closest('.modal-backdrop');
      if (modal) {
        closeModal(modal);
      }
      return;
    }

    // 2. النقر على الخلفية الضبابية خارج صندوق المودال
    if (e.target.classList.contains('modal-backdrop')) {
      closeModal(e.target);
    }
  });

  // إغلاق أي نافذة نشطة بمفتاح Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const openModals = document.querySelectorAll('.modal-backdrop.show');
      openModals.forEach(m => closeModal(m));
    }
  });

  // --------------------------------------------------------------------------
  // 3. نظام التنبيهات العائمة (Toast Notifications System)
  // --------------------------------------------------------------------------
  const toastIcons = {
    success: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
    error: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`,
    warning: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    info: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`
  };

  function showToast(title, message, type = 'info', duration = 4000) {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <div class="toast-icon">${toastIcons[type] || toastIcons.info}</div>
      <div class="toast-content">
        <div class="toast-title">${title}</div>
        <div class="toast-message">${message}</div>
      </div>
      <button type="button" class="toast-close" aria-label="إغلاق التنبيه">
        <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </button>
    `;

    container.appendChild(toast);

    const closeBtn = toast.querySelector('.toast-close');
    const removeToast = () => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(-20px)';
      setTimeout(() => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 200);
    };

    closeBtn.addEventListener('click', removeToast);
    setTimeout(removeToast, duration);
  }

  // --------------------------------------------------------------------------
  // 4. إدارة وضع ملء الشاشة (Fullscreen Manager)
  // --------------------------------------------------------------------------
  function initFullscreen() {
    const fullscreenBtn = document.getElementById('fullscreenToggleBtn');
    const enterIcon = document.getElementById('fullscreenEnterIcon');
    const exitIcon = document.getElementById('fullscreenExitIcon');

    // التحقق من دعم المتصفح للـ Fullscreen API
    const isFullscreenSupported = () => {
      return !!(
        document.fullscreenEnabled ||
        document.webkitFullscreenEnabled ||
        document.mozFullScreenEnabled ||
        document.msFullscreenEnabled
      );
    };

    const isFullscreenActive = () => {
      return !!(
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement ||
        document.msFullscreenElement
      );
    };

    let userInitiated = false;

    // تحديث الواجهة وحالة الأيقونات والـ Tooltip
    function updateFullscreenUI() {
      const inFullscreen = isFullscreenActive();

      if (inFullscreen) {
        if (enterIcon) enterIcon.style.display = 'none';
        if (exitIcon) exitIcon.style.display = 'block';
        if (fullscreenBtn) {
          fullscreenBtn.setAttribute('title', 'الخروج من ملء الشاشة');
          fullscreenBtn.setAttribute('aria-label', 'الخروج من ملء الشاشة');
          fullscreenBtn.classList.add('active');
        }
        document.body.classList.add('is-fullscreen');
        document.documentElement.classList.add('is-fullscreen');
      } else {
        if (enterIcon) enterIcon.style.display = 'block';
        if (exitIcon) exitIcon.style.display = 'none';
        if (fullscreenBtn) {
          fullscreenBtn.setAttribute('title', 'ملء الشاشة');
          fullscreenBtn.setAttribute('aria-label', 'ملء الشاشة');
          fullscreenBtn.classList.remove('active');
        }
        document.body.classList.remove('is-fullscreen');
        document.documentElement.classList.remove('is-fullscreen');
      }

      // إطار لوحة التحكم يغطي الشاشة بالكامل دون أي تحجيم أو تصغير
      const prototypeFrame = document.getElementById('prototypeFrame');
      if (prototypeFrame) {
        prototypeFrame.style.transform = 'none';
      }
    }

    // التبديل بين الدخول والخروج من ملء الشاشة
    function toggleFullscreen() {
      if (!isFullscreenSupported()) {
        window.showToast('ملء الشاشة', 'ملء الشاشة غير مدعوم في هذا المتصفح.', 'warning');
        return;
      }

      userInitiated = true;

      if (!isFullscreenActive()) {
        const docEl = document.documentElement;
        const requestMethod =
          docEl.requestFullscreen ||
          docEl.webkitRequestFullscreen ||
          docEl.mozRequestFullScreen ||
          docEl.msRequestFullscreen;

        if (requestMethod) {
          try {
            const promise = requestMethod.call(docEl);
            if (promise && typeof promise.then === 'function') {
              promise.then(() => {
                window.showToast('ملء الشاشة', 'تم تفعيل وضع ملء الشاشة (إخفاء واجهة المتصفح بالكامل)', 'success');
              }).catch(err => {
                console.warn('Fullscreen request failed:', err);
              });
            } else {
              window.showToast('ملء الشاشة', 'تم تفعيل وضع ملء الشاشة (إخفاء واجهة المتصفح بالكامل)', 'success');
            }
          } catch (err) {
            console.warn('Fullscreen error:', err);
          }
        }
      } else {
        const exitMethod =
          document.exitFullscreen ||
          document.webkitExitFullscreen ||
          document.mozCancelFullScreen ||
          document.msExitFullscreen;

        if (exitMethod) {
          try {
            const promise = exitMethod.call(document);
            if (promise && typeof promise.then === 'function') {
              promise.then(() => {
                window.showToast('ملء الشاشة', 'تم الخروج من وضع ملء الشاشة', 'info');
              }).catch(err => {
                console.warn('Exit fullscreen failed:', err);
              });
            } else {
              window.showToast('ملء الشاشة', 'تم الخروج من وضع ملء الشاشة', 'info');
            }
          } catch (err) {
            console.warn('Exit fullscreen error:', err);
          }
        }
      }
    }

    if (fullscreenBtn) {
      fullscreenBtn.addEventListener('click', toggleFullscreen);
    }

    // دعم مفتاح F11 ومفتاح Esc
    document.addEventListener('keydown', (e) => {
      if (e.key === 'F11') {
        // نترك المتصفح يتعامل مع F11 تلقائياً ولكن نحدث واجهة الزر عبر حدث fullscreenchange
      }
    });

    // الاستماع لحدث fullscreenchange (بما في ذلك الضغط على Esc أو اختصارات المتصفح F11)
    const fsEvents = ['fullscreenchange', 'webkitfullscreenchange', 'mozfullscreenchange', 'MSFullscreenChange'];
    fsEvents.forEach(evt => {
      document.addEventListener(evt, () => {
        const wasInFullscreen = document.body.classList.contains('is-fullscreen');
        updateFullscreenUI();
        const nowInFullscreen = isFullscreenActive();

        // إذا خرج المستخدم عبر Esc ولم تكن العملية عبر الزر مباشرة، أظهر Toast الخروج
        if (wasInFullscreen && !nowInFullscreen && !userInitiated) {
          window.showToast('ملء الشاشة', 'تم الخروج من وضع ملء الشاشة', 'info');
        }
        userInitiated = false;
      });
    });

    updateFullscreenUI();

    window.HamoulaFullscreen = {
      toggle: toggleFullscreen,
      isActive: isFullscreenActive,
      isSupported: isFullscreenSupported
    };
  }

  // --------------------------------------------------------------------------
  // 5. تصدير الدوال للاستخدام العام
  // --------------------------------------------------------------------------
  window.openModal = openModal;
  window.closeModal = closeModal;
  window.showToast = showToast;

  window.HamoulaComponents = {
    openModal,
    closeModal
  };

  window.HamoulaToast = {
    show: (titleOrMsg, msgOrType, type = 'info') => {
      if (typeof msgOrType === 'undefined' || msgOrType === 'success' || msgOrType === 'info' || msgOrType === 'warning' || msgOrType === 'error') {
        window.showToast('منصة حمولة', titleOrMsg, msgOrType || 'info');
      } else {
        window.showToast(titleOrMsg, msgOrType, type);
      }
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initDropdowns();
      initFullscreen();
    });
  } else {
    initDropdowns();
    initFullscreen();
  }
})();
