import type { ApiResponse, TokenPairResponse } from './types'
import { translate } from '../i18n'

const TOKEN_KEY = 'hamoola_office_access_token'
const REFRESH_TOKEN_KEY = 'hamoola_office_refresh_token'

export class ApiClientError extends Error {
  code: string
  status: number
  errors: string[]

  constructor(message: string, code: string = 'ApiError', status: number = 400, errors: string[] = []) {
    super(message)
    this.name = 'ApiClientError'
    this.code = code
    this.status = status
    this.errors = errors
  }
}

let isRefreshing = false
let refreshSubscribers: ((token: string) => void)[] = []

function onRefreshed(token: string) {
  refreshSubscribers.forEach((callback) => callback(token))
  refreshSubscribers = []
}

function addRefreshSubscriber(callback: (token: string) => void) {
  refreshSubscribers.push(callback)
}

const DEVICE_ID_KEY = 'hamoola_office_device_id'
const DEVICE_SECRET_TOKEN_KEY = 'hamoola_office_device_secret_token'
const DEVICE_NAME_KEY = 'hamoola_office_device_name'

export const deviceStorage = {
  getDeviceId: (): string => {
    let id = localStorage.getItem(DEVICE_ID_KEY)
    if (!id) {
      id = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : 'web-' + Math.random().toString(36).substring(2) + Date.now().toString(36)
      localStorage.setItem(DEVICE_ID_KEY, id)
    }
    return id
  },
  getDeviceSecretToken: (): string | null => localStorage.getItem(DEVICE_SECRET_TOKEN_KEY),
  setDeviceSecretToken: (token: string) => localStorage.setItem(DEVICE_SECRET_TOKEN_KEY, token),
  clearDeviceSecretToken: () => localStorage.removeItem(DEVICE_SECRET_TOKEN_KEY),
  getDeviceName: (): string => localStorage.getItem(DEVICE_NAME_KEY) || translate('common.api.defaultDeviceName'),
  /** Browser Fetch Headers only permit ISO-8859-1 bytes; keep X-Device-Name header ASCII-safe so X-Device-Platform & X-Device-Token never fail. */
  getHttpSafeDeviceName: (): string => {
    const raw = localStorage.getItem(DEVICE_NAME_KEY)
    if (raw && /^[\x20-\x7E]+$/.test(raw)) return raw
    return translate('common.api.httpDeviceName')
  },
}

export const tokenStorage = {
  getAccessToken: (): string | null => localStorage.getItem(TOKEN_KEY),
  getRefreshToken: (): string | null => localStorage.getItem(REFRESH_TOKEN_KEY),
  setTokens: (accessToken: string, refreshToken: string) => {
    localStorage.setItem(TOKEN_KEY, accessToken)
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
  },
  clearTokens: () => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(REFRESH_TOKEN_KEY)
  },
}

interface RequestOptions extends RequestInit {
  registrationToken?: string
  skipAuth?: boolean
}

