import { useEffect, useMemo, useState, type FormEvent } from "react"
import { CalendarDays, Loader2, Sparkles, Trash2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { callAiRaw } from "@/lib/ai"
import { useAuth } from "@/features/auth/AuthProvider"
import { useSubjects } from "@/features/courses/useSubjects"
import { QuotaBadge, useQuota } from "@/features/ai/useQuota"
import Markdown from "@/features/ai/Markdown"
import { Button } from "@/components/ui/button"
import { Card, EmptyState, inputClass } from "@/components/ui/misc"
import { cn } from "@/lib/utils"

type Item = { subject: string; chapter: string | null; hours: number; kind: "study" | "revision" | "mock" }
type Plan = { days: { date: string; label: string; items: Item[] }[]; total_hours: number; warnings: string[] }
type Chapter = { id: string; subject_id: string; title: string; number: number }
type Exam = { id: string; title: string; exam_date: string }

const kindStyle = { study: "bg-violet-soft text-violet", revision: "bg-electric/15 text-[#2f5bd1]", mock: "bg-warning/15 text-[#8a6212]" } as const
const kindLabel = { study: "Study", revision: "Revise", mock: "Mock test" } as const
const todayStr = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10) }

export default function Planner() {
  const { user } = useAuth()
  const { subjects } = useSubjects()
  const { quota, refresh } = useQuota()
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [skipped, setSkipped] = useState<Set<string>>(new Set())   // chapters the student unticked
  const [examDate, setExamDate] = useState("")
  const [hours, setHours] = useState(3)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [plan, setPlan] = useState<Plan | null>(null)
  const [tips, setTips] = useState("")
  const [exams, setExams] = useState<Exam[]>([])

  const tomorrow = useMemo(() => { const d = new Date(todayStr() + "T00:00:00"); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10) }, [])

  async function loadExams() {
    if (!user) return
    const { data } = await supabase.from("exam_dates").select("id, title, exam_date").eq("user_id", user.id).gte("exam_date", todayStr()).order("exam_date")
    setExams((data as Exam[]) ?? [])
  }
  useEffect(() => {
    if (!user) return
    void loadExams()
    supabase.from("study_plans").select("plan, tips").eq("user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle()
      .then(({ data }) => { if (data) { setPlan(data.plan as Plan); setTips(data.tips ?? "") } })
  }, [user])
  useEffect(() => {
    setPicked(new Set(subjects.map((s) => s.id)))
    if (subjects.length) supabase.from("chapters").select("id, subject_id, title, number").in("subject_id", subjects.map((s) => s.id)).order("number").then(({ data }) => setChapters((data as Chapter[]) ?? []))
  }, [subjects])

  const toggle = (set: Set<string>, id: string, fn: (s: Set<string>) => void) => { const n = new Set(set); n.has(id) ? n.delete(id) : n.add(id); fn(n) }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError("")
    try {
      const body = {
        action: "planner", examDate, hoursPerDay: hours,
        subjects: subjects.filter((s) => picked.has(s.id)).map((s) => ({ subjectId: s.id, chapterIds: chapters.filter((c) => c.subject_id === s.id && !skipped.has(c.id)).map((c) => c.id) })),
      }
      const r = await callAiRaw<{ plan: Plan; tips: string }>(body)
      setPlan(r.plan); setTips(r.tips)
      void loadExams()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.")
    } finally {
      setBusy(false)
      refresh()
    }
  }

  async function removeExam(id: string) {
    await supabase.from("exam_dates").delete().eq("id", id)
    void loadExams()
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold md:text-3xl">Study Planner</h1>
        <p className="mt-1 text-slate">Tell us your exam date and daily study time. Get a day-by-day revision plan.</p>
      </div>

      <Card>
        <form onSubmit={submit} className="space-y-5">
          <QuotaBadge quota={quota} feature="planner" noun="plans" />
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label htmlFor="ed" className="mb-1.5 block text-sm font-medium">Exam date</label><input id="ed" type="date" required min={tomorrow} value={examDate} onChange={(e) => setExamDate(e.target.value)} className={inputClass} /></div>
            <div><label htmlFor="hp" className="mb-1.5 block text-sm font-medium">Study hours per day</label>
              <select id="hp" value={hours} onChange={(e) => setHours(Number(e.target.value))} className={inputClass}>{[1, 1.5, 2, 3, 4, 5, 6, 8].map((h) => <option key={h} value={h}>{h} hour{h === 1 ? "" : "s"}</option>)}</select></div>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium">Subjects and chapters to cover</legend>
            {subjects.length === 0 ? <p className="text-slate">No subjects for your semester yet.</p> : (
              <div className="space-y-2">
                {subjects.map((s) => {
                  const chs = chapters.filter((c) => c.subject_id === s.id)
                  const on = picked.has(s.id)
                  return (
                    <div key={s.id} className="rounded-xl border border-line">
                      <label className="flex min-h-12 items-center gap-3 px-4"><input type="checkbox" checked={on} onChange={() => toggle(picked, s.id, setPicked)} className="h-5 w-5 accent-violet" /><span className="font-medium">{s.name}</span></label>
                      {on && chs.length > 0 && (
                        <details className="border-t border-line px-4 py-2">
                          <summary className="min-h-10 cursor-pointer py-2 text-sm text-slate">Chapters ({chs.length - chs.filter((c) => skipped.has(c.id)).length} of {chs.length} selected). Untick ones you already know.</summary>
                          <ul className="pb-2">{chs.map((c) => <li key={c.id}><label className="flex min-h-10 items-center gap-3 text-[15px]"><input type="checkbox" checked={!skipped.has(c.id)} onChange={() => toggle(skipped, c.id, setSkipped)} className="h-4 w-4 accent-violet" />{c.number}. {c.title}</label></li>)}</ul>
                        </details>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </fieldset>

          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <Button type="submit" size="lg" disabled={busy || !examDate || picked.size === 0}>{busy ? <><Loader2 className="h-4 w-4 animate-spin" />Building your plan…</> : <><Sparkles className="h-4 w-4" />Create my plan</>}</Button>
        </form>
      </Card>

      {exams.length > 0 && (
        <Card>
          <h2 className="mb-3 text-lg font-semibold">Your exam dates</h2>
          <ul className="divide-y divide-line">
            {exams.map((x) => (
              <li key={x.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{x.title}</span><span className="text-sm text-slate">{new Date(x.exam_date + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}</span></span>
                <button onClick={() => void removeExam(x.id)} aria-label={`Remove ${x.title}`} className="grid h-10 w-10 place-items-center rounded-lg text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {!plan ? <EmptyState icon={CalendarDays} title="No plan yet" text="Create your first plan above. It is saved here so you can come back to it." /> : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-lg font-semibold">Your plan</h2><p className="text-sm text-slate">{plan.days.length} days · about {plan.total_hours} hours</p></div>
          {plan.warnings.map((w) => <p key={w} className="rounded-xl bg-warning/10 px-4 py-3 text-sm text-[#8a6212]">{w}</p>)}
          {tips && <Card><h3 className="mb-1 font-semibold">AI study tips</h3><Markdown>{tips}</Markdown></Card>}
          <div className="grid gap-3 md:grid-cols-2">
            {plan.days.map((d) => (
              <Card key={d.date} className={cn("!p-4", d.date === todayStr() && "border-violet ring-1 ring-violet")}>
                <div className="mb-2 flex items-baseline justify-between"><p className="font-semibold">{d.label}{d.date === todayStr() ? " · Today" : ""}</p><p className="text-sm text-slate">{new Date(d.date + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}</p></div>
                <ul className="space-y-2">
                  {d.items.map((i, k) => (
                    <li key={k} className="flex items-start gap-2.5 text-[15px]">
                      <span className={cn("mt-0.5 shrink-0 rounded-md px-1.5 py-0.5 text-xs font-medium", kindStyle[i.kind])}>{kindLabel[i.kind]}</span>
                      <span className="min-w-0 flex-1">{i.subject}{i.chapter ? ` · ${i.chapter}` : i.kind === "revision" ? " · all chapters" : ""}</span>
                      <span className="shrink-0 text-sm text-slate">{i.hours}h</span>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
          <p className="text-center text-xs text-slate">This is a suggested schedule. Adjust it to your timetable and your university's exam dates.</p>
        </div>
      )}
    </div>
  )
}
