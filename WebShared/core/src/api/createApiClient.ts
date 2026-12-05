import type {
  ApiResponse,
  SessionEvictionDetails,
  TokenPairResponse,
  WebClientChannel,
} from '../types/common'

export class ApiClientError extends Error {
  code: string
  status: number
  errors: string[]

  constructor(
    message: string,
    code: string = 'ApiError',
    status: number = 400,
    errors: string[] = []
  ) {
    super(message)
    this.name = 'ApiClientError'
    this.code = code
    this.status = status
    this.errors = errors
  }
}

export interface ApiClientConfig {
  storagePrefix: string
  defaultDeviceName: string
  httpDeviceName: string
  clientChannel?: WebClientChannel
  refreshEndpoint?: string
  messages?: {
    networkError?: string
    sessionEnded?: string
    sessionExpiredShort?: string
    unexpectedError?: string
    requestFailed?: string
    serverError?: string
  }
}

export interface ApiRequestOptions extends RequestInit {
  registrationToken?: string
  skipAuth?: boolean
}

const EVICTION_CODES = new Set([
  'SESSION_TERMINATED_BY_NEW_LOGIN',
  'SESSION_REVOKED_BY_ADMIN',
  'SESSION_EXPIRED',
])

export function createWebApiClient(config: ApiClientConfig) {
  const prefix = config.storagePrefix
  const refreshEndpoint = config.refreshEndpoint ?? '/api/identity/auth/refresh'
  const msgs = {
    networkError: config.messages?.networkError ?? 'تعذر الاتصال بالخادم، تحقق من الشبكة.',
    sessionEnded: config.messages?.sessionEnded ?? 'تم إنهاء الجلسة الحالية.',
    sessionExpiredShort: config.messages?.sessionExpiredShort ?? 'انتهت الجلسة.',
    unexpectedError: config.messages?.unexpectedError ?? 'حدث خطأ غير متوقع في الاستجابة.',
    requestFailed: config.messages?.requestFailed ?? 'تعذر إتمام الطلب.',
    serverError: config.messages?.serverError ?? 'خطأ في الخادم ({status}).',
  }

  const TOKEN_KEY = `${prefix}_access_token`
  const REFRESH_TOKEN_KEY = `${prefix}_refresh_token`
  const DEVICE_ID_KEY = `${prefix}_device_id`
  const DEVICE_SECRET_TOKEN_KEY = `${prefix}_device_secret_token`
  const DEVICE_NAME_KEY = `${prefix}_device_name`

  let inFlightRefreshPromise: Promise<string | null> | null = null

  const deviceStorage = {
    getDeviceId: (): string => {
      let id = localStorage.getItem(DEVICE_ID_KEY)
      if (!id) {
        id =
          typeof crypto !== 'undefined' && crypto.randomUUID
            ? crypto.randomUUID()
            : `web-${Math.random().toString(36).substring(2)}${Date.now().toString(36)}`
        localStorage.setItem(DEVICE_ID_KEY, id)
      }
      return id
    },
    getDeviceSecretToken: (): string | null => localStorage.getItem(DEVICE_SECRET_TOKEN_KEY),
    setDeviceSecretToken: (token: string) => localStorage.setItem(DEVICE_SECRET_TOKEN_KEY, token),
    clearDeviceSecretToken: () => localStorage.removeItem(DEVICE_SECRET_TOKEN_KEY),
    getDeviceName: (): string => localStorage.getItem(DEVICE_NAME_KEY) || config.defaultDeviceName,
    getHttpSafeDeviceName: (): string => {
      const raw = localStorage.getItem(DEVICE_NAME_KEY)
      if (raw && /^[\x20-\x7E]+$/.test(raw)) return raw
      return config.httpDeviceName
    },
  }

  const tokenStorage = {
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

  const dispatchEviction = (payload: {
    errorCode: string
    reason?: string
    message?: string
    replacementDeviceName?: string
    replacedAtUtc?: string
  }) => {
    tokenStorage.clearTokens()
    const detail: SessionEvictionDetails = {
      errorCode: payload.errorCode,
      reason: payload.reason || payload.errorCode,
      message: payload.message || msgs.sessionEnded,
      replacementDeviceName: payload.replacementDeviceName,
      replacedAtUtc: payload.replacedAtUtc,
    }
    window.dispatchEvent(new CustomEvent('hamoola:session:evicted', { detail }))
  }

  async function performSingleFlightRefresh(): Promise<string | null> {
    const refreshToken = tokenStorage.getRefreshToken()
    if (!refreshToken) {
      return null
    }
    if (inFlightRefreshPromise) {
      return inFlightRefreshPromise
    }

    inFlightRefreshPromise = (async () => {
      try {
        const refreshHeaders: Record<string, string> = {
          'Content-Type': 'application/json',
          'X-Device-Id': deviceStorage.getDeviceId(),
          'X-Device-Name': deviceStorage.getHttpSafeDeviceName(),
          'X-Device-Platform': 'Web',
        }
        if (config.clientChannel) {
          refreshHeaders['X-Hamoola-Client-Channel'] = config.clientChannel
        }
        const devSecret = deviceStorage.getDeviceSecretToken()
        if (devSecret) {
          refreshHeaders['X-Device-Token'] = devSecret
        }

        const refreshRes = await fetch(refreshEndpoint, {
          method: 'POST',
          headers: refreshHeaders,
          body: JSON.stringify({ refreshToken }),
        })

        if (refreshRes.ok) {
          const refreshData = (await refreshRes.json()) as ApiResponse<TokenPairResponse>
          if (refreshData.succeeded && refreshData.data?.accessToken) {
            tokenStorage.setTokens(refreshData.data.accessToken, refreshData.data.refreshToken)
            return refreshData.data.accessToken
          }
          tokenStorage.clearTokens()
          window.dispatchEvent(new CustomEvent('hamoola:auth:logout'))
          return null
        }

        let refreshErrData: {
          message?: string
          errors?: string[]
          data?: { errorCode?: string; reason?: string; replacementDeviceName?: string; replacedAtUtc?: string }
        } | null = null
        try {
          refreshErrData = await refreshRes.json()
        } catch {
          refreshErrData = null
        }
        const rErrCode = refreshErrData?.data?.errorCode || refreshErrData?.errors?.[0]
        if (rErrCode && EVICTION_CODES.has(rErrCode)) {
          dispatchEviction({
            errorCode: rErrCode,
            reason: refreshErrData?.data?.reason,
            message: refreshErrData?.message,
            replacementDeviceName: refreshErrData?.data?.replacementDeviceName,
            replacedAtUtc: refreshErrData?.data?.replacedAtUtc,
          })
        } else {
          tokenStorage.clearTokens()
          window.dispatchEvent(new CustomEvent('hamoola:auth:logout'))
        }
        return null
      } catch {
        return null
      } finally {
        inFlightRefreshPromise = null
      }
    })()

    return inFlightRefreshPromise
  }

  async function request<T>(endpoint: string, options: ApiRequestOptions = {}): Promise<T> {
    const { registrationToken, skipAuth, headers: customHeaders, ...rest } = options
    const headers = new Headers(customHeaders)
    if (!headers.has('Content-Type') && !(rest.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json')
    }

    if (config.clientChannel && !headers.has('X-Hamoola-Client-Channel')) {
      headers.set('X-Hamoola-Client-Channel', config.clientChannel)
    }

    if (registrationToken) {
      headers.set('X-Registration-Access-Token', registrationToken)
    } else if (!skipAuth) {
      const token = tokenStorage.getAccessToken()
      if (token) headers.set('Authorization', `Bearer ${token}`)
    }

    try {
      headers.set('X-Device-Id', deviceStorage.getDeviceId())
      headers.set('X-Device-Name', deviceStorage.getHttpSafeDeviceName())
      headers.set('X-Device-Platform', 'Web')
      const devToken = deviceStorage.getDeviceSecretToken()
      if (devToken) headers.set('X-Device-Token', devToken)
    } catch {
      // Ignore in SSR/non-DOM tests
    }

    let response: Response
    try {
      response = await fetch(endpoint, { ...rest, headers })
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : msgs.networkError
      throw new ApiClientError(msg, 'NetworkError', 0)
    }

    if (response.status === 401 && !skipAuth && !registrationToken && Boolean(tokenStorage.getAccessToken())) {
      let evictionData: {
        message?: string
        errors?: string[]
        data?: { errorCode?: string; reason?: string; replacementDeviceName?: string; replacedAtUtc?: string }
      } | null = null
      try {
        evictionData = await response.clone().json()
      } catch {
        evictionData = null
      }

      const errCode = evictionData?.data?.errorCode || evictionData?.errors?.[0]
      if (errCode && EVICTION_CODES.has(errCode)) {
        dispatchEviction({
          errorCode: errCode,
          reason: evictionData?.data?.reason,
          message: evictionData?.message,
          replacementDeviceName: evictionData?.data?.replacementDeviceName,
          replacedAtUtc: evictionData?.data?.replacedAtUtc,
        })
        throw new ApiClientError(evictionData?.message || msgs.sessionExpiredShort, errCode, 401)
      }

      if (tokenStorage.getRefreshToken()) {
        const newAccessToken = await performSingleFlightRefresh()
        if (newAccessToken) {
          headers.set('Authorization', `Bearer ${newAccessToken}`)
          response = await fetch(endpoint, { ...rest, headers })
        }
      }
    }

    return handleResponse<T>(response)
  }

  async function handleResponse<T>(response: Response): Promise<T> {
    if (response.status === 204) return {} as T
    const contentType = response.headers.get('content-type') || ''
    if (contentType.includes('application/json')) {
      const json = await response.json().catch(() => null)
      if (!json) {
        throw new ApiClientError(msgs.unexpectedError, 'ParseError', response.status)
      }
      if (!response.ok) {
        const errorCode = json.code || json.errors?.[0] || `Http${response.status}`
        const message = json.message || json.title || msgs.requestFailed
        throw new ApiClientError(message, errorCode, response.status, json.errors || [])
      }
      return json as T
    }
    if (!response.ok) {
      throw new ApiClientError(
        msgs.serverError.replace('{status}', String(response.status)),
        `Http${response.status}`,
        response.status
      )
    }
    return response as unknown as T
  }

  return {
    storagePrefix: prefix,
    accessTokenStorageKey: TOKEN_KEY,
    refreshTokenStorageKey: REFRESH_TOKEN_KEY,
    deviceStorage,
    tokenStorage,
    apiClient: {
      get: <T>(url: string, options?: ApiRequestOptions) =>
        request<T>(url, { ...options, method: 'GET' }),
      post: <T>(url: string, body?: unknown, options?: ApiRequestOptions) =>
        request<T>(url, {
          ...options,
          method: 'POST',
          body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
        }),
      put: <T>(url: string, body?: unknown, options?: ApiRequestOptions) =>
        request<T>(url, {
          ...options,
          method: 'PUT',
          body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
        }),
      delete: <T>(url: string, options?: ApiRequestOptions) =>
        request<T>(url, { ...options, method: 'DELETE' }),
      upload: <T>(url: string, formData: FormData, options?: ApiRequestOptions) =>
        request<T>(url, { ...options, method: 'POST', body: formData }),
      fetchRaw: async (url: string, options: ApiRequestOptions = {}): Promise<Response> => {
        const { registrationToken, skipAuth, headers: customHeaders, ...rest } = options
        const headers = new Headers(customHeaders)
        if (config.clientChannel && !headers.has('X-Hamoola-Client-Channel')) {
          headers.set('X-Hamoola-Client-Channel', config.clientChannel)
        }
        if (registrationToken) {
          headers.set('X-Registration-Access-Token', registrationToken)
        } else if (!skipAuth) {
          const token = tokenStorage.getAccessToken()
          if (token) headers.set('Authorization', `Bearer ${token}`)
        }
        try {
          headers.set('X-Device-Id', deviceStorage.getDeviceId())
          headers.set('X-Device-Name', deviceStorage.getHttpSafeDeviceName())
          headers.set('X-Device-Platform', 'Web')
          const devToken = deviceStorage.getDeviceSecretToken()
          if (devToken) headers.set('X-Device-Token', devToken)
        } catch {
          // Ignore in non-DOM tests
        }
        return fetch(url, { ...rest, headers })
      },
      getBlob: async (url: string, options?: ApiRequestOptions) => {
        const res = await request<Response>(url, { ...options, method: 'GET' })
        const blob = await res.blob()
        const contentType = res.headers.get('content-type') || 'application/octet-stream'
        const objectUrl = URL.createObjectURL(blob)
        return { blob, objectUrl, contentType }
      },
      refreshSession: async () => Boolean(await performSingleFlightRefresh()),
    },
  }
}
