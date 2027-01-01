import { cleanup, render, screen } from '@testing-library/react';
import { createInstance } from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import arCommon from '../../../shared/i18n/locales/ar/common.json';
import arLoads from '../../../shared/i18n/locales/ar/loads.json';
import type { LoadAttachmentDto } from '../types/loads.types.ts';
import { LoadAttachmentsSection } from '../components/LoadAttachmentsSection.tsx';

vi.mock('../../../shared/api/httpClient.ts', () => ({
  fetchShipperBlob: vi.fn(),
}));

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
});
