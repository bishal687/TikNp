import { TOKEN_KEY, readAuthValue, updateAuthValue } from '../lib/authStorage'

const API_BASE_URL = (import.meta as any).env?.VITE_API_BASE_URL ?? 'http://localhost:3001/api/v1'

export { resolveApiRelativeUrl } from '../lib/api-url'

export interface ApiError {
  message: string
  statusCode: number
  error?: string
  code?: string
  retryAfterSeconds?: number
}

class ApiClient {
  private baseUrl: string
  private refreshPromise: Promise<boolean> | null = null

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

  private getToken(): string | null {
    return readAuthValue(TOKEN_KEY)
  }

  private isAuthPath(path: string): boolean {
    return /^\/?auth\/(login|register|refresh|logout|forgot-password|reset-password|oauth\/)/.test(path)
  }

  private async tryRefresh(): Promise<boolean> {
    if (this.refreshPromise) return this.refreshPromise
    this.refreshPromise = (async () => {
      try {
        const res = await fetch(`${this.baseUrl}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        })
        if (!res.ok) return false
        const json: any = await res.json().catch(() => null)
        const accessToken = json?.data?.access_token
        if (typeof accessToken === 'string' && accessToken) {
          this.setToken(accessToken)
          return true
        }
        return false
      } catch {
        return false
      } finally {
        this.refreshPromise = null
      }
    })()
    return this.refreshPromise
  }

  private async request<T>(
    path: string,
    options: RequestInit & { timeout?: number; _retry?: boolean } = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`
    const token = this.getToken()

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...options.headers as Record<string, string>,
    }

    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }

    const controller = new AbortController()
    const timeoutMs = options.timeout ?? 15000
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

    let response: Response
    try {
      response = await fetch(url, {
        ...options,
        credentials: 'include',
        headers,
        signal: controller.signal,
      })
    } catch (error: any) {
      if (error?.name === 'AbortError') {
        throw { message: 'Request timed out', statusCode: 408, status: 408 } as ApiError & { status?: number }
      }
      throw { message: error?.message || 'Network request failed', statusCode: 0, status: 0 } as ApiError & { status?: number }
    } finally {
      clearTimeout(timeoutId)
    }

    if (response.status === 401 && !options._retry && !this.isAuthPath(path) && token) {
      const refreshed = await this.tryRefresh()
      if (refreshed) {
        return this.request<T>(path, { ...options, _retry: true })
      }
      const err401: ApiError & { status?: number } = {
        message: 'Authentication required',
        statusCode: 401,
        status: 401,
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('tiknp:unauthorized', { detail: err401 }))
      }
      throw err401
    }

    if (!response.ok) {
      const errorBody: ApiError = await response.json().catch(() => ({
        message: `Request failed with status ${response.status}`,
        statusCode: response.status,
      }))
      const err: ApiError & { status?: number } = {
        message: errorBody.message || 'Request failed',
        statusCode: errorBody.statusCode ?? response.status,
        error: errorBody.error,
        code: errorBody.code,
        retryAfterSeconds: errorBody.retryAfterSeconds,
      }
      err.status = response.status

      // Dispatch global event for 401 Unauthorized (no retry path)
      if (response.status === 401 && typeof window !== 'undefined' && (options._retry || this.isAuthPath(path) || !token)) {
        window.dispatchEvent(new CustomEvent('tiknp:unauthorized', { detail: err }))
      }

      throw err
    }

    if (response.status === 204) {
      return undefined as unknown as T
    }

    return response.json()
  }

  get<T>(path: string, options?: RequestInit) {
    return this.request<T>(path, { ...options, method: 'GET' })
  }

  post<T>(path: string, body?: unknown, options?: RequestInit) {
    return this.request<T>(path, {
      ...options,
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    })
  }

  delete<T>(path: string, options?: RequestInit) {
    return this.request<T>(path, { ...options, method: 'DELETE' })
  }

  patch<T>(path: string, body?: unknown, options?: RequestInit) {
    return this.request<T>(path, { ...options, method: 'PATCH', body: body ? JSON.stringify(body) : undefined })
  }

  put<T>(path: string, body?: unknown, options?: RequestInit) {
    return this.request<T>(path, { ...options, method: 'PUT', body: body ? JSON.stringify(body) : undefined })
  }

  /** Updates the token in whichever store holds the session (see lib/authStorage). */
  setToken(token: string | null) {
    updateAuthValue(TOKEN_KEY, token)
  }
}

export const api = new ApiClient(API_BASE_URL)
