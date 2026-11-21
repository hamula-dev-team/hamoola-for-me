/**
 * ==============================================================================
 * HAMOULA PLATFORM ADMIN DASHBOARD — VEHICLE TYPES LOGIC (أنواع المركبات)
 * Screen 04: Master Reference Data for Authorized Vehicle Classifications
 * Desktop First — RTL — Full Interactive Experience with Demo Data
 * ==============================================================================
 */

(function () {
  'use strict';

  // 10 عناصر تجريبية واقعية لأنواع المركبات في منصة حمولة
  const INITIAL_VEHICLES = [
    {
      id: 'VH-01',
      name: 'دينة',
      category: 'مركبات خفيفة',
      desc: 'مركبة نقل خفيفة مناسبة لنقل الأثاث والبضائع الصغيرة والمتوسطة داخل المدن والتوزيع السريع.',
      status: 'active',
      createdAt: '2025/01/05',
      updatedAt: '2025/02/10'
    },
    {
      id: 'VH-02',
      name: 'شاحنة',
      category: 'شاحنات',
      desc: 'مركبة مخصصة لنقل البضائع والأحمال المتوسطة والطرود التجارية بين المناطق والمستودعات.',
      status: 'active',
      createdAt: '2025/01/08',
      updatedAt: '2025/02/12'
    },
    {
      id: 'VH-03',
      name: 'قاطرة',
      category: 'مركبات نقل ثقيل',
      desc: 'مركبة نقل ثقيل مناسبة لنقل الحاويات والبضائع لمسافات طويلة بين المحافظات والموانئ.',
      status: 'active',
      createdAt: '2025/01/10',
      updatedAt: '2025/02/14'
    },
    {
      id: 'VH-04',
      name: 'شاحنة مبردة',
      category: 'شاحنات',
      desc: 'مركبة مجهزة بوحدة تبريد وتجميد لنقل المواد الغذائية والأدوية والمنتجات الحساسة للحرارة.',
      status: 'active',
      createdAt: '2025/01/15',
      updatedAt: '2025/02/18'
    },
    {
      id: 'VH-05',
      name: 'سطحة',
      category: 'مركبات نقل ثقيل',
      desc: 'مركبة مخصصة لنقل المركبات والمعدات والآليات والبضائع المسطحة والإنشائية.',
      status: 'active',
      createdAt: '2025/01/20',
      updatedAt: '2025/02/20'
    },
    {
      id: 'VH-06',
      name: 'وانيت',
      category: 'مركبات خفيفة',
      desc: 'مركبة خفيفة لنقل كميات محدودة من البضائع والأغراض السريعة والمهمات الفورية.',
      status: 'active',
      createdAt: '2025/01/22',
      updatedAt: '2025/02/22'
    },
    {
      id: 'VH-07',
      name: 'ناقلة',
      category: 'مركبات نقل ثقيل',
      desc: 'مركبة مخصصة لنقل أنواع محددة من الحمولة الضخمة والحاويات والأوزان الثقيلة.',
      status: 'active',
      createdAt: '2025/01/25',
      updatedAt: '2025/02/24'
    },
    {
      id: 'VH-08',
      name: 'لوري قلاب',
      category: 'مركبات نقل ثقيل',
      desc: 'مركبة مخصصة لنقل وتفريغ مواد البناء والرمال والحصى والمخلفات الإنشائية للمشاريع.',
      status: 'active',
      createdAt: '2025/02/01',
      updatedAt: '2025/02/25'
    },
    {
      id: 'VH-09',
      name: 'صهريج',
      category: 'مركبات خاصة',
      desc: 'مركبة متخصصة لنقل السوائل والمشتقات البترولية والمياه والمواد الكيميائية السائلة بأمان.',
      status: 'active',
      createdAt: '2025/02/05',
      updatedAt: '2025/02/26'
    },
    {
      id: 'VH-10',
      name: 'لوبد (سطحة منخفضة)',
      category: 'مركبات خاصة',
      desc: 'مركبة نقل ثقيل خاصة لنقل المعدات الهندسية والبلدوزرات والمعدات الضخمة وتجاوز الارتفاعات.',
      status: 'inactive',
      createdAt: '2025/02/10',
      updatedAt: '2025/02/27'
    }
  ];

  // إدارة حالة الشاشة
  let vehiclesData = JSON.parse(JSON.stringify(INITIAL_VEHICLES));
  let currentPage = 1;
  const ITEMS_PER_PAGE = 10;
  let currentFilters = {
    search: '',
    status: 'all',
    category: 'all'
  };

  let activeEditingId = null;
  let activeActionId = null;

  /**
   * تصفية البيانات وفق المعايير
   */
  function getFilteredVehicles() {
    return vehiclesData.filter(item => {
      // 1. بحث بالاسم أو الوصف أو الرمز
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

      // 3. فلتر الفئة
      if (currentFilters.category !== 'all' && item.category !== currentFilters.category) {
        return false;
      }

      return true;
    });
  }

  /**
   * تحديث بطاقات المؤشرات الإحصائية الثلاث
   */
  function updateMetrics() {
    const totalCount = vehiclesData.length;
    const activeCount = vehiclesData.filter(v => v.status === 'active').length;
    const inactiveCount = vehiclesData.filter(v => v.status === 'inactive').length;

    // شارة رأس الصفحة
    const headerBadge = document.getElementById('vehiclesCountBadge');
    if (headerBadge) {
      headerBadge.textContent = `${totalCount} أنواع مركبات مسجلة`;
    }

    // البطاقات الثلاث
    const totalEl = document.getElementById('metricVehiclesTotal');
    const activeEl = document.getElementById('metricVehiclesActive');
    const inactiveEl = document.getElementById('metricVehiclesInactive');

    if (totalEl) totalEl.textContent = totalCount;
    if (activeEl) activeEl.textContent = activeCount;
    if (inactiveEl) inactiveEl.textContent = inactiveCount;
  }

  /**
   * رسم صفوف الجدول وعناصر الترقيم
   */
  function renderTable() {
    const tableBody = document.getElementById('vehiclesTableBody');
    const emptyState = document.getElementById('vehiclesEmptyState');
    const tableCard = document.getElementById('vehiclesTableCard');
    const footer = document.getElementById('vehiclesTableFooter');

    if (!tableBody) return;

    const filtered = getFilteredVehicles();
    const totalFiltered = filtered.length;

    if (totalFiltered === 0) {
      tableBody.innerHTML = '';
      if (tableCard) tableCard.style.display = 'none';
      if (emptyState) emptyState.style.display = 'block';
      return;
    }

    if (tableCard) tableCard.style.display = 'block';
    if (emptyState) emptyState.style.display = 'none';

    // الترقيم
    const totalPages = Math.ceil(totalFiltered / ITEMS_PER_PAGE) || 1;
    if (currentPage > totalPages) currentPage = totalPages;
    if (currentPage < 1) currentPage = 1;

    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = Math.min(startIndex + ITEMS_PER_PAGE, totalFiltered);
    const pageItems = filtered.slice(startIndex, endIndex);

    let rowsHtml = '';
    pageItems.forEach(item => {
      const isActive = item.status === 'active';
      const statusBadge = isActive
        ? `<span class="vehicle-status-badge active"><span class="vehicle-status-dot"></span>نشطة</span>`
        : `<span class="vehicle-status-badge inactive"><span class="vehicle-status-dot"></span>غير نشطة</span>`;

      const toggleActionBtn = isActive
        ? `<button type="button" class="btn btn-sm btn-outline" style="color: var(--color-error); border-color: rgba(239,68,68,0.3);" onclick="window.HamoulaVehicles.openDeactivateModal('${item.id}')" title="تعطيل النوع">
            <span>تعطيل</span>
           </button>`
        : `<button type="button" class="btn btn-sm btn-outline" style="color: var(--color-success); border-color: rgba(16,185,129,0.3);" onclick="window.HamoulaVehicles.openActivateModal('${item.id}')" title="تفعيل النوع">
            <span>تفعيل</span>
           </button>`;

      rowsHtml += `
        <tr>
          <td>
            <div class="vehicle-name-cell">
              <span class="vehicle-name-title">${item.name}</span>
              <span class="vehicle-name-code">${item.id}</span>
            </div>
          </td>
          <td>
            <div class="vehicle-desc-cell" title="${item.desc}">
              ${item.desc}
            </div>
          </td>
          <td>
            <span class="vehicle-category-tag">${item.category}</span>
          </td>
          <td>
            ${statusBadge}
          </td>
          <td>
            <span class="vehicle-date-cell">${item.createdAt}</span>
          </td>
          <td>
            <span class="vehicle-date-cell">${item.updatedAt}</span>
          </td>
          <td>
            <div class="vehicle-actions-cell">
              <button type="button" class="btn btn-sm btn-secondary" onclick="window.HamoulaVehicles.openDetailsModal('${item.id}')" title="عرض التفاصيل">
                <span>عرض التفاصيل</span>
              </button>
              <button type="button" class="btn btn-sm btn-outline" onclick="window.HamoulaVehicles.openEditModal('${item.id}')" title="تعديل">
                <span>تعديل</span>
              </button>
              ${toggleActionBtn}
            </div>
          </td>
        </tr>
      `;
    });

    tableBody.innerHTML = rowsHtml;

    // تذييل الترقيم
    const infoEl = document.getElementById('vehiclesPaginationInfo');
    const controlsEl = document.getElementById('vehiclesPaginationControls');

    if (infoEl) {
      infoEl.textContent = `عرض ${startIndex + 1}–${endIndex} من أصل ${totalFiltered} نوع مركبة`;
    }

    if (controlsEl) {
      let paginationHtml = '';
      paginationHtml += `
        <button type="button" class="pagination-btn ${currentPage === 1 ? 'disabled' : ''}" 
                onclick="window.HamoulaVehicles.goToPage(${currentPage - 1})" 
                ${currentPage === 1 ? 'disabled' : ''} aria-label="الصفحة السابقة">
          السابق
        </button>
      `;

      for (let i = 1; i <= totalPages; i++) {
        paginationHtml += `
          <button type="button" class="pagination-btn ${i === currentPage ? 'active' : ''}" 
                  onclick="window.HamoulaVehicles.goToPage(${i})">
            ${i}
          </button>
        `;
      }

      paginationHtml += `
        <button type="button" class="pagination-btn ${currentPage === totalPages ? 'disabled' : ''}" 
                onclick="window.HamoulaVehicles.goToPage(${currentPage + 1})" 
                ${currentPage === totalPages ? 'disabled' : ''} aria-label="الصفحة التالية">
          التالي
        </button>
      `;

      controlsEl.innerHTML = paginationHtml;
    }
  }

  function goToPage(page) {
    currentPage = page;
    renderTable();
  }

  function applyFilters() {
    const searchInput = document.getElementById('vehiclesSearchInput');
    const statusSelect = document.getElementById('filterVehicleStatus');
    const categorySelect = document.getElementById('filterVehicleCategory');

    currentFilters.search = searchInput ? searchInput.value.trim() : '';
    currentFilters.status = statusSelect ? statusSelect.value : 'all';
    currentFilters.category = categorySelect ? categorySelect.value : 'all';

    currentPage = 1;
    renderTable();
  }

  function resetFilters() {
    const searchInput = document.getElementById('vehiclesSearchInput');
    const statusSelect = document.getElementById('filterVehicleStatus');
    const categorySelect = document.getElementById('filterVehicleCategory');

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

  function openAddModal() {
    activeEditingId = null;
    const modal = document.getElementById('vehicleTypeModal');
    const title = document.getElementById('vehicleTypeModalTitle');
    const submitBtn = document.getElementById('btnSubmitVehicleModal');

    const nameInput = document.getElementById('vehicleFormName');
    const descInput = document.getElementById('vehicleFormDesc');
    const categorySelect = document.getElementById('vehicleFormCategory');
    const statusSelect = document.getElementById('vehicleFormStatus');
    const nameError = document.getElementById('vehicleNameError');
    const descError = document.getElementById('vehicleDescError');

    if (title) title.textContent = 'إضافة نوع مركبة';
    if (submitBtn) submitBtn.textContent = 'حفظ نوع المركبة';

    if (nameInput) nameInput.value = '';
    if (descInput) descInput.value = '';
    if (categorySelect) categorySelect.value = 'مركبات خفيفة';
    if (statusSelect) statusSelect.value = 'active';

    if (nameError) nameError.style.display = 'none';
    if (descError) descError.style.display = 'none';

    if (modal) modal.classList.add('show');
  }

  function openEditModal(id) {
    const vehicle = vehiclesData.find(v => v.id === id);
    if (!vehicle) return;

    activeEditingId = id;
    const modal = document.getElementById('vehicleTypeModal');
    const title = document.getElementById('vehicleTypeModalTitle');
    const submitBtn = document.getElementById('btnSubmitVehicleModal');

    const nameInput = document.getElementById('vehicleFormName');
    const descInput = document.getElementById('vehicleFormDesc');
    const categorySelect = document.getElementById('vehicleFormCategory');
    const statusSelect = document.getElementById('vehicleFormStatus');
    const nameError = document.getElementById('vehicleNameError');
    const descError = document.getElementById('vehicleDescError');

    if (title) title.textContent = 'تعديل نوع المركبة';
    if (submitBtn) submitBtn.textContent = 'حفظ التعديلات';

    if (nameInput) nameInput.value = vehicle.name;
    if (descInput) descInput.value = vehicle.desc;
    if (categorySelect) categorySelect.value = vehicle.category;
    if (statusSelect) statusSelect.value = vehicle.status;

    if (nameError) nameError.style.display = 'none';
    if (descError) descError.style.display = 'none';

    if (modal) modal.classList.add('show');
  }

  function saveVehicle() {
    const nameInput = document.getElementById('vehicleFormName');
    const descInput = document.getElementById('vehicleFormDesc');
    const categorySelect = document.getElementById('vehicleFormCategory');
    const statusSelect = document.getElementById('vehicleFormStatus');
    const nameError = document.getElementById('vehicleNameError');
    const descError = document.getElementById('vehicleDescError');

    const nameVal = nameInput ? nameInput.value.trim() : '';
    const descVal = descInput ? descInput.value.trim() : '';
    const categoryVal = categorySelect ? categorySelect.value : 'مركبات خفيفة';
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
      const index = vehiclesData.findIndex(v => v.id === activeEditingId);
      if (index !== -1) {
        vehiclesData[index].name = nameVal;
        vehiclesData[index].desc = descVal;
        vehiclesData[index].category = categoryVal;
        vehiclesData[index].status = statusVal;
        vehiclesData[index].updatedAt = today;

        if (window.showToast) {
          window.showToast('تحديث نوع المركبة', 'تم تحديث نوع المركبة بنجاح.', 'success');
        }
      }
    } else {
      // إضافة جديدة
      const newIndex = vehiclesData.length + 1;
      const newId = `VH-${newIndex < 10 ? '0' + newIndex : newIndex}`;
      const newVehicle = {
        id: newId,
        name: nameVal,
        category: categoryVal,
        desc: descVal,
        status: statusVal,
        createdAt: today,
        updatedAt: today
      };

      vehiclesData.unshift(newVehicle);
      if (window.showToast) {
        window.showToast('إضافة نوع مركبة', 'تمت إضافة نوع المركبة بنجاح.', 'success');
      }
    }

    if (window.closeModal) {
      window.closeModal('vehicleTypeModal');
    }

    updateMetrics();
    renderTable();
  }

  function openDetailsModal(id) {
    const vehicle = vehiclesData.find(v => v.id === id);
    if (!vehicle) return;

    const modal = document.getElementById('vehicleTypeDetailsModal');
    const nameEl = document.getElementById('detailsVehicleName');
    const codeEl = document.getElementById('detailsVehicleCode');
    const descEl = document.getElementById('detailsVehicleDesc');
    const categoryEl = document.getElementById('detailsVehicleCategory');
    const statusEl = document.getElementById('detailsVehicleStatus');
    const createdEl = document.getElementById('detailsVehicleCreatedAt');
    const updatedEl = document.getElementById('detailsVehicleUpdatedAt');

    if (nameEl) nameEl.textContent = vehicle.name;
    if (codeEl) codeEl.textContent = vehicle.id;
    if (descEl) descEl.textContent = vehicle.desc;
    if (categoryEl) categoryEl.textContent = vehicle.category;
    if (createdEl) createdEl.textContent = vehicle.createdAt;
    if (updatedEl) updatedEl.textContent = vehicle.updatedAt;

    if (statusEl) {
      if (vehicle.status === 'active') {
        statusEl.innerHTML = '<span class="vehicle-status-badge active"><span class="vehicle-status-dot"></span>نشطة ومعتمدة</span>';
      } else {
        statusEl.innerHTML = '<span class="vehicle-status-badge inactive"><span class="vehicle-status-dot"></span>غير نشطة (معطلة)</span>';
      }
    }

    if (window.openModal) {
      window.openModal('vehicleTypeDetailsModal');
    } else if (modal) {
      modal.classList.add('show');
    }
  }

  function openDeactivateModal(id) {
    const vehicle = vehiclesData.find(v => v.id === id);
    if (!vehicle) return;

    activeActionId = id;
    const modal = document.getElementById('deactivateVehicleModal');
    const nameSpan = document.getElementById('deactivateVehicleName');
    if (nameSpan) nameSpan.textContent = vehicle.name;

    if (window.openModal) {
      window.openModal('deactivateVehicleModal');
    } else if (modal) {
      modal.classList.add('show');
    }
  }

  function confirmDeactivate() {
    if (!activeActionId) return;

    const index = vehiclesData.findIndex(v => v.id === activeActionId);
    if (index !== -1) {
      vehiclesData[index].status = 'inactive';
      vehiclesData[index].updatedAt = new Date().toISOString().split('T')[0].replace(/-/g, '/');

      if (window.showToast) {
        window.showToast('تعطيل نوع المركبة', 'تم تعطيل نوع المركبة.', 'info');
      }
    }

    if (window.closeModal) {
      window.closeModal('deactivateVehicleModal');
    } else if (modal) {
      modal.classList.remove('show');
    }
    activeActionId = null;

    updateMetrics();
    renderTable();
  }

  function openActivateModal(id) {
    const vehicle = vehiclesData.find(v => v.id === id);
    if (!vehicle) return;

    activeActionId = id;
    const modal = document.getElementById('activateVehicleModal');
    const nameSpan = document.getElementById('activateVehicleName');
    if (nameSpan) nameSpan.textContent = vehicle.name;

    if (window.openModal) {
      window.openModal('activateVehicleModal');
    } else if (modal) {
      modal.classList.add('show');
    }
  }

  function confirmActivate() {
    if (!activeActionId) return;

    const index = vehiclesData.findIndex(v => v.id === activeActionId);
    if (index !== -1) {
      vehiclesData[index].status = 'active';
      vehiclesData[index].updatedAt = new Date().toISOString().split('T')[0].replace(/-/g, '/');

      if (window.showToast) {
        window.showToast('تفعيل نوع المركبة', 'تم تفعيل نوع المركبة بنجاح.', 'success');
      }
    }

    if (window.closeModal) {
      window.closeModal('activateVehicleModal');
    } else if (modal) {
      modal.classList.remove('show');
    }
    activeActionId = null;

    updateMetrics();
    renderTable();
  }

  function refreshData() {
    const refreshBtn = document.getElementById('btnRefreshVehicles');
    const tableBody = document.getElementById('vehiclesTableBody');

    if (refreshBtn) {
      const icon = refreshBtn.querySelector('svg');
      if (icon) icon.classList.add('spin-loading');
    }

    if (tableBody) {
      let skeletonHtml = '';
      for (let i = 0; i < 5; i++) {
        skeletonHtml += `
          <tr class="vehicles-skeleton-row">
            <td><div class="vehicles-skeleton-bar" style="width: 130px;"></div></td>
            <td><div class="vehicles-skeleton-bar" style="width: 250px;"></div></td>
            <td><div class="vehicles-skeleton-bar" style="width: 100px;"></div></td>
            <td><div class="vehicles-skeleton-bar" style="width: 70px;"></div></td>
            <td><div class="vehicles-skeleton-bar" style="width: 90px;"></div></td>
            <td><div class="vehicles-skeleton-bar" style="width: 90px;"></div></td>
            <td><div class="vehicles-skeleton-bar" style="width: 160px;"></div></td>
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
        window.showToast('تحديث البيانات', 'تم تحديث بيانات المركبات.', 'success');
      }
    }, 450);
  }

  function exportData() {
    if (window.showToast) {
      window.showToast('تصدير البيانات', 'تم تصدير قائمة أنواع المركبات بصيغة Excel بنجاح.', 'info');
    }
  }

  function simulateLoading() {
    const tableBody = document.getElementById('vehiclesTableBody');
    if (!tableBody) return;

    let skeletonHtml = '';
    for (let i = 0; i < 6; i++) {
      skeletonHtml += `
        <tr class="vehicles-skeleton-row">
          <td><div class="vehicles-skeleton-bar" style="width: 140px;"></div></td>
          <td><div class="vehicles-skeleton-bar" style="width: 270px;"></div></td>
          <td><div class="vehicles-skeleton-bar" style="width: 100px;"></div></td>
          <td><div class="vehicles-skeleton-bar" style="width: 75px;"></div></td>
          <td><div class="vehicles-skeleton-bar" style="width: 95px;"></div></td>
          <td><div class="vehicles-skeleton-bar" style="width: 95px;"></div></td>
          <td><div class="vehicles-skeleton-bar" style="width: 170px;"></div></td>
        </tr>
      `;
    }
    tableBody.innerHTML = skeletonHtml;

    setTimeout(() => {
      renderTable();
    }, 700);
  }

  function simulateError() {
    const tableCard = document.getElementById('vehiclesTableCard');
    const emptyState = document.getElementById('vehiclesEmptyState');
    const errorState = document.getElementById('vehiclesErrorState');

    if (tableCard) tableCard.style.display = 'none';
    if (emptyState) emptyState.style.display = 'none';
    if (errorState) errorState.style.display = 'block';
  }

  function retryError() {
    const errorState = document.getElementById('vehiclesErrorState');
    if (errorState) errorState.style.display = 'none';
    renderTable();
    updateMetrics();
  }

  function initEvents() {
    const searchInput = document.getElementById('vehiclesSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', () => {
        applyFilters();
      });
    }

    const applyBtn = document.getElementById('btnApplyVehiclesFilter');
    if (applyBtn) {
      applyBtn.addEventListener('click', () => {
        applyFilters();
      });
    }

    const resetBtn = document.getElementById('btnResetVehiclesFilter');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        resetFilters();
      });
    }

    const topResetBtn = document.getElementById('btnTopResetVehicles');
    if (topResetBtn) {
      topResetBtn.addEventListener('click', () => {
        resetFilters();
      });
    }

    const emptyResetBtn = document.getElementById('btnEmptyVehiclesReset');
    if (emptyResetBtn) {
      emptyResetBtn.addEventListener('click', () => {
        resetFilters();
      });
    }

    const addBtn = document.getElementById('btnAddVehicleType');
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        openAddModal();
      });
    }

    const submitBtn = document.getElementById('btnSubmitVehicleModal');
    if (submitBtn) {
      submitBtn.addEventListener('click', () => {
        saveVehicle();
      });
    }

    const confirmDeactivateBtn = document.getElementById('btnConfirmDeactivateVehicleModal');
    if (confirmDeactivateBtn) {
      confirmDeactivateBtn.addEventListener('click', () => {
        confirmDeactivate();
      });
    }

    const confirmActivateBtn = document.getElementById('btnConfirmActivateVehicleModal');
    if (confirmActivateBtn) {
      confirmActivateBtn.addEventListener('click', () => {
        confirmActivate();
      });
    }

    const refreshBtn = document.getElementById('btnRefreshVehicles');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        refreshData();
      });
    }

    const exportBtn = document.getElementById('btnExportVehicles');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        exportData();
      });
    }

    const simLoadingBtn = document.getElementById('btnSimulateVehiclesLoading');
    if (simLoadingBtn) {
      simLoadingBtn.addEventListener('click', () => {
        simulateLoading();
      });
    }

    const simErrorBtn = document.getElementById('btnSimulateVehiclesError');
    if (simErrorBtn) {
      simErrorBtn.addEventListener('click', () => {
        simulateError();
      });
    }

    const retryErrorBtn = document.getElementById('btnRetryVehiclesError');
    if (retryErrorBtn) {
      retryErrorBtn.addEventListener('click', () => {
        retryError();
      });
    }
  }

  function render() {
    updateMetrics();
    renderTable();
  }

  window.HamoulaVehicles = {
    render,
    openAddModal,
    openEditModal,
    saveVehicle,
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

  document.addEventListener('DOMContentLoaded', () => {
    initEvents();
  });

})();
