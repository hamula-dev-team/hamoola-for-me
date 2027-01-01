import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18next from 'i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import arOutbound from '../../../shared/i18n/locales/ar/outboundLoads.json';
import { DispatchDocumentsPanel } from '../components/DispatchDocumentsPanel.tsx';
import type { OutboundDispatchDocumentsDto } from '../types/outboundLoads.types.ts';

const mockFetchBlob = vi.fn<(...args: unknown[]) => Promise<Blob>>();
const mockUploadOutbound = vi.fn<(...args: unknown[]) => Promise<unknown>>();

vi.mock('../../../shared/auth/partnerSessionContext.ts', () => ({
  usePartnerSession: () => ({
    actorUserId: '10000000-0000-0000-0000-000000000002',
    partnerAccountId: '20000000-0000-0000-0000-000000000002',
    accountType: 'TRANSPORT_PARTNER',
    actorRole: 'PartnerDispatcher',
  }),
}));

vi.mock('../api/outboundLoadsApi.ts', () => ({
  fetchOutboundAttachmentBlob: (...args: unknown[]) => mockFetchBlob(...args),
  uploadOutboundAttachment: (...args: unknown[]) => mockUploadOutbound(...args),
  replaceOutboundAttachment: vi.fn(),
}));

async function createTestI18n() {
  const inst = i18next.createInstance();
  await inst.init({
    lng: 'ar',
    resources: {
      ar: {
        outboundLoads: arOutbound,
        common: { actions: { close: 'إغلاق' }, errors: { apiUnavailable: 'خطأ' } },
      },
    },
    interpolation: { escapeValue: false },
  });
  return inst;
}

describe('DispatchDocumentsPanel (1C.1)', () => {
  const createUrlSpy = vi.fn(() => 'blob:partner-mock-1');
  const revokeUrlSpy = vi.fn();

  beforeEach(() => {
    mockFetchBlob.mockReset();
    mockUploadOutbound.mockReset();
    createUrlSpy.mockClear().mockImplementation(() => 'blob:partner-mock-1');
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

  const sampleDto: OutboundDispatchDocumentsDto = {
    loadId: 'load-out-1',
    loadStatus: 'EscrowFunded',
    loadRowVersion: '3',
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
        status: 'Missing',
        responsibleParty: 'LoadOwner',
        visibleToIndividualShipper: true,
        legalHoldActive: false,
        canUpload: true,
        canReplace: false,
      },
    ],
  };

  it('hides upload/replace actions in executing-carrier read-only mode', async () => {
    const i18n = await createTestI18n();
    render(
      <I18nextProvider i18n={i18n}>
        <DispatchDocumentsPanel
          loadId="load-out-1"
          dispatchDocs={sampleDto}
          lang="ar"
          allowMutations={false}
        />
      </I18nextProvider>,
    );

    expect(screen.getByText('تصريح دخول الميناء')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /رفع الوثيقة/ })).not.toBeInTheDocument();
    expect(screen.getByText(/مسؤولية مالك الحمولة/)).toBeInTheDocument();
  });

  it('shows upload action for outbound load owner', async () => {
    const i18n = await createTestI18n();
    render(
      <I18nextProvider i18n={i18n}>
        <DispatchDocumentsPanel
          loadId="load-out-1"
          dispatchDocs={sampleDto}
          lang="ar"
          allowMutations={true}
        />
      </I18nextProvider>,
    );

    expect(screen.getByRole('button', { name: /رفع الوثيقة/ })).toBeInTheDocument();
  });

  it('closes and revokes preview when attachmentId changes (replaced) and preserves custom doc name on failure', async () => {
    const i18n = await createTestI18n();
    mockFetchBlob.mockResolvedValue(new Blob(['img'], { type: 'image/png' }));
    mockUploadOutbound.mockRejectedValue(new Error('network fail'));

    const ownerDto: OutboundDispatchDocumentsDto = {
      ...sampleDto,
      isReadyForDispatch: true,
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
          attachmentId: 'a-old',
          originalFileName: 'gp-v1.png',
          legalHoldActive: false,
          canUpload: false,
          canReplace: true,
        },
        {
          documentTypeId: 'd-other',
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

    const { rerender } = render(
      <I18nextProvider i18n={i18n}>
        <DispatchDocumentsPanel loadId="load-out-1" dispatchDocs={ownerDto} lang="ar" allowMutations={true} />
      </I18nextProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /معاينة/ }));
    await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());

    // Simulate document replaced with a new attachmentId -> preview closes and Blob URL is revoked
    const replacedDto: OutboundDispatchDocumentsDto = {
      ...ownerDto,
      items: ownerDto.items.map((i) =>
        i.documentTypeId === 'd1' ? { ...i, attachmentId: 'a-new', originalFileName: 'gp-v2.png' } : i,
      ),
    };
    rerender(
      <I18nextProvider i18n={i18n}>
        <DispatchDocumentsPanel loadId="load-out-1" dispatchDocs={replacedDto} lang="ar" allowMutations={true} />
      </I18nextProvider>,
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:partner-mock-1');

    // Custom document name preserved on upload failure
    fireEvent.change(screen.getByLabelText(/اسم الوثيقة المخصصة/), { target: { value: 'وثيقة اختبار' } });
    fireEvent.click(screen.getByRole('button', { name: /رفع الوثيقة/ }));
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(fileInput, { target: { files: [new File(['%PDF-1.4'], 'c.pdf', { type: 'application/pdf' })] } });
    await waitFor(() => expect(mockUploadOutbound).toHaveBeenCalledTimes(1));
    expect((screen.getByLabelText(/اسم الوثيقة المخصصة/) as HTMLInputElement).value).toBe('وثيقة اختبار');
  });
});
