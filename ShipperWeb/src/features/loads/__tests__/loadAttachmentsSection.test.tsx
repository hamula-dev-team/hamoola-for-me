import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createInstance } from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchShipperBlob } from '../../../shared/api/httpClient.ts';
import arCommon from '../../../shared/i18n/locales/ar/common.json';
import arLoads from '../../../shared/i18n/locales/ar/loads.json';
import type { LoadAttachmentDto } from '../types/loads.types.ts';
import { LoadAttachmentsSection } from '../components/LoadAttachmentsSection.tsx';

vi.mock('../../../shared/api/httpClient.ts', () => ({
  fetchShipperBlob: vi.fn(),
}));

const mockedFetchBlob = vi.mocked(fetchShipperBlob);

vi.mock('../../../shared/auth/shipperSessionContext.ts', () => ({
  useShipperSession: () => ({
    actorUserId: 'user-1',
    ownerAccountId: 'acc-1',
    profileType: 'Commercial',
  }),
}));

function createTestI18n() {
  const i18n = createInstance();
  void i18n.use(initReactI18next).init({
    lng: 'ar',
    fallbackLng: 'ar',
    resources: {
      ar: { loads: arLoads, common: arCommon },
    },
    interpolation: { escapeValue: false },
  });
  return i18n;
}

function makeAttachment(overrides: Partial<LoadAttachmentDto>): LoadAttachmentDto {
  return {
    attachmentId: 'att-1',
    attachmentCategory: 'CargoPhoto',
    documentTypeId: null,
    customDocumentTypeName: null,
    displayOrder: 1,
    originalFileName: 'photo.png',
    mimeType: 'image/png',
    fileExtension: 'png',
    fileSizeBytes: 1024,
    uploadStatus: 'Uploaded',
    scanStatus: 'Clean',
    legalHoldActive: false,
    legalHoldReason: null,
    contentUrl: '/api/v1/transport-requests/loads/load-1/attachments/att-1/content',
    createdAtUtc: new Date().toISOString(),
    ...overrides,
  };
}

