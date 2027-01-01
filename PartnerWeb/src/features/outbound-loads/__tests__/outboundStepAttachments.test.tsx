import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createInstance } from 'i18next';
import { I18nextProvider, initReactI18next } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import arOutbound from '../../../shared/i18n/locales/ar/outboundLoads.json';
import { fetchOutboundAttachmentBlob } from '../api/outboundLoadsApi.ts';
import { OutboundStepAttachments } from '../components/OutboundStepAttachments.tsx';
import type { OutboundAttachmentDto } from '../types/outboundLoads.types.ts';

vi.mock('../api/outboundLoadsApi.ts', () => ({
  fetchOutboundAttachmentBlob: vi.fn(),
}));

const mockedFetchBlob = vi.mocked(fetchOutboundAttachmentBlob);

function createTestI18n() {
  const i18n = createInstance();
  void i18n.use(initReactI18next).init({
    lng: 'ar',
    fallbackLng: 'ar',
    resources: {
      ar: { outboundLoads: arOutbound },
    },
    interpolation: { escapeValue: false },
  });
  return i18n;
}

const baseActor = {
  actorUserId: 'partner-1',
  partnerAccountId: 'acc-1',
  accountType: 'TransportPartner' as const,
  actorRole: 'PartnerDispatcher' as const,
};

function makeAttachment(overrides: Partial<OutboundAttachmentDto>): OutboundAttachmentDto {
  return {
    attachmentId: 'att-1',
    attachmentCategory: 'SupportingDocument',
    documentTypeId: 'dt-1',
    customDocumentTypeName: null,
    originalFileName: 'sample.pdf',
    fileExtension: 'pdf',
    mimeType: 'application/pdf',
    fileSizeBytes: 2048,
    displayOrder: 1,
    uploadStatus: 'Uploaded',
    scanStatus: 'Clean',
    legalHoldActive: false,
    legalHoldReason: null,
    createdAtUtc: new Date().toISOString(),
    contentUrl: '/api/v1/transport-requests/loads/load-1/attachments/att-1/content',
    ...overrides,
  };
}

describe('OutboundStepAttachments', () => {
  afterEach(() => {
    cleanup();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    if (!URL.createObjectURL) {
      URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    }
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    }
  });

  it('shows quarantine badge and hides preview for quarantined files, and hides delete for legal-hold files', () => {
    const i18n = createTestI18n();
    const quarantinedDoc = makeAttachment({
      attachmentId: 'att-q',
      originalFileName: 'quarantined.pdf',
      scanStatus: 'Quarantined',
    });
    const heldPhoto = makeAttachment({
      attachmentId: 'att-lh',
      attachmentCategory: 'CargoPhoto',
      documentTypeId: null,
      originalFileName: 'evidence.png',
      fileExtension: 'png',
      mimeType: 'image/png',
      scanStatus: 'Clean',
      legalHoldActive: true,
      legalHoldReason: 'Dispute evidence',
    });

    mockedFetchBlob.mockResolvedValue(new Blob(['img'], { type: 'image/png' }));

    render(
      <I18nextProvider i18n={i18n}>
        <OutboundStepAttachments
          lang="ar"
          loadId="load-1"
          actor={baseActor}
          documentTypes={[]}
          attachments={[quarantinedDoc, heldPhoto]}
          uploading={false}
          onUpload={vi.fn()}
          onDelete={vi.fn()}
        />
      </I18nextProvider>,
    );

    expect(screen.getByText(arOutbound.editor.quarantinedBadge)).toBeInTheDocument();
    expect(screen.getByText(arOutbound.editor.previewUnavailable)).toBeInTheDocument();
    expect(screen.getByText(arOutbound.editor.legalHoldBadge)).toBeInTheDocument();
    // Only the quarantined (non-held) file gets a delete button; held photo cannot be deleted.
    const deleteButtons = screen.getAllByRole('button', { name: arOutbound.editor.deleteFile });
    expect(deleteButtons).toHaveLength(1);
    // Only the clean photo gets a preview button; quarantined doc cannot be previewed.
    const previewButtons = screen.getAllByRole('button', { name: arOutbound.editor.previewFile });
    expect(previewButtons).toHaveLength(1);
  });

  it('requires custom document name when OTHER document type is selected and alerts on preview fetch failure', async () => {
    const i18n = createTestI18n();
    const onUpload = vi.fn().mockResolvedValue(undefined);
    const cleanDoc = makeAttachment({
      attachmentId: 'att-clean',
      originalFileName: 'clean-doc.pdf',
      scanStatus: 'Clean',
    });
    mockedFetchBlob.mockRejectedValue(new Error('HTTP 403'));

    render(
      <I18nextProvider i18n={i18n}>
        <OutboundStepAttachments
          lang="ar"
          loadId="load-1"
          actor={baseActor}
          documentTypes={[
            {
              documentTypeId: 'dt-other',
              code: 'OTHER',
              nameAr: 'أخرى',
              nameEn: 'Other',
              requiresCustomDescription: true,
            } as never,
          ]}
          attachments={[cleanDoc]}
          uploading={false}
          onUpload={onUpload}
          onDelete={vi.fn()}
        />
      </I18nextProvider>,
    );

    const customInput = screen.getByLabelText(arOutbound.editor.customDocTypeName);
    expect(customInput).toBeInTheDocument();

    const fileInput = screen.getByLabelText(arOutbound.editor.uploadDoc) as HTMLInputElement;
    const file = new File(['%PDF-1.4'], 'test.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(arOutbound.editor.customDocTypeRequired);
    });
    expect(onUpload).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: arOutbound.editor.previewFile }));
    await waitFor(() => {
      expect(screen.getByText(arOutbound.editor.previewError)).toBeInTheDocument();
    });
  });
});
