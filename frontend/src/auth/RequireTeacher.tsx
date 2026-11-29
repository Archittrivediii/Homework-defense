import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthProvider'

/** Teacher-only pages: send signed-out visitors to sign in, then back here. */
export function RequireTeacher({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const loc = useLocation()
  if (loading)
    return (
      <div role="status" className="py-24 text-center text-slate-600">
        Checking your sign-in...
      </div>
    )
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  return <>{children}</>
}
