import { useCallback, useEffect, useState, type FormEvent } from "react"
import Papa from "papaparse"
import { Download, FileSpreadsheet, HelpCircle, Loader2, Plus, Trash2, Upload } from "lucide-react"
import { supabase } from "@/lib/supabase"
import SemesterPicker from "@/features/admin/SemesterPicker"
import { CSV_TEMPLATE, csvToRows, type ImportRow } from "@/features/admin/questionCsv"
import { Button } from "@/components/ui/button"
import { Card, Chip, EmptyState, inputClass } from "@/components/ui/misc"
import { cn } from "@/lib/utils"

type Opt = { id: string; name: string }
type Chapter = { id: string; number: number; title: string }
type Row = { id: string; question_type: string; marks: number; question_text: string; is_premium: boolean; is_published: boolean; chapter: { number: number } | null }

export default function AdminQuestions() {
  const [semesterId, setSemesterId] = useState("")
  const [subjects, setSubjects] = useState<Opt[]>([])
  const [subjectId, setSubjectId] = useState("")
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [chapterId, setChapterId] = useState("")
  const [tab, setTab] = useState<"add" | "import" | "manage">("add")
  const [rows, setRows] = useState<Row[]>([])
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  // add-one form
  const [type, setType] = useState("short")
  const [marks, setMarks] = useState(2)
  const [question, setQuestion] = useState("")
  const [answer, setAnswer] = useState("")
  const [options, setOptions] = useState(["", "", "", ""])
  const [correct, setCorrect] = useState(1)
  const [premium, setPremium] = useState(false)
  const [published, setPublished] = useState(true)
  const [source, setSource] = useState("")
  const [year, setYear] = useState("")
  const [busy, setBusy] = useState(false)

  // import
  const [parsed, setParsed] = useState<{ rows: ImportRow[]; problems: string[] } | null>(null)
  const [fileKey, setFileKey] = useState(0)
  const [importResult, setImportResult] = useState<{ inserted: number; errors: { row: number; message: string }[] } | null>(null)

  useEffect(() => {
    setSubjectId(""); setSubjects([])
    if (semesterId) supabase.from("subjects").select("id, name").eq("semester_id", semesterId).order("sort_order").then(({ data }) => setSubjects(data ?? []))
  }, [semesterId])
  useEffect(() => {
    setChapterId(""); setChapters([])
    if (subjectId) supabase.from("chapters").select("id, number, title").eq("subject_id", subjectId).order("number").then(({ data }) => setChapters((data as Chapter[]) ?? []))
  }, [subjectId])

  const loadRows = useCallback(async () => {
    if (!subjectId) return setRows([])
    const { data } = await supabase.from("questions").select("id, question_type, marks, question_text, is_premium, is_published, chapter:chapters(number)").eq("subject_id", subjectId).order("created_at", { ascending: false }).limit(150)
    setRows((data as unknown as Row[]) ?? [])
  }, [subjectId])
  useEffect(() => { void loadRows() }, [loadRows])

  async function addOne(e: FormEvent) {
    e.preventDefault()
    setMsg(null)
    const opts = options.map((o) => o.trim()).filter(Boolean)
    if (type === "mcq" && (opts.length < 2 || correct > opts.length || !options[correct - 1].trim())) return setMsg({ ok: false, text: "An MCQ needs at least 2 options, and the correct option must be filled in." })
    setBusy(true)
    const q = await supabase.from("questions").insert({ subject_id: subjectId, chapter_id: chapterId || null, question_type: type, marks, question_text: question.trim(), is_premium: premium, is_published: published, source_attribution: source.trim() || null, academic_year: year.trim() || null }).select("id").single()
    if (q.error || !q.data) { setBusy(false); return setMsg({ ok: false, text: q.error?.message ?? "Could not save." }) }
    let err = null as { message: string } | null
    let pos = 0
    if (type === "mcq") {
      // keep the typed order, but compact away empty boxes so the correct position still points at the right option
      const filled = options.map((o, i) => ({ o: o.trim(), i })).filter((x) => x.o)
      const o = await supabase.from("question_options").insert(filled.map((x, k) => ({ question_id: q.data.id, position: k + 1, option_text: x.o })))
      err = o.error
      pos = filled.findIndex((x) => x.i === correct - 1) + 1
    }
    if (!err) err = (await supabase.from("question_answers").insert({ question_id: q.data.id, answer_text: answer.trim(), correct_position: type === "mcq" ? pos : null })).error
    if (err) { await supabase.from("questions").delete().eq("id", q.data.id); setBusy(false); return setMsg({ ok: false, text: err.message }) }
    setBusy(false)
    setMsg({ ok: true, text: "Question saved." })
    setQuestion(""); setAnswer(""); setOptions(["", "", "", ""]); void loadRows()
  }

  function onFile(file: File | undefined) {
    setImportResult(null); setParsed(null)
    if (!file) return
    Papa.parse<Record<string, string>>(file, { header: true, skipEmptyLines: true, complete: (r) => setParsed(csvToRows(r.data)) })
  }
  async function runImport() {
    if (!parsed) return
    setBusy(true); setMsg(null)
    const { data, error } = await supabase.rpc("admin_import_questions", { p_subject: subjectId, p_rows: parsed.rows })
    setBusy(false)
    if (error) return setMsg({ ok: false, text: error.message })
    setImportResult(data as { inserted: number; errors: { row: number; message: string }[] })
    setParsed(null); setFileKey((k) => k + 1); void loadRows()
  }

  async function patch(id: string, v: Record<string, boolean>) { await supabase.from("questions").update(v).eq("id", id); void loadRows() }
  async function remove(id: string) { if (confirm("Delete this question and its answer?")) { await supabase.from("questions").delete().eq("id", id); void loadRows() } }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold md:text-3xl">Important questions</h1>
      <Card>
        <p className="mb-3 text-sm font-medium text-slate">Choose where the questions belong</p>
        <SemesterPicker onChange={setSemesterId} />
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <select aria-label="Subject" value={subjectId} onChange={(e) => setSubjectId(e.target.value)} disabled={!semesterId} className={inputClass}><option value="">Subject</option>{subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          <select aria-label="Chapter" value={chapterId} onChange={(e) => setChapterId(e.target.value)} disabled={!subjectId} className={inputClass}><option value="">No specific chapter</option>{chapters.map((c) => <option key={c.id} value={c.id}>{c.number}. {c.title}</option>)}</select>
        </div>
      </Card>

      {!subjectId ? <EmptyState icon={HelpCircle} title="Pick a subject above" text="Then add questions one by one, or import many from a CSV file." /> : (
        <>
          <div className="flex gap-2 overflow-x-auto no-scrollbar"><Chip active={tab === "add"} onClick={() => setTab("add")}>Add one</Chip><Chip active={tab === "import"} onClick={() => setTab("import")}>Import CSV</Chip><Chip active={tab === "manage"} onClick={() => setTab("manage")}>Manage ({rows.length})</Chip></div>
          {msg && <p role="status" className={`rounded-xl border px-4 py-3 text-sm ${msg.ok ? "border-success/30 bg-success/10 text-success" : "border-red-200 bg-red-50 text-red-700"}`}>{msg.text}</p>}

          {tab === "add" && (
            <Card>
              <form onSubmit={addOne} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <select aria-label="Type" value={type} onChange={(e) => { setType(e.target.value); setMarks(e.target.value === "long" ? 8 : e.target.value === "mcq" ? 1 : 2) }} className={inputClass}><option value="short">Short answer</option><option value="long">Long answer</option><option value="mcq">MCQ</option></select>
                  <input type="number" min={1} max={100} aria-label="Marks" value={marks} onChange={(e) => setMarks(Number(e.target.value))} className={inputClass} />
                </div>
                <textarea required value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={1500} rows={2} placeholder="Question" aria-label="Question" className={`${inputClass} h-auto py-3`} />
                {type === "mcq" && (
                  <div className="space-y-2" role="radiogroup" aria-label="Options and correct answer">
                    {options.map((o, i) => (
                      <div key={i} className="flex items-center gap-3">
                        <input type="radio" name="correct" checked={correct === i + 1} onChange={() => setCorrect(i + 1)} aria-label={`Option ${"ABCD"[i]} is correct`} className="h-5 w-5 accent-violet" />
                        <input value={o} onChange={(e) => setOptions(options.map((x, k) => (k === i ? e.target.value : x)))} placeholder={`Option ${"ABCD"[i]}`} aria-label={`Option ${"ABCD"[i]}`} className={inputClass} />
                      </div>
                    ))}
                    <p className="text-xs text-slate">Select the circle beside the correct option.</p>
                  </div>
                )}
                <textarea required value={answer} onChange={(e) => setAnswer(e.target.value)} maxLength={6000} rows={4} placeholder={type === "mcq" ? "Explanation of the correct answer" : "Model answer"} aria-label="Answer" className={`${inputClass} h-auto py-3`} />
                <div className="grid gap-3 sm:grid-cols-2"><input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Source (optional)" aria-label="Source" className={inputClass} /><input value={year} onChange={(e) => setYear(e.target.value)} placeholder="Year, e.g. 2023-24 (optional)" aria-label="Year" className={inputClass} /></div>
                <div className="flex flex-wrap gap-x-6 gap-y-2 text-[15px]">
                  <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={premium} onChange={(e) => setPremium(e.target.checked)} className="h-5 w-5 accent-violet" />Premium answer</label>
                  <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} className="h-5 w-5 accent-violet" />Published</label>
                </div>
                <Button type="submit" size="lg" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}Save question</Button>
              </form>
            </Card>
          )}

          {tab === "import" && (
            <Card className="space-y-4">
              <div className="rounded-xl bg-bg p-4 text-[15px]">
                <p className="font-medium">How to import</p>
                <ol className="mt-1 list-decimal space-y-1 pl-5 text-slate"><li>Download the template and open it in Excel or Google Sheets.</li><li>Fill one question per row (up to 500). <strong>chapter</strong> is the chapter number (optional), <strong>type</strong> is short, long or mcq, and for MCQs <strong>correct</strong> is A, B, C or D.</li><li>Save it as CSV and upload it here. The questions go into the subject chosen above.</li></ol>
                <a href={`data:text/csv;charset=utf-8,${encodeURIComponent(CSV_TEMPLATE)}`} download="questions-template.csv" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 font-medium text-violet"><Download className="h-4 w-4" />Download template</a>
              </div>
              <input key={fileKey} type="file" accept=".csv,text/csv" aria-label="CSV file" onChange={(e) => onFile(e.target.files?.[0])} className="block w-full rounded-xl border border-dashed border-line bg-bg p-4 text-sm file:mr-4 file:rounded-lg file:border-0 file:bg-violet file:px-4 file:py-2 file:font-semibold file:text-white" />
              {parsed && (
                <div className="space-y-3">
                  <p className="flex items-center gap-2 font-medium"><FileSpreadsheet className="h-5 w-5 text-violet" />{parsed.rows.length} question(s) ready to import{parsed.problems.length > 0 && `, ${parsed.problems.length} row(s) skipped`}</p>
                  {parsed.problems.length > 0 && <ul className="max-h-40 list-disc space-y-1 overflow-y-auto rounded-xl bg-warning/10 py-3 pl-8 pr-4 text-sm text-[#8a6212]">{parsed.problems.map((p) => <li key={p}>{p}</li>)}</ul>}
                  <Button size="lg" disabled={busy || parsed.rows.length === 0} onClick={() => void runImport()}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}Import {parsed.rows.length} question(s)</Button>
                </div>
              )}
              {importResult && (
                <div className={cn("rounded-xl border px-4 py-3 text-sm", importResult.errors.length ? "border-warning/40 bg-warning/10" : "border-success/30 bg-success/10 text-success")}>
                  <p className="font-medium">Imported {importResult.inserted} question(s).</p>
                  {importResult.errors.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5">{importResult.errors.map((e) => <li key={e.row}>Row {e.row}: {e.message}</li>)}</ul>}
                </div>
              )}
            </Card>
          )}

          {tab === "manage" && (rows.length === 0 ? <EmptyState icon={HelpCircle} title="No questions in this subject yet" text="Add one or import a CSV." /> : (
            <Card className="!p-0"><ul className="divide-y divide-line">
              {rows.map((r) => (
                <li key={r.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center md:px-6">
                  <div className="min-w-0 flex-1"><p className="line-clamp-2 font-medium">{r.question_text}</p><p className="text-sm text-slate">{r.question_type.toUpperCase()} · {r.marks} mark(s){r.chapter ? ` · Ch ${r.chapter.number}` : ""}</p></div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant={r.is_published ? "primary" : "secondary"} onClick={() => void patch(r.id, { is_published: !r.is_published })}>{r.is_published ? "Published" : "Draft"}</Button>
                    <Button size="sm" variant="secondary" onClick={() => void patch(r.id, { is_premium: !r.is_premium })}>{r.is_premium ? "Premium" : "Free"}</Button>
                    <button onClick={() => void remove(r.id)} aria-label="Delete question" className="grid h-9 w-9 place-items-center rounded-lg text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </li>
              ))}
            </ul></Card>
          ))}
        </>
      )}
    </div>
  )
}
