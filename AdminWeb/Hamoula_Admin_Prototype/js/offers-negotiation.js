/**
 * ==============================================================================
 * HAMOULA PLATFORM ADMIN DASHBOARD — OFFERS & NEGOTIATION (العروض والتفاوض)
 * Screen 09: Live Operational Offers Lifecycle, Dual-Track Negotiation & Assignment
 * Desktop First — RTL — Theme Aware (Light/Dark)
 * ==============================================================================
 */

(function () {
  'use strict';

  // 12 سجلاً تشغيلياً واقعياً لبيانات العروض والتفاوض في اليمن
  const INITIAL_OFFERS_DATA = [
    {
      id: 'TR-1024',
      clientName: 'أحمد محمد الشامي',
      clientType: 'citizen', // مواطن
      clientId: 'USR-7721',
      requestType: 'direct', // طلب محدد
      targetProvider: 'محمد علي',
      providerType: 'driver', // سائق
      providerPhone: '771234567',
      cargoType: 'أثاث منزلي',
      cargoDesc: 'أثاث منزل كامل مع أدوات كهربائية وحساسة',
      fromLocation: 'صنعاء (حي الأصبحي)',
      toLocation: 'تعز (الحوبان)',
      vehicleType: 'دينا',
      clientSuggestedPrice: 60000,
      providerProposedPrice: 75000,
      status: 'awaiting_reply', // بانتظار رد طالب الخدمة
      providerNote: 'السعر المقترح يشمل النقل والتوصيل حتى الطابق الثاني مع توفير عمال للمساعدة في التنزيل.',
      date: '2026/09/20 - 10:15 ص',
      pickupDate: '2026/09/22 - 09:00 ص',
      timeline: [
        { title: 'تم إنشاء الطلب وتحديده للسائق', time: '2026/09/19 - 08:30 م', desc: 'تم إرسال الطلب بسعر مقترح 60,000 ريال', completed: true },
        { title: 'استلم السائق الطلب وراجع التفاصيل', time: '2026/09/19 - 09:10 م', desc: 'السائق محمد علي اطلع على مواصفات الحمولة والمسار', completed: true },
        { title: 'قدم السائق عرضاً مضاداً', time: '2026/09/20 - 10:15 ص', desc: 'سعر مقترح: 75,000 ريال مع ملاحظة الرفع للطابق الثاني', completed: true },
        { title: 'بانتظار رد طالب الخدمة', time: 'الآن', desc: 'بانتظار قرار المواطن أحمد الشامي بالقبول أو الرفض أو التفاوض', active: true }
      ]
    },
    {
      id: 'TR-1025',
      clientName: 'مؤسسة النور للتجارة',
      clientType: 'merchant', // تاجر
      clientId: 'USR-9932',
      requestType: 'public', // طلب عام
      targetProvider: 'عدة مقدمي خدمة (4 عروض)',
      providerType: 'multiple',
      cargoType: 'بضائع تجارية ومواد غذائية',
      cargoDesc: 'كراتين زيوت طعام وسكر ودقيق معبأة على منصات خشبية',
      fromLocation: 'صنعاء (شارع تعز)',
      toLocation: 'عدن (المنصورة)',
      vehicleType: 'شاحنة كبيرة',
      clientSuggestedPrice: 200000,
      providerProposedPrice: 180000,
      status: 'new_offer', // عرض جديد / بانتظار اختيار مقدم الخدمة
      date: '2026/09/20 - 11:30 ص',
      pickupDate: '2026/09/23 - 07:00 ص',
      publicOffers: [
        {
          id: 'OFF-101',
          providerName: 'صالح سعيد الأهدل',
          providerType: 'driver',
          rating: '4.8',
          vehicle: 'شاحنة مرسيدس 12 طن',
          price: 180000,
          time: 'منذ ساعتين',
          notes: 'جاهز للتحميل بالموعد المحدد ولدي تصريح عبور ساري بين المحافظات.',
          status: 'نشط'
        },
        {
          id: 'OFF-102',
          providerName: 'علي بن جابر الكندي',
          providerType: 'driver',
          rating: '4.6',
          vehicle: 'شاحنة فولفو 14 طن',
          price: 200000,
          time: 'منذ 3 ساعات',
          notes: 'سائق ذو خبرة 15 عاماً بخط صنعاء عدن مع شراع عازل للأمطار وتفريغ مضمون.',
          status: 'نشط'
        },
        {
          id: 'OFF-103',
          providerName: 'مكتب نقل الأمان اللوجستي',
          providerType: 'company',
          rating: '4.9',
          vehicle: 'أسطول شاحنات مغلقة',
          price: 220000,
          time: 'منذ 4 ساعات',
          notes: 'شامل بوليصة تأمين حمولة معتمدة ومتابعة GPS حية لكل دقيقة من الرحلة.',
          status: 'معتمد'
        },
        {
          id: 'OFF-104',
          providerName: 'شركة القافلة لخدمات النقل',
          providerType: 'company',
          rating: '4.7',
          vehicle: 'قاطرة صندوق مفتوح مع شراع',
          price: 195000,
          time: 'منذ ساعة',
          notes: 'شاحنة جاهزة مع عمال الشحن والتفريغ المعتمدين وسرعة تسليم.',
          status: 'معتمد'
        }
      ],
      timeline: [
        { title: 'تم نشر الطلب بشكل عام', time: '2026/09/19 - 06:00 م', desc: 'طرح الطلب لكافة السائقين ومكاتب النقل على منصة حمولة', completed: true },
        { title: 'وصول عروض متعددة', time: '2026/09/20 - 11:30 ص', desc: 'وصلت 4 عروض أسعار متفاوتة من سائقين وشركات معتمدة', completed: true },
        { title: 'بانتظار اختيار وإسناد الطلب', time: 'الآن', desc: 'التاجر يستعرض العروض لاختيار مقدم الخدمة الأنسب لإسناد الطلب له', active: true }
      ]
    },
    {
      id: 'TR-1026',
      clientName: 'صادق المقطري',
      clientType: 'merchant',
      clientId: 'USR-8841',
      requestType: 'direct',
      targetProvider: 'شركة النجم السريع للنقل',
      providerType: 'company',
      providerPhone: '778901234',
      cargoType: 'أجهزة إلكترونية',
      cargoDesc: 'شاشات ذكية وأجهزة كمبيوتر محمولة',
      fromLocation: 'الحديدة (الميناء)',
      toLocation: 'صنعاء (شارع صخر)',
      vehicleType: 'شاحنة مغلقة',
      clientSuggestedPrice: 150000,
      providerProposedPrice: 150000,
      status: 'accepted', // مقبول
      providerNote: 'تمت الموافقة الفورية على السعر المقترح من التاجر والشاحنة جاهزة عند رصيف الميناء.',
      date: '2026/09/19 - 04:20 م',
      pickupDate: '2026/09/21 - 08:00 ص',
      timeline: [
        { title: 'إنشاء الطلب وتوجيهه لشركة النجم', time: '2026/09/19 - 02:00 م', desc: 'السعر المقترح: 150,000 ريال', completed: true },
        { title: 'قبول العرض دون تعديل السعر', time: '2026/09/19 - 04:20 م', desc: 'وافقت شركة النقل على شروط العميل بالكامل', completed: true },
        { title: 'تم الاتفاق وتجهيز بوليصة النقل', time: '2026/09/19 - 05:00 م', desc: 'تم تثبيت السعر واعتماد العقد المبدئي للرحلة', completed: true }
      ]
    },
    {
      id: 'TR-1027',
      clientName: 'فهد العولقي',
      clientType: 'citizen',
      clientId: 'USR-4412',
      requestType: 'direct',
      targetProvider: 'سالم بارشيد',
      providerType: 'driver',
      providerPhone: '773344556',
      cargoType: 'أغراض شخصية ومعدات ورشة',
      cargoDesc: 'معدات لحام ومولد كهربائي صغير وأثاث',
      fromLocation: 'المكلا (الشرج)',
      toLocation: 'شبوة (عتق)',
      vehicleType: 'سطحة',
      clientSuggestedPrice: 45000,
      providerProposedPrice: 65000,
      status: 'rejected', // مرفوض
      providerNote: 'المسافة طويلة والخط جبلي وعر وتكلفة الديزل لا تغطي السعر المقترح 45,000 ريال.',
      date: '2026/09/18 - 01:10 م',
      pickupDate: '2026/09/20 - 10:00 ص',
      timeline: [
        { title: 'إنشاء الطلب الموجّه', time: '2026/09/18 - 10:00 ص', desc: 'السعر المقترح: 45,000 ريال', completed: true },
        { title: 'طلب زيادة السعر إلى 65,000 ريال', time: '2026/09/18 - 11:30 ص', desc: 'السائق قدم سعراً مضاداً', completed: true },
        { title: 'رفض العرض من طالب الخدمة', time: '2026/09/18 - 01:10 م', desc: 'المواطن رفض السعر الجديد ويحق له إعادة نشر الطلب', completed: true }
      ]
    },
    {
      id: 'TR-1028',
      clientName: 'شركة سبأ للمقاولات',
      clientType: 'merchant',
      clientId: 'USR-6655',
      requestType: 'public',
      targetProvider: 'مؤسسة الوفاء لخدمات النقل الثقيل',
      providerType: 'company',
      providerPhone: '775566778',
      cargoType: 'حديد تسليح ومواد بناء',
      cargoDesc: '22 طن قضبان حديد تسليح مقاس 14 ملم',
      fromLocation: 'عدن (المعلا)',
      toLocation: 'لحج (الحوطة)',
      vehicleType: 'قاطرة ثقيلة',
      clientSuggestedPrice: 120000,
      providerProposedPrice: 115000,
      status: 'assigned', // تم إسناد الطلب
      date: '2026/09/19 - 03:45 م',
      pickupDate: '2026/09/21 - 06:30 ص',
      publicOffers: [
        { id: 'OFF-201', providerName: 'مؤسسة الوفاء لخدمات النقل الثقيل', providerType: 'company', rating: '4.9', vehicle: 'قاطرة تريلا 30 طن', price: 115000, time: '2026/09/19', notes: 'تم اختيار هذا العرض وتوقيع الاتفاقية الميدانية', status: 'مُسند إليه' }
      ],
      timeline: [
        { title: 'طرح طلب عام لمواد البناء', time: '2026/09/19 - 09:00 ص', desc: 'طلب قاطرة 22 طن بين عدن ولحج', completed: true },
        { title: 'استقبال 3 عروض تنافسية', time: '2026/09/19 - 01:00 م', desc: 'عروض من 115,000 إلى 130,000 ريال', completed: true },
        { title: 'تم إسناد الطلب لمؤسسة الوفاء', time: '2026/09/19 - 03:45 م', desc: 'اختار التاجر أفضل عرض سعراً وتقييماً', completed: true }
      ]
    },
    {
      id: 'TR-1029',
      clientName: 'كمال الصبري',
      clientType: 'citizen',
      clientId: 'USR-3329',
      requestType: 'direct',
      targetProvider: 'ناصر مأمون الحريبي',
      providerType: 'driver',
      providerPhone: '774433221',
      cargoType: 'محاصيل زراعية (بن وفواكه)',
      cargoDesc: 'أكياس بن خولاني وكراتين فواكه طازجة 1.5 طن',
      fromLocation: 'إب (الدليل)',
      toLocation: 'صنعاء (سوق المفرزر)',
      vehicleType: 'دينا مبردة',
      clientSuggestedPrice: 70000,
      providerProposedPrice: 70000,
      status: 'new_offer', // عرض جديد
      providerNote: 'بانتظار تأكيد السائق على توفير التبريد المستمر أثناء النقل.',
      date: '2026/09/20 - 09:40 ص',
      pickupDate: '2026/09/22 - 05:00 ص',
      timeline: [
        { title: 'إنشاء وتوجيه الطلب للسائق ناصر', time: '2026/09/20 - 09:40 ص', desc: 'طلب دينا مبردة بسعر 70,000 ريال', completed: true },
        { title: 'بانتظار رد السائق', time: 'الآن', desc: 'لم يقم السائق بالرد بعد ومتاح له قبول السعر أو اقتراح سعر جديد', active: true }
      ]
    },
    {
      id: 'TR-1030',
      clientName: 'مؤسسة البركة للاستيراد',
      clientType: 'merchant',
      clientId: 'USR-9081',
      requestType: 'public',
      targetProvider: 'عدة مقدمي خدمة (عرضان جديدان)',
      providerType: 'multiple',
      cargoType: 'قطع غيار سيارات',
      cargoDesc: 'بطاريات وإطارات ومساعدات ثقيلة',
      fromLocation: 'سيئون (المنطقة الصناعية)',
      toLocation: 'مأرب (وسط المدينة)',
      vehicleType: 'شاحنة متوسطة',
      clientSuggestedPrice: 280000,
      providerProposedPrice: 290000,
      status: 'republished', // أعيد النشر
      date: '2026/09/19 - 11:15 ص',
      pickupDate: '2026/09/22 - 08:00 ص',
      publicOffers: [
        { id: 'OFF-301', providerName: 'عبده الجابري', providerType: 'driver', rating: '4.7', vehicle: 'شاحنة 8 طن', price: 290000, time: 'منذ ساعتين', notes: 'خبرة طويلة بطريق العبر مأرب ومعايير أمان كاملة.', status: 'نشط' },
        { id: 'OFF-302', providerName: 'مكتب الرمال للنقل', providerType: 'company', rating: '4.5', vehicle: 'شاحنتان مرافقة', price: 310000, time: 'منذ 4 ساعات', notes: 'جاهزية تامة مع تصاريح مرور مؤمنة.', status: 'معتمد' }
      ],
      timeline: [
        { title: 'تم رفض العرض السابق', time: '2026/09/19 - 09:00 ص', desc: 'العرض السابق لم يطابق الموعد المطلوب', completed: true },
        { title: 'أعيد نشر الطلب عاماً', time: '2026/09/19 - 11:15 ص', desc: 'إعادة فتح استقبال العروض من جديد على المنصة', completed: true },
        { title: 'وصول عروض جديدة بعد النشر', time: 'الآن', desc: 'وصل عرضان من سائق ومكتب نقل', active: true }
      ]
    },
    {
      id: 'TR-1031',
      clientName: 'عبدالرحمن باوزير',
      clientType: 'citizen',
      clientId: 'USR-7654',
      requestType: 'direct',
      targetProvider: 'عبدالله السعدي',
      providerType: 'driver',
      providerPhone: '772211990',
      cargoType: 'مواد غذائية وأسماك مثلجة',
      cargoDesc: 'صناديق فوم محكمة مع ثلج جاف 3 طن',
      fromLocation: 'عدن (البريقة)',
      toLocation: 'المكلا (الغويزي)',
      vehicleType: 'شاحنة مبردة',
      clientSuggestedPrice: 190000,
      providerProposedPrice: 220000,
      status: 'awaiting_reply', // بانتظار رد طالب الخدمة
      providerNote: 'الأسماك تتطلب تبريد تحت الصفر على طول الخط الساحلي لمدة 14 ساعة متواصلة.',
      date: '2026/09/20 - 08:00 ص',
      pickupDate: '2026/09/21 - 04:00 م',
      timeline: [
        { title: 'إنشاء الطلب وتوجيهه للسائق عبدالله', time: '2026/09/19 - 10:00 م', desc: 'السعر المقترح: 190,000 ريال', completed: true },
        { title: 'اقتراح سعر جديد: 220,000 ريال', time: '2026/09/20 - 08:00 ص', desc: 'فارق 30,000 ريال لتكلفة تشغيل التبريد العالي', completed: true },
        { title: 'بانتظار رد طالب الخدمة', time: 'الآن', desc: 'الطلب قيد مراجعة المواطن باوزير للرد بالسعر الجديد', active: true }
      ]
    },
    {
      id: 'TR-1032',
      clientName: 'مجموعة التضامن الصناعية',
      clientType: 'merchant',
      clientId: 'USR-8765',
      requestType: 'public',
      targetProvider: 'بانتظار تقديم العروض',
      providerType: 'multiple',
      cargoType: 'أنابيب ومعدات بلاستيكية',
      cargoDesc: 'مواسير بولي إيثيلين وملحقات شبكات مياه',
      fromLocation: 'صنعاء (الروضة)',
      toLocation: 'ذمار (وسط المدينة)',
      vehicleType: 'شاحنة مفتوحة',
      clientSuggestedPrice: 90000,
      providerProposedPrice: 0,
      status: 'awaiting_offers', // بانتظار العروض
      date: '2026/09/20 - 11:55 ص',
      pickupDate: '2026/09/23 - 09:00 ص',
      publicOffers: [],
      timeline: [
        { title: 'نشر الطلب العام بالمنصة', time: '2026/09/20 - 11:55 ص', desc: 'طرح الطلب لكافة الشاحنات المناسبة بحمولة 6 طن', completed: true },
        { title: 'بانتظار العروض الأولى', time: 'الآن', desc: 'لم يقدم أي سائق عرضاً حتى الآن والطلب منشور حديثاً', active: true }
      ]
    },
    {
      id: 'TR-1033',
      clientName: 'هشام القدسي',
      clientType: 'citizen',
      clientId: 'USR-2198',
      requestType: 'direct',
      targetProvider: 'جميل الوصابي',
      providerType: 'driver',
      providerPhone: '776655443',
      cargoType: 'أثاث مكتبي ومكتبيات',
      cargoDesc: 'مكاتب خشبية وكراسي دوارة ودواليب ملفات',
      fromLocation: 'تعز (شارع جمال)',
      toLocation: 'إب (شارع العدين)',
      vehicleType: 'دينا',
      clientSuggestedPrice: 50000,
      providerProposedPrice: 50000,
      status: 'accepted', // مقبول
      providerNote: 'السعر مناسب جداً وسأكون بالموعد المحدد أمام المقر تماماً.',
      date: '2026/09/19 - 02:15 م',
      pickupDate: '2026/09/20 - 01:00 م',
      timeline: [
        { title: 'طلب دينا موجه للسائق جميل', time: '2026/09/19 - 11:00 ص', desc: 'سعر مقترح 50,000 ريال', completed: true },
        { title: 'موافقة السائق المباشرة', time: '2026/09/19 - 02:15 م', desc: 'قبول بدون أي زيادة بالسعر', completed: true },
        { title: 'تم تثبيت الاتفاق وبدء التحضير', time: '2026/09/19 - 03:00 م', desc: 'الرحلة مجدولة للتنفيذ', completed: true }
      ]
    },
    {
      id: 'TR-1034',
      clientName: 'شركة الشرق للتوزيع',
      clientType: 'merchant',
      clientId: 'USR-9988',
      requestType: 'public',
      targetProvider: 'ملغى من طالب الخدمة',
      providerType: 'multiple',
      cargoType: 'مشروبات وعصائر',
      cargoDesc: 'بالتات عصائر ومياه معبأة',
      fromLocation: 'الحديدة (كيلو 7)',
      toLocation: 'تعز (المدينة)',
      vehicleType: 'شاحنة مغلقة',
      clientSuggestedPrice: 160000,
      providerProposedPrice: 175000,
      status: 'cancelled', // ملغى
      date: '2026/09/18 - 05:00 م',
      pickupDate: '2026/09/19 - 07:00 ص',
      publicOffers: [],
      timeline: [
        { title: 'نشر الطلب العام', time: '2026/09/18 - 01:00 م', desc: 'تم استلام عروض مبدئية', completed: true },
        { title: 'إلغاء الطلب من التاجر', time: '2026/09/18 - 05:00 م', desc: 'تم تأجيل الشحنة من المصنع المركزي', completed: true }
      ]
    },
    {
      id: 'TR-1035',
      clientName: 'عادل السقاف',
      clientType: 'citizen',
      clientId: 'USR-1245',
      requestType: 'public',
      targetProvider: 'سليم بن همام',
      providerType: 'driver',
      providerPhone: '770011223',
      cargoType: 'أمتعة ونقل منزلي',
      cargoDesc: 'حقائب سفر وأغراض منزلية خفيفة',
      fromLocation: 'صنعاء (حدة)',
      toLocation: 'الحديدة (الحالي)',
      vehicleType: 'دينا صندوق مقفل',
      clientSuggestedPrice: 95000,
      providerProposedPrice: 95000,
      status: 'assigned', // تم إسناد الطلب
      date: '2026/09/19 - 06:30 م',
      pickupDate: '2026/09/21 - 02:00 م',
      publicOffers: [
        { id: 'OFF-401', providerName: 'سليم بن همام', providerType: 'driver', rating: '4.8', vehicle: 'دينا حديثة 3 طن', price: 95000, time: '2026/09/19', notes: 'تم اختيار السائق لالتزامه بالموعد وسعر منافس.', status: 'مُسند إليه' }
      ],
      timeline: [
        { title: 'نشر طلب النقل العام', time: '2026/09/19 - 03:00 م', desc: 'طلب نقل منزلي 1.5 طن', completed: true },
        { title: 'وصول عروض متعددة', time: '2026/09/19 - 05:30 م', desc: 'مقارنة الأسعار بين السائقين', completed: true },
        { title: 'إسناد الطلب للسائق سليم', time: '2026/09/19 - 06:30 م', desc: 'تم إسناد الطلب والتأكيد المتبادل', completed: true }
      ]
    }
  ];

  // حالة البيانات الحالية في الجلسة
  let offersData = JSON.parse(JSON.stringify(INITIAL_OFFERS_DATA));
  let currentFilter = {
    search: '',
    clientType: 'all',
    providerType: 'all',
    requestType: 'all',
    status: 'all'
  };

  let activeModalRequestId = null;
  let activeAssignOfferId = null;

  // --------------------------------------------------------------------------
  // نصوص وألوان الحالات (Status Map)
  // --------------------------------------------------------------------------
  const STATUS_CONFIG = {
    awaiting_offers: { text: 'بانتظار العروض', class: 'status-awaiting-offers' },
    new_offer: { text: 'عرض جديد', class: 'status-new-offer' },
    awaiting_reply: { text: 'بانتظار رد طالب الخدمة', class: 'status-awaiting-reply' },
    accepted: { text: 'مقبول', class: 'status-accepted' },
    rejected: { text: 'مرفوض', class: 'status-rejected' },
    republished: { text: 'أعيد النشر', class: 'status-republished' },
    assigned: { text: 'تم إسناد الطلب', class: 'status-assigned' },
    expired: { text: 'منتهي', class: 'status-expired' },
    cancelled: { text: 'ملغى', class: 'status-cancelled' }
  };

  /**
   * تنسيق الأرقام والأسعار بالريال
   */
  function formatMoney(num) {
    if (!num || isNaN(num)) return '0 ريال';
    return Number(num).toLocaleString('en-US') + ' ريال';
  }

  /**
   * تحديث بطاقات المؤشرات الـ 5 (KPI Cards)
   */
  function updateKPICards() {
    const total = offersData.length;
    const newOffers = offersData.filter(o => o.status === 'new_offer' || o.status === 'awaiting_offers').length;
    const awaitingReply = offersData.filter(o => o.status === 'awaiting_reply').length;
    const accepted = offersData.filter(o => o.status === 'accepted' || o.status === 'assigned').length;
    const rejected = offersData.filter(o => o.status === 'rejected' || o.status === 'republished').length;

    const elTotal = document.getElementById('kpiOffersTotal');
    const elNew = document.getElementById('kpiOffersNew');
    const elAwaiting = document.getElementById('kpiOffersAwaiting');
    const elAccepted = document.getElementById('kpiOffersAccepted');
    const elRejected = document.getElementById('kpiOffersRejected');
    const elBadge = document.getElementById('offersHeaderBadge');

    if (elTotal) elTotal.textContent = total;
    if (elNew) elNew.textContent = newOffers;
    if (elAwaiting) elAwaiting.textContent = awaitingReply;
    if (elAccepted) elAccepted.textContent = accepted;
    if (elRejected) elRejected.textContent = rejected;
    if (elBadge) elBadge.textContent = `${total} حركة تفاوض`;
  }

  /**
   * تصفية البيانات وفق المعايير المحددة
   */
  function getFilteredData() {
    return offersData.filter(item => {
      // البحث النصي
      if (currentFilter.search) {
        const q = currentFilter.search.toLowerCase().trim();
        const matchId = item.id.toLowerCase().includes(q);
        const matchClient = item.clientName.toLowerCase().includes(q);
        const matchProvider = item.targetProvider.toLowerCase().includes(q);
        const matchCargo = item.cargoType.toLowerCase().includes(q);
        if (!matchId && !matchClient && !matchProvider && !matchCargo) return false;
      }

      // نوع طالب الخدمة
      if (currentFilter.clientType !== 'all' && item.clientType !== currentFilter.clientType) {
        return false;
      }

      // نوع مقدم الخدمة
      if (currentFilter.providerType !== 'all') {
        if (currentFilter.providerType === 'driver' && item.providerType !== 'driver') return false;
        if (currentFilter.providerType === 'company' && item.providerType !== 'company') return false;
        if (currentFilter.providerType === 'multiple' && item.providerType !== 'multiple') return false;
      }

      // نوع الطلب (المسار: محدد vs عام)
      if (currentFilter.requestType !== 'all' && item.requestType !== currentFilter.requestType) {
        return false;
      }

      // حالة العرض
      if (currentFilter.status !== 'all') {
        if (currentFilter.status === 'awaiting_reply' && item.status !== 'awaiting_reply') return false;
        if (currentFilter.status === 'new_offer' && item.status !== 'new_offer') return false;
        if (currentFilter.status === 'accepted' && item.status !== 'accepted') return false;
        if (currentFilter.status === 'rejected' && item.status !== 'rejected') return false;
        if (currentFilter.status === 'republished' && item.status !== 'republished') return false;
        if (currentFilter.status === 'assigned' && item.status !== 'assigned') return false;
      }

      return true;
    });
  }

  /**
   * إنشاء كود HTML للجدول التشغيلي
   */
  function renderTable() {
    const tableBody = document.getElementById('offersTableBody');
    const resultsCountEl = document.getElementById('offersResultsCount');
    if (!tableBody) return;

    const filtered = getFilteredData();
    if (resultsCountEl) {
      resultsCountEl.innerHTML = `إجمالي النتائج المعروضة: <strong>${filtered.length}</strong> من أصل <strong>${offersData.length}</strong>`;
    }

    if (filtered.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="10" style="text-align: center; padding: 40px; color: var(--text-muted);">
            <div style="display: flex; flex-direction: column; align-items: center; gap: 8px;">
              <svg viewBox="0 0 24 24" width="32" height="32" stroke="currentColor" stroke-width="1.5" fill="none"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <span style="font-size: 13px; font-weight: 700;">لا توجد عروض أو طلبات تفاوض مطابقة للفلاتر المحددة</span>
              <button type="button" class="btn btn-sm btn-outline" onclick="window.HamoulaOffersNegotiation.resetFilters()">إعادة ضبط الفلاتر</button>
            </div>
          </td>
        </tr>
      `;
      return;
    }

    tableBody.innerHTML = filtered.map(item => {
      // شارة نوع الطلب
      const trackBadge = item.requestType === 'direct'
        ? `<span class="badge-track-direct" title="طلب موجه لمقدم خدمة محدد">
             <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2.2" fill="none"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
             طلب محدد
           </span>`
        : `<span class="badge-track-public" title="طلب عام مفتوح لكافة مقدمي الخدمة">
             <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2.2" fill="none"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
             طلب عام
           </span>`;

      // نوع طالب الخدمة
      const clientPill = item.clientType === 'merchant'
        ? `<span class="offers-type-pill pill-merchant">تاجر</span>`
        : `<span class="offers-type-pill pill-citizen">مواطن</span>`;

      // نوع مقدم الخدمة
      let providerPill = '';
      if (item.providerType === 'driver') providerPill = `<span class="offers-type-pill pill-driver">سائق</span>`;
      else if (item.providerType === 'company') providerPill = `<span class="offers-type-pill pill-company">مكتب / شركة</span>`;
      else providerPill = `<span class="offers-type-pill pill-multiple">متعدد العروض</span>`;

      // حالة العرض
      const statusObj = STATUS_CONFIG[item.status] || { text: item.status, class: 'status-awaiting-offers' };
      const statusBadge = `<span class="offer-status-badge ${statusObj.class}">
        <span class="status-dot"></span>
        ${statusObj.text}
      </span>`;

      // السعر المعروض
      let priceDisplay = '';
      if (item.requestType === 'direct') {
        priceDisplay = `
          <div class="offers-price-cell">
            <span class="offers-price-val">${formatMoney(item.providerProposedPrice || item.clientSuggestedPrice)}</span>
            <span class="offers-price-sub">${item.providerProposedPrice ? 'مقترح السائق' : 'مقترح العميل'}</span>
          </div>
        `;
      } else {
        const count = item.publicOffers ? item.publicOffers.length : 0;
        priceDisplay = `
          <div class="offers-price-cell">
            <span class="offers-price-val">${item.clientSuggestedPrice ? formatMoney(item.clientSuggestedPrice) : 'بانتظار العروض'}</span>
            <span class="offers-price-sub">${count > 0 ? `${count} عروض مقدمة` : 'مقترح العميل'}</span>
          </div>
        `;
      }

      // أزرار الإجراءات
      let actionButtons = `
        <button type="button" class="btn btn-sm btn-outline" onclick="window.HamoulaOffersNegotiation.openDetailsModal('${item.id}')" title="عرض التفاصيل الشاملة">
          <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
          <span>عرض التفاصيل</span>
        </button>
      `;

      // إذا كان طلباً محدداً ومقدم الخدمة يريد الرد أو تعديل العرض
      if (item.requestType === 'direct' && (item.status === 'new_offer' || item.status === 'awaiting_reply')) {
        actionButtons += `
          <button type="button" class="btn btn-sm btn-primary" onclick="window.HamoulaOffersNegotiation.openReplyModal('${item.id}')" title="الرد على الطلب وتحديد سعر وملاحظة">
            <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            <span>الرد على الطلب</span>
          </button>
        `;
      }

      // إذا كان طلباً عاماً ويحتوي على عروض لم تسند بعد
      if (item.requestType === 'public' && (item.status === 'new_offer' || item.status === 'awaiting_assignment' || item.status === 'republished')) {
        actionButtons += `
          <button type="button" class="btn btn-sm btn-secondary" onclick="window.HamoulaOffersNegotiation.openDetailsModal('${item.id}')" title="استعراض كروت العروض وإسناد الطلب">
            <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/></svg>
            <span>عرض العروض</span>
          </button>
        `;
      }

      // إذا كان العرض مرفوضاً ومتاحاً إعادة النشر
      if (item.status === 'rejected') {
        actionButtons += `
          <button type="button" class="btn btn-sm btn-secondary" onclick="window.HamoulaOffersNegotiation.openRepublishModal('${item.id}')" title="إعادة نشر الطلب على المنصة">
            <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>
            <span>إعادة النشر</span>
          </button>
        `;
      }

      return `
        <tr>
          <td>
            <div class="offers-cell-main">
              <a href="javascript:void(0)" class="offers-id-link" onclick="window.HamoulaOffersNegotiation.openDetailsModal('${item.id}')">${item.id}</a>
              <span class="offers-cargo-title">${item.cargoType}</span>
            </div>
          </td>
          <td>
            <div class="offers-client-info">
              <span class="offers-client-name">${item.clientName}</span>
              ${clientPill}
            </div>
          </td>
          <td>
            ${trackBadge}
          </td>
          <td>
            <div class="offers-provider-info">
              <span class="offers-provider-name">${item.targetProvider}</span>
              ${item.providerPhone ? `<span style="font-size: 10px; color: var(--text-muted); direction: ltr; text-align: right;">${item.providerPhone}</span>` : ''}
            </div>
          </td>
          <td>
            ${providerPill}
          </td>
          <td>
            <div class="offers-route-text">
              <span>${item.fromLocation.split(' ')[0]}</span>
              <span class="offers-route-arrow">←</span>
              <span>${item.toLocation.split(' ')[0]}</span>
            </div>
          </td>
          <td>
            ${priceDisplay}
          </td>
          <td>
            ${statusBadge}
          </td>
          <td style="font-size: 11px; color: var(--text-muted); white-space: nowrap;">
            ${item.date}
          </td>
          <td>
            <div class="offers-actions-cell">
              ${actionButtons}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  /**
   * فتح نافذة تفاصيل العرض والتفاوض الشاملة (Modal)
   */
  function openDetailsModal(requestId) {
    const item = offersData.find(o => o.id === requestId);
    if (!item) return;
    activeModalRequestId = requestId;

    // تعبئة الرأس
    const modalIdTitle = document.getElementById('detailsOfferIdTitle');
    const modalTrackBadge = document.getElementById('detailsOfferTrackBadge');
    if (modalIdTitle) modalIdTitle.textContent = item.id;
    if (modalTrackBadge) {
      modalTrackBadge.innerHTML = item.requestType === 'direct'
        ? `<span class="badge-track-direct">طلب موجه لمقدم خدمة محدد</span>`
        : `<span class="badge-track-public">طلب عام لجميع مقدمي الخدمة</span>`;
    }

    // معلومات الطلب الأساسية
    const clientNameEl = document.getElementById('detailClientName');
    const clientTypeEl = document.getElementById('detailClientType');
    const providerNameEl = document.getElementById('detailProviderName');
    const providerTypeEl = document.getElementById('detailProviderType');
    const cargoTypeEl = document.getElementById('detailCargoType');
    const vehicleTypeEl = document.getElementById('detailVehicleType');
    const routeEl = document.getElementById('detailRoute');
    const pickupDateEl = document.getElementById('detailPickupDate');

    if (clientNameEl) clientNameEl.textContent = item.clientName;
    if (clientTypeEl) clientTypeEl.textContent = item.clientType === 'merchant' ? 'تاجر' : 'مواطن';
    if (providerNameEl) providerNameEl.textContent = item.targetProvider;
    if (providerTypeEl) providerTypeEl.textContent = item.providerType === 'driver' ? 'سائق' : (item.providerType === 'company' ? 'مكتب/شركة نقل' : 'عروض متعددة');
    if (cargoTypeEl) cargoTypeEl.textContent = `${item.cargoType} (${item.cargoDesc || ''})`;
    if (vehicleTypeEl) vehicleTypeEl.textContent = item.vehicleType;
    if (routeEl) routeEl.textContent = `${item.fromLocation} ← ${item.toLocation}`;
    if (pickupDateEl) pickupDateEl.textContent = item.pickupDate || item.date;

    // قسم التفاوض والأسعار (المسار الأول: طلب محدد)
    const directSection = document.getElementById('detailDirectNegotiationSection');
    const publicSection = document.getElementById('detailPublicOffersSection');

    if (item.requestType === 'direct') {
      if (directSection) directSection.style.display = 'block';
      if (publicSection) publicSection.style.display = 'none';

      const originalPriceEl = document.getElementById('detailOriginalPrice');
      const providerPriceEl = document.getElementById('detailProviderPrice');
      const diffContainer = document.getElementById('detailPriceDiffContainer');
      const noteBox = document.getElementById('detailProviderNoteText');

      const original = item.clientSuggestedPrice || 0;
      const proposed = item.providerProposedPrice || original;
      const diff = proposed - original;

      if (originalPriceEl) originalPriceEl.textContent = formatMoney(original);
      if (providerPriceEl) providerPriceEl.textContent = formatMoney(proposed);

      if (diffContainer) {
        if (diff > 0) {
          diffContainer.innerHTML = `<span class="price-box-diff price-diff-increase">زيادة: +${formatMoney(diff)}</span>`;
        } else if (diff < 0) {
          diffContainer.innerHTML = `<span class="price-box-diff price-diff-decrease">تخفيض: ${formatMoney(diff)}</span>`;
        } else {
          diffContainer.innerHTML = `<span class="price-box-diff price-diff-equal">مطابق لسعر العميل</span>`;
        }
      }

      if (noteBox) {
        noteBox.textContent = item.providerNote || 'لا توجد ملاحظات إضافية مسجلة من مقدم الخدمة.';
      }
    } else {
      // المسار الثاني: طلب عام وعروض متعددة
      if (directSection) directSection.style.display = 'none';
      if (publicSection) publicSection.style.display = 'block';

      const publicGrid = document.getElementById('detailPublicOffersGrid');
      const publicCountBadge = document.getElementById('detailPublicOffersCount');
      const offers = item.publicOffers || [];

      if (publicCountBadge) publicCountBadge.textContent = `${offers.length} عروض مستلمة`;

      if (publicGrid) {
        if (offers.length === 0) {
          publicGrid.innerHTML = `
            <div style="grid-column: 1 / -1; text-align: center; padding: 30px; background: var(--bg-surface-subtle); border-radius: var(--radius-md); color: var(--text-muted);">
              لم تصل أي عروض حتى الآن على هذا الطلب العام. الطلب بانتظار تقديم السائقين ومكاتب النقل.
            </div>
          `;
        } else {
          publicGrid.innerHTML = offers.map(off => {
            const isAssigned = item.status === 'assigned' && (item.targetProvider === off.providerName || off.status === 'مُسند إليه');
            return `
              <div class="offer-card ${isAssigned ? 'selected-offer' : ''}">
                <div class="offer-card-top">
                  <div class="offer-card-provider">
                    <span class="offer-card-name">${off.providerName}</span>
                    <span style="font-size: 11px; color: var(--text-muted);">${off.providerType === 'company' ? 'مكتب / شركة نقل' : 'سائق مستقل'}</span>
                  </div>
                  <div style="text-align: left;">
                    <div class="offer-card-price">${formatMoney(off.price)}</div>
                    ${off.rating ? `<span class="offer-card-rating">★ ${off.rating}</span>` : ''}
                  </div>
                </div>

                <div class="offer-card-details">
                  <div class="offer-card-detail-item">
                    <span class="offer-card-detail-label">نوع المركبة</span>
                    <span class="offer-card-detail-val">${off.vehicle}</span>
                  </div>
                  <div class="offer-card-detail-item">
                    <span class="offer-card-detail-label">وقت التقديم</span>
                    <span class="offer-card-detail-val">${off.time}</span>
                  </div>
                </div>

                <div class="offer-card-notes">
                  "${off.notes || 'لا توجد ملاحظات مرفقة.'}"
                </div>

                <div class="offer-card-actions">
                  ${isAssigned
                    ? `<span class="offer-status-badge status-assigned">تم إسناد الطلب له</span>`
                    : `<button type="button" class="btn btn-sm btn-primary" onclick="window.HamoulaOffersNegotiation.openAssignModal('${item.id}', '${off.id}')">
                         <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><polyline points="20 6 9 17 4 12"/></svg>
                         <span>إسناد الطلب له</span>
                       </button>`
                  }
                </div>
              </div>
            `;
          }).join('');
        }
      }
    }

    // التسلسل الزمني للتفاوض (Timeline)
    const timelineContainer = document.getElementById('detailNegotiationTimeline');
    if (timelineContainer && item.timeline) {
      timelineContainer.innerHTML = item.timeline.map(step => `
        <div class="timeline-step ${step.completed ? 'completed' : ''} ${step.active ? 'active' : ''}">
          <span class="timeline-dot"></span>
          <div class="timeline-step-title">${step.title}</div>
          <div class="timeline-step-desc">${step.desc}</div>
          <div class="timeline-step-time">${step.time}</div>
        </div>
      `).join('');
    }

    // زر الإجراء في أسفل الـ Modal
    const footerReplyBtn = document.getElementById('modalFooterReplyBtn');
    if (footerReplyBtn) {
      if (item.requestType === 'direct' && (item.status === 'new_offer' || item.status === 'awaiting_reply')) {
        footerReplyBtn.style.display = 'inline-flex';
        footerReplyBtn.onclick = () => {
          window.closeModal('modalOfferDetails');
          setTimeout(() => openReplyModal(item.id), 250);
        };
      } else {
        footerReplyBtn.style.display = 'none';
      }
    }

    window.openModal('modalOfferDetails');
  }

  /**
   * فتح نافذة الرد على الطلب المحدد (Modal)
   */
  function openReplyModal(requestId) {
    const item = offersData.find(o => o.id === requestId);
    if (!item) return;
    activeModalRequestId = requestId;

    const reqIdDisplay = document.getElementById('replyModalReqId');
    const clientNameDisplay = document.getElementById('replyModalClientName');
    const cargoTypeDisplay = document.getElementById('replyModalCargoType');
    const routeDisplay = document.getElementById('replyModalRoute');
    const suggestedPriceDisplay = document.getElementById('replyModalSuggestedPrice');
    const priceInput = document.getElementById('replyModalPriceInput');
    const noteInput = document.getElementById('replyModalNoteInput');

    if (reqIdDisplay) reqIdDisplay.textContent = item.id;
    if (clientNameDisplay) clientNameDisplay.textContent = item.clientName;
    if (cargoTypeDisplay) cargoTypeDisplay.textContent = item.cargoType;
    if (routeDisplay) routeDisplay.textContent = `${item.fromLocation} ← ${item.toLocation}`;
    if (suggestedPriceDisplay) suggestedPriceDisplay.textContent = formatMoney(item.clientSuggestedPrice);

    if (priceInput) {
      priceInput.value = item.providerProposedPrice || (item.clientSuggestedPrice ? item.clientSuggestedPrice + 10000 : 75000);
    }
    if (noteInput) {
      noteInput.value = item.providerNote || 'السعر المقترح يشمل النقل والتوصيل حسب التفاصيل المذكورة.';
    }

    window.openModal('modalProviderReply');
  }

  /**
   * إرسال الرد على الطلب المحدد وتحديث حالته
   */
  function submitProviderReply() {
    if (!activeModalRequestId) return;
    const item = offersData.find(o => o.id === activeModalRequestId);
    if (!item) return;

    const priceInput = document.getElementById('replyModalPriceInput');
    const noteInput = document.getElementById('replyModalNoteInput');

    const newPrice = Number(priceInput.value);
    if (!newPrice || newPrice <= 0) {
      window.showToast('خطأ في الإدخال', 'يرجى كتابة سعر صحيح ومقبول بالريال', 'warning');
      if (priceInput) priceInput.focus();
      return;
    }

    const newNote = noteInput ? noteInput.value.trim() : '';

    // تحديث بيانات الطلب وسجل التفاوض
    item.providerProposedPrice = newPrice;
    item.providerNote = newNote || 'السعر المقترح يشمل النقل والتوصيل حسب التفاصيل المذكورة.';
    item.status = 'awaiting_reply'; // بانتظار رد طالب الخدمة

    // إضافة خطوة في الـ Timeline
    if (!item.timeline) item.timeline = [];
    item.timeline.forEach(t => t.active = false);
    item.timeline.push({
      title: `تم إرسال رد جديد بسعر ${formatMoney(newPrice)}`,
      time: 'الآن (مباشر)',
      desc: newNote || 'تم إرسال العرض المقترح بانتظار رد وموافقة طالب الخدمة.',
      completed: true
    });
    item.timeline.push({
      title: 'بانتظار رد طالب الخدمة',
      time: 'قيد الانتظار',
      desc: 'الطلب بانتظار قرار طالب الخدمة بقبول السعر أو رفضه',
      active: true
    });

    window.closeModal('modalProviderReply');
    updateKPICards();
    renderTable();

    window.showToast('العروض والتفاوض', `تم إرسال العرض بنجاح على الطلب #${item.id} وتحديث الحالة إلى "بانتظار رد طالب الخدمة"`, 'success');
  }

  /**
   * فتح نافذة تأكيد إسناد الطلب العام (Modal)
   */
  function openAssignModal(requestId, offerId) {
    const item = offersData.find(o => o.id === requestId);
    if (!item) return;
    activeModalRequestId = requestId;
    activeAssignOfferId = offerId;

    let offer = null;
    if (item.publicOffers) {
      offer = item.publicOffers.find(off => off.id === offerId);
    }

    const providerName = offer ? offer.providerName : item.targetProvider;
    const price = offer ? offer.price : item.providerProposedPrice;

    const pNameEl = document.getElementById('assignModalProviderName');
    const pPriceEl = document.getElementById('assignModalPrice');
    const pRouteEl = document.getElementById('assignModalRoute');
    const pReqIdEl = document.getElementById('assignModalReqId');

    if (pNameEl) pNameEl.textContent = providerName;
    if (pPriceEl) pPriceEl.textContent = formatMoney(price);
    if (pRouteEl) pRouteEl.textContent = `${item.fromLocation} ← ${item.toLocation}`;
    if (pReqIdEl) pReqIdEl.textContent = item.id;

    window.openModal('modalAssignOffer');
  }

  /**
   * تأكيد إسناد الطلب لمقدم الخدمة
   */
  function confirmAssignOffer() {
    if (!activeModalRequestId) return;
    const item = offersData.find(o => o.id === activeModalRequestId);
    if (!item) return;

    let offer = null;
    if (item.publicOffers && activeAssignOfferId) {
      offer = item.publicOffers.find(off => off.id === activeAssignOfferId);
    }

    const providerName = offer ? offer.providerName : item.targetProvider;
    const price = offer ? offer.price : item.providerProposedPrice;

    item.status = 'assigned'; // تم إسناد الطلب
    item.targetProvider = providerName;
    item.providerProposedPrice = price;

    if (item.publicOffers) {
      item.publicOffers.forEach(off => {
        if (off.id === activeAssignOfferId) off.status = 'مُسند إليه';
      });
    }

    if (!item.timeline) item.timeline = [];
    item.timeline.forEach(t => t.active = false);
    item.timeline.push({
      title: `تم إسناد الطلب إلى (${providerName})`,
      time: 'الآن (مباشر)',
      desc: `تم اعتماد العرض بقيمة ${formatMoney(price)} وجارِ إعداد اتفاقية النقل`,
      completed: true
    });

    window.closeModal('modalAssignOffer');
    window.closeModal('modalOfferDetails');
    updateKPICards();
    renderTable();

    window.showToast('إسناد الطلب', `تم إسناد طلب النقل #${item.id} إلى مقدم الخدمة (${providerName}) بنجاح`, 'success');
  }

  /**
   * فتح نافذة إعادة نشر الطلب المرفوض (Modal)
   */
  function openRepublishModal(requestId) {
    const item = offersData.find(o => o.id === requestId);
    if (!item) return;
    activeModalRequestId = requestId;

    const reqIdEl = document.getElementById('republishModalReqId');
    if (reqIdEl) reqIdEl.textContent = item.id;

    window.openModal('modalRepublishRequest');
  }

  /**
   * تأكيد إعادة نشر الطلب
   */
  function confirmRepublishRequest() {
    if (!activeModalRequestId) return;
    const item = offersData.find(o => o.id === activeModalRequestId);
    if (!item) return;

    item.status = 'republished'; // أعيد النشر
    if (!item.timeline) item.timeline = [];
    item.timeline.forEach(t => t.active = false);
    item.timeline.push({
      title: 'تمت إعادة نشر طلب النقل',
      time: 'الآن (مباشر)',
      desc: 'أعيد طرح الطلب على المنصة لاستقبال عروض جديدة من السائقين ومكاتب النقل',
      completed: true
    });

    window.closeModal('modalRepublishRequest');
    updateKPICards();
    renderTable();

    window.showToast('إعادة النشر', `تمت إعادة نشر طلب النقل #${item.id} بنجاح لاستقبال عروض جديدة`, 'info');
  }

  /**
   * محاكاة وصول عرض جديد على الطلب العام (Simulation Toast & State)
   */
  function simulateNewOfferArrival() {
    const publicReq = offersData.find(o => o.requestType === 'public' && o.status !== 'assigned' && o.status !== 'cancelled');
    if (!publicReq) {
      window.showToast('تنبيه النظام', 'كافة الطلبات الحالية مسندة أو مكتملة العروض', 'info');
      return;
    }

    const newOfferPrice = publicReq.clientSuggestedPrice ? Math.round(publicReq.clientSuggestedPrice * 0.95) : 185000;
    const newOfferObj = {
      id: `OFF-${Date.now().toString().slice(-4)}`,
      providerName: 'مؤسسة صقر اليمن للنقل',
      providerType: 'company',
      rating: '4.8',
      vehicle: 'شاحنة مرسيدس 14 طن مغطاة',
      price: newOfferPrice,
      time: 'الآن',
      notes: 'عرض تنافسي سريع جاهز للتحميل مع فريق تنزيل مؤهل.',
      status: 'نشط'
    };

    if (!publicReq.publicOffers) publicReq.publicOffers = [];
    publicReq.publicOffers.unshift(newOfferObj);
    publicReq.targetProvider = `عدة مقدمي خدمة (${publicReq.publicOffers.length} عروض)`;
    publicReq.status = 'new_offer';

    updateKPICards();
    renderTable();

    window.showToast('عرض جديد!', `وصل عرض جديد بقيمة ${formatMoney(newOfferPrice)} على طلب النقل #${publicReq.id}`, 'info');
  }

  /**
   * إعادة ضبط كافة الفلاتر
   */
  function resetFilters() {
    currentFilter = {
      search: '',
      clientType: 'all',
      providerType: 'all',
      requestType: 'all',
      status: 'all'
    };

    const sInput = document.getElementById('offersSearchInput');
    const fClient = document.getElementById('filterOfferClientType');
    const fProvider = document.getElementById('filterOfferProviderType');
    const fTrack = document.getElementById('filterOfferRequestType');
    const fStatus = document.getElementById('filterOfferStatus');

    if (sInput) sInput.value = '';
    if (fClient) fClient.value = 'all';
    if (fProvider) fProvider.value = 'all';
    if (fTrack) fTrack.value = 'all';
    if (fStatus) fStatus.value = 'all';

    // تحديث الرقاقات السريعة
    document.querySelectorAll('.offers-quick-chip').forEach(chip => {
      chip.classList.toggle('active', chip.getAttribute('data-status') === 'all');
    });

    renderTable();
    window.showToast('الفلاتر', 'تمت إعادة ضبط جميع خيارات التصفية والبحث', 'info');
  }

  /**
   * ربط أحداث الفلاتر والبحث في الصفحة
   */
  function setupEventListeners() {
    const sInput = document.getElementById('offersSearchInput');
    const fClient = document.getElementById('filterOfferClientType');
    const fProvider = document.getElementById('filterOfferProviderType');
    const fTrack = document.getElementById('filterOfferRequestType');
    const fStatus = document.getElementById('filterOfferStatus');
    const btnReset = document.getElementById('btnResetOffersFilters');
    const btnFilter = document.getElementById('btnApplyOffersFilters');
    const btnSimulate = document.getElementById('btnSimulateNewOffer');
    const btnExport = document.getElementById('btnExportOffersReport');

    if (sInput) {
      sInput.addEventListener('input', (e) => {
        currentFilter.search = e.target.value;
        renderTable();
      });
    }

    if (fClient) {
      fClient.addEventListener('change', (e) => {
        currentFilter.clientType = e.target.value;
        renderTable();
      });
    }

    if (fProvider) {
      fProvider.addEventListener('change', (e) => {
        currentFilter.providerType = e.target.value;
        renderTable();
      });
    }

    if (fTrack) {
      fTrack.addEventListener('change', (e) => {
        currentFilter.requestType = e.target.value;
        renderTable();
      });
    }

    if (fStatus) {
      fStatus.addEventListener('change', (e) => {
        currentFilter.status = e.target.value;
        renderTable();
      });
    }

    if (btnReset) {
      btnReset.addEventListener('click', resetFilters);
    }

    if (btnFilter) {
      btnFilter.addEventListener('click', () => {
        renderTable();
        window.showToast('تطبيق التصفية', 'تم تحديث جدول العروض بناءً على المعايير المحددة', 'success');
      });
    }

    if (btnSimulate) {
      btnSimulate.addEventListener('click', simulateNewOfferArrival);
    }

    if (btnExport) {
      btnExport.addEventListener('click', () => {
        window.showToast('تصدير البيانات', 'تم إنشاء تقرير العروض والتفاوض بصيغة Excel/PDF بنجاح', 'success');
      });
    }

    // الرقاقات السريعة للفلترة
    document.querySelectorAll('.offers-quick-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('.offers-quick-chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');

        const status = chip.getAttribute('data-status');
        currentFilter.status = status;
        if (fStatus) fStatus.value = status;
        renderTable();
      });
    });

    // أحداث النوافذ المنبثقة
    const btnSubmitReply = document.getElementById('btnSubmitProviderReply');
    if (btnSubmitReply) {
      btnSubmitReply.addEventListener('click', submitProviderReply);
    }

    const btnConfirmAssign = document.getElementById('btnConfirmAssignOffer');
    if (btnConfirmAssign) {
      btnConfirmAssign.addEventListener('click', confirmAssignOffer);
    }

    const btnConfirmRepublish = document.getElementById('btnConfirmRepublish');
    if (btnConfirmRepublish) {
      btnConfirmRepublish.addEventListener('click', confirmRepublishRequest);
    }
  }

  /**
   * الدالة الرئيسية لتهيئة وعرض شاشة العروض والتفاوض
   */
  function render() {
    updateKPICards();
    renderTable();
    setupEventListeners();
  }

  // تصدير الكائن العام
  window.HamoulaOffersNegotiation = {
    render,
    openDetailsModal,
    openReplyModal,
    openAssignModal,
    openRepublishModal,
    resetFilters,
    simulateNewOfferArrival
  };

  // تهيئة عند اكتمال تحميل المستند
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      if (window.location.hash === '#offers-negotiation') {
        render();
      }
    });
  } else {
    if (window.location.hash === '#offers-negotiation') {
      render();
    }
  }

})();
