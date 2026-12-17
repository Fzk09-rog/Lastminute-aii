import { useCallback, useEffect, useState, type FormEvent } from "react"
import { Loader2, Plus, Trash2, Wand2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import { Button } from "@/components/ui/button"
import { Card, EmptyState, inputClass } from "@/components/ui/misc"
import { School } from "lucide-react"
import { cn } from "@/lib/utils"

type Uni = { id: string; name: string; short_name: string | null; city: string | null; is_active: boolean }
type Reg = { id: string; name: string; is_active: boolean }
type Course = { id: string; name: string; is_active: boolean }
type Year = { id: string; name: string; year_number: number; regulation: { name: string } | null; semesters: { id: string; number: number; name: string }[] }

function Toggle({ on, onChange, label }: { on: boolean; onChange: () => void; label: string }) {
  return <button onClick={onChange} role="switch" aria-checked={on} aria-label={label} className={cn("h-7 w-12 shrink-0 rounded-full p-0.5 transition-colors", on ? "bg-success" : "bg-line")}><span className={cn("block h-6 w-6 rounded-full bg-white shadow transition-transform", on && "translate-x-5")} /></button>
}

export default function AdminAcademics() {
  const [unis, setUnis] = useState<Uni[]>([])
  const [uni, setUni] = useState("")
  const [regs, setRegs] = useState<Reg[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [course, setCourse] = useState("")
  const [years, setYears] = useState<Year[]>([])
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [f, setF] = useState({ uName: "", uShort: "", uCity: "", reg: "", course: "" })
  const [genReg, setGenReg] = useState("")
  const [genYears, setGenYears] = useState(3)
  const [busy, setBusy] = useState(false)

  const fail = (text: string) => setMsg({ ok: false, text: /foreign key|violates/i.test(text) ? "Students are enrolled here, so it can't be deleted. Switch it off (inactive) instead." : text })

  const loadUnis = useCallback(async () => { const { data } = await supabase.from("universities").select("id, name, short_name, city, is_active").order("name"); setUnis((data as Uni[]) ?? []) }, [])
  const loadUniData = useCallback(async () => {
    if (!uni) { setRegs([]); setCourses([]); return }
    const [r, c] = await Promise.all([
      supabase.from("academic_regulations").select("id, name, is_active").eq("university_id", uni).order("name"),
      supabase.from("courses").select("id, name, is_active").eq("university_id", uni).order("name"),
    ])
    setRegs((r.data as Reg[]) ?? []); setCourses((c.data as Course[]) ?? [])
  }, [uni])
  const loadYears = useCallback(async () => {
    if (!course) return setYears([])
    const { data } = await supabase.from("course_years").select("id, name, year_number, regulation:academic_regulations(name), semesters(id, number, name)").eq("course_id", course).order("year_number")
    setYears(((data ?? []) as unknown as Year[]).map((y) => ({ ...y, semesters: [...y.semesters].sort((a, b) => a.number - b.number) })))
  }, [course])
  useEffect(() => { void loadUnis() }, [loadUnis])
  useEffect(() => { setCourse(""); void loadUniData() }, [loadUniData])
  useEffect(() => { void loadYears() }, [loadYears])

  async function run(p: PromiseLike<{ error: { message: string } | null }>, after: () => void) {
    setMsg(null)
    const { error } = await p
    if (error) return fail(error.message)
    after()
  }
  const del = (table: string, id: string, label: string, after: () => void) => {
    if (confirm(`Delete "${label}"? Everything inside it will be deleted too. This cannot be undone.`)) void run(supabase.from(table).delete().eq("id", id), after)
  }

  async function addUni(e: FormEvent) {
    e.preventDefault()
    await run(supabase.from("universities").insert({ name: f.uName.trim(), short_name: f.uShort.trim() || null, city: f.uCity.trim() || null }), () => { setF({ ...f, uName: "", uShort: "", uCity: "" }); void loadUnis() })
  }
  async function generate() {
    setBusy(true); setMsg(null)
    const { data, error } = await supabase.rpc("admin_generate_course_structure", { p_course: course, p_regulation: genReg || null, p_years: genYears })
    setBusy(false)
    if (error) return fail(error.message)
    const d = data as { years: number; semesters: number }
    setMsg({ ok: true, text: d.years + d.semesters === 0 ? "Everything already exists. Nothing new was created." : `Created ${d.years} year(s) and ${d.semesters} semester(s).` })
    void loadYears()
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold md:text-3xl">Academic structure</h1>
      {msg && <p role="status" className={`rounded-xl border px-4 py-3 text-sm ${msg.ok ? "border-success/30 bg-success/10 text-success" : "border-red-200 bg-red-50 text-red-700"}`}>{msg.text}</p>}

      <Card>
        <h2 className="text-lg font-semibold">1. Universities</h2>
        <ul className="mt-3 divide-y divide-line">
          {unis.map((u) => (
            <li key={u.id} className="flex items-center gap-3 py-2.5">
              <button onClick={() => setUni(u.id)} className={cn("min-h-11 flex-1 rounded-xl px-3 text-left", uni === u.id ? "bg-violet-soft font-semibold text-violet" : "hover:bg-bg")}>{u.name}{u.city ? <span className="font-normal text-slate"> · {u.city}</span> : ""}</button>
              <Toggle on={u.is_active} label={`${u.name} active`} onChange={() => void run(supabase.from("universities").update({ is_active: !u.is_active }).eq("id", u.id), loadUnis)} />
              <button onClick={() => del("universities", u.id, u.name, () => { if (uni === u.id) setUni(""); void loadUnis() })} aria-label={`Delete ${u.name}`} className="grid h-10 w-10 place-items-center rounded-lg text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
          {unis.length === 0 && <li className="py-3 text-slate">No universities yet.</li>}
        </ul>
        <form onSubmit={addUni} className="mt-3 grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr_auto]">
          <input required value={f.uName} onChange={(e) => setF({ ...f, uName: e.target.value })} placeholder="University name" aria-label="University name" className={inputClass} />
          <input value={f.uShort} onChange={(e) => setF({ ...f, uShort: e.target.value })} placeholder="Short name" aria-label="Short name" className={inputClass} />
          <input value={f.uCity} onChange={(e) => setF({ ...f, uCity: e.target.value })} placeholder="City" aria-label="City" className={inputClass} />
          <Button type="submit" size="lg"><Plus className="h-4 w-4" />Add</Button>
        </form>
        <p className="mt-2 text-xs text-slate">The switch hides a university from new students without deleting anything.</p>
      </Card>

      {!uni ? <EmptyState icon={School} title="Choose a university above" text="Then manage its regulations and courses." /> : (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <h2 className="text-lg font-semibold">2. Regulations / syllabus versions</h2>
            <ul className="mt-3 divide-y divide-line">
              {regs.map((r) => (
                <li key={r.id} className="flex items-center gap-3 py-2.5"><span className="min-w-0 flex-1 truncate">{r.name}</span>
                  <Toggle on={r.is_active} label={`${r.name} active`} onChange={() => void run(supabase.from("academic_regulations").update({ is_active: !r.is_active }).eq("id", r.id), loadUniData)} />
                  <button onClick={() => del("academic_regulations", r.id, r.name, () => void loadUniData())} aria-label={`Delete ${r.name}`} className="grid h-10 w-10 place-items-center rounded-lg text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button></li>
              ))}
              {regs.length === 0 && <li className="py-3 text-slate">None yet (optional).</li>}
            </ul>
            <form onSubmit={(e) => { e.preventDefault(); void run(supabase.from("academic_regulations").insert({ university_id: uni, name: f.reg.trim() }), () => { setF({ ...f, reg: "" }); void loadUniData() }) }} className="mt-3 flex gap-3">
              <input required value={f.reg} onChange={(e) => setF({ ...f, reg: e.target.value })} placeholder="e.g. NEP 2021-22" aria-label="Regulation name" className={inputClass} />
              <Button type="submit" variant="secondary" size="lg"><Plus className="h-4 w-4" />Add</Button>
            </form>
          </Card>

          <Card>
            <h2 className="text-lg font-semibold">3. Courses</h2>
            <ul className="mt-3 divide-y divide-line">
              {courses.map((c) => (
                <li key={c.id} className="flex items-center gap-3 py-2.5">
                  <button onClick={() => setCourse(c.id)} className={cn("min-h-11 flex-1 rounded-xl px-3 text-left", course === c.id ? "bg-violet-soft font-semibold text-violet" : "hover:bg-bg")}>{c.name}</button>
                  <Toggle on={c.is_active} label={`${c.name} active`} onChange={() => void run(supabase.from("courses").update({ is_active: !c.is_active }).eq("id", c.id), loadUniData)} />
                  <button onClick={() => del("courses", c.id, c.name, () => { if (course === c.id) setCourse(""); void loadUniData() })} aria-label={`Delete ${c.name}`} className="grid h-10 w-10 place-items-center rounded-lg text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
              {courses.length === 0 && <li className="py-3 text-slate">No courses yet.</li>}
            </ul>
            <form onSubmit={(e) => { e.preventDefault(); void run(supabase.from("courses").insert({ university_id: uni, name: f.course.trim() }), () => { setF({ ...f, course: "" }); void loadUniData() }) }} className="mt-3 flex gap-3">
              <input required value={f.course} onChange={(e) => setF({ ...f, course: e.target.value })} placeholder="e.g. B.Com" aria-label="Course name" className={inputClass} />
              <Button type="submit" variant="secondary" size="lg"><Plus className="h-4 w-4" />Add</Button>
            </form>
          </Card>
        </div>
      )}

      {course && (
        <Card>
          <h2 className="text-lg font-semibold">4. Years and semesters</h2>
          <div className="mt-3 flex flex-col gap-3 rounded-xl bg-bg p-4 sm:flex-row sm:items-end">
            <div className="flex-1"><label htmlFor="gr" className="mb-1.5 block text-sm font-medium">Regulation</label>
              <select id="gr" value={genReg} onChange={(e) => setGenReg(e.target.value)} className={inputClass}><option value="">No regulation</option>{regs.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></div>
            <div><label htmlFor="gy" className="mb-1.5 block text-sm font-medium">Years</label>
              <select id="gy" value={genYears} onChange={(e) => setGenYears(Number(e.target.value))} className={inputClass}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} ({n * 2} semesters)</option>)}</select></div>
            <Button size="lg" onClick={() => void generate()} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}Generate years &amp; semesters</Button>
          </div>
          <p className="mt-2 text-xs text-slate">Safe to repeat: anything that already exists is skipped.</p>
          <ul className="mt-4 space-y-3">
            {years.map((y) => (
              <li key={y.id} className="rounded-xl border border-line p-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-medium">{y.name}{y.regulation ? <span className="font-normal text-slate"> · {y.regulation.name}</span> : ""}</p>
                  <button onClick={() => del("course_years", y.id, y.name, () => void loadYears())} aria-label={`Delete ${y.name}`} className="grid h-9 w-9 place-items-center rounded-lg text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">{y.semesters.map((s) => <span key={s.id} className="rounded-lg bg-violet-soft px-3 py-1.5 text-sm font-medium text-violet">{s.name}</span>)}</div>
              </li>
            ))}
            {years.length === 0 && <li className="text-slate">No years yet. Use the Generate button above.</li>}
          </ul>
        </Card>
      )}
    </div>
  )
}
