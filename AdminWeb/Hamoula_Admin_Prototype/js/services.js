/**
 * ==============================================================================
 * HAMOULA PLATFORM ADMIN DASHBOARD — SERVICE TYPES LOGIC (أنواع الخدمات)
 * Screen 05: Master Reference Data for Transport Service Offerings
 * Desktop First — RTL — Full Interactive Experience with Demo Data
 * ==============================================================================
 */

(function () {
  'use strict';

  // 12 عنصر تجريبي واقعي لخدمات النقل في منصة حمولة
  const INITIAL_SERVICES = [
    {
      id: 'SRV-01',
      name: 'نقل الأثاث والمقتنيات',
      category: 'خدمات نقل داخلية',
      desc: 'خدمة نقل الأثاث والمقتنيات الشخصية والتجهيزات المنزلية والمكتبية بين المواقع مع توفير خيارات الفك والتركيب والتغليف الاحترافي.',
      status: 'active',
      createdAt: '2025/01/10',
      updatedAt: '2025/02/15',
      usageCount: 420
    },
    {
      id: 'SRV-02',
      name: 'نقل البضائع التجارية',
      category: 'خدمات نقل مرتبطة بالشحن التجاري',
      desc: 'خدمة نقل البضائع والمنتجات التجارية وتوزيع الشحنات الكبيرة من المستودعات المركزية إلى منافذ البيع والشركات والمصانع.',
      status: 'active',
      createdAt: '2025/01/12',
      updatedAt: '2025/02/20',
      usageCount: 890
    },
    {
      id: 'SRV-03',
      name: 'النقل بين المحافظات',
      category: 'خدمات نقل بين المحافظات',
      desc: 'خدمة نقل البضائع والشحنات الثقيلة والمقطورات بين مختلف المحافظات والمدن عبر الطرق السريعة مع تتبع شحنة لحظي.',
      status: 'active',
      createdAt: '2025/01/15',
      updatedAt: '2025/02/18',
      usageCount: 650
    },
    {
      id: 'SRV-04',
      name: 'نقل المنتجات الزراعية',
      category: 'خدمات نقل بين المحافظات',
      desc: 'خدمة نقل المحاصيل الزراعية والمواد الغذائية الطازجة من المزارع ومراكز الإنتاج الريفية إلى الأسواق المركزية بأسلوب يحفظ سلامتها.',
      status: 'active',
      createdAt: '2025/01/18',
      updatedAt: '2025/02/10',
      usageCount: 310
    },
    {
      id: 'SRV-05',
      name: 'النقل المرتبط بالشحن',
      category: 'خدمات نقل مرتبطة بالشحن التجاري',
      desc: 'خدمات نقل البضائع والحاويات المرتبطة بالموانئ البحرية والجافة والمنافذ الجمركية وعمليات الاستيراد والتصدير.',
      status: 'active',
      createdAt: '2025/01/20',
      updatedAt: '2025/02/22',
      usageCount: 780
    },
    {
      id: 'SRV-06',
      name: 'نقل مواد البناء والإنشاءات',
      category: 'خدمات نقل داخلية',
      desc: 'نقل الأسمنت، والحديد، والخرسانة، ومواد التعمير للمشاريع العقارية والبنية التحتية عبر شاحنات قلاب ومعدات متخصصة.',
      status: 'active',
      createdAt: '2025/01/25',
      updatedAt: '2025/02/05',
      usageCount: 520
    },
    {
      id: 'SRV-07',
      name: 'النقل المبرد والمجمد',
      category: 'خدمات نقل بين المحافظات',
      desc: 'نقل المواد الغذائية والأدوية والمنتجات الحساسة لدرجات الحرارة عبر شاحنات مجهزة بحاويات تبريد معتمدة ومراقبة حرارياً.',
      status: 'active',
      createdAt: '2025/02/01',
      updatedAt: '2025/02/24',
      usageCount: 290
    },
    {
      id: 'SRV-08',
      name: 'نقل الآليات والمعدات الثقيلة',
      category: 'خدمات نقل بين المحافظات',
      desc: 'شحن الآليات الهندسية والمعدات الثقيلة والجرارات ومعدات الطرق عبر اللوابد المسطحة المنخفضة (Lowbed) بتصاريح مرورية معتمدة.',
      status: 'active',
      createdAt: '2025/02/03',
      updatedAt: '2025/02/26',
      usageCount: 175
    },
    {
      id: 'SRV-09',
      name: 'الشحن الجزئي (الطرود المجمعة)',
      category: 'خدمات نقل داخلية',
      desc: 'تجميع الشحنات الصغيرة والمتوسطة للتجار المتعددين في مسار شاحنة واحدة لتقليل التكلفة التشغيلية وتوفير حلول اقتصادية.',
      status: 'active',
      createdAt: '2025/02/08',
      updatedAt: '2025/02/27',
      usageCount: 440
    },
    {
      id: 'SRV-10',
      name: 'النقل السريع للحالات الطارئة',
      category: 'خدمات نقل داخلية',
      desc: 'خدمة نقل فوري ذات أولوية قصوى مخصصة لقطع الغيار الحيوية والتجهيزات الطارئة والمهمات ذات الحساسية الزمنية العالية.',
      status: 'active',
      createdAt: '2025/02/10',
      updatedAt: '2025/02/28',
      usageCount: 95
    },
    {
      id: 'SRV-11',
      name: 'النقل السائب والصهاريج',
      category: 'خدمات نقل مرتبطة بالشحن التجاري',
      desc: 'نقل المشتقات البترولية والمواد الكيميائية السائلة والمواد الحبيبية السائبة عبر صهاريج مطابقة لمعايير السلامة العامة.',
      status: 'inactive',
      createdAt: '2025/02/12',
      updatedAt: '2025/02/20',
      usageCount: 0
    },
    {
      id: 'SRV-12',
      name: 'نقل النفايات والمخلفات الصناعية',
      category: 'خدمات نقل داخلية',
      desc: 'نقل وتفريغ المخلفات الصناعية والبيئية الصلبة من المنشآت والمصانع إلى مواقع المعالجة الرسمية وفق اشتراطات بلدية وبيئية.',
      status: 'inactive',
      createdAt: '2025/02/14',
      updatedAt: '2025/02/22',
      usageCount: 0
    }
  ];

  // حالة الشاشة الإدارية (State Management)
  let servicesData = JSON.parse(JSON.stringify(INITIAL_SERVICES));
  let currentPage = 1;
  const ITEMS_PER_PAGE = 10; // لعرض 1-10 من 12 كما في المواصفات
  let currentFilters = {
    search: '',
    status: 'all',
    category: 'all'
  };

  let activeEditingId = null;
  let activeActionId = null;

  /**
   * تصفية البيانات وفق المعايير المحددة
   */
  function getFilteredServices() {
    return servicesData.filter(item => {
      // 1. بحث بالاسم أو الوصف
      if (currentFilters.search) {
        const term = currentFilters.search.trim().toLowerCase();
        const matchName = item.name.toLowerCase().includes(term);
        const matchDesc = item.desc.toLowerCase().includes(term);
        const matchCode = item.id.toLowerCase().includes(term);
        if (!matchName && !matchDesc && !matchCode) {
          return false;
        }
      }

      // 2. فلتر الحالة
      if (currentFilters.status !== 'all' && item.status !== currentFilters.status) {
        return false;
      }

      // 3. فلتر نوع/تصنيف الخدمة
      if (currentFilters.category !== 'all' && item.category !== currentFilters.category) {
        return false;
      }

      return true;
    });
  }

  /**
   * تحديث بطاقات المؤشرات الإحصائية الثلاث ورأس الصفحة
   */
  function updateMetrics() {
    const totalCount = servicesData.length;
    const activeCount = servicesData.filter(s => s.status === 'active').length;
    const inactiveCount = servicesData.filter(s => s.status === 'inactive').length;

    // شارة رأس الصفحة
    const headerBadge = document.getElementById('servicesCountBadge');
    if (headerBadge) {
      headerBadge.textContent = `${totalCount} خدمة مسجلة`;
    }

    // البطاقات الثلاث
    const totalEl = document.getElementById('metricServicesTotal');
    const activeEl = document.getElementById('metricServicesActive');
    const inactiveEl = document.getElementById('metricServicesInactive');

    if (totalEl) totalEl.textContent = totalCount;
    if (activeEl) activeEl.textContent = activeCount;
    if (inactiveEl) inactiveEl.textContent = inactiveCount;
  }

  /**
   * رسم صفوف الجدول وعناصر الترقيم
   */
  function renderTable() {
    const tableBody = document.getElementById('servicesTableBody');
    const emptyState = document.getElementById('servicesEmptyState');
    const tableCard = document.getElementById('servicesTableCard');
    const footer = document.getElementById('servicesTableFooter');

    if (!tableBody) return;

    const filtered = getFilteredServices();
    const totalFiltered = filtered.length;

    // في حال عدم وجود نتائج
    if (totalFiltered === 0) {
      tableBody.innerHTML = '';
      if (tableCard) tableCard.style.display = 'none';
      if (emptyState) emptyState.style.display = 'block';
      return;
    }

    if (tableCard) tableCard.style.display = 'block';
    if (emptyState) emptyState.style.display = 'none';

    // حسابات الترقيم (Pagination)
    const totalPages = Math.ceil(totalFiltered / ITEMS_PER_PAGE) || 1;
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = Math.min(startIndex + ITEMS_PER_PAGE, totalFiltered);
    const pageItems = filtered.slice(startIndex, endIndex);

    // بناء صفوف الجدول
    let rowsHtml = '';
    pageItems.forEach(item => {
      const isActive = item.status === 'active';
      const statusBadge = isActive
        ? `<span class="service-status-badge active"><span class="service-status-dot"></span>نشطة</span>`
        : `<span class="service-status-badge inactive"><span class="service-status-dot"></span>غير نشطة</span>`;

      const toggleActionBtn = isActive
        ? `<button type="button" class="btn btn-sm btn-outline" style="color: var(--color-error); border-color: rgba(239,68,68,0.3);" onclick="window.HamoulaServices.openDeactivateModal('${item.id}')" title="تعطيل الخدمة">
            <span>تعطيل</span>
           </button>`
        : `<button type="button" class="btn btn-sm btn-outline" style="color: var(--color-success); border-color: rgba(16,185,129,0.3);" onclick="window.HamoulaServices.openActivateModal('${item.id}')" title="تفعيل الخدمة">
            <span>تفعيل</span>
           </button>`;

      rowsHtml += `
        <tr>
          <td>
            <div class="service-name-cell">
              <span class="service-name-title">${item.name}</span>
              <span class="service-name-code">${item.id}</span>
              <div><span class="service-category-tag">${item.category}</span></div>
            </div>
          </td>
          <td>
            <div class="service-desc-cell" title="${item.desc}">
              ${item.desc}
            </div>
          </td>
          <td>
            ${statusBadge}
          </td>
          <td>
            <span class="service-date-cell">${item.createdAt}</span>
          </td>
          <td>
            <span class="service-date-cell">${item.updatedAt}</span>
          </td>
          <td>
            <div class="service-actions-cell">
              <button type="button" class="btn btn-sm btn-secondary" onclick="window.HamoulaServices.openDetailsModal('${item.id}')" title="عرض التفاصيل">
                <span>عرض التفاصيل</span>
              </button>
              <button type="button" class="btn btn-sm btn-outline" onclick="window.HamoulaServices.openEditModal('${item.id}')" title="تعديل الخدمة">
                <span>تعديل</span>
              </button>
              ${toggleActionBtn}
            </div>
          </td>
        </tr>
      `;
    });

    tableBody.innerHTML = rowsHtml;

    // تحديث تذييل الترقيم
    const infoEl = document.getElementById('servicesPaginationInfo');
    const controlsEl = document.getElementById('servicesPaginationControls');

    if (infoEl) {
      infoEl.textContent = `عرض ${startIndex + 1}–${endIndex} من ${totalFiltered} خدمة`;
    }

    if (controlsEl) {
      let paginationHtml = '';

      // زر السابق
      paginationHtml += `
        <button type="button" class="pagination-btn ${currentPage === 1 ? 'disabled' : ''}" 
                onclick="window.HamoulaServices.goToPage(${currentPage - 1})" 
                ${currentPage === 1 ? 'disabled' : ''} aria-label="الصفحة السابقة">
          السابق
        </button>
      `;

      // أزرار أرقام الصفحات
      for (let i = 1; i <= totalPages; i++) {
        paginationHtml += `
          <button type="button" class="pagination-btn ${i === currentPage ? 'active' : ''}" 
                  onclick="window.HamoulaServices.goToPage(${i})">
            ${i}
          </button>
        `;
      }

      // زر التالي
      paginationHtml += `
        <button type="button" class="pagination-btn ${currentPage === totalPages ? 'disabled' : ''}" 
                onclick="window.HamoulaServices.goToPage(${currentPage + 1})" 
                ${currentPage === totalPages ? 'disabled' : ''} aria-label="الصفحة التالية">
          التالي
        </button>
      `;

      controlsEl.innerHTML = paginationHtml;
    }
  }

  /**
   * التبديل إلى صفحة معينة في الترقيم
   */
  function goToPage(page) {
    currentPage = page;
    renderTable();
  }

  /**
   * تطبيق البحث والفلترة
   */
  function applyFilters() {
    const searchInput = document.getElementById('servicesSearchInput');
    const statusSelect = document.getElementById('filterServiceStatus');
    const categorySelect = document.getElementById('filterServiceCategory');

    currentFilters.search = searchInput ? searchInput.value.trim() : '';
    currentFilters.status = statusSelect ? statusSelect.value : 'all';
    currentFilters.category = categorySelect ? categorySelect.value : 'all';

    currentPage = 1;
    renderTable();
  }

  /**
   * إعادة ضبط الفلاتر
   */
  function resetFilters() {
    const searchInput = document.getElementById('servicesSearchInput');
    const statusSelect = document.getElementById('filterServiceStatus');
    const categorySelect = document.getElementById('filterServiceCategory');

    if (searchInput) searchInput.value = '';
    if (statusSelect) statusSelect.value = 'all';
    if (categorySelect) categorySelect.value = 'all';

    currentFilters = {
      search: '',
      status: 'all',
      category: 'all'
    };

    currentPage = 1;
    renderTable();
  }

  /**
   * فتح نافذة إضافة خدمة جديدة
   */
  function openAddModal() {
    activeEditingId = null;
    const modal = document.getElementById('serviceTypeModal');
    const title = document.getElementById('serviceTypeModalTitle');
    const submitBtn = document.getElementById('btnSubmitServiceModal');

    const nameInput = document.getElementById('serviceFormName');
    const descInput = document.getElementById('serviceFormDesc');
    const categorySelect = document.getElementById('serviceFormCategory');
    const statusSelect = document.getElementById('serviceFormStatus');
    const nameError = document.getElementById('serviceNameError');
    const descError = document.getElementById('serviceDescError');

    if (title) title.textContent = 'إضافة نوع خدمة';
    if (submitBtn) submitBtn.textContent = 'حفظ الخدمة';

    if (nameInput) nameInput.value = '';
    if (descInput) descInput.value = '';
    if (categorySelect) categorySelect.value = 'خدمات نقل داخلية';
    if (statusSelect) statusSelect.value = 'active';

    if (nameError) nameError.style.display = 'none';
    if (descError) descError.style.display = 'none';

    if (modal) modal.classList.add('show');
  }

  /**
   * فتح نافذة تعديل نوع خدمة موجود
   */
  function openEditModal(id) {
    const service = servicesData.find(s => s.id === id);
    if (!service) return;

    activeEditingId = id;
    const modal = document.getElementById('serviceTypeModal');
    const title = document.getElementById('serviceTypeModalTitle');
    const submitBtn = document.getElementById('btnSubmitServiceModal');

    const nameInput = document.getElementById('serviceFormName');
    const descInput = document.getElementById('serviceFormDesc');
    const categorySelect = document.getElementById('serviceFormCategory');
    const statusSelect = document.getElementById('serviceFormStatus');
    const nameError = document.getElementById('serviceNameError');
    const descError = document.getElementById('serviceDescError');

    if (title) title.textContent = 'تعديل نوع الخدمة';
    if (submitBtn) submitBtn.textContent = 'حفظ التعديلات';

    if (nameInput) nameInput.value = service.name;
    if (descInput) descInput.value = service.desc;
    if (categorySelect) categorySelect.value = service.category;
    if (statusSelect) statusSelect.value = service.status;

    if (nameError) nameError.style.display = 'none';
    if (descError) descError.style.display = 'none';

    if (modal) modal.classList.add('show');
  }

  /**
   * حفظ الخدمة (إضافة أو تعديل) مع التحقق من صحة المدخلات
   */
  function saveService() {
    const nameInput = document.getElementById('serviceFormName');
    const descInput = document.getElementById('serviceFormDesc');
    const categorySelect = document.getElementById('serviceFormCategory');
    const statusSelect = document.getElementById('serviceFormStatus');
    const nameError = document.getElementById('serviceNameError');
    const descError = document.getElementById('serviceDescError');

    const nameVal = nameInput ? nameInput.value.trim() : '';
    const descVal = descInput ? descInput.value.trim() : '';
    const categoryVal = categorySelect ? categorySelect.value : 'خدمات نقل داخلية';
    const statusVal = statusSelect ? statusSelect.value : 'active';

    let hasError = false;

    if (!nameVal) {
      if (nameError) nameError.style.display = 'block';
      hasError = true;
    } else {
      if (nameError) nameError.style.display = 'none';
    }

    if (!descVal) {
      if (descError) descError.style.display = 'block';
      hasError = true;
    } else {
      if (descError) descError.style.display = 'none';
    }

    if (hasError) return;

    const today = new Date().toISOString().split('T')[0].replace(/-/g, '/');

    if (activeEditingId) {
      // تعديل
      const index = servicesData.findIndex(s => s.id === activeEditingId);
      if (index !== -1) {
        servicesData[index].name = nameVal;
        servicesData[index].desc = descVal;
        servicesData[index].category = categoryVal;
        servicesData[index].status = statusVal;
        servicesData[index].updatedAt = today;

        if (window.showToast) {
          window.showToast('تحديث نوع الخدمة', 'تم تحديث نوع الخدمة بنجاح.', 'success');
        }
      }
    } else {
      // إضافة جديدة
      const newIndex = servicesData.length + 1;
      const newId = `SRV-${newIndex < 10 ? '0' + newIndex : newIndex}`;
      const newService = {
        id: newId,
        name: nameVal,
        category: categoryVal,
        desc: descVal,
        status: statusVal,
        createdAt: today,
        updatedAt: today,
        usageCount: 0
      };

      servicesData.unshift(newService); // إضافة في البداية
      if (window.showToast) {
        window.showToast('إضافة نوع خدمة', 'تمت إضافة نوع الخدمة بنجاح.', 'success');
      }
    }

    // إغلاق المودال وتحديث العرض
    const modal = document.getElementById('serviceTypeModal');
    if (modal) modal.classList.remove('show');

    updateMetrics();
    renderTable();
  }

  /**
   * فتح نافذة تفاصيل نوع الخدمة
   */
  function openDetailsModal(id) {
    const service = servicesData.find(s => s.id === id);
    if (!service) return;

    const modal = document.getElementById('serviceTypeDetailsModal');
    const nameEl = document.getElementById('detailsServiceName');
    const codeEl = document.getElementById('detailsServiceCode');
    const descEl = document.getElementById('detailsServiceDesc');
    const categoryEl = document.getElementById('detailsServiceCategory');
    const statusEl = document.getElementById('detailsServiceStatus');
    const createdEl = document.getElementById('detailsServiceCreatedAt');
    const updatedEl = document.getElementById('detailsServiceUpdatedAt');
    const usageEl = document.getElementById('detailsServiceUsage');

    if (nameEl) nameEl.textContent = service.name;
    if (codeEl) codeEl.textContent = service.id;
    if (descEl) descEl.textContent = service.desc;
    if (categoryEl) categoryEl.textContent = service.category;
    if (createdEl) createdEl.textContent = service.createdAt;
    if (updatedEl) updatedEl.textContent = service.updatedAt;
    if (usageEl) usageEl.textContent = `${service.usageCount} عملية نقل منفذة`;

    if (statusEl) {
      if (service.status === 'active') {
        statusEl.innerHTML = '<span class="service-status-badge active"><span class="service-status-dot"></span>نشطة ومتاحة للطلب</span>';
      } else {
        statusEl.innerHTML = '<span class="service-status-badge inactive"><span class="service-status-dot"></span>غير نشطة (معطلة)</span>';
      }
    }

    if (modal) modal.classList.add('show');
  }

  /**
   * فتح نافذة تأكيد تعطيل الخدمة
   */
  function openDeactivateModal(id) {
    const service = servicesData.find(s => s.id === id);
    if (!service) return;

    activeActionId = id;
    const modal = document.getElementById('deactivateServiceModal');
    const nameSpan = document.getElementById('deactivateServiceName');
    if (nameSpan) nameSpan.textContent = service.name;

    if (modal) modal.classList.add('show');
  }

  /**
   * تأكيد تعطيل الخدمة
   */
  function confirmDeactivate() {
    if (!activeActionId) return;

    const index = servicesData.findIndex(s => s.id === activeActionId);
    if (index !== -1) {
      servicesData[index].status = 'inactive';
      servicesData[index].updatedAt = new Date().toISOString().split('T')[0].replace(/-/g, '/');

      if (window.showToast) {
        window.showToast('تعطيل الخدمة', 'تم تعطيل نوع الخدمة.', 'info');
      }
    }

    const modal = document.getElementById('deactivateServiceModal');
    if (modal) modal.classList.remove('show');
    activeActionId = null;

    updateMetrics();
    renderTable();
  }

  /**
   * فتح نافذة تأكيد تفعيل الخدمة
   */
  function openActivateModal(id) {
    const service = servicesData.find(s => s.id === id);
    if (!service) return;

    activeActionId = id;
    const modal = document.getElementById('activateServiceModal');
    const nameSpan = document.getElementById('activateServiceName');
    if (nameSpan) nameSpan.textContent = service.name;

    if (modal) modal.classList.add('show');
  }

  /**
   * تأكيد تفعيل الخدمة
   */
  function confirmActivate() {
    if (!activeActionId) return;

    const index = servicesData.findIndex(s => s.id === activeActionId);
    if (index !== -1) {
      servicesData[index].status = 'active';
      servicesData[index].updatedAt = new Date().toISOString().split('T')[0].replace(/-/g, '/');

      if (window.showToast) {
        window.showToast('تفعيل الخدمة', 'تم تفعيل نوع الخدمة بنجاح.', 'success');
      }
    }

    const modal = document.getElementById('activateServiceModal');
    if (modal) modal.classList.remove('show');
    activeActionId = null;

    updateMetrics();
    renderTable();
  }

  /**
   * إعادة تحميل البيانات مع مؤشر انتعاش (Refreshing)
   */
  function refreshData() {
    const refreshBtn = document.getElementById('btnRefreshServices');
    const tableBody = document.getElementById('servicesTableBody');

    if (refreshBtn) {
      const icon = refreshBtn.querySelector('svg');
      if (icon) icon.classList.add('spin-loading');
    }

    if (tableBody) {
      // إظهار skeleton خفيف
      let skeletonHtml = '';
      for (let i = 0; i < 5; i++) {
        skeletonHtml += `
          <tr class="services-skeleton-row">
            <td><div class="services-skeleton-bar" style="width: 140px;"></div></td>
            <td><div class="services-skeleton-bar" style="width: 260px;"></div></td>
            <td><div class="services-skeleton-bar" style="width: 70px;"></div></td>
            <td><div class="services-skeleton-bar" style="width: 90px;"></div></td>
            <td><div class="services-skeleton-bar" style="width: 90px;"></div></td>
            <td><div class="services-skeleton-bar" style="width: 160px;"></div></td>
          </tr>
        `;
      }
      tableBody.innerHTML = skeletonHtml;
    }

    setTimeout(() => {
      if (refreshBtn) {
        const icon = refreshBtn.querySelector('svg');
        if (icon) icon.classList.remove('spin-loading');
      }

      renderTable();
      updateMetrics();

      if (window.showToast) {
        window.showToast('تحديث البيانات', 'تم تحديث بيانات الخدمات.', 'success');
      }
    }, 450);
  }

  /**
   * محاكاة تصدير البيانات
   */
  function exportData() {
    if (window.showToast) {
      window.showToast('تصدير البيانات', 'تم تصدير قائمة أنواع الخدمات بصيغة Excel بنجاح.', 'info');
    }
  }

  /**
   * محاكاة حالة التحميل (Skeleton Loading)
   */
  function simulateLoading() {
    const tableBody = document.getElementById('servicesTableBody');
    if (!tableBody) return;

    let skeletonHtml = '';
    for (let i = 0; i < 6; i++) {
      skeletonHtml += `
        <tr class="services-skeleton-row">
          <td><div class="services-skeleton-bar" style="width: 160px;"></div></td>
          <td><div class="services-skeleton-bar" style="width: 280px;"></div></td>
          <td><div class="services-skeleton-bar" style="width: 80px;"></div></td>
          <td><div class="services-skeleton-bar" style="width: 95px;"></div></td>
          <td><div class="services-skeleton-bar" style="width: 95px;"></div></td>
          <td><div class="services-skeleton-bar" style="width: 170px;"></div></td>
        </tr>
      `;
    }
    tableBody.innerHTML = skeletonHtml;

    setTimeout(() => {
      renderTable();
    }, 700);
  }

  /**
   * محاكاة حالة الخطأ (Error State)
   */
  function simulateError() {
    const tableCard = document.getElementById('servicesTableCard');
    const emptyState = document.getElementById('servicesEmptyState');
    const errorState = document.getElementById('servicesErrorState');

    if (tableCard) tableCard.style.display = 'none';
    if (emptyState) emptyState.style.display = 'none';
    if (errorState) errorState.style.display = 'block';
  }

  /**
   * إعادة المحاولة بعد الخطأ
   */
  function retryError() {
    const errorState = document.getElementById('servicesErrorState');
    if (errorState) errorState.style.display = 'none';
    renderTable();
    updateMetrics();
  }

  /**
   * تهيئة الأحداث والمستمعين
   */
  function initEvents() {
    // 1. البحث الحي عند الكتابة
    const searchInput = document.getElementById('servicesSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        applyFilters();
      });
    }

    // 2. زر التصفية
    const applyBtn = document.getElementById('btnApplyServicesFilter');
    if (applyBtn) {
      applyBtn.addEventListener('click', () => {
        applyFilters();
      });
    }

    // 3. زر إعادة الضبط
    const resetBtn = document.getElementById('btnResetServicesFilter');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        resetFilters();
      });
    }

    // 4. زر إعادة الضبط من حالة الفراغ
    const emptyResetBtn = document.getElementById('btnEmptyServicesReset');
    if (emptyResetBtn) {
      emptyResetBtn.addEventListener('click', () => {
        resetFilters();
      });
    }

    // 5. زر إضافة نوع خدمة في الهيدر
    const addBtn = document.getElementById('btnAddServiceType');
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        openAddModal();
      });
    }

    // 6. زر حفظ الخدمة في المودال
    const submitBtn = document.getElementById('btnSubmitServiceModal');
    if (submitBtn) {
      submitBtn.addEventListener('click', () => {
        saveService();
      });
    }

    // 7. زر تأكيد التعطيل
    const confirmDeactivateBtn = document.getElementById('btnConfirmDeactivateModal');
    if (confirmDeactivateBtn) {
      confirmDeactivateBtn.addEventListener('click', () => {
        confirmDeactivate();
      });
    }

    // 8. زر تأكيد التفعيل
    const confirmActivateBtn = document.getElementById('btnConfirmActivateModal');
    if (confirmActivateBtn) {
      confirmActivateBtn.addEventListener('click', () => {
        confirmActivate();
      });
    }

    // 9. زر إعادة التحميل
    const refreshBtn = document.getElementById('btnRefreshServices');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        refreshData();
      });
    }

    // 10. زر تصدير البيانات
    const exportBtn = document.getElementById('btnExportServices');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        exportData();
      });
    }

    // 11. أزرار محاكاة التحميل والخطأ
    const simLoadingBtn = document.getElementById('btnSimulateServicesLoading');
    if (simLoadingBtn) {
      simLoadingBtn.addEventListener('click', () => {
        simulateLoading();
      });
    }

    const simErrorBtn = document.getElementById('btnSimulateServicesError');
    if (simErrorBtn) {
      simErrorBtn.addEventListener('click', () => {
        simulateError();
      });
    }

    const retryErrorBtn = document.getElementById('btnRetryServicesError');
    if (retryErrorBtn) {
      retryErrorBtn.addEventListener('click', () => {
        retryError();
      });
    }
  }

  /**
   * دالة العرض الرئيسية للشاشة
   */
  function render() {
    updateMetrics();
    renderTable();
  }

  // تصدير الواجهة البرمجية للكائن على window
  window.HamoulaServices = {
    render,
    openAddModal,
    openEditModal,
    saveService,
    openDetailsModal,
    openDeactivateModal,
    confirmDeactivate,
    openActivateModal,
    confirmActivate,
    goToPage,
    applyFilters,
    resetFilters,
    refreshData,
    exportData,
    simulateLoading,
    simulateError,
    retryError
  };

  // التهيئة عند تحميل المستند
  document.addEventListener('DOMContentLoaded', () => {
    initEvents();
  });

})();
