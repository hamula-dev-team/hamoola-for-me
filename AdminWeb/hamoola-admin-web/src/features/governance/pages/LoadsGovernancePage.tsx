import React, { useEffect, useState } from 'react';
import { Layers, ShieldAlert, Scale, Wallet, ToggleLeft, ToggleRight, PackageCheck } from 'lucide-react';
import { Badge } from '../../../shared/components/ui/Badge';
import { Button } from '../../../shared/components/ui/Button';

interface SharedLoadSummary {
  id: string;
  code: string;
  title: string;
  originKind: string;
  status: string;
  pickup?: { cityName?: string };
  dropoff?: { cityName?: string };
  offers?: Array<{ id: string }>;
}

const MARKETPLACE_STORAGE_KEY = 'hamoola_web_marketplace_v1';

interface CatalogCategory {
  code: string;
  nameAr: string;
  weightPolicy: 'ItemizedWeightRequired' | 'EstimatedTotalWeightAllowed';
  isActive: boolean;
}

const INITIAL_CATEGORIES: CatalogCategory[] = [
  { code: 'FoodAndConsumables', nameAr: 'مواد غذائية واستهلاكية', weightPolicy: 'ItemizedWeightRequired', isActive: true },
  { code: 'AgriculturalProducts', nameAr: 'منتجات زراعية (خضار وفواكه)', weightPolicy: 'ItemizedWeightRequired', isActive: true },
  { code: 'ConstructionMaterials', nameAr: 'مواد بناء وإنشاءات', weightPolicy: 'ItemizedWeightRequired', isActive: true },
  { code: 'HeavyEquipment', nameAr: 'معدات وآليات ثقيلة', weightPolicy: 'ItemizedWeightRequired', isActive: true },
  { code: 'GeneralCommercialGoods', nameAr: 'بضائع تجارية عامة / طبليات', weightPolicy: 'ItemizedWeightRequired', isActive: true },
  { code: 'FurnitureAndOffice', nameAr: 'أثاث منزلي ومكتبي', weightPolicy: 'EstimatedTotalWeightAllowed', isActive: true },
  { code: 'PersonalItems', nameAr: 'أغراض شخصية ومتنوعة', weightPolicy: 'EstimatedTotalWeightAllowed', isActive: true },
  { code: 'Other', nameAr: 'أخرى (Other)', weightPolicy: 'EstimatedTotalWeightAllowed', isActive: true },
];

