import { randomUUID } from 'node:crypto'
import type { Cookies } from '@sveltejs/kit'
import type { Handle, ServerInit } from '@sveltejs/kit/hooks'
import { SOLO_PLAYER } from '#lib/character/enums.ts'
import { lanAccess, remoteMayReach } from '#lib/server/lan-access.ts'
import { isHostRequest, sameOrigin } from '#lib/server/lan.ts'
import { isStoredTheme, THEME_COOKIE } from '#lib/theme/theme.ts'

const TEN_YEARS = 60 * 60 * 24 * 365 * 10
const BROWSER_COOKIE = 'browser'
const BROWSER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

const WAITING_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="refresh" content="5"><meta name="viewport" content="width=device-width, initial-scale=1"><title>The Dungeon Master</title></head><body><main><h1>The Dungeon Master</h1><p>We are waiting for the Host to open a Campaign.</p></main></body></html>`

export const handle: Handle = async ({ event, resolve }) => {
  const { request, url } = event
  const bridge = url.pathname.startsWith('/api/bridge/')
  if (!bridge) {
    const host = request.headers.get('host')
    const isHost = isHostRequest(event.getClientAddress(), host)
    event.locals.isHost = isHost
    if (!isHost && !lanAccess.lan) return new Response('Forbidden', { status: 403 })
    if (!sameSite(request, host, isHost)) return new Response('Forbidden', { status: 403 })
    if (isHost) {
      // Every localhost browser is the Host, the solo Player; it needs no cookie.
      event.locals.browser = SOLO_PLAYER
    } else {
      const campaign = lanAccess.campaign
      if (!campaign) {
        return new Response(WAITING_PAGE, {
          status: 503,
          headers: { 'content-type': 'text/html; charset=utf-8', 'retry-after': '5' }
        })
      }
      if (url.pathname === '/') {
        return new Response(null, { status: 303, headers: { location: `/campaigns/${campaign}` } })
      }
      if (!remoteMayReach(url.pathname, campaign, request.method))
        return new Response('Forbidden', { status: 403 })
      event.locals.browser = remoteBrowserId(event.cookies)
    }
  } else {
    event.locals.browser = SOLO_PLAYER
    event.locals.isHost = false
  }
  // The `theme` cookie (light | dark) is written into the server-rendered <html>
  // so the first paint is correct without JS. No cookie means follow the OS.
  const theme = event.cookies.get(THEME_COOKIE)
  const attr = isStoredTheme(theme) ? `data-theme="${theme}"` : ''
  return resolve(event, {
    transformPageChunk: ({ html }) => html.replace('%app.theme%', attr)
  })
}

/**
 * A remote browser is known by a random id in a long-lived cookie. It is explicitly not `Secure`:
 * the LAN serves plain HTTP, and a `Secure` cookie would never come back.
 */
function remoteBrowserId(cookies: Cookies): string {
  const existing = cookies.get(BROWSER_COOKIE)
  if (existing && BROWSER_ID.test(existing)) return existing
  const id = randomUUID()
  cookies.set(BROWSER_COOKIE, id, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: false,
    maxAge: TEN_YEARS
  })
  return id
}

/** A write whose Origin is another site is refused. */
function sameSite(request: Request, host: string | null, isHost: boolean): boolean {
  const origin = request.headers.get('origin')
  if (request.method === 'GET' || request.method === 'HEAD' || !origin) return true
  return sameOrigin(origin, host, isHost)
}

// The bridge finds this server through the runtime file in the user-level state directory.
// Loaded on start, so importing the handle (as its spec does) needs no server environment.
export const init: ServerInit = async () => {
  const { announceServer } = await import('#lib/server/bridge/index.ts')
  announceServer()
}
