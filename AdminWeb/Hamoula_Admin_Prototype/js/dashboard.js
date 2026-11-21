/**
 * ============================================================================
 * HAMOULA PLATFORM ADMIN DASHBOARD — SCREEN 01: DASHBOARD ENGINE
 * محرك تشغيل لوحة التحكم — محاكاة البيانات التشغيلية والتفاعلات الحية
 * المعمارية: Data → State → Rendering → Interaction
 * ============================================================================
 */

(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. DATA LAYER (طبقة البيانات التشغيلية التجريبية — Demo Data)
  // --------------------------------------------------------------------------
  const dashboardData = {
    lastUpdated: new Date(),
    kpis: [
      {
        id: 'users',
        title: 'المستخدمون المسجلون',
        value: '1,248',
        sub: '+24 حساب هذا الأسبوع',
        route: 'accounts',
        type: 'info',
        actionText: 'عرض التفاصيل',
        icon: `<svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2.2" fill="none"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>`
      },
      {
        id: 'pendingVerification',
        title: 'الحسابات بانتظار التحقق',
        value: '14',
        sub: 'تتطلب مراجعة الوثائق',
        route: 'verification',
        type: 'warning',
        status: 'warning',
        actionText: 'مراجعة الآن',
        icon: `<svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2.2" fill="none"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/></svg>`
      },
      {
        id: 'activeRequests',
        title: 'طلبات النقل النشطة',
        value: '86',
        sub: 'متاحة للمتابعة والتفاوض',
        route: 'transportRequests',
        type: 'requests',
        actionText: 'متابعة الطلبات',
        icon: `<svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2.2" fill="none"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>`
      },
      {
        id: 'activeTrips',
        title: 'الرحلات الجارية',
        value: '52',
        sub: 'في مراحل التنفيذ الحالية',
        route: 'trips',
        type: 'trips',
        actionText: 'خريطة / متابعة الرحلات',
        icon: `<svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2.2" fill="none"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>`
      },
      {
        id: 'pendingFinance',
        title: 'العمليات المالية المعلقة',
        value: '18',
        sub: 'إيداعات وتسويات تحتاج إلى فحص',
        route: 'settlements',
        type: 'finance',
        status: 'warning',
        actionText: 'فحص العمليات',
        icon: `<svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2.2" fill="none"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>`
      },
      {
        id: 'openSupport',
        title: 'طلبات الدعم المفتوحة',
        value: '7',
        sub: 'تتطلب الرد والمعالجة',
        route: 'support',
        type: 'support',
        status: 'danger',
        actionText: 'فتح صندوق الدعم',
        icon: `<svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2.2" fill="none"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`
      }
    ],
    priorityItems: [
      {
        id: 'p1',
        title: 'مراجعة طلبات التوثيق',
        badge: '14 طلب',
        actionLabel: 'مراجعة الآن',
        route: 'verification',
        severity: 'warning'
      },
      {
        id: 'p2',
        title: 'حالات استثنائية',
        badge: '3 حالات',
        actionLabel: 'عرض الحالات',
        route: 'exceptions',
        severity: 'danger'
      },
      {
        id: 'p3',
        title: 'تسويات مالية معلقة',
        badge: '8 عمليات',
        actionLabel: 'مراجعة العمليات',
        route: 'settlements',
        severity: 'warning'
      },
      {
        id: 'p4',
        title: 'طلبات دعم مفتوحة',
        badge: '7 طلبات',
        actionLabel: 'فتح صندوق الدعم',
        route: 'support',
        severity: 'danger'
      }
    ],
    recentActivity: [
      {
        ref: 'VR-1049',
        activity: 'توثيق حساب',
        party: 'سائق: فهد الشميري',
        status: 'بانتظار الاعتماد',
        statusType: 'warning',
        time: 'اليوم، 10:24 ص',
        actionText: 'مراجعة الوثائق',
        route: 'verification',
        note: 'ترخيص قاطرة مسطحة (ص-1049-نقل) مع وثيقة فحص الهيئة بانتظار التدقيق الإداري'
      },
      {
        ref: 'TR-2086',
        activity: 'طلب نقل',
        party: 'طالب خدمة: مؤسسة النور',
        status: 'نشط',
        statusType: 'success',
        time: 'اليوم، 09:52 ص',
        actionText: 'عرض الطلب',
        route: 'transportRequests',
        note: 'طلب نقل بضائع تجارية مجزأة من صنعاء إلى ميناء الحديدة'
      },
      {
        ref: 'AG-0731',
        activity: 'اتفاق',
        party: 'عملية نقل: أسمنت 40 طن',
        status: 'بانتظار الدفع',
        statusType: 'warning',
        time: 'أمس، 08:41 م',
        actionText: 'عرض الاتفاق',
        route: 'agreements',
        note: 'تم التوافق المتبادل على شروط الشحنة وبانتظار تأكيد إيداع الضمان المالي'
      },
      {
        ref: 'PAY-4521',
        activity: 'عملية مالية',
        party: 'حساب مستخدم: شركة الصقر',
        status: 'معلقة',
        statusType: 'warning',
        time: 'أمس، 06:20 م',
        actionText: 'مراجعة العملية',
        route: 'recharge',
        note: 'سند إيداع بنكي لشحن رصيد المحفظة بمبلغ 250,000 ر.ي بانتظار مطابقة الإشعار'
      },
      {
        ref: 'SUP-0187',
        activity: 'طلب دعم',
        party: 'مستخدم: سالم باوزير',
        status: 'مفتوح',
        statusType: 'danger',
        time: 'أمس، 04:15 م',
        actionText: 'عرض الطلب',
        route: 'support',
        note: 'بلاغ طارئ حول عطل ميكانيكي في شاحنة نقل في مسار نقيل يسلح'
      }
    ],
    alerts: [
      {
        severity: 'warning',
        title: '14 حسابًا بانتظار مراجعة بيانات التحقق.',
        time: 'منذ 15 دقيقة',
        actionText: 'تدقيق',
        route: 'verification'
      },
      {
        severity: 'info',
        title: 'توجد 18 عملية مالية معلقة.',
        time: 'منذ 45 دقيقة',
        actionText: 'فحص',
        route: 'settlements'
      },
      {
        severity: 'danger',
        title: '3 حالات استثنائية تحتاج إلى تدخل إداري.',
        time: 'منذ ساعة',
        actionText: 'معالجة',
        route: 'exceptions'
      },
      {
        severity: 'success',
        title: 'تمت معالجة جميع طلبات الدعم الحرجة بنجاح.',
        time: 'منذ ساعتين',
        actionText: '',
        route: ''
      }
    ],
    quickActions: [
      { title: 'إدارة الحسابات', route: 'accounts', icon: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8z' },
      { title: 'التحقق والاعتماد', route: 'verification', icon: 'M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M16 11l2 2 4-4' },
      { title: 'طلبات النقل', route: 'transportRequests', icon: 'M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z' },
      { title: 'متابعة الرحلات', route: 'trips', icon: 'M1 3h15v13H1z M16 8h4l3 3v5h-7V8z' },
      { title: 'التسويات المالية', route: 'settlements', icon: 'M12 1v22 M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6' },
      { title: 'صندوق الدعم', route: 'support', icon: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z' }
    ]
  };

  // --------------------------------------------------------------------------
  // 2. STATE LAYER (إدارة حالات الواجهة)
  // --------------------------------------------------------------------------
  let dashboardState = {
    status: 'default', // 'default' | 'loading' | 'error' | 'refreshing'
    emptySections: {
      priority: false,
      activity: false,
      alerts: false
    }
  };

  /**
   * الحصول على مسار الشاشة عبر خريطة المسارات المركزية
   */
  function getRoute(routeName) {
    if (window.HamoulaNav && window.HamoulaNav.ROUTES && window.HamoulaNav.ROUTES[routeName]) {
      return window.HamoulaNav.ROUTES[routeName];
    }
    return routeName || 'dashboard';
  }

  // --------------------------------------------------------------------------
  // 3. RENDERING LAYER (طبقة التوليد والعرض)
  // --------------------------------------------------------------------------

  /**
   * حساب نص التوقيت النسبي لآخر تحديث
   */
  function formatRelativeTime(date) {
    if (!date) return 'منذ لحظات';
    const seconds = Math.floor((new Date() - date) / 1000);
    if (seconds < 10) return 'الآن';
    if (seconds < 60) return `منذ ${seconds} ثانية`;
    const minutes = Math.floor(seconds / 60);
    if (minutes === 1) return 'منذ دقيقة';
    if (minutes === 2) return 'منذ دقيقتين';
    if (minutes <= 10) return `منذ ${minutes} دقائق`;
    return `منذ ${minutes} دقيقة`;
  }

  function updateTimestampDisplay() {
    const el = document.getElementById('dashboardLastUpdatedText');
    if (el) {
      if (dashboardState.status === 'refreshing') {
        el.textContent = 'جاري تحديث البيانات...';
      } else {
        el.textContent = `آخر تحديث: ${formatRelativeTime(dashboardData.lastUpdated)}`;
      }
    }
  }

  /**
   * توليد شريط الإجراءات ذات الأولوية (Priority Attention Panel)
   */
  function renderPriorityPanel() {
    const container = document.getElementById('priorityPanelContainer');
    if (!container) return;

    if (dashboardState.emptySections.priority || dashboardData.priorityItems.length === 0) {
      container.innerHTML = `
        <div class="priority-empty-state">
          <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" fill="none"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          <span>لا توجد إجراءات إدارية معلقة تحتاج إلى تدخل فوري حالياً. كافة العمليات منتظمة.</span>
        </div>
      `;
      return;
    }

    const itemsHtml = dashboardData.priorityItems.map(item => `
      <div class="priority-item-card priority-${item.severity}">
        <div class="priority-item-header">
          <span class="priority-item-badge">${item.badge}</span>
          <span class="priority-pulse-dot"></span>
        </div>
        <div class="priority-item-title">${item.title}</div>
        <button type="button" class="priority-item-action" data-nav="${getRoute(item.route)}">
          <span>${item.actionLabel}</span>
          <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="15 18 9 12 15 6"></polyline></svg>
        </button>
      </div>
    `).join('');

    container.innerHTML = `
      <div class="priority-panel-box">
        <div class="priority-panel-header">
          <div class="priority-panel-heading">
            <span class="badge badge-warning">تنبيه رقابي</span>
            <h3 class="priority-panel-title">إجراءات إدارية ذات أولوية</h3>
          </div>
          <p class="priority-panel-desc">توجد عناصر تشغيلية معلقة تتطلب فحصاً وتدخلاً إدارياً مباشراً</p>
        </div>
        <div class="priority-items-grid">
          ${itemsHtml}
        </div>
      </div>
    `;

    // ربط أحداث النقر
    container.querySelectorAll('[data-nav]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const route = btn.getAttribute('data-nav');
        window.HamoulaNav.navigateTo(route);
      });
    });
  }

  /**
   * توليد بطاقات المؤشرات التشغيلية الست (KPI Cards)
   */
  function renderKpis() {
    const container = document.getElementById('kpisGridContainer');
    if (!container) return;

    container.innerHTML = dashboardData.kpis.map(kpi => `
      <div class="metric-card metric-${kpi.id}" tabindex="0" role="button" data-nav="${getRoute(kpi.route)}" aria-label="${kpi.title}: ${kpi.value}">
        <div class="metric-header">
          <div class="metric-info">
            <span class="metric-label">${kpi.title}</span>
            <span class="metric-value">${kpi.value}</span>
          </div>
          <div class="metric-icon-wrap">
            ${kpi.icon}
          </div>
        </div>
        <div class="metric-meta">
          <span class="badge ${kpi.status ? 'badge-' + kpi.status : 'badge-neutral'}">${kpi.sub}</span>
          <span class="metric-badge-link">${kpi.actionText} ←</span>
        </div>
      </div>
    `).join('');

    // ربط النقر والتنقل عبر لوحة المفاتيح
    container.querySelectorAll('.metric-card').forEach(card => {
      const handleAction = () => {
        const route = card.getAttribute('data-nav');
        window.HamoulaNav.navigateTo(route);
      };
      card.addEventListener('click', handleAction);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleAction();
        }
      });
    });
  }

  /**
   * توليد جدول أحدث 5 عمليات تشغيلية ومالية
   */
  function renderRecentActivity() {
    const tbody = document.getElementById('activityTableBody');
    const container = document.getElementById('activitySectionContainer');
    if (!tbody || !container) return;

    if (dashboardState.emptySections.activity || dashboardData.recentActivity.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align: center; padding: 40px; color: var(--text-muted);">
            <div style="display: flex; flex-direction: column; align-items: center; gap: 8px;">
              <svg viewBox="0 0 24 24" width="32" height="32" stroke="currentColor" stroke-width="1.8" fill="none"><circle cx="12" cy="12" r="10"/><path d="M8 12h8"/></svg>
              <span>لا توجد سجلات تشغيلية مسجلة حالياً</span>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = dashboardData.recentActivity.map((row, idx) => `
      <tr class="activity-clickable-row" data-row-index="${idx}" tabindex="0" title="انقر لمعاينة ملخص العملية الإدارية">
        <td><strong class="ref-badge">${row.ref}</strong></td>
        <td>${row.activity}</td>
        <td>${row.party}</td>
        <td><span class="badge badge-${row.statusType}"><span class="badge-dot"></span>${row.status}</span></td>
        <td class="text-muted-cell">${row.time}</td>
        <td>
          <button type="button" class="btn btn-sm btn-outline row-action-btn" data-row-index="${idx}">
            ${row.actionText}
          </button>
        </td>
      </tr>
    `).join('');

    // النقر على الصف أو زر الإجراء يفتح نافذة المعاينة السريعة الموجزة
    tbody.querySelectorAll('.activity-clickable-row').forEach(tr => {
      const idx = tr.getAttribute('data-row-index');
      const item = dashboardData.recentActivity[idx];

      const triggerModal = (e) => {
        e.stopPropagation();
        openQuickSummaryModal(item);
      };

      tr.addEventListener('click', triggerModal);
      tr.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          triggerModal(e);
        }
      });

      const btn = tr.querySelector('.row-action-btn');
      if (btn) {
        btn.addEventListener('click', triggerModal);
      }
    });
  }

  /**
   * توليد التنبيهات التشغيلية
   */
  function renderAlerts() {
    const container = document.getElementById('operationalAlertsList');
    if (!container) return;

    if (dashboardState.emptySections.alerts || dashboardData.alerts.length === 0) {
      container.innerHTML = `
        <div style="padding: 20px; text-align: center; color: var(--text-muted); font-size: var(--font-size-xs);">
          لا توجد تنبيهات تشغيلية نشطة حالياً.
        </div>
      `;
      return;
    }

    container.innerHTML = dashboardData.alerts.map(alert => `
      <div class="operational-alert-card alert-${alert.severity}">
        <div class="alert-icon-wrap">
          ${getAlertIcon(alert.severity)}
        </div>
        <div class="alert-content">
          <span class="alert-text">${alert.title}</span>
          <span class="alert-time">${alert.time}</span>
        </div>
        ${alert.actionText ? `
          <button type="button" class="btn btn-sm btn-outline alert-action-btn" data-nav="${getRoute(alert.route)}">
            ${alert.actionText}
          </button>
        ` : ''}
      </div>
    `).join('');

    container.querySelectorAll('.alert-action-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const route = btn.getAttribute('data-nav');
        window.HamoulaNav.navigateTo(route);
      });
    });
  }

  function getAlertIcon(severity) {
    if (severity === 'danger') {
      return `<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`;
    }
    if (severity === 'warning') {
      return `<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`;
    }
    if (severity === 'success') {
      return `<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;
    }
    return `<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
  }

  /**
   * توليد الإجراءات الإدارية السريعة
   */
  function renderQuickActions() {
    const container = document.getElementById('quickActionsGrid');
    if (!container) return;

    container.innerHTML = dashboardData.quickActions.map(action => `
      <button type="button" class="quick-action-pill" data-nav="${getRoute(action.route)}">
        <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none">
          <path d="${action.icon}"/>
        </svg>
        <span>${action.title}</span>
      </button>
    `).join('');

    container.querySelectorAll('.quick-action-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        const route = btn.getAttribute('data-nav');
        window.HamoulaNav.navigateTo(route);
      });
    });
  }

  /**
   * عرض هيكل التحميل العظمي (Skeleton Loading State)
   */
  function renderSkeletonLoading() {
    const kpisContainer = document.getElementById('kpisGridContainer');
    const tbody = document.getElementById('activityTableBody');
    if (!kpisContainer || !tbody) return;

    kpisContainer.innerHTML = Array(6).fill(0).map(() => `
      <div class="metric-card skeleton-card">
        <div class="skeleton-shimmer skeleton-title" style="width: 50%; height: 14px; margin-bottom: 12px;"></div>
        <div class="skeleton-shimmer skeleton-value" style="width: 40%; height: 32px; margin-bottom: 14px;"></div>
        <div class="skeleton-shimmer skeleton-sub" style="width: 70%; height: 12px;"></div>
      </div>
    `).join('');

    tbody.innerHTML = Array(5).fill(0).map(() => `
      <tr>
        <td><div class="skeleton-shimmer" style="width: 70px; height: 18px;"></div></td>
        <td><div class="skeleton-shimmer" style="width: 90px; height: 16px;"></div></td>
        <td><div class="skeleton-shimmer" style="width: 140px; height: 16px;"></div></td>
        <td><div class="skeleton-shimmer" style="width: 80px; height: 18px; border-radius: 99px;"></div></td>
        <td><div class="skeleton-shimmer" style="width: 100px; height: 14px;"></div></td>
        <td><div class="skeleton-shimmer" style="width: 85px; height: 28px; border-radius: 6px;"></div></td>
      </tr>
    `).join('');
  }

  /**
   * عرض واجهة الخطأ مع زر إعادة المحاولة (Error State)
   */
  function renderErrorState() {
    const mainView = document.getElementById('dashboardMainContentArea');
    if (!mainView) return;

    mainView.style.display = 'none';
    let errorBox = document.getElementById('dashboardErrorStateBox');
    if (!errorBox) {
      errorBox = document.createElement('div');
      errorBox.id = 'dashboardErrorStateBox';
      errorBox.className = 'dashboard-error-box';
      mainView.parentNode.insertBefore(errorBox, mainView);
    }

    errorBox.style.display = 'flex';
    errorBox.innerHTML = `
      <div class="error-box-content">
        <div class="error-icon-circle">
          <svg viewBox="0 0 24 24" width="36" height="36" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
        </div>
        <h3 class="error-box-title">تعذر تحميل بيانات لوحة التحكم</h3>
        <p class="error-box-desc">حدث خطأ أثناء جلب المؤشرات والبيانات التشغيلية. يرجى المحاولة مرة أخرى أو فحص حالة الاتصال.</p>
        <button type="button" class="btn btn-primary" id="btnRetryDashboard">
          <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
          <span>إعادة المحاولة</span>
        </button>
      </div>
    `;

    document.getElementById('btnRetryDashboard').addEventListener('click', () => {
      errorBox.style.display = 'none';
      mainView.style.display = 'block';
      refreshDashboard();
    });
  }

  /**
   * المنسق الرئيسي لعرض لوحة التحكم بالكامل (Master Orchestrator)
   */
  function renderDashboard() {
    renderPriorityPanel();
    renderKpis();
    renderRecentActivity();
    renderAlerts();
    renderQuickActions();
    updateTimestampDisplay();
  }

  // --------------------------------------------------------------------------
  // 4. INTERACTION LAYER (إدارة التفاعلات والإجراءات)
  // --------------------------------------------------------------------------

  /**
   * إجراء تحديث البيانات التشغيلية مع المؤثرات التفاعلية
   */
  function refreshDashboard() {
    const btn = document.getElementById('btnRefreshDashboard');
    const icon = document.getElementById('refreshIcon');
    if (!btn) return;

    // حالة التحميل للزر
    btn.disabled = true;
    dashboardState.status = 'refreshing';
    updateTimestampDisplay();
    if (icon) icon.classList.add('spinning');

    // محاكاة استدعاء خفيف للبيانات
    setTimeout(() => {
      dashboardData.lastUpdated = new Date();
      dashboardState.status = 'default';

      if (icon) icon.classList.remove('spinning');
      btn.disabled = false;

      renderDashboard();

      window.showToast(
        'تم تحديث البيانات',
        'تم تحديث مؤشرات لوحة التحكم بنجاح وفق أحدث الأنشطة التشغيلية.',
        'success'
      );
    }, 650);
  }

  /**
   * نافذة المعاينة السريعة الموجزة (Quick Summary Modal)
   * مبدأ: Dashboard = Monitoring & Navigation, Detail Screen = Full Management
   */
  function openQuickSummaryModal(item) {
    const modalTitle = document.getElementById('quickModalTitle');
    const modalBody = document.getElementById('quickModalBody');
    const btnFullDetails = document.getElementById('btnQuickModalFullDetails');

    if (modalTitle) modalTitle.textContent = `ملخص العملية الإدارية: ${item.ref}`;
    if (modalBody) {
      modalBody.innerHTML = `
        <div class="quick-summary-grid">
          <div class="summary-row">
            <span class="summary-key">رقم المرجع:</span>
            <span class="summary-val"><strong>${item.ref}</strong></span>
          </div>
          <div class="summary-row">
            <span class="summary-key">نوع النشاط:</span>
            <span class="summary-val">${item.activity}</span>
          </div>
          <div class="summary-row">
            <span class="summary-key">الطرف المعني:</span>
            <span class="summary-val">${item.party}</span>
          </div>
          <div class="summary-row">
            <span class="summary-key">الحالة الحالية:</span>
            <span class="summary-val"><span class="badge badge-${item.statusType}"><span class="badge-dot"></span>${item.status}</span></span>
          </div>
          <div class="summary-row">
            <span class="summary-key">التاريخ والوقت:</span>
            <span class="summary-val">${item.time}</span>
          </div>
        </div>
        <div class="summary-note-box">
          <span class="note-label">ملاحظات المتابعة:</span>
          <p class="note-text">${item.note}</p>
        </div>
      `;
    }

    if (btnFullDetails) {
      btnFullDetails.onclick = () => {
        window.closeModal('quickDetailModal');
        window.HamoulaNav.navigateTo(getRoute(item.route));
      };
    }

    window.openModal('quickDetailModal');
  }

  /**
   * إدارة وتصدير التقرير التشغيلي (Export Report Modal)
   */
  function initExportModal() {
    const btnExportTrigger = document.getElementById('btnExportReportTrigger');
    const btnSubmitExport = document.getElementById('btnSubmitExportReport');

    if (btnExportTrigger) {
      btnExportTrigger.addEventListener('click', () => {
        window.openModal('exportReportModal');
      });
    }

    if (btnSubmitExport) {
      btnSubmitExport.addEventListener('click', () => {
        const originalText = btnSubmitExport.innerHTML;
        btnSubmitExport.disabled = true;
        btnSubmitExport.innerHTML = `
          <svg class="spinning" viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10" stroke-opacity="0.25"/><path d="M12 2a10 10 0 0 1 10 10"/></svg>
          <span>جاري تجهيز التقرير...</span>
        `;

        // محاكاة توليد التقرير
        setTimeout(() => {
          btnSubmitExport.disabled = false;
          btnSubmitExport.innerHTML = originalText;
          window.closeModal('exportReportModal');

          window.showToast(
            'تم إنشاء التقرير',
            'تم تجهيز التقرير التشغيلي وتجهيز ملف التحميل بنجاح.',
            'success'
          );
        }, 750);
      });
    }
  }

  // --------------------------------------------------------------------------
  // 5. INITIALIZATION & EXPORTS
  // --------------------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', () => {
    // ربط زر التحديث
    const btnRefresh = document.getElementById('btnRefreshDashboard');
    if (btnRefresh) {
      btnRefresh.addEventListener('click', refreshDashboard);
    }

    // زر عرض السجل الكامل من أسفل الجدول
    const btnViewAllLogs = document.getElementById('btnViewAllOperationalLogs');
    if (btnViewAllLogs) {
      btnViewAllLogs.addEventListener('click', () => {
        window.HamoulaNav.navigateTo(getRoute('operationalLogs'));
      });
    }

    initExportModal();
    renderDashboard();

    // تحديث التوقيت النسبي دورياً كل 10 ثوانٍ
    setInterval(updateTimestampDisplay, 10000);
  });

  // إتاحة الكائن عالمياً للاختبار والتفاعل
  window.HamoulaDashboard = {
    data: dashboardData,
    state: dashboardState,
    refresh: refreshDashboard,
    render: renderDashboard,
    simulateError: renderErrorState,
    simulateLoading: () => {
      renderSkeletonLoading();
      setTimeout(renderDashboard, 1000);
    },
    reset: () => {
      dashboardState.status = 'default';
      dashboardState.emptySections = { priority: false, activity: false, alerts: false };
      renderDashboard();
    }
  };
})();
