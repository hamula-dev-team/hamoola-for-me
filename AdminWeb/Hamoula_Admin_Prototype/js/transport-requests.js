/**
 * ==============================================================================
 * HAMOULA PLATFORM ADMIN DASHBOARD — TRANSPORT REQUESTS (إدارة طلبات النقل)
 * Screen 08: Live Operational Transport Requests Lifecycle, Offers & Negotiation
 * Desktop First — RTL — Full Interactive Experience with Demo Data
 * ==============================================================================
 */

(function () {
  'use strict';

  // 15 سجلاً واقعياً لطلبات النقل في اليمن
  const INITIAL_REQUESTS = [
    {
      id: 'TR-1064',
      cargoId: 'LD-1048',
      cargoType: 'أثاث منزلي',
      cargoDesc: 'أثاث منزل كامل مع أدوات كهربائية',
      cargoWeight: '1.8 طن',
      clientName: 'أحمد محمد',
      clientType: 'citizen', // مواطن
      clientId: 'USR-7721',
      fromLocation: 'صنعاء (حي الأصبحي)',
      toLocation: 'تعز (الحوبان)',
      province: 'صنعاء / تعز',
      detailedAddress: 'شارع الثلاثين قرب جولة الأصبحي ← الحوبان مفرق الذكرة',
      scope: 'between', // بين المحافظات
      pickupDate: '2026/09/22 - 09:00 ص',
      deliveryDate: '2026/09/23 - 04:00 م',
      vehicleType: 'دينا',
      bodyType: 'صندوق مغطى',
      requiredCapacity: '2 طن',
      capacityUnit: 'طن',
      targetProvider: 'سائق',
      suggestedPrice: '85,000',
      status: 'published', // منشور
      createdAt: '2026/09/19',
      updatedAt: '2026/09/20',
      clientNotes: 'يرجى توفير عمال للمساعدة في التنزيل بالطابق الثاني.',
      offers: []
    },
    {
      id: 'TR-1063',
      cargoId: 'LD-1047',
      cargoType: 'بضائع تجارية',
      cargoDesc: 'مواد غذائية معلبة وزيوت طعام',
      cargoWeight: '8 طن',
      clientName: 'مؤسسة النور للتجارة',
      clientType: 'merchant', // تاجر
      clientId: 'USR-9932',
      fromLocation: 'صنعاء (شارع تعز)',
      toLocation: 'عدن (المنصورة)',
      province: 'صنعاء / عدن',
      detailedAddress: 'المستودع المركزي شارع تعز ← مستودعات كابوتا المنصورة',
      scope: 'between',
      pickupDate: '2026/09/23 - 07:00 ص',
      deliveryDate: '2026/09/24 - 02:00 م',
      vehicleType: 'شاحنة',
      bodyType: 'صندوق مفتوح مع شراع',
      requiredCapacity: '10 طن',
      capacityUnit: 'طن',
      targetProvider: 'مكتب / شركة نقل',
      suggestedPrice: '350,000',
      status: 'has-offers', // توجد عروض
      createdAt: '2026/09/19',
      updatedAt: '2026/09/20',
      clientNotes: 'التحميل من الرصيف عبر الرافعة الشوكية ومطلوب تفريغ منظم.',
      offers: [
        {
          id: 'OFF-501',
          providerName: 'صالح سعيد الأهدل',
          providerType: 'سائق',
          providerPhone: '771234567',
          price: '340,000',
          time: 'منذ ساعتين',
          notes: 'شاحنة مرسيدس 12 طن جاهزة للتحميل بالموعد المحدد.',
          status: 'قيد المراجعة'
        },
        {
          id: 'OFF-502',
          providerName: 'شركة القافلة السريعة للنقل',
          providerType: 'مكتب / شركة نقل',
          providerPhone: '778901234',
          price: '350,000',
          time: 'منذ 4 ساعات',
          notes: 'متوفر سائقان بدلاء مع بوليصة تأمين حمولة معتمدة.',
          status: 'قيد المراجعة'
        }
      ]
    },
    {
      id: 'TR-1062',
      cargoId: 'LD-1046',
      cargoType: 'أثاث منزلي',
      cargoDesc: 'أجهزة وأثاث منزل',
      cargoWeight: '900 كجم',
      clientName: 'محمد علي',
      clientType: 'citizen',
      clientId: 'USR-5510',
      fromLocation: 'صنعاء (شارع بغداد)',
      toLocation: 'ذمار (وسط المدينة)',
      province: 'صنعاء / ذمار',
      detailedAddress: 'شارع بغداد عمارة النصر ← ذمار الشارع العام',
      scope: 'between',
      pickupDate: '2026/09/21 - 10:00 ص',
      deliveryDate: '2026/09/21 - 06:00 م',
      vehicleType: 'دينا',
      bodyType: 'مغلق',
      requiredCapacity: '1.5 طن',
      capacityUnit: 'طن',
      targetProvider: 'سائق',
      suggestedPrice: '60,000',
      status: 'negotiating', // قيد التفاوض
      createdAt: '2026/09/18',
      updatedAt: '2026/09/20',
      clientNotes: 'أجهزة حساسة تحتاج تثبيت محكم وشاحنة نظيفة.',
      negotiation: {
        proposedPrice: '60,000',
        currentNegotiatedPrice: '65,000',
        lastAction: 'عرض مضاد من طالب الخدمة',
        lastUpdate: '2026/09/20 - 11:30 ص',
        steps: [
          { actor: 'طالب الخدمة (محمد علي)', price: '60,000 ريال', time: '2026/09/19 - 02:00 م', note: 'السعر المبدئي المقترح للطلب.', party: 'client' },
          { actor: 'مقدم الخدمة (السائق: عبدالكريم الحمادي)', price: '75,000 ريال', time: '2026/09/19 - 04:30 م', note: 'طلب زيادة نظراً لصعوبة التنزيل.', party: 'provider' },
          { actor: 'طالب الخدمة (محمد علي)', price: '65,000 ريال', time: '2026/09/20 - 10:15 ص', note: 'عرض وسط نهائي شامل المساعدة في التنزيل.', party: 'client' }
        ]
      },
      offers: []
    },
    {
      id: 'TR-1061',
      cargoId: 'LD-1045',
      cargoType: 'منتجات زراعية',
      cargoDesc: 'خضروات وفواكه طازجة',
      cargoWeight: '12 طن',
      clientName: 'شركة الوادي للتجارة',
      clientType: 'merchant',
      clientId: 'USR-8804',
      fromLocation: 'إب (السحول)',
      toLocation: 'صنعاء (سوق ذهبان)',
      province: 'إب / صنعاء',
      detailedAddress: 'مزارع السحول وادي الجنات ← سوق ذهبان المركزي',
      scope: 'between',
      pickupDate: '2026/09/20 - 06:00 ص',
      deliveryDate: '2026/09/20 - 04:00 م',
      vehicleType: 'شاحنة',
      bodyType: 'مبردة / مهواة',
      requiredCapacity: '15 طن',
      capacityUnit: 'طن',
      targetProvider: 'مكتب / شركة نقل',
      suggestedPrice: '280,000',
      status: 'agreed', // تم الاتفاق
      createdAt: '2026/09/18',
      updatedAt: '2026/09/20',
      clientNotes: 'بضائع سريعة التلف - الانطلاق في الموعد فجراً دون تأخير.',
      agreement: {
        agreementId: 'AGR-309',
        providerName: 'شركة التيسير للنقل اللوجستي',
        agreedPrice: '280,000',
        clientConfirmed: true,
        providerConfirmed: true,
        status: 'معتمد ومؤكد من الطرفين',
        date: '2026/09/20'
      },
      offers: []
    },
    {
      id: 'TR-1060',
      cargoId: 'LD-1044',
      cargoType: 'أثاث منزلي',
      cargoDesc: 'طقم كنب ومجلس عربي',
      cargoWeight: '1.2 طن',
      clientName: 'سالم بن محفوظ',
      clientType: 'citizen',
      clientId: 'USR-4419',
      fromLocation: 'المكلا (الشرج)',
      toLocation: 'سيئون (شارع الجزائر)',
      province: 'حضرموت',
      detailedAddress: 'الشرج بجانب بنك اليمن الدولي ← سيئون شارع الجزائر',
      scope: 'between',
      pickupDate: '2026/09/24 - 08:00 ص',
      deliveryDate: '2026/09/24 - 05:00 م',
      vehicleType: 'دينا',
      bodyType: 'شراع',
      requiredCapacity: '2 طن',
      capacityUnit: 'طن',
      targetProvider: 'سائق',
      suggestedPrice: '120,000',
      status: 'waiting', // بانتظار العروض
      createdAt: '2026/09/19',
      updatedAt: '2026/09/19',
      clientNotes: 'الأثاث مغلف بالبلاستيك المقوى مسبقاً.',
      offers: []
    },
    {
      id: 'TR-1059',
      cargoId: 'LD-1043',
      cargoType: 'بضائع تجارية',
      cargoDesc: 'أدوات صحية وسيراميك',
      cargoWeight: '15 طن',
      clientName: 'شركة البحر الأحمر للاستيراد',
      clientType: 'merchant',
      clientId: 'USR-9021',
      fromLocation: 'الحديدة (ميناء الحديدة)',
      toLocation: 'صنعاء (شارع الستين الجنوبي)',
      province: 'الحديدة / صنعاء',
      detailedAddress: 'رصيف البضائع رقم 3 ← معرض السيراميك الستين الجنوبي',
      scope: 'between',
      pickupDate: '2026/09/20 - 11:00 ص',
      deliveryDate: '2026/09/21 - 02:00 م',
      vehicleType: 'شاحنة',
      bodyType: 'قاطرة سطحة',
      requiredCapacity: '20 طن',
      capacityUnit: 'طن',
      targetProvider: 'مكتب / شركة نقل',
      suggestedPrice: '420,000',
      status: 'in-progress', // قيد التنفيذ
      createdAt: '2026/09/17',
      updatedAt: '2026/09/20',
      clientNotes: 'الحمولة مؤمنة بحبال حديدية وضمان سلامة الكراتين.',
      tripId: 'TRIP-902',
      offers: []
    },
    {
      id: 'TR-1058',
      cargoId: 'LD-1042',
      cargoType: 'منتجات زراعية',
      cargoDesc: 'طماطم وبطاطس من مزارع قاع جهران',
      cargoWeight: '10 طن',
      clientName: 'مزارع الجوف الحديثة',
      clientType: 'merchant',
      clientId: 'USR-6190',
      fromLocation: 'ذمار (معبر)',
      toLocation: 'عدن (الشيخ عثمان)',
      province: 'ذمار / عدن',
      detailedAddress: 'مزارع معبر ← سوق الخضار المركزي الشيخ عثمان',
      scope: 'between',
      pickupDate: '2026/09/18 - 05:00 ص',
      deliveryDate: '2026/09/18 - 09:00 م',
      vehicleType: 'شاحنة',
      bodyType: 'مهواة',
      requiredCapacity: '12 طن',
      capacityUnit: 'طن',
      targetProvider: 'سائق',
      suggestedPrice: '290,000',
      status: 'completed', // مكتمل
      createdAt: '2026/09/16',
      updatedAt: '2026/09/19',
      clientNotes: 'تم التسليم واستلام سند القبض بنجاح.',
      tripId: 'TRIP-895',
      offers: []
    },
    {
      id: 'TR-1057',
      cargoId: 'LD-1041',
      cargoType: 'مواد أخرى',
      cargoDesc: 'حديد تسليح وأسياخ بناء',
      cargoWeight: '22 طن',
      clientName: 'مؤسسة البركة للمقاولات',
      clientType: 'merchant',
      clientId: 'USR-3112',
      fromLocation: 'عدن (المنطقة الحرة)',
      toLocation: 'تعز (المدينة)',
      province: 'عدن / تعز',
      detailedAddress: 'مخازن المنطقة الحرة كالتكس ← موقع إنشاء برج السعيد',
      scope: 'between',
      pickupDate: '2026/09/25 - 08:00 ص',
      deliveryDate: '2026/09/25 - 07:00 م',
      vehicleType: 'شاحنة',
      bodyType: 'سطحة تريلا',
      requiredCapacity: '25 طن',
      capacityUnit: 'طن',
      targetProvider: 'مكتب / شركة نقل',
      suggestedPrice: '520,000',
      status: 'published',
      createdAt: '2026/09/19',
      updatedAt: '2026/09/20',
      clientNotes: 'مطلوب شاحنة ذات كوابح قوية وشهادة فحص سارية.',
      offers: []
    },
    {
      id: 'TR-1056',
      cargoId: 'LD-1040',
      cargoType: 'أثاث منزلي',
      cargoDesc: 'نقل عفش داخلي شقة 4 غرف',
      cargoWeight: '1.5 طن',
      clientName: 'فؤاد هزاع الشرعبي',
      clientType: 'citizen',
      clientId: 'USR-2098',
      fromLocation: 'تعز (المسبح)',
      toLocation: 'تعز (عصيفرة)',
      province: 'تعز',
      detailedAddress: 'حي المسبح جوار مدرسة بلقيس ← عصيفرة محطة الكهرباء',
      scope: 'inside', // داخل المحافظة
      pickupDate: '2026/09/21 - 03:00 م',
      deliveryDate: '2026/09/21 - 07:00 م',
      vehicleType: 'دينا',
      bodyType: 'مقفصة',
      requiredCapacity: '2 طن',
      capacityUnit: 'طن',
      targetProvider: 'سائق',
      suggestedPrice: '35,000',
      status: 'waiting',
      createdAt: '2026/09/19',
      updatedAt: '2026/09/19',
      clientNotes: 'النقل داخل المدينة ويحتاج دينا صغيرة لتفادي الزحام.',
      offers: []
    },
    {
      id: 'TR-1055',
      cargoId: 'LD-1039',
      cargoType: 'مواد غذائية',
      cargoDesc: 'ألبان وزبادي وعصائر مبردة',
      cargoWeight: '5 طن',
      clientName: 'شركة الهناء للألبان',
      clientType: 'merchant',
      clientId: 'USR-7833',
      fromLocation: 'الحديدة (الكيلو 16)',
      toLocation: 'صنعاء (الفرع الرئيسي دار سلم)',
      province: 'الحديدة / صنعاء',
      detailedAddress: 'مصنع الألبان كيلو 16 ← ثلاجات الشركة المركزية',
      scope: 'between',
      pickupDate: '2026/09/22 - 04:00 ص',
      deliveryDate: '2026/09/22 - 01:00 م',
      vehicleType: 'شاحنة',
      bodyType: 'ثلاجة تبريد (Thermo King)',
      requiredCapacity: '6 طن',
      capacityUnit: 'طن',
      targetProvider: 'سائق',
      suggestedPrice: '210,000',
      status: 'draft', // مسودة
      createdAt: '2026/09/20',
      updatedAt: '2026/09/20',
      clientNotes: 'درجة حرارة الصندوق لا تتجاوز 4 درجات مئوية.',
      offers: []
    },
    {
      id: 'TR-1054',
      cargoId: 'LD-1038',
      cargoType: 'بضائع تجارية',
      cargoDesc: 'قطع غيار سيارات وإطارات',
      cargoWeight: '4 طن',
      clientName: 'مركز الجزيرة لقطع الغيار',
      clientType: 'merchant',
      clientId: 'USR-6541',
      fromLocation: 'صنعاء (شارع خولان)',
      toLocation: 'مأرب (المدينة - المجمع)',
      province: 'صنعاء / مأرب',
      detailedAddress: 'شارع خولان قرب جسر النصر ← شارع مأرب العام',
      scope: 'between',
      pickupDate: '2026/09/23 - 07:00 ص',
      deliveryDate: '2026/09/23 - 05:00 م',
      vehicleType: 'دينا',
      bodyType: 'صندوق مغطى',
      requiredCapacity: '5 طن',
      capacityUnit: 'طن',
      targetProvider: 'سائق',
      suggestedPrice: '180,000',
      status: 'cancelled', // ملغي
      createdAt: '2026/09/17',
      updatedAt: '2026/09/18',
      clientNotes: 'ألغي الطلب من قبل التاجر لتأجيل شحنة الميناء.',
      offers: []
    },
    {
      id: 'TR-1053',
      cargoId: 'LD-1037',
      cargoType: 'أثاث منزلي',
      cargoDesc: 'نقل عفش وأجهزة منزلية كاملة',
      cargoWeight: '2 طن',
      clientName: 'طارق عبد الجليل',
      clientType: 'citizen',
      clientId: 'USR-1144',
      fromLocation: 'إب (شارع تعز)',
      toLocation: 'يريم (الدائري)',
      province: 'إب',
      detailedAddress: 'شارع تعز عمارة الصقر ← يريم الدائري الغربي',
      scope: 'inside',
      pickupDate: '2026/09/21 - 09:00 ص',
      deliveryDate: '2026/09/21 - 01:00 م',
      vehicleType: 'دينا',
      bodyType: 'مغلق',
      requiredCapacity: '3 طن',
      capacityUnit: 'طن',
      targetProvider: 'سائق',
      suggestedPrice: '45,000',
      status: 'closed', // مغلق
      createdAt: '2026/09/15',
      updatedAt: '2026/09/17',
      clientNotes: 'تم الإغلاق لانتهاء مدة صلاحية الطلب دون اتفاق.',
      offers: []
    },
    {
      id: 'TR-1052',
      cargoId: 'LD-1036',
      cargoType: 'مواد أخرى',
      cargoDesc: 'معدات وأدوات ورش ومولدات',
      cargoWeight: '7 طن',
      clientName: 'مؤسسة سبأ للخدمات البترولية',
      clientType: 'merchant',
      clientId: 'USR-8349',
      fromLocation: 'صنعاء (عصر)',
      toLocation: 'شبوة (عتق)',
      province: 'صنعاء / شبوة',
      detailedAddress: 'مخازن عصر الصناعية ← عتق الشارع العام مفرق نصاب',
      scope: 'between',
      pickupDate: '2026/09/26 - 06:00 ص',
      deliveryDate: '2026/09/27 - 02:00 م',
      vehicleType: 'شاحنة',
      bodyType: 'سطحة رافعة (كرين)',
      requiredCapacity: '10 طن',
      capacityUnit: 'طن',
      targetProvider: 'مكتب / شركة نقل',
      suggestedPrice: '480,000',
      status: 'published',
      createdAt: '2026/09/19',
      updatedAt: '2026/09/20',
      clientNotes: 'حمولة ثقيلة تتطلب حبال ربط معتمدة وسائق خبير.',
      offers: []
    },
    {
      id: 'TR-1051',
      cargoId: 'LD-1035',
      cargoType: 'بضائع تجارية',
      cargoDesc: 'ملابس وأقمشة مستوردة',
      cargoWeight: '3 طن',
      clientName: 'متاجر الخليج للأزياء',
      clientType: 'merchant',
      clientId: 'USR-5120',
      fromLocation: 'عدن (كريتر)',
      toLocation: 'تعز (شارع جمال)',
      province: 'عدن / تعز',
      detailedAddress: 'سوق كريتر التجاري ← شارع جمال وسط المدينة',
      scope: 'between',
      pickupDate: '2026/09/23 - 08:00 ص',
      deliveryDate: '2026/09/23 - 06:00 م',
      vehicleType: 'دينا',
      bodyType: 'صندوق مقفل ومحكم',
      requiredCapacity: '4 طن',
      capacityUnit: 'طن',
      targetProvider: 'سائق',
      suggestedPrice: '140,000',
      status: 'waiting',
      createdAt: '2026/09/19',
      updatedAt: '2026/09/20',
      clientNotes: 'بضائع خفيفة سريعة النقل ومحمية من الرطوبة والأمطار.',
      offers: []
    },
    {
      id: 'TR-1050',
      cargoId: 'LD-1034',
      cargoType: 'مواد غذائية',
      cargoDesc: 'تمور ومكسرات وزيوت بلدي',
      cargoWeight: '2.5 طن',
      clientName: 'محلات الواحة للتمور',
      clientType: 'merchant',
      clientId: 'USR-4819',
      fromLocation: 'سيئون (السوق القديم)',
      toLocation: 'صنعاء (باب اليمن)',
      province: 'حضرموت / صنعاء',
      detailedAddress: 'سوق سيئون للتمور ← باب اليمن مركز الحبوب',
      scope: 'between',
      pickupDate: '2026/09/24 - 05:00 ص',
      deliveryDate: '2026/09/25 - 12:00 م',
      vehicleType: 'دينا',
      bodyType: 'مغطى بشراع عازل',
      requiredCapacity: '3.5 طن',
      capacityUnit: 'طن',
      targetProvider: 'سائق',
      suggestedPrice: '230,000',
      status: 'has-offers',
      createdAt: '2026/09/18',
      updatedAt: '2026/09/20',
      clientNotes: 'بضائع غذائية يمنية فاخرة تتطلب حماية من الغبار والحرارة.',
      offers: [
        {
          id: 'OFF-601',
          providerName: 'صادق المريسي',
          providerType: 'سائق',
          providerPhone: '773344556',
          price: '220,000',
          time: 'منذ ساعة',
          notes: 'دينا تويوتا حديثة جاهزة وسيتم تغليف الصندوق بشراعين.',
          status: 'قيد المراجعة'
        }
      ]
    }
  ];

  // حالة الشاشة وإدارة المتغيرات
  const state = {
    requests: JSON.parse(JSON.stringify(INITIAL_REQUESTS)),
    filters: {
      search: '',
      status: 'all',
      clientType: 'all',
      targetProvider: 'all',
      vehicleType: 'all',
      scope: 'all'
    },
    pagination: {
      currentPage: 1,
      itemsPerPage: 10
    },
    currentViewStatus: 'default', // 'default', 'loading', 'error'
    selectedRequest: null
  };

  /**
   * ترجمات وتسميات الحالات والشارات
   */
  const STATUS_CONFIG = {
    'draft': { label: 'مسودة', className: 'req-status-draft' },
    'published': { label: 'منشور', className: 'req-status-published' },
    'waiting': { label: 'بانتظار العروض', className: 'req-status-waiting' },
    'has-offers': { label: 'توجد عروض', className: 'req-status-has-offers' },
    'negotiating': { label: 'قيد التفاوض', className: 'req-status-negotiating' },
    'agreed': { label: 'تم الاتفاق', className: 'req-status-agreed' },
    'in-progress': { label: 'قيد التنفيذ', className: 'req-status-in-progress' },
    'completed': { label: 'مكتمل', className: 'req-status-completed' },
    'cancelled': { label: 'ملغي', className: 'req-status-cancelled' },
    'closed': { label: 'مغلق', className: 'req-status-closed' }
  };

  /**
   * حسابات مؤشرات الأداء (KPIs)
   */
  function calculateKPIs() {
    const total = 64; // Demo baseline target
    const published = 18;
    const waiting = 11;
    const negotiating = 7;
    const inProgress = 12;

    // احتساب التغيرات الفعلية المضافة أو الملغاة
    const currentList = state.requests;
    const activePublished = currentList.filter(r => r.status === 'published').length;
    const activeWaiting = currentList.filter(r => r.status === 'waiting' || r.status === 'has-offers').length;
    const activeNegotiating = currentList.filter(r => r.status === 'negotiating').length;
    const activeProgress = currentList.filter(r => r.status === 'in-progress').length;

    return {
      total: Math.max(total, currentList.length),
      published: published + (activePublished - 3),
      waiting: waiting + (activeWaiting - 4),
      negotiating: negotiating + (activeNegotiating - 1),
      inProgress: inProgress + (activeProgress - 1)
    };
  }

  /**
   * بناء واجهة الشاشة الرئيسية
   */
  function renderMainView() {
    const container = document.getElementById('viewTransportRequests');
    if (!container) return;

    const kpis = calculateKPIs();

    container.innerHTML = `
      <div class="requests-page-wrapper">
        <!-- 1. رأس الصفحة والمسار والأزرار -->
        <div class="requests-page-header">
          <div class="requests-title-area">
            <div class="breadcrumb" style="margin-bottom: 6px;">
              <a href="#dashboard">الرئيسية</a>
              <span class="separator">/</span>
              <span>عمليات النقل</span>
              <span class="separator">/</span>
              <span class="current">طلبات النقل</span>
            </div>
            <div class="requests-title-row">
              <h1 class="requests-page-title">طلبات النقل</h1>
              <span class="requests-count-badge" id="reqCountBadge">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M9 17H5a2 2 0 0 0-2 2 2 2 0 0 0 2 2h2"></path>
                  <path d="M19 17h2a2 2 0 0 0 2-2 2 2 0 0 0-2-2h-2"></path>
                  <path d="M14 9V5a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v4"></path>
                </svg>
                64 طلب نقل
              </span>
            </div>
            <p class="requests-page-desc">متابعة وإدارة طلبات النقل المنشورة ومراحلها وحالات التفاوض والاتفاق والتنفيذ في منصة حمولة.</p>
          </div>

          <div class="requests-header-actions">
            <button class="btn btn-secondary btn-sm" id="btnReqRefresh" title="تحديث البيانات">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/>
              </svg>
              <span>تحديث البيانات</span>
            </button>
            <button class="btn btn-secondary btn-sm" id="btnReqExport" title="تصدير البيانات">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="7 10 12 15 17 10"/>
                <line x1="12" y1="15" x2="12" y2="3"/>
              </svg>
              <span>تصدير البيانات</span>
            </button>
            <button class="btn btn-outline btn-sm" id="btnReqSimLoading" title="محاكاة التحميل">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"/>
                <polyline points="12 6 12 12 16 14"/>
              </svg>
              <span>محاكاة التحميل</span>
            </button>
            <button class="btn btn-outline btn-sm" id="btnReqSimError" title="محاكاة خطأ">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <polygon points="7.86 2 16.14 2 22 7.86 22 16.14 16.14 22 7.86 22 2 16.14 2 7.86 7.86 2"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              <span>محاكاة خطأ</span>
            </button>
          </div>
        </div>

        <!-- 2. بطاقات المؤشرات (5 KPI Cards) -->
        <div class="requests-kpi-grid">
          <div class="requests-kpi-card kpi-total">
            <div class="requests-kpi-header">
              <span class="requests-kpi-title">إجمالي طلبات النقل</span>
              <div class="requests-kpi-icon">📋</div>
            </div>
            <div class="requests-kpi-value" id="kpiReqTotal">${kpis.total}</div>
            <div class="requests-kpi-subtitle">كافة طلبات النقل المسجلة بالمنصة</div>
          </div>

          <div class="requests-kpi-card kpi-published">
            <div class="requests-kpi-header">
              <span class="requests-kpi-title">طلبات منشورة</span>
              <div class="requests-kpi-icon">📢</div>
            </div>
            <div class="requests-kpi-value" id="kpiReqPublished">${kpis.published}</div>
            <div class="requests-kpi-subtitle">متاحة حالياً للسائقين والشركات</div>
          </div>

          <div class="requests-kpi-card kpi-waiting">
            <div class="requests-kpi-header">
              <span class="requests-kpi-title">بانتظار العروض</span>
              <div class="requests-kpi-icon">⏳</div>
            </div>
            <div class="requests-kpi-value" id="kpiReqWaiting">${kpis.waiting}</div>
            <div class="requests-kpi-subtitle">تم نشرها وبانتظار تقديم التسعيرات</div>
          </div>

          <div class="requests-kpi-card kpi-negotiating">
            <div class="requests-kpi-header">
              <span class="requests-kpi-title">قيد التفاوض</span>
              <div class="requests-kpi-icon">💬</div>
            </div>
            <div class="requests-kpi-value" id="kpiReqNegotiating">${kpis.negotiating}</div>
            <div class="requests-kpi-subtitle">محادثات أسعار جارية بين الطرفين</div>
          </div>

          <div class="requests-kpi-card kpi-progress">
            <div class="requests-kpi-header">
              <span class="requests-kpi-title">قيد التنفيذ</span>
              <div class="requests-kpi-icon">🚚</div>
            </div>
            <div class="requests-kpi-value" id="kpiReqProgress">${kpis.inProgress}</div>
            <div class="requests-kpi-subtitle">رحلات قائمة تم الاتفاق عليها</div>
          </div>
        </div>

        <!-- 3. بطاقة البحث والتصفية -->
        <div class="requests-filter-card">
          <div class="requests-filter-grid">
            <div class="requests-filter-group">
              <label class="requests-filter-label" for="reqSearchInput">البحث السريع</label>
              <div class="requests-search-box">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <circle cx="11" cy="11" r="8"></circle>
                  <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <input type="text" id="reqSearchInput" class="requests-search-input" 
                       placeholder="ابحث برقم الطلب أو رقم الحمولة أو اسم طالب الخدمة..." 
                       value="${state.filters.search}">
              </div>
            </div>

            <div class="requests-filter-group">
              <label class="requests-filter-label" for="reqFilterStatus">حالة الطلب</label>
              <select id="reqFilterStatus" class="requests-select">
                <option value="all">الكل</option>
                <option value="draft">مسودة</option>
                <option value="published">منشور</option>
                <option value="waiting">بانتظار العروض</option>
                <option value="has-offers">توجد عروض</option>
                <option value="negotiating">قيد التفاوض</option>
                <option value="agreed">تم الاتفاق</option>
                <option value="in-progress">قيد التنفيذ</option>
                <option value="completed">مكتمل</option>
                <option value="cancelled">ملغي</option>
                <option value="closed">مغلق</option>
              </select>
            </div>

            <div class="requests-filter-group">
              <label class="requests-filter-label" for="reqFilterClientType">نوع طالب الخدمة</label>
              <select id="reqFilterClientType" class="requests-select">
                <option value="all">الكل</option>
                <option value="citizen">مواطن</option>
                <option value="merchant">تاجر</option>
              </select>
            </div>

            <div class="requests-filter-group">
              <label class="requests-filter-label" for="reqFilterTarget">نوع مقدم الخدمة المستهدف</label>
              <select id="reqFilterTarget" class="requests-select">
                <option value="all">الكل</option>
                <option value="سائق">سائق</option>
                <option value="مكتب / شركة نقل">مكتب / شركة نقل</option>
              </select>
            </div>

            <div class="requests-filter-group">
              <label class="requests-filter-label" for="reqFilterVehicle">نوع المركبة</label>
              <select id="reqFilterVehicle" class="requests-select">
                <option value="all">الكل</option>
                <option value="شاحنة">شاحنة</option>
                <option value="دينا">دينا</option>
                <option value="قلاب">قلاب</option>
                <option value="ناقلة">ناقلة</option>
                <option value="مركبة أخرى">مركبة أخرى</option>
              </select>
            </div>

            <div class="requests-filter-group">
              <label class="requests-filter-label" for="reqFilterScope">نطاق النقل</label>
              <select id="reqFilterScope" class="requests-select">
                <option value="all">الكل</option>
                <option value="inside">داخل المحافظة</option>
                <option value="between">بين المحافظات</option>
              </select>
            </div>

            <div class="requests-filter-actions">
              <button class="btn btn-primary btn-sm" id="btnReqApplyFilter" style="height: 40px;">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
                </svg>
                <span>تصفية</span>
              </button>
              <button class="btn btn-secondary btn-sm" id="btnReqResetFilter" style="height: 40px;" title="إعادة ضبط الفلاتر">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path>
                  <path d="M3 3v5h5"></path>
                </svg>
                <span>إعادة ضبط</span>
              </button>
            </div>
          </div>
        </div>

        <!-- 4. جدول طلبات النقل (11 عموداً) -->
        <div class="requests-table-container">
          <div class="requests-table-scroll">
            <table class="requests-table" id="transportRequestsTable">
              <thead>
                <tr>
                  <th>رقم الطلب</th>
                  <th>رقم الحمولة</th>
                  <th>طالب الخدمة</th>
                  <th>نوع المستخدم</th>
                  <th>من</th>
                  <th>إلى</th>
                  <th>موعد التحميل</th>
                  <th>نوع المركبة المطلوب</th>
                  <th>السعر المقترح</th>
                  <th>حالة الطلب</th>
                  <th style="text-align: center;">الإجراءات</th>
                </tr>
              </thead>
              <tbody id="requestsTableBody">
                <!-- الصفوف تضاف ديناميكياً هنا -->
              </tbody>
            </table>
          </div>

          <!-- شريط الترقيم والتذييل -->
          <div class="card-footer" style="display: flex; justify-content: space-between; align-items: center; padding: 14px 20px; border-top: 1px solid var(--border-color);" id="reqTableFooter">
            <span class="text-muted" style="font-size: 13px;" id="reqPaginationInfo">عرض 1–10 من 64 طلب نقل</span>
            <div class="pagination" id="reqPaginationControls">
              <!-- أزرار الصفحات -->
            </div>
          </div>
        </div>
      </div>
    `;

    bindHeaderAndFilterEvents();
    renderTableContent();
  }

  /**
   * ربط أحداث الأزرار والفلاتر العلوية
   */
  function bindHeaderAndFilterEvents() {
    // 1. تحديث البيانات مع Spinner
    const btnRefresh = document.getElementById('btnReqRefresh');
    if (btnRefresh) {
      btnRefresh.addEventListener('click', () => {
        const originalHtml = btnRefresh.innerHTML;
        btnRefresh.innerHTML = `
          <svg class="spin-animation" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/>
          </svg>
          <span>جاري التحديث...</span>
        `;
        btnRefresh.disabled = true;

        setTimeout(() => {
          btnRefresh.innerHTML = originalHtml;
          btnRefresh.disabled = false;
          renderTableContent();
          if (window.HamoulaToast) {
            window.HamoulaToast.show('تم تحديث بيانات طلبات النقل.', 'success');
          }
        }, 600);
      });
    }

    // 2. تصدير البيانات
    const btnExport = document.getElementById('btnReqExport');
    if (btnExport) {
      btnExport.addEventListener('click', () => {
        if (window.HamoulaToast) {
          window.HamoulaToast.show('تم تصدير سجل طلبات النقل بتنسيق CSV بنجاح.', 'success');
        }
      });
    }

    // 3. محاكاة التحميل (Skeletons)
    const btnSimLoading = document.getElementById('btnReqSimLoading');
    if (btnSimLoading) {
      btnSimLoading.addEventListener('click', () => {
        state.currentViewStatus = 'loading';
        renderTableContent();
        setTimeout(() => {
          state.currentViewStatus = 'default';
          renderTableContent();
        }, 1500);
      });
    }

    // 4. محاكاة الخطأ
    const btnSimError = document.getElementById('btnReqSimError');
    if (btnSimError) {
      btnSimError.addEventListener('click', () => {
        state.currentViewStatus = 'error';
        renderTableContent();
      });
    }

    // 5. البحث الفوري والضغط على Enter
    const searchInput = document.getElementById('reqSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        state.filters.search = e.target.value.trim();
        state.pagination.currentPage = 1;
        renderTableContent();
      });
    }

    // 6. الفلاتر المنسدلة
    const statusSelect = document.getElementById('reqFilterStatus');
    if (statusSelect) {
      statusSelect.addEventListener('change', (e) => {
        state.filters.status = e.target.value;
        state.pagination.currentPage = 1;
        renderTableContent();
      });
    }

    const clientTypeSelect = document.getElementById('reqFilterClientType');
    if (clientTypeSelect) {
      clientTypeSelect.addEventListener('change', (e) => {
        state.filters.clientType = e.target.value;
        state.pagination.currentPage = 1;
        renderTableContent();
      });
    }

    const targetSelect = document.getElementById('reqFilterTarget');
    if (targetSelect) {
      targetSelect.addEventListener('change', (e) => {
        state.filters.targetProvider = e.target.value;
        state.pagination.currentPage = 1;
        renderTableContent();
      });
    }

    const vehicleSelect = document.getElementById('reqFilterVehicle');
    if (vehicleSelect) {
      vehicleSelect.addEventListener('change', (e) => {
        state.filters.vehicleType = e.target.value;
        state.pagination.currentPage = 1;
        renderTableContent();
      });
    }

    const scopeSelect = document.getElementById('reqFilterScope');
    if (scopeSelect) {
      scopeSelect.addEventListener('change', (e) => {
        state.filters.scope = e.target.value;
        state.pagination.currentPage = 1;
        renderTableContent();
      });
    }

    // 7. زر التصفية
    const btnApply = document.getElementById('btnReqApplyFilter');
    if (btnApply) {
      btnApply.addEventListener('click', () => {
        state.pagination.currentPage = 1;
        renderTableContent();
      });
    }

    // 8. زر إعادة الضبط
    const btnReset = document.getElementById('btnReqResetFilter');
    if (btnReset) {
      btnReset.addEventListener('click', () => {
        state.filters = {
          search: '',
          status: 'all',
          clientType: 'all',
          targetProvider: 'all',
          vehicleType: 'all',
          scope: 'all'
        };
        if (searchInput) searchInput.value = '';
        if (statusSelect) statusSelect.value = 'all';
        if (clientTypeSelect) clientTypeSelect.value = 'all';
        if (targetSelect) targetSelect.value = 'all';
        if (vehicleSelect) vehicleSelect.value = 'all';
        if (scopeSelect) scopeSelect.value = 'all';
        state.pagination.currentPage = 1;
        renderTableContent();
        if (window.HamoulaToast) {
          window.HamoulaToast.show('تمت إعادة ضبط خيارات التصفية.', 'info');
        }
      });
    }
  }

  /**
   * فلترة البيانات وتطبيق المعايير
   */
  function getFilteredRequests() {
    return state.requests.filter(req => {
      // 1. البحث النصي
      if (state.filters.search) {
        const q = state.filters.search.toLowerCase();
        const matchId = req.id.toLowerCase().includes(q);
        const matchCargoId = req.cargoId.toLowerCase().includes(q);
        const matchClient = req.clientName.toLowerCase().includes(q);
        const matchCargoDesc = (req.cargoDesc || '').toLowerCase().includes(q);
        if (!matchId && !matchCargoId && !matchClient && !matchCargoDesc) {
          return false;
        }
      }

      // 2. حالة الطلب
      if (state.filters.status !== 'all') {
        if (req.status !== state.filters.status) return false;
      }

      // 3. نوع طالب الخدمة
      if (state.filters.clientType !== 'all') {
        if (req.clientType !== state.filters.clientType) return false;
      }

      // 4. نوع مقدم الخدمة المستهدف
      if (state.filters.targetProvider !== 'all') {
        if (req.targetProvider !== state.filters.targetProvider) return false;
      }

      // 5. نوع المركبة
      if (state.filters.vehicleType !== 'all') {
        if (state.filters.vehicleType === 'مركبة أخرى') {
          if (['شاحنة', 'دينا', 'قلاب', 'ناقلة'].includes(req.vehicleType)) return false;
        } else {
          if (req.vehicleType !== state.filters.vehicleType) return false;
        }
      }

      // 6. نطاق النقل
      if (state.filters.scope !== 'all') {
        if (req.scope !== state.filters.scope) return false;
      }

      return true;
    });
  }

  /**
   * رسم محتوى الجدول بناءً على الحالة الحالية
   */
  function renderTableContent() {
    const tbody = document.getElementById('requestsTableBody');
    const footer = document.getElementById('reqTableFooter');
    if (!tbody) return;

    // 1. حالة التحميل (Loading Skeletons)
    if (state.currentViewStatus === 'loading') {
      let skeletonRows = '';
      for (let i = 0; i < 6; i++) {
        skeletonRows += `
          <tr class="requests-skeleton-row">
            <td><div class="requests-skeleton-bar" style="width: 70px;"></div></td>
            <td><div class="requests-skeleton-bar" style="width: 75px;"></div></td>
            <td><div class="requests-skeleton-bar" style="width: 110px;"></div></td>
            <td><div class="requests-skeleton-bar" style="width: 60px;"></div></td>
            <td><div class="requests-skeleton-bar" style="width: 90px;"></div></td>
            <td><div class="requests-skeleton-bar" style="width: 90px;"></div></td>
            <td><div class="requests-skeleton-bar" style="width: 120px;"></div></td>
            <td><div class="requests-skeleton-bar" style="width: 70px;"></div></td>
            <td><div class="requests-skeleton-bar" style="width: 80px;"></div></td>
            <td><div class="requests-skeleton-bar" style="width: 80px;"></div></td>
            <td><div class="requests-skeleton-bar" style="width: 100px;"></div></td>
          </tr>
        `;
      }
      tbody.innerHTML = skeletonRows;
      if (footer) footer.style.display = 'none';
      return;
    }

    // 2. حالة الخطأ (Error State)
    if (state.currentViewStatus === 'error') {
      tbody.innerHTML = `
        <tr>
          <td colspan="11" style="padding: 0;">
            <div class="requests-error-state">
              <div class="requests-error-icon">⚠️</div>
              <div class="requests-error-title">تعذر تحميل بيانات طلبات النقل.</div>
              <div class="requests-error-desc">حدث خطأ أثناء الاتصال بقاعدة بيانات عمليات النقل. يرجى المحاولة مرة أخرى.</div>
              <button class="btn btn-primary btn-sm" id="btnReqRetry">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"/>
                </svg>
                <span>إعادة المحاولة</span>
              </button>
            </div>
          </td>
        </tr>
      `;
      if (footer) footer.style.display = 'none';

      const btnRetry = document.getElementById('btnReqRetry');
      if (btnRetry) {
        btnRetry.addEventListener('click', () => {
          state.currentViewStatus = 'default';
          renderTableContent();
          if (window.HamoulaToast) {
            window.HamoulaToast.show('تم استرجاع البيانات بنجاح.', 'success');
          }
        });
      }
      return;
    }

    // 3. الحالة الطبيعية وعرض البيانات
    const filtered = getFilteredRequests();
    const totalItems = filtered.length;

    if (totalItems === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="11" style="padding: 0;">
            <div class="requests-empty-state">
              <div class="requests-empty-icon">🔍</div>
              <div class="requests-empty-title">لا توجد طلبات نقل مطابقة لخيارات البحث والتصفية.</div>
              <div class="requests-empty-desc">جرّب تغيير كلمات البحث أو إعادة ضبط الفلاتر لعرض طلبات النقل المتاحة.</div>
              <button class="btn btn-secondary btn-sm" id="btnReqEmptyReset">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path>
                  <path d="M3 3v5h5"></path>
                </svg>
                <span>إعادة ضبط التصفية</span>
              </button>
            </div>
          </td>
        </tr>
      `;
      if (footer) footer.style.display = 'none';

      const btnEmptyReset = document.getElementById('btnReqEmptyReset');
      if (btnEmptyReset) {
        btnEmptyReset.addEventListener('click', () => {
          const resetBtn = document.getElementById('btnReqResetFilter');
          if (resetBtn) resetBtn.click();
        });
      }
      return;
    }

    if (footer) footer.style.display = 'flex';

    // حسابات الترقيم
    const itemsPerPage = state.pagination.itemsPerPage;
    const totalPages = Math.ceil(totalItems / itemsPerPage);
    if (state.pagination.currentPage > totalPages) {
      state.pagination.currentPage = 1;
    }
    const startIndex = (state.pagination.currentPage - 1) * itemsPerPage;
    const pageItems = filtered.slice(startIndex, startIndex + itemsPerPage);

    // توليد صفوف الجدول
    let rowsHtml = '';
    pageItems.forEach(req => {
      const statusConf = STATUS_CONFIG[req.status] || { label: req.status, className: 'req-status-draft' };
      const userBadgeClass = req.clientType === 'citizen' ? 'citizen' : 'merchant';
      const userBadgeLabel = req.clientType === 'citizen' ? 'مواطن' : 'تاجر';

      // أزرار الإجراءات حسب الحالة
      let contextualAction = '';
      if (req.status === 'published') {
        contextualAction = `
          <button class="req-btn-action req-btn-details" onclick="window.HamoulaTransportRequests.openDetailsModal('${req.id}')" title="عرض تفاصيل الطلب">
            عرض الطلب
          </button>
        `;
      } else if (req.status === 'has-offers') {
        contextualAction = `
          <button class="req-btn-action req-btn-offers" onclick="window.HamoulaTransportRequests.openOffersModal('${req.id}')" title="عرض العروض المقدمة">
            عرض العروض (${req.offers.length})
          </button>
        `;
      } else if (req.status === 'negotiating') {
        contextualAction = `
          <button class="req-btn-action req-btn-negotiate" onclick="window.HamoulaTransportRequests.openNegotiationModal('${req.id}')" title="متابعة مسار التفاوض">
            متابعة التفاوض
          </button>
        `;
      } else if (req.status === 'agreed') {
        contextualAction = `
          <button class="req-btn-action req-btn-agreement" onclick="window.HamoulaTransportRequests.openAgreementModal('${req.id}')" title="عرض بيانات الاتفاق">
            عرض الاتفاق
          </button>
        `;
      } else if (req.status === 'in-progress' || req.status === 'completed') {
        contextualAction = `
          <button class="req-btn-action req-btn-trip" onclick="window.HamoulaTransportRequests.viewTrip('${req.tripId || 'TRIP-900'}')" title="الانتقال لمراقبة الرحلة">
            عرض الرحلة
          </button>
        `;
      }

      // خيار الإلغاء إذا كانت الحالة تسمح بذلك
      let cancelAction = '';
      if (['draft', 'published', 'waiting', 'has-offers', 'negotiating'].includes(req.status)) {
        cancelAction = `
          <button class="req-btn-action req-btn-cancel" onclick="window.HamoulaTransportRequests.openCancelModal('${req.id}')" title="إلغاء طلب النقل">
            إلغاء
          </button>
        `;
      }

      rowsHtml += `
        <tr>
          <!-- 1. رقم الطلب -->
          <td>
            <span class="request-code-badge">${req.id}</span>
          </td>

          <!-- 2. رقم الحمولة (رابط للحمولة) -->
          <td>
            <a href="javascript:void(0)" class="cargo-link-btn" onclick="window.HamoulaTransportRequests.viewCargo('${req.cargoId}')" title="عرض تفاصيل الحمولة في شاشة الحمولات">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
              </svg>
              ${req.cargoId}
            </a>
          </td>

          <!-- 3. طالب الخدمة -->
          <td>
            <div style="font-weight: 700; color: var(--text-primary); font-size: 13px;">${req.clientName}</div>
            <div style="font-size: 11px; color: var(--text-muted);">${req.clientId}</div>
          </td>

          <!-- 4. نوع المستخدم -->
          <td>
            <span class="req-user-badge ${userBadgeClass}">${userBadgeLabel}</span>
          </td>

          <!-- 5. من -->
          <td>
            <div class="req-route-tag">
              <span class="req-route-dot from"></span>
              <span>${req.fromLocation}</span>
            </div>
          </td>

          <!-- 6. إلى -->
          <td>
            <div class="req-route-tag">
              <span class="req-route-dot to"></span>
              <span>${req.toLocation}</span>
            </div>
          </td>

          <!-- 7. موعد التحميل -->
          <td>
            <div style="font-size: 12px; font-weight: 600; color: var(--text-primary); white-space: nowrap;">
              ${req.pickupDate}
            </div>
          </td>

          <!-- 8. نوع المركبة المطلوب -->
          <td>
            <span class="req-vehicle-tag">
              🚚 ${req.vehicleType}
            </span>
          </td>

          <!-- 9. السعر المقترح -->
          <td>
            <div class="req-price-tag">
              <span>${req.suggestedPrice}</span>
              <span class="req-price-currency">ريال</span>
            </div>
          </td>

          <!-- 10. حالة الطلب -->
          <td>
            <span class="req-status-badge ${statusConf.className}">
              <span class="req-status-dot"></span>
              ${statusConf.label}
            </span>
          </td>

          <!-- 11. الإجراءات -->
          <td>
            <div class="req-actions-group">
              <button class="req-btn-action req-btn-details" onclick="window.HamoulaTransportRequests.openDetailsModal('${req.id}')" title="عرض التفاصيل الكاملة">
                عرض التفاصيل
              </button>
              ${contextualAction}
              ${cancelAction}
            </div>
          </td>
        </tr>
      `;
    });

    tbody.innerHTML = rowsHtml;

    // تحديث الترقيم
    updatePaginationControls(totalItems, startIndex, pageItems.length, totalPages);
  }

  /**
   * تحديث أزرار ونص الترقيم
   */
  function updatePaginationControls(totalItems, startIndex, currentCount, totalPages) {
    const infoEl = document.getElementById('reqPaginationInfo');
    const controlsEl = document.getElementById('reqPaginationControls');
    if (!infoEl || !controlsEl) return;

    const fromNum = totalItems > 0 ? startIndex + 1 : 0;
    const toNum = startIndex + currentCount;
    infoEl.textContent = `عرض ${fromNum}–${toNum} من 64 طلب نقل`;

    let paginationHtml = `
      <button class="page-btn" ${state.pagination.currentPage === 1 ? 'disabled' : ''} onclick="window.HamoulaTransportRequests.changePage(${state.pagination.currentPage - 1})">
        السابق
      </button>
    `;

    for (let p = 1; p <= totalPages; p++) {
      if (p === 1 || p === totalPages || Math.abs(p - state.pagination.currentPage) <= 1) {
        paginationHtml += `
          <button class="page-btn ${p === state.pagination.currentPage ? 'active' : ''}" onclick="window.HamoulaTransportRequests.changePage(${p})">
            ${p}
          </button>
        `;
      } else if (p === 2 && state.pagination.currentPage > 3) {
        paginationHtml += `<span style="padding: 0 4px; color: var(--text-muted);">...</span>`;
      } else if (p === totalPages - 1 && state.pagination.currentPage < totalPages - 2) {
        paginationHtml += `<span style="padding: 0 4px; color: var(--text-muted);">...</span>`;
      }
    }

    paginationHtml += `
      <button class="page-btn" ${state.pagination.currentPage === totalPages ? 'disabled' : ''} onclick="window.HamoulaTransportRequests.changePage(${state.pagination.currentPage + 1})">
        التالي
      </button>
    `;

    controlsEl.innerHTML = paginationHtml;
  }

  /**
   * تغيير الصفحة
   */
  function changePage(page) {
    state.pagination.currentPage = page;
    renderTableContent();
    const tableEl = document.getElementById('transportRequestsTable');
    if (tableEl) {
      tableEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }

  /**
   * 1. فتح نافذة تفاصيل طلب النقل (7 أقسام منظمة)
   */
  function openDetailsModal(requestId) {
    const req = state.requests.find(r => r.id === requestId);
    if (!req) return;

    state.selectedRequest = req;
    const statusConf = STATUS_CONFIG[req.status] || { label: req.status, className: 'req-status-draft' };

    const bodyEl = document.getElementById('transportRequestDetailsBody');
    if (bodyEl) {
      bodyEl.innerHTML = `
        <div class="req-details-grid">
          <!-- 1. بيانات الطلب -->
          <div class="req-details-section">
            <div class="req-section-title">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
              <span>بيانات الطلب</span>
            </div>
            <div class="req-fields-row">
              <div class="req-field-item">
                <span class="req-field-label">رقم الطلب</span>
                <span class="req-field-value" style="color: var(--primary); font-family: monospace; font-weight: 800;">${req.id}</span>
              </div>
              <div class="req-field-item">
                <span class="req-field-label">حالة الطلب</span>
                <span class="req-field-value">
                  <span class="req-status-badge ${statusConf.className}">${statusConf.label}</span>
                </span>
              </div>
              <div class="req-field-item">
                <span class="req-field-label">تاريخ إنشاء الطلب</span>
                <span class="req-field-value">${req.createdAt}</span>
              </div>
              <div class="req-field-item">
                <span class="req-field-label">آخر تحديث</span>
                <span class="req-field-value">${req.updatedAt}</span>
              </div>
            </div>
          </div>

          <!-- 2. بيانات الحمولة المرتبطة -->
          <div class="req-details-section">
            <div class="req-section-title">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path></svg>
              <span>بيانات الحمولة المرتبطة</span>
            </div>
            <div class="req-fields-row">
              <div class="req-field-item">
                <span class="req-field-label">رقم الحمولة</span>
                <span class="req-field-value">
                  <button class="cargo-link-btn" onclick="window.HamoulaTransportRequests.viewCargo('${req.cargoId}')" title="الانتقال للحمولة">
                    🔗 ${req.cargoId}
                  </button>
                </span>
              </div>
              <div class="req-field-item">
                <span class="req-field-label">نوع الحمولة</span>
                <span class="req-field-value">${req.cargoType}</span>
              </div>
              <div class="req-field-item">
                <span class="req-field-label">الوزن / الكمية</span>
                <span class="req-field-value">${req.cargoWeight}</span>
              </div>
              <div class="req-field-item" style="grid-column: 1 / -1;">
                <span class="req-field-label">وصف الحمولة</span>
                <span class="req-field-value">${req.cargoDesc}</span>
              </div>
            </div>
          </div>

          <!-- 3. طالب الخدمة -->
          <div class="req-details-section">
            <div class="req-section-title">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
              <span>طالب الخدمة</span>
            </div>
            <div class="req-fields-row">
              <div class="req-field-item">
                <span class="req-field-label">اسم طالب الخدمة</span>
                <span class="req-field-value" style="font-weight: 700;">${req.clientName}</span>
              </div>
              <div class="req-field-item">
                <span class="req-field-label">نوع المستخدم</span>
                <span class="req-field-value">
                  <span class="req-user-badge ${req.clientType === 'citizen' ? 'citizen' : 'merchant'}">
                    ${req.clientType === 'citizen' ? 'مواطن' : 'تاجر'}
                  </span>
                </span>
              </div>
              <div class="req-field-item">
                <span class="req-field-label">معرف الحساب</span>
                <span class="req-field-value" style="font-family: monospace;">${req.clientId}</span>
              </div>
            </div>
          </div>

          <!-- 4. مسار النقل -->
          <div class="req-details-section">
            <div class="req-section-title">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="10" r="3"></circle><path d="M12 21.7C17.3 17 20 13 20 10a8 8 0 1 0-16 0c0 3 2.7 7 8 11.7z"></path></svg>
              <span>مسار النقل</span>
            </div>
            <div class="req-fields-row">
              <div class="req-field-item">
                <span class="req-field-label">نقطة التحميل</span>
                <span class="req-field-value" style="color: #059669;">🟢 ${req.fromLocation}</span>
              </div>
              <div class="req-field-item">
                <span class="req-field-label">نقطة التسليم</span>
                <span class="req-field-value" style="color: #dc2626;">🔴 ${req.toLocation}</span>
              </div>
              <div class="req-field-item">
                <span class="req-field-label">المحافظة / النطاق</span>
                <span class="req-field-value">${req.province} (${req.scope === 'between' ? 'بين المحافظات' : 'داخل المحافظة'})</span>
              </div>
              <div class="req-field-item" style="grid-column: 1 / -1;">
                <span class="req-field-label">العنوان التفصيلي</span>
                <span class="req-field-value">${req.detailedAddress}</span>
              </div>
            </div>
          </div>

          <!-- 5. متطلبات النقل -->
          <div class="req-details-section">
            <div class="req-section-title">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>
              <span>متطلبات النقل</span>
            </div>
            <div class="req-fields-row">
              <div class="req-field-item">
                <span class="req-field-label">نوع المركبة</span>
                <span class="req-field-value">🚚 ${req.vehicleType}</span>
              </div>
              <div class="req-field-item">
                <span class="req-field-label">نوع الهيكل</span>
                <span class="req-field-value">${req.bodyType}</span>
              </div>
              <div class="req-field-item">
                <span class="req-field-label">السعة المطلوبة</span>
                <span class="req-field-value">${req.requiredCapacity}</span>
              </div>
              <div class="req-field-item">
                <span class="req-field-label">مقدم الخدمة المستهدف</span>
                <span class="req-field-value">${req.targetProvider}</span>
              </div>
              <div class="req-field-item">
                <span class="req-field-label">موعد التحميل المطلوب</span>
                <span class="req-field-value">${req.pickupDate}</span>
              </div>
              <div class="req-field-item">
                <span class="req-field-label">موعد التسليم المتوقع</span>
                <span class="req-field-value">${req.deliveryDate}</span>
              </div>
            </div>
          </div>

          <!-- 6. الجانب المالي -->
          <div class="req-details-section">
            <div class="req-section-title">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"></line><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path></svg>
              <span>الجانب المالي</span>
            </div>
            <div class="req-fields-row">
              <div class="req-field-item">
                <span class="req-field-label">السعر المقترح من طالب الخدمة</span>
                <span class="req-field-value" style="font-size: 16px; font-weight: 800; color: #059669;">${req.suggestedPrice} ريال يمني</span>
              </div>
            </div>
          </div>

          <!-- 7. الملاحظات -->
          <div class="req-details-section">
            <div class="req-section-title">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
              <span>الملاحظات</span>
            </div>
            <div class="req-field-item">
              <span class="req-field-value" style="line-height: 1.6; color: var(--text-secondary);">${req.clientNotes || 'لا توجد ملاحظات إضافية.'}</span>
            </div>
          </div>
        </div>
      `;
    }

    if (window.HamoulaComponents) {
      window.HamoulaComponents.openModal('transportRequestDetailsModal');
    }
  }

  /**
   * 2. عرض العروض المقدمة (Offers Modal)
   */
  function openOffersModal(requestId) {
    const req = state.requests.find(r => r.id === requestId);
    if (!req) return;

    state.selectedRequest = req;
    const bodyEl = document.getElementById('requestOffersBody');
    const titleEl = document.getElementById('requestOffersTitle');

    if (titleEl) {
      titleEl.textContent = `العروض المقدمة على طلب النقل (${req.id})`;
    }

    if (bodyEl) {
      if (!req.offers || req.offers.length === 0) {
        bodyEl.innerHTML = `
          <div class="requests-empty-state" style="padding: 30px;">
            <div class="requests-empty-icon">📨</div>
            <div class="requests-empty-title">لا توجد عروض مقدمة على هذا الطلب حالياً.</div>
            <div class="requests-empty-desc">تم نشر الطلب للسائقين ومكاتب النقل وبانتظار تقديم عروض الأسعار.</div>
          </div>
        `;
      } else {
        let offersHtml = '<div class="offers-list">';
        req.offers.forEach(off => {
          offersHtml += `
            <div class="offer-card">
              <div class="offer-info">
                <div class="offer-header-row">
                  <span class="offer-provider-name">${off.providerName}</span>
                  <span class="offer-provider-type">${off.providerType}</span>
                  <span class="req-status-badge req-status-waiting" style="font-size: 10px;">${off.status}</span>
                </div>
                <div class="offer-meta-row">
                  <span>📱 ${off.providerPhone}</span>
                  <span>⏱️ ${off.time}</span>
                </div>
                <div class="offer-notes">💬 "${off.notes}"</div>
              </div>
              <div class="offer-pricing-actions">
                <div class="offer-amount">${off.price} <span style="font-size: 11px; font-weight: normal; color: var(--text-muted);">ريال</span></div>
                <button class="btn btn-primary btn-sm" onclick="window.HamoulaTransportRequests.openNegotiationModal('${req.id}')" style="font-size: 11px;">
                  متابعة التفاوض
                </button>
              </div>
            </div>
          `;
        });
        offersHtml += '</div>';
        bodyEl.innerHTML = offersHtml;
      }
    }

    if (window.HamoulaComponents) {
      window.HamoulaComponents.openModal('requestOffersModal');
    }
  }

  /**
   * 3. متابعة التفاوض (Negotiation Modal / Timeline)
   */
  function openNegotiationModal(requestId) {
    const req = state.requests.find(r => r.id === requestId);
    if (!req) return;

    state.selectedRequest = req;
    const bodyEl = document.getElementById('requestNegotiationBody');
    const titleEl = document.getElementById('requestNegotiationTitle');

    if (titleEl) {
      titleEl.textContent = `مسار التفاوض الرقابي — طلب النقل (${req.id})`;
    }

    const nego = req.negotiation || {
      proposedPrice: req.suggestedPrice,
      currentNegotiatedPrice: req.suggestedPrice,
      lastAction: 'تم بدء المحادثة',
      lastUpdate: req.updatedAt,
      steps: [
        { actor: `طالب الخدمة (${req.clientName})`, price: `${req.suggestedPrice} ريال`, time: req.createdAt, note: 'السعر المبدئي المقترح في الطلب.', party: 'client' }
      ]
    };

    if (bodyEl) {
      let timelineHtml = `
        <div class="negotiation-summary-box">
          <div class="nego-box-item">
            <span class="nego-box-label">السعر المقترح من طالب الخدمة</span>
            <span class="nego-box-val" style="color: #0284c7;">${nego.proposedPrice} ريال</span>
          </div>
          <div class="nego-box-item">
            <span class="nego-box-label">السعر الحالي في التفاوض</span>
            <span class="nego-box-val" style="color: #059669;">${nego.currentNegotiatedPrice} ريال</span>
          </div>
          <div class="nego-box-item">
            <span class="nego-box-label">آخر إجراء</span>
            <span class="nego-box-val" style="font-size: 13px; color: #9333ea;">${nego.lastAction}</span>
          </div>
          <div class="nego-box-item">
            <span class="nego-box-label">تاريخ آخر تحديث</span>
            <span class="nego-box-val" style="font-size: 12px; color: var(--text-secondary);">${nego.lastUpdate}</span>
          </div>
        </div>

        <div style="font-weight: 800; font-size: 13px; color: var(--text-primary); margin-bottom: 12px;">
          سجل حركات التفاوض الزمني:
        </div>

        <div class="negotiation-timeline">
      `;

      nego.steps.forEach(step => {
        const partyClass = step.party === 'client' ? 'party-client' : 'party-provider';
        timelineHtml += `
          <div class="timeline-step ${partyClass}">
            <div class="timeline-step-header">
              <span class="timeline-actor">${step.actor}</span>
              <span class="timeline-time">${step.time}</span>
            </div>
            <div class="timeline-price">${step.price}</div>
            <div class="timeline-note">${step.note}</div>
          </div>
        `;
      });

      timelineHtml += `</div>`;
      bodyEl.innerHTML = timelineHtml;
    }

    if (window.HamoulaComponents) {
      window.HamoulaComponents.openModal('requestNegotiationModal');
    }
  }

  /**
   * 4. عرض بيانات الاتفاق (Agreement Modal)
   */
  function openAgreementModal(requestId) {
    const req = state.requests.find(r => r.id === requestId);
    if (!req || !req.agreement) {
      if (window.HamoulaToast) {
        window.HamoulaToast.show('لا توجد اتفاقية معتمدة لهذا الطلب حتى الآن.', 'warning');
      }
      return;
    }

    state.selectedRequest = req;
    const bodyEl = document.getElementById('requestAgreementBody');
    const titleEl = document.getElementById('requestAgreementTitle');

    if (titleEl) {
      titleEl.textContent = `بيانات الاتفاق المبرم — طلب النقل (${req.id})`;
    }

    if (bodyEl) {
      const agr = req.agreement;
      bodyEl.innerHTML = `
        <div class="agreement-card-box">
          <div class="agreement-highlight-banner">
            <div>
              <div style="font-size: 11px; font-weight: 700; color: var(--text-muted);">رقم الاتفاق الرسمي</div>
              <div class="agreement-number">${agr.agreementId}</div>
            </div>
            <div style="text-align: left;">
              <div style="font-size: 11px; font-weight: 700; color: var(--text-muted);">السعر المتفق عليه</div>
              <div style="font-size: 18px; font-weight: 800; color: #059669;">${agr.agreedPrice} ريال يمني</div>
            </div>
          </div>

          <div class="req-fields-row">
            <div class="req-field-item">
              <span class="req-field-label">رقم طلب النقل</span>
              <span class="req-field-value" style="font-family: monospace;">${req.id}</span>
            </div>
            <div class="req-field-item">
              <span class="req-field-label">طالب الخدمة</span>
              <span class="req-field-value">${req.clientName} (${req.clientType === 'citizen' ? 'مواطن' : 'تاجر'})</span>
            </div>
            <div class="req-field-item">
              <span class="req-field-label">مقدم الخدمة المتعاقد</span>
              <span class="req-field-value" style="font-weight: 700; color: var(--primary);">${agr.providerName}</span>
            </div>
            <div class="req-field-item">
              <span class="req-field-label">تاريخ إبرام الاتفاق</span>
              <span class="req-field-value">${agr.date}</span>
            </div>
          </div>

          <div class="agreement-confirmations">
            <div class="confirmation-card">
              <span style="font-size: 20px;">👤</span>
              <div>
                <div style="font-size: 12px; font-weight: 700; color: var(--text-primary);">تأكيد طالب الخدمة</div>
                <span class="conf-badge confirmed">تم التأكيد الإلكتروني ✓</span>
              </div>
            </div>

            <div class="confirmation-card">
              <span style="font-size: 20px;">🚚</span>
              <div>
                <div style="font-size: 12px; font-weight: 700; color: var(--text-primary);">تأكيد مقدم الخدمة</div>
                <span class="conf-badge confirmed">تم التأكيد وقبول الشروط ✓</span>
              </div>
            </div>
          </div>

          <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 10px;">
            <button class="btn btn-primary btn-sm" onclick="window.HamoulaTransportRequests.viewAgreementFull('${agr.agreementId}')">
              عرض تفاصيل الاتفاق
            </button>
          </div>
        </div>
      `;
    }

    if (window.HamoulaComponents) {
      window.HamoulaComponents.openModal('requestAgreementModal');
    }
  }

  /**
   * 5. فتح نموذج إنشاء طلب نقل تجريبي (مرتبط بحمولة)
   */
  function openCreateModal(prefillCargo) {
    const form = document.getElementById('createTransportRequestForm');
    if (!form) return;

    // إعادة تعيين الحقول
    form.reset();

    // تعبئة البيانات مسبقاً إذا توفرت
    if (prefillCargo) {
      const cargoInput = document.getElementById('newReqCargoId');
      const fromInput = document.getElementById('newReqFrom');
      const toInput = document.getElementById('newReqTo');
      const pickupInput = document.getElementById('newReqPickupDate');

      if (cargoInput) cargoInput.value = prefillCargo.id || '';
      if (fromInput) fromInput.value = prefillCargo.fromLocation || '';
      if (toInput) toInput.value = prefillCargo.toLocation || '';
      if (pickupInput) pickupInput.value = prefillCargo.pickupDate || '';
    }

    if (window.HamoulaComponents) {
      window.HamoulaComponents.openModal('createTransportRequestModal');
    }
  }

  /**
   * حفظ إنشاء طلب النقل
   */
  function handleCreateRequestSubmit(e) {
    e.preventDefault();

    const cargoId = document.getElementById('newReqCargoId')?.value.trim() || 'LD-1048';
    const fromLoc = document.getElementById('newReqFrom')?.value.trim();
    const toLoc = document.getElementById('newReqTo')?.value.trim();
    const pickupDate = document.getElementById('newReqPickupDate')?.value.trim();
    const deliveryDate = document.getElementById('newReqDeliveryDate')?.value.trim() || '2026/09/25';
    const vehicleType = document.getElementById('newReqVehicleType')?.value || 'دينا';
    const bodyType = document.getElementById('newReqBodyType')?.value.trim() || 'صندوق مقفل';
    const capacity = document.getElementById('newReqCapacity')?.value.trim() || '2';
    const price = document.getElementById('newReqPrice')?.value.trim() || '75,000';
    const notes = document.getElementById('newReqNotes')?.value.trim() || '';
    const publishOption = document.getElementById('newReqPublishOption')?.value || 'published';

    if (!fromLoc || !toLoc || !pickupDate) {
      if (window.HamoulaToast) {
        window.HamoulaToast.show('يرجى استكمال الحقول الإلزامية (*)', 'error');
      }
      return;
    }

    const newId = `TR-${1065 + state.requests.length}`;
    const newRequest = {
      id: newId,
      cargoId: cargoId,
      cargoType: 'بضائع متنوعة',
      cargoDesc: 'حمولة منشأة حديثاً عبر لوحة التحكم',
      cargoWeight: `${capacity} طن`,
      clientName: 'أحمد محمد',
      clientType: 'citizen',
      clientId: 'USR-7721',
      fromLocation: fromLoc,
      toLocation: toLoc,
      province: 'اليمن',
      detailedAddress: `${fromLoc} ← ${toLoc}`,
      scope: 'between',
      pickupDate: pickupDate,
      deliveryDate: deliveryDate,
      vehicleType: vehicleType,
      bodyType: bodyType,
      requiredCapacity: `${capacity} طن`,
      capacityUnit: 'طن',
      targetProvider: publishOption === 'driver' ? 'سائق' : 'مكتب / شركة نقل',
      suggestedPrice: price,
      status: publishOption === 'draft' ? 'draft' : 'published',
      createdAt: '2026/09/20',
      updatedAt: '2026/09/20',
      clientNotes: notes,
      offers: []
    };

    state.requests.unshift(newRequest);

    if (window.HamoulaComponents) {
      window.HamoulaComponents.closeModal('createTransportRequestModal');
    }

    // تحديث العرض والـ KPIs
    renderMainView();

    if (window.HamoulaToast) {
      window.HamoulaToast.show('تم إنشاء طلب النقل بنجاح.', 'success');
    }
  }

  /**
   * 6. نافذة تأكيد إلغاء الطلب (Cancel Modal)
   */
  function openCancelModal(requestId) {
    const req = state.requests.find(r => r.id === requestId);
    if (!req) return;

    state.selectedRequest = req;
    const reqIdSpan = document.getElementById('cancelReqIdDisplay');
    const reasonInput = document.getElementById('cancelReqReasonInput');

    if (reqIdSpan) reqIdSpan.textContent = req.id;
    if (reasonInput) reasonInput.value = '';

    if (window.HamoulaComponents) {
      window.HamoulaComponents.openModal('cancelRequestModal');
    }
  }

  /**
   * تأكيد إلغاء الطلب
   */
  function confirmCancelRequest() {
    if (!state.selectedRequest) return;

    const req = state.selectedRequest;
    req.status = 'cancelled';
    req.updatedAt = '2026/09/20';

    if (window.HamoulaComponents) {
      window.HamoulaComponents.closeModal('cancelRequestModal');
    }

    renderMainView();

    if (window.HamoulaToast) {
      window.HamoulaToast.show('تم إلغاء طلب النقل.', 'info');
    }
  }

  /**
   * الانتقال إلى شاشة الحمولات
   */
  function viewCargo(cargoId) {
    if (window.HamoulaNav) {
      window.HamoulaNav.navigateTo('cargo-list');
      if (window.HamoulaToast) {
        window.HamoulaToast.show(`تم الانتقال للحمولة ${cargoId}`, 'info');
      }
      setTimeout(() => {
        if (window.HamoulaCargo && window.HamoulaCargo.openDetailsModal) {
          window.HamoulaCargo.openDetailsModal(cargoId);
        }
      }, 250);
    }
  }

  /**
   * الانتقال إلى شاشة الرحلات
   */
  function viewTrip(tripId) {
    if (window.HamoulaToast) {
      window.HamoulaToast.show(`الانتقال للرحلة ${tripId} في شاشة مراقبة الرحلات...`, 'info');
    }
    if (window.HamoulaNav) {
      window.HamoulaNav.navigateTo('trips-monitor');
    }
  }

  /**
   * الانتقال إلى تفاصيل الاتفاق
   */
  function viewAgreementFull(agreementId) {
    if (window.HamoulaToast) {
      window.HamoulaToast.show(`عرض تفاصيل الاتفاقية (${agreementId}) في شاشة الاتفاقات...`, 'info');
    }
    if (window.HamoulaNav) {
      window.HamoulaNav.navigateTo('agreements');
    }
  }

  /**
   * تهيئة الشاشة عند الاستدعاء
   */
  function render() {
    renderMainView();

    // ربط نموذج إنشاء الطلب
    const createForm = document.getElementById('createTransportRequestForm');
    if (createForm && !createForm.hasAttribute('data-bound')) {
      createForm.addEventListener('submit', handleCreateRequestSubmit);
      createForm.setAttribute('data-bound', 'true');
    }

    // ربط زر تأكيد الإلغاء
    const btnConfirmCancel = document.getElementById('btnConfirmCancelRequest');
    if (btnConfirmCancel && !btnConfirmCancel.hasAttribute('data-bound')) {
      btnConfirmCancel.addEventListener('click', confirmCancelRequest);
      btnConfirmCancel.setAttribute('data-bound', 'true');
    }
  }

  // تصدير الكائن العام للاستخدام في لوحة التحكم
  window.HamoulaTransportRequests = {
    render,
    changePage,
    openDetailsModal,
    openOffersModal,
    openNegotiationModal,
    openAgreementModal,
    openCreateModal,
    openCancelModal,
    viewCargo,
    viewTrip,
    viewAgreementFull
  };

})();
