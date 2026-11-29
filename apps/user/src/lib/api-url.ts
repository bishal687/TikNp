const API_BASE_URL = (import.meta as any).env?.VITE_API_BASE_URL ?? 'http://localhost:3001/api/v1'

export function resolveApiRelativeUrl(value: string): string {
  if (!value || /^(?:https?:|data:|blob:)/i.test(value)) return value
  try {
    const base = /^https?:\/\//.test(API_BASE_URL)
      ? API_BASE_URL
      : new URL(API_BASE_URL, globalThis.location?.origin ?? 'http://localhost:3001').href
    return new URL(value, base).href
  } catch {
    return value
  }
}
