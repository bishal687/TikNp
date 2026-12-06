// Empty base â†’ same-origin requests, proxied to the backend by nginx in Docker.
const API_BASE_URL = (import.meta as any).env.VITE_API_BASE_URL ?? ''

export interface ApiError {
  message: string
  statusCode: number
  error?: string
}

class ApiClient {
  private baseUrl: string

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

  private getToken(): string | null {
    if (typeof localStorage === 'undefined') return null
    return localStorage.getItem('AVYRA_access_token')
  }

  private async request<T>(
    path: string,
    options: RequestInit = {}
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

    const response = await fetch(url, {
      ...options,
      credentials: 'include',
      headers,
    })

    if (!response.ok) {
      const errorBody: ApiError = await response.json().catch(() => ({
        message: `Request failed with status ${response.status}`,
        statusCode: response.status,
      }))
      const err: ApiError & { status?: number } = {
        message: errorBody.message || 'Request failed',
        statusCode: errorBody.statusCode ?? response.status,
        error: errorBody.error,
      }
      err.status = response.status

      // Dispatch global event for 401 Unauthorized
      if (response.status === 401 && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('AVYRA:unauthorized', { detail: err }))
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

  setToken(token: string | null) {
    if (typeof localStorage === 'undefined') return
    if (token) {
      localStorage.setItem('AVYRA_access_token', token)
    } else {
      localStorage.removeItem('AVYRA_access_token')
    }
  }
}

export const api = new ApiClient(API_BASE_URL)

