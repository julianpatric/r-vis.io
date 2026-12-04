'use client'

import { useSearchParams } from 'next/navigation'

const ERRORS: Record<string, string> = {
  no_account: 'No CMS user has that Google email. Ask an admin to add you first.',
  locked: 'This account is temporarily locked. Try again later.',
  cancelled: 'Google sign-in was cancelled.',
  invalid_state: 'Google sign-in expired. Please try again.',
  google_failed: 'Google sign-in failed. Please try again.',
  not_configured: 'Google sign-in is not set up on this server.',
}

/** Shown above the password form on the admin login page. */
export default function GoogleLoginButton({ enabled }: { enabled?: boolean }) {
  const error = useSearchParams().get('google_error')
  if (!enabled) return null

  return (
    <div style={{ marginBottom: 'var(--base)' }}>
      {error && (
        <p role="alert" style={{ color: 'var(--theme-error-500)', marginBottom: 'calc(var(--base) / 2)' }}>
          {ERRORS[error] ?? ERRORS.google_failed}
        </p>
      )}
      <a
        className="btn btn--style-secondary btn--size-large"
        href="/api/users/oauth/google"
        style={{ display: 'flex', justifyContent: 'center', width: '100%', margin: 0 }}
      >
        Sign in with Google
      </a>
    </div>
  )
}
