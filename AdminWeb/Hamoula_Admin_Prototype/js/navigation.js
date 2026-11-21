/**
 * ============================================================================
 * HAMOULA PLATFORM ADMIN DASHBOARD — NAVIGATION & ROUTING
 * نظام التنقل والمسار الخفيف (Lightweight Hash Routing) وسلوك الشريط الجانبي
 * القواعد المعتمدة:
 * 1. لوحة التحكم ظاهرة دائماً في الأعلى.
 * 2. المجموعات الإدارية مطوية افتراضياً، والمجموعة التي ينتمي لها العنصر النشط فقط تفتح تلقائياً.
 * 3. فتح وإغلاق المجموعات متاح بحرية دون إغلاق إجباري للمجموعات الأخرى.
 * 4. نظام توجيه خفيف (Hash Routing) يغير الصفحة والعنوان والمسار دون كسر الهيكل.
 * ============================================================================
 */

(function () {
  'use strict';

  // سجل تعريف الصفحات الإدارية المعتمدة للمشروع ومجالات اختصاصها الرقابي
  const PAGES_REGISTRY = {
    'dashboard': {
      title: 'لوحة التحكم',
      group: 'الرئيسية',
      subtitle: 'نظرة عامة على عمليات منصة حمولة والمؤشرات التشغيلية',
      isDashboard: true
    },
    'users-accounts': {
      title: 'إدارة الحسابات',
      group: 'المستخدمون',
      subtitle: 'متابعة وإدارة حسابات المنظومة (تجار، سائقون، مكاتب، وشركات نقل) وحالاتها التشغيلية',
      useCase: 'UC_AD_02 — إدارة حسابات المستخدمين'
    },
    'users-verification': {
      title: 'التحقق والاعتماد',
      group: 'المستخدمون',
      subtitle: 'مراجعة وتدقيق وثائق الهوية، التراخيص، وبيانات المركبات للاعتماد أو الرفض الإداري',
      useCase: 'UC_AD_03 — التحقق من بيانات المستخدمين واعتمادهم'
    },
    'vehicle-types': {
      title: 'أنواع المركبات',
      group: 'البيانات الأساسية',
      subtitle: 'إدارة تصنيفات مركبات النقل الثقيل المعتمدة (قاطرات، دينا، شاحنات مبردة، لوبد)',
      useCase: 'UC_AD_04 — إدارة أنواع المركبات والخدمات'
    },
    'service-types': {
      title: 'أنواع الخدمات',
      group: 'البيانات الأساسية',
      subtitle: 'تحديد وتوصيف خيارات نقل البضائع، الشحن المجزأ، والخدمات اللوجستية المساندة',
      useCase: 'UC_AD_04 — إدارة أنواع المركبات والخدمات'
    },
    'vehicles-management': {
      title: 'إدارة المركبات',
      group: 'البيانات الأساسية',
      subtitle: 'إدارة ومتابعة المركبات المسجلة لدى مقدمي الخدمة وحالاتها التشغيلية والاعتمادية',
      useCase: 'UC_AD_04 — إدارة المركبات الفعلية ومقدمي الخدمة'
    },
    'cargo-list': {
      title: 'الحمولات',
      group: 'عمليات النقل',
      subtitle: 'إدارة ومتابعة الحمولات المسجلة في منصة حمولة وحالتها ومواقع التحميل والتسليم',
      useCase: 'UC_AD_05 — إدارة الحمولات وعمليات النقل'
    },
    'transport-requests': {
      title: 'طلبات النقل',
      group: 'عمليات النقل',
      subtitle: 'الإشراف على دورة حياة طلبات النقل المنشورة من التجار وحالات طرحها للسائقين',
      useCase: 'UC_AD_05 — متابعة طلبات النقل'
    },
    'offers-negotiation': {
      title: 'العروض والتفاوض',
      group: 'عمليات النقل',
      subtitle: 'متابعة حركات عروض الأسعار والتفاوض الرقابي بين أطراف النقل دون التدخل المباشر',
      useCase: 'UC_AD_05 — متابعة طلبات النقل'
    },
    'agreements': {
      title: 'الاتفاقات',
      group: 'عمليات النقل',
      subtitle: 'سجل الاتفاقات المبرمة وتأكيدات التعاقد والشروط المتفق عليها لنقل الحمولات',
      useCase: 'UC_AD_05 — متابعة طلبات النقل'
    },
    'trips-monitor': {
      title: 'الرحلات',
      group: 'عمليات النقل',
      subtitle: 'متابعة مسار الرحلات النشطة، محطات التحميل، التسليم، ومطابقة مراحل النقل الميداني',
      useCase: 'UC_AD_06 — متابعة الرحلات وحالاتها'
    },
    'recharge-ops': {
      title: 'عمليات الشحن',
      group: 'العمليات المالية',
      subtitle: 'تدقيق إيداعات المحافظ الإلكترونية، الحوالات البنكية، وشحن الأرصدة الإدارية',
      useCase: 'UC_AD_07 — مراجعة العمليات المالية والتسويات'
    },
    'payments': {
      title: 'المدفوعات',
      group: 'العمليات المالية',
      subtitle: 'مراجعة المبالغ المحتجزة للضمان المالي (Escrow) والمدفوعات المكتملة للرحلات',
      useCase: 'UC_AD_07 — مراجعة العمليات المالية والتسويات'
    },
    'settlements': {
      title: 'التسويات المالية',
      group: 'العمليات المالية',
      subtitle: 'معالجة ومراجعة تسويات مستحقات الناقلين وعمولات المنصة التشغيلية',
      useCase: 'UC_AD_07 — مراجعة العمليات المالية والتسويات'
    },
    'issues-reports': {
      title: 'البلاغات والمشكلات',
      group: 'الحالات والاستثناءات',
      subtitle: 'معالجة بلاغات الأطراف حول الأعطال، تأخر التسليم، أو الخلافات التشغيلية',
      useCase: 'UC_AD_08 — معالجة الحالات الاستثنائية والإلغاءات'
    },
    'cancellations': {
      title: 'الإلغاءات',
      group: 'الحالات والاستثناءات',
      subtitle: 'التدقيق الإداري لطلبات إلغاء الرحلات والتعاقدات ومراجعة شروط وسياسات التعويض',
      useCase: 'UC_AD_08 — معالجة الحالات الاستثنائية والإلغاءات'
    },
    'exceptions': {
      title: 'الحالات الاستثنائية',
      group: 'الحالات والاستثناءات',
      subtitle: 'التدخل الإداري في الأحداث القاهرة، الحوادث، وإعادة توجيه مسارات الحمولات',
      useCase: 'UC_AD_08 — معالجة الحالات الاستثنائية والإلغاءات'
    },
    'support-tickets': {
      title: 'طلبات الدعم',
      group: 'الدعم',
      subtitle: 'إدارة ومعالجة تذاكر الدعم الفني والاستفسارات التشغيلية الموجهة لإدارة المنصة',
      useCase: 'UC_AD_09 — إدارة ومعالجة طلبات الدعم'
    },
    'ratings-review': {
      title: 'مراجعة التقييمات',
      group: 'التقييمات',
      subtitle: 'مراقبة تقييمات السائقين والتجار ومراجعة التقييمات المخالفة لمعايير النزاهة',
      useCase: 'UC_AD_09 — مراجعة التقييمات والمعايير'
    },
    'operational-logs': {
      title: 'السجلات التشغيلية',
      group: 'السجلات',
      subtitle: 'سجل تدقيق الأنشطة التشغيلية وتغيرات حالات الطلبات والرحلات بمرور الوقت',
      useCase: 'UC_AD_10 — مراجعة السجلات التشغيلية والمالية'
    },
    'financial-logs': {
      title: 'السجلات المالية',
      group: 'السجلات',
      subtitle: 'السجل المحاسبي لحركات القيود، الخصومات، والتحويلات المعتمدة في المنصة',
      useCase: 'UC_AD_10 — مراجعة السجلات التشغيلية والمالية'
    },
    'audit-logs': {
      title: 'سجل الإجراءات الإدارية',
      group: 'السجلات',
      subtitle: 'التوثيق الرقابي لقرارات المشرفين والمديرين (تعديل، تجميد حساب، فك نزاع)',
      useCase: 'UC_AD_10 — سجل الإجراءات الإدارية'
    },
    'permissions-management': {
      title: 'إدارة الصلاحيات',
      group: 'الصلاحيات',
      subtitle: 'تعيين وتوزيع الأدوار والصلاحيات لمشرفي وموظفي إدارة منصة حمولة',
      useCase: 'UC_AD_11 — إدارة الصلاحيات وتوزيع الأدوار'
    }
  };

  /**
   * تهيئة عناصر السايدبار المجموعاتية للفتح والطي
   */
  function initSidebarGroups() {
    const groupHeaders = document.querySelectorAll('.nav-group-header');

    groupHeaders.forEach(header => {
      header.addEventListener('click', (e) => {
        e.preventDefault();
        const group = header.closest('.nav-group');
        if (group) {
          group.classList.toggle('open');
        }
      });
    });
  }

  /**
   * تهيئة زر طي/توسيع السايدبار (Compact Mode)
   */
  function initSidebarToggle() {
    const toggleBtn = document.getElementById('sidebarToggleBtn');
    const appContainer = document.querySelector('.app-container');

    if (toggleBtn && appContainer) {
      toggleBtn.addEventListener('click', () => {
        appContainer.classList.toggle('sidebar-collapsed');
      });
    }
  }

  /**
   * إزالة التحديد النشط من كافة الروابط في السايدبار
   */
  function clearActiveNavLinks() {
    document.querySelectorAll('.nav-link, .nav-sub-link').forEach(link => {
      link.classList.remove('active');
    });
  }

  /**
   * تحديث العناوين ومسار التتبع في الشريط العلوي
   * @param {Object} pageInfo 
   */
  function updateHeader(pageInfo) {
    const headerTitle = document.getElementById('headerPageTitle');
    const breadcrumbGroup = document.getElementById('breadcrumbGroup');
    const breadcrumbCurrent = document.getElementById('breadcrumbCurrent');

    if (headerTitle) {
      headerTitle.textContent = pageInfo.title;
    }

    if (breadcrumbGroup) {
      breadcrumbGroup.textContent = pageInfo.group;
    }

    if (breadcrumbCurrent) {
      breadcrumbCurrent.textContent = pageInfo.title;
    }
  }

  /**
   * عرض المحتوى المناسب للصفحة المطلوبة
   * @param {string} pageKey 
   */
  function renderPage(pageKey) {
    const pageInfo = PAGES_REGISTRY[pageKey] || PAGES_REGISTRY['dashboard'];
    
    // تحديث الهيدر والمسار
    updateHeader(pageInfo);

    // تحديث السايدبار
    clearActiveNavLinks();

    const targetLink = document.querySelector(`[data-page="${pageKey}"]`);
    if (targetLink) {
      targetLink.classList.add('active');

      // فتح المجموعة الأب إذا كانت قائمة فرعية
      const parentGroup = targetLink.closest('.nav-group');
      if (parentGroup) {
        parentGroup.classList.add('open');
      }
    }

    // التبديل بين الشاشات التشغيلية المنفذة وشاشة "قيد التصميم" المخصصة
    const dashboardView = document.getElementById('viewDashboard');
    const accountsView = document.getElementById('viewAccounts');
    const verifView = document.getElementById('viewVerification');
    const vehiclesView = document.getElementById('viewVehicleTypes');
    const servicesView = document.getElementById('viewServiceTypes');
    const vehiclesMgmtView = document.getElementById('viewVehiclesManagement');
    const cargoView = document.getElementById('viewCargo');
    const transportRequestsView = document.getElementById('viewTransportRequests');
    const offersNegotiationView = document.getElementById('viewOffersNegotiation');
    const agreementsView = document.getElementById('viewAgreements');
    const tripsView = document.getElementById('viewTrips');
    const rechargeOpsView = document.getElementById('viewRechargeOps');
    const paymentsView = document.getElementById('viewPayments');
    const placeholderView = document.getElementById('viewPlaceholder');

    // إخفاء كافة الشاشات مبدئياً
    if (dashboardView) dashboardView.style.display = 'none';
    if (accountsView) accountsView.style.display = 'none';
    if (verifView) verifView.style.display = 'none';
    if (vehiclesView) vehiclesView.style.display = 'none';
    if (servicesView) servicesView.style.display = 'none';
    if (vehiclesMgmtView) vehiclesMgmtView.style.display = 'none';
    if (cargoView) cargoView.style.display = 'none';
    if (transportRequestsView) transportRequestsView.style.display = 'none';
    if (offersNegotiationView) offersNegotiationView.style.display = 'none';
    if (agreementsView) agreementsView.style.display = 'none';
    if (tripsView) tripsView.style.display = 'none';
    if (rechargeOpsView) rechargeOpsView.style.display = 'none';
    if (paymentsView) paymentsView.style.display = 'none';
    if (placeholderView) placeholderView.style.display = 'none';

    if (pageInfo.isDashboard) {
      if (dashboardView) dashboardView.style.display = 'block';
    } else if (pageKey === 'users-accounts') {
      if (accountsView) {
        accountsView.style.display = 'block';
        if (window.HamoulaAccounts) {
          window.HamoulaAccounts.render();
        }
      }
    } else if (pageKey === 'users-verification') {
      if (verifView) {
        verifView.style.display = 'block';
        if (window.HamoulaVerification) {
          window.HamoulaVerification.render();
        }
      }
    } else if (pageKey === 'vehicle-types') {
      if (vehiclesView) {
        vehiclesView.style.display = 'block';
        if (window.HamoulaVehicles) {
          window.HamoulaVehicles.render();
        }
      }
    } else if (pageKey === 'service-types') {
      if (servicesView) {
        servicesView.style.display = 'block';
        if (window.HamoulaServices) {
          window.HamoulaServices.render();
        }
      }
    } else if (pageKey === 'vehicles-management') {
      if (vehiclesMgmtView) {
        vehiclesMgmtView.style.display = 'block';
        if (window.HamoulaVehiclesManagement) {
          window.HamoulaVehiclesManagement.render();
        }
      }
    } else if (pageKey === 'cargo-list') {
      if (cargoView) {
        cargoView.style.display = 'block';
        if (window.HamoulaCargo) {
          window.HamoulaCargo.render();
        }
      }
    } else if (pageKey === 'transport-requests') {
      if (transportRequestsView) {
        transportRequestsView.style.display = 'block';
        if (window.HamoulaTransportRequests) {
          window.HamoulaTransportRequests.render();
        }
      }
    } else if (pageKey === 'offers-negotiation') {
      if (offersNegotiationView) {
        offersNegotiationView.style.display = 'block';
        if (window.HamoulaOffersNegotiation) {
          window.HamoulaOffersNegotiation.render();
        }
      }
    } else if (pageKey === 'agreements') {
      if (agreementsView) {
        agreementsView.style.display = 'block';
        if (window.HamoulaAgreements) {
          window.HamoulaAgreements.render();
        }
      }
    } else if (pageKey === 'trips-monitor') {
      if (tripsView) {
        tripsView.style.display = 'block';
        if (window.HamoulaTrips) {
          window.HamoulaTrips.render();
        }
      }
    } else if (pageKey === 'recharge-ops') {
      if (rechargeOpsView) {
        rechargeOpsView.style.display = 'block';
        if (window.HamoulaRecharge) {
          window.HamoulaRecharge.render();
        }
      }
    } else if (pageKey === 'payments') {
      if (paymentsView) {
        paymentsView.style.display = 'block';
        if (window.HamoulaPayments) {
          window.HamoulaPayments.render();
        }
      }
    } else {
      if (placeholderView) {
        placeholderView.style.display = 'block';
        
        // تعبئة بيانات الصفحة قيد التصميم
        const pTitle = document.getElementById('placeholderTitle');
        const pSubtitle = document.getElementById('placeholderSubtitle');
        const pBreadcrumb = document.getElementById('placeholderBreadcrumb');
        const pUseCase = document.getElementById('placeholderUseCase');

        if (pTitle) pTitle.textContent = pageInfo.title;
        if (pSubtitle) pSubtitle.textContent = pageInfo.subtitle;
        if (pBreadcrumb) pBreadcrumb.textContent = `${pageInfo.group} / ${pageInfo.title}`;
        if (pUseCase && pageInfo.useCase) pUseCase.textContent = pageInfo.useCase;
      }
    }

    // التمرير إلى أعلى مساحة المحتوى
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /**
   * معالجة تغيير الـ Hash في رابط المتصفح
   */
  function handleHashChange() {
    let hash = window.location.hash.replace('#', '').trim();
    if (!hash || !PAGES_REGISTRY[hash]) {
      hash = 'dashboard';
    }
    renderPage(hash);
  }

  /**
   * تهيئة روابط التنقل في السايدبار
   */
  function initNavLinks() {
    const allLinks = document.querySelectorAll('[data-page]');
    allLinks.forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const pageKey = link.getAttribute('data-page');
        window.location.hash = pageKey;
      });
    });

    window.addEventListener('hashchange', handleHashChange);
  }

  // خريطة المسارات المركزية المعتمدة (Centralized Route Map)
  const ROUTES = {
    dashboard: 'dashboard',
    accounts: 'users-accounts',
    verification: 'users-verification',
    vehicleTypes: 'vehicle-types',
    serviceTypes: 'service-types',
    vehiclesManagement: 'vehicles-management',
    cargo: 'cargo-list',
    transportRequests: 'transport-requests',
    offersNegotiation: 'offers-negotiation',
    agreements: 'agreements',
    trips: 'trips-monitor',
    recharge: 'recharge-ops',
    payments: 'payments',
    settlements: 'settlements',
    issues: 'issues-reports',
    cancellations: 'cancellations',
    exceptions: 'exceptions',
    support: 'support-tickets',
    ratings: 'ratings-review',
    operationalLogs: 'operational-logs',
    financialLogs: 'financial-logs',
    auditLogs: 'audit-logs',
    permissions: 'permissions-management'
  };

  // التهيئة العامة عند جاهزية المستند
  document.addEventListener('DOMContentLoaded', () => {
    initSidebarGroups();
    initSidebarToggle();
    initNavLinks();
    handleHashChange();
  });

  // إتاحة الكائن عالمياً مع خريطة المسارات
  window.HamoulaNav = {
    ROUTES: ROUTES,
    navigateTo: (pageKey) => { 
      const cleanKey = (pageKey || '').replace('#', '');
      window.location.hash = cleanKey; 
    },
    getCurrentPage: () => window.location.hash.replace('#', '') || 'dashboard',
    pages: PAGES_REGISTRY
  };
})();
