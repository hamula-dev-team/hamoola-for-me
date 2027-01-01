import { type Dispatch, type SetStateAction, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { fetchShipperBlob, ShipperApiError } from '../../../shared/api/httpClient.ts';
import type { ShipperProfileType } from '../../../shared/auth/shipperSessionContext.ts';
import type { ToastTone } from '../../../shared/hooks/useToastNotifications.ts';
import { shipperLoadsApi } from '../api/shipperLoadsApi.ts';
import type { LoadAttachmentDto, LoadDetailDto } from '../types/loads.types.ts';

export interface UseDraftAttachmentsParams {
  actorUserId: string;
  ownerAccountId: string;
  profileType: ShipperProfileType;
  officialDetail: LoadDetailDto | null;
  setOfficialDetail: Dispatch<SetStateAction<LoadDetailDto | null>>;
  setAttachments: Dispatch<SetStateAction<LoadAttachmentDto[]>>;
  onError: (message: string, field?: string | null) => void;
  clearError: () => void;
  pushToast: (tone: ToastTone, message: string) => void;
  ensureSavedOfficial: () => Promise<LoadDetailDto | null>;
}

export function useDraftAttachments({
  actorUserId,
  ownerAccountId,
  profileType,
  officialDetail,
  setOfficialDetail,
  setAttachments,
  onError,
  clearError,
  pushToast,
  ensureSavedOfficial,
}: UseDraftAttachmentsParams) {
  const { t } = useTranslation(['loads', 'common']);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);

  const syncConcurrencyFromResponse = (
    targetLoadId: string,
    rowVersion: string | null | undefined,
    draftVersion: number | null | undefined,
  ) => {
    if (!rowVersion) return;
    setOfficialDetail((prev) => {
      if (!prev || prev.loadId !== targetLoadId) return prev;
      return {
        ...prev,
        rowVersion,
        draftVersion: draftVersion ?? prev.draftVersion,
      };
    });
  };

  const handleUploadAttachment = async (
    category: 'CargoPhoto' | 'SupportingDocument',
    file: File,
    documentTypeId?: string | null,
    customDocumentTypeName?: string | null,
  ): Promise<boolean> => {
    clearError();
    const actor = { actorUserId, ownerAccountId, profileType };
    const target = officialDetail ?? (await ensureSavedOfficial());
    if (!target) return false;

    setUploadingAttachment(true);
    try {
      const formData = new FormData();
      formData.append('attachmentCategory', category);
      if (documentTypeId) formData.append('documentTypeId', documentTypeId);
      if (customDocumentTypeName) {
        formData.append('customDocumentTypeName', customDocumentTypeName);
      }
      formData.append('file', file);

      const uploaded = await shipperLoadsApi.uploadAttachment(
        target.loadId,
        formData,
        actor,
      );
      setAttachments((prev) => [...prev, uploaded]);
      syncConcurrencyFromResponse(
        target.loadId,
        uploaded.loadRowVersion,
        uploaded.loadDraftVersion,
      );
      pushToast('success', t('loads:editor.toasts.uploadedAttachment'));
      return true;
    } catch (err) {
      const msg =
        err instanceof ShipperApiError
          ? err.message || t(`common:errors.${err.kind}`)
          : t('common:errors.serverError');
      onError(msg, 'cargoPhotos');
      return false;
    } finally {
      setUploadingAttachment(false);
    }
  };

  const handleUpdateAttachmentCustomName = async (
    attachmentId: string,
    customDocumentTypeName: string,
  ) => {
    if (!officialDetail) return;
    clearError();
    try {
      const updated = await shipperLoadsApi.updateAttachment(
        officialDetail.loadId,
        attachmentId,
        { customDocumentTypeName },
        { actorUserId, ownerAccountId, profileType },
      );
      setAttachments((prev) =>
        prev.map((a) => (a.attachmentId === attachmentId ? updated : a)),
      );
      syncConcurrencyFromResponse(
        officialDetail.loadId,
        updated.loadRowVersion,
        updated.loadDraftVersion,
      );
    } catch (err) {
      const msg =
        err instanceof ShipperApiError
          ? err.message || t(`common:errors.${err.kind}`)
          : t('common:errors.serverError');
      onError(msg, null);
    }
  };

  const handleDeleteAttachment = async (attachmentId: string) => {
    if (!officialDetail) return;
    clearError();
    try {
      const deleted = await shipperLoadsApi.deleteAttachment(
        officialDetail.loadId,
        attachmentId,
        { actorUserId, ownerAccountId, profileType },
      );
      setAttachments((prev) =>
        prev.filter((a) => a.attachmentId !== attachmentId),
      );
      syncConcurrencyFromResponse(
        officialDetail.loadId,
        deleted.loadRowVersion,
        deleted.loadDraftVersion,
      );
      pushToast('success', t('loads:editor.toasts.deletedAttachment'));
    } catch (err) {
      const msg =
        err instanceof ShipperApiError
          ? err.message || t(`common:errors.${err.kind}`)
          : t('common:errors.serverError');
      onError(msg, null);
    }
  };

  const handlePreviewAttachment = async (attachment: LoadAttachmentDto) => {
    try {
      const blob = await fetchShipperBlob(attachment.contentUrl, {
        actorUserId,
        ownerAccountId,
        profileType,
      });
      const objUrl = URL.createObjectURL(blob);
      window.open(objUrl, '_blank', 'noopener,noreferrer');
      window.setTimeout(() => URL.revokeObjectURL(objUrl), 60_000);
    } catch (err) {
      const msg =
        err instanceof ShipperApiError
          ? err.message || t(`common:errors.${err.kind}`)
          : t('common:errors.serverError');
      onError(msg, null);
    }
  };

  return {
    uploadingAttachment,
    handleUploadAttachment,
    handleUpdateAttachmentCustomName,
    handleDeleteAttachment,
    handlePreviewAttachment,
  };
}
