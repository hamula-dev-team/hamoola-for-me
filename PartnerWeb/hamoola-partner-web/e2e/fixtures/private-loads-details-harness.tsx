import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import type { CargoLocationSnapshot } from '../../src/domain/geo.types'
import type { CargoRecord } from '../../src/domain/cargo.types'
import type { PrivateIncomingDispatch, PrivateIncomingResponseState, PublicationRecord } from '../../src/domain/market.types'
import type {
  IncomingPrivateLoadItem,
  PrivateLoadDetailsState,
  PrivateLoadIncomingResponseAdapter,
  PrivateLoadIncomingResponseOutcome,
} from '../../src/features/private-loads/types/privateLoads.types'
import type { PrivateLoadsWorkspaceData } from '../../src/features/private-loads/data/privateLoadsData'
import { PrivateLoadsWorkspace } from '../../src/features/private-loads/pages/PrivateLoadsPage'
import '../../src/index.css'

const imagePreview = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180"%3E%3Crect width="320" height="180" fill="%23dbeafe"/%3E%3Cpath d="M0 145 90 70l50 45 52-60 128 95" fill="%2394a3b8"/%3E%3C/svg%3E'
const pdfPreview = 'data:application/pdf;base64,JVBERi0xLjQKJUVPRg=='

function locationSnapshot(city: string, governorate: string, area: string): CargoLocationSnapshot {
  return {
    countryCode: 'YE',
    countryNameAr: 'اليمن',
    governorateId: `gov-${governorate}`,
    governorateNameAr: governorate,
    cityId: `city-${city}`,
    cityNameAr: city,
    streetOrAreaDescription: area,
  }
}

function createCargo(index: number, fullDetails: boolean): CargoRecord {
  return {
    id: `cargo-domain-${index}`,
    cargoCode: `CARGO-TEST-${String(index).padStart(3, '0')}`,
    originKind: 'merchant_private',
    createdByLabel: 'مرسل اختبار معزول',
    merchantOrOwnerName: `منشأة اختبار ${index}`,
    categoryLabel: 'مواد إنشائية',
    cargoTitle: `حمولة مواد إنشائية ${index}`,
    quantity: 12 + index,
    quantityUnit: 'صندوق',
    weightTons: 8 + index,
    isWeightEstimated: false,
    packagingType: 'Palletized',
    thermalRequirement: fullDetails ? 'Refrigerated' : 'Standard',
    isHazardous: false,
    handlingMethod: 'Forklift',
    dimensions: fullDetails ? { length: 120, width: 80, height: 100, unit: 'cm' } : undefined,
    proposedBudgetAmount: 99990 + index,
    proposedBudgetCurrency: 'YER',
    requiredVehicleTypeLabel: 'شاحنة مغلقة',
    routeScope: 'domestic',
    pickup: locationSnapshot('صنعاء', 'أمانة العاصمة', `منطقة التحميل ${index}`),
    delivery: locationSnapshot('تعز', 'تعز', `منطقة التسليم ${index}`),
    readyDateIso: '2026-11-29T08:00:00.000Z',
    loadingDateIso: '2026-11-30T09:30:00.000Z',
    deliveryDateIso: '2026-12-01T15:00:00.000Z',
    notes: fullDetails ? 'تثبيت الحمولة قبل المغادرة.' : undefined,
    attachments: fullDetails ? [
      {
        id: `media-photo-${index}`,
        kind: 'cargo_photo',
        fileName: `صورة الحمولة ${index}.webp`,
        mimeType: 'image/webp',
        sizeBytes: 256000,
        previewUrl: imagePreview,
      },
      {
        id: `media-document-${index}`,
        kind: 'supporting_pdf',
        fileName: `تعليمات النقل ${index}.pdf`,
        mimeType: 'application/pdf',
        sizeBytes: 128000,
        previewUrl: pdfPreview,
      },
    ] : [],
    status: 'PublishedPrivate',
    createdAtLabel: 'تاريخ إنشاء للاختبار',
    updatedAtLabel: 'تاريخ تحديث للاختبار',
  }
}

