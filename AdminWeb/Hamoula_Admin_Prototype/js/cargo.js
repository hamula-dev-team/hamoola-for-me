/**
 * ==============================================================================
 * HAMOULA PLATFORM ADMIN DASHBOARD — CARGO MANAGEMENT (إدارة الحمولات)
 * Screen 07: Live Operational Cargo Registry Linked to Transport Operations
 * Desktop First — RTL — Full Interactive Experience with Demo Data
 * ==============================================================================
 */

(function () {
  'use strict';

  // 15 سجلاً تجريبياً واقعياً لحمولات منصة حمولة في اليمن
  const INITIAL_CARGO = [
    {
      id: 'LD-1048',
      clientName: 'أحمد محمد',
      clientType: 'citizen', // مواطن
      clientId: 'USR-7721',
      cargoType: 'أثاث منزلي',
      desc: 'أثاث منزل كامل مع أدوات كهربائية',
      weight: '1.8',
      weightUnit: 'طن',
      fromLocation: 'صنعاء (حي الأصبحي)',
      toLocation: 'تعز (الحوبان)',
      province: 'صنعاء / تعز',
      scope: 'بين المحافظات',
      nature: 'عادي - يحتاج فك وتركيب وتغليف',
      notes: 'يرجى توفير عمال للمساعدة في التنزيل بالطابق الثاني.',
      pickupDate: '2025/02/25',
      deliveryDate: '2025/02/26',
      requestDate: '2025/02/20',
      status: 'available', // متاحة
      updatedAt: '2025/02/20',
      hasRequest: false,
      requestId: null
    },
    {
      id: 'LD-1047',
      clientName: 'مؤسسة النور للتجارة',
      clientType: 'merchant', // تاجر
      clientId: 'USR-9932',
      cargoType: 'بضائع تجارية',
      desc: 'مواد غذائية معلبة وزيوت طعام',
      weight: '8',
      weightUnit: 'طن',
      fromLocation: 'صنعاء (شارع تعز - المستودع المركزي)',
      toLocation: 'عدن (المنصورة - مستودعات كابوتا)',
      province: 'صنعاء / عدن',
      scope: 'بين المحافظات',
      nature: 'طرود وكراتين بضائع على طبليات خشبية',
      notes: 'التحميل من الرصيف مباشرة عبر الرافعة الشوكية.',
      pickupDate: '2025/02/24',
      deliveryDate: '2025/02/25',
      requestDate: '2025/02/19',
      status: 'in-request', // قيد طلب النقل
      updatedAt: '2025/02/21',
      hasRequest: true,
      requestId: 'REQ-4012'
    },
    {
      id: 'LD-1046',
      clientName: 'محمد علي',
      clientType: 'citizen',
      clientId: 'USR-5510',
      cargoType: 'أثاث منزلي',
      desc: 'أجهزة كهربائية وأثاث غرفتين',
      weight: '900',
      weightUnit: 'كجم',
      fromLocation: 'صنعاء (شارع بغداد)',
      toLocation: 'ذمار (وسط المدينة)',
      province: 'صنعاء / ذمار',
      scope: 'بين المحافظات',
      nature: 'أجهزة حساسة تحتاج تثبيت محكم',
      notes: 'يرجى استخدام شاحنة ذات صندوق مغلق ومغطى.',
      pickupDate: '2025/02/23',
      deliveryDate: '2025/02/23',
      requestDate: '2025/02/18',
      status: 'linked', // مرتبطة بطلب نقل
      updatedAt: '2025/02/20',
      hasRequest: true,
      requestId: 'REQ-3988'
    },
    {
      id: 'LD-1045',
      clientName: 'شركة الوادي للتجارة',
      clientType: 'merchant',
      clientId: 'USR-8804',
      cargoType: 'منتجات زراعية',
      desc: 'خضروات وفواكه طازجة',
      weight: '12',
      weightUnit: 'طن',
      fromLocation: 'إب (مزارع السحول)',
      toLocation: 'صنعاء (سوق ذهبان المركزي)',
      province: 'إب / صنعاء',
      scope: 'بين المحافظات',
      nature: 'سريعة التلف - تتطلب شاحنة تهوية جيدة أو مبردة',
      notes: 'التحميل فجراً والوصول في نفس اليوم قبل المغرب.',
      pickupDate: '2025/02/18',
      deliveryDate: '2025/02/18',
      requestDate: '2025/02/17',
      status: 'delivered', // تم نقلها
      updatedAt: '2025/02/19',
      hasRequest: true,
      requestId: 'REQ-3910',
      tripId: 'TR-8091'
    },
    {
      id: 'LD-1044',
      clientName: 'سالم بن محفوظ',
      clientType: 'citizen',
      clientId: 'USR-4419',
      cargoType: 'أثاث منزلي',
      desc: 'طقم كنب ومجلس عربي وغرفة نوم',
      weight: '1.2',
      weightUnit: 'طن',
      fromLocation: 'المكلا (الشرج)',
      toLocation: 'سيئون (شارع الجزائر)',
      province: 'حضرموت',
      scope: 'بين المحافظات',
      nature: 'أثاث خشبي ومفروشات منزلية',
      notes: 'تغليف نايلون كامل لحماية المفروشات من الغبار.',
      pickupDate: '2025/02/27',
      deliveryDate: '2025/02/28',
      requestDate: '2025/02/16',
      status: 'available',
      updatedAt: '2025/02/16',
      hasRequest: false,
      requestId: null
    },
    {
      id: 'LD-1043',
      clientName: 'مصنع سبأ للبلاستيك',
      clientType: 'merchant',
      clientId: 'USR-9122',
      cargoType: 'بضائع تجارية',
      desc: 'حبيبات ومواد خام بلاستيكية',
      weight: '22',
      weightUnit: 'طن',
      fromLocation: 'الحديدة (ميناء الحديدة - المنطقة الحرة)',
      toLocation: 'صنعاء (المنطقة الصناعية - ذهبان)',
      province: 'الحديدة / صنعاء',
      scope: 'بين المحافظات',
      nature: 'أكياس جامبو معبأة على روافع',
      notes: 'يلزم رأس قاطرة مع تيدر مسطح أو جوانب مرتفعة.',
      pickupDate: '2025/02/26',
      deliveryDate: '2025/02/27',
      requestDate: '2025/02/15',
      status: 'in-request',
      updatedAt: '2025/02/18',
      hasRequest: true,
      requestId: 'REQ-4005'
    },
    {
      id: 'LD-1042',
      clientName: 'خالد الحسامي',
      clientType: 'citizen',
      clientId: 'USR-3301',
      cargoType: 'مواد أخرى',
      desc: 'مواد بناء وتشطيب شخصية (بلاط ودهانات)',
      weight: '3',
      weightUnit: 'طن',
      fromLocation: 'تعز (شارع جمال)',
      toLocation: 'إب (العدين)',
      province: 'تعز / إب',
      scope: 'بين المحافظات',
      nature: 'مواد ثقيلة قابلة للكسر',
      notes: 'تثبيت البراميل والصناديق بأحزمة سحب قوية.',
      pickupDate: '2025/02/28',
      deliveryDate: '2025/02/28',
      requestDate: '2025/02/14',
      status: 'available',
      updatedAt: '2025/02/14',
      hasRequest: false,
      requestId: null
    },
    {
      id: 'LD-1041',
      clientName: 'شركة الهلال الدوائية',
      clientType: 'merchant',
      clientId: 'USR-8902',
      cargoType: 'مواد غذائية',
      desc: 'مكملات غذائية ومشروبات صحية معبأة',
      weight: '6',
      weightUnit: 'طن',
      fromLocation: 'صنعاء (شارع الستين الجنوبي)',
      toLocation: 'مأرب (شارع الروضة)',
      province: 'صنعاء / مأرب',
      scope: 'بين المحافظات',
      nature: 'حساسة للحرارة (تحتاج شاحنة مبردة أو معزولة)',
      notes: 'درجة حرارة النقل لا تتجاوز 25 درجة مئوية.',
      pickupDate: '2025/02/25',
      deliveryDate: '2025/02/26',
      requestDate: '2025/02/13',
      status: 'linked',
      updatedAt: '2025/02/17',
      hasRequest: true,
      requestId: 'REQ-3960'
    },
    {
      id: 'LD-1040',
      clientName: 'مروان القاضي',
      clientType: 'citizen',
      clientId: 'USR-5509',
      cargoType: 'أثاث منزلي',
      desc: 'نقل عفش شقة سكنية',
      weight: '2',
      weightUnit: 'طن',
      fromLocation: 'صنعاء (حدة - بالقرب من بريد حدة)',
      toLocation: 'صنعاء (حي الروضة)',
      province: 'صنعاء',
      scope: 'داخل المحافظة',
      nature: 'أثاث منزلي وأدوات مطبخ',
      notes: 'تفريغ بنفس اليوم مع توفير عمالة.',
      pickupDate: '2025/02/13',
      deliveryDate: '2025/02/13',
      requestDate: '2025/02/12',
      status: 'delivered',
      updatedAt: '2025/02/13',
      hasRequest: true,
      requestId: 'REQ-3890',
      tripId: 'TR-8044'
    },
    {
      id: 'LD-1039',
      clientName: 'مؤسسة البركة الزراعية',
      clientType: 'merchant',
      clientId: 'USR-8711',
      cargoType: 'منتجات زراعية',
      desc: 'محصول بن خولاني وعسل سدر دوعني',
      weight: '4',
      weightUnit: 'طن',
      fromLocation: 'تعز (النشمة)',
      toLocation: 'صنعاء (سوق الملح - باب اليمن)',
      province: 'تعز / صنعاء',
      scope: 'بين المحافظات',
      nature: 'بضاعة ذات قيمة مادية عالية',
      notes: 'مغلفة في أكياس خيش وصناديق محكمة ضد الرطوبة.',
      pickupDate: '2025/02/27',
      deliveryDate: '2025/02/28',
      requestDate: '2025/02/11',
      status: 'available',
      updatedAt: '2025/02/11',
      hasRequest: false,
      requestId: null
    },
    {
      id: 'LD-1038',
      clientName: 'وسيم العبسي',
      clientType: 'citizen',
      clientId: 'USR-2209',
      cargoType: 'مواد أخرى',
      desc: 'قطع غيار ومعدات ورشة صيانة',
      weight: '1.5',
      weightUnit: 'طن',
      fromLocation: 'عدن (المعلا)',
      toLocation: 'عدن (الشيخ عثمان)',
      province: 'عدن',
      scope: 'داخل المحافظة',
      nature: 'حديد ومعدات ثقيلة',
      notes: 'تم إلغاء النقل بسبب تأجيل افتتاح الورشة.',
      pickupDate: '2025/02/11',
      deliveryDate: '2025/02/11',
      requestDate: '2025/02/10',
      status: 'cancelled', // ملغاة
      updatedAt: '2025/02/11',
      hasRequest: false,
      requestId: null
    },
    {
      id: 'LD-1037',
      clientName: 'شركة الأندلس التجارية',
      clientType: 'merchant',
      clientId: 'USR-9440',
      cargoType: 'بضائع تجارية',
      desc: 'أجهزة وشاشات إلكترونية ومكيفات',
      weight: '5',
      weightUnit: 'طن',
      fromLocation: 'عدن (ميناء عدن للحاويات)',
      toLocation: 'صنعاء (شارع صخر)',
      province: 'عدن / صنعاء',
      scope: 'بين المحافظات',
      nature: 'أجهزة حساسة قابلة للكسر',
      notes: 'مغلفة بألواح فلين داخل كراتين محكمة.',
      pickupDate: '2025/02/10',
      deliveryDate: '2025/02/11',
      requestDate: '2025/02/09',
      status: 'delivered',
      updatedAt: '2025/02/11',
      hasRequest: true,
      requestId: 'REQ-3840',
      tripId: 'TR-7995'
    },
    {
      id: 'LD-1036',
      clientName: 'علي باحاج',
      clientType: 'citizen',
      clientId: 'USR-3312',
      cargoType: 'أثاث منزلي',
      desc: 'أثاث غرفتين ومجلس ومطبخ',
      weight: '850',
      weightUnit: 'كجم',
      fromLocation: 'المكلا (فوه)',
      toLocation: 'المكلا (ديس المكلا)',
      province: 'حضرموت',
      scope: 'داخل المحافظة',
      nature: 'عفش منزلي عادي',
      notes: 'نقل داخلي سريع عبر دينا أو وانيت كبير.',
      pickupDate: '2025/02/26',
      deliveryDate: '2025/02/26',
      requestDate: '2025/02/08',
      status: 'available',
      updatedAt: '2025/02/08',
      hasRequest: false,
      requestId: null
    },
    {
      id: 'LD-1035',
      clientName: 'شركة القمة للصناعات',
      clientType: 'merchant',
      clientId: 'USR-9550',
      cargoType: 'مواد غذائية',
      desc: 'أكياس دقيق وسكر وأرز',
      weight: '25',
      weightUnit: 'طن',
      fromLocation: 'الحديدة (مطاحن وصوامع البحر الأحمر)',
      toLocation: 'ذمار (سوق الجملة)',
      province: 'الحديدة / ذمار',
      scope: 'بين المحافظات',
      nature: 'أكياس وزن 50 كجم على طبليات',
      notes: 'يلزم قاطرة حمولة 25 إلى 30 طن مع غطاء مشمع واقٍ من المطر.',
      pickupDate: '2025/02/25',
      deliveryDate: '2025/02/26',
      requestDate: '2025/02/07',
      status: 'in-request',
      updatedAt: '2025/02/15',
      hasRequest: true,
      requestId: 'REQ-3990'
    },
    {
      id: 'LD-1034',
      clientName: 'صادق الصليحي',
      clientType: 'citizen',
      clientId: 'USR-2211',
      cargoType: 'منتجات زراعية',
      desc: 'محصول ذرة بيضاء وحمراء وقمح بلدي',
      weight: '3.5',
      weightUnit: 'طن',
      fromLocation: 'إب (يريم)',
      toLocation: 'صنعاء (سوق الحصبة)',
      province: 'إب / صنعاء',
      scope: 'بين المحافظات',
      nature: 'أكياس خيش محكمة',
      notes: 'شاحنة دينا متوسطة.',
      pickupDate: '2025/02/07',
      deliveryDate: '2025/02/07',
      requestDate: '2025/02/06',
      status: 'delivered',
      updatedAt: '2025/02/08',
      hasRequest: true,
      requestId: 'REQ-3811',
      tripId: 'TR-7950'
    }
  ];

  // إدارة حالة الشاشة الإدارية (State Management)
  let cargoData = JSON.parse(JSON.stringify(INITIAL_CARGO));
  let currentPage = 1;
  const ITEMS_PER_PAGE = 10;
  let currentFilters = {
    search: '',
    status: 'all',
    clientType: 'all',
    cargoType: 'all',
    scope: 'all'
  };

  let activeCargoId = null;
  let isSimulatingError = false;

  /**
   * تصفية البيانات وفق المعايير المدخلة
   */
  function getFilteredCargo() {
    if (isSimulatingError) return [];

    return cargoData.filter(item => {
      // 1. البحث النصي
      if (currentFilters.search) {
        const term = currentFilters.search.trim().toLowerCase();
        const matchId = item.id.toLowerCase().includes(term);
        const matchClient = item.clientName.toLowerCase().includes(term);
        const matchDesc = item.desc.toLowerCase().includes(term);
        const matchFrom = item.fromLocation.toLowerCase().includes(term);
        const matchTo = item.toLocation.toLowerCase().includes(term);
        if (!matchId && !matchClient && !matchDesc && !matchFrom && !matchTo) {
          return false;
        }
      }

      // 2. فلتر حالة الحمولة
      if (currentFilters.status !== 'all' && item.status !== currentFilters.status) {
        return false;
      }

      // 3. فلتر نوع طالب الخدمة
      if (currentFilters.clientType !== 'all' && item.clientType !== currentFilters.clientType) {
        return false;
      }

      // 4. فلتر نوع الحمولة
      if (currentFilters.cargoType !== 'all' && item.cargoType !== currentFilters.cargoType) {
        return false;
      }

      // 5. فلتر نطاق النقل
      if (currentFilters.scope !== 'all' && item.scope !== currentFilters.scope) {
        return false;
      }

      return true;
    });
  }

  /**
   * تحديث بطاقات المؤشرات الأربعة (KPIs)
   * إجمالي الحمولات: 86
   * الحمولات المتاحة: 42
   * قيد طلب النقل: 18
   * تم نقلها: 26
   */
  function updateMetrics() {
    const baseTotal = 86;
    const baseAvailable = 42;
    const baseInRequest = 18;
    const baseDelivered = 26;

    const availableCount = cargoData.filter(c => c.status === 'available').length;
    const inRequestCount = cargoData.filter(c => c.status === 'in-request').length;
    const deliveredCount = cargoData.filter(c => c.status === 'delivered').length;

    const origAvailable = INITIAL_CARGO.filter(c => c.status === 'available').length;
    const origInRequest = INITIAL_CARGO.filter(c => c.status === 'in-request').length;
    const origDelivered = INITIAL_CARGO.filter(c => c.status === 'delivered').length;
    const origTotal = INITIAL_CARGO.length;

    const currentTotal = baseTotal + (cargoData.length - origTotal);
    const currentAvailable = Math.max(0, baseAvailable + (availableCount - origAvailable));
    const currentInRequest = Math.max(0, baseInRequest + (inRequestCount - origInRequest));
    const currentDelivered = Math.max(0, baseDelivered + (deliveredCount - origDelivered));

    const totalEl = document.getElementById('metricCargoTotal');
    const availEl = document.getElementById('metricCargoAvailable');
    const inReqEl = document.getElementById('metricCargoInRequest');
    const delivEl = document.getElementById('metricCargoDelivered');
    const badgeEl = document.getElementById('cargoHeaderCountBadge');

    if (totalEl) totalEl.textContent = currentTotal;
    if (availEl) availEl.textContent = currentAvailable;
    if (inReqEl) inReqEl.textContent = currentInRequest;
    if (delivEl) delivEl.textContent = currentDelivered;
    if (badgeEl) badgeEl.textContent = `${currentTotal} حمولة مسجلة`;
  }

  /**
   * توليد شارة نوع طالب الخدمة
   */
  function getClientTypeBadge(type) {
    if (type === 'citizen') {
      return '<span class="cargo-client-badge citizen"><svg viewBox="0 0 24 24" width="10" height="10" stroke="currentColor" stroke-width="2" fill="none"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg> مواطن</span>';
    } else {
      return '<span class="cargo-client-badge merchant"><svg viewBox="0 0 24 24" width="10" height="10" stroke="currentColor" stroke-width="2" fill="none"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg> تاجر</span>';
    }
  }

  /**
   * توليد شارة حالة الحمولة
   */
  function getCargoStatusBadge(status) {
    switch (status) {
      case 'available':
        return '<span class="cargo-status-badge available">متاحة</span>';
      case 'in-request':
        return '<span class="cargo-status-badge in-request">قيد طلب النقل</span>';
      case 'linked':
        return '<span class="cargo-status-badge linked">مرتبطة بطلب نقل</span>';
      case 'delivered':
        return '<span class="cargo-status-badge delivered">تم نقلها</span>';
      case 'cancelled':
        return '<span class="cargo-status-badge cancelled">ملغاة</span>';
      default:
        return `<span class="cargo-status-badge">${status}</span>`;
    }
  }

  /**
   * رسم صفوف الجدول
   */
  function renderTableRows(items) {
    const tbody = document.getElementById('cargoTableBody');
    if (!tbody) return;

    if (items.length === 0) {
      tbody.innerHTML = '';
      return;
    }

    tbody.innerHTML = items.map(cargo => {
      const isAvailable = cargo.status === 'available';
      const isLinked = cargo.status === 'linked';
      const isDelivered = cargo.status === 'delivered';
      const isInRequest = cargo.status === 'in-request';

      return `
        <tr data-cargo-id="${cargo.id}">
          <!-- 1. رقم الحمولة -->
          <td>
            <span class="cargo-id-badge">${cargo.id}</span>
          </td>

          <!-- 2. طالب الخدمة -->
          <td>
            <span style="font-weight: var(--font-weight-semibold); color: var(--text-primary); font-size: var(--font-size-sm);">${cargo.clientName}</span>
          </td>

          <!-- 3. نوع طالب الخدمة -->
          <td>
            ${getClientTypeBadge(cargo.clientType)}
          </td>

          <!-- 4. نوع الحمولة -->
          <td>
            <span class="cargo-type-tag">${cargo.cargoType}</span>
          </td>

          <!-- 5. وصف مختصر -->
          <td>
            <span style="font-size: var(--font-size-xs); color: var(--text-secondary); max-width: 180px; display: inline-block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${cargo.desc}">
              ${cargo.desc}
            </span>
          </td>

          <!-- 6. الوزن / الكمية -->
          <td>
            <span style="font-weight: var(--font-weight-bold); font-family: monospace; color: var(--text-primary);">${cargo.weight} ${cargo.weightUnit}</span>
          </td>

          <!-- 7. من -->
          <td>
            <div class="cargo-route-point" title="${cargo.fromLocation}">
              <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2.5" fill="none"><circle cx="12" cy="12" r="10"/></svg>
              <span>${cargo.fromLocation.split('(')[0].trim()}</span>
            </div>
          </td>

          <!-- 8. إلى -->
          <td>
            <div class="cargo-route-point" title="${cargo.toLocation}">
              <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2.5" fill="none"><path d="M12 2v20M17 17l-5 5-5-5"/></svg>
              <span>${cargo.toLocation.split('(')[0].trim()}</span>
            </div>
          </td>

          <!-- 9. تاريخ الطلب -->
          <td>
            <span style="font-family: monospace; font-size: var(--font-size-xs); color: var(--text-muted);">${cargo.requestDate}</span>
          </td>

          <!-- 10. حالة الحمولة -->
          <td>
            ${getCargoStatusBadge(cargo.status)}
          </td>

          <!-- 11. الإجراءات -->
          <td>
            <div class="cargo-row-actions">
              <button type="button" class="cargo-action-btn" title="عرض التفاصيل" onclick="window.HamoulaCargo.openDetails('${cargo.id}')">
                <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                <span>التفاصيل</span>
              </button>

              <button type="button" class="cargo-action-btn" title="تعديل بيانات الحمولة" onclick="window.HamoulaCargo.openEdit('${cargo.id}')">
                <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                <span>تعديل</span>
              </button>

              ${isAvailable ? `
                <button type="button" class="cargo-action-btn primary-link" title="عرض طلبات النقل" onclick="window.HamoulaCargo.openRequests('${cargo.id}')">
                  <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                  <span>طلبات النقل</span>
                </button>
                <button type="button" class="cargo-action-btn" style="color: var(--color-error);" title="إلغاء الحمولة" onclick="window.HamoulaCargo.openCancel('${cargo.id}')">
                  <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
                  <span>إلغاء</span>
                </button>
              ` : ''}

              ${isInRequest || isLinked ? `
                <button type="button" class="cargo-action-btn primary-link" title="عرض طلب النقل" onclick="window.HamoulaCargo.openRequests('${cargo.id}')">
                  <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
                  <span>عرض الطلب</span>
                </button>
              ` : ''}

              ${isDelivered ? `
                <button type="button" class="cargo-action-btn" style="color: #4f46e5;" title="عرض الرحلة" onclick="window.HamoulaCargo.viewTrip('${cargo.tripId}')">
                  <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>
                  <span>الرحلة</span>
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
    const infoEl = document.getElementById('cargoPaginationInfo');
    const controlsEl = document.getElementById('cargoPaginationControls');
    if (!infoEl || !controlsEl) return;

    if (totalItems === 0) {
      infoEl.textContent = 'لا توجد نتائج';
      controlsEl.innerHTML = '';
      return;
    }

    const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE);
    const startItem = (currentPage - 1) * ITEMS_PER_PAGE + 1;
    const endItem = Math.min(currentPage * ITEMS_PER_PAGE, totalItems);

    infoEl.textContent = `عرض ${startItem}–${endItem} من أصل ${totalItems} حمولة`;

    let html = '';

    // زر السابق
    html += `
      <button type="button" class="pagination-btn" ${currentPage === 1 ? 'disabled' : ''} onclick="window.HamoulaCargo.goToPage(${currentPage - 1})">
        السابق
      </button>
    `;

    // أرقام الصفحات
    for (let i = 1; i <= totalPages; i++) {
      html += `
        <button type="button" class="pagination-btn ${i === currentPage ? 'active' : ''}" onclick="window.HamoulaCargo.goToPage(${i})">
          ${i}
        </button>
      `;
    }

    // زر التالي
    html += `
      <button type="button" class="pagination-btn" ${currentPage === totalPages ? 'disabled' : ''} onclick="window.HamoulaCargo.goToPage(${currentPage + 1})">
        التالي
      </button>
    `;

    controlsEl.innerHTML = html;
  }

  /**
   * التحديث الرئيسي لشاشة الحمولات
   */
  function render() {
    updateMetrics();

    const filtered = getFilteredCargo();
    const tableCard = document.getElementById('cargoTableCard');
    const emptyState = document.getElementById('cargoEmptyState');
    const errorState = document.getElementById('cargoErrorState');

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
   * فتح نافذة تفاصيل الحمولة (Modal / Drawer)
   */
  function openDetails(cargoId) {
    const cargo = cargoData.find(c => c.id === cargoId);
    if (!cargo) return;

    activeCargoId = cargoId;

    document.getElementById('cargoDetailsTitle').textContent = `تفاصيل الحمولة: ${cargo.id}`;
    document.getElementById('cargoDetailId').textContent = cargo.id;
    document.getElementById('cargoDetailType').textContent = cargo.cargoType;
    document.getElementById('cargoDetailDesc').textContent = cargo.desc;
    document.getElementById('cargoDetailWeight').textContent = `${cargo.weight} ${cargo.weightUnit}`;
    document.getElementById('cargoDetailNature').textContent = cargo.nature || 'عادي';
    document.getElementById('cargoDetailNotes').textContent = cargo.notes || 'لا توجد ملاحظات إضافية.';

    document.getElementById('cargoDetailClientName').textContent = cargo.clientName;
    document.getElementById('cargoDetailClientType').innerHTML = getClientTypeBadge(cargo.clientType);
    document.getElementById('cargoDetailClientId').textContent = cargo.clientId;

    document.getElementById('cargoDetailPickupPoint').textContent = cargo.fromLocation;
    document.getElementById('cargoDetailDeliveryPoint').textContent = cargo.toLocation;
    document.getElementById('cargoDetailProvince').textContent = cargo.province;
    document.getElementById('cargoDetailScope').textContent = cargo.scope;
    document.getElementById('cargoDetailPickupDate').textContent = cargo.pickupDate;
    document.getElementById('cargoDetailDeliveryDate').textContent = cargo.deliveryDate;

    document.getElementById('cargoDetailStatus').innerHTML = getCargoStatusBadge(cargo.status);
    document.getElementById('cargoDetailRequestDate').textContent = cargo.requestDate;
    document.getElementById('cargoDetailUpdateDate').textContent = cargo.updatedAt;

    window.openModal('cargoDetailsModal');
  }

  /**
   * فتح نافذة إضافة حمولة جديدة
   */
  function openAddModal() {
    const form = document.getElementById('addCargoForm');
    if (form) form.reset();

    const errorEl = document.getElementById('addCargoError');
    if (errorEl) errorEl.style.display = 'none';

    window.openModal('addCargoModal');
  }

  /**
   * فتح نافذة تعديل بيانات الحمولة
   */
  function openEdit(cargoId) {
    const cargo = cargoData.find(c => c.id === cargoId);
    if (!cargo) return;

    activeCargoId = cargoId;

    document.getElementById('editCargoId').value = cargo.id;
    document.getElementById('editCargoClientName').value = cargo.clientName;
    document.getElementById('editCargoClientType').value = cargo.clientType;
    document.getElementById('editCargoType').value = cargo.cargoType;
    document.getElementById('editCargoDesc').value = cargo.desc;
    document.getElementById('editCargoWeight').value = cargo.weight;
    document.getElementById('editCargoWeightUnit').value = cargo.weightUnit;
    document.getElementById('editCargoFromLocation').value = cargo.fromLocation;
    document.getElementById('editCargoToLocation').value = cargo.toLocation;
    document.getElementById('editCargoPickupDate').value = cargo.pickupDate;
    document.getElementById('editCargoNotes').value = cargo.notes || '';
    document.getElementById('editCargoStatus').value = cargo.status;

    window.openModal('editCargoModal');
  }

  /**
   * فتح نافذة تأكيد إلغاء الحمولة
   */
  function openCancel(cargoId) {
    const cargo = cargoData.find(c => c.id === cargoId);
    if (!cargo) return;

    activeCargoId = cargoId;
    document.getElementById('cancelCargoCodeText').textContent = `${cargo.id} (${cargo.desc})`;
    window.openModal('cancelCargoModal');
  }

  /**
   * فتح نافذة طلبات النقل المرتبطة بالحمولة
   */
  function openRequests(cargoId) {
    const cargo = cargoData.find(c => c.id === cargoId);
    if (!cargo) return;

    activeCargoId = cargoId;

    document.getElementById('cargoRequestsTitle').textContent = `طلبات النقل المرتبطة بالحمولة: ${cargo.id}`;
    const container = document.getElementById('cargoRequestsContainer');

    if (!cargo.hasRequest || !cargo.requestId) {
      container.innerHTML = `
        <div class="cargo-req-empty">
          <svg viewBox="0 0 24 24" width="36" height="36" stroke="currentColor" stroke-width="1.5" fill="none" style="color: var(--text-muted); margin-bottom: 8px;">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
          </svg>
          <p>لا توجد طلبات نقل لهذه الحمولة حاليًا.</p>
          <button type="button" class="btn btn-primary" onclick="window.HamoulaCargo.createTransportRequest('${cargo.id}')">
            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            <span>إنشاء طلب نقل</span>
          </button>
        </div>
      `;
    } else {
      container.innerHTML = `
        <div class="cargo-req-card">
          <div>
            <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">
              <span class="cargo-id-badge" style="background: rgba(59, 130, 246, 0.1); color: #2563eb; border-color: rgba(59, 130, 246, 0.2);">${cargo.requestId}</span>
              <span style="font-weight: bold; font-size: var(--font-size-sm); color: var(--text-primary);">طلب نقل رسمي للحمولة</span>
            </div>
            <div style="font-size: var(--font-size-xs); color: var(--text-muted);">
              مسار النقل: ${cargo.fromLocation} ← ${cargo.toLocation} • الوزن: ${cargo.weight} ${cargo.weightUnit}
            </div>
          </div>
          <div>
            <button type="button" class="btn btn-sm btn-outline" onclick="window.HamoulaCargo.goToRequests('${cargo.requestId}')">
              <span>عرض في طلبات النقل</span>
            </button>
          </div>
        </div>
      `;
    }

    window.openModal('cargoRequestsModal');
  }

  /**
   * إنشاء طلب نقل (الانتقال إلى شاشة طلبات النقل)
   */
  function createTransportRequest(cargoId) {
    window.closeModal('cargoRequestsModal');
    if (window.HamoulaNav) {
      window.HamoulaNav.navigateTo('transport-requests');
      window.showToast('طلبات النقل', `تم التوجيه لإنشاء طلب نقل للحمولة ${cargoId}`, 'info');
      setTimeout(() => {
        const cargoItem = state.cargo.find(c => c.id === cargoId);
        if (window.HamoulaTransportRequests && window.HamoulaTransportRequests.openCreateModal) {
          window.HamoulaTransportRequests.openCreateModal(cargoItem);
        }
      }, 300);
    }
  }

  /**
   * الانتقال لطلب النقل
   */
  function goToRequests(requestId) {
    window.closeModal('cargoRequestsModal');
    if (window.HamoulaNav) {
      window.HamoulaNav.navigateTo('transport-requests');
      window.showToast('طلبات النقل', `تم فتح طلب النقل ${requestId}`, 'info');
    }
  }

  /**
   * عرض الرحلة المرتبطة
   */
  function viewTrip(tripId) {
    if (window.HamoulaNav) {
      window.HamoulaNav.navigateTo('trips-monitor');
      window.showToast('الرحلات', `الانتقال إلى الرحلة المكتملة #${tripId || 'TR-8091'}`, 'info');
    }
  }

  /**
   * تهيئة الأحداث وعناصر التحكم
   */
  function initEvents() {
    const btnApplyFilter = document.getElementById('btnApplyCargoFilter');
    const btnResetFilter = document.getElementById('btnResetCargoFilter');
    const searchInput = document.getElementById('cargoSearchInput');
    const statusSelect = document.getElementById('filterCargoStatus');
    const clientSelect = document.getElementById('filterCargoClientType');
    const typeSelect = document.getElementById('filterCargoType');
    const scopeSelect = document.getElementById('filterCargoScope');

    if (btnApplyFilter) {
      btnApplyFilter.addEventListener('click', () => {
        currentFilters.search = searchInput ? searchInput.value : '';
        currentFilters.status = statusSelect ? statusSelect.value : 'all';
        currentFilters.clientType = clientSelect ? clientSelect.value : 'all';
        currentFilters.cargoType = typeSelect ? typeSelect.value : 'all';
        currentFilters.scope = scopeSelect ? scopeSelect.value : 'all';
        currentPage = 1;
        render();
        window.showToast('تصفية الحمولات', 'تم تطبيق معايير التصفية والبحث بنجاح', 'info');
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
      if (clientSelect) clientSelect.value = 'all';
      if (typeSelect) typeSelect.value = 'all';
      if (scopeSelect) scopeSelect.value = 'all';

      currentFilters = {
        search: '',
        status: 'all',
        clientType: 'all',
        cargoType: 'all',
        scope: 'all'
      };
      currentPage = 1;
      isSimulatingError = false;
      render();
      window.showToast('إعادة ضبط', 'تمت استعادة كافة معايير الفلترة الافتراضية', 'info');
    }

    if (btnResetFilter) btnResetFilter.addEventListener('click', resetFilters);
    const btnEmptyReset = document.getElementById('btnEmptyCargoReset');
    if (btnEmptyReset) btnEmptyReset.addEventListener('click', resetFilters);

    // زر إضافة حمولة
    const btnAddCargo = document.getElementById('btnAddCargo');
    if (btnAddCargo) {
      btnAddCargo.addEventListener('click', openAddModal);
    }

    // زر تصدير البيانات
    const btnExport = document.getElementById('btnExportCargo');
    if (btnExport) {
      btnExport.addEventListener('click', () => {
        window.showToast('تصدير البيانات', 'تم تصدير سجلات الحمولات بنجاح (Excel / CSV)', 'success');
      });
    }

    // زر تحديث البيانات
    const btnRefresh = document.getElementById('btnRefreshCargo');
    if (btnRefresh) {
      btnRefresh.addEventListener('click', () => {
        const icon = btnRefresh.querySelector('svg');
        if (icon) icon.classList.add('vm-spin');
        btnRefresh.disabled = true;

        setTimeout(() => {
          if (icon) icon.classList.remove('vm-spin');
          btnRefresh.disabled = false;
          render();
          window.showToast('تحديث البيانات', 'تم تحديث بيانات الحمولات بنجاح.', 'success');
        }, 600);
      });
    }

    // محاكاة التحميل
    const btnSimulateLoading = document.getElementById('btnSimulateCargoLoading');
    if (btnSimulateLoading) {
      btnSimulateLoading.addEventListener('click', () => {
        const tbody = document.getElementById('cargoTableBody');
        if (!tbody) return;

        tbody.innerHTML = Array(5).fill(0).map(() => `
          <tr>
            <td><div class="vm-skeleton" style="width: 70px; height: 18px;"></div></td>
            <td><div class="vm-skeleton" style="width: 120px; height: 18px;"></div></td>
            <td><div class="vm-skeleton" style="width: 60px; height: 18px;"></div></td>
            <td><div class="vm-skeleton" style="width: 80px; height: 18px;"></div></td>
            <td><div class="vm-skeleton" style="width: 160px; height: 18px;"></div></td>
            <td><div class="vm-skeleton" style="width: 60px; height: 18px;"></div></td>
            <td><div class="vm-skeleton" style="width: 80px; height: 18px;"></div></td>
            <td><div class="vm-skeleton" style="width: 80px; height: 18px;"></div></td>
            <td><div class="vm-skeleton" style="width: 70px; height: 18px;"></div></td>
            <td><div class="vm-skeleton" style="width: 70px; height: 18px;"></div></td>
            <td><div class="vm-skeleton" style="width: 120px; height: 24px;"></div></td>
          </tr>
        `).join('');

        window.showToast('محاكاة التحميل', 'يتم استعراض حالة التحميل الشبحي (Skeleton Loading)', 'info');

        setTimeout(() => {
          render();
        }, 1200);
      });
    }

    // محاكاة خطأ
    const btnSimulateError = document.getElementById('btnSimulateCargoError');
    if (btnSimulateError) {
      btnSimulateError.addEventListener('click', () => {
        isSimulatingError = true;
        render();
        window.showToast('محاكاة خطأ', 'تم تفعيل حالة تعذر تحميل بيانات الحمولات', 'error');
      });
    }

    const btnRetryError = document.getElementById('btnRetryCargoError');
    if (btnRetryError) {
      btnRetryError.addEventListener('click', () => {
        isSimulatingError = false;
        render();
        window.showToast('استعادة الاتصال', 'تمت استعادة الاتصال وتحميل بيانات الحمولات بنجاح', 'success');
      });
    }

    // حفظ إضافة حمولة جديدة
    const btnSubmitAdd = document.getElementById('btnSubmitAddCargo');
    if (btnSubmitAdd) {
      btnSubmitAdd.addEventListener('click', () => {
        const clientName = document.getElementById('addCargoClientName').value.trim();
        const clientType = document.getElementById('addCargoClientType').value;
        const cargoType = document.getElementById('addCargoType').value;
        const desc = document.getElementById('addCargoDesc').value.trim();
        const weight = document.getElementById('addCargoWeight').value.trim();
        const weightUnit = document.getElementById('addCargoWeightUnit').value;
        const fromLoc = document.getElementById('addCargoFromLocation').value.trim();
        const toLoc = document.getElementById('addCargoToLocation').value.trim();
        const pickupDate = document.getElementById('addCargoPickupDate').value;
        const notes = document.getElementById('addCargoNotes').value.trim();

        const errorEl = document.getElementById('addCargoError');

        if (!clientName || !desc || !weight || !fromLoc || !toLoc || !pickupDate) {
          if (errorEl) {
            errorEl.style.display = 'block';
            errorEl.textContent = 'يرجى تعبئة الحقول الإلزامية المؤشرة بعلامة (*).';
          }
          return;
        }

        const newId = `LD-${1049 + (cargoData.length - INITIAL_CARGO.length)}`;
        const today = new Date().toISOString().split('T')[0].replace(/-/g, '/');

        const newCargo = {
          id: newId,
          clientName: clientName,
          clientType: clientType,
          clientId: `USR-${Math.floor(1000 + Math.random() * 9000)}`,
          cargoType: cargoType,
          desc: desc,
          weight: weight,
          weightUnit: weightUnit,
          fromLocation: fromLoc,
          toLocation: toLoc,
          province: `${fromLoc.split('(')[0].trim()} / ${toLoc.split('(')[0].trim()}`,
          scope: fromLoc.includes(toLoc) ? 'داخل المحافظة' : 'بين المحافظات',
          nature: 'عادي',
          notes: notes || 'لا توجد ملاحظات.',
          pickupDate: pickupDate,
          deliveryDate: pickupDate,
          requestDate: today,
          status: 'available',
          updatedAt: today,
          hasRequest: false,
          requestId: null
        };

        cargoData.unshift(newCargo);
        window.closeModal('addCargoModal');
        currentPage = 1;
        render();
        window.showToast('إضافة حمولة', 'تمت إضافة الحمولة بنجاح.', 'success');
      });
    }

    // حفظ تعديلات الحمولة
    const btnSubmitEdit = document.getElementById('btnSubmitEditCargo');
    if (btnSubmitEdit) {
      btnSubmitEdit.addEventListener('click', () => {
        const id = document.getElementById('editCargoId').value;
        const cargo = cargoData.find(c => c.id === id);
        if (!cargo) return;

        cargo.clientName = document.getElementById('editCargoClientName').value.trim();
        cargo.clientType = document.getElementById('editCargoClientType').value;
        cargo.cargoType = document.getElementById('editCargoType').value;
        cargo.desc = document.getElementById('editCargoDesc').value.trim();
        cargo.weight = document.getElementById('editCargoWeight').value.trim();
        cargo.weightUnit = document.getElementById('editCargoWeightUnit').value;
        cargo.fromLocation = document.getElementById('editCargoFromLocation').value.trim();
        cargo.toLocation = document.getElementById('editCargoToLocation').value.trim();
        cargo.pickupDate = document.getElementById('editCargoPickupDate').value;
        cargo.notes = document.getElementById('editCargoNotes').value.trim();
        cargo.status = document.getElementById('editCargoStatus').value;
        cargo.updatedAt = new Date().toISOString().split('T')[0].replace(/-/g, '/');

        window.closeModal('editCargoModal');
        render();
        window.showToast('تعديل الحمولة', 'تم تحديث بيانات الحمولة بنجاح.', 'success');
      });
    }

    // تأكيد إلغاء الحمولة
    const btnConfirmCancel = document.getElementById('btnConfirmCancelCargo');
    if (btnConfirmCancel) {
      btnConfirmCancel.addEventListener('click', () => {
        if (!activeCargoId) return;
        const cargo = cargoData.find(c => c.id === activeCargoId);
        if (cargo) {
          cargo.status = 'cancelled';
          cargo.updatedAt = new Date().toISOString().split('T')[0].replace(/-/g, '/');
          window.closeModal('cancelCargoModal');
          render();
          window.showToast('إلغاء الحمولة', 'تم إلغاء الحمولة.', 'warning');
        }
      });
    }
  }

  // التهيئة العامة عند جاهزية المستند
  document.addEventListener('DOMContentLoaded', () => {
    initEvents();
  });

  // إتاحة الكائن عالمياً للتكامل مع نظام التوجيه والنوافذ
  window.HamoulaCargo = {
    render: render,
    goToPage: goToPage,
    openDetails: openDetails,
    openEdit: openEdit,
    openCancel: openCancel,
    openRequests: openRequests,
    createTransportRequest: createTransportRequest,
    goToRequests: goToRequests,
    viewTrip: viewTrip
  };

})();
