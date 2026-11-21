/**
 * ==============================================================================
 * HAMOULA PLATFORM ADMIN DASHBOARD — VEHICLES MANAGEMENT (إدارة المركبات)
 * Screen 06: Actual Registered Fleet Linked to Service Providers
 * Desktop First — RTL — Full Interactive Experience with Demo Data
 * ==============================================================================
 */

(function () {
  'use strict';

  // 14+ سجلاً تجريبياً واقعياً لمركبات منصة حمولة في اليمن
  const INITIAL_VEHICLES = [
    {
      id: 'VH-1001',
      vehicleName: 'تويوتا دينا',
      providerName: 'محمد علي',
      providerType: 'driver', // سائق
      providerId: 'USR-8821',
      vehicleType: 'دينة',
      bodyType: 'صندوق مغلق',
      plateNumber: '1234 - صنعاء',
      manufacturer: 'Toyota',
      model: 'Toyota Dyna',
      year: 2021,
      color: 'أبيض',
      capacity: '5',
      capacityUnit: 'طن',
      status: 'active', // نشطة
      verificationStatus: 'verified', // معتمدة
      registeredAt: '2025/01/12',
      updatedAt: '2025/02/10',
      documents: [
        { name: 'استمارة المركبة (كرت الملكية)', docNumber: 'REG-2021-0941', issueDate: '2021/04/10', expiryDate: '2026/04/10', status: 'verified' },
        { name: 'وثيقة التأمين الشامل', docNumber: 'INS-2024-8832', issueDate: '2024/01/01', expiryDate: '2026/01/01', status: 'verified' },
        { name: 'الفحص الدوري للمركبة', docNumber: 'INSP-2024-5510', issueDate: '2024/06/15', expiryDate: '2025/06/15', status: 'verified' }
      ]
    },
    {
      id: 'VH-1002',
      vehicleName: 'Mercedes Actros',
      providerName: 'شركة الأمان للنقل',
      providerType: 'company', // مكتب / شركة نقل
      providerId: 'USR-9002',
      vehicleType: 'قاطرة',
      bodyType: 'مقطورة مسطحة',
      plateNumber: '5678 - عدن',
      manufacturer: 'Mercedes-Benz',
      model: 'Actros 3340',
      year: 2023,
      color: 'أزرق داكن',
      capacity: '25',
      capacityUnit: 'طن',
      status: 'active',
      verificationStatus: 'verified',
      registeredAt: '2025/01/15',
      updatedAt: '2025/02/14',
      documents: [
        { name: 'استمارة المركبة (كرت الملكية)', docNumber: 'REG-2023-4411', issueDate: '2023/02/12', expiryDate: '2028/02/12', status: 'verified' },
        { name: 'تصريح النقل الثقيل بين المحافظات', docNumber: 'PRM-2024-0091', issueDate: '2024/03/01', expiryDate: '2026/03/01', status: 'verified' },
        { name: 'وثيقة التأمين ضد الغير', docNumber: 'INS-2024-7721', issueDate: '2024/01/10', expiryDate: '2025/12/31', status: 'verified' }
      ]
    },
    {
      id: 'VH-1003',
      vehicleName: 'شاحنة مبردة إيسوزو',
      providerName: 'مؤسسة النور للتجارة',
      providerType: 'company',
      providerId: 'USR-7734',
      vehicleType: 'شاحنة مبردة',
      bodyType: 'ثلاجة تبريد وتجميد (-18°)',
      plateNumber: '2345 - صنعاء',
      manufacturer: 'Isuzu',
      model: 'Isuzu Forward FVR',
      year: 2022,
      color: 'أبيض',
      capacity: '10',
      capacityUnit: 'طن',
      status: 'suspended', // موقوفة
      verificationStatus: 'pending', // بانتظار التحقق
      registeredAt: '2025/02/01',
      updatedAt: '2025/02/20',
      documents: [
        { name: 'استمارة المركبة (كرت الملكية)', docNumber: 'REG-2022-7719', issueDate: '2022/05/20', expiryDate: '2027/05/20', status: 'pending' },
        { name: 'شهادة معايرة وحدة التبريد', docNumber: 'CAL-2024-3320', issueDate: '2024/08/10', expiryDate: '2025/08/10', status: 'pending' }
      ]
    },
    {
      id: 'VH-1004',
      vehicleName: 'سطحة هيدروليك هينو',
      providerName: 'عادل الحسامي',
      providerType: 'driver',
      providerId: 'USR-6620',
      vehicleType: 'سطحة',
      bodyType: 'سطحة هيدروليكية ونش سحب',
      plateNumber: '8912 - تعز',
      manufacturer: 'Hino',
      model: 'Hino Ranger 500',
      year: 2020,
      color: 'أصفر',
      capacity: '8',
      capacityUnit: 'طن',
      status: 'active',
      verificationStatus: 'verified',
      registeredAt: '2025/01/20',
      updatedAt: '2025/02/18',
      documents: [
        { name: 'استمارة المركبة (كرت الملكية)', docNumber: 'REG-2020-1102', issueDate: '2020/09/14', expiryDate: '2025/09/14', status: 'verified' },
        { name: 'ترخيص السلامة للونش والرفع', docNumber: 'LCN-2024-9912', issueDate: '2024/02/10', expiryDate: '2025/02/10', status: 'verified' }
      ]
    },
    {
      id: 'VH-1005',
      vehicleName: 'وانيت هايلوكس',
      providerName: 'ياسر المقالح',
      providerType: 'driver',
      providerId: 'USR-5519',
      vehicleType: 'وانيت',
      bodyType: 'حوض مفتوح مع شبك حماية',
      plateNumber: '3456 - إب',
      manufacturer: 'Toyota',
      model: 'Hilux Double Cab',
      year: 2022,
      color: 'فضي',
      capacity: '1.5',
      capacityUnit: 'طن',
      status: 'active',
      verificationStatus: 'verified',
      registeredAt: '2025/01/22',
      updatedAt: '2025/02/12',
      documents: [
        { name: 'استمارة المركبة', docNumber: 'REG-2022-3344', issueDate: '2022/11/05', expiryDate: '2027/11/05', status: 'verified' },
        { name: 'رخصة قيادة نقل خفيف', docNumber: 'DRV-2021-9980', issueDate: '2021/03/15', expiryDate: '2026/03/15', status: 'verified' }
      ]
    },
    {
      id: 'VH-1006',
      vehicleName: 'شاحنة فولفو FH',
      providerName: 'شركة الوفاق اللوجستية',
      providerType: 'company',
      providerId: 'USR-9110',
      vehicleType: 'قاطرة',
      bodyType: 'رأس قاطرة لنقل الحاويات',
      plateNumber: '7890 - الحديدة',
      manufacturer: 'Volvo',
      model: 'Volvo FH16 750',
      year: 2024,
      color: 'أبيض لؤلؤي',
      capacity: '30',
      capacityUnit: 'طن',
      status: 'active',
      verificationStatus: 'verified',
      registeredAt: '2025/02/05',
      updatedAt: '2025/02/25',
      documents: [
        { name: 'استمارة المركبة', docNumber: 'REG-2024-9988', issueDate: '2024/01/10', expiryDate: '2029/01/10', status: 'verified' },
        { name: 'تصريح دخول الموانئ البحرية', docNumber: 'PRT-2024-1100', issueDate: '2024/02/01', expiryDate: '2025/02/01', status: 'verified' }
      ]
    },
    {
      id: 'VH-1007',
      vehicleName: 'إيسوزو دينا',
      providerName: 'كمال الشرعبي',
      providerType: 'driver',
      providerId: 'USR-4432',
      vehicleType: 'دينة',
      bodyType: 'صندوق خشبي عالي',
      plateNumber: '4567 - صنعاء',
      manufacturer: 'Isuzu',
      model: 'Isuzu NPR 71',
      year: 2019,
      color: 'أزرق',
      capacity: '4.5',
      capacityUnit: 'طن',
      status: 'unavailable', // غير متاحة
      verificationStatus: 'verified',
      registeredAt: '2025/01/08',
      updatedAt: '2025/02/15',
      documents: [
        { name: 'استمارة المركبة', docNumber: 'REG-2019-8822', issueDate: '2019/08/14', expiryDate: '2024/08/14', status: 'verified' }
      ]
    },
    {
      id: 'VH-1008',
      vehicleName: 'شاحنة ميتسوبيشي كانتر',
      providerName: 'خالد العميسي',
      providerType: 'driver',
      providerId: 'USR-3329',
      vehicleType: 'شاحنة',
      bodyType: 'صندوق مغلق ألمنيوم',
      plateNumber: '6789 - ذمار',
      manufacturer: 'Mitsubishi Fuso',
      model: 'Canter FE85',
      year: 2021,
      color: 'أبيض',
      capacity: '6',
      capacityUnit: 'طن',
      status: 'active',
      verificationStatus: 'pending', // بانتظار التحقق
      registeredAt: '2025/02/10',
      updatedAt: '2025/02/22',
      documents: [
        { name: 'استمارة المركبة', docNumber: 'REG-2021-6677', issueDate: '2021/06/10', expiryDate: '2026/06/10', status: 'pending' },
        { name: 'كشف الفحص الفني', docNumber: 'CHK-2025-0102', issueDate: '2025/01/15', expiryDate: '2026/01/15', status: 'pending' }
      ]
    },
    {
      id: 'VH-1009',
      vehicleName: 'قاطرة مان MAN',
      providerName: 'مؤسسة سبأ لنقل البضائع',
      providerType: 'company',
      providerId: 'USR-9220',
      vehicleType: 'قاطرة',
      bodyType: 'تيدر ستائر جانبية (Curtain-sider)',
      plateNumber: '1122 - صنعاء',
      manufacturer: 'MAN',
      model: 'MAN TGX 18.480',
      year: 2022,
      color: 'أحمر',
      capacity: '28',
      capacityUnit: 'طن',
      status: 'active',
      verificationStatus: 'verified',
      registeredAt: '2025/01/18',
      updatedAt: '2025/02/20',
      documents: [
        { name: 'استمارة المركبة', docNumber: 'REG-2022-5501', issueDate: '2022/03/18', expiryDate: '2027/03/18', status: 'verified' }
      ]
    },
    {
      id: 'VH-1010',
      vehicleName: 'شاحنة مبردة هيونداي',
      providerName: 'ماجد الصليحي',
      providerType: 'driver',
      providerId: 'USR-2218',
      vehicleType: 'شاحنة مبردة',
      bodyType: 'صندوق عازل مع مبرد Thermo King',
      plateNumber: '3344 - عدن',
      manufacturer: 'Hyundai',
      model: 'Mighty EX8',
      year: 2023,
      color: 'أبيض',
      capacity: '7',
      capacityUnit: 'طن',
      status: 'suspended',
      verificationStatus: 'rejected', // مرفوضة
      registeredAt: '2025/02/08',
      updatedAt: '2025/02/26',
      rejectionReason: 'عدم تطابق رقم الشاسيه في استمارة المركبة مع رقم الهيكل المطبوع في الفحص الفني، وانتهاء صلاحية شهادة المعايرة الحرارية.',
      documents: [
        { name: 'استمارة المركبة', docNumber: 'REG-2023-1199', issueDate: '2023/07/20', expiryDate: '2028/07/20', status: 'rejected' },
        { name: 'شهادة الفحص الحراري', docNumber: 'TMP-2023-0044', issueDate: '2023/08/01', expiryDate: '2024/08/01', status: 'rejected' }
      ]
    },
    {
      id: 'VH-1011',
      vehicleName: 'سطحة ونش ثقيل',
      providerName: 'شركة البركة للنقل',
      providerType: 'company',
      providerId: 'USR-9330',
      vehicleType: 'سطحة',
      bodyType: 'سطحة ثلاثية المحاور للمعدات',
      plateNumber: '5566 - مأرب',
      manufacturer: 'Mercedes-Benz',
      model: 'Axor 3335',
      year: 2021,
      color: 'برتقالي',
      capacity: '12',
      capacityUnit: 'طن',
      status: 'active',
      verificationStatus: 'verified',
      registeredAt: '2025/01/25',
      updatedAt: '2025/02/15',
      documents: [
        { name: 'استمارة المركبة', docNumber: 'REG-2021-9922', issueDate: '2021/10/12', expiryDate: '2026/10/12', status: 'verified' }
      ]
    },
    {
      id: 'VH-1012',
      vehicleName: 'شاحنة قلاب رينو',
      providerName: 'فؤاد السقاف',
      providerType: 'driver',
      providerId: 'USR-1109',
      vehicleType: 'شاحنة',
      bodyType: 'قلاب نقل مواد بناء',
      plateNumber: '7788 - صنعاء',
      manufacturer: 'Renault Trucks',
      model: 'Renault C 440',
      year: 2020,
      color: 'أصفر',
      capacity: '18',
      capacityUnit: 'طن',
      status: 'suspended',
      verificationStatus: 'pending', // بانتظار التحقق
      registeredAt: '2025/02/12',
      updatedAt: '2025/02/24',
      documents: [
        { name: 'استمارة المركبة', docNumber: 'REG-2020-3388', issueDate: '2020/04/15', expiryDate: '2025/04/15', status: 'pending' },
        { name: 'تصريح العمل في المشاريع الإنشائية', docNumber: 'PRM-2024-8800', issueDate: '2024/05/01', expiryDate: '2025/05/01', status: 'pending' }
      ]
    },
    {
      id: 'VH-1013',
      vehicleName: 'وانيت نيسان ددسن',
      providerName: 'صالح باعباد',
      providerType: 'driver',
      providerId: 'USR-4401',
      vehicleType: 'وانيت',
      bodyType: 'صندوق بيك أب',
      plateNumber: '9900 - حضرموت',
      manufacturer: 'Nissan',
      model: 'D22 Hardbody',
      year: 2020,
      color: 'أبيض',
      capacity: '1.2',
      capacityUnit: 'طن',
      status: 'active',
      verificationStatus: 'verified',
      registeredAt: '2025/01/14',
      updatedAt: '2025/02/08',
      documents: [
        { name: 'استمارة المركبة', docNumber: 'REG-2020-0012', issueDate: '2020/02/10', expiryDate: '2025/02/10', status: 'verified' }
      ]
    },
    {
      id: 'VH-1014',
      vehicleName: 'دينة تاتا LPT',
      providerName: 'مؤسسة الشفاء للتوزيع',
      providerType: 'company',
      providerId: 'USR-8805',
      vehicleType: 'دينة',
      bodyType: 'صندوق معزول للأدوية',
      plateNumber: '2233 - تعز',
      manufacturer: 'Tata',
      model: 'LPT 709',
      year: 2021,
      color: 'أبيض',
      capacity: '5',
      capacityUnit: 'طن',
      status: 'active',
      verificationStatus: 'verified',
      registeredAt: '2025/01/28',
      updatedAt: '2025/02/17',
      documents: [
        { name: 'استمارة المركبة', docNumber: 'REG-2021-4477', issueDate: '2021/09/20', expiryDate: '2026/09/20', status: 'verified' }
      ]
    }
  ];

  // إدارة حالة الشاشة الإدارية (State Management)
  let vehiclesData = JSON.parse(JSON.stringify(INITIAL_VEHICLES));
  let currentPage = 1;
  const ITEMS_PER_PAGE = 10;
  let currentFilters = {
    search: '',
    vehicleStatus: 'all',
    verificationStatus: 'all',
    vehicleType: 'all',
    providerType: 'all'
  };

  let activeVehicleId = null;
  let activeReviewId = null;
  let isSimulatingError = false;

  /**
   * تصفية البيانات وفق المعايير المدخلة
   */
  function getFilteredVehicles() {
    if (isSimulatingError) return [];

    return vehiclesData.filter(item => {
      // 1. البحث النصي
      if (currentFilters.search) {
        const term = currentFilters.search.trim().toLowerCase();
        const matchPlate = item.plateNumber.toLowerCase().includes(term);
        const matchProvider = item.providerName.toLowerCase().includes(term);
        const matchVehicle = item.vehicleName.toLowerCase().includes(term);
        const matchModel = item.model.toLowerCase().includes(term);
        const matchCode = item.id.toLowerCase().includes(term);
        if (!matchPlate && !matchProvider && !matchVehicle && !matchModel && !matchCode) {
          return false;
        }
      }

      // 2. فلتر حالة المركبة
      if (currentFilters.vehicleStatus !== 'all' && item.status !== currentFilters.vehicleStatus) {
        return false;
      }

      // 3. فلتر حالة التحقق
      if (currentFilters.verificationStatus !== 'all' && item.verificationStatus !== currentFilters.verificationStatus) {
        return false;
      }

      // 4. فلتر نوع المركبة
      if (currentFilters.vehicleType !== 'all' && item.vehicleType !== currentFilters.vehicleType) {
        return false;
      }

      // 5. فلتر نوع مقدم الخدمة
      if (currentFilters.providerType !== 'all' && item.providerType !== currentFilters.providerType) {
        return false;
      }

      return true;
    });
  }

  /**
   * تحديث بطاقات المؤشرات الأربعة
   * المواصفات:
   * إجمالي المركبات: 128
   * المركبات النشطة: 96
   * بانتظار التحقق: 14
   * المركبات الموقوفة: 18
   */
  function updateMetrics() {
    // حساب الفروق الحركية استناداً إلى الـ Demo Data لتظل متناغمة مع الأرقام المطلوبة
    const baseTotal = 128;
    const baseActive = 96;
    const basePending = 14;
    const baseSuspended = 18;

    // حساب التغيرات عن الحالة الأصلية
    const activeCount = vehiclesData.filter(v => v.status === 'active').length;
    const suspendedCount = vehiclesData.filter(v => v.status === 'suspended').length;
    const pendingCount = vehiclesData.filter(v => v.verificationStatus === 'pending').length;

    const origActive = INITIAL_VEHICLES.filter(v => v.status === 'active').length;
    const origSuspended = INITIAL_VEHICLES.filter(v => v.status === 'suspended').length;
    const origPending = INITIAL_VEHICLES.filter(v => v.verificationStatus === 'pending').length;
    const origTotal = INITIAL_VEHICLES.length;

    const currentTotal = baseTotal + (vehiclesData.length - origTotal);
    const currentActive = Math.max(0, baseActive + (activeCount - origActive));
    const currentPending = Math.max(0, basePending + (pendingCount - origPending));
    const currentSuspended = Math.max(0, baseSuspended + (suspendedCount - origSuspended));

    const totalEl = document.getElementById('metricVmTotal');
    const activeEl = document.getElementById('metricVmActive');
    const pendingEl = document.getElementById('metricVmPending');
    const suspendedEl = document.getElementById('metricVmSuspended');
    const badgeEl = document.getElementById('vmHeaderCountBadge');

    if (totalEl) totalEl.textContent = currentTotal;
    if (activeEl) activeEl.textContent = currentActive;
    if (pendingEl) pendingEl.textContent = currentPending;
    if (suspendedEl) suspendedEl.textContent = currentSuspended;
    if (badgeEl) badgeEl.textContent = `${currentTotal} مركبة مسجلة`;
  }

  /**
   * توليد شارة حالة المركبة
   */
  function getVehicleStatusBadge(status) {
    if (status === 'active') {
      return '<span class="vm-status-badge active">نشطة</span>';
    } else if (status === 'suspended') {
      return '<span class="vm-status-badge suspended">موقوفة</span>';
    } else if (status === 'unavailable') {
      return '<span class="vm-status-badge unavailable">غير متاحة</span>';
    }
    return `<span class="vm-status-badge unavailable">${status}</span>`;
  }

  /**
   * توليد شارة حالة التحقق
   */
  function getVerificationBadge(status) {
    if (status === 'verified') {
      return '<span class="vm-verif-badge verified"><svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="20 6 9 17 4 12"/></svg> معتمدة</span>';
    } else if (status === 'pending') {
      return '<span class="vm-verif-badge pending"><svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2.5" fill="none"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg> بانتظار التحقق</span>';
    } else if (status === 'rejected') {
      return '<span class="vm-verif-badge rejected"><svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2.5" fill="none"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg> مرفوضة</span>';
    }
    return `<span class="vm-verif-badge">${status}</span>`;
  }

  /**
   * توليد شارة نوع مقدم الخدمة
   */
  function getProviderBadge(type) {
    if (type === 'driver') {
      return '<span class="vm-provider-badge driver"><svg viewBox="0 0 24 24" width="10" height="10" stroke="currentColor" stroke-width="2" fill="none"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg> سائق</span>';
    } else {
      return '<span class="vm-provider-badge company"><svg viewBox="0 0 24 24" width="10" height="10" stroke="currentColor" stroke-width="2" fill="none"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg> مكتب / شركة نقل</span>';
    }
  }

  /**
   * رسم صفوف الجدول
   */
  function renderTableRows(items) {
    const tbody = document.getElementById('vmTableBody');
    if (!tbody) return;

    if (items.length === 0) {
      tbody.innerHTML = '';
      return;
    }

    tbody.innerHTML = items.map(vehicle => {
      const isPending = vehicle.verificationStatus === 'pending';
      const isActive = vehicle.status === 'active';
      const isSuspended = vehicle.status === 'suspended';

      return `
        <tr data-vehicle-id="${vehicle.id}">
          <!-- 1. المركبة -->
          <td>
            <div class="vm-cell-vehicle">
              <div class="vm-vehicle-icon">
                <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none">
                  <rect x="1" y="3" width="15" height="13"/>
                  <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/>
                  <circle cx="5.5" cy="18.5" r="2.5"/>
                  <circle cx="18.5" cy="18.5" r="2.5"/>
                </svg>
              </div>
              <div class="vm-vehicle-meta">
                <span class="vm-vehicle-name">${vehicle.vehicleName}</span>
                <span class="vm-vehicle-code">${vehicle.id} • ${vehicle.bodyType || ''}</span>
              </div>
            </div>
          </td>

          <!-- 2. مقدم الخدمة -->
          <td>
            <div class="vm-cell-provider">
              <span class="vm-provider-name">${vehicle.providerName}</span>
              ${getProviderBadge(vehicle.providerType)}
            </div>
          </td>

          <!-- 3. نوع المركبة -->
          <td>
            <span class="vm-type-tag">${vehicle.vehicleType}</span>
          </td>

          <!-- 4. رقم اللوحة -->
          <td>
            <div class="vm-plate-badge" title="رقم اللوحة المرورية">
              <span class="vm-plate-country">اليمن</span>
              <span class="vm-plate-text">${vehicle.plateNumber}</span>
            </div>
          </td>

          <!-- 5. الموديل -->
          <td>
            <span style="font-size: var(--font-size-xs); font-weight: var(--font-weight-medium); color: var(--text-primary); font-family: monospace;">${vehicle.model}</span>
          </td>

          <!-- 6. سنة الصنع -->
          <td>
            <span style="font-family: monospace; font-size: var(--font-size-xs);">${vehicle.year}</span>
          </td>

          <!-- 7. السعة -->
          <td>
            <span style="font-weight: var(--font-weight-semibold); color: var(--text-primary);">${vehicle.capacity} ${vehicle.capacityUnit}</span>
          </td>

          <!-- 8. حالة المركبة -->
          <td>
            ${getVehicleStatusBadge(vehicle.status)}
          </td>

          <!-- 9. حالة التحقق -->
          <td>
            ${getVerificationBadge(vehicle.verificationStatus)}
          </td>

          <!-- 10. الإجراءات -->
          <td>
            <div class="vm-row-actions">
              <button type="button" class="vm-action-btn" title="عرض التفاصيل" onclick="window.HamoulaVehiclesManagement.openDetails('${vehicle.id}')">
                <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                <span>التفاصيل</span>
              </button>

              <button type="button" class="vm-action-btn" title="عرض المستندات" onclick="window.HamoulaVehiclesManagement.openDocs('${vehicle.id}')">
                <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
                <span>المستندات</span>
              </button>

              <button type="button" class="vm-action-btn" title="تعديل بيانات المركبة" onclick="window.HamoulaVehiclesManagement.openEdit('${vehicle.id}')">
                <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                <span>تعديل</span>
              </button>

              ${isPending ? `
                <button type="button" class="vm-action-btn review-btn" title="مراجعة التحقق الإداري" onclick="window.HamoulaVehiclesManagement.openReview('${vehicle.id}')">
                  <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2.5" fill="none"><polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                  <span>مراجعة</span>
                </button>
              ` : ''}

              ${isActive ? `
                <button type="button" class="vm-action-btn" style="color: var(--color-error);" title="إيقاف المركبة" onclick="window.HamoulaVehiclesManagement.openDeactivate('${vehicle.id}')">
                  <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
                  <span>إيقاف</span>
                </button>
              ` : ''}

              ${isSuspended ? `
                <button type="button" class="vm-action-btn" style="color: var(--color-success);" title="تفعيل المركبة" onclick="window.HamoulaVehiclesManagement.openActivate('${vehicle.id}')">
                  <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><polyline points="20 6 9 17 4 12"/></svg>
                  <span>تفعيل</span>
                </button>
              ` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  /**
   * رسم أزرار ومعلومات الترقيم (Pagination)
   */
  function renderPagination(totalItems) {
    const infoEl = document.getElementById('vmPaginationInfo');
    const controlsEl = document.getElementById('vmPaginationControls');
    if (!infoEl || !controlsEl) return;

    if (totalItems === 0) {
      infoEl.textContent = 'لا توجد نتائج';
      controlsEl.innerHTML = '';
      return;
    }

    const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE);
    const startItem = (currentPage - 1) * ITEMS_PER_PAGE + 1;
    const endItem = Math.min(currentPage * ITEMS_PER_PAGE, totalItems);

    infoEl.textContent = `عرض ${startItem}–${endItem} من أصل ${totalItems} مركبة`;

    let html = '';

    // زر السابق
    html += `
      <button type="button" class="pagination-btn" ${currentPage === 1 ? 'disabled' : ''} onclick="window.HamoulaVehiclesManagement.goToPage(${currentPage - 1})">
        السابق
      </button>
    `;

    // أرقام الصفحات
    for (let i = 1; i <= totalPages; i++) {
      html += `
        <button type="button" class="pagination-btn ${i === currentPage ? 'active' : ''}" onclick="window.HamoulaVehiclesManagement.goToPage(${i})">
          ${i}
        </button>
      `;
    }

    // زر التالي
    html += `
      <button type="button" class="pagination-btn" ${currentPage === totalPages ? 'disabled' : ''} onclick="window.HamoulaVehiclesManagement.goToPage(${currentPage + 1})">
        التالي
      </button>
    `;

    controlsEl.innerHTML = html;
  }

  /**
   * التحديث الرئيسي لشاشة إدارة المركبات
   */
  function render() {
    updateMetrics();

    const filtered = getFilteredVehicles();
    const tableCard = document.getElementById('vmTableCard');
    const emptyState = document.getElementById('vmEmptyState');
    const errorState = document.getElementById('vmErrorState');

    if (isSimulatingError) {
      if (tableCard) tableCard.style.display = 'none';
      if (emptyState) emptyState.style.display = 'none';
      if (errorState) errorState.style.display = 'flex';
      return;
    } else {
      if (errorState) errorState.style.display = 'none';
    }

    if (filtered.length === 0) {
      if (tableCard) tableCard.style.display = 'none';
      if (emptyState) emptyState.style.display = 'flex';
      return;
    } else {
      if (tableCard) tableCard.style.display = 'block';
      if (emptyState) emptyState.style.display = 'none';
    }

    // التحقق من حدود الصفحة
    const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
    if (currentPage > totalPages) {
      currentPage = 1;
    }

    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    const paginatedItems = filtered.slice(startIndex, startIndex + ITEMS_PER_PAGE);

    renderTableRows(paginatedItems);
    renderPagination(filtered.length);
  }

  /**
   * الانتقال لصفحة محددة
   */
  function goToPage(page) {
    currentPage = page;
    render();
    const scrollContainer = document.getElementById('mainContentScroll');
    if (scrollContainer) {
      scrollContainer.scrollTo({ top: 200, behavior: 'smooth' });
    }
  }

  /**
   * فتح نافذة تفاصيل المركبة (Modal / Drawer)
   */
  function openDetails(vehicleId) {
    const vehicle = vehiclesData.find(v => v.id === vehicleId);
    if (!vehicle) return;

    activeVehicleId = vehicleId;

    // تعبئة البيانات في النافذة
    const titleEl = document.getElementById('vmDetailsTitle');
    const nameEl = document.getElementById('vmDetailVehicleName');
    const typeEl = document.getElementById('vmDetailVehicleType');
    const bodyEl = document.getElementById('vmDetailBodyType');
    const plateEl = document.getElementById('vmDetailPlateNumber');
    const manufEl = document.getElementById('vmDetailManufacturer');
    const modelEl = document.getElementById('vmDetailModel');
    const yearEl = document.getElementById('vmDetailYear');
    const colorEl = document.getElementById('vmDetailColor');
    const capEl = document.getElementById('vmDetailCapacity');

    const provNameEl = document.getElementById('vmDetailProviderName');
    const provTypeEl = document.getElementById('vmDetailProviderType');
    const provIdEl = document.getElementById('vmDetailProviderId');

    const statusEl = document.getElementById('vmDetailStatus');
    const verifEl = document.getElementById('vmDetailVerification');
    const regDateEl = document.getElementById('vmDetailRegDate');
    const updateDateEl = document.getElementById('vmDetailUpdateDate');

    if (titleEl) titleEl.textContent = `تفاصيل المركبة: ${vehicle.vehicleName} (${vehicle.plateNumber})`;
    if (nameEl) nameEl.textContent = vehicle.vehicleName;
    if (typeEl) typeEl.textContent = vehicle.vehicleType;
    if (bodyEl) bodyEl.textContent = vehicle.bodyType || 'غير محدد';
    if (plateEl) plateEl.textContent = vehicle.plateNumber;
    if (manufEl) manufEl.textContent = vehicle.manufacturer || '—';
    if (modelEl) modelEl.textContent = vehicle.model;
    if (yearEl) yearEl.textContent = vehicle.year;
    if (colorEl) colorEl.textContent = vehicle.color || '—';
    if (capEl) capEl.textContent = `${vehicle.capacity} ${vehicle.capacityUnit}`;

    if (provNameEl) provNameEl.textContent = vehicle.providerName;
    if (provTypeEl) provTypeEl.innerHTML = getProviderBadge(vehicle.providerType);
    if (provIdEl) provIdEl.textContent = vehicle.providerId || '—';

    if (statusEl) statusEl.innerHTML = getVehicleStatusBadge(vehicle.status);
    if (verifEl) verifEl.innerHTML = getVerificationBadge(vehicle.verificationStatus);
    if (regDateEl) regDateEl.textContent = vehicle.registeredAt;
    if (updateDateEl) updateDateEl.textContent = vehicle.updatedAt;

    window.openModal('vehicleMgmtDetailsModal');
  }

  /**
   * فتح نافذة مستندات المركبة
   */
  function openDocs(vehicleId) {
    const vehicle = vehiclesData.find(v => v.id === vehicleId);
    if (!vehicle) return;

    activeVehicleId = vehicleId;

    const titleEl = document.getElementById('vmDocsModalTitle');
    const listEl = document.getElementById('vmDocsListContainer');

    if (titleEl) titleEl.textContent = `مستندات المركبة: ${vehicle.vehicleName} (${vehicle.plateNumber})`;

    if (listEl) {
      if (!vehicle.documents || vehicle.documents.length === 0) {
        listEl.innerHTML = '<p style="text-align: center; color: var(--text-muted); padding: 20px;">لا توجد مستندات مرفقة لهذه المركبة.</p>';
      } else {
        listEl.innerHTML = vehicle.documents.map(doc => `
          <div class="vm-doc-card">
            <div class="vm-doc-info">
              <div class="vm-doc-icon">
                <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
              </div>
              <div class="vm-doc-texts">
                <span class="vm-doc-name">${doc.name}</span>
                <span class="vm-doc-sub">رقم المستند: <strong>${doc.docNumber}</strong> • صالحة حتى: <strong style="font-family: monospace;">${doc.expiryDate}</strong></span>
              </div>
            </div>
            <div class="vm-doc-actions">
              ${getVerificationBadge(doc.status)}
              <button type="button" class="btn btn-sm btn-secondary" onclick="window.showToast('معاينة المستند', 'تم فتح مستند (${doc.name}) للمراجعة والتدقيق', 'info')">
                <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                <span>معاينة</span>
              </button>
            </div>
          </div>
        `).join('');
      }
    }

    window.openModal('vehicleMgmtDocsModal');
  }

  /**
   * فتح نافذة مراجعة التحقق الإداري (اعتماد أو رفض)
   */
  function openReview(vehicleId) {
    const vehicle = vehiclesData.find(v => v.id === vehicleId);
    if (!vehicle) return;

    activeReviewId = vehicleId;

    const titleEl = document.getElementById('vmReviewModalTitle');
    const infoEl = document.getElementById('vmReviewVehicleSummary');
    const docsEl = document.getElementById('vmReviewDocsList');
    const reasonContainer = document.getElementById('vmRejectReasonContainer');
    const reasonInput = document.getElementById('vmRejectReasonInput');
    const reasonError = document.getElementById('vmRejectReasonError');

    if (titleEl) titleEl.textContent = `مراجعة مركبة: ${vehicle.vehicleName} (${vehicle.plateNumber})`;

    if (infoEl) {
      infoEl.innerHTML = `
        <div style="background-color: var(--bg-surface-subtle); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 12px; margin-bottom: 14px;">
          <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; font-size: var(--font-size-xs);">
            <div><strong style="color: var(--text-muted);">مقدم الخدمة:</strong> <span style="font-weight: 600;">${vehicle.providerName}</span></div>
            <div><strong style="color: var(--text-muted);">نوع المركبة:</strong> <span>${vehicle.vehicleType}</span></div>
            <div><strong style="color: var(--text-muted);">رقم اللوحة:</strong> <span style="font-family: monospace; font-weight: bold;">${vehicle.plateNumber}</span></div>
            <div><strong style="color: var(--text-muted);">الموديل:</strong> <span>${vehicle.model} (${vehicle.year})</span></div>
            <div><strong style="color: var(--text-muted);">السعة:</strong> <span>${vehicle.capacity} ${vehicle.capacityUnit}</span></div>
            <div><strong style="color: var(--text-muted);">تاريخ التقديم:</strong> <span style="font-family: monospace;">${vehicle.registeredAt}</span></div>
          </div>
        </div>
      `;
    }

    if (docsEl) {
      docsEl.innerHTML = vehicle.documents.map(d => `
        <div style="display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; background: var(--bg-surface); border: 1px solid var(--border-color); border-radius: 4px; margin-bottom: 6px; font-size: 12px;">
          <span>📄 <strong>${d.name}</strong> (رقم: ${d.docNumber})</span>
          <span>تاريخ الانتهاء: <strong style="font-family: monospace;">${d.expiryDate}</strong></span>
        </div>
      `).join('');
    }

    if (reasonContainer) reasonContainer.style.display = 'none';
    if (reasonInput) reasonInput.value = '';
    if (reasonError) reasonError.style.display = 'none';

    window.openModal('vehicleMgmtReviewModal');
  }

  /**
   * فتح نافذة إضافة مركبة جديدة
   */
  function openAddModal() {
    const form = document.getElementById('vmAddVehicleForm');
    if (form) form.reset();

    const errorEl = document.getElementById('vmAddError');
    if (errorEl) errorEl.style.display = 'none';

    window.openModal('vehicleMgmtAddModal');
  }

  /**
   * فتح نافذة تعديل بيانات المركبة
   */
  function openEdit(vehicleId) {
    const vehicle = vehiclesData.find(v => v.id === vehicleId);
    if (!vehicle) return;

    activeVehicleId = vehicleId;

    document.getElementById('vmEditVehicleId').value = vehicle.id;
    document.getElementById('vmEditProviderName').value = vehicle.providerName;
    document.getElementById('vmEditProviderType').value = vehicle.providerType;
    document.getElementById('vmEditVehicleType').value = vehicle.vehicleType;
    document.getElementById('vmEditBodyType').value = vehicle.bodyType || '';
    document.getElementById('vmEditPlateNumber').value = vehicle.plateNumber;
    document.getElementById('vmEditManufacturer').value = vehicle.manufacturer || '';
    document.getElementById('vmEditModel').value = vehicle.model;
    document.getElementById('vmEditYear').value = vehicle.year;
    document.getElementById('vmEditColor').value = vehicle.color || '';
    document.getElementById('vmEditCapacity').value = vehicle.capacity;
    document.getElementById('vmEditCapacityUnit').value = vehicle.capacityUnit;
    document.getElementById('vmEditStatus').value = vehicle.status;

    window.openModal('vehicleMgmtEditModal');
  }

  /**
   * فتح نافذة تأكيد إيقاف المركبة
   */
  function openDeactivate(vehicleId) {
    const vehicle = vehiclesData.find(v => v.id === vehicleId);
    if (!vehicle) return;

    activeVehicleId = vehicleId;
    const nameEl = document.getElementById('vmDeactivateVehicleName');
    if (nameEl) nameEl.textContent = `${vehicle.vehicleName} (لوحة: ${vehicle.plateNumber})`;

    window.openModal('vehicleMgmtDeactivateModal');
  }

  /**
   * فتح نافذة تأكيد تفعيل المركبة
   */
  function openActivate(vehicleId) {
    const vehicle = vehiclesData.find(v => v.id === vehicleId);
    if (!vehicle) return;

    activeVehicleId = vehicleId;
    const nameEl = document.getElementById('vmActivateVehicleName');
    if (nameEl) nameEl.textContent = `${vehicle.vehicleName} (لوحة: ${vehicle.plateNumber})`;

    window.openModal('vehicleMgmtActivateModal');
  }

  /**
   * تهيئة الأحداث وعناصر التحكم
   */
  function initEvents() {
    // 1. أزرار التصفية والبحث
    const btnApplyFilter = document.getElementById('btnApplyVmFilter');
    const btnResetFilter = document.getElementById('btnResetVmFilter');
    const searchInput = document.getElementById('vmSearchInput');
    const statusSelect = document.getElementById('filterVmStatus');
    const verifSelect = document.getElementById('filterVmVerification');
    const typeSelect = document.getElementById('filterVmType');
    const providerSelect = document.getElementById('filterVmProvider');

    if (btnApplyFilter) {
      btnApplyFilter.addEventListener('click', () => {
        currentFilters.search = searchInput ? searchInput.value : '';
        currentFilters.vehicleStatus = statusSelect ? statusSelect.value : 'all';
        currentFilters.verificationStatus = verifSelect ? verifSelect.value : 'all';
        currentFilters.vehicleType = typeSelect ? typeSelect.value : 'all';
        currentFilters.providerType = providerSelect ? providerSelect.value : 'all';
        currentPage = 1;
        render();
        window.showToast('تصفية المركبات', 'تم تطبيق معايير التصفية والبحث بنجاح', 'info');
      });
    }

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        currentFilters.search = searchInput.value;
        currentPage = 1;
        render();
      });
    }

    function resetFilters() {
      if (searchInput) searchInput.value = '';
      if (statusSelect) statusSelect.value = 'all';
      if (verifSelect) verifSelect.value = 'all';
      if (typeSelect) typeSelect.value = 'all';
      if (providerSelect) providerSelect.value = 'all';

      currentFilters = {
        search: '',
        vehicleStatus: 'all',
        verificationStatus: 'all',
        vehicleType: 'all',
        providerType: 'all'
      };
      currentPage = 1;
      isSimulatingError = false;
      render();
      window.showToast('إعادة ضبط', 'تمت استعادة كافة معايير الفلترة الافتراضية', 'info');
    }

    if (btnResetFilter) btnResetFilter.addEventListener('click', resetFilters);
    const btnEmptyReset = document.getElementById('btnEmptyVmReset');
    if (btnEmptyReset) btnEmptyReset.addEventListener('click', resetFilters);

    // 2. زر إضافة مركبة في الترويسة
    const btnAddVehicle = document.getElementById('btnAddVehicle');
    if (btnAddVehicle) {
      btnAddVehicle.addEventListener('click', openAddModal);
    }

    // 3. زر تصدير البيانات
    const btnExportData = document.getElementById('btnExportVehicles');
    if (btnExportData) {
      btnExportData.addEventListener('click', () => {
        window.showToast('تصدير البيانات', 'تم تصدير سجلات المركبات بنجاح (Excel / CSV)', 'success');
      });
    }

    // 4. زر تحديث البيانات (Refreshing State)
    const btnRefresh = document.getElementById('btnRefreshVehicles');
    if (btnRefresh) {
      btnRefresh.addEventListener('click', () => {
        const icon = btnRefresh.querySelector('svg');
        if (icon) icon.classList.add('vm-spin');
        btnRefresh.disabled = true;

        setTimeout(() => {
          if (icon) icon.classList.remove('vm-spin');
          btnRefresh.disabled = false;
          render();
          window.showToast('تحديث البيانات', 'تم تحديث بيانات المركبات بنجاح.', 'success');
        }, 600);
      });
    }

    // 5. محاكاة التحميل (Loading State with Skeletons)
    const btnSimulateLoading = document.getElementById('btnSimulateVmLoading');
    if (btnSimulateLoading) {
      btnSimulateLoading.addEventListener('click', () => {
        const tbody = document.getElementById('vmTableBody');
        if (!tbody) return;

        tbody.innerHTML = Array(5).fill(0).map(() => `
          <tr>
            <td><div class="vm-skeleton" style="width: 140px; height: 18px;"></div></td>
            <td><div class="vm-skeleton" style="width: 120px; height: 18px;"></div></td>
            <td><div class="vm-skeleton" style="width: 70px; height: 18px;"></div></td>
            <td><div class="vm-skeleton" style="width: 90px; height: 22px;"></div></td>
            <td><div class="vm-skeleton" style="width: 100px; height: 18px;"></div></td>
            <td><div class="vm-skeleton" style="width: 40px; height: 18px;"></div></td>
            <td><div class="vm-skeleton" style="width: 50px; height: 18px;"></div></td>
            <td><div class="vm-skeleton" style="width: 60px; height: 18px;"></div></td>
            <td><div class="vm-skeleton" style="width: 70px; height: 18px;"></div></td>
            <td><div class="vm-skeleton" style="width: 110px; height: 24px;"></div></td>
          </tr>
        `).join('');

        window.showToast('محاكاة التحميل', 'يتم استعراض حالة التحميل الشبحي (Skeleton Loading)', 'info');

        setTimeout(() => {
          render();
        }, 1200);
      });
    }

    // 6. محاكاة خطأ (Error State)
    const btnSimulateError = document.getElementById('btnSimulateVmError');
    if (btnSimulateError) {
      btnSimulateError.addEventListener('click', () => {
        isSimulatingError = true;
        render();
        window.showToast('محاكاة خطأ', 'تم تفعيل حالة تعذر تحميل بيانات المركبات', 'error');
      });
    }

    const btnRetryError = document.getElementById('btnRetryVmError');
    if (btnRetryError) {
      btnRetryError.addEventListener('click', () => {
        isSimulatingError = false;
        render();
        window.showToast('استعادة الاتصال', 'تمت استعادة الاتصال وتحميل بيانات المركبات بنجاح', 'success');
      });
    }

    // 7. حفظ إضافة مركبة جديدة
    const btnSubmitAdd = document.getElementById('btnSubmitAddVehicle');
    if (btnSubmitAdd) {
      btnSubmitAdd.addEventListener('click', () => {
        const provName = document.getElementById('vmAddProviderName').value.trim();
        const provType = document.getElementById('vmAddProviderType').value;
        const vType = document.getElementById('vmAddVehicleType').value;
        const bodyType = document.getElementById('vmAddBodyType').value.trim();
        const plate = document.getElementById('vmAddPlateNumber').value.trim();
        const manuf = document.getElementById('vmAddManufacturer').value.trim();
        const model = document.getElementById('vmAddModel').value.trim();
        const year = document.getElementById('vmAddYear').value;
        const color = document.getElementById('vmAddColor').value.trim();
        const cap = document.getElementById('vmAddCapacity').value.trim();
        const capUnit = document.getElementById('vmAddCapacityUnit').value;
        const status = document.getElementById('vmAddStatus').value || 'active';

        const errorEl = document.getElementById('vmAddError');

        // تحقق من الحقول الإلزامية
        if (!provName || !plate || !vType || !model) {
          if (errorEl) {
            errorEl.style.display = 'block';
            errorEl.textContent = 'يرجى تعبئة الحقول الإلزامية المؤشرة بعلامة (*).';
          }
          return;
        }

        const newId = `VH-${1000 + vehiclesData.length + 1}`;
        const newVehicle = {
          id: newId,
          vehicleName: `${manuf || vType} ${model}`,
          providerName: provName,
          providerType: provType,
          providerId: `USR-${Math.floor(1000 + Math.random() * 9000)}`,
          vehicleType: vType,
          bodyType: bodyType || 'عادي',
          plateNumber: plate,
          manufacturer: manuf || 'تويوتا',
          model: model,
          year: parseInt(year, 10) || 2023,
          color: color || 'أبيض',
          capacity: cap || '5',
          capacityUnit: capUnit || 'طن',
          status: status,
          verificationStatus: 'verified',
          registeredAt: new Date().toISOString().split('T')[0].replace(/-/g, '/'),
          updatedAt: new Date().toISOString().split('T')[0].replace(/-/g, '/'),
          documents: [
            { name: 'استمارة المركبة', docNumber: `REG-${year}-${Math.floor(1000 + Math.random() * 9000)}`, issueDate: '2024/01/01', expiryDate: '2029/01/01', status: 'verified' }
          ]
        };

        vehiclesData.unshift(newVehicle);
        window.closeModal('vehicleMgmtAddModal');
        currentPage = 1;
        render();
        window.showToast('إضافة مركبة', 'تمت إضافة المركبة بنجاح.', 'success');
      });
    }

    // 8. حفظ تعديلات المركبة
    const btnSubmitEdit = document.getElementById('btnSubmitEditVehicle');
    if (btnSubmitEdit) {
      btnSubmitEdit.addEventListener('click', () => {
        const id = document.getElementById('vmEditVehicleId').value;
        const vehicle = vehiclesData.find(v => v.id === id);
        if (!vehicle) return;

        vehicle.providerName = document.getElementById('vmEditProviderName').value.trim();
        vehicle.providerType = document.getElementById('vmEditProviderType').value;
        vehicle.vehicleType = document.getElementById('vmEditVehicleType').value;
        vehicle.bodyType = document.getElementById('vmEditBodyType').value.trim();
        vehicle.plateNumber = document.getElementById('vmEditPlateNumber').value.trim();
        vehicle.manufacturer = document.getElementById('vmEditManufacturer').value.trim();
        vehicle.model = document.getElementById('vmEditModel').value.trim();
        vehicle.year = parseInt(document.getElementById('vmEditYear').value, 10);
        vehicle.color = document.getElementById('vmEditColor').value.trim();
        vehicle.capacity = document.getElementById('vmEditCapacity').value.trim();
        vehicle.capacityUnit = document.getElementById('vmEditCapacityUnit').value;
        vehicle.status = document.getElementById('vmEditStatus').value;
        vehicle.vehicleName = `${vehicle.manufacturer || vehicle.vehicleType} ${vehicle.model}`;
        vehicle.updatedAt = new Date().toISOString().split('T')[0].replace(/-/g, '/');

        window.closeModal('vehicleMgmtEditModal');
        render();
        window.showToast('تعديل المركبة', 'تم تحديث بيانات المركبة بنجاح.', 'success');
      });
    }

    // 9. تأكيد إيقاف المركبة
    const btnConfirmDeactivate = document.getElementById('btnConfirmDeactivateVehicle');
    if (btnConfirmDeactivate) {
      btnConfirmDeactivate.addEventListener('click', () => {
        if (!activeVehicleId) return;
        const vehicle = vehiclesData.find(v => v.id === activeVehicleId);
        if (vehicle) {
          vehicle.status = 'suspended';
          vehicle.updatedAt = new Date().toISOString().split('T')[0].replace(/-/g, '/');
          window.closeModal('vehicleMgmtDeactivateModal');
          render();
          window.showToast('إيقاف المركبة', 'تم إيقاف المركبة.', 'warning');
        }
      });
    }

    // 10. تأكيد تفعيل المركبة
    const btnConfirmActivate = document.getElementById('btnConfirmActivateVehicle');
    if (btnConfirmActivate) {
      btnConfirmActivate.addEventListener('click', () => {
        if (!activeVehicleId) return;
        const vehicle = vehiclesData.find(v => v.id === activeVehicleId);
        if (vehicle) {
          vehicle.status = 'active';
          vehicle.updatedAt = new Date().toISOString().split('T')[0].replace(/-/g, '/');
          window.closeModal('vehicleMgmtActivateModal');
          render();
          window.showToast('تفعيل المركبة', 'تم تفعيل المركبة بنجاح.', 'success');
        }
      });
    }

    // 11. اعتماد المركبة في نافذة المراجعة
    const btnApproveReview = document.getElementById('btnApproveVehicleReview');
    if (btnApproveReview) {
      btnApproveReview.addEventListener('click', () => {
        if (!activeReviewId) return;
        const vehicle = vehiclesData.find(v => v.id === activeReviewId);
        if (vehicle) {
          vehicle.verificationStatus = 'verified';
          if (vehicle.status === 'suspended') vehicle.status = 'active';
          if (vehicle.documents) {
            vehicle.documents.forEach(d => { d.status = 'verified'; });
          }
          vehicle.updatedAt = new Date().toISOString().split('T')[0].replace(/-/g, '/');
          window.closeModal('vehicleMgmtReviewModal');
          render();
          window.showToast('اعتماد المركبة', 'تم اعتماد المركبة بنجاح.', 'success');
        }
      });
    }

    // 12. رفض المركبة في نافذة المراجعة (مع التحقق الإلزامي من السبب)
    const btnShowRejectField = document.getElementById('btnShowRejectReason');
    const reasonContainer = document.getElementById('vmRejectReasonContainer');
    const btnConfirmReject = document.getElementById('btnConfirmRejectReview');

    if (btnShowRejectField && reasonContainer) {
      btnShowRejectField.addEventListener('click', () => {
        reasonContainer.style.display = 'block';
        const reasonInput = document.getElementById('vmRejectReasonInput');
        if (reasonInput) reasonInput.focus();
      });
    }

    if (btnConfirmReject) {
      btnConfirmReject.addEventListener('click', () => {
        const reasonInput = document.getElementById('vmRejectReasonInput');
        const reasonError = document.getElementById('vmRejectReasonError');
        const reason = reasonInput ? reasonInput.value.trim() : '';

        if (!reason) {
          if (reasonError) reasonError.style.display = 'block';
          if (reasonInput) reasonInput.focus();
          return;
        }

        if (!activeReviewId) return;
        const vehicle = vehiclesData.find(v => v.id === activeReviewId);
        if (vehicle) {
          vehicle.verificationStatus = 'rejected';
          vehicle.rejectionReason = reason;
          if (vehicle.documents) {
            vehicle.documents.forEach(d => { d.status = 'rejected'; });
          }
          vehicle.updatedAt = new Date().toISOString().split('T')[0].replace(/-/g, '/');
          window.closeModal('vehicleMgmtReviewModal');
          render();
          window.showToast('رفض المركبة', 'تم رفض المركبة.', 'error');
        }
      });
    }
  }

  // التهيئة العامة عند جاهزية المستند
  document.addEventListener('DOMContentLoaded', () => {
    initEvents();
  });

  // إتاحة الكائن عالمياً للتكامل مع نظام التوجيه والنوافذ
  window.HamoulaVehiclesManagement = {
    render: render,
    goToPage: goToPage,
    openDetails: openDetails,
    openDocs: openDocs,
    openReview: openReview,
    openEdit: openEdit,
    openDeactivate: openDeactivate,
    openActivate: openActivate
  };

})();
