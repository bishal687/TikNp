export type RouteChrome = 'standard' | 'immersive' | 'focus' | 'split'

export function routeChromeForPath(pathname: string): RouteChrome {
  const path = pathname.replace(/\/+$/, '') || '/'

  if (/^\/watch\/[^/]+$/.test(path) || (/^\/live\/[^/]+$/.test(path) && path !== '/live/studio')) {
    return 'immersive'
  }

  if (
    path === '/create' ||
    path.startsWith('/upload') ||
    path === '/profile/edit' ||
    path.startsWith('/post/') ||
    /^\/sound\/[^/]+$/.test(path) ||
    path.startsWith('/wallet/payment')
  ) {
    return 'focus'
  }

  if (path === '/inbox' || path.startsWith('/inbox/')) return 'split'
  return 'standard'
}

export function showsMobileNavigation(chrome: RouteChrome): boolean {
  return chrome === 'standard' || chrome === 'split'
}
