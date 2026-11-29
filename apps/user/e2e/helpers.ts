import { readFileSync } from 'fs'
export const creds = JSON.parse(readFileSync('e2e/.test-accounts.json', 'utf8'))
export const LIVE_SESSION = '9852cae0-5283-4a21-bea2-5d7faa998fca'

export async function apiLogin(page: any, who: 'CREATOR' | 'VIEWER') {
  const res = await page.request.post('http://localhost:3001/api/v1/auth/login', {
    data: { identifier: creds[who].email, password: creds[who].password },
  })
  const body = await res.json()
  const token = body?.data?.access_token || body?.data?.accessToken
  if (!token) throw new Error(`login failed for ${who}: ${res.status()}`)
  const user = body?.data?.user || body?.data
  await page.addInitScript(([t, u]: [string, any]) => {
    localStorage.setItem('tiknp_access_token', t)
    if (u) localStorage.setItem('tiknp_user', JSON.stringify(u))
  }, [token, user] as any)
  return token
}
