import { lazy, Suspense } from "react"
import { Route, Routes, Link } from "react-router-dom"
import { TriangleAlert } from "lucide-react"
import Landing from "@/pages/Landing"
import Dashboard from "@/pages/Dashboard"
import Onboarding from "@/pages/Onboarding"
import Settings from "@/pages/Settings"
import Courses from "@/pages/Courses"
import AIAssistant from "@/pages/AIAssistant"
import MockTests from "@/pages/MockTests"
import MockTestRunner from "@/pages/MockTestRunner"
import Planner from "@/pages/Planner"
import Subscription from "@/pages/Subscription"
import PaymentCheckout from "@/pages/PaymentCheckout"
import QuickRevision from "@/pages/QuickRevision"
import Subject from "@/pages/Subject"
import Library from "@/pages/Library"
import Bookmarks from "@/pages/Bookmarks"
const Reader = lazy(() => import("@/pages/Reader"))
const AdminLayout = lazy(() => import("@/layouts/AdminLayout"))
const AdminOverview = lazy(() => import("@/pages/admin/AdminOverview"))
const AdminStructure = lazy(() => import("@/pages/admin/AdminStructure"))
const AdminMaterials = lazy(() => import("@/pages/admin/AdminMaterials"))
const AdminAI = lazy(() => import("@/pages/admin/AdminAI"))
const AdminPayments = lazy(() => import("@/pages/admin/AdminPayments"))
const AdminAcademics = lazy(() => import("@/pages/admin/AdminAcademics"))
const AdminStudents = lazy(() => import("@/pages/admin/AdminStudents"))
const AdminSubscriptions = lazy(() => import("@/pages/admin/AdminSubscriptions"))
const AdminAnnouncements = lazy(() => import("@/pages/admin/AdminAnnouncements"))
const AdminQuestions = lazy(() => import("@/pages/admin/AdminQuestions"))
const AdminSettings = lazy(() => import("@/pages/admin/AdminSettings"))
import StudentLayout from "@/layouts/StudentLayout"
import { Logo } from "@/components/Logo"
import { Login, Register, ForgotPassword, ResetPassword } from "@/features/auth/AuthPages"
import { FullScreenSpinner, GuestOnly, RequireAdmin, RequireAuth, RequireOnboarded } from "@/features/auth/guards"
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
    <Suspense fallback={<FullScreenSpinner />}>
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
                <Route path="courses" element={<Courses />} />
                <Route path="courses/:subjectId" element={<Subject />} />
                <Route path="library" element={<Library />} />
                <Route path="ai" element={<AIAssistant />} />
                <Route path="mock-tests" element={<MockTests />} />
                <Route path="mock-tests/:testId" element={<MockTestRunner />} />
                <Route path="revision" element={<QuickRevision />} />
                <Route path="planner" element={<Planner />} />
                <Route path="bookmarks" element={<Bookmarks />} />
                <Route path="subscription" element={<Subscription />} />
                <Route path="subscription/pay/:paymentId" element={<PaymentCheckout />} />
                <Route path="settings" element={<Settings />} />
              </Route>
              <Route path="/app/reader/:materialId" element={<Reader />} />
              <Route element={<RequireAdmin />}>
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<AdminOverview />} />
                  <Route path="structure" element={<AdminStructure />} />
                  <Route path="materials" element={<AdminMaterials />} />
                  <Route path="academics" element={<AdminAcademics />} />
                  <Route path="questions" element={<AdminQuestions />} />
                  <Route path="students" element={<AdminStudents />} />
                  <Route path="subscriptions" element={<AdminSubscriptions />} />
                  <Route path="announcements" element={<AdminAnnouncements />} />
                  <Route path="settings" element={<AdminSettings />} />
                  <Route path="payments" element={<AdminPayments />} />
                  <Route path="ai" element={<AdminAI />} />
                </Route>
              </Route>
            </Route>
          </Route>
          <Route path="*" element={<Simple title="Page not found" />} />
        </>
      )}
    </Routes>
    </Suspense>
  )
}
