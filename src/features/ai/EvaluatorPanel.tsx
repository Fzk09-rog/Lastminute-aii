import { useState, type FormEvent } from "react"
import { Loader2, ScanSearch } from "lucide-react"
import { callAiRaw } from "@/lib/ai"
import { Button } from "@/components/ui/button"
import { Card, inputClass } from "@/components/ui/misc"
import { QuotaBadge, type Quota } from "./useQuota"
import SubjectChapterPicker from "./SubjectChapterPicker"
import Markdown from "./Markdown"

type Evaluation = {
  suggested_marks: number; max_marks: number
  rubric: { criterion: string; awarded: number; max: number; comment: string }[]
  missing_points: string[]; improvements: string[]; mistakes: { what: string; why: string }[]; reference_answer: string
}

export default function EvaluatorPanel({ quota, refreshQuota }: { quota: Quota | null; refreshQuota: () => void }) {
  const [subjectId, setSubjectId] = useState("")
  const [chapterId, setChapterId] = useState("")
  const [maxMarks, setMaxMarks] = useState(5)
  const [question, setQuestion] = useState("")
  const [answer, setAnswer] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [result, setResult] = useState<Evaluation | null>(null)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError(""); setResult(null)
    try {
      const r = await callAiRaw<{ evaluation: Evaluation }>({ action: "evaluate", subjectId, chapterId: chapterId || null, maxMarks, question, answer })
      setResult(r.evaluation)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.")
    } finally {
      setBusy(false)
      refreshQuota()
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <form onSubmit={submit} className="space-y-4">
          <QuotaBadge quota={quota} feature="evaluation" noun="evaluations" />
          <SubjectChapterPicker subjectId={subjectId} chapterId={chapterId} onSubject={setSubjectId} onChapter={setChapterId} requireSubject />
          <select aria-label="Marks for this question" value={maxMarks} onChange={(e) => setMaxMarks(Number(e.target.value))} className={inputClass}>
            {[2, 5, 8, 10, 15].map((m) => <option key={m} value={m}>Question carries {m} marks</option>)}
          </select>
          <textarea required value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={600} rows={2} placeholder="Type the exam question" aria-label="Question" className={`${inputClass} h-auto py-3`} />
          <div>
            <textarea required value={answer} onChange={(e) => setAnswer(e.target.value)} maxLength={3000} rows={7} placeholder="Write your answer here, as you would in the exam" aria-label="Your answer" className={`${inputClass} h-auto py-3`} />
            <p className="mt-1 text-right text-xs text-slate">{answer.length} / 3000</p>
          </div>
          <p className="rounded-xl bg-warning/10 px-4 py-3 text-sm text-[#8a6212]">These are AI-suggested marks to help you improve. They are not official university marks.</p>
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <Button type="submit" size="lg" disabled={busy || !subjectId || !question.trim() || answer.trim().length < 20}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanSearch className="h-4 w-4" />}Evaluate my answer
          </Button>
        </form>
      </Card>

      {result && (
        <>
          <Card>
            <div className="flex items-center gap-4">
              <div className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-violet-soft text-center">
                <div><p className="text-2xl font-bold text-violet">{result.suggested_marks}</p><p className="text-xs text-slate">of {result.max_marks}</p></div>
              </div>
              <div><p className="font-semibold">Suggested marks</p><p className="text-sm text-slate">Based on accuracy, completeness, structure and examples.</p></div>
            </div>
            <ul className="mt-5 space-y-3">
              {result.rubric.filter((r) => r.max > 0).map((r) => (
                <li key={r.criterion}>
                  <div className="flex justify-between text-sm"><span className="font-medium">{r.criterion}</span><span>{r.awarded} / {r.max}</span></div>
                  <div className="mt-1 h-1.5 rounded-full bg-bg"><div className="h-1.5 rounded-full bg-violet" style={{ width: `${r.max ? (r.awarded / r.max) * 100 : 0}%` }} /></div>
                  {r.comment && <p className="mt-1 text-sm text-slate">{r.comment}</p>}
                </li>
              ))}
            </ul>
          </Card>
          {result.missing_points.length > 0 && <Card><h3 className="font-semibold">Points you missed</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-[15px]">{result.missing_points.map((m, i) => <li key={i}>{m}</li>)}</ul></Card>}
          {result.mistakes.length > 0 && <Card><h3 className="font-semibold">Mistakes explained</h3><ul className="mt-2 space-y-3 text-[15px]">{result.mistakes.map((m, i) => <li key={i}><p className="font-medium">{m.what}</p><p className="text-slate">{m.why}</p></li>)}</ul></Card>}
          {result.improvements.length > 0 && <Card><h3 className="font-semibold">How to improve</h3><ul className="mt-2 list-disc space-y-1 pl-5 text-[15px]">{result.improvements.map((m, i) => <li key={i}>{m}</li>)}</ul></Card>}
          {result.reference_answer && <Card><h3 className="mb-2 font-semibold">Reference answer</h3><Markdown>{result.reference_answer}</Markdown></Card>}
        </>
      )}
    </div>
  )
}
