import {
  createWebApiClient,
  ApiClientError,
  SHARED_WEB_STORAGE_PREFIX,
  type ApiRequestOptions,
} from '@hamoola/web-core'

export { ApiClientError }

const clientBundle = createWebApiClient({
  storagePrefix: SHARED_WEB_STORAGE_PREFIX,
  defaultDeviceName: 'منصة حمولة (الويب)',
  httpDeviceName: 'Hamoola Main Web',
  clientChannel: 'WebPortal',
  messages: {
    networkError: 'تعذر الاتصال بالخادم، تحقق من الاتصال بالشبكة.',
    sessionEnded: 'تم تسجيل الخروج من هذا الجهاز.',
    sessionExpiredShort: 'انتهت صلاحية الجلسة.',
    unexpectedError: 'حدث خطأ غير متوقع، حاول مرة أخرى.',
    requestFailed: 'تعذر إتمام الطلب.',
    serverError: 'تعذر تنفيذ الطلب ({status}).',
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
