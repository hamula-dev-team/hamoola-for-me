/**
 * ==============================================================================
 * HAMOULA PLATFORM ADMIN DASHBOARD — المدفوعات (PAYMENTS)
 * Screen: مراجعة ومتابعة المدفوعات المالية المرتبطة بعمليات النقل والرحلات
 * Desktop First — RTL — Theme Aware (Light/Dark)
 * ==============================================================================
 */

(function () {
  'use strict';

  // 12 سجلاً تشغيلياً واقعياً للمدفوعات في اليمن مرتبطة بنظام WalletTransaction
  const INITIAL_PAYMENTS_DATA = [
    {
      id: 'PAY-1028',
      agreementId: 'AGR-2041',
      tripId: 'TRP-3002',
      clientName: 'مؤسسة النور للتجارة',
      clientType: 'merchant',
      providerName: 'شركة الأمان للنقل',
      providerType: 'company',
      transactionType: 'TransportPayment',
      amount: 350000,
      paymentMethod: 'محفظة إلكترونية',
      paymentProvider: 'أم فلوس',
      refNumber: 'REF-PAY-88412',
      status: 'escrow',
      date: '2026/09/20 - 10:30 ص',
      processedAt: '2026/09/20 - 10:45 ص',
      cargoType: 'بضائع تجارية وزيوت طعام',
      fromLocation: 'صنعاء (شارع تعز)',
      toLocation: 'عدن (المنصورة)',
      vehicleType: 'شاحنة كبيرة',
      escrowDetails: {
        amount: 350000,
        condition: 'يُحرر المبلغ تلقائياً لصالح شركة الأمان فور توثيق تسليم البضاعة وتوقيع المستلم في عدن.'
      },
      timeline: [
        { title: 'إنشاء العملية وحجز المبلغ', time: '2026/09/20 - 10:30 ص', desc: 'تم خصم المبلغ من محفظة أم فلوس للعميل', done: true },
        { title: 'احتجاز المبلغ بالضمان المالي (Escrow)', time: '2026/09/20 - 10:45 ص', desc: 'تم تثبيت 350,000 ريال كضمان مالي بالمنصة', done: true },
        { title: 'تنفيذ الرحلة الميدانية', time: 'جارية الآن', desc: 'الرحلة TRP-3002 في طريقها إلى عدن', active: true },
        { title: 'تسليم الحمولة وتحرير المبلغ', time: 'متوقع', desc: 'تحرير المبلغ للناقل بعد التسليم الموثق', pending: true }
      ]
    },
    {
      id: 'PAY-1029',
      agreementId: 'AGR-1024',
      tripId: 'TRP-3001',
      clientName: 'أحمد محمد الشامي',
      clientType: 'citizen',
      providerName: 'محمد علي الحاشدي',
      providerType: 'driver',
      transactionType: 'TransportPayment',
      amount: 75000,
      paymentMethod: 'رصيد المحفظة',
      paymentProvider: '— (محفظة حمولة)',
      refNumber: 'REF-PAY-88413',
      status: 'completed',
      date: '2026/09/20 - 09:00 ص',
      processedAt: '2026/09/20 - 09:15 ص',
      cargoType: 'أثاث منزلي',
      fromLocation: 'صنعاء (حي الأصبحي)',
      toLocation: 'تعز (الحوبان)',
      vehicleType: 'دينا',
      timeline: [
        { title: 'إنشاء العملية ودفع الأجرة', time: '2026/09/20 - 09:00 ص', desc: 'تم الخصم من رصيد محفظة المواطن بالمنصة', done: true },
        { title: 'احتجاز المبلغ للضمان', time: '2026/09/20 - 09:05 ص', desc: 'تم تثبيت الضمان المالي', done: true },
        { title: 'اكتمال الرحلة وتحرير المبلغ', time: '2026/09/20 - 09:15 ص', desc: 'تم تحويل مستحقات السائق وإغلاق المعاملة', done: true }
      ]
    },
    {
      id: 'PAY-1030',
      agreementId: 'AGR-2043',
      tripId: null,
      clientName: 'شركة البركة للمقاولات',
      clientType: 'merchant',
      providerName: 'مكتب الوفاق للنقل',
      providerType: 'company',
      transactionType: 'ProviderSettlement',
      amount: 280000,
      paymentMethod: 'تحويل بنكي',
      paymentProvider: 'بنك الكريمي للتمويل الأصغر',
      refNumber: 'REF-PAY-88414',
      status: 'pending',
      date: '2026/09/19 - 03:20 م',
      processedAt: null,
      cargoType: 'مواد بناء وأسمنت',
      fromLocation: 'مأرب',
      toLocation: 'صنعاء',
      vehicleType: 'قاطرة',
      timeline: [
        { title: 'طلب تسوية مستحقات الناقل', time: '2026/09/19 - 03:20 م', desc: 'تم استلام طلب تسوية مستحقات الرحلة', done: true },
        { title: 'مراجعة وتدقيق الحساب البنكي', time: 'قيد المراجعة', desc: 'بانتظار تدقيق الإدارة المالية قبل إرسال الحوالة', active: true },
        { title: 'تنفيذ التحويل البنكي والتسوية', time: 'متوقع', desc: 'إصدار إشعار التسوية النهائي', pending: true }
      ]
    },
    {
      id: 'PAY-1031',
      agreementId: 'AGR-1026',
      tripId: 'TRP-3003',
      clientName: 'شركة البركة للمقاولات',
      clientType: 'merchant',
      providerName: 'صالح عبدالله الجابري',
      providerType: 'driver',
      transactionType: 'ProviderSettlement',
      amount: 315000,
      paymentMethod: 'تحويل بنكي',
      paymentProvider: 'بنك التضامن الإسلامي',
      refNumber: 'REF-PAY-88415',
      status: 'completed',
      date: '2026/09/19 - 05:00 م',
      processedAt: '2026/09/19 - 05:30 م',
      cargoType: 'حديد تسليح وأسمنت',
      fromLocation: 'مأرب (الصناعية)',
      toLocation: 'صنعاء (الستين)',
      vehicleType: 'قاطرة',
      timeline: [
        { title: 'اكتمال الرحلة TRP-3003', time: '2026/09/19 - 04:00 م', desc: 'تم توقيع سند استلام الحمولة', done: true },
        { title: 'طلب تسوية المستحقات', time: '2026/09/19 - 04:30 م', desc: 'طلب السائق تحويل المستحقات لحسابه', done: true },
        { title: 'تنفيذ التحويل والتسوية', time: '2026/09/19 - 05:30 م', desc: 'تم تحويل 315,000 ريال لحساب السائق ببنك التضامن', done: true }
      ]
    },
    {
      id: 'PAY-1032',
      agreementId: 'AGR-1027',
      tripId: 'TRP-3004',
      clientName: 'محمد سعيد باوزير',
      clientType: 'citizen',
      providerName: 'علي حسين الزبيدي',
      providerType: 'driver',
      transactionType: 'TransportPayment',
      amount: 180000,
      paymentMethod: 'محفظة إلكترونية',
      paymentProvider: 'جيب',
      refNumber: 'REF-PAY-88416',
      status: 'escrow',
      date: '2026/09/20 - 08:00 ص',
      processedAt: '2026/09/20 - 08:15 ص',
      cargoType: 'أثاث مكتبي وأجهزة',
      fromLocation: 'عدن (المعلا)',
      toLocation: 'حضرموت (المكلا)',
      vehicleType: 'دينا',
      escrowDetails: {
        amount: 180000,
        condition: 'المبلغ محتجز حتى وصول الشاحنة للمكلا وتأكيد سلامة الأجهزة الكهربائية.'
      },
      timeline: [
        { title: 'إنشاء العملية ودفع الأجرة', time: '2026/09/20 - 08:00 ص', desc: 'تم خصم 180,000 ريال عبر محفظة جيب', done: true },
        { title: 'حجز المبلغ بالضمان المالي (Escrow)', time: '2026/09/20 - 08:15 ص', desc: 'المبلغ محتجز بحساب الضمان المالي للمنصة', done: true },
        { title: 'الرحلة الميدانية', time: 'متوقفة مؤقتاً', desc: 'تأخر في شبوة بسبب عطل ميكانيكي', active: true }
      ]
    },
    {
      id: 'PAY-1033',
      agreementId: 'AGR-1028',
      tripId: null,
      clientName: 'مجموعة الحارث التجارية',
      clientType: 'merchant',
      providerName: 'شركة القافلة للنقل',
      providerType: 'company',
      transactionType: 'TransportPayment',
      amount: 95000,
      paymentMethod: 'دفع إلكتروني',
      paymentProvider: 'ون كاش',
      refNumber: 'REF-PAY-88417',
      status: 'pending',
      date: '2026/09/20 - 11:15 ص',
      processedAt: null,
      cargoType: 'أسماك طازجة مبردة',
      fromLocation: 'الحديدة (الميناء)',
      toLocation: 'صنعاء (سوق الجملة)',
      vehicleType: 'شاحنة مبردة',
      timeline: [
        { title: 'إنشاء عملية الدفع', time: '2026/09/20 - 11:15 ص', desc: 'أرسل التاجر أمر دفع عبر بوابة ون كاش', done: true },
        { title: 'بانتظار تأكيد بوابة الدفع', time: 'قيد المعالجة', desc: 'بانتظار إشعار التأكيد البنكي لاحتجاز المبلغ في Escrow', active: true }
      ]
    },
    {
      id: 'PAY-1034',
      agreementId: 'AGR-1030',
      tripId: null,
      clientName: 'مصنع الهلال للبلاستيك',
      clientType: 'merchant',
      providerName: 'مكتب الصقر السريع للنقل',
      providerType: 'company',
      transactionType: 'TransportPayment',
      amount: 280000,
      paymentMethod: 'تحويل بنكي',
      paymentProvider: 'بنك اليمن الدولي',
      refNumber: 'REF-PAY-88418',
      status: 'cancelled',
      date: '2026/09/18 - 10:00 ص',
      processedAt: '2026/09/18 - 11:00 ص',
      cargoType: 'حبيبات بلاستيكية خام',
      fromLocation: 'الحديدة',
      toLocation: 'تعز',
      vehicleType: 'قاطرة',
      rejectReason: 'إلغاء الاتفاقية بالتراضي لتعذر توفير القاطرة المطلوبة، وتم إعادة المبلغ بالكامل لحساب العميل.',
      timeline: [
        { title: 'إنشاء أمر الدفع', time: '2026/09/18 - 10:00 ص', desc: 'تم استلام أمر التحويل البنكي', done: true },
        { title: 'إلغاء العملية واسترداد المبلغ', time: '2026/09/18 - 11:00 ص', desc: 'تم إلغاء الاتفاق وإعادة المبلغ لحساب مصنع الهلال', done: true }
      ]
    },
    {
      id: 'PAY-1035',
      agreementId: 'AGR-1031',
      tripId: null,
      clientName: 'سمير فؤاد العريقي',
      clientType: 'citizen',
      providerName: 'عمار صالح الجعدي',
      providerType: 'driver',
      transactionType: 'TransportPayment',
      amount: 65000,
      paymentMethod: 'محفظة إلكترونية',
      paymentProvider: 'موبايل موني',
      refNumber: 'REF-PAY-88419',
      status: 'rejected',
      date: '2026/09/19 - 01:30 م',
      processedAt: '2026/09/19 - 01:45 م',
      cargoType: 'أثاث منزلي',
      fromLocation: 'تعز',
      toLocation: 'إب',
      vehicleType: 'دينا',
      rejectReason: 'فشل عملية الخصم الإلكتروني من محفظة موبايل موني بسبب عدم كفاية الرصيد لدى العميل.',
      timeline: [
        { title: 'طلب دفع إلكتروني', time: '2026/09/19 - 01:30 م', desc: 'محاولة خصم 65,000 ريال', done: true },
        { title: 'فشل العملية ورفضها', time: '2026/09/19 - 01:45 م', desc: 'رفضت بوابة موبايل موني العملية لعدم كفاية الرصيد', done: true }
      ]
    },
    {
      id: 'PAY-1036',
      agreementId: 'AGR-1032',
      tripId: null,
      clientName: 'شركة سبأ للأدوية والمستلزمات',
      clientType: 'merchant',
      providerName: 'شركة المتحدون لنقل الأدوية',
      providerType: 'company',
      transactionType: 'TransportPayment',
      amount: 420000,
      paymentMethod: 'تحويل بنكي',
      paymentProvider: 'بنك الكريمي للتمويل الأصغر',
      refNumber: 'REF-PAY-88420',
      status: 'escrow',
      date: '2026/09/20 - 09:30 ص',
      processedAt: '2026/09/20 - 10:00 ص',
      cargoType: 'أدوية ومستلزمات طبية مبردة',
      fromLocation: 'صنعاء (مذابح)',
      toLocation: 'المكلا (فوه)',
      vehicleType: 'شاحنة مبردة',
      escrowDetails: {
        amount: 420000,
        condition: 'المبلغ محتجز كضمان لحين وصول الشحنة وفحص درجات الحرارة واستلام المستشفى للأدوية.'
      },
      timeline: [
        { title: 'تحويل أجرة النقل', time: '2026/09/20 - 09:30 ص', desc: 'تحويل بنكي من شركة سبأ', done: true },
        { title: 'حجز المبلغ بالضمان Escrow', time: '2026/09/20 - 10:00 ص', desc: 'تم إيداع 420,000 ريال في حساب Escrow', done: true }
      ]
    },
    {
      id: 'PAY-1037',
      agreementId: 'AGR-1034',
      tripId: null,
      clientName: 'مؤسسة الوفاء للتجارة والاستيراد',
      clientType: 'merchant',
      providerName: 'أسطول الجزيرة للنقل الثقيل',
      providerType: 'company',
      transactionType: 'ProviderSettlement',
      amount: 522000,
      paymentMethod: 'تحويل بنكي',
      paymentProvider: 'بنك اليمن والكويت',
      refNumber: 'REF-PAY-88421',
      status: 'completed',
      date: '2026/09/18 - 02:00 م',
      processedAt: '2026/09/18 - 03:15 م',
      cargoType: 'كابلات كهربائية ومحولات',
      fromLocation: 'عدن',
      toLocation: 'صنعاء',
      vehicleType: 'قاطرة',
      timeline: [
        { title: 'إتمام نقل الحمولة بنجاح', time: '2026/09/18 - 01:00 م', desc: 'توقيع محضر الاستلام الرسمي', done: true },
        { title: 'تنفيذ التسوية البنكية', time: '2026/09/18 - 03:15 م', desc: 'تم تحويل 522,000 ريال لأسطول الجزيرة', done: true }
      ]
    },
    {
      id: 'PAY-1038',
      agreementId: 'AGR-1025',
      tripId: null,
      clientName: 'مؤسسة النور للتجارة',
      clientType: 'merchant',
      providerName: 'شركة الأمان للنقل',
      providerType: 'company',
      transactionType: 'TransportPayment',
      amount: 350000,
      paymentMethod: 'رصيد المحفظة',
      paymentProvider: '— (محفظة حمولة)',
      refNumber: 'REF-PAY-88422',
      status: 'pending',
      date: '2026/09/20 - 12:00 م',
      processedAt: null,
      cargoType: 'بضائع تجارية ومواد غذائية',
      fromLocation: 'صنعاء (شارع تعز)',
      toLocation: 'عدن (المنصورة)',
      vehicleType: 'شاحنة كبيرة',
      timeline: [
        { title: 'إنشاء عملية الدفع', time: '2026/09/20 - 12:00 م', desc: 'طلب دفع من رصيد محفظة النور', done: true },
        { title: 'بانتظار تأكيد الاتفاقية', time: 'الآن', desc: 'بانتظار تأكيد شركة الأمان للاتفاقية لحجز المبلغ في Escrow', active: true }
      ]
    },
    {
      id: 'PAY-1039',
      agreementId: 'AGR-1035',
      tripId: null,
      clientName: 'عادل محمد القدسي',
      clientType: 'citizen',
      providerName: 'ماجد ناصر الوادعي',
      providerType: 'driver',
      transactionType: 'TransportPayment',
      amount: 85000,
      paymentMethod: 'محفظة إلكترونية',
      paymentProvider: 'كاش',
      refNumber: 'REF-PAY-88423',
      status: 'cancelled',
      date: '2026/09/17 - 04:00 م',
      processedAt: '2026/09/17 - 06:00 م',
      cargoType: 'أدوات ومعدات ورشة',
      fromLocation: 'صنعاء',
      toLocation: 'عمران',
      vehicleType: 'دينا',
      rejectReason: 'إلغاء الاتفاقية لعدم إمكانية وصول الشاحنة للموقع النهائي واسترجاع المبلغ للعميل.',
      timeline: [
        { title: 'دفع مبدئي', time: '2026/09/17 - 04:00 م', desc: 'حجز 85,000 ريال', done: true },
        { title: 'إلغاء العملية واسترجاع المبلغ', time: '2026/09/17 - 06:00 م', desc: 'تم الإلغاء لتعذر وصول الشاحنة', done: true }
      ]
    }
  ];

  // ─── State ───────────────────────────────
  let paymentsData = INITIAL_PAYMENTS_DATA.slice();
  let filteredData = paymentsData.slice();
  let selectedPayment = null;
  let activeStatusTab = 'all';

  // ─── Formatters & Badges ──────────────────
  function formatPrice(num) {
    if (num == null) return '—';
    return Number(num).toLocaleString('ar-YE') + ' ريال';
  }

  function getUserTypeLabel(type) {
    switch (type) {
      case 'citizen': return 'مواطن';
      case 'merchant': return 'تاجر';
      case 'driver': return 'سائق';
      case 'company': return 'مكتب/شركة نقل';
      default: return type;
    }
  }

  function getTransactionTypeBadge(type) {
    if (type === 'TransportPayment') {
      return '<span class="pay-type-badge transport"><svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2" fill="none" style="display:inline; margin-left:3px;"><rect x="1" y="3" width="15" height="13" rx="2"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg> دفع أجرة نقل</span>';
    }
    return '<span class="pay-type-badge settlement"><svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2" fill="none" style="display:inline; margin-left:3px;"><polyline points="20 6 9 17 4 12"/></svg> تسوية مقدم خدمة</span>';
  }

  function getStatusBadge(status) {
    switch (status) {
      case 'escrow':
        return '<span class="pay-status-badge escrow"><svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg> محتجزة Escrow</span>';
      case 'pending':
        return '<span class="pay-status-badge pending"><svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> معلقة</span>';
      case 'completed':
        return '<span class="pay-status-badge completed"><svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="20 6 9 17 4 12"/></svg> مكتملة</span>';
      case 'rejected':
        return '<span class="pay-status-badge rejected"><svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg> مرفوضة</span>';
      case 'cancelled':
        return '<span class="pay-status-badge cancelled"><svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg> ملغاة</span>';
      default:
        return `<span class="pay-status-badge">${status}</span>`;
    }
  }

  // ─── Render Functions ─────────────────────
  function updateKPIs() {
    const total = paymentsData.length;
    const pending = paymentsData.filter(p => p.status === 'pending').length;
    const escrow = paymentsData.filter(p => p.status === 'escrow').length;
    const completed = paymentsData.filter(p => p.status === 'completed').length;
    const rejected = paymentsData.filter(p => p.status === 'rejected' || p.status === 'cancelled').length;

    const elTotal = document.getElementById('kpiPayTotal');
    const elPending = document.getElementById('kpiPayPending');
    const elEscrow = document.getElementById('kpiPayEscrow');
    const elCompleted = document.getElementById('kpiPayCompleted');
    const elRejected = document.getElementById('kpiPayRejected');
    const elHeaderBadge = document.getElementById('paymentsHeaderBadge');

    if (elTotal) elTotal.textContent = total;
    if (elPending) elPending.textContent = pending;
    if (elEscrow) elEscrow.textContent = escrow;
    if (elCompleted) elCompleted.textContent = completed;
    if (elRejected) elRejected.textContent = rejected;
    if (elHeaderBadge) elHeaderBadge.textContent = `${total} عملية إجمالاً`;
  }

  function renderTable() {
    const tbody = document.getElementById('paymentsTableBody');
    const countEl = document.getElementById('paymentsResultsCount');
    const emptyState = document.getElementById('paymentsEmptyState');
    const tableContainer = document.getElementById('paymentsTableContainer');

    if (!tbody) return;

    if (countEl) {
      countEl.textContent = `عرض ${filteredData.length} من أصل ${paymentsData.length} عملية`;
    }

    if (filteredData.length === 0) {
      if (tableContainer) tableContainer.style.display = 'none';
      if (emptyState) emptyState.style.display = 'block';
      tbody.innerHTML = '';
      return;
    }

    if (tableContainer) tableContainer.style.display = 'block';
    if (emptyState) emptyState.style.display = 'none';

    tbody.innerHTML = filteredData.map(item => {
      // Actions depending on status
      let actionButtons = '';
      if (item.status === 'pending') {
        actionButtons = `
          <button type="button" class="btn btn-secondary btn-sm" onclick="window.HamoulaPayments.openDetails('${item.id}')" title="عرض التفاصيل">
            <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            <span>عرض التفاصيل</span>
          </button>
          <button type="button" class="btn btn-primary btn-sm" onclick="window.HamoulaPayments.openReviewModal('${item.id}')" title="مراجعة العملية">
            <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
            <span>مراجعة العملية</span>
          </button>
        `;
      } else if (item.status === 'escrow') {
        actionButtons = `
          <button type="button" class="btn btn-secondary btn-sm" onclick="window.HamoulaPayments.openDetails('${item.id}')" title="عرض التفاصيل">
            <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            <span>عرض التفاصيل</span>
          </button>
          <button type="button" class="btn-trip-view" style="padding:4px 9px; font-size:11.5px;" onclick="window.HamoulaPayments.viewAgreement('${item.agreementId}')" title="عرض الاتفاقية">
            <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/></svg>
            <span>عرض الاتفاقية</span>
          </button>
        `;
      } else if (item.status === 'completed') {
        actionButtons = `
          <button type="button" class="btn btn-secondary btn-sm" onclick="window.HamoulaPayments.openDetails('${item.id}')" title="عرض التفاصيل">
            <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            <span>عرض التفاصيل</span>
          </button>
          <button type="button" class="btn-trip-view" style="padding:4px 9px; font-size:11.5px;" onclick="window.HamoulaPayments.openDetails('${item.id}')" title="عرض المعاملة">
            <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
            <span>عرض المعاملة</span>
          </button>
        `;
      } else {
        // Rejected or Cancelled
        actionButtons = `
          <button type="button" class="btn btn-secondary btn-sm" onclick="window.HamoulaPayments.openDetails('${item.id}')" title="عرض التفاصيل">
            <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            <span>عرض التفاصيل</span>
          </button>
          <button type="button" class="btn-rcg-reject" style="padding:3px 8px; font-size:11.5px;" onclick="window.HamoulaPayments.openReasonModal('${item.id}')" title="عرض سبب الرفض">
            <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <span>سبب الرفض</span>
          </button>
        `;
      }

      return `
        <tr data-id="${item.id}">
          <td>
            <span class="pay-id-badge">${item.id}</span>
          </td>
          <td>
            <a href="#agreements" class="pay-agr-link" onclick="window.HamoulaPayments.viewAgreement('${item.agreementId}'); return false;" title="عرض الاتفاقية">${item.agreementId}</a>
          </td>
          <td>
            <div class="party-cell">
              <span class="party-name">${item.clientName}</span>
              <span class="party-tag ${item.clientType}">${getUserTypeLabel(item.clientType)}</span>
            </div>
          </td>
          <td>
            <div class="party-cell">
              <span class="party-name">${item.providerName}</span>
              <span class="party-tag ${item.providerType}">${getUserTypeLabel(item.providerType)}</span>
            </div>
          </td>
          <td>
            ${getTransactionTypeBadge(item.transactionType)}
          </td>
          <td>
            <div class="pay-amount">${formatPrice(item.amount)}</div>
          </td>
          <td>
            <span style="font-size:12.5px; color:var(--text-secondary);">${item.paymentMethod}</span>
          </td>
          <td>
            <span class="pay-provider-tag">${item.paymentProvider}</span>
          </td>
          <td>
            ${getStatusBadge(item.status)}
          </td>
          <td style="font-size: 12px; color: var(--text-muted); white-space: nowrap;">
            ${item.date}
          </td>
          <td>
            <div class="pay-actions-cell">
              ${actionButtons}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  // ─── Filter & Search Logic ────────────────
  function applyFilters() {
    const searchVal = (document.getElementById('paySearchInput')?.value || '').trim().toLowerCase();
    const statusVal = document.getElementById('payStatusFilter')?.value || 'all';
    const typeVal = document.getElementById('payTypeFilter')?.value || 'all';
    const userTypeVal = document.getElementById('payUserTypeFilter')?.value || 'all';
    const methodVal = document.getElementById('payMethodFilter')?.value || 'all';

    filteredData = paymentsData.filter(item => {
      // 1. Status Filter
      if (activeStatusTab !== 'all') {
        if (activeStatusTab === 'rejected') {
          if (item.status !== 'rejected' && item.status !== 'cancelled') return false;
        } else if (item.status !== activeStatusTab) {
          return false;
        }
      }
      if (statusVal !== 'all') {
        if (statusVal === 'rejected_cancelled') {
          if (item.status !== 'rejected' && item.status !== 'cancelled') return false;
        } else if (item.status !== statusVal) {
          return false;
        }
      }

      // 2. Transaction Type Filter
      if (typeVal !== 'all' && item.transactionType !== typeVal) return false;

      // 3. User Type Filter
      if (userTypeVal !== 'all' && item.clientType !== userTypeVal && item.providerType !== userTypeVal) return false;

      // 4. Payment Method Filter
      if (methodVal !== 'all' && item.paymentMethod !== methodVal) return false;

      // 5. Search query
      if (searchVal) {
        const matchId = item.id.toLowerCase().includes(searchVal);
        const matchAgr = item.agreementId.toLowerCase().includes(searchVal);
        const matchClient = item.clientName.toLowerCase().includes(searchVal);
        const matchProvider = item.providerName.toLowerCase().includes(searchVal);
        const matchRef = (item.refNumber || '').toLowerCase().includes(searchVal);
        if (!matchId && !matchAgr && !matchClient && !matchProvider && !matchRef) {
          return false;
        }
      }

      return true;
    });

    renderTable();
  }

  function resetFilters() {
    const searchInput = document.getElementById('paySearchInput');
    const statusFilter = document.getElementById('payStatusFilter');
    const typeFilter = document.getElementById('payTypeFilter');
    const userTypeFilter = document.getElementById('payUserTypeFilter');
    const methodFilter = document.getElementById('payMethodFilter');

    if (searchInput) searchInput.value = '';
    if (statusFilter) statusFilter.value = 'all';
    if (typeFilter) typeFilter.value = 'all';
    if (userTypeFilter) userTypeFilter.value = 'all';
    if (methodFilter) methodFilter.value = 'all';

    activeStatusTab = 'all';
    document.querySelectorAll('.payments-chip').forEach(chip => {
      chip.classList.toggle('active', chip.dataset.status === 'all');
    });

    filteredData = paymentsData.slice();
    renderTable();
  }

  // ─── Modal Logic: Details Modal ───────────
  function openDetails(id) {
    const item = paymentsData.find(p => p.id === id);
    if (!item) return;
    selectedPayment = item;

    document.getElementById('pdmTitle').textContent = `تفاصيل العملية المالية #${item.id}`;

    // Banner & Status
    const banner = document.getElementById('pdmBanner');
    if (banner) {
      banner.className = `pay-modal-banner ${item.status}`;
      if (item.status === 'escrow') {
        banner.innerHTML = `
          <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
          <div><strong>المبلغ محتجز للضمان المالي (Escrow):</strong> تم الاحتفاظ بالمبلغ كضمان مالي مرتبط بالاتفاقية #${item.agreementId} إلى حين استكمال شروط تحرير المبلغ وإتمام الرحلة.</div>
        `;
      } else if (item.status === 'completed') {
        banner.innerHTML = `
          <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="20 6 9 17 4 12"/></svg>
          <div><strong>تم تنفيذ العملية بنجاح:</strong> ${item.transactionType === 'ProviderSettlement' ? 'تمت تسوية مستحقات مقدم الخدمة بالكامل.' : 'تم تأكيد دفع أجرة النقل وتحويل المستحقات.'}</div>
        `;
      } else if (item.status === 'pending') {
        banner.innerHTML = `
          <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          <div><strong>العملية المالية معلقة:</strong> بانتظار استكمال إجراءات التحقق أو توثيق تأكيد الاتفاقية من الأطراف.</div>
        `;
      } else {
        banner.innerHTML = `
          <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
          <div><strong>العملية ${item.status === 'rejected' ? 'مرفوضة' : 'ملغاة'}:</strong> ${item.rejectReason || 'تم إلغاء المعاملة'}</div>
        `;
      }
    }

    // Escrow Highlight Box
    const escrowCard = document.getElementById('pdmEscrowCard');
    if (escrowCard) {
      if (item.status === 'escrow') {
        escrowCard.style.display = 'flex';
        document.getElementById('pdmEscrowAmount').textContent = formatPrice(item.amount);
        document.getElementById('pdmEscrowText').textContent = item.escrowDetails?.condition || 'تم الاحتفاظ بالمبلغ كضمان مالي مرتبط بالاتفاقية إلى حين استكمال شروط تحرير المبلغ.';
      } else {
        escrowCard.style.display = 'none';
      }
    }

    // Completed Highlight Box
    const completedCard = document.getElementById('pdmCompletedCard');
    if (completedCard) {
      if (item.status === 'completed') {
        completedCard.style.display = 'flex';
        document.getElementById('pdmCompletedText').textContent = item.transactionType === 'ProviderSettlement' ? 'تمت تسوية مستحقات مقدم الخدمة بالكامل' : 'تم استلام وتوثيق أجرة النقل بنجاح';
        document.getElementById('pdmCompletedRef').textContent = item.refNumber;
      } else {
        completedCard.style.display = 'none';
      }
    }

    // Operation info
    document.getElementById('pdmId').textContent = item.id;
    document.getElementById('pdmAgrId').textContent = item.agreementId;
    document.getElementById('pdmType').innerHTML = getTransactionTypeBadge(item.transactionType);
    document.getElementById('pdmAmount').textContent = formatPrice(item.amount);
    document.getElementById('pdmStatus').innerHTML = getStatusBadge(item.status);
    document.getElementById('pdmCreatedAt').textContent = item.date;
    document.getElementById('pdmProcessedAt').textContent = item.processedAt || 'قيد الانتظار';

    // Client & Provider
    document.getElementById('pdmClientName').textContent = item.clientName;
    document.getElementById('pdmClientType').textContent = getUserTypeLabel(item.clientType);
    document.getElementById('pdmClientTypeTag').className = `party-tag ${item.clientType}`;

    document.getElementById('pdmProviderName').textContent = item.providerName;
    document.getElementById('pdmProviderType').textContent = getUserTypeLabel(item.providerType);
    document.getElementById('pdmProviderTypeTag').className = `party-tag ${item.providerType}`;

    // Payment details
    document.getElementById('pdmMethod').textContent = item.paymentMethod;
    document.getElementById('pdmProvider').textContent = item.paymentProvider;
    document.getElementById('pdmRef').textContent = item.refNumber;

    // Transport details
    document.getElementById('pdmFrom').textContent = item.fromLocation;
    document.getElementById('pdmTo').textContent = item.toLocation;
    document.getElementById('pdmVehicle').textContent = item.vehicleType;
    document.getElementById('pdmTrip').textContent = item.tripId ? `#${item.tripId}` : 'لم تُنشأ رحلة بعد';

    // Timeline
    const timelineContainer = document.getElementById('pdmTimeline');
    if (timelineContainer && item.timeline) {
      timelineContainer.innerHTML = item.timeline.map(step => `
        <div class="pay-timeline-step">
          <div class="pay-timeline-header">
            <span class="pay-timeline-title">${step.title}</span>
            <span class="pay-timeline-time">${step.time}</span>
          </div>
          <div class="pay-timeline-desc">${step.desc}</div>
        </div>
      `).join('');
    }

    // Footer actions
    const footer = document.getElementById('pdmFooterActions');
    if (footer) {
      let extraButtons = '';
      if (item.agreementId) {
        extraButtons += `
          <button type="button" class="btn btn-secondary" onclick="window.HamoulaPayments.closeModal('paymentDetailsModal'); window.HamoulaPayments.viewAgreement('${item.agreementId}')">
            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/></svg>
            <span>عرض الاتفاقية (${item.agreementId})</span>
          </button>
        `;
      }
      if (item.tripId) {
        extraButtons += `
          <button type="button" class="btn-trip-view" style="padding:7px 14px; font-size:13px;" onclick="window.HamoulaPayments.closeModal('paymentDetailsModal'); window.HamoulaPayments.viewTrip('${item.tripId}')">
            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            <span>عرض الرحلة (${item.tripId})</span>
          </button>
        `;
      }

      footer.innerHTML = `
        <button type="button" class="btn btn-secondary" data-dismiss-modal="paymentDetailsModal">إغلاق</button>
        ${extraButtons}
      `;
    }

    const modal = document.getElementById('paymentDetailsModal');
    if (modal) modal.style.display = 'flex';
  }

  // ─── Modal Logic: Review Modal (For Pending) ─
  function openReviewModal(id) {
    const item = paymentsData.find(p => p.id === id);
    if (!item) return;
    selectedPayment = item;

    document.getElementById('rpmId').textContent = item.id;
    document.getElementById('rpmAgr').textContent = item.agreementId;
    document.getElementById('rpmAmount').textContent = formatPrice(item.amount);
    document.getElementById('rpmClient').textContent = item.clientName;
    document.getElementById('rpmProvider').textContent = item.providerName;
    document.getElementById('rpmMethod').textContent = `${item.paymentMethod} (${item.paymentProvider})`;

    const modal = document.getElementById('reviewPaymentModal');
    if (modal) modal.style.display = 'flex';
  }

  function confirmHoldEscrow() {
    if (!selectedPayment) return;

    selectedPayment.status = 'escrow';
    selectedPayment.processedAt = '2026/09/20 - ' + new Date().toLocaleTimeString('ar-YE', { hour: '2-digit', minute: '2-digit' });
    selectedPayment.escrowDetails = {
      amount: selectedPayment.amount,
      condition: 'تم احتجاز المبلغ كضمان مالي بالمنصة حتى استكمال النقل وتأكيد الاستلام.'
    };

    closeModal('reviewPaymentModal');
    updateKPIs();
    renderTable();

    if (window.showToast) {
      window.showToast('احتجاز الضمان المالي', `تم احتجاز مبلغ ${formatPrice(selectedPayment.amount)} كضمان مالي Escrow بنجاح`, 'success');
    }
  }

  function confirmCompletePayment() {
    if (!selectedPayment) return;

    selectedPayment.status = 'completed';
    selectedPayment.processedAt = '2026/09/20 - ' + new Date().toLocaleTimeString('ar-YE', { hour: '2-digit', minute: '2-digit' });

    closeModal('reviewPaymentModal');
    updateKPIs();
    renderTable();

    if (window.showToast) {
      window.showToast('اكتمال العملية', `تم تأكيد واكتمال المعاملة المالية #${selectedPayment.id} بنجاح`, 'success');
    }
  }

  // ─── Modal Logic: Reason Modal ────────────
  function openReasonModal(id) {
    const item = paymentsData.find(p => p.id === id);
    if (!item) return;

    document.getElementById('rrmTitle').textContent = item.status === 'rejected' ? 'سبب رفض العملية المالية' : 'سبب إلغاء العملية المالية';
    document.getElementById('rrmId').textContent = item.id;
    document.getElementById('rrmReason').textContent = item.rejectReason || 'تم الإلغاء بطلب من الأطراف أو لتعذر استكمال متطلبات النقل.';
    document.getElementById('rrmDate').textContent = item.processedAt || item.date;

    const modal = document.getElementById('rejectReasonModal');
    if (modal) modal.style.display = 'flex';
  }

  // ─── Navigation Triggers ──────────────────
  function viewAgreement(agrId) {
    if (window.HamoulaNav) {
      window.HamoulaNav.navigateTo('agreements');
      if (window.showToast) {
        window.showToast('سجل الاتفاقات', `جاري عرض تفاصيل الاتفاقية #${agrId}`, 'info');
      }
    } else {
      window.location.hash = '#agreements';
    }
  }

  function viewTrip(tripId) {
    if (window.HamoulaNav) {
      window.HamoulaNav.navigateTo('trips-monitor');
      if (window.showToast) {
        window.showToast('شاشة الرحلات', `جاري عرض تفاصيل الرحلة #${tripId}`, 'info');
      }
    } else {
      window.location.hash = '#trips-monitor';
    }
  }

  // ─── Modal Logic: Export Modal ────────────
  function openExportModal() {
    const modal = document.getElementById('exportPaymentsModal');
    if (modal) modal.style.display = 'flex';
  }

  function confirmExport() {
    const scope = document.querySelector('input[name="payExportScope"]:checked')?.value || 'all';
    closeModal('exportPaymentsModal');

    let count = paymentsData.length;
    let scopeText = 'جميع المدفوعات';
    if (scope === 'escrow') {
      count = paymentsData.filter(p => p.status === 'escrow').length;
      scopeText = 'المدفوعات المحتجزة (Escrow)';
    } else if (scope === 'completed') {
      count = paymentsData.filter(p => p.status === 'completed').length;
      scopeText = 'المدفوعات المكتملة';
    } else if (scope === 'settlement') {
      count = paymentsData.filter(p => p.transactionType === 'ProviderSettlement').length;
      scopeText = 'تسويات مقدمي الخدمة';
    } else if (scope === 'pending') {
      count = paymentsData.filter(p => p.status === 'pending').length;
      scopeText = 'العمليات المعلقة';
    }

    if (window.showToast) {
      window.showToast('تم تجهيز تقرير المدفوعات', `تم تصدير تقرير (${scopeText}) بعدد ${count} عملية بصيغة Excel بنجاح`, 'success');
    }
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.style.display = 'none';
  }

  // ─── Refresh Data ─────────────────────────
  function refreshData() {
    const btn = document.getElementById('btnRefreshPayments');
    const lastUpdated = document.getElementById('payLastUpdated');

    if (btn) {
      btn.disabled = true;
      const orig = btn.innerHTML;
      btn.innerHTML = `
        <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none" style="animation: spin 0.8s linear infinite;"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
        <span>جاري التحديث...</span>
      `;

      setTimeout(() => {
        btn.disabled = false;
        btn.innerHTML = orig;
        if (lastUpdated) lastUpdated.textContent = 'آخر تحديث: منذ لحظات';
        updateKPIs();
        applyFilters();
        if (window.showToast) {
          window.showToast('تم تحديث المدفوعات بنجاح', 'تمت مطابقة حركات الضمان المالي Escrow وتسويات العمليات بنجاح', 'success');
        }
      }, 600);
    }
  }

  // ─── Event Bindings ───────────────────────
  function initEvents() {
    const searchInput = document.getElementById('paySearchInput');
    if (searchInput) searchInput.addEventListener('input', applyFilters);

    const statusFilter = document.getElementById('payStatusFilter');
    if (statusFilter) statusFilter.addEventListener('change', applyFilters);

    const typeFilter = document.getElementById('payTypeFilter');
    if (typeFilter) typeFilter.addEventListener('change', applyFilters);

    const userTypeFilter = document.getElementById('payUserTypeFilter');
    if (userTypeFilter) userTypeFilter.addEventListener('change', applyFilters);

    const methodFilter = document.getElementById('payMethodFilter');
    if (methodFilter) methodFilter.addEventListener('change', applyFilters);

    const btnApply = document.getElementById('btnApplyPayFilter');
    if (btnApply) btnApply.addEventListener('click', applyFilters);

    const btnReset = document.getElementById('btnResetPayFilter');
    if (btnReset) btnReset.addEventListener('click', resetFilters);

    const btnEmptyReset = document.getElementById('btnEmptyResetPayFilter');
    if (btnEmptyReset) btnEmptyReset.addEventListener('click', resetFilters);

    // Quick chips
    document.querySelectorAll('.payments-chip').forEach(chip => {
      chip.addEventListener('click', function () {
        document.querySelectorAll('.payments-chip').forEach(c => c.classList.remove('active'));
        this.classList.add('active');
        activeStatusTab = this.dataset.status;
        applyFilters();
      });
    });

    // Refresh & Export
    const btnRefresh = document.getElementById('btnRefreshPayments');
    if (btnRefresh) btnRefresh.addEventListener('click', refreshData);

    const btnExport = document.getElementById('btnExportPaymentsReport');
    if (btnExport) btnExport.addEventListener('click', openExportModal);

    const btnConfirmExport = document.getElementById('btnConfirmExportPayments');
    if (btnConfirmExport) btnConfirmExport.addEventListener('click', confirmExport);

    const btnHoldEscrow = document.getElementById('btnConfirmHoldEscrow');
    if (btnHoldEscrow) btnHoldEscrow.addEventListener('click', confirmHoldEscrow);

    const btnCompletePay = document.getElementById('btnConfirmCompletePayment');
    if (btnCompletePay) btnCompletePay.addEventListener('click', confirmCompletePayment);

    // Modal close triggers
    document.querySelectorAll('[data-dismiss-modal]').forEach(el => {
      el.addEventListener('click', function () {
        const modalId = this.getAttribute('data-dismiss-modal');
        closeModal(modalId);
      });
    });

    // Close on backdrop click
    ['paymentDetailsModal', 'reviewPaymentModal', 'rejectReasonModal', 'exportPaymentsModal'].forEach(id => {
      const modal = document.getElementById(id);
      if (modal) {
        modal.addEventListener('click', function (e) {
          if (e.target === this) closeModal(id);
        });
      }
    });
  }

  // ─── Public API ───────────────────────────
  window.HamoulaPayments = {
    render: function () {
      updateKPIs();
      applyFilters();
    },
    openDetails: openDetails,
    openReviewModal: openReviewModal,
    openReasonModal: openReasonModal,
    viewAgreement: viewAgreement,
    viewTrip: viewTrip,
    closeModal: closeModal,
    refresh: refreshData
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initEvents();
      updateKPIs();
      applyFilters();
    });
  } else {
    initEvents();
    updateKPIs();
    applyFilters();
  }
})();
