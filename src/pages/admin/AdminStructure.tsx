import { useCallback, useEffect, useState, type FormEvent } from "react"
import { ChevronDown, Plus, Trash2 } from "lucide-react"
import { supabase } from "@/lib/supabase"
import SemesterPicker from "@/features/admin/SemesterPicker"
import { Button } from "@/components/ui/button"
import { Card, EmptyState, inputClass } from "@/components/ui/misc"
import { ListTree } from "lucide-react"
import { cn } from "@/lib/utils"

type Subject = { id: string; name: string; code: string | null }
type Chapter = { id: string; number: number; title: string }

export default function AdminStructure() {
  const [semesterId, setSemesterId] = useState("")
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [chapters, setChapters] = useState<Record<string, Chapter[]>>({})
  const [open, setOpen] = useState("")
  const [name, setName] = useState("")
  const [code, setCode] = useState("")
  const [chTitle, setChTitle] = useState("")
  const [bulk, setBulk] = useState("")
  const [msg, setMsg] = useState("")

  const loadSubjects = useCallback(async () => {
    if (!semesterId) return setSubjects([])
    const { data } = await supabase.from("subjects").select("id, name, code").eq("semester_id", semesterId).order("sort_order").order("name")
    setSubjects(data ?? [])
  }, [semesterId])
  const loadChapters = useCallback(async (sid: string) => {
    const { data } = await supabase.from("chapters").select("id, number, title").eq("subject_id", sid).order("number")
    setChapters((c) => ({ ...c, [sid]: data ?? [] }))
  }, [])

  useEffect(() => { setOpen(""); void loadSubjects() }, [loadSubjects])
  useEffect(() => { if (open) void loadChapters(open) }, [open, loadChapters])

  async function addSubject(e: FormEvent) {
    e.preventDefault()
    setMsg("")
    const { error } = await supabase.from("subjects").insert({ semester_id: semesterId, name: name.trim(), code: code.trim() || null, sort_order: subjects.length + 1 })
    if (error) return setMsg(error.message)
    setName(""); setCode("")
    void loadSubjects()
  }
  async function addChapter(e: FormEvent) {
    e.preventDefault()
    setMsg("")
    const list = chapters[open] ?? []
    const next = (list.length ? Math.max(...list.map((c) => c.number)) : 0) + 1
    const { error } = await supabase.from("chapters").insert({ subject_id: open, number: next, title: chTitle.trim() })
    if (error) return setMsg(error.message)
    setChTitle("")
    void loadChapters(open)
  }
  async function addMany(e: FormEvent) {
    e.preventDefault()
    setMsg("")
    const titles = bulk.split("\n").map((t) => t.replace(/^\s*(chapter\s*)?\d+[.):-]?\s*/i, "").trim()).filter(Boolean).slice(0, 60)
    if (titles.length === 0) return
    const list = chapters[open] ?? []
    const start = (list.length ? Math.max(...list.map((c) => c.number)) : 0) + 1
    const { error } = await supabase.from("chapters").insert(titles.map((t, i) => ({ subject_id: open, number: start + i, title: t.slice(0, 200) })))
    if (error) return setMsg(error.message)
    setBulk("")
    void loadChapters(open)
  }
  async function delChapter(id: string) {
    if (!confirm("Delete this chapter? Materials in it will stay but lose their chapter.")) return
    await supabase.from("chapters").delete().eq("id", id)
    void loadChapters(open)
  }
  async function delSubject(s: Subject) {
    if (!confirm(`Delete "${s.name}" with ALL its chapters and materials? This cannot be undone.`)) return
    const files = await supabase.from("study_materials").select("file_path").eq("subject_id", s.id)
    const paths = (files.data ?? []).map((f: { file_path: string }) => f.file_path)
    if (paths.length) await supabase.storage.from("materials").remove(paths)
    const { error } = await supabase.from("subjects").delete().eq("id", s.id)
    if (error) return setMsg(error.message)
    void loadSubjects()
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold md:text-3xl">Subjects & chapters</h1>
      <Card><p className="mb-3 text-sm font-medium text-slate">Choose a semester</p><SemesterPicker onChange={setSemesterId} /></Card>
      {msg && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{msg}</p>}

      {!semesterId ? <EmptyState icon={ListTree} title="Pick a semester above" text="Then add its subjects and chapters." /> : (
        <>
          <Card>
            <form onSubmit={addSubject} className="grid gap-3 sm:grid-cols-[1fr_180px_auto]">
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Subject name" aria-label="Subject name" className={inputClass} />
              <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code (optional)" aria-label="Subject code" className={inputClass} />
              <Button type="submit" size="lg"><Plus className="h-4 w-4" />Add subject</Button>
            </form>
          </Card>
          {subjects.length === 0 ? <p className="text-slate">No subjects in this semester yet.</p> : (
            <div className="space-y-3">
              {subjects.map((s) => (
                <Card key={s.id} className="!p-0">
                  <div className="flex items-center gap-2 p-4">
                    <button onClick={() => setOpen(open === s.id ? "" : s.id)} className="flex min-h-11 flex-1 items-center gap-3 text-left" aria-expanded={open === s.id}>
                      <ChevronDown className={cn("h-5 w-5 text-slate transition-transform", open === s.id && "rotate-180")} />
                      <span><span className="block font-semibold">{s.name}</span>{s.code && <span className="text-xs text-slate">{s.code}</span>}</span>
                    </button>
                    <button onClick={() => delSubject(s)} className="grid h-11 w-11 place-items-center rounded-xl text-red-600 hover:bg-red-50" aria-label={`Delete ${s.name}`}><Trash2 className="h-[18px] w-[18px]" /></button>
                  </div>
                  {open === s.id && (
                    <div className="border-t border-line p-4">
                      <ul className="divide-y divide-line">
                        {(chapters[s.id] ?? []).map((c) => (
                          <li key={c.id} className="flex items-center justify-between py-2.5"><span>{c.number}. {c.title}</span><button onClick={() => delChapter(c.id)} className="grid h-10 w-10 place-items-center rounded-lg text-red-600 hover:bg-red-50" aria-label={`Delete chapter ${c.number}`}><Trash2 className="h-4 w-4" /></button></li>
                        ))}
                        {(chapters[s.id] ?? []).length === 0 && <li className="py-2.5 text-slate">No chapters yet.</li>}
                      </ul>
                      <form onSubmit={addChapter} className="mt-3 flex gap-3">
                        <input required value={chTitle} onChange={(e) => setChTitle(e.target.value)} placeholder="New chapter title" aria-label="Chapter title" className={inputClass} />
                        <Button type="submit" variant="secondary" size="lg"><Plus className="h-4 w-4" />Add</Button>
                      </form>
                      <details className="mt-3">
                        <summary className="min-h-10 cursor-pointer py-2 text-sm font-medium text-violet">Add many chapters at once</summary>
                        <form onSubmit={addMany} className="mt-2 space-y-2">
                          <textarea value={bulk} onChange={(e) => setBulk(e.target.value)} rows={5} placeholder={"One chapter per line, for example:\nIntroduction to Accounting\nJournal and Ledger\nTrial Balance"} aria-label="Chapter titles, one per line" className={`${inputClass} h-auto py-3`} />
                          <Button type="submit" variant="secondary">Add these chapters</Button>
                        </form>
                      </details>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