function createIncomingItem(index: number): IncomingPrivateLoadItem {
  const cargo = createCargo(index, index === 8)
  const publication: PublicationRecord = {
    id: `publication-test-${index}`,
    cargoId: cargo.id,
    targetPath: 'SpecificOffice',
    status: 'Open',
    responseTimeoutMinutes: 1440,
    deadlineLabel: 'متبقي للاختبار',
    publishedAtLabel: `وقت إرسال للاختبار ${index}`,
  }
  const dispatch: PrivateIncomingDispatch = {
    id: `response-test-${index}`,
    cargoId: cargo.id,
    publicationId: publication.id,
    fixedAmount: 40000 + index,
    currency: 'YER',
    responseState: 'PendingOfficeResponse',
    expiresInLabel: 'وقت متبقٍ للاختبار',
  }

  return {
    id: `request-test-${index}`,
    path: 'SpecificOffice',
    pathLabel: 'مكتب محدد',
    requesterType: 'Merchant',
    requesterName: `مرسل اختبار ${index}`,
    requesterCity: 'صنعاء',
    requesterVerified: true,
    cargoTitle: `اسم القائمة ${index}`,
    cargoCategory: 'تصنيف القائمة',
    weightDisplay: `${8 + index} طن`,
    quantityDisplay: `${12 + index} صندوق`,
    vehicleType: 'شاحنة مغلقة',
    bodyType: 'صندوق مغلق',
    pickupCity: 'صنعاء',
    pickupAddress: `عنوان التحميل ${index}`,
    dropoffCity: 'تعز',
    dropoffAddress: `عنوان التفريغ ${index}`,
    distanceKm: 260,
    loadingDate: 'موعد تحميل للقائمة',
    deliveryDate: 'موعد تسليم للقائمة',
    expectedDuration: 'مدة للقائمة',
    pricingMode: 'FixedPreSet',
    priceAmount: 99999,
    currency: 'YER',
    termsSummary: 'تسليم وفق الشروط المسجلة.',
    podRequirements: ['إثبات استلام الحمولة'],
    deadlineLabel: 'مهلة من بيانات القائمة',
    deadlineHoursRemaining: 24,
    publishedAtLabel: `وقت نشر القائمة ${index}`,
    status: 'AwaitingOfficeResponse',
    competingBidsCount: 0,
    details: index >= 7 ? { cargo, publication, dispatch } : undefined,
  }
}

const workspaceData: PrivateLoadsWorkspaceData = {
  source: 'available',
  incoming: Array.from({ length: 8 }, (_, offset) => createIncomingItem(offset + 1)),
  outgoing: [],
}

type FixtureResponseScenario = PrivateLoadIncomingResponseOutcome | 'connection-error' | 'slow'

const responseScenarioChoices: Array<[FixtureResponseScenario, string]> = [
  ['applied', 'استجابة مكتملة'],
  ['expired', 'انتهاء المهلة أثناء الإرسال'],
  ['already-responded', 'تغير الحالة أثناء الإرسال'],
  ['forbidden', 'صلاحية غير متاحة'],
  ['unavailable', 'العملية غير متاحة'],
  ['connection-error', 'تعذر الاتصال'],
  ['slow', 'استجابة متأخرة'],
]

type FixtureRecordState = 'pending' | 'expired' | 'accepted' | 'declined' | 'without-dispatch'

function setFixtureRecordState(data: PrivateLoadsWorkspaceData, state: FixtureRecordState): PrivateLoadsWorkspaceData {
  if (data.source !== 'available') return data
  const statusByState: Record<FixtureRecordState, IncomingPrivateLoadItem['status']> = {
    pending: 'AwaitingOfficeResponse',
    expired: 'Expired',
    accepted: 'AcceptedPendingConfirmation',
    declined: 'DeclinedByOffice',
    'without-dispatch': 'AwaitingOfficeResponse',
  }
  const responseStateByState: Record<Exclude<FixtureRecordState, 'without-dispatch'>, PrivateIncomingResponseState> = {
    pending: 'PendingOfficeResponse',
    expired: 'Expired',
    accepted: 'AcceptedAwaitingOwnerConfirm',
    declined: 'DeclinedByOffice',
  }
  return {
    ...data,
    incoming: data.incoming.map((item) => {
      if (item.id !== 'request-test-8') return item
      if (state === 'without-dispatch') {
        return item.details ? {
          ...item,
          status: 'AwaitingOfficeResponse',
          deadlineHoursRemaining: 24,
          details: { ...item.details, dispatch: undefined },
        } : item
      }
      const responseState = responseStateByState[state]
      const dispatch = item.details?.dispatch
      return {
        ...item,
        status: statusByState[state],
        deadlineHoursRemaining: state === 'expired' ? 0 : 24,
        details: item.details ? {
          ...item.details,
          publication: item.details.publication
            ? { ...item.details.publication, status: state === 'expired' ? 'Expired' : 'Open' }
            : undefined,
          dispatch: dispatch ? {
            ...dispatch,
            responseState,
            expiresInLabel: state === 'expired' ? 'انتهت المهلة' : '24 ساعة',
          } : undefined,
        } : undefined,
      }
    }),
  }
}

