import { useEffect, useState, type FormEvent } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { Loader2, Trash2, Upload } from "lucide-react"
import { supabase } from "@/lib/supabase"
import SemesterPicker from "@/features/admin/SemesterPicker"
import { typeMeta, typeOrder } from "@/features/materials/constants"
import { Button } from "@/components/ui/button"
import { Card, inputClass } from "@/components/ui/misc"

type Opt = { id: string; name: string }
type Chapter = { id: string; number: number; title: string }
type Row = {
  id: string; title: string; material_type: keyof typeof typeMeta; is_premium: boolean; is_published: boolean
  file_path: string; verification_status: string; subject: { name: string } | null
}

const MAX_BYTES = 25 * 1024 * 1024

export default function AdminMaterials() {
  const [semesterId, setSemesterId] = useState("")
  const [subjects, setSubjects] = useState<Opt[]>([])
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [subjectId, setSubjectId] = useState("")
  const [chapterId, setChapterId] = useState("")
  const [params] = useSearchParams()
  const [type, setType] = useState(() => (typeOrder as string[]).includes(params.get("type") ?? "") ? (params.get("type") as string) : "complete_notes")
  useEffect(() => { const t = params.get("type"); if (t && (typeOrder as string[]).includes(t)) setType(t) }, [params])
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [premium, setPremium] = useState(false)
  const [published, setPublished] = useState(true)
  const [allowDownload, setAllowDownload] = useState(false)
  const [verification, setVerification] = useState("unverified")
  const [source, setSource] = useState("")
  const [year, setYear] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [rows, setRows] = useState<Row[]>([])
  const [fileKey, setFileKey] = useState(0)

  async function loadRows() {
    const { data } = await supabase.from("study_materials").select("id, title, material_type, is_premium, is_published, file_path, verification_status, subject:subjects(name)").order("created_at", { ascending: false }).limit(100)
    setRows((data as unknown as Row[]) ?? [])
  }
  useEffect(() => { void loadRows() }, [])

  useEffect(() => {
    setSubjectId(""); setChapterId(""); setSubjects([])
    if (semesterId) supabase.from("subjects").select("id, name").eq("semester_id", semesterId).order("sort_order").then(({ data }) => setSubjects(data ?? []))
  }, [semesterId])
  useEffect(() => {
    setChapterId(""); setChapters([])
    if (subjectId) supabase.from("chapters").select("id, number, title").eq("subject_id", subjectId).order("number").then(({ data }) => setChapters((data as Chapter[]) ?? []))
  }, [subjectId])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setMsg(null)
    if (!file) return setMsg({ ok: false, text: "Please choose a PDF file." })
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) return setMsg({ ok: false, text: "Only PDF files are allowed." })
    if (file.size > MAX_BYTES) return setMsg({ ok: false, text: "File is larger than 25 MB. Please compress it first." })
    setBusy(true)
    const path = `${subjectId}/${crypto.randomUUID()}.pdf`
    const up = await supabase.storage.from("materials").upload(path, file, { contentType: "application/pdf", upsert: false })
    if (up.error) { setBusy(false); return setMsg({ ok: false, text: `Upload failed: ${up.error.message}` }) }
    const ins = await supabase.from("study_materials").insert({
      subject_id: subjectId, chapter_id: chapterId || null, material_type: type, title: title.trim(),
      description: description.trim() || null, file_path: path, file_size: file.size, is_premium: premium,
      allow_download: allowDownload, source_attribution: source.trim() || null, academic_year: year.trim() || null,
      verification_status: verification, is_published: published,
    })
    if (ins.error) {
      await supabase.storage.from("materials").remove([path])
      setBusy(false)
      return setMsg({ ok: false, text: `Could not save: ${ins.error.message}` })
    }
    setBusy(false)
    setMsg({ ok: true, text: "Uploaded successfully." })
    setTitle(""); setDescription(""); setFile(null); setFileKey((k) => k + 1)
    void loadRows()
  }

  async function patch(id: string, values: Record<string, boolean>) {
    await supabase.from("study_materials").update(values).eq("id", id)
    void loadRows()
  }
  async function remove(r: Row) {
    if (!confirm(`Delete "${r.title}"? The file will be removed permanently.`)) return
    await supabase.storage.from("materials").remove([r.file_path])
    await supabase.from("study_materials").delete().eq("id", r.id)
    void loadRows()
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold md:text-3xl">Materials &amp; papers</h1>
      <div className="flex flex-wrap gap-2 text-sm">
        <span className="text-slate">Quick start:</span>
        <Link to="/admin/materials?type=previous_paper" className="font-medium text-violet underline">Previous year papers</Link>
        <Link to="/admin/materials?type=model_paper" className="font-medium text-violet underline">Model papers</Link>
        <Link to="/admin/materials?type=complete_notes" className="font-medium text-violet underline">Notes</Link>
      </div>

      <Card>
        <h2 className="text-lg font-semibold">Upload a PDF</h2>
        <div className="mt-4 space-y-4">
          <SemesterPicker onChange={setSemesterId} />
          <form onSubmit={submit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <select required aria-label="Subject" value={subjectId} onChange={(e) => setSubjectId(e.target.value)} disabled={!semesterId} className={inputClass}>
                <option value="">Subject</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <select aria-label="Chapter" value={chapterId} onChange={(e) => setChapterId(e.target.value)} disabled={!subjectId} className={inputClass}>
                <option value="">No specific chapter</option>{chapters.map((c) => <option key={c.id} value={c.id}>{c.number}. {c.title}</option>)}
              </select>
              <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)} className={inputClass}>
                {typeOrder.map((t) => <option key={t} value={t}>{typeMeta[t].label}</option>)}
              </select>
              <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" aria-label="Title" className={inputClass} />
            </div>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short description (optional)" aria-label="Description" rows={2} className={`${inputClass} h-auto py-3`} />
            <div className="grid gap-3 sm:grid-cols-3">
              <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Source (who created it)" aria-label="Source" className={inputClass} />
              <input value={year} onChange={(e) => setYear(e.target.value)} placeholder="Academic year, e.g. 2023-24" aria-label="Academic year" className={inputClass} />
              <select aria-label="Verification" value={verification} onChange={(e) => setVerification(e.target.value)} className={inputClass}>
                <option value="unverified">Unverified</option><option value="verified">Verified</option><option value="demo">Demo / sample</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-3 text-[15px]">
              <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={premium} onChange={(e) => setPremium(e.target.checked)} className="h-5 w-5 accent-violet" />Premium only</label>
              <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} className="h-5 w-5 accent-violet" />Published (visible to students)</label>
              <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={allowDownload} onChange={(e) => setAllowDownload(e.target.checked)} className="h-5 w-5 accent-violet" />Show download button</label>
            </div>
            <input key={fileKey} type="file" accept="application/pdf,.pdf" aria-label="PDF file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full rounded-xl border border-dashed border-line bg-bg p-4 text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-violet file:px-4 file:py-2 file:font-semibold file:text-white" />
            {msg && <p role="status" className={`rounded-xl border px-4 py-3 text-sm ${msg.ok ? "border-success/30 bg-success/10 text-success" : "border-red-200 bg-red-50 text-red-700"}`}>{msg.text}</p>}
            <Button type="submit" size="lg" disabled={busy || !subjectId || !file}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}Upload</Button>
          </form>
        </div>
      </Card>

      <Card>
        <h2 className="mb-3 text-lg font-semibold">Uploaded materials ({rows.length})</h2>
        {rows.length === 0 ? <p className="text-slate">Nothing uploaded yet.</p> : (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{r.title}</p>
                  <p className="truncate text-sm text-slate">{r.subject?.name} · {typeMeta[r.material_type].label} · {r.verification_status}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant={r.is_published ? "primary" : "secondary"} onClick={() => patch(r.id, { is_published: !r.is_published })}>{r.is_published ? "Published" : "Draft"}</Button>
                  <Button size="sm" variant="secondary" onClick={() => patch(r.id, { is_premium: !r.is_premium })}>{r.is_premium ? "Premium" : "Free"}</Button>
                  <button onClick={() => remove(r)} className="grid h-9 w-9 place-items-center rounded-lg text-red-600 hover:bg-red-50" aria-label={`Delete ${r.title}`}><Trash2 className="h-4 w-4" /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