describe('LoadAttachmentsSection quarantine & legal-hold guards', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => 'blob:shipper-mock');
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    }
  });

  it('does not render an infinite spinner or clickable thumbnail for Quarantined photos, and hides delete on LegalHold docs', () => {
    const i18n = createTestI18n();
    const quarantinedPhoto = makeAttachment({
      attachmentId: 'att-q',
      originalFileName: 'quarantined.png',
      scanStatus: 'Quarantined',
    });
    const heldDoc = makeAttachment({
      attachmentId: 'att-lh',
      attachmentCategory: 'SupportingDocument',
      documentTypeId: 'dt-1',
      originalFileName: 'held.pdf',
      mimeType: 'application/pdf',
      fileExtension: 'pdf',
      scanStatus: 'Clean',
      legalHoldActive: true,
      legalHoldReason: 'Dispute evidence',
    });

    const { container } = render(
      <I18nextProvider i18n={i18n}>
        <LoadAttachmentsSection
          attachments={[quarantinedPhoto, heldDoc]}
          documentTypes={[
            {
              documentTypeId: 'dt-1',
              code: 'DISPATCH_ORDER',
              nameAr: 'إذن صرف',
              nameEn: 'Dispatch Order',
              requiresCustomDescription: false,
              visibleToIndividualShipper: true,
              isActive: true,
              sortOrder: 1,
            },
          ]}
          lang="ar"
          isEditing
          uploading={false}
          cargoPhotoRequired={false}
          limits={{ maxPhotos: 6, maxDocs: 5, maxPhotoSizeMb: 10, maxDocSizeMb: 10 }}
          onDelete={vi.fn()}
        />
      </I18nextProvider>,
    );

    // No infinite spinner on quarantined photo
    expect(container.querySelector('.animate-spin')).toBeNull();
    // Thumbnail button MUST NOT exist for quarantined photo
    expect(
      screen.queryByRole('button', {
        name: `${arLoads.editor.attachments.previewBtn}: quarantined.png`,
      }),
    ).toBeNull();
    expect(screen.getByText('المعاينة غير متاحة')).toBeTruthy();
    // Quarantine badge rendered
    expect(
      screen.getAllByText(arLoads.editor.attachments.quarantinedBadge).length,
    ).toBeGreaterThanOrEqual(1);
    // LegalHold badge rendered & delete button exists ONLY for non-held quarantined photo
    expect(screen.getByText(arLoads.editor.attachments.legalHoldBadge)).toBeTruthy();
    expect(
      screen.getAllByRole('button', { name: arCommon.actions.delete }),
    ).toHaveLength(1);
  });

  it('filters Quarantined and Pending out of Lightbox navigation, matches aria-label to status, and closes modal if active item flips to Quarantined', async () => {
    const i18n = createTestI18n();
    const clean1 = makeAttachment({
      attachmentId: 'p-clean-1',
      originalFileName: 'clean-1.png',
      contentUrl: '/att/clean-1',
      displayOrder: 1,
      scanStatus: 'Clean',
    });
    const quarantined = makeAttachment({
      attachmentId: 'p-q',
      originalFileName: 'bad.png',
      contentUrl: '/att/bad',
      displayOrder: 2,
      scanStatus: 'Quarantined',
    });
    const pending = makeAttachment({
      attachmentId: 'p-pending',
      originalFileName: 'wait.png',
      contentUrl: '/att/wait',
      displayOrder: 3,
      scanStatus: 'Pending',
    });
    const clean2 = makeAttachment({
      attachmentId: 'p-clean-2',
      originalFileName: 'clean-2.png',
      contentUrl: '/att/clean-2',
      displayOrder: 4,
      scanStatus: 'Clean',
    });
    const docTypes = [
      {
        documentTypeId: 'dt-1',
        code: 'DISPATCH_ORDER',
        nameAr: 'إذن صرف',
        nameEn: 'Dispatch Order',
        requiresCustomDescription: false,
        visibleToIndividualShipper: true,
        isActive: true,
        sortOrder: 1,
      },
    ];

    mockedFetchBlob.mockResolvedValue(new Blob(['img'], { type: 'image/png' }));

    const { rerender } = render(
      <I18nextProvider i18n={i18n}>
        <LoadAttachmentsSection
          attachments={[clean1, quarantined, pending, clean2]}
          documentTypes={docTypes}
          lang="ar"
          isEditing
          uploading={false}
          cargoPhotoRequired={false}
          limits={{ maxPhotos: 6, maxDocs: 5, maxPhotoSizeMb: 10, maxDocSizeMb: 10 }}
          onDelete={vi.fn()}
        />
      </I18nextProvider>,
    );

    // aria-label strictly matches actual status
    expect(screen.getByLabelText(arLoads.editor.attachments.pendingScanBadge)).toBeTruthy();
    expect(screen.getByLabelText(arLoads.editor.attachments.quarantinedBadge)).toBeTruthy();

    // Never fetches blocked blobs
    await waitFor(() => {
      expect(mockedFetchBlob.mock.calls.some((c) => c[0] === '/att/clean-1')).toBe(true);
    });
    expect(mockedFetchBlob.mock.calls.some((c) => c[0] === '/att/bad')).toBe(false);
    expect(mockedFetchBlob.mock.calls.some((c) => c[0] === '/att/wait')).toBe(false);

    // Open clean-1 -> Lightbox shows 1 / 2 (skipping bad & wait)
    fireEvent.click(
      screen.getByRole('button', { name: `${arLoads.editor.attachments.previewBtn}: clean-1.png` }),
    );
    await waitFor(() => expect(screen.getByText('1 / 2')).toBeTruthy());

    // Next button jumps straight to clean-2 (2 / 2)
    fireEvent.click(screen.getByRole('button', { name: arLoads.editor.attachments.nextItem }));
    await waitFor(() => expect(screen.getByText('2 / 2')).toBeTruthy());

    // ArrowLeft returns to clean-1 (1 / 2), ArrowRight advances to clean-2 (2 / 2)
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    await waitFor(() => expect(screen.getByText('1 / 2')).toBeTruthy());
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    await waitFor(() => expect(screen.getByText('2 / 2')).toBeTruthy());

    // Return to clean-1, then flip clean-1 to Quarantined while previewing -> modal MUST close
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    await waitFor(() => expect(screen.getByText('1 / 2')).toBeTruthy());
    const callsBeforeFlip = mockedFetchBlob.mock.calls.length;

    rerender(
      <I18nextProvider i18n={i18n}>
        <LoadAttachmentsSection
          attachments={[{ ...clean1, scanStatus: 'Quarantined' }, quarantined, pending, clean2]}
          documentTypes={docTypes}
          lang="ar"
          isEditing
          uploading={false}
          cargoPhotoRequired={false}
          limits={{ maxPhotos: 6, maxDocs: 5, maxPhotoSizeMb: 10, maxDocSizeMb: 10 }}
          onDelete={vi.fn()}
        />
      </I18nextProvider>,
    );

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    // Must not trigger any extra blob fetch for the newly quarantined file
    expect(
      mockedFetchBlob.mock.calls.slice(callsBeforeFlip).some((c) => c[0] === '/att/clean-1'),
    ).toBe(false);
    expect(mockedFetchBlob.mock.calls.some((c) => c[0] === '/att/bad')).toBe(false);
    expect(mockedFetchBlob.mock.calls.some((c) => c[0] === '/att/wait')).toBe(false);
  });
});