const stateChoices: Array<[PrivateLoadDetailsState, string]> = [
  ['ready', 'تفاصيل متاحة'],
  ['loading', 'جارٍ التحميل'],
  ['error', 'حالة خطأ'],
  ['not-found', 'سجل غير متاح'],
]

const Harness = () => {
  const [detailsState, setDetailsState] = useState<PrivateLoadDetailsState>('ready')
  const [fixtureData, setFixtureData] = useState<PrivateLoadsWorkspaceData>(workspaceData)
  const [responseScenario, setResponseScenario] = useState<FixtureResponseScenario>('applied')
  const [adapterEnabled, setAdapterEnabled] = useState(true)
  const [responseCallCount, setResponseCallCount] = useState(0)

  const onIncomingResponse: PrivateLoadIncomingResponseAdapter = async () => {
    setResponseCallCount((count) => count + 1)
    if (responseScenario === 'slow') await new Promise((resolve) => window.setTimeout(resolve, 350))
    if (responseScenario === 'connection-error') throw new Error('fixture connection failure')
    if (responseScenario === 'slow') return 'applied'
    return responseScenario
  }

  return (
    <>
      <div aria-label="حالات نافذة التفاصيل للاختبار" className="flex flex-wrap gap-2 border-b border-[#E2E8F0] bg-white p-3">
        {stateChoices.map(([value, label]) => (
          <button
            key={value}
            type="button"
            data-testid={`detail-state-${value}`}
            onClick={() => setDetailsState(value)}
            className="min-h-9 rounded-lg border border-[#CBD5E1] px-3 text-xs font-bold text-[#334155]"
          >
            {label}
          </button>
        ))}
      </div>
      <div aria-label="حالات استجابة الوارد للاختبار" className="flex flex-wrap gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] p-3">
        {responseScenarioChoices.map(([value, label]) => (
          <button
            key={value}
            type="button"
            data-testid={`fixture-response-${value}`}
            onClick={() => setResponseScenario(value)}
            className="min-h-9 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#334155]"
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          data-testid="fixture-response-adapter-offline"
          onClick={() => setAdapterEnabled(false)}
          className="min-h-9 rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs font-bold text-[#334155]"
        >
          دون واجهة استجابة
        </button>
        <span data-testid="fixture-response-call-count" className="self-center text-xs font-bold text-[#475569]">{responseCallCount}</span>
      </div>
      <div aria-label="حالات سجل الحمولة للاختبار" className="flex flex-wrap gap-2 border-b border-[#E2E8F0] bg-white p-3">
        {([
          ['pending', 'بانتظار الرد'],
          ['expired', 'منتهي'],
          ['accepted', 'مقبول بانتظار التأكيد'],
          ['declined', 'معتذر عنه'],
          ['without-dispatch', 'دون بيانات توجيه'],
        ] as Array<[FixtureRecordState, string]>).map(([value, label]) => (
          <button
            key={value}
            type="button"
            data-testid={`response-record-${value}`}
            onClick={() => setFixtureData((current) => setFixtureRecordState(current, value))}
            className="min-h-9 rounded-lg border border-[#CBD5E1] px-3 text-xs font-bold text-[#334155]"
          >
            {label}
          </button>
        ))}
      </div>
      <MemoryRouter initialEntries={['/preview/loads/private?tab=incoming']}>
        <PrivateLoadsWorkspace
          workspaceData={fixtureData}
          detailsState={detailsState}
          onIncomingResponse={adapterEnabled ? onIncomingResponse : undefined}
        />
      </MemoryRouter>
    </>
  )
}

const root = document.getElementById('root')
if (!root) throw new Error('Private-loads test harness root element is missing')
createRoot(root).render(<Harness />)
