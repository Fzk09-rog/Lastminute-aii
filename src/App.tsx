import { Route, Routes, Link } from "react-router-dom"
import { CalendarDays, ClipboardCheck, TriangleAlert } from "lucide-react"
import Landing from "@/pages/Landing"
import Dashboard from "@/pages/Dashboard"
import Placeholder from "@/pages/Placeholder"
import Onboarding from "@/pages/Onboarding"
import Settings from "@/pages/Settings"
import StudentLayout from "@/layouts/StudentLayout"
import { Logo } from "@/components/Logo"
import { Login, Register, ForgotPassword, ResetPassword } from "@/features/auth/AuthPages"
import { GuestOnly, RequireAuth, RequireOnboarded } from "@/features/auth/guards"
import { isSupabaseConfigured } from "@/lib/supabase"

function Simple({ title }: { title: string }) {
  return (
    <div className="mx-auto max-w-2xl px-5 py-16">
      <Logo />
      <h1 className="mt-8 text-3xl font-bold">{title}</h1>
      <p className="mt-3 text-slate">This page will be added before launch. It needs your real legal text.</p>
      <Link to="/" className="mt-6 inline-block font-medium text-violet">Back to home</Link>
    </div>
  )
}

function NotConfigured() {
  return (
    <div className="grid min-h-screen place-items-center px-5">
      <div className="max-w-md rounded-2xl border border-warning/40 bg-white p-8 shadow-soft">
        <TriangleAlert className="h-7 w-7 text-warning" />
        <h1 className="mt-4 text-xl font-bold">Supabase is not connected yet</h1>
        <p className="mt-2 text-slate">Add <code className="rounded bg-bg px-1.5 py-0.5 text-sm">VITE_SUPABASE_URL</code> and <code className="rounded bg-bg px-1.5 py-0.5 text-sm">VITE_SUPABASE_ANON_KEY</code> as build variables in Cloudflare, then redeploy. Steps are in <code className="rounded bg-bg px-1.5 py-0.5 text-sm">docs/SETUP_SUPABASE.md</code>.</p>
        <Link to="/" className="mt-5 inline-block font-medium text-violet">Back to home</Link>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/privacy" element={<Simple title="Privacy policy" />} />
      <Route path="/terms" element={<Simple title="Terms of use" />} />

      {!isSupabaseConfigured ? (
        <Route path="*" element={<NotConfigured />} />
      ) : (
        <>
          <Route element={<GuestOnly />}>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
          </Route>
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />

          <Route element={<RequireAuth />}>
            <Route path="/onboarding" element={<Onboarding />} />
            <Route element={<RequireOnboarded />}>
              <Route path="/app" element={<StudentLayout />}>
                <Route index element={<Dashboard />} />
                <Route path="courses" element={<Placeholder title="My Courses" phase="Phase 3" description="Your subjects, chapters and study materials will be listed here." />} />
                <Route path="library" element={<Placeholder title="Study Materials" phase="Phase 3" description="Search and filter notes, questions and previous papers." />} />
                <Route path="ai" element={<Placeholder title="AI Study Assistant" phase="Phase 5" description="Ask doubts, generate notes and practice questions. Needs the secure OpenRouter backend." />} />
                <Route path="mock-tests" element={<Placeholder title="Mock Tests" phase="Phase 7" description="Timed tests with scores and explanations." />} />
                <Route path="revision" element={<Placeholder title="Quick Revision" phase="Phase 7" description="Short summaries, definitions and key points." related={[
                  { to: "/app/mock-tests", label: "Mock Tests", icon: ClipboardCheck },
                  { to: "/app/planner", label: "Study Planner", icon: CalendarDays },
                ]} />} />
                <Route path="planner" element={<Placeholder title="Study Planner" phase="Phase 7" description="A revision schedule built around your exam date." />} />
                <Route path="bookmarks" element={<Placeholder title="Bookmarks" phase="Phase 3" description="Materials you save will appear here." />} />
                <Route path="subscription" element={<Placeholder title="My Subscription" phase="Phase 8" description="Plan details and payment history, powered by Razorpay." />} />
                <Route path="settings" element={<Settings />} />
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<Simple title="Page not found" />} />
        </>
      )}
    </Routes>
  )
}
