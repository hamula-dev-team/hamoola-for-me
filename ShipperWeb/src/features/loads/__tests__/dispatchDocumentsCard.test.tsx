import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18next from 'i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import arLoads from '../../../shared/i18n/locales/ar/loads.json';
import { DispatchDocumentsCard } from '../components/DispatchDocumentsCard.tsx';
import type { LoadDispatchDocumentsDto } from '../types/loads.types.ts';

const mockFetchBlob = vi.fn<(...args: unknown[]) => Promise<Blob>>();
const mockUploadAttachment = vi.fn<(...args: unknown[]) => Promise<unknown>>();
const mockReplaceAttachment = vi.fn<(...args: unknown[]) => Promise<unknown>>();

vi.mock('../../../shared/auth/shipperSessionContext.ts', () => ({
  useShipperSession: () => ({
    actorUserId: '10000000-0000-0000-0000-000000000001',
    ownerAccountId: '20000000-0000-0000-0000-000000000001',
  }),
}));

vi.mock('../../../shared/api/httpClient.ts', () => ({
  fetchShipperBlob: (...args: unknown[]) => mockFetchBlob(...args),
}));

vi.mock('../api/shipperLoadsApi.ts', () => ({
  shipperLoadsApi: {
    uploadAttachment: (...args: unknown[]) => mockUploadAttachment(...args),
    replaceAttachment: (...args: unknown[]) => mockReplaceAttachment(...args),
  },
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
  const createUrlSpy = vi.fn(() => 'blob:mock-url-1');
  const revokeUrlSpy = vi.fn();

  beforeEach(() => {
    mockFetchBlob.mockReset();
    mockUploadAttachment.mockReset();
    mockReplaceAttachment.mockReset();
    createUrlSpy.mockClear().mockImplementation(() => 'blob:mock-url-1');
    revokeUrlSpy.mockClear();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: createUrlSpy,
      revokeObjectURL: revokeUrlSpy,
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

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
    expect(screen.getByText('قواعد دورة النشر #1')).toBeInTheDocument();
  });

  it('revokes Blob URL on Escape, auto-closes when attachment becomes quarantined, and preserves custom doc name on error', async () => {
    const i18n = await createTestI18n();
    const onRefresh = vi.fn().mockResolvedValue(undefined);
    const onNotify = vi.fn();
    mockFetchBlob.mockResolvedValue(new Blob(['img'], { type: 'image/png' }));
    mockUploadAttachment.mockRejectedValue(new Error('upload failed'));

    const initialDto: LoadDispatchDocumentsDto = {
      loadId: 'load-1',
      loadStatus: 'EscrowFunded',
      loadRowVersion: '7',
      isReadyForDispatch: true,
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
          status: 'Satisfied',
          responsibleParty: 'LoadOwner',
          visibleToIndividualShipper: true,
          attachmentId: 'a1',
          originalFileName: 'gp.png',
          legalHoldActive: false,
          canUpload: false,
          canReplace: true,
        },
        {
          documentTypeId: 'd-custom',
          documentTypeCode: 'OTHER',
          documentTypeNameAr: 'وثيقة أخرى',
          documentTypeNameEn: 'Other Document',
          requirementStage: 'RequiredBeforeDispatch',
          triggerKind: 'SpecialPermit',
          status: 'Missing',
          responsibleParty: 'LoadOwner',
          visibleToIndividualShipper: true,
          legalHoldActive: false,
          canUpload: true,
          canReplace: false,
          requiresCustomDescription: true,
        },
      ],
    };

    const { rerender, unmount } = render(
      <I18nextProvider i18n={i18n}>
        <DispatchDocumentsCard loadId="load-1" dispatchDocs={initialDto} lang="ar" onRefresh={onRefresh} onNotify={onNotify} />
      </I18nextProvider>,
    );

    // Open preview and close via Escape -> Blob URL revoked
    fireEvent.click(screen.getByRole('button', { name: /معاينة/ }));
    await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:mock-url-1');

    // Reopen preview then simulate attachment becoming Quarantined -> auto-closes and revokes
    fireEvent.click(screen.getByRole('button', { name: /معاينة/ }));
    await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());
    const quarantinedDto: LoadDispatchDocumentsDto = {
      ...initialDto,
      items: initialDto.items.map((item) =>
        item.documentTypeId === 'd1'
          ? { ...item, status: 'Quarantined', quarantinedReason: 'معزول' }
          : item,
      ),
    };
    rerender(
      <I18nextProvider i18n={i18n}>
        <DispatchDocumentsCard loadId="load-1" dispatchDocs={quarantinedDto} lang="ar" onRefresh={onRefresh} onNotify={onNotify} />
      </I18nextProvider>,
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(revokeUrlSpy).toHaveBeenCalledTimes(2);

    // Custom document name preserved when upload fails
    const customInput = screen.getByLabelText(/اسم الوثيقة المخصصة/);
    fireEvent.change(customInput, { target: { value: 'تصريح جمركي مؤقت' } });
    fireEvent.click(screen.getByRole('button', { name: /رفع الوثيقة/ }));
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const fakeFile = new File(['%PDF-1.4'], 'custom.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [fakeFile] } });
    await waitFor(() => expect(mockUploadAttachment).toHaveBeenCalledTimes(1));
    expect((screen.getByLabelText(/اسم الوثيقة المخصصة/) as HTMLInputElement).value).toBe('تصريح جمركي مؤقت');

    unmount();
  });
});
