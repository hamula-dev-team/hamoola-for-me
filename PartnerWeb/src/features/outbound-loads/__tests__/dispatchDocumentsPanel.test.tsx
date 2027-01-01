import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18next from 'i18next';
import { describe, expect, it, vi } from 'vitest';
import arOutbound from '../../../shared/i18n/locales/ar/outboundLoads.json';
import { DispatchDocumentsPanel } from '../components/DispatchDocumentsPanel.tsx';
import type { OutboundDispatchDocumentsDto } from '../types/outboundLoads.types.ts';

vi.mock('../../../shared/auth/partnerSessionContext.ts', () => ({
  usePartnerSession: () => ({
    actorUserId: '10000000-0000-0000-0000-000000000002',
    partnerAccountId: '20000000-0000-0000-0000-000000000002',
    accountType: 'TRANSPORT_PARTNER',
    actorRole: 'PartnerDispatcher',
  }),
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
});
