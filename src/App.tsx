import { Route, Routes, Link } from "react-router-dom"
import { BookMarked, CalendarDays, ClipboardCheck, CreditCard } from "lucide-react"
import Landing from "@/pages/Landing"
import Dashboard from "@/pages/Dashboard"
import Placeholder from "@/pages/Placeholder"
import StudentLayout from "@/layouts/StudentLayout"
import { Logo } from "@/components/Logo"
import { LinkButton } from "@/components/ui/button"

function AuthPlaceholder({ title }: { title: string }) {
  return (
    <div className="grid min-h-screen place-items-center px-5">
      <div className="w-full max-w-sm rounded-2xl border border-line bg-white p-8 text-center shadow-soft">
        <Logo className="justify-center" />
        <h1 className="mt-6 text-2xl font-bold">{title}</h1>
        <p className="mt-2 text-slate">Real sign-up and login arrive in Phase 2, with Supabase. For now, explore the demo.</p>
        <LinkButton to="/app" className="mt-6 w-full">View demo dashboard</LinkButton>
        <Link to="/" className="mt-4 inline-block text-sm font-medium text-violet">Back to home</Link>
      </div>
    </div>
  )
}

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

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<AuthPlaceholder title="Welcome back" />} />
      <Route path="/register" element={<AuthPlaceholder title="Create your account" />} />
      <Route path="/forgot-password" element={<AuthPlaceholder title="Reset password" />} />
      <Route path="/privacy" element={<Simple title="Privacy policy" />} />
      <Route path="/terms" element={<Simple title="Terms of use" />} />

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
        <Route path="settings" element={<Placeholder title="Profile & Settings" phase="Phase 2" description="Your profile and academic preferences." related={[
          { to: "/app/bookmarks", label: "Bookmarks", icon: BookMarked },
          { to: "/app/subscription", label: "My Subscription", icon: CreditCard },
        ]} />} />
      </Route>

      <Route path="*" element={<Simple title="Page not found" />} />
    </Routes>
  )
}
