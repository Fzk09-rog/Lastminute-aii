import { useState, type FormEvent } from "react"
import { Loader2, Sparkles } from "lucide-react"
import { callAi } from "@/lib/ai"
import { Button } from "@/components/ui/button"
import { Card, inputClass } from "@/components/ui/misc"
import { QuotaBadge, type Quota } from "./useQuota"
import SubjectChapterPicker from "./SubjectChapterPicker"
import Markdown from "./Markdown"
import AudioControls from "./AudioControls"

type Option = { value: string; label: string }

export default function ToolPanel({
  action, quota, refreshQuota, optionLabel, optionKey, options, extra, noun, cta, banner, showAudio,
}: {
  action: "notes" | "questions" | "revision"; quota: Quota | null; refreshQuota: () => void
  optionLabel: string; optionKey: string; options: Option[]; extra?: "count"; noun: string; cta: string; banner?: string; showAudio?: boolean
}) {
  const [subjectId, setSubjectId] = useState("")
  const [chapterId, setChapterId] = useState("")
  const [opt, setOpt] = useState(options[0].value)
  const [count, setCount] = useState(5)
  const [topic, setTopic] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [result, setResult] = useState("")

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setError(""); setResult("")
    try {
      const r = await callAi({ action, subjectId, chapterId: chapterId || null, topic, [optionKey]: opt, ...(extra === "count" ? { count } : {}) })
      setResult(r.text)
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
          <div className="flex flex-wrap items-center justify-between gap-2"><QuotaBadge quota={quota} feature={action} noun={noun} /></div>
          <SubjectChapterPicker subjectId={subjectId} chapterId={chapterId} onSubject={setSubjectId} onChapter={setChapterId} requireSubject />
          <div className={`grid gap-3 ${extra ? "sm:grid-cols-2" : ""}`}>
            {options.length > 1 && (
              <select aria-label={optionLabel} value={opt} onChange={(e) => setOpt(e.target.value)} className={inputClass}>
                {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            )}
            {extra === "count" && (
              <select aria-label="Number of questions" value={count} onChange={(e) => setCount(Number(e.target.value))} className={inputClass}>
                {[3, 5, 8, 10].map((n) => <option key={n} value={n}>{n} questions</option>)}
              </select>
            )}
          </div>
          <input value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={200} placeholder="Specific topic (optional)" aria-label="Specific topic" className={inputClass} />
          {banner && <p className="rounded-xl bg-warning/10 px-4 py-3 text-sm text-[#8a6212]">{banner}</p>}
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
          <Button type="submit" size="lg" disabled={busy || !subjectId}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}{cta}</Button>
        </form>
      </Card>
      {result && (
        <Card>
          {showAudio && <div className="mb-4 border-b border-line pb-4"><AudioControls text={result} /></div>}
          <Markdown>{result}</Markdown>
        </Card>
      )}
    </div>
  )
}
