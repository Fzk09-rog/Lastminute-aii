import { Navigate, useNavigate } from "react-router-dom"
import { Logo } from "@/components/Logo"
import { useAuth } from "@/features/auth/AuthProvider"
import EnrollmentWizard from "@/features/courses/EnrollmentWizard"

export default function Onboarding() {
  const { profile, enrollment, signOut } = useAuth()
  const navigate = useNavigate()
  if (profile?.onboarding_completed && enrollment) return <Navigate to="/app" replace />
  return (
    <div className="min-h-screen px-5 pb-16 pt-6">
      <div className="mx-auto mb-10 flex max-w-xl items-center justify-between">
        <Logo />
        <button onClick={() => void signOut().then(() => navigate("/"))} className="text-sm font-medium text-slate hover:text-ink">Log out</button>
      </div>
      <EnrollmentWizard mode="onboarding" onSaved={() => navigate("/app", { replace: true })} />
    </div>
  )
}
