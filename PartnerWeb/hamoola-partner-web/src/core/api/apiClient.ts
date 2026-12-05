import {
  createWebApiClient,
  ApiClientError,
  SHARED_WEB_STORAGE_PREFIX,
  type ApiRequestOptions,
} from '@hamoola/web-core'
import { translate } from '../i18n'

export { ApiClientError }

const clientBundle = createWebApiClient({
  storagePrefix: SHARED_WEB_STORAGE_PREFIX,
  defaultDeviceName: translate('common.api.defaultDeviceName'),
  httpDeviceName: 'Hamoola Partner Web',
  clientChannel: 'WebPortal',
  messages: {
    networkError: translate('common.api.networkError'),
    sessionEnded: translate('common.api.sessionEnded'),
    sessionExpiredShort: translate('common.api.sessionExpiredShort'),
    unexpectedError: translate('common.api.unexpectedError'),
    requestFailed: translate('common.api.unexpectedError'),
    serverError: translate('common.api.httpError'),
  },
})

export const storagePrefix = clientBundle.storagePrefix
export const deviceStorage = clientBundle.deviceStorage
export const tokenStorage = clientBundle.tokenStorage

export const apiClient = {
  ...clientBundle.apiClient,
  uploadFile: <T>(endpoint: string, file: File, options?: ApiRequestOptions) => {
    const formData = new FormData()
    formData.append('file', file)
    return clientBundle.apiClient.upload<T>(endpoint, formData, options)
  },
}
