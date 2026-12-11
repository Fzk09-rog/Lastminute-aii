import { NavLink, Outlet, Link } from "react-router-dom"
import {
  Bell, BookMarked, BookOpen, CalendarDays, ClipboardCheck, CreditCard, Home, LayoutDashboard,
  Library, Search, Settings, ShieldCheck, Sparkles, User, Zap, type LucideIcon,
} from "lucide-react"
import { Logo } from "@/components/Logo"
import { useAuth } from "@/features/auth/AuthProvider"
import { cn } from "@/lib/utils"

type Item = { to: string; label: string; icon: LucideIcon; end?: boolean }

const sidebarItems: Item[] = [
  { to: "/app", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/app/courses", label: "My Courses", icon: BookOpen },
  { to: "/app/library", label: "Study Materials", icon: Library },
  { to: "/app/ai", label: "AI Study Assistant", icon: Sparkles },
  { to: "/app/mock-tests", label: "Mock Tests", icon: ClipboardCheck },
  { to: "/app/revision", label: "Quick Revision", icon: Zap },
  { to: "/app/planner", label: "Study Planner", icon: CalendarDays },
  { to: "/app/bookmarks", label: "Bookmarks", icon: BookMarked },
  { to: "/app/subscription", label: "My Subscription", icon: CreditCard },
  { to: "/app/settings", label: "Settings", icon: Settings },
]

const bottomItems: Item[] = [
  { to: "/app", label: "Home", icon: Home, end: true },
  { to: "/app/courses", label: "Courses", icon: BookOpen },
  { to: "/app/ai", label: "AI", icon: Sparkles },
  { to: "/app/revision", label: "Revision", icon: Zap },
  { to: "/app/settings", label: "Profile", icon: User },
]

function Sidebar() {
  const { isAdmin } = useAuth()
  const items = isAdmin ? [...sidebarItems, { to: "/admin", label: "Admin", icon: ShieldCheck }] : sidebarItems
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[72px] flex-col bg-navy md:flex lg:w-[260px]">
      <div className="flex h-16 items-center justify-center px-4 lg:justify-start lg:px-6">
        <span className="hidden lg:block"><Logo dark /></span>
        <Link to="/" className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 lg:hidden" aria-label="Home">
          <Zap className="h-5 w-5 text-electric" fill="currentColor" strokeWidth={1.5} />
        </Link>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4 no-scrollbar" aria-label="Student navigation">
        {items.map(({ to, label, icon: Icon, end }: Item) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            title={label}
            className={({ isActive }) =>
              cn(
                "flex h-11 items-center justify-center gap-3 rounded-xl text-[15px] font-medium transition-colors lg:justify-start lg:px-3.5",
                isActive ? "bg-violet text-white" : "text-white/65 hover:bg-white/10 hover:text-white"
              )
            }
          >
            <Icon className="h-[19px] w-[19px] shrink-0" strokeWidth={1.75} />
            <span className="hidden lg:inline">{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="m-3 hidden rounded-xl bg-white/[0.07] p-4 lg:[@media(min-height:820px)]:block">
        <p className="text-sm font-semibold text-white">Free plan</p>
        <p className="mt-1 text-xs leading-relaxed text-white/60">Unlock all materials and higher AI limits.</p>
        <Link to="/app/subscription" className="mt-3 block rounded-lg bg-white py-2 text-center text-sm font-semibold text-navy hover:bg-violet-soft">Upgrade</Link>
      </div>
    </aside>
  )
}

function TopBar() {
  const { profile, enrollment } = useAuth()
  const initial = (profile?.full_name || "S")[0].toUpperCase()
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur pt-safe">
      {/* Mobile: compact header */}
      <div className="flex h-14 items-center justify-between px-4 md:hidden">
        <Logo />
        <div className="flex items-center gap-1">
          <button className="grid h-11 w-11 place-items-center rounded-xl hover:bg-violet-soft" aria-label="Search"><Search className="h-5 w-5" /></button>
          <button className="relative grid h-11 w-11 place-items-center rounded-xl hover:bg-violet-soft" aria-label="Notifications">
            <Bell className="h-5 w-5" /><span className="absolute right-3 top-3 h-2 w-2 rounded-full bg-violet" />
          </button>
        </div>
      </div>
      {/* Tablet and desktop */}
      <div className="hidden h-16 items-center gap-4 px-6 md:flex lg:px-8">
        <label className="relative max-w-md flex-1">
          <Search className="absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate" />
          <input
            type="search"
            placeholder="Search notes, subjects, questions"
            className="h-11 w-full rounded-xl border border-line bg-white pl-10 pr-4 text-[15px] placeholder:text-slate focus:border-violet focus:outline-none"
          />
        </label>
        <div className="ml-auto flex items-center gap-3">
          <button className="relative grid h-11 w-11 place-items-center rounded-xl border border-line bg-white hover:bg-violet-soft" aria-label="Notifications">
            <Bell className="h-5 w-5" /><span className="absolute right-3 top-3 h-2 w-2 rounded-full bg-violet" />
          </button>
          <div className="flex items-center gap-3 rounded-xl border border-line bg-white py-1.5 pl-1.5 pr-4">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-navy text-sm font-semibold text-white">{initial}</span>
            <div className="hidden leading-tight xl:block">
              <p className="text-sm font-semibold">{profile?.full_name?.split(" ")[0]}</p>
              <p className="text-xs text-slate">{enrollment?.course?.name} · Sem {enrollment?.semester?.number}</p>
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}

function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-safe md:hidden" aria-label="Primary">
      <ul className="grid grid-cols-5">
        {bottomItems.map(({ to, label, icon: Icon, end }) => (
          <li key={to}>
            <NavLink to={to} end={end} className={({ isActive }) => cn("flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium", isActive ? "text-violet" : "text-slate")}>
              {({ isActive }) => (
                <>
                  <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", isActive && "bg-violet-soft")}>
                    <Icon className="h-5 w-5" strokeWidth={isActive ? 2.2 : 1.75} />
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export default function StudentLayout() {
  return (
    <div className="min-h-screen">
      <Sidebar />
      <div className="md:pl-[72px] lg:pl-[260px]">
        <TopBar />
        <main className="mx-auto max-w-[1280px] px-4 pb-28 pt-5 md:px-6 md:pb-10 md:pt-8 lg:px-8">
          <Outlet />
        </main>
      </div>
      <BottomNav />
    </div>
  )
}