export const LoadsGovernancePage: React.FC = () => {
  const [categories, setCategories] = useState<CatalogCategory[]>(INITIAL_CATEGORIES);
  const [tab, setTab] = useState<'live' | 'catalog' | 'holds' | 'reviews' | 'compensation'>('live');
  const [liveLoads, setLiveLoads] = useState<SharedLoadSummary[]>([]);

  useEffect(() => {
    const loadFromStorage = () => {
      try {
        const raw = localStorage.getItem(MARKETPLACE_STORAGE_KEY);
        if (raw) {
          setLiveLoads(JSON.parse(raw) as SharedLoadSummary[]);
          return;
        }
      } catch {
        // Fallback below
      }
      setLiveLoads([
        {
          id: 'ld-1001',
          code: 'HML-2026-1001',
          title: 'شحنة مواد غذائية جافة — الحديدة إلى صنعاء',
          originKind: 'ShipperLoad',
          status: 'Published',
          pickup: { cityName: 'الحديدة' },
          dropoff: { cityName: 'صنعاء' },
          offers: [{ id: 'off-201' }, { id: 'off-202' }],
        },
        {
          id: 'ld-1003',
          code: 'HML-2026-1003',
          title: 'حديد تسليح ومواد بناء — عدن إلى تعز',
          originKind: 'ShipperLoad',
          status: 'Awarded',
          pickup: { cityName: 'عدن' },
          dropoff: { cityName: 'تعز' },
          offers: [{ id: 'off-301' }],
        },
        {
          id: 'ld-2001',
          code: 'HML-OUT-9001',
          title: 'حمولات تجارية لعميل خارجي — المكلا إلى عدن',
          originKind: 'TransportPartnerOutbound',
          status: 'Published',
          pickup: { cityName: 'المكلا' },
          dropoff: { cityName: 'عدن' },
          offers: [],
        },
      ]);
    };

    loadFromStorage();
    window.addEventListener('storage', loadFromStorage);
    return () => window.removeEventListener('storage', loadFromStorage);
  }, []);

  const toggleCategory = (code: string) => {
    setCategories((prev) =>
      prev.map((c) => (c.code === code ? { ...c, isActive: !c.isActive } : c))
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900 dark:text-white">
          حوكمة الحمولات والكتالوج (`DEC-BE-001`)
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          إدارة كتالوج التصنيفات الثمانية، التعليقات الإدارية (`LoadHolds`)، مراجعات `PendingAdminReview`، وفشل التعويض `CompensationPending`.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { key: 'live', label: `سجل الحمولات (${liveLoads.length})`, icon: PackageCheck },
          { key: 'catalog', label: 'كتالوج التصنيفات (8)', icon: Layers },
          { key: 'holds', label: 'التعليقات الإدارية (LoadHolds)', icon: ShieldAlert },
          { key: 'reviews', label: 'مراجعات ما بعد الضمان والاعتراضات', icon: Scale },
          { key: 'compensation', label: 'فشل التعويض المالي (FinanceAdmin)', icon: Wallet },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <Button
              key={item.key}
              variant={active ? 'amber' : 'outline'}
              size="sm"
              onClick={() => setTab(item.key as typeof tab)}
              icon={<Icon className="w-4 h-4" />}
            >
              {item.label}
            </Button>
          );
        })}
      </div>

      {tab === 'live' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">مراقبة حمولات المنصة والمسارات</h2>
            <Badge variant="info">مراقبة معزولة — Yemen Corridors</Badge>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {liveLoads.map((load) => (
              <div key={load.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-slate-500">{load.code}</span>
                    <Badge variant={load.originKind === 'TransportPartnerOutbound' ? 'warning' : 'info'}>
                      {load.originKind === 'TransportPartnerOutbound' ? 'Outbound (للسائق المستقل)' : 'ShipperLoad'}
                    </Badge>
                    <Badge variant="neutral">{load.status}</Badge>
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">{load.title}</div>
                  <div className="text-xs text-slate-500">
                    {load.pickup?.cityName || '—'} ⟵ {load.dropoff?.cityName || '—'} • العروض: {load.offers?.length ?? 0}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'catalog' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">CargoCategoryCatalog & WeightPolicy</h2>
            <Badge variant="info">Frontend-Only Ready</Badge>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {categories.map((cat) => (
              <div key={cat.code} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">{cat.nameAr}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    الكود: <span className="font-mono">{cat.code}</span> • سياسة الوزن:{' '}
                    <span className="font-mono">{cat.weightPolicy}</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleCategory(cat.code)}
                  className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer"
                >
                  {cat.isActive ? (
                    <>
                      <ToggleRight className="w-6 h-6 text-emerald-600" />
                      <span className="text-emerald-600">مفعّل</span>
                    </>
                  ) : (
                    <>
                      <ToggleLeft className="w-6 h-6 text-slate-400" />
                      <span className="text-slate-400">معطّل</span>
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'holds' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">LoadHolds — التعليق الإداري على الحمولات</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            يدعم فصل صلاحيات التعليق: <code className="font-mono">Admin</code> للتعليق التشغيلي (<code className="font-mono">Loads.Hold.Operational</code>)، و<code className="font-mono">FinanceAdmin</code> للتعليق المالي (<code className="font-mono">Loads.Hold.Financial</code>)، و<code className="font-mono">SuperAdmin</code> للجميع.
          </p>
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
            مثال محاكاة: الحمولة <strong className="font-mono">HML-2026-1094</strong> — تعليق تشغيلي لمراجعة مطابقة تصريح الحمولة الثقيلة.
          </div>
        </div>
      )}

      {tab === 'reviews' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            قائمة PendingAdminReview والاعتراضات المالية (SuperAdmin)
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            وفق قاعدة G12–G14 في DEC-BE-001: يبت <strong>SuperAdmin مختلف</strong> عن صاحب القرار الأصلي في الاعتراض المالي الواحد، ويكون قرار المراجعة نهائياً في MVP.
          </p>
        </div>
      )}

      {tab === 'compensation' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            قائمة CompensationPending (FinanceAdmin / SuperAdmin)
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            تظهر هنا الحالات التي تعذر تعويضها آلياً عبر Saga بعد استنفاد المحاولات، لمتابعة التسوية اليدوية وتثبيت Ledger Commit.
          </p>
        </div>
      )}
    </div>
  );
};
