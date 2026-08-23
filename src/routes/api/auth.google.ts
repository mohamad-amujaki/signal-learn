import { createFileRoute } from '@tanstack/react-router'
import { eq } from 'drizzle-orm'
import { v4 as uuidv4 } from 'uuid'
import { exchangeGoogleCode, verifyGoogleToken } from '#/server/utils/auth'
import { generateTokens } from '#/server/utils/jwt'
import { APIError, errorResponse } from '#/server/utils/errors'
import { db } from '#/server/db'
import { users } from '#/server/db/schema'

const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60 // 7 days
const ACCESS_TOKEN_TTL_SECONDS = 60 * 60 // 1 hour

function buildCookie(name: string, value: string, maxAge: number, httpOnly: boolean): string {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  const httpOnlyAttribute = httpOnly ? '; HttpOnly' : ''
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; SameSite=Lax${httpOnlyAttribute}${secure}`
}

async function upsertGoogleUser(googleUser: Awaited<ReturnType<typeof verifyGoogleToken>>) {
  const existing = await db
    .select()
    .from(users)
    .where(eq(users.google_id, googleUser.sub))
    .limit(1)

  let user
  if (existing[0]) {
    user = existing[0]
    await db
      .update(users)
      .set({
        email: googleUser.email,
        name: googleUser.name || user.name,
        profile_picture_url: googleUser.picture || user.profile_picture_url,
      })
      .where(eq(users.id, user.id))
  } else {
    const id = uuidv4()
    await db.insert(users).values({
      id,
      google_id: googleUser.sub,
      email: googleUser.email,
      name: googleUser.name,
      profile_picture_url: googleUser.picture,
    })
    const [created] = await db.select().from(users).where(eq(users.id, id)).limit(1)
    user = created
  }

  if (!user || !user.is_active) {
    throw new APIError(403, 'FORBIDDEN', 'Account is disabled')
  }

  return user
}

async function handleGoogleCode(code: string, origin: string) {
  const redirectUri = process.env.GOOGLE_REDIRECT_URI ?? `${origin}/api/auth/google`
  const { idToken } = await exchangeGoogleCode(code, redirectUri)
  const googleUser = await verifyGoogleToken(idToken)
  const user = await upsertGoogleUser(googleUser)
  const { accessToken, refreshToken } = generateTokens(user.id, user.email, user.role)

  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    cookies: [
      buildCookie('refresh_token', refreshToken, REFRESH_TOKEN_TTL_SECONDS, true),
      buildCookie('sl_access', accessToken, ACCESS_TOKEN_TTL_SECONDS, false),
      buildCookie('sl_user', encodeURIComponent(JSON.stringify({ id: user.id, email: user.email, name: user.name, role: user.role })), ACCESS_TOKEN_TTL_SECONDS, false),
    ],
  }
}

export const Route = createFileRoute('/api/auth/google')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = (await request.json()) as { code?: unknown }
          const { code } = body

          if (!code || typeof code !== 'string') {
            return errorResponse(new APIError(400, 'INVALID_CODE', 'Authorization code is required'))
          }

          const origin = new URL(request.url).origin
          const { accessToken, user, cookies } = await handleGoogleCode(code, origin)

          const headers = new Headers({ 'Content-Type': 'application/json' })
          for (const cookie of cookies) headers.append('Set-Cookie', cookie)

          return new Response(
            JSON.stringify({ accessToken, user }),
            {
              status: 201,
              headers,
            },
          )
        } catch (error) {
          return errorResponse(error)
        }
      },

      GET: async ({ request }) => {
        try {
          const url = new URL(request.url)
          const code = url.searchParams.get('code')
          const origin = url.origin

          if (!code) {
            return Response.redirect(`${origin}/login?error=auth_failed`, 302)
          }

          const { cookies } = await handleGoogleCode(code, origin)
          const redirect = `${origin}/teacher/dashboard`

          const headers = new Headers({ Location: redirect })
          for (const cookie of cookies) headers.append('Set-Cookie', cookie)

          return new Response(null, { status: 302, headers })
        } catch (error) {
          console.error('Google OAuth callback failed:', error)
          return Response.redirect(`${new URL(request.url).origin}/login?error=auth_failed`, 302)
        }
      },
    },
  },
})
