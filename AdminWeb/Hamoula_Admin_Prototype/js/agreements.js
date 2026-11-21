/**
 * ==============================================================================
 * HAMOULA PLATFORM ADMIN DASHBOARD — الاتفاقات (AGREEMENTS)
 * Screen: سجل الاتفاقات المبرمة وتأكيدات الأطراف والشروط المتفق عليها لنقل الحمولات
 * Desktop First — RTL — Theme Aware (Light/Dark)
 * ==============================================================================
 */

(function () {
  'use strict';

  // 12 سجلاً واقعياً للاتفاقات في اليمن تغطي جميع الحالات التشغيلية
  const INITIAL_AGREEMENTS_DATA = [
    {
      id: 'AGR-1024',
      requestId: 'TR-1024',
      clientName: 'أحمد محمد الشامي',
      clientType: 'citizen',
      clientPhone: '771234567',
      providerName: 'محمد علي',
      providerType: 'driver',
      providerPhone: '777890123',
      vehicleType: 'دينا',
      vehiclePlate: 'أ ب ت 1234',
      cargoType: 'أثاث منزلي',
      cargoDesc: 'أثاث منزل كامل مع أجهزة كهربائية وحساسة',
      fromLocation: 'صنعاء (حي الأصبحي)',
      toLocation: 'تعز (الحوبان)',
      pickupDate: '2026/09/22 - 09:00 ص',
      clientSuggestedPrice: 60000,
      providerProposedPrice: 75000,
      agreedPrice: 75000,
      clientConfirmed: true,
      clientConfirmedAt: '2026/09/20 - 11:00 ص',
      providerConfirmed: true,
      providerConfirmedAt: '2026/09/20 - 11:30 ص',
      status: 'confirmed',
      hasTrip: true,
      tripId: 'TRP-3001',
      date: '2026/09/20',
      updatedAt: '2026/09/20 - 11:30 ص',
      negotiationTimeline: [
        { title: 'طلب النقل', time: '2026/09/19 - 08:30 م', desc: 'أنشأ العميل طلب النقل بسعر مقترح: 60,000 ريال' },
        { title: 'العرض الأول من السائق', time: '2026/09/20 - 09:15 ص', desc: 'قدم السائق عرضاً بقيمة: 75,000 ريال مع عمال تنزيل' },
        { title: 'العرض النهائي المقبول', time: '2026/09/20 - 10:45 ص', desc: 'وافق طالب الخدمة على السعر النهائي: 75,000 ريال' },
        { title: 'تأكيد وتثبيت الاتفاق', time: '2026/09/20 - 11:30 ص', desc: 'أكد الطرفان الاتفاقية وتم تثبيت السعر النهائي' }
      ]
    },
    {
      id: 'AGR-1025',
      requestId: 'TR-1025',
      clientName: 'مؤسسة النور للتجارة',
      clientType: 'merchant',
      clientPhone: '772345678',
      providerName: 'شركة الأمان للنقل',
      providerType: 'company',
      providerPhone: '711223344',
      vehicleType: 'شاحنة كبيرة',
      vehiclePlate: 'س ش ع 5678',
      cargoType: 'بضائع تجارية ومواد غذائية',
      cargoDesc: 'كراتين زيوت طعام وسكر ودقيق على منصات خشبية',
      fromLocation: 'صنعاء (شارع تعز)',
      toLocation: 'عدن (المنصورة)',
      pickupDate: '2026/09/23 - 07:00 ص',
      clientSuggestedPrice: 300000,
      providerProposedPrice: 370000,
      agreedPrice: 350000,
      clientConfirmed: true,
      clientConfirmedAt: '2026/09/20 - 12:15 م',
      providerConfirmed: false,
      providerConfirmedAt: null,
      status: 'pending',
      hasTrip: false,
      tripId: null,
      date: '2026/09/20',
      updatedAt: '2026/09/20 - 12:15 م',
      negotiationTimeline: [
        { title: 'طلب النقل', time: '2026/09/19 - 02:00 م', desc: 'طلب نقل بضائع تجارية بسعر أولي: 300,000 ريال' },
        { title: 'العرض الأول', time: '2026/09/19 - 04:30 م', desc: 'عرض من شركة الأمان: 370,000 ريال شامل التأمين' },
        { title: 'عرض تفاوضي', time: '2026/09/20 - 10:00 ص', desc: 'طرح التاجر عرضاً تفاوضياً: 340,000 ريال' },
        { title: 'العرض النهائي', time: '2026/09/20 - 11:30 ص', desc: 'تم التوافق على السعر النهائي: 350,000 ريال' },
        { title: 'بانتظار تأكيد الشركة', time: 'الآن', desc: 'أكد التاجر الاتفاق، وبانتظار تأكيد شركة الأمان للنقل' }
      ]
    },
    {
      id: 'AGR-1026',
      requestId: 'TR-1026',
      clientName: 'شركة البركة للمقاولات',
      clientType: 'merchant',
      clientPhone: '773456789',
      providerName: 'صالح عبدالله الجابري',
      providerType: 'driver',
      providerPhone: '733556677',
      vehicleType: 'قاطرة',
      vehiclePlate: 'ق ر ط 9010',
      cargoType: 'مواد بناء (حديد وأسمنت)',
      cargoDesc: 'حديد تسليح 12 ملم وأكياس أسمنت بورتلاندي 20 طن',
      fromLocation: 'مأرب (المنطقة الصناعية)',
      toLocation: 'صنعاء (شارع الستين)',
      pickupDate: '2026/09/19 - 06:00 ص',
      clientSuggestedPrice: 320000,
      providerProposedPrice: 350000,
      agreedPrice: 350000,
      clientConfirmed: true,
      clientConfirmedAt: '2026/09/18 - 09:00 م',
      providerConfirmed: true,
      providerConfirmedAt: '2026/09/18 - 10:00 م',
      status: 'confirmed',
      hasTrip: true,
      tripId: 'TRP-3003',
      date: '2026/09/18',
      updatedAt: '2026/09/18 - 10:00 م',
      negotiationTimeline: [
        { title: 'طلب النقل', time: '2026/09/18 - 04:00 م', desc: 'طلب نقل حديد وأسمنت: 320,000 ريال' },
        { title: 'العرض الأول من السائق', time: '2026/09/18 - 06:30 م', desc: 'عرض السائق: 350,000 ريال نظراً للوزن الثقيل' },
        { title: 'العرض النهائي', time: '2026/09/18 - 08:30 م', desc: 'الموافقة على السعر: 350,000 ريال' },
        { title: 'تأكيد الاتفاق', time: '2026/09/18 - 10:00 م', desc: 'أكد الطرفان وتم إنشاء الرحلة بنجاح' }
      ]
    },
    {
      id: 'AGR-1027',
      requestId: 'TR-1027',
      clientName: 'محمد سعيد باوزير',
      clientType: 'citizen',
      clientPhone: '774567890',
      providerName: 'علي حسين الزبيدي',
      providerType: 'driver',
      providerPhone: '778901234',
      vehicleType: 'دينا',
      vehiclePlate: 'ع ل ز 3344',
      cargoType: 'أثاث مكتبي وأجهزة',
      cargoDesc: 'مكاتب خشبية وكراسي وشاشات حواسيب',
      fromLocation: 'عدن (المعلا)',
      toLocation: 'حضرموت (المكلا)',
      pickupDate: '2026/09/20 - 07:00 ص',
      clientSuggestedPrice: 160000,
      providerProposedPrice: 190000,
      agreedPrice: 180000,
      clientConfirmed: true,
      clientConfirmedAt: '2026/09/19 - 05:00 م',
      providerConfirmed: true,
      providerConfirmedAt: '2026/09/19 - 06:00 م',
      status: 'confirmed',
      hasTrip: true,
      tripId: 'TRP-3004',
      date: '2026/09/19',
      updatedAt: '2026/09/19 - 06:00 م',
      negotiationTimeline: [
        { title: 'طلب النقل', time: '2026/09/19 - 11:00 ص', desc: 'سعر مقترح: 160,000 ريال' },
        { title: 'العرض الأول', time: '2026/09/19 - 01:30 م', desc: 'عرض السائق: 190,000 ريال لطول المسافة' },
        { title: 'العرض النهائي', time: '2026/09/19 - 04:00 م', desc: 'الاتفاق النهائي على: 180,000 ريال' },
        { title: 'تأكيد الاتفاق', time: '2026/09/19 - 06:00 م', desc: 'أكد الطرفان الاتفاقية' }
      ]
    },
    {
      id: 'AGR-1028',
      requestId: 'TR-1028',
      clientName: 'مجموعة الحارث التجارية',
      clientType: 'merchant',
      clientPhone: '775678901',
      providerName: 'شركة القافلة للنقل',
      providerType: 'company',
      providerPhone: '712345678',
      vehicleType: 'شاحنة مبردة',
      vehiclePlate: 'ح ر ث 7788',
      cargoType: 'أسماك طازجة مبردة',
      cargoDesc: 'حمولة أسماك تونة وجمبري مبردة بدرجة -4 مئوية',
      fromLocation: 'الحديدة (ميناء الحديدة)',
      toLocation: 'صنعاء (سوق الجملة)',
      pickupDate: '2026/09/22 - 04:00 ص',
      clientSuggestedPrice: 90000,
      providerProposedPrice: 100000,
      agreedPrice: 95000,
      clientConfirmed: true,
      clientConfirmedAt: '2026/09/20 - 08:30 ص',
      providerConfirmed: true,
      providerConfirmedAt: '2026/09/20 - 09:00 ص',
      status: 'confirmed',
      hasTrip: false, // مؤكد ولم تنشأ رحلة بعد — جاهز للتجربة!
      tripId: null,
      date: '2026/09/20',
      updatedAt: '2026/09/20 - 09:00 ص',
      negotiationTimeline: [
        { title: 'طلب النقل', time: '2026/09/19 - 09:00 م', desc: 'طلب شاحنة مبردة بسعر: 90,000 ريال' },
        { title: 'العرض الأول', time: '2026/09/19 - 10:15 م', desc: 'عرض شركة القافلة: 100,000 ريال مع تشغيل تبريد مستمر' },
        { title: 'العرض النهائي', time: '2026/09/20 - 08:00 ص', desc: 'التوافق على السعر النهائي: 95,000 ريال' },
        { title: 'تأكيد الاتفاق', time: '2026/09/20 - 09:00 ص', desc: 'أكد الطرفان وجاهز لإنشاء الرحلة' }
      ]
    },
    {
      id: 'AGR-1029',
      requestId: 'TR-1029',
      clientName: 'خالد عبدالرحمن الصبري',
      clientType: 'citizen',
      clientPhone: '776789012',
      providerName: 'هاشم علي المرادي',
      providerType: 'driver',
      providerPhone: '773210987',
      vehicleType: 'دينا',
      vehiclePlate: 'هـ م ر 4455',
      cargoType: 'أجهزة كهرومنزلية',
      cargoDesc: 'غسالات وثلاجات وتلفزيونات جديدة في كراتينها',
      fromLocation: 'صنعاء (شارع صخر)',
      toLocation: 'ذمار (الشارع العام)',
      pickupDate: '2026/09/23 - 10:00 ص',
      clientSuggestedPrice: 40000,
      providerProposedPrice: 50000,
      agreedPrice: 45000,
      clientConfirmed: false,
      clientConfirmedAt: null,
      providerConfirmed: true,
      providerConfirmedAt: '2026/09/20 - 01:00 م',
      status: 'pending',
      hasTrip: false,
      tripId: null,
      date: '2026/09/20',
      updatedAt: '2026/09/20 - 01:00 م',
      negotiationTimeline: [
        { title: 'طلب النقل', time: '2026/09/20 - 09:30 ص', desc: 'طلب نقل أجهزة بسعر: 40,000 ريال' },
        { title: 'العرض الأول من السائق', time: '2026/09/20 - 11:00 ص', desc: 'السائق اقترح: 50,000 ريال' },
        { title: 'العرض النهائي', time: '2026/09/20 - 12:30 م', desc: 'تم التوافق على: 45,000 ريال' },
        { title: 'بانتظار تأكيد المواطن', time: 'الآن', desc: 'أكد السائق هاشم المرادي، بانتظار تأكيد خالد الصبري' }
      ]
    },
    {
      id: 'AGR-1030',
      requestId: 'TR-1030',
      clientName: 'مصنع الهلال للبلاستيك',
      clientType: 'merchant',
      clientPhone: '777890124',
      providerName: 'مكتب الصقر السريع للنقل',
      providerType: 'company',
      providerPhone: '713456789',
      vehicleType: 'قاطرة',
      vehiclePlate: 'ص ق ر 6677',
      cargoType: 'حبيبات بلاستيكية خام',
      cargoDesc: 'أكياس حبيبات بوليمر 25 كجم بإجمالي 25 طن',
      fromLocation: 'الحديدة (المنطقة الصناعية)',
      toLocation: 'تعز (مدينة النور)',
      pickupDate: '2026/09/18 - 08:00 ص',
      clientSuggestedPrice: 260000,
      providerProposedPrice: 300000,
      agreedPrice: 280000,
      clientConfirmed: true,
      clientConfirmedAt: '2026/09/17 - 04:00 م',
      providerConfirmed: true,
      providerConfirmedAt: '2026/09/17 - 05:00 م',
      status: 'cancelled',
      cancelReason: 'تعذر توفير قاطرة بالحمولة المطلوبة في الموعد المحدد وتراجع الطرفين عن الاتفاق بالتراضي',
      cancelDate: '2026/09/18 - 09:00 ص',
      hasTrip: false,
      tripId: null,
      date: '2026/09/17',
      updatedAt: '2026/09/18 - 09:00 ص',
      negotiationTimeline: [
        { title: 'طلب النقل', time: '2026/09/17 - 10:00 ص', desc: 'طلب نقل 25 طن بلاستيك: 260,000 ريال' },
        { title: 'العرض النهائي', time: '2026/09/17 - 03:00 م', desc: 'تم التوافق على: 280,000 ريال' },
        { title: 'تأكيد أولي', time: '2026/09/17 - 05:00 م', desc: 'أكد الطرفان الاتفاقية' },
        { title: 'إلغاء الاتفاق', time: '2026/09/18 - 09:00 ص', desc: 'تم الإلغاء: تعذر توفير القاطرة بالموعد' }
      ]
    },
    {
      id: 'AGR-1031',
      requestId: 'TR-1031',
      clientName: 'سمير فؤاد العريقي',
      clientType: 'citizen',
      clientPhone: '778901235',
      providerName: 'عمار صالح الجعدي',
      providerType: 'driver',
      providerPhone: '774567891',
      vehicleType: 'دينا',
      vehiclePlate: 'ع م ر 8899',
      cargoType: 'أثاث منزلي',
      cargoDesc: 'غرفة نوم وطقم كنب وغسالة',
      fromLocation: 'تعز (التحرير)',
      toLocation: 'إب (العدين)',
      pickupDate: '2026/09/19 - 09:00 ص',
      clientSuggestedPrice: 55000,
      providerProposedPrice: 70000,
      agreedPrice: 65000,
      clientConfirmed: true,
      clientConfirmedAt: '2026/09/18 - 02:00 م',
      providerConfirmed: false,
      providerConfirmedAt: null,
      status: 'cancelled',
      cancelReason: 'إلغاء من قبل طالب الخدمة لتأجيل موعد الانتقال والظروف العائلية',
      cancelDate: '2026/09/19 - 08:00 ص',
      hasTrip: false,
      tripId: null,
      date: '2026/09/18',
      updatedAt: '2026/09/19 - 08:00 ص',
      negotiationTimeline: [
        { title: 'طلب النقل', time: '2026/09/18 - 10:00 ص', desc: 'سعر مقترح: 55,000 ريال' },
        { title: 'العرض النهائي', time: '2026/09/18 - 01:00 م', desc: 'توافق على: 65,000 ريال' },
        { title: 'إلغاء الاتفاق', time: '2026/09/19 - 08:00 ص', desc: 'ألغى العميل الطلب لظروف خاصة' }
      ]
    },
    {
      id: 'AGR-1032',
      requestId: 'TR-1032',
      clientName: 'شركة سبأ للأدوية والمستلزمات',
      clientType: 'merchant',
      clientPhone: '779012346',
      providerName: 'شركة المتحدون لنقل الأدوية',
      providerType: 'company',
      providerPhone: '714567890',
      vehicleType: 'شاحنة مبردة',
      vehiclePlate: 'م ت ح 1122',
      cargoType: 'أدوية ومستلزمات طبية مبردة',
      cargoDesc: 'أدوية حساسة للحرارة ومحاليل ومضادات حيوية',
      fromLocation: 'صنعاء (مذابح)',
      toLocation: 'المكلا (فوه)',
      pickupDate: '2026/09/24 - 06:00 ص',
      clientSuggestedPrice: 380000,
      providerProposedPrice: 450000,
      agreedPrice: 420000,
      clientConfirmed: true,
      clientConfirmedAt: '2026/09/20 - 09:30 ص',
      providerConfirmed: true,
      providerConfirmedAt: '2026/09/20 - 10:00 ص',
      status: 'confirmed',
      hasTrip: false, // مؤكد ولم تنشأ رحلة بعد — جاهز للتجربة!
      tripId: null,
      date: '2026/09/20',
      updatedAt: '2026/09/20 - 10:00 ص',
      negotiationTimeline: [
        { title: 'طلب النقل', time: '2026/09/19 - 03:00 م', desc: 'طلب شاحنة مبردة للأدوية: 380,000 ريال' },
        { title: 'العرض الأول', time: '2026/09/19 - 06:00 م', desc: 'عرض المتحدون: 450,000 ريال مع تسجيل درجات الحرارة' },
        { title: 'العرض النهائي', time: '2026/09/20 - 09:00 ص', desc: 'تم التوافق على: 420,000 ريال' },
        { title: 'تأكيد الاتفاق', time: '2026/09/20 - 10:00 ص', desc: 'أكد الطرفان الاتفاق وجاهز للرحلة' }
      ]
    },
    {
      id: 'AGR-1033',
      requestId: 'TR-1033',
      clientName: 'عبدالغني قاسم المقرمي',
      clientType: 'citizen',
      clientPhone: '770123457',
      providerName: 'فؤاد عبده الشرجبي',
      providerType: 'driver',
      providerPhone: '775678902',
      vehicleType: 'دينا',
      vehiclePlate: 'ف ش ر 3322',
      cargoType: 'مواد تموينية وبضائع منزلية',
      cargoDesc: 'أكياس أرز وسكر وزيوت ومستلزمات منزلية',
      fromLocation: 'تعز (صالة)',
      toLocation: 'لحج (الحوطة)',
      pickupDate: '2026/09/23 - 08:00 ص',
      clientSuggestedPrice: 50000,
      providerProposedPrice: 60000,
      agreedPrice: 55000,
      clientConfirmed: true,
      clientConfirmedAt: '2026/09/20 - 11:00 ص',
      providerConfirmed: false,
      providerConfirmedAt: null,
      status: 'pending',
      hasTrip: false,
      tripId: null,
      date: '2026/09/20',
      updatedAt: '2026/09/20 - 11:00 ص',
      negotiationTimeline: [
        { title: 'طلب النقل', time: '2026/09/20 - 08:00 ص', desc: 'سعر مقترح: 50,000 ريال' },
        { title: 'العرض الأول من السائق', time: '2026/09/20 - 09:30 ص', desc: 'عرض السائق: 60,000 ريال' },
        { title: 'العرض النهائي', time: '2026/09/20 - 10:30 ص', desc: 'التوافق على: 55,000 ريال' },
        { title: 'بانتظار تأكيد السائق', time: 'الآن', desc: 'أكد طالب الخدمة، وبانتظار تأكيد السائق فؤاد الشرجبي' }
      ]
    },
    {
      id: 'AGR-1034',
      requestId: 'TR-1034',
      clientName: 'مؤسسة الوفاء للتجارة والاستيراد',
      clientType: 'merchant',
      clientPhone: '771234568',
      providerName: 'أسطول الجزيرة للنقل الثقيل',
      providerType: 'company',
      providerPhone: '715678901',
      vehicleType: 'قاطرة',
      vehiclePlate: 'ج ز ر 5566',
      cargoType: 'مواد بناء وكابلات كهربائية',
      cargoDesc: 'بكرات كابلات ضغط عالي وقواطع ومحولات',
      fromLocation: 'عدن (الميناء)',
      toLocation: 'صنعاء (حي النهضة)',
      pickupDate: '2026/09/25 - 06:00 ص',
      clientSuggestedPrice: 520000,
      providerProposedPrice: 620000,
      agreedPrice: 580000,
      clientConfirmed: true,
      clientConfirmedAt: '2026/09/20 - 07:30 ص',
      providerConfirmed: true,
      providerConfirmedAt: '2026/09/20 - 08:15 ص',
      status: 'confirmed',
      hasTrip: false, // مؤكد ولم تنشأ رحلة بعد — جاهز للتجربة!
      tripId: null,
      date: '2026/09/20',
      updatedAt: '2026/09/20 - 08:15 ص',
      negotiationTimeline: [
        { title: 'طلب النقل', time: '2026/09/19 - 01:00 م', desc: 'طلب قاطرة لكابلات ثقيلة: 520,000 ريال' },
        { title: 'العرض الأول', time: '2026/09/19 - 05:00 م', desc: 'عرض الجزيرة: 620,000 ريال شامل رسوم الطرق' },
        { title: 'العرض النهائي', time: '2026/09/20 - 07:00 ص', desc: 'تم التوافق على: 580,000 ريال' },
        { title: 'تأكيد الاتفاق', time: '2026/09/20 - 08:15 ص', desc: 'أكد الطرفان والاتفاق جاهز لإنشاء الرحلة' }
      ]
    },
    {
      id: 'AGR-1035',
      requestId: 'TR-1035',
      clientName: 'عادل محمد القدسي',
      clientType: 'citizen',
      clientPhone: '772345679',
      providerName: 'ماجد ناصر الوادعي',
      providerType: 'driver',
      providerPhone: '776789013',
      vehicleType: 'دينا',
      vehiclePlate: 'و د ع 9900',
      cargoType: 'بضائع متنوعة وأدوات ورشة',
      cargoDesc: 'معدات صيانة ومكائن لحام وأدوات يدوية',
      fromLocation: 'صنعاء (الحصبة)',
      toLocation: 'عمران (خمر)',
      pickupDate: '2026/09/18 - 11:00 ص',
      clientSuggestedPrice: 70000,
      providerProposedPrice: 90000,
      agreedPrice: 85000,
      clientConfirmed: true,
      clientConfirmedAt: '2026/09/17 - 02:00 م',
      providerConfirmed: false,
      providerConfirmedAt: null,
      status: 'cancelled',
      cancelReason: 'عدم الاتفاق على شروط التفريغ وصعوبة الوصول للموقع النهائي في خمر',
      cancelDate: '2026/09/17 - 06:00 م',
      hasTrip: false,
      tripId: null,
      date: '2026/09/17',
      updatedAt: '2026/09/17 - 06:00 م',
      negotiationTimeline: [
        { title: 'طلب النقل', time: '2026/09/17 - 09:00 ص', desc: 'طلب نقل أدوات ورشة: 70,000 ريال' },
        { title: 'العرض النهائي', time: '2026/09/17 - 01:00 م', desc: 'تم التوافق على: 85,000 ريال' },
        { title: 'إلغاء الاتفاق', time: '2026/09/17 - 06:00 م', desc: 'تم الإلغاء لتعذر وصول الشاحنة للموقع' }
      ]
    }
  ];

  // ─── State ───────────────────────────────
  let agreementsData = INITIAL_AGREEMENTS_DATA.slice();
  let filteredData = agreementsData.slice();
  let selectedAgreement = null;
  let activeStatusTab = 'all';

  // ─── Formatters ───────────────────────────
  function formatPrice(num) {
    if (num == null) return '—';
    return Number(num).toLocaleString('ar-YE') + ' <span class="price-currency">ريال</span>';
  }

  function getClientTypeLabel(type) {
    return type === 'merchant' ? 'تاجر' : 'مواطن';
  }

  function getProviderTypeLabel(type) {
    return type === 'company' ? 'مكتب/شركة نقل' : 'سائق';
  }

  function getStatusBadge(status) {
    switch (status) {
      case 'confirmed':
        return '<span class="agr-status-badge confirmed"><svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="20 6 9 17 4 12"/></svg> مؤكد</span>';
      case 'pending':
        return '<span class="agr-status-badge pending"><svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> بانتظار التأكيد</span>';
      case 'cancelled':
        return '<span class="agr-status-badge cancelled"><svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg> ملغى</span>';
      default:
        return `<span class="agr-status-badge">${status}</span>`;
    }
  }

  function getConfirmPill(isConfirmed) {
    if (isConfirmed) {
      return '<span class="confirm-pill confirmed"><svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="20 6 9 17 4 12"/></svg> مؤكد</span>';
    }
    return '<span class="confirm-pill pending"><svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> بانتظار التأكيد</span>';
  }

  // ─── Render Functions ─────────────────────
  function updateKPIs() {
    const total = agreementsData.length;
    const pending = agreementsData.filter(a => a.status === 'pending').length;
    const confirmed = agreementsData.filter(a => a.status === 'confirmed').length;
    const cancelled = agreementsData.filter(a => a.status === 'cancelled').length;

    const elTotal = document.getElementById('kpiAgrTotal');
    const elPending = document.getElementById('kpiAgrPending');
    const elConfirmed = document.getElementById('kpiAgrConfirmed');
    const elCancelled = document.getElementById('kpiAgrCancelled');
    const elHeaderBadge = document.getElementById('agreementsHeaderBadge');

    if (elTotal) elTotal.textContent = total;
    if (elPending) elPending.textContent = pending;
    if (elConfirmed) elConfirmed.textContent = confirmed;
    if (elCancelled) elCancelled.textContent = cancelled;
    if (elHeaderBadge) elHeaderBadge.textContent = `${total} اتفاقاً إجمالاً`;
  }

  function renderTable() {
    const tbody = document.getElementById('agreementsTableBody');
    const countEl = document.getElementById('agreementsResultsCount');
    const emptyState = document.getElementById('agreementsEmptyState');
    const tableContainer = document.getElementById('agreementsTableContainer');

    if (!tbody) return;

    if (countEl) {
      countEl.textContent = `عرض ${filteredData.length} من أصل ${agreementsData.length} اتفاقاً`;
    }

    if (filteredData.length === 0) {
      if (tableContainer) tableContainer.style.display = 'none';
      if (emptyState) emptyState.style.display = 'block';
      tbody.innerHTML = '';
      return;
    }

    if (tableContainer) tableContainer.style.display = 'block';
    if (emptyState) emptyState.style.display = 'none';

    tbody.innerHTML = filteredData.map(agr => {
      // Actions logic according to user requirements
      let actionBtn = '';
      if (agr.status === 'confirmed') {
        if (agr.hasTrip) {
          actionBtn = `
            <button type="button" class="btn-trip-view" onclick="window.HamoulaAgreements.viewTrip('${agr.tripId}')" title="عرض تفاصيل الرحلة المنشأة">
              <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><polygon points="5 3 19 12 5 21 5 3"/></svg>
              <span>عرض الرحلة</span>
            </button>
          `;
        } else {
          actionBtn = `
            <button type="button" class="btn-trip-create" onclick="window.HamoulaAgreements.openCreateTrip('${agr.id}')" title="إنشاء رحلة جديدة بناءً على هذا الاتفاق">
              <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              <span>إنشاء الرحلة</span>
            </button>
          `;
        }
      }

      return `
        <tr data-id="${agr.id}">
          <td>
            <span class="agr-id-badge">${agr.id}</span>
          </td>
          <td>
            <span class="agr-req-badge">${agr.requestId}</span>
          </td>
          <td>
            <div class="party-cell">
              <span class="party-name">${agr.clientName}</span>
            </div>
          </td>
          <td>
            <span class="party-tag ${agr.clientType}">${getClientTypeLabel(agr.clientType)}</span>
          </td>
          <td>
            <div class="party-cell">
              <span class="party-name">${agr.providerName}</span>
            </div>
          </td>
          <td>
            <span class="party-tag ${agr.providerType}">${getProviderTypeLabel(agr.providerType)}</span>
          </td>
          <td>
            <div class="price-cell">${formatPrice(agr.agreedPrice)}</div>
          </td>
          <td>
            ${getConfirmPill(agr.clientConfirmed)}
          </td>
          <td>
            ${getConfirmPill(agr.providerConfirmed)}
          </td>
          <td>
            ${getStatusBadge(agr.status)}
          </td>
          <td style="font-size: 12px; color: var(--text-muted); white-space: nowrap;">
            ${agr.date}
          </td>
          <td>
            <div class="table-actions-cell">
              <button type="button" class="btn btn-secondary btn-sm" onclick="window.HamoulaAgreements.openDetails('${agr.id}')" title="عرض تفاصيل الاتفاق">
                <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" stroke-width="2" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                <span>عرض التفاصيل</span>
              </button>
              ${actionBtn}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  // ─── Filter & Search Logic ────────────────
  function applyFilters() {
    const searchVal = (document.getElementById('agrSearchInput')?.value || '').trim().toLowerCase();
    const statusVal = document.getElementById('agrStatusFilter')?.value || 'all';
    const clientTypeVal = document.getElementById('agrClientTypeFilter')?.value || 'all';
    const providerTypeVal = document.getElementById('agrProviderTypeFilter')?.value || 'all';

    filteredData = agreementsData.filter(item => {
      // 1. Status Filter
      if (activeStatusTab !== 'all' && item.status !== activeStatusTab) return false;
      if (statusVal !== 'all' && item.status !== statusVal) return false;

      // 2. Client Type Filter
      if (clientTypeVal !== 'all' && item.clientType !== clientTypeVal) return false;

      // 3. Provider Type Filter
      if (providerTypeVal !== 'all' && item.providerType !== providerTypeVal) return false;

      // 4. Search query
      if (searchVal) {
        const matchId = item.id.toLowerCase().includes(searchVal);
        const matchReq = item.requestId.toLowerCase().includes(searchVal);
        const matchClient = item.clientName.toLowerCase().includes(searchVal);
        const matchProvider = item.providerName.toLowerCase().includes(searchVal);
        const matchCargo = (item.cargoType || '').toLowerCase().includes(searchVal);
        if (!matchId && !matchReq && !matchClient && !matchProvider && !matchCargo) {
          return false;
        }
      }

      return true;
    });

    renderTable();
  }

  function resetFilters() {
    const searchInput = document.getElementById('agrSearchInput');
    const statusFilter = document.getElementById('agrStatusFilter');
    const clientTypeFilter = document.getElementById('agrClientTypeFilter');
    const providerTypeFilter = document.getElementById('agrProviderTypeFilter');

    if (searchInput) searchInput.value = '';
    if (statusFilter) statusFilter.value = 'all';
    if (clientTypeFilter) clientTypeFilter.value = 'all';
    if (providerTypeFilter) providerTypeFilter.value = 'all';

    activeStatusTab = 'all';
    document.querySelectorAll('.agreements-chip').forEach(chip => {
      chip.classList.toggle('active', chip.dataset.status === 'all');
    });

    filteredData = agreementsData.slice();
    renderTable();
  }

  // ─── Modal Logic: Details Modal ───────────
  function openDetails(agrId) {
    const agr = agreementsData.find(a => a.id === agrId);
    if (!agr) return;
    selectedAgreement = agr;

    // Header & title
    const modalTitle = document.getElementById('admTitle');
    if (modalTitle) modalTitle.textContent = `تفاصيل الاتفاق #${agr.id}`;

    // Banner message & styling
    const banner = document.getElementById('admBanner');
    if (banner) {
      banner.className = `agr-modal-banner ${agr.status}`;
      if (agr.status === 'confirmed') {
        banner.innerHTML = `
          <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          <div>
            <strong>الاتفاق مؤكد من الطرفين:</strong> تم تثبيت الشروط والسعر المتفق عليه، والاتفاق جاهز للتنفيذ.
          </div>
        `;
      } else if (agr.status === 'pending') {
        banner.innerHTML = `
          <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          <div>
            <strong>الاتفاق بانتظار تأكيد الطرف الآخر:</strong> 
            ${!agr.clientConfirmed ? 'بانتظار تأكيد طالب الخدمة (' + agr.clientName + ')' : ''}
            ${!agr.providerConfirmed ? 'بانتظار تأكيد مقدم الخدمة (' + agr.providerName + ')' : ''}
          </div>
        `;
      } else if (agr.status === 'cancelled') {
        banner.innerHTML = `
          <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
          <div>
            <strong>تم إلغاء الاتفاق:</strong> ${agr.cancelReason} (${agr.cancelDate})
          </div>
        `;
      }
    }

    // First: Agreement info
    document.getElementById('admId').textContent = agr.id;
    document.getElementById('admReqId').textContent = agr.requestId;
    document.getElementById('admStatusBadge').innerHTML = getStatusBadge(agr.status);
    document.getElementById('admCreatedAt').textContent = agr.date;
    document.getElementById('admUpdatedAt').textContent = agr.updatedAt || agr.date;

    // Second: Client info
    document.getElementById('admClientName').textContent = agr.clientName;
    document.getElementById('admClientType').textContent = getClientTypeLabel(agr.clientType);
    document.getElementById('admClientTypeTag').className = `party-tag ${agr.clientType}`;
    document.getElementById('admClientPhone').textContent = agr.clientPhone || '77XXXXXXX';

    // Third: Provider info
    document.getElementById('admProviderName').textContent = agr.providerName;
    document.getElementById('admProviderType').textContent = getProviderTypeLabel(agr.providerType);
    document.getElementById('admProviderTypeTag').className = `party-tag ${agr.providerType}`;
    document.getElementById('admProviderPhone').textContent = agr.providerPhone || '77XXXXXXX';
    document.getElementById('admVehicleInfo').textContent = `${agr.vehicleType} (${agr.vehiclePlate})`;

    // Fourth: Price breakdown
    document.getElementById('admClientInitialPrice').textContent = Number(agr.clientSuggestedPrice).toLocaleString('ar-YE') + ' ريال';
    document.getElementById('admProviderCounterPrice').textContent = Number(agr.providerProposedPrice).toLocaleString('ar-YE') + ' ريال';
    document.getElementById('admFinalAgreedPrice').textContent = Number(agr.agreedPrice).toLocaleString('ar-YE') + ' ريال';

    // Fifth: Transport specs
    document.getElementById('admCargoType').textContent = agr.cargoType;
    document.getElementById('admCargoDesc').textContent = agr.cargoDesc || '—';
    document.getElementById('admFromLoc').textContent = agr.fromLocation;
    document.getElementById('admToLoc').textContent = agr.toLocation;
    document.getElementById('admPickupDate').textContent = agr.pickupDate;

    // Sixth: Confirmations
    const clientConfBox = document.getElementById('admClientConfirmation');
    if (clientConfBox) {
      if (agr.clientConfirmed) {
        clientConfBox.innerHTML = `
          <div style="display:flex; align-items:center; gap:6px; color:#059669; font-weight:600;">
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="20 6 9 17 4 12"/></svg>
            <span>تم التأكيد</span>
          </div>
          <span style="font-size:11px; color:var(--text-muted);">${agr.clientConfirmedAt || '—'}</span>
        `;
      } else {
        clientConfBox.innerHTML = `
          <div style="display:flex; align-items:center; gap:6px; color:#d97706; font-weight:600;">
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            <span>بانتظار التأكيد</span>
          </div>
          <span style="font-size:11px; color:var(--text-muted);">لم يتم التأكيد بعد</span>
        `;
      }
    }

    const providerConfBox = document.getElementById('admProviderConfirmation');
    if (providerConfBox) {
      if (agr.providerConfirmed) {
        providerConfBox.innerHTML = `
          <div style="display:flex; align-items:center; gap:6px; color:#059669; font-weight:600;">
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2.5" fill="none"><polyline points="20 6 9 17 4 12"/></svg>
            <span>تم التأكيد</span>
          </div>
          <span style="font-size:11px; color:var(--text-muted);">${agr.providerConfirmedAt || '—'}</span>
        `;
      } else {
        providerConfBox.innerHTML = `
          <div style="display:flex; align-items:center; gap:6px; color:#d97706; font-weight:600;">
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            <span>بانتظار التأكيد</span>
          </div>
          <span style="font-size:11px; color:var(--text-muted);">لم يتم التأكيد بعد</span>
        `;
      }
    }

    // Seventh: Negotiation Timeline
    const timelineContainer = document.getElementById('admNegotiationTimeline');
    if (timelineContainer && agr.negotiationTimeline) {
      timelineContainer.innerHTML = agr.negotiationTimeline.map(step => `
        <div class="agr-timeline-step">
          <div class="agr-timeline-header">
            <span class="agr-timeline-title">${step.title}</span>
            <span class="agr-timeline-time">${step.time}</span>
          </div>
          <div class="agr-timeline-desc">${step.desc}</div>
        </div>
      `).join('');
    }

    // Modal Footer Actions
    const modalActionBtnContainer = document.getElementById('admFooterActions');
    if (modalActionBtnContainer) {
      if (agr.status === 'confirmed') {
        if (agr.hasTrip) {
          modalActionBtnContainer.innerHTML = `
            <button type="button" class="btn btn-secondary" onclick="window.HamoulaAgreements.closeModal('agreementDetailsModal')">إغلاق</button>
            <button type="button" class="btn-trip-view" style="font-size:13px; padding:7px 14px;" onclick="window.HamoulaAgreements.closeModal('agreementDetailsModal'); window.HamoulaAgreements.viewTrip('${agr.tripId}')">
              <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><polygon points="5 3 19 12 5 21 5 3"/></svg>
              <span>عرض الرحلة (#${agr.tripId})</span>
            </button>
          `;
        } else {
          modalActionBtnContainer.innerHTML = `
            <button type="button" class="btn btn-secondary" onclick="window.HamoulaAgreements.closeModal('agreementDetailsModal')">إغلاق</button>
            <button type="button" class="btn btn-primary" onclick="window.HamoulaAgreements.closeModal('agreementDetailsModal'); window.HamoulaAgreements.openCreateTrip('${agr.id}')">
              <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              <span>إنشاء الرحلة الآن</span>
            </button>
          `;
        }
      } else {
        modalActionBtnContainer.innerHTML = `
          <button type="button" class="btn btn-secondary" onclick="window.HamoulaAgreements.closeModal('agreementDetailsModal')">إغلاق</button>
        `;
      }
    }

    // Show modal
    const modalEl = document.getElementById('agreementDetailsModal');
    if (modalEl) modalEl.style.display = 'flex';
  }

  // ─── Modal Logic: Create Trip Modal ───────
  function openCreateTrip(agrId) {
    const agr = agreementsData.find(a => a.id === agrId);
    if (!agr) return;
    if (agr.hasTrip) {
      if (window.showToast) window.showToast('تنبيه تشغيلي', 'تم إنشاء رحلة سابقة لهذا الاتفاق بالفعل ولا يمكن إنشاء رحلتين.', 'info');
      return;
    }
    selectedAgreement = agr;

    document.getElementById('ctmClient').textContent = `${agr.clientName} (${getClientTypeLabel(agr.clientType)})`;
    document.getElementById('ctmProvider').textContent = `${agr.providerName} (${getProviderTypeLabel(agr.providerType)})`;
    document.getElementById('ctmPrice').textContent = Number(agr.agreedPrice).toLocaleString('ar-YE') + ' ريال';
    document.getElementById('ctmRoute').textContent = `من: ${agr.fromLocation} ← إلى: ${agr.toLocation}`;
    document.getElementById('ctmDate').textContent = agr.pickupDate;
    document.getElementById('ctmVehicle').textContent = `${agr.vehicleType} (${agr.vehiclePlate})`;

    const modalEl = document.getElementById('createTripModal');
    if (modalEl) modalEl.style.display = 'flex';
  }

  function confirmCreateTrip() {
    if (!selectedAgreement) return;

    // Generate new trip ID
    const newTripId = 'TRP-' + (3000 + agreementsData.filter(a => a.hasTrip).length + 1);

    // Update agreement state
    selectedAgreement.hasTrip = true;
    selectedAgreement.tripId = newTripId;

    // Close modal
    closeModal('createTripModal');

    // Update table
    renderTable();

    // Show toast
    if (window.showToast) {
      window.showToast('تم إنشاء الرحلة بنجاح', `تم إنشاء الرحلة رقم #${newTripId} بنجاح وربطها بالاتفاق ${selectedAgreement.id}`, 'success');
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
    const modalEl = document.getElementById('exportAgreementsModal');
    if (modalEl) modalEl.style.display = 'flex';
  }

  function confirmExport() {
    const scope = document.querySelector('input[name="agrExportScope"]:checked')?.value || 'all';
    closeModal('exportAgreementsModal');

    let count = agreementsData.length;
    let scopeText = 'جميع الاتفاقات';
    if (scope === 'confirmed') {
      count = agreementsData.filter(a => a.status === 'confirmed').length;
      scopeText = 'الاتفاقات المؤكدة';
    } else if (scope === 'pending') {
      count = agreementsData.filter(a => a.status === 'pending').length;
      scopeText = 'الاتفاقات بانتظار التأكيد';
    } else if (scope === 'cancelled') {
      count = agreementsData.filter(a => a.status === 'cancelled').length;
      scopeText = 'الاتفاقات الملغاة';
    }

    if (window.showToast) {
      window.showToast('تم تصدير التقرير', `تم تجهيز وتصدير تقرير (${scopeText}) بعدد ${count} سجلاً بصيغة Excel بنجاح`, 'success');
    }
  }

  function closeModal(modalId) {
    const modalEl = document.getElementById(modalId);
    if (modalEl) modalEl.style.display = 'none';
  }

  // ─── Refresh Data ─────────────────────────
  function refreshData() {
    const btn = document.getElementById('btnRefreshAgreements');
    if (btn) {
      btn.disabled = true;
      const origContent = btn.innerHTML;
      btn.innerHTML = `
        <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none" style="animation: spin 0.8s linear infinite;"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
        <span>جاري التحديث...</span>
      `;

      setTimeout(() => {
        btn.disabled = false;
        btn.innerHTML = origContent;
        updateKPIs();
        applyFilters();
        if (window.showToast) {
          window.showToast('تحديث البيانات', 'تم تحديث بيانات الاتفاقات وحالات التأكيد بنجاح', 'success');
        }
      }, 600);
    }
  }

  // ─── Event Bindings ───────────────────────
  function initEvents() {
    // Search input
    const searchInput = document.getElementById('agrSearchInput');
    if (searchInput) {
      searchInput.addEventListener('input', applyFilters);
    }

    // Filter selects
    const statusFilter = document.getElementById('agrStatusFilter');
    if (statusFilter) statusFilter.addEventListener('change', applyFilters);

    const clientTypeFilter = document.getElementById('agrClientTypeFilter');
    if (clientTypeFilter) clientTypeFilter.addEventListener('change', applyFilters);

    const providerTypeFilter = document.getElementById('agrProviderTypeFilter');
    if (providerTypeFilter) providerTypeFilter.addEventListener('change', applyFilters);

    // Filter button
    const btnApplyFilter = document.getElementById('btnApplyAgrFilter');
    if (btnApplyFilter) btnApplyFilter.addEventListener('click', applyFilters);

    // Reset button
    const btnResetFilter = document.getElementById('btnResetAgrFilter');
    if (btnResetFilter) btnResetFilter.addEventListener('click', resetFilters);

    const btnEmptyReset = document.getElementById('btnEmptyResetAgrFilter');
    if (btnEmptyReset) btnEmptyReset.addEventListener('click', resetFilters);

    // Quick chips
    document.querySelectorAll('.agreements-chip').forEach(chip => {
      chip.addEventListener('click', function () {
        document.querySelectorAll('.agreements-chip').forEach(c => c.classList.remove('active'));
        this.classList.add('active');
        activeStatusTab = this.dataset.status;
        applyFilters();
      });
    });

    // Refresh & Export buttons
    const btnRefresh = document.getElementById('btnRefreshAgreements');
    if (btnRefresh) btnRefresh.addEventListener('click', refreshData);

    const btnExport = document.getElementById('btnExportAgreementsReport');
    if (btnExport) btnExport.addEventListener('click', openExportModal);

    const btnConfirmExport = document.getElementById('btnConfirmExportAgreements');
    if (btnConfirmExport) btnConfirmExport.addEventListener('click', confirmExport);

    const btnConfirmTrip = document.getElementById('btnConfirmCreateTrip');
    if (btnConfirmTrip) btnConfirmTrip.addEventListener('click', confirmCreateTrip);

    // Modal close triggers
    document.querySelectorAll('[data-dismiss-modal]').forEach(el => {
      el.addEventListener('click', function () {
        const modalId = this.getAttribute('data-dismiss-modal');
        closeModal(modalId);
      });
    });

    // Close on backdrop click
    ['agreementDetailsModal', 'createTripModal', 'exportAgreementsModal'].forEach(id => {
      const modalEl = document.getElementById(id);
      if (modalEl) {
        modalEl.addEventListener('click', function (e) {
          if (e.target === this) closeModal(id);
        });
      }
    });
  }

  // ─── Public API ───────────────────────────
  window.HamoulaAgreements = {
    render: function () {
      updateKPIs();
      applyFilters();
    },
    openDetails: openDetails,
    openCreateTrip: openCreateTrip,
    viewTrip: viewTrip,
    closeModal: closeModal,
    refresh: refreshData
  };

  // Run on DOM loaded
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
