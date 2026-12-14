import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { ArrowRight, Bookmark, BookOpen, CalendarClock, PlayCircle, Sparkles, Timer } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/features/auth/AuthProvider"
import { useSubjects } from "@/features/courses/useSubjects"
import { typeMeta, type MaterialType } from "@/features/materials/constants"
import { LinkButton } from "@/components/ui/button"
import { Card, EmptyState } from "@/components/ui/misc"
import { cn } from "@/lib/utils"

const tones = ["bg-violet", "bg-electric", "bg-success", "bg-warning"]

type Recent = {
  last_page: number
  completed: boolean
  material: { id: string; title: string; material_type: MaterialType; subject: { name: string } | null } | null
}
type Marked = { material: { id: string; title: string; subject: { name: string } | null } | null }

function CardHead({ title, to, label = "View all" }: { title: string; to?: string; label?: string }) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <h2 className="text-lg font-semibold">{title}</h2>
      {to && <Link to={to} className="text-sm font-medium text-violet hover:underline">{label}</Link>}
    </div>
  )
}

export default function Dashboard() {
  const { user, profile, enrollment } = useAuth()
  const { subjects, loading } = useSubjects()
  const [recent, setRecent] = useState<Recent[]>([])
  const [marked, setMarked] = useState<Marked[]>([])
  const [exams, setExams] = useState<{ id: string; title: string; exam_date: string }[]>([])

  useEffect(() => {
    if (!user) return
    supabase.from("study_progress").select("last_page, completed, material:study_materials(id, title, material_type, subject:subjects(name))").eq("user_id", user.id).order("last_opened_at", { ascending: false }).limit(4)
      .then(({ data }) => setRecent(((data ?? []) as unknown as Recent[]).filter((r) => r.material)))
    const today = new Date(); today.setMinutes(today.getMinutes() - today.getTimezoneOffset())
    supabase.from("exam_dates").select("id, title, exam_date").eq("user_id", user.id).gte("exam_date", today.toISOString().slice(0, 10)).order("exam_date").limit(4)
      .then(({ data }) => setExams(data ?? []))
    supabase.from("bookmarks").select("material:study_materials(id, title, subject:subjects(name))").eq("user_id", user.id).order("created_at", { ascending: false }).limit(3)
      .then(({ data }) => setMarked(((data ?? []) as unknown as Marked[]).filter((r) => r.material)))
  }, [user])

  const daysLeft = (d: string) => Math.max(Math.round((new Date(d + "T00:00:00").getTime() - new Date(new Date().toDateString()).getTime()) / 86400000), 0)
  const nextExam = exams[0]
  const resume = recent.find((r) => !r.completed) ?? recent[0]

  return (
    <div className="space-y-5 md:space-y-6">
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div>
          <h1 className="text-2xl font-bold md:text-3xl">Welcome back, {profile?.full_name?.split(" ")[0] || "there"}</h1>
          <p className="mt-1 text-slate">{enrollment?.course?.name} · {enrollment?.semester?.name} · {enrollment?.university?.name}</p>

          {resume?.material ? (
            <div className="mt-5 flex flex-col gap-4 rounded-2xl bg-navy p-5 text-white sm:flex-row sm:items-center sm:justify-between md:p-6">
              <div className="min-w-0">
                <p className="text-sm text-white/60">Continue studying</p>
                <p className="mt-1 truncate text-lg font-semibold">{resume.material.title}</p>
                <p className="truncate text-sm text-white/60">{resume.material.subject?.name} · Page {resume.last_page}</p>
              </div>
              <LinkButton to={`/app/reader/${resume.material.id}`} className="sm:shrink-0"><PlayCircle className="h-4 w-4" />Resume</LinkButton>
            </div>
          ) : (
            <div className="mt-5 flex flex-col gap-4 rounded-2xl bg-navy p-5 text-white sm:flex-row sm:items-center sm:justify-between md:p-6">
              <div>
                <p className="text-lg font-semibold">Start with your study materials</p>
                <p className="text-sm text-white/60">Open any note and we will remember where you stopped.</p>
              </div>
              <LinkButton to="/app/library" className="sm:shrink-0">Browse materials</LinkButton>
            </div>
          )}
        </div>

        <Card className="flex items-center gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-violet-soft text-violet"><Timer className="h-7 w-7" /></span>
          {nextExam ? (
            <div className="min-w-0">
              <p className="truncate text-sm text-slate">Next exam: {nextExam.title}</p>
              <p className="text-3xl font-bold tracking-tight">{daysLeft(nextExam.exam_date)} <span className="text-lg font-semibold text-slate">{daysLeft(nextExam.exam_date) === 1 ? "day" : "days"} left</span></p>
            </div>
          ) : (
            <div>
              <p className="font-semibold">No exam date set</p>
              <Link to="/app/planner" className="text-sm font-medium text-violet hover:underline">Add one in Study Planner</Link>
            </div>
          )}
        </Card>
      </div>

      <div>
        <CardHead title="My subjects" to="/app/courses" />
        {loading ? null : subjects.length === 0 ? (
          <EmptyState icon={BookOpen} title="No subjects for this semester yet" text="Subjects are added by our team. You can switch semester in Settings." />
        ) : (
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 no-scrollbar md:mx-0 md:grid md:grid-cols-2 md:gap-4 md:overflow-visible md:px-0 xl:grid-cols-4">
            {subjects.map((s, i) => {
              const pct = s.total ? Math.round((s.done / s.total) * 100) : 0
              return (
                <Link key={s.id} to={`/app/courses/${s.id}`} className="w-[240px] shrink-0 snap-start rounded-2xl border border-line bg-white p-5 shadow-soft transition-shadow hover:shadow-lift md:w-auto">
                  <span className={cn("block h-1.5 w-10 rounded-full", tones[i % 4])} />
                  <h3 className="mt-4 font-semibold leading-snug">{s.name}</h3>
                  {s.code && <p className="mt-0.5 text-xs text-slate">{s.code}</p>}
                  <div className="mt-5 flex items-center justify-between text-sm"><span className="text-slate">{s.done} of {s.total} read</span><span className="font-semibold">{pct}%</span></div>
                  <div className="mt-2 h-1.5 rounded-full bg-bg"><div className={cn("h-1.5 rounded-full", tones[i % 4])} style={{ width: `${pct}%` }} /></div>
                </Link>
              )
            })}
          </div>
        )}
      </div>

      <div className="grid gap-5 md:gap-6 lg:grid-cols-2">
        <Card>
          <CardHead title="Recently opened" to="/app/library" />
          {recent.length === 0 ? <p className="text-slate">Materials you open will appear here.</p> : (
            <ul className="divide-y divide-line">
              {recent.map((r) => {
                const Icon = typeMeta[r.material!.material_type].icon
                return (
                  <li key={r.material!.id}>
                    <Link to={`/app/reader/${r.material!.id}`} className="flex items-center gap-3.5 py-3.5 first:pt-0 last:pb-0">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-soft text-violet"><Icon className="h-[18px] w-[18px]" /></span>
                      <span className="min-w-0 flex-1"><span className="block truncate font-medium">{r.material!.title}</span><span className="block truncate text-sm text-slate">{r.material!.subject?.name} · {typeMeta[r.material!.material_type].label}</span></span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHead title="Bookmarked" to="/app/bookmarks" />
          {marked.length === 0 ? <p className="text-slate">Tap the bookmark icon on a material to save it here.</p> : (
            <ul className="divide-y divide-line">
              {marked.map((b) => (
                <li key={b.material!.id}>
                  <Link to={`/app/reader/${b.material!.id}`} className="flex items-center gap-3.5 py-3.5 first:pt-0 last:pb-0">
                    <Bookmark className="h-[18px] w-[18px] shrink-0 fill-violet text-violet" />
                    <span className="min-w-0"><span className="block truncate font-medium">{b.material!.title}</span><span className="block truncate text-sm text-slate">{b.material!.subject?.name}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-5 md:gap-6 lg:grid-cols-2">
        <Card>
          <CardHead title="Upcoming exams" to="/app/planner" label="Planner" />
          {exams.length === 0 ? <p className="text-slate">Your exam dates appear here after you create a study plan.</p> : (
            <ul className="space-y-3">
              {Object.values(exams.reduce<Record<string, { id: string; title: string; exam_date: string; more: number }>>((acc, e) => {
                if (acc[e.exam_date]) acc[e.exam_date].more += 1
                else acc[e.exam_date] = { ...e, more: 0 }
                return acc
              }, {})).map((e) => {
                const d = new Date(e.exam_date + "T00:00:00")
                return (
                  <li key={e.id} className="flex items-center gap-4">
                    <div className="w-12 shrink-0 rounded-xl border border-line bg-bg py-1.5 text-center"><p className="text-[11px] font-medium text-slate">{d.toLocaleDateString("en-IN", { month: "short" })}</p><p className="text-lg font-bold leading-none">{d.getDate()}</p></div>
                    <div className="min-w-0 flex-1"><p className="truncate font-medium">{e.title}{e.more > 0 ? ` +${e.more} more` : ""}</p><p className="text-sm text-slate">In {daysLeft(e.exam_date)} days</p></div>
                    <CalendarClock className="h-[18px] w-[18px] text-slate" />
                  </li>
                )
              })}
            </ul>
          )}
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
