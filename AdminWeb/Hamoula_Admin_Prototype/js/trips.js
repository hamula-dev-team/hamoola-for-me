/**
 * ==============================================================================
 * HAMOULA PLATFORM ADMIN DASHBOARD — الرحلات (TRIPS MONITOR)
 * Screen 10: متابعة الرحلات ومراقبة حالة التنفيذ ومسار النقل
 * Desktop First — RTL — Theme Aware (Light/Dark)
 * ==============================================================================
 */
(function () {
  'use strict';

  const INITIAL_TRIPS_DATA = [
    {
      id: 'TRP-3001', agrRef: 'AGR-1024',
      clientName: 'أحمد محمد الشامي', clientType: 'مواطن',
      providerName: 'محمد علي الحاشدي', providerType: 'سائق',
      vehicleType: 'دينا', vehiclePlate: 'أ ب ت 1234',
      fromCity: 'صنعاء', fromDetail: 'حي الأصبحي',
      toCity: 'تعز', toDetail: 'الحوبان',
      cargoType: 'أثاث منزلي', agreedPrice: 75000,
      pickupDate: '2026/09/22 - 09:00 ص', deliveryDate: '2026/09/22 - 05:00 م',
      status: 'inprogress',
      notes: 'الرحلة في طريقها وفق الجدول. آخر موقع: نقطة تفتيش يريم.',
      timeline: [
        { step: 'تأكيد الاتفاقية وإنشاء الرحلة', time: '2026/09/20 - 12:00 م', desc: 'أُنشئت الرحلة عقب اعتماد AGR-1024', state: 'done' },
        { step: 'الوصول لنقطة التحميل', time: '2026/09/22 - 08:45 ص', desc: 'تأكيد وصول السائق لحي الأصبحي - صنعاء', state: 'done' },
        { step: 'بدء التحميل وتوثيق الحمولة', time: '2026/09/22 - 09:00 ص', desc: 'توثيق الحمولة وبدء التحميل', state: 'done' },
        { step: 'الرحلة جارية — في الطريق', time: '2026/09/22 - 10:30 ص', desc: 'آخر موقع: نقطة تفتيش يريم', state: 'active' },
        { step: 'الوصول لموقع التسليم', time: 'متوقع: 05:00 م', desc: 'الوصول المتوقع للحوبان - تعز', state: 'pending' },
        { step: 'تسليم الحمولة والتوقيع', time: '—', desc: 'توثيق عملية التسليم', state: 'pending' },
        { step: 'إتمام الرحلة وإفراج المبلغ', time: '—', desc: 'إغلاق الرحلة وإرسال المبلغ للسائق', state: 'pending' }
      ]
    },
    {
      id: 'TRP-3002', agrRef: 'AGR-1025',
      clientName: 'مؤسسة النور للتجارة', clientType: 'تاجر',
      providerName: 'مكتب نقل الأمان اللوجستي', providerType: 'شركة',
      vehicleType: 'شاحنة كبيرة', vehiclePlate: 'س ش ع 5678',
      fromCity: 'صنعاء', fromDetail: 'شارع تعز',
      toCity: 'عدن', toDetail: 'المنصورة',
      cargoType: 'زيوت طعام وسكر ودقيق', agreedPrice: 220000,
      pickupDate: '2026/09/23 - 07:00 ص', deliveryDate: '2026/09/23 - 08:00 م',
      status: 'scheduled',
      notes: 'الرحلة مجدولة. السائق تم تبليغه.',
      timeline: [
        { step: 'تأكيد الاتفاقية وإنشاء الرحلة', time: '2026/09/20 - 02:00 م', desc: 'إنشاء TRP-3002 بعد AGR-1025', state: 'done' },
        { step: 'تبليغ مقدم الخدمة', time: '2026/09/20 - 02:30 م', desc: 'إشعار مكتب الأمان بتفاصيل الرحلة', state: 'done' },
        { step: 'الوصول لنقطة التحميل', time: 'متوقع: 2026/09/23 - 06:45 ص', desc: 'الوصول المبكر', state: 'pending' },
        { step: 'التحميل والانطلاق', time: '—', desc: 'تحميل كراتين الزيوت والانطلاق', state: 'pending' },
        { step: 'التسليم في عدن', time: '—', desc: 'التسليم في المنصورة - عدن', state: 'pending' }
      ]
    },
    {
      id: 'TRP-3003', agrRef: 'AGR-1026',
      clientName: 'شركة البركة للمقاولات', clientType: 'تاجر',
      providerName: 'صالح عبدالله الجابري', providerType: 'سائق',
      vehicleType: 'قاطرة', vehiclePlate: 'ق ر ط 9010',
      fromCity: 'مأرب', fromDetail: 'منطقة الصناعية',
      toCity: 'صنعاء', toDetail: 'شارع الستين',
      cargoType: 'مواد بناء (حديد وأسمنت)', agreedPrice: 350000,
      pickupDate: '2026/09/19 - 06:00 ص', deliveryDate: '2026/09/19 - 04:00 م',
      status: 'completed',
      notes: 'اكتملت الرحلة بنجاح. وقعت المؤسسة على استلام الحمولة.',
      timeline: [
        { step: 'تأكيد الاتفاقية وإنشاء الرحلة', time: '2026/09/18 - 10:00 م', desc: 'إنشاء TRP-3003', state: 'done' },
        { step: 'التحميل وتوثيق الحمولة', time: '2026/09/19 - 05:50 ص', desc: 'وصل السائق مبكراً وتم التحميل', state: 'done' },
        { step: 'الانطلاق من مأرب', time: '2026/09/19 - 06:00 ص', desc: 'انطلاق القاطرة نحو صنعاء', state: 'done' },
        { step: 'الوصول للستين - صنعاء', time: '2026/09/19 - 03:40 م', desc: 'وصل مبكراً بـ20 دقيقة', state: 'done' },
        { step: 'التسليم والتوقيع', time: '2026/09/19 - 04:00 م', desc: 'وقعت البركة على الاستلام', state: 'done' },
        { step: 'إتمام الرحلة والتسوية', time: '2026/09/19 - 04:30 م', desc: 'تحويل المبلغ للسائق', state: 'done' }
      ]
    },
    {
      id: 'TRP-3004', agrRef: 'AGR-1027',
      clientName: 'محمد سعيد باوزير', clientType: 'مواطن',
      providerName: 'علي حسين الزبيدي', providerType: 'سائق',
      vehicleType: 'دينا', vehiclePlate: 'ع ل ز 3344',
      fromCity: 'عدن', fromDetail: 'المعلا',
      toCity: 'حضرموت', toDetail: 'المكلا',
      cargoType: 'أثاث مكتبي وأجهزة', agreedPrice: 180000,
      pickupDate: '2026/09/20 - 07:00 ص', deliveryDate: '2026/09/21 - 12:00 م',
      status: 'delayed',
      notes: 'تأخر بسبب عطل ميكانيكي قرب شبوة.',
      delayReason: 'عطل ميكانيكي — منطقة شبوة',
      delayDuration: 'تأخير متوقع 4+ ساعات',
      timeline: [
        { step: 'إنشاء الرحلة وإشعار السائق', time: '2026/09/19 - 06:00 م', desc: 'إنشاء TRP-3004', state: 'done' },
        { step: 'التحميل والانطلاق', time: '2026/09/20 - 08:30 ص', desc: 'انطلاق عبر طريق عدن-حضرموت', state: 'done' },
        { step: 'عطل ميكانيكي — الرحلة متوقفة', time: '2026/09/20 - 01:15 م', desc: 'عطل في المحرك قرب شبوة. طُلب فريق صيانة', state: 'active' },
        { step: 'إعادة تشغيل الرحلة', time: 'متوقع: 06:00 م', desc: 'استئناف بعد الإصلاح', state: 'pending' },
        { step: 'الوصول للمكلا والتسليم', time: '—', desc: 'التسليم في المكلا - حضرموت', state: 'pending' }
      ]
    },
    {
      id: 'TRP-3005', agrRef: 'AGR-1028',
      clientName: 'مجموعة الحارث التجارية', clientType: 'تاجر',
      providerName: 'شركة القافلة للنقل', providerType: 'شركة',
      vehicleType: 'شاحنة مبردة', vehiclePlate: 'ح ر ث 7788',
      fromCity: 'الحديدة', fromDetail: 'ميناء الحديدة',
      toCity: 'صنعاء', toDetail: 'سوق الجملة',
      cargoType: 'أسماك طازجة', agreedPrice: 95000,
      pickupDate: '2026/09/20 - 04:00 ص', deliveryDate: '2026/09/20 - 10:00 ص',
      status: 'completed',
      notes: 'اكتملت في الوقت المحدد. وصلت الأسماك بحالة ممتازة.',
      timeline: [
        { step: 'إنشاء الرحلة', time: '2026/09/19 - 11:00 م', desc: 'إنشاء TRP-3005', state: 'done' },
        { step: 'التحميل والإقلاع', time: '2026/09/20 - 04:00 ص', desc: 'انطلاق الشاحنة المبردة', state: 'done' },
        { step: 'التسليم في صنعاء', time: '2026/09/20 - 09:45 ص', desc: 'تسليم مبكر بـ15 دقيقة', state: 'done' },
        { step: 'إتمام الرحلة', time: '2026/09/20 - 10:00 ص', desc: 'تحويل المستحقات', state: 'done' }
      ]
    },
    {
      id: 'TRP-3006', agrRef: 'AGR-1029',
      clientName: 'عبدالرحمن قاسم النقيب', clientType: 'مواطن',
      providerName: 'حسن محمد العنسي', providerType: 'سائق',
      vehicleType: 'دينا', vehiclePlate: 'ع ق ن 2211',
      fromCity: 'إب', fromDetail: 'وسط المدينة',
      toCity: 'صنعاء', toDetail: 'حدة',
      cargoType: 'أغراض شخصية وملابس', agreedPrice: 40000,
      pickupDate: '2026/09/24 - 09:00 ص', deliveryDate: '2026/09/24 - 03:00 م',
      status: 'scheduled',
      notes: 'مجدولة. تم إشعار السائق.',
      timeline: [
        { step: 'إنشاء الرحلة وإشعار السائق', time: '2026/09/20 - 09:00 ص', desc: 'إنشاء TRP-3006', state: 'done' },
        { step: 'الوصول للتحميل', time: 'متوقع: 09/24 - 08:45 ص', desc: 'الوصول المبكر', state: 'pending' },
        { step: 'التسليم في صنعاء', time: '—', desc: 'التسليم في حدة', state: 'pending' }
      ]
    },
    {
      id: 'TRP-3007', agrRef: 'AGR-1030',
      clientName: 'مصنع حضرموت للغذاء', clientType: 'تاجر',
      providerName: 'مكتب الوحدة للنقل', providerType: 'مكتب',
      vehicleType: 'شاحنة كبيرة', vehiclePlate: 'ح ض م 6655',
      fromCity: 'حضرموت', fromDetail: 'المكلا - الصناعية',
      toCity: 'عدن', toDetail: 'ميناء عدن',
      cargoType: 'مواد غذائية للتصدير', agreedPrice: 280000,
      pickupDate: '2026/09/21 - 05:00 ص', deliveryDate: '2026/09/22 - 06:00 ص',
      status: 'completed',
      notes: 'تسليم ناجح في الميناء.',
      timeline: [
        { step: 'إنشاء الرحلة', time: '2026/09/20 - 04:00 م', desc: 'إنشاء TRP-3007', state: 'done' },
        { step: 'التحميل من الصناعية', time: '2026/09/21 - 05:00 ص', desc: 'تحميل المواد المصدّرة', state: 'done' },
        { step: 'التسليم في ميناء عدن', time: '2026/09/22 - 05:40 ص', desc: 'تسليم مبكر', state: 'done' },
        { step: 'إتمام الرحلة', time: '2026/09/22 - 06:00 ص', desc: 'إغلاق الرحلة', state: 'done' }
      ]
    },
    {
      id: 'TRP-3008', agrRef: 'AGR-1031',
      clientName: 'فيصل محمد الحمزي', clientType: 'مواطن',
      providerName: 'عمر سليمان الهمداني', providerType: 'سائق',
      vehicleType: 'دينا', vehiclePlate: 'ف ح م 4433',
      fromCity: 'ذمار', fromDetail: 'المدينة القديمة',
      toCity: 'صنعاء', toDetail: 'الوحدة',
      cargoType: 'مواد تراثية', agreedPrice: 55000,
      pickupDate: '2026/09/20 - 10:00 ص', deliveryDate: '2026/09/20 - 02:00 م',
      status: 'cancelled',
      notes: 'ألغى طالب الخدمة الرحلة قبل ساعتين من الموعد.',
      cancellationReason: 'إلغاء من طالب الخدمة — تغيير في الخطط',
      timeline: [
        { step: 'إنشاء الرحلة وإشعار السائق', time: '2026/09/19 - 08:00 م', desc: 'إنشاء TRP-3008', state: 'done' },
        { step: 'إلغاء الرحلة من طالب الخدمة', time: '2026/09/20 - 08:10 ص', desc: 'طلب إلغاء قبل ساعتين', state: 'done' },
        { step: 'معالجة الإلغاء', time: '2026/09/20 - 08:30 ص', desc: 'إعادة المبلغ وفق سياسة المنصة', state: 'done' }
      ]
    },
    {
      id: 'TRP-3009', agrRef: 'AGR-1032',
      clientName: 'مؤسسة الأمانة التجارية', clientType: 'تاجر',
      providerName: 'محمد سالم باصبرين', providerType: 'سائق',
      vehicleType: 'شاحنة متوسطة', vehiclePlate: 'أ م ت 8877',
      fromCity: 'لحج', fromDetail: 'الحوطة',
      toCity: 'عدن', toDetail: 'التواهي',
      cargoType: 'بضائع متنوعة', agreedPrice: 65000,
      pickupDate: '2026/09/20 - 08:00 ص', deliveryDate: '2026/09/20 - 12:00 م',
      status: 'inprogress',
      notes: 'الرحلة جارية. تجاوز نقطة الاختيار الأولى.',
      timeline: [
        { step: 'إنشاء الرحلة', time: '2026/09/19 - 05:00 م', desc: 'إنشاء TRP-3009', state: 'done' },
        { step: 'التحميل والانطلاق', time: '2026/09/20 - 08:00 ص', desc: 'انطلاق من لحج', state: 'done' },
        { step: 'الرحلة جارية', time: '2026/09/20 - 09:30 ص', desc: 'المسير طبيعي', state: 'active' },
        { step: 'الوصول لعدن', time: 'متوقع: 12:00 م', desc: 'الوصول للتواهي', state: 'pending' }
      ]
    },
    {
      id: 'TRP-3010', agrRef: 'AGR-1033',
      clientName: 'شركة المدينة للمقاولات', clientType: 'تاجر',
      providerName: 'نجم المقاطر للنقل الثقيل', providerType: 'شركة',
      vehicleType: 'قاطرة', vehiclePlate: 'م د ن 1122',
      fromCity: 'صنعاء', fromDetail: 'الصناعية الجنوبية',
      toCity: 'مأرب', toDetail: 'مشروع البنية التحتية',
      cargoType: 'معدات بناء ثقيلة', agreedPrice: 450000,
      pickupDate: '2026/09/25 - 06:00 ص', deliveryDate: '2026/09/25 - 02:00 م',
      status: 'scheduled',
      notes: 'رحلة ثقيلة مجدولة. جارٍ استخراج تصاريح النقل.',
      timeline: [
        { step: 'إنشاء الرحلة وتبليغ الشركة', time: '2026/09/20 - 11:00 ص', desc: 'إنشاء TRP-3010', state: 'done' },
        { step: 'تجهيز القاطرة والحصول على تصاريح', time: 'جارٍ — متوقع: 09/24', desc: 'استخراج تصريح نقل المعدات الثقيلة', state: 'active' },
        { step: 'التحميل والانطلاق', time: '—', desc: 'تحميل المعدات الثقيلة', state: 'pending' },
        { step: 'التسليم في مأرب', time: '—', desc: 'تسليم في مشروع البنية التحتية', state: 'pending' }
      ]
    },
    {
      id: 'TRP-3011', agrRef: 'AGR-1034',
      clientName: 'أمين يحيى الكوكباني', clientType: 'مواطن',
      providerName: 'وليد ناصر الجرادي', providerType: 'سائق',
      vehicleType: 'دينا', vehiclePlate: 'ك و ب 3399',
      fromCity: 'صعدة', fromDetail: 'وسط المدينة',
      toCity: 'صنعاء', toDetail: 'السبعين',
      cargoType: 'أغراض منزلية وكتب', agreedPrice: 85000,
      pickupDate: '2026/09/21 - 07:00 ص', deliveryDate: '2026/09/21 - 06:00 م',
      status: 'delayed',
      notes: 'تأخر بسبب نقطة تفتيش أمنية.',
      delayReason: 'إجراءات نقطة تفتيش أمنية — طريق صعدة-صنعاء',
      delayDuration: 'تأخير 2-3 ساعات',
      timeline: [
        { step: 'إنشاء الرحلة وإشعار السائق', time: '2026/09/20 - 03:00 م', desc: 'إنشاء TRP-3011', state: 'done' },
        { step: 'الانطلاق من صعدة', time: '2026/09/21 - 07:00 ص', desc: 'انطلاق نحو صنعاء', state: 'done' },
        { step: 'توقف في نقطة التفتيش', time: '2026/09/21 - 11:00 ص', desc: 'إجراءات أمنية. السائق ينتظر', state: 'active' },
        { step: 'استئناف الرحلة', time: 'متوقع: 01:00 م', desc: 'بعد انتهاء الإجراءات', state: 'pending' },
        { step: 'الوصول للسبعين - صنعاء', time: '—', desc: 'التسليم المتأخر', state: 'pending' }
      ]
    },
    {
      id: 'TRP-3012', agrRef: 'AGR-1035',
      clientName: 'تعاونية الصيادين الوطنية', clientType: 'تاجر',
      providerName: 'حافظ عبدالله الشرجبي', providerType: 'سائق',
      vehicleType: 'شاحنة مبردة', vehiclePlate: 'ص ي د 5511',
      fromCity: 'الحديدة', fromDetail: 'سوق السمك',
      toCity: 'ذمار', toDetail: 'سوق الجملة',
      cargoType: 'أسماك مجمدة', agreedPrice: 75000,
      pickupDate: '2026/09/20 - 03:00 ص', deliveryDate: '2026/09/20 - 09:00 ص',
      status: 'completed',
      notes: 'اكتملت. الأسماك وصلت بحالة ممتازة.',
      timeline: [
        { step: 'إنشاء الرحلة', time: '2026/09/19 - 10:00 م', desc: 'إنشاء TRP-3012', state: 'done' },
        { step: 'التحميل والإقلاع', time: '2026/09/20 - 03:00 ص', desc: 'تحميل الأسماك المجمدة', state: 'done' },
        { step: 'التسليم في ذمار', time: '2026/09/20 - 08:50 ص', desc: 'وصول مبكر بـ10 دقائق', state: 'done' },
        { step: 'إتمام الرحلة', time: '2026/09/20 - 09:00 ص', desc: 'تحويل المستحقات', state: 'done' }
      ]
    },
    {
      id: 'TRP-3013', agrRef: 'AGR-1036',
      clientName: 'مؤسسة الهلال الأزرق', clientType: 'تاجر',
      providerName: 'شركة ثقة للنقل اللوجستي', providerType: 'شركة',
      vehicleType: 'شاحنة كبيرة', vehiclePlate: 'ه ل ل 7766',
      fromCity: 'عدن', fromDetail: 'ميناء القطن',
      toCity: 'صنعاء', toDetail: 'مستودعات الحصبة',
      cargoType: 'مستلزمات طبية وأدوية', agreedPrice: 160000,
      pickupDate: '2026/09/20 - 06:00 ص', deliveryDate: '2026/09/20 - 06:00 م',
      status: 'inprogress',
      notes: 'رحلة حرجة بنظام GPS نشط. آخر موقع: طريق البيضاء.',
      timeline: [
        { step: 'إنشاء الرحلة', time: '2026/09/19 - 09:00 م', desc: 'إنشاء TRP-3013 بأولوية عالية', state: 'done' },
        { step: 'التحميل من ميناء القطن', time: '2026/09/20 - 06:00 ص', desc: 'تحميل المستلزمات الطبية', state: 'done' },
        { step: 'الانطلاق وتتبع GPS نشط', time: '2026/09/20 - 07:00 ص', desc: 'آخر موقع: طريق البيضاء', state: 'active' },
        { step: 'الوصول للحصبة - صنعاء', time: 'متوقع: 06:00 م', desc: 'تسليم المستلزمات الطبية', state: 'pending' }
      ]
    },
    {
      id: 'TRP-3014', agrRef: 'AGR-1037',
      clientName: 'ناصر أحمد الشمري', clientType: 'مواطن',
      providerName: 'محمود علي القيسي', providerType: 'سائق',
      vehicleType: 'دينا', vehiclePlate: 'ن ش م 9988',
      fromCity: 'صنعاء', fromDetail: 'السنينة',
      toCity: 'الحديدة', toDetail: 'باب المندب',
      cargoType: 'مفروشات ومستلزمات منزلية', agreedPrice: 70000,
      pickupDate: '2026/09/26 - 08:00 ص', deliveryDate: '2026/09/26 - 04:00 م',
      status: 'scheduled',
      notes: 'مجدولة. السائق أفاد بجاهزيته.',
      timeline: [
        { step: 'إنشاء الرحلة وإشعار السائق', time: '2026/09/20 - 01:00 م', desc: 'إنشاء TRP-3014', state: 'done' },
        { step: 'التحميل والانطلاق', time: 'متوقع: 09/26 - 08:00 ص', desc: 'موعد التحميل من السنينة', state: 'pending' },
        { step: 'الوصول للحديدة', time: '—', desc: 'الوصول لباب المندب', state: 'pending' }
      ]
    }
  ];

  // ─── State ───────────────────────────────
  let tripsData = INITIAL_TRIPS_DATA.slice();
  let filteredData = tripsData.slice();
  let selectedTrip = null;

  // ─── Status helpers ───────────────────────
  function getStatusInfo(status) {
    const map = {
      scheduled:  { label: 'مجدولة',   cls: 'status-scheduled' },
      inprogress: { label: 'جارية',    cls: 'status-inprogress' },
      completed:  { label: 'مكتملة',   cls: 'status-completed' },
      delayed:    { label: 'متأخرة',   cls: 'status-delayed' },
      cancelled:  { label: 'ملغاة',    cls: 'status-cancelled' }
    };
    return map[status] || { label: status, cls: '' };
  }

  function formatPrice(amount) {
    return amount.toLocaleString('ar-YE') + ' ريال';
  }

  // ─── KPI calculation ──────────────────────
  function calcKPIs(data) {
    return {
      total:      data.length,
      scheduled:  data.filter(t => t.status === 'scheduled').length,
      inprogress: data.filter(t => t.status === 'inprogress').length,
      completed:  data.filter(t => t.status === 'completed').length,
      delayed:    data.filter(t => t.status === 'delayed').length,
      cancelled:  data.filter(t => t.status === 'cancelled').length
    };
  }

  function renderKPIs(data) {
    const k = calcKPIs(data);
    const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
    set('kpiTripsTotal',      k.total);
    set('kpiTripsScheduled',  k.scheduled);
    set('kpiTripsInProgress', k.inprogress);
    set('kpiTripsCompleted',  k.completed);
    set('kpiTripsDelayed',    k.delayed);
    set('kpiTripsCancelled',  k.cancelled);
    const badge = document.getElementById('tripsHeaderBadge');
    if (badge) badge.textContent = k.total + ' رحلة إجمالاً';
  }

  // ─── Delay alert ──────────────────────────
  function renderDelayAlert(data) {
    const alertWrap = document.getElementById('tripsDelayAlert');
    if (!alertWrap) return;
    const delayed = data.filter(t => t.status === 'delayed');
    if (delayed.length > 0) {
      alertWrap.style.display = 'flex';
      const cnt = document.getElementById('tripsDelayCount');
      if (cnt) cnt.textContent = delayed.length;
      const lst = document.getElementById('tripsDelayList');
      if (lst) lst.textContent = delayed.map(t => t.id + ': ' + (t.delayReason || 'سبب غير محدد')).join(' | ');
    } else {
      alertWrap.style.display = 'none';
    }
  }

  // ─── Render table ─────────────────────────
  function renderTable(data) {
    const tbody = document.getElementById('tripsTableBody');
    if (!tbody) return;
    if (data.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8"><div class="trips-empty-state"><div class="trips-empty-icon"><svg viewBox="0 0 24 24" width="28" height="28" stroke="#94a3b8" stroke-width="1.5" fill="none"><rect x="1" y="3" width="15" height="13" rx="2"/><path d="M16 8h4l3 5v4h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg></div><h3>لا توجد رحلات مطابقة</h3><p>جرّب تغيير معايير البحث أو الفلتر</p></div></td></tr>';
      const r = document.getElementById('tripsFilterResults');
      if (r) r.textContent = 'لا توجد نتائج';
      return;
    }

    tbody.innerHTML = data.map(trip => {
      const si = getStatusInfo(trip.status);
      const canCancel = (trip.status === 'scheduled' || trip.status === 'inprogress');
      const isDelayed = trip.status === 'delayed';
      const warnIcon = isDelayed ? '<svg viewBox="0 0 24 24" width="11" height="11" stroke="currentColor" stroke-width="2.5" fill="none"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>' : '';
      return `<tr class="${isDelayed ? 'delayed-row' : ''}">
        <td><div class="trip-id-cell"><span class="trip-id-code">${trip.id}</span><span class="trip-agr-ref">← ${trip.agrRef}</span></div></td>
        <td><div class="trip-person-cell"><span class="trip-person-name">${trip.clientName}</span><span class="trip-person-type">${trip.clientType}</span></div></td>
        <td><div class="trip-person-cell"><span class="trip-person-name">${trip.providerName}</span><span class="trip-person-type">${trip.providerType} — ${trip.vehicleType}</span></div></td>
        <td><div class="trip-route-cell"><div class="trip-route-from">📍 ${trip.fromCity} — ${trip.fromDetail}</div><div class="trip-route-to">🏁 ${trip.toCity} — ${trip.toDetail}</div></div></td>
        <td><div class="trip-time-cell"><span class="trip-time-pickup">📅 ${trip.pickupDate}</span><span class="trip-time-delivery">⬇️ ${trip.deliveryDate}</span></div></td>
        <td><span class="trip-status-badge ${si.cls}"><span class="status-dot"></span>${si.label}${warnIcon}</span></td>
        <td style="font-size:12.5px;font-weight:600;color:var(--text-primary);">${formatPrice(trip.agreedPrice)}</td>
        <td><div class="trip-actions">
          <button class="trip-action-btn" onclick="window.HamoulaTrips.openDetailsModal('${trip.id}')">
            <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2" fill="none"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            عرض الرحلة
          </button>
          ${canCancel ? `<button class="trip-action-btn btn-cancel" onclick="window.HamoulaTrips.openCancelModal('${trip.id}')"><svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" stroke-width="2" fill="none"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>إلغاء</button>` : ''}
        </div></td>
      </tr>`;
    }).join('');

    const resEl = document.getElementById('tripsFilterResults');
    if (resEl) resEl.textContent = `يُعرض ${data.length} من أصل ${tripsData.length} رحلة`;
  }

  // ─── Filters ──────────────────────────────
  function applyFilters() {
    const q      = ((document.getElementById('tripsSearchInput') || {}).value || '').toLowerCase().trim();
    const status = (document.getElementById('tripsFilterStatus')     || {}).value || 'all';
    const type   = (document.getElementById('tripsFilterClientType') || {}).value || 'all';
    const veh    = (document.getElementById('tripsFilterVehicle')    || {}).value || 'all';

    filteredData = tripsData.filter(t => {
      if (q) {
        const hay = [t.id, t.agrRef, t.clientName, t.providerName, t.fromCity, t.toCity, t.cargoType, t.vehicleType].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (status !== 'all' && t.status !== status) return false;
      if (type   !== 'all' && t.clientType !== type) return false;
      if (veh    !== 'all' && t.vehicleType !== veh) return false;
      return true;
    });
    renderKPIs(filteredData);
    renderDelayAlert(filteredData);
    renderTable(filteredData);
  }

  // ─── Details Modal ────────────────────────
  function openDetailsModal(tripId) {
    const trip = tripsData.find(t => t.id === tripId);
    if (!trip) return;
    selectedTrip = trip;
    const modal = document.getElementById('tripDetailsModal');
    if (!modal) return;
    const si = getStatusInfo(trip.status);

    const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    const setHtml = (id, v) => { const el = document.getElementById(id); if (el) el.innerHTML = v; };

    setText('tdmTripId', trip.id);
    setText('tdmAgrRef', '← ' + trip.agrRef);
    setHtml('tdmStatus', `<span class="trip-status-badge ${si.cls}"><span class="status-dot"></span>${si.label}</span>`);
    setText('tdmFromLabel', trip.fromCity + ' — ' + trip.fromDetail);
    setText('tdmToLabel',   trip.toCity   + ' — ' + trip.toDetail);
    setText('tdmClient',   trip.clientName   + ' (' + trip.clientType   + ')');
    setText('tdmProvider', trip.providerName + ' — ' + trip.providerType);
    setText('tdmVehicle',  trip.vehicleType  + ' | ' + trip.vehiclePlate);
    setText('tdmCargo',    trip.cargoType);
    setText('tdmPickup',   trip.pickupDate);
    setText('tdmDelivery', trip.deliveryDate);
    setText('tdmPrice',    formatPrice(trip.agreedPrice));
    setText('tdmNotes',    trip.notes);

    const delaySection = document.getElementById('tdmDelaySection');
    if (delaySection) {
      delaySection.style.display = trip.status === 'delayed' ? 'block' : 'none';
      if (trip.status === 'delayed') {
        setText('tdmDelayReason',   trip.delayReason   || '—');
        setText('tdmDelayDuration', trip.delayDuration || '—');
      }
    }

    const cancelSection = document.getElementById('tdmCancelSection');
    if (cancelSection) {
      cancelSection.style.display = trip.status === 'cancelled' ? 'block' : 'none';
      if (trip.status === 'cancelled') setText('tdmCancelReason', trip.cancellationReason || '—');
    }

    const timelineEl = document.getElementById('tdmTimeline');
    if (timelineEl) {
      timelineEl.innerHTML = trip.timeline.map(item => {
        const cls = item.state === 'done' ? 'done' : item.state === 'active' ? 'active' : 'pending';
        return `<div class="trip-timeline-item">
          <div class="trip-timeline-dot ${cls}"></div>
          <div class="trip-timeline-content">
            <div class="trip-timeline-step ${cls === 'pending' ? 'pending-step' : ''}">${item.step}</div>
            <div class="trip-timeline-time">${item.time}</div>
            ${item.desc ? `<div class="trip-timeline-desc">${item.desc}</div>` : ''}
          </div>
        </div>`;
      }).join('');
    }

    const cancelBtn = document.getElementById('tdmCancelBtn');
    if (cancelBtn) {
      const canCancel = (trip.status === 'scheduled' || trip.status === 'inprogress');
      cancelBtn.style.display = canCancel ? 'inline-flex' : 'none';
    }

    modal.style.display = 'flex';
    document.body.classList.add('modal-open');
  }

  function closeDetailsModal() {
    const modal = document.getElementById('tripDetailsModal');
    if (modal) modal.style.display = 'none';
    document.body.classList.remove('modal-open');
  }

  // ─── Cancel Modal ─────────────────────────
  function openCancelModal(tripId) {
    const trip = tripsData.find(t => t.id === tripId);
    if (!trip) return;
    selectedTrip = trip;
    const modal = document.getElementById('tripCancelModal');
    if (!modal) return;
    const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setText('tcmTripId',     trip.id);
    setText('tcmClientName', trip.clientName);
    setText('tcmRoute',      trip.fromCity + ' ← ' + trip.toCity);
    const sel = document.getElementById('tcmReason'); if (sel) sel.value = '';
    const txt = document.getElementById('tcmNote');   if (txt) txt.value = '';
    const dm = document.getElementById('tripDetailsModal');
    if (dm) dm.style.display = 'none';
    modal.style.display = 'flex';
    document.body.classList.add('modal-open');
  }

  function closeCancelModal() {
    const modal = document.getElementById('tripCancelModal');
    if (modal) modal.style.display = 'none';
    document.body.classList.remove('modal-open');
  }

  function confirmCancel() {
    if (!selectedTrip) return;
    const sel = document.getElementById('tcmReason');
    const txt = document.getElementById('tcmNote');
    const reason = sel ? sel.value : '';
    if (!reason) { alert('الرجاء اختيار سبب الإلغاء'); return; }
    const trip = tripsData.find(t => t.id === selectedTrip.id);
    if (trip) {
      trip.status = 'cancelled';
      trip.cancellationReason = reason + (txt && txt.value ? ': ' + txt.value : '');
      trip.timeline.push({ step: 'إلغاء الرحلة إدارياً', time: 'الآن', desc: 'تم الإلغاء. السبب: ' + reason, state: 'done' });
    }
    closeCancelModal();
    showToast('تم إلغاء الرحلة ' + selectedTrip.id + ' بنجاح', 'error');
    applyFilters();
    selectedTrip = null;
  }

  // ─── Export ───────────────────────────────
  function exportReport() {
    showToast('جارٍ إعداد تقرير الرحلات...', 'info');
    setTimeout(() => showToast('تم تصدير تقرير الرحلات (' + filteredData.length + ' رحلة) بنجاح', 'success'), 1200);
  }

  // ─── Toast ────────────────────────────────
  function showToast(msg, type) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const colors = { success: '#10b981', error: '#ef4444', info: '#3b82f6', warn: '#f59e0b' };
    const c = colors[type] || colors.info;
    const toast = document.createElement('div');
    toast.style.cssText = `background:var(--bg-surface);border:1px solid var(--border-color);border-right:4px solid ${c};border-radius:var(--radius-md);padding:12px 16px;box-shadow:0 4px 16px rgba(0,0,0,0.12);font-size:13px;color:var(--text-primary);font-family:'Cairo',sans-serif;animation:slideInDown 0.3s ease;max-width:320px;`;
    toast.textContent = msg;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 4000);
  }

  // ─── Events ───────────────────────────────
  function initEvents() {
    const si = document.getElementById('tripsSearchInput');
    if (si) si.addEventListener('input', applyFilters);
    ['tripsFilterStatus','tripsFilterClientType','tripsFilterVehicle'].forEach(id => {
      const el = document.getElementById(id); if (el) el.addEventListener('change', applyFilters);
    });
    const clearBtn = document.getElementById('tripsClearFilters');
    if (clearBtn) clearBtn.addEventListener('click', () => {
      const s = document.getElementById('tripsSearchInput'); if (s) s.value = '';
      ['tripsFilterStatus','tripsFilterClientType','tripsFilterVehicle'].forEach(id => {
        const el = document.getElementById(id); if (el) el.value = 'all';
      });
      applyFilters();
    });
    const exportBtn = document.getElementById('btnExportTripsReport');
    if (exportBtn) exportBtn.addEventListener('click', exportReport);
    const refreshBtn = document.getElementById('btnRefreshTrips');
    if (refreshBtn) refreshBtn.addEventListener('click', () => {
      tripsData = INITIAL_TRIPS_DATA.slice(); filteredData = tripsData.slice();
      const s = document.getElementById('tripsSearchInput'); if (s) s.value = '';
      ['tripsFilterStatus','tripsFilterClientType','tripsFilterVehicle'].forEach(id => {
        const el = document.getElementById(id); if (el) el.value = 'all';
      });
      applyFilters();
      showToast('تم تحديث بيانات الرحلات', 'success');
    });
    document.querySelectorAll('[data-dismiss="tripDetailsModal"]').forEach(b => b.addEventListener('click', closeDetailsModal));
    document.querySelectorAll('[data-dismiss="tripCancelModal"]').forEach(b => b.addEventListener('click', closeCancelModal));
    const tdmCancelBtn = document.getElementById('tdmCancelBtn');
    if (tdmCancelBtn) tdmCancelBtn.addEventListener('click', () => { if (selectedTrip) openCancelModal(selectedTrip.id); });
    const confirmCancelBtn = document.getElementById('btnConfirmTripCancel');
    if (confirmCancelBtn) confirmCancelBtn.addEventListener('click', confirmCancel);
    const dm = document.getElementById('tripDetailsModal');
    if (dm) dm.addEventListener('click', e => { if (e.target === dm) closeDetailsModal(); });
    const cm = document.getElementById('tripCancelModal');
    if (cm) cm.addEventListener('click', e => { if (e.target === cm) closeCancelModal(); });
  }

  // ─── Main render ─────────────────────────
  function render() {
    tripsData = INITIAL_TRIPS_DATA.slice();
    filteredData = tripsData.slice();
    renderKPIs(filteredData);
    renderDelayAlert(filteredData);
    renderTable(filteredData);
  }

  document.addEventListener('DOMContentLoaded', () => { initEvents(); });

  window.HamoulaTrips = { render, openDetailsModal, openCancelModal, closeDetailsModal, closeCancelModal };
})();
