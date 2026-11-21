/**
 * ==============================================================================
 * HAMOULA PLATFORM ADMIN DASHBOARD — عمليات الشحن (RECHARGE OPERATIONS)
 * Screen: مراجعة وإدارة طلبات شحن أرصدة المحافظ والتحقق من الإيداعات
 * Desktop First — RTL — Theme Aware (Light/Dark)
 * ==============================================================================
 */

(function () {
  'use strict';

  // 10 سجلات تجريبية واقعية لطلبات شحن محافظ المستخدمين في اليمن
  const INITIAL_RECHARGE_DATA = [
    {
      id: 'RCG-1024',
      userName: 'أحمد محمد الشامي',
      userType: 'citizen',
      userId: 'USR-7721',
      userPhone: '771234567',
      walletId: 'WLT-7721',
      walletName: 'محفظة المستخدم الشخصية',
      currentBalance: 25000,
      amount: 75000,
      paymentMethod: 'تحويل بنكي',
      paymentProvider: 'بنك الكريمي للتمويل الأصغر',
      refNumber: 'REF-884521',
      senderName: 'أحمد محمد الشامي',
      date: '2026/09/20 - 10:15 ص',
      status: 'pending',
      reviewedBy: null,
      reviewedAt: null,
      rejectReason: null,
      txnId: null
    },
    {
      id: 'RCG-1025',
      userName: 'مؤسسة النور للتجارة',
      userType: 'merchant',
      userId: 'USR-9932',
      userPhone: '772345678',
      walletId: 'WLT-9932',
      walletName: 'محفظة الشركة التجارية',
      currentBalance: 850000,
      amount: 350000,
      paymentMethod: 'إيداع نقدي',
      paymentProvider: 'فرع شارع تعز - بنك التضامن',
      refNumber: 'REF-884522',
      senderName: 'مؤسسة النور للتجارة',
      date: '2026/09/20 - 09:30 ص',
      status: 'approved',
      reviewedBy: 'مدير المنصة',
      reviewedAt: '2026/09/20 - 10:00 ص',
      rejectReason: null,
      txnId: 'TXN-9021'
    },
    {
      id: 'RCG-1026',
      userName: 'محمد علي الحاشدي',
      userType: 'driver',
      userId: 'USR-3312',
      userPhone: '777890123',
      walletId: 'WLT-3312',
      walletName: 'محفظة السائق',
      currentBalance: 15000,
      amount: 50000,
      paymentMethod: 'دفع إلكتروني',
      paymentProvider: 'محفظة جيب الإلكترونية',
      refNumber: 'REF-884523',
      senderName: 'محمد علي الحاشدي',
      date: '2026/09/19 - 04:20 م',
      status: 'rejected',
      reviewedBy: 'مدير المنصة',
      reviewedAt: '2026/09/19 - 05:00 م',
      rejectReason: 'تعذر التحقق من إشعار الدفع الإلكتروني ولم يصل إشعار بنكي بالرقم المرجعي',
      txnId: null
    },
    {
      id: 'RCG-1027',
      userName: 'شركة البركة للمقاولات',
      userType: 'merchant',
      userId: 'USR-8841',
      userPhone: '773456789',
      walletId: 'WLT-8841',
      walletName: 'محفظة الشركة التجارية',
      currentBalance: 1200000,
      amount: 500000,
      paymentMethod: 'تحويل بنكي',
      paymentProvider: 'بنك التضامن الإسلامي',
      refNumber: 'REF-884524',
      senderName: 'شركة البركة للمقاولات',
      date: '2026/09/20 - 11:45 ص',
      status: 'pending',
      reviewedBy: null,
      reviewedAt: null,
      rejectReason: null,
      txnId: null
    },
    {
      id: 'RCG-1028',
      userName: 'صالح عبدالله الجابري',
      userType: 'driver',
      userId: 'USR-4421',
      userPhone: '733556677',
      walletId: 'WLT-4421',
      walletName: 'محفظة السائق',
      currentBalance: 35000,
      amount: 80000,
      paymentMethod: 'دفع إلكتروني',
      paymentProvider: 'محفظة ون كاش',
      refNumber: 'REF-884525',
      senderName: 'صالح عبدالله الجابري',
      date: '2026/09/20 - 12:30 م',
      status: 'pending',
      reviewedBy: null,
      reviewedAt: null,
      rejectReason: null,
      txnId: null
    },
    {
      id: 'RCG-1029',
      userName: 'شركة القافلة لخدمات النقل',
      userType: 'company',
      userId: 'USR-5510',
      userPhone: '712345678',
      walletId: 'WLT-5510',
      walletName: 'محفظة مكتب النقل',
      currentBalance: 2400000,
      amount: 600000,
      paymentMethod: 'تحويل بنكي',
      paymentProvider: 'بنك اليمن الدولي',
      refNumber: 'REF-884526',
      senderName: 'شركة القافلة لخدمات النقل',
      date: '2026/09/19 - 02:00 م',
      status: 'approved',
      reviewedBy: 'مدير المنصة',
      reviewedAt: '2026/09/19 - 02:45 م',
      rejectReason: null,
      txnId: 'TXN-9022'
    },
    {
      id: 'RCG-1030',
      userName: 'سمير فؤاد العريقي',
      userType: 'citizen',
      userId: 'USR-6623',
      userPhone: '778901235',
      walletId: 'WLT-6623',
      walletName: 'محفظة المستخدم الشخصية',
      currentBalance: 10000,
      amount: 40000,
      paymentMethod: 'إيداع نقدي',
      paymentProvider: 'صرافة النجم للحوالات',
      refNumber: 'REF-884527',
      senderName: 'سمير فؤاد العريقي',
      date: '2026/09/19 - 11:00 ص',
      status: 'approved',
      reviewedBy: 'مدير المنصة',
      reviewedAt: '2026/09/19 - 11:30 ص',
      rejectReason: null,
      txnId: 'TXN-9023'
    },
    {
      id: 'RCG-1031',
      userName: 'خالد عبدالرحمن الصبري',
      userType: 'citizen',
      userId: 'USR-7734',
      userPhone: '776789012',
      walletId: 'WLT-7734',
      walletName: 'محفظة المستخدم الشخصية',
      currentBalance: 5000,
      amount: 30000,
      paymentMethod: 'دفع إلكتروني',
      paymentProvider: 'محفظة فلوسك',
      refNumber: 'REF-884528',
      senderName: 'خالد عبدالرحمن الصبري',
      date: '2026/09/20 - 01:10 م',
      status: 'pending',
      reviewedBy: null,
      reviewedAt: null,
      rejectReason: null,
      txnId: null
    },
    {
      id: 'RCG-1032',
      userName: 'مكتب الأمان للنقل اللوجستي',
      userType: 'company',
      userId: 'USR-5520',
      userPhone: '711223344',
      walletId: 'WLT-5520',
      walletName: 'محفظة مكتب النقل',
      currentBalance: 1800000,
      amount: 450000,
      paymentMethod: 'تحويل بنكي',
      paymentProvider: 'بنك الكريمي للتمويل الأصغر',
      refNumber: 'REF-884529',
      senderName: 'مكتب الأمان للنقل',
      date: '2026/09/18 - 05:00 م',
      status: 'approved',
      reviewedBy: 'مدير المنصة',
      reviewedAt: '2026/09/18 - 05:30 م',
      rejectReason: null,
      txnId: 'TXN-9024'
    },
    {
      id: 'RCG-1033',
      userName: 'عادل محمد القدسي',
      userType: 'citizen',
      userId: 'USR-7745',
      userPhone: '772345679',
      walletId: 'WLT-7745',
      walletName: 'محفظة المستخدم الشخصية',
      currentBalance: 8000,
      amount: 65000,
      paymentMethod: 'تحويل بنكي',
      paymentProvider: 'شبكة سويد للصرافة',
      refNumber: 'REF-884530',
      senderName: 'عادل محمد القدسي',
      date: '2026/09/18 - 03:00 م',
      status: 'rejected',
      reviewedBy: 'مدير المنصة',
      reviewedAt: '2026/09/18 - 03:40 م',
      rejectReason: 'صورة سند الإيداع غير واضحة والختم البنكي غير مقروء لتدقيق المبلغ',
      txnId: null
    }
  ];

  // ─── State ───────────────────────────────
  let rechargeData = INITIAL_RECHARGE_DATA.slice();
  let filteredData = rechargeData.slice();
  let selectedRequest = null;
  let activeStatusTab = 'all';

  // ─── Formatters & Labels ──────────────────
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

  function getStatusBadge(status) {
    switch (status) {
      case 'pending':
        return '<span class="rcg-status-badge pending"><svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> بانتظار المراجعة</span>';
      case 'approved':
        return '<span class="rcg-status-badge approved"><svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="20 6 9 17 4 12"/></svg> تمت الموافقة</span>';
      case 'rejected':
        return '<span class="rcg-status-badge rejected"><svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg> مرفوض</span>';
      default:
        return `<span class="rcg-status-badge">${status}</span>`;
    }
  }

  function getPaymentMethodIcon(method) {
    if (method.includes('تحويل')) {
      return '<svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><rect x="1" y="4" width="22" height="16" rx="2" ry="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>';
    } else if (method.includes('إيداع')) {
      return '<svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>';
    }
    return '<svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>';
  }

  // ─── Render Functions ─────────────────────
  function updateKPIs() {
    const total = rechargeData.length;
    const pending = rechargeData.filter(r => r.status === 'pending').length;
    const approved = rechargeData.filter(r => r.status === 'approved').length;
    const rejected = rechargeData.filter(r => r.status === 'rejected').length;

    const elTotal = document.getElementById('kpiRcgTotal');
    const elPending = document.getElementById('kpiRcgPending');
    const elApproved = document.getElementById('kpiRcgApproved');
    const elRejected = document.getElementById('kpiRcgRejected');
    const elHeaderBadge = document.getElementById('rechargeHeaderBadge');

    if (elTotal) elTotal.textContent = total;
    if (elPending) elPending.textContent = pending;
    if (elApproved) elApproved.textContent = approved;
    if (elRejected) elRejected.textContent = rejected;
    if (elHeaderBadge) elHeaderBadge.textContent = `${total} طلباً إجمالاً`;
  }

  function renderTable() {
    const tbody = document.getElementById('rechargeTableBody');
    const countEl = document.getElementById('rechargeResultsCount');
    const emptyState = document.getElementById('rechargeEmptyState');
    const tableContainer = document.getElementById('rechargeTableContainer');

    if (!tbody) return;

    if (countEl) {
      countEl.textContent = `عرض ${filteredData.length} من أصل ${rechargeData.length} طلباً`;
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
          <button type="button" class="btn btn-secondary btn-sm" onclick="window.HamoulaRecharge.openDetails('${item.id}')" title="عرض التفاصيل">
            <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            <span>عرض التفاصيل</span>
          </button>
          <button type="button" class="btn-rcg-approve" onclick="window.HamoulaRecharge.openApproveModal('${item.id}')" title="موافقة على الشحن">
            <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="20 6 9 17 4 12"/></svg>
            <span>موافقة</span>
          </button>
          <button type="button" class="btn-rcg-reject" onclick="window.HamoulaRecharge.openRejectModal('${item.id}')" title="رفض طلب الشحن">
            <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            <span>رفض</span>
          </button>
        `;
      } else if (item.status === 'approved') {
        actionButtons = `
          <button type="button" class="btn btn-secondary btn-sm" onclick="window.HamoulaRecharge.openDetails('${item.id}')" title="عرض التفاصيل">
            <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            <span>عرض التفاصيل</span>
          </button>
          <button type="button" class="btn-rcg-view-txn" onclick="window.HamoulaRecharge.openTxnModal('${item.id}')" title="عرض المعاملة المالية">
            <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
            <span>عرض المعاملة</span>
          </button>
        `;
      } else {
        // Rejected
        actionButtons = `
          <button type="button" class="btn btn-secondary btn-sm" onclick="window.HamoulaRecharge.openDetails('${item.id}')" title="عرض التفاصيل">
            <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            <span>عرض التفاصيل</span>
          </button>
        `;
      }

      return `
        <tr data-id="${item.id}">
          <td>
            <span class="rcg-id-badge">${item.id}</span>
          </td>
          <td>
            <div class="party-cell">
              <span class="party-name">${item.userName}</span>
            </div>
          </td>
          <td>
            <span class="party-tag ${item.userType}">${getUserTypeLabel(item.userType)}</span>
          </td>
          <td>
            <div class="rcg-wallet-badge">
              <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
              <span>${item.walletId}</span>
            </div>
          </td>
          <td>
            <div class="rcg-amount">+${formatPrice(item.amount)}</div>
          </td>
          <td>
            <div class="rcg-method-tag">
              ${getPaymentMethodIcon(item.paymentMethod)}
              <span>${item.paymentMethod}</span>
            </div>
          </td>
          <td>
            <span class="rcg-ref-badge">${item.refNumber}</span>
          </td>
          <td style="font-size: 12px; color: var(--text-muted); white-space: nowrap;">
            ${item.date}
          </td>
          <td>
            ${getStatusBadge(item.status)}
          </td>
          <td>
            <div class="rcg-actions-cell">
              ${actionButtons}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  // ─── Filter & Search Logic ────────────────
  function applyFilters() {
    const searchVal = (document.getElementById('rcgSearchInput')?.value || '').trim().toLowerCase();
    const statusVal = document.getElementById('rcgStatusFilter')?.value || 'all';
    const methodVal = document.getElementById('rcgMethodFilter')?.value || 'all';

    filteredData = rechargeData.filter(item => {
      // 1. Status Filter
      if (activeStatusTab !== 'all' && item.status !== activeStatusTab) return false;
      if (statusVal !== 'all' && item.status !== statusVal) return false;

      // 2. Payment Method Filter
      if (methodVal !== 'all' && item.paymentMethod !== methodVal) return false;

      // 3. Search query
      if (searchVal) {
        const matchId = item.id.toLowerCase().includes(searchVal);
        const matchUser = item.userName.toLowerCase().includes(searchVal);
        const matchRef = item.refNumber.toLowerCase().includes(searchVal);
        const matchWallet = item.walletId.toLowerCase().includes(searchVal);
        if (!matchId && !matchUser && !matchRef && !matchWallet) {
          return false;
        }
      }

      return true;
    });

    renderTable();
  }

  function resetFilters() {
    const searchInput = document.getElementById('rcgSearchInput');
    const statusFilter = document.getElementById('rcgStatusFilter');
    const methodFilter = document.getElementById('rcgMethodFilter');

    if (searchInput) searchInput.value = '';
    if (statusFilter) statusFilter.value = 'all';
    if (methodFilter) methodFilter.value = 'all';

    activeStatusTab = 'all';
    document.querySelectorAll('.recharge-chip').forEach(chip => {
      chip.classList.toggle('active', chip.dataset.status === 'all');
    });

    filteredData = rechargeData.slice();
    renderTable();
  }

  // ─── Modal Logic: Details Modal ───────────
  function openDetails(id) {
    const item = rechargeData.find(r => r.id === id);
    if (!item) return;
    selectedRequest = item;

    document.getElementById('rdmTitle').textContent = `تفاصيل طلب الشحن #${item.id}`;

    // Banner
    const banner = document.getElementById('rdmBanner');
    if (banner) {
      banner.className = `rcg-modal-banner ${item.status}`;
      if (item.status === 'pending') {
        banner.innerHTML = `
          <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          <div><strong>طلب الشحن بانتظار المراجعة والتدقيق:</strong> يرجى التحقق من صحة إشعار الدفع والرقم المرجعي قبل اتخاذ قرار الاعتماد أو الرفض.</div>
        `;
      } else if (item.status === 'approved') {
        banner.innerHTML = `
          <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none"><polyline points="20 6 9 17 4 12"/></svg>
          <div><strong>تمت الموافقة على طلب الشحن:</strong> تم تسجيل المعاملة المالية #${item.txnId} بنجاح وإضافة المبلغ إلى رصيد المحفظة.</div>
        `;
      } else if (item.status === 'rejected') {
        banner.innerHTML = `
          <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
          <div><strong>تم رفض طلب الشحن:</strong> ${item.rejectReason || 'تعذر التحقق من إثبات الدفع'}</div>
        `;
      }
    }

    // Request info
    document.getElementById('rdmId').textContent = item.id;
    document.getElementById('rdmCreatedAt').textContent = item.date;
    document.getElementById('rdmStatus').innerHTML = getStatusBadge(item.status);
    document.getElementById('rdmRef').textContent = item.refNumber;

    // User info
    document.getElementById('rdmUserName').textContent = item.userName;
    document.getElementById('rdmUserType').textContent = getUserTypeLabel(item.userType);
    document.getElementById('rdmUserTypeTag').className = `party-tag ${item.userType}`;
    document.getElementById('rdmUserId').textContent = item.userId;
    document.getElementById('rdmUserPhone').textContent = item.userPhone;

    // Wallet info
    document.getElementById('rdmWalletId').textContent = item.walletId;
    document.getElementById('rdmWalletName').textContent = item.walletName;
    document.getElementById('rdmCurrentBalance').textContent = formatPrice(item.currentBalance);
    const derivedBalance = item.status === 'approved' ? item.currentBalance : (item.currentBalance + item.amount);
    document.getElementById('rdmDerivedBalance').textContent = formatPrice(derivedBalance);

    // Recharge Details
    document.getElementById('rdmAmount').textContent = formatPrice(item.amount);
    document.getElementById('rdmMethod').textContent = item.paymentMethod;
    document.getElementById('rdmProvider').textContent = item.paymentProvider;
    document.getElementById('rdmSender').textContent = item.senderName;

    // Review Log
    const logContainer = document.getElementById('rdmReviewLog');
    if (logContainer) {
      if (item.status === 'pending') {
        logContainer.innerHTML = `
          <div style="color:var(--text-muted); font-size:13px; display:flex; align-items:center; gap:8px;">
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            <span>لم تتم المراجعة بعد — الطلب بانتظار تدقيق إثبات الدفع من قبل إدارة العمليات المالية.</span>
          </div>
        `;
      } else if (item.status === 'approved') {
        logContainer.innerHTML = `
          <div style="color:#059669; font-size:13px; margin-bottom:4px; font-weight:600; display:flex; align-items:center; gap:6px;">
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="20 6 9 17 4 12"/></svg>
            <span>تمت الموافقة بواسطة ${item.reviewedBy}</span>
          </div>
          <div style="font-size:12px; color:var(--text-muted);">
            تاريخ ووقت المراجعة: <strong>${item.reviewedAt}</strong> • رقم المعاملة: <strong>${item.txnId}</strong>
          </div>
        `;
      } else if (item.status === 'rejected') {
        logContainer.innerHTML = `
          <div style="color:#dc2626; font-size:13px; margin-bottom:4px; font-weight:600; display:flex; align-items:center; gap:6px;">
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
            <span>تم الرفض بواسطة ${item.reviewedBy}</span>
          </div>
          <div style="font-size:12.5px; color:var(--text-primary); margin-bottom:4px;">
            سبب الرفض: <strong>${item.rejectReason}</strong>
          </div>
          <div style="font-size:12px; color:var(--text-muted);">
            تاريخ ووقت المراجعة: <strong>${item.reviewedAt}</strong>
          </div>
        `;
      }
    }

    // Modal Footer Actions
    const footerContainer = document.getElementById('rdmFooterActions');
    if (footerContainer) {
      if (item.status === 'pending') {
        footerContainer.innerHTML = `
          <button type="button" class="btn btn-secondary" onclick="window.HamoulaRecharge.closeModal('rechargeDetailsModal')">إغلاق</button>
          <button type="button" class="btn-rcg-reject" style="font-size:13px; padding:7px 14px;" onclick="window.HamoulaRecharge.closeModal('rechargeDetailsModal'); window.HamoulaRecharge.openRejectModal('${item.id}')">
            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            <span>رفض الطلب</span>
          </button>
          <button type="button" class="btn-rcg-approve" style="font-size:13px; padding:7px 16px;" onclick="window.HamoulaRecharge.closeModal('rechargeDetailsModal'); window.HamoulaRecharge.openApproveModal('${item.id}')">
            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="20 6 9 17 4 12"/></svg>
            <span>موافقة وإيداع الرصيد</span>
          </button>
        `;
      } else if (item.status === 'approved') {
        footerContainer.innerHTML = `
          <button type="button" class="btn btn-secondary" onclick="window.HamoulaRecharge.closeModal('rechargeDetailsModal')">إغلاق</button>
          <button type="button" class="btn-rcg-view-txn" style="font-size:13px; padding:7px 14px;" onclick="window.HamoulaRecharge.closeModal('rechargeDetailsModal'); window.HamoulaRecharge.openTxnModal('${item.id}')">
            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></svg>
            <span>عرض تفاصيل المعاملة المالية</span>
          </button>
        `;
      } else {
        footerContainer.innerHTML = `
          <button type="button" class="btn btn-secondary" onclick="window.HamoulaRecharge.closeModal('rechargeDetailsModal')">إغلاق</button>
        `;
      }
    }

    const modal = document.getElementById('rechargeDetailsModal');
    if (modal) modal.style.display = 'flex';
  }

  // ─── Modal Logic: Approve Modal ───────────
  function openApproveModal(id) {
    const item = rechargeData.find(r => r.id === id);
    if (!item) return;
    selectedRequest = item;

    document.getElementById('armUser').textContent = `${item.userName} (${getUserTypeLabel(item.userType)})`;
    document.getElementById('armAmount').textContent = formatPrice(item.amount);
    document.getElementById('armMethod').textContent = `${item.paymentMethod} (${item.paymentProvider})`;
    document.getElementById('armRef').textContent = item.refNumber;
    document.getElementById('armWallet').textContent = `${item.walletId} - ${item.walletName}`;
    document.getElementById('armQuestion').textContent = `هل أنت متأكد من الموافقة على طلب شحن بقيمة ${formatPrice(item.amount)}؟`;

    const modal = document.getElementById('approveRechargeModal');
    if (modal) modal.style.display = 'flex';
  }

  function confirmApprove() {
    if (!selectedRequest) return;

    const now = new Date();
    const formattedDate = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')} - ${now.toLocaleTimeString('ar-YE', { hour: '2-digit', minute: '2-digit' })}`;
    const generatedTxnId = 'TXN-' + Math.floor(9000 + Math.random() * 900);

    // 1. Update Request
    selectedRequest.status = 'approved';
    selectedRequest.reviewedBy = 'مدير المنصة';
    selectedRequest.reviewedAt = formattedDate;
    selectedRequest.txnId = generatedTxnId;

    // 2. Update Derived Wallet Balance
    selectedRequest.currentBalance += selectedRequest.amount;

    closeModal('approveRechargeModal');
    updateKPIs();
    renderTable();

    if (window.showToast) {
      window.showToast(
        'تمت الموافقة على طلب الشحن',
        `تمت الموافقة بنجاح على طلب الشحن #${selectedRequest.id} وتوليد المعاملة #${generatedTxnId} وإضافة المبلغ إلى رصيد المحفظة`,
        'success'
      );
    }
  }

  // ─── Modal Logic: Reject Modal ────────────
  function openRejectModal(id) {
    const item = rechargeData.find(r => r.id === id);
    if (!item) return;
    selectedRequest = item;

    const userEl = document.getElementById('rjmUser');
    if (userEl) userEl.textContent = item.userName;
    const amountEl = document.getElementById('rjmAmount');
    if (amountEl) amountEl.textContent = formatPrice(item.amount);
    const refEl = document.getElementById('rjmRef');
    if (refEl) refEl.textContent = item.refNumber;

    const select = document.getElementById('rjmReasonSelect');
    const textarea = document.getElementById('rjmReasonText');
    if (select) select.value = '';
    if (textarea) textarea.value = '';

    const modal = document.getElementById('rejectRechargeModal');
    if (modal) modal.style.display = 'flex';
  }

  function confirmReject() {
    if (!selectedRequest) return;

    const select = document.getElementById('rjmReasonSelect');
    const textarea = document.getElementById('rjmReasonText');
    const reason = (select?.value === 'other' ? textarea?.value : (select?.value || textarea?.value)) || '';

    if (!reason.trim()) {
      if (window.showToast) {
        window.showToast('تنبيه', 'يرجى تحديد أو كتابة سبب الرفض لإتمام الإجراء', 'warning');
      }
      return;
    }

    const now = new Date();
    const formattedDate = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')} - ${now.toLocaleTimeString('ar-YE', { hour: '2-digit', minute: '2-digit' })}`;

    // Update Request
    selectedRequest.status = 'rejected';
    selectedRequest.reviewedBy = 'مدير المنصة';
    selectedRequest.reviewedAt = formattedDate;
    selectedRequest.rejectReason = reason.trim();
    // Do NOT add money to balance

    closeModal('rejectRechargeModal');
    updateKPIs();
    renderTable();

    if (window.showToast) {
      window.showToast(
        'تم رفض طلب الشحن',
        `تم رفض طلب الشحن #${selectedRequest.id} مع توثيق سبب الرفض في سجل المراجعة`,
        'info'
      );
    }
  }

  // ─── Modal Logic: Proof Preview Modal ─────
  function openProofModal() {
    if (!selectedRequest) return;

    document.getElementById('ppmRef').textContent = selectedRequest.refNumber;
    document.getElementById('ppmSender').textContent = selectedRequest.senderName;
    document.getElementById('ppmAmount').textContent = formatPrice(selectedRequest.amount);
    document.getElementById('ppmMethod').textContent = `${selectedRequest.paymentMethod} - ${selectedRequest.paymentProvider}`;
    document.getElementById('ppmDate').textContent = selectedRequest.date;

    const modal = document.getElementById('proofPreviewModal');
    if (modal) modal.style.display = 'flex';
  }

  // ─── Modal Logic: Transaction Modal ───────
  function openTxnModal(id) {
    const item = rechargeData.find(r => r.id === id);
    if (!item || !item.txnId) return;

    document.getElementById('txmId').textContent = item.txnId;
    document.getElementById('txmReqId').textContent = item.id;
    document.getElementById('txmAmount').textContent = `+${formatPrice(item.amount)}`;
    document.getElementById('txmWallet').textContent = `${item.walletId} (${item.walletName})`;
    document.getElementById('txmUser').textContent = `${item.userName} (${getUserTypeLabel(item.userType)})`;
    document.getElementById('txmDate').textContent = item.reviewedAt || item.date;
    document.getElementById('txmMethod').textContent = `${item.paymentMethod} - ${item.paymentProvider}`;
    document.getElementById('txmRef').textContent = item.refNumber;

    const prevBalance = item.currentBalance - item.amount;
    document.getElementById('txmPrevBalance').textContent = formatPrice(prevBalance >= 0 ? prevBalance : 0);
    document.getElementById('txmNewBalance').textContent = formatPrice(item.currentBalance);

    const modal = document.getElementById('walletTxnModal');
    if (modal) modal.style.display = 'flex';
  }

  // ─── Modal Logic: Export Modal ────────────
  function openExportModal() {
    const modal = document.getElementById('exportRechargeModal');
    if (modal) modal.style.display = 'flex';
  }

  function confirmExport() {
    const scope = document.querySelector('input[name="rcgExportScope"]:checked')?.value || 'all';
    closeModal('exportRechargeModal');

    let count = rechargeData.length;
    let scopeText = 'جميع عمليات الشحن';
    if (scope === 'approved') {
      count = rechargeData.filter(r => r.status === 'approved').length;
      scopeText = 'طلبات الشحن الموافق عليها';
    } else if (scope === 'pending') {
      count = rechargeData.filter(r => r.status === 'pending').length;
      scopeText = 'طلبات الشحن بانتظار المراجعة';
    } else if (scope === 'rejected') {
      count = rechargeData.filter(r => r.status === 'rejected').length;
      scopeText = 'طلبات الشحن المرفوضة';
    }

    if (window.showToast) {
      window.showToast(
        'تم تجهيز تقرير عمليات الشحن',
        `تم تصدير تقرير (${scopeText}) بعدد ${count} سجلاً بصيغة Excel بنجاح`,
        'success'
      );
    }
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.style.display = 'none';
  }

  // ─── Refresh Data ─────────────────────────
  function refreshData() {
    const btn = document.getElementById('btnRefreshRecharge');
    const lastUpdated = document.getElementById('rcgLastUpdated');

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
          window.showToast('تم تحديث عمليات الشحن', 'تم جلب وتحديث أحدث بيانات طلبات شحن المحافظ بنجاح', 'success');
        }
      }, 600);
    }
  }

  // ─── Event Bindings ───────────────────────
  function initEvents() {
    const searchInput = document.getElementById('rcgSearchInput');
    if (searchInput) searchInput.addEventListener('input', applyFilters);

    const statusFilter = document.getElementById('rcgStatusFilter');
    if (statusFilter) statusFilter.addEventListener('change', applyFilters);

    const methodFilter = document.getElementById('rcgMethodFilter');
    if (methodFilter) methodFilter.addEventListener('change', applyFilters);

    const btnApply = document.getElementById('btnApplyRcgFilter');
    if (btnApply) btnApply.addEventListener('click', applyFilters);

    const btnReset = document.getElementById('btnResetRcgFilter');
    if (btnReset) btnReset.addEventListener('click', resetFilters);

    const btnEmptyReset = document.getElementById('btnEmptyResetRcgFilter');
    if (btnEmptyReset) btnEmptyReset.addEventListener('click', resetFilters);

    // Quick chips
    document.querySelectorAll('.recharge-chip').forEach(chip => {
      chip.addEventListener('click', function () {
        document.querySelectorAll('.recharge-chip').forEach(c => c.classList.remove('active'));
        this.classList.add('active');
        activeStatusTab = this.dataset.status;
        applyFilters();
      });
    });

    // Refresh & Export
    const btnRefresh = document.getElementById('btnRefreshRecharge');
    if (btnRefresh) btnRefresh.addEventListener('click', refreshData);

    const btnExport = document.getElementById('btnExportRechargeReport');
    if (btnExport) btnExport.addEventListener('click', openExportModal);

    const btnConfirmApprove = document.getElementById('btnConfirmApproveRecharge');
    if (btnConfirmApprove) btnConfirmApprove.addEventListener('click', confirmApprove);

    const btnConfirmReject = document.getElementById('btnConfirmRejectRecharge');
    if (btnConfirmReject) btnConfirmReject.addEventListener('click', confirmReject);

    const btnConfirmExport = document.getElementById('btnConfirmExportRecharge');
    if (btnConfirmExport) btnConfirmExport.addEventListener('click', confirmExport);

    // Modal close triggers
    document.querySelectorAll('[data-dismiss-modal]').forEach(el => {
      el.addEventListener('click', function () {
        const modalId = this.getAttribute('data-dismiss-modal');
        closeModal(modalId);
      });
    });

    // Close on backdrop click
    ['rechargeDetailsModal', 'approveRechargeModal', 'rejectRechargeModal', 'proofPreviewModal', 'walletTxnModal', 'exportRechargeModal'].forEach(id => {
      const modal = document.getElementById(id);
      if (modal) {
        modal.addEventListener('click', function (e) {
          if (e.target === this) closeModal(id);
        });
      }
    });

    // Reason select toggle
    const reasonSelect = document.getElementById('rjmReasonSelect');
    const reasonText = document.getElementById('rjmReasonText');
    if (reasonSelect && reasonText) {
      reasonSelect.addEventListener('change', function () {
        if (this.value === 'other') {
          reasonText.style.display = 'block';
          reasonText.focus();
        } else {
          reasonText.style.display = 'none';
        }
      });
    }
  }

  // ─── Public API ───────────────────────────
  window.HamoulaRecharge = {
    render: function () {
      updateKPIs();
      applyFilters();
    },
    openDetails: openDetails,
    openApproveModal: openApproveModal,
    openRejectModal: openRejectModal,
    openProofModal: openProofModal,
    openTxnModal: openTxnModal,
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
