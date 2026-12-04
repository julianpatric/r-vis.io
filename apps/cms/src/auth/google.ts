import crypto from 'crypto'
import { getFieldsToSign, jwtSign, type Endpoint, type PayloadRequest } from 'payload'
import type { User } from '../payload-types'
import { addSessionToUser, generatePayloadCookie, parseCookies } from 'payload/shared'

/**
 * "Sign in with Google" for the admin panel.
 *
 * Google only proves who someone is; it never creates accounts. A Google login succeeds only
 * when a CMS user already exists with the same (verified) email. The password login stays.
 *
 * Needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET. The OAuth client's authorized redirect URI
 * must be `${CMS_URL}/api/users/oauth/google/callback`.
 */

const STATE_COOKIE = 'google-oauth-state'
const STATE_MAX_AGE = 10 * 60 // seconds

export const googleLoginEnabled = () =>
  Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET)

const callbackURL = (req: PayloadRequest) =>
  `${req.payload.config.serverURL}/api/users/oauth/google/callback`

const adminRoute = (req: PayloadRequest) => req.payload.config.routes.admin

const isSecure = (req: PayloadRequest) => req.payload.config.serverURL.startsWith('https://')

const stateCookie = (req: PayloadRequest, value: string, maxAge: number) =>
  [
    `${STATE_COOKIE}=${value}`,
    `Path=/api/users/oauth/google`,
    `Max-Age=${maxAge}`,
    'HttpOnly',
    'SameSite=Lax',
    isSecure(req) ? 'Secure' : '',
  ]
    .filter(Boolean)
    .join('; ')

/** Back to the login page with a reason the login button can show. */
const fail = (req: PayloadRequest, reason: string) => {
  const headers = new Headers({ Location: `${adminRoute(req)}/login?google_error=${reason}` })
  headers.append('Set-Cookie', stateCookie(req, '', 0))
  return new Response(null, { status: 302, headers })
}

const start: Endpoint = {
  path: '/oauth/google',
  method: 'get',
  handler: async (req) => {
    if (!googleLoginEnabled()) return fail(req, 'not_configured')

    const state = crypto.randomBytes(32).toString('base64url')
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
    url.search = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      redirect_uri: callbackURL(req),
      response_type: 'code',
      scope: 'openid email',
      state,
      prompt: 'select_account',
    }).toString()

    const headers = new Headers({ Location: url.toString() })
    headers.append('Set-Cookie', stateCookie(req, state, STATE_MAX_AGE))
    return new Response(null, { status: 302, headers })
  },
}

type GoogleIdToken = {
  aud: string
  email?: string
  email_verified?: boolean
  exp: number
  iss: string
}

/**
 * The ID token comes straight from Google's token endpoint over TLS, so its signature
 * doesn't need checking (per Google's OpenID Connect docs); the claims still do.
 */
const exchangeCode = async (req: PayloadRequest, code: string): Promise<GoogleIdToken | null> => {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: callbackURL(req),
      grant_type: 'authorization_code',
    }),
  })
  if (!res.ok) {
    req.payload.logger.error(`Google token exchange failed: ${res.status} ${await res.text()}`)
    return null
  }
  const { id_token } = (await res.json()) as { id_token?: string }
  const body = id_token?.split('.')[1]
  if (!body) return null
  const claims = JSON.parse(Buffer.from(body, 'base64url').toString()) as GoogleIdToken
  const validIssuer = ['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss)
  const validAudience = claims.aud === process.env.GOOGLE_CLIENT_ID
  const notExpired = claims.exp * 1000 > Date.now()
  return validIssuer && validAudience && notExpired ? claims : null
}

const callback: Endpoint = {
  path: '/oauth/google/callback',
  method: 'get',
  handler: async (req) => {
    if (!googleLoginEnabled()) return fail(req, 'not_configured')

    const params = new URL(req.url!).searchParams
    const code = params.get('code')
    const state = params.get('state')
    const expectedState = parseCookies(req.headers).get(STATE_COOKIE)
    if (params.get('error')) return fail(req, 'cancelled')
    if (
      !code ||
      !state ||
      !expectedState ||
      state.length !== expectedState.length ||
      !crypto.timingSafeEqual(Buffer.from(state), Buffer.from(expectedState))
    ) {
      return fail(req, 'invalid_state')
    }

    const claims = await exchangeCode(req, code)
    if (!claims?.email || !claims.email_verified) return fail(req, 'google_failed')

    const { payload } = req
    const collectionConfig = payload.collections.users.config
    const email = claims.email.toLowerCase()
    const user = await payload.db.findOne<User>({
      collection: collectionConfig.slug,
      req,
      where: { email: { equals: email } },
    })
    if (!user) return fail(req, 'no_account')
    if (user.lockUntil && new Date(user.lockUntil).getTime() > Date.now()) {
      return fail(req, 'locked')
    }

    // Same steps as Payload's own login operation, minus the password check.
    const { sid } = await addSessionToUser({ collectionConfig, payload, req, user })
    const { token } = await jwtSign({
      fieldsToSign: getFieldsToSign({ collectionConfig, email, sid, user: { ...user, collection: 'users' } }),
      secret: payload.secret,
      tokenExpiration: collectionConfig.auth.tokenExpiration,
    })

    const headers = new Headers({ Location: adminRoute(req) })
    headers.append(
      'Set-Cookie',
      generatePayloadCookie({
        collectionAuthConfig: collectionConfig.auth,
        cookiePrefix: payload.config.cookiePrefix,
        token,
      }),
    )
    headers.append('Set-Cookie', stateCookie(req, '', 0))
    payload.logger.info(`Google login for ${email}`)
    return new Response(null, { status: 302, headers })
  },
}

export const googleAuthEndpoints = [start, callback]
