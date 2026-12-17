import { NavLink, Outlet, Link } from "react-router-dom"
import { usePendingPayments } from "@/features/admin/usePendingPayments"
import { ArrowLeft, FileUp, HelpCircle, IndianRupee, LayoutDashboard, ListTree, Megaphone, School, Settings, Sparkles, Users, Wallet } from "lucide-react"
import { Logo } from "@/components/Logo"
import { cn } from "@/lib/utils"

const items = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/academics", label: "Academic structure", icon: School },
  { to: "/admin/structure", label: "Subjects & chapters", icon: ListTree },
  { to: "/admin/materials", label: "Materials & papers", icon: FileUp },
  { to: "/admin/questions", label: "Questions", icon: HelpCircle },
  { to: "/admin/students", label: "Students", icon: Users },
  { to: "/admin/subscriptions", label: "Subscriptions", icon: Wallet },
  { to: "/admin/payments", label: "Payments", icon: IndianRupee },
  { to: "/admin/announcements", label: "Announcements", icon: Megaphone },
  { to: "/admin/ai", label: "AI settings & usage", icon: Sparkles },
  { to: "/admin/settings", label: "Settings", icon: Settings },
]

export default function AdminLayout() {
  const { count, flash, dismiss } = usePendingPayments()
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-white pt-safe">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-6">
          <div className="flex items-center gap-3"><Logo /><span className="rounded-md bg-navy px-2 py-0.5 text-xs font-semibold text-white">Admin</span></div>
          <Link to="/app" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate hover:text-ink"><ArrowLeft className="h-4 w-4" />Student app</Link>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 no-scrollbar md:px-6" aria-label="Admin">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => cn("flex h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-medium", isActive ? "border-violet text-violet" : "border-transparent text-slate hover:text-ink")}>
              <Icon className="h-4 w-4" />{label}
              {to === "/admin/payments" && count > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1.5 text-xs font-bold text-white">{count}</span>}
            </NavLink>
          ))}
        </nav>
      </header>
      {flash && (
        <div role="alert" className="sticky top-0 z-30 border-b border-warning/40 bg-warning/20 px-4 py-3 text-center text-[15px]">
          <strong>New payment to verify.</strong>{" "}
          <Link to="/admin/payments" onClick={dismiss} className="font-semibold text-violet underline">Open Payments</Link>
          <button onClick={dismiss} className="ml-4 text-sm text-slate underline">Dismiss</button>
        </div>
      )}
      <main className="mx-auto max-w-6xl px-4 py-6 pb-16 md:px-6 md:py-8"><Outlet /></main>
    </div>
  )
}
