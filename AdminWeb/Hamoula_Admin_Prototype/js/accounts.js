/**
 * ============================================================================
 * HAMOULA PLATFORM ADMIN DASHBOARD — SCREEN 02: ACCOUNTS MANAGEMENT
 * محرك إدارة الحسابات — معالجة البيانات، التصفية، الترقيم، المعاينة، والإجراءات
 * المعمارية: State & Demo Data -> Filter & Paginate -> Render View & Drawer
 * المصطلحات الرسمية المعتمدة:
 * - طالب خدمة: مواطن | تاجر
 * - مقدم خدمة: سائق | مكتب / شركة نقل
 * ============================================================================
 */

(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. DEMO DATA (بيانات تجريبية واقعية ومتنوعة للمنصة)
  // --------------------------------------------------------------------------
  let accountsData = [
    {
      id: 'USR-1049',
      name: 'فهد ناصر الشميري',
      category: 'مقدم خدمة',
      categoryKey: 'provider',
      type: 'سائق',
      typeKey: 'driver',
      phone: '+967 771 204 958',
      accountStatus: 'قيد التحقق',
      accountStatusKey: 'pending_verification',
      verificationStatus: 'قيد المراجعة',
      verificationStatusKey: 'under_review',
      registrationDate: '2026/09/18',
      avatar: 'ف.ش',
      details: {
        driverLicense: 'نقل ثقيل عمومي — رقم 88201',
        licenseExpiry: '2028/05/20',
        linkedVehicles: 'قاطرة مسطحة (ص-1049-نقل) — مرسيدس آكتروس 2018',
        vehiclePlate: 'ص-1049-نقل',
        fieldVerification: 'بانتظار مطابقة الفحص الدوري لهيئة النقل',
        lastUpdate: '2026/09/18',
        reviewNotes: 'تم رفع صورة السجل ورخصة القيادة وشهادة الفحص الدوري حديثاً'
      }
    },
    {
      id: 'USR-1048',
      name: 'شركة الأمان للنقل واللوجستيات',
      category: 'مقدم خدمة',
      categoryKey: 'provider',
      type: 'مكتب / شركة نقل',
      typeKey: 'company',
      phone: '+967 733 900 112',
      accountStatus: 'نشط',
      accountStatusKey: 'active',
      verificationStatus: 'معتمد',
      verificationStatusKey: 'approved',
      registrationDate: '2026/07/12',
      avatar: 'ش.أ',
      details: {
        companyName: 'شركة الأمان للنقل البري والشحن الثقيل',
        businessType: 'نقل حاويات وبضائع مجزأة ومعدات ثقيلة',
        mainBranch: 'المركز الرئيسي: الحديدة — فروع: صنعاء، عدن، تعز',
        fleetCount: '28 شاحنة وقاطرة مسجلة ومعتمدة',
        transportLicense: 'ترخيص وزارة النقل البري رقم 442/2024 ساري',
        lastUpdate: '2026/08/01',
        reviewNotes: 'تم اعتماد السجل التجاري وترخيص الهيئة ومطابقة كافة وثائق الأسطول'
      }
    },
    {
      id: 'USR-1047',
      name: 'مؤسسة النور للتجارة العامة',
      category: 'طالب خدمة',
      categoryKey: 'seeker',
      type: 'تاجر',
      typeKey: 'merchant',
      phone: '+967 777 412 890',
      accountStatus: 'نشط',
      accountStatusKey: 'active',
      verificationStatus: 'معتمد',
      verificationStatusKey: 'approved',
      registrationDate: '2026/06/20',
      avatar: 'م.ن',
      details: {
        businessName: 'مؤسسة النور للاستيراد وتجارة المواد التموينية',
        businessType: 'استيراد وتوزيع المواد الغذائية بالجملة',
        commercialReg: 'سجل تجاري رقم: 1048291 — أمانة العاصمة',
        taxNumber: 'الرقم الضريبي: 200481920',
        city: 'صنعاء — شارع تعز',
        lastUpdate: '2026/06/25',
        reviewNotes: 'السجل التجاري والبطاقة الضريبية معتمدان وساريان'
      }
    },
    {
      id: 'USR-1046',
      name: 'أحمد محمد الشامي',
      category: 'طالب خدمة',
      categoryKey: 'seeker',
      type: 'مواطن',
      typeKey: 'citizen',
      phone: '+967 775 889 012',
      accountStatus: 'نشط',
      accountStatusKey: 'active',
      verificationStatus: 'معتمد',
      verificationStatusKey: 'approved',
      registrationDate: '2026/08/05',
      avatar: 'أ.ش',
      details: {
        city: 'صنعاء — حي حدة',
        idNumber: 'بطاقة شخصية رقم: 01010048291',
        pastShipments: '3 شحنات نقل أثاث ومقتنيات شخصية مكتملة',
        lastUpdate: '2026/08/05',
        reviewNotes: 'تم التحقق من رقم الهاتف والهوية الوطنية'
      }
    },
    {
      id: 'USR-1045',
      name: 'محمد علي الصنعاني',
      category: 'مقدم خدمة',
      categoryKey: 'provider',
      type: 'سائق',
      typeKey: 'driver',
      phone: '+967 772 345 678',
      accountStatus: 'نشط',
      accountStatusKey: 'active',
      verificationStatus: 'معتمد',
      verificationStatusKey: 'approved',
      registrationDate: '2026/05/14',
      avatar: 'م.ص',
      details: {
        driverLicense: 'نقل ثقيل عمومي — رقم 76192',
        licenseExpiry: '2027/11/30',
        linkedVehicles: 'شاحنة دينا صندوق مغلق (ص-4412-نقل) — إيسوزو 2020',
        vehiclePlate: 'ص-4412-نقل',
        fieldVerification: 'معتمد ومفحوص ميدانياً',
        lastUpdate: '2026/05/16',
        reviewNotes: 'السائق ذو تقييم 4.9 ونفّذ 42 رحلة ناجحة عبر المنصة'
      }
    },
    {
      id: 'USR-1044',
      name: 'شركة البركة للمواد الغذائية',
      category: 'طالب خدمة',
      categoryKey: 'seeker',
      type: 'تاجر',
      typeKey: 'merchant',
      phone: '+967 734 567 890',
      accountStatus: 'موقوف',
      accountStatusKey: 'suspended',
      verificationStatus: 'معتمد',
      verificationStatusKey: 'approved',
      registrationDate: '2026/04/18',
      avatar: 'ش.ب',
      details: {
        businessName: 'شركة البركة للصناعات الغذائية والتوزيع',
        businessType: 'تجارة وتوزيع المواد الغذائية والمجمدات',
        commercialReg: 'سجل تجاري رقم: 2049182 — الحديدة',
        taxNumber: 'الرقم الضريبي: 300184712',
        city: 'الحديدة — شارع الميناء',
        lastUpdate: '2026/09/12',
        reviewNotes: 'تم إيقاف الحساب مؤقتاً لوجود نزاع مالي قيد التحكيم مع أحد الناقلين'
      }
    },
    {
      id: 'USR-1043',
      name: 'مكتب الوفاق لنقل وتوزيع البضائع',
      category: 'مقدم خدمة',
      categoryKey: 'provider',
      type: 'مكتب / شركة نقل',
      typeKey: 'company',
      phone: '+967 770 123 999',
      accountStatus: 'قيد التحقق',
      accountStatusKey: 'pending_verification',
      verificationStatus: 'قيد المراجعة',
      verificationStatusKey: 'under_review',
      registrationDate: '2026/09/15',
      avatar: 'م.و',
      details: {
        companyName: 'مكتب الوفاق لخدمات نقل الشحنات والطرود',
        businessType: 'وساطة ونقل بضائع تجارية داخل المدن وبين المحافظات',
        mainBranch: 'المركز: ذمار — فروع: إب، صنعاء',
        fleetCount: '12 شاحنة تابعة للمكتب',
        transportLicense: 'ترخيص نقل بضائع رقم 1092/2025',
        lastUpdate: '2026/09/15',
        reviewNotes: 'مستند الترخيص يحتاج إلى ختم هيئة النقل المحدث'
      }
    },
    {
      id: 'USR-1042',
      name: 'ماجد صالح اليافعي',
      category: 'مقدم خدمة',
      categoryKey: 'provider',
      type: 'سائق',
      typeKey: 'driver',
      phone: '+967 737 882 109',
      accountStatus: 'غير مكتمل',
      accountStatusKey: 'incomplete',
      verificationStatus: 'غير مكتمل',
      verificationStatusKey: 'incomplete',
      registrationDate: '2026/09/17',
      avatar: 'م.ي',
      details: {
        driverLicense: 'بانتظار رفع صورة رخصة القيادة',
        licenseExpiry: 'غير محدد',
        linkedVehicles: 'لوبد نقل معدات ثقيلة — قيد الإدخال',
        vehiclePlate: 'عدن-قيد التسجيل',
        fieldVerification: 'البيانات غير مكتملة',
        lastUpdate: '2026/09/17',
        reviewNotes: 'قام المستخدم بإنشاء الحساب ولم يستكمل رفع وثائق المركبة'
      }
    },
    {
      id: 'USR-1041',
      name: 'عبدالكريم يحيى الحيمي',
      category: 'طالب خدمة',
      categoryKey: 'seeker',
      type: 'مواطن',
      typeKey: 'citizen',
      phone: '+967 773 456 123',
      accountStatus: 'نشط',
      accountStatusKey: 'active',
      verificationStatus: 'معتمد',
      verificationStatusKey: 'approved',
      registrationDate: '2026/08/29',
      avatar: 'ع.ح',
      details: {
        city: 'عمران — خمر',
        idNumber: 'بطاقة شخصية رقم: 03020019284',
        pastShipments: 'شحنة واحدة لمواد بناء سكنية',
        lastUpdate: '2026/08/29',
        reviewNotes: 'حساب موثق وجاهز لطلب الرحلات'
      }
    },
    {
      id: 'USR-1040',
      name: 'العالمية لاستيراد مواد البناء',
      category: 'طالب خدمة',
      categoryKey: 'seeker',
      type: 'تاجر',
      typeKey: 'merchant',
      phone: '+967 771 990 044',
      accountStatus: 'نشط',
      accountStatusKey: 'active',
      verificationStatus: 'معتمد',
      verificationStatusKey: 'approved',
      registrationDate: '2026/03/10',
      avatar: 'ع.م',
      details: {
        businessName: 'مجموعة العالمية لتجارة الحديد والأسمنت ومواد البناء',
        businessType: 'استيراد وتوزيع حديد تسليح وأسمنت وسيراميك',
        commercialReg: 'سجل تجاري رقم: 3019284 — عدن',
        taxNumber: 'الرقم الضريبي: 400192841',
        city: 'عدن — الشيخ عثمان',
        lastUpdate: '2026/08/14',
        reviewNotes: 'تاجر نشط ونفّذ أكثر من 60 رحلة نقل ثقيل عبر المنصة'
      }
    },
    {
      id: 'USR-1039',
      name: 'رضوان هزاع الصلوي',
      category: 'مقدم خدمة',
      categoryKey: 'provider',
      type: 'سائق',
      typeKey: 'driver',
      phone: '+967 774 112 334',
      accountStatus: 'نشط',
      accountStatusKey: 'active',
      verificationStatus: 'معتمد',
      verificationStatusKey: 'approved',
      registrationDate: '2026/05/22',
      avatar: 'ر.ص',
      details: {
        driverLicense: 'نقل ثقيل عمومي — رقم 65432',
        licenseExpiry: '2028/01/15',
        linkedVehicles: 'شاحنة تبريد وتجميد (ص-8819-نقل) — فولفو 2019',
        vehiclePlate: 'ص-8819-نقل',
        fieldVerification: 'معايرة أجهزة التبريد سارية ومطابقة',
        lastUpdate: '2026/06/01',
        reviewNotes: 'سائق معتمد لنقل الأدوية والمجمدات الغذائية'
      }
    },
    {
      id: 'USR-1038',
      name: 'شركة الرواد للشحن والخدمات اللوجستية',
      category: 'مقدم خدمة',
      categoryKey: 'provider',
      type: 'مكتب / شركة نقل',
      typeKey: 'company',
      phone: '+967 777 123 456',
      accountStatus: 'قيد التحقق',
      accountStatusKey: 'pending_verification',
      verificationStatus: 'قيد المراجعة',
      verificationStatusKey: 'under_review',
      registrationDate: '2026/09/16',
      avatar: 'ش.ر',
      details: {
        companyName: 'شركة الرواد للشحن الدولي والنقل الثقيل',
        businessType: 'شحن حاويات من الموانئ ونقل بضائع عبر المحافظات',
        mainBranch: 'صنعاء — شارع تعز (مفوض: عبدالكريم الضلعي)',
        fleetCount: '40 شاحنة وقاطرة',
        transportLicense: 'ترخيص هيئة النقل البري رقم 892/2024',
        lastUpdate: '2026/09/16',
        reviewNotes: 'طلب اعتماد جديد (#VER-904) مرفق به 4 مستندات بانتظار الفحص'
      }
    },
    {
      id: 'USR-1037',
      name: 'طارق قائد الجبري',
      category: 'طالب خدمة',
      categoryKey: 'seeker',
      type: 'مواطن',
      typeKey: 'citizen',
      phone: '+967 735 998 877',
      accountStatus: 'نشط',
      accountStatusKey: 'active',
      verificationStatus: 'معتمد',
      verificationStatusKey: 'approved',
      registrationDate: '2026/07/04',
      avatar: 'ط.ج',
      details: {
        city: 'إب — شارع العدين',
        idNumber: 'بطاقة شخصية رقم: 04010091823',
        pastShipments: '2 شحنات من صنعاء إلى إب',
        lastUpdate: '2026/07/04',
        reviewNotes: 'حساب موثق'
      }
    },
    {
      id: 'USR-1036',
      name: 'مروان عادل الوصابي',
      category: 'مقدم خدمة',
      categoryKey: 'provider',
      type: 'سائق',
      typeKey: 'driver',
      phone: '+967 776 543 210',
      accountStatus: 'موقوف',
      accountStatusKey: 'suspended',
      verificationStatus: 'معتمد',
      verificationStatusKey: 'approved',
      registrationDate: '2026/06/11',
      avatar: 'م.و',
      details: {
        driverLicense: 'نقل ثقيل عمومي — رقم 99182',
        licenseExpiry: '2027/09/10',
        linkedVehicles: 'قاطرة سطحة (ص-3310-نقل)',
        vehiclePlate: 'ص-3310-نقل',
        fieldVerification: 'ساري',
        lastUpdate: '2026/09/02',
        reviewNotes: 'تم الإيقاف المؤقت بناءً على بلاغ تأخير غير مبرر ومخالفة خط السير'
      }
    },
    {
      id: 'USR-1035',
      name: 'مصنع الفخامة للصناعات التحويلية',
      category: 'طالب خدمة',
      categoryKey: 'seeker',
      type: 'تاجر',
      typeKey: 'merchant',
      phone: '+967 772 881 992',
      accountStatus: 'نشط',
      accountStatusKey: 'active',
      verificationStatus: 'معتمد',
      verificationStatusKey: 'approved',
      registrationDate: '2026/02/19',
      avatar: 'م.ف',
      details: {
        businessName: 'مصنع الفخامة للصناعات البلاستيكية والكرتون',
        businessType: 'صناعة وتوريد مستلزمات التعبئة والتغليف',
        commercialReg: 'سجل تجاري رقم: 4091823 — تعز',
        taxNumber: 'الرقم الضريبي: 500192837',
        city: 'تعز — منطقة الحوبان',
        lastUpdate: '2026/08/10',
        reviewNotes: 'منشأة صناعية معتمدة'
      }
    },
    {
      id: 'USR-1034',
      name: 'نقليات الأمل السريع',
      category: 'مقدم خدمة',
      categoryKey: 'provider',
      type: 'مكتب / شركة نقل',
      typeKey: 'company',
      phone: '+967 738 009 112',
      accountStatus: 'نشط',
      accountStatusKey: 'active',
      verificationStatus: 'معتمد',
      verificationStatusKey: 'approved',
      registrationDate: '2026/04/01',
      avatar: 'ن.أ',
      details: {
        companyName: 'مكتب نقليات الأمل السريع لنقل البضائع والمعدات',
        businessType: 'شحن ونقل بضائع عامة',
        mainBranch: 'المكلا — حضرموت',
        fleetCount: '15 شاحنة',
        transportLicense: 'ترخيص هيئة النقل البري رقم 302/2024',
        lastUpdate: '2026/07/20',
        reviewNotes: 'حساب نشط ومكتمل التوثيق'
      }
    },
    {
      id: 'USR-1033',
      name: 'سارة منصور العديني',
      category: 'طالب خدمة',
      categoryKey: 'seeker',
      type: 'مواطن',
      typeKey: 'citizen',
      phone: '+967 779 110 223',
      accountStatus: 'غير مكتمل',
      accountStatusKey: 'incomplete',
      verificationStatus: 'غير مكتمل',
      verificationStatusKey: 'incomplete',
      registrationDate: '2026/09/19',
      avatar: 'س.ع',
      details: {
        city: 'صنعاء — الصافية',
        idNumber: 'قيد التحقق من الرمز المرسل',
        pastShipments: 'لا توجد شحنات سابقة',
        lastUpdate: '2026/09/19',
        reviewNotes: 'تم التسجيل المبدئي فقط'
      }
    },
    {
      id: 'USR-1032',
      name: 'وليد أحمد باعباد',
      category: 'مقدم خدمة',
      categoryKey: 'provider',
      type: 'سائق',
      typeKey: 'driver',
      phone: '+967 771 554 990',
      accountStatus: 'محظور',
      accountStatusKey: 'banned',
      verificationStatus: 'مرفوض',
      verificationStatusKey: 'rejected',
      registrationDate: '2026/03/15',
      avatar: 'و.ب',
      details: {
        driverLicense: 'وثيقة ملغاة ومرفوضة',
        licenseExpiry: 'منتهية',
        linkedVehicles: 'شاحنة دينا غير مطابقة للشروط',
        vehiclePlate: 'ص-9081-نقل',
        fieldVerification: 'رُفض الاعتماد بسبب وثائق مزورة',
        lastUpdate: '2026/05/10',
        reviewNotes: 'تم حظر الحساب نهائياً بقرار إداري رقم #ADM-BAN-08 لمخالفة معايير الأمان ورفع تراخيص مزورة'
      }
    }
  ];

  // --------------------------------------------------------------------------
  // 2. STATE MANAGEMENT (حالة الصفحة النشطة والتصفية)
  // --------------------------------------------------------------------------
  const state = {
    currentPage: 1,
    pageSize: 8,
    searchQuery: '',
    userTypeFilter: 'all',
    accountStatusFilter: 'all',
    verificationStatusFilter: 'all',
    isLoading: false,
    isError: false,
    selectedUserForAction: null,
    actionType: null // 'suspend' | 'activate'
  };

  // --------------------------------------------------------------------------
  // 3. FILTERING & PAGINATION LOGIC
  // --------------------------------------------------------------------------
  function getFilteredAccounts() {
    return accountsData.filter(account => {
      // 1. البحث بالنص
      if (state.searchQuery) {
        const q = state.searchQuery.toLowerCase().trim();
        const matchName = account.name.toLowerCase().includes(q);
        const matchPhone = account.phone.toLowerCase().includes(q);
        const matchId = account.id.toLowerCase().includes(q);
        if (!matchName && !matchPhone && !matchId) {
          return false;
        }
      }

      // 2. فلتر نوع المستخدم والتصنيف الرسمي
      if (state.userTypeFilter !== 'all') {
        if (account.typeKey !== state.userTypeFilter) {
          return false;
        }
      }

      // 3. فلتر حالة الحساب
      if (state.accountStatusFilter !== 'all') {
        if (account.accountStatusKey !== state.accountStatusFilter) {
          return false;
        }
      }

      // 4. فلتر حالة التوثيق
      if (state.verificationStatusFilter !== 'all') {
        if (account.verificationStatusKey !== state.verificationStatusFilter) {
          return false;
        }
      }

      return true;
    });
  }

  function getPaginatedAccounts(filteredList) {
    const start = (state.currentPage - 1) * state.pageSize;
    const end = start + state.pageSize;
    return filteredList.slice(start, end);
  }

  // --------------------------------------------------------------------------
  // 4. RENDERING FUNCTIONS
  // --------------------------------------------------------------------------

  /**
   * تحديث بطاقات المؤشرات الأربع الصغيرة
   */
  function renderMetrics() {
    const totalEl = document.getElementById('metricTotalAccounts');
    const pendingEl = document.getElementById('metricPendingVerification');
    const activeEl = document.getElementById('metricActiveAccounts');
    const suspendedEl = document.getElementById('metricSuspendedAccounts');
    const countBadge = document.getElementById('accountsTotalCountBadge');

    // حساب الأرقام من قاعدة البيانات التجريبية
    const total = 1248; // الرقم المؤسسي المعتمد للـ Demo
    const pending = 14;
    const active = 1180;
    const suspended = 7;

    if (totalEl) totalEl.textContent = total.toLocaleString('ar-EG');
    if (pendingEl) pendingEl.textContent = pending.toLocaleString('ar-EG');
    if (activeEl) activeEl.textContent = active.toLocaleString('ar-EG');
    if (suspendedEl) suspendedEl.textContent = suspended.toLocaleString('ar-EG');
    if (countBadge) countBadge.textContent = `${total.toLocaleString('ar-EG')} حساب مسجل`;
  }

  /**
   * توليد الشارة اللونية المناسبة لحالة الحساب
   */
  function getAccountStatusBadge(statusKey, statusText) {
    let badgeClass = 'badge-neutral';
    if (statusKey === 'active') badgeClass = 'badge-success';
    else if (statusKey === 'pending_verification') badgeClass = 'badge-warning';
    else if (statusKey === 'suspended' || statusKey === 'banned') badgeClass = 'badge-danger';
    else if (statusKey === 'incomplete') badgeClass = 'badge-neutral';
    else if (statusKey === 'closed') badgeClass = 'badge-neutral';

    return `<span class="badge ${badgeClass}">${statusText}</span>`;
  }

  /**
   * توليد الشارة اللونية المناسبة لحالة التوثيق
   */
  function getVerificationStatusBadge(statusKey, statusText) {
    let badgeClass = 'badge-neutral';
    if (statusKey === 'approved') badgeClass = 'badge-success';
    else if (statusKey === 'under_review') badgeClass = 'badge-warning';
    else if (statusKey === 'rejected') badgeClass = 'badge-danger';
    else if (statusKey === 'incomplete') badgeClass = 'badge-neutral';

    return `<span class="badge ${badgeClass}">${statusText}</span>`;
  }

  /**
   * توليد شارة نوع المستخدم المعتمدة
   */
  function getUserTypeBadge(typeKey, typeText) {
    return `<span class="type-badge ${typeKey}">${typeText}</span>`;
  }

  /**
   * عرض الجدول الرئيسي وحالاته
   */
  function renderTable() {
    const tableBody = document.getElementById('accountsTableBody');
    const emptyState = document.getElementById('accountsEmptyState');
    const errorState = document.getElementById('accountsErrorState');
    const tableCard = document.getElementById('accountsTableCard');
    const footer = document.getElementById('accountsTableFooter');

    if (!tableBody) return;

    // 1. حالة الخطأ
    if (state.isError) {
      if (errorState) errorState.style.display = 'flex';
      if (tableCard) tableCard.style.display = 'none';
      if (emptyState) emptyState.style.display = 'none';
      return;
    } else {
      if (errorState) errorState.style.display = 'none';
    }

    // 2. حالة التحميل (Skeleton Loading)
    if (state.isLoading) {
      if (tableCard) tableCard.style.display = 'flex';
      if (emptyState) emptyState.style.display = 'none';
      if (footer) footer.style.display = 'none';

      let skeletonHTML = '';
      for (let i = 0; i < 5; i++) {
        skeletonHTML += `
          <tr>
            <td><div class="skeleton-box" style="height: 36px; width: 140px;"></div></td>
            <td><div class="skeleton-box" style="height: 24px; width: 80px;"></div></td>
            <td><div class="skeleton-box" style="height: 24px; width: 70px;"></div></td>
            <td><div class="skeleton-box" style="height: 18px; width: 100px;"></div></td>
            <td><div class="skeleton-box" style="height: 22px; width: 60px;"></div></td>
            <td><div class="skeleton-box" style="height: 22px; width: 70px;"></div></td>
            <td><div class="skeleton-box" style="height: 18px; width: 80px;"></div></td>
            <td><div class="skeleton-box" style="height: 30px; width: 120px;"></div></td>
          </tr>
        `;
      }
      tableBody.innerHTML = skeletonHTML;
      return;
    }

    // 3. استرجاع البيانات المصفاة
    const filtered = getFilteredAccounts();

    // 4. حالة الفراغ (Empty State)
    if (filtered.length === 0) {
      if (tableCard) tableCard.style.display = 'none';
      if (emptyState) emptyState.style.display = 'flex';
      return;
    } else {
      if (tableCard) tableCard.style.display = 'flex';
      if (emptyState) emptyState.style.display = 'none';
      if (footer) footer.style.display = 'flex';
    }

    // 5. التقطيع والترقيم (Pagination)
    const paginated = getPaginatedAccounts(filtered);

    // 6. رسم أسطر الجدول
    let html = '';
    paginated.forEach(account => {
      const isNeedsReview = account.verificationStatusKey === 'under_review';
      const isSuspended = account.accountStatusKey === 'suspended';

      html += `
        <tr data-user-id="${account.id}">
          <!-- 1. المستخدم -->
          <td>
            <div class="user-cell">
              <div class="user-avatar">${account.avatar}</div>
              <div class="user-meta">
                <span class="user-name">${account.name}</span>
                <span class="user-id-code">${account.id}</span>
              </div>
            </div>
          </td>

          <!-- 2. الفئة (طالب خدمة / مقدم خدمة) -->
          <td>
            <span class="category-badge">${account.category}</span>
          </td>

          <!-- 3. نوع المستخدم (مواطن / تاجر / سائق / مكتب / شركة نقل) -->
          <td>
            ${getUserTypeBadge(account.typeKey, account.type)}
          </td>

          <!-- 4. رقم الهاتف -->
          <td>
            <span class="phone-cell">${account.phone}</span>
          </td>

          <!-- 5. حالة الحساب -->
          <td>
            ${getAccountStatusBadge(account.accountStatusKey, account.accountStatus)}
          </td>

          <!-- 6. حالة التوثيق -->
          <td>
            ${getVerificationStatusBadge(account.verificationStatusKey, account.verificationStatus)}
          </td>

          <!-- 7. تاريخ التسجيل -->
          <td style="font-size: var(--font-size-xs); color: var(--text-muted); font-family: monospace;">
            ${account.registrationDate}
          </td>

          <!-- 8. الإجراءات -->
          <td>
            <div class="table-actions-cell">
              <!-- الزر الرئيسي: عرض الملف -->
              <button type="button" class="btn btn-sm btn-secondary btn-view-profile" data-user-id="${account.id}" title="عرض تفاصيل الحساب">
                <span>عرض الملف</span>
              </button>

              <!-- زر مراجعة التوثيق عند الحاجة -->
              ${isNeedsReview ? `
                <button type="button" class="btn btn-sm btn-outline btn-review-docs" data-user-id="${account.id}" title="الانتقال لشاشة مراجعة التوثيق">
                  <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
                  <span>مراجعة</span>
                </button>
              ` : ''}

              <!-- قائمة الخيارات الإضافية الإدارية -->
              <div class="row-action-dropdown">
                <button type="button" class="row-menu-btn" data-toggle="dropdown" aria-label="خيارات إضافية">
                  <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2.2" fill="none"><circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/></svg>
                </button>
                <div class="row-dropdown-menu">
                  <button type="button" class="row-dropdown-item btn-view-profile" data-user-id="${account.id}">
                    <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                    <span>معاينة الملف</span>
                  </button>
                  ${isSuspended ? `
                    <button type="button" class="row-dropdown-item btn-activate-account" data-user-id="${account.id}" style="color: var(--color-success);">
                      <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><polyline points="20 6 9 17 4 12"/></svg>
                      <span>إعادة تفعيل الحساب</span>
                    </button>
                  ` : `
                    <button type="button" class="row-dropdown-item danger btn-suspend-account" data-user-id="${account.id}">
                      <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
                      <span>إيقاف الحساب</span>
                    </button>
                  `}
                </div>
              </div>
            </div>
          </td>
        </tr>
      `;
    });

    tableBody.innerHTML = html;
    renderPagination(filtered.length);
    bindTableEvents();
  }

  /**
   * رسم عناصر الترقيم (Pagination)
   */
  function renderPagination(totalCount) {
    const paginationText = document.getElementById('accountsPaginationInfo');
    const paginationControls = document.getElementById('accountsPaginationControls');

    if (!paginationText || !paginationControls) return;

    const totalPages = Math.ceil(totalCount / state.pageSize) || 1;
    const startItem = (state.currentPage - 1) * state.pageSize + 1;
    const endItem = Math.min(state.currentPage * state.pageSize, totalCount);

    paginationText.textContent = `عرض ${startItem}–${endItem} من أصل ${totalCount} حسابًا`;

    let controlsHTML = '';

    // زر السابق
    controlsHTML += `
      <button type="button" class="page-btn" id="btnPrevPage" ${state.currentPage === 1 ? 'disabled' : ''} title="الصفحة السابقة">
        <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="9 18 15 12 9 6"></polyline></svg>
      </button>
    `;

    // أرقام الصفحات
    for (let p = 1; p <= totalPages; p++) {
      controlsHTML += `
        <button type="button" class="page-btn ${p === state.currentPage ? 'active' : ''}" data-page-num="${p}">
          ${p}
        </button>
      `;
    }

    // زر التالي
    controlsHTML += `
      <button type="button" class="page-btn" id="btnNextPage" ${state.currentPage === totalPages ? 'disabled' : ''} title="الصفحة التالية">
        <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="15 18 9 12 15 6"></polyline></svg>
      </button>
    `;

    paginationControls.innerHTML = controlsHTML;

    // ربط أحداث الترقيم
    const prevBtn = document.getElementById('btnPrevPage');
    const nextBtn = document.getElementById('btnNextPage');
    const pageBtns = paginationControls.querySelectorAll('[data-page-num]');

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (state.currentPage > 1) {
          state.currentPage--;
          renderTable();
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (state.currentPage < totalPages) {
          state.currentPage++;
          renderTable();
        }
      });
    }

    pageBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const p = parseInt(btn.getAttribute('data-page-num'), 10);
        if (p !== state.currentPage) {
          state.currentPage = p;
          renderTable();
        }
      });
    });
  }

  // --------------------------------------------------------------------------
  // 5. SIDE PANEL / DRAWER (عرض ملف المستخدم)
  // --------------------------------------------------------------------------
  function openUserDrawer(userId) {
    const user = accountsData.find(u => u.id === userId);
    if (!user) return;

    const drawerBackdrop = document.getElementById('userProfileDrawer');
    if (!drawerBackdrop) return;

    // 1. تعبئة ترويسة الـ Drawer
    document.getElementById('drawerAvatar').textContent = user.avatar;
    document.getElementById('drawerUserName').textContent = user.name;
    document.getElementById('drawerUserSub').textContent = `معرّف الحساب: ${user.id} • تاريخ التسجيل: ${user.registrationDate}`;

    // 2. تعبئة بيانات الحساب
    document.getElementById('drawerDetailName').textContent = user.name;
    document.getElementById('drawerDetailPhone').textContent = user.phone;
    document.getElementById('drawerDetailCategory').textContent = user.category;
    document.getElementById('drawerDetailType').textContent = user.type;
    document.getElementById('drawerDetailAccountStatus').innerHTML = getAccountStatusBadge(user.accountStatusKey, user.accountStatus);
    document.getElementById('drawerDetailCreatedAt').textContent = user.registrationDate;

    // 3. تعبئة حالة التوثيق
    document.getElementById('drawerDetailVerifStatus').innerHTML = getVerificationStatusBadge(user.verificationStatusKey, user.verificationStatus);
    document.getElementById('drawerDetailLastUpdate').textContent = user.details.lastUpdate || 'غير متوفر';
    document.getElementById('drawerDetailReviewNotes').textContent = user.details.reviewNotes || 'لا توجد ملاحظات مسجلة';

    // 4. تعبئة المعلومات المرتبطة بنوع المستخدم (سائق، مواطن، تاجر، مكتب/شركة)
    const customSectionTitle = document.getElementById('drawerCustomSectionTitle');
    const customGrid = document.getElementById('drawerCustomGrid');

    if (user.typeKey === 'driver') {
      customSectionTitle.textContent = 'بيانات السائق والمركبة المرتبطة';
      customGrid.innerHTML = `
        <div class="drawer-detail-item">
          <span class="drawer-detail-label">رخصة القيادة:</span>
          <span class="drawer-detail-value">${user.details.driverLicense}</span>
        </div>
        <div class="drawer-detail-item">
          <span class="drawer-detail-label">انتهاء الرخصة:</span>
          <span class="drawer-detail-value">${user.details.licenseExpiry}</span>
        </div>
        <div class="drawer-detail-item" style="grid-column: span 2;">
          <span class="drawer-detail-label">المركبة المسجلة:</span>
          <span class="drawer-detail-value">${user.details.linkedVehicles}</span>
        </div>
        <div class="drawer-detail-item" style="grid-column: span 2;">
          <span class="drawer-detail-label">حالة التحقق الميداني:</span>
          <span class="drawer-detail-value">${user.details.fieldVerification}</span>
        </div>
      `;
    } else if (user.typeKey === 'citizen') {
      customSectionTitle.textContent = 'بيانات الملف الشخصي والموقع';
      customGrid.innerHTML = `
        <div class="drawer-detail-item">
          <span class="drawer-detail-label">المحافظة والمنطقة:</span>
          <span class="drawer-detail-value">${user.details.city}</span>
        </div>
        <div class="drawer-detail-item">
          <span class="drawer-detail-label">رقم الهوية:</span>
          <span class="drawer-detail-value">${user.details.idNumber}</span>
        </div>
        <div class="drawer-detail-item" style="grid-column: span 2;">
          <span class="drawer-detail-label">العمليات السابقة:</span>
          <span class="drawer-detail-value">${user.details.pastShipments}</span>
        </div>
      `;
    } else if (user.typeKey === 'merchant') {
      customSectionTitle.textContent = 'بيانات المنشأة التجارية والنشاط';
      customGrid.innerHTML = `
        <div class="drawer-detail-item" style="grid-column: span 2;">
          <span class="drawer-detail-label">الاسم التجاري:</span>
          <span class="drawer-detail-value">${user.details.businessName}</span>
        </div>
        <div class="drawer-detail-item" style="grid-column: span 2;">
          <span class="drawer-detail-label">نوع النشاط التجاري:</span>
          <span class="drawer-detail-value">${user.details.businessType}</span>
        </div>
        <div class="drawer-detail-item">
          <span class="drawer-detail-label">السجل التجاري:</span>
          <span class="drawer-detail-value">${user.details.commercialReg}</span>
        </div>
        <div class="drawer-detail-item">
          <span class="drawer-detail-label">الرقم الضريبي:</span>
          <span class="drawer-detail-value">${user.details.taxNumber}</span>
        </div>
      `;
    } else if (user.typeKey === 'company') {
      customSectionTitle.textContent = 'بيانات مكتب / شركة النقل والأسطول';
      customGrid.innerHTML = `
        <div class="drawer-detail-item" style="grid-column: span 2;">
          <span class="drawer-detail-label">اسم المنشأة:</span>
          <span class="drawer-detail-value">${user.details.companyName}</span>
        </div>
        <div class="drawer-detail-item" style="grid-column: span 2;">
          <span class="drawer-detail-label">طبيعة الخدمات:</span>
          <span class="drawer-detail-value">${user.details.businessType}</span>
        </div>
        <div class="drawer-detail-item" style="grid-column: span 2;">
          <span class="drawer-detail-label">الفروع والمركز:</span>
          <span class="drawer-detail-value">${user.details.mainBranch}</span>
        </div>
        <div class="drawer-detail-item">
          <span class="drawer-detail-label">عدد الشاحنات:</span>
          <span class="drawer-detail-value">${user.details.fleetCount}</span>
        </div>
        <div class="drawer-detail-item">
          <span class="drawer-detail-label">ترخيص النقل:</span>
          <span class="drawer-detail-value">${user.details.transportLicense}</span>
        </div>
      `;
    }

    // 5. ضبط أزرار الإجراء في أسفل الـ Drawer
    const drawerActionBtn = document.getElementById('btnDrawerAccountAction');
    const drawerReviewBtn = document.getElementById('btnDrawerReviewDocs');

    if (user.accountStatusKey === 'suspended') {
      drawerActionBtn.innerHTML = `<span>إعادة تفعيل الحساب</span>`;
      drawerActionBtn.className = 'btn btn-sm btn-success';
      drawerActionBtn.onclick = () => {
        closeUserDrawer();
        openActionConfirmation(user.id, 'activate');
      };
    } else {
      drawerActionBtn.innerHTML = `<span>إيقاف الحساب</span>`;
      drawerActionBtn.className = 'btn btn-sm btn-danger';
      drawerActionBtn.onclick = () => {
        closeUserDrawer();
        openActionConfirmation(user.id, 'suspend');
      };
    }

    if (user.verificationStatusKey === 'under_review') {
      drawerReviewBtn.style.display = 'inline-flex';
      drawerReviewBtn.onclick = () => {
        closeUserDrawer();
        window.location.hash = 'users-verification';
      };
    } else {
      drawerReviewBtn.style.display = 'none';
    }

    drawerBackdrop.classList.add('show');
  }

  function closeUserDrawer() {
    const drawerBackdrop = document.getElementById('userProfileDrawer');
    if (drawerBackdrop) {
      drawerBackdrop.classList.remove('show');
    }
  }

  // --------------------------------------------------------------------------
  // 6. CONFIRMATION MODAL & ACTIONS (الإجراءات الإدارية: إيقاف / تفعيل)
  // --------------------------------------------------------------------------
  function openActionConfirmation(userId, actionType) {
    const user = accountsData.find(u => u.id === userId);
    if (!user) return;

    state.selectedUserForAction = user;
    state.actionType = actionType;

    const modalTitle = document.getElementById('accountActionModalTitle');
    const modalDesc = document.getElementById('accountActionModalDesc');
    const confirmBtn = document.getElementById('btnConfirmAccountAction');

    if (actionType === 'suspend') {
      modalTitle.textContent = 'إيقاف الحساب؟';
      modalDesc.innerHTML = `
        أنت على وشك إيقاف حساب <strong>(${user.name})</strong> مؤقتاً.<br>
        لن يتمكن المستخدم من نشر طلبات جديدة أو تقديم عروض أسعار حتى رفع الإيقاف.
      `;
      confirmBtn.textContent = 'تأكيد الإيقاف';
      confirmBtn.className = 'btn btn-danger';
    } else {
      modalTitle.textContent = 'إعادة تفعيل الحساب؟';
      modalDesc.innerHTML = `
        أنت على وشك إعادة تفعيل حساب <strong>(${user.name})</strong>.<br>
        سيتم رفع التجميد واستعادة كافة الصلاحيات التشغيلية في المنصة فوراً.
      `;
      confirmBtn.textContent = 'تأكيد إعادة التفعيل';
      confirmBtn.className = 'btn btn-success';
    }

    window.openModal('accountActionModal');
  }

  function executeAccountAction() {
    if (!state.selectedUserForAction || !state.actionType) return;

    const user = state.selectedUserForAction;
    if (state.actionType === 'suspend') {
      user.accountStatus = 'موقوف';
      user.accountStatusKey = 'suspended';
      window.showToast('إدارة الحسابات', `تم إيقاف حساب (${user.name}) بنجاح`, 'error');
    } else {
      user.accountStatus = 'نشط';
      user.accountStatusKey = 'active';
      window.showToast('إدارة الحسابات', `تم إعادة تفعيل حساب (${user.name}) بنجاح`, 'success');
    }

    window.closeModal('accountActionModal');
    renderTable();
    renderMetrics();

    state.selectedUserForAction = null;
    state.actionType = null;
  }

  // --------------------------------------------------------------------------
  // 7. EVENT BINDINGS
  // --------------------------------------------------------------------------
  function bindTableEvents() {
    // 1. أزرار عرض الملف
    document.querySelectorAll('.btn-view-profile').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeAllRowDropdowns();
        const userId = btn.getAttribute('data-user-id');
        openUserDrawer(userId);
      });
    });

    // 2. أزرار مراجعة التوثيق
    document.querySelectorAll('.btn-review-docs').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        // الانتقال المنطقي لشاشة مراجعة التوثيق
        window.location.hash = 'users-verification';
      });
    });

    // 3. أزرار إيقاف الحساب
    document.querySelectorAll('.btn-suspend-account').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeAllRowDropdowns();
        const userId = btn.getAttribute('data-user-id');
        openActionConfirmation(userId, 'suspend');
      });
    });

    // 4. أزرار إعادة تفعيل الحساب
    document.querySelectorAll('.btn-activate-account').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        closeAllRowDropdowns();
        const userId = btn.getAttribute('data-user-id');
        openActionConfirmation(userId, 'activate');
      });
    });

    // 5. قوائم الإجراءات الإضافية للصفوف
    document.querySelectorAll('.row-menu-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const dropdown = btn.nextElementSibling;
        const isOpen = dropdown.classList.contains('show');
        closeAllRowDropdowns();
        if (!isOpen) {
          dropdown.classList.add('show');
        }
      });
    });
  }

  function closeAllRowDropdowns() {
    document.querySelectorAll('.row-dropdown-menu.show').forEach(menu => {
      menu.classList.remove('show');
    });
  }

  // إغلاق أي قائمة مفتوحة عند النقر خارجها
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.row-action-dropdown')) {
      closeAllRowDropdowns();
    }
  });

  // --------------------------------------------------------------------------
  // 8. INITIALIZATION
  // --------------------------------------------------------------------------
  function initAccountsScreen() {
    // 1. ربط حقل البحث
    const searchInput = document.getElementById('accountsSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value;
        state.currentPage = 1;
        renderTable();
      });
    }

    // 2. ربط فلتر نوع المستخدم
    const userTypeSelect = document.getElementById('filterUserType');
    if (userTypeSelect) {
      userTypeSelect.addEventListener('change', (e) => {
        state.userTypeFilter = e.target.value;
        state.currentPage = 1;
        renderTable();
      });
    }

    // 3. ربط فلتر حالة الحساب
    const accountStatusSelect = document.getElementById('filterAccountStatus');
    if (accountStatusSelect) {
      accountStatusSelect.addEventListener('change', (e) => {
        state.accountStatusFilter = e.target.value;
        state.currentPage = 1;
        renderTable();
      });
    }

    // 4. ربط فلتر حالة التوثيق
    const verifStatusSelect = document.getElementById('filterVerificationStatus');
    if (verifStatusSelect) {
      verifStatusSelect.addEventListener('change', (e) => {
        state.verificationStatusFilter = e.target.value;
        state.currentPage = 1;
        renderTable();
      });
    }

    // 5. زر التصفية
    const btnApplyFilter = document.getElementById('btnApplyAccountsFilter');
    if (btnApplyFilter) {
      btnApplyFilter.addEventListener('click', () => {
        state.currentPage = 1;
        renderTable();
        window.showToast('إدارة الحسابات', 'تم تطبيق معايير التصفية والبحث بنجاح', 'info');
      });
    }

    // 6. زر إعادة ضبط التصفية
    const btnResetFilter = document.getElementById('btnResetAccountsFilter');
    const btnEmptyReset = document.getElementById('btnEmptyStateReset');

    const resetFilters = () => {
      if (searchInput) searchInput.value = '';
      if (userTypeSelect) userTypeSelect.value = 'all';
      if (accountStatusSelect) accountStatusSelect.value = 'all';
      if (verifStatusSelect) verifStatusSelect.value = 'all';

      state.searchQuery = '';
      state.userTypeFilter = 'all';
      state.accountStatusFilter = 'all';
      state.verificationStatusFilter = 'all';
      state.currentPage = 1;

      renderTable();
      window.showToast('إدارة الحسابات', 'تمت إعادة ضبط خيارات التصفية', 'info');
    };

    if (btnResetFilter) btnResetFilter.addEventListener('click', resetFilters);
    if (btnEmptyReset) btnEmptyReset.addEventListener('click', resetFilters);

    // 7. محاكاة حالات التحميل والخطأ
    const btnSimulateLoading = document.getElementById('btnSimulateLoading');
    if (btnSimulateLoading) {
      btnSimulateLoading.addEventListener('click', () => {
        state.isLoading = true;
        renderTable();
        setTimeout(() => {
          state.isLoading = false;
          renderTable();
        }, 1200);
      });
    }

    const btnSimulateError = document.getElementById('btnSimulateError');
    const btnRetryError = document.getElementById('btnRetryError');
    if (btnSimulateError) {
      btnSimulateError.addEventListener('click', () => {
        state.isError = true;
        renderTable();
      });
    }
    if (btnRetryError) {
      btnRetryError.addEventListener('click', () => {
        state.isError = false;
        state.isLoading = true;
        renderTable();
        setTimeout(() => {
          state.isLoading = false;
          renderTable();
          window.showToast('إدارة الحسابات', 'تم استرجاع البيانات بنجاح', 'success');
        }, 800);
      });
    }

    // 8. ربط إغلاق الـ Drawer
    const drawerCloseBtn = document.getElementById('drawerCloseBtn');
    const drawerBackdrop = document.getElementById('userProfileDrawer');
    if (drawerCloseBtn) drawerCloseBtn.addEventListener('click', closeUserDrawer);
    if (drawerBackdrop) {
      drawerBackdrop.addEventListener('click', (e) => {
        if (e.target === drawerBackdrop) {
          closeUserDrawer();
        }
      });
    }

    // 9. زر تأكيد الإجراء في المودال
    const btnConfirmModalAction = document.getElementById('btnConfirmAccountAction');
    if (btnConfirmModalAction) {
      btnConfirmModalAction.addEventListener('click', executeAccountAction);
    }

    // الرندر الأولي
    renderMetrics();
    renderTable();
  }

  // إتاحة الكائن عالمياً
  window.HamoulaAccounts = {
    init: initAccountsScreen,
    render: () => {
      renderMetrics();
      renderTable();
    },
    openDrawer: openUserDrawer,
    closeDrawer: closeUserDrawer
  };

  // التهيئة عند جاهزية DOM
  document.addEventListener('DOMContentLoaded', () => {
    initAccountsScreen();
  });

})();
