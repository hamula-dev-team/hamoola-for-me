import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createInstance } from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchPartnerBlob } from '../../../shared/api/httpClient.ts';
import arCommon from '../../../shared/i18n/locales/ar/common.json';
import arMarketplace from '../../../shared/i18n/locales/ar/marketplace.json';
import { listLoadAttachments } from '../api/marketplaceApi.ts';
import { MarketplaceAttachmentsPanel } from '../components/MarketplaceAttachmentsPanel.tsx';
import type { LoadAttachmentDto } from '../types/marketplace.types.ts';

vi.mock('../../../shared/api/httpClient.ts', () => ({
  fetchPartnerBlob: vi.fn(),
}));

vi.mock('../api/marketplaceApi.ts', () => ({
  listLoadAttachments: vi.fn(),
}));

const mockedList = vi.mocked(listLoadAttachments);
const mockedFetchBlob = vi.mocked(fetchPartnerBlob);

function createTestI18n() {
  const i18n = createInstance();
  void i18n.use(initReactI18next).init({
    lng: 'ar',
    fallbackLng: 'ar',
    resources: {
      ar: { marketplace: arMarketplace, common: arCommon },
    },
    interpolation: { escapeValue: false },
  });
  return i18n;
}

const actor = {
  actorUserId: 'partner-1',
  partnerAccountId: 'acc-1',
  accountType: 'TransportPartner' as const,
  actorRole: 'PartnerDispatcher' as const,
};

function makeAtt(overrides: Partial<LoadAttachmentDto>): LoadAttachmentDto {
  return {
    attachmentId: 'att-1',
    attachmentCategory: 'CargoPhoto',
    documentTypeId: null,
    customDocumentTypeName: null,
    displayOrder: 1,
    originalFileName: 'photo-1.png',
    mimeType: 'image/png',
    fileExtension: 'png',
    fileSizeBytes: 1024,
    uploadStatus: 'Uploaded',
    scanStatus: 'Clean',
    createdAtUtc: new Date().toISOString(),
    contentUrl: '/api/v1/transport-requests/loads/load-1/attachments/att-1/content',
    ...overrides,
  };
}

describe('MarketplaceAttachmentsPanel preview isolation', () => {
  afterEach(() => cleanup());

  beforeEach(() => {
    vi.clearAllMocks();
    if (!URL.createObjectURL) URL.createObjectURL = vi.fn(() => 'blob:partner-mock');
    if (!URL.revokeObjectURL) URL.revokeObjectURL = vi.fn();
  });

  it('skips Quarantined and Pending items during blob fetch and Lightbox Next/ArrowRight navigation', async () => {
    const i18n = createTestI18n();
    const mixed: LoadAttachmentDto[] = [
      makeAtt({ attachmentId: 'p1', originalFileName: 'clean-1.png', contentUrl: '/att/clean-1', scanStatus: 'Clean' }),
      makeAtt({ attachmentId: 'p2', originalFileName: 'bad.png', contentUrl: '/att/bad', scanStatus: 'Quarantined' }),
      makeAtt({ attachmentId: 'p3', originalFileName: 'wait.png', contentUrl: '/att/wait', scanStatus: 'Pending' }),
      makeAtt({ attachmentId: 'p4', originalFileName: 'clean-2.png', contentUrl: '/att/clean-2', scanStatus: 'Clean' }),
      makeAtt({
        attachmentId: 'd1',
        attachmentCategory: 'SupportingDocument',
        customDocumentTypeName: 'تصريح مخصص',
        originalFileName: 'permit.pdf',
        mimeType: 'application/pdf',
        fileExtension: 'pdf',
        contentUrl: '/att/d1',
        scanStatus: 'Clean',
      }),
      makeAtt({
        attachmentId: 'd2',
        attachmentCategory: 'SupportingDocument',
        originalFileName: 'blocked.pdf',
        mimeType: 'application/pdf',
        fileExtension: 'pdf',
        contentUrl: '/att/d2',
        scanStatus: 'Quarantined',
      }),
    ];
    mockedList.mockResolvedValue(mixed);
    mockedFetchBlob.mockResolvedValue(new Blob(['ok'], { type: 'image/png' }));

    render(
      <I18nextProvider i18n={i18n}>
        <MarketplaceAttachmentsPanel loadId="load-1" actor={actor} hasFundedAward />
      </I18nextProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('clean-1.png')).toBeInTheDocument();
    });

    // Status aria-labels match actual scanStatus
    expect(screen.getAllByLabelText(arMarketplace.details.attachments.quarantinedBadge)).toHaveLength(2);
    expect(screen.getAllByLabelText(arMarketplace.details.attachments.pendingScanBadge)).toHaveLength(1);
    // Custom doc title primary + raw filename secondary
    expect(screen.getByText('تصريح مخصص')).toBeInTheDocument();
    expect(screen.getByText('permit.pdf')).toBeInTheDocument();

    // Never fetches blocked blobs
    expect(mockedFetchBlob.mock.calls.some((c) => c[0] === '/att/bad')).toBe(false);
    expect(mockedFetchBlob.mock.calls.some((c) => c[0] === '/att/wait')).toBe(false);
    expect(mockedFetchBlob.mock.calls.some((c) => c[0] === '/att/d2')).toBe(false);

    // Open Clean1 -> shows 1 / 2 (NOT 1 / 4)
    fireEvent.click(
      screen.getByRole('button', { name: `${arMarketplace.details.attachments.previewBtn}: clean-1.png` }),
    );
    await waitFor(() => expect(screen.getByText('1 / 2')).toBeInTheDocument());

    // Click Next button -> lands directly on clean-2.png (2 / 2)
    fireEvent.click(screen.getByRole('button', { name: arMarketplace.details.attachments.nextItem }));
    await waitFor(() => expect(screen.getByText('2 / 2')).toBeInTheDocument());

    // Keyboard ArrowLeft back to 1 / 2, ArrowRight forward to 2 / 2
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    await waitFor(() => expect(screen.getByText('1 / 2')).toBeInTheDocument());
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    await waitFor(() => expect(screen.getByText('2 / 2')).toBeInTheDocument());

    expect(mockedFetchBlob.mock.calls.some((c) => c[0] === '/att/bad')).toBe(false);
    expect(mockedFetchBlob.mock.calls.some((c) => c[0] === '/att/wait')).toBe(false);
  });
});
