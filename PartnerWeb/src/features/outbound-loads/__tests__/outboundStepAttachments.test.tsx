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

    expect(screen.getAllByText(arOutbound.editor.quarantinedBadge).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByLabelText(arOutbound.editor.quarantinedBadge)).toBeInTheDocument();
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

  it('displays customDocumentTypeName as primary title, preserves input on failed upload, clears on success, and closes preview if file becomes Quarantined', async () => {
    const i18n = createTestI18n();
    const onUpload = vi
      .fn()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);

    const customDoc = makeAttachment({
      attachmentId: 'att-other-1',
      documentTypeId: 'dt-other',
      customDocumentTypeName: 'تصريح جمركي مؤقت',
      originalFileName: 'permit-raw.pdf',
      scanStatus: 'Clean',
    });
    const pendingDoc = makeAttachment({
      attachmentId: 'att-pending',
      documentTypeId: 'dt-other',
      originalFileName: 'scanning.pdf',
      scanStatus: 'Pending',
    });

    mockedFetchBlob.mockResolvedValue(new Blob(['%PDF-1.4'], { type: 'application/pdf' }));

    const { rerender } = render(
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
              isActive: true,
              sortOrder: 1,
            },
          ]}
          attachments={[customDoc, pendingDoc]}
          uploading={false}
          onUpload={onUpload}
          onDelete={vi.fn()}
        />
      </I18nextProvider>,
    );

    // Primary functional title + secondary raw filename
    expect(screen.getByText('تصريح جمركي مؤقت')).toBeInTheDocument();
    expect(screen.getByText('permit-raw.pdf')).toBeInTheDocument();
    // Pending aria-label & badge
    expect(screen.getByLabelText(arOutbound.editor.pendingScanBadge)).toBeInTheDocument();
    expect(screen.getAllByText(arOutbound.editor.pendingScanBadge).length).toBeGreaterThanOrEqual(1);

    // Failed upload MUST keep customDocName intact for retry
    const customInput = screen.getByLabelText(arOutbound.editor.customDocTypeName) as HTMLInputElement;
    fireEvent.change(customInput, { target: { value: 'شهادة منشأ خاصة' } });
    const fileInput = screen.getByLabelText(arOutbound.editor.uploadDoc) as HTMLInputElement;
    fireEvent.change(fileInput, {
      target: { files: [new File(['%PDF-fail'], 'fail.pdf', { type: 'application/pdf' })] },
    });
    await waitFor(() => expect(onUpload).toHaveBeenCalledTimes(1));
    expect(customInput.value).toBe('شهادة منشأ خاصة');

    // Successful upload clears customDocName
    fireEvent.change(fileInput, {
      target: { files: [new File(['%PDF-ok'], 'ok.pdf', { type: 'application/pdf' })] },
    });
    await waitFor(() => expect(onUpload).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(customInput.value).toBe(''));

    // Open preview for clean doc, then flip it to Quarantined -> modal MUST close
    fireEvent.click(screen.getByRole('button', { name: arOutbound.editor.previewFile }));
    await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());

    rerender(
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
              isActive: true,
              sortOrder: 1,
            },
          ]}
          attachments={[{ ...customDoc, scanStatus: 'Quarantined' }, pendingDoc]}
          uploading={false}
          onUpload={onUpload}
          onDelete={vi.fn()}
        />
      </I18nextProvider>,
    );

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
