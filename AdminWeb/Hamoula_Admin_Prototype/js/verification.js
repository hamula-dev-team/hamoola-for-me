/**
 * ============================================================================
 * HAMOULA PLATFORM ADMIN DASHBOARD — SCREEN 03: VERIFICATION & APPROVAL ENGINE
 * محرك التحقق والاعتماد — طابور الطلبات، مراجعة الوثائق، وفحص البيانات والقرارات
 * المعمارية: State & Data -> Filter & Paginate -> Queue Table & Full Review Screen
 * ============================================================================
 */

(function () {
  'use strict';

  // --------------------------------------------------------------------------
  // 1. DEMO DATA (بيانات طلبات التحقق والوثائق الواقعية المتنوعة)
  // --------------------------------------------------------------------------
  let verificationRequests = [
    {
      id: 'VER-904',
      userCode: 'USR-1049',
      userName: 'فهد ناصر الشميري',
      category: 'مقدم خدمة',
      categoryKey: 'provider',
      userType: 'سائق',
      userTypeKey: 'driver',
      verificationType: 'رخصة القيادة ووثائق المركبة',
      verificationTypeKey: 'driver_license',
      status: 'بانتظار المراجعة',
      statusKey: 'pending',
      submittedAt: '2026/09/18 — 10:20 ص',
      lastUpdate: '2026/09/18',
      phone: '+967 771 204 958',
      avatar: 'ف.ش',
      rejectionReason: '',
      extractedData: {
        driverName: 'فهد ناصر محمد الشميري',
        licenseNo: '88201 / تعز',
        licenseCategory: 'نقل ثقيل عمومي (Heavy Transport)',
        licenseExpiry: '2028/05/20 (سارية المفعول)',
        vehicleType: 'قاطرة مسطحة (Flatbed)',
        plateNo: 'ص-1049-نقل',
        chassisNo: 'WDB9340321L892104',
        modelYear: '2018 — مرسيدس آكتروس'
      },
      documents: [
        {
          id: 'doc-904-1',
          title: 'رخصة القيادة الرسمية',
          status: 'لم تتم المراجعة',
          statusKey: 'unreviewed',
          hasSides: true,
          activeSide: 'front',
          frontSvg: `<svg viewBox="0 0 320 200" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
            <rect width="320" height="200" rx="8" fill="#1E293B"/>
            <rect x="10" y="10" width="300" height="180" rx="6" fill="#0F172A" stroke="#D97706" stroke-width="1.5"/>
            <rect x="25" y="25" width="60" height="75" rx="4" fill="#334155"/>
            <circle cx="55" cy="55" r="16" fill="#64748B"/>
            <path d="M35 85 Q55 70 75 85" fill="#64748B"/>
            <text x="100" y="45" fill="#F8FAFC" font-size="12" font-family="Cairo" font-weight="bold">الجمهورية اليمنية — وزارة الداخلية</text>
            <text x="100" y="65" fill="#D97706" font-size="11" font-family="Cairo" font-weight="bold">رخصة قيادة نقل ثقيل عمومي</text>
            <text x="100" y="85" fill="#94A3B8" font-size="10" font-family="Cairo">الاسم: فهد ناصر محمد الشميري</text>
            <text x="100" y="105" fill="#94A3B8" font-size="10" font-family="Cairo">رقم الرخصة: 88201 / تعز</text>
            <text x="25" y="130" fill="#94A3B8" font-size="9" font-family="Cairo">تاريخ الإصدار: 2023/05/20</text>
            <text x="25" y="150" fill="#10B981" font-size="9" font-family="Cairo" font-weight="bold">تاريخ الانتهاء: 2028/05/20 (سارية)</text>
            <line x1="25" y1="165" x2="295" y2="165" stroke="#334155" stroke-width="1"/>
            <text x="25" y="180" fill="#64748B" font-size="8" font-family="monospace">LIC-YE-88201-HEAVY-TRANSPORT</text>
          </svg>`,
          backSvg: `<svg viewBox="0 0 320 200" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
            <rect width="320" height="200" rx="8" fill="#1E293B"/>
            <rect x="10" y="10" width="300" height="180" rx="6" fill="#0F172A" stroke="#334155" stroke-width="1.5"/>
            <rect x="25" y="30" width="270" height="35" rx="3" fill="#334155"/>
            <text x="35" y="52" fill="#F8FAFC" font-size="9" font-family="monospace">|||| | |||||| ||| ||||||| |||| |||||||||| |||||</text>
            <text x="25" y="90" fill="#94A3B8" font-size="10" font-family="Cairo">فصيلة الدم: +O | قيود القيادة: نظارة طبية</text>
            <text x="25" y="110" fill="#94A3B8" font-size="10" font-family="Cairo">جهة الإصدار: إدارة مرور محافظة تعز</text>
            <circle cx="250" cy="130" r="28" fill="none" stroke="#D97706" stroke-width="1.5" stroke-dasharray="3,3"/>
            <text x="225" y="133" fill="#D97706" font-size="8" font-family="Cairo">ختم المرور المعتمد</text>
          </svg>`
        },
        {
          id: 'doc-904-2',
          title: 'استمارة وفحص المركبة',
          status: 'لم تتم المراجعة',
          statusKey: 'unreviewed',
          hasSides: false,
          activeSide: 'front',
          frontSvg: `<svg viewBox="0 0 320 200" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
            <rect width="320" height="200" rx="8" fill="#1E293B"/>
            <rect x="10" y="10" width="300" height="180" rx="6" fill="#0F172A" stroke="#10B981" stroke-width="1.5"/>
            <text x="160" y="40" text-anchor="middle" fill="#F8FAFC" font-size="12" font-family="Cairo" font-weight="bold">الهيئة العامة لتنظيم شؤون النقل البري</text>
            <text x="160" y="60" text-anchor="middle" fill="#10B981" font-size="10" font-family="Cairo" font-weight="bold">شهادة الفحص الدوري وصلاحية السير</text>
            <text x="30" y="95" fill="#94A3B8" font-size="10" font-family="Cairo">رقم اللوحة: ص-1049-نقل</text>
            <text x="30" y="115" fill="#94A3B8" font-size="10" font-family="Cairo">نوع الهيكل: قاطرة مسطحة (Flatbed)</text>
            <text x="30" y="135" fill="#94A3B8" font-size="10" font-family="Cairo">الحمولة القصوى المصرح بها: 40 طن</text>
            <text x="30" y="155" fill="#F59E0B" font-size="9" font-family="Cairo">تاريخ الفحص: 2026/08/10 — النتيجة: لائق فنياً</text>
            <circle cx="260" cy="120" r="26" fill="none" stroke="#10B981" stroke-width="2"/>
            <text x="240" y="123" fill="#10B981" font-size="9" font-family="Cairo">فحص ساري</text>
          </svg>`
        }
      ]
    },
    {
      id: 'VER-903',
      userCode: 'USR-1038',
      userName: 'شركة الرواد للشحن والخدمات اللوجستية',
      category: 'مقدم خدمة',
      categoryKey: 'provider',
      userType: 'مكتب / شركة نقل',
      userTypeKey: 'company',
      verificationType: 'بيانات النشاط والتراخيص',
      verificationTypeKey: 'business_data',
      status: 'قيد المراجعة',
      statusKey: 'reviewing',
      submittedAt: '2026/09/17 — 02:45 م',
      lastUpdate: '2026/09/18',
      phone: '+967 777 123 456',
      avatar: 'ش.ر',
      rejectionReason: '',
      extractedData: {
        companyName: 'شركة الرواد للشحن والخدمات اللوجستية المحدودة',
        commercialReg: '1048291 / أمانة العاصمة',
        taxNumber: '200481920',
        authorizedPerson: 'عبدالكريم محمد الضلعي',
        licenseNumber: 'ترخيص نقل بري رقم 892/2024',
        registeredFleet: '40 قاطرة وشاحنة نقل ثقيل',
        headquarters: 'صنعاء — شارع تعز — برج الرواد'
      },
      documents: [
        {
          id: 'doc-903-1',
          title: 'السجل التجاري الرسمي',
          status: 'معتمدة',
          statusKey: 'approved',
          hasSides: false,
          activeSide: 'front',
          frontSvg: `<svg viewBox="0 0 320 200" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
            <rect width="320" height="200" rx="8" fill="#1E293B"/>
            <rect x="10" y="10" width="300" height="180" rx="6" fill="#0F172A" stroke="#D97706" stroke-width="1.5"/>
            <text x="160" y="38" text-anchor="middle" fill="#F8FAFC" font-size="12" font-family="Cairo" font-weight="bold">وزارة الصناعة والتجارة — سجل تجاري</text>
            <text x="30" y="70" fill="#94A3B8" font-size="10" font-family="Cairo">الاسم التجاري: شركة الرواد للشحن المحدودة</text>
            <text x="30" y="90" fill="#94A3B8" font-size="10" font-family="Cairo">رقم السجل: 1048291</text>
            <text x="30" y="110" fill="#94A3B8" font-size="10" font-family="Cairo">الرقم الضريبي: 200481920</text>
            <text x="30" y="130" fill="#94A3B8" font-size="10" font-family="Cairo">المفوض: عبدالكريم محمد الضلعي</text>
            <circle cx="250" cy="120" r="30" fill="none" stroke="#D97706" stroke-width="2"/>
            <text x="225" y="123" fill="#D97706" font-size="9" font-family="Cairo">ختم الوزارة المعتمد</text>
          </svg>`
        },
        {
          id: 'doc-903-2',
          title: 'ترخيص هيئة النقل البري',
          status: 'قيد المراجعة',
          statusKey: 'reviewing',
          hasSides: false,
          activeSide: 'front',
          frontSvg: `<svg viewBox="0 0 320 200" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
            <rect width="320" height="200" rx="8" fill="#1E293B"/>
            <rect x="10" y="10" width="300" height="180" rx="6" fill="#0F172A" stroke="#38BDF8" stroke-width="1.5"/>
            <text x="160" y="40" text-anchor="middle" fill="#F8FAFC" font-size="12" font-family="Cairo" font-weight="bold">ترخيص مزاولة نشاط نقل البضائع</text>
            <text x="30" y="80" fill="#94A3B8" font-size="10" font-family="Cairo">رقم الترخيص: 892/2024</text>
            <text x="30" y="100" fill="#94A3B8" font-size="10" font-family="Cairo">الفئة: شركات النقل البري ذات الأسطول</text>
            <text x="30" y="120" fill="#10B981" font-size="10" font-family="Cairo">السريان: حتى 1447/04/15هـ</text>
          </svg>`
        }
      ]
    },
    {
      id: 'VER-902',
      userCode: 'USR-1047',
      userName: 'مؤسسة النور للتجارة العامة',
      category: 'طالب خدمة',
      categoryKey: 'seeker',
      userType: 'تاجر',
      userTypeKey: 'merchant',
      verificationType: 'بيانات النشاط',
      verificationTypeKey: 'business_data',
      status: 'معتمد',
      statusKey: 'approved',
      submittedAt: '2026/06/20 — 09:15 ص',
      lastUpdate: '2026/06/21',
      phone: '+967 777 412 890',
      avatar: 'م.ن',
      rejectionReason: '',
      extractedData: {
        businessName: 'مؤسسة النور للاستيراد وتجارة المواد التموينية',
        commercialReg: '1048291 / أمانة العاصمة',
        taxNumber: '200481920',
        businessType: 'تجارة وتوزيع المواد الغذائية والتموينية',
        address: 'صنعاء — شارع تعز'
      },
      documents: [
        {
          id: 'doc-902-1',
          title: 'السجل التجاري والبطاقة الضريبية',
          status: 'معتمدة',
          statusKey: 'approved',
          hasSides: false,
          activeSide: 'front',
          frontSvg: `<svg viewBox="0 0 320 200" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
            <rect width="320" height="200" rx="8" fill="#1E293B"/>
            <rect x="10" y="10" width="300" height="180" rx="6" fill="#0F172A" stroke="#10B981" stroke-width="1.5"/>
            <text x="160" y="45" text-anchor="middle" fill="#10B981" font-size="12" font-family="Cairo" font-weight="bold">سجل تجاري معتمد رسمي</text>
            <text x="30" y="85" fill="#F8FAFC" font-size="11" font-family="Cairo">مؤسسة النور للتجارة العامة</text>
            <text x="30" y="110" fill="#94A3B8" font-size="10" font-family="Cairo">رقم السجل: 1048291</text>
            <text x="30" y="135" fill="#10B981" font-size="10" font-family="Cairo">الحالة: معتمد ومفعل</text>
          </svg>`
        }
      ]
    },
    {
      id: 'VER-901',
      userCode: 'USR-1046',
      userName: 'أحمد محمد الشامي',
      category: 'طالب خدمة',
      categoryKey: 'seeker',
      userType: 'مواطن',
      userTypeKey: 'citizen',
      verificationType: 'وثائق الهوية',
      verificationTypeKey: 'id_docs',
      status: 'معتمد',
      statusKey: 'approved',
      submittedAt: '2026/08/05 — 11:30 ص',
      lastUpdate: '2026/08/05',
      phone: '+967 775 889 012',
      avatar: 'أ.ش',
      rejectionReason: '',
      extractedData: {
        fullName: 'أحمد محمد أحمد الشامي',
        idCardNo: '01010048291',
        birthDate: '1989/04/12',
        city: 'صنعاء — حي حدة',
        occupation: 'أعمال حرة'
      },
      documents: [
        {
          id: 'doc-901-1',
          title: 'البطاقة الشخصية (الهوية الوطنية)',
          status: 'معتمدة',
          statusKey: 'approved',
          hasSides: true,
          activeSide: 'front',
          frontSvg: `<svg viewBox="0 0 320 200" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
            <rect width="320" height="200" rx="8" fill="#1E293B"/>
            <rect x="10" y="10" width="300" height="180" rx="6" fill="#0F172A" stroke="#10B981" stroke-width="1.5"/>
            <text x="160" y="45" text-anchor="middle" fill="#F8FAFC" font-size="12" font-family="Cairo" font-weight="bold">الجمهورية اليمنية — البطاقة الشخصية</text>
            <text x="30" y="85" fill="#94A3B8" font-size="10" font-family="Cairo">الاسم: أحمد محمد أحمد الشامي</text>
            <text x="30" y="110" fill="#94A3B8" font-size="10" font-family="Cairo">الرقم الوطني: 01010048291</text>
            <text x="30" y="135" fill="#10B981" font-size="10" font-family="Cairo">تمت المطابقة والاعتماد</text>
          </svg>`,
          backSvg: `<svg viewBox="0 0 320 200" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
            <rect width="320" height="200" rx="8" fill="#1E293B"/>
            <rect x="10" y="10" width="300" height="180" rx="6" fill="#0F172A" stroke="#334155" stroke-width="1.5"/>
            <text x="160" y="100" text-anchor="middle" fill="#64748B" font-size="11" font-family="Cairo">الوجه الخلفي للبطاقة الشخصية</text>
          </svg>`
        }
      ]
    },
    {
      id: 'VER-900',
      userCode: 'USR-1032',
      userName: 'وليد أحمد باعباد',
      category: 'مقدم خدمة',
      categoryKey: 'provider',
      userType: 'سائق',
      userTypeKey: 'driver',
      verificationType: 'رخصة القيادة',
      verificationTypeKey: 'driver_license',
      status: 'مرفوض',
      statusKey: 'rejected',
      submittedAt: '2026/03/15 — 04:10 م',
      lastUpdate: '2026/03/16',
      phone: '+967 771 554 990',
      avatar: 'و.ب',
      rejectionReason: 'صورة رخصة القيادة غير واضحة وتظهر علامات تعديل رقمي غير مطابقة لسجلات المرور الرسمية.',
      extractedData: {
        driverName: 'وليد أحمد باعباد',
        licenseNo: 'غير مطابقة',
        licenseCategory: 'نقل ثقيل عمومي مزعوم',
        statusReason: 'وثيقة ملغاة ومرفوضة'
      },
      documents: [
        {
          id: 'doc-900-1',
          title: 'رخصة القيادة المرفوعة',
          status: 'مرفوضة',
          statusKey: 'rejected',
          hasSides: false,
          activeSide: 'front',
          frontSvg: `<svg viewBox="0 0 320 200" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
            <rect width="320" height="200" rx="8" fill="#1E293B"/>
            <rect x="10" y="10" width="300" height="180" rx="6" fill="#0F172A" stroke="#EF4444" stroke-width="1.5"/>
            <text x="160" y="50" text-anchor="middle" fill="#EF4444" font-size="13" font-family="Cairo" font-weight="bold">مستند مرفوض — غير مطابق</text>
            <text x="160" y="100" text-anchor="middle" fill="#94A3B8" font-size="10" font-family="Cairo">تعديل رقمي غير مصرح به</text>
            <line x1="40" y1="130" x2="280" y2="130" stroke="#EF4444" stroke-width="2"/>
          </svg>`
        }
      ]
    },
    {
      id: 'VER-899',
      userCode: 'USR-1043',
      userName: 'مكتب الوفاق لنقل وتوزيع البضائع',
      category: 'مقدم خدمة',
      categoryKey: 'provider',
      userType: 'مكتب / شركة نقل',
      userTypeKey: 'company',
      verificationType: 'بيانات النشاط',
      verificationTypeKey: 'business_data',
      status: 'بانتظار المراجعة',
      statusKey: 'pending',
      submittedAt: '2026/09/15 — 01:10 م',
      lastUpdate: '2026/09/15',
      phone: '+967 770 123 999',
      avatar: 'م.و',
      rejectionReason: '',
      extractedData: {
        companyName: 'مكتب الوفاق لخدمات نقل الشحنات',
        commercialReg: 'سجل تجاري رقم 1092/2025',
        businessType: 'وساطة ونقل بضائع وتوزيع طرود',
        fleetCount: '12 شاحنة تابعة للمكتب',
        city: 'ذمار'
      },
      documents: [
        {
          id: 'doc-899-1',
          title: 'ترخيص هيئة النقل المحدث',
          status: 'لم تتم المراجعة',
          statusKey: 'unreviewed',
          hasSides: false,
          activeSide: 'front',
          frontSvg: `<svg viewBox="0 0 320 200" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
            <rect width="320" height="200" rx="8" fill="#1E293B"/>
            <rect x="10" y="10" width="300" height="180" rx="6" fill="#0F172A" stroke="#D97706" stroke-width="1.5"/>
            <text x="160" y="45" text-anchor="middle" fill="#F8FAFC" font-size="12" font-family="Cairo" font-weight="bold">هيئة تنظيم شؤون النقل البري</text>
            <text x="30" y="85" fill="#94A3B8" font-size="10" font-family="Cairo">مكتب الوفاق — ترخيص رقم 1092</text>
            <text x="30" y="115" fill="#F59E0B" font-size="10" font-family="Cairo">بانتظار تدقيق ختم التجديد</text>
          </svg>`
        }
      ]
    },
    {
      id: 'VER-898',
      userCode: 'USR-1039',
      userName: 'رضوان هزاع الصلوي',
      category: 'مقدم خدمة',
      categoryKey: 'provider',
      userType: 'سائق',
      userTypeKey: 'driver',
      verificationType: 'وثائق المركبة',
      verificationTypeKey: 'vehicle_docs',
      status: 'معتمد',
      statusKey: 'approved',
      submittedAt: '2026/05/22 — 03:00 م',
      lastUpdate: '2026/06/01',
      phone: '+967 774 112 334',
      avatar: 'ر.ص',
      rejectionReason: '',
      extractedData: {
        driverName: 'رضوان هزاع الصلوي',
        vehicleType: 'شاحنة تبريد وتجميد (Reefer Truck)',
        plateNo: 'ص-8819-نقل',
        coolingCalibration: 'شهادة معايرة صالحة من -18°C إلى +4°C'
      },
      documents: [
        {
          id: 'doc-898-1',
          title: 'شهادة معايرة أجهزة التبريد',
          status: 'معتمدة',
          statusKey: 'approved',
          hasSides: false,
          activeSide: 'front',
          frontSvg: `<svg viewBox="0 0 320 200" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
            <rect width="320" height="200" rx="8" fill="#1E293B"/>
            <rect x="10" y="10" width="300" height="180" rx="6" fill="#0F172A" stroke="#10B981" stroke-width="1.5"/>
            <text x="160" y="50" text-anchor="middle" fill="#10B981" font-size="12" font-family="Cairo" font-weight="bold">شهادة مطابقة وتبريد صالحة</text>
            <text x="30" y="90" fill="#94A3B8" font-size="10" font-family="Cairo">المركبة: ص-8819-نقل</text>
            <text x="30" y="120" fill="#94A3B8" font-size="10" font-family="Cairo">مخصصة للأدوية والمواد الغذائية</text>
          </svg>`
        }
      ]
    }
  ];

  // --------------------------------------------------------------------------
  // 2. STATE MANAGEMENT
  // --------------------------------------------------------------------------
  const state = {
    currentView: 'queue', // 'queue' | 'detail'
    selectedRequest: null,
    currentPage: 1,
    pageSize: 8,
    searchQuery: '',
    categoryFilter: 'all',
    userTypeFilter: 'all',
    statusFilter: 'all',
    verifTypeFilter: 'all',
    isLoading: false,
    isError: false,
    // معلمات المعاينة المكبرة للوثيقة
    lightboxDoc: null,
    lightboxZoom: 1,
    lightboxRotate: 0
  };

  // --------------------------------------------------------------------------
  // 3. FILTERING & PAGINATION LOGIC
  // --------------------------------------------------------------------------
  function getFilteredRequests() {
    return verificationRequests.filter(req => {
      // 1. بحث بالنص
      if (state.searchQuery) {
        const q = state.searchQuery.toLowerCase().trim();
        const matchName = req.userName.toLowerCase().includes(q);
        const matchPhone = req.phone.toLowerCase().includes(q);
        const matchId = req.id.toLowerCase().includes(q);
        const matchUserCode = req.userCode.toLowerCase().includes(q);
        if (!matchName && !matchPhone && !matchId && !matchUserCode) {
          return false;
        }
      }

      // 2. فلتر الفئة
      if (state.categoryFilter !== 'all') {
        if (req.categoryKey !== state.categoryFilter) return false;
      }

      // 3. فلتر نوع المستخدم
      if (state.userTypeFilter !== 'all') {
        if (req.userTypeKey !== state.userTypeFilter) return false;
      }

      // 4. فلتر حالة الطلب
      if (state.statusFilter !== 'all') {
        if (req.statusKey !== state.statusFilter) return false;
      }

      // 5. فلتر نوع التحقق
      if (state.verifTypeFilter !== 'all') {
        if (req.verificationTypeKey !== state.verifTypeFilter) return false;
      }

      return true;
    });
  }

  function getPaginatedRequests(filteredList) {
    const start = (state.currentPage - 1) * state.pageSize;
    const end = start + state.pageSize;
    return filteredList.slice(start, end);
  }

  // --------------------------------------------------------------------------
  // 4. RENDERING FUNCTIONS
  // --------------------------------------------------------------------------

  /**
   * تحديث بطاقات المؤشرات الأربع السريعة
   */
  function renderMetrics() {
    const pendingEl = document.getElementById('metricVerifPending');
    const reviewingEl = document.getElementById('metricVerifReviewing');
    const approvedEl = document.getElementById('metricVerifApproved');
    const rejectedEl = document.getElementById('metricVerifRejected');
    const countBadge = document.getElementById('verifPendingCountBadge');

    const pending = 14;
    const reviewing = 3;
    const approved = 86;
    const rejected = 7;

    if (pendingEl) pendingEl.textContent = pending.toLocaleString('ar-EG');
    if (reviewingEl) reviewingEl.textContent = reviewing.toLocaleString('ar-EG');
    if (approvedEl) approvedEl.textContent = approved.toLocaleString('ar-EG');
    if (rejectedEl) rejectedEl.textContent = rejected.toLocaleString('ar-EG');
    if (countBadge) countBadge.textContent = `${pending.toLocaleString('ar-EG')} طلبًا بانتظار المراجعة`;
  }

  /**
   * توليد الشارة اللونية لحالة الطلب
   */
  function getStatusBadge(statusKey, statusText) {
    let badgeClass = 'badge-neutral';
    if (statusKey === 'pending') badgeClass = 'badge-warning';
    else if (statusKey === 'reviewing') badgeClass = 'badge-info';
    else if (statusKey === 'approved') badgeClass = 'badge-success';
    else if (statusKey === 'rejected') badgeClass = 'badge-danger';

    return `<span class="badge ${badgeClass}">${statusText}</span>`;
  }

  /**
   * توليد الشارة اللونية لحالة الوثيقة الفردية
   */
  function getDocStatusBadge(statusKey, statusText) {
    let badgeClass = 'badge-neutral';
    if (statusKey === 'unreviewed') badgeClass = 'badge-warning';
    else if (statusKey === 'reviewing') badgeClass = 'badge-info';
    else if (statusKey === 'approved') badgeClass = 'badge-success';
    else if (statusKey === 'rejected') badgeClass = 'badge-danger';

    return `<span class="badge ${badgeClass}">${statusText}</span>`;
  }

  /**
   * عرض جدول طابور التحقق الرئيسي
   */
  function renderQueueTable() {
    const tableBody = document.getElementById('verifTableBody');
    const emptyState = document.getElementById('verifEmptyState');
    const errorState = document.getElementById('verifErrorState');
    const tableCard = document.getElementById('verifTableCard');
    const footer = document.getElementById('verifTableFooter');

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

    // 2. حالة التحميل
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
            <td><div class="skeleton-box" style="height: 24px; width: 110px;"></div></td>
            <td><div class="skeleton-box" style="height: 22px; width: 85px;"></div></td>
            <td><div class="skeleton-box" style="height: 18px; width: 90px;"></div></td>
            <td><div class="skeleton-box" style="height: 18px; width: 80px;"></div></td>
            <td><div class="skeleton-box" style="height: 30px; width: 100px;"></div></td>
          </tr>
        `;
      }
      tableBody.innerHTML = skeletonHTML;
      return;
    }

    // 3. استرجاع البيانات المصفاة
    const filtered = getFilteredRequests();

    // 4. حالة الفراغ
    if (filtered.length === 0) {
      if (tableCard) tableCard.style.display = 'none';
      if (emptyState) emptyState.style.display = 'flex';
      return;
    } else {
      if (tableCard) tableCard.style.display = 'flex';
      if (emptyState) emptyState.style.display = 'none';
      if (footer) footer.style.display = 'flex';
    }

    // 5. الترقيم
    const paginated = getPaginatedRequests(filtered);

    // 6. رسم الأسطر
    let html = '';
    paginated.forEach(req => {
      const isPendingOrReviewing = req.statusKey === 'pending' || req.statusKey === 'reviewing';

      html += `
        <tr data-req-id="${req.id}">
          <!-- 1. المستخدم -->
          <td>
            <div class="user-cell">
              <div class="user-avatar">${req.avatar}</div>
              <div class="user-meta">
                <span class="user-name">${req.userName}</span>
                <span class="user-id-code">${req.userCode} • طلب #${req.id}</span>
              </div>
            </div>
          </td>

          <!-- 2. الفئة -->
          <td>
            <span class="category-badge">${req.category}</span>
          </td>

          <!-- 3. نوع المستخدم -->
          <td>
            <span class="type-badge ${req.userTypeKey}">${req.userType}</span>
          </td>

          <!-- 4. نوع التحقق -->
          <td>
            <span class="verif-type-tag">
              <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
              <span>${req.verificationType}</span>
            </span>
          </td>

          <!-- 5. حالة الطلب -->
          <td>
            ${getStatusBadge(req.statusKey, req.status)}
          </td>

          <!-- 6. تاريخ التقديم -->
          <td style="font-size: var(--font-size-xs); color: var(--text-muted); font-family: monospace;">
            ${req.submittedAt}
          </td>

          <!-- 7. آخر تحديث -->
          <td style="font-size: var(--font-size-xs); color: var(--text-muted); font-family: monospace;">
            ${req.lastUpdate}
          </td>

          <!-- 8. الإجراء -->
          <td>
            <div class="table-actions-cell">
              ${isPendingOrReviewing ? `
                <button type="button" class="btn btn-sm btn-primary btn-open-review" data-req-id="${req.id}" title="فتح ملف مراجعة الطلب">
                  <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2.2" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                  <span>مراجعة الطلب</span>
                </button>
              ` : `
                <button type="button" class="btn btn-sm btn-secondary btn-open-review" data-req-id="${req.id}" title="عرض تفاصيل الطلب والقرار">
                  <span>عرض التفاصيل</span>
                </button>
              `}
            </div>
          </td>
        </tr>
      `;
    });

    tableBody.innerHTML = html;
    renderPagination(filtered.length);
    bindQueueTableEvents();
  }

  /**
   * رسم أزرار الترقيم لطابور التحقق
   */
  function renderPagination(totalCount) {
    const paginationText = document.getElementById('verifPaginationInfo');
    const paginationControls = document.getElementById('verifPaginationControls');

    if (!paginationText || !paginationControls) return;

    const totalPages = Math.ceil(totalCount / state.pageSize) || 1;
    const startItem = (state.currentPage - 1) * state.pageSize + 1;
    const endItem = Math.min(state.currentPage * state.pageSize, totalCount);

    paginationText.textContent = `عرض ${startItem}–${endItem} من أصل ${totalCount} طلبًا`;

    let controlsHTML = '';

    controlsHTML += `
      <button type="button" class="page-btn" id="btnVerifPrevPage" ${state.currentPage === 1 ? 'disabled' : ''} title="الصفحة السابقة">
        <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="9 18 15 12 9 6"></polyline></svg>
      </button>
    `;

    for (let p = 1; p <= totalPages; p++) {
      controlsHTML += `
        <button type="button" class="page-btn ${p === state.currentPage ? 'active' : ''}" data-page-num="${p}">
          ${p}
        </button>
      `;
    }

    controlsHTML += `
      <button type="button" class="page-btn" id="btnVerifNextPage" ${state.currentPage === totalPages ? 'disabled' : ''} title="الصفحة التالية">
        <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="15 18 9 12 15 6"></polyline></svg>
      </button>
    `;

    paginationControls.innerHTML = controlsHTML;

    // ربط أحداث أزرار الترقيم
    const prevBtn = document.getElementById('btnVerifPrevPage');
    const nextBtn = document.getElementById('btnVerifNextPage');
    const pageBtns = paginationControls.querySelectorAll('[data-page-num]');

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        if (state.currentPage > 1) {
          state.currentPage--;
          renderQueueTable();
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (state.currentPage < totalPages) {
          state.currentPage++;
          renderQueueTable();
        }
      });
    }

    pageBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const p = parseInt(btn.getAttribute('data-page-num'), 10);
        if (p !== state.currentPage) {
          state.currentPage = p;
          renderQueueTable();
        }
      });
    });
  }

  // --------------------------------------------------------------------------
  // 5. DETAILED REVIEW SCREEN (شاشة ملف المراجعة الكاملة)
  // --------------------------------------------------------------------------
  function openReviewDetail(requestId) {
    const req = verificationRequests.find(r => r.id === requestId);
    if (!req) return;

    state.selectedRequest = req;

    // إذا كان الطلب بانتظار المراجعة، نحوّله تلقائياً إلى "قيد المراجعة" لمحاكاة دخول المدير
    if (req.statusKey === 'pending') {
      req.status = 'قيد المراجعة';
      req.statusKey = 'reviewing';
      window.showToast('بدء المراجعة', `تم تغيير حالة طلب التحقق #${req.id} إلى (قيد المراجعة)`, 'info');
      renderMetrics();
    }

    // إخفاء الطابور وإظهار شاشة المراجعة الكاملة
    const queueView = document.getElementById('verificationQueueView');
    const detailView = document.getElementById('verificationReviewDetailView');

    if (queueView) queueView.style.display = 'none';
    if (detailView) detailView.style.display = 'flex';

    // 1. تعبئة شريط العنوان العلوي
    document.getElementById('reviewDetailTitle').textContent = `مراجعة طلب التحقق #${req.id}`;
    document.getElementById('reviewDetailStatusBadge').innerHTML = getStatusBadge(req.statusKey, req.status);

    // 2. تعبئة بطاقة بيانات صاحب الطلب
    document.getElementById('reviewApplicantAvatar').textContent = req.avatar;
    document.getElementById('reviewApplicantName').textContent = req.userName;
    document.getElementById('reviewApplicantId').textContent = `معرّف الحساب: ${req.userCode} • طلب #${req.id}`;
    document.getElementById('reviewApplicantPhone').textContent = req.phone;
    document.getElementById('reviewApplicantCategory').textContent = req.category;
    document.getElementById('reviewApplicantType').textContent = req.userType;
    document.getElementById('reviewApplicantSubmittedAt').textContent = req.submittedAt;
    document.getElementById('reviewApplicantStatus').innerHTML = getStatusBadge(req.statusKey, req.status);

    // 3. تعبئة البيانات المستخرجة حسب نوع المستخدم
    const sectionTitle = document.getElementById('reviewExtractedSectionTitle');
    const fieldsGrid = document.getElementById('reviewExtractedFieldsGrid');

    if (req.userTypeKey === 'driver') {
      sectionTitle.textContent = 'بيانات رخصة القيادة والمركبة المسجلة';
      fieldsGrid.innerHTML = `
        <div class="extracted-field-item">
          <span class="extracted-field-label">اسم السائق في الرخصة:</span>
          <span class="extracted-field-val">${req.extractedData.driverName || '—'}</span>
        </div>
        <div class="extracted-field-item">
          <span class="extracted-field-label">رقم الرخصة والمحافظة:</span>
          <span class="extracted-field-val">${req.extractedData.licenseNo || '—'}</span>
        </div>
        <div class="extracted-field-item">
          <span class="extracted-field-label">فئة الرخصة:</span>
          <span class="extracted-field-val">${req.extractedData.licenseCategory || '—'}</span>
        </div>
        <div class="extracted-field-item">
          <span class="extracted-field-label">تاريخ سريان الرخصة:</span>
          <span class="extracted-field-val">${req.extractedData.licenseExpiry || '—'}</span>
        </div>
        <div class="extracted-field-item">
          <span class="extracted-field-label">نوع الشاحنة واللوحة:</span>
          <span class="extracted-field-val">${req.extractedData.vehicleType || '—'} (${req.extractedData.plateNo || '—'})</span>
        </div>
        <div class="extracted-field-item">
          <span class="extracted-field-label">سنة الصنع ورقم القاعدة:</span>
          <span class="extracted-field-val">${req.extractedData.modelYear || '—'}</span>
        </div>
      `;
    } else if (req.userTypeKey === 'merchant') {
      sectionTitle.textContent = 'بيانات السجل التجاري والمنشأة التجارية';
      fieldsGrid.innerHTML = `
        <div class="extracted-field-item" style="grid-column: span 2;">
          <span class="extracted-field-label">الاسم التجاري الرسمي:</span>
          <span class="extracted-field-val">${req.extractedData.businessName || '—'}</span>
        </div>
        <div class="extracted-field-item">
          <span class="extracted-field-label">رقم السجل التجاري:</span>
          <span class="extracted-field-val">${req.extractedData.commercialReg || '—'}</span>
        </div>
        <div class="extracted-field-item">
          <span class="extracted-field-label">الرقم الضريبي:</span>
          <span class="extracted-field-val">${req.extractedData.taxNumber || '—'}</span>
        </div>
        <div class="extracted-field-item" style="grid-column: span 2;">
          <span class="extracted-field-label">نوع النشاط التجاري:</span>
          <span class="extracted-field-val">${req.extractedData.businessType || '—'}</span>
        </div>
      `;
    } else if (req.userTypeKey === 'company') {
      sectionTitle.textContent = 'بيانات مكتب / شركة النقل والترخيص الرسمي';
      fieldsGrid.innerHTML = `
        <div class="extracted-field-item" style="grid-column: span 2;">
          <span class="extracted-field-label">اسم الشركة / المكتب:</span>
          <span class="extracted-field-val">${req.extractedData.companyName || '—'}</span>
        </div>
        <div class="extracted-field-item">
          <span class="extracted-field-label">السجل التجاري والضريبي:</span>
          <span class="extracted-field-val">${req.extractedData.commercialReg || '—'}</span>
        </div>
        <div class="extracted-field-item">
          <span class="extracted-field-label">المفوض الرسمي:</span>
          <span class="extracted-field-val">${req.extractedData.authorizedPerson || '—'}</span>
        </div>
        <div class="extracted-field-item">
          <span class="extracted-field-label">ترخيص هيئة النقل:</span>
          <span class="extracted-field-val">${req.extractedData.licenseNumber || '—'}</span>
        </div>
        <div class="extracted-field-item">
          <span class="extracted-field-label">الأسطول المسجل:</span>
          <span class="extracted-field-val">${req.extractedData.registeredFleet || '—'}</span>
        </div>
      `;
    } else if (req.userTypeKey === 'citizen') {
      sectionTitle.textContent = 'بيانات الهوية الوطنية للمواطن';
      fieldsGrid.innerHTML = `
        <div class="extracted-field-item">
          <span class="extracted-field-label">الاسم الرباعي:</span>
          <span class="extracted-field-val">${req.extractedData.fullName || '—'}</span>
        </div>
        <div class="extracted-field-item">
          <span class="extracted-field-label">رقم البطاقة الشخصية:</span>
          <span class="extracted-field-val">${req.extractedData.idCardNo || '—'}</span>
        </div>
        <div class="extracted-field-item">
          <span class="extracted-field-label">تاريخ الميلاد:</span>
          <span class="extracted-field-val">${req.extractedData.birthDate || '—'}</span>
        </div>
        <div class="extracted-field-item">
          <span class="extracted-field-label">المدينة والعنوان:</span>
          <span class="extracted-field-val">${req.extractedData.city || '—'}</span>
        </div>
      `;
    }

    // 4. تعبئة بطاقات الوثائق والمستندات
    renderDocumentsSection(req);

    // 5. ضبط أزرار القرار
    const decisionCard = document.getElementById('reviewDecisionCard');
    const decisionStatusNotice = document.getElementById('reviewDecisionNotice');

    if (req.statusKey === 'approved') {
      if (decisionStatusNotice) decisionStatusNotice.textContent = 'هذا الطلب معتمد رسمياً وموثق في المنظومة.';
    } else if (req.statusKey === 'rejected') {
      if (decisionStatusNotice) decisionStatusNotice.textContent = `هذا الطلب مرفوض. سبب الرفض: ${req.rejectionReason}`;
    } else {
      if (decisionStatusNotice) decisionStatusNotice.textContent = 'قم بفحص المستندات والبيانات أعلاه لاتخاذ القرار الإداري المناسب.';
    }

    // التمرير لأعلى الصفحة
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /**
   * رسم بطاقات الوثائق داخل ملف المراجعة
   */
  function renderDocumentsSection(req) {
    const docsGrid = document.getElementById('reviewDocsGrid');
    if (!docsGrid) return;

    let html = '';
    req.documents.forEach((doc, idx) => {
      const activeSvg = doc.activeSide === 'back' ? doc.backSvg : doc.frontSvg;

      html += `
        <div class="doc-card" data-doc-id="${doc.id}">
          <div class="doc-card-header">
            <span class="doc-card-title">
              <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
              <span>${doc.title}</span>
            </span>
            ${getDocStatusBadge(doc.statusKey, doc.status)}
          </div>

          ${doc.hasSides ? `
            <div class="doc-side-tabs">
              <button type="button" class="doc-side-tab ${doc.activeSide === 'front' ? 'active' : ''}" data-side="front" data-doc-id="${doc.id}">
                الوجه الأمامي
              </button>
              <button type="button" class="doc-side-tab ${doc.activeSide === 'back' ? 'active' : ''}" data-side="back" data-doc-id="${doc.id}">
                الوجه الخلفي
              </button>
            </div>
          ` : ''}

          <div class="doc-preview-area btn-enlarge-doc" data-doc-id="${doc.id}" title="انقر لتكبير وفحص الوثيقة">
            <div class="doc-preview-svg" id="docSvgWrap-${doc.id}">
              ${activeSvg}
            </div>
            <div class="doc-overlay-btn">
              <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2" fill="none"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>
              <span>تكبير وفحص</span>
            </div>
          </div>

          <div class="doc-card-footer">
            <span style="font-size: var(--font-size-2xs); color: var(--text-muted);">ملف فائق الدقة (SVG Verified)</span>
            <button type="button" class="btn btn-sm btn-outline btn-enlarge-doc" data-doc-id="${doc.id}">
              <span>عرض الوثيقة</span>
            </button>
          </div>
        </div>
      `;
    });

    docsGrid.innerHTML = html;
    bindDocEvents(req);
  }

  /**
   * ربط أحداث الوثائق (تبديل الوجهين وتكبير العرض)
   */
  function bindDocEvents(req) {
    // 1. تبديل الوجه الأمامي والخلفي
    document.querySelectorAll('.doc-side-tab').forEach(tab => {
      tab.addEventListener('click', (e) => {
        e.stopPropagation();
        const docId = tab.getAttribute('data-doc-id');
        const side = tab.getAttribute('data-side');
        const doc = req.documents.find(d => d.id === docId);
        if (doc) {
          doc.activeSide = side;
          renderDocumentsSection(req);
        }
      });
    });

    // 2. زر عرض الوثيقة والتكبير
    document.querySelectorAll('.btn-enlarge-doc').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const docId = btn.getAttribute('data-doc-id');
        const doc = req.documents.find(d => d.id === docId);
        if (doc) {
          openDocLightbox(doc);
        }
      });
    });
  }

  /**
   * فتح نافذة فحص الوثيقة المكبرة
   */
  function openDocLightbox(doc) {
    state.lightboxDoc = doc;
    state.lightboxZoom = 1;
    state.lightboxRotate = 0;

    const modal = document.getElementById('documentEnlargedModal');
    const titleEl = document.getElementById('enlargedDocTitle');
    const wrap = document.getElementById('enlargedDocWrap');

    if (!modal || !wrap) return;

    if (titleEl) titleEl.textContent = `${doc.title} — معاينة فحص الوثيقة`;
    const currentSvg = doc.activeSide === 'back' ? doc.backSvg : doc.frontSvg;
    wrap.innerHTML = currentSvg;
    updateLightboxTransform();

    window.openModal('documentEnlargedModal');
  }

  function updateLightboxTransform() {
    const wrap = document.getElementById('enlargedDocWrap');
    if (wrap) {
      wrap.style.transform = `scale(${state.lightboxZoom}) rotate(${state.lightboxRotate}deg)`;
    }
  }

  function closeReviewDetail() {
    state.selectedRequest = null;
    const queueView = document.getElementById('verificationQueueView');
    const detailView = document.getElementById('verificationReviewDetailView');

    if (queueView) queueView.style.display = 'block';
    if (detailView) detailView.style.display = 'none';

    renderQueueTable();
  }

  // --------------------------------------------------------------------------
  // 6. DECISION ACTIONS (اعتماد الطلب أو رفضه)
  // --------------------------------------------------------------------------
  function openApproveModal() {
    if (!state.selectedRequest) return;
    window.openModal('approveVerificationModal');
  }

  function confirmApproveRequest() {
    if (!state.selectedRequest) return;

    const req = state.selectedRequest;
    req.status = 'معتمد';
    req.statusKey = 'approved';
    req.lastUpdate = new Date().toISOString().split('T')[0].replace(/-/g, '/');

    // تحديث كافة الوثائق إلى معتمدة
    req.documents.forEach(d => {
      d.status = 'معتمدة';
      d.statusKey = 'approved';
    });

    window.closeModal('approveVerificationModal');
    window.showToast('التحقق والاعتماد', `تم اعتماد طلب التحقق #${req.id} بنجاح`, 'success');

    // تحديث الشاشة الحالية
    renderMetrics();
    openReviewDetail(req.id);
  }

  function openRejectModal() {
    if (!state.selectedRequest) return;
    const input = document.getElementById('rejectReasonInput');
    const errorMsg = document.getElementById('rejectReasonError');
    if (input) input.value = '';
    if (errorMsg) errorMsg.style.display = 'none';

    window.openModal('rejectVerificationModal');
  }

  function confirmRejectRequest() {
    if (!state.selectedRequest) return;

    const input = document.getElementById('rejectReasonInput');
    const errorMsg = document.getElementById('rejectReasonError');
    const reason = (input ? input.value : '').trim();

    // تحقق إلزامي: لا يُسمح بتأكيد الرفض إذا كان السبب فارغاً
    if (!reason) {
      if (errorMsg) errorMsg.style.display = 'block';
      if (input) input.focus();
      return;
    }

    const req = state.selectedRequest;
    req.status = 'مرفوض';
    req.statusKey = 'rejected';
    req.rejectionReason = reason;
    req.lastUpdate = new Date().toISOString().split('T')[0].replace(/-/g, '/');

    req.documents.forEach(d => {
      d.status = 'مرفوضة';
      d.statusKey = 'rejected';
    });

    window.closeModal('rejectVerificationModal');
    window.showToast('التحقق والاعتماد', `تم رفض طلب التحقق #${req.id} وتوثيق السبب في السجل`, 'error');

    renderMetrics();
    openReviewDetail(req.id);
  }

  // --------------------------------------------------------------------------
  // 7. EVENT BINDINGS
  // --------------------------------------------------------------------------
  function bindQueueTableEvents() {
    document.querySelectorAll('.btn-open-review').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const reqId = btn.getAttribute('data-req-id');
        openReviewDetail(reqId);
      });
    });
  }

  function initVerificationScreen() {
    // 1. زر الرجوع من شاشة المراجعة إلى الطابور
    const btnBack = document.getElementById('btnBackToVerifQueue');
    if (btnBack) {
      btnBack.addEventListener('click', closeReviewDetail);
    }

    // 2. ربط الفلاتر والبحث
    const searchInput = document.getElementById('verifSearchInput');
    const categorySelect = document.getElementById('filterVerifCategory');
    const userTypeSelect = document.getElementById('filterVerifUserType');
    const statusSelect = document.getElementById('filterVerifStatus');
    const verifTypeSelect = document.getElementById('filterVerifType');

    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value;
        state.currentPage = 1;
        renderQueueTable();
      });
    }

    if (categorySelect) {
      categorySelect.addEventListener('change', (e) => {
        state.categoryFilter = e.target.value;
        state.currentPage = 1;
        renderQueueTable();
      });
    }

    if (userTypeSelect) {
      userTypeSelect.addEventListener('change', (e) => {
        state.userTypeFilter = e.target.value;
        state.currentPage = 1;
        renderQueueTable();
      });
    }

    if (statusSelect) {
      statusSelect.addEventListener('change', (e) => {
        state.statusFilter = e.target.value;
        state.currentPage = 1;
        renderQueueTable();
      });
    }

    if (verifTypeSelect) {
      verifTypeSelect.addEventListener('change', (e) => {
        state.verifTypeFilter = e.target.value;
        state.currentPage = 1;
        renderQueueTable();
      });
    }

    // زر تصفية
    const btnApply = document.getElementById('btnApplyVerifFilter');
    if (btnApply) {
      btnApply.addEventListener('click', () => {
        state.currentPage = 1;
        renderQueueTable();
        window.showToast('التحقق والاعتماد', 'تم تطبيق معايير التصفية', 'info');
      });
    }

    // زر إعادة ضبط
    const btnReset = document.getElementById('btnResetVerifFilter');
    const btnEmptyReset = document.getElementById('btnEmptyVerifReset');
    const resetFilters = () => {
      if (searchInput) searchInput.value = '';
      if (categorySelect) categorySelect.value = 'all';
      if (userTypeSelect) userTypeSelect.value = 'all';
      if (statusSelect) statusSelect.value = 'all';
      if (verifTypeSelect) verifTypeSelect.value = 'all';

      state.searchQuery = '';
      state.categoryFilter = 'all';
      state.userTypeFilter = 'all';
      state.statusFilter = 'all';
      state.verifTypeFilter = 'all';
      state.currentPage = 1;

      renderQueueTable();
      window.showToast('التحقق والاعتماد', 'تمت إعادة ضبط الفلاتر', 'info');
    };

    if (btnReset) btnReset.addEventListener('click', resetFilters);
    if (btnEmptyReset) btnEmptyReset.addEventListener('click', resetFilters);

    // 3. أزرار اتخاذ القرار في شاشة المراجعة
    const btnApprove = document.getElementById('btnTriggerApproveReq');
    const btnReject = document.getElementById('btnTriggerRejectReq');

    if (btnApprove) btnApprove.addEventListener('click', openApproveModal);
    if (btnReject) btnReject.addEventListener('click', openRejectModal);

    // 4. أزرار تأكيد المودالات
    const btnConfirmApprove = document.getElementById('btnConfirmApproveModal');
    const btnConfirmReject = document.getElementById('btnConfirmRejectModal');

    if (btnConfirmApprove) btnConfirmApprove.addEventListener('click', confirmApproveRequest);
    if (btnConfirmReject) btnConfirmReject.addEventListener('click', confirmRejectRequest);

    // 5. أدوات تحكم تكبير وتدوير الوثيقة في الـ Lightbox
    const btnZoomIn = document.getElementById('btnDocZoomIn');
    const btnZoomOut = document.getElementById('btnDocZoomOut');
    const btnRotate = document.getElementById('btnDocRotate');
    const btnResetView = document.getElementById('btnDocResetView');

    if (btnZoomIn) {
      btnZoomIn.addEventListener('click', () => {
        state.lightboxZoom = Math.min(state.lightboxZoom + 0.25, 2.5);
        updateLightboxTransform();
      });
    }

    if (btnZoomOut) {
      btnZoomOut.addEventListener('click', () => {
        state.lightboxZoom = Math.max(state.lightboxZoom - 0.25, 0.5);
        updateLightboxTransform();
      });
    }

    if (btnRotate) {
      btnRotate.addEventListener('click', () => {
        state.lightboxRotate = (state.lightboxRotate + 90) % 360;
        updateLightboxTransform();
      });
    }

    if (btnResetView) {
      btnResetView.addEventListener('click', () => {
        state.lightboxZoom = 1;
        state.lightboxRotate = 0;
        updateLightboxTransform();
      });
    }

    // 6. محاكاة حالات التحميل والخطأ
    const btnSimLoading = document.getElementById('btnSimulateVerifLoading');
    if (btnSimLoading) {
      btnSimLoading.addEventListener('click', () => {
        state.isLoading = true;
        renderQueueTable();
        setTimeout(() => {
          state.isLoading = false;
          renderQueueTable();
        }, 1100);
      });
    }

    const btnSimError = document.getElementById('btnSimulateVerifError');
    const btnRetry = document.getElementById('btnRetryVerifError');
    if (btnSimError) {
      btnSimError.addEventListener('click', () => {
        state.isError = true;
        renderQueueTable();
      });
    }
    if (btnRetry) {
      btnRetry.addEventListener('click', () => {
        state.isError = false;
        state.isLoading = true;
        renderQueueTable();
        setTimeout(() => {
          state.isLoading = false;
          renderQueueTable();
          window.showToast('التحقق والاعتماد', 'تم استرجاع طلبات التحقق بنجاح', 'success');
        }, 700);
      });
    }

    renderMetrics();
    renderQueueTable();
  }

  // إتاحة الكائن عالمياً
  window.HamoulaVerification = {
    init: initVerificationScreen,
    render: () => {
      renderMetrics();
      renderQueueTable();
    },
    openReview: openReviewDetail,
    closeReview: closeReviewDetail
  };

  document.addEventListener('DOMContentLoaded', () => {
    initVerificationScreen();
  });

})();
