import React, { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  DEFAULT_CARGO_CATEGORY_CATALOG,
  type LoadItem,
  type PricingMode,
  type StructuredValidationError,
  type TargetAudience,
  type WeightUnit,
} from '@hamoola/web-core'
import {
  AlertCircle,
  ArrowRight,
  PackagePlus,
  Plus,
  Save,
  Send,
  Trash2,
} from 'lucide-react'
import { Badge, Button, Card, Input } from '@hamoola/web-ui'
import { useCommercialAuth } from '../state/CommercialAuthContext'
import { useCommercialWorkspace } from '../state/CommercialWorkspaceContext'
import {
  convertWeightToKg,
  resolvePolicyForCategory,
  shipperLoadsService,
  type ShipperLoadDraftInput,
} from '../services/shipperLoadsService'

const CITIES = ['الرياض', 'جدة', 'الدمام', 'مكة المكرمة', 'المدينة المنورة', 'بريدة', 'أبها', 'تبوك', 'حائل']
const TRUCK_TYPES = ['تريلا سطحة', 'تريلا مبردة', 'تريلا ستائر', 'لوري مغلق', 'دينا مغلقة', 'غير محدد / يقترحه الناقل']

export const CreateCargoPage: React.FC = () => {
  const navigate = useNavigate()
  const { user, isCommercialApproved } = useCommercialAuth()
  const { showToast } = useCommercialWorkspace()

  const [draftId, setDraftId] = useState<string | undefined>(undefined)
  const [title, setTitle] = useState('')
  const [categoryCode, setCategoryCode] = useState('FoodAndConsumables')
  const [otherCategoryDescription, setOtherCategoryDescription] = useState('')
  const [estimatedInputWeightValue, setEstimatedInputWeightValue] = useState<string>('')
  const [estimatedInputWeightUnit, setEstimatedInputWeightUnit] = useState<WeightUnit>('Ton')

  const [items, setItems] = useState<LoadItem[]>([])
  const [pickupCityName, setPickupCityName] = useState('الرياض')
  const [pickupAddressLine, setPickupAddressLine] = useState('')
  const [pickupContactName, setPickupContactName] = useState('')
  const [pickupContactPhone, setPickupContactPhone] = useState('')
  const [dropoffCityName, setDropoffCityName] = useState('جدة')
  const [dropoffAddressLine, setDropoffAddressLine] = useState('')
  const [dropoffContactName, setDropoffContactName] = useState('')
  const [dropoffContactPhone, setDropoffContactPhone] = useState('')

  const [preferredTruckType, setPreferredTruckType] = useState('تريلا سطحة')
  const [pricingMode, setPricingMode] = useState<PricingMode>('OpenBidding')
  const [fixedPriceSar, setFixedPriceSar] = useState<string>('')
  const [indicativeBudgetSar, setIndicativeBudgetSar] = useState<string>('')
  const [targetAudience, setTargetAudience] = useState<TargetAudience>('AllProviders')

  const [validationErrors, setValidationErrors] = useState<StructuredValidationError[]>([])
  const [isSaving, setIsSaving] = useState(false)

  const activePolicy = useMemo(() => resolvePolicyForCategory(categoryCode), [categoryCode])
  const isItemized = activePolicy === 'ItemizedWeightRequired'

  const calculatedTotalKg = useMemo(() => {
    if (isItemized) {
      return items.reduce((sum, item) => {
        const val = item.inputWeightValue ?? 0
        const unit = item.inputWeightUnit ?? 'KG'
        return sum + (val > 0 ? convertWeightToKg(val, unit) : 0)
      }, 0)
    }
    const estVal = Number(estimatedInputWeightValue)
    return Number.isFinite(estVal) && estVal > 0
      ? convertWeightToKg(estVal, estimatedInputWeightUnit)
      : 0
  }, [isItemized, items, estimatedInputWeightValue, estimatedInputWeightUnit])

  const handleCategoryChange = (nextCode: string) => {
    const nextPolicy = resolvePolicyForCategory(nextCode)
    setCategoryCode(nextCode)
    if (nextPolicy === 'ItemizedWeightRequired') {
      // DEC-BE-001: clear EstimatedTotalWeightKg when switching to ItemizedWeightRequired; keep items' weights
      setEstimatedInputWeightValue('')
    }
  }

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `itm-${Date.now()}-${prev.length + 1}`,
        name: '',
        quantity: 1,
        quantityUnit: 'طبلية',
        inputWeightValue: null,
        inputWeightUnit: 'KG',
        itemTotalWeightKg: null,
      },
    ])
  }

  const updateItem = (idx: number, patch: Partial<LoadItem>) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it
        const merged = { ...it, ...patch }
        const val = merged.inputWeightValue ?? null
        const unit = merged.inputWeightUnit ?? 'KG'
        return {
          ...merged,
          itemTotalWeightKg: val && val > 0 ? convertWeightToKg(val, unit) : null,
        }
      })
    )
  }

  const removeItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx))
  }

  const buildPayload = (): ShipperLoadDraftInput => ({
    id: draftId,
    title,
    categoryCode,
    otherCategoryDescription: categoryCode === 'Other' ? otherCategoryDescription : null,
    estimatedInputWeightValue: estimatedInputWeightValue ? Number(estimatedInputWeightValue) : null,
    estimatedInputWeightUnit,
    items,
    pickupCityId: pickupCityName,
    pickupCityName,
    pickupAddressLine,
    pickupContactName,
    pickupContactPhone,
    dropoffCityId: dropoffCityName,
    dropoffCityName,
    dropoffAddressLine,
    dropoffContactName,
    dropoffContactPhone,
    preferredTruckType,
    allowCarrierTruckSuggestion: preferredTruckType === 'غير محدد / يقترحه الناقل',
    pricingMode,
    fixedPriceSar: fixedPriceSar ? Number(fixedPriceSar) : null,
    indicativeBudgetSar: indicativeBudgetSar ? Number(indicativeBudgetSar) : null,
    targetAudience: isCommercialApproved ? targetAudience : 'AllProviders',
  })

  const handleSaveDraft = async () => {
    setValidationErrors([])
    if (!title.trim() && items.length === 0 && !pickupAddressLine.trim() && !dropoffAddressLine.trim()) {
      setValidationErrors([
        { code: 'EmptyDraftRejected', message: 'يجب إدخال حقل واحد غير فارغ على الأقل لحفظ المسودة.' },
      ])
      return
    }
    setIsSaving(true)
    try {
      const saved = await shipperLoadsService.saveDraft(
        buildPayload(),
        user?.ownerAccountId || user?.userId || 'acc-shipper',
        user?.userId || 'usr-shipper',
        isCommercialApproved
      )
      setDraftId(saved.id)
      showToast(`تم حفظ المسودة (${saved.code}) بنجاح.`)
    } finally {
      setIsSaving(false)
    }
  }

  const handlePublish = async () => {
    setValidationErrors([])
    setIsSaving(true)
    try {
      const saved = await shipperLoadsService.saveDraft(
        buildPayload(),
        user?.ownerAccountId || user?.userId || 'acc-shipper',
        user?.userId || 'usr-shipper',
        isCommercialApproved
      )
      setDraftId(saved.id)

      const { load, errors } = await shipperLoadsService.publishLoad(saved.id)
      if (errors.length > 0) {
        setValidationErrors(errors)
        return
      }
      showToast(`تم نشر الحمولة (${load.code}) بنجاح في دورة النشر #${load.activeCycleNumber}.`)
      navigate(`/cargos/${load.id}`)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div dir="rtl" className="p-4 sm:p-6 lg:p-8 max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <PackagePlus className="w-5 h-5 text-[#047857]" />
          <div>
            <h1 className="text-xl font-black text-[#0B1120]">إنشاء حمولة موحدة (Load)</h1>
            <p className="text-xs text-[#64748B]">
              احفظ كمسودة في أي وقت (حتى بدون أصناف) أو انشرها بعد استيفاء بوابة النشر.
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => navigate('/cargos')} leftIcon={<ArrowRight className="w-4 h-4" />}>
          حمولاتي
        </Button>
      </div>

      {validationErrors.length > 0 && (
        <Card variant="warning" className="p-4 border-[#FECACA] bg-[#FEF2F2] space-y-2">
          <div className="flex items-center gap-2 text-xs font-black text-[#991B1B]">
            <AlertCircle className="w-4 h-4" />
            <span>تعذر النشر — تجميع أخطاء بوابة التحقق ({validationErrors.length}):</span>
          </div>
          <ul className="list-disc pr-5 space-y-1 text-xs text-[#991B1B]">
            {validationErrors.map((err) => (
              <li key={err.code}>
                <span className="font-mono text-[10px] bg-white px-1.5 py-0.5 rounded ml-1.5">{err.code}</span>
                {err.message}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {/* 1. Core Info & Category Policy */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-sm font-black text-[#0B1120]">1. البيانات الأساسية والتصنيف وسياسة الوزن</h2>
          <Badge variant={isItemized ? 'info' : 'warning'}>
            {isItemized ? 'السياسة: أوزان الأصناف إلزامية (Itemized)' : 'السياسة: وزن تقديري إجمالي (Estimated)'}
          </Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="عنوان الحمولة *"
            placeholder="مثال: شحنة مواد غذائية من الرياض إلى جدة"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <div>
            <label className="block text-xs font-bold text-[#0F172A] mb-1.5">التصنيف (CargoCategoryCatalog)</label>
            <select
              value={categoryCode}
              onChange={(e) => handleCategoryChange(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold text-[#0F172A]"
            >
              {DEFAULT_CARGO_CATEGORY_CATALOG.map((cat) => (
                <option key={cat.code} value={cat.code}>
                  {cat.nameAr}
                </option>
              ))}
            </select>
          </div>

          {categoryCode === 'Other' && (
            <div className="sm:col-span-2">
              <Input
                label="اذكر نوع الحمولة / الوصف المخصص *"
                placeholder="وضح نوع البضاعة عند اختيار أخرى"
                value={otherCategoryDescription}
                onChange={(e) => setOtherCategoryDescription(e.target.value)}
              />
            </div>
          )}

          {!isItemized && (
            <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A]">
              <div className="sm:col-span-2">
                <Input
                  label="الوزن التقديري الإجمالي على رأس الحمولة *"
                  type="number"
                  step="0.001"
                  dir="ltr"
                  className="text-left font-mono"
                  placeholder="مثال: 3.5"
                  value={estimatedInputWeightValue}
                  onChange={(e) => setEstimatedInputWeightValue(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0F172A] mb-1.5">وحدة الإدخال</label>
                <select
                  value={estimatedInputWeightUnit}
                  onChange={(e) => setEstimatedInputWeightUnit(e.target.value as WeightUnit)}
                  className="w-full min-h-[42px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-bold"
                >
                  <option value="Ton">طن (Ton)</option>
                  <option value="KG">كيلوجرام (KG)</option>
                </select>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0] text-xs">
          <span className="font-semibold text-[#475569]">الوزن الإجمالي المحسوب موحداً بالكيلوجرام:</span>
          <span className="font-mono font-black text-sm text-[#047857]">
            {calculatedTotalKg.toLocaleString('en-US')} KG
          </span>
        </div>
      </Card>

      {/* 2. LoadItems (1:N) */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-black text-[#0B1120]">2. أصناف الحمولة (LoadItems)</h2>
            <p className="text-[11px] text-[#64748B]">
              الوزن المدخل لكل صنف يمثل «الوزن الإجمالي للصنف» ولا يُضرب في حقل الكمية.
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={addItem} leftIcon={<Plus className="w-4 h-4" />}>
            إضافة صنف
          </Button>
        </div>

        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#CBD5E1] p-6 text-center text-xs text-[#64748B]">
            لا توجد أصناف بعد (يُسمح بحفظ المسودة بـ 0 أصناف، ويلزم صنف واحد على الأقل عند النشر).
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((it, idx) => (
              <div key={it.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-4">
                  <Input
                    label={`اسم الصنف #${idx + 1}`}
                    placeholder="مثال: كراتين عصير"
                    value={it.name}
                    onChange={(e) => updateItem(idx, { name: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <Input
                    label="الكمية (وصفية)"
                    type="number"
                    dir="ltr"
                    value={it.quantity ?? ''}
                    onChange={(e) => updateItem(idx, { quantity: e.target.value ? Number(e.target.value) : null })}
                  />
                </div>
                <div className="sm:col-span-3">
                  <Input
                    label={isItemized ? 'الوزن الإجمالي للصنف *' : 'وزن الصنف (معلوماتي)'}
                    type="number"
                    step="0.001"
                    dir="ltr"
                    value={it.inputWeightValue ?? ''}
                    onChange={(e) =>
                      updateItem(idx, {
                        inputWeightValue: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#0F172A] mb-1.5">الوحدة</label>
                  <select
                    value={it.inputWeightUnit ?? 'KG'}
                    onChange={(e) => updateItem(idx, { inputWeightUnit: e.target.value as WeightUnit })}
                    className="w-full min-h-[42px] rounded-xl border border-[#CBD5E1] bg-white px-2 text-xs font-bold"
                  >
                    <option value="KG">KG</option>
                    <option value="Ton">Ton</option>
                  </select>
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => removeItem(idx)}
                    aria-label="حذف الصنف"
                    className="p-2.5 rounded-xl text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 3. Pickup & Dropoff + Contacts */}
      <Card className="p-5 sm:p-6 space-y-4">
        <h2 className="text-sm font-black text-[#0B1120]">3. نقطة التحميل ونقطة التسليم وجهات الاتصال</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="text-xs font-black text-[#047857]">نقطة التحميل (Pickup)</div>
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1.5">المدينة</label>
              <select
                value={pickupCityName}
                onChange={(e) => setPickupCityName(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold"
              >
                {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <Input label="العنوان التفصيلي *" value={pickupAddressLine} onChange={(e) => setPickupAddressLine(e.target.value)} />
            <Input label="اسم المرسل / جهة الاتصال *" value={pickupContactName} onChange={(e) => setPickupContactName(e.target.value)} />
            <Input label="جوال المرسل *" dir="ltr" placeholder="+9665XXXXXXXX" value={pickupContactPhone} onChange={(e) => setPickupContactPhone(e.target.value)} />
          </div>

          <div className="space-y-3 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
            <div className="text-xs font-black text-[#1D4ED8]">نقطة التسليم (Dropoff)</div>
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1.5">المدينة</label>
              <select
                value={dropoffCityName}
                onChange={(e) => setDropoffCityName(e.target.value)}
                className="w-full min-h-[42px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold"
              >
                {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <Input label="العنوان التفصيلي *" value={dropoffAddressLine} onChange={(e) => setDropoffAddressLine(e.target.value)} />
            <Input label="اسم المستلم الرسمي *" value={dropoffContactName} onChange={(e) => setDropoffContactName(e.target.value)} />
            <Input label="جوال المستلم *" dir="ltr" placeholder="+9665XXXXXXXX" value={dropoffContactPhone} onChange={(e) => setDropoffContactPhone(e.target.value)} />
          </div>
        </div>
      </Card>

      {/* 4. Pricing & Audience */}
      <Card className="p-5 sm:p-6 space-y-4">
        <h2 className="text-sm font-black text-[#0B1120]">4. الشاحنة، التسعير، والجمهور المستهدف</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#0F172A] mb-1.5">نوع الشاحنة المطلوبة</label>
            <select
              value={preferredTruckType}
              onChange={(e) => setPreferredTruckType(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold"
            >
              {TRUCK_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0F172A] mb-1.5">نمط التسعير</label>
            <select
              value={pricingMode}
              onChange={(e) => setPricingMode(e.target.value as PricingMode)}
              className="w-full min-h-[42px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold"
            >
              <option value="OpenBidding">مزايدة مفتوحة (OpenBidding)</option>
              <option value="FixedPriceInstantBook">حجز فوري بسعر ثابت (InstantBook)</option>
            </select>
          </div>

          {pricingMode === 'FixedPriceInstantBook' ? (
            <Input
              label="السعر الفوري المحدد (ر.س) *"
              type="number"
              dir="ltr"
              value={fixedPriceSar}
              onChange={(e) => setFixedPriceSar(e.target.value)}
            />
          ) : (
            <Input
              label="الميزانية الاسترشادية (اختيارية — ر.س)"
              type="number"
              dir="ltr"
              value={indicativeBudgetSar}
              onChange={(e) => setIndicativeBudgetSar(e.target.value)}
            />
          )}

          <div>
            <label className="block text-xs font-bold text-[#0F172A] mb-1.5">الجمهور المستهدف</label>
            {isCommercialApproved ? (
              <select
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value as TargetAudience)}
                className="w-full min-h-[42px] rounded-xl border border-[#CBD5E1] bg-white px-3 text-xs font-semibold"
              >
                <option value="AllProviders">الجميع (شركاء النقل + السائقون المستقلون)</option>
                <option value="TransportPartnersOnly">شركاء النقل فقط</option>
                <option value="IndependentDriversOnly">السائقون المستقلون فقط</option>
              </select>
            ) : (
              <div className="min-h-[42px] rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 flex items-center text-xs text-[#64748B]">
                تلقائي: جميع المزودين المؤهلين (يتاح التخصيص بعد اعتماد الملف التجاري)
              </div>
            )}
          </div>
        </div>
      </Card>

      <div className="flex flex-wrap items-center justify-end gap-3 pb-6">
        <Button type="button" variant="outline" isLoading={isSaving} onClick={() => void handleSaveDraft()} leftIcon={<Save className="w-4 h-4" />}>
          حفظ كمسودة (Draft)
        </Button>
        <Button type="button" variant="emerald" isLoading={isSaving} onClick={() => void handlePublish()} leftIcon={<Send className="w-4 h-4" />}>
          فحص ونشر الحمولة
        </Button>
      </div>
    </div>
  )
}
