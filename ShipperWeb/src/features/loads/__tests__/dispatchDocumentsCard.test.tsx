import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18next from 'i18next';
import { describe, expect, it, vi } from 'vitest';
import arLoads from '../../../shared/i18n/locales/ar/loads.json';
import { DispatchDocumentsCard } from '../components/DispatchDocumentsCard.tsx';
import type { LoadDispatchDocumentsDto } from '../types/loads.types.ts';

vi.mock('../../../shared/auth/shipperSessionContext.ts', () => ({
  useShipperSession: () => ({
    actorUserId: '10000000-0000-0000-0000-000000000001',
    ownerAccountId: '20000000-0000-0000-0000-000000000001',
  }),
}));

async function createTestI18n() {
  const inst = i18next.createInstance();
  await inst.init({
    lng: 'ar',
    resources: {
      ar: {
        loads: arLoads,
        common: { actions: { close: 'إغلاق' }, errors: { unknown: 'خطأ' } },
      },
    },
    interpolation: { escapeValue: false },
  });
  return inst;
}

describe('DispatchDocumentsCard (1C.1)', () => {
  it('shows missing, satisfied, quarantined, and legal-hold states with accurate owner actions', async () => {
    const i18n = await createTestI18n();
    const dto: LoadDispatchDocumentsDto = {
      loadId: 'load-1',
      loadStatus: 'EscrowFunded',
      loadRowVersion: '7',
      isReadyForDispatch: false,
      evaluationSource: 'PublishSnapshot',
      snapshotCycleNumber: 1,
      canUploadOrReplace: true,
      items: [
        {
          documentTypeId: 'd1',
          documentTypeCode: 'GATE_PASS',
          documentTypeNameAr: 'تصريح دخول الميناء',
          documentTypeNameEn: 'Port Gate Pass',
          requirementStage: 'RequiredBeforeDispatch',
          triggerKind: 'PortPickup',
          notesAr: 'مطلوب قبل تحرك الشاحنة',
          status: 'Missing',
          responsibleParty: 'LoadOwner',
          visibleToIndividualShipper: true,
          legalHoldActive: false,
          canUpload: true,
          canReplace: false,
        },
        {
          documentTypeId: 'd2',
          documentTypeCode: 'DELIVERY_ORDER',
          documentTypeNameAr: 'إذن التسليم',
          documentTypeNameEn: 'Delivery Order',
          requirementStage: 'RequiredBeforeDispatch',
          triggerKind: 'PortPickup',
          status: 'Satisfied',
          responsibleParty: 'LoadOwner',
          visibleToIndividualShipper: true,
          attachmentId: 'a2',
          originalFileName: 'do-final.pdf',
          legalHoldActive: true,
          canUpload: false,
          canReplace: false,
        },
        {
          documentTypeId: 'd3',
          documentTypeCode: 'HAZMAT_SDS',
          documentTypeNameAr: 'صحيفة بيانات السلامة',
          documentTypeNameEn: 'SDS',
          requirementStage: 'RequiredBeforeDispatch',
          triggerKind: 'CargoHazardous',
          status: 'Quarantined',
          responsibleParty: 'LoadOwner',
          visibleToIndividualShipper: false,
          attachmentId: 'a3',
          quarantinedReason: 'ملف غير مطابق',
          legalHoldActive: false,
          canUpload: false,
          canReplace: true,
        },
      ],
    };

    render(
      <I18nextProvider i18n={i18n}>
        <DispatchDocumentsCard
          loadId="load-1"
          dispatchDocs={dto}
          lang="ar"
          onRefresh={vi.fn()}
          onNotify={vi.fn()}
        />
      </I18nextProvider>,
    );

    expect(screen.getByText('تصريح دخول الميناء')).toBeInTheDocument();
    expect(screen.getByText('رفع الوثيقة')).toBeInTheDocument();
    expect(screen.getByText('معاينة')).toBeInTheDocument();
    expect(screen.getByText('حفظ قانوني للأدلة')).toBeInTheDocument();
    expect(screen.getByText('استبدال')).toBeInTheDocument();
    expect(screen.getByText('ملف غير مطابق')).toBeInTheDocument();
    expect(screen.getByText('لقطة دورة النشر #1')).toBeInTheDocument();
  });
});
