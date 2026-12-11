import { Navigate, Outlet, useLocation } from "react-router-dom"
import { Loader2 } from "lucide-react"
import { useAuth } from "./AuthProvider"

export function FullScreenSpinner() {
  return (
    <div className="grid min-h-screen place-items-center" role="status" aria-label="Loading">
      <Loader2 className="h-6 w-6 animate-spin text-violet" />
    </div>
  )
}

/** Must be logged in. */
export function RequireAuth() {
  const { ready, user } = useAuth()
  const location = useLocation()
  if (!ready) return <FullScreenSpinner />
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />
  return <Outlet />
}

/** Must be logged in AND have finished onboarding. */
export function RequireOnboarded() {
  const { profile, enrollment } = useAuth()
  if (!profile?.onboarding_completed || !enrollment) return <Navigate to="/onboarding" replace />
  return <Outlet />
}

/** Login/register pages: send logged-in people to the app. */
export function GuestOnly() {
  const { ready, user } = useAuth()
  if (!ready) return <FullScreenSpinner />
  if (user) return <Navigate to="/app" replace />
  return <Outlet />
}

/** Admins only. Real protection is in the database; this just hides the screens. */
export function RequireAdmin() {
  const { isAdmin } = useAuth()
  if (!isAdmin) return <Navigate to="/app" replace />
  return <Outlet />
}
