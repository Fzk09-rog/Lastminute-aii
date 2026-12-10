import { Link } from "react-router-dom"
import { ArrowRight, BookMarked, CalendarClock, FileText, HelpCircle, PlayCircle, RefreshCw, ScrollText, Sparkles, Timer } from "lucide-react"
import { demoExams, demoRecent, demoRevision, demoSubjects } from "@/data/demo"
import { useAuth } from "@/features/auth/AuthProvider"
import { LinkButton } from "@/components/ui/button"
import { cn } from "@/lib/utils"

function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  return <section className={cn("rounded-2xl border border-line bg-white p-5 shadow-soft md:p-6", className)}>{children}</section>
}

function CardHead({ title, to, label = "View all" }: { title: string; to?: string; label?: string }) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <h2 className="text-lg font-semibold">{title}</h2>
      {to && <Link to={to} className="text-sm font-medium text-violet hover:underline">{label}</Link>}
    </div>
  )
}

const typeIcon = { Notes: FileText, Questions: HelpCircle, Paper: ScrollText } as const

export default function Dashboard() {
  const { profile, enrollment } = useAuth()
  const first = demoSubjects[0]
  return (
    <div className="space-y-5 md:space-y-6">
      <p className="rounded-xl border border-warning/30 bg-warning/10 px-4 py-2.5 text-[13px] text-[#8a6212]">
        Your name and course are real. The subjects, progress and exams below are demo data until real materials are uploaded.
      </p>

      {/* Welcome + countdown */}
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div>
          <h1 className="text-2xl font-bold md:text-3xl">Welcome back, {profile?.full_name?.split(" ")[0] || "there"}</h1>
          <p className="mt-1 text-slate">{enrollment?.course?.name} · {enrollment?.semester?.name} · {enrollment?.university?.name}</p>

          {/* Continue studying */}
          <div className="mt-5 flex flex-col gap-4 rounded-2xl bg-navy p-5 text-white sm:flex-row sm:items-center sm:justify-between md:p-6">
            <div className="min-w-0">
              <p className="text-sm text-white/60">Continue studying</p>
              <p className="mt-1 text-lg font-semibold">Depreciation Methods</p>
              <p className="text-sm text-white/60">{first.name} · Chapter 4</p>
              <div className="mt-3 h-1.5 w-full max-w-xs rounded-full bg-white/15"><div className="h-1.5 w-[64%] rounded-full bg-electric" /></div>
            </div>
            <LinkButton to="/app/courses" className="sm:shrink-0"><PlayCircle className="h-4 w-4" />Resume</LinkButton>
          </div>
        </div>

        <Card className="flex items-center gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-violet-soft text-violet"><Timer className="h-7 w-7" /></span>
          <div>
            <p className="text-sm text-slate">Next exam: {demoExams[0].subject}</p>
            <p className="text-3xl font-bold tracking-tight">12 <span className="text-lg font-semibold text-slate">days left</span></p>
          </div>
        </Card>
      </div>

      {/* Subjects: horizontal scroll on mobile, grid on larger screens */}
      <div>
        <CardHead title="My subjects" to="/app/courses" />
        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 no-scrollbar md:mx-0 md:grid md:grid-cols-2 md:gap-4 md:overflow-visible md:px-0 xl:grid-cols-4">
          {demoSubjects.map((s) => (
            <Link key={s.id} to="/app/courses" className="w-[240px] shrink-0 snap-start rounded-2xl border border-line bg-white p-5 shadow-soft transition-shadow hover:shadow-lift md:w-auto">
              <span className={cn("block h-1.5 w-10 rounded-full", s.tone)} />
              <h3 className="mt-4 font-semibold leading-snug">{s.name}</h3>
              <p className="mt-0.5 text-xs text-slate">{s.code}</p>
              <div className="mt-5 flex items-center justify-between text-sm"><span className="text-slate">{s.chapters}</span><span className="font-semibold">{s.progress}%</span></div>
              <div className="mt-2 h-1.5 rounded-full bg-bg"><div className={cn("h-1.5 rounded-full", s.tone)} style={{ width: `${s.progress}%` }} /></div>
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_1fr] md:gap-6">
        <Card>
          <CardHead title="Recently opened" to="/app/library" />
          <ul className="divide-y divide-line">
            {demoRecent.map((r) => {
              const Icon = typeIcon[r.type as keyof typeof typeIcon]
              return (
                <li key={r.id} className="flex items-center gap-3.5 py-3.5 first:pt-0 last:pb-0">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-soft text-violet"><Icon className="h-[18px] w-[18px]" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{r.title}</p>
                    <p className="truncate text-sm text-slate">{r.meta}</p>
                  </div>
                  <BookMarked className="h-[18px] w-[18px] shrink-0 text-slate" />
                </li>
              )
            })}
          </ul>
        </Card>

        <Card>
          <CardHead title="Upcoming exams" />
          <ul className="space-y-3">
            {demoExams.map((e) => (
              <li key={e.id} className="flex items-center gap-4">
                <div className="w-12 shrink-0 rounded-xl border border-line bg-bg py-1.5 text-center">
                  <p className="text-[11px] font-medium text-slate">{e.month}</p>
                  <p className="text-lg font-bold leading-none">{e.day}</p>
                </div>
                <div className="min-w-0 flex-1"><p className="truncate font-medium">{e.subject}</p><p className="text-sm text-slate">{e.date}</p></div>
                <CalendarClock className="h-[18px] w-[18px] text-slate" />
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_1fr] md:gap-6">
        <Card>
          <CardHead title="Recommended revision" to="/app/revision" />
          <ul className="space-y-2.5">
            {demoRevision.map((t) => (
              <li key={t} className="flex items-center gap-3 rounded-xl border border-line px-4 py-3">
                <RefreshCw className="h-4 w-4 shrink-0 text-electric" /><span className="text-[15px]">{t}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Link to="/app/ai" className="group flex flex-col justify-between rounded-2xl border border-line bg-violet-soft p-6 transition-shadow hover:shadow-lift">
          <div>
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-violet text-white"><Sparkles className="h-5 w-5" /></span>
            <h2 className="mt-4 text-lg font-semibold">Stuck on a topic?</h2>
            <p className="mt-1 max-w-sm text-slate">Ask the AI study assistant to explain it step by step.</p>
          </div>
          <span className="mt-6 inline-flex items-center gap-1.5 font-semibold text-violet">Ask a question <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" /></span>
        </Link>
      </div>
    </div>
  )
}