async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { registrationToken, skipAuth, headers: customHeaders, ...rest } = options

  const headers = new Headers(customHeaders)
  if (!headers.has('Content-Type') && !(rest.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }

  if (registrationToken) {
    headers.set('X-Registration-Access-Token', registrationToken)
  } else if (!skipAuth) {
    const token = tokenStorage.getAccessToken()
    if (token) {
      headers.set('Authorization', `Bearer ${token}`)
    }
  }

  try {
    headers.set('X-Device-Id', deviceStorage.getDeviceId())
    headers.set('X-Device-Name', deviceStorage.getHttpSafeDeviceName())
    headers.set('X-Device-Platform', 'Web')
    const devToken = deviceStorage.getDeviceSecretToken()
    if (devToken) {
      headers.set('X-Device-Token', devToken)
    }
  } catch {
    // Ignore in non-browser environments
  }

  let response: Response
  try {
    response = await fetch(endpoint, {
      ...rest,
      headers,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : translate('common.api.networkError')
    throw new ApiClientError(msg, 'NetworkError', 0)
  }

  // Handle 401 Unauthorized for eviction and token refresh
  if (response.status === 401 && !skipAuth && !registrationToken) {
    let evictionData: any = null
    try {
      const cloned = response.clone()
      evictionData = await cloned.json()
    } catch (_) {}

    const errCode = evictionData?.data?.errorCode || evictionData?.errors?.[0]
    if (
      errCode === 'SESSION_TERMINATED_BY_NEW_LOGIN' ||
      errCode === 'SESSION_REVOKED_BY_ADMIN' ||
      errCode === 'SESSION_EXPIRED'
    ) {
      tokenStorage.clearTokens()
      window.dispatchEvent(
        new CustomEvent('hamoola:session:evicted', {
          detail: {
            errorCode: errCode,
            reason: evictionData?.data?.reason || errCode,
            message: evictionData?.message || translate('common.api.sessionEnded'),
            replacementDeviceName: evictionData?.data?.replacementDeviceName,
            replacedAtUtc: evictionData?.data?.replacedAtUtc,
          },
        })
      )
      throw new ApiClientError(evictionData?.message || translate('common.api.sessionExpiredShort'), errCode, 401)
    }

    if (tokenStorage.getRefreshToken()) {
      if (!isRefreshing) {
        isRefreshing = true
        try {
          const refreshToken = tokenStorage.getRefreshToken()
          const refreshRes = await fetch('/api/identity/auth/refresh', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ refreshToken }),
          })

          if (!refreshRes.ok) {
            let refreshJson: any = null
            try {
              refreshJson = await refreshRes.json()
            } catch (_) {}

            const refreshErrCode = refreshJson?.data?.errorCode || refreshJson?.errors?.[0]
            if (
              refreshErrCode === 'SESSION_TERMINATED_BY_NEW_LOGIN' ||
              refreshErrCode === 'SESSION_REVOKED_BY_ADMIN' ||
              refreshErrCode === 'SESSION_EXPIRED'
            ) {
              tokenStorage.clearTokens()
              window.dispatchEvent(
                new CustomEvent('hamoola:session:evicted', {
                  detail: {
                    errorCode: refreshErrCode,
                    reason: refreshJson?.data?.reason || refreshErrCode,
                    message: refreshJson?.message || translate('common.api.sessionEnded'),
                    replacementDeviceName: refreshJson?.data?.replacementDeviceName,
                    replacedAtUtc: refreshJson?.data?.replacedAtUtc,
                  },
                })
              )
              throw new ApiClientError(refreshJson?.message || translate('common.api.sessionEnded'), refreshErrCode, 401)
            }

            tokenStorage.clearTokens()
            window.dispatchEvent(new CustomEvent('hamoola:auth:logout'))
            throw new ApiClientError(translate('common.api.sessionExpired'), 'SessionExpired', 401)
          }

          const refreshData: ApiResponse<TokenPairResponse> = await refreshRes.json()
          if (refreshData.succeeded && refreshData.data) {
            tokenStorage.setTokens(refreshData.data.accessToken, refreshData.data.refreshToken)
            onRefreshed(refreshData.data.accessToken)
          } else {
            tokenStorage.clearTokens()
            window.dispatchEvent(new CustomEvent('hamoola:auth:logout'))
            throw new ApiClientError(translate('common.api.refreshFailed'), 'RefreshFailed', 401)
          }
        } catch (refreshErr) {
          tokenStorage.clearTokens()
          throw refreshErr
        } finally {
          isRefreshing = false
        }
      }

      // Wait for the new token
      const newToken = await new Promise<string>((resolve) => {
        addRefreshSubscriber((token) => resolve(token))
      })

      // Retry original request with the new token
      headers.set('Authorization', `Bearer ${newToken}`)
      response = await fetch(endpoint, {
        ...rest,
        headers,
      })
    }
  }

  if (response.status === 204) {
    return {} as T
  }

  const contentType = response.headers.get('content-type')
  if (contentType && contentType.includes('application/json')) {
    const data = await response.json()
    if (!response.ok) {
      const message = data.message || data.error || data.title || translate('common.api.unexpectedError')
      const code = data.code || `HTTP_${response.status}`
      const errors = Array.isArray(data.errors) ? data.errors : []
      throw new ApiClientError(message, code, response.status, errors)
    }
    return data
  }

  if (!response.ok) {
    const text = await response.text()
    throw new ApiClientError(
      text || translate('common.api.httpError', { status: response.status }),
      `HTTP_${response.status}`,
      response.status
    )
  }

  return response as unknown as T
}

export const apiClient = {
  get: <T>(endpoint: string, options?: RequestOptions) =>
    request<T>(endpoint, { ...options, method: 'GET' }),

  post: <T>(endpoint: string, body?: unknown, options?: RequestOptions) =>
    request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    }),

  put: <T>(endpoint: string, body?: unknown, options?: RequestOptions) =>
    request<T>(endpoint, {
      ...options,
      method: 'PUT',
      body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    }),

  delete: <T>(endpoint: string, options?: RequestOptions) =>
    request<T>(endpoint, { ...options, method: 'DELETE' }),

  uploadFile: <T>(endpoint: string, file: File, options?: RequestOptions) => {
    const formData = new FormData()
    formData.append('file', file)
    return request<T>(endpoint, {
      ...options,
      method: 'POST',
      body: formData,
    })
  },
}
